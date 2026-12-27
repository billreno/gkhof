import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeModal, type Modal } from "./modal";
import type { LandscapingAudit } from "./exteriorLandscaping";

/**
 * Marianne Riis memorial bench: the exterior bench pocket square behind the east goal
 * (local z = 33), the bench behind a goal closest to the Katie Meyer memorial bench.
 * A flush brushed-brass engraved nameplate on the walkway-facing upper backrest slat,
 * matching the Katie Meyer plate exactly in size, brass and engraving (Billy t1105u:
 * "plate on the bench should be similar to meyer's: simple and elegant"). Clicking it
 * opens a short museum tribute card.
 *
 * Final planting (Billy t1165u): the chosen olive-sage ornamental trees (option C),
 * with a clean, grass-free Nordic base and a U-shaped bed of Danish marguerites
 * and muted crimson accents wrapping around the back and sides of the bench.
 */

const LAWN_Y = -0.02;
const BENCH_BASE_Y = LAWN_Y + 0.048;
const FLANK = 3.4;

export type RiisPlantOption = "c";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Painter {
  list: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, shadeMul = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (m) g.applyMatrix4(m);
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const c = new THREE.Color(color);
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const up = n.getY(i);
      const s = (0.78 + 0.26 * Math.max(0, Math.min(1, up * 0.5 + 0.5)) + 0.04 * n.getX(i)) * shadeMul;
      cols[i * 3] = c.r * s;
      cols[i * 3 + 1] = c.g * s;
      cols[i * 3 + 2] = c.b * s;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    this.list.push(g);
  }
  mesh(name: string) {
    const merged = mergeGeometries(this.list, false)!;
    const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.name = name;
    return mesh;
  }
}

