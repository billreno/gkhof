import {
  completeCurrentRound,
  createDraftRounds,
  rerollDraftRound,
  createTournament,
  getUserMatchForRound,
  GK_POOL,
  ROUND_NAMES,
  type GkPlayer,
  type GkTeam,
  type GkTeamTheme,
  type TournamentState,
} from "./gkWarsEngine";
import type { MatchHudSnapshot, TeamMatchStats } from "./gkWarsMatch3d";
import {
  isCommentatorOn,
  primeCommentator,
  speakActionPill,
  stopCommentator,
  toggleCommentator,
} from "./gkWarsCommentator";

const ratingPill = (r: number) =>
  SHOW_GK_RATINGS_PREVIEW ? '<span class="gkw-rating-pill" title="Rating">' + r + '</span>' : "";
const avgPill = (t: GkTeam) =>
  SHOW_GK_RATINGS_PREVIEW ? '<span class="gkw-avg-pill" title="Average team rating">Avg ' + t.overallRating.toFixed(1) + '</span>' : "";

export interface GkWarsControllerHooks {
  onStartLiveMatch: (
    teamA: GkTeam,
    teamB: GkTeam,
    onHudUpdate: (snap: MatchHudSnapshot) => void,
    round: 0 | 1 | 2 | 3,
  ) => void;
  onStopLiveMatch: () => void;
  onSetSpeed: (mult: 1 | 2) => void;
  onSkipToFinal?: () => void;
}

type ViewMode = "closed" | "intro" | "draft" | "bracket" | "live" | "reveal";

let mode: ViewMode = "closed";
/** Temporary preview toggle so Billy can inspect player & avg team ratings right now. */
export const SHOW_GK_RATINGS_PREVIEW = true;

let overlayEl: HTMLDivElement | null = null;
let hudEl: HTMLDivElement | null = null;
let hooksRef: GkWarsControllerHooks | null = null;

let draftRounds: GkPlayer[][] = [];
let draftStep = 0;
let userPicks: GkPlayer[] = [];
let tournament: TournamentState | null = null;
let matchSpeed: 1 | 2 = 1;
let lastSnap: MatchHudSnapshot | null = null;
/** True while the bracket is shown on top of a live match that keeps playing. */
let peekBracket = false;
let liveMatchRunning = false;
/** "New Batch of Goalkeepers (1 use)": one reroll of the current draft round's options per draft. */
let newBatchUsed = false;
/** Post-match stats card shown over the pitch as soon as a live match finishes. */
let statsEl: HTMLDivElement | null = null;
/** Set once the visitor dismisses the post-match stats for the current finished match. */
let statsDismissed = false;
let statsShownForFinish = false;
/** Which pane of the post-match card is open: the match just watched, or Clean Sheet FC's tournament totals. */
let statsTab: "match" | "tournament" = "match";

type CsfcTally = { id: string; name: string; saves: number; goalsScored: number; shotsChased: number };
type CsfcTotals = {
  matches: number;
  wins: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  keepers: Map<string, CsfcTally>;
};
let csfcTotals: CsfcTotals = emptyCsfc();
/** Round index already added into csfcTotals, so a re-render does not double count. */
let csfcCommittedRound: number | null = null;

function emptyCsfc(): CsfcTotals {
  return { matches: 0, wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, keepers: new Map() };
}

function resetCsfcTotals(): void {
  csfcTotals = emptyCsfc();
  csfcCommittedRound = null;
  statsTab = "match";
}


// ── Keyboard navigation (WASD / arrows move a focus ring, Enter / Space select) ──
let kbdIndex = 0;
let kbdShown = true;
let kbdModeKey = "";

function kbdOverlayActive(): boolean {
  return !!overlayEl && !overlayEl.hidden && mode !== "closed" && (mode !== "live" || peekBracket);
}

function kbdItems(): HTMLButtonElement[] {
  if (!overlayEl) return [];
  return [...overlayEl.querySelectorAll<HTMLButtonElement>("button")].filter(
    (b) => !b.disabled && !b.classList.contains("gkw-close") && b.offsetParent !== null,
  );
}

function paintKbdFocus(): void {
  if (!overlayEl) return;
  overlayEl.querySelectorAll(".gkw-kbd-focus").forEach((e) => e.classList.remove("gkw-kbd-focus"));
  if (!kbdOverlayActive()) return;
  const items = kbdItems();
  if (!items.length) return;
  if (kbdIndex >= items.length || kbdIndex < 0) kbdIndex = 0;
  if (!kbdShown) return;
  items[kbdIndex].classList.add("gkw-kbd-focus");
  items[kbdIndex].scrollIntoView({ block: "nearest" });
}

