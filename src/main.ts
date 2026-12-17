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
