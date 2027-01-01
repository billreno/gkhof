import * as THREE from "three";
import { IS_MOBILE_TIER, releaseCanvasAfterUpload } from "./mobileTier";

/**
 * 4A "Sleek Tighter-Margin Two-Step Walnut" inductee plaques.
 *
 * Every inductee portrait hangs as the clean card cutout (black outline, portrait,
 * orange name bar and floating ES 'XX medal; no off-white border, no header) on a
 * two-step beveled dark walnut plaque: an outer chamfered walnut slab stepping up
 * to a raised, chamfered inner walnut panel, with tight margins around the card.
 *
 * Layering in card-local space (card plane at z = 0, wall surface at z = -WALL_GAP):
 *   plaque back (buried 2 cm in the wall)  -0.080
 *   wall drop shadow                       -0.031  (wall + 0.029; above the portrait thread at wall + 0.024)
 *   outer slab sides top / chamfer foot    -0.030
 *   outer slab flat face                   -0.014
 *   inner panel flat face                  -0.004
 *   card cutout                             0.000
 * All materials are unlit MeshBasicMaterial like the rest of the hall; the bevel
 * lighting is baked into vertex colours from each face's normal.
 */

/** The card art is 700 x 954; the clean cutout is this crop of it. */
const SRC_W = 700;
const SRC_H = 954;
const CUT_X = 61;
const CUT_Y = 149;
const CUT_PX_W = 598;
const CUT_PX_H = 745;

/** Distance from the wall surface to the card plane (matches the existing hang depth). */
const WALL_GAP = 0.06;

/** 4A proportions (from the approved mockup, plaque 1120 x 1400 around a 960 px wide cutout). */
const PLAQUE_W_RATIO = 1120 / 960;
const PLAQUE_H_RATIO = 1400 / 1196;
const STEP_RATIO = 54 / 960;
const OUTER_BEVEL_RATIO = 24 / 960;
const INNER_BEVEL_RATIO = 20 / 960;

const Z_BACK = -0.08;
const Z_OUTER = -0.014;
const OUTER_BEVEL_D = 0.016;
const Z_INNER = -0.004;
const INNER_BEVEL_D = 0.007;
const Z_WALL_SHADOW = -WALL_GAP + 0.029;
const Z_CARD_SHADOW = -0.0032;

/** Grain tile size in metres (texture repeats every this many metres). */
const GRAIN_W = 0.9;
const GRAIN_H = 1.8;

/** Light from the upper left, in front (plaque-local). */
const LIGHT = new THREE.Vector3(-0.35, 0.6, 0.72).normalize();

type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;

/** Size of the clean cutout for a card drawn cardW x cardH (full card art size). */
export function cutoutSize(cardW: number, cardH: number): { w: number; h: number } {
  return { w: cardW * (CUT_PX_W / SRC_W), h: cardH * (CUT_PX_H / SRC_H) };
}

/** Outer plaque size around a cutout of width cw / height ch. */
export function plaqueSize(cw: number, ch: number): { w: number; h: number } {
  return { w: cw * PLAQUE_W_RATIO, h: ch * PLAQUE_H_RATIO };
}

