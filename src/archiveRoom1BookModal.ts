/**
 * Archive Room 1 — Corner Pedestal Reference Book Modal ("Big Tournaments Reference Book").
 * Two-page archival spread / tabbed ledger covering all five Room 1 tournaments:
 *   1. Men's U.S. Open Cup (1914–2026)
 *   2. USASA National Women's Open (1996–2016)
 *   3. USASA National Women's Amateur Cup (1980–2026)
 *   4. NCAA D1 Women's College Cup (1982–2026)
 *   5. NCAA D1 Men's College Cup (1974–2025)
 *
 * Each tournament provides:
 *   - Champions & Goalkeepers table (searchable)
 *   - Detailed Bracket / Matchup viewer (edition selector + SVG bracket)
 *   - Known Goalkeepers directory (searchable)
 *
 * Pointer-lock & keyboard safety:
 *   - Exits pointer lock immediately on open.
 *   - Capture-phase keydown handler ensures Escape closes cleanly and Q/W/A/S/D/E never
 *     close the book or leak movement to the 3D scene while open.
 */
import { ROOM1_COLLEGE_RECORDS, ROOM1_D1_COVERAGE, type Room1CollegeRecord } from "./archiveRoom1Data";
import {
  ROOM1_USASA_AMATEUR_CHAMPIONS,
  ROOM1_USASA_OPEN_CHAMPIONS,
  ROOM1_USOC_CHAMPIONS,
} from "./archiveRoom1CupsData";

import { cupGapDescription, cupGapLabel, cupTimeline, cupYearLabel, type CupCompetition, type CupGapStatus } from "./archiveRoom1CupTimeline";

export type Room1BookTab = "usoc" | "usasa-open" | "usasa-amateur" | "ncaa-women" | "ncaa-men";
type SubView = "champions" | "bracket" | "keepers";

let overlayEl: HTMLDivElement | null = null;
let tabsEl: HTMLDivElement | null = null;
let subNavEl: HTMLDivElement | null = null;
let bodyEl: HTMLDivElement | null = null;
let metaEl: HTMLDivElement | null = null;
let styleInjected = false;

let activeTab: Room1BookTab = "usoc";
let activeView: SubView = "bracket";
let searchQuery = "";
const selectedYear: Record<Room1BookTab, number> = {
  usoc: 2025,
  "usasa-open": 2016,
  "usasa-amateur": 2026,
  "ncaa-women": 2025,
  "ncaa-men": 2025,
};

