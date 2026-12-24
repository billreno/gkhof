import * as THREE from "three";
import { scenicHillHeightLocal } from "./landscape";
import { frontParkingAsphaltTexture, FRONT_PARKING, type FrontParkingFrame } from "./frontParking";

/**
 * GKH-247 (Billy t802u): access road from the front parking lot, straight out of the far side of
 * the lot, across the flat lawn gap, up over the pushed-back scenic hill (GKH-245) and down its
 * far side until it disappears behind the crest.
 *
 * Laid out in the parking lot's own (u, v) frame (u along the entrance wall, v straight out).
 */

export const HILL_ROAD = {
  HALF_W: 3.0, // 6.0 m carriageway, about the width of the lot's drive aisle
  V_START: 26.2, // tucked 0.4 m under the lot asphalt (lot ends v 26.6) so there is no seam
  V_END: 72.5, // down the far side of the crest (crest ~ v 61), hidden from every grounds viewpoint
  PAINT_HALF_W: 0.05,
  EDGE_INSET: 0.3,
  DASH: 2.4,
  GAP: 3.6,
  LIFT: 0.012, // road surface above the lot asphalt where they overlap
  CLEAR: 0.035, // road surface above the rendered hill mesh
  SKIRT_OUT: 0.45,
  SKIRT_DROP: 0.35,
  /** Walking is blocked this far outside the asphalt edge. */
  BLOCK_MARGIN: 0.6,
} as const;

// Outdoor scenic frame (same as landscape.ts default frame / hall.ts outFrame).
const OUT = (() => {
  const GLASS_END_S = 26.9;
  const s = (0.02 + GLASS_END_S) / 2;
  const px = 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4);
  const pz = -s;
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, 1) || 1;
  const tx = dx / len;
  const tz = -1 / len;
  const lx = tz;
  const lz = -tx;
  const hR = 2.38;
  const ox = px - lx * hR;
  const oz = pz - lz * hR;
  const yaw = Math.atan2(-lx, -lz);
  return { ox, oz, c: Math.cos(yaw), s: Math.sin(yaw) };
})();

function worldToOutdoorLocal(wx: number, wz: number) {
  const dx = wx - OUT.ox;
  const dz = wz - OUT.oz;
  return { x: dx * OUT.c - dz * OUT.s, z: dx * OUT.s + dz * OUT.c };
}
function outdoorLocalToWorld(x: number, z: number) {
  return { x: OUT.ox + x * OUT.c + z * OUT.s, z: OUT.oz - x * OUT.s + z * OUT.c };
}

// ---------- rendered hill mesh height (replicates landscape.ts buildHills triangulation) ----------
const HILL_COLS = 360;
const HILL_ROWS = 40;
const HILL_R0 = 64;
const HILL_R1 = 108;
const meshVert: Float64Array = (() => {
  const a = new Float64Array((HILL_ROWS + 1) * (HILL_COLS + 1));
  for (let j = 0; j <= HILL_ROWS; j++) {
    const r = HILL_R0 + ((HILL_R1 - HILL_R0) * j) / HILL_ROWS;
    for (let i = 0; i <= HILL_COLS; i++) {
      const ang = -Math.PI + (2 * Math.PI * i) / HILL_COLS;
      a[j * (HILL_COLS + 1) + i] = scenicHillHeightLocal(Math.sin(ang) * r, Math.cos(ang) * r) - 0.03;
    }
  }
  return a;
})();

/** Height of the rendered scenic-hill mesh at an outdoor-local point (NaN outside the mesh). */
export function scenicHillMeshHeightLocal(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r < HILL_R0 || r > HILL_R1) return NaN;
  let ang = Math.atan2(x, z);
  if (ang < -Math.PI) ang += 2 * Math.PI;
  const fi = ((ang + Math.PI) / (2 * Math.PI)) * HILL_COLS;
  const fj = ((r - HILL_R0) / (HILL_R1 - HILL_R0)) * HILL_ROWS;
  const i = Math.min(HILL_COLS - 1, Math.floor(fi));
  const j = Math.min(HILL_ROWS - 1, Math.floor(fj));
  const s = fi - i;
  const t = fj - j;
  const S = HILL_COLS + 1;
  const h00 = meshVert[j * S + i];
  const h10 = meshVert[j * S + i + 1];
  const h01 = meshVert[(j + 1) * S + i];
  const h11 = meshVert[(j + 1) * S + i + 1];
  // idx: (p, p+stride, p+1) and (p+1, p+stride, p+stride+1); corners p=(i,j)
  if (s + t <= 1) return h00 + s * (h10 - h00) + t * (h01 - h00);
  return h11 + (1 - s) * (h01 - h11) + (1 - t) * (h10 - h11);
}

const LAWN_Y = -0.02;

/** Ground height a walker stands on (outdoor local): lawn, or the hill mesh where it rises above. */
export function renderedGroundLocal(x: number, z: number): number {
  const m = scenicHillMeshHeightLocal(x, z);
  return Number.isNaN(m) ? LAWN_Y : Math.max(LAWN_Y, m);
}

export type HillRoadFrame = FrontParkingFrame;

