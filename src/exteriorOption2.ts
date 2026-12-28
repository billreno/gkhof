import * as THREE from "three";
import { ARCHIVE_OUTER_POLY, archivePointInPoly } from "./americanArchiveData";

/**
 * Exterior walls clean-up + "Option 3: Warm Honed Sandstone, Russet Brick Plinth,
 * Cantilevered Walnut Entrance Canopy & Vertical Timber Side Louvers" (Billy t862u).
 *
 * Called once, right before the first frame, after the whole building is in the scene.
 *  1. Clads all solid exterior wing walls across the entire complex in one unified warm
 *     honed sandstone ashlar stone-panel finish above a continuous 0.66 m muted russet
 *     brick plinth (including lobby front & side walls, front entrance return wall beside
 *     the curved glass curtain wall, Gift Shop outdoor faces, Archive perimeter, Hall left
 *     wall, Moments wall, Map Cove, Research Library, and Rotunda drum).
 *  2. Adds the Option 3 cantilevered walnut timber canopy with plank soffit and recessed
 *     warm pinhole downlights over the main front entrance glass doors.
 *  3. Adds rhythmic framed vertical walnut timber louver bays along the long straight solid
 *     exterior wing walls (never covering glass curtain walls, rotunda glass, or doors).
 *  4. Keeps all exterior cladding strictly outside interior rooms:
 *     - clips gift-shop-exterior-side to its outdoor portion behind the Ask the Host alcove
 *       so the alcove's left wall stays clean interior warm cream plaster (t849u);
 *     - trims left-wall-exterior-cladding clear of the Ask the Host right cheek (t849u),
 *       clear of the rotunda doorway jamb (t867u), and clips any segment inside the Archive
 *       footprint polygon (t870u).
 */

type P2 = [number, number];

const SANDSTONE = 0xe2d6bf; // unified Option 3 warm honed sandstone
const WALNUT_MAIN = 0x6b4528;
const WALNUT_DARK = 0x4d301a;
const WALNUT_BACK = 0x2a1d14;
const DOWNLIGHT_GLOW = 0xfff3d8;
const Y_BOT = -0.05;
const Y_TOP = 4.4;
const PLINTH_TOP = 0.66; // continuous Option 2 matte dark-bronze base band height
const BRONZE_BASE = 0x3b332c; // Option 3 roofline bronze (option3Roofline BRONZE)
const LIMESTONE = 0xe2d6bf;
const RETURN_FINS = false; // smooth warm cream limestone

