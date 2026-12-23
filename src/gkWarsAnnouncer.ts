/**
 * Goalkeeper Wars stadium PA announcer.
 *
 * Reads the live action pill (snap.playByPlay) out loud with ONE fixed, pre-rendered
 * neural voice (young English female, Microsoft Edge neural "Emma", a cheerful voice with a wide, lively pitch range, rate +10%, with a gentle presence lift), shipped
 * as compact mono MP3 clips under public/audio/pa/ and played through a real Web Audio layer of stadium-PA mic cues (mic-key click/thump,
 * speaker tail, crowd swell on goals) that runs through a bandpass "horn speaker"
 * chain with presence boost and slapback echo.
 *
 * Because the voice is decoded into an AudioBuffer, the spoken voice itself now runs
 * through the stadium horn-speaker chain (bandpass, presence, compression, slapback,
 * reverb) together with the PA mic cues that open and close each call.
 *
 * Clips are lazy-loaded (fetched only once the visitor turns PA Audio on) and cached
 * as decoded AudioBuffers. The browser's speechSynthesis is never used for calls, so
 * the announcer always sounds like the same human voice. Dynamic keeper / team names
 * are not pre-rendered; each pill maps to the matching neural call plus score clip.
 *
 * Default is muted; the visitor's choice is persisted in localStorage.
 */

export type CallPriority = "big" | "normal" | "filler";
export type PaCueKind = "kickoff" | "goal" | "save" | "fulltime" | "normal";

export interface VoiceLike {
  name: string;
  lang: string;
  default?: boolean;
  localService?: boolean;
  voiceURI?: string;
}

export const PA_STORAGE_KEY = "gkhof.gkwars.paAudio";
export const PA_RATE = 1.1;
export const PA_PITCH = 1.12;
export const PA_VOLUME = 0.72;
/** Level of the neural voice clips into the stadium PA chain. */
export const PA_CLIP_LEVEL = 1.0;
/** Minimum gap between the start of consecutive spoken filler lines. */
export const FILLER_MIN_GAP_MS = 2600;
/** A lower-priority line that had to wait longer than this is dropped as stale. */
export const PENDING_STALE_MS = 3200;
/** Consecutive big calls are spaced at least this far apart (unless the first ended). */
export const BIG_MIN_GAP_MS = 900;

// ───────────────────────────── Pure helpers (unit-tested) ─────────────────────────────

const BIG_RE = /^(GOAL|SAVE|KICK SAVE|PARRY|TIP|REBOUND|WIDE|WAY OFF|POST|BAR|CROSSBAR|WINNER|FINAL|FULL[- ]?TIME|KICKOFF)|\bwins!|\bscores!/i;
const FILLER_RE = /dribbles|lines up her shot|sets up her (shot|kick)|puts the ball down|holds the ball|taking the pitch|winds up/i;

export function classifyCall(text: string): CallPriority {
  const t = text.trim();
  if (BIG_RE.test(t)) return "big";
  if (FILLER_RE.test(t)) return "filler";
  return "normal";
}

export function cueForCall(text: string): PaCueKind {
  const t = text.trim();
  if (/^(Final|Full[- ]?time)/i.test(t) || /\bwins\b/i.test(t)) return "fulltime";
  if (/^GOAL/i.test(t)) return "goal";
  if (/^Kickoff/i.test(t)) return "kickoff";
  if (/^(SAVE|KICK SAVE|PARRY|TIP|REBOUND)/i.test(t)) return "save";
  return "normal";
}

/** Turn on-screen shorthand into words a speech engine reads naturally. */
export function toSpokenText(text: string): string {
  return text
    .replace(/\(skipped ahead\)/gi, "")
    .replace(/\b1-1-1\b/g, "one on one on one")
    .replace(/\b2v3\b/gi, "two versus three")
    .replace(/\s*·\s*/g, ". ")
    .replace(/(\d)\s*[–-]\s*(\d)/g, "$1 to $2")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/(\d)\s*[×x]\b/g, "$1 times")
    .replace(/\s+/g, " ")
    .replace(/\.\s*\./g, ".")
    .trim();
}

