import {
  ROOM4_PLAYABLE_MOMENTS,
  type PlayableMomentId,
  type PlayableMomentMeta,
} from "./archiveRoom4Data";

type DiveZone = "TL" | "LL" | "C" | "LR" | "TR";

interface ShotScript {
  label: string;
  attacker: string;
  minute: string;
  zone: DiveZone;
  /** True when the chance itself is documented in match reports; false when reconstructed gameplay. */
  documentedChance: boolean;
  /** Explicit honesty tag shown in HUD. */
  provenanceNote: string;
  /** Windup telegraph duration in ms. */
  windupMs: number;
  /** Ball flight duration in ms. */
  flightMs: number;
}

const ZONE_META: Record<DiveZone, { label: string; short: string; keyHint: string; gx: number; gy: number }> = {
  TL: { label: "Top Left", short: "Top Left", keyHint: "Q / ↖", gx: 0.22, gy: 0.30 },
  LL: { label: "Low Left", short: "Low Left", keyHint: "A / ←", gx: 0.22, gy: 0.72 },
  C: { label: "Center / Spread", short: "Center", keyHint: "S / ↓", gx: 0.50, gy: 0.58 },
  LR: { label: "Low Right", short: "Low Right", keyHint: "D / →", gx: 0.78, gy: 0.72 },
  TR: { label: "Top Right", short: "Top Right", keyHint: "E / ↗", gx: 0.78, gy: 0.30 },
};

const ALL_ZONES: readonly DiveZone[] = ["TL", "LL", "C", "LR", "TR"];