const M4 = () => new THREE.Matrix4();
function trs(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) {
  return M4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
function between(a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return { q, mid, len };
}
function limb(p: Painter, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, color: number, seg = 7) {
  const { q, mid, len } = between(a, b);
  const g = new THREE.CylinderGeometry(r1, r0, 1, seg, 1);
  p.add(g, color, M4().compose(mid, q, new THREE.Vector3(1, len, 1)));
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- plaque
function plaqueTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 560;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#c9a765");
  base.addColorStop(0.5, "#d8b877");
  base.addColorStop(1, "#b8954f");
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  const rnd = mulberry32(19);
  for (let i = 0; i < 900; i++) {
    const y = rnd() * H;
    g.strokeStyle = rnd() < 0.5 ? "rgba(255,240,200,0.10)" : "rgba(90,64,24,0.08)";
    g.lineWidth = 1 + rnd() * 1.5;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y + (rnd() - 0.5) * 3);
    g.stroke();
  }
  g.strokeStyle = "rgba(70,50,18,0.55)";
  g.lineWidth = 6;
  g.strokeRect(46, 40, W - 92, H - 80);
  g.strokeStyle = "rgba(255,240,205,0.35)";
  g.lineWidth = 3;
  g.strokeRect(52, 46, W - 104, H - 92);

  const engraved = (text: string, y: number, size: number, spacing: number) => {
    const font = (px: number) => `600 ${px}px Georgia, "Times New Roman", Times, serif`;
    g.textBaseline = "middle";
    g.textAlign = "left";
    const chars = [...text];
    const measure = (px: number, sp: number) => {
      g.font = font(px);
      return chars.reduce((s, ch) => s + g.measureText(ch).width, 0) + sp * (chars.length - 1);
    };
    const maxW = W - 2 * 46 - 2 * 70;
    let px = size;
    let sp = spacing;
    if (measure(px, sp) > maxW) {
      const k = maxW / measure(px, sp);
      px = Math.floor(px * k);
      sp = spacing * k;
    }
    g.font = font(px);
    const widths = chars.map((ch) => g.measureText(ch).width);
    const total = widths.reduce((s, w) => s + w, 0) + sp * (chars.length - 1);
    let x = (W - total) / 2;
    chars.forEach((ch, i) => {
      g.fillStyle = "rgba(255,238,196,0.55)";
      g.fillText(ch, x + 3, y + 4);
      g.fillStyle = "rgba(58,40,14,0.92)";
      g.fillText(ch, x, y);
      x += widths[i] + sp;
    });
  };
  // Same two-line layout as the Katie Meyer plate: name, then the years beneath.
  // Birth year is not verified (sources disagree), so the second line reads "April 1988" (no dangling leading dash).
  engraved("Marianne Riis", 196, 168, 6);
  engraved("April 1988", 382, 104, 10);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------- planting helpers
const TRAVERTINE = 0xe2d8c3;
const TRAVERTINE_SIDE = 0xc4b79e;
const MULCH = 0x3d3027;
const GRAVEL = 0xcfc8b8;
const PEBBLES = [0xe3ddcf, 0xbdb6a7, 0xd8d1c1, 0xc7c1b4, 0xe9e3d5, 0xb3afa5];
const BOXWOOD = [0x4f6b55, 0x58755c, 0x46604e];
const SAGE = [0x82988a, 0x90a496, 0x768d80];
const STEM = 0x627d60;

function disc(p: Painter, color: number, x: number, y: number, z: number, r: number, inner = 0) {
  const g = inner > 0 ? new THREE.RingGeometry(inner, r, 64) : new THREE.CircleGeometry(r, 64);
  g.rotateX(-Math.PI / 2);
  p.add(g, color, trs(x, y, z, 0, 0, 0, 1, 1, 1));
}

const pebbleGeo = new THREE.IcosahedronGeometry(1, 0);
function pebble(p: Painter, rnd: () => number, x: number, y: number, z: number) {
  const r = 0.018 + rnd() * 0.022;
  p.add(pebbleGeo, PEBBLES[Math.floor(rnd() * PEBBLES.length)],
    trs(x, y + r * 0.12, z, 0, rnd() * 6.283, 0, r * 1.35, r * 0.48, r));
}

/** Low, rounded shrub; broad oval leaves rather than upright grass blades. */
function mound(p: Painter, rnd: () => number, x: number, y: number, z: number, r: number, cols: number[], squash = 0.72) {
  const blob = new THREE.IcosahedronGeometry(1, 1);
  p.add(blob, cols[0], trs(x, y + r * squash * 0.45, z, 0, rnd() * 3, 0, r, r * squash, r));
  for (let i = 0; i < 5; i++) {
    const a = rnd() * 6.283;
    const d = r * 0.45;
    const rr = r * (0.45 + rnd() * 0.2);
    p.add(blob, cols[1 + Math.floor(rnd() * (cols.length - 1))],
      trs(x + Math.cos(a) * d, y + r * squash * (0.5 + rnd() * 0.25), z + Math.sin(a) * d,
        rnd(), rnd() * 3, rnd(), rr, rr * squash, rr));
  }
}

function leafCluster(p: Painter, blob: THREE.BufferGeometry, rnd: () => number, c: THREE.Vector3, r: number, palette: number[], n: number, flat = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283;
    const e = (rnd() - 0.4) * 1.3;
    const d = r * (0.3 + rnd() * 0.6);
    const rr = r * (0.36 + rnd() * 0.3);
    const pos = V(c.x + Math.cos(a) * d, c.y + Math.sin(e) * d * 0.8, c.z + Math.sin(a) * d);
    p.add(blob, palette[Math.floor(rnd() * palette.length)], trs(pos.x, pos.y, pos.z, rnd() * 3, rnd() * 3, rnd() * 3, rr * 1.05, rr * flat, rr * 1.05));
  }
}

const petalGeo = new THREE.SphereGeometry(1, 6, 3);
const centerGeo = new THREE.SphereGeometry(1, 10, 6);

