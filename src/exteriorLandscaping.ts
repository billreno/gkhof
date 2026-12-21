import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pavingContains, doorFrameUV, DOOR_OUT_DIR, DOOR_WALL_DIR, type PavingSpec } from "./outdoorPaving";
import { Mask, chaikin, simplifyCollinear, signedArea, pointInLoops, type P2 } from "./outdoorUnion";

/**
 * Exterior grounds planting for the Hall of Fame: living Mediterranean museum
 * trees (sculpted olive / holm-oak canopies with tapered, forking trunks and
 * slender layered cypresses), each grounded on a mulch ring inside a low
 * sandstone tree curb, plus layered border plantings, sandstone bed edging,
 * warm-brass bollard lights, travertine-and-walnut bench pockets and a few
 * terracotta planters along the outdoor walkways.
 *
 * Built in the outdoor local frame (the same frame as the garden, fountain,
 * walkways and Goalkeeper Wars field in hall.ts / gkWarsOutdoor.ts), so the
 * returned group is added straight to that `out` group.
 *
 * All scenery uses unlit MeshBasicMaterial with baked vertex shading, matching
 * the flat, warm outdoor palette. Geometry is merged per material, so the whole
 * planting adds only a handful of draw calls.
 */

export type ExteriorLandscapingOptions = {
  /** Goalkeeper Wars doorway midpoint in the outdoor local frame. */
  doorLoc: P2;
  /** World-space -> outdoor local frame. */
  toLocal: (wx: number, wz: number) => P2;
  /** Outdoor local frame -> world space. */
  toWorld: (lx: number, lz: number) => P2;
  /** Hall frame (hall.ts frameAt). */
  frameAt: (s: number) => { x: number; z: number; tx: number; tz: number; lx: number; lz: number; right: P2; left: P2 };
};

const LAWN_Y = -0.02;
const WALK_Y = 0.012;