// ---------------------------------------------------------------- textures

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let walnutTex: THREE.CanvasTexture | null = null;
/** Procedural dark walnut: straight vertical grain with gentle waves, pores and soft figure. Tileable. */
export function walnutTexture(): THREE.CanvasTexture {
  if (walnutTex) return walnutTex;
  const W = 512;
  const H = 1024;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const rand = rng(41190);
  const img = g.createImageData(W, H);
  // Grain lines: a periodic function of x displaced by a smooth, tileable wave of y.
  type Wave = { f: number; a: number; p: number };
  const warp: Wave[] = [];
  for (let k = 0; k < 6; k++) warp.push({ f: 1 + Math.floor(rand() * 4), a: (2 + rand() * 7) / (k + 1), p: rand() * 6.283 });
  const lines: Wave[] = [];
  for (let k = 0; k < 14; k++) lines.push({ f: 6 + Math.floor(rand() * 60), a: (0.4 + rand()) / Math.sqrt(k + 1), p: rand() * 6.283 });
  const figure: { fx: number; fy: number; a: number; p: number }[] = [];
  for (let k = 0; k < 10; k++) figure.push({ fx: Math.floor(rand() * 4), fy: 1 + Math.floor(rand() * 5), a: 0.5 + rand(), p: rand() * 6.283 });
  // Per-column pore noise (fine dark streaks), tileable in x.
  const pores = new Float32Array(W);
  for (let x = 0; x < W; x++) pores[x] = rand();
  const base = [72, 47, 29];
  let i = 0;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    let dx = 0;
    for (const w of warp) dx += w.a * Math.sin(2 * Math.PI * w.f * v + w.p);
    for (let x = 0; x < W; x++) {
      const u = (x + dx) / W;
      let gl = 0;
      for (const l of lines) gl += l.a * Math.sin(2 * Math.PI * l.f * u + l.p);
      let fg = 0;
      for (const f of figure) fg += f.a * Math.sin(2 * Math.PI * (f.fx * (x / W) + f.fy * v) + f.p);
      const xi = (((x + Math.round(dx)) % W) + W) % W;
      const pore = pores[xi] > 0.86 ? -0.1 * (pores[xi] - 0.86) / 0.14 : 0;
      const k = 1 + 0.085 * gl + 0.035 * fg + pore + (rand() - 0.5) * 0.035;
      img.data[i++] = Math.max(0, Math.min(255, base[0] * k * 1.02));
      img.data[i++] = Math.max(0, Math.min(255, base[1] * k));
      img.data[i++] = Math.max(0, Math.min(255, base[2] * k * 0.97));
      img.data[i++] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  walnutTex = tex;
  return tex;
}

function softRectTexture(key: string, wPx: number, hPx: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const hit = shadowCache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = wPx;
  cv.height = hPx;
  draw(cv.getContext("2d")!, wPx, hPx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  shadowCache.set(key, tex);
  return tex;
}
const shadowCache = new Map<string, THREE.CanvasTexture>();

/** Soft blurred-rectangle shadow: the plane is (w + 2 pad) x (h + 2 pad); the rect is offset (ox, oy) in metres. */
function rectShadow(key: string, w: number, h: number, pad: number, ox: number, oy: number, blur: number, alpha: number, holeInset = -1): THREE.CanvasTexture {
  const ppm = 256;
  const W = Math.round((w + pad * 2) * ppm);
  const H = Math.round((h + pad * 2) * ppm);
  return softRectTexture(key, W, H, (g) => {
    g.clearRect(0, 0, W, H);
    g.filter = "blur(" + Math.round(blur * ppm) + "px)";
    g.fillStyle = "rgba(40,26,16," + alpha + ")";
    g.fillRect((pad + ox) * ppm, (pad - oy) * ppm, w * ppm, h * ppm);
    g.filter = "none";
    if (holeInset >= 0) {
      // Shadow only matters around the object; clear the middle (hidden anyway) to keep it light.
      g.clearRect((pad + holeInset) * ppm, (pad + holeInset) * ppm, (w - holeInset * 2) * ppm, (h - holeInset * 2) * ppm);
    }
  });
}

let maskPromise: Promise<HTMLImageElement> | null = null;
/** Alpha mask of the clean cutout silhouette (598 x 745), shared by every card (all cards use one template). */
function cutoutMask(): Promise<HTMLImageElement> {
  if (!maskPromise) {
    maskPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = import.meta.env.BASE_URL + "cards/cutout-mask.png";
    });
  }
  return maskPromise;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * Load a card image and return the clean cutout as a transparent texture: the crop
 * inside the black outline (plus the floating ES 'XX medal), with the off-white
 * border and header masked away.
 */
export async function loadCutoutTexture(url: string, anisotropy = 8): Promise<THREE.CanvasTexture> {
  const [img, mask] = await Promise.all([loadImage(url), cutoutMask()]);
  const S = IS_MOBILE_TIER ? 384 / Math.max(CUT_PX_W, CUT_PX_H) : 1; // native card resolution on desktop; compact on mobile
  const cv = document.createElement("canvas");
  cv.width = Math.round(CUT_PX_W * S);
  cv.height = Math.round(CUT_PX_H * S);
  const g = cv.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const sx = img.naturalWidth / SRC_W;
  const sy = img.naturalHeight / SRC_H;
  g.drawImage(img, CUT_X * sx, CUT_Y * sy, CUT_PX_W * sx, CUT_PX_H * sy, 0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(mask, 0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "source-over";
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = IS_MOBILE_TIER ? 1 : anisotropy;
  if (IS_MOBILE_TIER) tex.userData.__mobilePortrait = true;
  releaseCanvasAfterUpload(tex);
  return tex;
}

/** Put a loaded cutout texture on a card material (transparent outside the silhouette). */
export function applyCutout(mat: THREE.MeshBasicMaterial, tex: THREE.Texture): void {
  mat.map = tex;
  mat.color.set(0xffffff);
  mat.transparent = true;
  mat.alphaTest = 0.04;
  mat.opacity = 1;
  mat.needsUpdate = true;
}

/** Material for a card cutout before its art arrives (invisible, so no placeholder rectangle shows). */
export function cutoutCardMaterial(): THREE.MeshBasicMaterial {
  // Depth bias toward the viewer: the cutout card sits only 4 mm in front of the inner panel
  // face and 2 mm in front of its own drop shadow, so bias its depth forward to keep it clearly
  // separated from both at hallway distances (position unchanged).
  return new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
}

// ---------------------------------------------------------------- geometry

function shadeFor(n: THREE.Vector3): number {
  const d = n.dot(LIGHT);
  return Math.min(1.24, Math.max(0.5, 1 + (d - LIGHT.z) * 1.05));
}

/**
 * Rectangular slab with a chamfered front edge: flat face (w - 2b) x (h - 2b) at zFront,
 * four chamfer faces down to the full w x h outline at zFront - bd, and four straight
 * sides back to zBack. Planar UVs in metres / grain tile, offset per plaque.
 */
function chamferSlab(w: number, h: number, b: number, bd: number, zFront: number, zBack: number, uOff: number, vOff: number, sheen: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const hw = w / 2;
  const hh = h / 2;
  const iw = hw - b;
  const ih = hh - b;
  const zc = zFront - bd;
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const quad = (p: number[][], uvs: number[][] | null, shadeOverride?: number[]) => {
    // p: 4 corners counter-clockwise seen from outside.
    e1.set(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]);
    e2.set(p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]);
    n.crossVectors(e1, e2).normalize();
    const s = shadeFor(n);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(p[k][0], p[k][1], p[k][2]);
      const t = uvs ? uvs[k] : [(p[k][0] + uOff) / GRAIN_W, (p[k][1] + vOff) / GRAIN_H];
      uv.push(t[0], t[1]);
      const c = shadeOverride ? shadeOverride[k] : s;
      col.push(c, c, c);
    }
  };
  // Front flat face, with a faint satin sheen (lighter toward the upper left).
  const f = [[-iw, -ih, zFront], [iw, -ih, zFront], [iw, ih, zFront], [-iw, ih, zFront]];
  quad(f, null, [1 - sheen * 0.4, 1 - sheen, 1 + sheen * 0.2, 1 + sheen]);
  // Chamfers: bottom, right, top, left.
  quad([[-hw, -hh, zc], [hw, -hh, zc], [iw, -ih, zFront], [-iw, -ih, zFront]], null);
  quad([[hw, -hh, zc], [hw, hh, zc], [iw, ih, zFront], [iw, -ih, zFront]], null);
  quad([[hw, hh, zc], [-hw, hh, zc], [-iw, ih, zFront], [iw, ih, zFront]], null);
  quad([[-hw, hh, zc], [-hw, -hh, zc], [-iw, -ih, zFront], [-iw, ih, zFront]], null);
  // Sides (end grain-ish UVs along the edge).
  const sideUV = (a: number, b2: number) => [[a, 0], [b2, 0], [b2, 0.03], [a, 0.03]];
  quad([[-hw, -hh, zBack], [hw, -hh, zBack], [hw, -hh, zc], [-hw, -hh, zc]], sideUV(-hw / GRAIN_W, hw / GRAIN_W));
  quad([[hw, -hh, zBack], [hw, hh, zBack], [hw, hh, zc], [hw, -hh, zc]], sideUV(-hh / GRAIN_W, hh / GRAIN_W));
  quad([[hw, hh, zBack], [-hw, hh, zBack], [-hw, hh, zc], [hw, hh, zc]], sideUV(hw / GRAIN_W, -hw / GRAIN_W));
  quad([[-hw, hh, zBack], [-hw, -hh, zBack], [-hw, -hh, zc], [-hw, hh, zc]], sideUV(hh / GRAIN_W, -hh / GRAIN_W));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

let cardShadowTex: Promise<THREE.CanvasTexture> | null = null;
/** Soft shadow of the cutout silhouette cast onto the inner panel (down-right). */
function cutoutShadowTexture(): Promise<THREE.CanvasTexture> {
  if (!cardShadowTex) {
    cardShadowTex = cutoutMask().then((mask) => {
      const pad = 40;
      const cv = document.createElement("canvas");
      cv.width = CUT_PX_W + pad * 2;
      cv.height = CUT_PX_H + pad * 2;
      const g = cv.getContext("2d")!;
      const tint = document.createElement("canvas");
      tint.width = CUT_PX_W;
      tint.height = CUT_PX_H;
      const tg = tint.getContext("2d")!;
      tg.drawImage(mask, 0, 0);
      tg.globalCompositeOperation = "source-in";
      tg.fillStyle = "rgb(18,10,5)";
      tg.fillRect(0, 0, CUT_PX_W, CUT_PX_H);
      g.filter = "blur(7px)";
      g.globalAlpha = 0.55;
      g.drawImage(tint, pad + 5, pad + 9);
      g.filter = "blur(18px)";
      g.globalAlpha = 0.32;
      g.drawImage(tint, pad + 9, pad + 17);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
  }
  return cardShadowTex;
}

/**
 * Curved rotunda wall: the wall drop shadow is a flat plane behind the plaque, but on the
 * curved wall a flat plane tangent at its centre swings back toward the wall at its left and
 * right edges (by the sagitta x^2 / 2R). For the wide shadow plane (plaque + 0.16 m pad each
 * side) that swing is ~49 mm, more than its 31 mm standoff behind the card, so the outer
 * ~0.16 m strips of every shadow plane passed through the curved wall (and through the
 * charcoal portrait band 19 mm in front of it). Where the shadow crosses those surfaces it is
 * nearly coplanar with them, which reads as shimmering / flickering, worst from far down the
 * hallway where depth precision is lowest.
 *
 * Fix: keep the shadow's centre where it was and bend the plane so it follows the wall,
 * staying the same distance in front of the curved wall at every
 * lateral offset (the shadow texture is unchanged; UVs are kept).
 */
function curveShadowToWall(
  shadow: THREE.Mesh,
  w: number,
  h: number,
  curve: { cardR: number; wallR: number; shadowStandoff?: number },
  trackGeo: TrackGeo,
): void {
  const SEG = 32;
  const geo = trackGeo(new THREE.PlaneGeometry(w, h, SEG, 1));
  const pos = geo.getAttribute("position");
  const { cardR, wallR } = curve;
  // Shadow plane standoff in front of the wall, measured at the plaque centre.
  const standoff = curve.shadowStandoff ?? wallR - (cardR - Z_WALL_SHADOW);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    // Wall surface, measured along the plaque normal from the rotunda centre: sqrt(R^2 - x^2).
    const wallOut = Math.sqrt(Math.max(wallR * wallR - x * x, 0));
    // Flat plane would sit at outward offset cardR + Z_WALL_SHADOW; follow the wall instead.
    const want = wallOut - standoff;
    pos.setZ(i, cardR - want);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  shadow.geometry = geo;
  shadow.position.set(0, 0, 0);
}

/**
 * Hang a 4A two-step walnut plaque behind a card mesh. The card mesh must be a plane
 * of the cutout size (see cutoutSize), facing the room along its local +z, with the wall
 * WALL_GAP behind it. Everything is added as children of the card, so it follows the
 * card's position and yaw; none of it is pickable (the card stays the click target).
 */
export function mountPlaque(card: THREE.Mesh, cw: number, ch: number, seed: number, trackGeo: TrackGeo, trackMat: TrackMat, opts: { cardShadow?: boolean; curvedWall?: { cardR: number; wallR: number; shadowStandoff?: number }; backExtend?: number } = {}): THREE.Group {
  const group = new THREE.Group();
  group.name = "plaque4A";
  const { w: pw, h: ph } = plaqueSize(cw, ch);
  const step = cw * STEP_RATIO;
  const ob = cw * OUTER_BEVEL_RATIO;
  const ib = cw * INNER_BEVEL_RATIO;
  const r = rng(seed * 7919 + 13);
  const uOff = r() * GRAIN_W;
  const vOff = r() * GRAIN_H;
  const wood = trackMat(new THREE.MeshBasicMaterial({ map: walnutTexture(), vertexColors: true }));
  const woodInner = trackMat(new THREE.MeshBasicMaterial({ map: walnutTexture(), vertexColors: true, color: 0xffffff }));
  woodInner.color.setRGB(1.06, 1.06, 1.06);

  // Wall drop shadow (soft, down and to the right), just in front of the portrait thread.
  const pad = 0.16;
  const wallShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(pw + pad * 2, ph + pad * 2)),
    trackMat(new THREE.MeshBasicMaterial({ map: rectShadow("wall:" + pw.toFixed(3) + "x" + ph.toFixed(3), pw, ph, pad, 0.018, -0.04, 0.045, 0.5), transparent: true, depthWrite: false })),
  );
  wallShadow.position.set(0, 0, Z_WALL_SHADOW);
  wallShadow.renderOrder = 1;
  {
    const m = wallShadow.material as THREE.MeshBasicMaterial;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -2;
  }
  if (opts.curvedWall) curveShadowToWall(wallShadow, pw + pad * 2, ph + pad * 2, opts.curvedWall, trackGeo);
  group.add(wallShadow);

  const outer = new THREE.Mesh(trackGeo(chamferSlab(pw, ph, ob, OUTER_BEVEL_D, Z_OUTER, Z_BACK - (opts.backExtend ?? 0), uOff, vOff, 0.05)), wood);
  outer.name = "plaqueOuter";
  group.add(outer);

  // Inner raised panel (its back is buried inside the outer slab).
  const iw = pw - step * 2;
  const ih = ph - step * 2;
  const inner = new THREE.Mesh(trackGeo(chamferSlab(iw, ih, ib, INNER_BEVEL_D, Z_INNER, Z_OUTER - 0.004, uOff + 0.31, vOff + 0.57, 0.06)), woodInner);
  inner.name = "plaqueInner";
  group.add(inner);

  // Soft shadow the raised inner panel throws onto the outer step (down-right).
  const stepPad = 0.05;
  const stepShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(iw + stepPad * 2, ih + stepPad * 2)),
    trackMat(new THREE.MeshBasicMaterial({ map: rectShadow("step:" + iw.toFixed(3) + "x" + ih.toFixed(3), iw, ih, stepPad, 0.006, -0.01, 0.012, 0.55), transparent: true, depthWrite: false })),
  );
  // Midway between the outer step face (Z_OUTER) and the raised inner panel face (Z_INNER):
  // ~5 mm from each instead of 0.6 mm, plus a depth bias toward the viewer so the decal
  // never z-fights with the step it lies on when seen from far down the hallway.
  stepShadow.position.set(0, 0, (Z_OUTER + Z_INNER) / 2);
  (stepShadow.material as THREE.MeshBasicMaterial).polygonOffset = true;
  (stepShadow.material as THREE.MeshBasicMaterial).polygonOffsetFactor = -1;
  (stepShadow.material as THREE.MeshBasicMaterial).polygonOffsetUnits = -2;
  stepShadow.renderOrder = 1;
  group.add(stepShadow);

  if (opts.cardShadow !== false) {
    const sPad = 40 / CUT_PX_W;
    const shadowMat = trackMat(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
    const cardShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(cw * (1 + sPad * 2), ch * (1 + (40 * 2) / CUT_PX_H))), shadowMat);
    // Cutout shadow on the inner panel: 2 mm in front of the panel face (Z_INNER), 2 mm behind the card.
    cardShadow.position.set(0, 0, Z_INNER + 0.002);
    shadowMat.polygonOffset = true;
    shadowMat.polygonOffsetFactor = -1;
    shadowMat.polygonOffsetUnits = -2;
    cardShadow.renderOrder = 1;
    group.add(cardShadow);
    void cutoutShadowTexture().then((tex) => {
      shadowMat.map = tex;
      shadowMat.opacity = 1;
      shadowMat.needsUpdate = true;
    });
  }

  card.add(group);
  return group;
}

/**
 * The empty slot for the upcoming 2026 inductee: a parchment card-shaped recess in the
 * cutout silhouette (blank, awaiting the 2026 inductee), for the card plane of an
 * empty 4A plaque.
 */
export function emptySlotMaterial(trackMat: TrackMat): THREE.MeshBasicMaterial {
  const mat = trackMat(cutoutCardMaterial());
  void cutoutMask().then((mask) => {
    const S = 1;
    const W = CUT_PX_W * S;
    const H = CUT_PX_H * S;
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const g = cv.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#efe6d4");
    grad.addColorStop(1, "#ddd0b8");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    // Recessed look: soft inner shading along the top-left edge.
    const vig = g.createRadialGradient(W * 0.55, H * 0.55, W * 0.2, W * 0.5, H * 0.5, W * 0.85);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(70,48,28,0.22)");
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(mask, 0, 0, W, H);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    applyCutout(mat, tex);
  });
  return mat;
}
