import * as THREE from "three";
import { ADA_LINE_W, buildAdaMarkings, buildAdaSign } from "./frontParkingAda";

/**
 * Front-entrance parking lot and paved approach walkway, outside the main
 * entrance glass doors (s = ENTRANCE_S).
 *
 * Built in the entrance doorway's own frame, measured from the doorway centre
 * on the entrance-wall plane:
 *   u = along the entrance wall (toward the hall's left / Museum Shop side),
 *   v = straight out of the front doors.
 *
 * Layout (metres):
 *   - travertine forecourt apron   u -2.1..2.1,   v -0.02..3.20
 *   - travertine approach walkway u -2.1..2.1,   v 3.20..8.40
 *   - charcoal-slate asphalt lot  u -14.3..14.3, v 8.40..26.60
 *   - near stall row (nose-in toward the museum) v 8.70..14.30, with a 2.7 m
 *     paved pedestrian crossing continuing the walkway to the drive aisle
 *   GKH-258 (Billy t855u): the whole main pathway is ONE width, 4.2 m (u -2.1..2.1):
 *     the 2.7 m crossing and the 10.0 m forecourt apron now match the 4.2 m walkway.
 *   - drive aisle                 v 14.30..20.50
 *   - far stall row               v 20.50..26.10
 */

export type FrontParkingFrame = {
  x: number;
  z: number;
  lx: number;
  lz: number;
  ox: number;
  oz: number;
};

export const FRONT_PARKING = {
  APRON_HALF_U: 2.1,
  APRON_V1: 3.2,
  WALK_HALF_U: 2.1,
  LOT_HALF_U: 14.3,
  LOT_V0: 8.4,
  LOT_V1: 26.6,
  NEAR_V0: 8.7,
  NEAR_V1: 14.5,
  FAR_V0: 20.3,
  FAR_V1: 26.1,
  CROSS_HALF_U: 2.1,
  CURB_W: 0.18,
  CURB_H: 0.1,
  Y_ASPHALT: -0.01,
  Y_WALK: 0.0,
} as const;

export type Stall = { u0: number; u1: number; ada?: boolean; aisle?: boolean; car?: CarKind };
export type CarKind = { color: number; kind: "sedan" | "suv"; name: string };

const SILVER: CarKind = { color: 0xb9bab6, kind: "sedan", name: "warm silver sedan" };
const NAVY: CarKind = { color: 0x22304a, kind: "suv", name: "deep navy SUV" };
const GREEN: CarKind = { color: 0x2f4438, kind: "sedan", name: "forest green sedan" };
const CHARCOAL: CarKind = { color: 0x3a3b3d, kind: "suv", name: "charcoal SUV" };
const SAND: CarKind = { color: 0xb8a98c, kind: "sedan", name: "sandstone-beige sedan" };

/** Near rows: each accessible stall has a 1.55 m access aisle beside the central crossing. */
// GKH-362: both accessible stalls open directly onto the paved pedestrian crossing.
// The remaining stalls shift outward slightly; all parked cars and stall counts are retained.
function nearRow(side: 1 | -1, cars: (CarKind | undefined)[]): Stall[] {
  const aisle = { a0: 2.1, a1: 3.65, aisle: true };
  const ada = { a0: 3.65, a1: 6.4, ada: true };
  const regular = cars.map((car, i) => ({
    a0: +(6.4 + i * 2.52).toFixed(3),
    a1: +(6.4 + (i + 1) * 2.52).toFixed(3),
    ...(car ? { car } : {}),
  }));
  return [aisle, ada, ...regular].map(({ a0, a1, ...rest }) =>
    side > 0 ? { u0: a0, u1: a1, ...rest } : { u0: -a1, u1: -a0, ...rest });
}
export const NEAR_LEFT: Stall[] = nearRow(1, [SILVER, undefined, GREEN]);
export const NEAR_RIGHT: Stall[] = nearRow(-1, [NAVY, undefined, undefined]);
// The far row is split into two blocks by the hill access road (GKH-247), which enters the lot
// through the middle of the far side (|u| <= 3.0). The two centre stalls of the original 10
// (u -2.6..0 and 0..2.6) are removed so the road runs straight into the drive aisle; the
// remaining 8 stalls keep their original positions and sizes.
const farStalls = (i0: number, i1: number): Stall[] => {
  const out: Stall[] = [];
  const w = 2.6;
  const start = -13.0;
  for (let i = i0; i <= i1; i++) {
    const u0 = start + i * w;
    const s: Stall = { u0, u1: u0 + w };
    if (i === 2) s.car = CHARCOAL;
    if (i === 7) s.car = SAND;
    out.push(s);
  }
  return out;
};
/** Far row, negative-u block (original stalls 0-3). */
export const FAR_ROW_A: Stall[] = farStalls(0, 3);
/** Far row, positive-u block (original stalls 6-9). */
export const FAR_ROW_B: Stall[] = farStalls(6, 9);
export const FAR_ROW: Stall[] = [...FAR_ROW_A, ...FAR_ROW_B];

