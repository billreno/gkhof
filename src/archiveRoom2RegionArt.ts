/**
 * Archive Room 2 — canvas artwork for the four U.S. regional maps and the unified
 * fractured world map. Also records hit shapes (canvas pixels) so a click on a
 * state or country inside a combined panel opens that state / country.
 */
import * as THREE from "three";
import {
  geoMercator,
  geoNaturalEarth1,
  geoPath,
  geoGraticule10,
  type GeoPermissibleObjects,
  type GeoProjection,
} from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import usAtlas from "us-atlas/states-10m.json";
import {
  ARCHIVE_ROOM2_KEEPERS,
  ROOM2_PALETTE,
  ROOM2_PLACE_BY_KEY,
} from "./archiveRoom2Data";
import { ROOM2_STATE_ABBR, type Room2RegionMapSpec, type Room2StateMapSpec } from "./archiveRoom2StateMaps";
import { ROOM2_COUNTRY_MAPS, type Room2CountryMapSpec } from "./archiveRoom2CountryMaps";
import countryDetail from "./data/room2CountryDetail.json";
import countryContext from "./data/room2CountryContext.json";

type CountryFC = { type: "FeatureCollection"; features: Array<{ type: "Feature"; properties: { name: string }; geometry: unknown }> };
const COUNTRY_DETAIL = countryDetail as unknown as CountryFC;
const COUNTRY_CONTEXT = countryContext as unknown as CountryFC;

const usTopo = usAtlas as unknown as Topology;
const usStates = feature(usTopo, usTopo.objects.states as GeometryCollection);
const nameOf = (f: (typeof usStates.features)[number]) =>
  String((f.properties as { name?: string } | null)?.name ?? "");

const SANS = "Montserrat, 'Helvetica Neue', Arial, sans-serif";

export interface Room2HitShape {
  path: Path2D;
  data: Record<string, unknown>;
}

export interface Room2PanelArt {
  texture: THREE.CanvasTexture;
  /** Resolve a click at canvas pixel (x, y) to exhibit userData, or null for the panel default. */
  resolve: (x: number, y: number) => Record<string, unknown> | null;
  canvas: HTMLCanvasElement;
}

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
  tex.anisotropy = 8;
  return tex;
}

function fitFont(g: CanvasRenderingContext2D, text: string, weight: number, startPx: number, maxW: number, family = SANS): number {
  let px = startPx;
  g.font = weight + " " + px + "px " + family;
  while (px > 10 && g.measureText(text).width > maxW) {
    px -= 1;
    g.font = weight + " " + px + "px " + family;
  }
  return px;
}

function makeResolver(canvas: HTMLCanvasElement, shapes: Room2HitShape[]) {
  const probe = document.createElement("canvas").getContext("2d")!;
  return (x: number, y: number) => {
    // Later shapes are drawn on top, so test them first.
    for (let i = shapes.length - 1; i >= 0; i--) {
      if (probe.isPointInPath(shapes[i].path, x, y)) return shapes[i].data;
    }
    return null;
  };
}

function redrawWhenFontsReady(canvas: HTMLCanvasElement, tex: THREE.CanvasTexture, paint: () => void) {
  if (typeof document === "undefined" || !document.fonts) return;
  void Promise.all([
    document.fonts.load("700 40px Montserrat"),
    document.fonts.load("600 40px Montserrat"),
    document.fonts.load("500 40px Montserrat"),
  ]).then(() => {
    paint();
    tex.needsUpdate = true;
  }).catch(() => undefined);
}

