import { geoAlbersUsa, geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import usAtlas from "us-atlas/states-10m.json";
import repsJson from "./data/country_reps.json";
import statesJson from "./data/us_states.json";
import { data, inductees, stat } from "./data";
import { isOverlayOpen, openKeeper } from "./overlay";
import { relockEscapeInFullscreen } from "./backOut";
import { inducteeYear, TOURNAMENTS, type ChampEntry } from "./champions";
import { attachMapZoom, type MapZoom } from "./mapZoom";
import { IS_MOBILE_TIER } from "./mobileTier";

const topology = world as unknown as Topology;
const collection = feature(topology, topology.objects.countries as GeometryCollection);
const usTopo = usAtlas as unknown as Topology;
const usStates = feature(usTopo, usTopo.objects.states as GeometryCollection);

type Rep = { mapId: number; mapKey: string; country: string; goalkeeper: string; note: string; role: string };
type StateRep = { state: string; abbr: string; goalkeeper: string; hometown: string; inHall: boolean; note: string; role: string };
const REPS = new Map<string, Rep>((repsJson as { representatives: Rep[] }).representatives.map((r) => [r.mapKey, r]));
const STATES = new Map<string, StateRep>((statesJson as { states: StateRep[] }).states.map((s) => [s.state, s]));

const MAP_W = 960;
const MAP_H = 520;

/** Two unmistakable styles: Hall of Fame countries in burnt orange, representatives in sage. */
export const HALL_FILL = "#d2601c";
export const HALL_STROKE = "#2a1e16";
export const REP_FILL = "#a9b496";
export const REP_STROKE = "#6c785e";
const EMPTY_FILL = "#e6dcc8";

type Feat = { id?: string | number; properties?: { name?: string } };
const featKey = (f: Feat) => String(f.id ?? f.properties?.name ?? "");

function counts(): Map<number, number> {
  const c = new Map<number, number>();
  for (const keeper of inductees) {
    const id = data.countries[keeper.country].mapId;
    c.set(id, (c.get(id) ?? 0) + 1);
  }
  return c;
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

function usProjection() {
  return geoAlbersUsa().fitExtent(
    [
      [14, 14],
      [MAP_W - 14, MAP_H - 14],
    ],
    usStates as unknown as GeoPermissibleObjects,
  );
}

function countryLabel(mapId: number): string {
  const names = Object.entries(data.countries)
    .filter(([, meta]) => meta.mapId === mapId)
    .map(([name]) => name);
  return names.join(", ") || "Country";
}

type Kind = "hall" | "rep" | "none";
function worldKind(f: Feat, c: Map<number, number>): Kind {
  if (c.get(Number(f.id))) return "hall";
  if (REPS.has(featKey(f))) return "rep";
  return "none";
}

/**
 * Texture for the framed world map on the wall of the map room: Hall of Fame
 * countries in burnt orange, Country Representatives in sage, with a legend.
 */
export function mapTextureCanvas(): HTMLCanvasElement {
  const scale = IS_MOBILE_TIER ? 0.75 : 3;
  const canvas = document.createElement("canvas");
  canvas.width = MAP_W * scale;
  canvas.height = MAP_H * scale;
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.fillStyle = "#efe4cf";
  g.fillRect(0, 0, MAP_W, MAP_H);
  const c = counts();
  const path = geoPath(projection());
  for (const feat of collection.features) {
    const d = path(feat as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const kind = worldKind(feat as Feat, c);
    const p = new Path2D(d);
    g.fillStyle = kind === "hall" ? HALL_FILL : kind === "rep" ? REP_FILL : EMPTY_FILL;
    g.fill(p);
    g.strokeStyle = kind === "hall" ? HALL_STROKE : kind === "rep" ? REP_STROKE : "#cfc4b2";
    g.lineWidth = kind === "hall" ? 0.8 : 0.45;
    g.stroke(p);
  }
  // Legend, lower left.
  const x0 = 22;
  let y0 = MAP_H - 70;
  g.fillStyle = "rgba(247, 241, 230, 0.92)";
  g.fillRect(x0 - 10, y0 - 14, 268, 70);
  g.strokeStyle = "#2a1e16";
  g.lineWidth = 1;
  g.strokeRect(x0 - 10, y0 - 14, 268, 70);
  for (const [fill, stroke, label] of [
    [HALL_FILL, HALL_STROKE, "HALL OF FAME INDUCTEES"],
    [REP_FILL, REP_STROKE, "COUNTRY REPRESENTATIVES"],
  ]) {
    g.fillStyle = fill;
    g.fillRect(x0, y0, 22, 18);
    g.strokeStyle = stroke;
    g.lineWidth = 1.5;
    g.strokeRect(x0, y0, 22, 18);
    g.fillStyle = "#2a1e16";
    g.font = "600 21px Teko, sans-serif";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(label, x0 + 32, y0 + 10);
    y0 += 28;
  }
  return canvas;
}

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
let onClose: (() => void) | null = null;
let setView: (v: "world" | "us") => void = () => {};
let resetConfederations: (() => void) | null = null;

export function isMapOpen(): boolean {
  return open;
}

function svgEl(viewLabel: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 " + MAP_W + " " + MAP_H);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", viewLabel);
  return svg;
}

function addShape(svg: SVGSVGElement, d: string, kind: Kind, label: string, pick: (() => void) | null): void {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", d);
  el.setAttribute("fill", kind === "hall" ? HALL_FILL : kind === "rep" ? REP_FILL : EMPTY_FILL);
  el.setAttribute("stroke", kind === "hall" ? HALL_STROKE : kind === "rep" ? REP_STROKE : "#d9d0c2");
  el.setAttribute("stroke-width", kind === "hall" ? "0.8" : kind === "rep" ? "0.45" : "0.3");
  el.classList.add("land-" + kind);
  if (pick) {
    el.classList.add("land-on");
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", label);
    const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
    title.textContent = label;
    el.append(title);
    el.addEventListener("click", () => {
      svg.querySelectorAll(".is-picked").forEach((n) => n.classList.remove("is-picked"));
      el.classList.add("is-picked");
      // Bring the picked shape to the top so its outline is not hidden by neighbours.
      svg.append(el);
      pick();
    });
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        el.dispatchEvent(new MouseEvent("click"));
      }
    });
  }
  svg.append(el);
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
  const titleBox = document.createElement("div");
  titleBox.innerHTML = '<h2 id="map-title">The World in Goal</h2><p class="map-sub"></p>';
  const toggle = document.createElement("div");
  toggle.className = "map-toggle";
  toggle.setAttribute("role", "group");
  toggle.setAttribute("aria-label", "Map view");
  const bWorld = document.createElement("button");
  bWorld.type = "button";
  bWorld.textContent = "World";
  const bUs = document.createElement("button");
  bUs.type = "button";
  bUs.textContent = "U.S. 50 States";
  toggle.append(bWorld, bUs);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Close";
  close.addEventListener("click", () => closeMap());
  head.append(titleBox, toggle, close);

  const c = counts();
  const layout = document.createElement("div");
  layout.className = "map-layout";
  const wrap = document.createElement("div");
  wrap.className = "map-svg-wrap";
  const side = document.createElement("aside");
  side.className = "map-side";
  const legend = document.createElement("div");
  legend.className = "map-legend";
  const panel = document.createElement("div");
  panel.className = "map-panel";

  // World.
  const worldSvg = svgEl("World map: Hall of Fame countries and Country Representatives");
  const wpath = geoPath(projection());
  for (const feat of collection.features) {
    const d = wpath(feat as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const f = feat as Feat;
    const kind = worldKind(f, c);
    if (kind === "hall") {
      const id = Number(f.id);
      const n = c.get(id) ?? 0;
      addShape(worldSvg, d, kind, countryLabel(id) + ", Hall of Fame, " + n + " inductee" + (n === 1 ? "" : "s"), () => showCountry(panel, id));
    } else if (kind === "rep") {
      const r = REPS.get(featKey(f))!;
      addShape(worldSvg, d, kind, r.country + ", Country Representative " + r.goalkeeper, () => showRep(panel, r.country, r.goalkeeper, "Country Representative", null, r.note));
    } else addShape(worldSvg, d, kind, "", null);
  }
  // U.S. states.
  const usSvg = svgEl("Map of the 50 U.S. states: Hall of Fame states and State Representatives");
  const upath = geoPath(usProjection());
  for (const feat of usStates.features) {
    const name = (feat as Feat).properties?.name ?? "";
    const s = STATES.get(name);
    if (!s) continue;
    const d = upath(feat as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const kind: Kind = s.inHall ? "hall" : "rep";
    addShape(usSvg, d, kind, s.state + (s.inHall ? ", Hall of Fame inductee " : ", State Representative ") + s.goalkeeper, () =>
      s.inHall ? showHallState(panel, s) : showRep(panel, s.state, s.goalkeeper, "State Representative", s.hometown, s.note),
    );
  }
  // Both views share one zoom layer inside a clipped stage, so pinch-zoom works on each.
  const stage = document.createElement("div");
  stage.className = "map-zoom-stage";
  const layer = document.createElement("div");
  layer.className = "map-zoom-layer";
  layer.append(worldSvg, usSvg);
  stage.append(layer);
  wrap.append(stage);
  const mapZoom: MapZoom = attachMapZoom(stage, layer, wrap);

  const sub = titleBox.querySelector(".map-sub") as HTMLElement;
  setView = (v) => {
    const isWorld = v === "world";
    mapZoom.reset();
    worldSvg.style.display = isWorld ? "" : "none";
    usSvg.style.display = isWorld ? "none" : "";
    bWorld.classList.toggle("is-active", isWorld);
    bUs.classList.toggle("is-active", !isWorld);
    bWorld.setAttribute("aria-pressed", String(isWorld));
    bUs.setAttribute("aria-pressed", String(!isWorld));
    sub.textContent = isWorld
      ? "Every country with a Hall of Fame inductee, plus one goalkeeper representing each other country."
      : "One goalkeeper from each of the 50 states. Alaska and Hawaii are shown inset.";
    const repLabel = isWorld ? "Country Representative" : "State Representative";
    // Compact corner key: a slim two-item strip in the lower-left of the map itself,
    // so the map keeps its full width (the old legend took half the side column).
    legend.setAttribute("aria-label", "Map key");
    legend.innerHTML =
      '<span class="map-legend-row" title="Select to open her card"><span class="map-key map-key-hall"></span><b>Hall of Fame</b></span>' +
      '<span class="map-legend-row" title="Represents her ' + (isWorld ? "country" : "state") + ' on the map; not a Hall inductee"><span class="map-key map-key-rep"></span><b>' + repLabel + '</b></span>';
    panel.innerHTML = '<h2>' + (isWorld ? "Country" : "State") + '</h2><p class="fine">Choose a shaded ' + (isWorld ? "country" : "state") + '.</p>';
    resetConfederations?.();
  };
  bWorld.addEventListener("click", () => setView("world"));
  bUs.addEventListener("click", () => setView("us"));
  setView("world");

  wrap.append(legend);
  side.append(panel, buildConfederations(panel));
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
        // Keep this press from reaching any later handler that could leave full screen.
        event.stopPropagation();
        closeMap();
      }
    },
    true,
  );
}

