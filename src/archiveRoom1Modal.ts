import {
  ROOM1_COLLEGE_RECORDS,
  ROOM1_D1_COVERAGE,
  ROOM1_D1_HELD_BACK,
  ROOM1_USOC_EDITIONS,
  ROOM1_USOC_MODAL_NOTE,
  room1EraOf,
  room1UsocBracket,
  type Room1Gender,
} from "./archiveRoom1Data";
import { openRoom1Book } from "./archiveRoom1BookModal";
import { ROOM1_USASA_AMATEUR_CHAMPIONS, ROOM1_USASA_OPEN_CHAMPIONS, ROOM1_USOC_CHAMPIONS } from "./archiveRoom1CupsData";
import { cupGapLabel, cupTimeline, cupYearLabel, type CupCompetition } from "./archiveRoom1CupTimeline";

import { ROOM1_D1_LEAGUES, type Room1LeagueId } from "./archiveRoom1LeaguesData";

export type Room1Tab = "college" | "usoc" | "overview" | "leagues";

let overlayEl: HTMLDivElement | null = null;
let bodyEl: HTMLDivElement | null = null;
let titleEl: HTMLHeadingElement | null = null;
let subEl: HTMLDivElement | null = null;
let tabsEl: HTMLDivElement | null = null;
let styleInjected = false;
let activeTab: Room1Tab = "overview";
let activeLeague: Room1LeagueId | "all" = "all";