function moveKbd(dir: "up" | "down" | "left" | "right"): void {
  const items = kbdItems();
  if (!items.length) return;
  if (!kbdShown) {
    kbdShown = true;
    kbdIndex = 0;
    paintKbdFocus();
    return;
  }
  const cur = items[Math.min(kbdIndex, items.length - 1)];
  const cr = cur.getBoundingClientRect();
  const cx = cr.left + cr.width / 2;
  const cy = cr.top + cr.height / 2;
  let best = -1;
  let bestScore = Infinity;
  items.forEach((el, i) => {
    if (el === cur) return;
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx;
    const dy = r.top + r.height / 2 - cy;
    let primary = 0;
    let secondary = 0;
    if (dir === "right") { if (dx < 8) return; primary = dx; secondary = Math.abs(dy); }
    else if (dir === "left") { if (dx > -8) return; primary = -dx; secondary = Math.abs(dy); }
    else if (dir === "down") { if (dy < 8) return; primary = dy; secondary = Math.abs(dx); }
    else { if (dy > -8) return; primary = -dy; secondary = Math.abs(dx); }
    const score = primary + secondary * 2.5;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  if (best >= 0) kbdIndex = best;
  paintKbdFocus();
}

function syncKbdAfterRender(): void {
  if (!overlayEl) return;
  if (!kbdOverlayActive()) return;
  const key = mode + (peekBracket ? "-peek" : "") + "-" + draftStep;
  if (key !== kbdModeKey) {
    kbdModeKey = key;
    kbdIndex = 0;
  }
  const card = overlayEl.querySelector(".gkw-card");
  if (card && !card.querySelector(".gkw-kbd-hint")) {
    const hint = document.createElement("p");
    hint.className = "gkw-kbd-hint";
    hint.textContent = "WASD / Arrows to pick · Enter to select";
    card.append(hint);
  }
  paintKbdFocus();
}

window.addEventListener(
  "keydown",
  (e) => {
    if (!kbdOverlayActive()) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const dirs: Record<string, "up" | "down" | "left" | "right"> = {
      w: "up", arrowup: "up", s: "down", arrowdown: "down", a: "left", arrowleft: "left", d: "right", arrowright: "right",
    };
    if (dirs[k]) {
      e.preventDefault();
      e.stopPropagation();
      moveKbd(dirs[k]);
      return;
    }
    if (k === "enter" || k === " ") {
      const items = kbdItems();
      if (!items.length) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (!kbdShown) { kbdShown = true; paintKbdFocus(); return; }
      items[Math.min(kbdIndex, items.length - 1)].click();
    }
  },
  { capture: true },
);

export function isGkWarsOpen(): boolean {
  return mode !== "closed";
}

export function isGkWarsLiveMatch(): boolean {
  return mode === "live";
}

/** True while the bracket overlay is shown on top of a live match. */
export function isGkWarsBracketPeek(): boolean {
  return mode === "live" && peekBracket;
}

export function mountGkWarsUi(parent: HTMLElement, hooks: GkWarsControllerHooks): void {
  hooksRef = hooks;

  overlayEl = document.createElement("div");
  overlayEl.className = "gkw-overlay";
  overlayEl.hidden = true;
  overlayEl.setAttribute("role", "dialog");
  overlayEl.setAttribute("aria-modal", "true");
  overlayEl.setAttribute("aria-label", "Goalkeeper Wars Tournament");
  // Clicking the darkened backdrop around the clipboard backs out (never touches full screen).
  overlayEl.addEventListener("click", (e) => {
    if (e.target === overlayEl) closeGkWars();
  });
  parent.append(overlayEl);

  hudEl = document.createElement("div");
  hudEl.className = "gkw-hud";
  hudEl.hidden = true;
  parent.append(hudEl);

  statsEl = document.createElement("div");
  statsEl.className = "gkw-stats-layer";
  statsEl.hidden = true;
  statsEl.setAttribute("role", "dialog");
  statsEl.setAttribute("aria-label", "Goalkeeper Wars post-match stats");
  parent.append(statsEl);

  window.addEventListener("keydown", (e) => {
    // Live match: no keyboard shortcut opens the bracket (Q turns the visitor's head; the bracket
    // is reached by clicking the clipboard organizer or the HUD's Open Bracket button).
    // Escape only closes the bracket overlay when it is already open over the live match.
    if (e.key === "Escape" && mode === "live") {
      if (peekBracket) {
        e.preventDefault();
        closeGkWars();
      }
      return;
    }
    if (e.key === "Escape" && mode !== "closed" && mode !== "live") {
      e.preventDefault();
      closeGkWars();
    }
  });
}

export function openGkWars(): void {
  if (!overlayEl) return;
  if (mode === "live" && liveMatchRunning) {
    peekBracket = true;
    render();
    return;
  }
  if (mode === "closed") {
    mode = tournament && !tournament.finished ? "bracket" : "intro";
  }
  render();
}

export function closeGkWars(): void {
  if (mode === "live" && peekBracket) {
    // Closing the bracket overlay returns to walking around the live match.
    peekBracket = false;
    if (overlayEl) overlayEl.hidden = true;
    if (hudEl) hudEl.hidden = false;
    if (lastSnap) renderLiveHud(lastSnap); // brings the post-match stats back if the match ended meanwhile
    return;
  }
  if (mode === "live") {
    hooksRef?.onStopLiveMatch();
    stopCommentator();
  }
  hidePostMatchStats();
  mode = "closed";
  if (overlayEl) overlayEl.hidden = true;
  if (hudEl) hudEl.hidden = true;
}

function startNewDraft(): void {
  draftRounds = createDraftRounds();
  draftStep = 0;
  userPicks = [];
  tournament = null;
  lastSnap = null;
  newBatchUsed = false; // a brand new draft restores the 1 use
  resetCsfcTotals();
  stopCommentator();
  mode = "draft";
  render();
}

function pickKeeper(player: GkPlayer): void {
  if (userPicks.some((p) => p.id === player.id)) return;
  userPicks.push(player);
  if (userPicks.length >= 5) {
    tournament = createTournament(userPicks);
    resetCsfcTotals();
    mode = "bracket";
  } else {
    draftStep = userPicks.length;
  }
  render();
}

/**
 * Redraw the current draft round with a fresh batch of goalkeepers to pick from (once per draft).
 * Excludes the user's picks and every keeper in any draft round, so nothing repeats across rounds.
 */
function rerollDraftBatch(): void {
  if (mode !== "draft" || newBatchUsed) return;
  const current = draftRounds[draftStep];
  if (!current || !current.length) return;
  const exclude = new Set<string>();
  for (const p of userPicks) exclude.add(p.id);
  for (const round of draftRounds) for (const g of round) exclude.add(g.id);
  const fresh = rerollDraftRound(draftStep, exclude, current.length);
  if (fresh.length < current.length) return;
  draftRounds[draftStep] = fresh;
  newBatchUsed = true;
  render();
}

function launchNextUserMatch(): void {
  if (!tournament || tournament.finished) return;
  const m = getUserMatchForRound(tournament);
  if (!m || !m.teamA || !m.teamB) return;

  mode = "live";
  lastSnap = null;
  peekBracket = false;
  liveMatchRunning = true;
  statsTab = "match";
  if (overlayEl) overlayEl.hidden = true;
  if (hudEl) hudEl.hidden = false;

  primeCommentator();
  hooksRef?.onSetSpeed(matchSpeed);
  hooksRef?.onStartLiveMatch(m.teamA, m.teamB, (snap) => {
    lastSnap = snap;
    renderLiveHud(snap);
  }, m.round);
}

/** Open the bracket over the live match (the match keeps playing). Records the result if finished. */
function standUpFromMatch(): void {
  if (mode !== "live" || !tournament) return;
  if (lastSnap && lastSnap.finished) {
    finishLiveMatch();
    return;
  }
  peekBracket = true;
  render();
}

/** Quit the live match and the tournament entirely, returning to free walking in the museum. */
function hidePostMatchStats(): void {
  if (statsEl) {
    statsEl.hidden = true;
    statsEl.innerHTML = "";
  }
}

function quitLiveMatch(): void {
  if (mode !== "live") return;
  stopCommentator();
  hidePostMatchStats();
  statsDismissed = false;
  statsShownForFinish = false;
  liveMatchRunning = false;
  peekBracket = false;
  hooksRef?.onStopLiveMatch();
  tournament = null;
  lastSnap = null;
  userPicks = [];
  draftRounds = [];
  draftStep = 0;
  mode = "closed";
  if (overlayEl) overlayEl.hidden = true;
  if (hudEl) {
    hudEl.hidden = true;
    hudEl.innerHTML = "";
  }
}

function finishLiveMatch(): void {
  if (!tournament || !lastSnap || !lastSnap.finished) return;
  stopCommentator();
  hidePostMatchStats();
  statsDismissed = false;
  statsShownForFinish = false;
  liveMatchRunning = false;
  peekBracket = false;
  hooksRef?.onStopLiveMatch();
  completeCurrentRound(tournament, lastSnap.stateA.score, lastSnap.stateB.score);
  mode = tournament.finished ? "reveal" : "bracket";
  render();
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function badgeClass(badge: string): string {
  if (badge === "Hall of Fame") return "gkw-badge-hof";
  if (badge === "Today's Stars") return "gkw-badge-stars";
  if (badge === "Top 100") return "gkw-badge-top100";
  if (badge === "Encyclopedia") return "gkw-badge-enc";
  if (badge === "International") return "gkw-badge-intl";
  return "gkw-badge-col";
}

function themeBadgeHtml(theme?: GkTeamTheme): string {
  if (!theme) return "";
  const cls = theme === "Nationality" ? "gkw-theme-nat" : theme === "State" ? "gkw-theme-state" : "gkw-theme-school";
  return `<span class="gkw-theme-pill ${cls}">${theme}</span>`;
}

function render(): void {
  if (!overlayEl || !hudEl) return;
  if (mode === "live" && peekBracket) {
    hudEl.hidden = true;
    overlayEl.hidden = false;
    renderBracket();
    const watch = overlayEl.querySelector("[data-watch-match]");
    if (watch) {
      watch.textContent = "Back to Live Match";
      watch.removeAttribute("data-watch-match");
      watch.setAttribute("data-back-live", "");
      watch.addEventListener("click", closeGkWars);
    }
    syncKbdAfterRender();
    overlayEl.querySelectorAll("[data-close]").forEach((b) => {
      b.removeAttribute("data-close");
      b.addEventListener("click", closeGkWars);
    });
    return;
  }

  if (mode === "closed") {
    overlayEl.hidden = true;
    hudEl.hidden = true;
    return;
  }
  if (mode === "live") {
    overlayEl.hidden = true;
    hudEl.hidden = false;
    if (lastSnap) renderLiveHud(lastSnap);
    return;
  }

  hudEl.hidden = true;
  overlayEl.hidden = false;

  if (mode === "intro") renderIntro();
  else if (mode === "draft") renderDraft();
  else if (mode === "bracket") renderBracket();
  else if (mode === "reveal") renderReveal();
  syncKbdAfterRender();
}

function renderIntro(): void {
  if (!overlayEl) return;
  overlayEl.innerHTML = `
    <div class="gkw-card gkw-intro">
      <button type="button" class="gkw-close" data-close aria-label="Close">×</button>
      <p class="gkw-eyebrow">OUTDOOR GROUNDS · 3v3 SPECTATOR TOURNAMENT</p>
      <h2 class="gkw-title">Goalkeeper Wars</h2>
      <p class="gkw-lead">
        Step up to the clipboard and draft a 5-goalkeeper squad from <strong>${GK_POOL.length} real goalkeepers</strong>
        spanning the Hall of Fame, Today's Stars, the U.S. Top 100 &amp; Encyclopedia, College Yearbooks, and International Leagues.
      </p>
      <div class="gkw-rules-grid">
        <div class="gkw-rule">
          <h3>5-Round Blind Draft</h3>
          <p>Choose 1 of 10 unique goalkeepers each round (no repeats). Every GK has a hidden permanent 0–100 rating revealed only after the tournament.</p>
        </div>
        <div class="gkw-rule">
          <h3>16-Team Themed Bracket</h3>
          <p>Face 15 themed squads drawn fresh each run from 60 Nationality, U.S. State, and School programs—climbing from ~50 in the Round of 16 to ~80 in the Final.</p>
        </div>
        <div class="gkw-rule">
          <h3>3v3 Live Spectator Play</h3>
          <p>First to 5 points in a 1-1-1 setup. No movement with the ball in hand; dribble &amp; kick or throw. Miss the frame and you sprint off-field to chase the ball, leaving your side 2v3!</p>
        </div>
        <div class="gkw-rule">
          <h3>Exact Lineup &amp; Sub Rule</h3>
          <p>Your 1st, 4th, and 5th best GKs start. After every point scored by either team, the GK on the field longest subs out (weakest breaks ties).</p>
        </div>
      </div>
      <div class="gkw-actions">
        <button type="button" class="gkw-btn gkw-btn-primary" data-start-draft>Begin 5-Round Draft</button>
        <button type="button" class="gkw-btn gkw-btn-ghost" data-close>Return to Grounds</button>
      </div>
    </div>
  `;
  overlayEl.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeGkWars));
  overlayEl.querySelector("[data-start-draft]")?.addEventListener("click", startNewDraft);
}

function renderDraft(): void {
  if (!overlayEl) return;
  const candidates = draftRounds[draftStep] ?? [];
  const slotsHtml = Array.from({ length: 5 }, (_, i) => {
    const p = userPicks[i];
    if (p) {
      return `<div class="gkw-slot is-filled"><span class="gkw-slot-num">${i + 1}</span><span class="gkw-slot-name">${esc(p.name)}${SHOW_GK_RATINGS_PREVIEW ? ` <em class="gkw-slot-rating">(${p.rating})</em>` : ""}</span></div>`;
    }
    return `<div class="gkw-slot ${i === draftStep ? "is-current" : ""}"><span class="gkw-slot-num">${i + 1}</span><span class="gkw-slot-name">${i === draftStep ? "Picking now..." : "Open slot"}</span></div>`;
  }).join("");

  const cardsHtml = candidates
    .map(
      (g, idx) => `
      <button type="button" class="gkw-pick-card" data-pick-idx="${idx}">
        <span class="gkw-badge ${badgeClass(g.badge)}">${esc(g.badge)}</span>
        <span class="gkw-pick-name">${esc(g.name)}</span>
        <span class="gkw-pick-detail">${esc(g.detail)}</span>
        ${SHOW_GK_RATINGS_PREVIEW ? `<span class="gkw-pick-rating">Rating: <strong>${g.rating}</strong></span>` : `<span class="gkw-pick-hidden">Rating hidden until finale</span>`}
      </button>
    `,
    )
    .join("");

  overlayEl.innerHTML = `
    <div class="gkw-card gkw-draft">
      <button type="button" class="gkw-close" data-close aria-label="Close">×</button>
      <div class="gkw-draft-head">
        <div>
          <p class="gkw-eyebrow">BLIND DRAFT · ROUND ${draftStep + 1} OF 5</p>
          <h2 class="gkw-title">Select Goalkeeper #${draftStep + 1}</h2>
        </div>
        <p class="gkw-draft-note">10 unique keepers · no repeats · ${SHOW_GK_RATINGS_PREVIEW ? "ratings preview enabled" : "ratings stay hidden until tournament end"}</p>
      </div>
      <div class="gkw-slots">${slotsHtml}</div>
      <div class="gkw-pick-grid">${cardsHtml}</div>
      <div class="gkw-actions gkw-draft-actions">
        <button type="button" class="gkw-btn gkw-btn-ghost gkw-new-batch" data-new-batch ${newBatchUsed ? 'disabled aria-disabled="true"' : ""} title="${newBatchUsed ? "Already used for this draft" : "Deal a fresh set of 10 goalkeepers for this round (once per draft)"}">${newBatchUsed ? "New Batch Used" : "New Batch of Goalkeepers (1 use)"}</button>
      </div>
    </div>
  `;

  overlayEl.querySelector("[data-close]")?.addEventListener("click", closeGkWars);
  overlayEl.querySelector("[data-new-batch]")?.addEventListener("click", rerollDraftBatch);
  overlayEl.querySelectorAll<HTMLButtonElement>("[data-pick-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.pickIdx);
      const gk = candidates[idx];
      if (gk) pickKeeper(gk);
    });
  });
}

