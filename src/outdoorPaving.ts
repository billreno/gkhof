import * as THREE from "three";
import { IS_MOBILE_TIER } from "./mobileTier";
import { Mask, smoothOutline, simplifyCollinear, signedArea, pointInLoops, distToLoops, type P2 } from "./outdoorUnion";

/**
 * Realistic contemporary-museum stone-paver garden walkway for the outdoor
 * Goalkeeper Wars grounds, built in the outdoor local frame.
 *
 * The former path was a stack of flat beige rectangles, circles and rings, each
 * with its own curb ring, so curb borders cut straight across the walkway where
 * pieces overlapped. Here the whole walkway network is rasterised as ONE union
 * footprint; its outline is traced once, so the low 3D stone curb existed only
 * along the true outer grass edges. The surface is a single mesh carrying a
 * tileable seamless compacted warm buff earth texture in world-space UVs (GKH-255), meeting the lawn
 * with no raised curb (GKH-251).
 */

export type PavingSpec = {
  doorLoc: P2;
};

const ORG_LX = -13.4;
const ORG_LZ = 14.2;
const FX_MIN = -38.4;
const FX_MAX = 8.4;
const FZ_MIN = 20.6;
const FZ_MAX = 45.8;
const PW = 2.8;
/** Paving deck height: clearly proud of the lawn plane (y -0.02) and of the fountain plaza discs (y -0.005 / -0.002). */
export const PAVE_Y = 0.024;
export const PAVE_BOUNDS = { x0: -46, z0: -8, x1: 66, z1: 62 } as const;

/**
 * The Hall's glass wall at the Goalkeeper Wars doors is NOT aligned with the outdoor
 * local axes: the doorway chord runs ~26.4 deg off local +x. The doorway's own frame,
 * measured from the doorway chord midpoint (doorLoc):
 *   u = along the wall (increasing s), v = straight out of the doors.
 */
export const DOOR_WALL_DIR: P2 = { x: 0.8956151749276188, z: 0.4448296959954122 };
export const DOOR_OUT_DIR: P2 = { x: -0.4459324230540772, z: 0.8950666310778869 };
/** Straight walkway from the doors to the field's near-side perimeter walkway. */
export const DOOR_PATH_HALF_W = 1.7; // 3.4 m wide, centred on the 3.31 m doorway
export const DOOR_PATH_V0 = 0.0; // GKH-336: stops on the doorway plane (was -0.3, which bled ~0.3 m onto the indoor floor)
export const DOOR_PATH_V1 = 20.15; // ends on the near-side perimeter walkway centre-line (z 16.4)

export function doorFrameUV(doorLoc: P2, x: number, z: number): P2 {
  const dx = x - doorLoc.x;
  const dz = z - doorLoc.z;
  return { x: dx * DOOR_WALL_DIR.x + dz * DOOR_WALL_DIR.z, z: dx * DOOR_OUT_DIR.x + dz * DOOR_OUT_DIR.z };
}
export function inDoorWalkway(doorLoc: P2, x: number, z: number, halfW = DOOR_PATH_HALF_W, v0 = DOOR_PATH_V0, v1 = DOOR_PATH_V1): boolean {
  const q = doorFrameUV(doorLoc, x, z);
  return Math.abs(q.x) <= halfW && q.z >= v0 && q.z <= v1;
}

function inOrientedRect(x: number, z: number, cx: number, cz: number, w: number, d: number, rotY: number) {
  // three.js rotation.z on a plane rotated -90deg about x == rotation about Y by rotY? match addPathRect
  const dx = x - cx;
  const dz = z - cz;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= w / 2 && Math.abs(lz) <= d / 2;
}
function inSeg(x: number, z: number, x0: number, z0: number, x1: number, z1: number, w: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  return inOrientedRect(x, z, (x0 + x1) / 2, (z0 + z1) / 2, w, len + w * 0.4, angle);
}

/** Layout constants of the outdoor stone walkway network (outdoor local frame). */
export const PATH_W = PW; // 2.8 m walkway width
export const PATH_HALF_W = PW / 2;
/** Main Goalkeeper Wars field loop centre-lines. Near side pulled back to z 16.4 (>= 5.7 m
 *  clear of the near touchline); far side pushed out to z 56.2 so a 5-row bleacher can wrap
 *  the scoreboard (lz 48.75) between the field and the pathway with room to spare. */
