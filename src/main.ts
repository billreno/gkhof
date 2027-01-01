import { startLoadingProgress } from "./loadingProgress";
import { installMobileTextureGuards } from "./mobileTier";
startLoadingProgress();
installMobileTextureGuards();
import { escapeLayerOpen } from "./backOut";
import "@fontsource/teko/600.css";
import "@fontsource/teko/700.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "./style.css";
import { mountMapOverlay } from "./map";
import { mountHonorOverlay } from "./honors";
import { mountFoundationsOverlay } from "./foundations";
import { mountMilestonePosterOverlay } from "./milestonePosters";
import { mountKatieMeyerTribute } from "./katieMemorial";
import { mountMarianneRiisTribute } from "./riisMemorial";
import { mountChampionsOverlay } from "./champions";
import { mountStarsOverlay } from "./stars";
import { mountCards } from "./cards";
import { mountOverlay } from "./overlay";
import { MOBILE_LANDSCAPE, isMobilePortraitBlocked, mountLandscapeOverlay } from "./mobileLandscape";

type View = "hall" | "cards";

const app = document.querySelector("#app");
if (!(app instanceof HTMLElement)) throw new Error("missing app");

app.innerHTML = `
  <header class="top">
    <a class="brand" href="#/hall">Hall of Fame</a>
    <nav>
      <a href="#/hall" data-view="hall">Hall</a>
      <button type="button" class="fs-btn" data-fullscreen aria-pressed="false" title="Full screen" aria-label="Full screen">
        <svg class="fs-enter" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <svg class="fs-exit" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span class="fs-label">Full screen</span>
      </button>
    </nav>
  </header>
  <main id="view"></main>
`;
mountOverlay(app);

type FsDoc = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type Orient = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };

const fsDoc = document as FsDoc;
const fsBtn = app.querySelector("[data-fullscreen]") as HTMLButtonElement;
const root = document.documentElement;
const isTouch = () =>
  window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0 || window.innerWidth < 900;
const isStandalone = () =>
  window.matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

function fsElement(): Element | null {
  return document.fullscreenElement ?? fsDoc.webkitFullscreenElement ?? null;
}

let gameOn = false;
let nativeEntered = false;

/** Nudge layout + the Three.js renderer to the new viewport (several times, as mobile chrome settles). */
function kickResize(): void {
  const fire = () => window.dispatchEvent(new Event("resize"));
  fire();
  requestAnimationFrame(fire);
  window.setTimeout(fire, 120);
  window.setTimeout(fire, 450);
}

const exitBtn = document.createElement("button");
exitBtn.type = "button";
exitBtn.className = "fs-float-exit";
exitBtn.hidden = true;
exitBtn.title = "Exit full screen";
exitBtn.setAttribute("aria-label", "Exit full screen");
exitBtn.innerHTML =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
  '<span class="fs-float-label">Exit</span>';
document.body.append(exitBtn);

function applyGame(on: boolean): void {
  gameOn = on;
  root.classList.toggle("is-fullscreen-game", on);
  document.body.classList.toggle("is-fullscreen-game", on);
  exitBtn.hidden = !on;
  fsBtn.setAttribute("aria-pressed", on ? "true" : "false");
  fsBtn.classList.toggle("is-on", on);
  const label = fsBtn.querySelector(".fs-label");
  if (label) label.textContent = on ? "Exit full screen" : "Full screen";
  fsBtn.title = on ? "Exit full screen" : "Full screen";
  fsBtn.setAttribute("aria-label", fsBtn.title);
  if (on && isTouch()) {
    try {
      window.scrollTo(0, 1);
    } catch {
      /* ignore */
    }
  }
  kickResize();
}

