// Node unit test for the startup loading bar (run: node scripts/test-loading-progress.mjs)
import { build } from "esbuild";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const root = new URL("..", import.meta.url).pathname;
const out = join(mkdtempSync(join(tmpdir(), "gkh224-")), "lp.mjs");
await build({ entryPoints: [join(root, "src/loadingProgress.ts")], bundle: true, format: "esm", outfile: out, logLevel: "error" });
const { LoadTracker, computeProgress, CEIL, DisplaySmoother, stageCeiling, STAGE_CEIL } = await import(out);

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log("  ok  " + name); };

function run(tr, clock, untilMs, step = 100) {
  const series = [];
  for (let t = 0; t <= untilMs; t += step) {
    clock.t = t;
    series.push(tr.tick());
    if (tr.snap.finished && series.length > 1 && series[series.length - 2].phase === "done") break;
  }
  return series;
}
const monotonic = (series) => {
  for (let i = 1; i < series.length; i++) assert.ok(series[i].percent >= series[i - 1].percent, `went backwards at ${i}: ${series[i - 1].percent} -> ${series[i].percent}`);
};

console.log("progress math");
ok("phases are ordered and capped", () => {
  const base = { jsStarted: false, hallMounted: false, firstFrame: false, assetsStarted: 0, assetsSettled: 0, assetsFailed: 0, finished: false, timedOut: false };
  assert.equal(computeProgress(0, base).percent, CEIL.boot);
  assert.equal(computeProgress(0, { ...base, jsStarted: true }).status, "Starting the museum");
  assert.equal(computeProgress(0, { ...base, jsStarted: true, hallMounted: true }).status, "Building the hall");
  const a = computeProgress(0, { ...base, jsStarted: true, hallMounted: true, firstFrame: true, assetsStarted: 38, assetsSettled: 14 });
  assert.equal(a.status, "Loading exhibits (14 / 38)");
  assert.ok(a.percent > CEIL.build && a.percent < CEIL.assetsEnd);
  assert.equal(computeProgress(0, { ...base, finished: true }).percent, 100);
});

ok("monotonic clamp when total grows mid-stream", () => {
  const s = { jsStarted: true, hallMounted: true, firstFrame: true, assetsStarted: 10, assetsSettled: 9, assetsFailed: 0, finished: false, timedOut: false };
  const v1 = computeProgress(0, s);
  const v2 = computeProgress(v1.percent, { ...s, assetsStarted: 40 }); // total grows, ratio drops
  assert.equal(v2.percent, v1.percent);
  assert.equal(v2.status, "Loading exhibits (9 / 40)");
});

console.log("tracker scenarios");
ok("normal startup: hall -> assets with growing total -> settled -> 100", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t });
  const series = [];
  const tick = () => series.push(tr.tick());
  clock.t = 0; tick();
  clock.t = 300; tr.hallMounted(); tick();
  for (let i = 0; i < 5; i++) tr.assetStart("img" + i);
  clock.t = 1500; tr.firstFrame(); tick();
  for (let i = 0; i < 3; i++) tr.assetEnd("img" + i);
  clock.t = 1800; tick();
  const before = series[series.length - 1].percent;
  for (let i = 5; i < 30; i++) tr.assetStart("img" + i); // more textures start later
  clock.t = 1900; tick();
  assert.ok(series[series.length - 1].percent >= before);
  assert.match(series[series.length - 1].status, /Loading exhibits \(3 \/ 30\)/);
  for (let i = 3; i < 30; i++) { clock.t = 2000 + i * 50; tr.assetEnd("img" + i); tick(); }
  assert.ok(!tr.snap.finished);
  clock.t = 2000 + 29 * 50 + 500; tick();
  assert.equal(tr.finishReason, "first-frame+settled");
  assert.equal(series[series.length - 1].percent, 100);
  assert.equal(tr.snap.assetsSettled, 30);
  monotonic(series);
});

ok("failed assets count as settled (onError)", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t });
  tr.hallMounted(); tr.firstFrame();
  tr.assetStart("a"); tr.assetStart("b");
  tr.assetEnd("a", true); tr.assetEnd("b");
  tr.assetEnd("b"); // duplicate end ignored
  assert.equal(tr.snap.assetsSettled, 2);
  assert.equal(tr.snap.assetsFailed, 1);
  clock.t = 1000; tr.tick();
  clock.t = 1500; const v = tr.tick();
  assert.equal(v.percent, 100);
});