type Box = [number, number, number, number];
const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function haloText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  halo = "rgba(253, 250, 243, 0.94)",
  lw = 7,
) {
  g.lineJoin = "round";
  g.strokeStyle = halo;
  g.lineWidth = lw;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

function parchmentBackground(g: CanvasRenderingContext2D, W: number, H: number) {
  const bg = g.createRadialGradient(W / 2, H * 0.5, 40, W / 2, H * 0.5, W * 0.62);
  bg.addColorStop(0, "#fdfbf6");
  bg.addColorStop(0.75, "#f5efe3");
  bg.addColorStop(1, "#eae1d0");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 6;
  g.strokeRect(12, 12, W - 24, H - 24);
}

function panelHeader(
  g: CanvasRenderingContext2D,
  W: number,
  title: string,
  subtitle: string,
  badge: string,
  headH: number,
) {
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(16, 16, W - 32, headH);
  g.fillStyle = ROOM2_PALETTE.brushedBrassLight;
  g.fillRect(16, 16 + headH, W - 32, 4);
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.fillStyle = "#f8f4ec";
  g.font = "700 " + Math.round(headH * 0.5) + "px " + SANS;
  g.fillText(title, 48, 16 + headH / 2 + 2);
  const tw = g.measureText(title).width;
  if (subtitle) {
    g.fillStyle = "#d9cdb5";
    g.font = "600 " + Math.round(headH * 0.27) + "px " + SANS;
    g.fillText(subtitle, 48 + tw + 36, 16 + headH / 2 + 4);
  }
  g.textAlign = "right";
  g.fillStyle = "#f7e7c0";
  g.font = "700 " + Math.round(headH * 0.34) + "px " + SANS;
  g.fillText(badge, W - 48, 16 + headH / 2 + 2);
}

// ===========================================================================
// U.S. REGIONAL MAPS
// ===========================================================================

const STATE_FILL_NONE = "#e9e0cd";
const STATE_FILLS = ["#dccba6", "#d2bc8e", "#c6ab77", "#b89a62"];
function stateFill(count: number): string {
  if (count <= 0) return STATE_FILL_NONE;
  if (count <= 2) return STATE_FILLS[0];
  if (count <= 6) return STATE_FILLS[1];
  if (count <= 14) return STATE_FILLS[2];
  return STATE_FILLS[3];
}

const NON_STATE = new Set([
  "Puerto Rico", "Guam", "American Samoa", "Commonwealth of the Northern Mariana Islands", "United States Virgin Islands",
]);

function featureByName(name: string) {
  return usStates.features.find((f) => nameOf(f) === name);
}

/** Draw a projected feature into a Path2D (optionally transformed). */
function featurePath(proj: GeoProjection, f: GeoPermissibleObjects, m?: DOMMatrix): Path2D {
  const d = geoPath(proj)(f) ?? "";
  const p = new Path2D();
  if (m) p.addPath(new Path2D(d), m);
  else p.addPath(new Path2D(d));
  return p;
}

export function drawRegionMapArt(spec: Room2RegionMapSpec): Room2PanelArt {
  const W = 2680;
  const H = Math.round((W * spec.height) / spec.width);
  const [canvas, g] = makeCanvas(W, H);
  const shapes: Room2HitShape[] = [];

  const paint = () => {
    shapes.length = 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    parchmentBackground(g, W, H);
    const headH = 104;
    const nStates = spec.states.length;
    panelHeader(
      g,
      W,
      spec.title,
      "U.S. CENSUS REGION  ·  " + nStates + " STATES",
      spec.keeperCount + (spec.keeperCount === 1 ? " KEEPER" : " KEEPERS"),
      headH,
    );

    // Legend panel on the right.
    const legW = 760;
    const legX = W - 36 - legW;
    const legY = 16 + headH + 26;
    const legH = H - 36 - legY;

    const mapX = 36;
    const mapY = legY;
    const mapW = legX - 26 - mapX;
    const mapH = legH;

    // Ocean wash behind the regional map.
    g.fillStyle = "#e3e8e4";
    g.fillRect(mapX, mapY, mapW, mapH);

    const regionNames = new Set(spec.states.map((s) => s.state));
    const isWest = spec.region === "west";
    const fitNames = spec.states.filter((s) => !(isWest && (s.state === "Alaska" || s.state === "Hawaii"))).map((s) => s.state);
    if (spec.region === "south") fitNames.push("District of Columbia");
    const fitFC = {
      type: "FeatureCollection",
      features: usStates.features.filter((f) => fitNames.includes(nameOf(f))),
    } as unknown as GeoPermissibleObjects;

    const proj = geoMercator();
    // Leave margins for outside labels of small coastal states.
    const padX = spec.region === "northeast" || spec.region === "south" ? 150 : 70;
    const padY = 60;
    proj.fitExtent([[mapX + padX, mapY + padY], [mapX + mapW - padX, mapY + mapH - padY - (isWest ? 40 : 0)]], fitFC);

    type Layer = { proj: GeoProjection; names: Set<string>; clip: Box; matrix?: DOMMatrix };
    const layers: Layer[] = [];
    const mainClip: Box = [mapX, mapY, mapX + mapW, mapY + mapH];
    layers.push({ proj, names: regionNames, clip: mainClip });

    // Insets for Alaska & Hawaii (West panel), placed in the lower-left ocean.
    const insets: Array<{ name: string; proj: GeoProjection; box: Box }> = [];
    if (isWest) {
      const iw = 400, ih = 300;
      const akBox: Box = [mapX + 24, mapY + mapH - ih - 24, mapX + 24 + iw, mapY + mapH - 24];
      const hiBox: Box = [akBox[2] + 22, akBox[1] + 70, akBox[2] + 22 + 300, akBox[3]];
      const ak = geoMercator().rotate([152, 0]);
      const akF = featureByName("Alaska");
      if (akF) ak.fitExtent([[akBox[0] + 18, akBox[1] + 44], [akBox[2] - 18, akBox[3] - 16]], akF as unknown as GeoPermissibleObjects);
      const hi = geoMercator().rotate([157, 0]);
      const hiF = featureByName("Hawaii");
      if (hiF) hi.fitExtent([[hiBox[0] + 18, hiBox[1] + 44], [hiBox[2] - 18, hiBox[3] - 16]], hiF as unknown as GeoPermissibleObjects);
      insets.push({ name: "Alaska", proj: ak, box: akBox }, { name: "Hawaii", proj: hi, box: hiBox });
    }

    const stateByName = new Map(spec.states.map((s) => [s.state, s]));
    const counts = new Map<string, number>();
    for (const s of spec.states) {
      for (const k of ARCHIVE_ROOM2_KEEPERS) {
        for (const p of s.places) if (k.placeKeys.includes(p.key)) counts.set(p.key, (counts.get(p.key) ?? 0) + 1);
      }
    }

    const labelBoxes: Box[] = [];
    const pendingOutside: Array<{ text: string; sub: string; cx: number; cy: number; r: number }> = [];

    const drawLayer = (
      lp: GeoProjection,
      clip: Box,
      inRegion: (n: string) => boolean,
      contextFilter: (n: string) => boolean,
    ) => {
      g.save();
      g.beginPath();
      g.rect(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]);
      g.clip();
      lp.clipExtent([[clip[0], clip[1]], [clip[2], clip[3]]]);
      const path = geoPath(lp, g);
      // Neighbouring context (other states / Canada / Mexico outlines) in faint parchment.
      for (const f of usStates.features) {
        const n = nameOf(f);
        if (inRegion(n) || !contextFilter(n)) continue;
        g.beginPath();
        path(f as unknown as GeoPermissibleObjects);
        g.fillStyle = "#f1ebdf";
        g.fill();
        g.strokeStyle = "#cfc3ac";
        g.lineWidth = 1.6;
        g.stroke();
      }
      for (const f of COUNTRY_CONTEXT.features) {
        const n = f.properties.name;
        if (n !== "Canada" && n !== "Mexico") continue;
        if (spec.region === "south" && n === "Canada") continue;
        g.beginPath();
        path(f as unknown as GeoPermissibleObjects);
        g.fillStyle = "#ece5d7";
        g.fill();
        g.strokeStyle = "#cfc3ac";
        g.lineWidth = 1.4;
        g.stroke();
      }
      // Region states with a soft shadow so the region reads as one raised piece.
      const drawStates: Array<{ name: string; st?: Room2StateMapSpec }> = [...regionNames].map((n) => ({ name: n, st: stateByName.get(n) }));
      if (spec.region === "south") drawStates.push({ name: "District of Columbia" });
      for (const { name, st } of drawStates) {
        if (!inRegion(name)) continue;
        const f = featureByName(name);
        if (!f) continue;
        g.save();
        g.shadowColor = "rgba(75, 53, 36, 0.28)";
        g.shadowBlur = 10;
        g.shadowOffsetX = 3;
        g.shadowOffsetY = 4;
        g.beginPath();
        path(f as unknown as GeoPermissibleObjects);
        g.fillStyle = stateFill(st?.keeperCount ?? 0);
        g.fill();
        g.restore();
      }
      for (const { name, st } of drawStates) {
        if (!inRegion(name)) continue;
        const f = featureByName(name);
        if (!f) continue;
        g.beginPath();
        path(f as unknown as GeoPermissibleObjects);
        g.strokeStyle = "#fbf7ee";
        g.lineWidth = 5;
        g.stroke();
        g.strokeStyle = st ? ROOM2_PALETTE.walnut : "#8a7456";
        g.lineWidth = 2.2;
        g.stroke();
        if (st) {
          shapes.push({
            path: featurePath(lp, f as unknown as GeoPermissibleObjects),
            data: { exhibit: "archiveRoom2Map", region: "all", state: st.state },
          });
        }
      }
      g.restore();
    };

    const mainlandRegion = (n: string) => regionNames.has(n) && !(isWest && (n === "Alaska" || n === "Hawaii")) || (spec.region === "south" && n === "District of Columbia");
    drawLayer(proj, mainClip, mainlandRegion, (n) => !NON_STATE.has(n) && n !== "Alaska" && n !== "Hawaii");
    for (const ins of insets) {
      g.fillStyle = "#e3e8e4";
      g.fillRect(ins.box[0], ins.box[1], ins.box[2] - ins.box[0], ins.box[3] - ins.box[1]);
      drawLayer(ins.proj, ins.box, (n) => n === ins.name, () => false);
      g.strokeStyle = ROOM2_PALETTE.brushedBrass;
      g.lineWidth = 3;
      g.strokeRect(ins.box[0], ins.box[1], ins.box[2] - ins.box[0], ins.box[3] - ins.box[1]);
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillStyle = ROOM2_PALETTE.sagePatinaDark;
      g.font = "700 24px " + SANS;
      g.fillText(ins.name.toUpperCase(), ins.box[0] + 14, ins.box[1] + 24);
    }

    // City pins.
    const pinPts: Array<{ x: number; y: number }> = [];
    const drawPins = (lp: GeoProjection, st: Room2StateMapSpec, clip: Box) => {
      const pinned = st.places.filter((p) => p.pinRecommended).sort((a, b) => (counts.get(b.key) ?? 0) - (counts.get(a.key) ?? 0));
      for (const p of pinned) {
        const pt = lp([p.lng, p.lat]);
        if (!pt) continue;
        if (pt[0] < clip[0] || pt[0] > clip[2] || pt[1] < clip[1] || pt[1] > clip[3]) continue;
        const cnt = counts.get(p.key) ?? 1;
        const r = Math.min(13, 6.5 + Math.sqrt(cnt - 1) * 1.9);
        g.beginPath();
        g.arc(pt[0], pt[1], r + 4.5, 0, Math.PI * 2);
        g.fillStyle = "rgba(179, 154, 98, 0.42)";
        g.fill();
        g.beginPath();
        g.arc(pt[0], pt[1], r, 0, Math.PI * 2);
        g.fillStyle = ROOM2_PALETTE.sagePatinaDark;
        g.fill();
        g.strokeStyle = "#faf6ee";
        g.lineWidth = 2.2;
        g.stroke();
        pinPts.push({ x: pt[0], y: pt[1] });
        labelBoxes.push([pt[0] - r - 4, pt[1] - r - 4, pt[0] + r + 4, pt[1] + r + 4]);
      }
    };
    for (const st of spec.states) {
      const ins = insets.find((i) => i.name === st.state);
      if (ins) drawPins(ins.proj, st, ins.box);
      else drawPins(proj, st, mainClip);
    }

    // State labels: abbreviation inside if it fits, otherwise outside with a leader line.
    type Lab = { st: Room2StateMapSpec; cx: number; cy: number; area: number; clip: Box };
    const labs: Lab[] = [];
    for (const st of spec.states) {
      const f = featureByName(st.state);
      if (!f) continue;
      const ins = insets.find((i) => i.name === st.state);
      const lp = ins ? ins.proj : proj;
      const c = geoPath(lp).centroid(f as unknown as GeoPermissibleObjects);
      const a = Math.abs(geoPath(lp).area(f as unknown as GeoPermissibleObjects));
      if (!Number.isFinite(c[0])) continue;
      labs.push({ st, cx: c[0], cy: c[1], area: a, clip: ins ? ins.box : mainClip });
    }
    labs.sort((a, b) => b.area - a.area);
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const L of labs) {
      const abbr = ROOM2_STATE_ABBR[L.st.state] ?? L.st.state;
      const big = L.area > 26000;
      const px = big ? 40 : 30;
      g.font = "700 " + px + "px " + SANS;
      const w = g.measureText(abbr).width;
      const b: Box = [L.cx - w / 2 - 6, L.cy - px / 2 - 4, L.cx + w / 2 + 6, L.cy + px / 2 + 4];
      const fits = L.area > 5200 && !labelBoxes.some((o) => overlaps(b, o)) &&
        b[0] > L.clip[0] && b[2] < L.clip[2] && b[1] > L.clip[1] && b[3] < L.clip[3];
      // Check the label centre is inside the state polygon.
      const inside = fits && g.isPointInPath(featurePath(insets.find((i) => i.name === L.st.state)?.proj ?? proj, featureByName(L.st.state) as unknown as GeoPermissibleObjects), L.cx, L.cy);
      if (inside) {
        labelBoxes.push(b);
        haloText(g, abbr, L.cx, L.cy + 1, ROOM2_PALETTE.walnutDark, "rgba(253, 250, 243, 0.85)", 6);
      } else {
        pendingOutside.push({ text: abbr, sub: "", cx: L.cx, cy: L.cy, r: 10 });
      }
    }
    // Outside labels: search outward from the state centroid for a free spot.
    g.font = "700 28px " + SANS;
    for (const P of pendingOutside) {
      const w = g.measureText(P.text).width;
      let placed = false;
      const dirs: Array<[number, number]> = [[1, 0], [1, -0.6], [1, 0.6], [0, -1], [0, 1], [-1, 0], [-1, -0.6], [-1, 0.6], [0.6, -1], [0.6, 1], [-0.6, 1], [-0.6, -1]];
      for (let dist = 46; dist <= 230 && !placed; dist += 18) {
        for (const [dx, dy] of dirs) {
          const len = Math.hypot(dx, dy);
          const lx = P.cx + (dx / len) * dist;
          const ly = P.cy + (dy / len) * dist;
          const b: Box = [lx - w / 2 - 8, ly - 19, lx + w / 2 + 8, ly + 19];
          if (b[0] < mapX + 6 || b[2] > mapX + mapW - 6 || b[1] < mapY + 6 || b[3] > mapY + mapH - 6) continue;
          if (labelBoxes.some((o) => overlaps(b, o))) continue;
          // Don't place an outside label on top of a region state.
          let onState = false;
          for (const st of spec.states) {
            const f = featureByName(st.state);
            if (!f) continue;
            const ins = insets.find((i) => i.name === st.state);
            if (g.isPointInPath(featurePath(ins ? ins.proj : proj, f as unknown as GeoPermissibleObjects), lx, ly)) { onState = true; break; }
          }
          if (onState) continue;
          labelBoxes.push(b);
          g.beginPath();
          g.moveTo(P.cx, P.cy);
          g.lineTo(lx, ly);
          g.strokeStyle = "rgba(75, 53, 36, 0.75)";
          g.lineWidth = 2;
          g.stroke();
          g.beginPath();
          g.arc(P.cx, P.cy, 4, 0, Math.PI * 2);
          g.fillStyle = ROOM2_PALETTE.walnutDark;
          g.fill();
          g.fillStyle = "rgba(253, 250, 243, 0.92)";
          g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
          g.strokeStyle = "rgba(179, 154, 98, 0.8)";
          g.lineWidth = 1.5;
          g.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
          g.textAlign = "center";
          g.fillStyle = ROOM2_PALETTE.walnutDark;
          g.fillText(P.text, lx, ly + 1);
          placed = true;
          break;
        }
      }
    }

    // ---------------- Legend ----------------
    g.fillStyle = "#ebe3d3";
    g.fillRect(legX, legY, legW, legH);
    g.strokeStyle = "rgba(179, 154, 98, 0.6)";
    g.lineWidth = 2;
    g.strokeRect(legX, legY, legW, legH);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = ROOM2_PALETTE.sagePatina;
    g.font = "700 28px " + SANS;
    g.fillText("STATES & GOALKEEPERS", legX + 26, legY + 34);

    const sorted = [...spec.states].sort((a, b) => a.state.localeCompare(b.state, "en"));
    const cols = sorted.length <= 9 ? 1 : 2;
    const rows = Math.ceil(sorted.length / cols);
    const colW = (legW - 40) / cols;
    const top = legY + 66;
    const rowH = Math.min(118, (legH - 66 - 70) / rows);
    sorted.forEach((st, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = legX + 20 + col * colW;
      const y = top + row * rowH;
      // swatch
      g.fillStyle = stateFill(st.keeperCount);
      g.fillRect(x + 6, y + 8, 46, rowH - 18);
      g.strokeStyle = ROOM2_PALETTE.walnut;
      g.lineWidth = 1.6;
      g.strokeRect(x + 6, y + 8, 46, rowH - 18);
      g.textAlign = "center";
      g.fillStyle = ROOM2_PALETTE.walnutDark;
      g.font = "700 22px " + SANS;
      g.fillText(ROOM2_STATE_ABBR[st.state] ?? "", x + 29, y + rowH / 2 + 1);

      g.textAlign = "left";
      const tx = x + 64;
      const avail = colW - 76;
      g.fillStyle = ROOM2_PALETTE.ink;
      fitFont(g, st.state, 700, 28, avail);
      g.fillText(st.state, tx, y + rowH * 0.3);
      const cnt = st.keeperCount === 0 ? "Awaiting research" : st.keeperCount + (st.keeperCount === 1 ? " keeper" : " keepers");

      // keeper names line
      const names = st.entries.map((e) => e.keeperName);
      let line = "";
      if (names.length === 0) line = "No hometown recorded yet";
      else {
        const maxNames = 3;
        line = names.slice(0, maxNames).join(", ");
        if (names.length > maxNames) line += " +" + (names.length - maxNames) + " more";
      }
      g.font = "700 21px " + SANS;
      const cntText = cnt + (names.length ? "  ·  " : "");
      g.fillStyle = st.keeperCount === 0 ? ROOM2_PALETTE.inkMuted : ROOM2_PALETTE.sagePatinaDark;
      g.fillText(cnt, tx, y + rowH * 0.68);
      const cw2 = g.measureText(cntText).width;
      if (names.length) {
        g.fillStyle = ROOM2_PALETTE.inkMuted;
        g.font = "700 21px " + SANS;
        g.fillText("·", tx + g.measureText(cnt + "  ").width, y + rowH * 0.68);
        // Only show keeper names that fit at a readable size; otherwise show the count alone.
        g.font = "500 21px " + SANS;
        if (g.measureText(line).width <= avail - cw2) {
          g.fillStyle = "#4f473e";
          g.fillText(line, tx + cw2, y + rowH * 0.68);
        } else {
          let n = Math.min(2, names.length);
          let fitted = "";
          while (n > 0) {
            const cand = names.slice(0, n).join(", ") + (names.length > n ? " +" + (names.length - n) + " more" : "");
            if (g.measureText(cand).width <= avail - cw2) { fitted = cand; break; }
            n--;
          }
          if (fitted) {
            g.fillStyle = "#4f473e";
            g.fillText(fitted, tx + cw2, y + rowH * 0.68);
          } else {
            // erase the separator dot by repainting the legend background behind it
            const dx = tx + g.measureText(cnt + "  ").width;
            g.fillStyle = "#ebe3d3";
            g.fillRect(dx - 2, y + rowH * 0.68 - 14, 22, 28);
          }
        }
      }
      if (row < rows - 1 || col === 0) {
        g.strokeStyle = "rgba(179, 154, 98, 0.28)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x + 6, y + rowH - 1);
        g.lineTo(x + colW - 14, y + rowH - 1);
        g.stroke();
      }
      // legend row is clickable too
      const rp = new Path2D();
      rp.rect(x, y, colW - 8, rowH);
      shapes.push({ path: rp, data: { exhibit: "archiveRoom2Map", region: "all", state: st.state } });
    });

    // Legend key footer
    const keyY = legY + legH - 34;
    g.strokeStyle = "rgba(179, 154, 98, 0.5)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(legX + 20, keyY - 26);
    g.lineTo(legX + legW - 20, keyY - 26);
    g.stroke();
    let kx = legX + 26;
    g.textAlign = "left";
    g.font = "600 20px " + SANS;
    const keys: Array<[string, string]> = [[STATE_FILL_NONE, "No hometown yet"], [STATE_FILLS[1], "Hometowns recorded"], [STATE_FILLS[3], "Many hometowns"]];
    for (const [c, t] of keys) {
      g.fillStyle = c;
      g.fillRect(kx, keyY - 11, 26, 22);
      g.strokeStyle = ROOM2_PALETTE.walnut;
      g.lineWidth = 1.4;
      g.strokeRect(kx, keyY - 11, 26, 22);
      kx += 34;
      g.fillStyle = ROOM2_PALETTE.inkMuted;
      g.fillText(t, kx, keyY + 1);
      kx += g.measureText(t).width + 26;
    }
    g.beginPath();
    g.arc(kx + 11, keyY, 8, 0, Math.PI * 2);
    g.fillStyle = ROOM2_PALETTE.sagePatinaDark;
    g.fill();
    g.strokeStyle = "#faf6ee";
    g.lineWidth = 2;
    g.stroke();
    kx += 28;
    g.fillStyle = ROOM2_PALETTE.inkMuted;
    g.fillText("Hometown city", kx, keyY + 1);

    g.strokeStyle = "rgba(179, 154, 98, 0.55)";
    g.lineWidth = 2;
    g.strokeRect(mapX, mapY, mapW, mapH);
  };

  paint();
  const texture = toTexture(canvas);
  redrawWhenFontsReady(canvas, texture, paint);
  return { texture, resolve: makeResolver(canvas, shapes), canvas };
}

