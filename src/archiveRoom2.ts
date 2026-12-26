import * as THREE from "three";
import { geoAlbersUsa, geoMercator, geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import usAtlas from "us-atlas/states-10m.json";
import type { ArchiveFrame, ArchiveObstacle } from "./americanArchive";
import {
  ARCHIVE_ROOM2_KEEPERS,
  ARCHIVE_ROOM2_PLACES,
  ROOM2_ATLAS_PANELS,
  ROOM2_BOUNDS,
  ROOM2_EAST_HEADER,
  ROOM2_FLOOR_INLAY,
  ROOM2_INTRO_PLAQUE,
  ROOM2_OCULUS,
  ROOM2_PALETTE,
  ROOM2_PLACE_BY_KEY,
  ROOM2_RESEARCH_PLAQUE,
  ROOM2_STATS,
  type Room2AtlasPanelId,
  type Room2AtlasPanelSpec,
  type Room2Place,
} from "./archiveRoom2Data";
import {
  ROOM2_COUNTRY_FRAME_DEPTH,
  ROOM2_COUNTRY_HEADERS,
  ROOM2_COUNTRY_MAPS,
  type Room2CountryMapSpec,
} from "./archiveRoom2CountryMaps";
import countryDetail from "./data/room2CountryDetail.json";
import countryContext from "./data/room2CountryContext.json";

export interface Room2Spot {
  id: string;
  title: string;
  kind: "table" | "atlas" | "plaque";
  panelId?: Room2AtlasPanelId;
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export interface Room2BuildInput {
  group: THREE.Group;
  toWorld: (u: number, v: number) => { x: number; z: number };
  ef: ArchiveFrame;
  groupYaw: number;
  obstacles: ArchiveObstacle[];
  pickables: THREE.Object3D[];
}

const worldTopo = world as unknown as Topology;
const worldCountries = feature(worldTopo, worldTopo.objects.countries as GeometryCollection);
const usTopo = usAtlas as unknown as Topology;
const usStates = feature(usTopo, usTopo.objects.states as GeometryCollection);

const US_EAST_SOUTH_NAMES = new Set([
  "Connecticut", "Maine", "Massachusetts", "New Hampshire", "New Jersey", "New York",
  "Pennsylvania", "Rhode Island", "Vermont",
  "Alabama", "Arkansas", "Delaware", "District of Columbia", "Florida", "Georgia",
  "Kentucky", "Louisiana", "Maryland", "Mississippi", "North Carolina", "Oklahoma",
  "South Carolina", "Tennessee", "Texas", "Virginia", "West Virginia",
]);

const US_MIDWEST_WEST_NAMES = new Set([
  "Illinois", "Indiana", "Iowa", "Kansas", "Michigan", "Minnesota", "Missouri",
  "Nebraska", "North Dakota", "Ohio", "South Dakota", "Wisconsin",
  "Alaska", "Arizona", "California", "Colorado", "Hawaii", "Idaho", "Montana",
  "Nevada", "New Mexico", "Oregon", "Utah", "Washington", "Wyoming",
]);

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  return [c, g];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Precompute keeper counts per geocoded place key. */
function buildPlaceKeeperCounts(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const k of ARCHIVE_ROOM2_KEEPERS) {
    for (const pk of k.placeKeys) {
      counts.set(pk, (counts.get(pk) ?? 0) + 1);
    }
  }
  return counts;
}

/** Subtle pale travertine floor texture for Room 2. */
function drawTravertineFloorTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = ROOM2_PALETTE.paleTravertine;
  g.fillRect(0, 0, 512, 512);
  // Subtle warm stone veining and fine tile grid
  g.strokeStyle = "rgba(155, 140, 118, 0.16)";
  g.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 512);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(512, i);
    g.stroke();
  }
  for (let y = 8; y < 512; y += 18) {
    g.fillStyle = y % 36 === 0 ? "rgba(255, 252, 245, 0.18)" : "rgba(176, 158, 132, 0.08)";
    g.fillRect(0, y, 512, 4);
  }
  const tex = toTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/** Subtle warm sunlit daylight wash for the recessed plaster oculus dome. */
function drawOculusDomeTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 512);
  const grad = g.createRadialGradient(256, 256, 18, 256, 256, 256);
  grad.addColorStop(0, "#fffdf8");
  grad.addColorStop(0.55, "#faf4e8");
  grad.addColorStop(0.85, "#eee6d6");
  grad.addColorStop(1, "#ddd3bf");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  // Faint concentric plaster cove line
  g.strokeStyle = "rgba(179, 154, 98, 0.35)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(256, 256, 232, 0, Math.PI * 2);
  g.stroke();
  return toTexture(c);
}

/** Sage patina header band above the 3 backlit regional atlas panels on the east wall. */
function drawEastHeaderTexture(): THREE.CanvasTexture {
  const W = 1792;
  const H = 128;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 3;
  g.strokeRect(8, 8, W - 16, H - 16);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f7f3ea";
  g.font = "700 40px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_EAST_HEADER.title, W / 2, 48);

  g.fillStyle = "#dcd1b8";
  g.font = "600 21px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_EAST_HEADER.subtitle, W / 2, 92);
  return toTexture(c);
}

