import * as THREE from "three";

/**
 * Museum-grade framed planting beds and terracotta container plants.
 * All parts are merged into a few meshes. Local bed frame: +x along the bed,
 * +z toward its back (shrub) side.
 */
type P2 = { x: number; z: number };
type V = THREE.Vector3;
type Bucket = "stone" | "mulch" | "terra" | "plants";
type Rnd = () => number;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = v3(0, 1, 0);
const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function seeded(seed: number): Rnd {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTES = [
  [0x355a35, 0x3f683a, 0x4a7440, 0x557f46, 0x628b4d], // forest boxwood
  [0x4d6535, 0x596f3b, 0x657b42, 0x71874a, 0x7e9153], // olive
  [0x4b6855, 0x587660, 0x66836a, 0x749175, 0x829e80], // sage
  [0x2f5035, 0x385d39, 0x426a3e, 0x4d7543, 0x58804a], // deep evergreen
];
const FLOWERS = [
  [0xf1e8cf, 0xe8dcbc, 0xf5efdf], // warm cream and white
  [0xa9b8cf, 0x9eafc9, 0xb8c4d5], // soft blue
  [0xb5a8c8, 0xa99cbf, 0xc2b6d0], // muted lavender
  [0xf3efe3, 0xe9e3d0, 0xf6f1e4], // white
];

function canvasTexture(kind: "mulch" | "stone"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  if (!g) return null;
  const r = seeded(kind === "mulch" ? 3631 : 3632);
  g.fillStyle = kind === "mulch" ? "#3b2b20" : "#e9e3d6";
  g.fillRect(0, 0, 512, 512);
  const wrapped = (x: number, y: number, draw: () => void) => {
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      if (x + dx < -40 || x + dx > 552 || y + dy < -40 || y + dy > 552) continue;
      g.save();
      g.translate(x + dx, y + dy);
      draw();
      g.restore();
    }
  };
  if (kind === "mulch") {
    const chips = ["#2d2119", "#463224", "#503a29", "#5a422e", "#3f2e22", "#624833", "#34271e", "#4b3829", "#6b5038"];
    for (let i = 0; i < 2600; i++) {
      const x = r() * 512, y = r() * 512;
      const len = 5 + r() * 19, w = 2 + r() * 6;
      const a = r() * TAU;
      const col = chips[Math.floor(r() * chips.length)];
      const pts: [number, number][] = [];
      for (let k = 0; k < 6; k++) {
        const t = (k / 6) * TAU;
        const j = 0.75 + r() * 0.3;
        pts.push([Math.cos(t) * len * 0.5 * j, Math.sin(t) * w * 0.5 * j]);
      }
      wrapped(x, y, () => {
        g.rotate(a);
        g.beginPath();
        pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
        g.closePath();
        g.fillStyle = "rgba(20,14,10,0.45)";
        g.save(); g.translate(1, 1.3); g.fill(); g.restore();
        g.fillStyle = col;
        g.fill();
        g.strokeStyle = "rgba(160,124,88,0.18)";
        g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(-len * 0.3, -w * 0.15); g.lineTo(len * 0.3, -w * 0.1); g.stroke();
      });
    }
  } else {
    for (let i = 0; i < 9000; i++) {
      const x = r() * 512, y = r() * 512;
      const s = 0.6 + r() * 2.2;
      g.fillStyle = r() < 0.5 ? "rgba(120,103,78,0.10)" : "rgba(255,255,245,0.22)";
      g.fillRect(x, y, s, s * (0.5 + r()));
    }
    for (let i = 0; i < 70; i++) {
      const x = r() * 512, y = r() * 512;
      const len = 10 + r() * 55;
      wrapped(x, y, () => {
        g.strokeStyle = "rgba(130,111,84,0.13)";
        g.lineWidth = 0.7 + r() * 1.3;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(len, (r() - 0.5) * 1.5); g.stroke();
      });
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

class Garden {
  data = new Map<Bucket, { p: number[]; c: number[]; uv: number[]; idx: number[] }>();
  /** Local-to-outdoor transform for the current bed or pot. */
  frame: (p: V) => V = (p) => p.clone();

  private buf(b: Bucket) {
    let d = this.data.get(b);
    if (!d) { d = { p: [], c: [], uv: [], idx: [] }; this.data.set(b, d); }
    return d;
  }

  /** Add a polygon fan with baked shading. */
  poly(b: Bucket, pts: V[], color: number | THREE.Color, shades?: number[], uvScale = 1) {
    const d = this.buf(b);
    const base = d.p.length / 3;
    const w = pts.map((p) => this.frame(p));
    const n = v3().subVectors(w[1], w[0]).cross(v3().subVectors(w[w.length - 1], w[0]));
    if (n.lengthSq() < 1e-14 && w.length > 3) n.subVectors(w[2], w[1]).cross(v3().subVectors(w[3], w[1]));
    n.normalize();
    const col = typeof color === "number" ? new THREE.Color(color) : color;
    for (let i = 0; i < w.length; i++) {
      const p = w[i];
      d.p.push(p.x, p.y, p.z);
      const s = shades ? shades[i] : 0.82 + 0.22 * (n.y * 0.5 + 0.5) + 0.035 * n.x;
      d.c.push(col.r * s, col.g * s, col.b * s);
      if (Math.abs(n.y) > 0.55) d.uv.push(p.x * uvScale, p.z * uvScale);
      else d.uv.push((Math.abs(n.x) > Math.abs(n.z) ? p.z : p.x) * uvScale, p.y * uvScale);
    }
    for (let i = 1; i < w.length - 1; i++) d.idx.push(base, base + i, base + i + 1);
  }

  /** Smooth ellipsoid with baked lighting. */
  ellipsoid(b: Bucket, c: V, rx: number, ry: number, rz: number, color: number, seg = 12, rings = 8, dark = 0.72) {
    const d = this.buf(b);
    const base = d.p.length / 3;
    const col = new THREE.Color(color);
    for (let j = 0; j <= rings; j++) {
      const th = (j / rings) * Math.PI;
      for (let i = 0; i <= seg; i++) {
        const ph = (i / seg) * TAU;
        const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
        const p = this.frame(v3(c.x + nx * rx, c.y + ny * ry, c.z + nz * rz));
        d.p.push(p.x, p.y, p.z);
        const s = dark + (1.08 - dark) * (ny * 0.5 + 0.5) + 0.04 * nx;
        d.c.push(col.r * s, col.g * s, col.b * s);
        d.uv.push(i / seg, j / rings);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i;
      const bb = a + seg + 1;
      d.idx.push(a, bb, a + 1, a + 1, bb, bb + 1);
    }
  }

  /** Folded, pointed leaf from base along dir. */
  leaf(base: V, dir: V, normal: V, len: number, width: number, color: number, light = 1, b: Bucket = "plants") {
    const d = dir.clone().normalize();
    let side = v3().crossVectors(d, normal);
    if (side.lengthSq() < 1e-8) side = v3().crossVectors(d, Math.abs(d.y) < 0.9 ? UP : v3(1, 0, 0));
    side.normalize();
    const n = v3().crossVectors(side, d).normalize();
    const mid = base.clone().addScaledVector(d, len * 0.48);
    const left = mid.clone().addScaledVector(side, width * 0.5);
    const right = mid.clone().addScaledVector(side, -width * 0.5);
    const tip = base.clone().addScaledVector(d, len).addScaledVector(n, -len * 0.08);
    const ridge = mid.clone().addScaledVector(n, width * 0.16);
    this.poly(b, [base, left, ridge], color, [0.78 * light, 0.94 * light, 1.04 * light]);
    this.poly(b, [left, tip, ridge], color, [0.94 * light, 1.08 * light, 1.04 * light]);
    this.poly(b, [base, ridge, right], color, [0.78 * light, 1.0 * light, 0.86 * light]);
    this.poly(b, [ridge, tip, right], color, [1.0 * light, 1.04 * light, 0.86 * light]);
  }

  /** Tapered branch between two points. */
  branch(a: V, b: V, r0: number, r1: number, color = 0x756047, seg = 7) {
    const axis = v3().subVectors(b, a).normalize();
    const u = v3().crossVectors(axis, Math.abs(axis.y) < 0.9 ? UP : v3(1, 0, 0)).normalize();
    const w = v3().crossVectors(axis, u).normalize();
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg) * TAU, t1 = ((i + 1) / seg) * TAU;
      const n0 = u.clone().multiplyScalar(Math.cos(t0)).addScaledVector(w, Math.sin(t0));
      const n1 = u.clone().multiplyScalar(Math.cos(t1)).addScaledVector(w, Math.sin(t1));
      const s0 = 0.86 + 0.14 * n0.x + 0.06 * n0.z;
      const s1 = 0.86 + 0.14 * n1.x + 0.06 * n1.z;
      this.poly("plants", [
        a.clone().addScaledVector(n0, r0),
        a.clone().addScaledVector(n1, r0),
        b.clone().addScaledVector(n1, r1),
        b.clone().addScaledVector(n0, r1),
      ], color, [s0, s1, s1, s0]);
    }
  }

  build(parent: THREE.Object3D) {
    for (const [bucket, d] of this.data) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(d.p, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(d.c, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(d.uv, 2));
      g.setIndex(d.idx);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const map = bucket === "mulch" ? canvasTexture("mulch") : bucket === "stone" ? canvasTexture("stone") : null;
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, map, side: THREE.DoubleSide }));
      m.name = "museum-planters-" + bucket;
      parent.add(m);
    }
  }
}

