/**
 * Reads Goalkeeper Wars action pills aloud.
 * A bright, youthful woman — about twenty, a college broadcaster: professional,
 * high energy, never a cartoon. Web Speech API, because this is a static site
 * with no audio assets and no server. Rapid pills replace the one in progress
 * so the queue never stacks up.
 */

const STORAGE_KEY = "gkhof-commentator";

const FEMALE_NAMES = [
  "samantha", "victoria", "moira", "karen", "fiona", "tessa", "veena", "serena",
  "kate", "susan", "allison", "ava", "aria", "jenny", "zira", "hazel", "libby",
  "sonia", "kathy", "emily", "emma", "amy", "joanna", "kendra", "kimberly",
  "salli", "ivy", "nicole", "olivia", "natasha", "catherine", "sara", "sarah",
  "michelle", "heather", "linda", "shelley", "sandy", "melina", "paulina",
  "amelie", "joelle", "chloe", "fiona", "nora", "luna",
];

const MALE_NAMES = [
  "daniel", "david", "alex", "fred", "aaron", "arthur", "george", "james",
  "rishi", "thomas", "tom", "lee", "gordon", "ralph", "albert", "bruce",
  "junior", "reed", "rocko", "eddy", "grandpa", "male", "ravi", "oliver",
  "evan", "nathan", "guy", "diego", "jorge",
];

let enabled = loadEnabled();
let primed = false;
let lastText = "";
let token = 0;
let chosen: SpeechSynthesisVoice | null = null;
let chosenFemale = false;

function loadEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function synth(): SpeechSynthesis | null {
  if (typeof window === "undefined") return null;
  return window.speechSynthesis ?? null;
}

function scoreVoice(v: SpeechSynthesisVoice): number {
  const lang = (v.lang || "").toLowerCase();
  if (!lang.startsWith("en")) return -1;
  const n = v.name.toLowerCase();
  let s = 12;
  if (lang === "en-us" || lang === "en-gb" || lang.startsWith("en-us") || lang.startsWith("en-gb")) s += 8;
  if (n.includes("female") || n.includes("woman")) s += 28;
  if (n.includes("male") && !n.includes("female")) s -= 36;
  for (const name of FEMALE_NAMES) if (n.includes(name)) s += 24;
  for (const name of MALE_NAMES) if (n.includes(name)) s -= 30;
  // Bright / natural neural voices read younger than the classic system male default.
  if (n.includes("natural") || n.includes("neural") || n.includes("premium")) s += 4;
  if (v.default) s += 1;
  return s;
}

function pickVoice(): { voice: SpeechSynthesisVoice | null; female: boolean } {
  const s = synth();
  if (!s) return { voice: null, female: false };
  const voices = s.getVoices();
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = 0;
  for (const v of voices) {
    const sc = scoreVoice(v);
    if (sc > bestScore) {
      bestScore = sc;
      best = v;
    }
  }
  const female = !!best && scoreVoice(best) >= 30;
  return { voice: best, female };
}

function refreshVoice(): void {
  const picked = pickVoice();
  chosen = picked.voice;
  chosenFemale = picked.female;
}

export function isCommentatorOn(): boolean {
  return enabled;
}

export function commentatorSupported(): boolean {
  return !!synth();
}

export function setCommentatorOn(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* private mode */
  }
  if (!on) stopCommentator();
}

export function toggleCommentator(): boolean {
  setCommentatorOn(!enabled);
  if (enabled) primeCommentator();
  return enabled;
}

/** Call from a click/tap so browsers that block speech until a gesture will allow it. */
export function primeCommentator(): void {
  const s = synth();
  if (!s || primed) return;
  primed = true;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    u.rate = 2;
    s.speak(u);
  } catch {
    primed = false;
  }
}

export function stopCommentator(): void {
  token++;
  lastText = "";
  try {
    synth()?.cancel();
  } catch {
    /* ignore */
  }
}

/**
 * Speak the latest action pill. Cancels anything still playing so a burst of
 * calls never queues up behind itself.
 */
export function speakActionPill(text: string): void {
  const s = synth();
  if (!s || !enabled) return;
  const next = text.replace(/\s+/g, " ").trim();
  if (!next || next === lastText) return;
  lastText = next;
  const my = ++token;
  try {
    s.cancel();
  } catch {
    /* ignore */
  }
  // Chrome drops a speak() that follows cancel() in the same turn.
  window.setTimeout(() => {
    if (my !== token || !enabled) return;
    const live = synth();
    if (!live) return;
    if (!chosen) refreshVoice();
    const u = new SpeechSynthesisUtterance(next);
    // Youthful and quick, still intelligible on a long call.
    u.rate = 1.12;
    u.pitch = chosenFemale ? 1.18 : 1.34;
    u.volume = 1;
    if (chosen) u.voice = chosen;
    u.lang = chosen?.lang || "en-US";
    try {
      live.speak(u);
    } catch {
      /* autoplay or a missing voice — the mute button stays available */
    }
  }, 60);
}

if (typeof window !== "undefined") {
  const s = synth();
  if (s) {
    refreshVoice();
    s.onvoiceschanged = () => refreshVoice();
    window.setTimeout(refreshVoice, 400);
  }
}
