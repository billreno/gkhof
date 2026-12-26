import * as THREE from "three";

/**
 * Scenic landscape seen through the curved glass wall of the first hall section.
 *
 * Self-contained: builds its geometry in the same local outdoor frame that
 * placeGlassWall() in hall.ts uses for the garden, pitch and sky, and returns a
 * group already positioned/rotated into hall world coordinates, so it can be
 * added straight to the scene:
 *
 *   import { buildScenicLandscape } from "./landscape";
 *   scene.add(buildScenicLandscape());
 *
 * Local frame (identical to placeGlassWall): origin = right-wall point at the
 * middle of the glass (s = 13.46), local +z points outward through the glass,
 * local +x runs along the wall toward increasing s.
 *
 * Limits respected:
 *  - the outdoor sky is an opaque cylinder of radius 150 centred on that origin,
 *    so everything here stays within radius ~146;
 *  - the training pitch spans local x -30..0, z 24..42 (radius <= ~52), garden
 *    trees sit at radius <= ~45, so the landscape starts at radius >= 66.
 *
 * Draw calls: 1 hills + 3 ridges + 2 trees (trunks, canopies) + 1 clouds = 7.
 */

export type ScenicLandscapeOptions = {
  /** World position of the outdoor frame origin. Default: glass midpoint in hall.ts. */
  origin?: { x: number; z: number };
  /** World yaw of the outdoor frame (local +z direction). Default: glass midpoint in hall.ts. */
  yaw?: number;
  /** Azimuth range (degrees, 0 = straight out through the glass, + toward increasing s). */
  azimuthDeg?: [number, number];
  seed?: number;
};

// ---- Hall path, copied from hall.ts so the defaults match exactly. ----
const GLASS_END_S = 26.9;
function centerPath(s: number): { x: number; z: number } {
  return { x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4), z: -s };
}
function frameAt(s: number) {
  const p = centerPath(s);
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, 1) || 1;
  const tx = dx / len;
  const tz = -1 / len;
  const lx = tz;
  const lz = -tx;
  let hR = 2.38;
  if (s <= 4.5) hR = 4.55;
  else if (s < 9.2) {
    const t = (s - 4.5) / 4.7;
    hR = 4.55 + (2.38 - 4.55) * t * t * (3 - 2 * t);
  }
  return { right: { x: p.x - lx * hR, z: p.z - lz * hR }, lx, lz };
}

function defaultFrame(): { origin: { x: number; z: number }; yaw: number } {
  const mid = frameAt((0.02 + GLASS_END_S) / 2);
  return { origin: { x: mid.right.x, z: mid.right.z }, yaw: Math.atan2(-mid.lx, -mid.lz) };
}

// ---- Palette (warm, matte, mid-century illustrated). ----
const LAWN = 0x77a450; // average colour of the lush outdoor lawn texture (lawnTexture.ts), for seamless blending
// GKH-355: muted countryside meadow / olive / sage, close to the lawn's own value so the
// hills read as ordinary grass hills rather than pale yellow-green.
const HILL_SUN = 0x8ea35c; // sunlit meadow, a touch lighter and warmer than the lawn
const HILL_MEADOW = 0x7c914f;
const HILL_SAGE = 0x6b8248;
const HILL_SHADE = 0x5c7340; // shaded far slope
const RIDGE_NEAR = 0x8da98a; // soft sage
const RIDGE_MID = 0x82a3a6; // dusty teal
const RIDGE_FAR = 0xa3b6c6; // pale slate blue
const TRUNK = 0x8a6a4a;
const CANOPY = [0x7f9f6a, 0x8fb079, 0x6f9264, 0x9cb584];
const CLOUD = 0xfbf5e8;
const CLOUD_SHADE = 0xefe3cf;