/** Backlit regional atlas panel texture rendered with real d3-geo outlines + real geocoded city dots. */
function drawAtlasPanelTexture(
  panel: Room2AtlasPanelSpec,
  placeCounts: Map<string, number>,
): THREE.CanvasTexture {
  const W = 768;
  const H = 648;
  const [c, g] = makeCanvas(W, H);

  // Warm backlit vellum background
  const bg = g.createRadialGradient(W / 2, H * 0.48, 30, W / 2, H * 0.48, W * 0.65);
  bg.addColorStop(0, "#fdfbf6");
  bg.addColorStop(0.75, "#f5efe3");
  bg.addColorStop(1, "#eae1d0");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Outer brass rule & sage top bar
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 4;
  g.strokeRect(10, 10, W - 20, H - 20);

  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(12, 12, W - 24, 72);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#f8f4ec";
  g.font = "700 27px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(panel.title, 30, 38);

  g.fillStyle = "#d9cdb5";
  g.font = "500 16px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(panel.subtitle, 30, 66);

  // Right-aligned keeper count badge in header
  g.textAlign = "right";
  g.fillStyle = "#f7e7c0";
  g.font = "700 24px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(`${panel.keeperCount} KEEPERS`, W - 30, 48);

  // Map viewport
  const mapX = 28;
  const mapY = 104;
  const mapW = W - 56;
  const mapH = 420;

  g.fillStyle = "#f2ece0";
  g.fillRect(mapX, mapY, mapW, mapH);
  g.strokeStyle = "rgba(179, 154, 98, 0.45)";
  g.lineWidth = 1.5;
  g.strokeRect(mapX, mapY, mapW, mapH);

  // Subtle lat/long graticule lines
  g.strokeStyle = "rgba(140, 125, 100, 0.16)";
  g.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const gx = mapX + (mapW * i) / 6;
    g.beginPath();
    g.moveTo(gx, mapY);
    g.lineTo(gx, mapY + mapH);
    g.stroke();
  }
  for (let i = 1; i < 4; i++) {
    const gy = mapY + (mapH * i) / 4;
    g.beginPath();
    g.moveTo(mapX, gy);
    g.lineTo(mapX + mapW, gy);
    g.stroke();
  }

  g.save();
  g.beginPath();
  g.rect(mapX, mapY, mapW, mapH);
  g.clip();

  const panelPlaces = ARCHIVE_ROOM2_PLACES.filter(
    (p) => p.atlasPanel === panel.id && p.pinRecommended,
  );

  if (panel.id === "international") {
    const proj = geoNaturalEarth1().fitExtent(
      [
        [mapX + 10, mapY + 12],
        [mapX + mapW - 10, mapY + mapH - 12],
      ],
      worldCountries as unknown as GeoPermissibleObjects,
    );
    const path = geoPath(proj, g);
    for (const feat of worldCountries.features) {
      g.beginPath();
      path(feat as unknown as GeoPermissibleObjects);
      g.fillStyle = "#e3d9c5";
      g.fill();
      g.strokeStyle = "#b5a78f";
      g.lineWidth = 0.8;
      g.stroke();
    }
    for (const p of panelPlaces) {
      const pt = proj([p.lng, p.lat]);
      if (!pt) continue;
      const cnt = placeCounts.get(p.key) ?? 1;
      const r = Math.min(11, 4.2 + Math.sqrt(cnt) * 2.1);
      g.beginPath();
      g.arc(pt[0], pt[1], r + 2.2, 0, Math.PI * 2);
      g.fillStyle = "rgba(179, 154, 98, 0.35)";
      g.fill();
      g.beginPath();
      g.arc(pt[0], pt[1], r, 0, Math.PI * 2);
      g.fillStyle = ROOM2_PALETTE.sagePatina;
      g.fill();
      g.strokeStyle = "#faf6ee";
      g.lineWidth = 1.4;
      g.stroke();
    }
  } else {
    const proj = geoAlbersUsa().fitExtent(
      [
        [mapX + 12, mapY + 12],
        [mapX + mapW - 12, mapY + mapH - 12],
      ],
      usStates as unknown as GeoPermissibleObjects,
    );
    const path = geoPath(proj, g);
    const activeSet = panel.id === "east_south" ? US_EAST_SOUTH_NAMES : US_MIDWEST_WEST_NAMES;
    for (const feat of usStates.features) {
      const name = String((feat.properties as { name?: string } | null)?.name ?? "");
      const active = activeSet.has(name);
      g.beginPath();
      path(feat as unknown as GeoPermissibleObjects);
      g.fillStyle = active ? "#dfd5c0" : "#ece6da";
      g.fill();
      g.strokeStyle = active ? "#8c7f69" : "#ccc3b2";
      g.lineWidth = active ? 1.15 : 0.7;
      g.stroke();
    }
    for (const p of panelPlaces) {
      const pt = proj([p.lng, p.lat]);
      if (!pt) continue;
      const cnt = placeCounts.get(p.key) ?? 1;
      const r = Math.min(13, 4.0 + Math.sqrt(cnt) * 2.2);
      g.beginPath();
      g.arc(pt[0], pt[1], r + 2.4, 0, Math.PI * 2);
      g.fillStyle = "rgba(179, 154, 98, 0.35)";
      g.fill();
      g.beginPath();
      g.arc(pt[0], pt[1], r, 0, Math.PI * 2);
      g.fillStyle = cnt >= 4 ? "#6B4E36" : ROOM2_PALETTE.sagePatina;
      g.fill();
      g.strokeStyle = "#faf6ee";
      g.lineWidth = 1.4;
      g.stroke();
    }
  }
  g.restore();

  // Footer summary strip
  g.fillStyle = "#ebe3d3";
  g.fillRect(28, 540, W - 56, 80);
  g.strokeStyle = "rgba(179, 154, 98, 0.5)";
  g.lineWidth = 1.5;
  g.strokeRect(28, 540, W - 56, 80);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = ROOM2_PALETTE.ink;
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(
    `${panel.cityPinCount} Mapped Cities  ·  ${panel.entryCount} Hometown Entries`,
    48,
    568,
  );

  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.font = "600 17px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("Click panel to open interactive atlas filtered to this region  →", 48, 600);

  return toTexture(c);
}