const pick = <T,>(r: Rnd, a: T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

/** One rounded foliage lobe covered with small individual leaves. */
function lobe(g: Garden, r: Rnd, c: V, rx: number, ry: number, rz: number, pal: number[], density = 1, slender = false) {
  g.ellipsoid("plants", c, rx * 0.94, ry * 0.94, rz * 0.94, pal[1], 10, 6, 0.76);
  const area = (rx * rz + rx * ry + ry * rz) / 3;
  const count = Math.round(clamp(42 + area * 600, 40, 165) * density);
  const phase = r() * TAU;
  for (let i = 0; i < count; i++) {
    // distribute over the visible upper and side surfaces
    const t = (i + 0.5) / count;
    const ny = 1 - t * 1.48;
    const rad = Math.sqrt(Math.max(0, 1 - ny * ny));
    const a = phase + i * 2.399963 + (r() - 0.5) * 0.25;
    const n = v3(Math.cos(a) * rad, ny, Math.sin(a) * rad);
    const p = v3(c.x + n.x * rx * 0.93, c.y + n.y * ry * 0.93, c.z + n.z * rz * 0.93);
    let tangent = v3().crossVectors(n, UP);
    if (tangent.lengthSq() < 0.01) tangent.set(1, 0, 0);
    tangent.normalize();
    const bit = v3().crossVectors(n, tangent).normalize();
    const ang = r() * TAU;
    const dir = tangent.multiplyScalar(Math.cos(ang)).addScaledVector(bit, Math.sin(ang)).addScaledVector(n, 0.28).normalize();
    const size = (slender ? 0.145 : 0.112) * (0.8 + r() * 0.45) * clamp(Math.sqrt(Math.max(rx, rz) / 0.35), 0.75, 1.25);
    const start = p.addScaledVector(dir, -size * 0.45);
    const tone = clamp(Math.floor((0.25 + 0.5 * (ny * 0.5 + 0.5) + (r() - 0.5) * 0.65) * pal.length), 0, pal.length - 1);
    g.leaf(start, dir, n, size, size * (slender ? 0.32 : 0.62), pal[tone], 0.82 + 0.22 * (ny * 0.5 + 0.5));
  }
}

/** Full, multi-clustered rounded shrub rooted in the soil. */
function shrub(g: Garden, r: Rnd, x: number, y: number, z: number, rx: number, h: number, rz: number, palIdx: number, density = 1) {
  const pal = PALETTES[palIdx % PALETTES.length];
  const a0 = r() * TAU;
  lobe(g, r, v3(x, y + h * 0.53, z), rx * 0.76, h * 0.47, rz * 0.76, pal, density);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (r() - 0.5) * 0.3;
    const k = 0.9 + r() * 0.16;
    const lh = h * (0.31 + r() * 0.09);
    lobe(g, r,
      v3(x + Math.cos(a) * rx * 0.48, y + lh - 0.018, z + Math.sin(a) * rz * 0.48),
      rx * 0.49 * k, lh, rz * 0.49 * k, pal, density * 0.65);
  }
}