const PREFERRED_FEMALE = [
  "samantha", "ava", "nicky", "allison", "susan", "victoria", "karen", "tessa", "moira", "fiona",
  "kate", "serena", "aria", "jenny", "emma", "michelle", "zira", "google us english", "google uk english female",
  "salli", "joanna", "kendra", "kimberly", "ivy", "libby", "sonia", "natasha", "clara", "flo", "shelley",
  "sandy",
];
const MALE_NAMES = [
  "alex", "daniel", "fred", "tom", "aaron", "arthur", "oliver", "rishi", "ralph", "albert", "bruce", "junior",
  "guy", "davis", "jason", "tony", "eric", "roger", "steffan", "christopher", "brian", "andrew", "liam",
  "ryan", "thomas", "james", "george", "lee", "gordon", "nathan", "reed", "rocko", "eddy", "grandpa",
  "google uk english male", "david", "mark", "male",
];
const NOVELTY = ["grandma", "grandpa", "bells", "bubbles", "trinoids", "whisper", "zarvox", "bad news", "good news",
  "bahh", "boing", "cellos", "wobble", "jester", "organ", "superstar", "kathy", "deranged", "hysterical", "pipe organ", "albert"];

function hasWord(name: string, list: string[]): boolean {
  return list.some((w) => name === w || name.startsWith(w + " ") || name.startsWith(w + "(") || name.includes(" " + w + " ") || name.includes("(" + w));
}

/** Higher is better. Returns -Infinity for non-English voices. */
export function scoreVoice(v: VoiceLike): number {
  const lang = (v.lang || "").toLowerCase().replace("_", "-");
  if (!lang.startsWith("en")) return -Infinity;
  const name = (v.name || "").toLowerCase();
  let s = 0;
  if (lang === "en-us") s += 30;
  else if (lang === "en-gb" || lang === "en-au") s += 18;
  else s += 10;
  const prefIdx = PREFERRED_FEMALE.findIndex((p) => name.includes(p));
  const female = prefIdx >= 0 || /female|woman/.test(name);
  const male = !female && (hasWord(name, MALE_NAMES) || /\bmale\b/.test(name));
  if (female) s += 100 - Math.max(0, prefIdx);
  if (male) s -= 60;
  if (NOVELTY.some((n) => name.includes(n))) s -= 80;
  // Modern neural / enhanced system voices sound younger and livelier.
  if (/premium|enhanced|natural|neural|online/.test(name)) s += 25;
  if (/compact/.test(name)) s -= 5;
  if (v.localService === false) s += 4; // network voices (e.g. Google) are usually higher quality
  return s;
}

export function pickBestVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const v of voices) {
    const sc = scoreVoice(v);
    if (sc > bestScore) { bestScore = sc; best = v; }
  }
  return best ?? voices[0] ?? null;
}

export type Decision = "ignore" | "speak" | "interrupt" | "queue" | "drop";

export interface PacingState {
  lastText: string | null;
  speaking: boolean;
  speakingPriority: CallPriority | null;
  speakingStartedAt: number;
  lastFillerAt: number;
  hasPending: boolean;
}

/**
 * Decide what to do with a new play-by-play line.
 *  - identical consecutive text is ignored
 *  - a big call (Goal / Save / Winner / Full-time ...) interrupts filler / normal chatter,
 *    and replaces an earlier big call once that one has had its minimum air time
 *  - lower-priority lines never cut off a big call; they wait (queue) and go stale
 *  - filler lines are throttled so setup chatter doesn't talk over the action
 */