function buildShotScript(momentId: PlayableMomentId, fullShootout: boolean): ShotScript[] {
  if (momentId === "scurry-1999-shootout") {
    const liuYingKick: ShotScript = {
      label: "China Round 3 — Liu Ying",
      attacker: "Liu Ying",
      minute: "Shootout · Kick #5",
      zone: "LL", // Shooter's right = Keeper's left (same side of goal)
      documentedChance: true,
      provenanceNote: "Verified: Liu Ying shot to shooter's right; Briana Scurry dove to keeper's left.",
      windupMs: 1100,
      flightMs: 560,
    };
    if (!fullShootout) return [liuYingKick];
    return [
      {
        label: "China Round 1 — Xie Huilin",
        attacker: "Xie Huilin",
        minute: "Shootout · Rd 1",
        zone: "LR",
        documentedChance: true,
        provenanceNote: "Reconstructed placement for playability (historical height/side varies in reports).",
        windupMs: 1050,
        flightMs: 560,
      },
      {
        label: "China Round 2 — Qiu Haiyan",
        attacker: "Qiu Haiyan",
        minute: "Shootout · Rd 2",
        zone: "TR",
        documentedChance: true,
        provenanceNote: "Reconstructed placement (exact direction not recorded in checked sources).",
        windupMs: 1050,
        flightMs: 560,
      },
      liuYingKick,
      {
        label: "China Round 4 — Zhang Ouying",
        attacker: "Zhang Ouying",
        minute: "Shootout · Rd 4",
        zone: "TL",
        documentedChance: true,
        provenanceNote: "Reconstructed placement (exact direction not recorded in checked sources).",
        windupMs: 1000,
        flightMs: 540,
      },
      {
        label: "China Round 5 — Sun Wen",
        attacker: "Sun Wen",
        minute: "Shootout · Rd 5",
        zone: "LR",
        documentedChance: true,
        provenanceNote: "Reconstructed placement for full-shootout playability.",
        windupMs: 980,
        flightMs: 540,
      },
    ];
  }

  if (momentId === "keller-1998-brazil") {
    return [
      { label: "Edmundo fierce drive", attacker: "Edmundo", minute: "10'", zone: "LL", documentedChance: true, provenanceNote: "Documented (LA Times): Keller dove to his left to smother Edmundo's strike.", windupMs: 980, flightMs: 540 },
      { label: "Romário close-range rebound", attacker: "Romário", minute: "12'", zone: "LR", documentedChance: true, provenanceNote: "Documented (LA Times): Keller threw himself to his right around the post.", windupMs: 940, flightMs: 530 },
      { label: "Romário near-post strike", attacker: "Romário", minute: "24'", zone: "TR", documentedChance: true, provenanceNote: "Documented chance (LA Times); shot height reconstructed for gameplay.", windupMs: 920, flightMs: 520 },
      { label: "Romário close-range effort", attacker: "Romário", minute: "31'", zone: "C", documentedChance: true, provenanceNote: "Documented chance (LA Times); shot direction reconstructed for gameplay.", windupMs: 900, flightMs: 520 },
      { label: "Romário point-blank header", attacker: "Romário", minute: "Late 1H", zone: "LR", documentedChance: true, provenanceNote: "Documented (LA Times / Sounders): far-post header stopped, drawing Romário's handshake.", windupMs: 880, flightMs: 510 },
      { label: "Deflected strike — toe drag", attacker: "Brazil", minute: "1H/2H", zone: "LL", documentedChance: true, provenanceNote: "Documented (Sounders): deflected shot dragged around the post.", windupMs: 880, flightMs: 500 },
      { label: "2H Brazil wave #1", attacker: "Brazil", minute: "2H", zone: "TL", documentedChance: false, provenanceNote: "Gameplay reconstruction — 2H saves were not itemized shot-by-shot in match reports.", windupMs: 860, flightMs: 500 },
      { label: "2H Brazil wave #2", attacker: "Brazil", minute: "2H", zone: "TR", documentedChance: false, provenanceNote: "Gameplay reconstruction — 2H saves were not itemized shot-by-shot in match reports.", windupMs: 840, flightMs: 490 },
      { label: "2H Brazil wave #3", attacker: "Brazil", minute: "2H", zone: "C", documentedChance: false, provenanceNote: "Gameplay reconstruction — 2H saves were not itemized shot-by-shot in match reports.", windupMs: 820, flightMs: 490 },
      { label: "2H stoppage-time stop", attacker: "Brazil", minute: "90'", zone: "LR", documentedChance: false, provenanceNote: "Gameplay reconstruction — final save of Keller's 10-save shutout.", windupMs: 820, flightMs: 480 },
    ];
  }

  // 2014 World Cup R16 — Tim Howard vs. Belgium (15 confirmed saves)
  const belgiumShots: [string, string, DiveZone, boolean][] = [
    ["Divock Origi", "1' (0:38)", "C", true],
    ["Kevin De Bruyne", "1H", "LL", true],
    ["Jan Vertonghen", "1H", "TR", false],
    ["Eden Hazard", "1H", "LR", true],
    ["Divock Origi", "2H", "TL", true],
    ["Kevin Mirallas", "2H", "LL", true],
    ["Eden Hazard", "2H", "TR", true],
    ["Kevin De Bruyne", "2H", "LR", false],
    ["Belgian flurry #1", "~75'", "C", true],
    ["Belgian flurry #2", "~78'", "TL", true],
    ["Belgian flurry #3", "~82'", "LR", true],
    ["Kevin Mirallas", "85'", "LL", false],
    ["Eden Hazard", "89'", "TR", false],
    ["Romelu Lukaku", "ET 1", "C", true],
    ["Romelu Lukaku", "ET 2", "LR", true],
  ];
  return belgiumShots.map(([attacker, minute, zone, doc], idx) => ({
    label: `Shot ${idx + 1}/15 — ${attacker}`,
    attacker,
    minute,
    zone,
    documentedChance: doc,
    provenanceNote: doc
      ? "Documented Belgian chance; exact dive placement reconstructed for gameplay (Howard: 15 saves)."
      : "Illustrative gameplay reconstruction matching Tim Howard's confirmed 15-save barrage.",
    windupMs: Math.max(720, 920 - idx * 12),
    flightMs: Math.max(440, 520 - idx * 5),
  }));
}