/** Dense fountain grass with broad, gracefully arching blades. */
function fountainGrass(g: Garden, r: Rnd, x: number, y: number, z: number, spread: number, h: number, count = 34) {
  const greens = [0x627d43, 0x718b49, 0x81965a, 0x58743f, 0x91a064, 0x6d8650, 0xa0a56d];
  for (let i = 0; i < count; i++) {
    const a = i * 2.399963 + r() * 0.35;
    const layer = i / count;
    const reach = spread * (0.35 + 0.65 * Math.sqrt(layer)) * (0.85 + r() * 0.15);
    const height = h * (1.0 - 0.38 * layer) * (0.82 + r() * 0.22);
    const dx = Math.cos(a), dz = Math.sin(a);
    const root = 0.025 + r() * 0.045;
    const width = (0.026 + r() * 0.022) * clamp(h / 0.65, 0.65, 1.2);
    const col = new THREE.Color(pick(r, greens));
    const tipCol = new THREE.Color(i % 5 === 0 ? 0xb5ad7c : 0x9ba66b);
    const segs = 5;
    const pts: { l: V; m: V; rr: V }[] = [];
    for (let j = 0; j <= segs; j++) {
      const t = j / segs;
      const out = root + reach * Math.pow(t, 1.65);
      // rise steeply, then arch outward and droop at the tip
      const yy = height * (1.65 * t - 0.78 * t * t * (0.65 + 0.55 * layer));
      const cx = x + dx * out, cz = z + dz * out;
      const cy = y - 0.012 + Math.max(0, yy);
      const w = width * Math.pow(1 - t, 0.8) * (0.65 + 0.7 * Math.sin(Math.PI * Math.min(1, t + 0.15)));
      pts.push({
        l: v3(cx - dz * w * 0.5, cy, cz + dx * w * 0.5),
        m: v3(cx, cy + w * 0.18, cz),
        rr: v3(cx + dz * w * 0.5, cy, cz - dx * w * 0.5),
      });
    }
    for (let j = 0; j < segs; j++) {
      const p = pts[j], q = pts[j + 1];
      const t = (j + 0.5) / segs;
      const c = col.clone().lerp(tipCol, t * t * 0.65);
      const s0 = 0.7 + 0.32 * (j / segs), s1 = 0.7 + 0.32 * ((j + 1) / segs);
      g.poly("plants", [p.l, p.m, q.m, q.l], c, [s0, s0 * 1.04, s1 * 1.04, s1]);
      g.poly("plants", [p.m, p.rr, q.rr, q.m], c, [s0 * 0.94, s0 * 0.88, s1 * 0.88, s1 * 0.94]);
    }
  }
  // a few soft, feathery cream seed heads
  for (let i = 0; i < 4; i++) {
    const a = r() * TAU;
    const reach = spread * (0.25 + r() * 0.3);
    const hh = h * (1.0 + r() * 0.15);
    const base = v3(x, y - 0.01, z);
    const mid = v3(x + Math.cos(a) * reach * 0.3, y + hh * 0.65, z + Math.sin(a) * reach * 0.3);
    const end = v3(x + Math.cos(a) * reach, y + hh, z + Math.sin(a) * reach);
    g.branch(base, mid, 0.006, 0.004, 0x8b8d58, 4);
    g.branch(mid, end, 0.004, 0.003, 0xa39d70, 4);
    const dir = v3().subVectors(end, mid).normalize();
    for (let k = 0; k < 5; k++) {
      const p = end.clone().addScaledVector(dir, -0.13 + k * 0.032);
      for (const s of [-1, 1]) {
        const side = v3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(s * 0.65);
        const d = dir.clone().add(side).add(v3(Math.cos(a) * (r() - 0.5), 0, Math.sin(a) * (r() - 0.5))).normalize();
        g.leaf(p, d, v3(Math.cos(a), 0.3, Math.sin(a)), 0.065, 0.022, k % 2 ? 0xcbbf98 : 0xbdaf86, 1);
      }
    }
  }
}