const state = {
  gender: "men" as Room1Gender,
  era: "all",
  school: "all",
  role: "all",
  query: "",
  season: "",
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function injectStyles(): void {
  if (styleInjected) return;
  styleInjected = true;
  const st = document.createElement("style");
  st.id = "r1-modal-styles";
  st.textContent = `
.r1-league-pick{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 14px;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif}
.r1-league-pick button{border:1px solid #a98a52;background:#ece1cc;color:#263445;padding:7px 14px;border-radius:999px;cursor:pointer;font-weight:700;font-size:12.5px}
.r1-league-pick button[aria-pressed="true"]{background:#5e412c;color:#f6efe2;border-color:#5e412c}
.r1-league{margin:0 0 22px}
.r1-league h3{margin:0 0 2px;font-size:21px;color:#263445}
.r1-league .r1-league-basis{font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12.5px;color:#6b5636;margin:0 0 8px}
.r1-league td.r1-undoc{color:#7a6c58;font-style:italic}
.r1-modal-overlay{position:fixed;inset:0;z-index:950;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(14,20,28,.78);backdrop-filter:blur(4px);font-family:Georgia,"Times New Roman",serif;color:#241c15}
.r1-modal-overlay[hidden]{display:none}
.r1-modal-sheet{width:min(1040px,96vw);max-height:90vh;display:flex;flex-direction:column;background:#f6efe2;border:2px solid #a98a52;border-radius:10px;box-shadow:0 24px 64px rgba(0,0,0,.55);overflow:hidden}
.r1-modal-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 24px;background:#263445;color:#f1e5c9;border-bottom:3px solid #a98a52}
.r1-modal-sub{font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#b5975c}
.r1-modal-title{margin:4px 0 0;font-size:26px;font-weight:600}
.r1-modal-close{background:transparent;border:1px solid #a98a52;color:#f1e5c9;font-size:26px;line-height:1;width:40px;height:40px;border-radius:6px;cursor:pointer}
.r1-tabs{display:flex;gap:6px;padding:10px 24px 0;background:#ece1cc;border-bottom:1px solid rgba(169,138,82,.45);font-family:Montserrat,"Helvetica Neue",Arial,sans-serif}
.r1-tab{border:1px solid #a98a52;border-bottom:none;background:#e3d6be;color:#263445;padding:9px 16px;border-radius:7px 7px 0 0;cursor:pointer;font-weight:700;font-size:13px}
.r1-tab[aria-selected="true"]{background:#263445;color:#f1e5c9}
.r1-modal-body{padding:18px 24px 24px;overflow:auto}
.r1-note{font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12.5px;line-height:1.5;color:#4d4336;background:#ece1cc;border-left:4px solid #a98a52;padding:10px 12px;border-radius:4px;margin:0 0 14px}
.r1-filters{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif}
.r1-filters select,.r1-filters input{padding:7px 10px;border-radius:6px;border:1px solid #a98a52;background:#faf5ea;color:#261d16;font-size:13px;font-family:inherit}
.r1-seg{display:inline-flex;border:1px solid #a98a52;border-radius:6px;overflow:hidden}
.r1-seg button{border:0;background:#faf5ea;color:#263445;padding:7px 14px;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
.r1-seg button[aria-pressed="true"]{background:#263445;color:#f1e5c9}
.r1-count{font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12px;color:#5d4d3c;margin-left:auto}
.r1-table{width:100%;border-collapse:collapse;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:13px}
.r1-table th{position:sticky;top:0;background:#263445;color:#f1e5c9;text-align:left;padding:8px 10px;font-weight:600}
.r1-table td{padding:7px 10px;border-bottom:1px solid rgba(169,138,82,.35)}
.r1-table tr:nth-child(even) td{background:#f0e6d3}
.r1-cups{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:22px}
.r1-cups h3{font-size:18px;margin:0 0 8px;color:#263445}
.r1-cups .r1-table{font-size:12px;table-layout:fixed}
.r1-cups .r1-table th:first-child{width:48px}
.r1-cups .r1-table td,.r1-cups .r1-table th{padding:5px 6px;overflow-wrap:anywhere}
.r1-cups .r1-table th{position:static}
.r1-cup-scroll{max-height:440px;overflow:auto;border:1px solid rgba(169,138,82,.4)}
.r1-cup-scroll .r1-table th{position:sticky;top:0}
.r1-cups tr.r1-cup-gap td{background:rgba(38,52,69,.035);color:#6d6252}
.r1-cup-empty{display:block;border:1px dashed rgba(138,111,65,.55);border-radius:3px;padding:0 6px;color:#6d6252}
@media(max-width:860px){.r1-cups{grid-template-columns:1fr}}
.r1-role-champ{font-weight:700;color:#6b4e1e}
.r1-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.r1-card{border:1px solid #a98a52;border-radius:8px;background:#faf4e8;padding:16px;cursor:pointer;text-align:left;font:inherit;color:inherit}
.r1-card h3{margin:0 0 6px;color:#263445;font-size:19px}
.r1-card p{margin:0;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:13px;color:#4d4336;line-height:1.45}
.r1-bracket{overflow:auto;border:1px solid rgba(169,138,82,.5);border-radius:8px;background:#1e2833;padding:10px}
.r1-bracket svg{display:block;min-width:900px;width:100%;height:auto}
.r1-forthcoming{display:inline-block;margin:8px 0 12px;padding:6px 12px;border-radius:999px;background:#263445;color:#f1e5c9;font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:12.5px;letter-spacing:.04em}
`;
  document.head.appendChild(st);
}

export function mountArchiveRoom1Modal(): void {
  if (overlayEl) return;
  injectStyles();
  const ov = document.createElement("div");
  ov.className = "r1-modal-overlay";
  ov.hidden = true;
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", "Archive Room 1 — The Big Tournament");

  const sheet = document.createElement("div");
  sheet.className = "r1-modal-sheet";
  const hdr = document.createElement("div");
  hdr.className = "r1-modal-header";
  const tw = document.createElement("div");
  const sub = document.createElement("div");
  sub.className = "r1-modal-sub";
  sub.textContent = "Archive Room 1 · Men's & Women's D1 College Cup · U.S. Open Cup";
  const title = document.createElement("h2");
  title.className = "r1-modal-title";
  title.textContent = "The Big Tournament";
  tw.append(sub, title);
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "r1-modal-close";
  closeBtn.setAttribute("data-close", "1");
  closeBtn.setAttribute("aria-label", "Close");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", closeArchiveRoom1Modal);
  const bookBtn = document.createElement("button");
  bookBtn.type = "button";
  bookBtn.style.cssText = "background:#a98a52;border:1px solid #c9ac72;color:#1e2833;font-family:Montserrat,Arial,sans-serif;font-weight:700;font-size:12px;padding:8px 12px;border-radius:6px;cursor:pointer;margin-left:auto;align-self:center;";
  bookBtn.textContent = "Open Reference Book";
  bookBtn.addEventListener("click", () => {
    closeArchiveRoom1Modal();
    openRoom1Book(activeTab === "college" ? "ncaa-women" : "usoc", "bracket");
  });
  hdr.append(tw, bookBtn, closeBtn);

  const tabs = document.createElement("div");
  tabs.className = "r1-tabs";
  tabs.setAttribute("role", "tablist");
  const tabDefs: [Room1Tab, string][] = [
    ["overview", "Overview"],
    ["college", "D1 College Cup (Men's & Women's)"],
    ["usoc", "U.S. Open Cup Bracket"],
    ["leagues", "D1 Leagues (ASL · NASL · MLS · WUSA · WPS · NWSL)"],
  ];
  for (const [id, label] of tabDefs) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "r1-tab";
    b.dataset.tab = id;
    b.setAttribute("role", "tab");
    b.textContent = label;
    b.addEventListener("click", () => {
      activeTab = id;
      render();
    });
    tabs.append(b);
  }

  const body = document.createElement("div");
  body.className = "r1-modal-body";
  sheet.append(hdr, tabs, body);
  ov.append(sheet);
  ov.addEventListener("click", (e) => {
    if (e.target === ov) closeArchiveRoom1Modal();
  });
  document.body.appendChild(ov);
  overlayEl = ov;
  bodyEl = body;
  titleEl = title;
  subEl = sub;
  tabsEl = tabs;
}