export function decideCall(st: PacingState, text: string, now: number): Decision {
  const t = text.trim();
  if (!t) return "ignore";
  if (t === st.lastText) return "ignore";
  const p = classifyCall(t);
  if (!st.speaking) {
    if (p === "filler" && now - st.lastFillerAt < FILLER_MIN_GAP_MS && st.lastFillerAt > 0) return "drop";
    return "speak";
  }
  const cur = st.speakingPriority ?? "normal";
  const age = now - st.speakingStartedAt;
  if (p === "big") {
    if (cur !== "big") return "interrupt";
    return age >= BIG_MIN_GAP_MS ? "interrupt" : "queue";
  }
  if (cur === "big") return "queue";
  if (p === "filler") return cur === "filler" ? "queue" : "drop";
  // normal line while a normal/filler line is speaking: let filler finish briefly, else queue
  if (cur === "filler" && age > 1500) return "interrupt";
  return "queue";
}

// ───────────────────────── Pre-rendered neural PA clip library ─────────────────────────

/** Folder (relative to the site base) holding the mono neural-TTS announcer clips. */
export const PA_CLIP_DIR = "audio/pa/";
/** Highest score rendered as a "A to B" clip. */
export const PA_MAX_SCORE = 7;
/** Short gap inserted between stitched clips of one call. */
export const PA_STITCH_GAP_S = 0.07;

export function paClipUrl(id: string, base?: string): string {
  const b = base ?? (typeof import.meta !== "undefined" && import.meta.env ? import.meta.env.BASE_URL : "./") ?? "./";
  return b + PA_CLIP_DIR + id + ".mp3";
}

function scoreClip(a: string, b: string): string | null {
  const x = Number(a), y = Number(b);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > PA_MAX_SCORE || y > PA_MAX_SCORE) return null;
  return `score-${x}-${y}`;
}

const SAVE_PHRASES: [RegExp, string][] = [
  [/collapses onto one leg and scoops/i, "save-collapse"],
  [/drops a knee and scoops/i, "save-knee-drop"],
  [/kicks her legs out and smothers/i, "save-legs-out"],
  [/blocks .*low strike with her boot/i, "kick-save-clean"],
  [/basket catch/i, "save-basket"],
  [/plucks .*high shot out of the air/i, "save-high-catch"],
  [/full stretch to deny/i, "save-stretch-dive"],
  [/sticks out a boot and deflects/i, "kick-save-rebound"],
  [/snaps her hands down low and rebounds/i, "parry-legs-out"],
  [/springs up and parries/i, "tip-high"],
  [/stretches out and palms/i, "parry-stretch"],
  [/blocks .*shot back out/i, "rebound-block"],
];

const PREP_PHRASES: [RegExp, string][] = [
  [/dribbles the pass forward at her feet and sets up her shot/i, "prep-dribble-shot"],
  [/lines up her shot from the ground/i, "prep-lines-up"],
  [/puts the ball down at her feet and dribbles forward/i, "prep-puts-down"],
  [/winds up to throw/i, "prep-throw"],
  [/plants her feet and sets up her kick/i, "prep-kick"],
];

/**
 * Map a live play-by-play pill to the sequence of pre-rendered neural clips that reads it.
 * Keeper / team names are dynamic (1,000+ pool names) so they are not spoken; the call keeps
 * the action, the score and the consequences. Returns [] for an unrecognised pill (silent —
 * the robotic browser voice is never used).
 */