/** Five- or six-petal blossom with a raised golden centre. */
function blossom(g: Garden, r: Rnd, c: V, normal: V, size: number, color: number) {
  const n = normal.clone().normalize();
  const u = v3().crossVectors(n, Math.abs(n.y) < 0.95 ? UP : v3(1, 0, 0)).normalize();
  const w = v3().crossVectors(n, u).normalize();
  const petals = r() < 0.5 ? 5 : 6;
  const a0 = r() * TAU;
  for (let i = 0; i < petals; i++) {
    const a = a0 + (i / petals) * TAU;
    const dir = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
    const side = u.clone().multiplyScalar(-Math.sin(a)).addScaledVector(w, Math.cos(a));
    const at = (f: number, s: number, lift: number) => c.clone().addScaledVector(dir, size * f).addScaledVector(side, size * s).addScaledVector(n, size * lift);
    g.poly("plants", [at(0.08, 0, 0), at(0.42, -0.30, 0.08), at(0.80, -0.27, 0.16), at(1, 0, 0.18), at(0.80, 0.27, 0.16), at(0.42, 0.30, 0.08)],
      color, [0.86, 0.96, 1.02, 1.04, 1.0, 0.94]);
  }
  const center: V[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    center.push(c.clone().addScaledVector(u, Math.cos(a) * size * 0.23).addScaledVector(w, Math.sin(a) * size * 0.23).addScaledVector(n, size * 0.13));
  }
  const top = c.clone().addScaledVector(n, size * 0.30);
  for (let i = 0; i < 6; i++) g.poly("plants", [center[i], center[(i + 1) % 6], top], 0xc5a35e, [0.9, 0.95, 1.08]);
}

