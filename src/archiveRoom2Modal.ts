/**
 * Archive Room 2 ("Where They're From") — Interactive Encyclopedia Hometown Map Modal.
 * Pure SVG + d3-geo offline vector map (zero extra WebGL context, zero external CDN/tiles).
 * Registered in src/backOut.ts (.r2-modal-overlay / [data-close]) so Esc closes without
 * leaving fullscreen.
 */
import { geoAlbersUsa, geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import usAtlas from "us-atlas/states-10m.json";
import { ROOM2_ALL_STATES } from "./archiveRoom2StateMaps";
import {
  ARCHIVE_ROOM2_KEEPERS,
  ARCHIVE_ROOM2_PLACES,
  ROOM2_PALETTE,
  ROOM2_PLACE_BY_KEY,
  ROOM2_RESEARCH_PLAQUE,
  ROOM2_STATS,
  type Room2Keeper,
  type Room2Place,
  type Room2RegionFilter,
} from "./archiveRoom2Data";

const worldTopo = world as unknown as Topology;
const worldCountries = feature(worldTopo, worldTopo.objects.countries as GeometryCollection);
const usTopo = usAtlas as unknown as Topology;
const usStates = feature(usTopo, usTopo.objects.states as GeometryCollection);

const SVG_NS = "http://www.w3.org/2000/svg";
const MAP_W = 880;
const MAP_H = 520;

type MapViewMode = "us" | "world";
type ModalTab = "map" | "nonpin" | "unmapped";

export interface Room2MapOpenOptions {
  state?: string;
  region?: Room2RegionFilter;
  placeKey?: string;
  tab?: ModalTab;
}

const US_PROJ = geoAlbersUsa().fitExtent(
  [[18, 18], [MAP_W - 18, MAP_H - 18]],
  usStates as unknown as GeoPermissibleObjects,
);
const WORLD_PROJ = geoNaturalEarth1().fitExtent(
  [[14, 18], [MAP_W - 14, MAP_H - 18]],
  worldCountries as unknown as GeoPermissibleObjects,
);
const US_PATH_GEN = geoPath(US_PROJ);
const WORLD_PATH_GEN = geoPath(WORLD_PROJ);

const KEEPERS_BY_PLACE = new Map<string, Room2Keeper[]>();
for (const k of ARCHIVE_ROOM2_KEEPERS) {
  for (const pk of k.placeKeys) {
    let arr = KEEPERS_BY_PLACE.get(pk);
    if (!arr) {
      arr = [];
      KEEPERS_BY_PLACE.set(pk, arr);
    }
    arr.push(k);
  }
}

const NON_PIN_ENTRIES: Array<{ keeper: Room2Keeper; place: Room2Place }> = [];
for (const k of ARCHIVE_ROOM2_KEEPERS) {
  for (const pk of k.placeKeys) {
    const p = ROOM2_PLACE_BY_KEY.get(pk);
    if (p && !p.pinRecommended) NON_PIN_ENTRIES.push({ keeper: k, place: p });
  }
}

const UNMAPPED_KEEPERS = ARCHIVE_ROOM2_KEEPERS.filter((k) => k.placeKeys.length === 0);

const ALL_STATES_COUNTRIES = Array.from(
  new Set([...ARCHIVE_ROOM2_PLACES.map((p) => p.stateOrRegion || p.place).filter(Boolean), ...ROOM2_ALL_STATES]),
).sort((a, b) => a.localeCompare(b));

let overlayEl: HTMLDivElement | null = null;
let styleInjected = false;

let viewMode: MapViewMode = "us";
let activeTab: ModalTab = "map";
let regionFilter: Room2RegionFilter = "all";
let stateFilter = "";
let searchQuery = "";
let selectedPlaceKey: string | null = null;
let selectedKeeperRank: number | null = null;

let zoom = 1;
let panX = 0;
let panY = 0;
let dragging = false;
let dragStartX = 0;
let dragStartY = 0;
let panStartX = 0;
let panStartY = 0;
let windowListenersBound = false;

function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function matchesRegion(p: Room2Place, filter: Room2RegionFilter): boolean {
  if (filter === "all") return true;
  if (filter === "east_south" || filter === "midwest_west") return p.atlasPanel === filter;
  return p.censusRegion === filter;
}

function injectStyles(): void {
  if (styleInjected) return;
  styleInjected = true;
  const P = ROOM2_PALETTE;
  const style = document.createElement("style");
  style.textContent = [
    ".r2-modal-overlay{position:fixed;inset:0;z-index:420;display:none;align-items:center;justify-content:center;background:rgba(34,28,22,0.72);backdrop-filter:blur(4px);font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;color:" + P.ink + ";}",
    ".r2-modal-overlay.open{display:flex;}",
    ".r2-modal-card{width:min(1240px,95vw);height:min(820px,92vh);background:#f8f4ec;border:2px solid " + P.brushedBrass + ";border-radius:10px;box-shadow:0 24px 64px rgba(0,0,0,0.42);display:flex;flex-direction:column;overflow:hidden;}",
    ".r2-header{background:" + P.sagePatina + ";color:#f8f4ec;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:2px solid " + P.brushedBrass + ";}",
    ".r2-header-title{font-size:18px;font-weight:700;letter-spacing:0.06em;}",
    ".r2-header-sub{font-size:12px;color:#e0d6be;margin-top:2px;}",
    ".r2-close-btn{background:rgba(255,255,255,0.14);color:#faf6ed;border:1px solid rgba(255,255,255,0.35);border-radius:6px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;}",
    ".r2-close-btn:hover{background:rgba(255,255,255,0.26);}",
    ".r2-toolbar{padding:10px 16px;background:#efe8dc;border-bottom:1px solid #d5cab6;display:flex;flex-wrap:wrap;align-items:center;gap:8px;}",
    ".r2-tabs{display:flex;gap:6px;margin-right:8px;}",
    ".r2-tab,.r2-pill,.r2-btn{border:1px solid #bfb29a;background:#faf6ee;color:" + P.ink + ";border-radius:6px;padding:5px 10px;font-size:12px;font-weight:600;cursor:pointer;}",
    ".r2-tab.active,.r2-pill.active{background:" + P.sagePatina + ";color:#faf6ee;border-color:" + P.sagePatinaDark + ";}",
    ".r2-search,.r2-select{border:1px solid #bfb29a;background:#fffdf9;color:" + P.ink + ";border-radius:6px;padding:5px 10px;font-size:12px;font-family:inherit;}",
    ".r2-search{width:210px;}",
    ".r2-filters-row{padding:7px 16px;background:#f4eee2;border-bottom:1px solid #ddd3c1;display:flex;flex-wrap:wrap;align-items:center;gap:6px;}",
    ".r2-body{flex:1;min-height:0;display:flex;overflow:hidden;}",
    ".r2-map-pane{flex:1 1 64%;position:relative;background:#f1eadb;overflow:hidden;user-select:none;}",
    ".r2-map-svg{width:100%;height:100%;display:block;cursor:grab;}",
    ".r2-map-svg.dragging{cursor:grabbing;}",
    ".r2-map-controls{position:absolute;top:12px;left:12px;display:flex;gap:6px;z-index:5;}",
    ".r2-zoom-controls{position:absolute;bottom:14px;left:14px;display:flex;gap:5px;z-index:5;}",
    ".r2-map-legend{position:absolute;bottom:14px;right:14px;background:rgba(248,244,236,0.94);border:1px solid #cfc3ad;border-radius:6px;padding:6px 10px;font-size:11px;color:" + P.inkMuted + ";pointer-events:none;}",
    ".r2-tooltip{position:absolute;pointer-events:none;background:rgba(43,39,35,0.94);color:#faf6ee;padding:6px 10px;border-radius:6px;font-size:12px;border:1px solid " + P.brushedBrass + ";display:none;z-index:10;max-width:240px;}",
    ".r2-side-pane{flex:0 0 360px;border-left:1px solid #d5cab6;background:#faf6ee;display:flex;flex-direction:column;min-height:0;}",
    ".r2-side-head{padding:12px 14px;border-bottom:1px solid #e1d7c6;background:#f3ede0;}",
    ".r2-side-list{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px;}",
    ".r2-keeper-card{background:#fffdf8;border:1px solid #dfd5c3;border-radius:7px;padding:9px 11px;cursor:pointer;}",
    ".r2-keeper-card:hover,.r2-keeper-card.selected{border-color:" + P.sagePatina + ";background:#f5f9f7;}",
    ".r2-keeper-name{font-weight:700;font-size:13px;color:" + P.ink + ";}",
    ".r2-keeper-meta{font-size:11px;color:" + P.inkMuted + ";margin-top:2px;}",
    ".r2-badges{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px;}",
    ".r2-badge{font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background:#e9e1d1;color:" + P.ink + ";}",
    ".r2-badge.hof{background:#b39a62;color:#fffdf8;}",
    ".r2-badge.top100{background:#4d665c;color:#fffdf8;}",
    ".r2-badge.multi{background:#6b4e36;color:#fffdf8;}",
    ".r2-place-chip{display:inline-block;margin:4px 4px 0 0;padding:2px 7px;font-size:11px;border-radius:999px;border:1px solid #c5b89f;background:#f6f1e6;color:" + P.sagePatinaDark + ";cursor:pointer;}",
    ".r2-place-chip:hover{background:#e6dfd0;}",
    ".r2-full-list-pane{flex:1;overflow-y:auto;padding:16px 20px;}",
    ".r2-note-banner{background:#f2ece0;border-left:4px solid " + P.sagePatina + ";border-radius:6px;padding:10px 14px;margin-bottom:14px;font-size:12.5px;line-height:1.45;}",
    ".r2-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;}",
    ".r2-footer{padding:7px 16px;background:#ece4d5;border-top:1px solid #d5cab6;font-size:11.5px;color:" + P.inkMuted + ";display:flex;justify-content:space-between;align-items:center;}",
  ].join("\n");
  document.head.appendChild(style);
}

function resetView(): void {
  zoom = 1;
  panX = 0;
  panY = 0;
}

function render(): void {
  if (!overlayEl) return;
  const q = searchQuery.trim().toLowerCase();

  overlayEl.querySelectorAll<HTMLButtonElement>("[data-r2-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.r2Tab === activeTab);
  });
  overlayEl.querySelectorAll<HTMLButtonElement>("[data-r2-region]").forEach((b) => {
    b.classList.toggle("active", b.dataset.r2Region === regionFilter);
  });
  const filtersRow = overlayEl.querySelector<HTMLElement>("[data-r2-filters]");
  if (filtersRow) filtersRow.style.display = activeTab === "map" ? "flex" : "none";

  const bodyEl = overlayEl.querySelector<HTMLElement>("[data-r2-body]");
  if (!bodyEl) return;

  if (activeTab === "nonpin") {
    const filtered = NON_PIN_ENTRIES.filter(({ keeper, place }) => {
      if (!q) return true;
      return keeper.name.toLowerCase().includes(q) || place.place.toLowerCase().includes(q) || (place.stateOrRegion ?? "").toLowerCase().includes(q);
    });
    bodyEl.innerHTML =
      '<div class="r2-full-list-pane">' +
      '<div class="r2-note-banner"><strong>Region &amp; Country-Only Entries (' + ROOM2_STATS.nonPinEntries + ' entries across 6 keepers)</strong><br/>' +
      'These encyclopedia entries list only a state, county, or country without a specific city. Rather than dropping an inaccurate city dot on the map, they are listed honestly here. Updates will be added as research continues.</div>' +
      '<div class="r2-grid">' +
      filtered.map(({ keeper, place }) => {
        const meta = (keeper.birthDate ? "b. " + escHtml(keeper.birthDate) : "") +
          (keeper.caps ? " · " + escHtml(keeper.caps) + " caps" + (keeper.capYears ? " (" + escHtml(keeper.capYears) + ")" : "") : "");
        return '<div class="r2-keeper-card">' +
          '<div class="r2-keeper-name">#' + keeper.rank + ' ' + escHtml(keeper.name) + '</div>' +
          '<div class="r2-keeper-meta">' + escHtml(place.place) + ' · <strong>' + place.precision.toUpperCase() + ' ONLY</strong></div>' +
          '<div class="r2-keeper-meta">' + meta + '</div>' +
          '<div class="r2-badges">' +
          (keeper.hof ? '<span class="r2-badge hof">HOF</span>' : '') +
          (keeper.inTop100 ? '<span class="r2-badge top100">Top 100</span>' : '') +
          (keeper.placeKeys.length > 1 ? '<span class="r2-badge multi">' + keeper.placeKeys.length + ' Hometowns</span>' : '') +
          '<span class="r2-badge">No Exact City Pin</span></div></div>';
      }).join("") +
      '</div></div>';
    return;
  }

  if (activeTab === "unmapped") {
    const filtered = UNMAPPED_KEEPERS.filter((k) => !q || k.name.toLowerCase().includes(q) || String(k.rank).includes(q));
    bodyEl.innerHTML =
      '<div class="r2-full-list-pane">' +
      '<div class="r2-note-banner"><strong>' + escHtml(ROOM2_RESEARCH_PLAQUE.headline) + '</strong><br/>' +
      'These ' + ROOM2_STATS.unmappedKeepers + ' Encyclopedia goalkeepers do not yet have a verified hometown recorded. New hometowns will be added to the map as archive research continues.</div>' +
      '<div style="font-size:12px;color:' + ROOM2_PALETTE.inkMuted + ';margin-bottom:10px;">Showing ' + filtered.length + ' of ' + UNMAPPED_KEEPERS.length + ' keepers awaiting hometown research</div>' +
      '<div class="r2-grid">' +
      filtered.map((k) => {
        const meta = (k.birthDate ? "b. " + escHtml(k.birthDate) : "Birth year unlisted") +
          (k.caps ? " · " + escHtml(k.caps) + " caps" + (k.capYears ? " (" + escHtml(k.capYears) + ")" : "") : "");
        return '<div class="r2-keeper-card">' +
          '<div class="r2-keeper-name">#' + k.rank + ' ' + escHtml(k.name) + '</div>' +
          '<div class="r2-keeper-meta">' + meta + '</div>' +
          '<div class="r2-badges">' +
          (k.hof ? '<span class="r2-badge hof">HOF</span>' : '') +
          (k.inTop100 ? '<span class="r2-badge top100">Top 100</span>' : '') +
          '<span class="r2-badge">Hometown Pending</span></div></div>';
      }).join("") +
      '</div></div>';
    return;
  }

  const matchingPlaces: Array<{ place: Room2Place; keepers: Room2Keeper[] }> = [];
  for (const p of ARCHIVE_ROOM2_PLACES) {
    if (!p.pinRecommended) continue;
    if (!matchesRegion(p, regionFilter)) continue;
    if (stateFilter && (p.stateOrRegion || p.place) !== stateFilter) continue;
    const ks = KEEPERS_BY_PLACE.get(p.key) ?? [];
    if (q) {
      const placeHit = p.place.toLowerCase().includes(q) || (p.stateOrRegion ?? "").toLowerCase().includes(q);
      const filteredKs = placeHit ? ks : ks.filter((k) => k.name.toLowerCase().includes(q));
      if (filteredKs.length === 0) continue;
      matchingPlaces.push({ place: p, keepers: filteredKs });
    } else if (ks.length > 0) {
      matchingPlaces.push({ place: p, keepers: ks });
    }
  }

  const uniqueKeeperRanks = new Set<number>();
  for (const mp of matchingPlaces) {
    for (const k of mp.keepers) uniqueKeeperRanks.add(k.rank);
  }

  bodyEl.innerHTML =
    '<div class="r2-map-pane" data-r2-map-pane>' +
    '<div class="r2-map-controls">' +
    '<button class="r2-pill ' + (viewMode === "us" ? "active" : "") + '" data-r2-view="us">U.S. Map</button>' +
    '<button class="r2-pill ' + (viewMode === "world" ? "active" : "") + '" data-r2-view="world">World Map</button>' +
    '</div>' +
    '<div class="r2-zoom-controls">' +
    '<button class="r2-btn" data-r2-zoom="in">+</button>' +
    '<button class="r2-btn" data-r2-zoom="out">−</button>' +
    '<button class="r2-btn" data-r2-zoom="reset">Reset</button>' +
    '</div>' +
    '<div class="r2-map-legend"><strong>' + matchingPlaces.length + '</strong> cities · <strong>' + uniqueKeeperRanks.size + '</strong> keepers · Drag to pan, scroll to zoom</div>' +
    '<div class="r2-tooltip" data-r2-tooltip></div>' +
    '<svg class="r2-map-svg" viewBox="0 0 ' + MAP_W + ' ' + MAP_H + '" data-r2-svg></svg>' +
    '</div>' +
    '<div class="r2-side-pane"><div class="r2-side-head" data-r2-side-head></div><div class="r2-side-list" data-r2-side-list></div></div>';

  renderSvgMap(matchingPlaces);
  renderSidePanel(matchingPlaces);
  bindMapInteractions();
}

