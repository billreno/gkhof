import * as THREE from "three";

/**
 * Option D — "Sunburst Arch & Inductee Ribbon": a curved mural on the left-wall
 * alcove behind the twin Golden Gloves plinth (between the Pioneers and 2000s).
 *
 * The alcove wall is NOT a circular rotunda: it is the main hall's left wall,
 * bowed out by ALCOVE_BAYS (side 1, s 27.4–36.2, +2.85 m). So the mural is a
 * strip that follows that wall, sampled exactly like hall.ts frameAt().
 *
 * Span (path parameter s): 27.75 → 35.38, i.e. ~0.12 m after the right edge of
 * the 1999 portrait and ~0.23 m before the left edge of the "2000" letters.
 * Wall arc length ≈ 10.235 m; height BASE (0.16) → CEILING (3.68) = 3.52 m.
 * Texture: art/gloves-backdrop.jpg, 4096×1409 (matches 10.235 : 3.52).
 */

const S0 = 27.75;
const S1 = 35.38;
const BASE = 0.16;
const CEILING = 3.68;
/** Distance in front of the wall (same as the entrance mural), avoids z-fighting. */
const OFFSET = 0.012;
const ART_URL = import.meta.env.BASE_URL + "art/gloves-backdrop.webp";

/**
 * Billy asked to keep the black band on either side of the Golden Gloves arch but
 * drop the white year labels (1990, 2000, 2010, 2020, 2025) printed on it and the
 * orange dots under it. Both the band and the wall below it are flat colours in
 * art/gloves-backdrop.jpg (4096x1409), so the labels/dots are painted out with the
 * surrounding flat colour at load time; the band and its brass edge trim stay intact.
 * Rectangles are [x, y, w, h] in source-image pixels.
 */
const BAND_INK = "#1e1915";
const WALL_INK = "#f5f1e6";
const YEAR_RECTS: [number, number, number, number][] = [
  [262, 914, 198, 90], // 1990
  [879, 914, 215, 90], // 2000
  [3079, 914, 199, 90], // 2010
  [3424, 914, 213, 90], // 2020
  [3768, 914, 214, 90], // 2025
];
const DOT_RECTS: [number, number, number, number][] = [
  [344, 1070, 38, 38],
  [968, 1070, 39, 38],
  [3160, 1081, 38, 38],
  [3512, 1081, 39, 38],
  [3856, 1081, 39, 38],
];

function cleanBand(tex: THREE.Texture): THREE.Texture {
  const img = tex.image as HTMLImageElement | undefined;
  if (!img || !img.width || !img.height) return tex;
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return tex;
  ctx.drawImage(img, 0, 0);
  // Art is authored at 4096x1409; scale rects if a different size is ever served.
  const sx = img.width / 4096;
  const sy = img.height / 1409;
  const paint = (rects: [number, number, number, number][], color: string) => {
    ctx.fillStyle = color;
    for (const [x, y, w, h] of rects) ctx.fillRect(x * sx, y * sy, w * sx, h * sy);
  };
  paint(YEAR_RECTS, BAND_INK);
  paint(DOT_RECTS, WALL_INK);
  const out = new THREE.CanvasTexture(canvas);
  out.colorSpace = tex.colorSpace;
  out.anisotropy = tex.anisotropy;
  out.wrapS = tex.wrapS;
  out.wrapT = tex.wrapT;
  tex.dispose();
  return out;
}

type Pt = { x: number; z: number };

function centerPath(s: number): Pt {
  return { x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4), z: -s };
}

function leftDir(s: number): Pt {
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, -1) || 1;
  // lx = tz, lz = -tx with tz = -1/len, tx = dx/len
  return { x: -1 / len, z: -dx / len };
}

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function leftHalf(s: number): number {
  let h: number;
  if (s <= 4.5) h = 4.55;
  else if (s >= 9.2) h = 2.38;
  else h = 4.55 + (2.38 - 4.55) * smoothstep((s - 4.5) / 4.7);
  const d = (s - 31.8) / 4.4;
  if (Math.abs(d) < 1) {
    const c = Math.cos((d * Math.PI) / 2);
    h += 2.85 * c * c;
  }
  return h;
}