// ===========================================================================
// FRACTURED WORLD MAP
// ===========================================================================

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

function countryOnlyRecord(spec: Room2CountryMapSpec): boolean {
  return spec.entries.every((x) => {
    const p = x.placeKey ? ROOM2_PLACE_BY_KEY.get(x.placeKey) : undefined;
    if (!x.placeKey) return x.lat === undefined || x.lng === undefined;
    return p ? !p.pinRecommended : false;
  });
}

function countryClickData(spec: Room2CountryMapSpec): Record<string, unknown> {
  const first = spec.entries[0];
  const placeKey = spec.entries.length === 1 && first.placeKey ? first.placeKey : undefined;
  return { exhibit: "archiveRoom2Map", region: "international", placeKey };
}

export function drawWorldFractureArt(width: number, height: number): Room2PanelArt {
  const W = 3680;
  const H = Math.round((W * height) / width);
  const [canvas, g] = makeCanvas(W, H);
  const shapes: Room2HitShape[] = [];

  const paint = () => {
    shapes.length = 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    parchmentBackground(g, W, H);
    const headH = 104;
    const keepers = new Set<number>();
    for (const c of ROOM2_COUNTRY_MAPS) for (const e of c.entries) keepers.add(e.keeperRank);
    panelHeader(g, W, "FRACTURED WORLD MAP", "22 COUNTRIES  ·  AMERICAN GOALKEEPERS FROM OUTSIDE THE U.S.", keepers.size + " KEEPERS", headH);

    // Legend strip along the bottom.
    const legH = 196;
    const legX = 36;
    const legY = H - 36 - legH;
    const legW = W - 72;

    const mapX = 36;
    const mapY = 16 + headH + 26;
    const mapW = W - 72;
    const mapH = legY - 22 - mapY;

    // Ocean
    const ocean = g.createLinearGradient(0, mapY, 0, mapY + mapH);
    ocean.addColorStop(0, "#e6ebe7");
    ocean.addColorStop(1, "#dbe3e0");
    g.fillStyle = ocean;
    g.fillRect(mapX, mapY, mapW, mapH);

    // Fit the world (excluding Antarctica) .
    const contextFC = {
      type: "FeatureCollection",
      features: COUNTRY_CONTEXT.features.filter((f) => f.properties.name !== "Antarctica"),
    } as unknown as GeoPermissibleObjects;
    const proj = geoNaturalEarth1();
    proj.fitExtent([[mapX + 30, mapY + 16], [mapX + mapW - 30, mapY + mapH - 16]], contextFC);
    proj.clipExtent([[mapX, mapY], [mapX + mapW, mapY + mapH]]);

    g.save();
    g.beginPath();
    g.rect(mapX, mapY, mapW, mapH);
    g.clip();

    // Graticule
    const gp = geoPath(proj, g);
    g.beginPath();
    gp(geoGraticule10());
    g.strokeStyle = "rgba(120, 140, 134, 0.22)";
    g.lineWidth = 1.4;
    g.stroke();

    // Faint continent context
    for (const f of COUNTRY_CONTEXT.features) {
      if (f.properties.name === "Antarctica") continue;
      g.beginPath();
      gp(f as unknown as GeoPermissibleObjects);
      g.fillStyle = "#efe8da";
      g.fill();
      g.strokeStyle = "#d3c8b3";
      g.lineWidth = 1.2;
      g.stroke();
    }

    // European cluster enlargement: scale the European fracture pieces about the cluster centre.
    const europe = ROOM2_COUNTRY_MAPS.filter((c) => c.region === "europe");
    const euFC = {
      type: "FeatureCollection",
      features: europe.map((c) => countryFeatureForDisplay(c.outline)).filter(Boolean),
    } as unknown as GeoPermissibleObjects;
    const euB = geoPath(proj).bounds(euFC);
    const euC: [number, number] = [(euB[0][0] + euB[1][0]) / 2, (euB[0][1] + euB[1][1]) / 2];
    const EU_SCALE = 1.0;

    type Piece = {
      spec: Room2CountryMapSpec;
      f: GeoPermissibleObjects;
      m: DOMMatrix;
      centroid: [number, number];
      path: Path2D;
      bounds: Box;
    };
    const pieces: Piece[] = [];
    for (const spec of ROOM2_COUNTRY_MAPS) {
      const f = countryFeatureForDisplay(spec.outline);
      if (!f) continue;
      const isEu = spec.region === "europe";
      const c0 = geoPath(proj).centroid(f);
      // group transform
      const group = new DOMMatrix();
      if (isEu && EU_SCALE !== 1) {
        group.translateSelf(euC[0], euC[1]).scaleSelf(EU_SCALE, EU_SCALE).translateSelf(-euC[0], -euC[1]);
      }
      const cg = group.transformPoint(new DOMPoint(c0[0], c0[1]));
      // fracture shrink about own centroid
      const k = 0.9;
      const m = new DOMMatrix().translateSelf(cg.x, cg.y).scaleSelf(k, k).translateSelf(-cg.x, -cg.y).multiplySelf(group);
      const path = featurePath(proj, f, m);
      pieces.push({ spec, f, m, centroid: [cg.x, cg.y], path, bounds: [0, 0, 0, 0] });
    }

    // Drop shadows + parchment cut edge + brass rim
    for (const P of pieces) {
      g.save();
      g.shadowColor = "rgba(60, 42, 28, 0.42)";
      g.shadowBlur = 16;
      g.shadowOffsetX = 6;
      g.shadowOffsetY = 8;
      g.fillStyle = "#fbf7ee";
      g.fill(P.path);
      g.restore();
    }
    for (const P of pieces) {
      g.strokeStyle = "#fbf7ee";
      g.lineWidth = 9;
      g.lineJoin = "round";
      g.stroke(P.path);
      g.strokeStyle = ROOM2_PALETTE.brushedBrass;
      g.lineWidth = 3;
      g.stroke(P.path);
      const only = countryOnlyRecord(P.spec);
      g.fillStyle = only ? "#c9a86a" : "#d3c19a";
      g.fill(P.path);
      g.strokeStyle = ROOM2_PALETTE.walnut;
      g.lineWidth = 1.8;
      g.stroke(P.path);
      shapes.push({ path: P.path, data: countryClickData(P.spec) });
    }

    const xform = (P: Piece, pt: [number, number]): [number, number] => {
      const q = P.m.transformPoint(new DOMPoint(pt[0], pt[1]));
      return [q.x, q.y];
    };

    // Pins
    const labelBoxes: Box[] = [];
    const pinLabels: Array<{ x: number; y: number; text: string; piece: Piece }> = [];
    for (const P of pieces) {
      const placed: Array<[number, number]> = [];
      for (const en of P.spec.entries) {
        let lat = en.lat, lng = en.lng;
        const p = en.placeKey ? ROOM2_PLACE_BY_KEY.get(en.placeKey) : undefined;
        if (p && p.pinRecommended) { lat = p.lat; lng = p.lng; }
        if (lat === undefined || lng === undefined) continue;
        if (p && !p.pinRecommended) continue;
        const raw = proj([lng, lat]);
        if (!raw) continue;
        const pt = xform(P, [raw[0], raw[1]]);
        if (placed.some((q) => Math.hypot(q[0] - pt[0], q[1] - pt[1]) < 3)) continue;
        placed.push(pt);
        g.beginPath();
        g.arc(pt[0], pt[1], 13, 0, Math.PI * 2);
        g.fillStyle = "rgba(179, 154, 98, 0.42)";
        g.fill();
        g.beginPath();
        g.arc(pt[0], pt[1], 8, 0, Math.PI * 2);
        g.fillStyle = ROOM2_PALETTE.sagePatinaDark;
        g.fill();
        g.strokeStyle = "#faf6ee";
        g.lineWidth = 2.2;
        g.stroke();
        labelBoxes.push([pt[0] - 13, pt[1] - 13, pt[0] + 13, pt[1] + 13]);
        pinLabels.push({ x: pt[0], y: pt[1], text: en.label, piece: P });
      }
    }
    g.restore();

    // Country labels with leader lines, placed outside pieces where possible.
    g.textBaseline = "middle";
    type CL = { P: Piece; text: string; w: number; h: number };
    const cls: CL[] = [];
    for (const P of pieces) {
      const text = P.spec.title;
      g.font = "700 25px " + SANS;
      cls.push({ P, text, w: g.measureText(text).width + 18, h: 34 });
    }
    // place bigger / less crowded first: Americas & others first, then Europe
    // European countries are labelled on the enlarged Europe callout instead.
    const order = cls.filter((c) => c.P.spec.region !== "europe");
    for (const C of order) {
      const [cx, cy] = C.P.centroid;
      let best: { x: number; y: number; b: Box } | null = null;
      const dirs: Array<[number, number]> = [[0, -1], [0, 1], [1, 0], [-1, 0], [0.8, -0.7], [-0.8, -0.7], [0.8, 0.7], [-0.8, 0.7], [0.4, -1], [-0.4, -1], [1, -0.3], [-1, -0.3]];
      outer: for (let dist = 0; dist <= 260; dist += 14) {
        for (const [dx, dy] of dist === 0 ? [[0, 0] as [number, number]] : dirs) {
          const len = Math.hypot(dx, dy) || 1;
          const lx = cx + (dx / len) * dist;
          const ly = cy + (dy / len) * dist;
          const b: Box = [lx - C.w / 2, ly - C.h / 2, lx + C.w / 2, ly + C.h / 2];
          if (b[0] < mapX + 6 || b[2] > mapX + mapW - 6 || b[1] < mapY + 6 || b[3] > mapY + mapH - 6) continue;
          if (labelBoxes.some((o) => overlaps(b, o))) continue;
          if (dist === 0) {
            // inside label only if the whole label box lies within the piece
            const corners: Array<[number, number]> = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]];
            if (!corners.every(([x, y]) => g.isPointInPath(C.P.path, x, y))) continue;
          } else {
            // outside label must not sit on another piece
            let onPiece = false;
            for (const Q of pieces) {
              if ([[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]], [lx, ly]].some(([x, y]) => g.isPointInPath(Q.path, x, y))) { onPiece = true; break; }
            }
            if (onPiece) continue;
          }
          best = { x: lx, y: ly, b };
          break outer;
        }
      }
      if (!best) {
        best = { x: cx, y: cy, b: [cx - C.w / 2, cy - C.h / 2, cx + C.w / 2, cy + C.h / 2] };
      }
      labelBoxes.push(best.b);
      const outside = Math.hypot(best.x - cx, best.y - cy) > 2;
      if (outside) {
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(best.x, best.y);
        g.strokeStyle = "rgba(75, 53, 36, 0.7)";
        g.lineWidth = 2;
        g.stroke();
      }
      g.fillStyle = outside ? "rgba(253, 250, 243, 0.95)" : "rgba(253, 250, 243, 0.0)";
      if (outside) {
        g.fillRect(best.b[0], best.b[1], C.w, C.h);
        g.strokeStyle = "rgba(179, 154, 98, 0.85)";
        g.lineWidth = 1.6;
        g.strokeRect(best.b[0], best.b[1], C.w, C.h);
        // clicking the label selects the country too
        const lp = new Path2D();
        lp.rect(best.b[0], best.b[1], C.w, C.h);
        shapes.push({ path: lp, data: countryClickData(C.P.spec) });
      }
      g.textAlign = "center";
      if (outside) {
        g.fillStyle = ROOM2_PALETTE.walnutDark;
        g.font = "700 25px " + SANS;
        g.fillText(C.text, best.x, best.y + 1);
      } else {
        g.font = "700 25px " + SANS;
        haloText(g, C.text, best.x, best.y + 1, ROOM2_PALETTE.walnutDark, "rgba(253, 250, 243, 0.88)", 6);
      }
    }

    // ---------------- Europe callout: enlarged fractured European pieces ----------------
    {
      const cb: Box = [mapX + 60, mapY + mapH * 0.40, mapX + 1180, mapY + mapH - 36];
      g.save();
      g.shadowColor = "rgba(60, 42, 28, 0.30)";
      g.shadowBlur = 18;
      g.shadowOffsetY = 6;
      g.fillStyle = "#e4eae7";
      g.fillRect(cb[0], cb[1], cb[2] - cb[0], cb[3] - cb[1]);
      g.restore();
      g.strokeStyle = ROOM2_PALETTE.brushedBrass;
      g.lineWidth = 4;
      g.strokeRect(cb[0], cb[1], cb[2] - cb[0], cb[3] - cb[1]);
      g.strokeStyle = "rgba(251, 247, 238, 0.9)";
      g.lineWidth = 2;
      g.strokeRect(cb[0] + 7, cb[1] + 7, cb[2] - cb[0] - 14, cb[3] - cb[1] - 14);

      // Title band
      g.fillStyle = ROOM2_PALETTE.sagePatina;
      g.fillRect(cb[0] + 10, cb[1] + 10, cb[2] - cb[0] - 20, 52);
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillStyle = "#f8f4ec";
      g.font = "700 30px " + SANS;
      g.fillText("EUROPE", cb[0] + 30, cb[1] + 37);
      g.fillStyle = "#d9cdb5";
      g.font = "600 22px " + SANS;
      g.fillText("ENLARGED DETAIL  ·  14 COUNTRIES", cb[0] + 160, cb[1] + 38);

      const euSpecs = ROOM2_COUNTRY_MAPS.filter((c) => c.region === "europe");
      const euProj = geoMercator();
      euProj.fitExtent([[cb[0] + 210, cb[1] + 130], [cb[2] - 210, cb[3] - 100]], euFC);
      g.save();
      g.beginPath();
      g.rect(cb[0] + 8, cb[1] + 64, cb[2] - cb[0] - 16, cb[3] - cb[1] - 72);
      g.clip();
      const ep = geoPath(euProj, g);
      for (const f of COUNTRY_CONTEXT.features) {
        g.beginPath();
        ep(f as unknown as GeoPermissibleObjects);
        g.fillStyle = "#efe8da";
        g.fill();
        g.strokeStyle = "#d3c8b3";
        g.lineWidth = 1.2;
        g.stroke();
      }
      type EP = { spec: Room2CountryMapSpec; path: Path2D; m: DOMMatrix; c: [number, number] };
      const eps: EP[] = [];
      for (const spec of euSpecs) {
        const f = countryFeatureForDisplay(spec.outline);
        if (!f) continue;
        const c0 = geoPath(euProj).centroid(f);
        const k = 0.93;
        const m = new DOMMatrix().translateSelf(c0[0], c0[1]).scaleSelf(k, k).translateSelf(-c0[0], -c0[1]);
        eps.push({ spec, path: featurePath(euProj, f, m), m, c: [c0[0], c0[1]] });
      }
      for (const P of eps) {
        g.save();
        g.shadowColor = "rgba(60, 42, 28, 0.42)";
        g.shadowBlur = 14;
        g.shadowOffsetX = 5;
        g.shadowOffsetY = 7;
        g.fillStyle = "#fbf7ee";
        g.fill(P.path);
        g.restore();
      }
      for (const P of eps) {
        g.lineJoin = "round";
        g.strokeStyle = "#fbf7ee";
        g.lineWidth = 8;
        g.stroke(P.path);
        g.strokeStyle = ROOM2_PALETTE.brushedBrass;
        g.lineWidth = 3;
        g.stroke(P.path);
        g.fillStyle = countryOnlyRecord(P.spec) ? "#c9a86a" : "#d3c19a";
        g.fill(P.path);
        g.strokeStyle = ROOM2_PALETTE.walnut;
        g.lineWidth = 1.8;
        g.stroke(P.path);
        shapes.push({ path: P.path, data: countryClickData(P.spec) });
      }
      const euBoxes: Box[] = [];
      for (const P of eps) {
        const placed: Array<[number, number]> = [];
        for (const en of P.spec.entries) {
          let lat = en.lat, lng = en.lng;
          const p = en.placeKey ? ROOM2_PLACE_BY_KEY.get(en.placeKey) : undefined;
          if (p && p.pinRecommended) { lat = p.lat; lng = p.lng; }
          if (lat === undefined || lng === undefined) continue;
          if (p && !p.pinRecommended) continue;
          const raw = euProj([lng, lat]);
          if (!raw) continue;
          const q = P.m.transformPoint(new DOMPoint(raw[0], raw[1]));
          if (placed.some((o) => Math.hypot(o[0] - q.x, o[1] - q.y) < 3)) continue;
          placed.push([q.x, q.y]);
          g.beginPath();
          g.arc(q.x, q.y, 12, 0, Math.PI * 2);
          g.fillStyle = "rgba(179, 154, 98, 0.42)";
          g.fill();
          g.beginPath();
          g.arc(q.x, q.y, 7.5, 0, Math.PI * 2);
          g.fillStyle = ROOM2_PALETTE.sagePatinaDark;
          g.fill();
          g.strokeStyle = "#faf6ee";
          g.lineWidth = 2.2;
          g.stroke();
          euBoxes.push([q.x - 12, q.y - 12, q.x + 12, q.y + 12]);
        }
      }
      g.restore();

      // Labels around the callout
      const inner: Box = [cb[0] + 12, cb[1] + 70, cb[2] - 12, cb[3] - 12];
      const centre: [number, number] = [(cb[0] + cb[2]) / 2, (cb[1] + 64 + cb[3]) / 2];
      const sorted = [...eps].sort((a, b) => Math.atan2(a.c[1] - centre[1], a.c[0] - centre[0]) - Math.atan2(b.c[1] - centre[1], b.c[0] - centre[0]));
      for (const P of sorted) {
        const text = P.spec.title;
        g.font = "700 24px " + SANS;
        const w = g.measureText(text).width + 18;
        const h = 34;
        const [cx, cy] = P.c;
        let best: { x: number; y: number; b: Box } | null = null;
        const dirs: Array<[number, number]> = [];
        const base = Math.atan2(cy - centre[1], cx - centre[0]);
        for (let i = 0; i < 16; i++) {
          const a = base + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
          dirs.push([Math.cos(a), Math.sin(a)]);
        }
        outer2: for (let dist = 0; dist <= 520; dist += 12) {
          for (const [dx, dy] of dist === 0 ? [[0, 0] as [number, number]] : dirs) {
            const lx = cx + dx * dist;
            const ly = cy + dy * dist;
            const b: Box = [lx - w / 2, ly - h / 2, lx + w / 2, ly + h / 2];
            if (b[0] < inner[0] || b[2] > inner[2] || b[1] < inner[1] || b[3] > inner[3]) continue;
            if (euBoxes.some((o) => overlaps(b, o))) continue;
            const pts: Array<[number, number]> = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]], [lx, ly]];
            if (dist === 0) {
              if (!pts.slice(0, 4).every(([x, y]) => g.isPointInPath(P.path, x, y))) continue;
            } else if (eps.some((Q) => pts.some(([x, y]) => g.isPointInPath(Q.path, x, y)))) continue;
            best = { x: lx, y: ly, b };
            break outer2;
          }
        }
        if (!best) best = { x: cx, y: cy, b: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2] };
        euBoxes.push(best.b);
        const outside = Math.hypot(best.x - cx, best.y - cy) > 2;
        g.textAlign = "center";
        g.textBaseline = "middle";
        if (outside) {
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(best.x, best.y);
          g.strokeStyle = "rgba(75, 53, 36, 0.7)";
          g.lineWidth = 2;
          g.stroke();
          g.fillStyle = "rgba(253, 250, 243, 0.95)";
          g.fillRect(best.b[0], best.b[1], w, h);
          g.strokeStyle = "rgba(179, 154, 98, 0.85)";
          g.lineWidth = 1.6;
          g.strokeRect(best.b[0], best.b[1], w, h);
          const lp = new Path2D();
          lp.rect(best.b[0], best.b[1], w, h);
          shapes.push({ path: lp, data: countryClickData(P.spec) });
          g.fillStyle = ROOM2_PALETTE.walnutDark;
          g.fillText(text, best.x, best.y + 1);
        } else {
          haloText(g, text, best.x, best.y + 1, ROOM2_PALETTE.walnutDark, "rgba(253, 250, 243, 0.88)", 6);
        }
      }

      // Locator: dashed outline around the European cluster on the main map + "EUROPE" tag.
      const pad = 26;
      const lb: Box = [euB[0][0] - pad, euB[0][1] - pad, euB[1][0] + pad, euB[1][1] + pad];
      g.save();
      g.setLineDash([10, 8]);
      g.strokeStyle = "rgba(107, 78, 54, 0.75)";
      g.lineWidth = 2.5;
      g.strokeRect(lb[0], lb[1], lb[2] - lb[0], lb[3] - lb[1]);
      // connector from locator to callout
      g.beginPath();
      g.moveTo(lb[0], (lb[1] + lb[3]) / 2);
      g.lineTo(cb[2], cb[1] + 40);
      g.strokeStyle = "rgba(107, 78, 54, 0.55)";
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();
      g.font = "700 22px " + SANS;
      const tag = "EUROPE";
      const tw = g.measureText(tag).width + 16;
      g.fillStyle = "rgba(253, 250, 243, 0.95)";
      g.fillRect(lb[0] - tw - 6, lb[1] - 14, tw, 30);
      g.strokeStyle = "rgba(179, 154, 98, 0.85)";
      g.lineWidth = 1.5;
      g.strokeRect(lb[0] - tw - 6, lb[1] - 14, tw, 30);
      g.textAlign = "center";
      g.fillStyle = ROOM2_PALETTE.walnutDark;
      g.fillText(tag, lb[0] - tw / 2 - 6, lb[1] + 2);
      labelBoxes.push(cb);
    }

    g.strokeStyle = "rgba(179, 154, 98, 0.55)";
    g.lineWidth = 2;
    g.strokeRect(mapX, mapY, mapW, mapH);

    // ---------------- Bottom legend: 22 countries with keepers ----------------
    g.fillStyle = "#ebe3d3";
    g.fillRect(legX, legY, legW, legH);
    g.strokeStyle = "rgba(179, 154, 98, 0.6)";
    g.lineWidth = 2;
    g.strokeRect(legX, legY, legW, legH);
    const cols = 8;
    const rows = 3;
    const colW = legW / cols;
    const rowH = legH / rows;
    // Order: Europe first (14), then others (8) -> 22 -> fill column-major? Use row-major in source order.
    ROOM2_COUNTRY_MAPS.forEach((spec, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = legX + col * colW;
      const y = legY + row * rowH;
      const only = countryOnlyRecord(spec);
      // mini chip
      g.fillStyle = only ? "#c9a86a" : "#d3c19a";
      g.fillRect(x + 16, y + rowH / 2 - 13, 26, 26);
      g.strokeStyle = ROOM2_PALETTE.brushedBrass;
      g.lineWidth = 2.4;
      g.strokeRect(x + 16, y + rowH / 2 - 13, 26, 26);
      g.textAlign = "left";
      g.textBaseline = "middle";
      const title = spec.title.charAt(0) + spec.title.slice(1).toLowerCase();
      g.fillStyle = ROOM2_PALETTE.ink;
      g.font = "700 24px " + SANS;
      g.fillText(title, x + 54, y + rowH * 0.32);
      const names = Array.from(new Set(spec.entries.map((e) => e.keeperName)));
      const line = names.join(", ");
      g.fillStyle = ROOM2_PALETTE.inkMuted;
      fitFont(g, line, 500, 20, colW - 70);
      g.fillText(line, x + 54, y + rowH * 0.7);
      const rp = new Path2D();
      rp.rect(x, y, colW, rowH);
      shapes.push({ path: rp, data: countryClickData(spec) });
      if (col > 0) {
        g.strokeStyle = "rgba(179, 154, 98, 0.3)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, y + 10);
        g.lineTo(x, y + rowH - 10);
        g.stroke();
      }
    });
  };

  paint();
  const texture = toTexture(canvas);
  redrawWhenFontsReady(canvas, texture, paint);
  return { texture, resolve: makeResolver(canvas, shapes), canvas };
}