function renderBracket(): void {
  if (!overlayEl || !tournament) return;
  const userMatch = getUserMatchForRound(tournament);
  const roundName = ROUND_NAMES[tournament.currentRound];
  const opp = userMatch ? (userMatch.teamA?.isUser ? userMatch.teamB : userMatch.teamA) : null;

  const colsHtml = tournament.rounds
    .map((matches, rIdx) => {
      const items = matches
        .map((m) => {
          const a = m.teamA;
          const b = m.teamB;
          const row = (t: GkTeam | null, score: number | null) => {
            if (!t) return `<div class="gkw-b-row is-tbd"><span>TBD</span><span>–</span></div>`;
            const isWin = m.completed && m.winner?.id === t.id;
            return `
              <div class="gkw-b-row ${t.isUser ? "is-user" : ""} ${isWin ? "is-winner" : ""}">
                <span class="gkw-b-name"><i class="gkw-dot" style="background:${t.cssColor}"></i><span class="gkw-b-label">${esc(t.name)}</span>${themeBadgeHtml(t.theme)}</span>
                <span class="gkw-b-right">${SHOW_GK_RATINGS_PREVIEW ? `<span class="gkw-b-rating">${t.overallRating.toFixed(1)}</span>` : ""}<span class="gkw-b-score">${score !== null ? score : "–"}</span></span>
              </div>
            `;
          };
          const isCurrentUser =
            rIdx === tournament!.currentRound && (a?.isUser || b?.isUser) && !m.completed;
          return `<div class="gkw-b-match ${isCurrentUser ? "is-next" : ""}">${row(a, m.scoreA)}${row(b, m.scoreB)}</div>`;
        })
        .join("");
      return `
        <div class="gkw-b-col">
          <div class="gkw-b-col-title">${ROUND_NAMES[rIdx]}</div>
          <div class="gkw-b-col-list">${items}</div>
        </div>
      `;
    })
    .join("");

  overlayEl.innerHTML = `
    <div class="gkw-card gkw-bracket-card">
      <button type="button" class="gkw-close" data-close aria-label="Close">×</button>
      <div class="gkw-bracket-head">
        <div>
          <p class="gkw-eyebrow">16-TEAM SEEDED BRACKET · ${roundName.toUpperCase()}</p>
          <h2 class="gkw-title">Next Up: Clean Sheet FC vs ${opp ? esc(opp.name) : "TBD"} ${opp ? themeBadgeHtml(opp.theme) : ""}</h2>
        </div>
        <div class="gkw-actions">
          <button type="button" class="gkw-btn gkw-btn-primary" data-watch-match>Watch ${roundName} Live (3v3)</button>
        </div>
      </div>
      <div class="gkw-bracket-grid">${colsHtml}</div>
      <div class="gkw-roster-strip">
        <strong>Clean Sheet FC:</strong>
        ${tournament.userTeam.roster.map((g) => `<span>${esc(g.name)}${SHOW_GK_RATINGS_PREVIEW ? ` <b>(${g.rating})</b>` : ""}</span>`).join("")}
      </div>
    </div>
  `;

  overlayEl.querySelector("[data-close]")?.addEventListener("click", closeGkWars);
  if (!(mode === "live" && peekBracket)) overlayEl.querySelector("[data-watch-match]")?.addEventListener("click", launchNextUserMatch);
}

