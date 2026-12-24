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
 * tileable honed-limestone ashlar paver texture in world-space UVs.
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

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable honed limestone / sandstone ashlar pavers. One tile = 4 m x 4 m. */
export function makePaverTexture(): THREE.CanvasTexture {
  const S = 1024;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const g = cv.getContext("2d")!;
  const rnd = mulberry(20261220);
  // mortar bed
  g.fillStyle = "#a8987c";
  g.fillRect(0, 0, S, S);
  const tones = ["#d9cdb4", "#d2c5aa", "#dfd3bb", "#cbbd9f", "#d6c9ae", "#cfc1a4", "#e1d6c0"];
  const rows = 8; // 0.5 m courses
  const rh = S / rows;
  const joint = 5;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    // variable slab lengths, periodic across the tile
    const lens: number[] = [];
    let total = 0;
    while (total < 4 - 0.35) {
      const L = 0.6 + rnd() * 0.75;
      lens.push(L);
      total += L;
    }
    lens.push(Math.max(0.35, 4 - total));
    const sum = lens.reduce((a, b) => a + b, 0);
    const scale = 4 / sum;
    let xm = (r % 2) * 0.45 + rnd() * 0.3;
    for (const L0 of lens) {
      const L = L0 * scale;
      const tone = tones[Math.floor(rnd() * tones.length)];
      const x0 = xm * (S / 4);
      const w = L * (S / 4);
      for (const ox of [-S, 0, S]) {
        const px = x0 + ox + joint / 2;
        g.fillStyle = tone;
        g.fillRect(px, y0 + joint / 2, w - joint, rh - joint);
        // honed sheen gradient
        const grd = g.createLinearGradient(px, y0, px + w, y0 + rh);
        grd.addColorStop(0, "rgba(255,252,244,0.10)");
        grd.addColorStop(1, "rgba(90,75,55,0.08)");
        g.fillStyle = grd;
        g.fillRect(px, y0 + joint / 2, w - joint, rh - joint);
        // bevel highlight top/left, shadow bottom/right
        g.fillStyle = "rgba(255,250,238,0.28)";
        g.fillRect(px, y0 + joint / 2, w - joint, 2);
        g.fillRect(px, y0 + joint / 2, 2, rh - joint);
        g.fillStyle = "rgba(80,66,48,0.20)";
        g.fillRect(px, y0 + rh - joint / 2 - 2, w - joint, 2);
        g.fillRect(px + w - joint - 2, y0 + joint / 2, 2, rh - joint);
        // mineral grain / speckle
        for (let k = 0; k < w * 0.9; k++) {
          const sx = px + rnd() * (w - joint);
          const sy = y0 + joint / 2 + rnd() * (rh - joint);
          const dark = rnd() < 0.55;
          g.fillStyle = dark ? `rgba(110,95,72,${0.05 + rnd() * 0.1})` : `rgba(255,252,240,${0.06 + rnd() * 0.12})`;
          const sz = 1 + rnd() * 2.2;
          g.fillRect(sx, sy, sz, sz * (0.6 + rnd() * 0.8));
        }
        // faint fossil / vein streaks
        if (rnd() < 0.5) {
          g.strokeStyle = "rgba(140,122,96,0.16)";
          g.lineWidth = 1.2;
          g.beginPath();
          let vx = px + rnd() * w * 0.5;
          let vy = y0 + rh * 0.3 + rnd() * rh * 0.4;
          g.moveTo(vx, vy);
          for (let q = 0; q < 4; q++) {
            vx += w * 0.12;
            vy += (rnd() - 0.5) * 10;
            g.lineTo(vx, vy);
          }
          g.stroke();
        }
      }
      xm += L;
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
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
  const TILE = 4;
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

  // ---- 3D stone curb along the outer outline only ----
  const curbPos: number[] = [];
  const curbCol: number[] = [];
  const top = new THREE.Color(0xd8ccb3);
  const side = new THREE.Color(0xb6a687);
  const cw = 0.16;
  const ch = 0.064;
  const pushQuad = (a: number[], b: number[], c: number[], d: number[], col: THREE.Color) => {
    for (const p of [a, b, c, a, c, d]) {
      curbPos.push(p[0], p[1], p[2]);
      curbCol.push(col.r, col.g, col.b);
    }
  };
  // GKH-238 (Billy t777u): offset the curb with per-EDGE outward normals and miter/bevel joins.
  // The old per-vertex averaged normal, checked with a 0.25 m probe, flipped inward at the sharp
  // corners where the diagonal door walk meets the perimeter walkway (the grass wedge there is
  // narrower than 0.25 m), so the curb folded back over the paving and left a grass notch.
  const probe = 0.02;
  for (const loop of loops) {
    const n = loop.length;
    const ccw = signedArea(loop) > 0;
    const en = loop.map((a, i) => {
      const b = loop[(i + 1) % n];
      let nx = b.z - a.z;
      let nz = -(b.x - a.x);
      if (!ccw) {
        nx = -nx;
        nz = -nz;
      }
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const plusIn = pointInLoops(mx + nx * probe, mz + nz * probe, loops);
      const minusIn = pointInLoops(mx - nx * probe, mz - nz * probe, loops);
      if (plusIn && !minusIn) {
        nx = -nx;
        nz = -nz;
      }
      return { x: nx, z: nz };
    });
    // join points at each vertex for a signed offset distance (positive = outward)
    const join = (i: number, dist: number): P2[] => {
      const p = loop[i];
      const n1 = en[(i + n - 1) % n];
      const n2 = en[i];
      const bevel = [
        { x: p.x + n1.x * dist, z: p.z + n1.z * dist },
        { x: p.x + n2.x * dist, z: p.z + n2.z * dist },
      ];
      let mx = n1.x + n2.x;
      let mz = n1.z + n2.z;
      const ml = Math.hypot(mx, mz);
      if (ml < 1e-6) return bevel;
      mx /= ml;
      mz /= ml;
      const denom = mx * n1.x + mz * n1.z;
      if (denom < 0.34) return bevel; // very sharp corner: bevel instead of a long spike
      const len = dist / denom;
      const q = { x: p.x + mx * len, z: p.z + mz * len };
      // sanity: the miter point must sit on the requested side of the outline
      const chk = pointInLoops(q.x, q.z, loops);
      if (dist > 0 ? chk : !chk) return bevel;
      return [q];
    };
    const outer = loop.map((_, i) => join(i, cw));
    const inner = loop.map((_, i) => join(i, -0.02));
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const a = loop[i];
      const b = loop[k];
      const mu = doorFrameUV(doorLoc, (a.x + b.x) / 2, (a.z + b.z) / 2);
      if (mu.z < 0.12 && Math.abs(mu.x) < DOOR_PATH_HALF_W + 0.4) continue;
      const oi = outer[i][outer[i].length - 1];
      const ok = outer[k][0];
      const ii = inner[i][inner[i].length - 1];
      const ik = inner[k][0];
      pushQuad([ii.x, ch, ii.z], [ik.x, ch, ik.z], [ok.x, ch, ok.z], [oi.x, ch, oi.z], top);
      pushQuad([oi.x, -0.01, oi.z], [ok.x, -0.01, ok.z], [ok.x, ch, ok.z], [oi.x, ch, oi.z], side);
      // bevel wedge at vertex k (between this edge and the next), only if the next edge is curbed too
      if (outer[k].length === 2 && inner[k].length === 2) {
        const nk = (k + 1) % n;
        const mu2 = doorFrameUV(doorLoc, (loop[k].x + loop[nk].x) / 2, (loop[k].z + loop[nk].z) / 2);
        if (mu2.z < 0.12 && Math.abs(mu2.x) < DOOR_PATH_HALF_W + 0.4) continue;
        const o0 = outer[k][0];
        const o1 = outer[k][1];
        const i0 = inner[k][0];
        const i1 = inner[k][1];
        pushQuad([i0.x, ch, i0.z], [i1.x, ch, i1.z], [o1.x, ch, o1.z], [o0.x, ch, o0.z], top);
        pushQuad([o0.x, -0.01, o0.z], [o1.x, -0.01, o1.z], [o1.x, ch, o1.z], [o0.x, ch, o0.z], side);
      }
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute("position", new THREE.Float32BufferAttribute(curbPos, 3));
  cg.setAttribute("color", new THREE.Float32BufferAttribute(curbCol, 3));
  cg.computeVertexNormals();
  const curb = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  curb.name = "outdoor-paver-curb";
  group.add(curb);

  // The standalone park benches formerly placed along the outer edges (spine path at
  // local (-9.2, 9.3), facing the Hall's glass windows, and the fountain loop at
  // local (1.5, 22.0)) have both been removed.
  return group;
}

// The ornamental-grass cones and blob shrubs formerly scattered beside the
// fountain plaza are gone: the travertine courtyard around the fountain is left
// clean and open.