export const MAIN_LOOP = { x0: FX_MIN, x1: FX_MAX, z0: 16.4, z1: 56.2 } as const;
/** Second (side-volley) field on the left, turf x 23..55, z 3..24. Loop centre-lines. */
// GKH-228 (Billy t746u): south side pulled back from z0 2.05 (inner edge z 2.80, only 0.20 m
// of grass to the Field 2 turf at z 3.0). Outer edge stays at z 1.30, clear of the Research
// Library exterior (z ~1.15); inner edge now z 2.50 -> 0.50 m grass margin.
export const FIELD2_LOOP = { x0: 16.6, x1: 60.0, z0: 1.9, z1: 29.0 } as const;
/** South side of the Field 2 loop squeezed between the Research Library / bursting-ball
 *  exterior (which reaches z ~ 1.1) and the Field 2 turf edge (z 3.0): narrower, 1.7 m. */
export const FIELD2_SOUTH_HALF_W = 0.6;
/** Connector from the main field's right-side walkway to the Field 2 loop's west side. */
export const FIELD2_CONNECTOR = { x0: FX_MAX, x1: 16.6, z: 24.0 } as const;
export const FIELD2_TURF = { x0: 23.0, x1: 55.0, z0: 3.0, z1: 24.0 } as const;
/** Where the straight door walkway ends: on the near-side loop centre-line (no overshoot into the apron). */
export function doorPathVEnd(doorLoc: P2): number {
  return (MAIN_LOOP.z0 - doorLoc.z) / DOOR_OUT_DIR.z;
}