export function clipsForCall(text: string): string[] {
  const t = (text || "").trim();
  if (!t) return [];
  let m: RegExpMatchArray | null;

  if (/^Teams taking the pitch/i.test(t)) return ["taking-pitch"];
  if (/^Kickoff!/i.test(t)) return ["kickoff"];

  if (/^Final score/i.test(t)) {
    m = t.match(/(\d+)\s*[–-]\s*(\d+)/);
    const s = m ? scoreClip(m[1], m[2]) : null;
    return s ? ["final-score", s] : ["final-score"];
  }

  if (/^GOAL by /i.test(t)) {
    m = t.match(/\((\d+)\s*[–-]\s*(\d+)\)/);
    const s = m ? scoreClip(m[1], m[2]) : null;
    const out = ["goal"];
    if (s) out.push(s);
    if (/Subs:/i.test(t)) out.push("subs");
    return out;
  }

  if (/^GOAL!/i.test(t)) {
    m = t.match(/wins\s+(\d+)\s*[–-]\s*(\d+)/i);
    const s = m ? scoreClip(m[1], m[2]) : null;
    const out = ["goal-scores"];
    if (s) out.push(s, "wins");
    return out;
  }

  if (/^REBOUND OUT!/i.test(t)) {
    m = t.match(/\((\d)\s+opposing attacks? out/i);
    const sev = m ? Math.min(3, Math.max(1, Number(m[1]))) : 2;
    return [`rebound-out-${sev}`];
  }

  if (/^(WIDE|WAY OFF)!/i.test(t)) {
    const pre = /^WAY OFF!/i.test(t) ? "wayoff" : "wide";
    const how = /over the crossbar/i.test(t) ? "over" : "wide";
    m = t.match(/\((\d)\s+opposing attacks? out/i);
    const sev = m ? Math.min(3, Math.max(1, Number(m[1]))) : 2;
    return [`${pre}-${how}-${sev}`];
  }

  if (/^(SAVE|KICK SAVE|PARRY|TIP|REBOUND)!/i.test(t)) {
    for (const [re, id] of SAVE_PHRASES) if (re.test(t)) return [id];
    if (/^KICK SAVE/i.test(t)) return ["kick-save-clean"];
    if (/^PARRY/i.test(t)) return ["parry-stretch"];
    if (/^TIP/i.test(t)) return ["tip-high"];
    if (/^REBOUND/i.test(t)) return ["rebound-block"];
    return ["save-basket"];
  }

  for (const [re, id] of PREP_PHRASES) if (re.test(t)) return [id];
  return [];
}

/** Every clip id the library ships (used by the build script manifest check and tests). */
export function allPaClipIds(): string[] {
  const ids = new Set<string>();
  const samples = [
    "Teams taking the pitch in 1-1-1 formation.",
    "Kickoff! A vs B — First to 5 points (1-1-1 Goalkeeper Wars).",
    "X dribbles the pass forward at her feet and sets up her shot.",
    "X lines up her shot from the ground.",
    "X puts the ball down at her feet and dribbles forward.",
    "X holds the ball, plants her feet and winds up to throw!",
    "X holds the ball, plants her feet and sets up her kick.",
    "SAVE! S collapses onto one leg and scoops A's shot cleanly into her chest!",
    "SAVE! S shuffles across, drops a knee and scoops A's shot cleanly!",
    "SAVE! S kicks her legs out and smothers A's low drive!",
    "KICK SAVE! S blocks A's low strike with her boot!",
    "SAVE! S steps behind it and takes a clean basket catch against A!",
    "SAVE! S hops up and plucks A's high shot out of the air!",
    "SAVE! S flies across at full stretch to deny A!",
    "KICK SAVE! S sticks out a boot and deflects A's drive away!",
    "PARRY! S kicks her legs out, snaps her hands down low and rebounds A's shot!",
    "TIP! S springs up and parries A's high strike away!",
    "PARRY! S stretches out and palms A's shot away!",
    "REBOUND! S blocks A's shot back out!",
    "goal", "goal-scores", "wins", "subs", "final-score",
  ];
  for (const s of samples) { if (/^[a-z-]+$/.test(s)) ids.add(s); else for (const c of clipsForCall(s)) ids.add(c); }
  for (let sv = 1; sv <= 3; sv++) {
    ids.add(`rebound-out-${sv}`);
    for (const p of ["wide", "wayoff"]) for (const h of ["wide", "over"]) ids.add(`${p}-${h}-${sv}`);
  }
  for (let a = 0; a <= PA_MAX_SCORE; a++) for (let b = 0; b <= PA_MAX_SCORE; b++) ids.add(`score-${a}-${b}`);
  return [...ids].sort();
}

// ───────────────────────────── Web Audio stadium PA chain ─────────────────────────────

export interface PaChain {
  input: AudioNode;
  output: AudioNode;
  dispose(): void;
}

/**
 * Stadium horn-speaker chain: high-pass ~350 Hz → low-pass ~3.4 kHz → presence peak ~1.8 kHz
 * → soft saturation → compression → slapback echo + short stadium impulse → output gain.
 * Use it for PA cues now and for pre-rendered announcer clips later.
 */
export function paFilterChain(ctx: BaseAudioContext, destination: AudioNode, level = 1): PaChain {
  const input = ctx.createGain();
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass"; hp.frequency.value = 350; hp.Q.value = 0.8;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 3400; lp.Q.value = 0.9;
  const presence = ctx.createBiquadFilter();
  presence.type = "peaking"; presence.frequency.value = 1800; presence.gain.value = 6; presence.Q.value = 1.1;
  const sat = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(1.8 * x) / Math.tanh(1.8);
  }
  sat.curve = curve;
  sat.oversample = "2x";
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -22; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;

  const dry = ctx.createGain(); dry.gain.value = 0.85;
  const slap = ctx.createDelay(0.5); slap.delayTime.value = 0.115;
  const slapFb = ctx.createGain(); slapFb.gain.value = 0.22;
  const slapWet = ctx.createGain(); slapWet.gain.value = 0.28;
  const conv = ctx.createConvolver();
  conv.buffer = makeStadiumImpulse(ctx, 1.1);
  const convWet = ctx.createGain(); convWet.gain.value = 0.22;
  const out = ctx.createGain(); out.gain.value = level;

  input.connect(hp); hp.connect(lp); lp.connect(presence); presence.connect(sat); sat.connect(comp);
  comp.connect(dry); dry.connect(out);
  comp.connect(slap); slap.connect(slapFb); slapFb.connect(slap); slap.connect(slapWet); slapWet.connect(out);
  comp.connect(conv); conv.connect(convWet); convWet.connect(out);
  out.connect(destination);

  return {
    input,
    output: out,
    dispose() {
      for (const n of [input, hp, lp, presence, sat, comp, dry, slap, slapFb, slapWet, conv, convWet, out]) {
        try { n.disconnect(); } catch { /* already gone */ }
      }
    },
  };
}

/** Short decaying-noise impulse with a few early reflections (open stadium bowl). */
function makeStadiumImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sr * seconds));
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2);
    }
    for (const [ms, g] of [[37, 0.5], [83, 0.38], [141, 0.26], [212, 0.18]] as const) {
      const idx = Math.floor((sr * ms) / 1000) + (ch ? 40 : 0);
      if (idx < len) d[idx] += g;
    }
  }
  return buf;
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