// ---------------------------------------------------------------- utilities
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
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function pip(x: number, z: number, poly: P2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
  }
  return c;
}
function distToPolyEdge(x: number, z: number, poly: P2[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j];
    const b = poly[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

/** Collects transformed, vertex-coloured parts and merges them into one mesh per bucket. */
class Batch {
  buckets = new Map<string, THREE.BufferGeometry[]>();
  add(bucket: string, geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, shade?: (x: number, y: number, z: number) => number) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (m) g.applyMatrix4(m);
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const c = new THREE.Color(color);
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      // baked soft top light: upward faces lighter, undersides deeper
      const up = n.getY(i);
      let s = 0.8 + 0.24 * clamp01(up * 0.5 + 0.5) + 0.04 * n.getX(i);
      if (shade) s *= shade(p.getX(i), p.getY(i), p.getZ(i));
      cols[i * 3] = c.r * s;
      cols[i * 3 + 1] = c.g * s;
      cols[i * 3 + 2] = c.b * s;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    if (!this.buckets.has(bucket)) this.buckets.set(bucket, []);
    this.buckets.get(bucket)!.push(g);
  }
  build(parent: THREE.Object3D, name: string) {
    for (const [bucket, list] of this.buckets) {
      const merged = mergeGeometries(list, false)!;
      const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      mesh.name = `${name}-${bucket}`;
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
  }
}

const M4 = () => new THREE.Matrix4();
function trs(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return M4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(sx, sy, sz));
}
/** Matrix placing a unit cylinder (y axis) from a to b, with optional radii. */
function between(a: THREE.Vector3, b: THREE.Vector3): { m: THREE.Matrix4; len: number } {
  const d = b.clone().sub(a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return { m: M4().compose(mid, q, new THREE.Vector3(1, 1, 1)), len };
}

/** Lumpy organic blob: icosahedron with smooth radial noise. */
function blob(detail: number, seed: number, lump = 0.16): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute("position");
  const rnd = mulberry32(seed);
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + lump * (0.55 * Math.sin(2.3 * x + ph[0]) * Math.cos(1.9 * z + ph[1]) + 0.45 * Math.sin(3.1 * y + 1.7 * x + ph[2]) + 0.3 * Math.cos(2.7 * z - 2.2 * y + ph[3]));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- palette
const BARK = 0x7a6249;
const BARK_DARK = 0x66503b;
const OLIVE = [0x7f8f66, 0x8b9a6e, 0x97a578, 0x74875f, 0xa3ad82];
const OAK = [0x5f7a4c, 0x6b8654, 0x56714a, 0x78925c, 0x637f50];
const CYPRESS = [0x4d6744, 0x566f48, 0x455e3f, 0x5f784e];
const MULCH = 0x6b5440;
const SANDSTONE = 0xd3c4a7;
const SANDSTONE_SIDE = 0xb9a987;
const TRAVERTINE = 0xdccfb6;
const WALNUT = 0x6e4c31;
const BRASS = 0xb08d4f;
const BRASS_DARK = 0x8c6e3b;
const LENS = 0xffe6b0;
const TERRACOTTA = 0xb5724f;
const TERRACOTTA_DARK = 0x9d5f40;
const GRASS_BLADE = [0x9aa86a, 0xa8b276, 0x8c9d62, 0xb3b581];
const ROSEMARY = [0x6f8466, 0x7c8f6c];
const LAVENDER_LEAF = 0x8a9a86;
const LAVENDER_BLOOM = [0x8f86a8, 0x9a8fb0, 0x847ba0];
const BOXWOOD = [0x5d7a48, 0x68844f, 0x557142];
const AGAVE = [0x8fa08a, 0x9aaa90];
const BLOOMS = [0xe9dcc4, 0xd9c38f, 0xc9c0d6, 0xe6d3c8];

// ---------------------------------------------------------------- building footprint (world)
function buildingPolys(frameAt: ExteriorLandscapingOptions["frameAt"]): { polys: P2[][]; rotC: P2 } {
  const polys: P2[][] = [];
  const L: P2[] = [];
  const R: P2[] = [];
  for (let s = -5.88; s <= 57.6 + 1e-6; s += 0.21) {
    const f = frameAt(Math.min(s, 57.6));
    L.push({ x: f.left.x, z: f.left.z });
    R.push({ x: f.right.x, z: f.right.z });
  }
  polys.push([...L, ...R.reverse()]);
  // Museum Shop behind the left foyer wall
  {
    const a: P2[] = [];
    const b: P2[] = [];
    for (let s = -5.88; s <= -0.42 + 1e-6; s += 0.21) {
      const f = frameAt(Math.min(s, -0.42));
      a.push({ x: f.left.x, z: f.left.z });
      b.push({ x: f.left.x + f.lx * 3.6, z: f.left.z + f.lz * 3.6 });
    }
    polys.push([...a, ...b.reverse()]);
  }
  // Map cove (branch off the right wall at s = 40.5) and the Research Library beyond it.
  {
    const br = { s: 40.5, turn: -1.08, length: 7.6, mouth: 2.55 };
    const door = frameAt(br.s);
    let tx = door.tx * Math.cos(br.turn) + door.lx * Math.sin(br.turn);
    let tz = door.tz * Math.cos(br.turn) + door.lz * Math.sin(br.turn);
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const lx = tz;
    const lz = -tx;
    const jA = frameAt(br.s - br.mouth).right;
    const jB = frameAt(br.s + br.mouth).right;
    const mid = { x: (jA.x + jB.x) / 2, z: (jA.z + jB.z) / 2 };
    const score = (p: P2) => (p.x - mid.x) * lx + (p.z - mid.z) * lz;
    const left0 = score(jA) >= score(jB) ? jA : jB;
    const right0 = left0 === jA ? jB : jA;
    const half = Math.hypot(left0.x - right0.x, left0.z - right0.z) / 2;
    const end = { x: mid.x + tx * (br.length + 0.6), z: mid.z + tz * (br.length + 0.6) };
    const back = { x: mid.x - tx * 1.25, z: mid.z - tz * 1.25 };
    const cove = [
      { x: back.x + lx * half, z: back.z + lz * half },
      { x: end.x + lx * half, z: end.z + lz * half },
      { x: end.x - lx * half, z: end.z - lz * half },
      { x: back.x - lx * half, z: back.z - lz * half },
    ];
    polys.push(cove);
    const R0 = right0;
    const R1 = { x: mid.x + tx * br.length - lx * half, z: mid.z + tz * br.length - lz * half };
    let ux = R1.x - R0.x;
    let uz = R1.z - R0.z;
    const width = Math.hypot(ux, uz) || 1;
    ux /= width;
    uz /= width;
    let vx = -uz;
    let vz = ux;
    if (vx * lx + vz * lz > 0) {
      vx = -vx;
      vz = -vz;
    }
    const TW = (u: number, v: number): P2 => ({ x: R0.x + ux * u + vx * v, z: R0.z + uz * u + vz * v });
    let depth = 0;
    let uBL = 0;
    for (let i = 0; i <= 22; i++) {
      const s = 37.95 + ((27.75 - 37.95) * i) / 22;
      const f = frameAt(s);
      const wx = f.right.x - f.lx * 0.2;
      const wz = f.right.z - f.lz * 0.2;
      const v = (wx - R0.x) * vx + (wz - R0.z) * vz;
      if (i === 22) {
        depth = v;
        uBL = (wx - R0.x) * ux + (wz - R0.z) * uz;
      }
    }
    polys.push([TW(-0.6, -0.6), TW(width + 0.6, -0.6), TW(width + 0.6, depth + 0.6), TW(uBL - 0.6, depth + 0.6)]);
  }
  const f = frameAt(57.6);
  return { polys, rotC: { x: f.x + f.tx * 8.4, z: f.z + f.tz * 8.4 } };
}

// ---------------------------------------------------------------- site model
type Circle = { x: number; z: number; r: number };

class Site {
  loops: P2[][] = [];
  bPolys: P2[][] = [];
  rotC: P2 = { x: 0, z: 0 };
  occupied: Circle[] = [];
  doorLoc: P2;
  toWorld: (lx: number, lz: number) => P2;
  front: { x: number; z: number; ux: number; uz: number; ox: number; oz: number };
  constructor(o: ExteriorLandscapingOptions) {
    this.doorLoc = o.doorLoc;
    this.toWorld = o.toWorld;
    const mask = new Mask(-44, -8, 13, 50, 0.1);
    mask.fill((x, z) => pavingContains(o.doorLoc, x, z));
    this.loops = mask
      .loops()
      .map(simplifyCollinear)
      .filter((l) => Math.abs(signedArea(l)) > 1.0)
      .map((l) => chaikin(l, 2));
    const b = buildingPolys(o.frameAt);
    this.bPolys = b.polys;
    this.rotC = b.rotC;
    const ef = o.frameAt(-5.88);
    this.front = { x: ef.x, z: ef.z, ux: ef.lx, uz: ef.lz, ox: -ef.tx, oz: -ef.tz };
  }
  paved(x: number, z: number) {
    return pavingContains(this.doorLoc, x, z);
  }
  /** Distance from a point to the paving outline (0 when on the outline). */
  distPaving(x: number, z: number): number {
    let best = Infinity;
    for (const loop of this.loops) {
      for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
        const a = loop[j];
        const b = loop[i];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
        best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
      }
    }
    return best;
  }
  buildingDist(x: number, z: number): number {
    const w = this.toWorld(x, z);
    let best = Math.hypot(w.x - this.rotC.x, w.z - this.rotC.z) - 8.6;
    for (const p of this.bPolys) {
      const d = distToPolyEdge(w.x, w.z, p);
      best = Math.min(best, pip(w.x, w.z, p) ? -d : d);
    }
    return best;
  }
  frontUV(x: number, z: number) {
    const w = this.toWorld(x, z);
    const dx = w.x - this.front.x;
    const dz = w.z - this.front.z;
    return { u: dx * this.front.ux + dz * this.front.uz, v: dx * this.front.ox + dz * this.front.oz };
  }
  /** Planned front-door parking lot + approach (reserved, with margin). */
  inFrontParking(x: number, z: number, margin = 1.5) {
    const q = this.frontUV(x, z);
    return q.v > -0.5 && q.v < 26.2 + margin && Math.abs(q.u) < 14.6 + margin;
  }
  inPitch(x: number, z: number, m = 0) {
    // main GK Wars pitch incl. its grass run-off behind the goals
    return x > -35.2 - m && x < 5.2 + m && z > 23.2 - m && z < 42.8 + m;
  }
  inSideField(x: number, z: number, m = 0) {
    return x > 22.4 - m && x < 55.6 + m && z > 2.4 - m && z < 24.6 + m;
  }
  inFountain(x: number, z: number, m = 0) {
    return Math.hypot(x - 1.5, z - 12.5) < 2.8 + m;
  }
  /** Ground surface height at a point. */
  groundY(x: number, z: number) {
    return this.paved(x, z) ? WALK_Y : LAWN_Y;
  }
}

// ---------------------------------------------------------------- trees
type TreeKind = "olive" | "oak" | "cypress";

const GEO = {
  blobA: blob(1, 11, 0.17),
  blobB: blob(1, 23, 0.2),
  blobC: blob(0, 37, 0.18),
  cyBlob: blob(1, 51, 0.1),
  tuft: blob(0, 67, 0.22),
  trunk: new THREE.CylinderGeometry(0.7, 1, 1, 7, 1),
  branch: new THREE.CylinderGeometry(0.55, 1, 1, 5, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16, 1),
  cylLow: new THREE.CylinderGeometry(1, 1, 1, 10, 1),
  disc: new THREE.CircleGeometry(1, 20),
  curbOuter: new THREE.CylinderGeometry(1, 1, 1, 20, 1, true),
  curbInner: (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); g.scale(-1, 1, 1); return g; })(),
  ring: new THREE.RingGeometry(0.8, 1, 24),
  box: new THREE.BoxGeometry(1, 1, 1),
  blade: (() => {
    // slender curved grass blade: tapered 3-segment strip
    const g = new THREE.PlaneGeometry(0.05, 1, 1, 3);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5;
      p.setX(i, p.getX(i) * (1 - t * 0.85));
      p.setZ(i, 0.28 * t * t);
      p.setY(i, t);
    }
    g.computeVertexNormals();
    return g;
  })(),
  spike: (() => {
    const g = new THREE.ConeGeometry(0.07, 1, 4, 1);
    g.translate(0, 0.5, 0);
    return g;
  })(),
};