const DEG = Math.PI / 180;
let fullCircle = false;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Gentle fade to 0 at both ends of the azimuth span so strips sink into the lawn at their ends. */
function endFade(a: number, a0: number, a1: number, width = 14 * DEG): number {
  if (fullCircle) return 1;
  return smooth((a - a0) / width) * smooth((a1 - a) / width);
}

type Grid = { pos: number[]; col: number[]; idx: number[] };
const newGrid = (): Grid => ({ pos: [], col: [], idx: [] });

function gridMesh(g: Grid, mat: THREE.Material, name: string): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(g.col, 3));
  geo.setIndex(g.idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

/** Adds a polar strip (rows of radius x columns of azimuth) to a grid. fn returns [radius, y] and colour. */
function polarStrip(
  g: Grid,
  a0: number,
  a1: number,
  cols: number,
  rows: number,
  fn: (a: number, v: number, out: { r: number; y: number; c: THREE.Color }) => void,
): void {
  const base = g.pos.length / 3;
  const tmp = { r: 0, y: 0, c: new THREE.Color() };
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const a = a0 + ((a1 - a0) * i) / cols;
      fn(a, v, tmp);
      g.pos.push(Math.sin(a) * tmp.r, tmp.y, Math.cos(a) * tmp.r);
      g.col.push(tmp.c.r, tmp.c.g, tmp.c.b);
    }
  }
  const stride = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p = base + j * stride + i;
      g.idx.push(p, p + stride, p + 1, p + 1, p + stride, p + stride + 1);
    }
  }
}

// ---------- Hills ----------
// GKH-245 (Billy t796u): "don't let me walk on the light green hill section but also the clipping
// issues. you can push the hill back if you want". The hill used to start rising at radius 67 about
// the outdoor-frame origin, which cut through the far stone walkway (outer curb r ~69.7), the
// bench pockets / beds behind it (r ~73), the distant tree line and its trunk rings (up to r ~85)
// and tree canopies (r ~88). The toe is now a smooth contour R_toe(a) that stays >= 3 m (true
// horizontal distance) outside every outdoor prop: unchanged at 67 where nothing is near, ~71
// behind the parking lot, and up to 91.3 behind the distant tree line (a ~ 35 deg). The radial
// profile is kept, measured from the new toe, with the back foot fixed at r 108 (ridges and sky
// unchanged); heights are scaled by the radial compression so the slopes keep their original
// steepness.
export const HILL_TOE_OLD = 67;
const HILL_BACK = 108;
/** Walking stops this far (m, radially) inside the toe, on the flat lawn. */
export const HILL_WALK_BUFFER = 0.75;
/** Toe radius (m) every 1 deg of azimuth, index 0 = -180 deg (azimuth = atan2(x, z), local). */
const HILL_TOE_TABLE: number[] = [
  67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67.01, 67.01, 67.01, 67.02, 67.02, 67.03, 67.05, 67.06, 67.09, 67.11, 67.15, 67.19, 67.24, 67.31, 67.38, 67.48, 67.59, 67.72, 67.88, 68.08, 68.3, 68.56, 68.83, 69.11, 69.48, 70.57, 71.01, 71.19, 71.21, 71.1, 70.56, 69.87, 69.63, 69.47, 69.3, 69.14, 69.11, 69.25, 69.25, 68.92, 68.34, 68.18, 68.02, 67.87, 67.73, 67.61, 67.51, 67.42, 67.35, 67.29, 67.25, 67.21, 67.18, 67.17, 67.16, 67.15, 67.15, 67.25, 67.42, 67.43, 67.36, 67.13, 67.12, 67.1, 67.09, 67.07, 67.06, 67.05, 67.04, 67.03, 67.02, 67.02, 67.02, 67.01, 67.01, 67.01, 67.01, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67.01, 67.01, 67.02, 67.02, 67.04, 67.06, 67.08, 67.12, 67.16, 67.23, 67.31, 67.42, 67.56, 67.74, 67.97, 68.24, 68.58, 68.99, 69.48, 70.08, 70.79, 71.63, 72.61, 73.74, 75.01, 76.39, 77.82, 81.27, 84.04, 85.17, 85.39, 85.46, 85.52, 85.74, 85.74, 85.55, 85.11, 84.77, 84.6, 84.39, 84.17, 83.96, 83.76, 83.56, 83.44, 83.75, 83.75, 83.46, 82.93, 81.92, 81.76, 81.64, 81.23, 80.33, 79.2, 78.61, 78.06, 77.54, 77.08, 76.67, 76.32, 76.03, 75.78, 75.62, 75.41, 75.27, 75.51, 75.66, 75.66, 75.58, 75.05, 74.61, 74.53, 74.47, 74.47, 74.54, 74.65, 74.81, 75.01, 75.26, 75.55, 75.88, 76.25, 76.66, 77.08, 77.52, 78.34, 79.38, 79.75, 79.77, 79.77, 80.16, 80.65, 81.19, 81.8, 82.5, 83.29, 84.16, 85.09, 86.04, 87.42, 88.48, 89.14, 90.47, 91.16, 91.31, 91.32, 91.13, 90.6, 89.11, 86.33, 84.9, 80.98, 79.18, 77.45, 75.85, 74.43, 73.2, 72.16, 71.29, 70.57, 70, 69.54, 69.2, 68.95, 68.8, 68.75, 68.83, 68.98, 69.17, 69.39, 69.94, 70.75, 71.08, 71.22, 71.22, 70.94, 70.4, 69.88, 69.48, 69.24, 68.98, 68.72, 68.49, 68.27, 68.08, 67.91, 67.77, 67.64, 67.53, 67.44, 67.36, 67.29, 67.23, 67.18, 67.14, 67.11, 67.08, 67.06, 67.05, 67.03, 67.02, 67.02, 67.01, 67.01, 67.01, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67
];