// ───────────────────────────── Announcer controller ─────────────────────────────

/** Injectable clip loader (tests supply decoded buffers without network/Web Audio decoding). */
export type ClipLoader = (id: string, ctx: AudioContext) => Promise<AudioBuffer | null>;

export interface AnnouncerDeps {
  loadClip?: ClipLoader;
  baseUrl?: string;
  makeAudioContext?: () => AudioContext | null;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  now?: () => number;
}

export class GkWarsAnnouncer {
  private enabled = false;
  private active = false;
  private deps: AnnouncerDeps;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private chain: PaChain | null = null;
  private clipCache = new Map<string, Promise<AudioBuffer | null>>();
  private currentSources: AudioBufferSourceNode[] = [];
  private speakToken = 0;
  private warmed = false;
  private speedMult = 1;
  private pending: { text: string; at: number } | null = null;
  private st: PacingState = { lastText: null, speaking: false, speakingPriority: null, speakingStartedAt: 0, lastFillerAt: 0, hasPending: false };
  private lastLatest: string | null = null;
  private listeners = new Set<(on: boolean) => void>();
  private watchdog: ReturnType<typeof setTimeout> | null = null;

  constructor(deps: AnnouncerDeps = {}) {
    this.deps = deps;
    const storage = deps.storage !== undefined ? deps.storage : safeStorage();
    try { this.enabled = storage?.getItem(PA_STORAGE_KEY) === "on"; } catch { this.enabled = false; }
  }

