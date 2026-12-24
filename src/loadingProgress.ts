/**
 * Startup loading bar with real progress (Billy t729u).
 *
 * Signals, none of which require touching the hall code:
 *  - module/script download: the bar is painted by index.html before any JS runs;
 *  - JS parsed + app started: this module is imported first by main.ts;
 *  - assets: every <img> load (portrait cards, murals, host art, gift-shop cards, Three.js
 *    TextureLoader images...) via the HTMLImageElement "src" setter, and every fetch/XHR
 *    (GLTFLoader models, JSON data, fonts fetched by CSS) via wrappers — counted as started/settled;
 *  - hall canvas mounted: MutationObserver on the DOM;
 *  - first rendered frame: the first WebGL draw call, followed by two animation frames.
 * Displayed progress is strictly monotonic (clamped to the previous value) and each phase is
 * capped, so a growing asset total can never move the bar backwards. A safety timeout always
 * finishes the bar so it can never block the museum.
 */

export type Phase = "boot" | "js" | "build" | "assets" | "opening" | "done";

export interface ProgressSnapshot {
  jsStarted: boolean;
  hallMounted: boolean;
  /** WebGL context created: fonts are done and the synchronous hall build is starting. */
  rendererCreated: boolean;
  firstFrame: boolean;
  /** Share (0..1) of the hall build reported by hall.ts boot stages. */
  buildProgress: number;
  assetsStarted: number;
  assetsSettled: number;
  assetsFailed: number;
  /** All startup work finished (first frame + assets settled, hall never mounted, or timeout). */
  finished: boolean;
  timedOut: boolean;
}

export interface ProgressView {
  percent: number;
  status: string;
  phase: Phase;
}

/** Phase ceilings (percent). */
export const CEIL = { boot: 4, js: 14, build: 42, assetsStart: 42, assetsEnd: 95, opening: 97 } as const;
/** Build stage span (Billy t874u): reported build share 0..1 maps to BUILD_FROM..BUILD_TO. */
export const BUILD_FROM = 10;
export const BUILD_TO = 85;
/** First frame drawn, exhibits still arriving. */
const AFTER_BUILD = 88;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Pure progress math. `prev` is the previously displayed percent; the result never goes below it
 * (unless already done, which is pinned at 100).
 */
export function computeProgress(prev: number, s: ProgressSnapshot): ProgressView {
  let pct: number;
  let status: string;
  let phase: Phase;
  if (s.finished) {
    pct = 100;
    status = "Welcome to the Hall of Fame";
    phase = "done";
  } else if (!s.jsStarted) {
    pct = CEIL.boot;
    status = "Loading museum…";
    phase = "boot";
  } else if (!s.hallMounted) {
    pct = 8;
    status = "Starting the museum";
    phase = "js";
  } else if (!s.firstFrame) {
    // 16% until the WebGL renderer exists (font wait), then 22% while the hall is built
    // and its shaders compile for the first frame. The display smoother creeps onward
    // from these real anchors while the stage is active.
    // Billy t874u: the hall build is most of startup time, so map the reported build share
    // onto 10%..85% instead of parking the bar near 16-22% until the first frame.
    pct = s.rendererCreated || s.buildProgress > 0 ? BUILD_FROM + (BUILD_TO - BUILD_FROM) * clamp01(s.buildProgress ?? 0) : 8;
    status = "Building the hall";
    phase = "build";
  } else {
    const total = s.assetsStarted;
    const done = Math.min(s.assetsSettled, total);
    const pending = total - done;
    if (pending > 0) {
      const ratio = total > 0 ? clamp01(done / total) : 0;
      pct = AFTER_BUILD + (CEIL.assetsEnd - AFTER_BUILD) * ratio;
      status = `Loading exhibits (${done} / ${total})`;
      phase = "assets";
    } else {
      pct = Math.max(CEIL.opening, 96);
      status = "Opening doors…";
      phase = "opening";
    }
  }
  const monotonic = Math.max(prev, pct);
  return { percent: s.finished ? 100 : Math.min(monotonic, 99), status, phase };
}