/** Research note plaque mounted below the 3 regional atlas panels. */
function drawResearchPlaqueTexture(): THREE.CanvasTexture {
  const W = 1280;
  const H = 192;
  const [c, g] = makeCanvas(W, H);

  g.fillStyle = "#f9f5ec";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 5;
  g.strokeRect(6, 6, W - 12, H - 12);

  // Left sage accent pill
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(16, 16, 14, H - 32);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.font = "700 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("ARCHIVE RESEARCH COVERAGE NOTE", 52, 46);

  g.fillStyle = ROOM2_PALETTE.ink;
  g.font = "700 32px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_RESEARCH_PLAQUE.headline, 52, 98);

  g.fillStyle = ROOM2_PALETTE.inkMuted;
  g.font = "500 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_RESEARCH_PLAQUE.subline, 52, 148);

  return toTexture(c);
}

/** Intro plaque mounted inside the west doorway pier. */
function drawIntroPlaqueTexture(): THREE.CanvasTexture {
  const W = 640;
  const H = 512;
  const [c, g] = makeCanvas(W, H);

  g.fillStyle = "#f8f4eb";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 5;
  g.strokeRect(8, 8, W - 16, H - 16);

  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(12, 12, W - 24, 90);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#dfd4bc";
  g.font = "700 16px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("ARCHIVE ROOM 2  ·  HOMETOWN ATLAS", 32, 38);

  g.fillStyle = "#faf7f0";
  g.font = "700 30px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("WHERE THEY'RE FROM", 32, 74);

  const lines = [
    "Every goalkeeper in the Everybody Soccer",
    "Encyclopedia has a hometown story — from",
    "St. Louis and Kearny to California and",
    "beyond U.S. borders.",
    "",
    `• ${ROOM2_STATS.mappedKeepers} of ${ROOM2_STATS.totalKeepers} keepers currently mapped`,
    `• ${ROOM2_STATS.cityPlaces} distinct cities (${ROOM2_STATS.cityPinEntries} pin entries)`,
    `• ${ROOM2_STATS.multiHometownKeepers} keepers with multiple hometowns`,
    `• ${ROOM2_STATS.nonPinEntries} region/country-only entries`,
    `• ${ROOM2_STATS.unmappedKeepers} hometowns awaiting research`,
  ];

  g.fillStyle = ROOM2_PALETTE.ink;
  let y = 138;
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln) {
      y += 14;
      continue;
    }
    g.font = i >= 5
      ? "600 20px Montserrat, 'Helvetica Neue', Arial, sans-serif"
      : "500 21px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillStyle = i >= 5 ? ROOM2_PALETTE.sagePatinaDark : ROOM2_PALETTE.ink;
    g.fillText(ln, 32, y);
    y += 30;
  }

  g.fillStyle = ROOM2_PALETTE.brushedBrass;
  g.fillRect(32, H - 58, W - 64, 2);
  g.fillStyle = ROOM2_PALETTE.walnut;
  g.font = "700 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("Click any atlas panel on the east wall to explore", 32, H - 32);

  return toTexture(c);
}


// ===========================================================================
// NON-U.S. COUNTRY WALL MAPS (north & south walls)
// ===========================================================================
type CountryFC = { type: "FeatureCollection"; features: Array<{ type: "Feature"; properties: { name: string }; geometry: unknown }> };
const COUNTRY_DETAIL = countryDetail as unknown as CountryFC;
const COUNTRY_CONTEXT = countryContext as unknown as CountryFC;

/** Drop far-flung overseas parts so metropolitan France / mainland South Africa fill the frame. */
function countryFeatureForDisplay(name: string): GeoPermissibleObjects | null {
  const f = COUNTRY_DETAIL.features.find((x) => x.properties.name === name);
  if (!f) return null;
  const g = f.geometry as { type: string; coordinates: number[][][] | number[][][][] };
  if (g.type !== "MultiPolygon") return f as unknown as GeoPermissibleObjects;
  const polys = g.coordinates as number[][][][];
  const keep = polys.filter((poly) => {
    const ring = poly[0];
    let sx = 0, sy = 0;
    for (const p of ring) { sx += p[0]; sy += p[1]; }
    const cx = sx / ring.length, cy = sy / ring.length;
    if (name === "France") return cx > -6 && cx < 11 && cy > 40 && cy < 52;
    if (name === "South Africa") return cy > -40;
    return true;
  });
  return { type: "Feature", properties: f.properties, geometry: { type: "MultiPolygon", coordinates: keep } } as unknown as GeoPermissibleObjects;
}

function keeperCountFor(entries: Room2CountryMapSpec["entries"]): number {
  return new Set(entries.map((x) => x.keeperRank)).size;
}

function fitFont(g: CanvasRenderingContext2D, text: string, weight: number, startPx: number, maxW: number, family: string): void {
  let px = startPx;
  g.font = weight + " " + px + "px " + family;
  while (px > 12 && g.measureText(text).width > maxW) {
    px -= 1;
    g.font = weight + " " + px + "px " + family;
  }
}

const SANS = "Montserrat, 'Helvetica Neue', Arial, sans-serif";