const TAB_DEFS: { id: Room1BookTab; label: string; short: string; span: string }[] = [
  { id: "usoc", label: "Men's U.S. Open Cup", short: "Men's USOC", span: "1914–2026 · 111 editions" },
  { id: "usasa-open", label: "USASA Women's Open", short: "USASA W-Open", span: "1996–2016 · 21 editions" },
  { id: "usasa-amateur", label: "USASA Women's Amateur", short: "USASA W-Amateur", span: "1980–2026 · 35 editions" },
  { id: "ncaa-women", label: "NCAA D1 Women's", short: "NCAA D1 Women", span: ROOM1_D1_COVERAGE.womenFrom + "–" + ROOM1_D1_COVERAGE.womenTo },
  { id: "ncaa-men", label: "NCAA D1 Men's", short: "NCAA D1 Men", span: ROOM1_D1_COVERAGE.menFrom + "–" + ROOM1_D1_COVERAGE.menTo },
];

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function injectStyles(): void {
  if (styleInjected) return;
  styleInjected = true;
  const st = document.createElement("style");
  st.id = "r1-book-modal-styles";
  st.textContent = `
.r1b-overlay{position:fixed;inset:0;z-index:960;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(12,18,26,.82);backdrop-filter:blur(5px);font-family:Georgia,"Times New Roman",serif;color:#231b14}
.r1b-overlay[hidden]{display:none}
.r1b-book{width:min(1140px,96vw);max-height:92vh;display:flex;flex-direction:column;background:#f5eee0;border:3px solid #a98a52;border-radius:10px;box-shadow:0 28px 72px rgba(0,0,0,.62),inset 0 0 0 2px rgba(169,138,82,.25);overflow:hidden}
.r1b-hdr{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 24px 14px;background:linear-gradient(180deg,#1e2833,#263445);color:#f1e5c9;border-bottom:3px solid #a98a52}
.r1b-eyebrow{font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#c9ac72}
.r1b-title{margin:3px 0 0;font-size:27px;font-weight:600;letter-spacing:.02em}
.r1b-meta{margin-top:3px;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12px;color:#d6c8ac}
.r1b-close{background:transparent;border:1px solid #a98a52;color:#f1e5c9;font-size:24px;line-height:1;width:38px;height:38px;border-radius:6px;cursor:pointer;flex-shrink:0}
.r1b-close:hover{background:rgba(169,138,82,.22)}
.r1b-tabs{display:flex;flex-wrap:wrap;gap:6px;padding:10px 22px 0;background:#e8dec9;border-bottom:2px solid #a98a52;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif}
.r1b-tab{border:1px solid #a98a52;border-bottom:none;background:#dfd2b8;color:#263445;padding:8px 14px;border-radius:7px 7px 0 0;cursor:pointer;font-weight:700;font-size:12.5px}
.r1b-tab[aria-selected="true"]{background:#1e2833;color:#f1e5c9}
.r1b-subnav{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 22px;background:#efe6d4;border-bottom:1px solid rgba(169,138,82,.45);font-family:Montserrat,"Helvetica Neue",Arial,sans-serif}
.r1b-seg{display:inline-flex;border:1px solid #a98a52;border-radius:6px;overflow:hidden}
.r1b-seg button{border:0;background:#faf5ea;color:#263445;padding:7px 14px;font:inherit;font-weight:700;font-size:12.5px;cursor:pointer}
.r1b-seg button[aria-pressed="true"]{background:#263445;color:#f1e5c9}
.r1b-search{margin-left:auto;padding:7px 11px;border-radius:6px;border:1px solid #a98a52;background:#faf5ea;color:#231b14;font-family:inherit;font-size:12.5px;min-width:210px}
.r1b-body{padding:18px 24px 24px;overflow:auto;flex:1}
.r1b-spread{display:grid;grid-template-columns:1.25fr 1fr;gap:20px;align-items:start}
@media(max-width:860px){.r1b-spread{grid-template-columns:1fr}}
.r1b-page{background:#faf5ea;border:1px solid rgba(169,138,82,.55);border-radius:8px;padding:16px 18px;box-shadow:inset 0 0 24px rgba(169,138,82,.08)}
.r1b-page h3{margin:0 0 8px;font-size:20px;color:#1e2833;border-bottom:1px solid rgba(169,138,82,.4);padding-bottom:6px}
.r1b-note{font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12.5px;line-height:1.5;color:#4a3f32;background:#efe5d1;border-left:4px solid #a98a52;padding:9px 12px;border-radius:4px;margin:0 0 14px}
.r1b-yearbar{display:flex;align-items:center;gap:10px;margin-bottom:12px;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:13px}
.r1b-yearbar select{padding:6px 10px;border:1px solid #a98a52;border-radius:6px;background:#faf5ea;color:#1e2833;font:inherit;font-weight:700}
.r1b-bracket-box{background:#1e2833;border:1px solid #a98a52;border-radius:8px;padding:12px;overflow:auto}
.r1b-bracket-box svg{display:block;width:100%;height:auto;min-width:520px}
.r1b-table{width:100%;border-collapse:collapse;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12.5px}
.r1b-table th{position:sticky;top:0;background:#263445;color:#f1e5c9;text-align:left;padding:8px 10px;font-weight:600}
.r1b-table td{padding:7px 10px;border-bottom:1px solid rgba(169,138,82,.3)}
.r1b-table tr:nth-child(even) td{background:#f0e7d6}
.r1b-gk{font-weight:600;color:#263445}
.r1b-unv{color:#8a7d6b;font-style:italic}
.r1b-table tr.r1b-gap td{background:rgba(38,52,69,.035);color:#6d6252;font-weight:400}
.r1b-empty{display:block;min-height:20px;line-height:20px;padding:0 8px;border:1px dashed rgba(138,111,65,.55);border-radius:3px;color:#6d6252}
.r1b-empty-detail{padding:42px 20px;text-align:center;border:1px dashed rgba(138,111,65,.65);border-radius:5px;color:#6d6252;font-size:22px}
.r1b-pill{display:inline-block;padding:2px 8px;border-radius:999px;background:#e6d9be;color:#263445;font-size:11px;font-weight:700;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif}
.r1b-footer{padding:8px 22px;background:#e8dec9;border-top:1px solid rgba(169,138,82,.45);display:flex;justify-content:space-between;align-items:center;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:11.5px;color:#5a4c3a}
`;
  document.head.appendChild(st);
}

function handleKeyDownCapture(e: KeyboardEvent): void {
  if (!isRoom1BookOpen()) return;
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    closeRoom1Book();
    return;
  }
  const tag = (e.target as HTMLElement | null)?.tagName;
  const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  const lower = e.key.toLowerCase();
  if (lower === "q" || lower === "w" || lower === "a" || lower === "s" || lower === "d" || lower === "e") {
    // Never let Q close the book or WASD/E leak to the 3D navigation listener
    e.stopPropagation();
    if (!inInput) e.preventDefault();
  }
}

export function mountRoom1BookModal(): void {
  if (overlayEl) return;
  injectStyles();

  const ov = document.createElement("div");
  ov.className = "r1b-overlay";
  ov.hidden = true;
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", "Big Tournaments Reference Book");

  const book = document.createElement("div");
  book.className = "r1b-book";

  const hdr = document.createElement("div");
  hdr.className = "r1b-hdr";
  const tw = document.createElement("div");
  const eye = document.createElement("div");
  eye.className = "r1b-eyebrow";
  eye.textContent = "Archive Room 1 · Corner Pedestal Reference Volume";
  const title = document.createElement("h2");
  title.className = "r1b-title";
  title.textContent = "The Big Tournaments Reference Book";
  const meta = document.createElement("div");
  meta.className = "r1b-meta";
  tw.append(eye, title, meta);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "r1b-close";
  closeBtn.setAttribute("data-close", "1");
  closeBtn.setAttribute("aria-label", "Close Reference Book");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", closeRoom1Book);
  hdr.append(tw, closeBtn);

  const tabs = document.createElement("div");
  tabs.className = "r1b-tabs";
  tabs.setAttribute("role", "tablist");
  for (const t of TAB_DEFS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "r1b-tab";
    b.dataset.tab = t.id;
    b.setAttribute("role", "tab");
    b.textContent = t.label;
    b.addEventListener("click", () => {
      activeTab = t.id;
      searchQuery = "";
      render();
    });
    tabs.append(b);
  }

  const subNav = document.createElement("div");
  subNav.className = "r1b-subnav";

  const body = document.createElement("div");
  body.className = "r1b-body";

  const footer = document.createElement("div");
  footer.className = "r1b-footer";
  footer.innerHTML =
    '<span>Verified public &amp; local archive records only — unverified historical goalkeepers are marked "—".</span>' +
    '<span>Press <strong>Esc</strong> or click <strong>×</strong> to return to Room 1</span>';

  book.append(hdr, tabs, subNav, body, footer);
  ov.append(book);
  ov.addEventListener("click", (e) => {
    if (e.target === ov) closeRoom1Book();
  });
  document.body.appendChild(ov);
  window.addEventListener("keydown", handleKeyDownCapture, true);

  overlayEl = ov;
  tabsEl = tabs;
  subNavEl = subNav;
  bodyEl = body;
  metaEl = meta;
}