function canopyCluster(batch: Batch, rnd: () => number, cx: number, cy: number, cz: number, r: number, palette: number[], flat = 0.78) {
  const g = rnd() < 0.5 ? GEO.blobA : GEO.blobB;
  const col = palette[Math.floor(rnd() * palette.length)];
  batch.add("foliage", g, col, trs(cx, cy, cz, (rnd() - 0.5) * 0.4, rnd() * 6.28, (rnd() - 0.5) * 0.4, r * (0.9 + rnd() * 0.25), r * flat * (0.9 + rnd() * 0.2), r * (0.9 + rnd() * 0.25)),
    (_x, y) => 0.86 + 0.2 * clamp01((y - (cy - r)) / (2 * r)));
}

function limb(batch: Batch, a: THREE.Vector3, b: THREE.Vector3, r0: number, color = BARK) {
  const { m, len } = between(a, b);
  const sm = m.clone().multiply(M4().makeScale(r0, len, r0));
  batch.add("bark", GEO.branch, color, sm);
}

/** Sculpted Mediterranean canopy tree: olive (silvery, spreading) or holm oak (deeper, domed). */
function canopyTree(batch: Batch, kind: "olive" | "oak", rnd: () => number, s: number) {
  const olive = kind === "olive";
  const pal = olive ? OLIVE : OAK;
  const trunkH = (olive ? 1.55 : 1.9) * s;
  const lean = (rnd() - 0.5) * 0.12;
  const leanDir = rnd() * 6.28;
  const top = new THREE.Vector3(Math.sin(leanDir) * lean * trunkH, trunkH, Math.cos(leanDir) * lean * trunkH);
  // tapered trunk with a slightly flared base
  {
    const base = new THREE.Vector3(0, -0.03, 0);
    const { m, len } = between(base, top);
    const r = (olive ? 0.17 : 0.2) * s;
    batch.add("bark", GEO.trunk, olive ? BARK : BARK_DARK, m.clone().multiply(M4().makeScale(r, len, r)));
    batch.add("bark", GEO.trunk, olive ? BARK : BARK_DARK, trs(0, 0.08 * s, 0, 0, 0, 0, r * 1.45, 0.2 * s, r * 1.45));
  }
  // forked primary branches
  const forks = olive ? 3 : 4;
  const tips: THREE.Vector3[] = [];
  const yaw0 = rnd() * 6.28;
  for (let i = 0; i < forks; i++) {
    const a = yaw0 + (i / forks) * 6.28 + (rnd() - 0.5) * 0.6;
    const start = top.clone().lerp(new THREE.Vector3(0, 0, 0), 0.12 + rnd() * 0.2);
    const reach = (olive ? 0.95 : 1.15) * s * (0.8 + rnd() * 0.4);
    const rise = (olive ? 1.05 : 1.2) * s * (0.85 + rnd() * 0.3);
    const tip = new THREE.Vector3(start.x + Math.sin(a) * reach, start.y + rise, start.z + Math.cos(a) * reach);
    limb(batch, start, tip, (olive ? 0.075 : 0.09) * s, olive ? BARK : BARK_DARK);
    tips.push(tip);
    if (olive && rnd() < 0.7) {
      const a2 = a + (rnd() - 0.5) * 1.2;
      const t2 = new THREE.Vector3(tip.x + Math.sin(a2) * 0.5 * s, tip.y + 0.45 * s, tip.z + Math.cos(a2) * 0.5 * s);
      limb(batch, tip.clone().lerp(start, 0.3), t2, 0.045 * s);
    }
  }
  // crown: overlapping irregular clusters
  const crownY = trunkH + (olive ? 1.35 : 1.55) * s;
  const crownR = (olive ? 1.75 : 2.05) * s;
  const n = 7 + Math.floor(rnd() * 3);
  canopyCluster(batch, rnd, top.x * 0.5, crownY + 0.25 * s, top.z * 0.5, (olive ? 1.25 : 1.45) * s, pal, olive ? 0.72 : 0.82);
  for (let i = 0; i < n - 1; i++) {
    const a = yaw0 + (i / (n - 1)) * 6.28 + (rnd() - 0.5) * 0.5;
    const rr = crownR * (0.55 + rnd() * 0.35);
    const yy = crownY + (rnd() - 0.45) * (olive ? 0.75 : 0.9) * s;
    const t = tips[i % tips.length];
    const cx = lerp(Math.sin(a) * rr, t.x, 0.35);
    const cz = lerp(Math.cos(a) * rr, t.z, 0.35);
    canopyCluster(batch, rnd, cx, yy, cz, (olive ? 0.78 : 0.92) * s * (0.85 + rnd() * 0.3), pal, olive ? 0.7 : 0.8);
  }
  // a couple of high accent clusters catch the light
  for (let i = 0; i < 2; i++) {
    const a = rnd() * 6.28;
    canopyCluster(batch, rnd, Math.sin(a) * crownR * 0.4, crownY + (olive ? 0.75 : 0.95) * s, Math.cos(a) * crownR * 0.4, (olive ? 0.7 : 0.85) * s, pal, 0.75);
  }
}