export interface TrackerOptions {
  now?: () => number;
  /** Quiet time (ms) with no pending assets after the first frame before finishing. */
  settleMs?: number;
  /** Absolute safety timeout (ms) from tracker creation. */
  timeoutMs?: number;
  /** If the hall canvas never mounts (e.g. Cards view or an error), finish after this long (ms). */
  noHallMs?: number;
  /**
   * After the first frame, if assets are still pending but none has started or settled for this
   * long (ms), treat the stragglers as stalled and finish (Billy t823u: stuck on 95%).
   */
  staleAssetMs?: number;
  /**
   * Hall mounted but no first frame (shader compile / warm-up never draws, or the draw hook is
   * unavailable): finish this long (ms) after the hall mounted, provided assets are quiet.
   */
  noFirstFrameMs?: number;
}

/** Tracks real startup events and decides when loading is finished. Clock injectable for tests. */
export class LoadTracker {
  readonly snap: ProgressSnapshot = {
    jsStarted: true,
    hallMounted: false,
    rendererCreated: false,
    firstFrame: false,
    buildProgress: 0,
    assetsStarted: 0,
    assetsSettled: 0,
    assetsFailed: 0,
    finished: false,
    timedOut: false,
  };
  private readonly now: () => number;
  private readonly settleMs: number;
  private readonly timeoutMs: number;
  private readonly noHallMs: number;
  private readonly t0: number;
  private idleSince: number | null = null;
  private lastAssetChange: number;
  private hallMountedAt: number | null = null;
  private firstFrameAt: number | null = null;
  private readonly staleAssetMs: number;
  private readonly noFirstFrameMs: number;
  private displayed = 0;
  private readonly pending = new Set<object | string>();
  finishReason: string | null = null;

  constructor(opts: TrackerOptions = {}) {
    this.now = opts.now ?? (() => Date.now());
    this.settleMs = opts.settleMs ?? 450;
    this.timeoutMs = opts.timeoutMs ?? 45000;
    this.noHallMs = opts.noHallMs ?? 8000;
    this.staleAssetMs = opts.staleAssetMs ?? 3000;
    this.noFirstFrameMs = opts.noFirstFrameMs ?? 10000;
    this.t0 = this.now();
    this.lastAssetChange = this.t0;
  }

  hallMounted(): void {
    if (!this.snap.hallMounted) this.hallMountedAt = this.now();
    this.snap.hallMounted = true;
  }

  buildProgress(p: number): void {
    if (Number.isFinite(p)) this.snap.buildProgress = Math.max(this.snap.buildProgress, clamp01(p));
  }

  firstFrame(): void {
    if (!this.snap.firstFrame) this.firstFrameAt = this.now();
    this.snap.firstFrame = true;
  }

  rendererCreated(): void {
    this.snap.rendererCreated = true;
  }

  assetStart(key: object | string): void {
    if (this.pending.has(key)) return;
    this.pending.add(key);
    this.lastAssetChange = this.now();
    this.snap.assetsStarted += 1;
    this.idleSince = null;
  }

  assetEnd(key: object | string, failed = false): void {
    if (!this.pending.has(key)) return;
    this.pending.delete(key);
    this.lastAssetChange = this.now();
    this.snap.assetsSettled += 1;
    if (failed) this.snap.assetsFailed += 1;
  }

  get pendingCount(): number {
    return this.pending.size;
  }

  private finish(reason: string): void {
    this.snap.finished = true;
    this.finishReason = reason;
  }

  /** Evaluate completion rules; call periodically. */
  tick(): ProgressView {
    const s = this.snap;
    const t = this.now();
    if (!s.finished) {
      const idle = this.pending.size === 0;
      if (idle) {
        if (this.idleSince === null) this.idleSince = t;
      } else this.idleSince = null;
      const quiet = idle && this.idleSince !== null && t - this.idleSince >= this.settleMs;
      if (s.firstFrame && quiet) this.finish("first-frame+settled");
      else if (!s.hallMounted && quiet && t - this.t0 >= this.noHallMs) this.finish("no-hall");
      else if (s.firstFrame && !idle && t - Math.max(this.lastAssetChange, this.firstFrameAt ?? t) >= this.staleAssetMs) {
        // Straggler assets made no progress for a while after the hall was drawn: do not
        // park the bar near 95% until the absolute timeout.
        s.timedOut = true;
        this.finish("stale-assets");
      } else if (
        s.hallMounted &&
        !s.firstFrame &&
        quiet &&
        this.hallMountedAt !== null &&
        t - this.hallMountedAt >= this.noFirstFrameMs
      ) {
        s.timedOut = true;
        this.finish("no-first-frame");
      } else if (t - this.t0 >= this.timeoutMs) {
        s.timedOut = true;
        this.finish("timeout");
      }
    }
    const view = computeProgress(this.displayed, s);
    this.displayed = view.percent;
    return view;
  }
}