export function isRoom1BookOpen(): boolean {
  return !!overlayEl && !overlayEl.hidden;
}

export function closeRoom1Book(): void {
  if (!overlayEl) return;
  overlayEl.hidden = true;
}

export function openRoom1Book(tab?: Room1BookTab, view?: SubView): void {
  mountRoom1BookModal();
  if (document.pointerLockElement) document.exitPointerLock();
  if (tab) activeTab = tab;
  if (view) activeView = view;
  if (overlayEl) overlayEl.hidden = false;
  render();
}

function render(): void {
  if (!tabsEl || !subNavEl || !bodyEl || !metaEl) return;
  for (const b of Array.from(tabsEl.querySelectorAll<HTMLButtonElement>(".r1b-tab"))) {
    b.setAttribute("aria-selected", b.dataset.tab === activeTab ? "true" : "false");
  }
  const def = TAB_DEFS.find((t) => t.id === activeTab)!;
  metaEl.textContent = def.label + "  ·  " + def.span;

  subNavEl.innerHTML =
    '<div class="r1b-seg" role="group" aria-label="Book section">' +
    '<button type="button" data-view="bracket" aria-pressed="' + (activeView === "bracket") + '">Bracket &amp; Matchups</button>' +
    '<button type="button" data-view="champions" aria-pressed="' + (activeView === "champions") + '">Champions &amp; Goalkeepers</button>' +
    '<button type="button" data-view="keepers" aria-pressed="' + (activeView === "keepers") + '">Known Goalkeepers</button>' +
    '</div>' +
    (activeView !== "bracket"
      ? '<input type="search" class="r1b-search" id="r1b-q" placeholder="Filter by year, team, or goalkeeper…" value="' + esc(searchQuery) + '" />'
      : "");

  subNavEl.querySelectorAll<HTMLButtonElement>("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeView = btn.dataset.view as SubView;
      render();
    });
  });
  const qEl = subNavEl.querySelector<HTMLInputElement>("#r1b-q");
  qEl?.addEventListener("input", () => {
    searchQuery = qEl.value;
    renderBodyOnly();
  });

  renderBodyOnly();
}

function renderBodyOnly(): void {
  if (!bodyEl) return;
  if (activeView === "bracket") renderBracketSpread();
  else if (activeView === "champions") renderChampionsTable();
  else renderKeepersDirectory();
}

function svgBox(x: number, y: number, w: number, h: number, title: string, sub: string, highlight = false): string {
  const fill = highlight ? "#2d3f54" : "#243242";
  const stroke = highlight ? "#d4b472" : "#8f7545";
  const t = title.length > 27 ? title.slice(0, 26) + "…" : title;
  const s = sub.length > 30 ? sub.slice(0, 29) + "…" : sub;
  return (
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (highlight ? 2 : 1.2) + '"/>' +
    '<text x="' + (x + 10) + '" y="' + (y + 20) + '" fill="#f4ead5" font-size="12.5" font-weight="700" font-family="Montserrat,Arial,sans-serif">' + esc(t) + "</text>" +
    '<text x="' + (x + 10) + '" y="' + (y + 37) + '" fill="#cdb992" font-size="11" font-family="Montserrat,Arial,sans-serif">' + esc(s) + "</text>"
  );
}

function cupGapRow(year: number | string, status: CupGapStatus | "known", columns: number): string {
  const label = status === "unidentified"
    ? '<span class="r1b-empty" title="Winning team not yet identified" aria-label="Winning team not yet identified">—</span>'
    : esc(cupGapLabel(status));
  return '<tr class="r1b-gap" data-cup-gap="' + status + '"><td>' + year + "</td><td>" + label + "</td>" +
    "<td></td>".repeat(columns - 2) + "</tr>";
}

function cupTableRows<T extends { year: number; winner: string }>(
  competition: CupCompetition,
  records: readonly T[],
  matches: (r: T) => boolean,
  renderRow: (r: T) => string,
  columns: number,
  q: string,
): string {
  return cupTimeline(competition, records).map((slot) => {
    if (slot.record) return matches(slot.record) ? renderRow(slot.record) : "";
    const years: number[] = [];
    for (let y = slot.startYear ?? slot.year; y <= slot.year; y++) years.push(y);
    const search = cupYearLabel(slot) + " " + years.join(" ") + " " + (slot.status === "unidentified" ? "not yet identified" : cupGapLabel(slot.status));
    return !q || search.toLowerCase().includes(q) ? cupGapRow(cupYearLabel(slot), slot.status, columns) : "";
  }).join("");
}