function renderSvgMap(matchingPlaces: Array<{ place: Room2Place; keepers: Room2Keeper[] }>): void {
  if (!overlayEl) return;
  const svg = overlayEl.querySelector<SVGSVGElement>("[data-r2-svg]");
  const tooltip = overlayEl.querySelector<HTMLDivElement>("[data-r2-tooltip]");
  const pane = overlayEl.querySelector<HTMLDivElement>("[data-r2-map-pane]");
  if (!svg) return;

  svg.innerHTML = "";
  const gRoot = document.createElementNS(SVG_NS, "g");
  gRoot.setAttribute("data-r2-viewport", "1");
  gRoot.setAttribute("transform", "translate(" + panX.toFixed(1) + "," + panY.toFixed(1) + ") scale(" + zoom.toFixed(3) + ")");
  svg.appendChild(gRoot);

  const grat = document.createElementNS(SVG_NS, "g");
  grat.setAttribute("stroke", "rgba(155, 140, 114, 0.22)");
  grat.setAttribute("stroke-width", String(1 / zoom));
  for (let x = 80; x < MAP_W; x += 80) {
    const ln = document.createElementNS(SVG_NS, "line");
    ln.setAttribute("x1", String(x)); ln.setAttribute("y1", "0");
    ln.setAttribute("x2", String(x)); ln.setAttribute("y2", String(MAP_H));
    grat.appendChild(ln);
  }
  for (let y = 65; y < MAP_H; y += 65) {
    const ln = document.createElementNS(SVG_NS, "line");
    ln.setAttribute("x1", "0"); ln.setAttribute("y1", String(y));
    ln.setAttribute("x2", String(MAP_W)); ln.setAttribute("y2", String(y));
    grat.appendChild(ln);
  }
  gRoot.appendChild(grat);

  const gBase = document.createElementNS(SVG_NS, "g");
  const feats = viewMode === "us" ? usStates.features : worldCountries.features;
  const pathGen = viewMode === "us" ? US_PATH_GEN : WORLD_PATH_GEN;
  for (const f of feats) {
    const d = pathGen(f as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const pEl = document.createElementNS(SVG_NS, "path");
    pEl.setAttribute("d", d);
    const selectedState = viewMode === "us" && !!stateFilter &&
      String((f.properties as { name?: string } | null)?.name ?? "") === stateFilter;
    pEl.setAttribute("fill", selectedState ? "#c9b88f" : "#e2d8c4");
    pEl.setAttribute("stroke", selectedState ? ROOM2_PALETTE.walnutDark : "#a99b82");
    pEl.setAttribute("stroke-width", String(0.9 / zoom));
    gBase.appendChild(pEl);
  }
  gRoot.appendChild(gBase);

  const proj = viewMode === "us" ? US_PROJ : WORLD_PROJ;
  const sorted = [...matchingPlaces].sort((a, b) => a.keepers.length - b.keepers.length);
  const gPins = document.createElementNS(SVG_NS, "g");

  for (const item of sorted) {
    const pt = proj([item.place.lng, item.place.lat]);
    if (!pt) continue;
    const count = item.keepers.length;
    const isSel = selectedPlaceKey === item.place.key;
    const baseR = Math.min(14, 4.4 + Math.sqrt(count) * 2.2) / Math.pow(zoom, 0.45);

    const gPin = document.createElementNS(SVG_NS, "g");
    gPin.style.cursor = "pointer";

    const halo = document.createElementNS(SVG_NS, "circle");
    halo.setAttribute("cx", pt[0].toFixed(2));
    halo.setAttribute("cy", pt[1].toFixed(2));
    halo.setAttribute("r", (baseR + (isSel ? 5 : 2.5) / Math.pow(zoom, 0.45)).toFixed(2));
    halo.setAttribute("fill", isSel ? "rgba(179,154,98,0.55)" : "rgba(179,154,98,0.28)");
    gPin.appendChild(halo);

    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", pt[0].toFixed(2));
    dot.setAttribute("cy", pt[1].toFixed(2));
    dot.setAttribute("r", baseR.toFixed(2));
    dot.setAttribute("fill", isSel ? "#9f7730" : count >= 4 ? ROOM2_PALETTE.walnut : ROOM2_PALETTE.sagePatina);
    dot.setAttribute("stroke", "#faf6ed");
    dot.setAttribute("stroke-width", (1.4 / Math.pow(zoom, 0.45)).toFixed(2));
    gPin.appendChild(dot);

    if (count >= 2) {
      const lbl = document.createElementNS(SVG_NS, "text");
      lbl.setAttribute("x", pt[0].toFixed(2));
      lbl.setAttribute("y", (pt[1] + 0.5).toFixed(2));
      lbl.setAttribute("text-anchor", "middle");
      lbl.setAttribute("dominant-baseline", "central");
      lbl.setAttribute("fill", "#faf6ed");
      lbl.setAttribute("font-weight", "700");
      lbl.setAttribute("font-size", Math.max(8.5, baseR * 0.95).toFixed(1));
      lbl.textContent = String(count);
      gPin.appendChild(lbl);
    }

    gPin.addEventListener("mouseenter", (ev) => {
      if (!tooltip || !pane) return;
      const rect = pane.getBoundingClientRect();
      tooltip.style.display = "block";
      tooltip.style.left = Math.min(rect.width - 210, ev.clientX - rect.left + 12) + "px";
      tooltip.style.top = Math.max(8, ev.clientY - rect.top - 36) + "px";
      tooltip.innerHTML = "<strong>" + escHtml(item.place.place) + "</strong><br/>" + count + " keeper" + (count === 1 ? "" : "s") + " — click to inspect";
    });
    gPin.addEventListener("mouseleave", () => {
      if (tooltip) tooltip.style.display = "none";
    });
    gPin.addEventListener("click", (ev) => {
      ev.stopPropagation();
      selectedPlaceKey = item.place.key;
      selectedKeeperRank = null;
      render();
    });
    gPins.appendChild(gPin);
  }
  gRoot.appendChild(gPins);
}

function renderKeeperCard(k: Room2Keeper): string {
  const isSel = selectedKeeperRank === k.rank;
  const chips = k.placeKeys.map((pk) => {
    const p = ROOM2_PLACE_BY_KEY.get(pk);
    if (!p) return "";
    const label = p.pinRecommended ? p.place : p.place + " (" + p.precision + ")";
    return '<span class="r2-place-chip" data-r2-jump-place="' + escHtml(pk) + '">' + escHtml(label) + '</span>';
  }).join("");
  const meta = (k.birthDate ? "b. " + escHtml(k.birthDate) : "") +
    (k.caps ? " · " + escHtml(k.caps) + " caps" + (k.capYears ? " (" + escHtml(k.capYears) + ")" : "") : "");
  return '<div class="r2-keeper-card ' + (isSel ? "selected" : "") + '" data-r2-keeper="' + k.rank + '">' +
    '<div class="r2-keeper-name">#' + k.rank + ' ' + escHtml(k.name) + '</div>' +
    '<div class="r2-keeper-meta">' + meta + '</div>' +
    '<div class="r2-badges">' +
    (k.hof ? '<span class="r2-badge hof">HOF</span>' : '') +
    (k.inTop100 ? '<span class="r2-badge top100">Top 100</span>' : '') +
    (k.placeKeys.length > 1 ? '<span class="r2-badge multi">' + k.placeKeys.length + ' Hometowns</span>' : '') +
    '</div><div>' + chips + '</div></div>';
}

function renderSidePanel(matchingPlaces: Array<{ place: Room2Place; keepers: Room2Keeper[] }>): void {
  if (!overlayEl) return;
  const head = overlayEl.querySelector<HTMLDivElement>("[data-r2-side-head]");
  const list = overlayEl.querySelector<HTMLDivElement>("[data-r2-side-list]");
  if (!head || !list) return;

  if (selectedPlaceKey) {
    const place = ROOM2_PLACE_BY_KEY.get(selectedPlaceKey);
    const ks = KEEPERS_BY_PLACE.get(selectedPlaceKey) ?? [];
    if (place) {
      head.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div>' +
        '<div style="font-weight:700;font-size:14px;">' + escHtml(place.place) + '</div>' +
        '<div style="font-size:11.5px;color:' + ROOM2_PALETTE.inkMuted + ';">' + ks.length + ' goalkeeper' + (ks.length === 1 ? '' : 's') + ' · ' + place.lat.toFixed(2) + '°, ' + place.lng.toFixed(2) + '°</div>' +
        '</div><button class="r2-btn" data-r2-clear-city>All Cities</button></div>';
      list.innerHTML = ks.map(renderKeeperCard).join("");
      bindSideInteractions();
      return;
    }
  }

  const topCities = [...matchingPlaces].sort((a, b) => b.keepers.length - a.keepers.length || a.place.place.localeCompare(b.place.place));
  head.innerHTML = '<div style="font-weight:700;font-size:13.5px;">' + escHtml(stateFilter ? stateFilter + ' — Cities' : 'Top Cities in Current Filter') + '</div>' +
    '<div style="font-size:11.5px;color:' + ROOM2_PALETTE.inkMuted + ';">Click any pin or city below to list every keeper from that hometown</div>';

  if (topCities.length === 0) {
    list.innerHTML = '<div style="font-size:12.5px;color:' + ROOM2_PALETTE.inkMuted + ';padding:12px;">No mapped cities match this filter. Try clearing the search or switching to World Map.</div>';
    return;
  }

  list.innerHTML = topCities.slice(0, 60).map(({ place, keepers }) => {
    const preview = keepers.slice(0, 3).map((k) => k.name).join(", ") + (keepers.length > 3 ? " +" + (keepers.length - 3) + " more" : "");
    return '<div class="r2-keeper-card" data-r2-select-city="' + escHtml(place.key) + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div class="r2-keeper-name">' + escHtml(place.place) + '</div><span class="r2-badge top100">' + keepers.length + '</span></div>' +
      '<div class="r2-keeper-meta">' + escHtml(preview) + '</div></div>';
  }).join("");
  bindSideInteractions();
}

function bindSideInteractions(): void {
  if (!overlayEl) return;
  overlayEl.querySelector("[data-r2-clear-city]")?.addEventListener("click", () => {
    selectedPlaceKey = null;
    render();
  });
  overlayEl.querySelectorAll<HTMLElement>("[data-r2-select-city]").forEach((el) => {
    el.addEventListener("click", () => {
      selectedPlaceKey = el.dataset.r2SelectCity ?? null;
      render();
    });
  });
  overlayEl.querySelectorAll<HTMLElement>("[data-r2-jump-place]").forEach((el) => {
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const pk = el.dataset.r2JumpPlace;
      if (!pk) return;
      const p = ROOM2_PLACE_BY_KEY.get(pk);
      if (!p) return;
      if (!p.pinRecommended) {
        activeTab = "nonpin";
        searchQuery = p.place;
        const sInput = overlayEl?.querySelector<HTMLInputElement>("[data-r2-search]");
        if (sInput) sInput.value = searchQuery;
        render();
        return;
      }
      activeTab = "map";
      regionFilter = "all";
      stateFilter = "";
      viewMode = p.censusRegion === "international" ? "world" : "us";
      selectedPlaceKey = pk;
      render();
    });
  });
  overlayEl.querySelectorAll<HTMLElement>("[data-r2-keeper]").forEach((el) => {
    el.addEventListener("click", () => {
      selectedKeeperRank = Number(el.dataset.r2Keeper);
      render();
    });
  });
}

