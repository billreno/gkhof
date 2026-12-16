import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { data, inductees, stat } from "./data";
import { isOverlayOpen, openKeeper } from "./overlay";

const topology = world as unknown as Topology;
const collection = feature(topology, topology.objects.countries as GeometryCollection);

const MAP_W = 960;
const MAP_H = 520;

function counts(): { counts: Map<number, number>; max: number } {
  const counts = new Map<number, number>();
  for (const keeper of inductees) {
    const id = data.countries[keeper.country].mapId;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return { counts, max: Math.max(...counts.values()) };
}

function projection() {
  return geoNaturalEarth1().fitExtent(
    [
      [8, 8],
      [MAP_W - 8, MAP_H - 20],
    ],
    collection as unknown as GeoPermissibleObjects,
  );
}

function shade(n: number, max: number): string {
  const t = n / max;
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${lerp(246, 168)}, ${lerp(186, 58)}, ${lerp(122, 22)})`;
}

function countryLabel(mapId: number): string {
  const names = Object.entries(data.countries)
    .filter(([, meta]) => meta.mapId === mapId)
    .map(([name]) => name);
  return names.join(", ") || "Country";
}

/**
 * Texture for the framed world map on the wall of the map room: the same
 * projection and shading as the interactive map, with a small legend.
 */
export function mapTextureCanvas(): HTMLCanvasElement {
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = MAP_W * scale;
  canvas.height = MAP_H * scale;
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.fillStyle = "#efe4cf";
  g.fillRect(0, 0, MAP_W, MAP_H);
  const { counts: c, max } = counts();
  const path = geoPath(projection());
  for (const feat of collection.features) {
    const d = path(feat as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const n = c.get(Number(feat.id)) ?? 0;
    const p = new Path2D(d);
    g.fillStyle = n ? shade(n, max) : "#e6dcc8";
    g.fill(p);
    g.strokeStyle = n ? "#2a1e16" : "#cfc4b2";
    g.lineWidth = n ? 0.7 : 0.4;
    g.stroke(p);
  }
  // Legend, lower left.
  const x0 = 26;
  const y0 = MAP_H - 58;
  g.fillStyle = "#2a1e16";
  g.font = "600 22px Teko, sans-serif";
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillText("INDUCTEES", x0, y0 - 8);
  for (let n = 1; n <= max; n++) {
    const x = x0 + (n - 1) * 30;
    g.fillStyle = shade(n, max);
    g.fillRect(x, y0, 26, 26);
    g.strokeStyle = "#2a1e16";
    g.lineWidth = 1.5;
    g.strokeRect(x, y0, 26, 26);
    g.fillStyle = n / max > 0.45 ? "#f7f1e6" : "#2a1e16";
    g.font = "600 18px Teko, sans-serif";
    g.textAlign = "center";
    g.fillText(String(n), x + 13, y0 + 19);
  }
  return canvas;
}

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
let onClose: (() => void) | null = null;

export function isMapOpen(): boolean {
  return open;
}

/** Builds the interactive map overlay once. It opens from the map exhibit in the hall. */
export function mountMapOverlay(parent: HTMLElement, closed?: () => void): void {
  onClose = closed ?? null;
  root = document.createElement("div");
  root.className = "overlay map-overlay";
  root.hidden = true;
  const sheet = document.createElement("div");
  sheet.className = "map-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "map-title");

  const head = document.createElement("div");
  head.className = "map-sheet-head";
  head.innerHTML = `<div><h2 id="map-title">Map</h2><p>Shaded by how many inductees come from that country. Choose a shaded country. England is drawn on the United Kingdom. Ireland is its own country.</p></div>`;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Close";
  close.addEventListener("click", () => closeMap());
  head.append(close);

  const { counts: c, max } = counts();
  const layout = document.createElement("div");
  layout.className = "map-layout";
  const wrap = document.createElement("div");
  wrap.className = "map-svg-wrap";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute(`viewBox`, `0 0 ${MAP_W} ${MAP_H}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "World map shaded by Hall of Fame inductees");
  const path = geoPath(projection());

  const side = document.createElement("aside");
  side.className = "map-side";
  const legend = document.createElement("div");
  legend.className = "legend";
  for (let n = 1; n <= max; n++) {
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = shade(n, max);
    swatch.textContent = String(n);
    legend.append(swatch);
  }
  const panel = document.createElement("div");
  panel.className = "map-panel";
  panel.innerHTML = `<h2>Country</h2><p class="fine">Choose a shaded country.</p>`;

  for (const feat of collection.features) {
    const d = path(feat as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const id = Number(feat.id);
    const n = c.get(id) ?? 0;
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", d);
    el.setAttribute("fill", n ? shade(n, max) : "#e6dcc8");
    el.setAttribute("stroke", n ? "#2a1e16" : "#d9d0c2");
    el.setAttribute("stroke-width", n ? "0.6" : "0.3");
    if (n) {
      el.classList.add("land-on");
      const names = countryLabel(id);
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", `${names}, ${n} inductee${n === 1 ? "" : "s"}`);
      const pick = () => showCountry(panel, id);
      el.addEventListener("click", pick);
      el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          pick();
        }
      });
    }
    svg.append(el);
  }
  wrap.append(svg);
  side.append(legend, panel);
  layout.append(wrap, side);
  sheet.append(head, layout);
  root.append(sheet);
  parent.append(root);

  root.addEventListener("click", (event) => {
    if (event.target === root) closeMap();
  });
  // Capture phase, so this sees the card reader before its own Escape handler closes it.
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && open && !isOverlayOpen()) {
        event.preventDefault();
        closeMap();
      }
    },
    true,
  );
}

export function openMap(): void {
  if (!root || open) return;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  root.hidden = false;
  document.body.classList.add("overlay-open");
  (root.querySelector(".close") as HTMLButtonElement | null)?.focus();
}

export function closeMap(): void {
  if (!root || !open) return;
  open = false;
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  lastFocus?.focus();
  onClose?.();
}

function showCountry(panel: HTMLElement, mapId: number): void {
  const keepers = inductees.filter((k) => data.countries[k.country].mapId === mapId);
  panel.textContent = "";
  const h = document.createElement("h2");
  h.textContent = countryLabel(mapId);
  const count = document.createElement("p");
  count.className = "fine";
  count.textContent =
    mapId === 826
      ? `${keepers.length} inductees, shown on the United Kingdom.`
      : `${keepers.length} inductee${keepers.length === 1 ? "" : "s"}.`;
  const list = document.createElement("ul");
  list.className = "map-list";
  for (const keeper of keepers) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${keeper.year}  ${keeper.name}`;
    const small = document.createElement("span");
    small.textContent = `Caps ${stat(keeper.caps, keeper.estimate)} · WCT ${stat(keeper.wct, keeper.estimate)}`;
    btn.append(document.createElement("br"), small);
    btn.addEventListener("click", () => openKeeper(keeper.year));
    li.append(btn);
    list.append(li);
  }
  panel.append(h, count, list);
}