function commitCsfcTotals(snap: MatchHudSnapshot): void {
  if (!tournament || !snap.finished || !snap.stats) return;
  if (csfcCommittedRound === tournament.currentRound) return;
  csfcCommittedRound = tournament.currentRound;
  const aUser = snap.stats.teamA.team.isUser;
  const bUser = snap.stats.teamB.team.isUser;
  const us = aUser || !bUser ? snap.stats.teamA : snap.stats.teamB;
  const them = us === snap.stats.teamA ? snap.stats.teamB : snap.stats.teamA;
  csfcTotals.matches += 1;
  if (us.score > them.score) csfcTotals.wins += 1;
  else csfcTotals.losses += 1;
  csfcTotals.goalsFor += us.score;
  csfcTotals.goalsAgainst += them.score;
  for (const k of us.keepers) {
    const row = csfcTotals.keepers.get(k.id) ?? { id: k.id, name: k.name, saves: 0, goalsScored: 0, shotsChased: 0 };
    row.name = k.name;
    row.saves += k.saves;
    row.goalsScored += k.goalsScored;
    row.shotsChased += k.shotsChased;
    csfcTotals.keepers.set(k.id, row);
  }
}

function csfcKeeperRows(): CsfcTally[] {
  const rows: CsfcTally[] = [];
  const seen = new Set<string>();
  const roster = tournament?.userTeam.roster ?? [];
  for (const p of roster) {
    const row = csfcTotals.keepers.get(p.id) ?? { id: p.id, name: p.name, saves: 0, goalsScored: 0, shotsChased: 0 };
    rows.push(row);
    seen.add(p.id);
  }
  for (const row of csfcTotals.keepers.values()) if (!seen.has(row.id)) rows.push(row);
  return rows;
}