// ------------------------------------------------------------------ textures
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 100000) / 100000;
}
function tileNoise(x: number, y: number, px: number, py: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const w = (i: number, p: number) => ((i % p) + p) % p;
  const a = hash2(w(xi, px), w(yi, py), seed), b = hash2(w(xi + 1, px), w(yi, py), seed);
  const c = hash2(w(xi, px), w(yi + 1, py), seed), d = hash2(w(xi + 1, px), w(yi + 1, py), seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

const BRICK_TILE_W = 2.4;
const BRICK_TILE_H = 1.2;
const STONE_TILE_W = 3.6; // 3 ashlar blocks of 1.20 m
const STONE_TILE_H = 1.8; // 4 courses of 0.45 m

function makeTexture(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Warm muted russet brick for the continuous Option 3 plinth. */
export function brickTexture(): THREE.CanvasTexture {
  const W = 512, H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const rows = 16; // 7.5 cm courses
  const cols = 10; // 24 cm bricks
  const mortarY = 2.0 / (H / rows);
  const mortarX = 2.0 / (W / cols);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const fy = (py / H) * rows;
      const row = Math.floor(fy);
      const inRow = fy - row;
      const offset = row % 2 === 0 ? 0 : 0.5;
      const fx = (px / W) * cols + offset;
      const col = Math.floor(fx);
      const inCol = fx - col;
      const isMortar = inRow < mortarY || inCol < mortarX;
      const i = (py * W + px) * 4;
      if (isMortar) {
        const g = (tileNoise((px / W) * 64, (py / H) * 32, 64, 32, 7) - 0.5) * 10;
        img.data[i] = Math.max(0, Math.min(255, 206 + g));
        img.data[i + 1] = Math.max(0, Math.min(255, 194 + g));
        img.data[i + 2] = Math.max(0, Math.min(255, 174 + g));
        img.data[i + 3] = 255;
      } else {
        const cWrap = ((col % cols) + cols) % cols;
        const rWrap = ((row % rows) + rows) % rows;
        const v = hash2(cWrap, rWrap, 11);
        const v2 = hash2(cWrap, rWrap, 29);
        const grain = (tileNoise((px / W) * 96, (py / H) * 48, 96, 48, 19) - 0.5) * 14;
        const broad = (tileNoise((px / W) * 6, (py / H) * 4, 6, 4, 41) - 0.5) * 9;
        const r = 152 + (v - 0.5) * 26 + (v2 - 0.5) * 8 + grain + broad;
        const g = 92 + (v - 0.5) * 18 + (v2 - 0.5) * 6 + grain * 0.7 + broad * 0.6;
        const b = 70 + (v - 0.5) * 14 + grain * 0.5 + broad * 0.5;
        const edge = Math.min(1, (inRow - mortarY) * 10) * Math.min(1, (1 - inRow) * 18) * Math.min(1, (inCol - mortarX) * 12) * Math.min(1, (1 - inCol) * 18);
        const shade = 0.91 + 0.09 * edge;
        img.data[i] = Math.max(0, Math.min(255, r * shade));
        img.data[i + 1] = Math.max(0, Math.min(255, g * shade));
        img.data[i + 2] = Math.max(0, Math.min(255, b * shade));
        img.data[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return makeTexture(cv);
}

/** Option 3 warm honed sandstone / travertine ashlar stone panels (large running-bond blocks). */
function sandstoneTexture(): THREE.CanvasTexture {
  const W = 512, H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const rows = 4; // 0.45 m tall courses
  const cols = 3; // 1.20 m wide blocks
  const seamY = 1.6 / (H / rows);
  const seamX = 1.6 / (W / cols);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const fy = (py / H) * rows;
      const row = Math.floor(fy);
      const inRow = fy - row;
      const offset = row % 2 === 0 ? 0 : 0.5;
      const fx = (px / W) * cols + offset;
      const col = Math.floor(fx);
      const inCol = fx - col;
      const isSeam = inRow < seamY || inCol < seamX;
      const cWrap = ((col % cols) + cols) % cols;
      const rWrap = ((row % rows) + rows) % rows;
      // Subtle horizontal sedimentary travertine veining + fine grain
      const vein = (tileNoise((px / W) * 10, (py / H) * 44, 10, 44, 53) - 0.5) * 8;
      const fine = (tileNoise((px / W) * 64, (py / H) * 64, 64, 64, 73) - 0.5) * 5;
      const blk = (hash2(cWrap, rWrap, 61) - 0.5) * 9;
      let r = 226 + blk + vein + fine;
      let g = 214 + blk * 0.94 + vein * 0.92 + fine * 0.94;
      let b = 191 + blk * 0.86 + vein * 0.84 + fine * 0.88;
      if (isSeam) {
        r -= 24;
        g -= 24;
        b -= 22;
      }
      const i = (py * W + px) * 4;
      img.data[i] = Math.max(0, Math.min(255, r));
      img.data[i + 1] = Math.max(0, Math.min(255, g));
      img.data[i + 2] = Math.max(0, Math.min(255, b));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return makeTexture(cv);
}

/** Rich warm walnut timber planks for the cantilevered front entrance canopy. */
function walnutPlankTexture(): THREE.CanvasTexture {
  const W = 512, H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const planks = 8;
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const fp = (py / H) * planks;
      const pIdx = Math.floor(fp);
      const inP = fp - pIdx;
      const seam = inP < 0.045;
      const grain = (tileNoise((px / W) * 12, (py / H) * 96, 12, 96, 101) - 0.5) * 16;
      const streak = (tileNoise((px / W) * 4, (py / H) * 32, 4, 32, 109) - 0.5) * 12;
      const pShift = (hash2(pIdx, 0, 113) - 0.5) * 14;
      let r = 108 + pShift + grain + streak;
      let g = 69 + pShift * 0.72 + grain * 0.68 + streak * 0.65;
      let b = 41 + pShift * 0.5 + grain * 0.45 + streak * 0.45;
      if (seam) { r *= 0.68; g *= 0.68; b *= 0.68; }
      const i = (py * W + px) * 4;
      img.data[i] = Math.max(0, Math.min(255, r));
      img.data[i + 1] = Math.max(0, Math.min(255, g));
      img.data[i + 2] = Math.max(0, Math.min(255, b));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return makeTexture(cv);
}

// ------------------------------------------------------------------ geometry helpers
type V3 = [number, number, number];

function worldTriangles(mesh: THREE.Mesh): V3[][] {
  const g = mesh.geometry as THREE.BufferGeometry;
  const pos = g.attributes.position;
  if (!pos) return [];
  const idx = g.index;
  const n = Math.floor((idx ? idx.count : pos.count) / 3);
  mesh.updateWorldMatrix(true, false);
  const out: V3[][] = [];
  const v = new THREE.Vector3();
  for (let t = 0; t < n; t++) {
    const tri: V3[] = [];
    for (let k = 0; k < 3; k++) {
      const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k;
      v.fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld);
      tri.push([v.x, v.y, v.z]);
    }
    out.push(tri);
  }
  return out;
}

function normal(t: V3[]): V3 {
  const u = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]];
  const v = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
  const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

function clipY(poly: V3[], y0: number, keepAbove: boolean): V3[] {
  const out: V3[] = [];
  const inside = (p: V3) => (keepAbove ? p[1] >= y0 - 1e-9 : p[1] <= y0 + 1e-9);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (y0 - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * t, y0, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

/** Clip a 3D polygon to the half-space (p.x * nx + p.z * nz >= d0). */
function clipPlaneXZ(poly: V3[], nx: number, nz: number, d0: number): V3[] {
  const out: V3[] = [];
  const val = (p: V3) => p[0] * nx + p[2] * nz - d0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const va = val(a), vb = val(b);
    if (va >= -1e-9) out.push(a);
    if ((va >= -1e-9) !== (vb >= -1e-9)) {
      const t = va / (va - vb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

type Sink = { pos: number[]; uv: number[] };
const sink = (): Sink => ({ pos: [], uv: [] });

function emitPoly(s: Sink, poly: V3[], uvOf: (p: V3) => [number, number]) {
  for (let i = 1; i < poly.length - 1; i++) {
    for (const p of [poly[0], poly[i], poly[i + 1]]) {
      s.pos.push(p[0], p[1], p[2]);
      const uv = uvOf(p);
      s.uv.push(uv[0], uv[1]);
    }
  }
}

function sinkMesh(s: Sink, mat: THREE.Material, name: string): THREE.Mesh | null {
  if (!s.pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(s.pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(s.uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  m.raycast = () => {};
  return m;
}

function offsetPolyline(line: P2[], side: P2, d: number): P2[] {
  const n = line.length;
  const nrm: P2[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = line[i + 1][0] - line[i][0], dz = line[i + 1][1] - line[i][1];
    const l = Math.hypot(dx, dz) || 1;
    nrm.push([-dz / l, dx / l]);
  }
  let vote = 0;
  for (let i = 0; i < n - 1; i++) {
    const mx = (line[i][0] + line[i + 1][0]) / 2, mz = (line[i][1] + line[i + 1][1]) / 2;
    vote += (side[0] - mx) * nrm[i][0] + (side[1] - mz) * nrm[i][1];
  }
  if (vote < 0) for (const q of nrm) { q[0] = -q[0]; q[1] = -q[1]; }
  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = nrm[Math.max(0, i - 1)], b = nrm[Math.min(nrm.length - 1, i)];
    let mx = a[0] + b[0], mz = a[1] + b[1];
    const l = Math.hypot(mx, mz) || 1;
    mx /= l; mz /= l;
    const cosHalf = Math.max(0.3, mx * b[0] + mz * b[1]);
    out.push([line[i][0] + (mx * d) / cosHalf, line[i][1] + (mz * d) / cosHalf]);
  }
  return out;
}

function extendEnd(line: P2[], atStart: boolean, d: number) {
  const i = atStart ? 0 : line.length - 1;
  const j = atStart ? 1 : line.length - 2;
  const dx = line[i][0] - line[j][0], dz = line[i][1] - line[j][1];
  const l = Math.hypot(dx, dz) || 1;
  line[i] = [line[i][0] + (dx / l) * d, line[i][1] + (dz / l) * d];
}

/** Option 3 polyline strip: russet brick plinth (yBot..PLINTH_TOP) + honed sandstone ashlar (PLINTH_TOP..yTop). */
function wingStrips(
  line: P2[],
  mats: { brick: THREE.Material; stone: THREE.Material },
  name: string,
  yBot = Y_BOT,
  yTop = Y_TOP,
  skipSeg?: (p0: P2, p1: P2) => boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const bands: [number, number, THREE.Material, string][] = [
    [yBot, PLINTH_TOP, mats.brick, "plinth"],
    [PLINTH_TOP, yTop, mats.stone, "sandstone"],
  ];
  for (const [a, b, mat, tag] of bands) {
    const s = sink();
    for (let i = 0; i < line.length - 1; i++) {
      const p0 = line[i], p1 = line[i + 1];
      if (skipSeg && skipSeg(p0, p1)) continue;
      const quad: V3[] = [[p0[0], a, p0[1]], [p1[0], a, p1[1]], [p1[0], b, p1[1]], [p0[0], b, p0[1]]];
      const us = [cum[i], cum[i + 1]];
      const L2 = (p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2;
      for (let k = 1; k < 3; k++) {
        for (const q of [quad[0], quad[k], quad[k + 1]]) {
          s.pos.push(q[0], q[1], q[2]);
          const t = L2 > 1e-9 ? ((q[0] - p0[0]) * (p1[0] - p0[0]) + (q[2] - p0[1]) * (p1[1] - p0[1])) / L2 : 0;
          s.uv.push(us[0] + t * (us[1] - us[0]), q[1]);
        }
      }
    }
    const m = sinkMesh(s, mat, name + "-" + tag);
    if (m) g.add(m);
  }
  return g;
}

/** Framed rhythmic vertical walnut timber louver bay mounted flush outside a straight sandstone wall. */
function buildLouverBay(
  p0: P2,
  p1: P2,
  outN: P2,
  yBot: number,
  yTop: number,
  mats: { main: THREE.Material; dark: THREE.Material; back: THREE.Material },
  name: string,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
  const len = Math.hypot(dx, dz);
  if (len < 1.2) return g;
  const tx = dx / len, tz = dz / len;
  const h = yTop - yBot;
  const cx = (p0[0] + p1[0]) / 2, cz = (p0[1] + p1[1]) / 2;
  const yaw = Math.atan2(-tz, tx);

  const bay = new THREE.Group();
  bay.position.set(cx + outN[0] * 0.015, yBot + h / 2, cz + outN[1] * 0.015);
  bay.rotation.y = yaw;
  // Determine which local Z sign matches outN: local +Z in world is (sin(yaw), cos(yaw)) = (-tz, tx)... wait:
  // For rotation.y = yaw: local +X = (cos(yaw), -sin(yaw)) = (tx, tz); local +Z = (sin(yaw), cos(yaw)) = (-tz, tx).
  const lzX = -tz, lzZ = tx;
  const sgn = lzX * outN[0] + lzZ * outN[1] >= 0 ? 1 : -1;

  const DEPTH = 0.16;
  const FRAME_T = 0.075;
  const SLAT_W = 0.07;
  const PITCH = 0.25;

  const addLocalBox = (w: number, bh: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), mat);
    m.position.set(x, y, z * sgn);
    m.raycast = () => {};
    bay.add(m);
  };

  // Dark recessed backing panel (2 cm thick, seated 1.5 cm outside sandstone)
  addLocalBox(len - 0.02, h - 0.02, 0.02, 0, 0, 0.01, mats.back);
  // Crisp perimeter walnut frame (top, bottom, left, right)
  addLocalBox(len, FRAME_T, DEPTH, 0, h / 2 - FRAME_T / 2, DEPTH / 2, mats.dark);
  addLocalBox(len, FRAME_T, DEPTH, 0, -h / 2 + FRAME_T / 2, DEPTH / 2, mats.dark);
  addLocalBox(FRAME_T, h, DEPTH, -len / 2 + FRAME_T / 2, 0, DEPTH / 2, mats.dark);
  addLocalBox(FRAME_T, h, DEPTH, len / 2 - FRAME_T / 2, 0, DEPTH / 2, mats.dark);

  // Rhythmic vertical walnut timber slats
  const innerLen = len - FRAME_T * 2;
  const count = Math.max(2, Math.floor(innerLen / PITCH));
  const step = innerLen / count;
  for (let i = 1; i < count; i++) {
    const lx = -innerLen / 2 + i * step;
    addLocalBox(SLAT_W, h - FRAME_T * 2 + 0.01, DEPTH - 0.01, lx, 0, (DEPTH - 0.01) / 2, mats.main);
  }
  g.add(bay);
  return g;
}

/** Option 3 cantilevered walnut timber canopy over the main front entrance glass doors. */
function buildEntranceCanopy(
  arch: THREE.Object3D,
  mats: { plank: THREE.Material; main: THREE.Material; dark: THREE.Material; glow: THREE.Material },
): THREE.Group {
  const g = new THREE.Group();
  g.name = "option3-entrance-canopy";
  arch.updateWorldMatrix(true, false);
  g.position.copy(arch.position);
  g.rotation.copy(arch.rotation);
  g.scale.copy(arch.scale);

  // Archive-local coordinates: local x = -u, local z = v.
  // Main entrance doors centered at u = 5.575, front wall at v = 6.0, door height = 2.55 m, sign bottom = 2.95 m.
  const U_CENTER = 5.575;
  const W = 6.6;
  const V_WALL = 5.96; // tucked 4 cm into front facade
  const PROJ = 2.15;
  const V_OUT = V_WALL + PROJ;
  const Y0 = 2.58;
  const Y1 = 2.84;
  const H = Y1 - Y0;
  const cx = -U_CENTER;
  const cz = (V_WALL + V_OUT) / 2;

  // Main walnut fascia / body slab
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.06, PROJ), mats.main);
  body.position.set(cx, Y0 + (H - 0.06) / 2, cz);
  body.raycast = () => {};
  g.add(body);

  // Crisp stepped upper walnut fascia lip (matching Option 3 mockup profile)
  const cap = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.07, PROJ + 0.06), mats.dark);
  cap.position.set(cx, Y1 - 0.035, cz + 0.03);
  cap.raycast = () => {};
  g.add(cap);

  // Textured walnut plank soffit underside
  const soffit = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, PROJ - 0.04), mats.plank);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(cx, Y0 - 0.002, cz);
  soffit.raycast = () => {};
  g.add(soffit);

  // 6 warm recessed pinhole downlights (2 rows x 3) under the canopy soffit
  const bezelGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.008, 20);
  const bulbGeo = new THREE.CircleGeometry(0.042, 20);
  for (const du of [-2.15, 0, 2.15]) {
    for (const dv of [0.68, 1.52]) {
      const lx = -(U_CENTER + du);
      const lz = 6.0 + dv;
      const bez = new THREE.Mesh(bezelGeo, mats.dark);
      bez.position.set(lx, Y0 - 0.004, lz);
      bez.raycast = () => {};
      g.add(bez);
      const bulb = new THREE.Mesh(bulbGeo, mats.glow);
      bulb.rotation.x = Math.PI / 2;
      bulb.position.set(lx, Y0 - 0.009, lz);
      bulb.raycast = () => {};
      g.add(bulb);
    }
  }
  return g;
}

// ------------------------------------------------------------------ data
// Hall left wall from past the Ask the Host right cheek to the rotunda jamb.
// Trimmed at start (was [-1.82,-6.02] which poked into the host alcove cheek beside Dick, Kerr Ch. I)
// and trimmed at end (was [-4.407,-57.229] which poked into the rotunda corridor seam).
const LEFT_WALL: P2[] = [[-1.474,-6.42],[-1.139,-6.813],[-0.812,-7.203],[-0.494,-7.588],[-0.18,-7.966],[0.201,-8.28],[0.66,-8.525],[0.969,-8.876],[0.979,-9.434],[0.888,-10.04],[0.949,-10.514],[1.358,-10.736],[2.161,-10.701],[3.226,-10.522],[4.078,-10.5],[4.493,-10.745],[4.898,-10.998],[5.295,-11.257],[5.686,-11.522],[5.855,-11.89],[6.013,-12.256],[6.159,-12.619],[6.293,-12.98],[6.416,-13.338],[6.527,-13.695],[6.626,-14.05],[6.715,-14.404],[6.792,-14.756],[6.859,-15.108],[6.914,-15.459],[6.96,-15.81],[6.995,-16.161],[7.019,-16.513],[7.034,-16.865],[7.039,-17.219],[7.034,-17.574],[7.019,-17.93],[6.995,-18.289],[6.961,-18.649],[6.918,-19.012],[6.866,-19.378],[6.805,-19.746],[6.736,-20.117],[6.658,-20.491],[6.571,-20.867],[6.477,-21.246],[6.375,-21.628],[6.266,-22.013],[6.15,-22.4],[6.027,-22.79],[5.898,-23.183],[5.763,-23.578],[5.622,-23.976],[5.476,-24.376],[5.326,-24.779],[5.171,-25.184],[5.013,-25.591],[4.851,-26],[4.687,-26.411],[4.485,-26.811],[4.17,-27.166],[3.752,-27.482],[3.254,-27.766],[2.704,-28.033],[2.136,-28.295],[1.586,-28.569],[1.088,-28.868],[0.669,-29.205],[0.354,-29.587],[0.155,-30.018],[0.075,-30.498],[0.108,-31.021],[0.236,-31.579],[0.434,-32.159],[0.67,-32.747],[0.909,-33.331],[1.116,-33.898],[1.259,-34.437],[1.312,-34.941],[1.255,-35.406],[1.122,-35.845],[0.99,-36.284],[0.862,-36.723],[0.738,-37.162],[0.618,-37.601],[0.502,-38.04],[0.389,-38.478],[0.281,-38.916],[0.176,-39.353],[0.074,-39.789],[-0.024,-40.225],[-0.119,-40.659],[-0.211,-41.093],[-0.3,-41.525],[-0.387,-41.956],[-0.471,-42.386],[-0.554,-42.814],[-0.634,-43.241],[-0.714,-43.667],[-0.792,-44.09],[-0.869,-44.513],[-0.946,-44.933],[-1.022,-45.352],[-1.098,-45.77],[-1.175,-46.185],[-1.253,-46.599],[-1.331,-47.012],[-1.411,-47.422],[-1.492,-47.831],[-1.575,-48.239],[-1.66,-48.645],[-1.747,-49.05],[-1.837,-49.453],[-1.93,-49.855],[-2.026,-50.256],[-2.125,-50.656],[-2.228,-51.055],[-2.335,-51.453],[-2.445,-51.85],[-2.56,-52.247],[-2.679,-52.643],[-2.803,-53.039],[-2.931,-53.434],[-3.064,-53.829],[-3.201,-54.225],[-3.344,-54.62],[-3.492,-55.016],[-3.644,-55.412],[-3.802,-55.808],[-3.965,-56.205],[-4.133,-56.602]];


// ------------------------------------------------------------------ Option B2 front
/**
 * Option B2 front exterior (Billy t881u): upper dark-bronze clerestory ribbon on the
 * left and right front wings, thick walnut portal piers flanking the entrance doors,
 * raised sandstone parapet fascia with brushed-bronze "GOALKEEPER HALL OF FAME"
 * lettering, sandstone plinth sill caps, and the field-side return-wall bay of vertical
 * walnut fins bridging the sandstone corner to the curved glass curtain wall.
 * Everything is built in the archive-local frame (local x = -u, local z = v) and stays
 * outside the exterior wall faces.
 */
function bronzeLetterTexture(): THREE.CanvasTexture {
  const W = 2048, H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);
  const text = "GOALKEEPER HALL OF FAME";
  let px = 170;
  const font = (p: number) => `600 ${p}px "Montserrat", "Helvetica Neue", Arial, sans-serif`;
  ctx.font = font(px);
  const spacing = 14;
  const widthOf = () => {
    let w = 0;
    for (const ch of text) w += ctx.measureText(ch).width + spacing;
    return w - spacing;
  };
  while (widthOf() > W - 120 && px > 60) {
    px -= 4;
    ctx.font = font(px);
  }
  const total = widthOf();
  let x = (W - total) / 2;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  // Brushed-bronze face with a subtle vertical sheen and a dark drop shadow for crisp contrast.
  const grad = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.8);
  grad.addColorStop(0, "#8d6a3c");
  grad.addColorStop(0.45, "#6b4e2a");
  grad.addColorStop(0.55, "#5a4022");
  grad.addColorStop(1, "#7a5a32");
  for (const ch of text) {
    ctx.fillStyle = "rgba(60,42,24,0.45)";
    ctx.fillText(ch, x + 5, H / 2 + 6);
    ctx.fillStyle = grad;
    ctx.fillText(ch, x, H / 2);
    x += ctx.measureText(ch).width + spacing;
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function buildOptionB2Front(
  arch: THREE.Object3D,
  scene: THREE.Scene,
  mats: {
    stone: THREE.Material;
    walnutMain: THREE.Material;
    walnutDark: THREE.Material;
  },
): THREE.Group {
  const g = new THREE.Group();
  g.name = "option-b2-front";
  arch.updateWorldMatrix(true, false);
  g.position.copy(arch.position);
  g.rotation.copy(arch.rotation);
  g.scale.copy(arch.scale);

  const bronzeMat = new THREE.MeshBasicMaterial({ color: 0x3b332c });
  const bronzeDarkMat = new THREE.MeshBasicMaterial({ color: 0x2a2521 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x4a4f4c, side: THREE.DoubleSide });
  const backingMat = new THREE.MeshBasicMaterial({ color: 0x2e2822, side: THREE.DoubleSide });
  const sillMat = new THREE.MeshBasicMaterial({ color: SANDSTONE });
  const letterMat = new THREE.MeshBasicMaterial({ map: bronzeLetterTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const sealMat = new THREE.MeshBasicMaterial({ color: 0x2c2825 });

  const box = (u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, mat: THREE.Material, name: string) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(v1 - v0)), mat);
    m.position.set(-(u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
    m.name = name;
    m.raycast = () => {};
    g.add(m);
    return m;
  };

  // Lobby front wall exterior face v = 6.0. Door frame opening u = 3.675..7.475.
  const VF = 6.0;
  const U_MIN = -3.25;
  const U_MAX = 14.4;
  const DOOR_R = 3.675; // low-u jamb (screen right)
  const DOOR_L = 7.475; // high-u jamb (screen left)
  const PIER_W = 0.44;
  const PIER_GAP = 0.03;
  const pierR0 = DOOR_R - PIER_GAP - PIER_W, pierR1 = DOOR_R - PIER_GAP;
  const pierL0 = DOOR_L + PIER_GAP, pierL1 = DOOR_L + PIER_GAP + PIER_W;

  // --- Plinth sill caps: thin light sandstone cap on the old 0.66 m russet brick plinth.
  // Option 2 (Billy t909u) drops them so the matte dark-bronze base meets the smooth limestone cleanly.
  const PLINTH_CAPS = false;
  if (PLINTH_CAPS) {
  const CAP0 = 0.662, CAP1 = 0.706;
  box(U_MIN - 0.004, pierR0, CAP0, CAP1, VF + 0.004, VF + 0.034, sillMat, "b2-plinth-cap-front-right");
  box(pierL1, U_MAX + 0.004, CAP0, CAP1, VF + 0.004, VF + 0.034, sillMat, "b2-plinth-cap-front-left");
  box(pierR1, DOOR_R - 0.004, CAP0, CAP1, VF + 0.004, VF + 0.034, sillMat, "b2-plinth-cap-front-right-jamb");
  box(DOOR_L + 0.004, pierL0, CAP0, CAP1, VF + 0.004, VF + 0.034, sillMat, "b2-plinth-cap-front-left-jamb");
  // Return wall (v ~ 0.048 face) sill cap, outside the lobby corner.
  box(-5.35, -3.256, CAP0, CAP1, 0.052, 0.082, sillMat, "b2-plinth-cap-return");
  }

  // --- Upper clerestory ribbon (dark-bronze frame, recessed tinted glass, warm dark backing).
  const CY0 = 2.76, CY1 = 3.46;
  const clerestory = (u0: number, u1: number, name: string) => {
    const grp = new THREE.Group();
    grp.name = name;
    g.add(grp);
    const add = (a0: number, a1: number, y0: number, y1: number, v0: number, v1: number, mat: THREE.Material, nm: string) => {
      const m = box(a0, a1, y0, y1, v0, v1, mat, nm);
      grp.add(m);
      return m;
    };
    const FR = 0.07;
    // Backing just proud of the sandstone, glass in front of it, frame around.
    add(u0, u1, CY0, CY1, VF + 0.004, VF + 0.010, backingMat, name + "-backing");
    add(u0 + FR, u1 - FR, CY0 + FR, CY1 - FR, VF + 0.016, VF + 0.024, glassMat, name + "-glass");
    add(u0, u1, CY1 - FR, CY1, VF + 0.014, VF + 0.06, bronzeMat, name + "-head");
    add(u0, u1, CY0, CY0 + FR, VF + 0.014, VF + 0.06, bronzeMat, name + "-sill");
    add(u0, u0 + FR, CY0 + FR, CY1 - FR, VF + 0.014, VF + 0.06, bronzeMat, name + "-jamb-a");
    add(u1 - FR, u1, CY0 + FR, CY1 - FR, VF + 0.014, VF + 0.06, bronzeMat, name + "-jamb-b");
    const inner0 = u0 + FR, inner1 = u1 - FR;
    const len = inner1 - inner0;
    const bays = Math.max(2, Math.round(len / 1.15));
    for (let i = 1; i < bays; i++) {
      const c = inner0 + (len * i) / bays;
      add(c - 0.025, c + 0.025, CY0 + FR - 0.004, CY1 - FR + 0.004, VF + 0.024, VF + 0.056, bronzeDarkMat, `${name}-mullion-${i}`);
    }
    grp.userData.bays = bays;
    return bays;
  };
  const baysL = clerestory(pierL1 + 0.06, U_MAX - 0.06, "b2-clerestory-left");
  const baysR = clerestory(U_MIN + 0.06, pierR0 - 0.06, "b2-clerestory-right");
  g.userData.clerestoryBays = { left: baysL, right: baysR };

  // --- Thick walnut portal piers flanking the entrance frame (outside u = 3.675..7.475).
  const PIER_TOP = 2.575;
  box(pierR0, pierR1, -0.02, PIER_TOP, VF + 0.004, VF + 0.40, mats.walnutMain, "b2-portal-pier-right");
  box(pierL0, pierL1, -0.02, PIER_TOP, VF + 0.004, VF + 0.40, mats.walnutMain, "b2-portal-pier-left");
  // Slim darker walnut reveal on the outer face edge of each pier.
  box(pierR0, pierR0 + 0.05, -0.02, PIER_TOP, VF + 0.40, VF + 0.412, mats.walnutDark, "b2-portal-pier-right-edge");
  box(pierL1 - 0.05, pierL1, -0.02, PIER_TOP, VF + 0.40, VF + 0.412, mats.walnutDark, "b2-portal-pier-left-edge");

  // --- Raised sandstone parapet fascia band above the canopy, carrying the lettering.
  const BU0 = pierR0 - 0.10, BU1 = pierL1 + 0.10;
  const BY0 = 3.00, BY1 = 4.34;
  // Front roof frieze projects to v = 6.08; seat the band just in front of it.
  box(BU0, BU1, BY0, BY1, VF + 0.086, VF + 0.20, mats.stone, "b2-raised-parapet-fascia");
  box(BU0 - 0.03, BU1 + 0.03, BY1, BY1 + 0.06, VF + 0.084, VF + 0.23, sillMat, "b2-raised-parapet-coping");
  {
    const lw = BU1 - BU0 - 0.5;
    const lh = lw * (256 / 2048);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), letterMat);
    sign.position.set(-(BU0 + BU1) / 2, 3.66, VF + 0.206);
    sign.name = "b2-bronze-lettering";
    sign.raycast = () => {};
    g.add(sign);
  }
  // Replace the old plaque sign with the B2 bronze lettering.
  const old = scene.getObjectByName("exterior-goalkeeper-hall-of-fame-sign");
  if (old) old.visible = false;

  // --- Field-side return wall: framed bay of vertical walnut fins between the lobby
  // corner (u = -3.25) and the curved glass curtain wall (u = -5.35), on the outdoor face.
  {
    const fins = new THREE.Group();
    fins.name = "b2-return-walnut-fin-bay";
    // Option 2 (Billy t909u): return-wall walnut fin bay omitted for a coherent smooth limestone wall.
    if (RETURN_FINS) g.add(fins);
    const RV = 0.052; // just outside the return cladding face (v = 0.048)
    const fu0 = -5.30, fu1 = -3.31;
    const fy0 = 0.712, fy1 = 3.64;
    const add = (a0: number, a1: number, y0: number, y1: number, v0: number, v1: number, mat: THREE.Material, nm: string) => {
      const m = box(a0, a1, y0, y1, v0, v1, mat, nm);
      fins.add(m);
    };
    add(fu0, fu1, fy0, fy1, RV, RV + 0.012, mats.walnutDark, "b2-fin-bay-backing");
    const FT = 0.08;
    add(fu0, fu1, fy1 - FT, fy1, RV + 0.016, RV + 0.17, mats.walnutDark, "b2-fin-bay-head");
    add(fu0, fu1, fy0, fy0 + FT, RV + 0.016, RV + 0.17, mats.walnutDark, "b2-fin-bay-sill");
    add(fu0, fu0 + FT, fy0 + FT, fy1 - FT, RV + 0.016, RV + 0.17, mats.walnutDark, "b2-fin-bay-jamb-glass");
    add(fu1 - FT, fu1, fy0 + FT, fy1 - FT, RV + 0.016, RV + 0.17, mats.walnutDark, "b2-fin-bay-jamb-corner");
    const i0 = fu0 + FT, i1 = fu1 - FT;
    const n = 9;
    for (let i = 1; i <= n; i++) {
      const c = i0 + ((i1 - i0) * i) / (n + 1);
      add(c - 0.035, c + 0.035, fy0 + FT - 0.004, fy1 - FT + 0.004, RV + 0.016, RV + 0.15, mats.walnutMain, `b2-return-fin-${i}`);
    }
    fins.userData.finCount = n;
  }

  // --- Interior entrance seal (Billy t887u): close the reveal between the lobby-side
  // surround and the door frame so no daylight or exterior brick shows at the jambs/head.
  {
    const seal = new THREE.Group();
    seal.name = "b2-interior-entrance-seal";
    g.add(seal);
    const add = (a0: number, a1: number, y0: number, y1: number, v0: number, v1: number, mat: THREE.Material, nm: string) => {
      const m = box(a0, a1, y0, y1, v0, v1, mat, nm);
      seal.add(m);
    };
    // Reveal depth: lobby-side interior olive face v = 5.74 (olive lining 5.74..5.76),
    // surround back 5.752, bronze door frame front 5.815. Start 4 mm in front of the olive
    // face (still 37 mm behind the sliding leaves, which end at v 5.699) and end 3 mm
    // inside the frame so no sliver of the reveal stays open.
    const v0 = 5.736, v1 = 5.818;
    add(DOOR_R - 0.002, DOOR_R + 0.078, 0.0, 2.55, v0, v1, sealMat, "b2-seal-jamb-right");
    add(DOOR_L - 0.078, DOOR_L + 0.002, 0.0, 2.55, v0, v1, sealMat, "b2-seal-jamb-left");
    // Head runs up to 2.554, 4 mm into the olive header lining that starts at y = 2.55.
    add(DOOR_R - 0.002, DOOR_L + 0.002, 2.47, 2.554, v0, v1, sealMat, "b2-seal-head");
    // Olive returns on the lobby face beside the surround, hiding any sliver at the wall opening.
  }
  return g;
}

// ------------------------------------------------------------------ main
export function applyExteriorOption2(scene: THREE.Scene): void {
  scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) meshes.push(m);
  });
  const byName = (n: string) => meshes.find((m) => m.name === n);

  const brick = brickTexture();
  brick.repeat.set(1 / BRICK_TILE_W, 1 / BRICK_TILE_H);
  const stone = sandstoneTexture();
  stone.repeat.set(1 / STONE_TILE_W, 1 / STONE_TILE_H);
  const plank = walnutPlankTexture();
  plank.repeat.set(2, 2);

  // Option 2 calm exterior (Billy t909u): matte dark-bronze base band (same 0x3b332c as the
  // Option 3 fascia, clerestory mullions and rotunda crown) + smooth warm cream limestone,
  // with no brick courses and no ashlar block seams.
  const brickMat = new THREE.MeshBasicMaterial({ color: BRONZE_BASE, side: THREE.DoubleSide });
  const stoneMat = new THREE.MeshBasicMaterial({ color: LIMESTONE, side: THREE.DoubleSide });
  void brick;
  void stone;
  const sandSolidMat = new THREE.MeshBasicMaterial({ color: SANDSTONE, side: THREE.DoubleSide });
  const walnutMainMat = new THREE.MeshBasicMaterial({ color: WALNUT_MAIN });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: WALNUT_DARK });
  const walnutBackMat = new THREE.MeshBasicMaterial({ color: WALNUT_BACK });
  const walnutPlankMat = new THREE.MeshBasicMaterial({ map: plank, side: THREE.DoubleSide });
  const downlightMat = new THREE.MeshBasicMaterial({ color: DOWNLIGHT_GLOW, side: THREE.DoubleSide });
  const wingMats = { brick: brickMat, stone: stoneMat };
  const louverMats = { main: walnutMainMat, dark: walnutDarkMat, back: walnutBackMat };

  const arch = scene.getObjectByName("american-goalkeeping-archive");
  const invArch = arch ? arch.matrixWorld.clone().invert() : null;
  const insideArchive = (wx: number, wz: number): boolean => {
    if (!invArch) return false;
    const loc = new THREE.Vector3(wx, 0, wz).applyMatrix4(invArch);
    return archivePointInPoly(-loc.x, loc.z, ARCHIVE_OUTER_POLY);
  };

  const moments = byName("moments-wall-exterior-cladding");
  const rotunda = byName("rotunda-exterior-cladding");

  // 1. Map cove exterior cladding
  {
    const line: P2[] = [[4.19, -43.525], [4.19, -43.56], [8.683, -47.537], [11.858, -43.873], [11.9, -44.16]];
    scene.add(wingStrips(line, wingMats, "cove-exterior-cladding"));
  }

  // 2. Seam closers at the rotunda junctions + 3. Left wall cladding (clipped out of Archive footprint!)
  if (rotunda) {
    const ends = verticalEnds(rotunda);
    const near = (p: P2) => ends.reduce((b, e) => (Math.hypot(e[0] - p[0], e[1] - p[1]) < Math.hypot(b[0] - p[0], b[1] - p[1]) ? e : b), ends[0]);
    if (moments && ends.length) {
      const r = near([0.2, -58.9]);
      scene.add(wingStrips([[0.25, -58.545], [0.21, -58.945], r], wingMats, "rotunda-junction-seam-closer-right"));
    }
    if (ends.length) {
      const r = near([-4.41, -56.9]);
      const lw = offsetPolyline(LEFT_WALL, [-20, -40], 0.05);
      scene.add(wingStrips([[-4.179, -56.582], [-4.191, -56.634], [-4.441, -56.934], r], wingMats, "rotunda-junction-seam-closer-left"));
      // 3. Left wall cladding — skip any segment whose midpoint falls inside the Archive footprint (t870u)
      scene.add(
        wingStrips(lw, wingMats, "left-wall-exterior-cladding", Y_BOT, Y_TOP, (p0, p1) => {
          const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
          return insideArchive(mx, mz) || insideArchive(p0[0], p0[1]) || insideArchive(p1[0], p1[1]);
        }),
      );
    }
  }

  // 3b. Ask the Host alcove outdoor corner (host-alcove-drum-cheek + host-alcove-back):
  // Clad ONLY the outdoor courtyard-facing planes with the continuous 0.66 m dark-bronze plinth
  // + cream limestone (offset +16 mm outward so zero z-fighting with the indoor plaster/footing,
  // and zero bleed into the indoor Ask the Host alcove).
  {
    const backFoot = byName("host-alcove-back-footing");
    const drumFoot = byName("host-alcove-drum-cheek-footing");
    if (backFoot && drumFoot && backFoot.parent && backFoot.parent === drumFoot.parent) {
      const root = backFoot.parent;
      root.updateWorldMatrix(true, true);
      const rootInv = root.matrixWorld.clone().invert();
      const localBox = (m: THREE.Mesh) => {
        const box = new THREE.Box3();
        const pos = m.geometry.getAttribute("position");
        const v = new THREE.Vector3();
        const toRoot = m.matrixWorld.clone().premultiply(rootInv);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(toRoot);
          box.expandByPoint(v);
        }
        return box;
      };
      const bBox = localBox(backFoot);
      const dBox = localBox(drumFoot);
      const OUT = 0.016;
      // Outdoor face of drum cheek is +x (away from alcove); outdoor face of back wall is -z.
      const cheekOutX = dBox.max.x + OUT;
      const cheekFrontZ = dBox.max.z;
      const backOutZ = bBox.min.z - OUT;
      const backShopX = bBox.min.x - 0.12;
      const toW = (lx: number, lz: number): P2 => {
        const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(root.matrixWorld);
        return [p.x, p.z];
      };
      const line: P2[] = [
        toW(cheekOutX, cheekFrontZ + 0.55),
        toW(cheekOutX, backOutZ),
        toW(backShopX, backOutZ),
      ];
      scene.add(wingStrips(line, wingMats, "host-alcove-exterior-cladding", Y_BOT, 3.74));
    }
  }

  // 3c. Back alcove corner: the left-wall exterior cladding stops ~0.40 m short of the
  // Ask the Host drum-cheek cladding, leaving the hall's white outer wall and its tan
  // baseboard exposed as a vertical sliver in the courtyard corner. Carry the left-wall
  // cladding on (same plane, same plinth/limestone heights) until it meets the drum-cheek
  // cladding, plus 3 cm so the corner closes inside the cheek wall thickness without
  // reaching the alcove's interior face.
  {
    const lwMesh = scene.getObjectByName("left-wall-exterior-cladding-sandstone") as THREE.Mesh | undefined;
    const cheekMesh = scene.getObjectByName("host-alcove-exterior-cladding-sandstone") as THREE.Mesh | undefined;
    if (lwMesh && cheekMesh) {
      const xzPoints = (m: THREE.Mesh): P2[] => {
        m.updateWorldMatrix(true, false);
        const pos = m.geometry.getAttribute("position");
        const v = new THREE.Vector3();
        const out: P2[] = [];
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          if (!out.some((q) => Math.hypot(q[0] - v.x, q[1] - v.z) < 1e-4)) out.push([v.x, v.z]);
        }
        return out;
      };
      const lwPts = xzPoints(lwMesh);
      const ckPts = xzPoints(cheekMesh);
      if (lwPts.length >= 2 && ckPts.length >= 3) {
        // Cheek cladding corner = the cheek point where two cladding directions meet.
        let corner = ckPts[0];
        let bestScore = -1;
        for (const c of ckPts) {
          const others = ckPts.filter((q) => q !== c).sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]));
          const a = others[0], b = others[1];
          const d1 = [a[0] - c[0], a[1] - c[1]], d2 = [b[0] - c[0], b[1] - c[1]];
          const l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1;
          const score = 1 - Math.abs((d1[0] * d2[0] + d1[1] * d2[1]) / (l1 * l2));
          if (score > bestScore) { bestScore = score; corner = c; }
        }
        // Left-wall cladding end nearest that corner, and its preceding point.
        const end = lwPts.reduce((b, q) => (Math.hypot(q[0] - corner[0], q[1] - corner[1]) < Math.hypot(b[0] - corner[0], b[1] - corner[1]) ? q : b), lwPts[0]);
        const prev = lwPts.filter((q) => q !== end).reduce((b, q) => (Math.hypot(q[0] - end[0], q[1] - end[1]) < Math.hypot(b[0] - end[0], b[1] - end[1]) ? q : b), lwPts.filter((q) => q !== end)[0]);
        const dir: P2 = [end[0] - prev[0], end[1] - prev[1]];
        const dl = Math.hypot(dir[0], dir[1]) || 1;
        dir[0] /= dl; dir[1] /= dl;
        // Intersect the continued left-wall line with the cheek cladding segment that starts at the corner.
        let hit: P2 | null = null;
        let hitT = Infinity;
        for (const q of ckPts) {
          if (q === corner) continue;
          const seg: P2 = [q[0] - corner[0], q[1] - corner[1]];
          const den = dir[0] * seg[1] - dir[1] * seg[0];
          if (Math.abs(den) < 1e-6) continue;
          const wx = corner[0] - end[0], wz = corner[1] - end[1];
          const t = (wx * seg[1] - wz * seg[0]) / den;
          const sN = (wx * dir[1] - wz * dir[0]) / den;
          if (t > 0.01 && t < 1.5 && sN >= -0.01 && sN <= 1.01 && t < hitT) {
            hitT = t;
            hit = [end[0] + dir[0] * t, end[1] + dir[1] * t];
          }
        }
        if (hit) {
          // The drum-cheek cladding runs on past the hall's left wall to u = 4.056 and shows
          // inside the Foundations gallery (dark plinth + limestone on the inside of the end
          // pier). Cut only that west end back to where it meets the left-wall cladding.
          {
            const archObj = scene.getObjectByName("american-goalkeeping-archive");
            const cheekGroup = scene.getObjectByName("host-alcove-exterior-cladding");
            if (archObj && cheekGroup) {
              archObj.updateWorldMatrix(true, false);
              const invArch = archObj.matrixWorld.clone().invert();
              cheekGroup.traverse((o) => {
                const m = o as THREE.Mesh;
                if (!m.isMesh) return;
                m.updateWorldMatrix(true, false);
                const invM = m.matrixWorld.clone().invert();
                const pos = m.geometry.getAttribute("position") as THREE.BufferAttribute;
                const v = new THREE.Vector3();
                for (let i = 0; i < pos.count; i++) {
                  v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
                  const a = v.clone().applyMatrix4(invArch);
                  const u = -a.x;
                  if (Math.abs(u - 4.056) < 0.02 && Math.abs(a.z + 11.487) < 0.02) {
                    v.x = hit![0];
                    v.z = hit![1];
                    v.applyMatrix4(invM);
                    pos.setXYZ(i, v.x, v.y, v.z);
                  }
                }
                pos.needsUpdate = true;
                m.geometry.computeBoundingSphere();
                m.geometry.computeBoundingBox();
              });
            }
          }
          const OVERLAP = 0.03;
          const far: P2 = [hit[0] + dir[0] * OVERLAP, hit[1] + dir[1] * OVERLAP];
          scene.add(wingStrips([end, far], wingMats, "left-wall-alcove-corner-cladding", Y_BOT, Y_TOP));
        }
      }
    }
  }

  // 4. Return strip beside the curved glass wall near Research Library
  {
    const wall: P2[] = [[9.041, -28.335], [9.1, -28.19], [9.27, -27.76]];
    const line = offsetPolyline(wall, [15, -28], 0.045);
    // GKH-288: 0.22 left the strip end (9.00, -28.56) ~0.19 m short of the Research Library
    // exterior wall end (9.115, -28.706); carry it on to meet that wall line.
    extendEnd(line, true, 0.62);
    extendEnd(line, false, 0.012);
    scene.add(wingStrips(line, wingMats, "return-strip-cladding"));
  }

  // 4b. Front entrance return wall beside the curved glass curtain wall (u = -5.35..-3.25 at v = 0, t846u):
  // Covers the double-sided interior plaster & exposed tan wooden baseboard outdoors with Option 3 sandstone + russet brick plinth!
  if (arch) {
    arch.updateWorldMatrix(true, false);
    const toW = (u: number, v: number): P2 => {
      const p = new THREE.Vector3(-u, 0, v).applyMatrix4(arch.matrixWorld);
      return [p.x, p.z];
    };
    // Keep this strip on the OUTDOOR face (v > 0) and stop it at the lobby's exterior
    // corner (u = -3.25) so it cannot poke through the Women's Hall / lobby interior wall
    // just left of the lobby doorway (Billy t886u).
    const retLine: P2[] = [toW(-5.36, 0.048), toW(-3.25, 0.048)];
    scene.add(wingStrips(retLine, wingMats, "entrance-return-wall-cladding"));
  }

  // 5. Apply Option 3 finishes to all existing exterior wall meshes
  applyFinishes(scene, meshes, { brickMat, stoneMat, sandSolidMat });

  // Billy t886u: the Central Lobby's field-side wall (u = -3.25..-3.00) starts exactly on the
  // Women's Hall entrance-wall plane v = 0, so its exterior-finished end cap (russet brick plinth +
  // sandstone ashlar) is coplanar with the cream interior entrance wall and shows as a vertical
  // brick/sandstone strip inside the Women's Hall beside the lobby doorway. Drop every triangle of
  // that end cap (all three vertices on v = 0 within the side-wall thickness).
  if (arch) {
    arch.updateWorldMatrix(true, false);
    const invA = arch.matrixWorld.clone().invert();
    const caps: THREE.Mesh[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && /^exterior-wall-opt2-(top|plinth|sandstone)$/.test(m.name)) caps.push(m);
    });
    for (const m of caps) {
      m.updateWorldMatrix(true, false);
      const g = m.geometry as THREE.BufferGeometry;
      const pos = g.attributes.position;
      const idx = g.index;
      const toL = m.matrixWorld.clone().premultiply(invA);
      const loc = (vi: number): [number, number] => {
        const q = new THREE.Vector3().fromBufferAttribute(pos, vi).applyMatrix4(toL);
        return [-q.x, q.z];
      };
      const vid = (i: number) => (idx ? idx.getX(i) : i);
      const all: [number, number][] = [];
      for (let i = 0; i < pos.count; i++) all.push(loc(i));
      const uMin = Math.min(...all.map((q) => q[0])), uMax = Math.max(...all.map((q) => q[0]));
      const vMin = Math.min(...all.map((q) => q[1])), vMax = Math.max(...all.map((q) => q[1]));
      if (uMin < -3.3 || uMax > -2.95 || vMin < -0.02 || vMax < 5.5) continue;
      const n = Math.floor((idx ? idx.count : pos.count) / 3);
      const keep: number[] = [];
      let removed = 0;
      for (let t = 0; t < n; t++) {
        const ids = [vid(t * 3), vid(t * 3 + 1), vid(t * 3 + 2)];
        if (ids.every((vi) => Math.abs(loc(vi)[1]) < 0.012)) {
          removed++;
          continue;
        }
        keep.push(...ids);
      }
      if (removed) g.setIndex(keep);
    }
  }

  // 6. Option 3 cantilevered walnut entrance canopy over the main front entrance doors
  if (arch) {
    scene.add(buildEntranceCanopy(arch, { plank: walnutPlankMat, main: walnutMainMat, dark: walnutDarkMat, glow: downlightMat }));
    scene.add(buildOptionB2Front(arch, scene, { stone: stoneMat, walnutMain: walnutMainMat, walnutDark: walnutDarkMat }));

    // 7. Option 3 vertical walnut timber side louvers on straight solid exterior wing walls
    const toW = (u: number, v: number): P2 => {
      const p = new THREE.Vector3(-u, 0, v).applyMatrix4(arch.matrixWorld);
      return [p.x, p.z];
    };
    const dirW = (du: number, dv: number): P2 => {
      const a = toW(0, 0), b = toW(du, dv);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
    const louvers = new THREE.Group();
    louvers.name = "option3-timber-louvers";
    // Lobby right exterior side wall (u = -3.25, v = 1.1..4.9, outward normal = -u)
    louvers.add(buildLouverBay(toW(-3.25, 1.1), toW(-3.25, 4.9), dirW(-1, 0), 0.72, 2.94, louverMats, "louver-lobby-right"));
    // Lobby left exterior side wall (u = 14.40, v = 1.1..4.9, outward normal = +u)
    louvers.add(buildLouverBay(toW(14.4, 4.9), toW(14.4, 1.1), dirW(1, 0), 0.72, 2.94, louverMats, "louver-lobby-left"));

    // Archive outer straight perimeter walls (derived dynamically from ARCHIVE_OUTER_POLY so it adapts to GKH-221!)
    {
      const P = ARCHIVE_OUTER_POLY;
      const n = P.length;
      let area = 0;
      for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
      const poly = area < 0 ? [...P].reverse() : [...P];
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        const du = b[0] - a[0], dv = b[1] - a[1];
        const len = Math.hypot(du, dv);
        // Only place louvers on long axis-aligned outer walls (never on the diagonal chamfer facing Women's Hall)
        if (len < 12 || (Math.abs(du) > 1 && Math.abs(dv) > 1)) continue;
        // Skip the lobby-side portal edge (v = -2) on the portal section; place louvers on the long outer walls
        // Outward normal of CCW polygon in (u, v) is (+dv/len, -du/len)
        const outN = dirW(dv / len, -du / len);
        // Place 2 clean architectural louver bays along each long straight outer wall
        const isLobbyEdge = Math.abs(a[1] + 2) < 0.2 && Math.abs(b[1] + 2) < 0.2;
        const tStart = isLobbyEdge ? 0.34 : 0.16;
        const tEnd = isLobbyEdge ? 0.86 : 0.84;
        const span = tEnd - tStart;
        const bays = len > 24 ? 3 : 2;
        const gap = 0.06;
        const bayT = (span - gap * (bays - 1)) / bays;
        for (let k = 0; k < bays; k++) {
          const f0 = tStart + k * (bayT + gap);
          const f1 = f0 + bayT;
          const p0 = toW(a[0] + du * f0, a[1] + dv * f0);
          const p1 = toW(a[0] + du * f1, a[1] + dv * f1);
          louvers.add(buildLouverBay(p0, p1, outN, 0.72, 2.94, louverMats, `louver-archive-e${i}-b${k}`));
        }
      }
    }

    // Gift Shop exterior back wall louver bay (derived from the gift-shop-exterior-back mesh)
    const shopBack = scene.getObjectByName("gift-shop-exterior-back-opt2-sandstone") as THREE.Mesh | undefined;
    if (shopBack) {
      const bb = new THREE.Box3().setFromObject(shopBack);
      // Shop back wall runs diagonally between (-11.9, 0.5) and (-6.94, -5.38), facing outward (-x, -z)
      const pA: P2 = [bb.min.x, bb.max.z];
      const pB: P2 = [bb.max.x, bb.min.z];
      const dx = pB[0] - pA[0], dz = pB[1] - pA[1], l = Math.hypot(dx, dz) || 1;
      let nx = -dz / l, nz = dx / l;
      if (nx > 0) { nx = -nx; nz = -nz; } // outward is -x (away from foyer)
      const f0 = 0.18, f1 = 0.82;
      louvers.add(buildLouverBay([pA[0] + dx * f0, pA[1] + dz * f0], [pA[0] + dx * f1, pA[1] + dz * f1], [nx, nz], 0.72, 2.94, louverMats, "louver-gift-shop-back"));
    }

    // Option 2 calm exterior (Billy t909u): the Option 3 vertical walnut louver bays are not
    // added, so the smooth cream limestone reads continuously around the whole building.
    louvers.userData.omittedForOption2 = true;
  }

  // GKH-307: Lobby back-left exterior corner. Between the Archive portal's left side wall
  // (outer face u = 13.201, ending at v = 0) and the Lobby left side wall (u 14.151..14.401,
  // starting at v = 0) the Lobby back wall's outdoor face (v = 0) had no Option 2 cladding, so
  // the sage interior back lining (#5a5d45, v = 0.02) showed through from outside as a vertical
  // strip. Close u 13.201..14.151 on v = 0 with the matching dark-bronze plinth and cream
  // sandstone, seated y -0.05..3.68 like the neighbouring exterior-wall-opt2-* panels. The panel
  // runs 20 mm inward (v 0..0.02) up to the lining face and overlaps 4 mm into each neighbour so
  // the joints stay closed.
  if (arch) {
    const panel = (u0: number, u1: number, y0: number, y1: number, mat: THREE.Material, name: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, y1 - y0, 0.02), mat);
      m.position.set(-(u0 + u1) / 2, (y0 + y1) / 2, 0.01);
      m.name = name;
      arch.add(m);
    };
    // GKH-327: the Archive doorway now opens to u 14.05, so this outdoor panel starts at the new
    // high-u vestibule wall's outer face (14.05) instead of the old portal wall (13.197); otherwise
    // its plinth and sandstone stood inside the widened doorway.
    panel(14.046, 14.155, Y_BOT, PLINTH_TOP, brickMat, "exterior-wall-opt2-plinth");
    panel(14.046, 14.155, PLINTH_TOP, 3.68, stoneMat, "exterior-wall-opt2-sandstone");
  }
}