function distToSegP(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
/** Distance to the boundary rectangle outline (rounded-corner band when thresholded). */
function distToRectOutline(x: number, z: number, r: { x0: number; x1: number; z0: number; z1: number }) {
  return Math.min(
    distToSegP(x, z, r.x0, r.z0, r.x1, r.z0),
    distToSegP(x, z, r.x0, r.z1, r.x1, r.z1),
    distToSegP(x, z, r.x0, r.z0, r.x0, r.z1),
    distToSegP(x, z, r.x1, r.z0, r.x1, r.z1),
  );
}
export function inRectLoop(x: number, z: number, r: { x0: number; x1: number; z0: number; z1: number }, halfW = PATH_HALF_W) {
  return distToRectOutline(x, z, r) <= halfW;
}

// ---- GKH-298: softened walkway corner fillets (Billy t948u) ----
const FOUNTAIN_CX = 1.5;
const FOUNTAIN_CZ = 12.5;
const FOUNTAIN_OUTER_R = 8.2;

type LineFillet = { J: P2; C: P2; T1: P2; T2: P2; R: number };

function makeLineFillet(p1: P2, d1: P2, n1: P2, p2: P2, d2: P2, n2: P2, R: number): LineFillet {
  const o1 = { x: p1.x + n1.x * R, z: p1.z + n1.z * R };
  const o2 = { x: p2.x + n2.x * R, z: p2.z + n2.z * R };
  const det = d1.x * -d2.z - d1.z * -d2.x;
  const intersect = (a: P2, da: P2, b: P2, db: P2): P2 => {
    const rx = b.x - a.x;
    const rz = b.z - a.z;
    const t = (rx * -db.z - rz * -db.x) / det;
    return { x: a.x + da.x * t, z: a.z + da.z * t };
  };
  const proj = (a: P2, da: P2, q: P2): P2 => {
    const t = (q.x - a.x) * da.x + (q.z - a.z) * da.z;
    return { x: a.x + da.x * t, z: a.z + da.z * t };
  };
  const J = intersect(p1, d1, p2, d2);
  const C = intersect(o1, d1, o2, d2);
  const T1 = proj(p1, d1, C);
  const T2 = proj(p2, d2, C);
  return { J, C, T1, T2, R };
}

function cross2(a: P2, b: P2, x: number, z: number): number {
  return (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
}

function inLineFillet(f: LineFillet, x: number, z: number): boolean {
  const c1 = cross2(f.T1, f.T2, x, z);
  const c2 = cross2(f.T2, f.J, x, z);
  const c3 = cross2(f.J, f.T1, x, z);
  const inTri = (c1 >= -1e-6 && c2 >= -1e-6 && c3 >= -1e-6) || (c1 <= 1e-6 && c2 <= 1e-6 && c3 <= 1e-6);
  if (!inTri) return false;
  return Math.hypot(x - f.C.x, z - f.C.z) >= f.R;
}

/** Axis-aligned concave fillet in quadrant (sx, sz) from inner corner (cx, cz). */
function inAxisConcaveFillet(x: number, z: number, cx: number, cz: number, sx: number, sz: number, R: number): boolean {
  const qx = (x - cx) * sx;
  const qz = (z - cz) * sz;
  if (qx < 0 || qx > R || qz < 0 || qz > R) return false;
  const Qx = cx + sx * R;
  const Qz = cz + sz * R;
  return Math.hypot(x - Qx, z - Qz) >= R;
}

/** Convex outer corner trim: true when (x, z) is in the trimmed corner outside radius R from Q. */
function inOuterCornerCut(x: number, z: number, Qx: number, Qz: number, sx: number, sz: number, R: number): boolean {
  const qx = (x - Qx) * sx;
  const qz = (z - Qz) * sz;
  if (qx < 0 || qz < 0 || qx > R + 1.5 || qz > R + 1.5) return false;
  return Math.hypot(x - Qx, z - Qz) > R;
}

// 8 inner loop corners (#1-#8): 5.0 m fillets
const INNER_FILLETS: readonly [number, number, number, number, number][] = [
  [MAIN_LOOP.x0 + PATH_HALF_W, MAIN_LOOP.z0 + PATH_HALF_W, 1, 1, 5.0],
  [MAIN_LOOP.x1 - PATH_HALF_W, MAIN_LOOP.z0 + PATH_HALF_W, -1, 1, 5.0],
  [MAIN_LOOP.x1 - PATH_HALF_W, MAIN_LOOP.z1 - PATH_HALF_W, -1, -1, 5.0],
  [MAIN_LOOP.x0 + PATH_HALF_W, MAIN_LOOP.z1 - PATH_HALF_W, 1, -1, 5.0],
  [FIELD2_LOOP.x0 + PATH_HALF_W, FIELD2_LOOP.z0 + FIELD2_SOUTH_HALF_W, 1, 1, 5.0],
  [FIELD2_LOOP.x1 - PATH_HALF_W, FIELD2_LOOP.z0 + FIELD2_SOUTH_HALF_W, -1, 1, 5.0],
  [FIELD2_LOOP.x1 - PATH_HALF_W, FIELD2_LOOP.z1 - PATH_HALF_W, -1, -1, 5.0],
  [FIELD2_LOOP.x0 + PATH_HALF_W, FIELD2_LOOP.z1 - PATH_HALF_W, 1, -1, 5.0],
];

// 4 connector T-junction corners (#9-#12): 3.0 m fillets
const T_FILLETS: readonly [number, number, number, number, number][] = [
  [MAIN_LOOP.x1 + PATH_HALF_W, FIELD2_CONNECTOR.z - PATH_HALF_W, 1, -1, 3.0],
  [MAIN_LOOP.x1 + PATH_HALF_W, FIELD2_CONNECTOR.z + PATH_HALF_W, 1, 1, 3.0],
  [FIELD2_LOOP.x0 - PATH_HALF_W, FIELD2_CONNECTOR.z - PATH_HALF_W, -1, -1, 3.0],
  [FIELD2_LOOP.x0 - PATH_HALF_W, FIELD2_CONNECTOR.z + PATH_HALF_W, -1, 1, 3.0],
];

// Outer corners a-e (3.6 m) and Field 2 south outer corners f-g (2.6 m, keeping z >= 1.3 Research Library clearance)
const OUTER_CUTS: readonly [number, number, number, number, number][] = [
  // a-e: R = 3.6 m, tangent to outer edges (offset 1.4 m from centerline)
  [MAIN_LOOP.x0 + (3.6 - PATH_HALF_W), MAIN_LOOP.z0 + (3.6 - PATH_HALF_W), -1, -1, 3.6],
  [MAIN_LOOP.x0 + (3.6 - PATH_HALF_W), MAIN_LOOP.z1 - (3.6 - PATH_HALF_W), -1, 1, 3.6],
  [MAIN_LOOP.x1 - (3.6 - PATH_HALF_W), MAIN_LOOP.z1 - (3.6 - PATH_HALF_W), 1, 1, 3.6],
  [FIELD2_LOOP.x0 + (3.6 - PATH_HALF_W), FIELD2_LOOP.z1 - (3.6 - PATH_HALF_W), -1, 1, 3.6],
  [FIELD2_LOOP.x1 - (3.6 - PATH_HALF_W), FIELD2_LOOP.z1 - (3.6 - PATH_HALF_W), 1, 1, 3.6],
  // f-g: R = 2.6 m, tangent to south outer edge z = 1.3 and west/east outer edges
  [FIELD2_LOOP.x0 + (2.6 - PATH_HALF_W), FIELD2_LOOP.z0 - FIELD2_SOUTH_HALF_W + 2.6, -1, -1, 2.6],
  [FIELD2_LOOP.x1 - (2.6 - PATH_HALF_W), FIELD2_LOOP.z0 - FIELD2_SOUTH_HALF_W + 2.6, 1, -1, 2.6],
];

// Exact fountain plaza west cusp fillet (#15): R = 2.0 m externally tangent to fountain circle and z = 15.0
const PLAZA_W_R = 2.0;
const PLAZA_W_Z = MAIN_LOOP.z0 - PATH_HALF_W; // 15.0
const PLAZA_W_C: P2 = {
  x: FOUNTAIN_CX - Math.sqrt((FOUNTAIN_OUTER_R + PLAZA_W_R) ** 2 - (PLAZA_W_Z - PLAZA_W_R - FOUNTAIN_CZ) ** 2),
  z: PLAZA_W_Z - PLAZA_W_R,
};

function inPlazaWestFillet(x: number, z: number): boolean {
  if (z > PLAZA_W_Z || x < PLAZA_W_C.x || x > FOUNTAIN_CX) return false;
  // Below the ray from fountain centre through T2 (and C)
  if (cross2({ x: FOUNTAIN_CX, z: FOUNTAIN_CZ }, PLAZA_W_C, x, z) > 1e-6) return false;
  if (Math.hypot(x - PLAZA_W_C.x, z - PLAZA_W_C.z) < PLAZA_W_R) return false;
  // Preserve >= 0.25 m clearance from the west courtyard bench-planter (r 8.45..10.05, a 178..202 deg)
  const dx = x - FOUNTAIN_CX;
  const dz = z - FOUNTAIN_CZ;
  const r = Math.hypot(dx, dz);
  const aDeg = ((Math.atan2(dz, dx) * 180) / Math.PI + 360) % 360;
  const da = aDeg < 178 ? 178 - aDeg : aDeg > 325 ? aDeg - 325 : 0;
  const dr = Math.max(8.45 - r, r - 10.05, 0);
  if (Math.hypot(dr, ((da * Math.PI) / 180) * r) < 0.26) return false;
  return true;
}

// Exact fountain plaza east cusp + notch fillet (#16): R = 2.0 m externally tangent to fountain circle
// and the main loop's NE outer corner arc (centre (8.4, 16.4), radius 1.4).
const PLAZA_E_R = 2.0;
const PLAZA_E_C: P2 = (() => {
  const c1x = FOUNTAIN_CX;
  const c1z = FOUNTAIN_CZ;
  const c2x = MAIN_LOOP.x1;
  const c2z = MAIN_LOOP.z0;
  const dx = c2x - c1x;
  const dz = c2z - c1z;
  const d = Math.hypot(dx, dz);
  const ux = dx / d;
  const uz = dz / d;
  const R1 = FOUNTAIN_OUTER_R + PLAZA_E_R;
  const R2 = PATH_HALF_W + PLAZA_E_R;
  const a = (R1 * R1 - R2 * R2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, R1 * R1 - a * a));
  // East/north perpendicular: (+uz, -ux)
  return { x: c1x + a * ux + h * uz, z: c1z + a * uz - h * ux };
})();

function inPlazaEastFillet(x: number, z: number): boolean {
  if (x < MAIN_LOOP.x1 || x > PLAZA_E_C.x || z < FOUNTAIN_CZ || z > MAIN_LOOP.z0 + PATH_HALF_W) return false;
  const c1 = { x: FOUNTAIN_CX, z: FOUNTAIN_CZ };
  const c2 = { x: MAIN_LOOP.x1, z: MAIN_LOOP.z0 };
  // Inside triangle (c1, c2, PLAZA_E_C) and outside the fillet circle
  const s1 = cross2(c1, c2, x, z);
  const s2 = cross2(c2, PLAZA_E_C, x, z);
  const s3 = cross2(PLAZA_E_C, c1, x, z);
  const inTri = (s1 >= -1e-6 && s2 >= -1e-6 && s3 >= -1e-6) || (s1 <= 1e-6 && s2 <= 1e-6 && s3 <= 1e-6);
  if (!inTri) return false;
  return Math.hypot(x - PLAZA_E_C.x, z - PLAZA_E_C.z) >= PLAZA_E_R;
}

let cachedDoorKey = "";
let cachedDoorFillets: [LineFillet, LineFillet] | null = null;
function getDoorFillets(doorLoc: P2): [LineFillet, LineFillet] {
  const key = `${doorLoc.x},${doorLoc.z}`;
  if (cachedDoorFillets && cachedDoorKey === key) return cachedDoorFillets;
  const nearZ = MAIN_LOOP.z0 - PATH_HALF_W; // 15.0
  const l1p = { x: 0, z: nearZ };
  const l1d = { x: 1, z: 0 };
  const l1n = { x: 0, z: -1 };
  const pw = { x: doorLoc.x - DOOR_PATH_HALF_W * DOOR_WALL_DIR.x, z: doorLoc.z - DOOR_PATH_HALF_W * DOOR_WALL_DIR.z };
  const pe = { x: doorLoc.x + DOOR_PATH_HALF_W * DOOR_WALL_DIR.x, z: doorLoc.z + DOOR_PATH_HALF_W * DOOR_WALL_DIR.z };
  const nw = { x: -DOOR_WALL_DIR.x, z: -DOOR_WALL_DIR.z };
  const ne = { x: DOOR_WALL_DIR.x, z: DOOR_WALL_DIR.z };
  // #13 west: 3.0 m fillet, #14 east: 2.5 m fillet (threshold stays square)
  cachedDoorFillets = [
    makeLineFillet(l1p, l1d, l1n, pw, DOOR_OUT_DIR, nw, 3.0),
    makeLineFillet(l1p, l1d, l1n, pe, DOOR_OUT_DIR, ne, 2.5),
  ];
  cachedDoorKey = key;
  return cachedDoorFillets;
}

function basePavingContains(doorLoc: P2, x: number, z: number): boolean {
  // Straight stone walkway leaving the doors dead-centre and square to the doorway,
  // ending on the centre-line of the field's near-side perimeter walkway.
  const q = doorFrameUV(doorLoc, x, z);
  if (Math.abs(q.x) <= DOOR_PATH_HALF_W && q.z >= DOOR_PATH_V0 && q.z <= doorPathVEnd(doorLoc)) return true;
  // Fountain plaza ring (fountain basin covers the middle).
  const dp = Math.hypot(x - FOUNTAIN_CX, z - FOUNTAIN_CZ);
  if (dp >= 2.3 && dp <= FOUNTAIN_OUTER_R) return true;
  // Main field loop, set well back from the touchlines / endlines.
  if (inRectLoop(x, z, MAIN_LOOP)) return true;
  // Full loop around the second field on the left.
  {
    const r = FIELD2_LOOP;
    const hw = PATH_HALF_W;
    // west, north, east sides at full width; south side narrower (library clearance)
    if (distToSegP(x, z, r.x0, r.z0, r.x0, r.z1) <= hw) return true;
    if (distToSegP(x, z, r.x1, r.z0, r.x1, r.z1) <= hw) return true;
    if (distToSegP(x, z, r.x0, r.z1, r.x1, r.z1) <= hw) return true;
    if (distToSegP(x, z, r.x0, r.z0, r.x1, r.z0) <= FIELD2_SOUTH_HALF_W) return true;
    const c = FIELD2_CONNECTOR;
    if (distToSegP(x, z, c.x0, c.z, c.x1, c.z) <= hw) return true;
  }
  return false;
}

export function pavingContains(doorLoc: P2, x: number, z: number): boolean {
  // Outer convex corner trims (a-e: 3.6 m, f-g: 2.6 m keeping z >= 1.3 Research Library clearance)
  for (let i = 0; i < OUTER_CUTS.length; i++) {
    const [Qx, Qz, sx, sz, R] = OUTER_CUTS[i];
    if (inOuterCornerCut(x, z, Qx, Qz, sx, sz, R)) return false;
  }
  if (basePavingContains(doorLoc, x, z)) return true;
  // 8 inner loop corners (#1-#8): 5.0 m fillets
  for (let i = 0; i < INNER_FILLETS.length; i++) {
    const [cx, cz, sx, sz, R] = INNER_FILLETS[i];
    if (inAxisConcaveFillet(x, z, cx, cz, sx, sz, R)) return true;
  }
  // 4 connector T-junction corners (#9-#12): 3.0 m fillets
  for (let i = 0; i < T_FILLETS.length; i++) {
    const [cx, cz, sx, sz, R] = T_FILLETS[i];
    if (inAxisConcaveFillet(x, z, cx, cz, sx, sz, R)) return true;
  }
  // Door walkway joins (#13 west 3.0 m, #14 east 2.5 m)
  const [dfW, dfE] = getDoorFillets(doorLoc);
  if (inLineFillet(dfW, x, z) || inLineFillet(dfE, x, z)) return true;
  // Fountain plaza cusps (#15 west 2.0 m, #16 east 2.0 m + notch)
  if (inPlazaWestFillet(x, z) || inPlazaEastFillet(x, z)) return true;
  return false;
}

/** GKH-255 (Billy t839u, dirt mockup Option 1 "Compacted Warm Buff Earth"): seamless
 *  compacted warm golden-buff earth replacing the GKH-251 kiln-mix brick herringbone.
 *  One tile = BUFF_TILE_M metres square (world-space UVs), BUFF_TEX_PX square.
 *  Every layer is generated on a torus (periodic lattice noise / wrapped grain cells),
 *  so opposite edges join exactly like interior neighbours: no seam, no brick lines,
 *  no mortar grid. Palette sampled from the mockup's path pixels (mean ~#d6ae7d). */
export const BUFF_TILE_M = 9.6;
export const BUFF_TEX_PX = IS_MOBILE_TIER ? 256 : 2048;
/** Mean warm buff earth colour (sRGB) and chroma ratios used by the tonal drift. */
export const BUFF_BASE: [number, number, number] = [214.3, 173.9, 125.1];

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade5 = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Periodic value noise: lattice of px * py cells (torus), output in [0, 1]. */
function periodicNoise(u: number, v: number, px: number, py: number, seed: number): number {
  const gx = u * px;
  const gy = v * py;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = fade5(gx - x0);
  const fy = fade5(gy - y0);
  const xa = ((x0 % px) + px) % px;
  const ya = ((y0 % py) + py) % py;
  const xb = (xa + 1) % px;
  const yb = (ya + 1) % py;
  const a = hash2(xa, ya, seed);
  const b = hash2(xb, ya, seed);
  const c = hash2(xa, yb, seed);
  const d = hash2(xb, yb, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

export type BuffTextureData = { data: Uint8Array; size: number };

export function makeBuffEarthPixels(S = BUFF_TEX_PX): BuffTextureData {
  const data = new Uint8Array(S * S * 4);
  // fine mineral/sand grain cells, wrapped on the torus
  const GN = 1024; // ~0.94 cm mineral grains
  const grain = new Float32Array(GN * GN);
  const grainTint = new Float32Array(GN * GN);
  for (let i = 0; i < GN * GN; i++) {
    const gx = i % GN;
    const gy = (i / GN) | 0;
    grain[i] = hash2(gx, gy, 4101) - 0.5;
    grainTint[i] = hash2(gx, gy, 4102) - 0.5;
  }
  const [bR, bG, bB] = BUFF_BASE;
  for (let py = 0; py < S; py++) {
    const v = (py + 0.5) / S;
    const gfy = v * GN;
    const gy0 = Math.floor(gfy);
    const gty = gfy - gy0;
    for (let px = 0; px < S; px++) {
      const u = (px + 0.5) / S;
      // broad tonal drift: very low frequencies (2-6 cycles per 9.6 m tile), domain-warped
      const wx = (periodicNoise(u, v, 3, 3, 11) - 0.5) * 0.08;
      const wy = (periodicNoise(u, v, 3, 3, 12) - 0.5) * 0.08;
      const broad =
        (periodicNoise(u + wx, v + wy, 2, 2, 21) - 0.5) * 1.0 +
        (periodicNoise(u + wx, v + wy, 3, 4, 22) - 0.5) * 0.7 +
        (periodicNoise(u, v, 5, 4, 23) - 0.5) * 0.45 +
        (periodicNoise(u, v, 6, 7, 24) - 0.5) * 0.3;
      // compact rolled-earth patches: mid frequencies (~0.4-0.8 m)
      const mid =
        (periodicNoise(u, v, 13, 12, 31) - 0.5) * 0.6 +
        (periodicNoise(u, v, 24, 23, 32) - 0.5) * 0.45 +
        (periodicNoise(u, v, 47, 45, 33) - 0.5) * 0.35;
      // fine compact micro-grain (~5-9 cm)
      const fine =
        (periodicNoise(u, v, 110, 107, 41) - 0.5) * 0.5 +
        (periodicNoise(u, v, 211, 203, 42) - 0.5) * 0.4;
      // mineral/sand speckling: wrapped grain cells, bilinearly softened, plus per-texel grit
      const gfx = u * GN;
      const gx0 = Math.floor(gfx);
      const gtx = gfx - gx0;
      const xa = gx0 % GN;
      const xb = (xa + 1) % GN;
      const ya = gy0 % GN;
      const yb = (ya + 1) % GN;
      void gtx; void gty; void xb; void yb;
      const bil = (arr: Float32Array) => arr[ya * GN + xa]; // crisp grain cells, no blur
      const g = bil(grain);
      const gt = bil(grainTint);
      const grit = hash2(px, py, 77) - 0.5;
      // sparse lighter quartz / darker pebble flecks
      const fleckR = hash2(px, py, 78);
      const fleck = fleckR > 0.985 ? 1 : fleckR < 0.012 ? -1 : 0;

      const lum = broad * 0.034 + mid * 0.03 + fine * 0.05 + g * 0.17 + grit * 0.05 + fleck * 0.07;
      // subtle warm/cool drift: drier pale patches slightly yellower, damper patches slightly redder
      const warm = broad * 0.014 + gt * 0.05;
      const k = 1 + lum;
      const i = (py * S + px) * 4;
      data[i] = Math.max(0, Math.min(255, Math.round(bR * k * (1 + warm * 0.4))));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(bG * k * (1 + warm * 0.1))));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(bB * k * (1 - warm * 1.2))));
      data[i + 3] = 255;
    }
  }
  return { data, size: S };
}

