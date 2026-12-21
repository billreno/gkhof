import * as THREE from "three";

/**
 * Lush, sunlit museum-park lawn texture for the exterior ground.
 *
 * Procedural and fully tileable: every noise lattice wraps on the tile and every
 * blade / clover fleck is drawn with its periodic copies, so repeats show no
 * seams. One tile covers TILE_M x TILE_M metres and is laid out in world metres
 * through mesh UVs, so the grain keeps the same natural scale on every surface.
 *
 * Layers (subtle, never garish):
 *  - broad sunlit / shaded meadow patches,
 *  - soft alternating mowing bands (light and dark passes, ~2.4 m wide),
 *  - fine organic grass-blade grain (short directional strokes),
 *  - warm sunlit clover / meadow highlights and deeper healthy turf shadows.
 *
 * The lawn material is unlit (MeshBasicMaterial), exactly like the rest of the
 * outdoor scenery, so the colours baked here are what the visitor sees: they are
 * tuned to read as a rich, warm, healthy green rather than the former flat pale
 * olive 0xa9c48a, while staying in the same family as the striped pitch turf
 * (0x86b36e / 0x97bf80) so the playing surfaces sit naturally in the lawn.
 */

export const LAWN_TILE_M = 9.6; // metres per texture repeat (4 mowing bands of 2.4 m)
const SIZE = 1024;

/** Average lawn colour (for distant scenery that blends into the lawn). */
export const LAWN_AVG = 0x77a450;

type RGB = [number, number, number];
const BASE: RGB = [118, 166, 80];
const DEEP: RGB = [62, 104, 48]; // healthy turf shadow
const SUN: RGB = [160, 194, 98]; // warm sunlit meadow highlight
const CLOVER: RGB = [176, 202, 112]; // warm clover flecks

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

const fade = (t: number) => t * t * (3 - 2 * t);
const wrap = (i: number, p: number) => ((i % p) + p) % p;

/** Periodic value noise on a px x py lattice over the unit square. */
function lattice(px: number, py: number, rand: () => number) {
  const v = new Float32Array(px * py);
  for (let i = 0; i < v.length; i++) v[i] = rand();
  return (x: number, y: number) => {
    const fx = x * px;
    const fy = y * py;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fade(fx - x0);
    const ty = fade(fy - y0);
    const a = v[wrap(y0, py) * px + wrap(x0, px)];
    const b = v[wrap(y0, py) * px + wrap(x0 + 1, px)];
    const c = v[wrap(y0 + 1, py) * px + wrap(x0, px)];
    const d = v[wrap(y0 + 1, py) * px + wrap(x0 + 1, px)];
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  };
}

let cachedPixels: Uint8ClampedArray | null = null;
let cachedPitchPixels: Uint8ClampedArray | null = null;

/** Generates the tile pixels (RGBA, SIZE x SIZE). Exported for audits. */
export function lawnPixels(size = SIZE): Uint8ClampedArray {
  return lawnPixelsMode(size, false);
}

/**
 * Playing-surface variant of the same lawn: identical organic washed grain,
 * meadow patches and blade strokes, but with the lawn's soft 2.4 m passes
 * replaced by clearly readable, freshly cut stadium mowing bands (two 4.8 m
 * bands per 9.6 m tile, running along the tile's v axis, i.e. across the
 * field width, alternating along the field length). The bands are a gentle
 * light/dark cut-direction shift of the same green, with a slight warm/cool
 * hue lean, and the turf is nudged a touch fresher so the pitch reads as a
 * maintained playing surface while staying in the lawn's colour family.
 */
export function pitchPixels(size = SIZE): Uint8ClampedArray {
  return lawnPixelsMode(size, true);
}

export const PITCH_BAND_M = LAWN_TILE_M / 2; // 4.8 m stadium mowing bands