function lockLandscape(): void {
  if (!MOBILE_LANDSCAPE && !isTouch()) return;
  try {
    const p = (screen.orientation as Orient | undefined)?.lock?.("landscape");
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch {
    /* Orientation lock unsupported (iOS Safari) or refused. */
  }
}

function unlockOrientation(): void {
  try {
    (screen.orientation as Orient | undefined)?.unlock?.();
  } catch {
    /* ignore */
  }
}

/** Enter game-like full screen: native fullscreen where the browser allows it, plus the
 *  edge-to-edge immersive layout everywhere (notably iPhone Safari, which blocks it). */
function enterGame(): void {
  applyGame(true);
  const el = root as FsEl;
  const done = () => {
    if (fsElement()) {
      nativeEntered = true;
      lockLandscape();
    }
  };
  try {
    if (typeof el.requestFullscreen === "function") {
      const p = el.requestFullscreen({ navigationUI: "hide" }) as Promise<void> | undefined;
      if (p && typeof p.then === "function") p.then(done, () => {});
      else done();
    } else if (typeof el.webkitRequestFullscreen === "function") {
      const p = el.webkitRequestFullscreen();
      if (p && typeof (p as Promise<void>).then === "function") (p as Promise<void>).then(done, () => {});
      else window.setTimeout(done, 60);
    }
  } catch {
    /* Native full screen refused or blocked (iPhone Safari, iframe without allow="fullscreen");
       the immersive edge-to-edge mode still applies. */
  }
}

function exitGame(): void {
  if (fsElement()) {
    try {
      if (document.exitFullscreen) {
        const p = document.exitFullscreen() as Promise<void> | undefined;
        if (p && typeof p.catch === "function") p.catch(() => {});
      } else fsDoc.webkitExitFullscreen?.();
    } catch {
      /* ignore */
    }
  }
  nativeEntered = false;
  unlockOrientation();
  applyGame(false);
}

fsBtn.addEventListener("click", () => {
  if (gameOn || fsElement()) exitGame();
  else if (isIPhone() && inIframe()) openStandalone();
  else enterGame();
});
exitBtn.addEventListener("click", () => exitGame());

function syncFs(): void {
  if (fsElement()) {
    nativeEntered = true;
    if (!gameOn) applyGame(true);
    lockLandscape();
  } else if (nativeEntered) {
    // User left native full screen (swipe, Back, Esc): leave game mode too.
    nativeEntered = false;
    unlockOrientation();
    if (gameOn) applyGame(false);
  }
  kickResize();
}
document.addEventListener("fullscreenchange", syncFs);
document.addEventListener("webkitfullscreenchange", syncFs);

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && gameOn && !fsElement() && !escapeLayerOpen()) exitGame();
});

// Keep the renderer crisp through rotation and mobile browser-chrome collapse.
window.addEventListener("orientationchange", () => window.setTimeout(kickResize, 250));
window.visualViewport?.addEventListener("resize", () => window.dispatchEvent(new Event("resize")));

// Launched from the Home Screen as a web app: chrome-free already, start in game mode.
if (isStandalone()) {
  root.classList.add("is-standalone");
  applyGame(true);
}

const view = document.querySelector("#view") as HTMLElement;
let unmount: (() => void) | null = null;
mountMapOverlay(app);
mountHonorOverlay(app);
mountFoundationsOverlay(app);
mountMilestonePosterOverlay(app);
mountKatieMeyerTribute(app);
mountMarianneRiisTribute(app);
mountChampionsOverlay(app);
mountStarsOverlay(app);

/** Mobile: hall stays unmounted until the tap-to-enter gate is dismissed. */
let mobileGatePending = false;