function tournamentTotalsHtml(): string {
  const rows = csfcKeeperRows();
  const body = rows
    .map(
      (k) => `<tr>
          <td class="gkw-stats-name">${esc(k.name)}</td>
          <td class="gkw-stats-num">${k.saves}</td>
          <td class="gkw-stats-num">${k.goalsScored}</td>
          <td class="gkw-stats-num">${k.shotsChased}</td>
        </tr>`,
    )
    .join("");
  const totals = rows.reduce(
    (a, k) => {
      a.saves += k.saves;
      a.goalsScored += k.goalsScored;
      a.shotsChased += k.shotsChased;
      return a;
    },
    { saves: 0, goalsScored: 0, shotsChased: 0 },
  );
  const played = csfcTotals.matches;
  const record = `${csfcTotals.wins}–${csfcTotals.losses}`;
  return `
    <section class="gkw-stats-team is-winner gkw-stats-tournament">
      <header class="gkw-stats-team-head">
        <span class="gkw-stats-team-name">Clean Sheet FC</span>
        <span class="gkw-stats-winner-pill">${played} ${played === 1 ? "match" : "matches"} · ${record}</span>
      </header>
      <p class="gkw-stats-record">Goals ${csfcTotals.goalsFor}–${csfcTotals.goalsAgainst} across the tournament, including the match just watched.</p>
      <table class="gkw-stats-table">
        <thead><tr><th>Keeper</th><th>Saves</th><th>Goals Scored</th><th>Shots Chased</th></tr></thead>
        <tbody>${body}</tbody>
        <tfoot><tr>
          <td>Tournament total</td>
          <td class="gkw-stats-num">${totals.saves}</td>
          <td class="gkw-stats-num">${totals.goalsScored}</td>
          <td class="gkw-stats-num">${totals.shotsChased}</td>
        </tr></tfoot>
      </table>
    </section>`;
}