/** Low perennial mound carrying clusters of blossoms on short stems. */
function perennial(g: Garden, r: Rnd, x: number, y: number, z: number, rx: number, h: number, rz: number, flowerIdx: number) {
  const pal = PALETTES[(flowerIdx + 1) % 2 === 0 ? 1 : 0];
  lobe(g, r, v3(x, y + h * 0.30, z), rx, h * 0.34, rz, pal, 0.8);
  const basal = 9;
  for (let i = 0; i < basal; i++) {
    const a = (i / basal) * TAU + r() * 0.4;
    const dir = v3(Math.cos(a) * rx, 0.10 * h + r() * 0.15 * h, Math.sin(a) * rz).normalize();
    g.leaf(v3(x, y + 0.015, z), dir, UP, Math.min(rx, rz) * (0.85 + r() * 0.2), Math.min(rx, rz) * 0.42, pick(r, pal.slice(1)), 0.96);
  }
  const colors = FLOWERS[flowerIdx % FLOWERS.length];
  const clusters = 7;
  const a0 = r() * TAU;
  for (let i = 0; i < clusters; i++) {
    const a = a0 + i * 2.399963;
    const d = i === 0 ? 0 : Math.sqrt(i / (clusters - 1)) * 0.68;
    const cx = x + Math.cos(a) * rx * d;
    const cz = z + Math.sin(a) * rz * d;
    const surface = y + h * 0.30 + h * 0.34 * Math.sqrt(Math.max(0, 1 - d * d));
    const top = v3(cx, surface + h * (0.20 + r() * 0.16), cz);
    g.branch(v3(cx, surface - 0.04, cz), top, 0.009, 0.005, 0x526f3c, 4);
    const normal = v3(Math.cos(a) * d * 0.65, 1, Math.sin(a) * d * 0.65).normalize();
    const size = clamp(Math.min(rx, rz) * 0.23, 0.035, 0.068);
    blossom(g, r, top, normal, size * (0.9 + r() * 0.2), pick(r, colors));
    if (i % 2 === 0) {
      const b = a + 1.2;
      const q = top.clone().add(v3(Math.cos(b) * size * 1.25, -size * 0.45, Math.sin(b) * size * 1.25));
      g.branch(top.clone().add(v3(0, -0.035, 0)), q, 0.005, 0.004, 0x526f3c, 4);
      blossom(g, r, q, v3(Math.cos(b) * 0.4, 1, Math.sin(b) * 0.4), size * 0.72, pick(r, colors));
    }
  }
}

/** Low spreading groundcover that softens gaps between the main plants. */
function groundcover(g: Garden, r: Rnd, x: number, y: number, z: number, rx: number, rz: number, palIdx = 2) {
  const pal = PALETTES[palIdx % PALETTES.length];
  g.ellipsoid("plants", v3(x, y + 0.025, z), rx * 0.72, 0.065, rz * 0.72, pal[0], 8, 4);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963 + r() * 0.3;
    const dir = v3(Math.cos(a) * rx, 0, Math.sin(a) * rz);
    const len = dir.length() * (0.65 + r() * 0.35);
    dir.normalize();
    dir.y = 0.18 + r() * 0.35;
    dir.normalize();
    g.leaf(v3(x + Math.cos(a) * rx * 0.12, y + 0.025 + r() * 0.025, z + Math.sin(a) * rz * 0.12),
      dir, UP, len, len * 0.48, pick(r, pal.slice(1)), 0.95);
  }
}

export type GardenPlant = { x: number; z: number; kind: "shrub" | "grass" | "lavender"; r: number };

export class MuseumPlanters {
  private g = new Garden();
  private seq = 0;

  skipBed() { this.seq++; }

