import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { data, inductees, stat } from "./data";
import { openKeeper } from "./overlay";

const topology = world as unknown as Topology;
const collection = feature(topology, topology.objects.countries as GeometryCollection);

export function mountMap(root: HTMLElement): void {
  const counts = new Map<number, number>();
  for (const keeper of inductees) {
    const id = data.countries[keeper.country].mapId;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const max = Math.max(...counts.values());

  const page = document.createElement("div");
  page.className = "page map-page";
  const head = document.createElement("div");
  head.className = "page-head";
  head.innerHTML = `<h1>Map</h1><p>Shaded by how many inductees come from that country. England is drawn on the United Kingdom. Ireland is its own country.</p>`;

  const layout = document.createElement("div");
  layout.className = "map-layout";
  const wrap = document.createElement("div");
  wrap.className = "map-svg-wrap";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 960 520");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "World map shaded by Hall of Fame inductees");

  const projection = geoNaturalEarth1().fitExtent(
    [
      [8, 8],
      [952, 500],
    ],
    collection as unknown as GeoPermissibleObjects,
  );
  const path = geoPath(projection);

  for (const feat of collection.features) {
    const d = path(feat as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const id = Number(feat.id);
    const n = counts.get(id) ?? 0;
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
      const open = () => showCountry(panel, id);
      el.addEventListener("click", open);
      el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      });
    }
    svg.append(el);
  }
  wrap.append(svg);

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
  side.append(legend, panel);
  layout.append(wrap, side);
  page.append(head, layout);
  root.append(page);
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
