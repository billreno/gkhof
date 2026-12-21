import * as THREE from "three";
import { Mask, chaikin, simplifyCollinear, signedArea, pointInLoops, distToLoops, type P2 } from "./outdoorUnion";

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
export const DOOR_PATH_V1 = 26.4; // overlaps the near-side perimeter walkway (centreline at v ~ 24.84)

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

export function pavingContains(doorLoc: P2, x: number, z: number): boolean {
  // Straight stone walkway leaving the doors dead-centre and square to the doorway,
  // running out to the field's near-side perimeter walkway.
  if (inDoorWalkway(doorLoc, x, z)) return true;
  if (Math.hypot(x - ORG_LX, z - ORG_LZ) <= 2.6) return true;
  if (inSeg(x, z, -13.4, 13.5, -4.4, 12.5, 2.8)) return true;
  const dp = Math.hypot(x - 1.5, z - 12.5);
  if (dp >= 2.3 && dp <= 8.2) return true; // fountain plaza + ring (fountain basin covers the middle)
  if (inSeg(x, z, 4.8, 17.8, 7.2, 21.0, 2.8)) return true;
  const hw = PW / 2 + PW * 0.0;
  const ext = PW * 0.2;
  const nearH = (ax: number, bx: number, zz: number) => Math.abs(z - zz) <= hw && x >= Math.min(ax, bx) - ext - hw * 0.0 && x <= Math.max(ax, bx) + ext;
  const nearV = (az: number, bz: number, xx: number) => Math.abs(x - xx) <= hw && z >= Math.min(az, bz) - ext && z <= Math.max(az, bz) + ext;
  if (nearH(FX_MIN, FX_MAX, FZ_MIN) || nearH(FX_MIN, FX_MAX, FZ_MAX) || nearV(FZ_MIN, FZ_MAX, FX_MIN) || nearV(FZ_MIN, FZ_MAX, FX_MAX)) return true;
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
  const mask = new Mask(-44, -8, 13, 50, cell);
  mask.fill((x, z) => pavingContains(doorLoc, x, z));
  const loops = mask
    .loops()
    .map(simplifyCollinear)
    .filter((l) => Math.abs(signedArea(l)) > 1.0)
    .map((l) => chaikin(l, 2));

  // ---- surface: grid clipped to the union, paver UVs in metres ----
  const TILE = 4;
  const pos: number[] = [];
  const uv: number[] = [];
  const Y = 0.012;
  const step = 0.25;
  const inside = (x: number, z: number) => pointInLoops(x, z, loops) ;
  const dEdge = (x: number, z: number) => distToLoops(x, z, loops);
  for (let z = -8; z < 50; z += step) {
    for (let x = -44; x < 13; x += step) {
      const cx = x + step / 2;
      const cz = z + step / 2;
      const corners: [number, number][] = [
        [x, z],
        [x + step, z],
        [x + step, z + step],
        [x, z + step],
      ];
      const cin = corners.map(([a, b]) => inside(a, b));
      const anyIn = cin.some(Boolean) || inside(cx, cz);
      if (!anyIn) continue;
      const allIn = cin.every(Boolean);
      if (allIn) {
        const q = [corners[0], corners[1], corners[2], corners[0], corners[2], corners[3]];
        for (const [a, b] of q) {
          pos.push(a, Y, b);
          uv.push(a / TILE, b / TILE);
        }
        continue;
      }
      // boundary cell: clip finely
      const sub = 5;
      const ss = step / sub;
      for (let j = 0; j < sub; j++)
        for (let i = 0; i < sub; i++) {
          const sx = x + i * ss;
          const sz = z + j * ss;
          if (!inside(sx + ss / 2, sz + ss / 2)) continue;
          const c2: [number, number][] = [
            [sx, sz],
            [sx + ss, sz],
            [sx + ss, sz + ss],
            [sx, sz + ss],
          ];
          const q = [c2[0], c2[1], c2[2], c2[0], c2[2], c2[3]];
          for (const [a, b] of q) {
            pos.push(a, Y, b);
            uv.push(a / TILE, b / TILE);
          }
        }
    }
  }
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
  const ch = 0.055;
  const pushQuad = (a: number[], b: number[], c: number[], d: number[], col: THREE.Color) => {
    for (const p of [a, b, c, a, c, d]) {
      curbPos.push(p[0], p[1], p[2]);
      curbCol.push(col.r, col.g, col.b);
    }
  };
  for (const loop of loops) {
    const n = loop.length;
    const ccw = signedArea(loop) > 0;
    // outward normals (away from paved interior)
    const nrm = loop.map((p, i) => {
      const a = loop[(i + n - 1) % n];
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
      if (pointInLoops(p.x + nx * 0.25, p.z + nz * 0.25, loops)) {
        nx = -nx;
        nz = -nz;
      }
      return { x: nx, z: nz };
    });
    // skip curb where the outline runs into the building (door terrace against the glass)
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const a = loop[i];
      const b = loop[k];
      const ai = { x: a.x - nrm[i].x * 0.02, z: a.z - nrm[i].z * 0.02 };
      const bi = { x: b.x - nrm[k].x * 0.02, z: b.z - nrm[k].z * 0.02 };
      // No curb where the walkway runs into the doorway: its inner end lies just inside
      // the glass line, and a curb there would lay a stone lip across the threshold.
      const mu = doorFrameUV(doorLoc, (a.x + b.x) / 2, (a.z + b.z) / 2);
      if (mu.z < 0.12 && Math.abs(mu.x) < DOOR_PATH_HALF_W + 0.4) continue;
      const ao = { x: a.x + nrm[i].x * cw, z: a.z + nrm[i].z * cw };
      const bo = { x: b.x + nrm[k].x * cw, z: b.z + nrm[k].z * cw };
      pushQuad([ai.x, ch, ai.z], [bi.x, ch, bi.z], [bo.x, ch, bo.z], [ao.x, ch, ao.z], top);
      pushQuad([ao.x, -0.01, ao.z], [bo.x, -0.01, bo.z], [bo.x, ch, bo.z], [ao.x, ch, ao.z], side);
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute("position", new THREE.Float32BufferAttribute(curbPos, 3));
  cg.setAttribute("color", new THREE.Float32BufferAttribute(curbCol, 3));
  cg.computeVertexNormals();
  const curb = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  curb.name = "outdoor-paver-curb";
  group.add(curb);

  // ---- museum-park details along the outer edges ----
  addParkDetails(group, loops, doorLoc);
  return group;
}

function addParkDetails(group: THREE.Group, loops: P2[][], doorLoc: P2) {
  const bronze = new THREE.MeshBasicMaterial({ color: 0x3b332c });
  const glow = new THREE.MeshBasicMaterial({ color: 0xf6e7bf });
  const bollard = (x: number, z: number) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.05, 12), bronze);
    base.position.y = 0.025;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.78, 12), bronze);
    post.position.y = 0.42;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.12, 12), glow);
    lens.position.y = 0.74;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.035, 12), bronze);
    cap.position.y = 0.82;
    g.add(base, post, lens, cap);
    g.position.set(x, 0, z);
    group.add(g);
  };

  // place bollards at intervals along outline, offset outward, skipping near the doors / building side
  const spots: P2[] = [];
  for (const loop of loops) {
    const n = loop.length;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % n];
      acc += Math.hypot(b.x - a.x, b.z - a.z);
      if (acc < 5.2) continue;
      acc = 0;
      // outward direction
      let nx = b.z - a.z;
      let nz = -(b.x - a.x);
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      if (pointInLoops(a.x + nx * 0.3, a.z + nz * 0.3, loops)) {
        nx = -nx;
        nz = -nz;
      }
      const px = a.x + nx * 0.42;
      const pz = a.z + nz * 0.42;
      // keep away from the glass wall side of the door terrace (local z small)
      if (pz < doorLoc.z + 2.6 && Math.abs(px - doorLoc.x) < 5) continue;
      if (pointInLoops(px, pz, loops)) continue;
      if (spots.some((s) => Math.hypot(s.x - px, s.z - pz) < 3.6)) continue;
      // never plant a bollard inside the courtyard fountain basin (centre 1.5, 12.5; basin r 2.6)
      if (Math.hypot(px - 1.5, pz - 12.5) < 2.75) continue;
      spots.push({ x: px, z: pz });
    }
  }
  spots.forEach((s) => bollard(s.x, s.z));

  // benches: minimalist travertine legs + oak slats, just off the path
  const stone = new THREE.MeshBasicMaterial({ color: 0xd9cdb6 });
  const oak = new THREE.MeshBasicMaterial({ color: 0x9a7048 });
  const bench = (x: number, z: number, yaw: number) => {
    const g = new THREE.Group();
    for (const sx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.5), stone);
      leg.position.set(sx, 0.21, 0);
      g.add(leg);
    }
    for (let k = 0; k < 3; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.045, 0.14), oak);
      slat.position.set(0, 0.45, -0.17 + k * 0.17);
      g.add(slat);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.04), oak);
    back.position.set(0, 0.78, -0.25);
    back.rotation.x = -0.15;
    for (const sx of [-0.75, 0.75]) {
      const bp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), bronze);
      bp.position.set(sx, 0.62, -0.24);
      g.add(bp);
    }
    g.add(back);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    group.add(g);
  };
  // beside the spine path, facing the fountain plaza
  bench(-9.2, 9.3, Math.PI);
  // near the fountain loop, facing the fountain
  bench(1.5, 22.0, Math.PI);

  // ornamental grass / shrub clusters near the fountain plaza
  const grassA = new THREE.MeshLambertMaterial({ color: 0x8fae6c });
  const grassB = new THREE.MeshLambertMaterial({ color: 0xa3b878 });
  const shrub = new THREE.MeshLambertMaterial({ color: 0x6f9460 });
  const cluster = (x: number, z: number, seed: number) => {
    const rnd = mulberry(seed);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2;
      const r = rnd() * 0.55;
      const h = 0.45 + rnd() * 0.4;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05 + rnd() * 0.04, h, 5), i % 2 ? grassA : grassB);
      blade.position.set(x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r);
      blade.rotation.z = (rnd() - 0.5) * 0.5;
      blade.rotation.x = (rnd() - 0.5) * 0.5;
      group.add(blade);
    }
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), shrub);
    s.scale.y = 0.75;
    s.position.set(x + 0.5, 0.27, z - 0.2);
    group.add(s);
  };
  cluster(-6.3, 8.6, 11);
  cluster(8.9, 8.2, 23);
  cluster(-7.6, 17.9, 37);
}