  bed(c: P2, l: P2, b: P2, len: number, depth: number, lawnY: number): GardenPlant[] {
    const g = this.g;
    const r = seeded(36300 + this.seq++ * 97);
    g.frame = (p) => v3(c.x + l.x * p.x + b.x * p.z, p.y, c.z + l.z * p.x + b.z * p.z);
    const hl = len / 2, hd = depth / 2;
    const W = 0.16;
    const bottom = lawnY - 0.10;
    const top = lawnY + 0.135;
    const mulch = lawnY + 0.068;

    // Continuous mitred sandstone frame with softly bevelled edges.
    // [inset from outer edge, height]
    const profile: [number, number][] = [
      [0, bottom],
      [0, top - 0.025],
      [0.018, top],
      [W - 0.016, top],
      [W, top - 0.020],
      [W, bottom],
    ];
    const rect = (inset: number, y: number): V[] => [
      v3(-hl + inset, y, -hd + inset),
      v3(hl - inset, y, -hd + inset),
      v3(hl - inset, y, hd - inset),
      v3(-hl + inset, y, hd - inset),
    ];
    for (let k = 0; k < profile.length - 1; k++) {
      const a = rect(...profile[k]);
      const d = rect(...profile[k + 1]);
      for (let s = 0; s < 4; s++) {
        const t = (s + 1) % 4;
        const isTop = k === 2;
        const shade = isTop ? 1.02 : k === 1 ? 1.06 : k === 3 ? 0.94 : s === 0 || s === 3 ? 0.86 : 0.91;
        const col = isTop || k === 1 || k === 3 ? 0xe0d3b8 : 0xc9b99b;
        g.poly("stone", [a[s], a[t], d[t], d[s]], col, [shade, shade, shade, shade], 0.8);
      }
    }
    // Mulch tucks 12 mm into the inner stone wall, well below the coping.
    const m = rect(W - 0.012, mulch);
    g.poly("mulch", [m[0], m[3], m[2], m[1]], 0xffffff, [1, 1, 1, 1], 1.15);

    const L = len - 2 * W;
    const D = depth - 2 * W;
    const out: GardenPlant[] = [];
    const record = (x: number, z: number, kind: GardenPlant["kind"], rad: number) => {
      const p = g.frame(v3(x, mulch, z));
      out.push({ x: p.x, z: p.z, kind, r: rad });
    };
    const y = mulch;
    const row = (n: number, margin: number, fn: (x: number, i: number, spacing: number) => void) => {
      const span = L - 2 * margin;
      for (let i = 0; i < n; i++) fn(n === 1 ? 0 : -span / 2 + (span * i) / (n - 1), i, n === 1 ? L : span / (n - 1));
    };

    if (depth >= 2.0) {
      // Entrance beds: three layered rows, tallest evergreens at the back.
      const backZ = D / 2 - 0.43;
      row(5, 0.40, (x, i) => {
        const central = i === 2;
        const h = central ? 0.80 : i === 1 || i === 3 ? 0.64 : 0.69;
        const rx = central ? 0.44 : 0.40;
        shrub(g, r, x, y, backZ + (r() - 0.5) * 0.04, rx, h, 0.38, central ? 3 : [0, 2, 3, 2, 0][i]);
        record(x, backZ, "shrub", rx);
      });
      const midZ = -0.02;
      row(5, 0.38, (x, i) => {
        const z = midZ + (i % 2 ? 0.06 : -0.03);
        if (i % 2 === 0) {
          fountainGrass(g, r, x, y, z, 0.36, i === 2 ? 0.72 : 0.64);
          record(x, z, "grass", 0.36);
        } else {
          perennial(g, r, x, y, z, 0.36, 0.48, 0.34, i === 1 ? 0 : 3);
          record(x, z, "lavender", 0.36);
        }
      });
      const frontZ = -D / 2 + 0.34;
      row(6, 0.29, (x, i) => {
        const z = frontZ + (i % 2 ? -0.025 : 0.035);
        const fi = [1, 1, 0, 2, 2, 3][i];
        perennial(g, r, x, y, z, 0.28, 0.29 + (i % 2) * 0.04, 0.27, fi);
        record(x, z, "lavender", 0.28);
      });
      for (let i = 0; i < 4; i++) {
        const x = -L / 2 + 0.75 + i * ((L - 1.5) / 3);
        groundcover(g, r, x, y, 0.34, 0.25, 0.20, i % 2 ? 1 : 2);
        groundcover(g, r, x + 0.08, y, -0.39, 0.24, 0.18, 1);
      }
      for (const sx of [-1, 1]) {
        groundcover(g, r, sx * (L / 2 - 0.20), y, 0.34, 0.16, 0.22, 1);
        groundcover(g, r, sx * (L / 2 - 0.20), y, -0.38, 0.16, 0.20, 2);
      }
      for (const sx of [-1, 1]) {
        groundcover(g, r, sx * 0.02 + (sx < 0 ? -1.48 : 1.48), y, -0.40, 0.20, 0.16, 2);
      }
    } else if (depth >= 1.4) {
      // Courtyard-door beds: two full rows.
      const backZ = D / 2 - 0.34;
      row(3, 0.32, (x, i) => {
        shrub(g, r, x, y, backZ, 0.31, i === 1 ? 0.68 : 0.55, 0.29, i === 1 ? 3 : 0);
        record(x, backZ, "shrub", 0.31);
      });
      const frontZ = -D / 2 + 0.31;
      row(3, 0.30, (x, i) => {
        if (i === 1) {
          fountainGrass(g, r, x, y, frontZ + 0.03, 0.28, 0.52, 28);
          record(x, frontZ, "grass", 0.28);
        } else {
          perennial(g, r, x, y, frontZ, 0.28, 0.34, 0.26, i === 0 ? 0 : 2);
          record(x, frontZ, "lavender", 0.28);
        }
      });
      for (const s of [-1, 1]) groundcover(g, r, s * 0.36, y, -0.02, 0.23, 0.22, 2);
    } else {
      // Shallow bench-pocket beds: staggered evergreen, grass and flower rhythm.
      row(5, 0.33, (x, i) => {
        if (i % 2 === 0) {
          const z = 0.10;
          shrub(g, r, x, y, z, 0.32, i === 2 ? 0.62 : 0.51, 0.27, i === 2 ? 3 : 0, 0.9);
          record(x, z, "shrub", 0.30);
        } else {
          const z = 0.12;
          fountainGrass(g, r, x, y, z, 0.25, 0.60, 28);
          record(x, z, "grass", 0.28);
        }
      });
      row(6, 0.25, (x, i) => {
        const z = -D / 2 + 0.20;
        perennial(g, r, x, y, z, 0.23, 0.25 + (i % 2) * 0.035, 0.17, [0, 1, 1, 2, 2, 3][i]);
        record(x, z, "lavender", 0.20);
      });
    }
    return out;
  }