ok("zero-asset case finishes after first frame + quiet", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t });
  tr.hallMounted();
  clock.t = 200; tr.firstFrame();
  let v = tr.tick();
  assert.notEqual(v.percent, 100);
  assert.equal(v.status, "Opening doors…");
  clock.t = 700; v = tr.tick();
  assert.equal(v.percent, 100);
  assert.equal(tr.finishReason, "first-frame+settled");
});

ok("never finishes before first frame while hall is mounted", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t, timeoutMs: 45000 });
  tr.hallMounted();
  const series = run(tr, clock, 20000);
  assert.ok(!tr.snap.finished);
  assert.ok(series.every((v) => v.percent <= 99));
});

ok("safety timeout completes even if an asset hangs / no first frame", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t, timeoutMs: 45000 });
  tr.hallMounted(); tr.firstFrame();
  tr.assetStart("hang");
  const series = run(tr, clock, 46000, 250);
  assert.equal(tr.finishReason, "timeout");
  assert.ok(tr.snap.timedOut);
  assert.equal(series[series.length - 1].percent, 100);
  monotonic(series);
});

ok("no hall canvas (e.g. Cards view) finishes via no-hall rule", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t, noHallMs: 8000 });
  const series = run(tr, clock, 9000, 250);
  assert.equal(tr.finishReason, "no-hall");
  monotonic(series);
});

ok("hung asset before hall mount does not trip no-hall early", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t });
  tr.assetStart("x");
  run(tr, clock, 10000, 250);
  assert.ok(!tr.snap.finished);
});