/** Smooth toe contour radius at azimuth a (radians). */
export function scenicHillToeRadius(a: number): number {
  let d = (a / DEG + 180) % 360;
  if (d < 0) d += 360;
  const i = Math.floor(d);
  const f = d - i;
  const p0 = HILL_TOE_TABLE[(i + 359) % 360];
  const p1 = HILL_TOE_TABLE[i % 360];
  const p2 = HILL_TOE_TABLE[(i + 1) % 360];
  const p3 = HILL_TOE_TABLE[(i + 2) % 360];
  // Catmull-Rom
  const v = 0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
  return Math.max(HILL_TOE_OLD, v);
}

/** Map a radius in the pushed-back frame to the original profile radius. */
function profileRadius(r: number, toe: number): number {
  if (r <= toe) return HILL_TOE_OLD - (toe - r);
  return HILL_TOE_OLD + ((r - toe) * (HILL_BACK - HILL_TOE_OLD)) / (HILL_BACK - toe);
}


// Billy t844u ("clean this up"): the hill and ridge profiles use non-integer angular frequencies
// (3.1, 6.7, 11.3, 2.3, 5.1, 4.3, 8.0; ridges 2.2, 4.7, 9.1), so they do not repeat every 2*pi and
// the surface jumped by up to ~4.2 m across the +-180 deg seam behind the complex: the foreground
// hill tore open into a floating arch with a gap under it, and the ridge bands showed vertical
// steps. Make any profile periodic: within SEAM_BLEND of +pi, smoothstep-blend it into the same
// profile evaluated one turn earlier, so both seam edges meet at f(-pi) with matching slope.
const SEAM_BLEND = 30 * DEG;
function periodicProfile(a: number, f: (a: number) => number): number {
  let u = (a + Math.PI) % (2 * Math.PI);
  if (u < 0) u += 2 * Math.PI;
  u -= Math.PI; // (-pi, pi]
  if (u <= Math.PI - SEAM_BLEND) return f(u);
  const w = smooth((u - (Math.PI - SEAM_BLEND)) / SEAM_BLEND);
  return lerp(f(u), f(u - 2 * Math.PI), w);
}