  /** Curved fountain-plaza bed; the approved travertine and walnut bench structure is retained. */
  courtyard(cx: number, cz: number, a0: number, a1: number, inner: number, outer: number, y: number, endPad: number) {
    const g = this.g;
    const r = seeded(36500 + this.seq++ * 101);
    g.frame = (p) => p.clone();
    const steps = Math.max(4, Math.ceil((a1 - a0) / (2.5 * Math.PI / 180)));
    const at = (a: number, rr: number, yy = y) => v3(cx + Math.cos(a) * rr, yy, cz + Math.sin(a) * rr);
    const mid = (inner + outer) / 2;
    // Tuck the mulch edges slightly into the surrounding walls, below their tops.
    const s0 = a0 + endPad - 0.008 / mid;
    const s1 = a1 - endPad + 0.008 / mid;
    for (let i = 0; i < steps; i++) {
      const a = s0 + (s1 - s0) * i / steps;
      const b = s0 + (s1 - s0) * (i + 1) / steps;
      g.poly("mulch", [at(a, inner - 0.008), at(b, inner - 0.008), at(b, outer + 0.008), at(a, outer + 0.008)],
        0xffffff, [1, 1, 1, 1], 1.15);
    }
    const pad = 0.40 / mid;
    const span = a1 - a0 - 2 * pad;
    const count = Math.max(3, Math.round(span * mid / 0.62));
    const out: GardenPlant[] = [];
    for (let k = 0; k < count; k++) {
      const a = a0 + pad + span * (k + 0.5) / count;
      const center = at(a, mid);
      // local x follows the tangent; local z follows the radius
      const tx = -Math.sin(a), tz = Math.cos(a);
      const rx = Math.cos(a), rz = Math.sin(a);
      g.frame = (p) => v3(center.x + tx * p.x + rx * p.z, p.y, center.z + tz * p.x + rz * p.z);
      const kind = (k + this.seq) % 4;
      if (kind === 0) {
        shrub(g, r, 0, y, 0.02, 0.32, 0.60, 0.32, k % 2 ? 2 : 0, 0.85);
        out.push({ x: center.x, z: center.z, kind: "shrub", r: 0.32 });
      } else if (kind === 2) {
        fountainGrass(g, r, 0, y, 0.02, 0.32, 0.55, 28);
        out.push({ x: center.x, z: center.z, kind: "grass", r: 0.32 });
      } else {
        perennial(g, r, 0, y, -0.04, 0.32, 0.40, 0.31, (k + this.seq) % 4);
        out.push({ x: center.x, z: center.z, kind: "lavender", r: 0.32 });
      }
      groundcover(g, r, 0.25, y, kind % 2 ? 0.22 : -0.24, 0.15, 0.12, 2);
    }
    return out;
  }