function renderCupGapBracket<T extends { year: number; winner: string }>(
  tab: CupCompetition,
  records: readonly T[],
  title: string,
  optionLabel: (r: T) => string,
): boolean {
  if (!bodyEl) return true;
  const slots = cupTimeline(tab, records);
  const selected = slots.find((slot) => slot.year === selectedYear[tab]);
  if (!selected || selected.record) return false;
  bodyEl.innerHTML =
    '<div class="r1b-yearbar"><label for="r1b-yr"><strong>Edition:</strong></label><select id="r1b-yr">' +
    slots.map((slot) => '<option value="' + slot.year + '"' + (slot.year === selected.year ? " selected" : "") + ">" +
      esc(slot.record ? optionLabel(slot.record) : cupYearLabel(slot) + " — " + cupGapLabel(slot.status)) + "</option>").join("") +
    "</select></div>" +
    '<div class="r1b-spread"><div class="r1b-page"><h3>' + cupYearLabel(selected) + " " + esc(title) +
    '</h3><div class="r1b-empty-detail">' + esc(cupGapLabel(selected.status)) + "</div></div>" +
    '<div class="r1b-page"><h3>Archival Edition Notes</h3><p class="r1b-note">' +
    esc(cupGapDescription(selected.status, selected.startYear !== undefined)) + "</p></div></div>";
  bodyEl.querySelector<HTMLSelectElement>("#r1b-yr")?.addEventListener("change", (e) => {
    selectedYear[tab] = Number((e.target as HTMLSelectElement).value);
    renderBracketSpread();
  });
  return true;
}

