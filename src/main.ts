import "@fontsource/teko/600.css";
import "@fontsource/teko/700.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "./style.css";
import { mountHall } from "./hall";
import { mountMapOverlay } from "./map";
import { mountHonorOverlay } from "./honors";
import { mountFoundationsOverlay } from "./foundations";
import { mountChampionsOverlay } from "./champions";
import { mountStarsOverlay } from "./stars";
import { mountCards } from "./cards";
import { mountOverlay } from "./overlay";

type View = "hall" | "cards";

const app = document.querySelector("#app");
if (!(app instanceof HTMLElement)) throw new Error("missing app");

app.innerHTML = `
  <header class="top">
    <a class="brand" href="#/hall">Hall of Fame</a>
    <nav>
      <a href="#/hall" data-view="hall">Hall</a>
      <a href="#/cards" data-view="cards">Cards</a>
      <button type="button" class="fs-btn" data-fullscreen hidden aria-pressed="false" title="Full screen">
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
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

const fsDoc = document as FsDoc;
const fsBtn = app.querySelector("[data-fullscreen]") as HTMLButtonElement;
const fsSupported =
  (document.fullscreenEnabled || fsDoc.webkitFullscreenEnabled) === true &&
  (typeof app.requestFullscreen === "function" || typeof (app as FsEl).webkitRequestFullscreen === "function");
if (fsSupported) fsBtn.hidden = false;

function fsElement(): Element | null {
  return document.fullscreenElement ?? fsDoc.webkitFullscreenElement ?? null;
}

function syncFs(): void {
  const on = fsElement() != null;
  fsBtn.setAttribute("aria-pressed", on ? "true" : "false");
  fsBtn.classList.toggle("is-on", on);
  const label = fsBtn.querySelector(".fs-label");
  if (label) label.textContent = on ? "Exit full screen" : "Full screen";
  fsBtn.title = on ? "Exit full screen" : "Full screen";
  window.dispatchEvent(new Event("resize"));
}

fsBtn.addEventListener("click", () => {
  if (fsElement()) {
    if (document.exitFullscreen) void document.exitFullscreen().catch(() => {});
    else fsDoc.webkitExitFullscreen?.();
    return;
  }
  const el = app as FsEl;
  try {
    if (typeof el.requestFullscreen === "function") {
      void el.requestFullscreen().catch(() => {});
    } else {
      el.webkitRequestFullscreen?.();
    }
  } catch {
    /* Full screen refused; the page stays as it is. */
  }
});
document.addEventListener("fullscreenchange", syncFs);
document.addEventListener("webkitfullscreenchange", syncFs);

const view = document.querySelector("#view") as HTMLElement;
let unmount: (() => void) | null = null;
mountMapOverlay(app);
mountHonorOverlay(app);
mountFoundationsOverlay(app);
mountChampionsOverlay(app);
mountStarsOverlay(app);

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
    unmount = mountHall(view);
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

function mountGlassDoorsGate(): void {
  const gate = document.createElement("div");
  gate.className = "gate";
  gate.setAttribute("role", "dialog");
  gate.setAttribute("aria-modal", "true");
  gate.setAttribute("aria-labelledby", "gate-title");
  gate.innerHTML =
    '<p class="gate-kicker">Outside the Glass Doors</p>' +
    '<div class="gate-doors" aria-hidden="true"><div class="gate-sign">HALL OF FAME \u00b7 ENTRANCE</div><div class="gate-pane l"></div><div class="gate-pane r"></div></div>' +
    '<h1 id="gate-title">Women\'s Goalkeeper<br>Hall of Fame</h1>' +
    '<div class="gate-rule"></div>' +
    '<p class="gate-sub">Step through the glass doors and walk the hall of the game\'s greatest goalkeepers.</p>' +
    '<button type="button" class="gate-enter">Enter the Hall</button>';
  (gate.querySelector(".gate-doors") as HTMLElement).style.backgroundImage = "url(" + JSON.stringify(import.meta.env.BASE_URL + "art/entrance-wall.jpg") + ")";
  document.body.append(gate);
  const bar = mountRotateBar();
  const btn = gate.querySelector(".gate-enter") as HTMLButtonElement;
  btn.focus();
  btn.addEventListener("click", async () => {
    gate.classList.add("is-leaving");
    window.setTimeout(() => gate.remove(), 480);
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

if (isMobilePortrait()) mountGlassDoorsGate();