/**
 * Display smoother (Billy t781u). The real milestones are coarse: the percentage used to park on
 * 16% for the whole font wait + synchronous hall build + first-frame shader compile, and near
 * 90-92% while the last exhibit images finished. This turns the real target into a continuously
 * moving displayed value:
 *  - it eases toward the real target (never jumping), and while the real target is flat it
 *    gently creeps toward the active stage's ceiling, staying below that ceiling;
 *  - ceilings never exceed 99 until loading is really finished;
 *  - it is monotonic and limits how far it moves per painted frame, so after a long
 *    main-thread block it catches up step by step instead of teleporting;
 *  - it never delays readiness: creep is cosmetic and completion is decided only by real signals.
 */
export const STAGE_CEIL = { boot: 8, js: 10, buildWait: 12, build: 86, assets: 99, opening: 99 } as const;

/**
 * Slow tail crawl (Billy t823u): once the displayed value is within TAIL.from of the 99 cap
 * (last exhibits still arriving), keep advancing at least TAIL.rate percent per second until
 * TAIL.to, so the integer keeps ticking (98 -> 99) instead of parking just under the cap.
 */
export const TAIL = { from: 96, to: 99, rate: 0.9 } as const;

export function stageCeiling(v: ProgressView, s: ProgressSnapshot): number {
  switch (v.phase) {
    case "boot": return STAGE_CEIL.boot;
    case "js": return STAGE_CEIL.js;
    case "build": return s.rendererCreated ? STAGE_CEIL.build : STAGE_CEIL.buildWait;
    case "assets": return STAGE_CEIL.assets;
    case "opening": return STAGE_CEIL.opening;
    default: return 100;
  }
}

export interface SmootherOptions {
  /** Time constant (ms) for easing toward a real target that is ahead. */
  easeMs?: number;
  /** Time constant (ms) for the gentle creep toward the stage ceiling. */
  creepMs?: number;
  /** Time constant (ms) for running to 100 once loading is finished. */
  finishMs?: number;
  /** Largest change (percent) allowed in one painted frame. */
  maxStepPerFrame?: number;
  start?: number;
}

export class DisplaySmoother {
  shown: number;
  private lastT: number | null = null;
  private readonly easeMs: number;
  private readonly creepMs: number;
  private readonly finishMs: number;
  private readonly maxStep: number;
  private readonly minRate: number;

  constructor(opts: SmootherOptions = {}) {
    this.easeMs = opts.easeMs ?? 220;
    this.creepMs = opts.creepMs ?? 2600;
    this.finishMs = opts.finishMs ?? 110;
    this.maxStep = opts.maxStepPerFrame ?? 1.0;
    this.minRate = 2.0;
    this.shown = opts.start ?? 4;
  }

  /** Advance toward the real view. \`now\` in ms. Returns the displayed percent. */
  step(now: number, v: ProgressView, s: ProgressSnapshot): number {
    // Billy t874u: boot() only yields a frame between build stages, so painted frames can be
    // 0.3-1.5 s apart. Use the real gap (capped at 1.5 s) and scale the per-frame step limit
    // with it, otherwise the bar lags far behind the real build checkpoints.
    const rawDt = this.lastT === null ? 16 : Math.max(0, now - this.lastT);
    const dt = Math.min(rawDt, 1500);
    this.lastT = now;
    const finished = v.phase === "done";
    let goal: number;
    let tau: number;
    if (finished) {
      goal = 100;
      tau = this.finishMs;
    } else {
      const ceil = stageCeiling(v, s);
      // Asymptotic creep: goal sits just under the ceiling and is approached slowly.
      const creepGoal = Math.max(v.percent, ceil - 0.6);
      goal = Math.max(v.percent, Math.min(creepGoal, 99));
      tau = v.percent > this.shown + 0.5 ? this.easeMs : this.creepMs;
      if (v.percent > this.shown + 0.5) goal = v.percent;
    }
    let next = this.shown + (goal - this.shown) * (1 - Math.exp(-dt / tau));
    if (!finished && goal > this.shown) {
      // Keep a minimum pace (percent per second) so the number never appears parked
      // while it is still below the stage goal.
      next = Math.max(next, Math.min(goal, this.shown + (this.minRate * dt) / 1000));
    }
    if (!finished && this.shown >= TAIL.from && this.shown < TAIL.to) {
      next = Math.max(next, Math.min(TAIL.to, this.shown + (TAIL.rate * dt) / 1000));
    }
    if (finished) {
      // Keep the finish quick but stepwise; snap the last fraction.
      next = Math.min(100, Math.max(next, this.shown + Math.min(100 - this.shown, 1.2) * (dt / 16)));
      if (100 - next < 0.6) next = 100;
    } else {
      next = Math.min(next, 99);
    }
    const frameScale = Math.max(1, Math.min(rawDt, 1500) / 16.7);
    const limit = (finished ? this.maxStep * 1.6 : this.maxStep) * frameScale;
    if (next - this.shown > limit) next = this.shown + limit;
    this.shown = Math.max(this.shown, next);
    return this.shown;
  }
}

