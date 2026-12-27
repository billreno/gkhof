import { findRoom4Jersey } from "./archiveRoom4Jerseys";
import { findRoom4Glove } from "./archiveRoom4Gloves";
import {
  ROOM4_GAMES,
  ROOM4_SOURCE_POST,
  findRoom4Game,
  type PlayableMomentId,
  type Room4Era,
  type Room4GameEntry,
} from "./archiveRoom4Data";

let overlayEl: HTMLDivElement | null = null;
let bodyEl: HTMLDivElement | null = null;
let titleEl: HTMLHeadingElement | null = null;
let subEl: HTMLDivElement | null = null;
let styleInjected = false;
let onLaunchPlayable: ((momentId?: PlayableMomentId) => void) | null = null;

export function setRoom4PlayableLauncher(fn: (momentId?: PlayableMomentId) => void): void {
  onLaunchPlayable = fn;
}

function injectStyles(): void {
  if (styleInjected) return;
  styleInjected = true;
  const st = document.createElement("style");
  st.id = "r4-modal-styles";
  st.textContent = `
.r4-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 950;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(24, 18, 13, 0.76);
  backdrop-filter: blur(4px);
  font-family: Georgia, "Times New Roman", serif;
  color: #241c15;
}
.r4-modal-overlay[hidden] { display: none; }
.r4-modal-sheet {
  width: min(860px, 95vw);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: #f6efe2;
  border: 2px solid #b5914f;
  border-radius: 10px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}
.r4-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
  background: #3b2a1e;
  color: #f6efe2;
  border-bottom: 3px solid #b5914f;
}
.r4-modal-sub {
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #d9b773;
  margin-bottom: 4px;
}
.r4-modal-title {
  margin: 0;
  font-size: 24px;
  line-height: 1.25;
  color: #faf3e4;
}
.r4-modal-close {
  cursor: pointer;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 6px;
  border: 1px solid rgba(217, 183, 115, 0.55);
  background: rgba(255, 255, 255, 0.08);
  color: #f6efe2;
  font-size: 20px;
  line-height: 1;
}
.r4-modal-close:hover { background: rgba(217, 183, 115, 0.25); }
.r4-modal-body {
  padding: 22px 24px 26px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.r4-meta-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
}
.r4-pill {
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: #e9ddc7;
  color: #4a3424;
  border: 1px solid rgba(181, 145, 79, 0.45);
}
.r4-pill-accent {
  background: #7c3530;
  color: #faf3e4;
  border-color: #7c3530;
}
.r4-section-label {
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: #8a6830;
  margin-bottom: 4px;
}
.r4-para {
  margin: 0;
  font-size: 16.5px;
  line-height: 1.62;
  color: #241c15;
}
.r4-note-box {
  padding: 12px 14px;
  border-radius: 6px;
  background: #ede2ce;
  border-left: 4px solid #b5914f;
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
  font-size: 12.5px;
  line-height: 1.5;
  color: #4b3d2f;
}
.r4-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
}
.r4-btn {
  cursor: pointer;
  padding: 9px 15px;
  border-radius: 6px;
  border: 1px solid #8f744b;
  background: #efe5d2;
  color: #3a2a1e;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.r4-btn:hover { background: #e3d3b6; }
.r4-btn-primary {
  background: #3b2a1e;
  color: #f6efe2;
  border-color: #b5914f;
}
.r4-btn-primary:hover { background: #523b2a; }
.r4-video-wrap {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #b5914f;
  background: #1a1410;
}
.r4-video-wrap iframe {
  width: 100%;
  height: 100%;
  border: 0;
}
.r4-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 12px 14px;
  border-radius: 8px;
  background: #ece1cc;
  border: 1px solid rgba(181, 145, 79, 0.45);
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
}
.r4-filters select, .r4-filters input {
  padding: 7px 10px;
  border-radius: 6px;
  border: 1px solid #b5914f;
  background: #faf5ea;
  color: #261d16;
  font-size: 13px;
  font-family: inherit;
}
.r4-ledger-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.r4-ledger-row {
  cursor: pointer;
  text-align: left;
  width: 100%;
  padding: 12px 14px;
  border-radius: 7px;
  border: 1px solid rgba(181, 145, 79, 0.4);
  background: #faf4e8;
  display: grid;
  grid-template-columns: 52px 1fr auto;
  gap: 10px;
  align-items: center;
  color: #241c15;
}
.r4-ledger-row:hover {
  background: #f0e4ce;
  border-color: #8f744b;
}
.r4-ledger-rank {
  font-weight: 700;
  font-size: 19px;
  color: #7c3530;
}
.r4-ledger-title {
  font-weight: 700;
  font-size: 16px;
}
.r4-ledger-sub {
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
  font-size: 12px;
  color: #5d4d3c;
  margin-top: 2px;
}
.r4-nav-footer {
  margin-top: 6px;
  padding-top: 14px;
  border-top: 1px solid rgba(143, 116, 75, 0.35);
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
}
`;
  document.head.appendChild(st);
}