export const carLength = (k: CarKind) => (k.kind === "suv" ? 4.6 : 4.45);
export const carWidth = (k: CarKind) => (k.kind === "suv" ? 1.86 : 1.8);

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function tex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Warm honed travertine ashlar pavers, ~0.9 x 0.6 m, running bond. Tile = 3.6 x 3.6 m. */
function travertineTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  g.fillStyle = "#bfb093";
  g.fillRect(0, 0, 512, 512);
  const cols = 4;
  const rows = 6;
  const cw = 512 / cols;
  const rh = 512 / rows;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? cw / 2 : 0;
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + off;
      const l = 0.92 + rnd() * 0.12;
      g.fillStyle = "rgb(" + Math.round(216 * l) + "," + Math.round(204 * l) + "," + Math.round(178 * l) + ")";
      g.fillRect(x + 2, r * rh + 2, cw - 4, rh - 4);
      for (let s = 0; s < 26; s++) {
        g.fillStyle = "rgba(150,132,104," + (0.05 + rnd() * 0.08) + ")";
        g.fillRect(x + 3 + rnd() * (cw - 8), r * rh + 3 + rnd() * (rh - 8), 2 + rnd() * 6, 1 + rnd() * 2);
      }
    }
  }
  return tex(c);
}

/** Fine charcoal-slate asphalt grain. Tile = 2 m. */
export function frontParkingAsphaltTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  g.fillStyle = "#3d3f42";
  g.fillRect(0, 0, 256, 256);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    const v = rnd();
    g.fillStyle = v < 0.5 ? "rgba(20,21,23," + (0.15 + rnd() * 0.25) + ")" : "rgba(120,120,118," + (0.08 + rnd() * 0.14) + ")";
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  return tex(c);
}

const TRAV_TILE = 3.6;
const ASPH_TILE = 2.0;

