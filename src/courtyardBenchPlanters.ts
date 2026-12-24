import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FOUNTAIN_FX, FOUNTAIN_FZ } from "./gardenFountain";

/**
 * Exterior fountain courtyard: four low, curved warm-travertine bench-planters
 * (Option 1, approved) framing the four diagonal quadrants of the paved fountain
 * plaza. Each is an annular-sector travertine planter: a low inner wall on the
 * plaza-facing curve capped by a warm walnut slatted seating rim (radial slats
 * with fine shadow gaps, so visitors can sit facing the fountain), a recessed
 * dark bark-mulch bed, and a low outer kerb wall, filled with low Mediterranean
 * planting (clipped boxwood mounds, silvery rosemary / sage and rounded flowering
 * shrubs with low bloom clusters) kept under ~1.0 m so the fountain and the curved glass Hall facade
 * stay in full view.
 *
 * Built in the outdoor local frame (fountain centre FX, FZ), like
 * exteriorLandscaping.ts, and merged into a handful of vertex-coloured meshes.
 */

export const COURTYARD_CX = FOUNTAIN_FX;
export const COURTYARD_CZ = FOUNTAIN_FZ;

/** Radii (m) from the fountain centre. */
export const CBP = {
  rInner: 8.45, // plaza-facing face of the inner seat wall
  rSeatOuter: 9.01, // back of the walnut seat rim / inner face of the bed
  rBedOuter: 9.87, // outer face of the bed / inner face of the outer kerb
  rOuter: 10.05, // outer face of the outer kerb wall
  seatTop: 0.465, // walnut seat surface (seat height ~0.45-0.48 m)
  innerWallTop: 0.41,
  outerWallTop: 0.36,
  mulchTop: 0.27,
  baseY: -0.03,
  plantMax: 1.0,
} as const;

const DEG = Math.PI / 180;

/** Arc spans (degrees, atan2(z - CZ, x - CX)). Billy (t786u/t793u): all four curved
 *  bench-planters sit on the grass just outside the circular fountain plaza rim
 *  (plaza edge r 8.20 m; planter inner face r 8.45 m), concentric with the fountain,
 *  walnut seat rim facing inward. They occupy the west / south-west / south / south-east
 *  arc of the plaza: the north side is the main pitch (touchline only ~8.1 m from the
 *  fountain centre), the north-east and west mouths carry walkways, and the olive tree
 *  at (10.55, 9.29) blocks the east side. With dx = dz = 0 every arc is centred on the
 *  fountain; the older per-arc offsets below are kept for the walkability test.
 *  Former layout notes: one per diagonal quadrant, leaving
 *  wide gaps on the four approach axes: Goalkeeper Wars doors (~-16 deg),
 *  fountain -> field connector (~60 deg), fountain -> west perimeter walkway (~124 deg)
 *  and the spine path from the west (~180 deg). */
export const COURTYARD_BENCH_ARCS: { name: string; a0: number; a1: number; dx: number; dz: number }[] = [
  { name: "W (west, past the spine path)", a0: 178 * DEG, a1: 202 * DEG, dx: 0, dz: 0 },
  { name: "SW", a0: 215 * DEG, a1: 241 * DEG, dx: 0, dz: 0 },
  { name: "S (glass-wall side)", a0: 254 * DEG, a1: 282 * DEG, dx: 0, dz: 0 },
  { name: "SE (before the olive tree)", a0: 295 * DEG, a1: 325 * DEG, dx: 0, dz: 0 },
];

/** Walker keep-out test in the outdoor local frame (planter footprint + margin). */
export function inCourtyardBenchPlanter(x: number, z: number, margin = 0.3): boolean {
  for (const arc of COURTYARD_BENCH_ARCS) {
    const dx = x - (COURTYARD_CX + arc.dx);
    const dz = z - (COURTYARD_CZ + arc.dz);
    const r = Math.hypot(dx, dz);
    if (r < CBP.rInner - margin || r > CBP.rOuter + margin) continue;
    const a = Math.atan2(dz, dx);
    const pad = margin / Math.max(r, 1);
    let d = a - arc.a0;
    while (d < -Math.PI) d += Math.PI * 2;
    while (d > Math.PI) d -= Math.PI * 2;
    if (d >= -pad && d <= arc.a1 - arc.a0 + pad) return true;
  }
  return false;
}