export function mountArchiveRoom4Modal(): void {
  if (overlayEl) return;
  injectStyles();
  const ov = document.createElement("div");
  ov.className = "r4-modal-overlay";
  ov.hidden = true;
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");

  const sheet = document.createElement("div");
  sheet.className = "r4-modal-sheet";

  const hdr = document.createElement("div");
  hdr.className = "r4-modal-header";

  const titleWrap = document.createElement("div");
  const sub = document.createElement("div");
  sub.className = "r4-modal-sub";
  const title = document.createElement("h2");
  title.className = "r4-modal-title";
  titleWrap.append(sub, title);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "r4-modal-close";
  closeBtn.setAttribute("data-close", "1");
  closeBtn.setAttribute("aria-label", "Close");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", closeArchiveRoom4Modal);

  hdr.append(titleWrap, closeBtn);

  const body = document.createElement("div");
  body.className = "r4-modal-body";

  sheet.append(hdr, body);
  ov.append(sheet);
  ov.addEventListener("click", (e) => {
    if (e.target === ov) closeArchiveRoom4Modal();
  });

  document.body.appendChild(ov);
  overlayEl = ov;
  bodyEl = body;
  titleEl = title;
  subEl = sub;
}

/** Free the mouse while a Room 4 reading modal is open (same fix as the Room 1 table, Billy t1025u). */
function releasePointerLockForRoom4(): void {
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch { /* ignore */ }
  }
}

export function isArchiveRoom4ModalOpen(): boolean {
  return !!overlayEl && !overlayEl.hidden;
}

export function closeArchiveRoom4Modal(): void {
  if (!overlayEl) return;
  overlayEl.hidden = true;
  if (bodyEl) bodyEl.innerHTML = "";
}