export function isArchiveRoom1ModalOpen(): boolean {
  return !!overlayEl && !overlayEl.hidden;
}

export function closeArchiveRoom1Modal(): void {
  if (!overlayEl) return;
  overlayEl.hidden = true;
}

export function openArchiveRoom1(tab: Room1Tab = "overview", league?: string): void {
  mountArchiveRoom1Modal();
  activeTab = tab;
  if (tab === "leagues") activeLeague = ROOM1_D1_LEAGUES.some((l) => l.id === league) ? (league as Room1LeagueId) : "all";
  if (overlayEl) overlayEl.hidden = false;
  // Free the mouse so the visitor can click tabs, filters and rows in the table.
  // While pointer lock is held, mouse moves keep turning the 3D camera and clicks go to the
  // canvas instead of the table. Leaving the lock released also means closing the table
  // returns straight to WASD walking with a free cursor (Billy t1025u).
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch { /* ignore */ }
  }
  render();
}

function render(): void {
  if (!bodyEl || !tabsEl) return;
  for (const b of Array.from(tabsEl.querySelectorAll<HTMLButtonElement>(".r1-tab"))) {
    b.setAttribute("aria-selected", b.dataset.tab === activeTab ? "true" : "false");
  }
  if (titleEl) titleEl.textContent = activeTab === "college" ? "D1 College Cup Goalkeepers" : activeTab === "usoc" ? "U.S. Open Cup Bracket" : activeTab === "leagues" ? "Division I League Champion Goalkeepers" : "The Big Tournament";
  if (subEl) subEl.textContent = "Archive Room 1 · Men's & Women's D1 College Cup · U.S. Open Cup";
  if (activeTab === "college") renderCollege();
  else if (activeTab === "usoc") renderUsoc();
  else if (activeTab === "leagues") renderLeagues();
  else renderOverview();
}

function renderOverview(): void {
  if (!bodyEl) return;
  const men = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === "men").length;
  const women = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === "women").length;
  bodyEl.innerHTML =
    '<p class="r1-note">Archive Room 1 pairs the NCAA Division I College Cup — men\'s and women\'s — with the U.S. Open Cup bracket. Choose a tab, or use the walls in the room: the south wall holds the College Cup records and the north wall holds the Open Cup bracket.</p>' +
    '<div class="r1-cards">' +
    '<button type="button" class="r1-card" data-go="college"><h3>D1 College Cup (Men\'s &amp; Women\'s)</h3><p>' +
    men + " men's records (" + ROOM1_D1_COVERAGE.menFrom + "–" + ROOM1_D1_COVERAGE.menTo + ") and " + women + " women's records (" + ROOM1_D1_COVERAGE.womenFrom + "–" + ROOM1_D1_COVERAGE.womenTo + ") loaded from local sources. Division I only.</p></button>" +
    '<button type="button" class="r1-card" data-go="usoc"><h3>U.S. Open Cup Bracket</h3><p>' + esc(ROOM1_USOC_MODAL_NOTE) + ".</p></button>" +
    "</div>";
  for (const b of Array.from(bodyEl.querySelectorAll<HTMLButtonElement>("[data-go]"))) {
    b.addEventListener("click", () => {
      activeTab = b.dataset.go as Room1Tab;
      render();
    });
  }
}