/** Marguerite daisy or a smaller muted-crimson garden flower, angled toward the walkway. */
function flower(p: Painter, rnd: () => number, x: number, y: number, z: number, h: number,
  front: { x: number; z: number }, crimson = false, size = 1) {
  const top = V(x + front.x * 0.035, y + h, z + front.z * 0.035);
  limb(p, V(x, y - 0.01, z), top, 0.009, 0.006, STEM, 5);
  // two broad, softly rounded leaves along the stem
  for (const sd of [-1, 1]) {
    const a = rnd() * 6.283;
    const leaf = V(Math.cos(a), 0, Math.sin(a));
    const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(leaf.x, 0.35, leaf.z).normalize());
    const lp = V(x, y + h * (sd > 0 ? 0.35 : 0.55), z).addScaledVector(leaf, 0.045);
    p.add(petalGeo, sd > 0 ? 0x6f8970 : 0x829985, M4().compose(lp, q, V(0.055 * size, 0.009, 0.026 * size)));
  }
  const normal = V(front.x * 0.78 + (rnd() - 0.5) * 0.3, 0.72 + rnd() * 0.2, front.z * 0.78 + (rnd() - 0.5) * 0.3).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), normal);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rnd() * 6.283));
  const base = M4().compose(top, q, V(size, size, size));
  const count = crimson ? 6 : 14;
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2;
    const dist = crimson ? 0.036 : 0.057;
    const local = trs(Math.cos(a) * dist, (k % 2) * 0.004, Math.sin(a) * dist, 0, -a, 0,
      crimson ? 0.037 : 0.046, 0.007, crimson ? 0.029 : 0.016);
    const col = crimson ? [0x9e3f45, 0xa9484b, 0x92383f][k % 3] : (k % 3 === 0 ? 0xf3f0e6 : 0xfffcf3);
    p.add(petalGeo, col, base.clone().multiply(local), 1.08);
  }
  const cr = crimson ? 0.019 : 0.029;
  p.add(centerGeo, crimson ? 0xf1e8d5 : 0xe6b83f,
    base.clone().multiply(trs(0, 0.014, 0, 0, 0, 0, cr, cr * 0.55, cr)), 1.08);
}

// ---------------------------------------------------------------- chosen olive-sage ornamental trees
function optionC(stone: Painter, plants: Painter, tx: number, tz: number, side: number) {
  const rnd = mulberry32(side > 0 ? 901 : 902);
  const R = 1.05;
  const H = 0.14;
  const inner = R * 0.82;
  const bottom = LAWN_Y - 0.04;
  const top = LAWN_Y + H;
  const gravelY = LAWN_Y + 0.065;
  const yb = LAWN_Y + 0.085;
  stone.add(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), TRAVERTINE_SIDE,
    trs(tx, (bottom + top) / 2, tz, 0, 0, 0, R, top - bottom, R));
  stone.add(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), TRAVERTINE_SIDE,
    trs(tx, (bottom + top) / 2, tz, 0, 0, 0, inner, top - bottom, inner));
  disc(stone, TRAVERTINE, tx, top, tz, R, inner);
  disc(stone, GRAVEL, tx, gravelY, tz, inner, 0.68);
  stone.add(new THREE.CylinderGeometry(0.68, 0.68, 0.02, 64), MULCH,
    trs(tx, gravelY + 0.01, tz, 0, 0, 0, 1, 1, 1));
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 0.72 + rnd() * (inner - 0.76);
    pebble(stone, rnd, tx + Math.cos(a) * d, gravelY, tz + Math.sin(a) * d);
  }
  const hs = side > 0 ? 1 : 0.92;
  const BARK = 0x7a6a58;
  const BARK_D = 0x655747;
  // gnarled, twisting trunk
  const p0 = V(tx, yb, tz);
  const p1 = V(tx + 0.08 * side, yb + 0.6 * hs, tz - 0.05);
  const p2 = V(tx - 0.04 * side, yb + 1.15 * hs, tz + 0.06);
  const p3 = V(tx + 0.03, yb + 1.7 * hs, tz);
  limb(plants, p0, p1, 0.16, 0.13, BARK_D, 8);
  limb(plants, p1, p2, 0.13, 0.1, BARK, 8);
  limb(plants, p2, p3, 0.1, 0.07, BARK, 8);
  plants.add(new THREE.CylinderGeometry(0.16, 0.24, 0.12, 9), BARK_D, trs(tx, yb + 0.05, tz, 0, 0, 0, 1, 1, 1));
  const OLIVE = [0x8e9d7c, 0x9aa887, 0x7f9070, 0xa6b394, 0x87987a];
  const blob = new THREE.IcosahedronGeometry(1, 1);
  const tips: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + rnd() * 0.5 + (side > 0 ? 0.3 : 1.4);
    const start = i < 3 ? p2 : p3;
    const reach = (0.7 + rnd() * 0.45) * hs;
    const tip = V(start.x + Math.cos(a) * reach, start.y + (0.55 + rnd() * 0.4) * hs, start.z + Math.sin(a) * reach);
    const elbow = start.clone().lerp(tip, 0.5).add(V(0, -0.05, 0));
    limb(plants, start, elbow, 0.055, 0.038, BARK, 6);
    limb(plants, elbow, tip, 0.038, 0.018, BARK, 6);
    tips.push(tip);
  }
  tips.push(p3.clone().add(V(0, 0.9 * hs, 0)));
  limb(plants, p3, tips[tips.length - 1], 0.06, 0.02, BARK, 6);
  for (const t of tips) leafCluster(plants, blob, rnd, t, 0.62 * hs, OLIVE, 7, 0.75);
  // The circular tree beds contain only the tree, dark mulch, pale gravel and stone.
}