function verticalEnds(mesh: THREE.Mesh): P2[] {
  const tris = worldTriangles(mesh);
  const cnt = new Map<string, { p: P2; n: number }>();
  for (const t of tris) {
    for (let e = 0; e < 3; e++) {
      const a = t[e], b = t[(e + 1) % 3];
      if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 1e-3 && Math.abs(a[1] - b[1]) > 0.5) {
        const k = a[0].toFixed(3) + "," + a[2].toFixed(3);
        const c = cnt.get(k) ?? { p: [a[0], a[2]] as P2, n: 0 };
        c.n++;
        cnt.set(k, c);
      }
    }
  }
  const ends: P2[] = [];
  for (const c of cnt.values()) if (c.n === 1) ends.push(c.p);
  return ends;
}

type FinMats = { brickMat: THREE.Material; stoneMat: THREE.Material; sandSolidMat: THREE.Material };

function hexOf(m: THREE.Material): string {
  const c = (m as THREE.MeshBasicMaterial).color;
  return c ? c.getHexString() : "";
}
function pathOf(o: THREE.Object3D): string {
  const p: string[] = [];
  let q: THREE.Object3D | null = o;
  while (q) { if (q.name) p.push(q.name); q = q.parent; }
  return p.join("<");
}

function applyFinishes(scene: THREE.Scene, meshes: THREE.Mesh[], M: FinMats) {
  type Kind = "wing" | "front" | "rotunda" | "shop-side";
  const jobs: { mesh: THREE.Mesh; kind: Kind }[] = [];
  for (const m of meshes) {
    const mat = m.material as THREE.Material;
    if (Array.isArray(m.material)) continue;
    const hex = hexOf(mat);
    const path = pathOf(m);
    if (m.name === "moments-wall-exterior-cladding") jobs.push({ mesh: m, kind: "wing" });
    else if (m.name === "rotunda-exterior-cladding") jobs.push({ mesh: m, kind: "rotunda" });
    else if (m.name === "gift-shop-exterior-back" && hex === "dccfb8") jobs.push({ mesh: m, kind: "wing" });
    else if (m.name === "gift-shop-exterior-side" && hex === "dccfb8") jobs.push({ mesh: m, kind: "shop-side" });
    else if ((hex === "dccfb8" || hex === "e2d6bf") && /research-library/.test(path) && !(m.geometry as THREE.BufferGeometry).attributes.color) {
      const bb = new THREE.Box3().setFromObject(m);
      if (bb.min.y < 0.1) jobs.push({ mesh: m, kind: "wing" });
    } else if (hex === "dccfb8" && /american-goalkeeping-archive/.test(path)) {
      const bb = new THREE.Box3().setFromObject(m);
      const isEntryShell =
        m.name === "archive-entry-annex-closer" ||
        m.name === "archive-entry-wall-low" ||
        m.name === "archive-entry-wall-high";
      if (bb.min.y < 0.1 && (bb.max.y < 3.8 || isEntryShell)) jobs.push({ mesh: m, kind: "front" });
    }
  }

  // Compute outdoor clip plane for gift-shop-exterior-side so ZERO exterior cladding enters Ask the Host alcove (t849u)!
  // The indoor cheek (host-alcove-shop-cheek) runs from alcove back (~[-5.494, -4.188]) to alcove mouth (~[-4.258, -3.066]).
  // Keep ONLY the outdoor portion strictly behind the alcove back wall!
  let shopSideClip: { nx: number; nz: number; d0: number } | null = null;
  const alcoveCheek = meshes.find((m) => m.name === "host-alcove-shop-cheek");
  if (alcoveCheek) {
    const bb = new THREE.Box3().setFromObject(alcoveCheek);
    // Direction from alcove mouth (max.x, max.z) toward outdoor back (min.x, min.z)
    const dx = bb.min.x - bb.max.x;
    const dz = bb.min.z - bb.max.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = dx / l, nz = dz / l;
    // Cut plane right at the alcove back corner (bb.min.x, bb.min.z), shifted 0.04 m further outdoors to guarantee zero bleed
    const d0 = bb.min.x * nx + bb.min.z * nz + 0.04;
    shopSideClip = { nx, nz, d0 };
  }

  // Rotunda centre
  const rot = meshes.find((m) => m.name === "rotunda-exterior-cladding");
  let rc: P2 = [-5.2914, -65.316];
  if (rot) {
    const pts: P2[] = [];
    for (const t of worldTriangles(rot)) for (const v of t) pts.push([v[0], v[2]]);
    rc = fitCircle(pts);
  }

  for (const { mesh, kind } of jobs) {
    const tris = worldTriangles(mesh);
    const out: THREE.Mesh[] = [];
    const uvWall = (n: V3) => (p: V3): [number, number] => [-p[0] * n[2] + p[2] * n[0], p[1]];
    const uvRot = (p: V3): [number, number] => [Math.atan2(p[2] - rc[1], p[0] - rc[0]) * 8.48, p[1]];

    if (kind === "rotunda") {
      const plinth = sink(), stoneS = sink();
      for (const t of tris) {
        const cP = clipY(clipY(t, -10, true), PLINTH_TOP, false);
        if (cP.length >= 3) emitPoly(plinth, cP, uvRot);
        const cS = clipY(clipY(t, PLINTH_TOP, true), 10, false);
        if (cS.length >= 3) emitPoly(stoneS, cS, uvRot);
      }
      const mP = sinkMesh(plinth, M.brickMat, "rotunda-exterior-plinth");
      const mS = sinkMesh(stoneS, M.stoneMat, "rotunda-exterior-cladding");
      if (mP) out.push(mP);
      if (mS) out.push(mS);
    } else {
      const topS = sink(), plinth = sink(), stoneS = sink();
      for (const rawT of tris) {
        let poly: V3[] = rawT;
        if (kind === "shop-side" && shopSideClip) {
          poly = clipPlaneXZ(poly, shopSideClip.nx, shopSideClip.nz, shopSideClip.d0);
          if (poly.length < 3) continue;
        }
        const n = normal(rawT);
        if (Math.abs(n[1]) > 0.7) {
          emitPoly(topS, poly, uvWall([1, 0, 0]));
          continue;
        }
        const uv = uvWall(n);
        const cP = clipY(clipY(poly, -10, true), PLINTH_TOP, false);
        if (cP.length >= 3) emitPoly(plinth, cP, uv);
        const cS = clipY(clipY(poly, PLINTH_TOP, true), 10, false);
        if (cS.length >= 3) emitPoly(stoneS, cS, uv);
      }
      const base = mesh.name || "exterior-wall";
      for (const [s, mat, tag] of [
        [topS, M.stoneMat, "top"],
        [plinth, M.brickMat, "plinth"],
        [stoneS, M.stoneMat, "sandstone"],
      ] as const) {
        const m = sinkMesh(s, mat, base + "-opt2-" + tag);
        if (m) out.push(m);
      }
    }
    mesh.removeFromParent();
    for (const m of out) scene.add(m);
  }

  // Entrance/lobby/archive exterior sandstone footings (c4965a): turn into Option 3 russet brick plinth
  // (or remove/hide coplanar footings) so the continuous 0.66 m brick plinth reads cleanly with zero z-fighting!
  for (const m of meshes) {
    if (Array.isArray(m.material) || !/american-goalkeeping-archive/.test(pathOf(m))) continue;
    const hex = hexOf(m.material as THREE.Material);
    if (hex === "c4965a") {
      m.removeFromParent(); // replaced by the continuous 0.66 m Option 3 russet brick plinth on every exterior wall
    } else if (hex === "dccfb8") {
      const bb = new THREE.Box3().setFromObject(m);
      if (bb.min.y > 2.4 && bb.max.y < 3.8 && bb.min.z > 5.5) m.material = M.stoneMat;
    }
  }

  // Clip gift-shop-exterior-side-footing out of Ask the Host alcove too (keep indoor alcove footing clean!)
  for (const m of meshes) {
    if (m.name === "gift-shop-exterior-side-footing") {
      if (shopSideClip) {
        const s = sink();
        for (const t of worldTriangles(m)) {
          const c = clipPlaneXZ(t, shopSideClip.nx, shopSideClip.nz, shopSideClip.d0);
          if (c.length >= 3) emitPoly(s, c, (p) => [-p[0] * 0.7 + p[2] * 0.7, p[1]]);
        }
        m.removeFromParent();
        const nm = sinkMesh(s, M.brickMat, "gift-shop-exterior-side-footing-outdoor");
        if (nm) scene.add(nm);
      } else {
        m.material = M.brickMat;
      }
    }
  }

  // Archive portal threshold underlay (terrazzo, y 0.001) ran to Archive-local u 13.50 / 8.80 and
  // v -2.70, past the outer faces of the portal side walls (u 13.20, u 9.10) and the Archive
  // lobby-side wall (v -2.25), so a pale strip showed on the lawn under the exterior dark-bronze
  // base. Drop only the parts outside those outer faces; the doorway/vestibule stays covered.
  {
    const archU = scene.getObjectByName("american-goalkeeping-archive");
    archU?.updateWorldMatrix(true, false);
    const invArch = archU ? archU.matrixWorld.clone().invert() : null;
    const under = scene.getObjectByName("archive-threshold-underlay-terrazzo") as THREE.Mesh | undefined;
    if (under && invArch) {
      under.updateWorldMatrix(true, false);
      const toLocal = under.matrixWorld.clone().invert();
      const uvOf = (p: V3): [number, number] => {
        const q = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(invArch);
        return [-q.x, q.z];
      };
      const clipUV = (poly: V3[], axis: 0 | 1, limit: number, keepBelow: boolean): V3[] => {
        const out: V3[] = [];
        if (!poly.length) return out;
        const val = (p: V3) => (keepBelow ? limit - uvOf(p)[axis] : uvOf(p)[axis] - limit);
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          const va = val(a), vb = val(b);
          if (va >= -1e-9) out.push(a);
          if ((va >= -1e-9) !== (vb >= -1e-9)) {
            const t = va / (va - vb);
            out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
          }
        }
        return out;
      };
      const s = sink();
      const emit = (poly: V3[]) => {
        if (poly.length < 3) return;
        const local = poly.map((p) => { const q = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(toLocal); return [q.x, q.y, q.z] as V3; });
        emitPoly(s, local, () => [0, 0]);
      };
      for (const t of worldTriangles(under)) {
        // outside the Archive lobby-side wall (v < -2.25): keep only u within 9.10..13.20
        // GKH-327: the vestibule side walls moved out to u 5.35 and u 14.30, so keep the underlay
        // across the widened vestibule (u 5.35..14.30) instead of the old portal walls (9.10..13.20).
        emit(clipUV(clipUV(clipUV(t, 1, -2.25, true), 0, 13.2, true), 0, 9.1, false));
        // v >= -2.25: keep only u within 5.35..14.30 (widened vestibule side walls' outer faces)
        emit(clipUV(clipUV(clipUV(t, 1, -2.25, false), 0, 14.3, true), 0, 5.35, false));
      }
      const g = sinkMesh(s, under.material as THREE.Material, "archive-threshold-underlay-terrazzo-clipped");
      if (g) {
        const src = under.geometry as THREE.BufferGeometry;
        if (src.attributes.uv) {
          // preserve planar uv mapping (world x/z / 2.4 as built)
          const pos = g.geometry.attributes.position;
          const uvs: number[] = [];
          for (let i = 0; i < pos.count; i++) {
            uvs.push(pos.getX(i) / 2.4, pos.getZ(i) / 2.4);
          }
          g.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        }
        g.position.copy(under.position);
        g.quaternion.copy(under.quaternion);
        g.scale.copy(under.scale);
        under.parent?.add(g);
        under.removeFromParent();
      }
    }
  }

  // Unify upper rotunda drum to Option 3 warm honed sandstone (0xe2d6bf) & remove dark bronze/brown bands on roof
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const p = pathOf(m);
    const hex = hexOf(m.material as THREE.Material);
    if (/hof-rotunda-drum/.test(p) && (hex === "ddd2bd" || hex === "e2d7c2" || hex === "e6dcc8" || hex === "4a3a2c")) {
      (m.material as THREE.MeshBasicMaterial).color.setHex(SANDSTONE);
    }
  });
}

function fitCircle(pts: P2[]): P2 {
  let Sxx = 0, Sxz = 0, Szz = 0, Sx = 0, Sz = 0, n = 0, Sxr = 0, Szr = 0, Sr = 0;
  for (const p of pts) {
    const r = -(p[0] * p[0] + p[1] * p[1]);
    Sxx += p[0] * p[0]; Sxz += p[0] * p[1]; Szz += p[1] * p[1]; Sx += p[0]; Sz += p[1]; n++;
    Sxr += p[0] * r; Szr += p[1] * r; Sr += r;
  }
  const M = [[Sxx, Sxz, Sx], [Sxz, Szz, Sz], [Sx, Sz, n]], b = [Sxr, Szr, Sr];
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let k = i + 1; k < 3; k++) { const f = M[k][i] / M[i][i]; for (let j = i; j < 3; j++) M[k][j] -= f * M[i][j]; b[k] -= f * b[i]; }
  }
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < 3; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
  return [-x[0] / 2, -x[1] / 2];
}
