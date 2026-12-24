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

ok("does not finish early before first frame while hall is mounted", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t, timeoutMs: 45000 });
  tr.hallMounted();
  const series = run(tr, clock, 9000);
  assert.ok(!tr.snap.finished);
  assert.ok(series.every((v) => v.percent <= 99));
});

ok("no first frame (warm-up never draws) finishes via fallback well before 45 s", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t, timeoutMs: 45000 });
  tr.hallMounted(); tr.rendererCreated();
  run(tr, clock, 11000, 100);
  assert.equal(tr.finishReason, "no-first-frame");
  assert.ok(clock.t < 12000);
});

ok("safety timeout completes even if an asset hangs / no first frame", () => {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t, timeoutMs: 45000 });
  tr.hallMounted(); tr.firstFrame();
  tr.assetStart("hang");
  const series = run(tr, clock, 46000, 250);
  assert.equal(tr.finishReason, "stale-assets"); // straggler fallback now finishes long before the 45 s timeout
  assert.ok(tr.snap.timedOut);
  assert.ok(clock.t < 6000, "finished at " + clock.t);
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
  assert.ok(c.boot < c.js && c.js < c.buildWait && c.buildWait < c.build && c.build < c.assets && c.assets <= c.opening && c.opening <= 99);
  const base = { jsStarted: true, hallMounted: true, rendererCreated: false, firstFrame: false, assetsStarted: 0, assetsSettled: 0, assetsFailed: 0, finished: false, timedOut: false };
  assert.equal(computeProgress(0, base).percent, 8); // t874u: build starts at 10% and follows reported build share
  assert.equal(computeProgress(0, { ...base, rendererCreated: true }).percent, 10);
  assert.equal(computeProgress(0, { ...base, rendererCreated: true, buildProgress: 0.5 }).percent, 47.5);
  assert.equal(computeProgress(0, { ...base, rendererCreated: true, buildProgress: 1 }).percent, 85);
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

console.log("95% stall (Billy t823u)");
function stallSim(name, opts) {
  const clock = { t: 0 };
  const tr = new LoadTracker({ now: () => clock.t });
  const sm = new DisplaySmoother({ start: 4 });
  const log = [];
  let done100 = null;
  for (let t = 0; t <= 60000; t += 1000 / 60) {
    clock.t = t;
    if (t >= 200) tr.hallMounted();
    if (t >= 900) tr.rendererCreated();
    if (t >= (opts.firstAt ?? 2500)) tr.firstFrame();
    if (t >= 2200 && !tr._s) { tr._s = 1; for (let i = 0; i < 40; i++) tr.assetStart("a" + i); }
    if (tr._s && !tr._e && t >= 3400) { tr._e = 1; for (let i = 0; i < (opts.slowTail ? 30 : 38); i++) tr.assetEnd("a" + i); }
    if (opts.slowTail && tr._e) {
      tr._slowN = tr._slowN ?? 0;
      // remaining 10 assets settle one every 1.2 s (gaps shorter than the 3 s stale window)
      if (tr._slowN < 9 && t >= 3400 + 1200 * (tr._slowN + 1)) { tr.assetEnd("a" + (30 + tr._slowN)); tr._slowN++; }
    }
    if (opts.lastAt && t >= opts.lastAt && !tr._l) { tr._l = 1; for (let i = 38; i < 40; i++) tr.assetEnd("a" + i); }
    const v = tr.tick();
    const shown = sm.step(t, v, tr.snap);
    log.push({ t, real: v.percent, shown, phase: v.phase });
    if (shown >= 100) { done100 = t; break; }
  }
  for (let i = 1; i < log.length; i++) assert.ok(log[i].shown >= log[i - 1].shown - 1e-9, name + " went backwards");
  for (let i = 1; i < log.length; i++) {
    const d = log[i].shown - log[i - 1].shown;
    assert.ok(d <= (log[i].phase === "done" ? 4.01 : 1.01), name + " jump " + d);
  }
  const plateau = longestPlateau(log, 0, 99);
  return { done100, plateau, reason: tr.finishReason, log };
}
ok("hung final assets: finishes smoothly instead of parking at 95% until 45 s", () => {
  const r = stallSim("hung", {});
  assert.equal(r.reason, "stale-assets");
  assert.ok(r.done100 !== null && r.done100 < 8000, "100 at " + r.done100);
  assert.ok(r.plateau <= 1200, "plateau " + r.plateau);
  console.log("  hung assets: 100% at", (r.done100 / 1000).toFixed(2) + "s, longest integer plateau", Math.round(r.plateau) + "ms");
});
ok("slow tail assets that keep settling are not cut off by the stale fallback", () => {
  const r = stallSim("slow", { slowTail: true, lastAt: 14000 });
  assert.equal(r.reason, "first-frame+settled");
  assert.ok(r.done100 !== null && r.done100 < 15000);
  console.log("  slow tail: 100% at", (r.done100 / 1000).toFixed(2) + "s, longest integer plateau", Math.round(r.plateau) + "ms, reason", r.reason);
});
ok("first frame never arrives but assets settle: fallback finishes, no 40% park", () => {
  const r = stallSim("noframe", { firstAt: 1e9, lastAt: 3400 });
  assert.equal(r.reason, "no-first-frame");
  assert.ok(r.done100 !== null && r.done100 < 12000);
  console.log("  no first frame: 100% at", (r.done100 / 1000).toFixed(2) + "s");
});
ok("loading screen has no rule/subtitle under the title; title stays Montserrat 700", () => {
  assert.ok(!html.includes("bl-rule"));
  assert.ok(!/class="bl-kicker"/.test(html));
  const card = html.slice(html.indexOf("</h1>", html.indexOf('class="bl-card"')) + 5, html.lastIndexOf('<div', html.indexOf('id="boot-loader-bar"')));
  assert.ok(!/<\w/.test(card), "element between title and bar: " + card);
  assert.match(html, /Montserrat, "Helvetica Neue", Arial, sans-serif; font-weight: 700/);
});

console.log(`\n${pass} checks passed`);