function bindMapInteractions(): void {
  if (!overlayEl) return;
  overlayEl.querySelectorAll<HTMLButtonElement>("[data-r2-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewMode = btn.dataset.r2View === "world" ? "world" : "us";
      resetView();
      render();
    });
  });
  overlayEl.querySelectorAll<HTMLButtonElement>("[data-r2-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.r2Zoom;
      if (action === "in") zoom = Math.min(6, zoom * 1.35);
      else if (action === "out") zoom = Math.max(1, zoom / 1.35);
      else resetView();
      if (zoom === 1) { panX = 0; panY = 0; }
      render();
    });
  });

  const svg = overlayEl.querySelector<SVGSVGElement>("[data-r2-svg]");
  if (!svg) return;
  svg.style.touchAction = "none";

  // Client px -> SVG viewBox units, honouring preserveAspectRatio letterboxing.
  const toSvg = (clientX: number, clientY: number): { x: number; y: number } => {
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const pt = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: pt.x, y: pt.y };
  };
  const applyVp = () => {
    const vp = svg.querySelector<SVGGElement>("[data-r2-viewport]");
    if (vp) vp.setAttribute("transform", "translate(" + panX.toFixed(2) + "," + panY.toFixed(2) + ") scale(" + zoom.toFixed(4) + ")");
    svg.dataset.zoom = zoom.toFixed(3);
  };
  // Zoom to `next`, keeping the map point under client (cx, cy) pinned under it.
  const zoomAt = (next: number, cx: number, cy: number) => {
    next = Math.max(1, Math.min(6, next));
    const p = toSvg(cx, cy);
    const ux = (p.x - panX) / zoom;
    const uy = (p.y - panY) / zoom;
    zoom = next;
    if (zoom <= 1.0001) {
      zoom = 1;
      panX = 0;
      panY = 0;
    } else {
      panX = p.x - ux * zoom;
      panY = p.y - uy * zoom;
    }
    applyVp();
  };
  const centerClient = (): [number, number] => {
    const r = svg.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };

  let lastGesture = 0;
  svg.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    if (performance.now() - lastGesture < 250) return;
    let dy = ev.deltaY;
    if (ev.deltaMode === 1) dy *= 16;
    else if (ev.deltaMode === 2) dy *= svg.clientHeight;
    // Gentle, damped exponential step (trackpad pinch sends many small ctrl+wheel events).
    const step = Math.exp(-Math.max(-35, Math.min(35, dy)) * 0.004);
    zoomAt(zoom * step, ev.clientX, ev.clientY);
  }, { passive: false });

  // Safari trackpad pinch.
  type GestureLike = Event & { scale?: number; clientX?: number; clientY?: number };
  let gestureBase = 1;
  let gestureAt: [number, number] = [0, 0];
  svg.addEventListener("gesturestart", (ev) => {
    ev.preventDefault();
    const g = ev as GestureLike;
    gestureBase = zoom;
    gestureAt = typeof g.clientX === "number" ? [g.clientX, g.clientY ?? 0] : centerClient();
    lastGesture = performance.now();
  });
  svg.addEventListener("gesturechange", (ev) => {
    ev.preventDefault();
    const g = ev as GestureLike;
    lastGesture = performance.now();
    const at: [number, number] = typeof g.clientX === "number" ? [g.clientX, g.clientY ?? 0] : gestureAt;
    zoomAt(gestureBase * (g.scale ?? 1), at[0], at[1]);
  });
  svg.addEventListener("gestureend", (ev) => ev.preventDefault());

  // Two-finger touch pinch (pointer events), zooming around the moving midpoint.
  const tpts = new Map<number, { x: number; y: number }>();
  let pinchDist = 0;
  let pinchZoom = 1;
  let pinchMid: { x: number; y: number } | null = null;
  let touchPanned = false;
  const tdist = () => {
    const [a, b] = [...tpts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const tmid = () => {
    const [a, b] = [...tpts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  svg.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType !== "touch") return;
    tpts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (tpts.size === 1) touchPanned = false;
    if (tpts.size === 2) {
      dragging = false;
      pinchDist = tdist();
      pinchZoom = zoom;
      pinchMid = tmid();
    }
  });
  svg.addEventListener("pointermove", (ev) => {
    if (ev.pointerType !== "touch" || !tpts.has(ev.pointerId)) return;
    const prev = tpts.get(ev.pointerId)!;
    tpts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (tpts.size >= 2 && pinchDist > 0) {
      const m = tmid();
      // Pan by midpoint travel, then zoom around the new midpoint.
      if (pinchMid) {
        const a = toSvg(pinchMid.x, pinchMid.y);
        const b = toSvg(m.x, m.y);
        panX += b.x - a.x;
        panY += b.y - a.y;
      }
      pinchMid = m;
      zoomAt(pinchZoom * (tdist() / pinchDist), m.x, m.y);
      touchPanned = true;
      return;
    }
    if (tpts.size === 1 && zoom > 1.01) {
      const a = toSvg(prev.x, prev.y);
      const b = toSvg(ev.clientX, ev.clientY);
      if (Math.hypot(ev.clientX - prev.x, ev.clientY - prev.y) > 0) {
        panX += b.x - a.x;
        panY += b.y - a.y;
        applyVp();
      }
    }
  });
  const tEnd = (ev: PointerEvent) => {
    if (ev.pointerType !== "touch") return;
    tpts.delete(ev.pointerId);
    if (tpts.size < 2) pinchDist = 0;
    if (tpts.size === 0) pinchMid = null;
  };
  svg.addEventListener("pointerup", tEnd);
  svg.addEventListener("pointercancel", tEnd);
  svg.addEventListener(
    "click",
    (ev) => {
      if (touchPanned) {
        touchPanned = false;
        ev.stopPropagation();
        ev.preventDefault();
      }
    },
    true,
  );

  svg.addEventListener("mousedown", (ev) => {
    dragging = true;
    dragStartX = ev.clientX;
    dragStartY = ev.clientY;
    panStartX = panX;
    panStartY = panY;
    svg.classList.add("dragging");
  });
  if (!windowListenersBound) {
    windowListenersBound = true;
    window.addEventListener("mousemove", (ev) => {
      if (!dragging || !overlayEl?.classList.contains("open")) return;
      const svgNow = overlayEl?.querySelector<SVGSVGElement>("[data-r2-svg]");
      const m = svgNow?.getScreenCTM();
      const kx = m && m.a ? 1 / m.a : 1;
      const ky = m && m.d ? 1 / m.d : 1;
      panX = panStartX + (ev.clientX - dragStartX) * kx;
      panY = panStartY + (ev.clientY - dragStartY) * ky;
      const vp = overlayEl.querySelector<SVGGElement>("[data-r2-viewport]");
      if (vp) vp.setAttribute("transform", "translate(" + panX.toFixed(1) + "," + panY.toFixed(1) + ") scale(" + zoom.toFixed(3) + ")");
    });
    window.addEventListener("mouseup", () => {
      if (!dragging) return;
      dragging = false;
      overlayEl?.querySelector<SVGSVGElement>("[data-r2-svg]")?.classList.remove("dragging");
    });
  }
}