function hillHeightRaw(a: number, r: number, a0: number, a1: number): number {
  const crest =
    7.2 +
    2.6 * Math.sin(a * 3.1 + 0.7) +
    1.7 * Math.sin(a * 6.7 + 2.1) +
    1.0 * Math.sin(a * 11.3 + 0.3);
  const rCrest = 87 + 5 * Math.sin(a * 2.3 + 1.2) + 2.5 * Math.sin(a * 5.1);
  const toe = scenicHillToeRadius(a);
  const rp = profileRadius(r, toe);
  let h: number;
  if (rp <= rCrest) {
    h = crest * smooth((rp - 67) / (rCrest - 67));
  } else {
    const back = crest * (0.62 + 0.1 * Math.sin(a * 4.3));
    h = lerp(crest, back, smooth((rp - rCrest) / (108 - rCrest)));
  }
  // gentle cross undulation on the slopes
  h += 0.9 * Math.sin(a * 8.0 + rp * 0.11) * smooth((rp - 70) / 12) * smooth((108 - rp) / 10);
  h *= (HILL_BACK - toe) / (HILL_BACK - HILL_TOE_OLD);
  return Math.max(0, h) * endFade(a, a0, a1);
}

/**
 * Scenic hill surface height (m above the flat lawn datum) at an outdoor-local point, for the
 * default full-circle landscape. 0 on the flat lawn inside the toe.
 */
export function scenicHillHeightLocal(x: number, z: number): number {
  const prev = fullCircle;
  fullCircle = true;
  const h = hillHeight(Math.atan2(x, z), Math.hypot(x, z), -Math.PI, Math.PI);
  fullCircle = prev;
  return h;
}

/** True where a walker must stop: within HILL_WALK_BUFFER of the hill toe or on the hill itself. */
export function scenicHillBlocksLocal(x: number, z: number): boolean {
  return Math.hypot(x, z) >= scenicHillToeRadius(Math.atan2(x, z)) - HILL_WALK_BUFFER;
}

function hillHeight(a: number, r: number, a0: number, a1: number): number {
  return periodicProfile(a, (q) => hillHeightRaw(q, r, a0, a1));
}

function buildHills(a0: number, a1: number, mat: THREE.Material): THREE.Mesh {
  const g = newGrid();
  const lawn = new THREE.Color(LAWN);
  const sun = new THREE.Color(HILL_SUN);
  const meadow = new THREE.Color(HILL_MEADOW);
  const sage = new THREE.Color(HILL_SAGE);
  const shade = new THREE.Color(HILL_SHADE);
  const c = new THREE.Color();
  polarStrip(g, a0, a1, 360, 40, (a, v, out) => {
    const r = lerp(64, HILL_BACK, v);
    const y = hillHeight(a, r, a0, a1);
    // patchy meadow tones
    const patch = 0.5 + 0.5 * Math.sin(a * 9.0 + r * 0.07) * Math.cos(a * 4.0 - r * 0.05);
    c.copy(meadow).lerp(sun, patch * 0.8);
    // sunlit crests, sage in the dips
    const crestness = clamp01(y / 9);
    c.lerp(sun, crestness * 0.45);
    const dip = clamp01(0.5 + 0.5 * Math.sin(a * 3.1 + 0.7 + Math.PI)) * (1 - crestness);
    c.lerp(sage, dip * 0.5);
    // far slope falls into soft shade toward the ridges
    c.lerp(shade, smooth((r - 94) / 14) * 0.55);
    // blend into the lawn at the near edge
    c.lerp(lawn, 1 - smooth((profileRadius(r, scenicHillToeRadius(a)) - 64) / 9));
    out.r = r;
    out.y = y - 0.03;
    out.c.copy(c);
  });
  return gridMesh(g, mat, "scenic-hills");
}