// ===========================================================================
// SIX FRACTURED WORLD SECTIONS (Billy V, t1236u)
// ===========================================================================

import type { Room2WorldSectionSpec } from "./archiveRoom2CountryMaps";

const EUROPE_CONTEXT = new Set([
  "Iceland", "Ireland", "Norway", "Finland", "Estonia", "Latvia", "Lithuania", "Belarus", "Moldova", "Romania",
  "Bulgaria", "Greece", "Albania", "Macedonia", "Montenegro", "Kosovo", "Bosnia and Herz.", "Slovenia", "Slovakia",
  "Czechia", "Belgium", "Netherlands", "Luxembourg", "Portugal", "Spain", "Italy", "Wales", "Russia", "Turkey",
  "Cyprus", "N. Cyprus", "Malta",
]);
const AFRICA_CONTEXT = new Set([
  "W. Sahara", "Morocco", "Algeria", "Tunisia", "Libya", "Egypt", "Mauritania", "Mali", "Niger", "Chad", "Sudan",
  "S. Sudan", "Eritrea", "Djibouti", "Somalia", "Somaliland", "Ethiopia", "Senegal", "Gambia", "Guinea-Bissau",
  "Guinea", "Sierra Leone", "Liberia", "Côte d'Ivoire", "Ghana", "Togo", "Benin", "Nigeria", "Burkina Faso",
  "Cameroon", "Central African Rep.", "Eq. Guinea", "Gabon", "Congo", "Dem. Rep. Congo", "Uganda", "Kenya",
  "Rwanda", "Burundi", "Tanzania", "Angola", "Zambia", "Malawi", "Zimbabwe", "Botswana", "Namibia", "Lesotho",
  "eSwatini", "Madagascar",
]);
const ASIA_CONTEXT = new Set([
  "Russia", "Kazakhstan", "Uzbekistan", "Turkmenistan", "Kyrgyzstan", "Tajikistan", "Mongolia", "North Korea",
  "South Korea", "Japan", "Taiwan", "Philippines", "Vietnam", "Laos", "Cambodia", "Thailand", "Myanmar",
  "Malaysia", "Brunei", "Indonesia", "India", "Pakistan", "Afghanistan", "Nepal", "Bhutan", "Bangladesh",
  "Sri Lanka", "Iran", "Iraq", "Syria", "Jordan", "Israel", "Palestine", "Lebanon", "Saudi Arabia", "Yemen",
  "Oman", "United Arab Emirates", "Qatar", "Kuwait", "Turkey", "Armenia", "Azerbaijan", "Georgia", "Timor-Leste",
]);
const SOUTH_AMERICA_CONTEXT = new Set([
  "Argentina", "Chile", "Uruguay", "Paraguay", "Bolivia", "Peru", "Ecuador", "Guyana", "Suriname",
  "Falkland Is.", "Trinidad and Tobago",
]);
const CENTRAL_AMERICA_CARIBBEAN = new Set([
  "Guatemala", "Belize", "Honduras", "El Salvador", "Nicaragua", "Costa Rica", "Panama", "Cuba", "Jamaica",
  "Haiti", "Dominican Rep.", "Puerto Rico", "Bahamas",
]);