function commentatorButtonHtml(): string {
  const on = isCommentatorOn();
  return `<button type="button" class="gkw-btn gkw-btn-ghost gkw-btn-sm gkw-voice-btn${on ? "" : " is-muted"}" data-commentator aria-pressed="${on ? "true" : "false"}" title="Commentator reads each action pill aloud">Commentator ${on ? "on" : "off"}</button>`;
}

function wireCommentatorButton(root: ParentNode): void {
  root.querySelector("[data-commentator]")?.addEventListener("click", () => {
    toggleCommentator();
    if (lastSnap) renderLiveHud(lastSnap);
  });
}

function postMatchTeamTable(ts: TeamMatchStats, won: boolean): string {
  const rows = ts.keepers
    .map(
      (k) => `<tr>
          <td class="gkw-stats-name">${esc(k.name)}</td>
          <td class="gkw-stats-num">${k.saves}</td>
          <td class="gkw-stats-num">${k.goalsScored}</td>
          <td class="gkw-stats-num">${k.shotsChased}</td>
        </tr>`,
    )
    .join("");
  return `
    <section class="gkw-stats-team${won ? " is-winner" : ""}">
      <header class="gkw-stats-team-head">
        <i class="gkw-dot" style="background:${ts.team.cssColor}"></i>
        <span class="gkw-stats-team-name">${esc(ts.team.name)}</span>
        ${won ? '<span class="gkw-stats-winner-pill">Winner</span>' : ""}
      </header>
      <table class="gkw-stats-table">
        <thead><tr><th>Keeper</th><th>Saves</th><th>Goals Scored</th><th>Shots Chased</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td>Team total</td>
          <td class="gkw-stats-num">${ts.totals.saves}</td>
          <td class="gkw-stats-num">${ts.totals.goalsScored}</td>
          <td class="gkw-stats-num">${ts.totals.shotsChased}</td>
        </tr></tfoot>
      </table>
    </section>`;
}

