import * as THREE from "three";
import { COURTYARD_BENCH_ARCS, COURTYARD_CX, COURTYARD_CZ, CBP } from "./courtyardBenchPlanters";
import type { OutdoorFrame } from "./gkWarsOutdoor";

/**
 * GKH-392 (Billy t1250u): "i want to be able to sit on the benches outside".
 * Registry of every outdoor bench (outdoor local frame) plus the small sit / stand controller
 * that eases the camera onto a seat and back to a safe standing spot in front of the bench.
 *
 * Outdoor benches:
 *  - 3 travertine-and-walnut pocket benches beside the perimeter walkway (exteriorLandscaping
 *    audit.benches): behind the west goal, the Marianne Riis memorial bench behind the east goal,
 *    and the Katie Meyer memorial bench on the east side.
 *  - 4 curved travertine bench-planters around the fountain courtyard (walnut seat rim facing
 *    the fountain).
 *  - 2 low wooden viewing benches on the near sideline of the Goalkeeper Wars field.
 * The far-side GK Wars bleacher is a walkable stepped stand, not a bench, and is left as is.
 */

export type BenchKind = "pocket" | "courtyard" | "sideline";

export interface OutdoorBench {
  id: string;
  kind: BenchKind;
  label: string;
  /** Bench centre, outdoor local. */
  lx: number;
  lz: number;
  /** Outward (lookout) direction, outdoor local unit vector: the way a seated visitor faces. */
  fx: number;
  fz: number;
  /** Seat surface height (world y). */
  seatTop: number;
  /** Candidate seat offsets along the bench (m from centre, along the bench's length axis). */
  seatOffsets: number[];
  /** Seat position for an offset: outdoor local. */
  seatAt: (offset: number) => { x: number; z: number; fx: number; fz: number };
  /** Distance (m, outdoor local) from a point to the bench footprint edge (0 inside). */
  distanceTo: (x: number, z: number) => number;
  collision: string;
}

const LAWN_Y = -0.02;
const FZ_MIN = 20.6;
export const SIDELINE_BENCHES: [number, number][] = [
  [-22, FZ_MIN - 1.55],
  [-8, FZ_MIN - 1.55],
];

function distToSegmentRect(px: number, pz: number, cx: number, cz: number, ax: number, az: number, hw: number, fx: number, fz: number, hd: number) {
  // local coords: along axis (ax, az), front axis (fx, fz)
  const dx = px - cx;
  const dz = pz - cz;
  const u = dx * ax + dz * az;
  const v = dx * fx + dz * fz;
  const ou = Math.max(0, Math.abs(u) - hw);
  const ov = Math.max(0, Math.abs(v) - hd);
  return Math.hypot(ou, ov);
}