export function openMap(view: "world" | "us" = "world"): void {
  if (!root || open) return;
  open = true;
  setView(view);
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  root.hidden = false;
  document.body.classList.add("overlay-open");
  relockEscapeInFullscreen();
  (root.querySelector(".close") as HTMLButtonElement | null)?.focus();
}

export function closeMap(): void {
  if (!root || !open) return;
  open = false;
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  relockEscapeInFullscreen();
  lastFocus?.focus();
  onClose?.();
}

function badge(text: string, kind: "hall" | "rep"): HTMLElement {
  const b = document.createElement("span");
  b.className = kind === "hall" ? "hof-badge" : "rep-badge";
  b.textContent = text;
  return b;
}

function showRep(panel: HTMLElement, place: string, keeper: string, role: string, hometown: string | null, note: string): void {
  panel.textContent = "";
  const h = document.createElement("h2");
  h.textContent = place;
  const card = document.createElement("div");
  card.className = "rep-card";
  const name = document.createElement("p");
  name.className = "rep-name";
  name.textContent = keeper;
  card.append(badge(role, "rep"), name);
  if (hometown) {
    const ht = document.createElement("p");
    ht.className = "rep-home";
    ht.textContent = hometown;
    card.append(ht);
  }
  const n = document.createElement("p");
  n.className = "rep-note";
  n.textContent = note;
  const fine = document.createElement("p");
  fine.className = "fine";
  fine.textContent = "Representatives show the game's reach. They are not Hall of Fame inductees.";
  card.append(n);
  panel.append(h, card, fine);
}