/** Slender layered Italian cypress: stacked, slightly offset tapered tiers. */
function cypressTree(batch: Batch, rnd: () => number, s: number) {
  batch.add("bark", GEO.trunk, BARK_DARK, trs(0, 0.3 * s, 0, 0, 0, 0, 0.11 * s, 0.65 * s, 0.11 * s));
  const H = 5.6 * s;
  const tiers = 7;
  const twist = rnd() * 6.28;
  const h0 = (H / tiers) * 1.55;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 0.5 * s + h0 * 0.42 + t * (H - 0.5 * s - h0 * 0.42);
    const prof = Math.sin(Math.PI * (0.18 + 0.8 * t));
    const r = (0.62 * (1 - t * 0.78) + 0.08) * s * (0.9 + 0.2 * prof);
    const h = h0;
    const off = 0.05 * s;
    const a = twist + i * 2.4;
    const col = CYPRESS[Math.floor(rnd() * CYPRESS.length)];
    batch.add("foliage", GEO.cyBlob, col, trs(Math.sin(a) * off, y, Math.cos(a) * off, 0, a, 0, r, h * 0.5, r * (0.92 + rnd() * 0.16)),
      (_x, yy) => 0.88 + 0.18 * clamp01((yy - (y - h * 0.5)) / h));
  }
  batch.add("foliage", GEO.cyBlob, CYPRESS[1], trs(0, H + 0.05 * s, 0, 0, 0, 0, 0.12 * s, 0.42 * s, 0.12 * s));
}

/** Low sandstone tree curb with a mulch ring inside; base sits on the lawn. */
function treeCurb(batch: Batch, r: number, paved: boolean) {
  const y0 = paved ? WALK_Y : LAWN_Y;
  const h = 0.16;
  // curb wall + top
  batch.add("stone", GEO.curbOuter, SANDSTONE_SIDE, trs(0, y0 + h / 2, 0, 0, 0, 0, r, h, r));
  const top = GEO.ring.clone();
  top.rotateX(-Math.PI / 2);
  batch.add("stone", top, SANDSTONE, trs(0, y0 + h + 0.002, 0, 0, 0, 0, r, 1, r));
  batch.add("stone", GEO.curbInner, SANDSTONE_SIDE, trs(0, y0 + h / 2, 0, 0, 0, 0, r * 0.8, h, r * 0.8));
  const mulch = GEO.disc.clone();
  mulch.rotateX(-Math.PI / 2);
  batch.add("soil", mulch, MULCH, trs(0, y0 + h * 0.62, 0, 0, 0, 0, r * 0.81, 1, r * 0.81));
}

// ---------------------------------------------------------------- border plantings
type PlantKind = "grass" | "lavender" | "rosemary" | "boxwood" | "agave" | "bloom";

function grassTuft(batch: Batch, rnd: () => number, x: number, y: number, z: number, s: number) {
  const n = 9 + Math.floor(rnd() * 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + rnd() * 0.6;
    const tilt = 0.18 + rnd() * 0.42;
    const h = s * (0.55 + rnd() * 0.45);
    const rr = rnd() * 0.08 * s;
    batch.add("foliage", GEO.blade, GRASS_BLADE[Math.floor(rnd() * GRASS_BLADE.length)],
      trs(x + Math.sin(a) * rr, y - 0.01, z + Math.cos(a) * rr, tilt, a, 0, s * 0.9, h, s * 0.9));
  }
  // a few soft seed plumes
  for (let i = 0; i < 3; i++) {
    const a = rnd() * 6.28;
    const h = s * (0.85 + rnd() * 0.25);
    batch.add("foliage", GEO.blade, 0xc9bd93, trs(x, y - 0.01, z, 0.12 + rnd() * 0.15, a, 0, s * 0.5, h, s * 0.5));
  }
}

function mound(batch: Batch, rnd: () => number, x: number, y: number, z: number, r: number, cols: number[], flat = 0.7) {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28;
    const d = i === 0 ? 0 : r * 0.45;
    const rr = i === 0 ? r : r * 0.7;
    batch.add("foliage", i % 2 ? GEO.blobA : GEO.tuft, cols[Math.floor(rnd() * cols.length)],
      trs(x + Math.sin(a) * d, y + rr * flat * 0.75, z + Math.cos(a) * d, 0, a, 0, rr, rr * flat, rr * (0.9 + rnd() * 0.2)));
  }
}

function lavender(batch: Batch, rnd: () => number, x: number, y: number, z: number, s: number) {
  mound(batch, rnd, x, y, z, 0.34 * s, [LAVENDER_LEAF], 0.62);
  const n = 7 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.28;
    const d = rnd() * 0.24 * s;
    const h = s * (0.42 + rnd() * 0.18);
    const bx = x + Math.sin(a) * d;
    const bz = z + Math.cos(a) * d;
    const tilt = 0.1 + rnd() * 0.2;
    batch.add("foliage", GEO.blade, LAVENDER_LEAF, trs(bx, y + 0.12 * s, bz, tilt, a, 0, s * 0.35, h, s * 0.35));
    batch.add("bloom", GEO.spike, LAVENDER_BLOOM[Math.floor(rnd() * LAVENDER_BLOOM.length)],
      trs(bx + Math.sin(a) * tilt * h, y + 0.12 * s + h * 0.72, bz + Math.cos(a) * tilt * h, tilt, a, 0, s * 0.55, s * 0.26, s * 0.55));
  }
}

function rosemary(batch: Batch, rnd: () => number, x: number, y: number, z: number, s: number) {
  mound(batch, rnd, x, y, z, 0.36 * s, ROSEMARY, 0.6);
  for (let i = 0; i < 4; i++) {
    const a = rnd() * 6.28;
    batch.add("foliage", GEO.blade, ROSEMARY[i % 2], trs(x + Math.sin(a) * 0.15 * s, y + 0.1 * s, z + Math.cos(a) * 0.15 * s, 0.5 + rnd() * 0.4, a, 0, s * 0.5, s * 0.35, s * 0.5));
  }
}

function boxwood(batch: Batch, rnd: () => number, x: number, y: number, z: number, s: number) {
  mound(batch, rnd, x, y, z, 0.4 * s, BOXWOOD, 0.85);
}

function agave(batch: Batch, rnd: () => number, x: number, y: number, z: number, s: number) {
  const n = 11;
  const yaw = rnd() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = yaw + (i / n) * 6.28;
    const t = i / n;
    const tilt = 0.45 + 0.55 * ((i * 7) % 5) / 5;
    const len = s * (0.5 + 0.25 * (1 - Math.abs(t - 0.5)));
    batch.add("foliage", GEO.spike, AGAVE[i % 2], trs(x, y - 0.01, z, tilt, a, 0, s * 1.1, len, s * 0.55));
  }
  batch.add("foliage", GEO.tuft, AGAVE[0], trs(x, y + 0.08 * s, z, 0, 0, 0, 0.16 * s, 0.12 * s, 0.16 * s));
}