/**
 * One fractured section of the world map. Each section gets its own projection fitted to its own
 * geography, so Europe is drawn at natural proportions. Represented countries are drawn as raised,
 * slightly separated "fractured" pieces; neighbouring countries are faint context.
 */
export function drawWorldSectionArt(section: Room2WorldSectionSpec): Room2PanelArt {
  const W = 2400;
  const H = Math.round((W * section.height) / section.width);
  const [canvas, g] = makeCanvas(W, H);
  const shapes: Room2HitShape[] = [];
  const specs = section.countryIds
    .map((id) => ROOM2_COUNTRY_MAPS.find((c) => c.id === id))
    .filter((c): c is Room2CountryMapSpec => !!c);

  const paint = () => {
    shapes.length = 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    parchmentBackground(g, W, H);
    const headH = 96;
    const keepers = new Set<number>();
    for (const c of specs) for (const e of c.entries) keepers.add(e.keeperRank);
    const nC = specs.length;
    panelHeader(
      g,
      W,
      section.title,
      nC + (nC === 1 ? " COUNTRY" : " COUNTRIES"),
      keepers.size + (keepers.size === 1 ? " KEEPER" : " KEEPERS"),
      headH,
    );

    // Footer legend: this section's countries and keepers.
    const legRows = nC > 8 ? 2 : 1;
    const legCols = Math.ceil(nC / legRows);
    const legH = legRows === 2 ? 176 : 104;
    const legX = 36;
    const legY = H - 36 - legH;
    const legW = W - 72;

    const mapX = 36;
    const mapY = 16 + headH + 24;
    const mapW = W - 72;
    const mapH = legY - 20 - mapY;

    const ocean = g.createLinearGradient(0, mapY, 0, mapY + mapH);
    ocean.addColorStop(0, "#e6ebe7");
    ocean.addColorStop(1, "#dbe3e0");
    g.fillStyle = ocean;
    g.fillRect(mapX, mapY, mapW, mapH);

    const repFeatures = specs.map((c) => countryFeatureForDisplay(c.outline)).filter(Boolean) as GeoPermissibleObjects[];
    const ctxOf = (f: { properties: { name: string } }) => f.properties.name;
    let contextNames: Set<string>;
    let fitFeatures: GeoPermissibleObjects[];
    const ctx = (set: Set<string>) => COUNTRY_CONTEXT.features.filter((f) => set.has(ctxOf(f))) as unknown as GeoPermissibleObjects[];
    switch (section.id) {
      case "europe":
        contextNames = EUROPE_CONTEXT;
        fitFeatures = repFeatures;
        break;
      case "africa":
        contextNames = AFRICA_CONTEXT;
        fitFeatures = [...ctx(AFRICA_CONTEXT), ...repFeatures];
        break;
      case "asia":
        contextNames = ASIA_CONTEXT;
        // Fit to China (Russia's antimeridian span would blow the fit out to the whole world).
        fitFeatures = repFeatures;
        break;
      case "south-america":
        contextNames = SOUTH_AMERICA_CONTEXT;
        fitFeatures = [...ctx(SOUTH_AMERICA_CONTEXT), ...repFeatures];
        break;
      case "canada":
        contextNames = new Set(["United States of America", "Greenland"]);
        fitFeatures = repFeatures;
        break;
      default:
        // Mexico: show Mexico with the southern U.S., Central America and the Caribbean as context.
        contextNames = new Set(["United States of America", "Guatemala", "Belize", "Honduras", "El Salvador", "Nicaragua", "Costa Rica", "Panama", "Cuba"]);
        fitFeatures = repFeatures;
        break;
    }
    const fitFC = { type: "FeatureCollection", features: fitFeatures } as unknown as GeoPermissibleObjects;
    const proj = section.id === "asia" ? geoNaturalEarth1() : geoMercator();
    const padX = section.id === "europe" ? 250 : section.id === "canada" ? 120 : section.id === "asia" ? 520 : 90;
    const padY = section.id === "europe" ? 70 : section.id === "asia" ? 150 : 56;
    proj.fitExtent([[mapX + padX, mapY + padY], [mapX + mapW - padX, mapY + mapH - padY]], fitFC);
    proj.clipExtent([[mapX, mapY], [mapX + mapW, mapY + mapH]]);

    g.save();
    g.beginPath();
    g.rect(mapX, mapY, mapW, mapH);
    g.clip();

    const gp = geoPath(proj, g);
    g.beginPath();
    gp(geoGraticule10());
    g.strokeStyle = "rgba(120, 140, 134, 0.22)";
    g.lineWidth = 1.4;
    g.stroke();

    const repOutlines = new Set(specs.map((s) => s.outline));
    for (const f of COUNTRY_CONTEXT.features) {
      const n = f.properties.name;
      if (n === "Antarctica" || repOutlines.has(n)) continue;
      const inCtx = contextNames.has(n) || n === "United States of America" || CENTRAL_AMERICA_CARIBBEAN.has(n)
        || EUROPE_CONTEXT.has(n) || AFRICA_CONTEXT.has(n) || ASIA_CONTEXT.has(n) || SOUTH_AMERICA_CONTEXT.has(n)
        || n === "Canada" || n === "Mexico" || n === "Greenland";
      if (!inCtx) continue;
      g.beginPath();
      gp(f as unknown as GeoPermissibleObjects);
      g.fillStyle = "#efe8da";
      g.fill();
      g.strokeStyle = "#d3c8b3";
      g.lineWidth = 1.2;
      g.stroke();
    }

    type Piece = { spec: Room2CountryMapSpec; m: DOMMatrix; centroid: [number, number]; path: Path2D };
    const pieces: Piece[] = [];
    const k = section.id === "europe" ? 0.9 : 0.965;
    for (const spec of specs) {
      const f = countryFeatureForDisplay(spec.outline);
      if (!f) continue;
      const c0 = geoPath(proj).centroid(f);
      const m = new DOMMatrix().translateSelf(c0[0], c0[1]).scaleSelf(k, k).translateSelf(-c0[0], -c0[1]);
      pieces.push({ spec, m, centroid: [c0[0], c0[1]], path: featurePath(proj, f, m) });
    }
    for (const P of pieces) {
      g.save();
      g.shadowColor = "rgba(60, 42, 28, 0.42)";
      g.shadowBlur = 16;
      g.shadowOffsetX = 6;
      g.shadowOffsetY = 8;
      g.fillStyle = "#fbf7ee";
      g.fill(P.path);
      g.restore();
    }
    for (const P of pieces) {
      g.lineJoin = "round";
      g.strokeStyle = "#fbf7ee";
      g.lineWidth = 9;
      g.stroke(P.path);
      g.strokeStyle = ROOM2_PALETTE.brushedBrass;
      g.lineWidth = 3;
      g.stroke(P.path);
      g.fillStyle = countryOnlyRecord(P.spec) ? "#c9a86a" : "#d3c19a";
      g.fill(P.path);
      g.strokeStyle = ROOM2_PALETTE.walnut;
      g.lineWidth = 1.8;
      g.stroke(P.path);
      shapes.push({ path: P.path, data: countryClickData(P.spec) });
    }

    const labelBoxes: Box[] = [];
    const pinLabels: Array<{ x: number; y: number; text: string }> = [];
    for (const P of pieces) {
      const placed: Array<[number, number]> = [];
      for (const en of P.spec.entries) {
        let lat = en.lat, lng = en.lng;
        const p = en.placeKey ? ROOM2_PLACE_BY_KEY.get(en.placeKey) : undefined;
        if (p && p.pinRecommended) { lat = p.lat; lng = p.lng; }
        if (lat === undefined || lng === undefined) continue;
        if (p && !p.pinRecommended) continue;
        const raw = proj([lng, lat]);
        if (!raw) continue;
        const q = P.m.transformPoint(new DOMPoint(raw[0], raw[1]));
        if (placed.some((o) => Math.hypot(o[0] - q.x, o[1] - q.y) < 3)) continue;
        placed.push([q.x, q.y]);
        g.beginPath();
        g.arc(q.x, q.y, 15, 0, Math.PI * 2);
        g.fillStyle = "rgba(179, 154, 98, 0.42)";
        g.fill();
        g.beginPath();
        g.arc(q.x, q.y, 9, 0, Math.PI * 2);
        g.fillStyle = ROOM2_PALETTE.sagePatinaDark;
        g.fill();
        g.strokeStyle = "#faf6ee";
        g.lineWidth = 2.4;
        g.stroke();
        labelBoxes.push([q.x - 15, q.y - 15, q.x + 15, q.y + 15]);
        pinLabels.push({ x: q.x, y: q.y, text: en.label });
      }
    }
    g.restore();

    // Country labels: inside the piece when it fits, otherwise outside with a leader line.
    g.textBaseline = "middle";
    const fontPx = section.id === "europe" ? 30 : 34;
    const centre: [number, number] = [mapX + mapW / 2, mapY + mapH / 2];
    const sorted = [...pieces].sort((a, b) => Math.atan2(a.centroid[1] - centre[1], a.centroid[0] - centre[0]) - Math.atan2(b.centroid[1] - centre[1], b.centroid[0] - centre[0]));
    for (const P of sorted) {
      const text = P.spec.title;
      g.font = "700 " + fontPx + "px " + SANS;
      const w = g.measureText(text).width + 20;
      const h = fontPx + 12;
      const [cx, cy] = P.centroid;
      const dirs: Array<[number, number]> = [];
      const base = Math.atan2(cy - centre[1], cx - centre[0]);
      for (let i = 0; i < 24; i++) {
        const a = base + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
        dirs.push([Math.cos(a), Math.sin(a)]);
      }
      let best: { x: number; y: number; b: Box } | null = null;
      outer: for (let dist = 0; dist <= 700; dist += 12) {
        for (const [dx, dy] of dist === 0 ? [[0, 0] as [number, number]] : dirs) {
          const lx = cx + dx * dist;
          const ly = cy + dy * dist;
          const b: Box = [lx - w / 2, ly - h / 2, lx + w / 2, ly + h / 2];
          if (b[0] < mapX + 8 || b[2] > mapX + mapW - 8 || b[1] < mapY + 8 || b[3] > mapY + mapH - 8) continue;
          if (labelBoxes.some((o) => overlaps(b, o))) continue;
          const pts: Array<[number, number]> = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]], [lx, ly]];
          if (dist === 0) {
            if (!pts.slice(0, 4).every(([x, y]) => g.isPointInPath(P.path, x, y))) continue;
          } else if (pieces.some((Q) => pts.some(([x, y]) => g.isPointInPath(Q.path, x, y)))) continue;
          best = { x: lx, y: ly, b };
          break outer;
        }
      }
      if (!best) best = { x: cx, y: cy, b: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2] };
      labelBoxes.push(best.b);
      const outside = Math.hypot(best.x - cx, best.y - cy) > 2;
      g.textAlign = "center";
      if (outside) {
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(best.x, best.y);
        g.strokeStyle = "rgba(75, 53, 36, 0.7)";
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = "rgba(253, 250, 243, 0.95)";
        g.fillRect(best.b[0], best.b[1], w, h);
        g.strokeStyle = "rgba(179, 154, 98, 0.85)";
        g.lineWidth = 1.6;
        g.strokeRect(best.b[0], best.b[1], w, h);
        const lp = new Path2D();
        lp.rect(best.b[0], best.b[1], w, h);
        shapes.push({ path: lp, data: countryClickData(P.spec) });
        g.fillStyle = ROOM2_PALETTE.walnutDark;
        g.fillText(text, best.x, best.y + 1);
      } else {
        haloText(g, text, best.x, best.y + 1, ROOM2_PALETTE.walnutDark, "rgba(253, 250, 243, 0.88)", 6);
      }
    }

    // City labels beside pins (skip when they would collide with a country label).
    g.font = "600 24px " + SANS;
    for (const L of pinLabels) {
      const w = g.measureText(L.text).width;
      const cands: Array<[number, number, CanvasTextAlign]> = [
        [L.x + 18, L.y, "left"], [L.x - 18, L.y, "right"], [L.x, L.y - 30, "center"], [L.x, L.y + 30, "center"],
      ];
      for (const [x, y, align] of cands) {
        const x0 = align === "left" ? x : align === "right" ? x - w : x - w / 2;
        const b: Box = [x0 - 4, y - 15, x0 + w + 4, y + 15];
        if (b[0] < mapX + 4 || b[2] > mapX + mapW - 4 || b[1] < mapY + 4 || b[3] > mapY + mapH - 4) continue;
        if (labelBoxes.some((o) => overlaps(b, o))) continue;
        labelBoxes.push(b);
        g.textAlign = align;
        haloText(g, L.text, x, y, ROOM2_PALETTE.ink, "rgba(253, 250, 243, 0.9)", 6);
        break;
      }
    }

    g.strokeStyle = "rgba(179, 154, 98, 0.55)";
    g.lineWidth = 2;
    g.strokeRect(mapX, mapY, mapW, mapH);

    // Footer legend
    g.fillStyle = "#ebe3d3";
    g.fillRect(legX, legY, legW, legH);
    g.strokeStyle = "rgba(179, 154, 98, 0.6)";
    g.lineWidth = 2;
    g.strokeRect(legX, legY, legW, legH);
    const colW = legW / legCols;
    const rowH = legH / legRows;
    specs.forEach((spec, i) => {
      const col = i % legCols;
      const row = Math.floor(i / legCols);
      const x = legX + col * colW;
      const y = legY + row * rowH;
      const only = countryOnlyRecord(spec);
      g.fillStyle = only ? "#c9a86a" : "#d3c19a";
      g.fillRect(x + 18, y + rowH / 2 - 14, 28, 28);
      g.strokeStyle = ROOM2_PALETTE.brushedBrass;
      g.lineWidth = 2.4;
      g.strokeRect(x + 18, y + rowH / 2 - 14, 28, 28);
      g.textAlign = "left";
      g.textBaseline = "middle";
      const title = spec.title.charAt(0) + spec.title.slice(1).toLowerCase();
      g.fillStyle = ROOM2_PALETTE.ink;
      g.font = "700 27px " + SANS;
      g.fillText(title, x + 60, y + rowH * 0.32);
      const names = Array.from(new Set(spec.entries.map((e) => e.keeperName)));
      g.fillStyle = ROOM2_PALETTE.inkMuted;
      fitFont(g, names.join(", "), 500, 23, colW - 78);
      g.fillText(names.join(", "), x + 60, y + rowH * 0.7);
      const rp = new Path2D();
      rp.rect(x, y, colW, rowH);
      shapes.push({ path: rp, data: countryClickData(spec) });
      if (col > 0) {
        g.strokeStyle = "rgba(179, 154, 98, 0.3)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, y + 10);
        g.lineTo(x, y + rowH - 10);
        g.stroke();
      }
      if (row > 0) {
        g.strokeStyle = "rgba(179, 154, 98, 0.3)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x + 12, y);
        g.lineTo(x + colW - 12, y);
        g.stroke();
      }
    });
  };

  paint();
  const texture = toTexture(canvas);
  redrawWhenFontsReady(canvas, texture, paint);
  return { texture, resolve: makeResolver(canvas, shapes), canvas };
}