function keeperButton(year: number, extra: string): HTMLLIElement {
  const keeper = inductees.find((k) => k.year === year)!;
  const li = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = keeper.year + "  " + keeper.name;
  const small = document.createElement("span");
  small.textContent = extra || "Caps " + stat(keeper.caps, keeper.estimate) + " · WCT " + stat(keeper.wct, keeper.estimate);
  btn.append(document.createElement("br"), small);
  btn.addEventListener("click", () => openKeeper(keeper.year));
  li.append(btn);
  return li;
}

function showHallState(panel: HTMLElement, s: StateRep): void {
  panel.textContent = "";
  const h = document.createElement("h2");
  h.textContent = s.state;
  const count = document.createElement("p");
  count.append(badge("Hall of Fame Inductee", "hall"));
  const list = document.createElement("ul");
  list.className = "map-list";
  const y = inducteeYear(s.goalkeeper);
  if (y) list.append(keeperButton(y, s.hometown + " · Select to open her card"));
  const n = document.createElement("p");
  n.className = "rep-note";
  n.textContent = s.note;
  panel.append(h, count, list, n);
}

function showCountry(panel: HTMLElement, mapId: number): void {
  const keepers = inductees.filter((k) => data.countries[k.country].mapId === mapId);
  panel.textContent = "";
  const h = document.createElement("h2");
  h.textContent = countryLabel(mapId);
  const tag = document.createElement("p");
  tag.append(badge("Hall of Fame Inductee" + (keepers.length === 1 ? "" : "s"), "hall"));
  const count = document.createElement("p");
  count.className = "fine";
  count.textContent =
    mapId === 826
      ? keepers.length + " inductees, shown on the United Kingdom."
      : keepers.length + " inductee" + (keepers.length === 1 ? "" : "s") + ". Select a name to open her card.";
  const list = document.createElement("ul");
  list.className = "map-list";
  for (const keeper of keepers) list.append(keeperButton(keeper.year, ""));
  panel.append(h, tag, count, list);
}

