import * as THREE from "three";

/**
 * Exterior walls clean-up + "Option 2: Two-Tone Brick & Cream".
 *
 * Called once, right before the first frame, after the whole building is in the scene.
 *  1. Clads the outside of the map-cove walls (their double-sided interior faces and tan
 *     baseboards were visible from outdoors) from the moments-wall cladding end, round the
 *     cove's outer corner, to the Research Library's exterior shell.
 *  2. Closes the narrow gap between the moments-wall cladding and the rotunda cladding
 *     (the terracotta rotunda jamb showed through as a red vertical seam), and the matching
 *     gap on the left at the end of the hall's left wall.
 *  3. Clads the outside of the hall's left wall (interior faces + baseboard visible outdoors)
 *     from the rotunda round to the Dick, Kerr foundations wall.
 *  4. Clads the short return of the hall's right wall between the library's exterior back
 *     wall and the curved glass wall (interior face + abruptly cut tan baseboard).
 *  5. Option 2 finishes: warm muted russet brick with a cream limestone coping and plinth on
 *     the straight exterior wing walls; sunlit warm cream limestone with muted russet bands on
 *     the rotunda drum cladding; warm cream limestone on the front entrance facade.
 */

type P2 = [number, number];

const CREAM = 0xe9dfcc; // sunlit warm cream limestone
const RUSSET = 0x9c5b45; // muted russet bands
const Y_BOT = -0.05;
const Y_TOP = 4.4;
const PLINTH_TOP = 0.5;
const COPING_BOT = 3.42;