function renderBracketSpread(): void {
  if (!bodyEl) return;

  if (activeTab === "ncaa-men" || activeTab === "ncaa-women") {
    const gender = activeTab === "ncaa-men" ? "men" : "women";
    const recs = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === gender);
    const years = Array.from(new Set(recs.map((r) => r.year))).sort((a, b) => b - a);
    if (!years.includes(selectedYear[activeTab])) selectedYear[activeTab] = years[0];
    const yr = selectedYear[activeTab];
    const yrRecs = recs.filter((r) => r.year === yr);

    const byRole = (role: Room1CollegeRecord["role"]) => yrRecs.filter((r) => r.role === role);
    const champs = byRole("National Champion");
    const runners = byRole("Runner-Up");
    const semis = byRole("Semifinalist");
    const seeds = [
      ...byRole("1st Seed").map((r) => ({ seed: "#1 Seed", r })),
      ...byRole("2nd Seed").map((r) => ({ seed: "#2 Seed", r })),
      ...byRole("3rd Seed").map((r) => ({ seed: "#3 Seed", r })),
      ...byRole("4th Seed").map((r) => ({ seed: "#4 Seed", r })),
    ];

    const cSchool = champs[0]?.school ?? "—";
    const cGk = champs.map((r) => r.keeper).join(" / ") || "—";
    const rSchool = runners[0]?.school ?? "—";
    const rGk = runners.map((r) => r.keeper).join(" / ") || "—";
    const semiSchools = Array.from(new Set(semis.map((r) => r.school)));
    const s1School = semiSchools[0] ?? "Semifinalist";
    const s1Gk = semis.filter((r) => r.school === s1School).map((r) => r.keeper).join(" / ") || "—";
    const s2School = semiSchools[1] ?? "Semifinalist";
    const s2Gk = semis.filter((r) => r.school === s2School).map((r) => r.keeper).join(" / ") || "—";

    const svg =
      '<svg viewBox="0 0 640 310" role="img" aria-label="College Cup Final Four bracket">' +
      '<text x="16" y="22" fill="#c9ac72" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">COLLEGE CUP SEMIFINALISTS</text>' +
      '<text x="236" y="22" fill="#c9ac72" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">FINALISTS</text>' +
      '<text x="448" y="22" fill="#d4b472" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">NATIONAL CHAMPION</text>' +
      // Lines
      '<path d="M196 68 H218 V116 H232 M196 144 H218 V116 M196 206 H218 V246 H232 M196 276 H218 V246 M414 116 H432 V180 H446 M414 246 H432 V180" fill="none" stroke="#a98a52" stroke-width="2"/>' +
      svgBox(16, 44, 180, 48, cSchool, "GK: " + cGk) +
      svgBox(16, 120, 180, 48, s1School, "GK: " + s1Gk) +
      svgBox(16, 182, 180, 48, rSchool, "GK: " + rGk) +
      svgBox(16, 252, 180, 48, s2School, "GK: " + s2Gk) +
      svgBox(232, 92, 182, 48, cSchool + " (W)", "GK: " + cGk, true) +
      svgBox(232, 222, 182, 48, rSchool + " (RU)", "GK: " + rGk) +
      svgBox(446, 154, 180, 54, cSchool, "Champion GK: " + cGk, true) +
      "</svg>";

    const seedListHtml = seeds.length
      ? seeds.map((s) => '<li><span class="r1b-pill">' + s.seed + '</span> <strong>' + esc(s.r.school) + '</strong> — ' + esc(s.r.keeper) + "</li>").join("")
      : '<li class="r1b-unv">Top-four national seeds not recorded for this season.</li>';

    bodyEl.innerHTML =
      '<div class="r1b-yearbar"><label for="r1b-yr"><strong>Edition:</strong></label><select id="r1b-yr">' +
      years.map((y) => '<option value="' + y + '"' + (y === yr ? " selected" : "") + ">" + y + " NCAA D1 College Cup</option>").join("") +
      "</select></div>" +
      '<div class="r1b-spread">' +
      '<div class="r1b-page"><h3>' + yr + " College Cup Final Four</h3><div class='r1b-bracket-box'>" + svg + "</div></div>" +
      '<div class="r1b-page"><h3>Known Goalkeepers &amp; Seeds (' + yr + ')</h3>' +
      '<p class="r1b-note">Compiled directly from the Room 1 Division I archive (' + yrRecs.length + ' verified records for ' + yr + ').</p>' +
      '<ul style="margin:0;padding-left:18px;line-height:1.8;font-family:Montserrat,Arial,sans-serif;font-size:12.5px">' + seedListHtml + "</ul></div></div>";

    bodyEl.querySelector<HTMLSelectElement>("#r1b-yr")?.addEventListener("change", (e) => {
      selectedYear[activeTab] = Number((e.target as HTMLSelectElement).value);
      renderBracketSpread();
    });
    return;
  }

  if (activeTab === "usoc") {
    if (renderCupGapBracket("usoc", ROOM1_USOC_CHAMPIONS, "Lamar Hunt U.S. Open Cup",
      (r) => r.season + " — " + r.winner + (r.goalkeeper ? " (GK: " + r.goalkeeper + ")" : ""))) return;
    const years = cupTimeline("usoc", ROOM1_USOC_CHAMPIONS).map((r) => r.year);
    if (!years.includes(selectedYear.usoc)) selectedYear.usoc = years[0];
    const yr = selectedYear.usoc;
    const rec = ROOM1_USOC_CHAMPIONS.find((r) => r.year === yr)!;

    const svg =
      '<svg viewBox="0 0 640 240" role="img" aria-label="U.S. Open Cup final matchup">' +
      '<text x="20" y="24" fill="#c9ac72" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">U.S. OPEN CUP FINALISTS (' + esc(rec.season) + ")</text>" +
      '<text x="396" y="24" fill="#d4b472" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">CHAMPION</text>' +
      '<path d="M310 74 H352 V124 H392 M310 174 H352 V124" fill="none" stroke="#a98a52" stroke-width="2.2"/>' +
      svgBox(20, 48, 290, 52, rec.winner, "GK: " + (rec.goalkeeper ?? "— (Unverified)"), true) +
      svgBox(20, 148, 290, 52, rec.runnerUp ?? "Runner-up unrecorded", "GK: " + (rec.runnerUpGoalkeeper ?? "— (Unverified)")) +
      svgBox(392, 96, 228, 58, rec.winner, "Final: " + (rec.score ?? "—"), true) +
      "</svg>";

    bodyEl.innerHTML =
      '<div class="r1b-yearbar"><label for="r1b-yr"><strong>Edition:</strong></label><select id="r1b-yr">' +
      years.map((y) => {
        const r = ROOM1_USOC_CHAMPIONS.find((x) => x.year === y);
        const gap = cupTimeline("usoc", ROOM1_USOC_CHAMPIONS, y, y)[0];
        const label = r ? r.season + " — " + r.winner + (r.goalkeeper ? " (GK: " + r.goalkeeper + ")" : "") : y + " — " + (gap.status !== "known" ? cupGapLabel(gap.status) : "—");
        return '<option value="' + y + '"' + (y === yr ? " selected" : "") + ">" + esc(label) + "</option>";
      }).join("") +
      "</select></div>" +
      '<div class="r1b-spread">' +
      '<div class="r1b-page"><h3>' + esc(rec.season) + ' Lamar Hunt U.S. Open Cup Final</h3><div class="r1b-bracket-box">' + svg + '</div></div>' +
      '<div class="r1b-page"><h3>Archival Edition Notes</h3>' +
      '<p class="r1b-note">All 111 finals (1914–2026) are cataloged with verified winners, runners-up, and final scores. Starting final goalkeepers are verified for 2010–2026; earlier editions and early-round brackets await archival digitization.</p>' +
      '<table class="r1b-table"><tbody>' +
      '<tr><th>Champion</th><td><strong>' + esc(rec.winner) + "</strong></td></tr>" +
      '<tr><th>Winning GK</th><td>' + (rec.goalkeeper ? '<span class="r1b-gk">' + esc(rec.goalkeeper) + "</span>" : '<span class="r1b-unv">— (Archival record pending)</span>') + "</td></tr>" +
      '<tr><th>Runner-Up</th><td>' + esc(rec.runnerUp ?? "—") + "</td></tr>" +
      '<tr><th>Runner-Up GK</th><td>' + (rec.runnerUpGoalkeeper ? '<span class="r1b-gk">' + esc(rec.runnerUpGoalkeeper) + "</span>" : '<span class="r1b-unv">—</span>') + "</td></tr>" +
      '<tr><th>Final Score</th><td>' + esc(rec.score ?? "—") + "</td></tr>" +
      "</tbody></table></div></div>";

    bodyEl.querySelector<HTMLSelectElement>("#r1b-yr")?.addEventListener("change", (e) => {
      selectedYear.usoc = Number((e.target as HTMLSelectElement).value);
      renderBracketSpread();
    });
    return;
  }

  if (activeTab === "usasa-open") {
    const years = ROOM1_USASA_OPEN_CHAMPIONS.map((r) => r.year).sort((a, b) => b - a);
    if (!years.includes(selectedYear["usasa-open"])) selectedYear["usasa-open"] = years[0];
    const yr = selectedYear["usasa-open"];
    const rec = ROOM1_USASA_OPEN_CHAMPIONS.find((r) => r.year === yr)!;
    const semis = rec.semifinalists ?? [];

    const svg =
      '<svg viewBox="0 0 640 250" role="img" aria-label="USASA National Women&#39;s Open final">' +
      '<text x="20" y="24" fill="#c9ac72" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">USASA WOMEN&#39;S OPEN FINAL (' + yr + ")</text>" +
      '<text x="396" y="24" fill="#d4b472" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">CHAMPION</text>' +
      '<path d="M310 78 H352 V128 H392 M310 178 H352 V128" fill="none" stroke="#a98a52" stroke-width="2.2"/>' +
      svgBox(20, 52, 290, 52, rec.winner, "GK: " + (rec.goalkeeper ?? "— (Unverified)"), true) +
      svgBox(20, 152, 290, 52, rec.runnerUp ?? "Runner-up unrecorded", "GK: — (Unverified)") +
      svgBox(392, 100, 228, 56, rec.winner, "Score: " + (rec.score ?? "Round-robin / N/A"), true) +
      "</svg>";

    bodyEl.innerHTML =
      '<div class="r1b-yearbar"><label for="r1b-yr"><strong>Edition:</strong></label><select id="r1b-yr">' +
      years.map((y) => {
        const r = ROOM1_USASA_OPEN_CHAMPIONS.find((x) => x.year === y)!;
        return '<option value="' + y + '"' + (y === yr ? " selected" : "") + ">" + y + " — " + esc(r.winner) + "</option>";
      }).join("") +
      "</select></div>" +
      '<div class="r1b-spread">' +
      '<div class="r1b-page"><h3>' + yr + " USASA National Women's Open</h3><div class='r1b-bracket-box'>" + svg + "</div></div>" +
      '<div class="r1b-page"><h3>Recorded Top Four &amp; Format</h3>' +
      '<p class="r1b-note">Run by USASA from 1996 to 2016 (known as the Women&#39;s Cup from 2009–2012). ' + esc(rec.formatNote ?? "Knockout finals following regional play.") + "</p>" +
      (semis.length
        ? '<p style="font-family:Montserrat,Arial,sans-serif;font-size:12.5px"><strong>Other recorded Top Four / Group clubs:</strong> ' + semis.map(esc).join(", ") + "</p>"
        : '<p class="r1b-unv" style="font-family:Montserrat,Arial,sans-serif;font-size:12.5px">Earlier-round bracket matchups and goalkeeper lineups are not yet digitized in the archive.</p>') +
      "</div></div>";

    bodyEl.querySelector<HTMLSelectElement>("#r1b-yr")?.addEventListener("change", (e) => {
      selectedYear["usasa-open"] = Number((e.target as HTMLSelectElement).value);
      renderBracketSpread();
    });
    return;
  }

  // USASA National Women's Amateur Cup
  if (renderCupGapBracket("usasa-amateur", ROOM1_USASA_AMATEUR_CHAMPIONS, "USASA National Women's Amateur",
    (r) => r.year + " — " + r.winner)) return;
  const amateurSlots = cupTimeline("usasa-amateur", ROOM1_USASA_AMATEUR_CHAMPIONS);
  const years = amateurSlots.map((r) => r.year);
  if (!years.includes(selectedYear["usasa-amateur"])) selectedYear["usasa-amateur"] = years[0];
  const yr = selectedYear["usasa-amateur"];
  const rec = ROOM1_USASA_AMATEUR_CHAMPIONS.find((r) => r.year === yr)!;

  const svg =
    '<svg viewBox="0 0 640 210" role="img" aria-label="USASA Women&#39;s Amateur champion">' +
    '<text x="20" y="26" fill="#c9ac72" font-size="11" font-weight="700" font-family="Montserrat,Arial,sans-serif">USASA NATIONAL WOMEN&#39;S AMATEUR CUP (' + yr + ")</text>" +
    svgBox(20, 56, 260, 54, "Early-Round Bracket", "Archival match sheets pending") +
    '<path d="M280 83 H346" fill="none" stroke="#a98a52" stroke-width="2.2" stroke-dasharray="6 4"/>' +
    svgBox(346, 52, 272, 62, rec.winner + (rec.state ? " (" + rec.state + ")" : ""), "Champion GK: " + (rec.goalkeeper ?? "— (Unverified)"), true) +
    '<text x="20" y="158" fill="#cdb992" font-size="12" font-family="Montserrat,Arial,sans-serif">Era: ' + esc(rec.era) + (rec.note ? " · " + esc(rec.note) : "") + "</text>" +
    "</svg>";

  bodyEl.innerHTML =
    '<div class="r1b-yearbar"><label for="r1b-yr"><strong>Edition:</strong></label><select id="r1b-yr">' +
    years.map((y) => {
      const r = ROOM1_USASA_AMATEUR_CHAMPIONS.find((x) => x.year === y);
      const gap = amateurSlots.find((s) => s.year === y)!;
      const label = r ? r.winner : gap.status !== "known" ? cupGapLabel(gap.status) : "—";
      return '<option value="' + y + '"' + (y === yr ? " selected" : "") + ">" + cupYearLabel(gap) + " — " + esc(label) + "</option>";
    }).join("") +
    "</select></div>" +
    '<div class="r1b-spread">' +
    '<div class="r1b-page"><h3>' + yr + " USASA National Women's Amateur</h3><div class='r1b-bracket-box'>" + svg + "</div></div>" +
    '<div class="r1b-page"><h3>Historical Context</h3>' +
    '<p class="r1b-note">Founded in 1980, the USASA National Women&#39;s Amateur Cup served as the top national club cup for U.S. women&#39;s soccer until the Women&#39;s Open launched in 1996. Not held at the national finals weekend from 2009–2012; revived in 2023.</p>' +
    '<p style="font-family:Montserrat,Arial,sans-serif;font-size:12.5px">35 documented championship editions are cataloged here. Full historical brackets and goalkeeper lineups await archival digitization.</p>' +
    "</div></div>";

  bodyEl.querySelector<HTMLSelectElement>("#r1b-yr")?.addEventListener("change", (e) => {
    selectedYear["usasa-amateur"] = Number((e.target as HTMLSelectElement).value);
    renderBracketSpread();
  });
}