// ---------------------------------------------------------------- palette (matches exteriorLandscaping)
const TRAVERTINE = 0xdccfb6;
const TRAVERTINE_SIDE = 0xc9bb9f;
const TRAVERTINE_TOP = 0xe2d6bf;
const WALNUT = 0x6e4c31;
const WALNUT_DARK = 0x4a3220;
const MULCH = 0x5a4634;
const ROSEMARY = [0x7c8f72, 0x8a9a7c, 0x74886c];
const SAGE = [0x93a08a, 0x9daa93];
const BOXWOOD = [0x4f7340, 0x587c46, 0x466a3a];
// Billy (t798u): richer natural greens for the flowering accent mounds (replacing pale lavender foliage)
const FLOWERING_LEAF = [0x4f6d3c, 0x587644, 0x466438];
const CLUSTER_CREAM = [0xefe6d0, 0xe3d6b8];
const CLUSTER_CORAL = [0xd79a80, 0xc9836c, 0xcf8f86];
const CLUSTER_PERI = [0x9a9cc0, 0xa6a6c6];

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

type Bucket = "stone" | "wood" | "soil" | "foliage" | "bloom";
class Batch {
  buckets = new Map<Bucket, THREE.BufferGeometry[]>();
  add(bucket: Bucket, geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, shade = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    g.computeVertexNormals();
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const c = new THREE.Color(color);
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const up = n.getY(i);
      const s = (0.8 + 0.24 * Math.max(0, Math.min(1, up * 0.5 + 0.5)) + 0.04 * n.getX(i)) * shade;
      cols[i * 3] = c.r * s;
      cols[i * 3 + 1] = c.g * s;
      cols[i * 3 + 2] = c.b * s;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    if (!this.buckets.has(bucket)) this.buckets.set(bucket, []);
    this.buckets.get(bucket)!.push(g);
  }
  build(parent: THREE.Object3D) {
    for (const [bucket, list] of this.buckets) {
      const merged = mergeGeometries(list, false)!;
      const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      mesh.name = `courtyard-bench-planters-${bucket}`;
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
  }
}

/** GKH-228 (Billy t737u/t739u): each curved bench-planter is translated off the fountain plaza
 *  paving onto the lawn pockets around it (dx, dz per arc), keeping its curve facing the fountain. */
let CCX = COURTYARD_CX;
let CCZ = COURTYARD_CZ;
const P = (r: number, a: number, y: number) => new THREE.Vector3(CCX + Math.cos(a) * r, y, CCZ + Math.sin(a) * r);

/** Solid annular sector between radii r0..r1, angles a0..a1, heights y0..y1. */
function annularSector(r0: number, r1: number, a0: number, a1: number, y0: number, y1: number): THREE.BufferGeometry {
  const steps = Math.max(4, Math.ceil((a1 - a0) / (2.5 * DEG)));
  const pos: number[] = [];
  const quad = (p: THREE.Vector3, q: THREE.Vector3, s: THREE.Vector3, t: THREE.Vector3) => {
    pos.push(p.x, p.y, p.z, q.x, q.y, q.z, s.x, s.y, s.z, p.x, p.y, p.z, s.x, s.y, s.z, t.x, t.y, t.z);
  };
  for (let i = 0; i < steps; i++) {
    const b0 = a0 + ((a1 - a0) * i) / steps;
    const b1 = a0 + ((a1 - a0) * (i + 1)) / steps;
    // top
    quad(P(r0, b0, y1), P(r1, b0, y1), P(r1, b1, y1), P(r0, b1, y1));
    // outer face
    quad(P(r1, b0, y0), P(r1, b1, y0), P(r1, b1, y1), P(r1, b0, y1));
    // inner face
    quad(P(r0, b1, y0), P(r0, b0, y0), P(r0, b0, y1), P(r0, b1, y1));
  }
  // radial end caps
  quad(P(r0, a0, y0), P(r0, a0, y1), P(r1, a0, y1), P(r1, a0, y0));
  quad(P(r1, a1, y0), P(r1, a1, y1), P(r0, a1, y1), P(r0, a1, y0));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const BLOB = new THREE.IcosahedronGeometry(1, 1);
const BLOB_LOW = new THREE.IcosahedronGeometry(1, 0);
const SPIKE = (() => {
  const g = new THREE.ConeGeometry(0.06, 1, 5, 1);
  g.translate(0, 0.5, 0);
  return g;
})();
const BLADE = (() => {
  const g = new THREE.PlaneGeometry(0.035, 1, 1, 2);
  g.translate(0, 0.5, 0);
  return g;
})();

function M(x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number, rx = 0, rz = 0) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")),
    new THREE.Vector3(sx, sy, sz),
  );
}