function renderCollege(): void {
  if (!bodyEl) return;
  const body = bodyEl;
  const pool = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === state.gender);
  const eras = [...new Set(pool.map((r) => room1EraOf(r.year)))].sort();
  const schools = [...new Set(pool.map((r) => r.school))].sort((a, b) => a.localeCompare(b));
  const roles = [...new Set(pool.map((r) => r.role))];
  if (state.era !== "all" && !eras.includes(state.era)) state.era = "all";
  if (state.school !== "all" && !schools.includes(state.school)) state.school = "all";
  const q = state.query.trim().toLowerCase();
  const list = pool
    .filter((r) => state.era === "all" || room1EraOf(r.year) === state.era)
    .filter((r) => state.school === "all" || r.school === state.school)
    .filter((r) => state.role === "all" || r.role === state.role)
    .filter((r) => !q || r.keeper.toLowerCase().includes(q) || r.school.toLowerCase().includes(q) || String(r.year).includes(q))
    .sort((a, b) => b.year - a.year);
  const opt = (v: string, label: string, cur: string) => '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(label) + "</option>";
  body.innerHTML =
    '<p class="r1-note">' + esc(ROOM1_D1_COVERAGE.note) + "<br>" + esc(ROOM1_D1_COVERAGE.heldBackNote) + " (" + ROOM1_D1_HELD_BACK.length + " source entries held back.)</p>" +
    '<div class="r1-filters">' +
    '<div class="r1-seg" role="group" aria-label="Men or women"><button type="button" data-g="men" aria-pressed="' + (state.gender === "men") + '">Men\'s D1</button><button type="button" data-g="women" aria-pressed="' + (state.gender === "women") + '">Women\'s D1</button></div>' +
    '<select data-f="era" aria-label="Era">' + opt("all", "All eras", state.era) + eras.map((e) => opt(e, e, state.era)).join("") + "</select>" +
    '<select data-f="school" aria-label="School">' + opt("all", "All schools", state.school) + schools.map((s) => opt(s, s, state.school)).join("") + "</select>" +
    '<select data-f="role" aria-label="Role">' + opt("all", "All roles", state.role) + roles.map((s) => opt(s, s, state.role)).join("") + "</select>" +
    '<input data-f="query" type="search" placeholder="Search keeper, school or year" value="' + esc(state.query) + '" aria-label="Search">' +
    '<span class="r1-count">' + list.length + " records</span>" +
    "</div>" +
    '<table class="r1-table"><thead><tr><th>Season</th><th>Role</th><th>Goalkeeper</th><th>School</th></tr></thead><tbody>' +
    (list.length
      ? list.map((r) => "<tr><td>" + r.year + '</td><td class="' + (r.role === "National Champion" ? "r1-role-champ" : "") + '">' + esc(r.role) + "</td><td>" + esc(r.keeper) + "</td><td>" + esc(r.school) + "</td></tr>").join("")
      : '<tr><td colspan="4">No loaded records match these filters.</td></tr>') +
    "</tbody></table>";

  for (const b of Array.from(body.querySelectorAll<HTMLButtonElement>("[data-g]"))) {
    b.addEventListener("click", () => {
      state.gender = b.dataset.g as Room1Gender;
      renderCollege();
    });
  }
  for (const el of Array.from(body.querySelectorAll<HTMLSelectElement>("select[data-f]"))) {
    el.addEventListener("change", () => {
      const f = el.dataset.f as "era" | "school" | "role";
      state[f] = el.value;
      renderCollege();
    });
  }
  const input = body.querySelector<HTMLInputElement>("input[data-f=query]");
  input?.addEventListener("input", () => {
    state.query = input.value;
    const pos = input.selectionStart;
    renderCollege();
    const again = body.querySelector<HTMLInputElement>("input[data-f=query]");
    again?.focus();
    if (pos !== null) again?.setSelectionRange(pos, pos);
  });
}