function renderPostMatchStats(snap: MatchHudSnapshot): void {
  if (!statsEl || !tournament) return;
  if (!snap.finished || !snap.stats) {
    hidePostMatchStats();
    statsShownForFinish = false;
    statsDismissed = false;
    return;
  }
  if (!statsShownForFinish) {
    statsShownForFinish = true;
    statsDismissed = false;
  }
  if (statsDismissed || (mode === "live" && peekBracket)) {
    statsEl.hidden = true;
    return;
  }
  commitCsfcTotals(snap);
  const st = snap.stats;
  const roundName = ROUND_NAMES[tournament.currentRound];
  const aWon = st.teamA.score > st.teamB.score;
  const winner = snap.winner ?? (aWon ? st.teamA.team : st.teamB.team);
  const matchPane = `
      <div class="gkw-stats-grid">
        ${postMatchTeamTable(st.teamA, aWon)}
        ${postMatchTeamTable(st.teamB, !aWon)}
      </div>
      ${
        st.skippedRemainder
          ? '<p class="gkw-stats-note">Part of this match was skipped to the final score, so the saves and chases above cover only the play you watched.</p>'
          : ""
      }`;
  statsEl.innerHTML = `
    <div class="gkw-stats-card">
      <p class="gkw-eyebrow">${esc(roundName)} · Full Time · Clean Sheet FC</p>
      <div class="gkw-stats-scoreline">
        <span class="gkw-stats-side${aWon ? " is-winner" : ""}"><i class="gkw-dot" style="background:${st.teamA.team.cssColor}"></i>${esc(st.teamA.team.name)}</span>
        <span class="gkw-stats-final">${st.teamA.score}<em>–</em>${st.teamB.score}</span>
        <span class="gkw-stats-side${!aWon ? " is-winner" : ""}">${esc(st.teamB.team.name)}<i class="gkw-dot" style="background:${st.teamB.team.cssColor}"></i></span>
      </div>
      <p class="gkw-stats-winner">${esc(winner.name)} wins${winner.isUser ? " — your team advances!" : ""}</p>
      <div class="gkw-stats-tabs" role="tablist">
        <button type="button" role="tab" class="gkw-stats-tab${statsTab === "match" ? " is-active" : ""}" data-stats-tab="match" aria-selected="${statsTab === "match" ? "true" : "false"}">This Match</button>
        <button type="button" role="tab" class="gkw-stats-tab${statsTab === "tournament" ? " is-active" : ""}" data-stats-tab="tournament" aria-selected="${statsTab === "tournament" ? "true" : "false"}">Tournament Totals</button>
      </div>
      <div class="gkw-stats-pane" role="tabpanel">
        ${statsTab === "match" ? matchPane : tournamentTotalsHtml()}
      </div>
      <div class="gkw-actions gkw-stats-actions">
        <button type="button" class="gkw-btn gkw-btn-primary" data-stats-continue>Continue to Bracket</button>
        <button type="button" class="gkw-btn gkw-btn-ghost" data-stats-dismiss>Dismiss</button>
        ${commentatorButtonHtml()}
      </div>
    </div>`;
  statsEl.hidden = false;
  statsEl.querySelector("[data-stats-continue]")?.addEventListener("click", finishLiveMatch);
  statsEl.querySelector("[data-stats-dismiss]")?.addEventListener("click", () => {
    statsDismissed = true;
    hidePostMatchStats();
    if (lastSnap) renderLiveHud(lastSnap);
  });
  statsEl.querySelectorAll<HTMLButtonElement>("[data-stats-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      statsTab = btn.dataset.statsTab === "tournament" ? "tournament" : "match";
      if (lastSnap) renderPostMatchStats(lastSnap);
    });
  });
  wireCommentatorButton(statsEl);
}

