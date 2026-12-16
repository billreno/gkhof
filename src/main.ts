import "@fontsource/teko/600.css";
import "@fontsource/teko/700.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "./style.css";
import { mountHall } from "./hall";
import { mountMap } from "./map";
import { mountTimeline } from "./timeline";
import { mountCards } from "./cards";
import { mountOverlay } from "./overlay";

type View = "hall" | "map" | "timeline" | "cards";

const app = document.querySelector("#app");
if (!(app instanceof HTMLElement)) throw new Error("missing app");

app.innerHTML = `
  <header class="top">
    <a class="brand" href="#/hall">Hall of Fame</a>
    <nav>
      <a href="#/hall" data-view="hall">Hall</a>
      <a href="#/map" data-view="map">Map</a>
      <a href="#/timeline" data-view="timeline">Timeline</a>
      <a href="#/cards" data-view="cards">Cards</a>
    </nav>
  </header>
  <main id="view"></main>
`;
mountOverlay(app);

const view = document.querySelector("#view") as HTMLElement;
let unmount: (() => void) | null = null;

function parse(): View {
  const name = location.hash.replace(/^#\/?/, "").split("?")[0];
  if (name === "map" || name === "timeline" || name === "cards") return name;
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
  if (name === "hall") unmount = mountHall(view);
  else if (name === "map") mountMap(view);
  else if (name === "timeline") mountTimeline(view);
  else mountCards(view);
}

window.addEventListener("hashchange", render);
if (!location.hash) location.hash = "#/hall";
else render();