function bracketSvg(season: string | null): string {
  const { rounds } = room1UsocBracket(season);
  const colW = 190, rowH = 30, top = 50, left = 20;
  const leaves = rounds[0].matches.length * 2;
  const H = top + leaves * rowH + 20;
  const W = left * 2 + colW * (rounds.length + 1);
  const parts: string[] = [];
  const centers: number[][] = [];
  rounds.forEach((rd, ri) => {
    const cs: number[] = [];
    rd.matches.forEach((m, i) => {
      const span = leaves / rd.matches.length;
      const yc = top + (i + 0.5) * span * rowH;
      cs.push(yc);
      const x = left + ri * colW;
      const label = (side: string | null) => (side ? esc(side) : "—");
      parts.push('<rect x="' + x + '" y="' + (yc - 22) + '" width="' + (colW - 50) + '" height="20" rx="3" fill="#263445" stroke="#b5975c"/>');
      parts.push('<rect x="' + x + '" y="' + (yc + 2) + '" width="' + (colW - 50) + '" height="20" rx="3" fill="#263445" stroke="#b5975c"/>');
      parts.push('<text x="' + (x + 8) + '" y="' + (yc - 8) + '" fill="#cdbf9f" font-size="12" font-family="Montserrat, Arial, sans-serif">' + label(m.home) + "</text>");
      parts.push('<text x="' + (x + 8) + '" y="' + (yc + 16) + '" fill="#cdbf9f" font-size="12" font-family="Montserrat, Arial, sans-serif">' + label(m.away) + "</text>");
      if (ri < rounds.length) {
        const nx = left + (ri + 1) * colW;
        parts.push('<path d="M' + (x + colW - 50) + " " + yc + " H" + (nx - 14) + '" stroke="#b5975c" fill="none"/>');
      }
    });
    centers.push(cs);
    parts.push('<text x="' + (left + ri * colW) + '" y="28" fill="#f1e5c9" font-size="13" font-weight="600" font-family="Montserrat, Arial, sans-serif">' + esc(rd.round.label.toUpperCase()) + "</text>");
  });
  for (let ri = 0; ri + 1 < centers.length; ri++) {
    const nx = left + (ri + 1) * colW;
    for (let i = 0; i < centers[ri + 1].length; i++) {
      const a = centers[ri][i * 2], b = centers[ri][i * 2 + 1];
      parts.push('<path d="M' + (nx - 14) + " " + a + " V" + b + '" stroke="#b5975c" fill="none"/>');
      parts.push('<path d="M' + (nx - 14) + " " + centers[ri + 1][i] + " H" + nx + '" stroke="#b5975c" fill="none"/>');
    }
  }
  const fx = left + rounds.length * colW;
  const fy = centers[centers.length - 1][0];
  parts.push('<text x="' + fx + '" y="28" fill="#f1e5c9" font-size="13" font-weight="600" font-family="Montserrat, Arial, sans-serif">CHAMPION</text>');
  parts.push('<rect x="' + fx + '" y="' + (fy - 12) + '" width="' + (colW - 60) + '" height="24" rx="3" fill="#263445" stroke="#b5975c"/>');
  parts.push('<text x="' + (fx + 8) + '" y="' + (fy + 4) + '" fill="#cdbf9f" font-size="12" font-family="Montserrat, Arial, sans-serif">—</text>');
  return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="U.S. Open Cup bracket shell">' + parts.join("") + "</svg>";
}

function cupChampionshipLists(): string {
  const list = (
    competition: CupCompetition,
    title: string,
    records: readonly { year: number; winner: string; goalkeeper: string | null }[],
  ): string =>
    '<section data-cup="' + competition + '"><h3>' + esc(title) + '</h3><div class="r1-cup-scroll"><table class="r1-table">' +
    '<thead><tr><th>Year</th><th>Winning team</th><th>Goalkeeper</th></tr></thead><tbody>' +
    cupTimeline(competition, records).map((slot) => {
      if (slot.record) {
        return "<tr><td>" + slot.year + "</td><td>" + esc(slot.record.winner) + "</td><td>" + esc(slot.record.goalkeeper ?? "—") + "</td></tr>";
      }
      const label = slot.status === "unidentified"
        ? '<span class="r1-cup-empty" title="Winning team not yet identified" aria-label="Winning team not yet identified">—</span>'
        : esc(cupGapLabel(slot.status));
      return '<tr class="r1-cup-gap" data-cup-gap="' + slot.status + '"><td>' + cupYearLabel(slot) + "</td><td>" + label + "</td><td></td></tr>";
    }).join("") +
    "</tbody></table></div></section>";
  return '<p class="r1-note">Open &amp; Amateur Cup champions and goalkeepers. Dashed slots mark years whose winning team has not yet been identified.</p><div class="r1-cups">' +
    list("usoc", "Men's U.S. Open Cup", ROOM1_USOC_CHAMPIONS) +
    list("usasa-open", "USASA Women's Open", ROOM1_USASA_OPEN_CHAMPIONS) +
    list("usasa-amateur", "USASA Women's Amateur", ROOM1_USASA_AMATEUR_CHAMPIONS) +
    "</div>";
}

