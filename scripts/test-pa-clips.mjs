// GKH-225 verification: neural PA clip mapping + announcer behaviour (no browser needed).
// Run: node scripts/test-pa-clips.mjs
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = "/tmp/gkh225-test-bundle.mjs";
await build({ entryPoints: [path.join(root, "src/gkWarsAnnouncer.ts")], bundle: true, format: "esm", outfile: out, logLevel: "error" });
const A = await import(out + "?t=" + Date.now());

let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL:", msg); } };

// 1. Every pill the match engine can emit.
const NAMES = ["Hope Solo", "Ann-Katrin Berger", "Rachel Brown-Finnis", "Sari van Veenendaal", "Gao Hong"];
const TEAMS = ["Team Aurora", "Legends XI"];
const pills = [];
pills.push(["Teams taking the pitch in 1-1-1 formation.", ["taking-pitch"]]);
for (const a of TEAMS) for (const b of TEAMS) pills.push(["Kickoff! " + a + " vs " + b + " — First to 5 points (1-1-1 Goalkeeper Wars).", ["kickoff"]]);
for (const n of NAMES) {
  pills.push([n + " dribbles the pass forward at her feet and sets up her shot.", ["prep-dribble-shot"]]);
  pills.push([n + " lines up her shot from the ground.", ["prep-lines-up"]]);
  pills.push([n + " puts the ball down at her feet and dribbles forward.", ["prep-puts-down"]]);
  pills.push([n + " holds the ball, plants her feet and winds up to throw!", ["prep-throw"]]);
  pills.push([n + " holds the ball, plants her feet and sets up her kick.", ["prep-kick"]]);
  const S = "Briana Scurry";
  pills.push(["SAVE! " + S + " collapses onto one leg and scoops " + n + "'s shot cleanly into her chest!", ["save-collapse"]]);
  pills.push(["SAVE! " + S + " shuffles across, drops a knee and scoops " + n + "'s shot cleanly!", ["save-knee-drop"]]);
  pills.push(["SAVE! " + S + " kicks her legs out and smothers " + n + "'s low drive!", ["save-legs-out"]]);
  pills.push(["KICK SAVE! " + S + " blocks " + n + "'s low strike with her boot!", ["kick-save-clean"]]);
  pills.push(["SAVE! " + S + " steps behind it and takes a clean basket catch against " + n + "!", ["save-basket"]]);
  pills.push(["SAVE! " + S + " hops up and plucks " + n + "'s high shot out of the air!", ["save-high-catch"]]);
  pills.push(["SAVE! " + S + " flies across at full stretch to deny " + n + "!", ["save-stretch-dive"]]);
  pills.push(["KICK SAVE! " + S + " sticks out a boot and deflects " + n + "'s drive away!", ["kick-save-rebound"]]);
  pills.push(["PARRY! " + S + " kicks her legs out, snaps her hands down low and rebounds " + n + "'s shot!", ["parry-legs-out"]]);
  pills.push(["TIP! " + S + " springs up and parries " + n + "'s high strike away!", ["tip-high"]]);
  pills.push(["PARRY! " + S + " stretches out and palms " + n + "'s shot away!", ["parry-stretch"]]);
  pills.push(["REBOUND! " + S + " blocks " + n + "'s shot back out!", ["rebound-block"]]);
  for (const sev of [1, 2, 3]) for (const mk of ["OVER", "WIDE"]) {
    const how = mk === "OVER" ? "sails over the crossbar" : "flies wide of the post";
    const txt = (sev === 3 ? "WAY OFF! " : "WIDE! ") + n + "'s shot " + how + " and rolls out of play — she has to go around the sideline to retrieve it (" + sev + (sev === 1 ? " opposing attack" : " opposing attacks") + " out, 2v3)!";
    pills.push([txt, [(sev === 3 ? "wayoff" : "wide") + "-" + (mk === "OVER" ? "over" : "wide") + "-" + sev]]);
  }
  for (const sev of [1, 2, 3]) for (const tm of TEAMS) {
    pills.push(["REBOUND OUT! " + S + " parries it out of bounds and must chase it (" + sev + (sev === 1 ? " opposing attack" : " opposing attacks") + " out, 2v3) — " + tm + " grabs a fresh ball to attack again ASAP!", ["rebound-out-" + sev]]);
  }
  for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) {
    if (a + b === 0) continue;
    pills.push(["GOAL by " + n + "! (" + a + "–" + b + ") · Subs: Finnis in for Solo; Berger in for Hong.", ["goal", "score-" + a + "-" + b, "subs"]]);
    if (a === 5 || b === 5) {
      for (const tm of TEAMS) pills.push(["GOAL! " + n + " scores! " + tm + " wins " + a + "–" + b + "!", ["goal-scores", "score-" + a + "-" + b, "wins"]]);
    }
    for (const tm of TEAMS) pills.push(["Final score (skipped ahead): " + tm + " " + a + "–" + b + " " + TEAMS[1] + ". " + tm + " wins!", ["final-score", "score-" + a + "-" + b]]);
  }
}