function frameHelpers(fr: HillRoadFrame) {
  // parking (u, v) -> world: same mapping as frontParking.ts (local +x = u, +z = v after mirror)
  const toWorld = (u: number, v: number) => ({ x: fr.x + fr.lx * u + fr.ox * v, z: fr.z + fr.lz * u + fr.oz * v });
  const toUV = (wx: number, wz: number) => {
    const dx = wx - fr.x;
    const dz = wz - fr.z;
    return { u: dx * fr.lx + dz * fr.lz, v: dx * fr.ox + dz * fr.oz };
  };
  return { toWorld, toUV };
}

/** Road top height at a parking-frame point. */
export function hillRoadSurfaceY(fr: HillRoadFrame, u: number, v: number): number {
  const { toWorld } = frameHelpers(fr);
  const w = toWorld(u, v);
  const l = worldToOutdoorLocal(w.x, w.z);
  const g = renderedGroundLocal(l.x, l.z);
  const lotTop = FRONT_PARKING.Y_ASPHALT;
  // blend from the lot asphalt level onto the terrain-following surface over the first ~1.5 m
  const t = Math.max(0, Math.min(1, (v - FRONT_PARKING.LOT_V1) / 1.5));
  const terrain = Math.max(lotTop + HILL_ROAD.LIFT, g + HILL_ROAD.CLEAR);
  return lotTop + HILL_ROAD.LIFT + (terrain - (lotTop + HILL_ROAD.LIFT)) * (t * t * (3 - 2 * t));
}

/** True inside the road corridor (plus margin), world XZ. Used to keep walkers off the road. */
export function hillRoadBlocksWorld(fr: HillRoadFrame, wx: number, wz: number, margin: number = HILL_ROAD.BLOCK_MARGIN): boolean {
  const { toUV } = frameHelpers(fr);
  const q = toUV(wx, wz);
  return Math.abs(q.u) <= HILL_ROAD.HALF_W + margin && q.v >= FRONT_PARKING.LOT_V1 - 0.6 && q.v <= HILL_ROAD.V_END + 1.0;
}