/**
 * "Continental Champions" section in the World Map's side column: six confederation
 * buttons; picking one lists that confederation's championship winners and the
 * goalkeeper in net, straight from the verified champions data.
 */
const CONFEDERATIONS: { id: string; conf: string; cup: string; region: string }[] = [
  { id: "euro", conf: "UEFA", cup: "Euro", region: "Europe" },
  { id: "concacaf", conf: "CONCACAF", cup: "W Championship", region: "North & Central America · Caribbean" },
  { id: "copa", conf: "CONMEBOL", cup: "Copa América", region: "South America" },
  { id: "afc", conf: "AFC", cup: "Asian Cup", region: "Asia" },
  { id: "caf", conf: "CAF", cup: "WAFCON", region: "Africa" },
  { id: "ofc", conf: "OFC", cup: "Nations Cup", region: "Oceania" },
];

function buildConfederations(panel: HTMLElement): HTMLElement {
  const sec = document.createElement("section");
  sec.className = "map-confed";
  sec.setAttribute("aria-labelledby", "map-confed-title");
  const h = document.createElement("h3");
  h.id = "map-confed-title";
  h.className = "map-confed-title";
  h.textContent = "Continental Champions";
  const hint = document.createElement("p");
  hint.className = "fine map-confed-hint";
  hint.textContent = "Choose a confederation to see every championship winner and the goalkeeper in net.";
  const grid = document.createElement("div");
  grid.className = "map-confed-grid";
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Confederations");
  const out = document.createElement("div");
  out.className = "map-confed-out";
  out.setAttribute("aria-live", "polite");
  const buttons: HTMLButtonElement[] = [];
  const byId = new Map(TOURNAMENTS.map((t) => [t.id, t]));

  const clear = () => {
    buttons.forEach((b) => {
      b.classList.remove("is-active");
      b.setAttribute("aria-pressed", "false");
    });
    out.textContent = "";
    hint.hidden = false;
  };
  resetConfederations = clear;

  const show = (c: (typeof CONFEDERATIONS)[number], btn: HTMLButtonElement) => {
    const t = byId.get(c.id);
    if (!t) return;
    clear();
    btn.classList.add("is-active");
    btn.setAttribute("aria-pressed", "true");
    hint.hidden = true;
    const head = document.createElement("div");
    head.className = "map-confed-head";
    const name = document.createElement("h4");
    name.textContent = t.name.replace(/\s*\(.*\)\s*$/, "");
    const ys = t.entries.map((e) => e.year);
    const meta = document.createElement("p");
    meta.className = "map-confed-meta";
    meta.textContent = c.region + " · " + Math.min(...ys) + "–" + Math.max(...ys) + " · " + t.entries.length + " editions";
    head.append(name, meta);
    const table = document.createElement("table");
    table.className = "champ-table map-confed-table";
    table.innerHTML = "<thead><tr><th>Year</th><th>Champion</th><th>Goalkeeper</th></tr></thead>";
    const tb = document.createElement("tbody");
    // Stable sort, newest first (same ordering as the Champions overlay).
    const rows = t.entries.map((e, i) => ({ e, i })).sort((a, b) => b.e.year - a.e.year || a.i - b.i).map((x) => x.e);
    for (const e of rows as ChampEntry[]) {
      const tr = document.createElement("tr");
      const td = (text: string, cls: string) => {
        const cell = document.createElement("td");
        cell.textContent = text;
        cell.className = cls;
        tr.append(cell);
        return cell;
      };
      td(String(e.year), "champ-year");
      const team = td(e.winner, "champ-team");
      if (e.finalNote) team.title = e.finalNote;
      const gk = td("", "champ-gk");
      const y = e.inHall ? inducteeYear(e.goalkeeper) : undefined;
      if (y) {
        const link = document.createElement("button");
        link.type = "button";
        link.className = "champ-gk-link";
        link.textContent = e.goalkeeper;
        link.addEventListener("click", () => openKeeper(y));
        gk.append(link);
      } else gk.append(document.createTextNode(e.goalkeeper));
      if (e.goalkeeper === "Unrecorded") gk.classList.add("is-unrecorded");
      tb.append(tr);
    }
    table.append(tb);
    out.append(head, table);
    // Keep the country panel's pick highlight from implying the table is about that country.
  };

  for (const c of CONFEDERATIONS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "map-confed-btn";
    b.dataset.conf = c.id;
    b.setAttribute("aria-pressed", "false");
    const a = document.createElement("b");
    a.textContent = c.conf;
    const small = document.createElement("span");
    small.textContent = c.cup;
    b.append(a, small);
    b.addEventListener("click", () => {
      if (b.classList.contains("is-active")) {
        clear();
        return;
      }
      show(c, b);
    });
    buttons.push(b);
    grid.append(b);
  }
  sec.append(h, hint, grid, out);
  void panel;
  return sec;
}