function lawnPixelsMode(size: number, pitchMode: boolean): Uint8ClampedArray {
  if (!pitchMode && cachedPixels && size === SIZE) return cachedPixels;
  if (pitchMode && cachedPitchPixels && size === SIZE) return cachedPitchPixels;
  const rand = mulberry32(0x6a55);
  const n1 = lattice(3, 3, rand);
  const n2 = lattice(7, 5, rand);
  const n3 = lattice(13, 17, rand);
  const n4 = lattice(29, 23, rand);
  const grain = lattice(160, 160, rand);
  const out = new Uint8ClampedArray(size * size * 4);
  const bands = 4;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      // broad meadow patches: -1..1
      const patch = (n1(u, v) - 0.5) * 1.2 + (n2(u, v) - 0.5) * 0.7 + (n3(u, v) - 0.5) * 0.35;
      // soft mowing bands along u (alternating mower passes), edges feathered
      const b = u * bands;
      const mow = pitchMode
        ? Math.tanh(Math.sin(u * Math.PI * 2) * 7.0) * 0.5 * (0.9 + 0.2 * n4(u, v)) // 2 bands / tile, crisp-ish edges
        : Math.tanh(Math.sin(b * Math.PI * 2) * 2.2) * 0.5 * (0.8 + 0.4 * n4(u, v));
      // fine grain
      const g = (grain(u, v) - 0.5) * 0.5;
      const t = pitchMode ? patch * 0.42 + mow * 0.27 + g * 0.25 : patch * 0.55 + mow * 0.22 + g * 0.25;
      const i = (y * size + x) * 4;
      for (let k = 0; k < 3; k++) {
        out[i + k] = t >= 0 ? BASE[k] + (SUN[k] - BASE[k]) * Math.min(1, t) : BASE[k] + (DEEP[k] - BASE[k]) * Math.min(1, -t);
      }
      if (pitchMode) {
        // freshly cut, slightly fresher turf; alternate bands lean faintly warm / cool
        const band = Math.floor(u * 2) % 2 === 0 ? 1 : -1;
        out[i] = out[i] * 1.03 + band * mow * 3.0;
        out[i + 1] = out[i + 1] * 1.045 + 2;
        out[i + 2] = out[i + 2] * 1.0 - band * mow * 3.0;
      }
      out[i + 3] = 255;
    }
  }

  // Fine grass-blade strokes and clover flecks, drawn with periodic copies.
  const put = (x: number, y: number, c: RGB, a: number) => {
    const xi = wrap(Math.round(x), size);
    const yi = wrap(Math.round(y), size);
    const i = (yi * size + xi) * 4;
    for (let k = 0; k < 3; k++) out[i + k] = out[i + k] * (1 - a) + c[k] * a;
  };
  const blades = Math.round(size * size * 0.05);
  for (let n = 0; n < blades; n++) {
    const x0 = rand() * size;
    const y0 = rand() * size;
    const band = Math.floor((x0 / size) * (pitchMode ? 2 : bands));
    // blades lean with the mowing direction of their band (alternating passes)
    const dir = (band % 2 === 0 ? 1 : -1) * 0.38 + (rand() - 0.5) * 0.5;
    const len = 3 + rand() * 5;
    const light = rand() < 0.5;
    const c: RGB = light ? [Math.min(255, SUN[0] + 14), Math.min(255, SUN[1] + 12), SUN[2] + 4] : DEEP;
    const a = light ? 0.2 + rand() * 0.18 : 0.22 + rand() * 0.2;
    const dx = Math.sin(dir);
    const dy = Math.cos(dir);
    for (let s = 0; s < len; s++) put(x0 + dx * s, y0 + dy * s, c, a * (1 - (s / len) * 0.5));
  }
  const clover = Math.round(size * size * 0.0012);
  for (let n = 0; n < clover; n++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 1.5 + rand() * 2.2;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > r) continue;
        put(cx + dx, cy + dy, CLOVER, 0.32 * (1 - d / (r + 0.5)));
      }
    }
  }
  if (size === SIZE) {
    if (pitchMode) cachedPitchPixels = out;
    else cachedPixels = out;
  }
  return out;
}

let cachedTex: THREE.CanvasTexture | null = null;
let cachedPitchTex: THREE.CanvasTexture | null = null;

/** Shared lawn texture in world-metre UVs (repeat = 1 / LAWN_TILE_M). */
export function lawnTexture(): THREE.CanvasTexture {
  if (cachedTex) return cachedTex;
  const cv = document.createElement("canvas");
  cv.width = SIZE;
  cv.height = SIZE;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(SIZE, SIZE);
  img.data.set(lawnPixels());
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / LAWN_TILE_M, 1 / LAWN_TILE_M);
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  cachedTex = tex;
  return tex;
}

/**
 * Rewrites a flat ground geometry's UVs to world-metre coordinates in the
 * outdoor local frame (x, z), accounting for the mesh's own offset and the
 * standard -90 deg X rotation used for ground planes. Neighbouring lawn
 * surfaces then share one continuous texture with no visible joins.
 */
export function lawnWorldUVs(geo: THREE.BufferGeometry, offX = 0, offZ = 0): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    // ground planes are rotated -PI/2 about X: local (x, y) -> (x, -z)
    uv[i * 2] = pos.getX(i) + offX;
    uv[i * 2 + 1] = -(pos.getY(i)) + offZ;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function makeTexture(pixels: Uint8ClampedArray): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = SIZE;
  cv.height = SIZE;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(SIZE, SIZE);
  img.data.set(pixels);
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / LAWN_TILE_M, 1 / LAWN_TILE_M);
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

/** Shared pitch-turf texture (washed lawn grain + stadium mowing bands), world-metre UVs. */
export function pitchTexture(): THREE.CanvasTexture {
  if (!cachedPitchTex) cachedPitchTex = makeTexture(pitchPixels());
  return cachedPitchTex;
}

/** Unlit pitch-turf material (same shading model as the lawn). */
export function pitchMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: pitchTexture() });
}

/**
 * Like lawnWorldUVs, but for a ground plane whose ancestor chain scales it
 * (e.g. the GK Wars pitch group, scaled 1.15). `scale` converts geometry
 * units to outdoor-local metres and (offX, offZ) is the plane origin in the
 * outdoor local frame, so the grain continues straight out of the lawn.
 */
export function lawnWorldUVsScaled(geo: THREE.BufferGeometry, scale: number, offX = 0, offZ = 0): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) * scale + offX;
    uv[i * 2 + 1] = -pos.getY(i) * scale + offZ;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Unlit lawn material (matches the outdoor scenery shading model). */
export function lawnMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: lawnTexture() });
}