  /** Neural clips play through Web Audio; no browser speech engine is required. */
  get isSupported(): boolean {
    if (this.deps.makeAudioContext || this.deps.loadClip) return true;
    if (typeof window === "undefined") return false;
    return !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
  }
  get isEnabled(): boolean { return this.enabled; }
  get isActive(): boolean { return this.active; }
  get selectedVoiceName(): string | null { return "en-US-EmmaNeural (pre-rendered)"; }

  onChange(fn: (on: boolean) => void): void { this.listeners.add(fn); }

  /** Live match is on screen: calls may be spoken. */
  beginMatch(): void {
    this.active = true;
    if (this.enabled) this.warmClips();
    this.resetPacing();
    this.lastLatest = null;
  }

  /** Leaving the live match (quit, continue to bracket, close): stop everything at once. */
  endMatch(): void {
    this.active = false;
    this.stopSpeaking();
    this.resetPacing();
    this.lastLatest = null;
  }

  setSpeed(mult: 1 | 2): void { this.speedMult = mult; }

  /** Toggle from the HUD button (a user gesture, so audio can be unlocked here). */
  setEnabled(on: boolean): void {
    this.enabled = on;
    const storage = this.deps.storage !== undefined ? this.deps.storage : safeStorage();
    try { storage?.setItem(PA_STORAGE_KEY, on ? "on" : "off"); } catch { /* private mode */ }
    if (on) {
      this.unlockAudio();
      this.warmClips();
      this.resetPacing();
      // Read the line currently on the pill so turning it on gives instant feedback.
      if (this.active && this.lastLatest) this.handleCall(this.lastLatest);
    } else {
      this.stopSpeaking();
      this.pending = null;
    }
    for (const fn of this.listeners) fn(on);
  }

  toggle(): void { this.setEnabled(!this.enabled); }

  /** Feed every HUD snapshot's playByPlay here. */
  onPlayByPlay(text: string): void {
    if (!this.active) return;
    const t = (text || "").trim();
    if (!t) return;
    const changed = t !== this.lastLatest;
    this.lastLatest = t;
    if (!this.enabled || !changed) {
      this.flushPending();
      return;
    }
    this.handleCall(t);
    this.flushPending();
  }

  // ── internals ──

  private now(): number { return this.deps.now ? this.deps.now() : Date.now(); }

  private resetPacing(): void {
    this.st = { lastText: null, speaking: false, speakingPriority: null, speakingStartedAt: 0, lastFillerAt: 0, hasPending: false };
    this.pending = null;
  }

  private handleCall(t: string): void {
    const d = decideCall(this.st, t, this.now());
    if (d === "ignore") return;
    this.st.lastText = t;
    if (d === "drop") return;
    if (d === "queue") {
      // Keep a waiting big call rather than letting later setup chatter overwrite it.
      if (this.pending && classifyCall(this.pending.text) === "big" && classifyCall(t) !== "big") return;
      this.pending = { text: t, at: this.now() };
      return;
    }
    if (d === "interrupt") { this.stopSpeaking(); this.pending = null; }
    this.speak(t);
  }

  private flushPending(): void {
    if (!this.pending || this.st.speaking) return;
    const p = this.pending;
    this.pending = null;
    if (!this.enabled || !this.active) return;
    if (this.now() - p.at > PENDING_STALE_MS) return;
    if (classifyCall(p.text) === "filler" && this.st.lastFillerAt > 0 && this.now() - this.st.lastFillerAt < FILLER_MIN_GAP_MS) return;
    this.speak(p.text);
  }