// ---------------------------------------------------------------------------------------------
// Browser wiring
// ---------------------------------------------------------------------------------------------

let tracker: LoadTracker | null = null;
let started = false;

function isTrackableUrl(u: string): boolean {
  if (!u) return false;
  return !/^(data|blob):/i.test(u);
}

function installAssetHooks(tr: LoadTracker): void {
  try {
    const proto = HTMLImageElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "src");
    if (desc?.set && desc.get) {
      Object.defineProperty(proto, "src", {
        configurable: true,
        enumerable: desc.enumerable,
        get() {
          return desc.get!.call(this);
        },
        set(this: HTMLImageElement, v: string) {
          const url = String(v ?? "");
          if (isTrackableUrl(url)) watchImage(tr, this);
          desc.set!.call(this, v);
        },
      });
    }
  } catch {
    /* hook unavailable: the bar still tracks milestones */
  }

  try {
    const origFetch = window.fetch;
    if (typeof origFetch === "function") {
      window.fetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
        let url = "";
        try {
          url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        } catch {
          url = "";
        }
        const p = origFetch.call(window, input as RequestInfo, init);
        if (isTrackableUrl(url) && !isApiCall(url)) {
          const key = {};
          tr.assetStart(key);
          p.then(
            () => tr.assetEnd(key),
            () => tr.assetEnd(key, true),
          );
        }
        return p;
      } as typeof window.fetch;
    }
  } catch {
    /* ignore */
  }

  try {
    const XHR = window.XMLHttpRequest;
    if (XHR) {
      const origOpen = XHR.prototype.open;
      XHR.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]) {
        const url = String(args[1] ?? "");
        if (isTrackableUrl(url) && !isApiCall(url)) {
          const key = {};
          tr.assetStart(key);
          let ended = false;
          this.addEventListener("loadend", () => {
            if (ended) return;
            ended = true;
            tr.assetEnd(key, this.status === 0 || this.status >= 400);
          });
        }
        return (origOpen as (...a: unknown[]) => void).apply(this, args);
      } as typeof XHR.prototype.open;
    }
  } catch {
    /* ignore */
  }
}

/** Live guestbook/API calls can be slow and are not startup assets. */
function isApiCall(url: string): boolean {
  return /script\.google\.com|\/_=|googleapis\.com\/macros/i.test(url);
}

function watchImage(tr: LoadTracker, img: HTMLImageElement): void {
  const key = {};
  tr.assetStart(key);
  let ended = false;
  const done = (failed: boolean) => {
    if (ended) return;
    ended = true;
    img.removeEventListener("load", onLoad);
    img.removeEventListener("error", onError);
    tr.assetEnd(key, failed);
  };
  const onLoad = () => done(false);
  const onError = () => done(true);
  img.addEventListener("load", onLoad);
  img.addEventListener("error", onError);
  // Safety: if neither event arrives (aborted decode etc.), release after a while.
  window.setTimeout(() => {
    if (!ended && img.complete) done(img.naturalWidth === 0);
  }, 20000);
}