function renderUsoc(): void {
  if (!bodyEl) return;
  const seasons = Object.keys(ROOM1_USOC_EDITIONS).sort();
  const season = state.season && seasons.includes(state.season) ? state.season : null;
  bodyEl.innerHTML =
    cupChampionshipLists() +
    '<div class="r1-forthcoming">' + esc(ROOM1_USOC_MODAL_NOTE) + "</div>" +
    '<p class="r1-note">No structured U.S. Open Cup bracket data is on hand locally yet, so every round below is an empty shell. No teams, scores, winners, dates or goalkeepers are shown until verified data is imported. ' +
    esc("Data forthcoming — bracket shell ready for import") + ".</p>" +
    '<div class="r1-filters"><label for="r1-usoc-season" style="font-size:13px">Season</label><select id="r1-usoc-season" aria-label="Season">' +
    '<option value="">' + (seasons.length ? "Choose a season" : "No seasons imported yet") + "</option>" +
    seasons.map((s) => '<option value="' + esc(s) + '"' + (s === season ? " selected" : "") + ">" + esc(s) + "</option>").join("") +
    "</select></div>" +
    '<div class="r1-bracket">' + bracketSvg(season) + "</div>";
  const sel = bodyEl.querySelector<HTMLSelectElement>("#r1-usoc-season");
  sel?.addEventListener("change", () => {
    state.season = sel.value;
    renderUsoc();
  });
}

function escLeague(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderLeagues(): void {
  if (!bodyEl) return;
  const body = bodyEl;
  const pick: [Room1LeagueId | "all", string][] = [["all", "All six leagues"], ...ROOM1_D1_LEAGUES.map((l) => [l.id, l.abbr] as [Room1LeagueId, string])];
  const shown = ROOM1_D1_LEAGUES.filter((l) => activeLeague === "all" || l.id === activeLeague);
  body.innerHTML =
    '<p class="r1-note">The east wall of Archive Room 1 carries one poster for each Division I professional league: ASL, NASL and MLS (men) and WUSA, WPS and NWSL (women). Each lists the champion club and its goalkeeper, season by season. A dash means the starting goalkeeper is not reliably documented; no name is guessed.</p>' +
    '<div class="r1-league-pick" role="group" aria-label="League">' +
    pick.map(([id, label]) => '<button type="button" data-league="' + id + '" aria-pressed="' + (activeLeague === id) + '">' + escLeague(label) + "</button>").join("") +
    "</div>" +
    shown.map((l) =>
      '<section class="r1-league" data-league-section="' + l.id + '"><h3>' + escLeague(l.abbr + " · " + l.name) + " <small>(" + escLeague(l.span) + " · " + (l.gender === "men" ? "men" : "women") + "'s)</small></h3>" +
      '<p class="r1-league-basis">' + escLeague(l.basis) + "</p>" +
      '<table class="r1-table"><thead><tr><th>Season</th><th>Champion</th><th>Goalkeeper</th><th>Note</th></tr></thead><tbody>' +
      l.seasons.map((s) => '<tr><td>' + escLeague(s.season) + "</td><td>" + escLeague(s.club) + '</td><td' + (s.keeper ? "" : ' class="r1-undoc"') + ">" + escLeague(s.keeper ?? "— not documented") + "</td><td>" + escLeague(s.note ?? "") + "</td></tr>").join("") +
      "</tbody></table>" +
      '<p class="r1-league-basis">' + escLeague(l.footnote) + "<br>Sources: " + escLeague(l.sources) + "</p></section>",
    ).join("");
  for (const b of Array.from(body.querySelectorAll<HTMLButtonElement>("[data-league]"))) {
    b.addEventListener("click", () => {
      activeLeague = b.dataset.league as Room1LeagueId | "all";
      renderLeagues();
    });
  }
}