function bloom(batch: Batch, rnd: () => number, x: number, y: number, z: number, s: number) {
  mound(batch, rnd, x, y, z, 0.3 * s, BOXWOOD, 0.6);
  const col = BLOOMS[Math.floor(rnd() * BLOOMS.length)];
  for (let i = 0; i < 6; i++) {
    const a = rnd() * 6.28;
    const d = rnd() * 0.22 * s;
    batch.add("bloom", GEO.tuft, col, trs(x + Math.sin(a) * d, y + s * (0.2 + rnd() * 0.08), z + Math.cos(a) * d, 0, a, 0, 0.055 * s, 0.04 * s, 0.055 * s));
  }
}

function plant(batch: Batch, kind: PlantKind, rnd: () => number, x: number, y: number, z: number, s: number) {
  if (kind === "grass") grassTuft(batch, rnd, x, y, z, s);
  else if (kind === "lavender") lavender(batch, rnd, x, y, z, s);
  else if (kind === "rosemary") rosemary(batch, rnd, x, y, z, s);
  else if (kind === "boxwood") boxwood(batch, rnd, x, y, z, s);
  else if (kind === "agave") agave(batch, rnd, x, y, z, s);
  else bloom(batch, rnd, x, y, z, s);
}

// ---------------------------------------------------------------- furniture

/** Travertine-and-walnut museum bench; local +z is the seat's front. */
function bench(batch: Batch, x: number, y: number, z: number, yaw: number) {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const put = (bucket: string, g: THREE.BufferGeometry, col: number, lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, rx = 0) => {
    const m = M4().compose(new THREE.Vector3(x, y, z).add(new THREE.Vector3(lx, ly, lz).applyQuaternion(q)),
      q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0))), new THREE.Vector3(sx, sy, sz));
    batch.add(bucket, g, col, m);
  };
  for (const sx of [-0.72, 0.72]) {
    put("stone", GEO.box, TRAVERTINE, sx, 0.2, -0.02, 0.14, 0.4, 0.5);
    put("brass", GEO.box, BRASS_DARK, sx, 0.62, -0.27, 0.04, 0.4, 0.04);
  }
  for (let k = 0; k < 4; k++) put("wood", GEO.box, WALNUT, 0, 0.43, -0.2 + k * 0.13, 1.8, 0.04, 0.105);
  for (let k = 0; k < 2; k++) put("wood", GEO.box, WALNUT, 0, 0.66 + k * 0.15, -0.29 - k * 0.025, 1.8, 0.11, 0.035, -0.12);
}

/** Recessed bench pocket: a small honed travertine pad set into the lawn beside the walkway. */
function benchPad(batch: Batch, x: number, z: number, yaw: number) {
  const y0 = LAWN_Y;
  batch.add("stone", GEO.box, SANDSTONE_SIDE, trs(x, y0 + 0.02, z, 0, yaw, 0, 2.7, 0.05, 1.5));
  batch.add("stone", GEO.box, TRAVERTINE, trs(x, y0 + 0.046, z, 0, yaw, 0, 2.6, 0.006, 1.4));
}

function planter(batch: Batch, x: number, y: number, z: number, r: number, rnd: () => number) {
  const h = 0.62;
  batch.add("terra", GEO.cylLow, TERRACOTTA_DARK, trs(x, y + 0.04, z, 0, 0, 0, r * 0.78, 0.08, r * 0.78));
  batch.add("terra", GEO.trunk, TERRACOTTA, trs(x, y + h / 2, z, 0, 0, 0, r, h, r));
  batch.add("terra", GEO.cylLow, TERRACOTTA_DARK, trs(x, y + h - 0.04, z, 0, 0, 0, r * 1.08, 0.09, r * 1.08));
  const soil = GEO.disc.clone();
  soil.rotateX(-Math.PI / 2);
  batch.add("soil", soil, MULCH, trs(x, y + h - 0.06, z, 0, 0, 0, r * 0.95, 1, r * 0.95));
  // clipped olive-green topiary ball on a short stem, with a ring of trailing rosemary
  batch.add("bark", GEO.trunk, BARK, trs(x, y + h + 0.25, z, 0, 0, 0, 0.04, 0.6, 0.04));
  batch.add("foliage", GEO.blobA, BOXWOOD[0], trs(x, y + h + 0.72, z, 0, rnd() * 6, 0, 0.4, 0.42, 0.4));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28;
    batch.add("foliage", GEO.tuft, ROSEMARY[i % 2], trs(x + Math.sin(a) * r * 0.7, y + h - 0.02, z + Math.cos(a) * r * 0.7, 0, a, 0, 0.16, 0.08, 0.16));
  }
}

// ---------------------------------------------------------------- layout
type TreeSpot = { x: number; z: number; kind: TreeKind; s: number; curb: number };

export type LandscapingAudit = {
  trees: (TreeSpot & { y: number; canopyR: number })[];
  plants: { x: number; z: number; kind: PlantKind; r: number }[];
  bollards: P2[];
  benches: (P2 & { yaw: number })[];
  planters: (P2 & { r: number })[];
  beds: { x: number; z: number; yaw: number; len: number }[];
};