export function buildParkingHillRoad(fr: HillRoadFrame): THREE.Group {
  const R = HILL_ROAD;
  const root = new THREE.Group();
  root.name = "parking-hill-road";
  const { toWorld } = frameHelpers(fr);

  const asphalt = new THREE.MeshBasicMaterial({ map: frontParkingAsphaltTexture(), side: THREE.DoubleSide });
  const paint = new THREE.MeshBasicMaterial({ color: 0xe9e4d6, side: THREE.DoubleSide });

  // stations every 0.5 m, with extra stations at mesh radial rings to follow mesh creases
  const vs: number[] = [];
  for (let v = R.V_START; v < R.V_END - 1e-6; v += 0.5) vs.push(v);
  vs.push(R.V_END);

  const cols = [-R.HALF_W - R.SKIRT_OUT, -R.HALF_W, -R.HALF_W / 2, 0, R.HALF_W / 2, R.HALF_W, R.HALF_W + R.SKIRT_OUT];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const topY = (u: number, v: number) => hillRoadSurfaceY(fr, u, v);
  const groundY = (u: number, v: number) => {
    const w = toWorld(u, v);
    const l = worldToOutdoorLocal(w.x, w.z);
    return renderedGroundLocal(l.x, l.z);
  };
  vs.forEach((v) => {
    cols.forEach((u) => {
      const w = toWorld(u, v);
      const skirt = Math.abs(u) > R.HALF_W + 1e-6;
      const y = skirt ? Math.min(topY(Math.sign(u) * R.HALF_W, v), groundY(u, v)) - R.SKIRT_DROP : topY(u, v);
      pos.push(w.x, y, w.z);
      uv.push(w.x / 2, w.z / 2);
    });
  });
  const nc = cols.length;
  for (let j = 0; j < vs.length - 1; j++) {
    for (let i = 0; i < nc - 1; i++) {
      const a = j * nc + i;
      const b = (j + 1) * nc + i;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const road = new THREE.Mesh(geo, asphalt);
  road.name = "parking-hill-road-asphalt";
  root.add(road);

  // paint: subtle dashed centre line + thin edge lines, 4 mm above the surface, subdivided
  const strip = (u0: number, u1: number, v0: number, v1: number, name: string) => {
    const p: number[] = [];
    const id: number[] = [];
    const n = Math.max(1, Math.ceil((v1 - v0) / 0.5));
    for (let k = 0; k <= n; k++) {
      const v = v0 + ((v1 - v0) * k) / n;
      for (const u of [u0, u1]) {
        const w = toWorld(u, v);
        p.push(w.x, topY(u, v) + 0.004, w.z);
      }
    }
    for (let k = 0; k < n; k++) {
      const a = k * 2;
      id.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(id);
    const m = new THREE.Mesh(g, paint);
    m.name = name;
    root.add(m);
  };
  const paintStart = FRONT_PARKING.LOT_V1 + 1.2;
  for (let v = paintStart; v + R.DASH <= R.V_END - 0.5; v += R.DASH + R.GAP) {
    strip(-R.PAINT_HALF_W, R.PAINT_HALF_W, v, v + R.DASH, "parking-hill-road-centre-dash");
  }
  for (const s of [-1, 1]) {
    const uc = s * (R.HALF_W - R.EDGE_INSET);
    strip(uc - 0.05, uc + 0.05, paintStart, R.V_END - 0.3, "parking-hill-road-edge-line");
  }
  return root;
}

/**
 * Moves scenic hill trees whose canopy would stand in the road corridor onto the shoulder.
 * Works on the built scenic landscape group (instance matrices), keeping each tree's size.
 */
export function clearScenicTreesFromHillRoad(landscape: THREE.Object3D, fr: HillRoadFrame): { index: number; from: [number, number]; to: [number, number] }[] {
  const { toUV } = frameHelpers(fr);
  let trunks: THREE.InstancedMesh | null = null;
  let canopies: THREE.InstancedMesh | null = null;
  landscape.traverse((m) => {
    if (m.name === "scenic-tree-trunks") trunks = m as THREE.InstancedMesh;
    if (m.name === "scenic-tree-canopies") canopies = m as THREE.InstancedMesh;
  });
  const moved: { index: number; from: [number, number]; to: [number, number] }[] = [];
  if (!trunks || !canopies) return moved;
  const T = trunks as THREE.InstancedMesh;
  const C = canopies as THREE.InstancedMesh;
  landscape.updateMatrixWorld(true);
  const lw = new THREE.Matrix4().copy(landscape.matrixWorld);
  const inv = lw.clone().invert();
  type Info = { i: number; local: THREE.Vector3; u: number; v: number; canopyR: number };
  const all: Info[] = [];
  const M = new THREE.Matrix4();
  const cb = new THREE.Box3().setFromBufferAttribute(C.geometry.getAttribute("position") as THREE.BufferAttribute);
  const canopyLocalR = Math.max(Math.abs(cb.min.x), Math.abs(cb.max.x), Math.abs(cb.min.z), Math.abs(cb.max.z));
  for (let i = 0; i < T.count; i++) {
    T.getMatrixAt(i, M);
    const local = new THREE.Vector3().setFromMatrixPosition(M);
    const cs = new THREE.Vector3();
    const CM = new THREE.Matrix4();
    C.getMatrixAt(i, CM);
    cs.setFromMatrixScale(CM);
    const w = local.clone().applyMatrix4(lw);
    const q = toUV(w.x, w.z);
    all.push({ i, local, u: q.u, v: q.v, canopyR: canopyLocalR * Math.max(cs.x, cs.z) });
  }
  const SHOULDER_GAP = 0.8;
  for (const t of all) {
    if (t.v < FRONT_PARKING.LOT_V1 - 2 || t.v > HILL_ROAD.V_END + 4) continue;
    const need = HILL_ROAD.HALF_W + t.canopyR + SHOULDER_GAP;
    if (Math.abs(t.u) >= need) continue;
    // choose the side with more room from other trees
    let best: { u: number; score: number } | null = null;
    for (const s of [-1, 1]) {
      const cand0 = s * need;
      for (let extra = 0; extra <= 6; extra += 0.5) {
        const cu = s * (need + extra);
        let nearest = Infinity;
        for (const o of all) {
          if (o.i === t.i) continue;
          nearest = Math.min(nearest, Math.hypot(o.u - cu, o.v - t.v));
        }
        if (!best || nearest > best.score + 1e-6) best = { u: cu, score: nearest };
        if (nearest >= 3.4) break;
      }
      void cand0;
    }
    if (!best) continue;
    // parking u direction in world -> outdoor local
    const w0 = toWorld0(fr, 0, t.v);
    const w1 = toWorld0(fr, 1, t.v);
    const l0 = worldToOutdoorLocal(w0.x, w0.z);
    const l1 = worldToOutdoorLocal(w1.x, w1.z);
    const du = { x: l1.x - l0.x, z: l1.z - l0.z };
    const shift = best.u - t.u;
    const nx = t.local.x + du.x * shift;
    const nz = t.local.z + du.z * shift;
    const ny = scenicHillHeightLocal(nx, nz) - 0.1;
    for (const mesh of [T, C]) {
      mesh.getMatrixAt(t.i, M);
      const p = new THREE.Vector3();
      const qq = new THREE.Quaternion();
      const sc = new THREE.Vector3();
      M.decompose(p, qq, sc);
      M.compose(new THREE.Vector3(nx, ny, nz), qq, sc);
      mesh.setMatrixAt(t.i, M);
    }
    t.u = best.u;
    moved.push({ index: t.i, from: [+t.local.x.toFixed(2), +t.local.z.toFixed(2)], to: [+nx.toFixed(2), +nz.toFixed(2)] });
  }
  T.instanceMatrix.needsUpdate = true;
  C.instanceMatrix.needsUpdate = true;
  void inv;
  return moved;
}

function toWorld0(fr: HillRoadFrame, u: number, v: number) {
  return { x: fr.x + fr.lx * u + fr.ox * v, z: fr.z + fr.lz * u + fr.oz * v };
}
export { outdoorLocalToWorld };