function renderLiveHud(snap: MatchHudSnapshot): void {
  if (!hudEl || !tournament) return;
  if (snap.playByPlay) speakActionPill(snap.playByPlay);
  renderPostMatchStats(snap);
  const roundName = ROUND_NAMES[tournament.currentRound];

  hudEl.innerHTML = `
    <div class="gkw-hud-top">
      <div class="gkw-scoreboard">
        <span class="gkw-sb-round">${roundName} · First to 5${snap.deficitSide ? ` · ${esc((snap.deficitSide === "A" ? snap.stateA : snap.stateB).team.name)} down to 2v3` : ""}</span>
        <div class="gkw-sb-teams">
          <span class="gkw-sb-name"><i class="gkw-dot" style="background:${snap.stateA.team.cssColor}"></i>${esc(snap.stateA.team.name)}${avgPill(snap.stateA.team)}</span>
          <span class="gkw-sb-score">${snap.stateA.score} – ${snap.stateB.score}</span>
          <span class="gkw-sb-name">${avgPill(snap.stateB.team)}${esc(snap.stateB.team.name)}<i class="gkw-dot" style="background:${snap.stateB.team.cssColor}"></i></span>
        </div>
      </div>
      <div class="gkw-hud-controls">
        ${snap.finished ? "" : '<button type="button" class="gkw-btn gkw-btn-ghost gkw-btn-sm gkw-skip-btn" data-skip-final>Skip to Final Score</button>'}
        <button type="button" class="gkw-speed-btn ${matchSpeed === 1 ? "is-active" : ""}" data-speed="1">1×</button>
        <button type="button" class="gkw-speed-btn ${matchSpeed === 2 ? "is-active" : ""}" data-speed="2">2×</button>
        ${
          snap.finished
            ? '<button type="button" class="gkw-btn gkw-btn-primary gkw-btn-sm" data-finish-match>Continue to Bracket</button>'
            : ""
        }
        ${snap.finished && statsDismissed ? '<button type="button" class="gkw-btn gkw-btn-ghost gkw-btn-sm gkw-stand-btn" data-show-stats>Match Stats</button>' : ""}
        <button type="button" class="gkw-btn gkw-btn-ghost gkw-btn-sm gkw-stand-btn" data-stand-up>Open Bracket</button>
        ${commentatorButtonHtml()}
        <button type="button" class="gkw-btn gkw-btn-sm gkw-quit-btn" data-quit-match title="Quit Goalkeeper Wars and return to walking the museum">Quit</button>
      </div>
    </div>
    <div class="gkw-hud-status"><span>${esc(snap.playByPlay)}</span></div>
  `;

  hudEl.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      matchSpeed = btn.dataset.speed === "2" ? 2 : 1;
      hooksRef?.onSetSpeed(matchSpeed);
      if (lastSnap) renderLiveHud(lastSnap);
    });
  });
  hudEl.querySelector("[data-finish-match]")?.addEventListener("click", finishLiveMatch);
  hudEl.querySelector("[data-show-stats]")?.addEventListener("click", () => {
    statsDismissed = false;
    if (lastSnap) renderLiveHud(lastSnap);
  });
  hudEl.querySelector("[data-stand-up]")?.addEventListener("click", standUpFromMatch);
  hudEl.querySelector("[data-quit-match]")?.addEventListener("click", quitLiveMatch);
  wireCommentatorButton(hudEl);
  hudEl.querySelector("[data-skip-final]")?.addEventListener("click", () => hooksRef?.onSkipToFinal?.());
}

function renderReveal(): void {
  if (!overlayEl || !tournament) return;
  const wonTitle = tournament.champion?.isUser;
  const sortedTeams = tournament.allTeams
    .slice()
    .sort((a, b) => b.overallRating - a.overallRating);

  const userRosterRows = tournament.userTeam.roster
    .slice()
    .sort((a, b) => b.rating - a.rating)
    .map(
      (g, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td><strong>${esc(g.name)}</strong></td>
        <td><span class="gkw-badge ${badgeClass(g.badge)}">${esc(g.badge)}</span></td>
        <td>${esc(g.detail)}</td>
        <td class="gkw-rating-cell">${g.rating}</td>
      </tr>
    `,
    )
    .join("");

  const teamRows = sortedTeams
    .map(
      (t, i) => `
      <tr class="${t.isUser ? "is-user-row" : ""}">
        <td>#${i + 1}</td>
        <td><i class="gkw-dot" style="background:${t.cssColor}"></i><strong>${esc(t.name)}</strong> ${themeBadgeHtml(t.theme)} ${tournament!.champion?.id === t.id ? "🏆" : ""}</td>
        <td class="gkw-roster-mini">${t.roster.map((g) => `${esc(g.name)} (${g.rating})`).join(", ")}</td>
        <td class="gkw-rating-cell">${t.overallRating.toFixed(1)}</td>
      </tr>
    `,
    )
    .join("");

  overlayEl.innerHTML = `
    <div class="gkw-card gkw-reveal">
      <button type="button" class="gkw-close" data-close aria-label="Close">×</button>
      <p class="gkw-eyebrow">TOURNAMENT COMPLETE · FULL RATINGS REVEAL</p>
      <h2 class="gkw-title">${wonTitle ? "🏆 Goalkeeper Wars Champion!" : `Eliminated · Champion: ${esc(tournament.champion?.name ?? "")}`}</h2>
      <p class="gkw-lead">
        Your Squad's True Overall Rating: <strong>${tournament.userTeam.overallRating.toFixed(1)} / 100</strong>
      </p>

      <h3 class="gkw-section-h">Your 5 Drafted Goalkeepers (True 0–100 Ratings)</h3>
      <table class="gkw-table">
        <thead><tr><th>Rank</th><th>Goalkeeper</th><th>Source</th><th>Context</th><th>Rating</th></tr></thead>
        <tbody>${userRosterRows}</tbody>
      </table>

      <h3 class="gkw-section-h">All 16 Bracket Teams (Ranked by Overall Rating)</h3>
      <div class="gkw-table-scroll">
        <table class="gkw-table">
          <thead><tr><th>Seed</th><th>Team</th><th>Roster (Individual Ratings)</th><th>Overall</th></tr></thead>
          <tbody>${teamRows}</tbody>
        </table>
      </div>

      <div class="gkw-actions">
        <button type="button" class="gkw-btn gkw-btn-primary" data-draft-again>Draft Again</button>
        <button type="button" class="gkw-btn gkw-btn-ghost" data-close>Return to Grounds</button>
      </div>
    </div>
  `;

  overlayEl.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeGkWars));
  overlayEl.querySelector("[data-draft-again]")?.addEventListener("click", startNewDraft);
}