function parse(): View {
  const name = location.hash.replace(/^#\/?/, "").split("?")[0];
  if (name === "cards") return name;
  return "hall";
}

function render(): void {
  unmount?.();
  unmount = null;
  const name = parse();
  document.querySelectorAll("nav a").forEach((link) => {
    const on = link.getAttribute("data-view") === name;
    if (on) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  view.textContent = "";
  if (name === "hall") {
    if (mobileGatePending) {
      // Mobile tap-to-enter: no WebGL / hall build until the visitor taps "Enter the Hall".
      unmount = null;
    } else {
      void import("./hall").then(({ mountHall }) => {
        if (view.isConnected) unmount = mountHall(view);
      });
    }
  }
  else mountCards(view);
}

window.addEventListener("hashchange", () => {
  if (location.hash.replace(/^#\/?/, "").startsWith("timeline")) {
    location.replace("#/hall");
    return;
  }
  render();
});
if (location.hash.replace(/^#\/?/, "").startsWith("timeline")) location.replace("#/hall");
mobileGatePending = isMobileEntry() && parse() === "hall";
if (!location.hash) location.hash = "#/hall";
else render();

// ---- Mobile: "Outside the Glass Doors" entrance landing + landscape mode ----
function isMobilePortrait(): boolean {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const portrait = window.innerHeight > window.innerWidth;
  return (coarse && portrait) || (window.innerWidth < 900 && portrait);
}

function isPortrait(): boolean {
  return window.matchMedia("(orientation: portrait)").matches || window.innerHeight > window.innerWidth;
}

function mountRotateBar(): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "rotate-bar";
  bar.hidden = true;
  bar.setAttribute("role", "status");
  bar.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M20.5 12a8.5 8.5 0 0 1-6 8.1M3.5 12a8.5 8.5 0 0 1 6-8.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
    "<span>Rotate your phone to landscape for the best experience.</span>" +
    '<button type="button" data-dismiss>Got it</button>';
  let dismissed = false;
  bar.querySelector("[data-dismiss]")!.addEventListener("click", () => {
    dismissed = true;
    bar.hidden = true;
  });
  const sync = () => {
    if (!isPortrait()) bar.hidden = true;
    else if (!dismissed && bar.dataset.armed === "1") bar.hidden = false;
  };
  window.addEventListener("resize", sync);
  window.addEventListener("orientationchange", () => window.setTimeout(sync, 250));
  document.body.append(bar);
  return bar;
}


function opensStandaloneTab(): boolean {
  return isIPhone() || (inIframe() && !elementFullscreenSupported());
}

function enterFromMobileGate(gate: HTMLElement): void {
  if (!mobileGatePending) return;
  mobileGatePending = false;
  gate.classList.add("is-leaving");
  window.setTimeout(() => gate.remove(), 480);
  render();
  applyGame(true);
}

function mountMobileTapGate(): void {
  if (MOBILE_LANDSCAPE && document.querySelector(".mobile-tap-gate")) return;
  const gate = document.createElement("div");
  gate.className = "gate mobile-tap-gate";
  gate.setAttribute("role", "dialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-labelledby", "mobile-gate-title");
  const standalone = opensStandaloneTab();
  const fsLabel = standalone ? "Open full screen" : "Enter full screen";
  const showFs = !standalone || inIframe();
  gate.innerHTML =
    '<img class="mobile-gate-still" src="./art/mobile-lobby-still.jpg" alt="" decoding="async" />' +
    '<div class="mobile-gate-card">' +
    '<p class="gate-kicker">Outside the Glass Doors</p>' +
    '<h1 id="mobile-gate-title">Goalkeeper<br>Hall of Fame</h1>' +
    '<div class="gate-rule"></div>' +
    '<p class="gate-sub">Step through the glass doors and walk the hall of the game\'s greatest goalkeepers.</p>' +
    '<div class="mobile-gate-actions">' +
    '<button type="button" class="gate-enter">Enter the Hall</button>' +
    (showFs ? '<button type="button" class="gate-fs" data-hall-fullscreen>' + fsLabel + '</button>' : '') +
    '</div>' +
    '<p class="mobile-gate-hint">Add to Home Screen for a full-screen museum without browser bars.</p>' +
    '</div>';
  document.body.append(gate);
  const bar = MOBILE_LANDSCAPE ? null : mountRotateBar();
  const enterBtn = gate.querySelector(".gate-enter") as HTMLButtonElement;
  enterBtn.addEventListener("click", (event) => {
    if (isMobilePortraitBlocked()) {
      event.preventDefault();
      return;
    }
    enterFromMobileGate(gate);
    if (bar) {
      window.setTimeout(() => {
        bar.dataset.armed = "1";
        if (isPortrait()) bar.hidden = false;
      }, 650);
    }
  });
}

// One delegated handler serves both the entrance gate and the rotation overlay.
let fullscreenRequestPending = false;
document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest("[data-hall-fullscreen]") as HTMLButtonElement | null;
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();

  if (opensStandaloneTab()) {
    openStandalone();
    return;
  }
  if (fullscreenRequestPending) return;
  fullscreenRequestPending = true;
  const fromOverlay = !!button.closest(".rotate-required");
  const gate = document.querySelector(".mobile-tap-gate") as HTMLElement | null;

  void (async () => {
    try {
      const el = document.documentElement as FsEl;
      if (!fsElement()) {
        if (typeof el.requestFullscreen === "function") await el.requestFullscreen();
        else await el.webkitRequestFullscreen?.();
      }
      if (fsElement()) {
        nativeEntered = true;
        lockLandscape();
      }
    } catch {
      /* Full screen can be refused by the browser; the rotation overlay still enforces landscape. */
    } finally {
      fullscreenRequestPending = false;
    }
    if (!fromOverlay && gate && !isMobilePortraitBlocked()) {
      enterFromMobileGate(gate);
    }
    if (!mobileGatePending) applyGame(true);
    kickResize();
  })();
});

function mountHomeScreenTip(): void {
  if (!MOBILE_LANDSCAPE || inIframe() || isStandalone()) return;
  const ios = isIPhone() || /iPad/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios) return;
  const key = "gkhof-home-screen-tip-shown";
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch { /* Storage may be unavailable; still show the tip for this visit. */ }

  const tip = document.createElement("div");
  tip.className = "home-screen-tip";
  tip.setAttribute("role", "status");
  tip.innerHTML =
    '<span>For true full screen: Share → Add to Home Screen</span>' +
    '<button type="button" aria-label="Dismiss tip">×</button>';
  const stop = (event: Event) => event.stopPropagation();
  tip.addEventListener("pointerdown", stop);
  tip.querySelector("button")!.addEventListener("click", (event) => {
    event.stopPropagation();
    tip.remove();
  });
  document.body.append(tip);
}

function mountGlassDoorsGate(): void {
  const gate = document.createElement("div");
  gate.className = "gate";
  gate.setAttribute("role", "dialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-labelledby", "gate-title");
  gate.innerHTML =
    '<p class="gate-kicker">Outside the Glass Doors</p>' +
    '<div class="gate-doors" aria-hidden="true"><div class="gate-sign">HALL OF FAME \u00b7 ENTRANCE</div><div class="gate-pane l"></div><div class="gate-pane r"></div></div>' +
    '<h1 id="gate-title">Goalkeeper<br>Hall of Fame</h1>' +
    '<div class="gate-rule"></div>' +
    '<p class="gate-sub">Step through the glass doors and walk the hall of the game\'s greatest goalkeepers.</p>' +
    '<button type="button" class="gate-enter">Enter the Hall</button>';
  document.body.append(gate);
  const bar = mountRotateBar();
  const btn = gate.querySelector(".gate-enter") as HTMLButtonElement;
  btn.focus();
  btn.addEventListener("click", async () => {
    gate.classList.add("is-leaving");
    window.setTimeout(() => gate.remove(), 480);
    applyGame(true);
    try {
      const el = document.documentElement as FsEl;
      if (typeof el.requestFullscreen === "function") await el.requestFullscreen();
      else el.webkitRequestFullscreen?.();
    } catch {
      /* Full screen refused (e.g. iPhone Safari); the hall still opens. */
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await orientation?.lock?.("landscape");
    } catch {
      /* Orientation lock unsupported (iOS Safari) or refused. */
    }
    window.setTimeout(() => {
      bar.dataset.armed = "1";
      if (isPortrait()) bar.hidden = false;
    }, 650);
  });
}

function isMobileEntry(): boolean {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const ua = navigator.userAgent || "";
  const ios = /iP(hone|ad|od)/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return coarse || ios || /Android|Mobile/i.test(ua) || window.innerWidth < 900;
}

function inIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isIPhone(): boolean {
  const ua = navigator.userAgent || "";
  return /iPhone|iPod/i.test(ua);
}

function elementFullscreenSupported(): boolean {
  const el = document.documentElement as FsEl & { webkitRequestFullscreen?: unknown };
  return typeof el.requestFullscreen === "function" || typeof el.webkitRequestFullscreen === "function";
}

let lastStandaloneOpen = 0;
let standaloneOpened = false;

/** Open the standalone museum (outside the Squarespace iframe), at most once per visit to the embed. */
function openStandalone(): void {
  if (!inIframe()) return;
  const now = Date.now();
  if (standaloneOpened && now - lastStandaloneOpen < 3000) return;
  if (now - lastStandaloneOpen < 1500) return;
  lastStandaloneOpen = now;
  standaloneOpened = true;
  // noopener intentionally makes window.open return null; never navigate the
  // current page or open another tab as a fallback.
  window.open("https://billreno.github.io/gkhof/", "_blank", "noopener,noreferrer");
}

if (mobileGatePending) mountMobileTapGate();
else if (isMobilePortrait()) mountGlassDoorsGate();

if (MOBILE_LANDSCAPE) {
  const standalone = opensStandaloneTab();
  mountLandscapeOverlay({
    label: standalone ? "Open full screen" : "Enter full screen",
    visible: !standalone || inIframe(),
  });
  mountHomeScreenTip();
}