// ---------- Mountain ridges ----------
type RidgeSpec = {
  name: string;
  rFront: number;
  rBack: number;
  base: number;
  amp: number;
  color: number;
  haze: number;
  phase: number;
  sink: number;
};

function ridgeProfileRaw(a: number, s: RidgeSpec): number {
  const p = s.phase;
  const rolling = 0.55 + 0.25 * Math.sin(a * 2.2 + p) + 0.15 * Math.sin(a * 4.7 + p * 1.7) + 0.08 * Math.sin(a * 9.1 + p * 0.5);
  // a few soft peaks
  let peaks = 0;
  for (let k = 0; k < 5; k++) {
    const centre = -2.2 + k * 1.05 + 0.25 * Math.sin(p + k);
    const w = 0.22 + 0.06 * ((k + Math.round(p)) % 3);
    const d = (a - centre) / w;
    peaks += (0.35 + 0.12 * ((k * 7 + Math.round(p * 3)) % 4)) * Math.exp(-d * d);
  }
  return s.base + s.amp * (rolling * 0.7 + peaks * 0.6);
}

function ridgeProfile(a: number, s: RidgeSpec): number {
  return periodicProfile(a, (q) => ridgeProfileRaw(q, s));
}

function buildRidge(s: RidgeSpec, a0: number, a1: number, mat: THREE.Material): THREE.Mesh {
  const g = newGrid();
  const top = new THREE.Color(s.color);
  const foot = top.clone().lerp(new THREE.Color(0xe6ece9), s.haze);
  const c = new THREE.Color();
  polarStrip(g, a0, a1, 240, 6, (a, v, out) => {
    const h = ridgeProfile(a, s) * endFade(a, a0, a1, 18 * DEG);
    const r = lerp(s.rFront, s.rBack, v);
    // rounded crest: front foot -> crest near the middle -> back foot
    const shape = Math.sin(Math.PI * clamp01(v));
    const y = -s.sink + (h + s.sink) * Math.pow(shape, 0.8);
    c.copy(foot).lerp(top, smooth(v * 1.6));
    out.r = r;
    out.y = y;
    out.c.copy(c);
  });
  return gridMesh(g, mat, s.name);
}

// ---------- Trees ----------
type TreeSpot = { x: number; y: number; z: number; s: number; kind: "oak" | "cypress" | "round"; tint: number; rot: number };