export function buildOutdoorBenchRegistry(
  pocketBenches: { x: number; z: number; yaw: number }[],
  _names?: unknown,
): OutdoorBench[] {
  const out: OutdoorBench[] = [];
  pocketBenches.forEach((b, i) => {
    const fx = Math.sin(b.yaw);
    const fz = Math.cos(b.yaw);
    const ax = Math.cos(b.yaw);
    const az = -Math.sin(b.yaw);
    // Same identification rules as katieMemorial.ts / riisMemorial.ts.
    const label = b.x > 5 && Math.abs(b.z - 33) < 2.5 ? "Marianne Riis memorial bench (behind the east goal)" : b.x > 9 ? "Katie Meyer memorial bench (east side)" : b.x < -30 ? "Pocket bench behind the west goal" : "Walkway pocket bench";
    out.push({
      id: `pocket-${i}`,
      kind: "pocket",
      label,
      lx: b.x,
      lz: b.z,
      fx,
      fz,
      // base LAWN_Y + 0.048, walnut slats centred at 0.43 with 0.04 thickness
      seatTop: LAWN_Y + 0.048 + 0.45,
      seatOffsets: [0, -0.5, 0.5],
      seatAt: (o) => ({ x: b.x + ax * o, z: b.z + az * o, fx, fz }),
      distanceTo: (x, z) => distToSegmentRect(x, z, b.x, b.z, ax, az, 0.95, fx, fz, 0.32),
      collision: "oriented box 1.9 x 0.64 m (outdoor landscaping solid)",
    });
  });
  COURTYARD_BENCH_ARCS.forEach((arc, i) => {
    const cx = COURTYARD_CX + arc.dx;
    const cz = COURTYARD_CZ + arc.dz;
    const am = (arc.a0 + arc.a1) / 2;
    const rSeat = (CBP.rInner + CBP.rSeatOuter) / 2;
    const span = arc.a1 - arc.a0;
    const halfLen = (span * rSeat) / 2;
    const offs = [0, -halfLen * 0.5, halfLen * 0.5].filter((o) => Math.abs(o) < halfLen - 0.4 || o === 0);
    out.push({
      id: `courtyard-${i}`,
      kind: "courtyard",
      label: `Fountain courtyard bench-planter ${arc.name.split(" ")[0]}`,
      lx: cx + Math.cos(am) * rSeat,
      lz: cz + Math.sin(am) * rSeat,
      fx: -Math.cos(am),
      fz: -Math.sin(am),
      seatTop: CBP.seatTop,
      seatOffsets: offs,
      seatAt: (o) => {
        const a = am + o / rSeat;
        return { x: cx + Math.cos(a) * rSeat, z: cz + Math.sin(a) * rSeat, fx: -Math.cos(a), fz: -Math.sin(a) };
      },
      distanceTo: (x, z) => {
        const dx = x - cx;
        const dz = z - cz;
        const r = Math.hypot(dx, dz);
        let a = Math.atan2(dz, dx);
        // unwrap near the arc
        while (a < arc.a0 - Math.PI) a += Math.PI * 2;
        while (a > arc.a1 + Math.PI) a -= Math.PI * 2;
        const da = a < arc.a0 ? arc.a0 - a : a > arc.a1 ? a - arc.a1 : 0;
        const dr = r < CBP.rInner ? CBP.rInner - r : r > CBP.rOuter ? r - CBP.rOuter : 0;
        return Math.hypot(dr, da * Math.max(r, 1));
      },
      collision: `annular sector r ${CBP.rInner}-${CBP.rOuter} m, ${Math.round((arc.a0 * 180) / Math.PI)}-${Math.round((arc.a1 * 180) / Math.PI)} deg`,
    });
  });
  SIDELINE_BENCHES.forEach(([bx, bz], i) => {
    out.push({
      id: `sideline-${i}`,
      kind: "sideline",
      label: `Goalkeeper Wars sideline bench ${i === 0 ? "(west)" : "(east)"}`,
      lx: bx,
      lz: bz,
      fx: 0,
      fz: 1, // faces +z, toward the field
      seatTop: 0.48,
      seatOffsets: [0, -0.6, 0.6],
      seatAt: (o) => ({ x: bx + o, z: bz, fx: 0, fz: 1 }),
      distanceTo: (x, z) => distToSegmentRect(x, z, bx, bz, 1, 0, 1.1, 0, 1, 0.24),
      collision: "axis box 2.2 x 0.48 m (+0.2 m walker margin)",
    });
  });
  return out;
}

/** Invisible click targets for each bench, in world space, parented to the scene. */
export function buildBenchHitTargets(benches: OutdoorBench[], frame: OutdoorFrame): THREE.Mesh[] {
  const hits: THREE.Mesh[] = [];
  const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const add = (bench: OutdoorBench, geo: THREE.BufferGeometry, lx: number, y: number, lz: number, rotY: number) => {
    const m = new THREE.Mesh(geo, mat);
    const w = frame.toWorld(lx, lz);
    m.position.set(w.x, y, w.z);
    m.rotation.y = frame.yaw + rotY;
    m.userData.benchId = bench.id;
    m.name = `outdoor-bench-hit-${bench.id}`;
    hits.push(m);
  };
  for (const b of benches) {
    if (b.kind === "courtyard") {
      // cover with a few boxes along the arc
      const n = 4;
      for (let k = 0; k < n; k++) {
        const o = ((k + 0.5) / n - 0.5) * 3.4;
        const s = b.seatAt(o);
        // radial direction = -front; box local +z aligned with radial
        const rotY = Math.atan2(-s.fx, -s.fz);
        add(b, new THREE.BoxGeometry(1.15, 0.7, 1.7), s.x - s.fx * 0.6, 0.3, s.z - s.fz * 0.6, rotY);
      }
    } else {
      const len = b.kind === "sideline" ? 2.3 : 1.95;
      const rotY = Math.atan2(b.fx, b.fz);
      const back = b.kind === "pocket" ? 0.05 : 0;
      add(b, new THREE.BoxGeometry(len, b.kind === "pocket" ? 1.0 : 0.62, 0.72), b.lx - b.fx * back, b.kind === "pocket" ? 0.45 : 0.26, b.lz - b.fz * back, rotY);
    }
  }
  return hits;
}