// ------------------------------------------------------------------ textures
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 100000) / 100000;
}
function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}
/** Tileable value noise with integer lattice periods. */
function tileNoise(x: number, y: number, px: number, py: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const w = (i: number, p: number) => ((i % p) + p) % p;
  const a = hash2(w(xi, px), w(yi, py), seed), b = hash2(w(xi + 1, px), w(yi, py), seed);
  const c = hash2(w(xi, px), w(yi + 1, py), seed), d = hash2(w(xi + 1, px), w(yi + 1, py), seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}
void smoothNoise;

const BRICK_TILE_W = 2.4;
const BRICK_TILE_H = 1.2;
const LIME_TILE = 2.4;

function makeTexture(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Warm muted russet brick: subtle varied courses, warm mortar, matte museum feel. */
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
      const mortar = inRow < mortarY || inCol < mortarX;
      let r: number, g: number, b: number;
      if (mortar) {
        const m = 0.95 + 0.07 * tileNoise(px / 8, py / 8, W / 8, H / 8, 7);
        r = 194 * m; g = 178 * m; b = 158 * m;
      } else {
        const ci = ((col % cols) + cols) % cols, ri = ((row % rows) + rows) % rows;
        const hv = hash2(ci, ri, 3), hv2 = hash2(ci, ri, 11);
        const tone = 0.94 + 0.11 * hv;
        const warm = (hv2 - 0.5) * 10;
        const grain = 0.98 + 0.04 * tileNoise(px / 3, py / 3, W / 3, H / 3, 5);
        const cloud = 0.975 + 0.05 * tileNoise(px / 64, py / 64, W / 64, H / 64, 9);
        // slight edge darkening toward the mortar
        const edge = Math.min(inRow - mortarY, inCol - mortarX, 1 - inRow, 1 - inCol);
        const bevel = edge < 0.06 ? 0.96 + 0.04 * (edge / 0.06) : 1;
        const k = tone * grain * cloud * bevel;
        r = (154 + warm) * k;
        g = (93 + warm * 0.5) * k;
        b = (74) * k;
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

/** Smooth warm cream limestone: faint grain, soft clouds, very faint ashlar joints. */
export function limestoneTexture(): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  const base = [0xe9, 0xdf, 0xcc];
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const cloud = 0.978 + 0.035 * tileNoise(px / 64, py / 64, 8, 8, 21) + 0.012 * tileNoise(px / 21, py / 21, S / 21 | 0, S / 21 | 0, 22);
      const grain = 0.992 + 0.016 * hash2(px, py, 23);
      const bx = S / 2, by = S / 4;
      const row = Math.floor(py / by);
      const lx = (px + (row % 2) * bx * 0.5) % bx;
      const ly = py % by;
      const joint = lx < 1.2 || ly < 1.2 ? 0.968 : 1;
      const k = cloud * grain * joint;
      const i = (py * S + px) * 4;
      img.data[i] = Math.min(255, base[0] * k);
      img.data[i + 1] = Math.min(255, base[1] * k);
      img.data[i + 2] = Math.min(255, base[2] * k);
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

/** Clip a polygon to y >= y0 (keepAbove) or y <= y0. */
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

/** Polyline strip split into plinth / brick / coping bands, UVs in metres. */
function wingStrips(line: P2[], mats: { brick: THREE.Material; lime: THREE.Material }, name: string, yBot = Y_BOT, yTop = Y_TOP): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const bands: [number, number, THREE.Material, string][] = [
    [yBot, PLINTH_TOP, mats.lime, "plinth"],
    [PLINTH_TOP, COPING_BOT, mats.brick, "brick"],
    [COPING_BOT, yTop, mats.lime, "coping"],
  ];
  for (const [a, b, mat, tag] of bands) {
    const s = sink();
    for (let i = 0; i < line.length - 1; i++) {
      const p0 = line[i], p1 = line[i + 1];
      const quad: V3[] = [[p0[0], a, p0[1]], [p1[0], a, p1[1]], [p1[0], b, p1[1]], [p0[0], b, p0[1]]];
      // uv: u = distance along, v = y
      const us = [cum[i], cum[i + 1]];
      for (let k = 1; k < 3; k++) {
        for (const q of [quad[0], quad[k], quad[k + 1]]) {
          s.pos.push(q[0], q[1], q[2]);
          const t = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1e-9 ? ((q[0] - p0[0]) * (p1[0] - p0[0]) + (q[2] - p0[1]) * (p1[1] - p0[1])) / ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2) : 0;
          s.uv.push(us[0] + t * (us[1] - us[0]), q[1]);
        }
      }
    }
    const m = sinkMesh(s, mat, name + "-" + tag);
    if (m) g.add(m);
  }
  return g;
}

// ------------------------------------------------------------------ data
// Hall left wall (mesh) from the Dick, Kerr foundations wall to the rotunda jamb.
const LEFT_WALL: P2[] = [[-1.82,-6.02],[-1.474,-6.42],[-1.139,-6.813],[-0.812,-7.203],[-0.494,-7.588],[-0.18,-7.966],[0.201,-8.28],[0.66,-8.525],[0.969,-8.876],[0.979,-9.434],[0.888,-10.04],[0.949,-10.514],[1.358,-10.736],[2.161,-10.701],[3.226,-10.522],[4.078,-10.5],[4.493,-10.745],[4.898,-10.998],[5.295,-11.257],[5.686,-11.522],[5.855,-11.89],[6.013,-12.256],[6.159,-12.619],[6.293,-12.98],[6.416,-13.338],[6.527,-13.695],[6.626,-14.05],[6.715,-14.404],[6.792,-14.756],[6.859,-15.108],[6.914,-15.459],[6.96,-15.81],[6.995,-16.161],[7.019,-16.513],[7.034,-16.865],[7.039,-17.219],[7.034,-17.574],[7.019,-17.93],[6.995,-18.289],[6.961,-18.649],[6.918,-19.012],[6.866,-19.378],[6.805,-19.746],[6.736,-20.117],[6.658,-20.491],[6.571,-20.867],[6.477,-21.246],[6.375,-21.628],[6.266,-22.013],[6.15,-22.4],[6.027,-22.79],[5.898,-23.183],[5.763,-23.578],[5.622,-23.976],[5.476,-24.376],[5.326,-24.779],[5.171,-25.184],[5.013,-25.591],[4.851,-26],[4.687,-26.411],[4.485,-26.811],[4.17,-27.166],[3.752,-27.482],[3.254,-27.766],[2.704,-28.033],[2.136,-28.295],[1.586,-28.569],[1.088,-28.868],[0.669,-29.205],[0.354,-29.587],[0.155,-30.018],[0.075,-30.498],[0.108,-31.021],[0.236,-31.579],[0.434,-32.159],[0.67,-32.747],[0.909,-33.331],[1.116,-33.898],[1.259,-34.437],[1.312,-34.941],[1.255,-35.406],[1.122,-35.845],[0.99,-36.284],[0.862,-36.723],[0.738,-37.162],[0.618,-37.601],[0.502,-38.04],[0.389,-38.478],[0.281,-38.916],[0.176,-39.353],[0.074,-39.789],[-0.024,-40.225],[-0.119,-40.659],[-0.211,-41.093],[-0.3,-41.525],[-0.387,-41.956],[-0.471,-42.386],[-0.554,-42.814],[-0.634,-43.241],[-0.714,-43.667],[-0.792,-44.09],[-0.869,-44.513],[-0.946,-44.933],[-1.022,-45.352],[-1.098,-45.77],[-1.175,-46.185],[-1.253,-46.599],[-1.331,-47.012],[-1.411,-47.422],[-1.492,-47.831],[-1.575,-48.239],[-1.66,-48.645],[-1.747,-49.05],[-1.837,-49.453],[-1.93,-49.855],[-2.026,-50.256],[-2.125,-50.656],[-2.228,-51.055],[-2.335,-51.453],[-2.445,-51.85],[-2.56,-52.247],[-2.679,-52.643],[-2.803,-53.039],[-2.931,-53.434],[-3.064,-53.829],[-3.201,-54.225],[-3.344,-54.62],[-3.492,-55.016],[-3.644,-55.412],[-3.802,-55.808],[-3.965,-56.205],[-4.133,-56.602],[-4.306,-57.001],[-4.407,-57.229]];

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
  const lime = limestoneTexture();
  lime.repeat.set(1 / LIME_TILE, 1 / LIME_TILE);
  const brickMat = new THREE.MeshBasicMaterial({ map: brick, side: THREE.DoubleSide });
  const limeMat = new THREE.MeshBasicMaterial({ map: lime, side: THREE.DoubleSide });
  const creamMat = new THREE.MeshBasicMaterial({ color: CREAM, side: THREE.DoubleSide });
  const russetMat = new THREE.MeshBasicMaterial({ color: RUSSET, side: THREE.DoubleSide });
  const wingMats = { brick: brickMat, lime: limeMat };

  const moments = byName("moments-wall-exterior-cladding");
  const rotunda = byName("rotunda-exterior-cladding");

  // 1. cove
  {
    const line: P2[] = [[4.19, -43.525], [4.19, -43.56], [8.683, -47.537], [11.858, -43.873], [11.9, -44.16]];
    scene.add(wingStrips(line, wingMats, "cove-exterior-cladding"));
  }

  // 2. seam closers at the rotunda junctions
  if (rotunda) {
    const ends = verticalEnds(rotunda);
    const near = (p: P2) => ends.reduce((b, e) => (Math.hypot(e[0] - p[0], e[1] - p[1]) < Math.hypot(b[0] - p[0], b[1] - p[1]) ? e : b), ends[0]);
    if (moments && ends.length) {
      const mEnds = verticalEnds(moments);
      const mRight = mEnds.reduce((b, e) => (e[1] < b[1] ? e : b), mEnds[0]);
      const r = near([0.2, -58.9]);
      // the terracotta jamb's outer edge (0.17, -58.94) sits ~7 cm outside the straight line between the two cladding ends
      // The terracotta jamb's outer face (0.21, -58.54)-(0.17, -58.94) stands ~2-4 cm proud of the
      // moments-wall cladding near its end, so the closer runs 4 cm outside the jamb face.
      void mRight;
      scene.add(wingStrips([[0.25, -58.545], [0.21, -58.945], r], wingMats, "rotunda-junction-seam-closer-right"));
    }
    if (ends.length) {
      const r = near([-4.41, -56.9]);
      const lw = offsetPolyline(LEFT_WALL, [-20, -40], 0.05);
      const lEnd = lw[lw.length - 1];
      // likewise the left jamb reaches (-4.41, -56.96), outside the straight line
      // The left terracotta jamb's outer face (-4.16, -56.66)-(-4.41, -56.96) stands proud of the
      // left-wall cladding near its end, so the closer runs 4 cm outside the jamb face.
      void lEnd;
      scene.add(wingStrips([[-4.179, -56.582], [-4.191, -56.634], [-4.441, -56.934], r], wingMats, "rotunda-junction-seam-closer-left"));
      // 3. left wall cladding
      const line = lw.slice();
      extendEnd(line, true, 0.05);
      scene.add(wingStrips(line, wingMats, "left-wall-exterior-cladding"));
    }
  }

  // 4. return strip beside the curved glass wall
  {
    const wall: P2[] = [[9.041, -28.335], [9.1, -28.19], [9.27, -27.76]];
    const line = offsetPolyline(wall, [15, -28], 0.045);
    extendEnd(line, true, 0.22); // bury the start inside the library's exterior back wall
    extendEnd(line, false, 0.012);
    const g = new THREE.Group();
    g.name = "return-strip-cladding";
    // cream limestone, matching the library facade with the GOALKEEPER HALL OF FAME lettering
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const s = sink();
    for (let i = 0; i < line.length - 1; i++) {
      const p0 = line[i], p1 = line[i + 1];
      const quad: V3[] = [[p0[0], Y_BOT, p0[1]], [p1[0], Y_BOT, p1[1]], [p1[0], Y_TOP, p1[1]], [p0[0], Y_TOP, p0[1]]];
      const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
      for (let k = 1; k < 3; k++) for (const q of [quad[0], quad[k], quad[k + 1]]) {
        s.pos.push(q[0], q[1], q[2]);
        const t = ((q[0] - p0[0]) * (p1[0] - p0[0]) + (q[2] - p0[1]) * (p1[1] - p0[1])) / (L * L);
        s.uv.push(cum[i] + t * (cum[i + 1] - cum[i]), q[1]);
      }
    }
    const m = sinkMesh(s, limeMat, "return-strip-cladding-cream");
    if (m) g.add(m);
    scene.add(g);
  }

  // 5. finishes
  applyFinishes(scene, meshes, { brickMat, limeMat, creamMat, russetMat });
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

type FinMats = { brickMat: THREE.Material; limeMat: THREE.Material; creamMat: THREE.Material; russetMat: THREE.Material };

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
  type Kind = "wing" | "front" | "rotunda";
  const jobs: { mesh: THREE.Mesh; kind: Kind }[] = [];
  for (const m of meshes) {
    const mat = m.material as THREE.Material;
    if (Array.isArray(m.material)) continue;
    const hex = hexOf(mat);
    const path = pathOf(m);
    if (m.name === "moments-wall-exterior-cladding") jobs.push({ mesh: m, kind: "wing" });
    else if (m.name === "rotunda-exterior-cladding") jobs.push({ mesh: m, kind: "rotunda" });
    else if (/gift-shop-exterior-(back|side)$/.test(m.name) && hex === "dccfb8") jobs.push({ mesh: m, kind: "wing" });
    else if (hex === "dccfb8" && /research-library/.test(path) && !(m.geometry as THREE.BufferGeometry).attributes.color) {
      const bb = new THREE.Box3().setFromObject(m);
      if (bb.min.y < 0.1) jobs.push({ mesh: m, kind: "wing" });
    } else if (hex === "dccfb8" && /american-goalkeeping-archive/.test(path)) {
      const bb = new THREE.Box3().setFromObject(m);
      if (bb.min.y < 0.1 && bb.max.y < 3.8) jobs.push({ mesh: m, kind: "front" });
    }
  }

  // rotunda centre
  const rot = meshes.find((m) => m.name === "rotunda-exterior-cladding");
  let rc: P2 = [-5.2914, -65.316];
  if (rot) {
    const bb = new THREE.Box3().setFromObject(rot);
    rc = [(bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2];
    // doorway gap biases the box centre; use least squares
    const pts: P2[] = [];
    for (const t of worldTriangles(rot)) for (const v of t) pts.push([v[0], v[2]]);
    rc = fitCircle(pts);
  }

  for (const { mesh, kind } of jobs) {
    const tris = worldTriangles(mesh);
    const out: THREE.Mesh[] = [];
    const uvWall = (n: V3) => (p: V3): [number, number] => [-p[0] * n[2] + p[2] * n[0], p[1]];
    const uvRot = (p: V3): [number, number] => [Math.atan2(p[2] - rc[1], p[0] - rc[0]), p[1]];

    if (kind === "rotunda") {
      const s = sink();
      for (const t of tris) emitPoly(s, t, uvRot);
      const m = sinkMesh(s, M.limeMat, "rotunda-exterior-cladding");
      if (m) out.push(m);
      // russet bands on the drum: just under the eaves and a lower band
      for (const [y0, y1, tag] of [[3.62, 4.02, "upper"], [0.62, 0.86, "lower"]] as const) {
        const b = sink();
        for (const t of tris) {
          const c = clipY(clipY(t, y0, true), y1, false);
          if (c.length >= 3) emitPoly(b, c, uvRot);
        }
        const bm = sinkMesh(b, M.russetMat, "rotunda-russet-band-" + tag);
        if (bm) {
          // sit 6 mm proud of the cladding
          const pos = bm.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) {
            const dx = pos.getX(i) - rc[0], dz = pos.getZ(i) - rc[1];
            const r = Math.hypot(dx, dz) || 1;
            pos.setXYZ(i, rc[0] + (dx / r) * (r + 0.006), pos.getY(i), rc[1] + (dz / r) * (r + 0.006));
          }
          out.push(bm);
        }
      }
    } else {
      const cream = sink(), plinth = sink(), brickS = sink(), coping = sink();
      // Lobby/entrance exterior boxes (front facade + lobby side walls): all cream limestone.
      let lobbyBox = false;
      if (kind === "front") {
        let zMin = Infinity, zMax = -Infinity;
        for (const t of tris) for (const v of t) { zMin = Math.min(zMin, v[2]); zMax = Math.max(zMax, v[2]); }
        lobbyBox = zMax > 1.5 && zMin > -3.2;
      }
      for (const t of tris) {
        const n = normal(t);
        if (lobbyBox && Math.abs(n[1]) <= 0.7) {
          emitPoly(cream, t, uvWall(n));
          continue;
        }
        if (Math.abs(n[1]) > 0.7) {
          emitPoly(cream, t, uvWall([1, 0, 0]));
          continue;
        }
        const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cz = (t[0][2] + t[1][2] + t[2][2]) / 3;
        const frontFace = kind === "front" && n[0] * 0.8 + n[2] * 0.6 > 0.95 && cz > 5;
        const uv = uvWall(n);
        if (frontFace) {
          emitPoly(cream, t, uv);
          continue;
        }
        const put = (s: Sink, a: number, b: number) => {
          const c = clipY(clipY(t, a, true), b, false);
          if (c.length >= 3) emitPoly(s, c, uv);
        };
        put(plinth, -10, PLINTH_TOP);
        put(brickS, PLINTH_TOP, COPING_BOT);
        put(coping, COPING_BOT, 10);
        void cx;
      }
      const base = mesh.name || "exterior-wall";
      for (const [s, mat, tag] of [[cream, M.limeMat, "cream"], [plinth, M.limeMat, "plinth"], [brickS, M.brickMat, "brick"], [coping, M.limeMat, "coping"]] as const) {
        const m = sinkMesh(s, mat, base + "-opt2-" + tag);
        if (m) out.push(m);
      }
    }
    if (!out.length) continue;
    // The archive group is rotated/translated, so world-space replacements must live under the scene root.
    mesh.removeFromParent();
    for (const m of out) scene.add(m);
  }

  // Entrance/lobby exterior sandstone footings and the sandstone header over the entrance doors:
  // warm cream limestone so the front facade reads as one cream face.
  for (const m of meshes) {
    if (Array.isArray(m.material) || !/american-goalkeeping-archive/.test(pathOf(m))) continue;
    const hex = hexOf(m.material as THREE.Material);
    if (hex === "c4965a") {
      m.material = M.limeMat;
    } else if (hex === "dccfb8") {
      const bb = new THREE.Box3().setFromObject(m);
      if (bb.min.y > 2.4 && bb.max.y < 3.8 && bb.min.z > 5.5) m.material = M.limeMat;
    }
  }

  // shop side footing: cream plinth
  for (const m of meshes) {
    if (m.name === "gift-shop-exterior-side-footing") {
      m.material = M.creamMat;
    }
  }

  // upper rotunda drum: warm cream limestone tone (glass + bronze courses untouched)
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    if (/hof-rotunda-drum/.test(pathOf(m)) && hexOf(m.material as THREE.Material) === "ddd2bd") {
      (m.material as THREE.MeshBasicMaterial).color.setHex(0xe6dcc8);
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