function buildTrees(a0: number, a1: number, rand: () => number, trunkMat: THREE.Material, canopyMat: THREE.Material) {
  const spots: TreeSpot[] = [];
  const placed: { x: number; z: number }[] = [];
  const tryPlace = (a: number, r: number, s: number, kind: TreeSpot["kind"]) => {
    if (r < 66 || r > 106) return;
    // GKH-245: scenic trees move out with the pushed-back hill (same radial mapping as the profile).
    {
      const toe = scenicHillToeRadius(a);
      r = toe + ((r - HILL_TOE_OLD) * (HILL_BACK - toe)) / (HILL_BACK - HILL_TOE_OLD);
    }
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < 3.2) return;
    placed.push({ x, z });
    spots.push({ x, y: hillHeight(a, r, a0, a1) - 0.1, z, s, kind, tint: Math.floor(rand() * CANOPY.length), rot: rand() * Math.PI * 2 });
  };
  const span0 = a0 + 10 * DEG;
  const span1 = a1 - 10 * DEG;

  // Clusters along the hill crests and slopes.
  const clusters = 17;
  for (let k = 0; k < clusters; k++) {
    const ac = lerp(span0, span1, (k + 0.5) / clusters) + (rand() - 0.5) * 0.08;
    const rc = 80 + rand() * 16;
    const n = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) {
      const a = ac + (rand() - 0.5) * 0.12;
      const r = rc + (rand() - 0.5) * 12;
      const kind: TreeSpot["kind"] = rand() < 0.22 ? "cypress" : rand() < 0.5 ? "oak" : "round";
      tryPlace(a, r, 1.5 + rand() * 1.1, kind);
    }
  }
  // Loose tree line further back along the hill tops, filling gaps.
  for (let k = 0; k < 40; k++) {
    const a = lerp(span0, span1, rand());
    const r = 92 + rand() * 12;
    tryPlace(a, r, 1.3 + rand() * 0.9, rand() < 0.3 ? "cypress" : "round");
  }

  // Canopy geometry: one blob oak canopy (main crown + side lobe) with vertex colours;
  // cypress/round looks come from instance scaling.
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.IcosahedronGeometry(1.25, 1);
  main.scale(1, 1.12, 1);
  main.translate(0, 2.15, 0);
  const lobe = new THREE.IcosahedronGeometry(0.85, 1);
  lobe.translate(0.72, 1.7, 0.1);
  parts.push(main, lobe);
  const canopyGeo = mergeSimple(parts);
  // slight vertical gradient: lighter tops
  {
    const p = canopyGeo.getAttribute("position");
    const cols: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const t = clamp01((p.getY(i) - 0.8) / 2.8);
      const v = lerp(0.86, 1.06, t);
      cols.push(v, v, v);
    }
    canopyGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  }
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.17, 1.5, 6);
  trunkGeo.translate(0, 0.75, 0);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
  trunks.name = "scenic-tree-trunks";
  canopies.name = "scenic-tree-canopies";
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  spots.forEach((t, i) => {
    q.setFromAxisAngle(up, t.rot);
    const sy = t.kind === "cypress" ? t.s * 1.55 : t.s;
    const sxz = t.kind === "cypress" ? t.s * 0.48 : t.kind === "oak" ? t.s * 1.12 : t.s;
    m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(sxz, sy, sxz));
    canopies.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s * (t.kind === "cypress" ? 1.2 : 1), t.s));
    trunks.setMatrixAt(i, m);
    col.setHex(CANOPY[t.tint]);
    if (t.kind === "cypress") col.multiplyScalar(0.9);
    canopies.setColorAt(i, col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  return { trunks, canopies, count: spots.length };
}

/** Minimal merge for non-indexed or indexed geometries sharing attributes position/normal/uv. */
function mergeSimple(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let off = 0;
  for (const g of list) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off);
    else for (let i = 0; i < p.count; i++) idx.push(i + off);
    off += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

// ---------- Clouds ----------
function buildClouds(a0: number, a1: number, rand: () => number, mat: THREE.Material): THREE.InstancedMesh {
  // One flat-bottomed cumulus: a row of squashed lobes sitting on a flat slab.
  const lobes: THREE.BufferGeometry[] = [];
  const layout: [number, number, number, number][] = [
    // x, y, radius, yScale
    [-4.0, 1.1, 1.7, 0.95],
    [-1.9, 1.9, 2.5, 1.0],
    [0.5, 2.7, 3.0, 1.05],
    [2.9, 1.8, 2.4, 1.0],
    [5.0, 1.0, 1.6, 0.9],
    [-0.6, 1.25, 2.2, 0.9],
    [1.8, 1.2, 2.3, 0.9],
  ];
  // Flat base slab: the classic flat-bottomed cumulus silhouette.
  const slab = new THREE.CylinderGeometry(1, 1, 0.7, 18);
  slab.scale(6.0, 1, 2.3);
  slab.translate(0.4, 0.35, 0);
  lobes.push(slab);
  for (const [x, y, r, ys] of layout) {
    const s = new THREE.IcosahedronGeometry(r, 1);
    s.scale(1, ys, 0.8);
    s.translate(x, y, 0);
    lobes.push(s);
  }
  const geo = mergeSimple(lobes);
  {
    const p = geo.getAttribute("position");
    const cols: number[] = [];
    const top = new THREE.Color(CLOUD);
    const bot = new THREE.Color(CLOUD_SHADE);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      c.copy(bot).lerp(top, smooth((p.getY(i) - 0.3) / 3.2));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  }
  const n = 11;
  const clouds = new THREE.InstancedMesh(geo, mat, n);
  clouds.name = "scenic-clouds";
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const span0 = a0 + 12 * DEG;
  const span1 = a1 - 12 * DEG;
  for (let i = 0; i < n; i++) {
    const a = lerp(span0, span1, (i + 0.5) / n) + (rand() - 0.5) * 0.12;
    const r = 124 + rand() * 16;
    const y = 28 + rand() * 11;
    const s = 1.15 + rand() * 0.75;
    // face the outdoor origin, where the viewers are
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + Math.PI);
    m.compose(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), q, new THREE.Vector3(s * (0.95 + rand() * 0.35), s * 0.95, s));
    clouds.setMatrixAt(i, m);
  }
  clouds.instanceMatrix.needsUpdate = true;
  clouds.computeBoundingSphere();
  return clouds;
}

