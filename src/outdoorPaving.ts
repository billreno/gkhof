import * as THREE from "three";
import { Mask, smoothOutline, simplifyCollinear, signedArea, pointInLoops, distToLoops, type P2 } from "./outdoorUnion";

/**
 * Realistic contemporary-museum stone-paver garden walkway for the outdoor
 * Goalkeeper Wars grounds, built in the outdoor local frame.
 *
 * The former path was a stack of flat beige rectangles, circles and rings, each
 * with its own curb ring, so curb borders cut straight across the walkway where
 * pieces overlapped. Here the whole walkway network is rasterised as ONE union
 * footprint; its outline is traced once, so the low 3D stone curb exists only
 * along the true outer grass edges. The surface is a single mesh carrying a
 * tileable kiln-mix brick herringbone texture in world-space UVs, meeting the lawn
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
export const DOOR_PATH_V0 = -0.3; // tucked just under the threshold sill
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

export function pavingContains(doorLoc: P2, x: number, z: number): boolean {
  // Straight stone walkway leaving the doors dead-centre and square to the doorway,
  // ending on the centre-line of the field's near-side perimeter walkway.
  const q = doorFrameUV(doorLoc, x, z);
  if (Math.abs(q.x) <= DOOR_PATH_HALF_W && q.z >= DOOR_PATH_V0 && q.z <= doorPathVEnd(doorLoc)) return true;
  // Fountain plaza ring (fountain basin covers the middle).
  const dp = Math.hypot(x - 1.5, z - 12.5);
  if (dp >= 2.3 && dp <= 8.2) return true;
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

/** GKH-251 (Billy t827u/t830u): rich autumn kiln-mix slim brick herringbone.
 *  One tile = KILN_TILE_M metres square (world-space UVs), 84 x 84 cells of 7 cm.
 *  Every brick is 3 cells long x 1 cell wide (21 x 7 cm module incl. ~1 cm joints).
 *  Brick colours are assigned per brick from a deterministic hash, so the colour
 *  layout only repeats with the whole tile. */
export const KILN_TILE_M = 5.88;
const KILN_CELLS = 84;
const KILN_TEX_PX = 2048;
const KILN_PALETTE: { name: string; rgb: [number, number, number]; w: number }[] = [
  { name: "sienna", rgb: [150, 78, 52], w: 0.27 },
  { name: "rust", rgb: [176, 98, 62], w: 0.25 },
  { name: "buff", rgb: [198, 146, 90], w: 0.19 },
  { name: "taupe", rgb: [166, 126, 98], w: 0.17 },
  { name: "espresso", rgb: [96, 60, 42], w: 0.12 },
];
const KILN_MORTAR: [number, number, number] = [196, 160, 124];

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

type Brick = { cells: [number, number][]; orient: "h" | "v" };

/** Herringbone ownership grid: owner[y*N+x] = brick index; bricks are 3x1 cells. */
export function kilnHerringbone(N = KILN_CELLS, L = 3): { owner: Int32Array; bricks: Brick[] } {
  const owner = new Int32Array(N * N).fill(-1);
  const bricks: Brick[] = [];
  const mod = (v: number) => ((v % N) + N) % N;
  const at = (x: number, y: number) => owner[mod(y) * N + mod(x)];
  const cellsFor = (x: number, y: number, o: "h" | "v"): [number, number][] => {
    const c: [number, number][] = [];
    for (let i = 0; i < L; i++) c.push(o === "h" ? [x + i, y] : [x, y + i]);
    return c;
  };
  const free = (c: [number, number][]) => c.every(([x, y]) => at(x, y) < 0);
  for (let s = 0; s < 2 * N; s++) {
    for (let y = 0; y < N; y++) {
      const x = mod(s - y);
      if (owner[y * N + x] >= 0) continue;
      let o: "h" | "v" = Math.floor((x + y) / L) % 2 === 0 ? "h" : "v";
      let c = cellsFor(x, y, o);
      if (!free(c)) {
        o = o === "h" ? "v" : "h";
        c = cellsFor(x, y, o);
      }
      if (!free(c)) throw new Error("herringbone placement failed");
      const id = bricks.length;
      bricks.push({ cells: c.map(([cx, cy]) => [mod(cx), mod(cy)]), orient: o });
      for (const [cx, cy] of c) owner[mod(cy) * N + mod(cx)] = id;
    }
  }
  return { owner, bricks };
}

export type KilnTextureData = { data: Uint8Array; size: number; bucket: Int32Array; brickRgb: Float32Array; bricks: number };