console.log("html / css structure");
const html = readFileSync(join(root, "index.html"), "utf8");
const ts = readFileSync(join(root, "src/loadingProgress.ts"), "utf8");
const main = readFileSync(join(root, "src/main.ts"), "utf8");
ok("progressbar ARIA present", () => {
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuemin="0"/);
  assert.match(html, /aria-valuemax="100"/);
  assert.match(html, /aria-valuenow="\d+"/);
});
ok("inline critical CSS paints before JS", () => {
  const head = html.slice(0, html.indexOf("</head>"));
  assert.match(head, /<style>[\s\S]*#boot-loader[\s\S]*<\/style>/);
  assert.ok(html.indexOf('id="boot-loader"') < html.indexOf('id="app"'));
});
ok("prefers-reduced-motion rule", () => {
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*#boot-loader/);
  assert.match(ts, /prefers-reduced-motion/);
});
ok("every id referenced by loadingProgress.ts exists in index.html", () => {
  const ids = [...ts.matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 5);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), "missing id " + id);
});
ok("main.ts starts progress first", () => {
  assert.ok(main.startsWith('import { startLoadingProgress } from "./loadingProgress";\nstartLoadingProgress();'));
});
ok("loader sits above the mobile glass-doors gate (z-index 200)", () => {
  assert.match(html, /#boot-loader \{[^}]*z-index: 1000/);
});


console.log("display smoother (Billy t781u)");
function simulate({ buildMs = 5000, tailMs = 4000, frameMs = 1000 / 60 } = {}) {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t });
  const sm = new DisplaySmoother({ start: 4 });
  const log = [];
  const keys = [];
  const end = 60000;
  let hallAt = 200, rendererAt = 900, firstAt = 900 + buildMs;
  let assetsAt = firstAt - 300, tailDoneAt = assetsAt + 1200 + tailMs;
  let started = false, tailStarted = false, tailEnded = false, finishedAt = null, shown100At = null;
  for (let t = 0; t <= end; t += frameMs) {
    clock.t = t;
    if (t >= hallAt) tr.hallMounted();
    if (t >= rendererAt) tr.rendererCreated();
    if (t >= firstAt) tr.firstFrame();
    if (t >= assetsAt && !started) { started = true; for (let i = 0; i < 40; i++) { const k = "a" + i; keys.push(k); tr.assetStart(k); } }
    if (started && !tailStarted && t >= assetsAt + 1200) { tailStarted = true; for (let i = 0; i < 38; i++) tr.assetEnd(keys[i]); }
    if (tailStarted && !tailEnded && t >= tailDoneAt) { tailEnded = true; tr.assetEnd(keys[38]); tr.assetEnd(keys[39]); }
    const v = tr.tick();
    const shown = sm.step(t, v, tr.snap);
    if (v.phase === "done" && finishedAt === null) finishedAt = t;
    if (shown >= 100 && shown100At === null) shown100At = t;
    log.push({ t, real: v.percent, shown, phase: v.phase });
    if (shown100At !== null && t > shown100At + 100) break;
  }
  return { log, finishedAt, shown100At };
}
const longestPlateau = (log, lo, hi) => {
  let best = 0, start = log[0].t, cur = Math.floor(log[0].shown);
  for (const p of log) {
    const iv = Math.floor(p.shown);
    if (iv !== cur) { cur = iv; start = p.t; }
    if (iv >= lo && iv <= hi && p.phase !== "done") best = Math.max(best, p.t - start);
  }
  return best;
};
let sim;
ok("simulated startup is monotonic and never exceeds 99 before ready", () => {
  sim = simulate();
  for (let i = 1; i < sim.log.length; i++) assert.ok(sim.log[i].shown >= sim.log[i - 1].shown - 1e-9);
  for (const p of sim.log) if (p.phase !== "done") assert.ok(p.shown <= 99, "exceeded 99 before ready: " + p.shown);
});
ok("old 16% stall keeps ticking (displayed integer never frozen > 1.2 s)", () => {
  const stall = longestPlateau(sim.log, 16, 40);
  assert.ok(stall <= 1200, "plateau " + stall + " ms");
  const during = sim.log.filter((p) => p.phase === "build");
  assert.ok(Math.floor(during[during.length - 1].shown) >= 30, "build stage should creep well past 16");
});
ok("old ~90% stall keeps ticking (displayed integer never frozen > 1.2 s)", () => {
  const stall = longestPlateau(sim.log, 86, 96);
  assert.ok(stall <= 1200, "plateau " + stall + " ms");
});
ok("no jumps: per-frame change limited (<= 1.0 before ready, <= 4 at finish)", () => {
  for (let i = 1; i < sim.log.length; i++) {
    const d = sim.log[i].shown - sim.log[i - 1].shown;
    assert.ok(d <= (sim.log[i].phase === "done" ? 4.01 : 1.01), "jump " + d);
  }
});
ok("finish is quick: reaches 100 within 700 ms of real readiness", () => {
  assert.ok(sim.finishedAt !== null && sim.shown100At !== null);
  assert.ok(sim.shown100At - sim.finishedAt <= 700, "finish lag " + (sim.shown100At - sim.finishedAt));
  console.log("  finish lag ms:", Math.round(sim.shown100At - sim.finishedAt));
});
ok("very long stalls (20 s build, 15 s tail) stay under 99 and monotonic", () => {
  const r = simulate({ buildMs: 20000, tailMs: 15000 });
  for (const p of r.log) if (p.phase !== "done") assert.ok(p.shown < 99);
  for (let i = 1; i < r.log.length; i++) assert.ok(r.log[i].shown >= r.log[i - 1].shown - 1e-9);
});
ok("stage ceilings are ordered and cover startup", () => {
  const c = STAGE_CEIL;
  assert.ok(c.boot < c.js && c.js < c.buildWait && c.buildWait < c.build && c.build < c.assets && c.assets < c.opening && c.opening <= 99);
  const base = { jsStarted: true, hallMounted: true, rendererCreated: false, firstFrame: false, assetsStarted: 0, assetsSettled: 0, assetsFailed: 0, finished: false, timedOut: false };
  assert.equal(computeProgress(0, base).percent, 16);
  assert.equal(computeProgress(0, { ...base, rendererCreated: true }).percent, 22);
  assert.equal(stageCeiling({ percent: 16, status: "", phase: "build" }, base), c.buildWait);
  assert.equal(stageCeiling({ percent: 22, status: "", phase: "build" }, { ...base, rendererCreated: true }), c.build);
});
ok("renderer milestone hook + rAF loop wired; tabular-nums and Montserrat kept", () => {
  assert.match(ts, /installRendererHook\(tr\)/);
  assert.match(ts, /requestAnimationFrame\(frame\)/);
  assert.match(html, /tabular-nums/);
  assert.match(html, /Montserrat, "Helvetica Neue", Arial, sans-serif; font-weight: 700/);
});
{
  const r = simulate();
  const picks = [];
  for (let sec = 0; sec <= 16; sec += 0.5) {
    const p = r.log.find((q) => q.t >= sec * 1000);
    if (p) picks.push(sec.toFixed(1) + "s:" + Math.floor(p.shown) + "%[" + p.phase + ",real " + Math.floor(p.real) + "]");
  }
  console.log("  timeline " + picks.join(" "));
}

console.log(`\n${pass} checks passed`);