export function mountArchiveRoom2Modal(): void {
  if (overlayEl) return;
  injectStyles();

  const el = document.createElement("div");
  el.className = "r2-modal-overlay";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "Where They're From — Interactive Encyclopedia Hometown Map");

  el.innerHTML =
    '<div class="r2-modal-card">' +
    '<div class="r2-header"><div>' +
    '<div class="r2-header-title">WHERE THEY\'RE FROM  ·  HOMETOWN ATLAS</div>' +
    '<div class="r2-header-sub">' + escHtml(ROOM2_RESEARCH_PLAQUE.headline) + ' · ' + ROOM2_STATS.multiHometownKeepers + ' multi-hometown keepers</div>' +
    '</div><button class="r2-close-btn" data-close>Close (Esc)</button></div>' +
    '<div class="r2-toolbar"><div class="r2-tabs">' +
    '<button class="r2-tab active" data-r2-tab="map">Map &amp; Cities (' + ROOM2_STATS.cityPlaces + ')</button>' +
    '<button class="r2-tab" data-r2-tab="nonpin">Region / Country Only (' + ROOM2_STATS.nonPinEntries + ')</button>' +
    '<button class="r2-tab" data-r2-tab="unmapped">Awaiting Research (' + ROOM2_STATS.unmappedKeepers + ')</button>' +
    '</div>' +
    '<input type="search" class="r2-search" placeholder="Search keeper or city..." data-r2-search />' +
    '<select class="r2-select" data-r2-state><option value="">All States &amp; Countries</option>' +
    ALL_STATES_COUNTRIES.map((s) => '<option value="' + escHtml(s) + '">' + escHtml(s) + '</option>').join("") +
    '</select></div>' +
    '<div class="r2-filters-row" data-r2-filters>' +
    '<button class="r2-pill active" data-r2-region="all">All Mapped (' + ROOM2_STATS.mappedKeepers + ')</button>' +
    '<button class="r2-pill" data-r2-region="east_south">East &amp; South (' + ROOM2_STATS.byAtlasPanel.east_south.keepers + ')</button>' +
    '<button class="r2-pill" data-r2-region="midwest_west">Midwest &amp; West (' + ROOM2_STATS.byAtlasPanel.midwest_west.keepers + ')</button>' +
    '<button class="r2-pill" data-r2-region="northeast">Northeast (' + ROOM2_STATS.byRegionKeepers.northeast + ')</button>' +
    '<button class="r2-pill" data-r2-region="midwest">Midwest (' + ROOM2_STATS.byRegionKeepers.midwest + ')</button>' +
    '<button class="r2-pill" data-r2-region="south">South (' + ROOM2_STATS.byRegionKeepers.south + ')</button>' +
    '<button class="r2-pill" data-r2-region="west">West (' + ROOM2_STATS.byRegionKeepers.west + ')</button>' +
    '<button class="r2-pill" data-r2-region="international">International (' + ROOM2_STATS.byRegionKeepers.international + ')</button>' +
    '</div>' +
    '<div class="r2-body" data-r2-body></div>' +
    '<div class="r2-footer"><span>Updates will be added as Encyclopedia hometown research continues.</span>' +
    '<span>' + ROOM2_STATS.totalPlaceEntries + ' verified place entries across ' + ROOM2_STATS.uniquePlaces + ' distinct places</span></div></div>';

  el.addEventListener("click", (ev) => { if (ev.target === el) closeArchiveRoom2Map(); });
  el.querySelector("[data-close]")?.addEventListener("click", () => closeArchiveRoom2Map());

  el.querySelectorAll<HTMLButtonElement>("[data-r2-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = (btn.dataset.r2Tab as ModalTab) ?? "map";
      render();
    });
  });

  el.querySelectorAll<HTMLButtonElement>("[data-r2-region]").forEach((btn) => {
    btn.addEventListener("click", () => {
      regionFilter = (btn.dataset.r2Region as Room2RegionFilter) ?? "all";
      stateFilter = "";
      const sel = el.querySelector<HTMLSelectElement>("[data-r2-state]");
      if (sel) sel.value = "";
      selectedPlaceKey = null;
      if (regionFilter === "international") viewMode = "world";
      else if (regionFilter !== "all") viewMode = "us";
      resetView();
      render();
    });
  });

  el.querySelector<HTMLInputElement>("[data-r2-search]")?.addEventListener("input", (ev) => {
    searchQuery = (ev.target as HTMLInputElement).value;
    render();
  });

  el.querySelector<HTMLSelectElement>("[data-r2-state]")?.addEventListener("change", (ev) => {
    stateFilter = (ev.target as HTMLSelectElement).value;
    selectedPlaceKey = null;
    if (stateFilter) {
      const match = ARCHIVE_ROOM2_PLACES.find((p) => (p.stateOrRegion || p.place) === stateFilter);
      if (match) viewMode = match.censusRegion === "international" ? "world" : "us";
    }
    resetView();
    render();
  });

  document.body.appendChild(el);
  overlayEl = el;
}