// Subtle Web Audio synth SFX (zero external audio files; self-contained synth only)
class SynthSfx {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof AudioContext !== "undefined") {
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playKick(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playSave(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp glove thud + warm brass chime
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playGoal(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.24);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

let overlayEl: HTMLDivElement | null = null;
let styleInjected = false;
let rafId: number | null = null;
let keyHandler: ((e: KeyboardEvent) => void) | null = null;
let sfx: SynthSfx | null = null;

function injectGameStyles(): void {
  if (styleInjected) return;
  styleInjected = true;
  const st = document.createElement("style");
  st.id = "r4-game-styles";
  st.textContent = `
.r4-game-overlay {
  position: fixed;
  inset: 0;
  z-index: 960;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(20, 15, 11, 0.84);
  backdrop-filter: blur(5px);
  font-family: Montserrat, "Helvetica Neue", Arial, sans-serif;
  color: #f4ebd8;
}
.r4-game-overlay[hidden] { display: none; }
.r4-game-shell {
  width: min(940px, 96vw);
  max-height: 93vh;
  display: flex;
  flex-direction: column;
  background: #231b14;
  border: 2px solid #b5914f;
  border-radius: 12px;
  box-shadow: 0 28px 72px rgba(0, 0, 0, 0.65);
  overflow: hidden;
}
.r4-game-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  background: #332419;
  border-bottom: 2px solid #b5914f;
}
.r4-game-brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.r4-game-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #d9b773;
}
.r4-game-heading {
  margin: 0;
  font-family: Georgia, "Times New Roman", serif;
  font-size: 20px;
  color: #faf3e4;
}
.r4-game-top-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}
.r4-game-icon-btn {
  cursor: pointer;
  padding: 7px 12px;
  border-radius: 6px;
  border: 1px solid rgba(217, 183, 115, 0.55);
  background: rgba(255, 255, 255, 0.08);
  color: #f6efe2;
  font-size: 12px;
  font-weight: 700;
}
.r4-game-icon-btn:hover { background: rgba(217, 183, 115, 0.22); }
.r4-game-tabs {
  display: flex;
  gap: 6px;
  padding: 10px 18px;
  background: #2b2017;
  border-bottom: 1px solid rgba(181, 145, 79, 0.35);
  flex-wrap: wrap;
}
.r4-game-tab {
  cursor: pointer;
  padding: 8px 13px;
  border-radius: 6px;
  border: 1px solid rgba(181, 145, 79, 0.4);
  background: rgba(246, 239, 226, 0.06);
  color: #e6d8bd;
  font-size: 12px;
  font-weight: 700;
}
.r4-game-tab.is-active {
  background: #b5914f;
  color: #1f1710;
  border-color: #d9b773;
}
.r4-game-body {
  padding: 14px 18px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.r4-game-hud {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(246, 239, 226, 0.07);
  border: 1px solid rgba(181, 145, 79, 0.35);
  font-size: 12.5px;
}
.r4-game-score {
  display: flex;
  gap: 14px;
  align-items: center;
  font-weight: 700;
}
.r4-game-stat {
  color: #d9b773;
}
.r4-game-canvas-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  max-height: 410px;
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid #8f744b;
  background: #141d24;
  cursor: crosshair;
  user-select: none;
}
.r4-game-canvas-wrap canvas {
  width: 100%;
  height: 100%;
  display: block;
}
.r4-game-dive-bar {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
}
.r4-dive-btn {
  cursor: pointer;
  padding: 9px 6px;
  border-radius: 7px;
  border: 1px solid rgba(181, 145, 79, 0.55);
  background: #33261b;
  color: #f6efe2;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.r4-dive-btn:hover { background: #4a3726; border-color: #d9b773; }
.r4-dive-btn.is-picked { background: #b5914f; color: #1e160f; }
.r4-dive-key { font-size: 10px; opacity: 0.78; font-weight: 600; }
.r4-game-note {
  padding: 10px 13px;
  border-radius: 7px;
  background: rgba(246, 239, 226, 0.08);
  border-left: 4px solid #b5914f;
  font-size: 12px;
  line-height: 1.5;
  color: #e6dac2;
}
.r4-game-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
`;
  document.head.appendChild(st);
}

export function isArchiveRoom4GameOpen(): boolean {
  return !!overlayEl && !overlayEl.hidden;
}

export function closeArchiveRoom4Game(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (keyHandler) {
    window.removeEventListener("keydown", keyHandler);
    keyHandler = null;
  }
  if (sfx) {
    sfx.dispose();
    sfx = null;
  }
  if (overlayEl) {
    overlayEl.hidden = true;
    overlayEl.innerHTML = "";
  }
}

export function openArchiveRoom4GamePlayable(initialMoment: PlayableMomentId = "scurry-1999-shootout"): void {
  injectGameStyles();
  closeArchiveRoom4Game();

  if (!overlayEl) {
    overlayEl = document.createElement("div");
    overlayEl.className = "r4-game-overlay";
    overlayEl.setAttribute("role", "dialog");
    overlayEl.setAttribute("aria-modal", "true");
    overlayEl.addEventListener("click", (e) => {
      if (e.target === overlayEl) closeArchiveRoom4Game();
    });
    document.body.appendChild(overlayEl);
  }
  overlayEl.hidden = false;
  // Free the mouse for the playable moment's on-screen controls (same fix as the Room 1 table, Billy t1025u).
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch { /* ignore */ }
  }
  sfx = new SynthSfx();

  let momentId: PlayableMomentId = initialMoment;
  let fullShootout = false;
  let meta: PlayableMomentMeta = ROOM4_PLAYABLE_MOMENTS.find((m) => m.id === momentId) || ROOM4_PLAYABLE_MOMENTS[0];
  let shots: ShotScript[] = buildShotScript(momentId, fullShootout);

  // Game state machine
  type Phase = "ready" | "windup" | "flight" | "result" | "summary";
  let phase: Phase = "ready";
  let shotIndex = 0;
  let saves = 0;
  let goals = 0;
  let phaseStart = performance.now();
  let playerDive: DiveZone | null = null;
  let lastOutcome: "save" | "goal" | null = null;

  // Build DOM
  const shell = document.createElement("div");
  shell.className = "r4-game-shell";

  const top = document.createElement("div");
  top.className = "r4-game-top";
  const brand = document.createElement("div");
  brand.className = "r4-game-brand";
  const kicker = document.createElement("div");
  kicker.className = "r4-game-kicker";
  kicker.textContent = "Archive Room 4 · Interactive Crease Experience";
  const heading = document.createElement("h2");
  heading.className = "r4-game-heading";
  brand.append(kicker, heading);

  const topBtns = document.createElement("div");
  topBtns.className = "r4-game-top-controls";
  const muteBtn = document.createElement("button");
  muteBtn.type = "button";
  muteBtn.className = "r4-game-icon-btn";
  muteBtn.textContent = "🔊 SFX On";
  muteBtn.addEventListener("click", () => {
    if (!sfx) return;
    sfx.muted = !sfx.muted;
    muteBtn.textContent = sfx.muted ? "🔇 Muted" : "🔊 SFX On";
  });

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "r4-game-icon-btn";
  closeBtn.setAttribute("data-close", "1");
  closeBtn.textContent = "✕ Close (Esc)";
  closeBtn.addEventListener("click", closeArchiveRoom4Game);
  topBtns.append(muteBtn, closeBtn);
  top.append(brand, topBtns);

  // Moment selector tabs
  const tabsBar = document.createElement("div");
  tabsBar.className = "r4-game-tabs";
  const tabBtns = new Map<PlayableMomentId, HTMLButtonElement>();
  for (const m of ROOM4_PLAYABLE_MOMENTS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "r4-game-tab";
    b.textContent = m.shortTitle;
    b.addEventListener("click", () => selectMoment(m.id));
    tabsBar.append(b);
    tabBtns.set(m.id, b);
  }

  // Optional Full Shootout toggle (only visible for 1999 Scurry)
  const shootoutToggle = document.createElement("button");
  shootoutToggle.type = "button";
  shootoutToggle.className = "r4-game-tab";
  shootoutToggle.style.marginLeft = "auto";
  shootoutToggle.addEventListener("click", () => {
    fullShootout = !fullShootout;
    resetMoment();
  });
  tabsBar.append(shootoutToggle);

  const body = document.createElement("div");
  body.className = "r4-game-body";

  // HUD strip
  const hud = document.createElement("div");
  hud.className = "r4-game-hud";
  const matchInfoEl = document.createElement("div");
  const scoreEl = document.createElement("div");
  scoreEl.className = "r4-game-score";
  hud.append(matchInfoEl, scoreEl);

  // Canvas viewport
  const canvasWrap = document.createElement("div");
  canvasWrap.className = "r4-game-canvas-wrap";
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  canvasWrap.append(canvas);
  const ctx = canvas.getContext("2d")!;

  // 5 Dive Zone buttons
  const diveBar = document.createElement("div");
  diveBar.className = "r4-game-dive-bar";
  const diveBtns = new Map<DiveZone, HTMLButtonElement>();
  for (const z of ALL_ZONES) {
    const zm = ZONE_META[z];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "r4-dive-btn";
    btn.innerHTML = `<span>${zm.short}</span><span class="r4-dive-key">${zm.keyHint}</span>`;
    btn.addEventListener("click", () => triggerDive(z));
    diveBar.append(btn);
    diveBtns.set(z, btn);
  }

  // Provenance / historical honesty note
  const noteBox = document.createElement("div");
  noteBox.className = "r4-game-note";

  // Footer with Start / Replay
  const footer = document.createElement("div");
  footer.className = "r4-game-footer";
  const hintSpan = document.createElement("span");
  hintSpan.style.fontSize = "12px";
  hintSpan.style.color = "#cfc1a6";
  hintSpan.textContent = "Keeper POV (Left = Keeper's Left). Click any goal zone or press Q/A/S/D/E or Arrow keys to dive.";
  const replayBtn = document.createElement("button");
  replayBtn.type = "button";
  replayBtn.className = "r4-game-icon-btn";
  replayBtn.textContent = "↻ Replay Moment (R)";
  replayBtn.addEventListener("click", resetMoment);
  footer.append(hintSpan, replayBtn);

  body.append(hud, canvasWrap, diveBar, noteBox, footer);
  shell.append(top, tabsBar, body);
  overlayEl.append(shell);

  function updateHud(): void {
    heading.textContent = meta.title;
    for (const [id, b] of tabBtns) b.classList.toggle("is-active", id === momentId);
    shootoutToggle.hidden = momentId !== "scurry-1999-shootout";
    shootoutToggle.textContent = fullShootout ? "Mode: Full 5-Round Shootout" : "Mode: Kick #5 Clutch Save";

    const cur = shots[Math.min(shotIndex, shots.length - 1)];
    matchInfoEl.innerHTML = `<strong>${meta.keeper}</strong> vs. ${meta.opponent} · ${meta.dateDisplay} · ${meta.venue}`;
    scoreEl.innerHTML =
      `<span>Shot ${Math.min(shotIndex + 1, shots.length)}/${shots.length}</span>` +
      `<span class="r4-game-stat">Saves: ${saves} / ${meta.targetSaves}</span>` +
      `<span>Conceded: ${goals}</span>`;

    if (phase === "summary") {
      noteBox.innerHTML = `<strong>${meta.historicalOutcome}</strong><br/><span style="opacity:0.85">${meta.reconstructionNote}</span>`;
    } else if (cur) {
      noteBox.innerHTML = `<strong>${cur.minute} · ${cur.label}:</strong> ${cur.provenanceNote}`;
    }

    for (const [z, btn] of diveBtns) btn.classList.toggle("is-picked", playerDive === z);
  }

  function resetMoment(): void {
    meta = ROOM4_PLAYABLE_MOMENTS.find((m) => m.id === momentId) || ROOM4_PLAYABLE_MOMENTS[0];
    shots = buildShotScript(momentId, fullShootout);
    shotIndex = 0;
    saves = 0;
    goals = 0;
    playerDive = null;
    lastOutcome = null;
    phase = "ready";
    phaseStart = performance.now();
    updateHud();
  }

  function selectMoment(id: PlayableMomentId): void {
    momentId = id;
    resetMoment();
  }

  function startShot(): void {
    if (shotIndex >= shots.length) {
      phase = "summary";
      phaseStart = performance.now();
      updateHud();
      return;
    }
    playerDive = null;
    lastOutcome = null;
    phase = "windup";
    phaseStart = performance.now();
    updateHud();
  }

  function triggerDive(zone: DiveZone): void {
    if (phase === "ready") {
      startShot();
      return;
    }
    if (phase === "summary") {
      resetMoment();
      startShot();
      return;
    }
    if (phase === "windup" || phase === "flight") {
      playerDive = zone;
      for (const [z, btn] of diveBtns) btn.classList.toggle("is-picked", playerDive === z);
    }
  }

  // Click directly on canvas goal zones
  canvasWrap.addEventListener("click", (e) => {
    if (phase === "ready") {
      startShot();
      return;
    }
    if (phase === "summary") {
      resetMoment();
      startShot();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    // Map click to 5 zones
    let z: DiveZone = "C";
    if (rx < 0.37) z = ry < 0.45 ? "TL" : "LL";
    else if (rx > 0.63) z = ry < 0.45 ? "TR" : "LR";
    else z = "C";
    triggerDive(z);
  });

  // Keyboard controls
  keyHandler = (e: KeyboardEvent) => {
    if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      resetMoment();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      if (phase === "ready") {
        e.preventDefault();
        startShot();
        return;
      }
      if (phase === "summary") {
        e.preventDefault();
        resetMoment();
        startShot();
        return;
      }
    }
    const k = e.key.toLowerCase();
    if (k === "q") { e.preventDefault(); triggerDive("TL"); }
    else if (k === "a" || e.key === "ArrowLeft") { e.preventDefault(); triggerDive(e.shiftKey ? "TL" : "LL"); }
    else if (k === "s" || k === "w" || e.key === "ArrowDown" || e.key === " ") { e.preventDefault(); triggerDive("C"); }
    else if (k === "d" || e.key === "ArrowRight") { e.preventDefault(); triggerDive(e.shiftKey ? "TR" : "LR"); }
    else if (k === "e") { e.preventDefault(); triggerDive("TR"); }
    else if (e.key === "ArrowUp") { e.preventDefault(); triggerDive("C"); }
  };
  window.addEventListener("keydown", keyHandler);

  // Canvas 2D perspective broadcast renderer (behind-the-keeper POV)
  function drawFrame(now: number): void {
    const W = canvas.width;
    const H = canvas.height;
    const elapsed = now - phaseStart;
    const cur = shots[Math.min(shotIndex, shots.length - 1)];

    // Advance state machine
    if (phase === "windup" && cur && elapsed >= cur.windupMs) {
      phase = "flight";
      phaseStart = now;
      sfx?.playKick();
    } else if (phase === "flight" && cur && elapsed >= cur.flightMs) {
      const saved = playerDive === cur.zone;
      lastOutcome = saved ? "save" : "goal";
      if (saved) {
        saves++;
        sfx?.playSave();
      } else {
        goals++;
        sfx?.playGoal();
      }
      phase = "result";
      phaseStart = now;
      updateHud();
    } else if (phase === "result" && elapsed >= 1250) {
      shotIndex++;
      if (shotIndex >= shots.length) {
        phase = "summary";
        phaseStart = now;
        updateHud();
      } else {
        startShot();
      }
    }

    // 1. Stadium evening sky & warm floodlight glow
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.44);
    sky.addColorStop(0, "#101821");
    sky.addColorStop(1, "#22313f");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H * 0.44);

    // Subtle stadium crowd tier & floodlight halos
    ctx.fillStyle = "#19222b";
    ctx.fillRect(0, H * 0.28, W, H * 0.16);
    for (const lx of [W * 0.18, W * 0.82]) {
      const halo = ctx.createRadialGradient(lx, H * 0.12, 8, lx, H * 0.12, 160);
      halo.addColorStop(0, "rgba(255, 244, 210, 0.35)");
      halo.addColorStop(1, "rgba(255, 244, 210, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(lx - 160, 0, 320, H * 0.4);
    }

    // 2. Perspective mowed pitch
    const pitchTop = H * 0.42;
    const turf = ctx.createLinearGradient(0, pitchTop, 0, H);
    turf.addColorStop(0, "#234a32");
    turf.addColorStop(1, "#2f6443");
    ctx.fillStyle = turf;
    ctx.fillRect(0, pitchTop, W, H - pitchTop);

    // Subtle turf stripes
    ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
    for (let i = 0; i < 6; i++) {
      const y0 = pitchTop + i * 52;
      ctx.fillRect(0, y0, W, 26);
    }

    // Penalty box lines in perspective
    ctx.strokeStyle = "rgba(246, 242, 230, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W * 0.20, pitchTop + 18);
    ctx.lineTo(W * 0.80, pitchTop + 18);
    ctx.lineTo(W * 0.94, H);
    ctx.moveTo(W * 0.20, pitchTop + 18);
    ctx.lineTo(W * 0.06, H);
    ctx.stroke();

    // Penalty spot (where shooter strikes from)
    const spotX = W * 0.50;
    const spotY = pitchTop + 56;
    ctx.fillStyle = "rgba(246, 242, 230, 0.85)";
    ctx.beginPath();
    ctx.arc(spotX, spotY, 5, 0, Math.PI * 2);
    ctx.fill();

    // 3. Shooter silhouette at the penalty spot
    const windupT = phase === "windup" && cur ? Math.min(1, elapsed / cur.windupMs) : 0;
    const shooterLean =
      phase === "windup" && cur && windupT > 0.45
        ? cur.zone === "TL" || cur.zone === "LL"
          ? -10
          : cur.zone === "TR" || cur.zone === "LR"
            ? 10
            : 0
        : 0;
    ctx.save();
    ctx.translate(spotX + shooterLean * 0.6, spotY - 4);
    ctx.fillStyle = meta.opponentColor;
    ctx.beginPath();
    ctx.roundRect(-11, -46, 22, 28, 6);
    ctx.fill();
    ctx.fillStyle = "#e8d2b4";
    ctx.beginPath();
    ctx.arc(0, -56, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#181d22";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-5, -18);
    ctx.lineTo(-9, 0);
    ctx.moveTo(5, -18);
    ctx.lineTo(9 + (phase === "flight" ? 6 : 0), -2);
    ctx.stroke();
    ctx.restore();

    // 4. Goal frame (foreground crease view)
    const gx0 = W * 0.12;
    const gx1 = W * 0.88;
    const gy0 = H * 0.16;
    const gy1 = H * 0.84;
    const gw = gx1 - gx0;
    const gh = gy1 - gy0;

    // Subtle net grid inside goal
    ctx.strokeStyle = "rgba(240, 236, 226, 0.12)";
    ctx.lineWidth = 1;
    for (let x = gx0; x <= gx1; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, gy0);
      ctx.lineTo(x, gy1);
      ctx.stroke();
    }
    for (let y = gy0; y <= gy1; y += 28) {
      ctx.beginPath();
      ctx.moveTo(gx0, y);
      ctx.lineTo(gx1, y);
      ctx.stroke();
    }

    // 5 subtle clickable target zone guides during windup/flight
    if (phase === "windup" || phase === "flight") {
      for (const z of ALL_ZONES) {
        const zm = ZONE_META[z];
        const zx = gx0 + zm.gx * gw;
        const zy = gy0 + zm.gy * gh;
        const isTelegraph = phase === "windup" && cur && cur.zone === z && windupT > 0.52;
        const isPicked = playerDive === z;
        ctx.save();
        ctx.beginPath();
        ctx.arc(zx, zy, isPicked ? 34 : 26, 0, Math.PI * 2);
        ctx.fillStyle = isPicked
          ? "rgba(217, 183, 115, 0.32)"
          : isTelegraph
            ? "rgba(235, 190, 96, 0.24)"
            : "rgba(255, 255, 255, 0.06)";
        ctx.fill();
        ctx.strokeStyle = isPicked
          ? "#e6c373"
          : isTelegraph
            ? "rgba(235, 190, 96, 0.85)"
            : "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = isPicked ? 3 : 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Crisp white goalposts & crossbar
    ctx.strokeStyle = "#f4f1ea";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(gx0, gy1);
    ctx.lineTo(gx0, gy0);
    ctx.lineTo(gx1, gy0);
    ctx.lineTo(gx1, gy1);
    ctx.stroke();

    // 5. Goalkeeper articulated figure (dives smoothly to playerDive)
    const diveTarget = playerDive ? ZONE_META[playerDive] : { gx: 0.5, gy: 0.66 };
    const diveFrac =
      phase === "flight" && cur
        ? Math.min(1, elapsed / (cur.flightMs * 0.72))
        : phase === "result"
          ? 1
          : playerDive
            ? 0.45
            : 0;
    const kx = gx0 + (0.5 + (diveTarget.gx - 0.5) * diveFrac) * gw;
    const ky = gy0 + (0.68 + (diveTarget.gy - 0.68) * diveFrac) * gh;
    const tilt =
      playerDive === "TL" || playerDive === "LL"
        ? -0.82 * diveFrac
        : playerDive === "TR" || playerDive === "LR"
          ? 0.82 * diveFrac
          : 0;

    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(tilt);
    // Jersey torso
    ctx.fillStyle = meta.jerseyColor;
    ctx.beginPath();
    ctx.roundRect(-24, -44, 48, 60, 12);
    ctx.fill();
    // Accent shoulder stripe
    ctx.fillStyle = meta.jerseyAccent;
    ctx.fillRect(-24, -36, 48, 9);
    // Head
    ctx.fillStyle = "#e6ceb0";
    ctx.beginPath();
    ctx.arc(0, -60, 15, 0, Math.PI * 2);
    ctx.fill();
    // Outstretched arms + keeper gloves
    ctx.strokeStyle = meta.jerseyColor;
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-20, -30);
    ctx.lineTo(-56, -54);
    ctx.moveTo(20, -30);
    ctx.lineTo(56, -54);
    ctx.stroke();
    ctx.fillStyle = "#faf3e4";
    ctx.beginPath();
    ctx.arc(-60, -56, 11, 0, Math.PI * 2);
    ctx.arc(60, -56, 11, 0, Math.PI * 2);
    ctx.fill();
    // Shorts & legs
    ctx.strokeStyle = "#1a1f24";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-11, 16);
    ctx.lineTo(-20, 62);
    ctx.moveTo(11, 16);
    ctx.lineTo(20, 62);
    ctx.stroke();
    ctx.restore();

    // 6. Soccer ball trajectory
    if (cur && (phase === "windup" || phase === "flight" || phase === "result")) {
      const tz = ZONE_META[cur.zone];
      const tx = gx0 + tz.gx * gw;
      const ty = gy0 + tz.gy * gh;
      let bx = spotX;
      let by = spotY;
      let br = 7;
      if (phase === "flight") {
        const t = Math.min(1, elapsed / cur.flightMs);
        const ease = 1 - Math.pow(1 - t, 1.5);
        bx = spotX + (tx - spotX) * ease;
        by = spotY + (ty - spotY) * ease - Math.sin(t * Math.PI) * 34;
        br = 7 + 16 * ease;
      } else if (phase === "result") {
        const t = Math.min(1, elapsed / 550);
        if (lastOutcome === "save") {
          const deflectX = cur.zone === "TL" || cur.zone === "LL" ? -110 : cur.zone === "TR" || cur.zone === "LR" ? 110 : 0;
          bx = tx + deflectX * t;
          by = ty - 65 * Math.sin(t * Math.PI * 0.65);
          br = 22 - 4 * t;
        } else {
          bx = tx;
          by = ty + 24 * t;
          br = 21;
        }
      }
      // Ball shadow + paneled sphere
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(bx, by + br + 6, br * 0.9, br * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#faf8f2";
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#22252a";
      ctx.lineWidth = Math.max(1.2, br * 0.12);
      ctx.stroke();
      ctx.fillStyle = "#22252a";
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Banner overlays for Ready / Result / Summary
    if (phase === "ready") {
      ctx.fillStyle = "rgba(22, 16, 12, 0.72)";
      ctx.fillRect(W * 0.18, H * 0.31, W * 0.64, H * 0.36);
      ctx.strokeStyle = "#cfa95d";
      ctx.lineWidth = 3;
      ctx.strokeRect(W * 0.18, H * 0.31, W * 0.64, H * 0.36);

      ctx.textAlign = "center";
      ctx.fillStyle = "#d9b773";
      ctx.font = "700 18px Montserrat, sans-serif";
      ctx.fillText(meta.dateDisplay.toUpperCase() + " · " + meta.venue.toUpperCase(), W / 2, H * 0.39);
      ctx.fillStyle = "#faf3e4";
      ctx.font = "700 34px Georgia, serif";
      ctx.fillText(meta.keeper + " vs. " + meta.opponent, W / 2, H * 0.47);
      ctx.fillStyle = "#e6d8bd";
      ctx.font = "600 18px Montserrat, sans-serif";
      ctx.fillText("Click anywhere or press Enter / Space to step into the crease", W / 2, H * 0.58);
    } else if (phase === "result" && lastOutcome) {
      ctx.fillStyle = lastOutcome === "save" ? "rgba(40, 89, 67, 0.88)" : "rgba(124, 53, 48, 0.88)";
      ctx.fillRect(W * 0.31, H * 0.06, W * 0.38, 54);
      ctx.strokeStyle = "#e6c373";
      ctx.lineWidth = 2;
      ctx.strokeRect(W * 0.31, H * 0.06, W * 0.38, 54);
      ctx.textAlign = "center";
      ctx.fillStyle = "#faf3e4";
      ctx.font = "700 24px Montserrat, sans-serif";
      ctx.fillText(lastOutcome === "save" ? "SAVE! PARRIED AWAY" : "GOAL — BEAT THE KEEPER", W / 2, H * 0.06 + 35);
    } else if (phase === "summary") {
      ctx.fillStyle = "rgba(22, 16, 12, 0.84)";
      ctx.fillRect(W * 0.14, H * 0.22, W * 0.72, H * 0.56);
      ctx.strokeStyle = "#cfa95d";
      ctx.lineWidth = 3;
      ctx.strokeRect(W * 0.14, H * 0.22, W * 0.72, H * 0.56);

      ctx.textAlign = "center";
      ctx.fillStyle = "#d9b773";
      ctx.font = "700 18px Montserrat, sans-serif";
      ctx.fillText("MOMENT COMPLETE · " + meta.scoreline.toUpperCase(), W / 2, H * 0.31);

      ctx.fillStyle = "#faf3e4";
      ctx.font = "700 40px Georgia, serif";
      ctx.fillText(`You Saved ${saves} of ${shots.length}`, W / 2, H * 0.42);

      ctx.fillStyle = "#e6d8bd";
      ctx.font = "600 19px Montserrat, sans-serif";
      ctx.fillText(
        `Historical Mark: ${meta.keeper} — ${meta.targetSaves} ${meta.targetSaves === 1 ? "iconic shootout save" : "confirmed saves"}`,
        W / 2,
        H * 0.52,
      );

      ctx.fillStyle = "#d9b773";
      ctx.font = "600 17px Montserrat, sans-serif";
      ctx.fillText("Click or press Enter to replay, or switch moments above", W / 2, H * 0.66);
    }

    rafId = requestAnimationFrame(drawFrame);
  }

  resetMoment();
  rafId = requestAnimationFrame(drawFrame);
}