export function buildExteriorLandscaping(o: ExteriorLandscapingOptions): { group: THREE.Group; audit: LandscapingAudit } {
  const site = new Site(o);
  const rnd = mulberry32(20261221);
  const root = new THREE.Group();
  root.name = "exterior-landscaping";
  const batch = new Batch();
  const audit: LandscapingAudit = { trees: [], plants: [], bollards: [], benches: [], planters: [], beds: [] };

  const clearOfOccupied = (x: number, z: number, r: number) => !site.occupied.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r);

  // ---------------- trees ----------------
  const treeSpots: TreeSpot[] = [];
  const treeOk = (x: number, z: number, curb: number, canopy: number) => {
    if (site.buildingDist(x, z) < curb + 1.2) return false;
    if (site.inFrontParking(x, z, 2.0)) return false;
    if (site.inFountain(x, z, curb + 0.5)) return false;
    if (site.inSideField(x, z, curb + 0.6)) return false;
    if (site.inPitch(x, z, curb + 0.3)) return false;
    // trunk/curb off paving, and canopy clear of the walkable width
    if (site.paved(x, z) || site.distPaving(x, z) < curb + 0.35) return false;
    void canopy;
    return clearOfOccupied(x, z, curb + 0.6);
  };
  const addTree = (x: number, z: number, kind: TreeKind, s: number) => {
    const curb = kind === "cypress" ? 0.62 : 0.95 * Math.min(1.25, Math.max(0.85, s));
    if (!treeOk(x, z, curb, 0)) return false;
    treeSpots.push({ x, z, kind, s, curb });
    site.occupied.push({ x, z, r: curb + 0.5 });
    return true;
  };

  // Near garden trees flanking the courtyard view (replacing the old lollipop trees).
  addTree(-31.6, 16.2, "olive", 1.15);
  addTree(15, 24, "oak", 1.2);
  addTree(-44.6, 30.0, "oak", 1.25);
  addTree(20, 36, "olive", 1.2);

  // Distant tree line behind the field (replacing the old uniform row), varied species.
  for (let i = 0; i < 16; i++) {
    const x = -48 + i * 6.4 + (i % 3) * 0.8 + (rnd() - 0.5) * 1.6;
    const z = 62 + (i % 4) * 2.2 + (rnd() - 0.5) * 2.0;
    const kind: TreeKind = i % 5 === 2 ? "cypress" : i % 2 ? "olive" : "oak";
    addTree(x, z, kind, kind === "cypress" ? 1.35 + rnd() * 0.3 : 1.9 + rnd() * 0.7);
  }

  // Cypress sentinels and olive groves framing the walkways and field.
  const feature: [number, number, TreeKind, number][] = [
    // cypress pairs flanking the approach from the Goalkeeper Wars doors
    [-21.7, 1.6, "cypress", 1.0],
    [-12.2, 1.9, "cypress", 1.05],
    // olive / oak around the fountain courtyard lawn, outside the plaza ring
    [-8.6, 17.2, "olive", 1.0],
    [10.6, 9.2, "olive", 1.05],
    [11.2, 17.6, "oak", 0.95],
    // beyond the field's side walkways
    [-43.6, 24.5, "cypress", 1.15],
    [-44.2, 33.0, "olive", 1.15],
    [-43.4, 42.0, "cypress", 1.1],
    [12.9, 27.0, "cypress", 1.05],
    [13.4, 43.5, "olive", 1.1],
    // beyond the far walkway, flanking the scoreboard
    [-27.5, 51.8, "olive", 1.15],
    [-3.0, 51.6, "oak", 1.2],
    [-21.0, 53.2, "cypress", 1.15],
    [-9.4, 53.4, "cypress", 1.2],
    // lawn between the glass wall and the near walkway, west side
    [-33.5, 9.5, "olive", 1.0],
    // grove behind the side-volley field
    [30.0, 29.5, "olive", 1.2],
    [38.5, 31.5, "oak", 1.3],
    [47.0, 29.0, "cypress", 1.25],
    [25.5, 36.0, "cypress", 1.1],
  ];
  for (const [x, z, kind, s] of feature) addTree(x + (rnd() - 0.5) * 0.4, z + (rnd() - 0.5) * 0.4, kind, s * (0.94 + rnd() * 0.12));

  for (const t of treeSpots) {
    const y = LAWN_Y;
    const local = new Batch();
    const tr = mulberry32(Math.floor((t.x * 73.1 + t.z * 19.7 + 1000) * 100));
    if (t.kind === "cypress") cypressTree(local, tr, t.s);
    else canopyTree(local, t.kind, tr, t.s);
    treeCurb(local, t.curb, false);
    const yaw = tr() * 6.28;
    const lean = (tr() - 0.5) * 0.05;
    const leanDir = tr() * 6.28;
    const m = M4()
      .makeTranslation(t.x, y, t.z)
      .multiply(M4().makeRotationY(yaw))
      .multiply(M4().makeRotationZ(lean * Math.cos(leanDir)))
      .multiply(M4().makeRotationX(lean * Math.sin(leanDir)));
    const mCurb = M4().makeTranslation(t.x, 0, t.z);
    for (const [bucket, list] of local.buckets) {
      for (const g of list) g.applyMatrix4(bucket === "stone" || bucket === "soil" ? mCurb : m);
      if (!batch.buckets.has(bucket)) batch.buckets.set(bucket, []);
      batch.buckets.get(bucket)!.push(...list);
    }
    const canopyR = t.kind === "cypress" ? 0.75 * t.s : (t.kind === "olive" ? 2.3 : 2.7) * t.s;
    audit.trees.push({ ...t, y, canopyR });
  }

  // ---------------- walkway outline samples ----------------
  type EdgeSample = { x: number; z: number; nx: number; nz: number; ox: number; oz: number; tx: number; tz: number };
  const samples: EdgeSample[] = [];
  for (const loop of site.loops) {
    // Only the outer outline: the inner hole around the field borders the walkable
    // grass apron, so its lawn side is not a planting strip.
    if (signedArea(loop) < 0) continue;
    const n = loop.length;
    let next = 0.8;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % n];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      if (segLen < 1e-6) continue;
      while (next <= acc + segLen) {
        const t = (next - acc) / segLen;
        const px = a.x + (b.x - a.x) * t;
        const pz = a.z + (b.z - a.z) * t;
        let nx = (b.z - a.z) / segLen;
        let nz = -(b.x - a.x) / segLen;
        if (pointInLoops(px + nx * 0.3, pz + nz * 0.3, site.loops)) {
          nx = -nx;
          nz = -nz;
        }
        // "outward" = toward the open lawn: for the outer outline that is away from the
        // paving, but for the inner hole around the field the lawn side is the field's
        // grass apron, so flip to the far (outer) lawn instead of planting on the apron.
        let ox = nx;
        let oz = nz;
        if (Math.abs(signedArea(loop)) < 1200 && signedArea(loop) < 0) {
          ox = -nx;
          oz = -nz;
        }
        samples.push({ x: px, z: pz, nx, nz, ox, oz, tx: (b.x - a.x) / segLen, tz: (b.z - a.z) / segLen });
        next += 1.15;
      }
      acc += segLen;
    }
  }

  const nearGlass = (x: number, z: number) => site.buildingDist(x, z) < 1.4;
  const inFountainPlaza = (x: number, z: number) => Math.hypot(x - 1.5, z - 12.5) < 9.4;

  // Existing furniture to keep clear: park benches and sideline benches, organizer, scoreboard.
  const keepOut: Circle[] = [
    { x: -9.2, z: 9.3, r: 1.5 },
    { x: 1.5, z: 22.0, r: 1.5 },
    { x: -22, z: 20.6 - 1.55, r: 1.6 },
    { x: -8, z: 20.6 - 1.55, r: 1.6 },
    { x: -22.8, z: 22.55, r: 1.2 },
    { x: -15, z: 48.75, r: 2.2 },
  ];
  const clearKeepOut = (x: number, z: number, r: number) => !keepOut.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r);

  // ---------------- benches in recessed pockets ----------------
  const benchCands: { x: number; z: number; yaw: number }[] = [];
  for (const smp of samples) {
    // seat centre sits ~1.55 m outside the paving edge; pad half-depth 0.75
    const cx = smp.x + smp.nx * 1.7;
    const cz = smp.z + smp.nz * 1.7;
    if (site.paved(cx, cz)) continue;
    if (site.distPaving(cx, cz) < 1.45) continue;
    if (inFountainPlaza(cx, cz)) continue;
    if (site.buildingDist(cx, cz) < 2.4) continue;
    if (site.inFrontParking(cx, cz, 2)) continue;
    if (site.inPitch(cx, cz, 0.9) || site.inSideField(cx, cz, 1.0)) continue;
    if (!clearKeepOut(cx, cz, 2.4)) continue;
    if (!clearOfOccupied(cx, cz, 2.0)) continue;
    // whole pad on lawn
    let ok = true;
    for (const [dx, dz] of [[1.35, 0], [-1.35, 0], [0, 0.75], [0, -0.75], [1.35, 0.75], [-1.35, -0.75]]) {
      const px = cx + smp.tx * dx + smp.nx * dz;
      const pz = cz + smp.tz * dx + smp.nz * dz;
      if (site.paved(px, pz) || site.distPaving(px, pz) < 0.2) ok = false;
    }
    if (!ok) continue;
    // face the walkway: bench front (+z local) toward -normal
    const yaw = Math.atan2(-smp.nx, -smp.nz);
    benchCands.push({ x: cx, z: cz, yaw });
  }
  // pick up to 3, spread apart, preferring the field's outer sides and far side
  const chosen: { x: number; z: number; yaw: number }[] = [];
  const score = (c: P2) => (c.z > 46 ? 3 : 0) + (c.x < -39 ? 2 : 0) + (c.x > 9 && c.z > 20 && c.z < 46 ? 2 : 0) + (c.x < -20 && c.z < 19 ? 1 : 0);
  benchCands.sort((a, b) => score(b) - score(a));
  for (const c of benchCands) {
    if (chosen.length >= 3) break;
    if (chosen.some((k) => Math.hypot(k.x - c.x, k.z - c.z) < 16)) continue;
    chosen.push(c);
  }
  for (const c of chosen) {
    benchPad(batch, c.x, c.z, c.yaw);
    bench(batch, c.x, LAWN_Y + 0.048, c.z, c.yaw);
    site.occupied.push({ x: c.x, z: c.z, r: 1.9 });
    audit.benches.push(c);
  }

  // ---------------- terracotta planters at walkway transitions ----------------
  // (kept off the fountain courtyard, which is reserved for the courtyard planter options)
  const planterCands: P2[] = [];
  for (const smp of samples) {
    for (const side of [1]) {
      const px = smp.x + smp.nx * 0.95 * side;
      const pz = smp.z + smp.nz * 0.95 * side;
      const uv = doorFrameUV(site.doorLoc, px, pz);
      // flanking the straight approach from the doors, a few metres out
      if (uv.z > 5.5 && uv.z < 9.5 && Math.abs(uv.x) > 2.2 && Math.abs(uv.x) < 3.4) planterCands.push({ x: px, z: pz });
    }
  }
  const planters: P2[] = [];
  for (const p of planterCands) {
    if (planters.length >= 2) break;
    if (site.paved(p.x, p.z) || site.distPaving(p.x, p.z) < 0.6) continue;
    if (planters.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < 3)) continue;
    // one per side of the approach
    const uv = doorFrameUV(site.doorLoc, p.x, p.z);
    if (planters.some((k) => Math.sign(doorFrameUV(site.doorLoc, k.x, k.z).x) === Math.sign(uv.x))) continue;
    if (!clearOfOccupied(p.x, p.z, 1.0) || !clearKeepOut(p.x, p.z, 0.8)) continue;
    planters.push(p);
  }
  for (const p of planters) {
    planter(batch, p.x, LAWN_Y, p.z, 0.42, rnd);
    site.occupied.push({ x: p.x, z: p.z, r: 0.8 });
    audit.planters.push({ ...p, r: 0.42 });
  }

  // Warm-brass bollard lights: the 49 existing park bollards already stand rhythmically
  // (~5 m apart) along the walkway edges; they are refinished in warm brass with warm
  // lenses in outdoorPaving.ts rather than doubled up with a second row here.

  // ---------------- layered border plantings + sandstone bed edging ----------------
  const kindsCycle: PlantKind[] = ["grass", "lavender", "boxwood", "grass", "rosemary", "bloom", "agave", "lavender", "grass", "boxwood"];
  let ki = 0;
  let run: EdgeSample[] = [];
  const flushBed = () => {
    if (run.length >= 3) {
      // low sandstone edging strip on the lawn side of the bed, behind the plants
      for (let i = 0; i < run.length - 1; i++) {
        const a = run[i];
        const b = run[i + 1];
        const ax = a.x + a.nx * 2.05, az = a.z + a.nz * 2.05;
        const bx = b.x + b.nx * 2.05, bz = b.z + b.nz * 2.05;
        const len = Math.hypot(bx - ax, bz - az);
        if (len > 2.2) continue;
        const yaw = Math.atan2(bx - ax, bz - az);
        batch.add("stone", GEO.box, SANDSTONE, trs((ax + bx) / 2, LAWN_Y + 0.035, (az + bz) / 2, 0, yaw, 0, 0.12, 0.08, len + 0.02));
        audit.beds.push({ x: (ax + bx) / 2, z: (az + bz) / 2, yaw, len });
      }
    }
    run = [];
  };
  for (const smp of samples) {
    const px = smp.x + smp.nx * 1.2;
    const pz = smp.z + smp.nz * 1.2;
    const okHere =
      !site.paved(px, pz) &&
      site.distPaving(px, pz) > 0.85 &&
      !inFountainPlaza(px, pz) &&
      !nearGlass(px, pz) &&
      site.buildingDist(px, pz) > 1.6 &&
      !site.inFrontParking(px, pz, 1.5) &&
      !site.inPitch(px, pz, 0.2) &&
      !site.inSideField(px, pz, 0.6) &&
      clearKeepOut(px, pz, 0.7) &&
      clearOfOccupied(px, pz, 0.55) &&
      !(Math.abs(px + 15) < 3.2 && Math.abs(pz - 48.75) < 1.6);
    if (!okHere) {
      flushBed();
      continue;
    }
    run.push(smp);
    const kind = kindsCycle[ki++ % kindsCycle.length];
    const s = 0.85 + rnd() * 0.35;
    const jx = px + smp.tx * (rnd() - 0.5) * 0.3 + smp.nx * (rnd() - 0.5) * 0.25;
    const jz = pz + smp.tz * (rnd() - 0.5) * 0.3 + smp.nz * (rnd() - 0.5) * 0.25;
    plant(batch, kind, rnd, jx, LAWN_Y, jz, s);
    const r = kind === "grass" ? 0.42 : 0.4;
    audit.plants.push({ x: jx, z: jz, kind, r: r * s });
    // back row of the bed: lower boxwood / rosemary, offset toward the lawn
    if (ki % 2 === 0) {
      const bx = smp.x + smp.nx * 1.72 + smp.tx * 0.45;
      const bz = smp.z + smp.nz * 1.72 + smp.tz * 0.45;
      if (!site.paved(bx, bz) && clearOfOccupied(bx, bz, 0.45) && clearKeepOut(bx, bz, 0.45) && !site.inPitch(bx, bz, 0.2) && site.buildingDist(bx, bz) > 1.6) {
        const k2: PlantKind = ki % 4 === 0 ? "boxwood" : "rosemary";
        plant(batch, k2, rnd, bx, LAWN_Y, bz, 0.8 + rnd() * 0.25);
        audit.plants.push({ x: bx, z: bz, kind: k2, r: 0.36 });
      }
    }
  }
  flushBed();


  // ---------------- front entrance: approach walkway and parking lot edges ----------------
  // The front-door parking lot (src/frontParking.ts) is laid out in the entrance frame
  // (u along the entrance wall, v straight out of the doors). Everything here stays on the
  // lawn outside its curbs: approach walkway |u| <= 2.28, apron |u| <= 5.18,
  // lot |u| <= 14.48, v <= 26.78.
  {
    const fr = o.frameAt(-5.88);
    const U = { x: fr.lx, z: fr.lz };
    const O = { x: -fr.tx, z: -fr.tz };
    const F = (u: number, v: number): P2 => o.toLocal(fr.x + U.x * u + O.x * v, fr.z + U.z * u + O.z * v);
    const frontKinds: PlantKind[] = ["lavender", "grass", "boxwood", "rosemary", "grass", "bloom", "lavender", "agave"];
    let fi = 0;
    const frontPlant = (u: number, v: number, kind?: PlantKind, sc = 1) => {
      const p = F(u, v);
      if (site.buildingDist(p.x, p.z) < 1.0) return;
      const k = kind ?? frontKinds[fi++ % frontKinds.length];
      plant(batch, k, rnd, p.x, LAWN_Y, p.z, (0.85 + rnd() * 0.3) * sc);
      audit.plants.push({ x: p.x, z: p.z, kind: k, r: 0.4 });
    };
    const bedStrip = (u0: number, v0: number, u1: number, v1: number) => {
      const a = F(u0, v0);
      const b = F(u1, v1);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      batch.add("stone", GEO.box, SANDSTONE, trs((a.x + b.x) / 2, LAWN_Y + 0.035, (a.z + b.z) / 2, 0, yaw, 0, 0.12, 0.08, len));
      audit.beds.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw, len });
    };
    for (const sd of [-1, 1]) {
      // layered border along the approach walkway, outside its curb and bollards
      for (let v = 4.0; v <= 7.3; v += 1.1) frontPlant(sd * 3.3, v);
      for (let v = 4.5; v <= 7.0; v += 1.25) frontPlant(sd * 4.0, v, fi % 2 ? "rosemary" : "boxwood", 0.85);
      bedStrip(sd * 4.5, 3.65, sd * 4.5, 8.2);
      // apron flanks beside the forecourt
      for (let v = 0.9; v <= 2.4; v += 0.95) frontPlant(sd * 6.35, v);
      bedStrip(sd * 7.1, 0.4, sd * 7.1, 3.1);
      // lot side edges, outside the side curbs
      for (let v = 9.6; v <= 25.8; v += 1.35) frontPlant(sd * 15.55, v);
      bedStrip(sd * 16.35, 8.6, sd * 16.35, 26.9);
      // terracotta planters flanking the walkway-to-lot transition
      const pp = F(sd * 6.3, 4.0);
      planter(batch, pp.x, LAWN_Y, pp.z, 0.42, rnd);
      audit.planters.push({ ...pp, r: 0.42 });
    }
    // beyond the far lot curb
    for (let u = -13.5; u <= 13.5; u += 1.5) frontPlant(u, 27.9);
    bedStrip(-14.6, 28.7, 14.6, 28.7);

    // trees: cypress sentinels beside the forecourt, olives and oaks around the lot
    const frontTrees: [number, number, TreeKind, number][] = [
      [-8.3, 1.7, "cypress", 1.0],
      [8.3, 1.7, "cypress", 1.05],
      [-18.4, 12.0, "olive", 1.05],
      [18.4, 17.5, "oak", 1.1],
      [-18.8, 23.0, "cypress", 1.1],
      [18.6, 7.0, "cypress", 1.05],
      [-9.0, 31.2, "olive", 1.15],
      [6.5, 31.6, "oak", 1.15],
      [-17.5, 30.5, "cypress", 1.15],
      [16.5, 30.8, "cypress", 1.1],
    ];
    for (const [u, v, kind, sc] of frontTrees) {
      const p = F(u, v);
      const curb = kind === "cypress" ? 0.62 : 0.95;
      if (site.buildingDist(p.x, p.z) < curb + 1.2) continue;
      const local = new Batch();
      const tr = mulberry32(Math.floor((u * 91.3 + v * 37.7 + 5000) * 100));
      if (kind === "cypress") cypressTree(local, tr, sc);
      else canopyTree(local, kind, tr, sc);
      treeCurb(local, curb, false);
      const yaw = tr() * 6.28;
      const m = M4().makeTranslation(p.x, LAWN_Y, p.z).multiply(M4().makeRotationY(yaw));
      const mCurb = M4().makeTranslation(p.x, 0, p.z);
      for (const [bucket, list] of local.buckets) {
        for (const g of list) g.applyMatrix4(bucket === "stone" || bucket === "soil" ? mCurb : m);
        if (!batch.buckets.has(bucket)) batch.buckets.set(bucket, []);
        batch.buckets.get(bucket)!.push(...list);
      }
      audit.trees.push({ x: p.x, z: p.z, kind, s: sc, curb, y: LAWN_Y, canopyR: kind === "cypress" ? 0.75 * sc : 2.5 * sc });
      site.occupied.push({ x: p.x, z: p.z, r: curb + 0.5 });
    }
  }

  batch.build(root, "exterior-landscaping");
  root.userData.audit = audit;
  return { group: root, audit };
}

export type { PavingSpec };