/** Continuous U-shaped flower bed behind and beside the bench; the front remains open. */
function memorialBed(stone: Painter, plants: Painter, b: { x: number; z: number; yaw: number }) {
  const rnd = mulberry32(1988);
  const front = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) };
  const along = { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) };
  // local x runs along the bench; local z runs toward its front
  const P = (x: number, y: number, z: number) =>
    V(b.x + along.x * x + front.x * z, y, b.z + along.z * x + front.z * z);

  // Inner edges meet the existing bench pad. Outer sides leave a lawn gap before each tree bed.
  const XO = 2.05, XI = 1.35, ZB = -1.80, ZI = -0.75, ZF = 0.62;
  const T = 0.10, G = 0.08;
  const bottom = LAWN_Y - 0.04;
  const mulchY = LAWN_Y + 0.085;

  const inside = (x: number, z: number, d: number) =>
    Math.abs(x) < XO - d && z > ZB + d && z < ZF - d &&
    !(Math.abs(x) < XI + d && z > ZI - d);

  // 0 = outside, 1 = stone curb, 2 = gravel, 3 = dark mulch
  const kind = (x: number, z: number) =>
    inside(x, z, T + G) ? 3 : inside(x, z, T) ? 2 : inside(x, z, 0) ? 1 : 0;

  const xs = new Set<number>(), zs = new Set<number>();
  for (const d of [0, T, T + G]) {
    for (const x of [-XO + d, -XI - d, XI + d, XO - d]) xs.add(+x.toFixed(5));
    for (const z of [ZB + d, ZI - d, ZF - d]) zs.add(+z.toFixed(5));
  }
  const X = [...xs].sort((a, b) => a - b);
  const Z = [...zs].sort((a, b) => a - b);
  const heights = [bottom, LAWN_Y + 0.14, LAWN_Y + 0.065, mulchY];
  const colors = [0, TRAVERTINE, GRAVEL, MULCH];

  // Emit only exposed faces, so adjoining sections have no duplicate internal surfaces.
  const quad = (pts: THREE.Vector3[], normal: THREE.Vector3, color: number) => {
    const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0]));
    const v = n.dot(normal) < 0 ? [pts[0], pts[2], pts[1], pts[3]] : pts;
    const g = new THREE.BufferGeometry();
    const arr = [v[0], v[1], v[2], v[0], v[2], v[3]];
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr.flatMap(p => [p.x, p.y, p.z]), 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(arr.flatMap(() => [normal.x, normal.y, normal.z]), 3));
    stone.add(g, color);
  };

  for (let i = 0; i < X.length - 1; i++) {
    for (let j = 0; j < Z.length - 1; j++) {
      const x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1];
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const k = kind(cx, cz);
      if (!k) continue;
      const h = heights[k];
      quad([P(x0,h,z0), P(x1,h,z0), P(x1,h,z1), P(x0,h,z1)], V(0,1,0), colors[k]);
      const edges: [number, number, number, number, number, number][] = [
        [x0,z0, x0,z1, -1, 0],
        [x1,z0, x1,z1, 1, 0],
        [x0,z0, x1,z0, 0, -1],
        [x0,z1, x1,z1, 0, 1],
      ];
      for (const [ax, az, bx, bz, nx, nz] of edges) {
        const nk = kind(cx + nx * ((x1-x0) / 2 + 0.0001), cz + nz * ((z1-z0) / 2 + 0.0001));
        const nh = heights[nk];
        if (nh >= h) continue;
        const normal = V(along.x * nx + front.x * nz, 0, along.z * nx + front.z * nz);
        quad([P(ax,nh,az), P(bx,nh,bz), P(bx,h,bz), P(ax,h,az)], normal,
          k === 1 ? TRAVERTINE_SIDE : colors[k]);
      }
    }
  }

  for (let i = 0; i < 1500; i++) {
    const x = -XO + rnd() * XO * 2;
    const z = ZB + rnd() * (ZF - ZB);
    if (kind(x,z) !== 2) continue;
    if ([[0.035,0],[-0.035,0],[0,0.035],[0,-0.035]].some(([dx,dz]) => kind(x+dx,z+dz) !== 2)) continue;
    if (rnd() > 0.65) continue;
    const p = P(x, 0, z);
    pebble(stone, rnd, p.x, heights[2], p.z);
  }

  // Back row of low shrubs, continuing around both corners and down the side arms.
  for (let i = 0; i < 11; i++) {
    const x = -1.70 + i * 0.34;
    const p = P(x, 0, -1.43);
    mound(plants, rnd, p.x, mulchY, p.z, 0.14 + rnd() * 0.02, i % 3 === 1 ? SAGE : BOXWOOD, 0.85);
  }
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = -1.08 + i * 0.35;
      const p = P(sd * 1.72, 0, z);
      mound(plants, rnd, p.x, mulchY, p.z, 0.125 + rnd() * 0.015,
        i % 2 ? SAGE : BOXWOOD, 0.72);
    }
  }

  for (let i = 0; i < 23; i++) {
    const x = -1.43 + (i / 22) * 2.86;
    const z = i % 2 ? -1.23 : -1.05;
    const p = P(x + (rnd() - 0.5) * 0.025, 0, z);
    const crimson = i % 5 === 1;
    const h = Math.abs(x) < 0.35 ? 0.25 + rnd() * 0.08 : 0.30 + rnd() * 0.15;
    flower(plants, rnd, p.x, mulchY, p.z, h, front, crimson, 0.90 + rnd() * 0.15);
  }
  for (const sd of [-1, 1]) {
    // Side flowers turn mostly toward the walkway, with a slight inward angle.
    const dir = {
      x: front.x * 0.92 - along.x * sd * 0.38,
      z: front.z * 0.92 - along.z * sd * 0.38,
    };
    for (let i = 0; i < 12; i++) {
      const row = Math.floor(i / 2);
      const z = -1.40 + row * 0.34 + (i % 2) * 0.08;
      const x = sd * (i % 2 ? 1.78 : 1.62);
      const p = P(x, 0, Math.min(z, 0.32));
      const crimson = i % 5 === 2;
      const h = 0.25 + rnd() * 0.13 - row * 0.008;
      flower(plants, rnd, p.x, mulchY, p.z, h, dir, crimson, 0.88 + rnd() * 0.15);
    }
  }
}