function drawCountryMapTexture(spec: Room2CountryMapSpec): THREE.CanvasTexture {
  const W = 1200;
  const H = Math.round((W * spec.height) / spec.width);
  const [c, g] = makeCanvas(W, H);
  const wide = spec.width / spec.height > 1.5;

  const bg = g.createRadialGradient(W / 2, H * 0.48, 30, W / 2, H * 0.48, W * 0.62);
  bg.addColorStop(0, "#fdfbf6");
  bg.addColorStop(0.75, "#f5efe3");
  bg.addColorStop(1, "#eae1d0");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 5;
  g.strokeRect(12, 12, W - 24, H - 24);

  // Header
  const headH = 92;
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(15, 15, W - 30, headH);
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.fillStyle = "#f8f4ec";
  fitFont(g, spec.title, 700, 46, W * 0.62, SANS);
  g.fillText(spec.title, 40, spec.subtitle ? 46 : 15 + headH / 2);
  if (spec.subtitle) {
    g.fillStyle = "#d9cdb5";
    g.font = "500 22px " + SANS;
    g.fillText(spec.subtitle, 40, 82);
  }
  const n = keeperCountFor(spec.entries);
  const badge = n + (n === 1 ? " KEEPER" : " KEEPERS");
  g.textAlign = "right";
  g.fillStyle = "#f7e7c0";
  g.font = "700 30px " + SANS;
  g.fillText(badge, W - 40, 15 + headH / 2);

  // Layout: portrait-ish frames stack map over footer; wide frames put the footer beside the map.
  const footLines = spec.entries.length;
  let mapX: number, mapY: number, mapW: number, mapH: number;
  let footX: number, footY: number, footW: number, footH: number;
  if (wide) {
    mapX = 34; mapY = 15 + headH + 18; mapW = Math.round(W * 0.56); mapH = H - mapY - 34;
    footX = mapX + mapW + 22; footY = mapY; footW = W - 34 - footX; footH = mapH;
  } else {
    const fh = 56 + footLines * 44 + (spec.entries.some((x) => x.note) ? 0 : 0);
    mapX = 34; mapY = 15 + headH + 18; mapW = W - 68; mapH = H - mapY - fh - 46;
    footX = 34; footY = mapY + mapH + 14; footW = W - 68; footH = fh;
  }

  g.fillStyle = "#dfe6e4";
  g.fillRect(mapX, mapY, mapW, mapH);
  g.save();
  g.beginPath();
  g.rect(mapX, mapY, mapW, mapH);
  g.clip();

  const target = countryFeatureForDisplay(spec.outline);
  const proj = geoMercator();
  if (target) {
    proj.fitExtent([[mapX + 70, mapY + 56], [mapX + mapW - 70, mapY + mapH - 56]], target);
  }
  const path = geoPath(proj, g);
  // Neighbouring countries as muted context
  for (const f of COUNTRY_CONTEXT.features) {
    if (f.properties.name === spec.outline) continue;
    g.beginPath();
    path(f as unknown as GeoPermissibleObjects);
    g.fillStyle = "#efe7d7";
    g.fill();
    g.strokeStyle = "#bdb097";
    g.lineWidth = 1.2;
    g.stroke();
  }
  const countryOnly = spec.entries.every((x) => {
    const p = x.placeKey ? ROOM2_PLACE_BY_KEY.get(x.placeKey) : undefined;
    if (!x.placeKey) return x.lat === undefined || x.lng === undefined;
    return p ? !p.pinRecommended : false;
  });
  if (target) {
    g.beginPath();
    path(target);
    g.fillStyle = countryOnly ? "#c9a86a" : "#cdbf9f";
    g.fill();
    g.strokeStyle = ROOM2_PALETTE.walnutDark;
    g.lineWidth = 2.6;
    g.stroke();
  }

  // Pins + labels
  type Lab = { x: number; y: number; text: string; lx: number; ly: number; w: number };
  const labs: Lab[] = [];
  g.font = "700 27px " + SANS;
  const placed: Array<{ x: number; y: number }> = [];
  for (const en of spec.entries) {
    let lat = en.lat, lng = en.lng;
    const p = en.placeKey ? ROOM2_PLACE_BY_KEY.get(en.placeKey) : undefined;
    if (p && p.pinRecommended) { lat = p.lat; lng = p.lng; }
    if (lat === undefined || lng === undefined) continue;
    if (p && !p.pinRecommended) continue;
    const pt = proj([lng, lat]);
    if (!pt) continue;
    // Co-located pins (Budapest twice) share one dot
    const dup = placed.some((q) => Math.hypot(q.x - pt[0], q.y - pt[1]) < 3);
    if (!dup) {
      g.beginPath();
      g.arc(pt[0], pt[1], 15, 0, Math.PI * 2);
      g.fillStyle = "rgba(179, 154, 98, 0.38)";
      g.fill();
      g.beginPath();
      g.arc(pt[0], pt[1], 9.5, 0, Math.PI * 2);
      g.fillStyle = ROOM2_PALETTE.sagePatina;
      g.fill();
      g.strokeStyle = "#faf6ee";
      g.lineWidth = 2.4;
      g.stroke();
      placed.push({ x: pt[0], y: pt[1] });
      const text = en.label;
      labs.push({ x: pt[0], y: pt[1], text, lx: pt[0] + 18, ly: pt[1], w: g.measureText(text).width });
    }
  }
  // Simple label placement: prefer right of pin; flip left if off the map; nudge vertically to avoid overlaps.
  g.font = "700 27px " + SANS;
  const boxes: Array<[number, number, number, number]> = [];
  for (const pin of placed) boxes.push([pin.x - 16, pin.y - 16, pin.x + 16, pin.y + 16]);
  const hits = (b: [number, number, number, number]) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  for (const L of labs) {
    const cands: Array<[number, number, CanvasTextAlign]> = [
      [L.x + 18, L.y, "left"],
      [L.x - 18, L.y, "right"],
      [L.x, L.y - 26, "center"],
      [L.x, L.y + 28, "center"],
      [L.x + 16, L.y - 24, "left"],
      [L.x - 16, L.y - 24, "right"],
      [L.x + 16, L.y + 26, "left"],
      [L.x - 16, L.y + 26, "right"],
      [L.x + 18, L.y - 50, "left"],
      [L.x + 18, L.y + 52, "left"],
    ];
    let chosen: [number, number, CanvasTextAlign] | null = null;
    for (const cd of cands) {
      const [cx, cy, al] = cd;
      const x0 = al === "left" ? cx : al === "right" ? cx - L.w : cx - L.w / 2;
      const b: [number, number, number, number] = [x0 - 3, cy - 16, x0 + L.w + 3, cy + 16];
      if (b[0] < mapX + 6 || b[2] > mapX + mapW - 6 || b[1] < mapY + 4 || b[3] > mapY + mapH - 4) continue;
      if (!hits(b)) { chosen = cd; boxes.push(b); break; }
    }
    if (!chosen) {
      // Nothing fit cleanly: keep the label inside the map by flipping it to whichever side has room.
      const rightRoom = mapX + mapW - (L.x + 18);
      chosen = rightRoom >= L.w + 8 ? [L.x + 18, L.y, "left"] : [L.x - 18, L.y, "right"];
    }
    const [cx, cy, al] = chosen;
    g.textAlign = al;
    g.lineJoin = "round";
    g.strokeStyle = "rgba(253, 250, 243, 0.92)";
    g.lineWidth = 7;
    g.strokeText(L.text, cx, cy);
    g.fillStyle = ROOM2_PALETTE.ink;
    g.fillText(L.text, cx, cy);
  }
  g.restore();
  g.strokeStyle = "rgba(179, 154, 98, 0.55)";
  g.lineWidth = 2;
  g.strokeRect(mapX, mapY, mapW, mapH);

  // Footer list of goalkeepers
  g.fillStyle = "#ebe3d3";
  g.fillRect(footX, footY, footW, footH);
  g.strokeStyle = "rgba(179, 154, 98, 0.5)";
  g.lineWidth = 1.5;
  g.strokeRect(footX, footY, footW, footH);
  g.textAlign = "left";
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.font = "700 21px " + SANS;
  g.fillText(countryOnly ? "RECORDED FOR" : "GOALKEEPERS", footX + 22, footY + 30);

  const rowH = wide ? Math.min(62, (footH - 64) / Math.max(1, footLines)) : 44;
  spec.entries.forEach((en, i) => {
    const y = footY + 62 + rowH * i + rowH / 2 - (wide ? 0 : 0);
    const p = en.placeKey ? ROOM2_PLACE_BY_KEY.get(en.placeKey) : undefined;
    const isCountry = !!p && !p.pinRecommended;
    let place = en.label;
    if (en.note) place += " (" + en.note + ")";
    if (isCountry) place = "country recorded, no city listed";
    g.fillStyle = ROOM2_PALETTE.walnut;
    g.beginPath();
    g.arc(footX + 30, y, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = ROOM2_PALETTE.ink;
    const line = en.keeperName;
    if (wide) {
      fitFont(g, line, 700, 30, footW - 64, SANS);
      g.fillText(line, footX + 48, y - 14);
      g.fillStyle = ROOM2_PALETTE.inkMuted;
      fitFont(g, place, 600, 24, footW - 64, SANS);
      g.fillText(place, footX + 48, y + 16);
    } else {
      fitFont(g, line, 700, 29, footW * 0.5, SANS);
      const nameFont = g.font;
      g.fillText(line, footX + 48, y);
      const nw = g.measureText(line).width;
      g.fillStyle = ROOM2_PALETTE.inkMuted;
      fitFont(g, "·  " + place, 600, 26, footW - 70 - nw - 16, SANS);
      g.fillText("·  " + place, footX + 48 + nw + 14, y);
      g.font = nameFont;
    }
  });

  return toTexture(c);
}

function drawCountryHeaderTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const W = 2048;
  const H = 134;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM2_PALETTE.brushedBrassLight;
  g.lineWidth = 4;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f8f4ec";
  g.font = "700 46px " + SANS;
  g.fillText(title, W / 2, 52);
  g.fillStyle = "#d9cdb5";
  g.font = "600 24px " + SANS;
  g.fillText(subtitle, W / 2, 100);
  return toTexture(c);
}