export function openArchiveRoom2Map(opts: Room2MapOpenOptions = {}): void {
  if (!overlayEl) mountArchiveRoom2Modal();
  if (!overlayEl) return;
  if (document.pointerLockElement) document.exitPointerLock();

  activeTab = opts.tab ?? "map";
  regionFilter = opts.region ?? "all";
  stateFilter = opts.state ?? "";
  searchQuery = "";
  selectedPlaceKey = opts.placeKey ?? null;
  selectedKeeperRank = null;
  viewMode = regionFilter === "international" ? "world" : "us";
  if (selectedPlaceKey) {
    const p = ROOM2_PLACE_BY_KEY.get(selectedPlaceKey);
    if (p) viewMode = p.censusRegion === "international" ? "world" : "us";
  }
  resetView();

  const sInput = overlayEl.querySelector<HTMLInputElement>("[data-r2-search]");
  if (sInput) sInput.value = "";
  const sSel = overlayEl.querySelector<HTMLSelectElement>("[data-r2-state]");
  if (sSel) sSel.value = stateFilter;

  overlayEl.classList.add("open");
  render();
}

export function closeArchiveRoom2Map(): void {
  if (!overlayEl) return;
  overlayEl.classList.remove("open");
}

export function isArchiveRoom2MapOpen(): boolean {
  return overlayEl?.classList.contains("open") ?? false;
}