function renderGameDetail(game: Room4GameEntry): void {
  if (!bodyEl || !titleEl || !subEl) return;
  subEl.textContent = `Archive Room 4 · ${game.section} · Entry #${game.rank} of 42`;
  titleEl.textContent = game.displayHeading;
  bodyEl.innerHTML = "";

  const strip = document.createElement("div");
  strip.className = "r4-meta-strip";
  const pills: [string, boolean][] = [
    [`#${game.rank}`, true],
    [game.keeper, false],
    [`vs. ${game.opponent}`, false],
    [game.competition, false],
    [game.team, false],
  ];
  if (game.dateVerified) pills.push([game.dateVerified, false]);
  if (game.confirmedSaveCount !== undefined) {
    pills.push([`${game.confirmedSaveCount} Confirmed Saves`, true]);
  }
  for (const [text, accent] of pills) {
    const sp = document.createElement("span");
    sp.className = accent ? "r4-pill r4-pill-accent" : "r4-pill";
    sp.textContent = text;
    strip.append(sp);
  }
  bodyEl.append(strip);

  if (game.setting) {
    const sec = document.createElement("div");
    const lbl = document.createElement("div");
    lbl.className = "r4-section-label";
    lbl.textContent = "The Setting";
    const p = document.createElement("p");
    p.className = "r4-para";
    p.textContent = game.setting;
    sec.append(lbl, p);
    bodyEl.append(sec);
  }

  if (game.whyItsGreat) {
    const sec = document.createElement("div");
    const lbl = document.createElement("div");
    lbl.className = "r4-section-label";
    lbl.textContent = "Why It's Great";
    const p = document.createElement("p");
    p.className = "r4-para";
    p.textContent = game.whyItsGreat;
    sec.append(lbl, p);
    bodyEl.append(sec);
  }

  if (game.note) {
    const sec = document.createElement("div");
    const lbl = document.createElement("div");
    lbl.className = "r4-section-label";
    lbl.textContent = "Archival Note";
    const p = document.createElement("p");
    p.className = "r4-para";
    p.textContent = game.note;
    sec.append(lbl, p);
    bodyEl.append(sec);
  }

  if (game.correctionNote) {
    const box = document.createElement("div");
    box.className = "r4-note-box";
    box.textContent = "Archive verification note: " + game.correctionNote;
    bodyEl.append(box);
  }

  // Action buttons: Playable launch + verified YouTube embed / watch link
  const actions = document.createElement("div");
  actions.className = "r4-actions";

  if (game.playableMoment && onLaunchPlayable) {
    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "r4-btn r4-btn-primary";
    playBtn.textContent = "★ Step Into the Crease: Play This Moment →";
    const pmId = game.playableMoment;
    playBtn.addEventListener("click", () => {
      closeArchiveRoom4Modal();
      onLaunchPlayable?.(pmId);
    });
    actions.append(playBtn);
  }

  let videoHost: HTMLDivElement | null = null;
  if (game.youtubeId) {
    const embedBtn = document.createElement("button");
    embedBtn.type = "button";
    embedBtn.className = "r4-btn";
    embedBtn.textContent = "▶ Load Verified Match Video";
    embedBtn.addEventListener("click", () => {
      if (videoHost) return;
      videoHost = document.createElement("div");
      videoHost.className = "r4-video-wrap";
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube.com/embed/${game.youtubeId}`;
      iframe.title = game.displayHeading;
      iframe.allow = "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      iframe.allowFullscreen = true;
      videoHost.append(iframe);
      actions.after(videoHost);
      embedBtn.disabled = true;
      embedBtn.textContent = "Video Loaded Below";
    });
    actions.append(embedBtn);

    const ytLink = document.createElement("a");
    ytLink.className = "r4-btn";
    ytLink.href = `https://www.youtube.com/watch?v=${game.youtubeId}`;
    ytLink.target = "_blank";
    ytLink.rel = "noopener noreferrer";
    ytLink.textContent = "Watch on YouTube ↗";
    actions.append(ytLink);
  }

  for (const url of game.linkedVideos) {
    const a = document.createElement("a");
    a.className = "r4-btn";
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "Match Highlights Link ↗";
    actions.append(a);
  }

  if (actions.children.length > 0) bodyEl.append(actions);

  // Navigation footer
  const nav = document.createElement("div");
  nav.className = "r4-nav-footer";

  const prev = findRoom4Game(game.rank - 1);
  const next = findRoom4Game(game.rank + 1);

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "r4-btn";
  prevBtn.disabled = !prev;
  prevBtn.textContent = prev ? `← #${prev.rank} ${prev.keeper}` : "← Start of List";
  if (prev) prevBtn.addEventListener("click", () => renderGameDetail(prev));

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "r4-btn";
  allBtn.textContent = "Browse Full Archive Ledger (42)";
  allBtn.addEventListener("click", () => renderLedger("all"));

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "r4-btn";
  nextBtn.disabled = !next;
  nextBtn.textContent = next ? `#${next.rank} ${next.keeper} →` : "End of List →";
  if (next) nextBtn.addEventListener("click", () => renderGameDetail(next));

  nav.append(prevBtn, allBtn, nextBtn);
  bodyEl.append(nav);
}

function renderLedger(defaultScope: "top10" | "rest" | "all"): void {
  if (!bodyEl || !titleEl || !subEl) return;
  subEl.textContent = `Archive Room 4 · ${ROOM4_SOURCE_POST.site} (${ROOM4_SOURCE_POST.published})`;
  titleEl.textContent =
    defaultScope === "top10" ? "Top 10 US Goalkeeper Performances (#1–#10)" : defaultScope === "rest" ? "Best of the Rest (#11–#42)" : "All 42 Greatest Matches by US National Goalkeepers";
  bodyEl.innerHTML = "";

  let scope: "top10" | "rest" | "all" = defaultScope;
  let era: "all" | Room4Era = "all";
  let teamFilter = "all";
  let query = "";

  const filters = document.createElement("div");
  filters.className = "r4-filters";

  const scopeSel = document.createElement("select");
  scopeSel.innerHTML = `
    <option value="all">All 42 Matches (#1–#42)</option>
    <option value="top10">Top 10 Performances (#1–#10)</option>
    <option value="rest">Best of the Rest (#11–#42)</option>
  `;
  scopeSel.value = scope;

  const eraSel = document.createElement("select");
  eraSel.innerHTML = `
    <option value="all">All Eras</option>
    <option value="1930–1989">1930–1989</option>
    <option value="1990–1999">1990–1999</option>
    <option value="2000–2009">2000–2009</option>
    <option value="2010–2024">2010–2024</option>
  `;

  const teamSel = document.createElement("select");
  teamSel.innerHTML = `
    <option value="all">All Teams</option>
    <option value="USMNT">USMNT (Senior)</option>
    <option value="USWNT">USWNT (Senior)</option>
    <option value="youth">Youth National Teams</option>
  `;

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.placeholder = "Filter keeper, opponent, tournament…";
  searchInput.style.flex = "1";
  searchInput.style.minWidth = "180px";

  const countSpan = document.createElement("span");
  countSpan.style.fontSize = "12px";
  countSpan.style.fontWeight = "700";
  countSpan.style.color = "#5c4a36";

  filters.append(scopeSel, eraSel, teamSel, searchInput, countSpan);
  bodyEl.append(filters);

  const list = document.createElement("div");
  list.className = "r4-ledger-list";
  bodyEl.append(list);

  const update = () => {
    const q = query.trim().toLowerCase();
    const matches = ROOM4_GAMES.filter((g) => {
      if (scope === "rest" && g.rank <= 10) return false;
      if (scope === "top10" && g.rank > 10) return false;
      if (era !== "all" && g.era !== era) return false;
      if (teamFilter === "USMNT" && g.team !== "USMNT") return false;
      if (teamFilter === "USWNT" && g.team !== "USWNT") return false;
      if (teamFilter === "youth" && g.level !== "youth") return false;
      if (q) {
        const hay = `${g.rank} ${g.keeper} ${g.opponent} ${g.competition} ${g.team} ${g.note || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    countSpan.textContent = `${matches.length} match${matches.length === 1 ? "" : "es"}`;
    list.innerHTML = "";
    for (const g of matches) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "r4-ledger-row";

      const rk = document.createElement("div");
      rk.className = "r4-ledger-rank";
      rk.textContent = "#" + g.rank;

      const info = document.createElement("div");
      const ttl = document.createElement("div");
      ttl.className = "r4-ledger-title";
      ttl.textContent = `${g.keeper} vs. ${g.opponent}`;
      const sub = document.createElement("div");
      sub.className = "r4-ledger-sub";
      sub.textContent = `${g.competition} · ${g.team}${g.dateVerified ? " · " + g.dateVerified : ""}`;
      info.append(ttl, sub);

      const cue = document.createElement("span");
      cue.className = "r4-pill";
      cue.textContent = g.playableMoment ? "★ Playable" : "Read →";

      row.append(rk, info, cue);
      row.addEventListener("click", () => renderGameDetail(g));
      list.append(row);
    }
  };

  scopeSel.addEventListener("change", () => {
    scope = scopeSel.value as "top10" | "rest" | "all";
    update();
  });
  eraSel.addEventListener("change", () => {
    era = eraSel.value as "all" | Room4Era;
    update();
  });
  teamSel.addEventListener("change", () => {
    teamFilter = teamSel.value;
    update();
  });
  searchInput.addEventListener("input", () => {
    query = searchInput.value;
    update();
  });

  update();
}

export function openArchiveRoom4Game(rank: number): void {
  mountArchiveRoom4Modal();
  const game = findRoom4Game(rank);
  if (!game || !overlayEl) return;
  renderGameDetail(game);
  overlayEl.hidden = false;
  releasePointerLockForRoom4();
}

export function openArchiveRoom4Ledger(panelIndex?: number): void {
  mountArchiveRoom4Modal();
  if (!overlayEl) return;
  renderLedger(panelIndex === -1 ? "all" : "rest");
  overlayEl.hidden = false;
  releasePointerLockForRoom4();
}

export function openArchiveRoom4Jersey(jerseyId: string): void {
  mountArchiveRoom4Modal();
  const j = findRoom4Jersey(jerseyId);
  if (!j || !overlayEl || !bodyEl || !titleEl || !subEl) return;
  titleEl.textContent = j.keeper + (j.number ? " · #" + j.number : "") + " (" + j.year + ")";
  subEl.textContent = j.team + " · " + j.tournament + " · " + j.brand;
  bodyEl.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:grid;gap:14px;padding:6px 2px;";
  const meta = document.createElement("div");
  meta.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;";
  const items: [string, string][] = [
    [j.category === "USWNT" || j.category === "USMNT" ? "National Team" : j.category === "NCAA" ? "University (NCAA D1)" : j.category + " Club", j.team],
    ["Year & Tournament", j.year + " " + j.tournament],
    ["Manufacturer", j.brand],
    ["Verified Colors", j.colorsLabel],
    ["Design", j.designLabel],
    ["Squad Number", j.number ? "#" + j.number : (j.year === 1930 ? "None (no shirt numbers in 1930)" : "Not documented")],
  ];
  for (const [k, v] of items) {
    const box = document.createElement("div");
    box.style.cssText = "background:rgba(61,44,32,0.06);border:1px solid rgba(181,145,79,0.4);padding:10px 12px;border-radius:4px;";
    box.innerHTML = '<div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#7a5f3b;margin-bottom:4px;">' + k + '</div><div style="font-size:14px;font-weight:600;color:#241c15;">' + v + '</div>';
    meta.appendChild(box);
  }
  const note = document.createElement("p");
  note.style.cssText = "margin:0;font-size:15px;line-height:1.55;color:#2a211a;";
  note.textContent = j.notes;
  const src = document.createElement("div");
  src.style.cssText = "font-size:12px;color:#6b5842;border-top:1px solid rgba(181,145,79,0.35);padding-top:10px;";
  src.textContent = "Verified archival source: " + j.verifiedSource;
  wrap.append(meta, note, src);
  bodyEl.appendChild(wrap);
  overlayEl.hidden = false;
  releasePointerLockForRoom4();
}

export function openArchiveRoom4Glove(gloveId: string): void {
  mountArchiveRoom4Modal();
  const gl = findRoom4Glove(gloveId);
  if (!gl || !overlayEl || !bodyEl || !titleEl || !subEl) return;
  titleEl.textContent = gl.keeper + " · " + gl.brand + " " + gl.model;
  subEl.textContent = gl.era + " · " + gl.year + " · Goalkeeper Gloves Showcase";
  bodyEl.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:grid;gap:14px;padding:6px 2px;";
  const meta = document.createElement("div");
  meta.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;";
  const items: [string, string][] = [
    ["Era", gl.era],
    ["Years", gl.year],
    ["Goalkeeper", gl.keeper],
    ["Brand & Model", gl.brand + " — " + gl.model],
    ["Palm Cut", gl.cut],
    ["Verified Colorway", gl.colorsLabel],
  ];
  for (const [k, v] of items) {
    const b = document.createElement("div");
    b.style.cssText = "background:rgba(61,44,32,0.06);border:1px solid rgba(181,145,79,0.4);padding:10px 12px;border-radius:4px;";
    b.innerHTML = '<div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#7a5f3b;margin-bottom:4px;">' + k + '</div><div style="font-size:14px;font-weight:600;color:#241c15;">' + v + '</div>';
    meta.appendChild(b);
  }
  const note = document.createElement("p");
  note.style.cssText = "margin:0;font-size:15px;line-height:1.55;color:#2a211a;";
  note.textContent = gl.notes;
  const src = document.createElement("div");
  src.style.cssText = "font-size:12px;color:#6b5842;border-top:1px solid rgba(181,145,79,0.35);padding-top:10px;";
  src.textContent = "Verified archival source: " + gl.verifiedSource;
  wrap.append(meta, note, src);
  bodyEl.appendChild(wrap);
  overlayEl.hidden = false;
  releasePointerLockForRoom4();
}