export type CourtyardBenchAudit = {
  arcs: { name: string; a0Deg: number; a1Deg: number; rInner: number; rOuter: number; seatTop: number; slats: number }[];
  plants: { kind: "boxwood" | "rosemary" | "lavender"; x: number; z: number }[];
};

export function buildCourtyardBenchPlanters(): { group: THREE.Group; audit: CourtyardBenchAudit } {
  const root = new THREE.Group();
  root.name = "courtyard-bench-planters";
  const batch = new Batch();
  const audit: CourtyardBenchAudit = { arcs: [], plants: [] };
  const { rInner, rSeatOuter, rBedOuter, rOuter, seatTop, innerWallTop, outerWallTop, mulchTop, baseY } = CBP;

  COURTYARD_BENCH_ARCS.forEach((arc, ai) => {
    const { a0, a1 } = arc;
    CCX = COURTYARD_CX + arc.dx;
    CCZ = COURTYARD_CZ + arc.dz;
    const rnd = mulberry32(7717 + ai * 131);
    // inner seat wall (plaza-facing curve) and outer kerb wall
    batch.add("stone", annularSector(rInner, rSeatOuter, a0, a1, baseY, innerWallTop), TRAVERTINE_SIDE);
    batch.add("stone", annularSector(rBedOuter, rOuter, a0, a1, baseY, outerWallTop), TRAVERTINE_SIDE);
    // outer kerb top: honed lighter cap
    batch.add("stone", annularSector(rBedOuter - 0.005, rOuter + 0.005, a0, a1, outerWallTop, outerWallTop + 0.012), TRAVERTINE_TOP);
    // radial end walls closing the bed at both arc ends
    for (const [e0, e1] of [
      [a0, a0 + 0.16 / ((rSeatOuter + rBedOuter) / 2)],
      [a1 - 0.16 / ((rSeatOuter + rBedOuter) / 2), a1],
    ]) {
      batch.add("stone", annularSector(rSeatOuter, rBedOuter, e0, e1, baseY, outerWallTop + 0.012), TRAVERTINE_SIDE);
    }
    // dark recessed shadow reveal under the seat rim (front face)
    batch.add("wood", annularSector(rInner - 0.004, rInner + 0.002, a0 + 0.01, a1 - 0.01, innerWallTop - 0.035, innerWallTop - 0.012), WALNUT_DARK);
    // walnut slatted seat rim: dark substrate + radial slats with fine gaps
    // seat substrate kept flush with the seat wall faces (no overhang past the inner wall or into the bed)
    batch.add("wood", annularSector(rInner, rSeatOuter, a0, a1, innerWallTop, seatTop - 0.028), WALNUT_DARK);
    const rMid = (rInner + rSeatOuter) / 2;
    const arcLen = (a1 - a0) * (rMid - 0.0);
    const pitch = 0.125;
    const n = Math.max(2, Math.round(arcLen / pitch));
    const seatDepth = rSeatOuter - rInner - 0.02; // slats sit 1 cm inside both seat edges (no overhang / clipping)
    for (let k = 0; k < n; k++) {
      const a = a0 + ((a1 - a0) * (k + 0.5)) / n;
      const w = ((a1 - a0) / n) * rMid - 0.016; // tangential slat width, leaving a ~1.6 cm shadow gap
      const cx = CCX + Math.cos(a) * rMid;
      const cz = CCZ + Math.sin(a) * rMid;
      // local +x radial
      batch.add("wood", UNIT_BOX, k % 2 ? WALNUT : 0x74512f, M(cx, seatTop - 0.016, cz, -a, seatDepth, 0.032, Math.max(0.05, w)));
    }
    // recessed bark mulch bed
    // GKH-228 (Billy t737u): the mulch slab ran flush to the outer kerb's inner face and out to
    // both radial end faces, so its brown edges showed / z-fought on the stone. Keep it 30 mm
    // inside the outer kerb and 30 mm inside each end wall.
    const soilInsetA = 0.03 / ((rSeatOuter + rBedOuter) / 2);
    batch.add("soil", annularSector(rSeatOuter + 0.005, rBedOuter - 0.03, a0 + soilInsetA, a1 - soilInsetA, mulchTop - 0.02, mulchTop), MULCH);

    // ---------------- contemporary museum planting (Billy t723u) ----------------
    // Layered curved border: clipped boxwood domes and sculptural agave rosettes as the
    // structural rhythm, drifts of ornamental fountain grass, rounded flowering shrub mounds and
    // naturalistic flower clusters in warm ochre, ivory, terracotta, soft blush and periwinkle.
    const bedMid = (rSeatOuter + rBedOuter) / 2;
    const endPad = 0.42 / bedMid;
    const span = a1 - a0 - endPad * 2;
    const count = Math.max(3, Math.round((span * bedMid) / 0.56));
    type K = "boxwood" | "agave" | "grass" | "lavender" | "flowers";
    const kinds: K[] = ["boxwood", "grass", "flowers", "lavender", "agave", "flowers", "grass", "boxwood", "lavender", "flowers"];
    const FLOWERS = [0xd9b45c, 0xf1e8d2, 0xc8704a, 0xe6b9b4, 0x9a9fd0, 0xe8cf8a];
    const GRASS = [0x7f9450, 0x8a9c58, 0x748a4a, 0x9aa468];
    const AGAVE_C = [0x8fa89a, 0x7f9a8c, 0x9db3a4];
    const at = (a: number, rr: number) => [CCX + Math.cos(a) * rr, CCZ + Math.sin(a) * rr] as const;
    const y = mulchTop - 0.01;
    for (let k = 0; k < count; k++) {
      const a = a0 + endPad + (span * (k + 0.5)) / count + (rnd() - 0.5) * 0.015;
      const kind = kinds[(k + ai * 3) % kinds.length];
      const rr = kind === "grass" ? bedMid + 0.1 : kind === "flowers" ? bedMid - 0.12 : bedMid + (rnd() - 0.5) * 0.06;
      const [x, z] = at(a, rr);
      if (kind === "boxwood") {
        const r = 0.31 + rnd() * 0.04;
        batch.add("foliage", BLOB, BOXWOOD[(k + ai) % 3], M(x, y + r * 0.8, z, rnd() * 6.28, r, r * 0.9, r));
        batch.add("foliage", BLOB, BOXWOOD[(k + ai + 1) % 3], M(x + 0.1, y + r * 0.55, z + 0.05, rnd() * 6.28, r * 0.62, r * 0.55, r * 0.62), 0.94);
      } else if (kind === "agave") {
        const leaves = 11;
        for (let j = 0; j < leaves; j++) {
          const b = (j / leaves) * 6.28 + rnd() * 0.3;
          const tilt = 0.55 + rnd() * 0.45;
          batch.add("foliage", SPIKE, AGAVE_C[j % 3], M(x, y + 0.04, z, b, 0.9, 0.42 + rnd() * 0.12, 0.55, tilt));
        }
        batch.add("foliage", BLOB_LOW, AGAVE_C[1], M(x, y + 0.08, z, 0, 0.13, 0.1, 0.13));
      } else if (kind === "grass") {
        const blades = 26;
        for (let j = 0; j < blades; j++) {
          const b = rnd() * 6.28;
          const d = rnd() * 0.1;
          const h = 0.42 + rnd() * 0.26;
          const lean = 0.25 + rnd() * 0.45;
          batch.add("foliage", BLADE, GRASS[j % 4], M(x + Math.sin(b) * d, y, z + Math.cos(b) * d, b, 1.3, h, 1, lean));
        }
        // a few warm seed plumes: slender curved blades rooted in the tuft (no floating cones)
        for (let j = 0; j < 4; j++) {
          const b = rnd() * 6.28;
          batch.add("foliage", BLADE, 0xc9bd93, M(x, y, z, b, 0.8, 0.54 + rnd() * 0.1, 1, 0.12 + rnd() * 0.15));
        }
      } else if (kind === "lavender") {
        // Billy (t798u): rounded flowering accent shrub instead of lavender spikes on thin stalks.
        // Multi-lobe mound in rich greens rooted in the mulch, with low rounded multi-lobe
        // bloom clusters nestled into the foliage.
        const lobes: { x: number; z: number; y: number; r: number; sy: number }[] = [];
        for (let j = 0; j < 4; j++) {
          const b = rnd() * 6.28;
          const d = j === 0 ? 0 : 0.12;
          const r = j === 0 ? 0.28 : 0.19;
          const sy = 0.64;
          const lx = x + Math.sin(b) * d;
          const lz = z + Math.cos(b) * d;
          const ly = y - 0.03 + r * sy;
          batch.add("foliage", BLOB, FLOWERING_LEAF[(j + k + ai) % 3], M(lx, ly, lz, rnd() * 6.28, r, r * sy, r * (0.92 + rnd() * 0.12)));
          lobes.push({ x: lx, z: lz, y: ly, r, sy });
        }
        const pal = [CLUSTER_CREAM, CLUSTER_CORAL, CLUSTER_PERI][(k + ai) % 3];
        const clusters = 3 + Math.floor(rnd() * 2);
        const yaw0 = rnd() * 6.28;
        for (let c = 0; c < clusters; c++) {
          const b = yaw0 + (c / clusters) * 6.28 + (rnd() - 0.5) * 0.6;
          const L = lobes[c % lobes.length];
          const t = 0.12 + rnd() * 0.26;
          const hx = L.x + Math.sin(b) * L.r * t;
          const hz = L.z + Math.cos(b) * L.r * t;
          const surf = L.y + L.r * L.sy * Math.sqrt(Math.max(0, 1 - t * t));
          const bs = 0.042 * (0.9 + rnd() * 0.2);
          for (let j = 0; j < 4; j++) {
            const q = (j / 4) * 6.28 + rnd() * 0.8;
            const dd = j === 0 ? 0 : bs * 0.6;
            batch.add("bloom", BLOB_LOW, pal[Math.floor(rnd() * pal.length)],
              M(hx + Math.sin(q) * dd, surf - bs * 1.45 + (j === 0 ? bs * 0.1 : 0), hz + Math.cos(q) * dd, q, bs, bs * 0.8, bs));
          }
        }
      } else {
        // flower cluster: low leafy mound with a drift of small blooms
        batch.add("foliage", BLOB, BOXWOOD[(k + 1) % 3], M(x, y + 0.1, z, rnd() * 6.28, 0.27, 0.13, 0.25), 1.05);
        const blooms = 9;
        const c0 = Math.floor(rnd() * FLOWERS.length);
        for (let j = 0; j < blooms; j++) {
          const b = rnd() * 6.28;
          const d = rnd() * 0.15; // kept over the mound so every bloom is nestled in the foliage
          const col = FLOWERS[(c0 + (j % 3 === 0 ? 1 : 0)) % FLOWERS.length];
          batch.add("bloom", BLOB_LOW, col, M(x + Math.sin(b) * d, y + 0.15 + rnd() * 0.04, z + Math.cos(b) * d, b, 0.055, 0.04, 0.055));
        }
      }
      audit.plants.push({ kind: kind === "agave" || kind === "grass" || kind === "flowers" ? "rosemary" : kind, x, z });
    }
    // low trailing groundcover sprigs along the outer kerb between the main plants
    for (let k = 0; k < count - 1; k++) {
      const a = a0 + endPad + (span * (k + 1)) / count;
      const [x, z] = at(a, rBedOuter - 0.16);
      batch.add("foliage", BLOB_LOW, ROSEMARY[k % 3], M(x, mulchTop + 0.07, z, rnd() * 6.28, 0.16, 0.09, 0.15));
      if (k % 2 === 0) batch.add("bloom", BLOB_LOW, FLOWERS[(k + ai) % FLOWERS.length], M(x + 0.05, mulchTop + 0.13, z - 0.03, 0, 0.045, 0.035, 0.045));
    }
    audit.arcs.push({ name: arc.name, a0Deg: a0 / DEG, a1Deg: a1 / DEG, rInner, rOuter, seatTop, slats: n });
  });

  batch.build(root);
  root.userData.audit = audit;
  return { group: root, audit };
}