  private speak(t: string): void {
    const pr = classifyCall(t);
    const started = this.now();
    const token = ++this.speakToken;
    this.st.speaking = true;
    this.st.speakingPriority = pr;
    this.st.speakingStartedAt = started;
    if (pr === "filler") this.st.lastFillerAt = started;

    const cue = cueForCall(t);
    if (cue !== "normal") this.playCue(cue, "open");

    const done = () => {
      if (this.st.speakingStartedAt !== started || token !== this.speakToken) return; // superseded
      this.st.speaking = false;
      this.st.speakingPriority = null;
      this.currentSources = [];
      if (this.watchdog) { clearTimeout(this.watchdog); this.watchdog = null; }
      if (cue === "goal" || cue === "fulltime") this.playCue(cue, "tail");
      this.flushPending();
    };

    // One fixed neural voice, played as pre-rendered clips through the PA chain.
    // No speechSynthesis fallback: an unmapped pill or a failed fetch simply stays silent.
    const ids = clipsForCall(t);
    const ctx = this.ensureCtx();
    if (!ids.length || !ctx || !this.chain) { done(); return; }
    if (ctx.state === "suspended") ctx.resume().catch(() => undefined);

    if (this.watchdog) clearTimeout(this.watchdog);
    this.watchdog = setTimeout(done, 6000 + ids.length * 4000);

    Promise.all(ids.map((id) => this.loadClip(id, ctx)))
      .then((bufs) => {
        if (token !== this.speakToken || this.st.speakingStartedAt !== started || !this.st.speaking) return;
        if (!this.enabled || !this.active) { done(); return; }
        const playable = bufs.filter((b): b is AudioBuffer => !!b);
        if (!playable.length || !this.chain) { done(); return; }
        const rate = this.speedMult === 2 ? 1.12 : 1;
        let at = ctx.currentTime + (cue !== "normal" ? 0.14 : 0.03);
        let end = at;
        this.currentSources = [];
        for (const buf of playable) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = rate;
          const g = ctx.createGain();
          g.gain.value = PA_CLIP_LEVEL;
          src.connect(g); g.connect(this.chain.input);
          src.start(at);
          this.currentSources.push(src);
          const dur = buf.duration / rate;
          end = at + dur;
          at = end + PA_STITCH_GAP_S;
        }
        const last = this.currentSources[this.currentSources.length - 1];
        last.onended = () => done();
        if (this.watchdog) clearTimeout(this.watchdog);
        this.watchdog = setTimeout(done, Math.max(300, (end - ctx.currentTime) * 1000) + 800);
      })
      .catch(() => done());
  }

  private loadClip(id: string, ctx: AudioContext): Promise<AudioBuffer | null> {
    let p = this.clipCache.get(id);
    if (!p) {
      p = (async () => {
        try {
          if (this.deps.loadClip) return await this.deps.loadClip(id, ctx);
          const res = await fetch(paClipUrl(id, this.deps.baseUrl));
          if (!res.ok) return null;
          const data = await res.arrayBuffer();
          return await ctx.decodeAudioData(data);
        } catch { return null; }
      })();
      this.clipCache.set(id, p);
      // Allow a retry later if the fetch failed (e.g. brief offline blip).
      p.then((b) => { if (!b) this.clipCache.delete(id); }).catch(() => this.clipCache.delete(id));
    }
    return p;
  }

  /** Pre-fetch the clip library in the background (only once PA Audio is on). */
  private warmClips(): void {
    if (this.warmed) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.warmed = true;
    const ids = allPaClipIds();
    let i = 0;
    const next = () => {
      if (i >= ids.length) return;
      const id = ids[i++];
      this.loadClip(id, ctx).then(next, next);
    };
    for (let k = 0; k < 4; k++) next();
  }

  private stopSpeaking(): void {
    this.st.speaking = false;
    this.st.speakingPriority = null;
    this.st.speakingStartedAt = -1;
    this.speakToken++;
    for (const src of this.currentSources) {
      try { src.onended = null; src.stop(); } catch { /* already stopped */ }
    }
    this.currentSources = [];
    if (this.watchdog) { clearTimeout(this.watchdog); this.watchdog = null; }
  }

  private unlockAudio(): void {
    const ctx = this.ensureCtx();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => undefined);
  }

  private ensureCtx(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      if (this.deps.makeAudioContext) this.ctx = this.deps.makeAudioContext();
      else if (typeof window !== "undefined") {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        this.ctx = Ctor ? new Ctor() : null;
      }
    } catch { this.ctx = null; }
    if (this.ctx) {
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5; // tasteful, never loud
      this.master.connect(this.ctx.destination);
      this.chain = paFilterChain(this.ctx, this.master, 1);
    }
    return this.ctx;
  }

  /** PA mic cues through the real stadium-speaker chain. */
  private playCue(kind: PaCueKind, part: "open" | "tail"): void {
    if (!this.enabled || !this.active) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.chain) return;
    if (ctx.state === "suspended") { ctx.resume().catch(() => undefined); return; }
    const t0 = ctx.currentTime + 0.01;
    const dest = this.chain.input;
    try {
      if (part === "open") {
        // Mic-key click: tiny high tick.
        this.burst(ctx, dest, t0, 0.018, 0.35, 2500);
        // Key thump: short low sine drop.
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(190, t0); o.frequency.exponentialRampToValueAtTime(95, t0 + 0.07);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.32, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
        o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + 0.1);
        // Faint open-mic hiss under the call.
        this.burst(ctx, dest, t0 + 0.02, 0.35, 0.025, 1800);
      } else {
        // Speaker tail: mic release click + short airy decay.
        this.burst(ctx, dest, t0, 0.02, 0.22, 2200);
        this.burst(ctx, dest, t0 + 0.02, 0.3, 0.03, 1500);
      }
      if (part === "open" && (kind === "goal" || kind === "fulltime")) this.crowdSwell(ctx, dest, t0, kind === "fulltime" ? 3.2 : 2.4);
      if (part === "open" && kind === "kickoff") this.crowdSwell(ctx, dest, t0, 1.4, 0.5);
    } catch { /* audio is best-effort */ }
  }

  private burst(ctx: AudioContext, dest: AudioNode, at: number, dur: number, level: number, center: number): void {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, dur + 0.02);
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = center; bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(bp); bp.connect(g); g.connect(dest); src.start(at); src.stop(at + dur + 0.02);
  }

  /** Synthesized crowd roar: band-shaped noise with a slow swell and long decay. */
  private crowdSwell(ctx: AudioContext, dest: AudioNode, at: number, dur: number, scale = 1): void {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, dur + 0.1);
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.55;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.16 * scale, at + dur * 0.28);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    // Slow amplitude wobble so it reads as a crowd, not static.
    const lfo = ctx.createOscillator(); const lfoG = ctx.createGain();
    lfo.frequency.value = 3.1; lfoG.gain.value = 0.03 * scale;
    lfo.connect(lfoG); lfoG.connect(g.gain); lfo.start(at); lfo.stop(at + dur + 0.05);
    src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(dest);
    src.start(at); src.stop(at + dur + 0.1);
  }

  /**
   * Future upgrade path: play a pre-rendered announcer clip (e.g. neural TTS MP3/OGG
   * shipped as a static asset) through the exact stadium PA filter chain.
   */
  async playPaClip(url: string, level = 1): Promise<void> {
    const ctx = this.ensureCtx();
    if (!ctx || !this.chain) return;
    const data = await (await fetch(url)).arrayBuffer();
    const buf = await ctx.decodeAudioData(data);
    this.playPaBuffer(buf, level);
  }

  playPaBuffer(buf: AudioBuffer, level = 1): AudioBufferSourceNode | null {
    const ctx = this.ensureCtx();
    if (!ctx || !this.chain) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = level;
    src.connect(g); g.connect(this.chain.input);
    src.start();
    return src;
  }
}

function safeStorage(): Storage | null {
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
}

let shared: GkWarsAnnouncer | null = null;
export function getGkWarsAnnouncer(): GkWarsAnnouncer {
  if (!shared) shared = new GkWarsAnnouncer();
  return shared;
}