/**
 * Builds the scenic landscape outside the curved glass wall.
 * Returned group is in hall world coordinates; add it directly to the scene.
 */
export function buildScenicLandscape(opts: ScenicLandscapeOptions = {}): THREE.Group {
  const def = defaultFrame();
  const origin = opts.origin ?? def.origin;
  const yaw = opts.yaw ?? def.yaw;
  const [az0, az1] = opts.azimuthDeg ?? [-180, 180];
  fullCircle = az1 - az0 >= 359.9;
  const a0 = az0 * DEG;
  const a1 = az1 * DEG;
  const rand = mulberry32(opts.seed ?? 20261216);

  const root = new THREE.Group();
  root.name = "scenic-landscape";
  root.position.set(origin.x, 0, origin.z);
  root.rotation.y = yaw;

  // Lambert keeps the shapes softly rounded; the hall's unlit garden stays flat beside it.
  // GKH-355 (Billy t1125u): the hills looked neon bright green. They are Lambert-lit by every
  // outdoor light rig at once (training pitch, side-volley field, Goalkeeper Wars and the hall
  // lights), while the lawn, paths and fields are unlit MeshBasicMaterial, so the pale hill
  // palette was pushed up to a glowing yellow-green. Draw the terrain (hills and ridges) unlit like the ground
  // around it; the vertex colours carry the sunlit / shaded variation.
  const terrainMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const trunkMat = new THREE.MeshLambertMaterial({ color: TRUNK });
  const canopyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Clouds hang high and face the viewer, so their visible faces get mostly the
  // lights' dim undersides and turn muddy khaki under Lambert alone. A warm
  // self-glow keeps them cream while the lobes still shade gently.
  const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xf3ead8, emissiveIntensity: 0.7 });

  root.add(buildHills(a0, a1, terrainMat));

  const ridges: RidgeSpec[] = [
    { name: "scenic-ridge-near", rFront: 106, rBack: 118, base: 8, amp: 8, color: RIDGE_NEAR, haze: 0.12, phase: 0.4, sink: 1 },
    { name: "scenic-ridge-mid", rFront: 117, rBack: 130, base: 13, amp: 11, color: RIDGE_MID, haze: 0.2, phase: 2.3, sink: 1 },
    { name: "scenic-ridge-far", rFront: 129, rBack: 144, base: 19, amp: 13, color: RIDGE_FAR, haze: 0.3, phase: 4.1, sink: 1 },
  ];
  // The distant ridges share the unlit terrain material (GKH-355): lit, the near ridge read as a
  // pale lime band behind the hills; unlit, the ridges keep their hazy sage / slate colours.
  for (const s of ridges) root.add(buildRidge(s, a0 - 4 * DEG, a1 + 4 * DEG, terrainMat));

  const trees = buildTrees(a0, a1, rand, trunkMat, canopyMat);
  root.add(trees.trunks, trees.canopies);
  root.userData.treeCount = trees.count;

  root.add(buildClouds(a0, a1, rand, cloudMat));
  return root;
}