export function buildFrontParking(fr: FrontParkingFrame): THREE.Group {
  const P = FRONT_PARKING;
  const root = new THREE.Group();
  root.name = "frontParking";
  // Local +x -> u (left along wall), local +z -> v (out of the doors).
  root.position.set(fr.x, 0, fr.z);
  // The (u, v) frame is left-handed relative to three.js' Y rotation (u x v = -y),
  // so aim local +z straight out of the doors and mirror local x so +x reads as +u.
  root.rotation.y = Math.atan2(fr.ox, fr.oz);

  const stone = new THREE.MeshBasicMaterial({ map: travertineTexture() });
  const stoneSide = new THREE.MeshBasicMaterial({ color: 0xb9ab90 });
  const curbTop = new THREE.MeshBasicMaterial({ color: 0xd8ccb3 });
  const curbSide = new THREE.MeshBasicMaterial({ color: 0xb6a687 });
  const asphalt = new THREE.MeshBasicMaterial({ map: frontParkingAsphaltTexture() });
  const line = new THREE.MeshBasicMaterial({ color: 0xe9e4d6 });
  const concrete = new THREE.MeshBasicMaterial({ color: 0xc8c0b0 });

  const box = (
    w: number, h: number, d: number, u: number, yBottom: number, v: number,
    mat: THREE.Material | THREE.Material[], name?: string,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(u, yBottom + h / 2, v);
    if (name) m.name = name;
    root.add(m);
    return m;
  };

  /** Flat slab whose top sits at yTop; UVs in metres / tile so pavers keep their size. */
  const slab = (u0: number, u1: number, v0: number, v1: number, yBottom: number, yTop: number, top: THREE.Material, side: THREE.Material, tile: number, name: string) => {
    const geo = new THREE.BoxGeometry(u1 - u0, yTop - yBottom, v1 - v0);
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const cu = (u0 + u1) / 2;
    const cv = (v0 + v1) / 2;
    // Planar world-frame UVs on the top/bottom faces; side faces use their own extents.
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4);
      if (face === 2 || face === 3) uv.setXY(i, (pos.getX(i) + cu) / tile, (pos.getZ(i) + cv) / tile);
      else uv.setXY(i, uv.getX(i) * (u1 - u0) / tile, uv.getY(i) * (yTop - yBottom) / tile);
    }
    const m = new THREE.Mesh(geo, [side, side, top, side, side, side]);
    m.position.set(cu, (yBottom + yTop) / 2, cv);
    m.name = name;
    root.add(m);
    return m;
  };

  // ---- asphalt lot ----
  slab(-P.LOT_HALF_U, P.LOT_HALF_U, P.LOT_V0, P.LOT_V1, -0.03, P.Y_ASPHALT, asphalt, asphalt, ASPH_TILE, "front-parking-asphalt");

  // ---- travertine approach ----
  slab(-P.APRON_HALF_U, P.APRON_HALF_U, -0.005, P.APRON_V1, -0.03, P.Y_WALK, stone, stoneSide, TRAV_TILE, "front-parking-apron");
  slab(-P.WALK_HALF_U, P.WALK_HALF_U, P.APRON_V1 - 0.01, P.LOT_V0 + 0.02, -0.03, P.Y_WALK, stone, stoneSide, TRAV_TILE, "front-parking-walkway");
  // Pedestrian crossing through the near stall row, 6 mm above the asphalt.
  slab(-P.CROSS_HALF_U, P.CROSS_HALF_U, P.LOT_V0 - 0.01, P.NEAR_V1 + 0.1, -0.03, P.Y_ASPHALT + 0.006, stone, stoneSide, TRAV_TILE, "front-parking-crossing");

  // ---- curbs (top 0.10 m above the walkway) ----
  const curb = (u0: number, u1: number, v0: number, v1: number) =>
    box(u1 - u0, P.CURB_H + 0.03, v1 - v0, (u0 + u1) / 2, -0.03, (v0 + v1) / 2, [curbSide, curbSide, curbTop, curbSide, curbSide, curbSide], "front-parking-curb");
  const cw = P.CURB_W;
  curb(P.WALK_HALF_U, P.WALK_HALF_U + cw, P.APRON_V1, P.LOT_V0);
  curb(-P.WALK_HALF_U - cw, -P.WALK_HALF_U, P.APRON_V1, P.LOT_V0);
  // GKH-258: apron is now the walkway width, so its side curbs carry the walkway curb line
  // straight on to the building (no step at v = APRON_V1).
  curb(P.APRON_HALF_U, P.APRON_HALF_U + cw, 0.0, P.APRON_V1);
  curb(-P.APRON_HALF_U - cw, -P.APRON_HALF_U, 0.0, P.APRON_V1);
  curb(-P.LOT_HALF_U - cw, -P.WALK_HALF_U - cw, P.LOT_V0, P.LOT_V0 + cw);
  curb(P.WALK_HALF_U + cw, P.LOT_HALF_U + cw, P.LOT_V0, P.LOT_V0 + cw);
  curb(-P.LOT_HALF_U - cw, -P.LOT_HALF_U, P.LOT_V0 + cw, P.LOT_V1);
  curb(P.LOT_HALF_U, P.LOT_HALF_U + cw, P.LOT_V0 + cw, P.LOT_V1);
  // GKH-247: far curb opens where the hill access road leaves the lot (road half-width 3.0 m).
  curb(-P.LOT_HALF_U - cw, -3.0, P.LOT_V1, P.LOT_V1 + cw);
  curb(3.0, P.LOT_HALF_U + cw, P.LOT_V1, P.LOT_V1 + cw);

  // ---- stall lines, wheel stops, ADA markings ----
  const LW = 0.1;
  const flat = (u0: number, u1: number, v0: number, v1: number, mat: THREE.Material, y: number, name: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((u0 + u1) / 2, y, (v0 + v1) / 2);
    m.name = name;
    root.add(m);
    return m;
  };
  const paint = (u0: number, u1: number, v0: number, v1: number) => flat(u0, u1, v0, v1, line, P.Y_ASPHALT + 0.003, "front-parking-stall-line");
  const wheelStop = (u: number, v: number) => box(1.65, 0.11, 0.16, u, P.Y_ASPHALT, v, concrete, "front-parking-wheel-stop");
  const drawBlock = (stalls: Stall[], v0: number, v1: number, noseAtV0: boolean) => {
    const us = new Set<number>();
    const ada = stalls.find((s) => s.ada);
    const aisle = stalls.find((s) => s.aisle);
    const side: 1 | -1 = ada && ada.u0 >= 0 ? 1 : -1;
    const hasAda = !!(ada && aisle);
    const adaOuter = ada ? Math.max(Math.abs(ada.u0), Math.abs(ada.u1)) : 0;
    const adaInner = aisle ? Math.min(Math.abs(aisle.u0), Math.abs(aisle.u1)) : 0;

    for (const s of stalls) {
      us.add(+s.u0.toFixed(3));
      us.add(+s.u1.toFixed(3));
    }
    for (const u of us) {
      if (hasAda && Math.abs(u) <= adaOuter + 0.001) continue;
      paint(u - LW / 2, u + LW / 2, v0, v1);
    }
    const uMin = Math.min(...stalls.map((s) => s.u0));
    const uMax = Math.max(...stalls.map((s) => s.u1));
    const hv = noseAtV0 ? v0 : v1;
    if (hasAda && ada && aisle) {
      const edge = adaOuter + ADA_LINE_W / 2;
      if (side > 0) paint(edge, uMax + LW / 2, hv - LW / 2, hv + LW / 2);
      else paint(uMin - LW / 2, -edge, hv - LW / 2, hv + LW / 2);
      root.add(buildAdaMarkings(side, adaInner, Math.min(Math.abs(ada.u0), Math.abs(ada.u1)), adaOuter, v0, v1, P.Y_ASPHALT));
      root.add(buildAdaSign((ada.u0 + ada.u1) / 2, P.LOT_V0 + P.CURB_W / 2, P.CURB_H));
    } else {
      paint(uMin - LW / 2, uMax + LW / 2, hv - LW / 2, hv + LW / 2);
    }
    for (const s of stalls) {
      if (s.aisle) continue;
      const cu = (s.u0 + s.u1) / 2;
      wheelStop(cu, noseAtV0 ? v0 + 0.75 : v1 - 0.75);
    }
  };
  drawBlock(NEAR_LEFT, P.NEAR_V0, P.NEAR_V1, true);
  drawBlock(NEAR_RIGHT, P.NEAR_V0, P.NEAR_V1, true);
  // Two blocks, so each keeps its own end stripe and the road mouth between them stays clear.
  drawBlock(FAR_ROW_A, P.FAR_V0, P.FAR_V1, false);
  drawBlock(FAR_ROW_B, P.FAR_V0, P.FAR_V1, false);

  // ---- parked cars ----
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.9 });
  const hub = new THREE.MeshStandardMaterial({ color: 0x8d8f92, roughness: 0.4, metalness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a343c, roughness: 0.15, metalness: 0.4 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x232425, roughness: 0.7 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xe8e2cc });
  const tail = new THREE.MeshBasicMaterial({ color: 0x7a2420 });

  const car = (cu: number, noseV: number, dir: 1 | -1, spec: CarKind) => {
    const g = new THREE.Group();
    g.name = "front-parking-car";
    g.userData.car = spec.name;
    const body = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.42, metalness: 0.35 });
    const suv = spec.kind === "suv";
    const L = carLength(spec);
    const W = carWidth(spec);
    const wheelR = suv ? 0.35 : 0.32;
    const floor = P.Y_ASPHALT;
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const bottom = floor + (suv ? 0.3 : 0.24);
    const belt = floor + (suv ? 1.02 : 0.86);
    put(new THREE.BoxGeometry(W, belt - bottom, L - 0.3), body, 0, (belt + bottom) / 2, 0);
    put(new THREE.BoxGeometry(W - 0.06, (belt - bottom) * 0.8, 0.3), body, 0, bottom + (belt - bottom) * 0.45, L / 2 - 0.15);
    put(new THREE.BoxGeometry(W - 0.06, (belt - bottom) * 0.8, 0.3), body, 0, bottom + (belt - bottom) * 0.45, -(L / 2 - 0.15));
    put(new THREE.BoxGeometry(W - 0.02, 0.16, 0.12), trim, 0, bottom + 0.1, L / 2 - 0.02);
    put(new THREE.BoxGeometry(W - 0.02, 0.16, 0.12), trim, 0, bottom + 0.1, -(L / 2 - 0.02));
    const roof = floor + (suv ? 1.66 : 1.44);
    const cabL = suv ? 2.7 : 2.25;
    const cabZ = suv ? -0.25 : -0.2;
    put(new THREE.BoxGeometry(W - 0.22, roof - belt + 0.02, cabL), glass, 0, (roof + belt) / 2 - 0.01, cabZ);
    put(new THREE.BoxGeometry(W - 0.3, 0.05, cabL - 0.5), body, 0, roof + 0.005, cabZ - 0.05);
    for (const s of [-1, 1]) {
      put(new THREE.BoxGeometry(0.36, 0.1, 0.03), lamp, s * (W / 2 - 0.3), belt - 0.12, L / 2 + 0.005);
      put(new THREE.BoxGeometry(0.32, 0.1, 0.03), tail, s * (W / 2 - 0.28), belt - 0.12, -(L / 2 + 0.005));
    }
    const axleZ = L / 2 - (suv ? 0.95 : 0.9);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wm = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.22, 24), rubber);
        wm.rotation.z = Math.PI / 2;
        wm.position.set(sx * (W / 2 - 0.06), floor + wheelR, sz * axleZ);
        wm.name = "front-parking-car-wheel";
        g.add(wm);
        const h = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.55, wheelR * 0.55, 0.23, 12), hub);
        h.rotation.z = Math.PI / 2;
        h.position.copy(wm.position);
        g.add(h);
      }
    }
    g.position.set(cu, 0, noseV - dir * (L / 2));
    if (dir < 0) g.rotation.y = Math.PI;
    root.add(g);
  };

  // Near row noses toward the museum (-v), nose just past the wheel stop.
  for (const s of [...NEAR_LEFT, ...NEAR_RIGHT]) if (s.car) car((s.u0 + s.u1) / 2, P.NEAR_V0 + 0.95, -1, s.car);
  // Far row noses toward the far curb (+v).
  for (const s of FAR_ROW) if (s.car) car((s.u0 + s.u1) / 2, P.FAR_V1 - 0.95, 1, s.car);

  // Mirror local x (see above) without a negative scale, so face winding and
  // lighting normals stay untouched: reflect each top-level child across x = 0.
  for (const child of root.children) {
    child.position.x *= -1;
    child.rotation.y *= -1;
  }
  return root;
}