export function makePaverTexture(): THREE.DataTexture {
  const px = makeBuffEarthPixels();
  const t = new THREE.DataTexture(px.data, px.size, px.size, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 16;
  t.needsUpdate = true;
  return t;
}

/**
 * GKH-336 (Billy t1075u): the Goalkeeper Wars door walkway used to run to v = -0.3 and its two
 * indoor corners were rounded by the outline smoothing, so buff earth lay on the indoor floor past
 * the jambs with rounded ears, and the rounded east corner left a tan sliver under the glass
 * bottom rail. Rebuild just the doorway end of the outline: both side edges run straight to the
 * doorway plane (v = 0) and the end edge is straight along it, giving square corners.
 */
const DOOR_END_V = 0.3; // below this v (and within the doorway width) outline points are rebuilt
const DOOR_END_U = 2.0;
function squareDoorThreshold(doorLoc: P2, loop: P2[]): P2[] {
  const uv = loop.map((p) => doorFrameUV(doorLoc, p.x, p.z));
  const inZone = uv.map((q) => q.z < DOOR_END_V && Math.abs(q.x) < DOOR_END_U);
  const n = loop.length;
  if (!inZone.some(Boolean) || inZone.every(Boolean)) return loop;
  // find a zone start (previous point outside)
  let start = -1;
  for (let i = 0; i < n; i++) if (inZone[i] && !inZone[(i + n - 1) % n]) { start = i; break; }
  if (start < 0) return loop;
  const zone: number[] = [];
  let i = start;
  while (inZone[i]) { zone.push(i); i = (i + 1) % n; }
  const before = (start + n - 1) % n; // last point on one side edge
  const after = i; // first point on the other side edge
  // sanity: the zone must span the doorway end (points on both sides of u = 0)
  const us = zone.map((k) => uv[k].x);
  if (!(Math.min(...us) < -1.0 && Math.max(...us) > 1.0)) return loop;
  const toWorld = (u: number, v: number): P2 => ({
    x: doorLoc.x + u * DOOR_WALL_DIR.x + v * DOOR_OUT_DIR.x,
    z: doorLoc.z + u * DOOR_WALL_DIR.z + v * DOOR_OUT_DIR.z,
  });
  const uB = uv[before].x;
  const uA = uv[after].x;
  const repl = [toWorld(uB, 0), toWorld(uA, 0)];
  const out: P2[] = [];
  let k = after;
  // emit from `after` around to `before`, then the two square corners
  while (true) {
    out.push(loop[k]);
    if (k === before) break;
    k = (k + 1) % n;
  }
  out.push(...repl);
  return out;
}

export function buildOutdoorPaving(doorLoc: P2): THREE.Group {
  const group = new THREE.Group();
  group.name = "outdoor-stone-paving";
  const cell = 0.1;
  const mask = new Mask(PAVE_BOUNDS.x0, PAVE_BOUNDS.z0, PAVE_BOUNDS.x1, PAVE_BOUNDS.z1, cell);
  mask.fill((x, z) => pavingContains(doorLoc, x, z));
  const loops = mask
    .loops()
    .map(simplifyCollinear)
    .filter((l) => Math.abs(signedArea(l)) > 1.0)
    .map((l) => smoothOutline(l)) // GKH-238: straight runs stay straight (no scalloped diagonal edges)
    // GKH-336: square the walkway off on the doorway plane with crisp corners at the jambs.
    .map((l) => squareDoorThreshold(doorLoc, l));

  // ---- surface: triangulate the traced union outline itself ----
  // GKH-228 (Billy t738u): the former 0.25 m grid (0.05 m sub-cells on boundary cells, kept when
  // the sub-cell centre was inside) left a stair-stepped paving edge up to ~0.05 m inside the
  // smooth curb outline, so jagged lawn triangles showed between pavers and the curved curb.
  // Triangulating the outline loops makes the paver edge follow the curb curve exactly.
  const TILE = BUFF_TILE_M;
  const pos: number[] = [];
  const uv: number[] = [];
  const Y = PAVE_Y;
  {
    const outers: { loop: P2[]; holes: P2[][] }[] = [];
    const holes: P2[][] = [];
    for (const l of loops) {
      // even-odd nesting: a loop inside an odd number of other loops is a hole
      let depth = 0;
      for (const o of loops) if (o !== l && pointInLoops(l[0].x, l[0].z, [o])) depth++;
      if (depth % 2 === 0) outers.push({ loop: l, holes: [] });
      else holes.push(l);
    }
    for (const h of holes) {
      let best: { loop: P2[]; holes: P2[][] } | null = null;
      let bestArea = Infinity;
      for (const o of outers) {
        if (pointInLoops(h[0].x, h[0].z, [o.loop]) && Math.abs(signedArea(o.loop)) < bestArea) {
          best = o;
          bestArea = Math.abs(signedArea(o.loop));
        }
      }
      (best ?? outers[0]).holes.push(h);
    }
    const V2 = (p: P2) => new THREE.Vector2(p.x, p.z);
    for (const o of outers) {
      const contour = o.loop.map(V2);
      const hs = o.holes.map((h) => h.map(V2));
      const tris = THREE.ShapeUtils.triangulateShape(contour, hs);
      const all = [...contour, ...hs.flat()];
      for (const t of tris) {
        for (const k of t) {
          const q = all[k];
          pos.push(q.x, Y, q.y);
          uv.push(q.x / TILE, q.y / TILE);
        }
      }
    }
  }
  const inside = (x: number, z: number) => pointInLoops(x, z, loops);
  const dEdge = (x: number, z: number) => distToLoops(x, z, loops);
  void inside;
  void dEdge;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const surf = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: makePaverTexture(), side: THREE.DoubleSide }));
  surf.name = "outdoor-paver-surface";
  console.debug("paving verts", pos.length / 3, loops.length);
  group.add(surf);


  // ---- GKH-251 (Billy t830u option 1): no raised curb / trim border along the paving ----
  // The former 0.16 m wide, 4 cm proud stone curb ring ("outdoor-paver-curb") is gone, so the
  // brick meets the lawn directly along the same smoothed outline (GKH-238 / 270eb39).
  // Because the paving deck (y 0.024) sits 4.4 cm above the lawn (y -0.02), the open edge would
  // show a floating slab lip; a thin vertical buff-earth skirt on the outline itself drops from the
  // deck down to y -0.04 (2 cm into the turf), so the edge reads as packed earth set flush into the grass.
  const skirtPos: number[] = [];
  const skirtCol: number[] = [];
  const skirtTop = new THREE.Color(0xcaa471); // GKH-255: buff earth edge, slightly shaded
  const skirtBot = new THREE.Color(0xb08c5e); // GKH-255: buff earth tucked into the lawn
  const skirtBottom = -0.04;
  const pushSkirt = (a: P2, b: P2) => {
    const quad: [number, number, number, THREE.Color][] = [
      [a.x, Y, a.z, skirtTop],
      [b.x, Y, b.z, skirtTop],
      [b.x, skirtBottom, b.z, skirtBot],
      [a.x, Y, a.z, skirtTop],
      [b.x, skirtBottom, b.z, skirtBot],
      [a.x, skirtBottom, a.z, skirtBot],
    ];
    for (const [x, y, z, c] of quad) {
      skirtPos.push(x, y, z);
      skirtCol.push(c.r, c.g, c.b);
    }
  };
  let skirtEdges = 0;
  for (const loop of loops) {
    const n = loop.length;
    for (let i = 0; i < n; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % n];
      // leave the doorway passage open, as the old curb did
      const mu = doorFrameUV(doorLoc, (a.x + b.x) / 2, (a.z + b.z) / 2);
      if (mu.z < 0.12 && Math.abs(mu.x) < DOOR_PATH_HALF_W + 0.4) continue;
      pushSkirt(a, b);
      skirtEdges++;
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(skirtPos, 3));
  sg.setAttribute("color", new THREE.Float32BufferAttribute(skirtCol, 3));
  sg.computeVertexNormals();
  const skirt = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  skirt.name = "outdoor-paver-edge-skirt";
  group.add(skirt);
  console.debug("paving skirt edges", skirtEdges);

  // The standalone park benches formerly placed along the outer edges (spine path at
  // local (-9.2, 9.3), facing the Hall's glass windows, and the fountain loop at
  // local (1.5, 22.0)) have both been removed.
  return group;
}

// The ornamental-grass cones and blob shrubs formerly scattered beside the
// fountain plaza are gone: the travertine courtyard around the fountain is left
// clean and open.