const clipDir = path.join(root, "public/audio/pa");
const files = fs.readdirSync(clipDir).filter((f) => f.endsWith(".mp3"));
const have = new Set(files.map((f) => f.replace(/\.mp3$/, "")));
const used = new Set();
for (const [p, expect] of pills) {
  const got = A.clipsForCall(p);
  ok(JSON.stringify(got) === JSON.stringify(expect), `mapping "${p}" -> ${JSON.stringify(got)} expected ${JSON.stringify(expect)}`);
  ok(got.length > 0, "unmapped pill: " + p);
  for (const id of got) { used.add(id); ok(have.has(id), "missing clip file " + id + ".mp3 for " + p); }
}
ok(A.clipsForCall("Something unexpected").length === 0, "unknown pill should map to silence");

// Cross-check against the engine source: every playByPlay literal prefix appears in our pill catalogue.
const eng = fs.readFileSync(path.join(root, "src/gkWarsMatch3d.ts"), "utf8");
const lits = [...eng.matchAll(/"((?:SAVE|KICK SAVE|PARRY|TIP|REBOUND!|REBOUND OUT|GOAL|Kickoff|Final score|Teams taking|WAY OFF|WIDE)[^"]*)"/g)].map((m) => m[1]);
const cat = pills.map((p) => p[0]).join("\n");
for (const l of lits) {
  const head = l.split("!")[0];
  ok(cat.includes(head) || /^POST$/.test(l), "engine literal not covered: " + l);
}
console.log("engine playByPlay literals found:", lits.length);

// 2. Clip files valid.
let total = 0, totalDur = 0;
for (const f of files) {
  const fp = path.join(clipDir, f);
  const size = fs.statSync(fp).size;
  total += size;
  ok(size > 1000, "tiny/empty " + f);
  const j = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,channels,sample_rate:format=duration", "-of", "json", fp]).toString());
  const st = j.streams[0];
  const d = Number(j.format.duration);
  totalDur += d;
  ok(st.codec_name === "mp3" && st.channels === 1 && Number(st.sample_rate) === 24000, "format " + f + " " + JSON.stringify(st));
  ok(Number.isFinite(d) && d > 0.3 && d < 15, "duration " + f + " " + d);
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, "scripts/pa-clips-manifest.json"), "utf8"));
const ids = A.allPaClipIds();
ok(ids.length === files.length, `library ids ${ids.length} vs files ${files.length}`);
for (const id of ids) { ok(have.has(id), "library id missing file " + id); ok(typeof manifest.clips[id] === "string" && manifest.clips[id].length > 0, "manifest " + id); ok(!/NaN|undefined/.test(manifest.clips[id] || ""), "bad manifest text " + id); }
for (const f of have) ok(ids.includes(f), "orphan clip " + f);
for (const id of used) ok(ids.includes(id), "used id not in library " + id);