function renderChampionsTable(): void {
  if (!bodyEl) return;
  const q = searchQuery.trim().toLowerCase();

  if (activeTab === "usoc") {
    const matches = (r: (typeof ROOM1_USOC_CHAMPIONS)[number]): boolean =>
      !q || String(r.year).includes(q) || r.winner.toLowerCase().includes(q) || (r.goalkeeper ?? "").toLowerCase().includes(q) || (r.runnerUp ?? "").toLowerCase().includes(q);
    const rows = [...ROOM1_USOC_CHAMPIONS].reverse().filter(matches);
    bodyEl.innerHTML =
      '<p class="r1b-note"><strong>' + rows.length + '</strong> of ' + ROOM1_USOC_CHAMPIONS.length + ' Men&#39;s U.S. Open Cup editions shown (1914–2026). 2020 and 2021 were canceled during the COVID-19 pandemic. Starting final goalkeepers verified for 2010–2026; earlier editions marked &ldquo;&mdash;&rdquo;.</p>' +
      '<table class="r1b-table"><thead><tr><th>Season</th><th>Champion</th><th>Winning Goalkeeper</th><th>Runner-Up</th><th>Score</th></tr></thead><tbody>' +
      cupTableRows("usoc", ROOM1_USOC_CHAMPIONS, matches, (r) => (
        "<tr><td>" + esc(r.season) + "</td><td><strong>" + esc(r.winner) + "</strong></td><td>" +
        (r.goalkeeper ? '<span class="r1b-gk">' + esc(r.goalkeeper) + "</span>" : '<span class="r1b-unv">—</span>') +
        "</td><td>" + esc(r.runnerUp ?? "—") + "</td><td>" + esc(r.score ?? "—") + "</td></tr>"
      ), 5, q) +
      "</tbody></table>";
    return;
  }

  if (activeTab === "usasa-open") {
    const rows = [...ROOM1_USASA_OPEN_CHAMPIONS].reverse().filter((r) =>
      !q || String(r.year).includes(q) || r.winner.toLowerCase().includes(q) || (r.goalkeeper ?? "").toLowerCase().includes(q) || (r.runnerUp ?? "").toLowerCase().includes(q),
    );
    bodyEl.innerHTML =
      '<p class="r1b-note"><strong>' + rows.length + '</strong> of ' + ROOM1_USASA_OPEN_CHAMPIONS.length + " USASA National Women's Open editions (1996–2016). Goalkeeper match lineups are not yet digitized in the archive.</p>" +
      '<table class="r1b-table"><thead><tr><th>Year</th><th>Champion</th><th>Winning Goalkeeper</th><th>Runner-Up</th><th>Score / Format</th></tr></thead><tbody>' +
      rows.map((r) =>
        "<tr><td>" + r.year + "</td><td><strong>" + esc(r.winner) + '</strong></td><td>' + (r.goalkeeper ? '<span class="r1b-gk">' + esc(r.goalkeeper) + '</span>' : '<span class="r1b-unv">—</span>') + '</td><td>' +
        esc(r.runnerUp ?? "—") + "</td><td>" + esc(r.score ?? r.formatNote ?? "—") + "</td></tr>",
      ).join("") +
      "</tbody></table>";
    return;
  }

  if (activeTab === "usasa-amateur") {
    const matches = (r: (typeof ROOM1_USASA_AMATEUR_CHAMPIONS)[number]): boolean =>
      !q || String(r.year).includes(q) || r.winner.toLowerCase().includes(q) || (r.goalkeeper ?? "").toLowerCase().includes(q) || (r.state ?? "").toLowerCase().includes(q);
    const rows = [...ROOM1_USASA_AMATEUR_CHAMPIONS].reverse().filter(matches);
    bodyEl.innerHTML =
      '<p class="r1b-note"><strong>' + rows.length + '</strong> of ' + ROOM1_USASA_AMATEUR_CHAMPIONS.length + " documented USASA National Women's Amateur Cup champions (1980–2026; not held 2009–2012; 2015–2022 unrecorded in USASA summary). Dashed slots mark years whose winning team has not yet been identified. Goalkeepers marked &ldquo;&mdash;&rdquo; pending archival match sheets.</p>" +
      '<table class="r1b-table"><thead><tr><th>Year</th><th>Champion</th><th>State</th><th>Winning Goalkeeper</th><th>Era</th></tr></thead><tbody>' +
      cupTableRows("usasa-amateur", ROOM1_USASA_AMATEUR_CHAMPIONS, matches, (r) => (
        "<tr><td>" + r.year + "</td><td><strong>" + esc(r.winner) + "</strong>" + (r.note ? ' <span class="r1b-unv">(' + esc(r.note) + ")</span>" : "") +
        "</td><td>" + esc(r.state ?? "—") + '</td><td>' + (r.goalkeeper ? '<span class="r1b-gk">' + esc(r.goalkeeper) + '</span>' : '<span class="r1b-unv">—</span>') + '</td><td><span class="r1b-pill">' + esc(r.era) + "</span></td></tr>"
      ), 5, q) +
      "</tbody></table>";
    return;
  }

  // NCAA D1 Men's or Women's
  const gender = activeTab === "ncaa-men" ? "men" : "women";
  const champs = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === gender && r.role === "National Champion")
    .sort((a, b) => b.year - a.year)
    .filter((r) => !q || String(r.year).includes(q) || r.school.toLowerCase().includes(q) || r.keeper.toLowerCase().includes(q));
  bodyEl.innerHTML =
    '<p class="r1b-note"><strong>' + champs.length + "</strong> verified " + (gender === "men" ? "Men's" : "Women's") + " NCAA Division I National Champion goalkeeper entries.</p>" +
    '<table class="r1b-table"><thead><tr><th>Year</th><th>Champion School</th><th>Winning Goalkeeper</th><th>Division</th></tr></thead><tbody>' +
    champs.map((r) =>
      "<tr><td>" + r.year + "</td><td><strong>" + esc(r.school) + '</strong></td><td><span class="r1b-gk">' + esc(r.keeper) + "</span></td><td>NCAA D1</td></tr>",
    ).join("") +
    "</tbody></table>";
}