export type RiisMemorialAudit = {
  benchIndex: number;
  bench: { x: number; z: number; yaw: number };
  benches: { x: number; z: number; yaw: number }[];
  option: RiisPlantOption;
  plaque: { x: number; y: number; z: number; facing: { x: number; z: number } };
  flanks: { x: number; z: number }[];
};

export function buildRiisMemorial(audit: LandscapingAudit): { group: THREE.Group; hit: THREE.Mesh; audit: RiisMemorialAudit } {
  const group = new THREE.Group();
  group.name = "marianne-riis-memorial";
  // The bench square behind the east goal: local z = 33, on the east side (x > 5).
  let benchIndex = audit.benches.findIndex((b) => b.x > 5 && Math.abs(b.z - 33) < 2.5);
  if (benchIndex < 0) benchIndex = 0;
  const b = audit.benches[benchIndex];
  const front = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) };
  const along = { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) };

  // ---------------- bench nameplate (same geometry as the Katie Meyer plate) ----------------
  const tilt = -0.12;
  const nrm = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt));
  const s1 = new THREE.Vector3(0, 0.81, -0.315).add(new THREE.Vector3(0, 0, 0.0175).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
  const plateT = 0.007;
  const plateW = 0.285;
  const plateH = 0.074;
  const plateLocal = s1.clone().add(nrm.clone().multiplyScalar(plateT / 2));
  const benchQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw);
  const toBench = (v: THREE.Vector3) => v.clone().applyQuaternion(benchQ).add(new THREE.Vector3(b.x, BENCH_BASE_Y, b.z));
  const platePos = toBench(plateLocal);
  const plateQ = benchQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));

  const plate = new THREE.Group();
  plate.name = "marianne-riis-bench-plaque";
  plate.position.copy(platePos);
  plate.quaternion.copy(plateQ);
  const side = new THREE.MeshBasicMaterial({ color: 0x9c7c40 });
  const brass = new THREE.MeshBasicMaterial({ color: 0xc8a45f });
  const face = new THREE.MeshBasicMaterial({ map: plaqueTexture() });
  const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, plateT), [side, side, brass, side, face, brass]);
  plateMesh.name = "marianne-riis-plaque-plate";
  plate.add(plateMesh);
  const PIN_R = 0.004;
  const PIN_INSET = 0.011;
  const pinMat = new THREE.MeshBasicMaterial({ color: 0xe0c27a });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 10), pinMat);
    pin.rotation.x = Math.PI / 2;
    pin.scale.set(PIN_R / 0.0085, 1, PIN_R / 0.0085);
    pin.position.set(sx * (plateW / 2 - PIN_INSET), sy * (plateH / 2 - PIN_INSET), plateT / 2 + 0.0015);
    plate.add(pin);
  }
  group.add(plate);

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.5, 0.36),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.name = "marianne-riis-plaque-hit";
  hit.position.copy(platePos).add(nrm.clone().applyQuaternion(benchQ).multiplyScalar(0.08));
  hit.quaternion.copy(plateQ);
  hit.userData.exhibit = "marianneRiis";
  group.add(hit);

  // ---------------- planting option ----------------
  const option: RiisPlantOption = "c";
  const stone = new Painter();
  const plants = new Painter();
  const flanks: { x: number; z: number }[] = [];
  for (const sd of [1, -1]) {
    const tx = b.x + along.x * FLANK * sd - front.x * 0.1;
    const tz = b.z + along.z * FLANK * sd - front.z * 0.1;
    flanks.push({ x: tx, z: tz });
    optionC(stone, plants, tx, tz, sd);
  }
  memorialBed(stone, plants, b);
  if (stone.list.length) group.add(stone.mesh("marianne-riis-planter-stone"));
  group.add(plants.mesh(`marianne-riis-planting-${option}`));

  const facing = nrm.clone().applyQuaternion(benchQ);
  const auditOut: RiisMemorialAudit = {
    benchIndex,
    bench: { x: b.x, z: b.z, yaw: b.yaw },
    benches: audit.benches.map((k) => ({ x: k.x, z: k.z, yaw: k.yaw })),
    option,
    plaque: { x: platePos.x, y: platePos.y, z: platePos.z, facing: { x: facing.x, z: facing.z } },
    flanks,
  };
  group.userData.audit = auditOut;
  return { group, hit, audit: auditOut };
}

// ---------------------------------------------------------------- tribute card
let modal: Modal | null = null;

export function mountMarianneRiisTribute(parent: HTMLElement): void {
  modal = makeModal(
    parent,
    "marianne-riis",
    "Marianne Riis",
    "Denmark \u00b7 Hall of Fame (1993) \u00b7 1979 Euro Champion \u00b7 27 Caps \u00b7 Hjortsh\u00f8j-EGA",
    "katie-meyer-overlay",
  );
  modal.body.innerHTML =
    '<section class="foundations-section katie-tribute">' +
    "<p>In April of 1988, Riis died suddenly at 44 years old. She is remembered by her peers for being confident yet down-to-earth, possessing an exemplary fighting attitude throughout her sporting career.</p>" +
    "</section>" +
    '<p class="katie-tribute-note">This bench is dedicated to her memory.</p>';
}

export function openMarianneRiisTribute(): void {
  modal?.open();
}