  pot(x: number, y: number, z: number, radius: number) {
    const g = this.g;
    const r = seeded(36400 + this.seq++ * 89);
    const yaw = r() * TAU;
    g.frame = (p) => v3(x + Math.cos(yaw) * p.x + Math.sin(yaw) * p.z, y + p.y, z - Math.sin(yaw) * p.x + Math.cos(yaw) * p.z);
    const R = radius;

    // Single continuous turned-clay profile: foot, tapered body, rolled rim and inner wall.
    const profile: [number, number][] = [
      [0.00, -0.025],
      [0.64, -0.025],
      [0.68, 0.015],
      [0.69, 0.055],
      [0.665, 0.075],
      [0.69, 0.105],
      [0.91, 0.455],
      [0.94, 0.475],
      [1.035, 0.485],
      [1.065, 0.510],
      [1.075, 0.595],
      [1.050, 0.620],
      [0.935, 0.620],
      [0.905, 0.598],
      [0.885, 0.515],
    ];
    const seg = 40;
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, h0] = profile[k];
      const [r1, h1] = profile[k + 1];
      const rim = k >= 7 && k <= 12;
      const inner = k >= 13;
      const foot = k <= 3;
      const col = new THREE.Color(inner ? 0x8d5138 : rim ? 0xc08059 : foot ? 0x9e6043 : 0xb5724f);
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
        const light = (a: number) => {
          const world = a - yaw;
          const side = 0.91 + 0.09 * Math.cos(world - 0.6);
          if (k === 11) return 1.08;
          if (inner) return 0.78;
          if (k === 7 || k === 4) return side * 0.82;
          return side;
        };
        const p = (rr: number, h: number, a: number) => v3(Math.cos(a) * rr * R, h, Math.sin(a) * rr * R);
        const s0 = light(a0), s1 = light(a1);
        g.poly("terra", [p(r0, h0, a0), p(r1, h1, a1), p(r1, h1, a0)], col, [s0, s1, s0]);
        if (r0 !== 0) g.poly("terra", [p(r0, h0, a0), p(r0, h0, a1), p(r1, h1, a1)], col, [s0, s1, s1]);
      }
    }
    const soilY = 0.545;
    // inner wall radius at soil height, plus a small tuck into the clay
    const soilR = R * 0.899;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
      g.poly("mulch", [v3(0, soilY, 0), v3(Math.cos(a1) * soilR, soilY, Math.sin(a1) * soilR), v3(Math.cos(a0) * soilR, soilY, Math.sin(a0) * soilR)],
        0xffffff, [1, 1, 1], 1.15);
    }

    // Multi-stem olive-style shrub: short forking trunk disappearing into a full crown.
    const base = v3(0, soilY - 0.025, 0);
    const fork = v3(0.015, soilY + 0.25, -0.01);
    g.branch(base, fork, 0.047, 0.034, 0x756047, 9);
    const olive = [0x465f3c, 0x536d43, 0x627c4b, 0x718a55, 0x829765];
    const clusters: [number, number, number, number, number, number][] = [
      [0.00, 1.20, 0.00, 0.38, 0.29, 0.37],
      [0.28, 1.02, 0.08, 0.30, 0.25, 0.29],
      [-0.27, 1.03, 0.12, 0.30, 0.26, 0.29],
      [0.04, 1.02, -0.28, 0.30, 0.25, 0.28],
      [-0.06, 0.98, 0.28, 0.30, 0.23, 0.27],
      [0.19, 1.31, -0.10, 0.27, 0.22, 0.26],
      [-0.20, 1.29, 0.08, 0.27, 0.23, 0.26],
      [0.00, 0.91, 0.00, 0.30, 0.18, 0.29],
    ];
    clusters.forEach(([cx, cy, cz, rx, ry, rz], i) => {
      const end = v3(cx * 0.85, cy - 0.08, cz * 0.85);
      if (i < 5) g.branch(fork, end, 0.025, 0.012, 0x756047, 6);
      lobe(g, r, v3(cx, cy, cz), rx, ry, rz, olive, 0.85, true);
    });

    // Underplanting fills the pot around the trunk and softens the rim.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      const px = Math.cos(a) * R * 0.53, pz = Math.sin(a) * R * 0.53;
      if (i % 2 === 0) {
        perennial(g, r, px, soilY, pz, 0.15, 0.23, 0.15, i === 2 ? 2 : 0);
      } else {
        fountainGrass(g, r, px, soilY, pz, 0.16, 0.34, 16);
      }
    }
    groundcover(g, r, 0, soilY, 0, 0.20, 0.20, 1);
  }

  build(parent: THREE.Object3D) {
    this.g.build(parent);
  }
}