/** Point on the left alcove wall at s, moved `off` metres into the hall. */
function wallPoint(s: number, off: number): Pt {
  const p = centerPath(s);
  const l = leftDir(s);
  const h = leftHalf(s) - off;
  return { x: p.x + l.x * h, z: p.z + l.z * h };
}

/** hall.ts builds the main wall from straight segments between rings every RING_STEP. */
const RING_STEP = 0.42;

/** Inward unit normal of the built (polyline) wall segment k (rings k..k+1). */
function segNormal(k: number): Pt {
  const p0 = wallPoint(k * RING_STEP, 0);
  const p1 = wallPoint((k + 1) * RING_STEP, 0);
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  const len = Math.hypot(dx, dz) || 1;
  let nx = -dz / len;
  let nz = dx / len;
  const c = centerPath((k + 0.5) * RING_STEP);
  if ((c.x - p0.x) * nx + (c.z - p0.z) * nz < 0) {
    nx = -nx;
    nz = -nz;
  }
  return { x: nx, z: nz };
}

/**
 * Point on the wall as actually built (straight segments between rings), moved
 * OFFSET into the hall. Following the smooth curve instead let the flat wall
 * segments poke through the mural as vertical stripes where the alcove bows most.
 */
function builtWallPoint(s: number): Pt {
  const k = Math.floor(s / RING_STEP + 1e-9);
  const t = s / RING_STEP - k;
  const p0 = wallPoint(k * RING_STEP, 0);
  const p1 = wallPoint((k + 1) * RING_STEP, 0);
  let n = segNormal(k);
  if (t < 1e-6) {
    // On a ring vertex: miter between the two neighbouring segments.
    const m = segNormal(k - 1);
    const mx = n.x + m.x;
    const mz = n.z + m.z;
    const ml = Math.hypot(mx, mz) || 1;
    const cos = (mx / ml) * n.x + (mz / ml) * n.z || 1;
    n = { x: mx / ml / cos, z: mz / ml / cos };
  }
  return { x: p0.x + (p1.x - p0.x) * t + n.x * OFFSET, z: p0.z + (p1.z - p0.z) * t + n.z * OFFSET };
}

export function buildGlovesBackdrop(): THREE.Group {
  const group = new THREE.Group();
  group.name = "glovesBackdrop";

  // Uniform samples plus every ring vertex, so the strip never cuts behind a wall corner.
  const N = Math.max(8, Math.ceil((S1 - S0) / 0.1));
  const ss: number[] = [];
  for (let i = 0; i <= N; i++) ss.push(S0 + ((S1 - S0) * i) / N);
  for (let k = Math.ceil(S0 / RING_STEP); k * RING_STEP < S1; k++) ss.push(k * RING_STEP);
  ss.sort((x, y) => x - y);
  const uniq = ss.filter((v, i) => i === 0 || v - ss[i - 1] > 1e-4);
  const pts: Pt[] = uniq.map((v) => builtWallPoint(v));
  const arcs = [0];
  for (let i = 1; i < pts.length; i++) {
    arcs.push(arcs[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  }
  const L = arcs[arcs.length - 1];

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    // Facing the left wall, increasing s runs left → right for the visitor.
    const u = arcs[i] / L;
    pos.push(p.x, BASE, p.z, p.x, CEILING, p.z);
    uv.push(u, 0, u, 1);
    if (i > 0) {
      const n = i * 2;
      idx.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  // Starts as the wall colour so nothing flashes before the texture arrives.
  const mat = new THREE.MeshBasicMaterial({
    color: 0xd6c7b0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "glovesBackdropMural";
  group.add(mesh);

  new THREE.TextureLoader().load(ART_URL, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    mat.map = cleanBand(tex);
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
  });

  group.userData.length = L;
  return group;
}