function installFirstFrameHook(tr: LoadTracker): void {
  const protos: unknown[] = [];
  if (typeof WebGLRenderingContext !== "undefined") protos.push(WebGLRenderingContext.prototype);
  if (typeof WebGL2RenderingContext !== "undefined") protos.push(WebGL2RenderingContext.prototype);
  let seen = false;
  for (const p of protos) {
    const proto = p as Record<string, unknown>;
    for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const orig = proto[name];
      if (typeof orig !== "function") continue;
      proto[name] = function (this: unknown, ...args: unknown[]) {
        const r = (orig as (...a: unknown[]) => unknown).apply(this, args);
        if (!seen) {
          seen = true;
          // Two frames later the first rendered image has been presented.
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              tr.firstFrame();
            }),
          );
        }
        return r;
      };
    }
  }
}

function installRendererHook(tr: LoadTracker): void {
  try {
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...a: unknown[]) => unknown };
    const orig = proto.getContext;
    proto.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const ctx = orig.apply(this, args);
      if (ctx && /^webgl/i.test(String(args[0] ?? ""))) tr.rendererCreated();
      return ctx;
    };
  } catch {
    /* milestone unavailable: the smoother still creeps through the build stage */
  }
}

function watchHallCanvas(tr: LoadTracker): void {
  const check = () => {
    if (document.querySelector(".hall canvas, #view canvas")) {
      tr.hallMounted();
      return true;
    }
    return false;
  };
  if (check()) return;
  const mo = new MutationObserver(() => {
    if (check()) mo.disconnect();
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
}

/** Install hooks as early as possible (called at module load from main.ts). */
export function startLoadingProgress(): void {
  if (started || typeof window === "undefined" || typeof document === "undefined") return;
  started = true;
  const tr = new LoadTracker();
  tracker = tr;
  installAssetHooks(tr);
  installFirstFrameHook(tr);
  installRendererHook(tr);
  const begin = () => {
    watchHallCanvas(tr);
    runLoop(tr);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin, { once: true });
  else begin();
}

function runLoop(tr: LoadTracker): void {
  const overlay = document.getElementById("boot-loader");
  const bar = document.getElementById("boot-loader-bar");
  const fill = document.getElementById("boot-loader-fill");
  const status = document.getElementById("boot-loader-status");
  const pctEl = document.getElementById("boot-loader-pct");
  if (!overlay) return;
  overlay.classList.add("is-live");
  // The bar width is driven every animation frame by the smoother, so drop the CSS width
  // transition (it would lag behind and stutter between 100 ms updates).
  if (fill) fill.style.transition = "none";
  const smoother = new DisplaySmoother({ start: 4 });
  let shown = -1;
  let lastStatus = "";
  let closing = false;
  let finishedAt: number | null = null;

  const paint = (value: number, text: string) => {
    const pct = Math.floor(value + 1e-6);
    if (pct !== shown) {
      shown = pct;
      if (pctEl) pctEl.textContent = pct + "%";
      bar?.setAttribute("aria-valuenow", String(pct));
      bar?.setAttribute("aria-valuetext", pct + "% — " + text);
    }
    if (fill) fill.style.width = value.toFixed(2) + "%";
    if (text !== lastStatus) {
      lastStatus = text;
      if (status) status.textContent = text;
      bar?.setAttribute("aria-valuetext", Math.max(pct, 0) + "% — " + text);
    }
  };

  const close = () => {
    if (closing) return;
    closing = true;
    paint(100, "Welcome to the Hall of Fame");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    window.setTimeout(() => {
      overlay.classList.add("is-done");
      overlay.setAttribute("aria-hidden", "true");
      window.setTimeout(() => overlay.remove(), reduced ? 60 : 700);
    }, reduced ? 80 : 420);
  };

  const frame = (now: number) => {
    const v = tr.tick();
    const value = smoother.step(now, v, tr.snap);
    paint(value, v.status);
    if (v.phase === "done") {
      if (finishedAt === null) finishedAt = now;
      // Dismiss as soon as the number reaches 100; hard cap so finish never feels sluggish.
      if (value >= 100 || now - finishedAt > 700) {
        close();
        return;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Report hall build progress (0..1) from boot() stage boundaries (Billy t874u). */
export function reportBuildProgress(p: number): void {
  tracker?.buildProgress(p);
}

export function getLoadingTracker(): LoadTracker | null {
  return tracker;
}