function renderKeepersDirectory(): void {
  if (!bodyEl) return;
  const q = searchQuery.trim().toLowerCase();

  if (activeTab === "usoc") {
    const entries: { year: number; keeper: string; club: string; role: string }[] = [];
    for (const r of [...ROOM1_USOC_CHAMPIONS].reverse()) {
      if (r.goalkeeper) entries.push({ year: r.year, keeper: r.goalkeeper, club: r.winner, role: "Champion" });
      if (r.runnerUpGoalkeeper && r.runnerUp) entries.push({ year: r.year, keeper: r.runnerUpGoalkeeper, club: r.runnerUp, role: "Runner-Up" });
    }
    const filtered = entries.filter((e) => !q || String(e.year).includes(q) || e.keeper.toLowerCase().includes(q) || e.club.toLowerCase().includes(q));
    bodyEl.innerHTML =
      '<p class="r1b-note"><strong>' + filtered.length + "</strong> verified Men's U.S. Open Cup Final goalkeepers (2010–2026). Pre-2010 final goalkeepers will be added as archival match reports are imported.</p>" +
      '<table class="r1b-table"><thead><tr><th>Year</th><th>Goalkeeper</th><th>Club</th><th>Finish</th></tr></thead><tbody>' +
      filtered.map((e) =>
        "<tr><td>" + e.year + '</td><td><span class="r1b-gk">' + esc(e.keeper) + "</span></td><td>" + esc(e.club) + '</td><td><span class="r1b-pill">' + esc(e.role) + "</span></td></tr>",
      ).join("") +
      "</tbody></table>";
    return;
  }

  if (activeTab === "usasa-open" || activeTab === "usasa-amateur") {
    const label = activeTab === "usasa-open" ? "USASA National Women's Open" : "USASA National Women's Amateur Cup";
    const known = (activeTab === "usasa-open" ? ROOM1_USASA_OPEN_CHAMPIONS : ROOM1_USASA_AMATEUR_CHAMPIONS)
      .filter((r) => r.goalkeeper)
      .slice()
      .sort((a, b) => b.year - a.year)
      .filter((r) => !q || String(r.year).includes(q) || (r.goalkeeper ?? "").toLowerCase().includes(q) || r.winner.toLowerCase().includes(q));
    if (known.length) {
      bodyEl.innerHTML =
        '<p class="r1b-note"><strong>' + known.length + '</strong> verified ' + label + ' champion goalkeeper ' + (known.length === 1 ? 'entry' : 'entries') + '. Other editions are marked &ldquo;&mdash;&rdquo; until archival match sheets are digitized; no unverified names are guessed or listed.</p>' +
        '<table class="r1b-table"><thead><tr><th>Year</th><th>Goalkeeper</th><th>Champion Club</th><th>Finish</th></tr></thead><tbody>' +
        known.map((r) =>
          "<tr><td>" + r.year + '</td><td><span class="r1b-gk">' + esc(r.goalkeeper ?? "") + "</span></td><td>" + esc(r.winner) + '</td><td><span class="r1b-pill">Champion</span></td></tr>',
        ).join("") +
        "</tbody></table>";
      return;
    }
    bodyEl.innerHTML =
      '<p class="r1b-note"><strong>Archival Goalkeeper Directory Pending:</strong> Verified winning clubs for the ' + label +
      " are cataloged under <em>Champions &amp; Goalkeepers</em>, but individual goalkeeper match sheets for these amateur &amp; semi-pro finals are not yet digitized in the archive. No unverified names are guessed or listed.</p>";
    return;
  }

  const gender = activeTab === "ncaa-men" ? "men" : "women";
  const rows = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === gender)
    .sort((a, b) => b.year - a.year || a.keeper.localeCompare(b.keeper))
    .filter((r) => !q || String(r.year).includes(q) || r.keeper.toLowerCase().includes(q) || r.school.toLowerCase().includes(q) || r.role.toLowerCase().includes(q));
  const uniqueGks = new Set(rows.map((r) => r.keeper)).size;
  bodyEl.innerHTML =
    '<p class="r1b-note"><strong>' + uniqueGks + "</strong> unique known goalkeepers across <strong>" + rows.length + "</strong> tournament appearances (" + (gender === "men" ? "Men's" : "Women's") + " NCAA D1 College Cup).</p>" +
    '<table class="r1b-table"><thead><tr><th>Year</th><th>Goalkeeper</th><th>School</th><th>Tournament Role</th></tr></thead><tbody>' +
    rows.map((r) =>
      "<tr><td>" + r.year + '</td><td><span class="r1b-gk">' + esc(r.keeper) + "</span></td><td>" + esc(r.school) + '</td><td><span class="r1b-pill">' + esc(r.role) + "</span></td></tr>",
    ).join("") +
    "</tbody></table>";
}