export function buildArchiveRoom2(input: Room2BuildInput): { spots: Room2Spot[] } {
  const { group, toWorld, ef, pickables } = input;
  const B = ROOM2_BOUNDS;
  const spots: Room2Spot[] = [];

  const roomGroup = new THREE.Group();
  roomGroup.name = "archive-room-2";
  group.add(roomGroup);

  const placeCounts = buildPlaceKeeperCounts();

  // Materials matching the approved Room 2 concept palette
  const chalkWallMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.chalkLinen });
  const sageMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.sagePatina });
  const brassMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.brushedBrass });
  const brassBrightMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.brushedBrassLight });
  const walnutMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.walnut });

  // Helper to convert archive-local (nu, nv) normal to world (nx, nz)
  const normalToWorld = (nu: number, nv: number) => ({
    nx: nu * ef.lx + nv * ef.tx,
    nz: nu * ef.lz + nv * ef.tz,
  });

  // =========================================================================
  // 1. CHALK-LINEN PLASTER WALL LININGS (strictly between baseboard y=0.181 and crown y=4.491)
  // =========================================================================
  {
    const y0 = B.baseboardH + 0.001;
    const y1 = B.crownBotY - 0.001;
    const h = y1 - y0;
    const yc = (y0 + y1) / 2;

    // East wall lining (u = 58.497, faces -u / +X)
    const eastW = B.vMax - B.vMin - 0.006;
    const eastM = new THREE.Mesh(new THREE.PlaneGeometry(eastW, h), chalkWallMat);
    eastM.rotation.y = Math.PI / 2;
    eastM.position.set(-B.eastFaceU, yc, (B.vMin + B.vMax) / 2);
    eastM.name = "r2-wall-east";
    roomGroup.add(eastM);

    // North wall lining (v = -12.683, faces -v / -Z)
    const nsW = B.eastFaceU - B.westFaceU;
    const northM = new THREE.Mesh(new THREE.PlaneGeometry(nsW, h), chalkWallMat);
    northM.rotation.y = Math.PI;
    northM.position.set(-(B.eastFaceU + B.westFaceU) / 2, yc, B.northFaceV);
    northM.name = "r2-wall-north";
    roomGroup.add(northM);

    // South wall lining (v = -22.887, faces +v / +Z)
    const southM = new THREE.Mesh(new THREE.PlaneGeometry(nsW, h), chalkWallMat);
    southM.rotation.y = 0;
    southM.position.set(-(B.eastFaceU + B.westFaceU) / 2, yc, B.southFaceV);
    southM.name = "r2-wall-south";
    roomGroup.add(southM);

    // West wall lining (u = 43.873, faces +u / -X), split cleanly around the 2.60 m doorway
    const westNorthW = B.vMax - 0.003 - B.doorV1;
    const westNorthM = new THREE.Mesh(new THREE.PlaneGeometry(westNorthW, h), chalkWallMat);
    westNorthM.rotation.y = -Math.PI / 2;
    westNorthM.position.set(-B.westFaceU, yc, (B.doorV1 + B.vMax - 0.003) / 2);
    westNorthM.name = "r2-wall-west-north";
    roomGroup.add(westNorthM);

    const westSouthW = B.doorV0 - (B.vMin + 0.003);
    const westSouthM = new THREE.Mesh(new THREE.PlaneGeometry(westSouthW, h), chalkWallMat);
    westSouthM.rotation.y = -Math.PI / 2;
    westSouthM.position.set(-B.westFaceU, yc, (B.vMin + 0.003 + B.doorV0) / 2);
    westSouthM.name = "r2-wall-west-south";
    roomGroup.add(westSouthM);
  }

  // =========================================================================
  // 2. PALE TRAVERTINE FLOOR + RADIATING LAT/LONG BRASS FLOOR INLAYS
  // =========================================================================
  {
    const F = ROOM2_FLOOR_INLAY;
    const floorTex = drawTravertineFloorTexture();
    const floorMat = new THREE.MeshBasicMaterial({ map: floorTex });

    const mainFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(F.u1 - F.u0, F.v1 - F.v0),
      floorMat,
    );
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(-(F.u0 + F.u1) / 2, F.y, (F.v0 + F.v1) / 2);
    mainFloor.name = "r2-floor-travertine";
    roomGroup.add(mainFloor);

    // Doorway threshold fill (strictly inside Room 2, u >= 43.872, zero corridor bleed)
    const threshFill = new THREE.Mesh(
      new THREE.PlaneGeometry(F.threshU1 - F.threshU0, F.threshV1 - F.threshV0),
      floorMat,
    );
    threshFill.rotation.x = -Math.PI / 2;
    threshFill.position.set(-(F.threshU0 + F.threshU1) / 2, F.y, (F.threshV0 + F.threshV1) / 2);
    threshFill.name = "r2-floor-threshold";
    roomGroup.add(threshFill);

    // Slim brushed-brass threshold transition bar right inside the doorway line
    const threshBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.026, F.threshV1 - F.threshV0),
      brassMat,
    );
    threshBar.rotation.x = -Math.PI / 2;
    threshBar.position.set(-(F.threshU0 + 0.013), F.inlayY, (F.threshV0 + F.threshV1) / 2);
    threshBar.name = "r2-floor-threshold-brass";
    roomGroup.add(threshBar);

    // Concentric brass latitude rings
    for (let i = 0; i < F.ringRadii.length; i++) {
      const r = F.ringRadii[i];
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - F.ringWidth / 2, r + F.ringWidth / 2, 72),
        brassMat,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(-B.centerU, F.inlayY, B.centerV);
      ring.name = `r2-floor-ring-${i}`;
      roomGroup.add(ring);
    }

    // 8 radiating brass longitude lines
    const radLen = F.radialOuterR - F.radialInnerR;
    const radMid = (F.radialOuterR + F.radialInnerR) / 2;
    for (let i = 0; i < F.radialCount; i++) {
      const ang = (i * Math.PI * 2) / F.radialCount;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(radLen, F.radialWidth), brassMat);
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = -ang;
      line.position.set(
        -(B.centerU + Math.cos(ang) * radMid),
        F.inlayY,
        B.centerV + Math.sin(ang) * radMid,
      );
      line.name = `r2-floor-radial-${i}`;
      roomGroup.add(line);
    }
  }

  // =========================================================================
  // 3. RECESSED PLASTER OCULUS + WARM BRASS HALO PENDANT OVERHEAD
  // =========================================================================
  {
    const O = ROOM2_OCULUS;
    const oculusGroup = new THREE.Group();
    oculusGroup.name = "r2-oculus";
    oculusGroup.position.set(-O.centerU, 0, O.centerV);
    roomGroup.add(oculusGroup);

    // Bright recessed plaster dome disc just beneath ceiling y=4.64
    const dome = new THREE.Mesh(
      new THREE.CircleGeometry(O.innerRadius, 64),
      new THREE.MeshBasicMaterial({ map: drawOculusDomeTexture() }),
    );
    dome.rotation.x = Math.PI / 2;
    dome.position.y = O.domeY;
    oculusGroup.add(dome);

    // Stepped chalk-linen plaster molding ring framing the oculus
    const moldingH = B.ceilingH - O.moldingBotY;
    const moldingOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(O.outerRadius, O.outerRadius, moldingH, 64, 1, true),
      chalkWallMat,
    );
    moldingOuter.position.y = O.moldingBotY + moldingH / 2;
    oculusGroup.add(moldingOuter);

    const moldingSoffit = new THREE.Mesh(
      new THREE.RingGeometry(O.innerRadius, O.outerRadius, 64),
      chalkWallMat,
    );
    moldingSoffit.rotation.x = Math.PI / 2;
    moldingSoffit.position.y = O.moldingBotY;
    oculusGroup.add(moldingSoffit);

    const moldingInner = new THREE.Mesh(
      new THREE.CylinderGeometry(O.innerRadius, O.innerRadius, moldingH, 64, 1, true),
      new THREE.MeshBasicMaterial({ color: "#e4dbc9", side: THREE.BackSide }),
    );
    moldingInner.position.y = O.moldingBotY + moldingH / 2;
    oculusGroup.add(moldingInner);

    // Thin brass cove accent ring around the oculus rim
    const coveBrass = new THREE.Mesh(
      new THREE.TorusGeometry(O.innerRadius, 0.014, 10, 64),
      brassMat,
    );
    coveBrass.rotation.x = Math.PI / 2;
    coveBrass.position.y = O.moldingBotY + 0.008;
    oculusGroup.add(coveBrass);

    // Suspended warm brushed-brass halo pendant
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(O.haloRadius, O.haloTubeR, 14, 72),
      brassBrightMat,
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = O.haloY;
    halo.name = "r2-brass-halo";
    oculusGroup.add(halo);

    // Soft warm glow diffuser ring tucked under the brass halo
    const haloGlow = new THREE.Mesh(
      new THREE.RingGeometry(O.haloRadius - 0.032, O.haloRadius - 0.012, 64),
      new THREE.MeshBasicMaterial({ color: "#fff7e2", side: THREE.DoubleSide }),
    );
    haloGlow.rotation.x = Math.PI / 2;
    haloGlow.position.y = O.haloY - 0.012;
    oculusGroup.add(haloGlow);

    // 4 slender vertical brass suspension rods from halo up to the oculus dome
    const rodH = O.domeY - O.haloY;
    for (let i = 0; i < O.rodCount; i++) {
      const ang = (i * Math.PI * 2) / O.rodCount + Math.PI / 4;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, rodH, 8), brassMat);
      rod.position.set(Math.cos(ang) * O.haloRadius, O.haloY + rodH / 2, Math.sin(ang) * O.haloRadius);
      oculusGroup.add(rod);
    }
  }

  // =========================================================================
  // 5. BACK (EAST) WALL: SAGE HEADER + 3 BACKLIT REGIONAL ATLAS PANELS + RESEARCH PLAQUE
  //    All mounted 0.000 m flush to Room 2 east wall face (u = 58.497)
  // =========================================================================
  {
    const H = ROOM2_EAST_HEADER;
    const headerBox = new THREE.Mesh(
      new THREE.BoxGeometry(H.depth, H.height, H.width),
      sageMat,
    );
    headerBox.position.set(-(B.eastFaceU - H.depth / 2), H.yBot + H.height / 2, H.vCenter);
    headerBox.name = "r2-east-header";
    roomGroup.add(headerBox);

    const headerFace = new THREE.Mesh(
      new THREE.PlaneGeometry(H.width - 0.02, H.height - 0.02),
      new THREE.MeshBasicMaterial({ map: drawEastHeaderTexture() }),
    );
    headerFace.rotation.y = Math.PI / 2;
    headerFace.position.set(-(B.eastFaceU - H.depth) + 0.001, H.yBot + H.height / 2, H.vCenter);
    roomGroup.add(headerFace);

    // 3 backlit regional atlas panels
    for (const panel of ROOM2_ATLAS_PANELS) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(panel.depth, panel.height, panel.width),
        walnutMat,
      );
      frame.position.set(
        -(B.eastFaceU - panel.depth / 2),
        panel.yBot + panel.height / 2,
        panel.vCenter,
      );
      frame.name = `r2-atlas-frame-${panel.id}`;
      roomGroup.add(frame);

      // Slim brass outer trim lip
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, panel.height + 0.024, panel.width + 0.024),
        brassMat,
      );
      trim.position.set(
        -(B.eastFaceU - 0.006),
        panel.yBot + panel.height / 2,
        panel.vCenter,
      );
      roomGroup.add(trim);

      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(panel.width - 0.04, panel.height - 0.04),
        new THREE.MeshBasicMaterial({ map: drawAtlasPanelTexture(panel, placeCounts) }),
      );
      face.rotation.y = Math.PI / 2;
      face.position.set(
        -(B.eastFaceU - panel.depth) + 0.001,
        panel.yBot + panel.height / 2,
        panel.vCenter,
      );
      face.name = `r2-atlas-panel-${panel.id}`;
      face.userData = { exhibit: "archiveRoom2Atlas", panelId: panel.id };
      roomGroup.add(face);
      pickables.push(face);

      const pw = toWorld(B.eastFaceU - panel.depth, panel.vCenter);
      const pn = normalToWorld(-1, 0);
      spots.push({
        id: `r2-atlas-${panel.id}`,
        title: `${panel.title} Atlas (${panel.keeperCount} Keepers)`,
        kind: "atlas",
        panelId: panel.id,
        x: pw.x,
        z: pw.z,
        nx: pn.nx,
        nz: pn.nz,
      });
    }

    // Research coverage note plaque (flush to east wall, centered beneath the 3 panels)
    const R = ROOM2_RESEARCH_PLAQUE;
    const rBack = new THREE.Mesh(
      new THREE.BoxGeometry(R.depth, R.height, R.width),
      brassMat,
    );
    rBack.position.set(-(B.eastFaceU - R.depth / 2), R.yBot + R.height / 2, R.vCenter);
    rBack.name = "r2-research-plaque-frame";
    roomGroup.add(rBack);

    const rFace = new THREE.Mesh(
      new THREE.PlaneGeometry(R.width - 0.024, R.height - 0.024),
      new THREE.MeshBasicMaterial({ map: drawResearchPlaqueTexture() }),
    );
    rFace.rotation.y = Math.PI / 2;
    rFace.position.set(-(B.eastFaceU - R.depth) + 0.001, R.yBot + R.height / 2, R.vCenter);
    rFace.name = "r2-research-plaque";
    rFace.userData = { exhibit: "archiveRoom2Map", region: "all" };
    roomGroup.add(rFace);
    pickables.push(rFace);
  }

  // =========================================================================
  // 6. WEST ENTRY DOORWAY INTRO PLAQUE (flush to u = 43.873 on interior north pier)
  // =========================================================================
  {
    const I = ROOM2_INTRO_PLAQUE;
    const iBack = new THREE.Mesh(
      new THREE.BoxGeometry(I.depth, I.height, I.width),
      walnutMat,
    );
    iBack.position.set(-(B.westFaceU + I.depth / 2), I.yBot + I.height / 2, I.vCenter);
    iBack.name = "r2-intro-plaque-frame";
    roomGroup.add(iBack);

    const iFace = new THREE.Mesh(
      new THREE.PlaneGeometry(I.width - 0.03, I.height - 0.03),
      new THREE.MeshBasicMaterial({ map: drawIntroPlaqueTexture() }),
    );
    iFace.rotation.y = -Math.PI / 2;
    iFace.position.set(-(B.westFaceU + I.depth) - 0.001, I.yBot + I.height / 2, I.vCenter);
    iFace.name = "r2-intro-plaque";
    iFace.userData = { exhibit: "archiveRoom2Map", region: "all" };
    roomGroup.add(iFace);
    pickables.push(iFace);

    const iw = toWorld(B.westFaceU + I.depth, I.vCenter);
    const inorm = normalToWorld(1, 0);
    spots.push({
      id: "r2-intro-plaque",
      title: "Where They're From — Hometown Atlas",
      kind: "plaque",
      x: iw.x,
      z: iw.z,
      nx: inorm.nx,
      nz: inorm.nz,
    });
  }

  // =========================================================================
  // 7. NORTH & SOUTH WALLS: NON-U.S. COUNTRY MAPS ("BEYOND THE UNITED STATES")
  //    Frames stand 3 mm off the lining; brass lip, walnut frame and printed face are
  //    each separated in depth so no two faces are coplanar (no z-fighting).
  // =========================================================================
  {
    const D = ROOM2_COUNTRY_FRAME_DEPTH;
    const GAP = 0.003;
    for (const wall of ["north", "south"] as const) {
      const Hd = ROOM2_COUNTRY_HEADERS[wall];
      // sign: direction from wall into the room along v (-1 for north wall, +1 for south wall)
      const s = wall === "north" ? -1 : 1;
      const faceV = wall === "north" ? B.northFaceV : B.southFaceV;
      const at = (dist: number) => faceV + s * dist;
      const faceRotY = wall === "north" ? Math.PI : 0;

      const hb = new THREE.Mesh(new THREE.BoxGeometry(Hd.width, Hd.height, Hd.depth), sageMat);
      hb.position.set(-Hd.uCenter, Hd.yBot + Hd.height / 2, at(GAP + Hd.depth / 2));
      hb.name = "r2-country-header-" + wall;
      roomGroup.add(hb);
      const hf = new THREE.Mesh(
        new THREE.PlaneGeometry(Hd.width - 0.02, Hd.height - 0.02),
        new THREE.MeshBasicMaterial({ map: drawCountryHeaderTexture(Hd.title, Hd.subtitle) }),
      );
      hf.rotation.y = faceRotY;
      hf.position.set(-Hd.uCenter, Hd.yBot + Hd.height / 2, at(GAP + Hd.depth + 0.0015));
      roomGroup.add(hf);

      for (const spec of ROOM2_COUNTRY_MAPS.filter((m) => m.wall === wall)) {
        const yc = spec.yBot + spec.height / 2;
        // Brass lip: from 2.5 mm to 12.5 mm off the lining, 14 mm wider/taller than the frame.
        const lip = new THREE.Mesh(
          new THREE.BoxGeometry(spec.width + 0.028, spec.height + 0.028, 0.010),
          brassMat,
        );
        lip.position.set(-spec.uCenter, yc, at(0.0025 + 0.005));
        lip.name = "r2-country-lip-" + spec.id;
        roomGroup.add(lip);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height, D), walnutMat);
        frame.position.set(-spec.uCenter, yc, at(GAP + D / 2));
        frame.name = "r2-country-frame-" + spec.id;
        roomGroup.add(frame);

        const first = spec.entries[0];
        const placeKey = spec.entries.length === 1 && first.placeKey ? first.placeKey : undefined;
        const face = new THREE.Mesh(
          new THREE.PlaneGeometry(spec.width - 0.036, spec.height - 0.036),
          new THREE.MeshBasicMaterial({ map: drawCountryMapTexture(spec) }),
        );
        face.rotation.y = faceRotY;
        face.position.set(-spec.uCenter, yc, at(GAP + D + 0.0016));
        face.name = "r2-country-map-" + spec.id;
        face.userData = { exhibit: "archiveRoom2Map", region: "international", placeKey };
        roomGroup.add(face);
        pickables.push(face);

        const pw = toWorld(spec.uCenter, at(GAP + D));
        const pn = normalToWorld(0, s);
        spots.push({
          id: "r2-country-" + spec.id,
          title: spec.title.charAt(0) + spec.title.slice(1).toLowerCase() + " Country Map",
          kind: "atlas",
          panelId: "international",
          x: pw.x,
          z: pw.z,
          nx: pn.nx,
          nz: pn.nz,
        });
      }
    }
  }

  return { spots };
}