// 3. No speechSynthesis anywhere in the announcer runtime.
const src = fs.readFileSync(path.join(root, "src/gkWarsAnnouncer.ts"), "utf8");
ok(!/speechSynthesis\s*[.(]|new SpeechSynthesisUtterance/.test(src), "speechSynthesis call remains");
const ui = fs.readFileSync(path.join(root, "src/gkWarsUi.ts"), "utf8");
ok(!/speechSynthesis/.test(ui), "speechSynthesis in UI");
ok((ui.match(/data-pa-toggle/g) || []).length === 2, "PA toggle count changed");
ok(A.paClipUrl("goal", "./") === "./audio/pa/goal.mp3", "clip url");

// 4. Controller behaviour with a fake Web Audio context.
function param() { return { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }; }
function node(extra = {}) { return Object.assign({ connect() {}, disconnect() {} }, extra); }
const started = [];
class FakeCtx {
  constructor() { this.state = "running"; this.currentTime = 0; this.sampleRate = 24000; this.destination = node(); }
  createGain() { return node({ gain: param() }); }
  createBiquadFilter() { return node({ type: "", frequency: param(), Q: param(), gain: param() }); }
  createWaveShaper() { return node({ curve: null, oversample: "" }); }
  createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
  createDelay() { return node({ delayTime: param() }); }
  createConvolver() { return node({ buffer: null }); }
  createOscillator() { return node({ type: "", frequency: param(), start() {}, stop() {} }); }
  createBuffer(ch, len) { return { duration: len / 24000, getChannelData: () => new Float32Array(len) }; }
  createBufferSource() {
    const s = node({ buffer: null, playbackRate: param(), onended: null, stopped: false, start(at) { started.push({ buf: this.buffer, at, chain: true }); }, stop() { this.stopped = true; } });
    return s;
  }
  resume() { return Promise.resolve(); }
}
let synthCalls = 0;
globalThis.window = { speechSynthesis: { speak() { synthCalls++; }, cancel() {}, getVoices() { return []; } }, AudioContext: FakeCtx };
const store = new Map();
const loads = [];
const mk = () => new A.GkWarsAnnouncer({
  makeAudioContext: () => new FakeCtx(),
  storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  loadClip: async (id) => { loads.push(id); return have.has(id) ? { id, duration: 1.0 } : null; },
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ann = mk();
ok(ann.isSupported, "isSupported without speech engine");
ann.beginMatch();
ann.onPlayByPlay("Teams taking the pitch in 1-1-1 formation.");
await sleep(20);
ok(loads.length === 0 && started.length === 0, "no clip fetch while PA is off");
ann.setEnabled(true);
await sleep(50);
ok(loads.length > 0, "turning PA on warms clips");
ann.onPlayByPlay("Kickoff! A vs B — First to 5 points (1-1-1 Goalkeeper Wars).");
await sleep(30);
// A playing call is never cut off: kickoff waits for the taking-pitch line (1.0 s fake clip) to finish, then plays.
ok(!started.some((s) => s.buf && s.buf.id === "kickoff"), "kickoff does not cut off the line already playing");
await sleep(2500);
ok(started.some((s) => s.buf && s.buf.id === "kickoff"), "kickoff clip played after the previous line finished");
await sleep(7000);
ann.onPlayByPlay("GOAL by Hope Solo! (2–1) · Subs: Finnis in for Solo; Berger in for Hong.");
await sleep(30);
const idsPlayed = started.map((s) => s.buf && s.buf.id);
ok(idsPlayed.includes("goal") && idsPlayed.includes("score-2-1") && idsPlayed.includes("subs"), "goal sequence played: " + idsPlayed.join(","));
ann.onPlayByPlay("Totally unknown line");
await sleep(30);
ann.endMatch();
ok(synthCalls === 0, "speechSynthesis was called " + synthCalls + " times");

// Offline: loader fails -> silent, no synth.
const ann2 = new A.GkWarsAnnouncer({ makeAudioContext: () => new FakeCtx(), storage: { getItem: () => "on", setItem() {} }, loadClip: async () => null });
ann2.beginMatch();
ann2.onPlayByPlay("Kickoff! A vs B — First to 5 points (1-1-1 Goalkeeper Wars).");
await sleep(30);
ok(synthCalls === 0, "speechSynthesis fallback when clips fail");

console.log(`pills checked: ${pills.length}; clips: ${files.length}; total ${(total / 1024).toFixed(0)} KB (${(total / 1048576).toFixed(2)} MB); audio ${totalDur.toFixed(1)} s`);
console.log(`checks: ${checks}, failures: ${fails}`);
process.exit(fails ? 1 : 0);