export function makeKilnBrickPixels(S = KILN_TEX_PX, N = KILN_CELLS): KilnTextureData {
  const { owner, bricks } = kilnHerringbone(N);
  const nb = bricks.length;
  const bucket = new Int32Array(nb);
  const brickRgb = new Float32Array(nb * 3);
  const cum: number[] = [];
  let acc = 0;
  for (const p of KILN_PALETTE) {
    acc += p.w;
    cum.push(acc);
  }
  for (let b = 0; b < nb; b++) {
    const [cx, cy] = bricks[b].cells[0];
    const salt = bricks[b].orient === "v" ? 7919 : 0;
    const r = hash2(cx, cy, 20261224 + salt);
    let k = cum.findIndex((c) => r < c);
    if (k < 0) k = KILN_PALETTE.length - 1;
    bucket[b] = k;
    const jitter = 1 + (hash2(cx, cy, 555 + salt) - 0.5) * 0.12;
    const warm = (hash2(cx, cy, 777 + salt) - 0.5) * 8;
    for (let q = 0; q < 3; q++) brickRgb[b * 3 + q] = KILN_PALETTE[k].rgb[q] * jitter + (q === 0 ? warm : q === 2 ? -warm * 0.5 : 0);
  }
  const data = new Uint8Array(S * S * 4);
  const cell = S / N;
  const jointPx = (S / 1024) * 2.4; // ~1 cm joint at 2048 px / 5.88 m
  const jm = jointPx / 2 / cell;
  for (let py = 0; py < S; py++) {
    const fy0 = py / cell;
    const cy = Math.min(N - 1, Math.floor(fy0));
    const fy = fy0 - cy;
    for (let px = 0; px < S; px++) {
      const fx0 = px / cell;
      const cx = Math.min(N - 1, Math.floor(fx0));
      const fx = fx0 - cx;
      const bid = owner[cy * N + cx];
      let mortar = false;
      if (fx < jm && owner[cy * N + ((cx - 1 + N) % N)] !== bid) mortar = true;
      else if (fx > 1 - jm && owner[cy * N + ((cx + 1) % N)] !== bid) mortar = true;
      else if (fy < jm && owner[((cy - 1 + N) % N) * N + cx] !== bid) mortar = true;
      else if (fy > 1 - jm && owner[((cy + 1) % N) * N + cx] !== bid) mortar = true;
      const fine = hash2(px, py, 31) - 0.5;
      const blot = hash2(px >> 2, py >> 2, 57) - 0.5;
      const i = (py * S + px) * 4;
      if (mortar) {
        const sh = 1 + fine * 0.05 + blot * 0.04;
        for (let q = 0; q < 3; q++) data[i + q] = Math.max(0, Math.min(255, Math.round(KILN_MORTAR[q] * sh)));
      } else {
        // matte weathered clay: fine grain + soft blotches + gentle darkening toward the joint
        const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
        const edgeShade = edge < 0.08 ? 0.965 : 1;
        const sh = (1 + fine * 0.06 + blot * 0.07) * edgeShade;
        for (let q = 0; q < 3; q++) data[i + q] = Math.max(0, Math.min(255, Math.round(brickRgb[bid * 3 + q] * sh)));
      }
      data[i + 3] = 255;
    }
  }
  return { data, size: S, bucket, brickRgb, bricks: nb };
}

export function makePaverTexture(): THREE.DataTexture {
  const px = makeKilnBrickPixels();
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
    .map((l) => smoothOutline(l)); // GKH-238: straight runs stay straight (no scalloped diagonal edges)

  // ---- surface: triangulate the traced union outline itself ----
  // GKH-228 (Billy t738u): the former 0.25 m grid (0.05 m sub-cells on boundary cells, kept when
  // the sub-cell centre was inside) left a stair-stepped paving edge up to ~0.05 m inside the
  // smooth curb outline, so jagged lawn triangles showed between pavers and the curved curb.
  // Triangulating the outline loops makes the paver edge follow the curb curve exactly.
  const TILE = KILN_TILE_M;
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
  // show a floating slab lip; a thin vertical brick skirt on the outline itself drops from the
  // deck down to y -0.04 (2 cm into the turf), so the edge reads as brick set flush into the grass.
  const skirtPos: number[] = [];
  const skirtCol: number[] = [];
  const skirtTop = new THREE.Color(0x8f5238);
  const skirtBot = new THREE.Color(0x6e3e2a);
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
