import * as THREE from "three";
import { IS_MOBILE_TIER, createScaledCanvas } from "./mobileTier";
import { MASCOT_PINS, drawMascotPin, type MascotPin } from "./mascotPins";
import { WWC_BALLS, wwcBallMaterial, wwcBallLabelTexture } from "./wwcBalls";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Open-door Museum Shop on the immediate left wall of the entrance lobby.
 *
 * A shallow built-in storefront that projects from the left wall: a plaster
 * facade with dark-walnut trim, a large display window, an open glazed door
 * propped inward, and a warm cream-lit interior alcove stocked with low-poly
 * matte goalkeeper trinkets (gloves on stands, scarves, jerseys, mugs, a bin of
 * mini balls, books, postcards, tote bags, and a glass counter with a register).
 *
 * Draw calls stay low: every solid-colour part is merged into one vertex-coloured
 * mesh; only the interior shell, glass, mug labels and signs are separate.
 *
 * Local frame of the returned group: origin = back-left corner on the floor
 * (viewer's left while facing the shop), +x = along the wall to the viewer's
 * right, +z = into the hall (out of the shop), +y = up.
 */

export type ShopPt = { x: number; z: number };
export interface GiftShopPlacement {
  /** Two points on the hall wall line (the storefront's outer face sits here; the room is recessed behind it). */
  a: ShopPt;
  b: ShopPt;
  /** Unit normal pointing from the wall into the hall. */
  inward: ShopPt;
  /** Hall ceiling height; the facade runs up to it. */
  ceiling: number;
  /**
   * When the shop's start end (a) reaches the building's entrance wall: a point on that
   * wall's inner face (the front-left corner) and its inward normal (into the building).
   * The shop's end wall is then built on that plane so it meets the front wall cleanly.
   */
  frontWall?: { point: ShopPt; normal: ShopPt };
}

/** Shop-local coordinates: x runs along the back wall, z from the back wall toward the facade. */
export interface ShopFocusSpace {
  group: THREE.Group;
  L: number;
  /** Inner face of the facade. */
  inD: number;
  /** Interior face of the entrance-end wall. */
  endX: number;
  ceiling: number;
  toLocal: (x: number, z: number) => { x: number; z: number };
  toWorld: (x: number, z: number) => { x: number; z: number };
  /** Fixture footprints (local) with their solid top height. */
  solids: { x0: number; x1: number; z0: number; z1: number; top: number }[];
}

/** What a shop click target is, for choosing between the book popups and the close-up view. */
export interface ShopItemData {
  title: string;
  text: string;
  action?: "college" | "gkhof" | "mascot";
  mascot?: string;
  tee?: HofTeeId;
  /** Local bounds of the click target. */
  box?: [number, number, number, number, number, number];
  /** Pennant strip: frame the pennant nearest the click rather than the whole wall. */
  wide?: boolean;
}

export interface GiftShop {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  /** Invisible click targets on individual displays, each with userData.shopItem. */
  itemHits: THREE.Mesh[];
  /** Shop-local frame + fixture footprints, for the close-up inspection camera (shopItemFocus.ts). */
  focusSpace: ShopFocusSpace;
  /** World positions of the College Yearbook and the GKHOF Inductee Bios book. */
  bookSpots: { college: { x: number; y: number; z: number }; gkhof: { x: number; y: number; z: number } };
  /** Fixture footprints (shelves, counter, table, bin, rack, door leaf) for hall.ts hitObstacle. */
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  /** True where a visitor may stand inside the shop (room floor + doorway). */
  walkable: (x: number, z: number) => boolean;
  /** World point just in front of the door (for look targets). */
  front: ShopPt;
}

const DEPTH = 3.4;
const FACADE_T = 0.14;
/** Raised interior floor: clears the hall floor polygon under the recess (no coplanar faces). */
const FLOOR_Y = 0.014;
const IN_D = DEPTH - FACADE_T; // inner face of the facade
const IN_H = 2.92; // interior ceiling
const FASCIA_Y0 = 2.6;
const FASCIA_Y1 = 3.02;

const C = {
  walnut: 0x4a3324,
  walnutDark: 0x33231a,
  oak: 0xb98a58,
  oakLight: 0xcfa676,
  plaster: 0xc4b8a4,
  brass: 0xb8914a,
  espresso: 0x2a1e16,
  cream: 0xefe4cf,
  orange: 0xc4551a,
  sage: 0x8f9c7a,
  navy: 0x2f3e5c,
  white: 0xf4f1ea,
  black: 0x1e1a17,
  canvas: 0xe2d4b8,
  clay: 0xb5694a,
  mustard: 0xd4a03c,
  plum: 0x7a3040,
  slate: 0x5d6872,
};

class Parts {
  private list: THREE.BufferGeometry[] = [];
  private tmpColor = new THREE.Color();
  add(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    g.deleteAttribute("uv");
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(sx, sy, sz),
    );
    g.applyMatrix4(m);
    { g.computeBoundingBox(); const b = g.boundingBox!; ((globalThis as any).__parts ||= []).push({ color: color.toString(16), geo: geo.type, x: [b.min.x, b.max.x], y: [b.min.y, b.max.y], z: [b.min.z, b.max.z] }); }
    this.tmpColor.setHex(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = this.tmpColor.r;
      col[i * 3 + 1] = this.tmpColor.g;
      col[i * 3 + 2] = this.tmpColor.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.list.push(g);
  }
  /** Add a pre-coloured, non-indexed geometry (already has a color attribute). */
  addColored(g: THREE.BufferGeometry, x: number, y: number, z: number, s = 1): void {
    const c = g.clone();
    c.deleteAttribute("uv");
    c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    this.list.push(c);
  }
  /** Axis-aligned box by min corner + size. */
  box(color: number, x0: number, y0: number, z0: number, w: number, h: number, d: number): void {
    this.add(new THREE.BoxGeometry(w, h, d), color, x0 + w / 2, y0 + h / 2, z0 + d / 2);
  }
  build(mat: THREE.Material): THREE.Mesh {
    const merged = mergeGeometries(this.list, false)!;
    for (const g of this.list) g.dispose();
    this.list = [];
    merged.computeVertexNormals();
    return new THREE.Mesh(merged, mat);
  }
}

/** Classic black-and-white mini ball: icosphere with dark pentagon patches. */
function ballGeometry(r: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 2); // non-indexed
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const verts: THREE.Vector3[] = [];
  const p = ico.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
    if (!verts.some((w) => w.distanceTo(v) < 1e-3)) verts.push(v);
  }
  ico.dispose();
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const white = new THREE.Color(C.white);
  const black = new THREE.Color(C.black);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let f = 0; f < pos.count; f += 3) {
    a.fromBufferAttribute(pos, f);
    b.fromBufferAttribute(pos, f + 1);
    c.fromBufferAttribute(pos, f + 2);
    const cen = a.add(b).add(c).normalize();
    const dark = verts.some((v) => v.dot(cen) > 0.93);
    const k = dark ? black : white;
    for (let j = 0; j < 3; j++) {
      col[(f + j) * 3] = k.r;
      col[(f + j) * 3 + 1] = k.g;
      col[(f + j) * 3 + 2] = k.b;
    }
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const [cv, g] = createScaledCanvas(w, h, 256);
  draw(g);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = IS_MOBILE_TIER ? 1 : 8;
  (tex.userData as { redraw?: () => void }).redraw = () => {
    g.clearRect(0, 0, w, h);
    draw(g);
    tex.needsUpdate = true;
  };
  return tex;
}

const SIGN_FONT = '"Barlow Condensed", Teko, "Arial Narrow", sans-serif';

function ensureBarlow(): Promise<unknown> {
  if (!document.querySelector("link[data-mv-font], link[data-shop-font]")) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.dataset.shopFont = "1";
    link.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&display=swap";
    document.head.appendChild(link);
  }
  if (!document.fonts) return Promise.resolve();
  return Promise.race([
    document.fonts.load('600 80px "Barlow Condensed"'),
    new Promise((r) => setTimeout(r, 6000)),
  ]).catch(() => undefined);
}

function signTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 128, (g) => {
    g.fillStyle = "#2e2119";
    g.fillRect(0, 0, 1024, 128);
    g.strokeStyle = "#b8914a";
    g.lineWidth = 3;
    g.strokeRect(10, 10, 1004, 108);
    g.fillStyle = "#ead3a0";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 82px " + SIGN_FONT;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "14px";
    g.fillText("MUSEUM SHOP", 519, 68);
    // Small brass rules either side.
    g.fillStyle = "#b8914a";
    g.fillRect(110, 62, 120, 3);
    g.fillRect(794, 62, 120, 3);
  });
}

function openTexture(): THREE.CanvasTexture {
  return canvasTex(256, 112, (g) => {
    g.fillStyle = "#2a1e16";
    g.fillRect(0, 0, 256, 112);
    g.strokeStyle = "#b8914a";
    g.lineWidth = 4;
    g.strokeRect(6, 6, 244, 100);
    g.fillStyle = "#f2e6cf";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 64px " + SIGN_FONT;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "8px";
    g.fillText("OPEN", 132, 60);
  });
}

function mugTexture(): THREE.CanvasTexture {
  return canvasTex(256, 64, (g) => {
    g.fillStyle = "#f1e9da";
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = "#b8914a";
    g.fillRect(0, 4, 256, 3);
    g.fillRect(0, 56, 256, 3);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "700 24px " + SIGN_FONT;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "2px";
    g.fillText("CLEAN SHEET CLUB", 128, 27);
    g.fillStyle = "#7a5a32";
    g.font = "600 13px " + SIGN_FONT;
    g.fillText("GKHOF  \u00b7  EVERYBODY SOCCER", 128, 45);
  });
}

function postcardTexture(): THREE.CanvasTexture {
  // Four postcard faces side by side; each card samples one quarter.
  return canvasTex(512, 128, (g) => {
    const cols = [["#e8d3ad", "#c4551a"], ["#d9e0d2", "#4f6a62"], ["#e9dcc6", "#2f3e5c"], ["#efe0c8", "#7a3040"]];
    cols.forEach(([bg, fg], i) => {
      const x = i * 128;
      g.fillStyle = bg;
      g.fillRect(x, 0, 128, 128);
      g.fillStyle = fg;
      g.beginPath();
      g.arc(x + 64, 54, 26, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = bg;
      g.beginPath();
      g.arc(x + 64, 54, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = fg;
      g.fillRect(x + 22, 98, 84, 8);
      g.strokeStyle = "#2a1e16";
      g.lineWidth = 3;
      g.strokeRect(x + 6, 6, 116, 116);
    });
  });
}

function interiorWallTexture(): THREE.CanvasTexture {
  // Warm, softly lit plaster: brighter toward the ceiling wash lights.
  return canvasTex(16, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, "#fff7e8");
    grd.addColorStop(0.35, "#f6ead4");
    grd.addColorStop(1, "#e8d6b8");
    g.fillStyle = grd;
    g.fillRect(0, 0, 16, 256);
  });
}

/** Mini goalkeeper glove (palm toward +z), standing upright; origin at cuff bottom centre. */
function addGlove(P: Parts, color: number, cuff: number, x: number, y: number, z: number, ry = 0): void {
  const s = 1;
  const rot = (px: number, pz: number) => ({ x: x + px * Math.cos(ry) + pz * Math.sin(ry), z: z - px * Math.sin(ry) + pz * Math.cos(ry) });
  const put = (geo: THREE.BufferGeometry, col: number, px: number, py: number, pz: number, rz = 0) => {
    const q = rot(px, pz);
    P.add(geo, col, q.x, y + py, q.z, 0, ry, rz);
  };
  put(new THREE.BoxGeometry(0.07 * s, 0.032, 0.036), cuff, 0, 0.016, 0);
  put(new THREE.BoxGeometry(0.074 * s, 0.075, 0.03), color, 0, 0.069, 0);
  for (let i = 0; i < 4; i++) {
    const h = i === 0 || i === 3 ? 0.036 : 0.044;
    put(new THREE.BoxGeometry(0.016, h, 0.024), color, -0.027 + i * 0.018, 0.107 + h / 2, 0);
  }
  put(new THREE.BoxGeometry(0.016, 0.04, 0.022), color, 0.046, 0.075, 0.004, -0.55);
  // Palm latex patch (lighter) and wrist strap.
  put(new THREE.BoxGeometry(0.06, 0.06, 0.004), 0xe9e1d0, 0, 0.072, 0.017);
  put(new THREE.BoxGeometry(0.074, 0.012, 0.038), C.espresso, 0, 0.034, 0);
}

function addGloveOnStand(P: Parts, color: number, cuff: number, x: number, y: number, z: number, ry = 0): void {
  P.add(new THREE.CylinderGeometry(0.032, 0.036, 0.012, 14), C.walnutDark, x, y + 0.006, z);
  P.add(new THREE.CylinderGeometry(0.004, 0.004, 0.045, 6), C.brass, x, y + 0.034, z);
  addGlove(P, color, cuff, x, y + 0.05, z, ry);
}

/**
 * Bold pizza-slice print for the backhand of the bottom-shelf "Late-Night Match Gloves": one big, crisp pizza
 * slice (golden-brown crust, red sauce rim, melted cheese, bright pepperoni rounds, green basil) on a warm
 * tomato-red ground, mapped once across the whole back of each glove so it reads as a pizza glove immediately.
 */
function pizzaGloveTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  return canvasTex(W, H, (g) => {
    // Clean, warm off-white backhand so the pizza colours stand out sharply.
    g.fillStyle = "#f6efe0";
    g.fillRect(0, 0, W, H);
    // A few faint sauce dots as a light accent, kept well clear of the slice.
    g.fillStyle = "rgba(190,48,34,0.16)";
    for (const [dx, dy, dr] of [[36, 60, 9], [470, 120, 7], [30, 420, 8], [484, 470, 9], [60, 600, 7], [450, 610, 8]] as [number, number, number][]) {
      g.beginPath(); g.arc(dx, dy, dr, 0, Math.PI * 2); g.fill();
    }

    // One big pizza slice, point down, filling the glove from fingers to cuff.
    const cx = W / 2;
    const top = 34;          // crust centre line
    const tipY = 604;        // slice tip
    const half = 222;        // half width at the crust
    const crustDrop = 70;    // how far the crust arc bows
    const slice = (inset: number, topInset: number) => {
      const hh = half - inset;
      const t = top + topInset;
      g.beginPath();
      g.moveTo(cx, tipY - inset * 1.25);
      g.lineTo(cx - hh, t + crustDrop * 0.55);
      g.quadraticCurveTo(cx, t - crustDrop * 0.9, cx + hh, t + crustDrop * 0.55);
      g.closePath();
    };
    // Dark outline.
    slice(0, 0);
    g.lineJoin = "round";
    g.lineWidth = 16;
    g.strokeStyle = "#4a1c0a";
    g.stroke();
    // Sauce base, then cheese.
    slice(0, 0);
    g.fillStyle = "#d23a24";
    g.fill();
    slice(26, 8);
    g.fillStyle = "#f7c948";
    g.fill();
    // Melted cheese shading and a couple of cheese drips toward the tip.
    g.save();
    slice(26, 8);
    g.clip();
    g.fillStyle = "rgba(232,160,40,0.38)";
    g.beginPath(); g.ellipse(cx - 60, 300, 70, 34, 0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 70, 250, 60, 30, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 10, 440, 40, 60, 0.1, 0, Math.PI * 2); g.fill();
    g.restore();

    // Golden-brown crust: thick band along the top arc, with a lighter baked highlight.
    const crust = (lw: number, col: string, dy: number) => {
      g.beginPath();
      g.moveTo(cx - half - 4, top + crustDrop * 0.55 + dy);
      g.quadraticCurveTo(cx, top - crustDrop * 0.95 + dy, cx + half + 4, top + crustDrop * 0.55 + dy);
      g.lineWidth = lw;
      g.lineCap = "round";
      g.strokeStyle = col;
      g.stroke();
    };
    crust(96, "#4a1c0a", 0);
    crust(80, "#c8792b", 0);
    crust(34, "#e9ad5c", -12);
    // Toasted spots on the crust.
    g.fillStyle = "rgba(120,62,20,0.55)";
    for (const [tx, ty] of [[cx - 150, top + 34], [cx - 60, top + 4], [cx + 40, top + 2], [cx + 140, top + 30]] as [number, number][]) {
      g.beginPath(); g.ellipse(tx, ty, 16, 9, 0, 0, Math.PI * 2); g.fill();
    }

    // Big pepperoni rounds with dark rims and a lighter centre.
    const pep = (px: number, py: number, r: number) => {
      g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2);
      g.fillStyle = "#c4231b"; g.fill();
      g.lineWidth = 7; g.strokeStyle = "#6b0f0a"; g.stroke();
      g.beginPath(); g.arc(px - r * 0.25, py - r * 0.25, r * 0.38, 0, Math.PI * 2);
      g.fillStyle = "rgba(232,92,70,0.75)"; g.fill();
    };
    pep(cx - 92, 232, 44);
    pep(cx + 96, 226, 44);
    pep(cx + 4, 350, 42);
    pep(cx - 52, 452, 34);
    pep(cx + 14, 540, 24);

    // Basil leaves.
    g.fillStyle = "#2c8a34";
    g.strokeStyle = "#175a1d";
    g.lineWidth = 4;
    for (const [bx, by, br, s] of [[cx + 8, 196, 0.2, 1.1], [cx - 100, 350, -0.7, 1], [cx + 104, 340, 0.7, 1], [cx + 60, 470, 0.4, 0.9], [cx - 8, 420, 1.3, 0.8]] as [number, number, number, number][]) {
      g.save(); g.translate(bx, by); g.rotate(br); g.scale(s, s);
      g.beginPath(); g.ellipse(0, 0, 30, 14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    }
  });
}

/**
 * Bottom-shelf keeper glove, displayed BACKHAND toward the shop (+z) so the printed backhand shows;
 * the clean latex palm faces the back of the shelf. Same silhouette as addGlove. Origin at cuff bottom centre.
 */
/** Backhand bounds used to map the pizza slice across cuff, hand, fingers and thumb. */
const PIZZA_GW = 0.125;
const PIZZA_GBOT = 0.0;
const PIZZA_GH = 0.152;

function addPizzaGlove(
  group: THREE.Group,
  tex: THREE.Texture,
  x: number,
  y: number,
  z: number,
  ry: number,
): void {
  const body = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.88 });
  const palm = new THREE.MeshStandardMaterial({ color: 0xe9e1d0, roughness: 0.8 });
  const strap = new THREE.MeshStandardMaterial({ color: C.espresso, roughness: 0.85 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.88 });
  const rot = (px: number, pz: number) => ({ x: x + px * Math.cos(ry) + pz * Math.sin(ry), z: z - px * Math.sin(ry) + pz * Math.cos(ry) });
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    const q = rot(px, pz);
    m.position.set(q.x, y + py, q.z);
    m.rotation.set(0, ry, rz);
    m.name = "pizza-glove";
    group.add(m);
    return m;
  };
  /** Printed backhand panel on the local -z face, facing the shop after the half turn. */
  const print = (w: number, h: number, px: number, py: number, backZ: number, uOff = 0, vOff = 0) => {
    // One pizza slice stretched across the whole glove backhand (u/v relative to the glove bounds).
    const map = tex.clone();
    map.needsUpdate = true;
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    map.repeat.set(w / PIZZA_GW, h / PIZZA_GH);
    map.offset.set((px + PIZZA_GW / 2 - w / 2) / PIZZA_GW, (py - PIZZA_GBOT - h / 2) / PIZZA_GH);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
    const q = rot(px, backZ);
    m.position.set(q.x, y + py, q.z);
    m.rotation.set(0, ry + Math.PI, 0);
    m.name = "pizza-glove-backhand-print";
    group.add(m);
  };
  // Cuff (printed on its back).
  part(new THREE.BoxGeometry(0.07, 0.032, 0.036), cuffMat, 0, 0.016, 0);
  print(0.064, 0.026, 0, 0.016, -0.018 - 0.0006, 0.1, 0.6);
  // Hand.
  part(new THREE.BoxGeometry(0.074, 0.075, 0.03), body, 0, 0.069, 0);
  print(0.068, 0.069, 0, 0.069, -0.015 - 0.0006, 0.05, 0.2);
  // Fingers.
  for (let i = 0; i < 4; i++) {
    const h = i === 0 || i === 3 ? 0.036 : 0.044;
    const fx = -0.027 + i * 0.018;
    part(new THREE.BoxGeometry(0.016, h, 0.024), body, fx, 0.107 + h / 2, 0);
    print(0.012, h - 0.005, fx, 0.107 + h / 2, -0.012 - 0.0006, 0.05 + fx / 0.075, 0.2 + 0.05 / 0.075);
  }
  // Thumb (spun rz about its centre; the back face stays at local -z).
  const trz = -0.55;
  part(new THREE.BoxGeometry(0.016, 0.04, 0.022), body, 0.046, 0.075, 0.004, trz);
  {
    const map = tex.clone();
    map.needsUpdate = true;
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    map.repeat.set(0.012 / PIZZA_GW, 0.034 / PIZZA_GH);
    map.offset.set((0.046 + PIZZA_GW / 2 - 0.006) / PIZZA_GW, (0.075 - PIZZA_GBOT - 0.017) / PIZZA_GH);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.034), new THREE.MeshBasicMaterial({ map }));
    const q = rot(0.046, 0.004 - 0.011 - 0.0006);
    m.position.set(q.x, y + 0.075, q.z);
    m.rotation.set(0, ry + Math.PI, trz);
    m.name = "pizza-glove-backhand-print";
    group.add(m);
  }
  // Clean latex palm on the local +z face (turned toward the back of the shelf), plus wrist strap.
  part(new THREE.BoxGeometry(0.06, 0.06, 0.004), palm, 0, 0.072, 0.017);
  part(new THREE.BoxGeometry(0.074, 0.012, 0.038), strap, 0, 0.034, 0);
}

function addPizzaGloveOnStand(group: THREE.Group, tex: THREE.Texture, P: Parts, x: number, y: number, z: number, ry = 0): void {
  P.add(new THREE.CylinderGeometry(0.032, 0.036, 0.012, 14), C.walnutDark, x, y + 0.006, z);
  P.add(new THREE.CylinderGeometry(0.004, 0.004, 0.045, 6), C.brass, x, y + 0.034, z);
  addPizzaGlove(group, tex, x, y + 0.05, z, ry);
}

/** Rolled striped scarf lying along x. */
function addScarf(P: Parts, a: number, b: number, x: number, y: number, z: number): void {
  const r = 0.042;
  const seg = 5;
  const len = 0.22;
  for (let i = 0; i < seg; i++) {
    P.add(new THREE.CylinderGeometry(r, r, len / seg, 12), i % 2 ? b : a, x - len / 2 + (len / seg) * (i + 0.5), y + r, z, 0, 0, Math.PI / 2);
  }
  // Fringed tail draped toward the viewer.
  P.add(new THREE.BoxGeometry(0.11, 0.006, 0.08), a, x + 0.03, y + 0.003, z + 0.07);
}

/** Folded jersey stack. */
function addJerseys(P: Parts, colors: number[], trim: number, x: number, y: number, z: number): void {
  let yy = y;
  for (const c of colors) {
    P.add(new THREE.BoxGeometry(0.24, 0.028, 0.2), c, x, yy + 0.014, z);
    P.add(new THREE.BoxGeometry(0.07, 0.006, 0.03), trim, x, yy + 0.031, z - 0.06);
    yy += 0.03;
  }
}

function addBooks(P: Parts, colors: number[], x: number, y: number, z: number, upright: boolean): void {
  if (upright) {
    let xx = x;
    colors.forEach((c, i) => {
      const w = 0.03 + (i % 3) * 0.008;
      const h = 0.2 + ((i * 7) % 5) * 0.012;
      P.add(new THREE.BoxGeometry(w, h, 0.15), c, xx + w / 2, y + h / 2, z);
      P.add(new THREE.BoxGeometry(w + 0.001, 0.008, 0.151), C.brass, xx + w / 2, y + h * 0.78, z);
      xx += w + 0.003;
    });
  } else {
    let yy = y;
    colors.forEach((c, i) => {
      const h = 0.03 + (i % 2) * 0.008;
      P.add(new THREE.BoxGeometry(0.2 - i * 0.012, h, 0.15 - i * 0.008), c, x + (i % 2 ? 0.008 : -0.006), yy + h / 2, z, 0, (i % 3) * 0.06 - 0.06, 0);
      yy += h;
    });
  }
}



// ---------------------------------------------------------------------------
// Museum Shop merchandise: real Everybody Soccer / GKHOF items only.
// ---------------------------------------------------------------------------

const CARD_ASPECT = 700 / 954;
const texLoader = new THREE.TextureLoader();
function cardTexture(year: number, back = false): THREE.Texture {
  const num = String(year - 1989).padStart(2, "0");
  const t = texLoader.load(import.meta.env.BASE_URL + "cards/ES-HOF-" + num + (back ? "b" : "") + ".webp");
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

type LabelLine = { text: string; size: number; color?: string; gap?: number; font?: string; spacing?: number };

/** Cream museum label / cover with stacked centred lines, fitted to the width. */
function textTexture(w: number, h: number, bg: string, lines: LabelLine[], border?: string): THREE.CanvasTexture {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = Math.max(2, h * 0.025);
      g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth);
    }
    const total = lines.reduce((s, l) => s + l.size + (l.gap ?? l.size * 0.35), 0);
    let y = (h - total) / 2;
    g.textAlign = "center";
    g.textBaseline = "top";
    for (const l of lines) {
      g.fillStyle = l.color ?? "#2a1e16";
      let size = l.size;
      const font = l.font ?? SIGN_FONT;
      const weight = font === SIGN_FONT ? "600 " : "";
      g.font = weight + size + "px " + font;
      while (g.measureText(l.text).width > w * 0.88 && size > 6) {
        size -= 1;
        g.font = weight + size + "px " + font;
      }
      (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = (l.spacing ?? 0) + "px";
      g.fillText(l.text, w / 2, y + (l.size - size) / 2);
      (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";
      y += l.size + (l.gap ?? l.size * 0.35);
    }
  });
}

const SERIF = 'Georgia, "Times New Roman", serif';

/** Small brass-edged shelf placard, standing on a shelf, facing +z (rotated by ry). */
/** Billy's navy heather Everybody Soccer tee: heathered royal-navy cloth with the white-outlined shield crest. */
function heatherCrestTexture(w = 320, h = 320): THREE.CanvasTexture {
  return canvasTex(w, h, (g) => {
    g.fillStyle = "#35447a";
    g.fillRect(0, 0, w, h);
    // Subtle heathered slate-blue flecks.
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) {
      const v = rnd();
      g.fillStyle = v < 0.5 ? "rgba(120,136,184," + (0.18 + rnd() * 0.25).toFixed(2) + ")" : "rgba(30,38,78," + (0.15 + rnd() * 0.25).toFixed(2) + ")";
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // Crest on the wearer's left chest = viewer's upper right.
    const cx = w * 0.72;
    const cy = h * 0.36;
    const sw = w * 0.2; // shield half width
    const shield = (k: number) => {
      g.beginPath();
      g.moveTo(cx - sw * k, cy - sw * 0.95 * k);
      g.lineTo(cx + sw * k, cy - sw * 0.95 * k);
      g.lineTo(cx + sw * k, cy + sw * 0.25 * k);
      g.quadraticCurveTo(cx + sw * 0.9 * k, cy + sw * 1.15 * k, cx, cy + sw * 1.55 * k);
      g.quadraticCurveTo(cx - sw * 0.9 * k, cy + sw * 1.15 * k, cx - sw * k, cy + sw * 0.25 * k);
      g.closePath();
    };
    shield(1.12);
    g.fillStyle = "#f4f6f9";
    g.fill();
    shield(1);
    g.fillStyle = "#1d3b75";
    g.fill();
    // Subtle geometric facets inside the shield.
    g.save();
    shield(1);
    g.clip();
    g.fillStyle = "rgba(255,255,255,0.06)";
    g.beginPath();
    g.moveTo(cx - sw, cy - sw);
    g.lineTo(cx, cy - sw);
    g.lineTo(cx - sw * 0.2, cy + sw * 1.6);
    g.lineTo(cx - sw, cy + sw * 0.4);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.10)";
    g.beginPath();
    g.moveTo(cx + sw, cy - sw);
    g.lineTo(cx + sw * 0.3, cy - sw);
    g.lineTo(cx + sw * 0.55, cy + sw * 1.6);
    g.lineTo(cx + sw, cy + sw * 0.6);
    g.closePath();
    g.fill();
    g.restore();
    // White 5-pointed star outline.
    const sx = cx;
    const sy = cy - sw * 0.12;
    const R1 = sw * 0.62;
    const R2 = R1 * 0.4;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? R2 : R1;
      const px = sx + Math.cos(a) * rr;
      const py = sy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.strokeStyle = "#f4f6f9";
    g.lineWidth = Math.max(2, sw * 0.07);
    g.stroke();
    // Small white-and-navy soccer ball inside the star.
    const br = sw * 0.2;
    g.beginPath();
    g.arc(sx, sy + sw * 0.02, br, 0, Math.PI * 2);
    g.fillStyle = "#f4f6f9";
    g.fill();
    g.strokeStyle = "#1d3b75";
    g.lineWidth = Math.max(1, sw * 0.035);
    g.stroke();
    g.fillStyle = "#1d3b75";
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const px = sx + Math.cos(a) * br * 0.42;
      const py = sy + sw * 0.02 + Math.sin(a) * br * 0.42;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      g.beginPath();
      g.moveTo(sx + Math.cos(a) * br * 0.42, sy + sw * 0.02 + Math.sin(a) * br * 0.42);
      g.lineTo(sx + Math.cos(a) * br * 0.95, sy + sw * 0.02 + Math.sin(a) * br * 0.95);
      g.stroke();
    }
    // White ribbon banner across the lower half of the shield.
    const by = cy + sw * 0.62;
    const bh = sw * 0.42;
    const bx0 = cx - sw * 1.32;
    const bx1 = cx + sw * 1.32;
    g.fillStyle = "#d5dae4";
    g.beginPath();
    g.moveTo(bx0, by - bh * 0.25);
    g.lineTo(bx0 + sw * 0.22, by + bh * 0.2);
    g.lineTo(bx0, by + bh * 0.75);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(bx1, by - bh * 0.25);
    g.lineTo(bx1 - sw * 0.22, by + bh * 0.2);
    g.lineTo(bx1, by + bh * 0.75);
    g.closePath();
    g.fill();
    g.fillStyle = "#f4f6f9";
    g.strokeStyle = "#c3cad8";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(bx0 + sw * 0.12, by - bh * 0.55);
    g.quadraticCurveTo(cx, by - bh * 0.15, bx1 - sw * 0.12, by - bh * 0.55);
    g.lineTo(bx1 - sw * 0.12, by + bh * 0.5);
    g.quadraticCurveTo(cx, by + bh * 0.9, bx0 + sw * 0.12, by + bh * 0.5);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#1d3b75";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let size = Math.round(sw * 0.3);
    g.font = "700 " + size + "px " + SIGN_FONT;
    while (g.measureText("EVERYBODY SOCCER").width > (bx1 - bx0) * 0.8 && size > 6) {
      size -= 1;
      g.font = "700 " + size + "px " + SIGN_FONT;
    }
    g.fillText("EVERYBODY SOCCER", cx, by + bh * 0.12);
  });
}

type TeeKind = "crest" | "cleansheet" | "stoptheshot" | "gkhof";

/** T-shirt outline in metres, centred on x, hem at y = 0: sloped shoulders, angled short sleeves, curved crew neck. */
function teeShape(): THREE.Shape {
  const sh = new THREE.Shape();
  sh.moveTo(-0.135, 0.0);
  sh.quadraticCurveTo(-0.138, 0.16, -0.132, 0.335);
  sh.lineTo(-0.212, 0.372);
  sh.lineTo(-0.192, 0.452);
  sh.lineTo(-0.092, 0.49);
  sh.quadraticCurveTo(-0.07, 0.5, -0.052, 0.5);
  sh.quadraticCurveTo(0, 0.432, 0.052, 0.5);
  sh.quadraticCurveTo(0.07, 0.5, 0.092, 0.49);
  sh.lineTo(0.192, 0.452);
  sh.lineTo(0.212, 0.372);
  sh.lineTo(0.132, 0.335);
  sh.quadraticCurveTo(0.138, 0.16, 0.135, 0.0);
  sh.quadraticCurveTo(0, -0.008, -0.135, 0.0);
  return sh;
}
const TEE_W = 0.424;
const TEE_X0 = -0.212;
const TEE_Y0 = -0.008;
const TEE_H = 0.508;

/** Full-shirt front print: fabric weave/heather + soft vertical drape shading + centred graphic, no patch box. */
function teeFrontTexture(kind: TeeKind): THREE.CanvasTexture {
  const W = 640;
  const H = Math.round((W * TEE_H) / TEE_W);
  return canvasTex(W, H, (g) => {
    const base = kind === "crest" ? "#35447a" : kind === "cleansheet" ? "#2f3e5c" : kind === "stoptheshot" ? "#8f9c7a" : "#2a1e16";
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    let seed = 11 + kind.length;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const flecks = kind === "crest" ? 9000 : 5000;
    for (let i = 0; i < flecks; i++) {
      const light = rnd() < 0.5;
      const a = (kind === "crest" ? 0.16 : 0.07) + rnd() * (kind === "crest" ? 0.24 : 0.1);
      g.fillStyle = light ? "rgba(170,180,210," + a.toFixed(2) + ")" : "rgba(20,24,48," + a.toFixed(2) + ")";
      g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2.2, 1 + rnd() * 1.6);
    }
    const drape = g.createLinearGradient(0, 0, W, 0);
    drape.addColorStop(0, "rgba(0,0,0,0.16)");
    drape.addColorStop(0.18, "rgba(255,255,255,0.05)");
    drape.addColorStop(0.38, "rgba(0,0,0,0.07)");
    drape.addColorStop(0.55, "rgba(255,255,255,0.06)");
    drape.addColorStop(0.76, "rgba(0,0,0,0.06)");
    drape.addColorStop(1, "rgba(0,0,0,0.18)");
    g.fillStyle = drape;
    g.fillRect(0, 0, W, H);
    let cx = W / 2;
    const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
    if (kind === "crest") {
      // Pocket spot: wearer's left chest = viewer's right.
      // Wearer's left chest = viewer's right. Kept inboard so the shield AND its wider
      // EVERYBODY SOCCER banner (half-width 1.32*sw) sit well clear of the side seam / armpit
      // (torso edge at u ~ 0.81); at +0.27 the banner ran past the seam and was clipped.
      cx = W * 0.5 + W * 0.14;
      const cy = H * 0.33;
      const sw = W * 0.088;
      const shield = (k: number) => {
        g.beginPath();
        g.moveTo(cx - sw * k, cy - sw * 0.95 * k);
        g.lineTo(cx + sw * k, cy - sw * 0.95 * k);
        g.lineTo(cx + sw * k, cy + sw * 0.25 * k);
        g.quadraticCurveTo(cx + sw * 0.9 * k, cy + sw * 1.15 * k, cx, cy + sw * 1.55 * k);
        g.quadraticCurveTo(cx - sw * 0.9 * k, cy + sw * 1.15 * k, cx - sw * k, cy + sw * 0.25 * k);
        g.closePath();
      };
      shield(1.12);
      g.fillStyle = "#f4f6f9";
      g.fill();
      shield(1);
      g.fillStyle = "#1d3b75";
      g.fill();
      g.save();
      shield(1);
      g.clip();
      g.fillStyle = "rgba(255,255,255,0.07)";
      g.beginPath();
      g.moveTo(cx - sw, cy - sw);
      g.lineTo(cx, cy - sw);
      g.lineTo(cx - sw * 0.2, cy + sw * 1.6);
      g.lineTo(cx - sw, cy + sw * 0.4);
      g.closePath();
      g.fill();
      g.restore();
      const sy = cy - sw * 0.12;
      const R1 = sw * 0.62;
      const R2 = R1 * 0.4;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? R2 : R1;
        const px = cx + Math.cos(a) * rr;
        const py = sy + Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.strokeStyle = "#f4f6f9";
      g.lineWidth = Math.max(2, sw * 0.07);
      g.stroke();
      const br = sw * 0.2;
      const by0 = sy + sw * 0.02;
      g.beginPath();
      g.arc(cx, by0, br, 0, Math.PI * 2);
      g.fillStyle = "#f4f6f9";
      g.fill();
      g.strokeStyle = "#1d3b75";
      g.lineWidth = Math.max(1, sw * 0.035);
      g.stroke();
      g.fillStyle = "#1d3b75";
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        const px = cx + Math.cos(a) * br * 0.42;
        const py = by0 + Math.sin(a) * br * 0.42;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * br * 0.42, by0 + Math.sin(a) * br * 0.42);
        g.lineTo(cx + Math.cos(a) * br * 0.95, by0 + Math.sin(a) * br * 0.95);
        g.stroke();
      }
      const by = cy + sw * 0.62;
      const bh = sw * 0.42;
      const bx0 = cx - sw * 1.32;
      const bx1 = cx + sw * 1.32;
      g.fillStyle = "#d5dae4";
      for (const sgn of [-1, 1]) {
        const e = sgn < 0 ? bx0 : bx1;
        g.beginPath();
        g.moveTo(e, by - bh * 0.25);
        g.lineTo(e - sgn * sw * 0.22, by + bh * 0.2);
        g.lineTo(e, by + bh * 0.75);
        g.closePath();
        g.fill();
      }
      g.fillStyle = "#f4f6f9";
      g.strokeStyle = "#c3cad8";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(bx0 + sw * 0.12, by - bh * 0.55);
      g.quadraticCurveTo(cx, by - bh * 0.15, bx1 - sw * 0.12, by - bh * 0.55);
      g.lineTo(bx1 - sw * 0.12, by + bh * 0.5);
      g.quadraticCurveTo(cx, by + bh * 0.9, bx0 + sw * 0.12, by + bh * 0.5);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = "#1d3b75";
      g.textAlign = "center";
      g.textBaseline = "middle";
      let size = Math.round(sw * 0.3);
      g.font = "700 " + size + "px " + SIGN_FONT;
      while (g.measureText("EVERYBODY SOCCER").width > (bx1 - bx0) * 0.8 && size > 6) {
        size -= 1;
        g.font = "700 " + size + "px " + SIGN_FONT;
      }
      g.fillText("EVERYBODY SOCCER", cx, by + bh * 0.12);
      return;
    }
    const ink = "#f1e6cc";
    const accent = "#c9a45a";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const lines = kind === "cleansheet" ? ["CLEAN", "SHEET"] : kind === "stoptheshot" ? ["STOP THE", "SHOT"] : ["GKHOF"];
    const top = H * 0.36;
    g.fillStyle = ink;
    lines.forEach((t, i) => {
      let size = kind === "gkhof" ? 92 : 78;
      g.font = "600 " + size + "px " + SIGN_FONT;
      ls.letterSpacing = "6px";
      while (g.measureText(t).width > W * 0.46 && size > 10) {
        size -= 2;
        g.font = "600 " + size + "px " + SIGN_FONT;
      }
      g.fillText(t, cx, top + i * 84);
      ls.letterSpacing = "0px";
    });
    const ry = top + lines.length * 84 - 30;
    g.strokeStyle = accent;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - W * 0.16, ry);
    g.lineTo(cx + W * 0.16, ry);
    g.stroke();
    g.fillStyle = accent;
    g.font = "600 30px " + SIGN_FONT;
    ls.letterSpacing = "5px";
    g.fillText(kind === "gkhof" ? "HALL OF FAME" : "EVERYBODY SOCCER  \u00b7  GKHOF", cx, ry + 30);
    ls.letterSpacing = "0px";
  });
}

/** Tees hung face-out on the far-wall tee rail: Billy's blue Everybody Soccer crest tee plus the two Hall of Fame graphic tees. */
export type HofTeeId = "crest" | "goalframe" | "spread" | "newspaper";
export const HOF_TEES: Record<HofTeeId, { title: string; text: string; cloth: number; collar: number }> = {
  crest: {
    title: "Everybody Soccer Tee",
    text: "Heathered royal-navy cotton tee with the white-outlined Everybody Soccer shield crest \u2014 star and ball over the EVERYBODY SOCCER banner \u2014 on the left chest.",
    cloth: 0x35447a,
    collar: 0x2c3968,
  },
  goalframe: {
    title: "8' \u00d7 24' \u00b7 SINCE 1863. Tee",
    text: "Washed forest-green cotton tee printed with an architectural blueprint of the regulation goal frame \u2014 8 ft tall by 24 ft wide \u2014 with dimension lines and a hint of netting.",
    cloth: 0x2f4a38,
    collar: 0x283f30,
  },
  spread: {
    title: "FIG. 1 \u2014 THE SPREAD SAVE Tee",
    text: "Washed charcoal cotton tee printed like a technical plate: the spread save, with callouts for the shoulders, arms, feet, lead leg, back knee and back foot.",
    cloth: 0x2c2d2a,
    collar: 0x252623,
  },
  newspaper: {
    title: "1920 / 1921 Newspaper Tee",
    text: "Newsprint-cream cotton tee printed with two overlapping 1920s British front pages: The Liverpool Post of December 26, 1920 (53,000 Pack Goodison Park) and The London Chronicle of December 5, 1921 (F.A. Bans Women's Football).",
    cloth: 0xd2c2aa,
    collar: 0xc4b49c,
  },
};

const hofArt = new Map<string, HTMLImageElement>();
const hofRedraws: (() => void)[] = [];
function hofImage(file: string): HTMLImageElement {
  let im = hofArt.get(file);
  if (!im) {
    im = new Image();
    im.onload = () => {
      for (const r of hofRedraws) r();
    };
    im.src = import.meta.env.BASE_URL + "art/" + file;
    hofArt.set(file, im);
  }
  return im;
}
const hofReady = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;

/** Fabric base with subtle weave flecks and soft drape shading. */
function hofFabric(g: CanvasRenderingContext2D, W: number, H: number, base: string, dark: boolean, seed0: number) {
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  let seed = seed0;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const n = Math.round((W * H) / 90);
  for (let i = 0; i < n; i++) {
    const light = rnd() < 0.5;
    const a = 0.025 + rnd() * 0.05;
    g.fillStyle = light ? "rgba(255,250,235," + a.toFixed(3) + ")" : (dark ? "rgba(0,0,0," : "rgba(90,70,45,") + (a * 1.2).toFixed(3) + ")";
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * (W / 400), 1 + rnd() * (H / 500));
  }
  const drape = g.createLinearGradient(0, 0, W, 0);
  drape.addColorStop(0, "rgba(0,0,0,0.16)");
  drape.addColorStop(0.18, "rgba(255,255,255,0.05)");
  drape.addColorStop(0.38, "rgba(0,0,0,0.06)");
  drape.addColorStop(0.55, "rgba(255,255,255,0.06)");
  drape.addColorStop(0.76, "rgba(0,0,0,0.05)");
  drape.addColorStop(1, "rgba(0,0,0,0.17)");
  g.fillStyle = drape;
  g.fillRect(0, 0, W, H);
}

function hofArrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, s: number) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  const ang = Math.atan2(y1 - y0, x1 - x0);
  for (const [x, y, a] of [
    [x0, y0, ang],
    [x1, y1, ang + Math.PI],
  ] as const) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a + 0.38) * s, y + Math.sin(a + 0.38) * s);
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a - 0.38) * s, y + Math.sin(a - 0.38) * s);
    g.stroke();
  }
}

/** The 8' x 24' goal-frame blueprint, drawn in vector strokes so every line stays crisp at any size. */
function drawGoalFrameGraphic(g: CanvasRenderingContext2D, cx: number, top: number, w: number) {
  const ink = "#e9e2cf";
  const faint = "rgba(233,226,207,0.42)";
  const u = w / 100; // design units
  const gw = 78 * u; // goal mouth width
  const gh = gw / 3; // 24 ft : 8 ft
  const x0 = cx - gw / 2;
  const x1 = cx + gw / 2;
  const yTop = top + 9 * u;
  const yBot = yTop + gh;
  g.save();
  g.lineCap = "butt";
  // Rear net with a diamond mesh.
  const inset = 4.5 * u;
  const depth = 7 * u;
  const bx0 = x0 + inset,
    bx1 = x1 - inset,
    by0 = yTop + depth * 0.55,
    by1 = yBot - depth * 0.25;
  g.strokeStyle = faint;
  g.lineWidth = Math.max(1, 0.28 * u);
  g.save();
  g.beginPath();
  g.rect(bx0, by0, bx1 - bx0, by1 - by0);
  g.clip();
  const step = 3.2 * u;
  for (let k = -40; k < 60; k++) {
    g.beginPath();
    g.moveTo(bx0 + k * step, by0);
    g.lineTo(bx0 + k * step + (by1 - by0), by1);
    g.stroke();
    g.beginPath();
    g.moveTo(bx0 + k * step, by0);
    g.lineTo(bx0 + k * step - (by1 - by0), by1);
    g.stroke();
  }
  g.restore();
  g.beginPath();
  g.rect(bx0, by0, bx1 - bx0, by1 - by0);
  g.stroke();
  // Net stays from the frame corners back to the rear net.
  g.beginPath();
  g.moveTo(x0, yTop);
  g.lineTo(bx0, by0);
  g.moveTo(x1, yTop);
  g.lineTo(bx1, by0);
  g.moveTo(x0, yBot);
  g.lineTo(bx0, by1);
  g.moveTo(x1, yBot);
  g.lineTo(bx1, by1);
  g.stroke();
  // Ground line.
  g.strokeStyle = ink;
  g.lineWidth = Math.max(1.2, 0.45 * u);
  g.beginPath();
  g.moveTo(cx - 47 * u, yBot);
  g.lineTo(cx + 47 * u, yBot);
  g.stroke();
  // Goal frame: posts and crossbar.
  const t = 2.2 * u;
  g.fillStyle = ink;
  g.fillRect(x0 - t / 2, yTop - t / 2, t, gh + t / 2);
  g.fillRect(x1 - t / 2, yTop - t / 2, t, gh + t / 2);
  g.fillRect(x0 - t / 2, yTop - t / 2, gw + t, t);
  // Dimension: width 24' below the ground line.
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.lineWidth = Math.max(1, 0.38 * u);
  const dy = yBot + 7 * u;
  g.beginPath();
  g.moveTo(x0, yBot + 1.5 * u);
  g.lineTo(x0, dy + 1.8 * u);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, yBot + 1.5 * u);
  g.lineTo(x1, dy + 1.8 * u);
  g.stroke();
  const lab = "24'";
  g.font = "600 " + (5.2 * u).toFixed(1) + "px " + SIGN_FONT;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lw = g.measureText(lab).width + 3 * u;
  hofArrow(g, x0, dy, cx - lw / 2, dy, 2.2 * u);
  hofArrow(g, cx + lw / 2, dy, x1, dy, 2.2 * u);
  g.fillText(lab, cx, dy);
  // Dimension: height 8' to the left.
  const dx = x0 - 6.5 * u;
  g.beginPath();
  g.moveTo(x0 - 1.5 * u, yTop);
  g.lineTo(dx - 1.8 * u, yTop);
  g.stroke();
  g.beginPath();
  g.moveTo(x0 - 1.5 * u, yBot);
  g.lineTo(dx - 1.8 * u, yBot);
  g.stroke();
  const hl = "8'";
  const hh = g.measureText(hl).width + 2.5 * u;
  const ym = (yTop + yBot) / 2;
  hofArrow(g, dx, yTop, dx, ym - hh / 2, 2.2 * u);
  hofArrow(g, dx, ym + hh / 2, dx, yBot, 2.2 * u);
  g.save();
  g.translate(dx, ym);
  g.rotate(-Math.PI / 2);
  g.fillText(hl, 0, 0);
  g.restore();
  // Caption.
  const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
  g.font = "700 " + (6.4 * u).toFixed(1) + "px " + SIGN_FONT;
  ls.letterSpacing = (0.6 * u).toFixed(1) + "px";
  g.fillText("8' \u00d7 24'  \u00b7  SINCE 1863.", cx, dy + 9.5 * u);
  ls.letterSpacing = "0px";
  g.restore();
}

/** Front print for one Hall of Fame graphic tee, mapped onto the shirt bounding box like teeFrontTexture. */
function hofTeeTexture(id: HofTeeId, scale = 2): THREE.CanvasTexture {
  const W = 640 * scale;
  const H = Math.round((W * TEE_H) / TEE_W);
  const tex = canvasTex(W, H, (g) => {
    const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
    ls.letterSpacing = "0px";
    if (id === "crest") {
      // Billy's original blue Everybody Soccer crest tee, exactly as it hung on the rail before.
      const ct = teeFrontTexture("crest");
      g.imageSmoothingQuality = "high";
      g.drawImage(ct.image as HTMLCanvasElement, 0, 0, W, H);
      ct.dispose();
    } else if (id === "goalframe") {
      hofFabric(g, W, H, "#2f4a38", true, 17);
      drawGoalFrameGraphic(g, W / 2, H * 0.2, W * 0.6);
    } else if (id === "spread") {
      hofFabric(g, W, H, "#2c2d2a", true, 23);
      const im = hofImage("hof-spread-alpha.png");
      if (hofReady(im)) {
        const gw = W * 0.6;
        const gh = (gw * im.naturalHeight) / im.naturalWidth;
        const c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const cg = c.getContext("2d")!;
        cg.drawImage(im, 0, 0);
        const d = cg.getImageData(0, 0, c.width, c.height);
        const px = d.data;
        for (let i = 0; i < px.length; i += 4) {
          const a = px[i];
          px[i] = 198;
          px[i + 1] = 192;
          px[i + 2] = 180;
          px[i + 3] = a;
        }
        cg.putImageData(d, 0, 0);
        g.imageSmoothingQuality = "high";
        g.drawImage(c, W / 2 - gw / 2, H * 0.17, gw, gh);
      }
    } else {
      hofFabric(g, W, H, "#d2c2aa", false, 31);
      const im = hofImage("hof-newspaper-graphic.webp");
      if (hofReady(im)) {
        const gh = H * 0.74;
        const gw = (gh * im.naturalWidth) / im.naturalHeight;
        const c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const cg = c.getContext("2d")!;
        cg.drawImage(im, 0, 0);
        const d = cg.getImageData(0, 0, c.width, c.height);
        const px = d.data;
        // Shift the print's newsprint ground onto the shirt colour; the dark ink stays dark.
        const shirt = [210, 194, 170];
        const paper = [209, 193, 173];
        for (let i = 0; i < px.length; i += 4) {
          const lum = 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
          if (lum > 120) {
            for (let k = 0; k < 3; k++) px[i + k] = Math.max(0, Math.min(255, px[i + k] + (shirt[k] - paper[k])));
          }
        }
        cg.putImageData(d, 0, 0);
        // Feather the print edges into the cloth.
        const x = W / 2 - gw / 2,
          y = H * 0.15;
        g.save();
        g.imageSmoothingQuality = "high";
        const m = document.createElement("canvas");
        m.width = c.width;
        m.height = c.height;
        const mg = m.getContext("2d")!;
        mg.drawImage(c, 0, 0);
        mg.globalCompositeOperation = "destination-in";
        const fx = c.width * 0.035,
          fy = c.height * 0.025;
        const hgr = mg.createLinearGradient(0, 0, c.width, 0);
        hgr.addColorStop(0, "rgba(0,0,0,0)");
        hgr.addColorStop(fx / c.width, "rgba(0,0,0,1)");
        hgr.addColorStop(1 - fx / c.width, "rgba(0,0,0,1)");
        hgr.addColorStop(1, "rgba(0,0,0,0)");
        mg.fillStyle = hgr;
        mg.fillRect(0, 0, c.width, c.height);
        const vgr = mg.createLinearGradient(0, 0, 0, c.height);
        vgr.addColorStop(0, "rgba(0,0,0,0)");
        vgr.addColorStop(fy / c.height, "rgba(0,0,0,1)");
        vgr.addColorStop(1 - fy / c.height, "rgba(0,0,0,1)");
        vgr.addColorStop(1, "rgba(0,0,0,0)");
        mg.fillStyle = vgr;
        mg.fillRect(0, 0, c.width, c.height);
        g.drawImage(m, x, y, gw, gh);
        g.restore();
      }
    }
  });
  hofRedraws.push(() => {
    (tex.userData as { redraw?: () => void }).redraw?.();
  });
  return tex;
}

/** Shape geometry for the shirt front with UVs mapped to the shirt bounding box. */
function teeFrontGeometry(): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(teeShape(), 12);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - TEE_X0) / TEE_W;
    uv[i * 2 + 1] = (pos.getY(i) - TEE_Y0) / TEE_H;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

// ---------------------------------------------------------------------------
// Retro 90s keeper jerseys, felt pennants, ceramic mugs, mini match balls, knit scarves.
// ---------------------------------------------------------------------------

type RetroKit = "early" | "mid" | "late";
type Pt = [number, number];

/** Closed outline through points with quadratic smoothing (each point is a control point, curve passes midpoints). */
function smoothClosed(g: Path2D, pts: Pt[]){
  const n=pts.length; const mid=(a: Pt,b: Pt): Pt=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const m0=mid(pts[n-1],pts[0]); g.moveTo(m0[0],m0[1]);
  for(let i=0;i<n;i++){const p=pts[i]; const m=mid(p,pts[(i+1)%n]); g.quadraticCurveTo(p[0],p[1],m[0],m[1]);}
  g.closePath();
}
const OUT: Pt[]=[[318,352],[262,470],[236,640],[236,820],[252,958],[330,972],[404,958],[398,800],[404,640],[424,540],[446,640],[452,860],[456,1108],[620,1122],[768,1126],[916,1122],[1080,1108],[1084,860],[1090,640],[1112,540],[1132,640],[1138,800],[1132,958],[1206,972],[1284,958],[1300,820],[1300,640],[1274,470],[1218,352],[1150,262],[1060,214],[930,196],[880,190],[768,262],[656,190],[606,196],[476,214],[386,262]];
function retroOutline(){const p=new Path2D(); smoothClosed(p,OUT); return p;}

// Linen backing
function retroLinen(g: CanvasRenderingContext2D,W: number,H: number,seed: number){
  g.fillStyle='#e3d8c1'; g.fillRect(0,0,W,H);
  let s=seed; const rnd=()=>((s=(s*16807)%2147483647)/2147483647);
  for(let x=0;x<W;x+=3){ g.fillStyle='rgba(120,100,70,'+(0.03+rnd()*0.07).toFixed(3)+')'; g.fillRect(x+rnd()*1.5,0,1,H);} 
  for(let y=0;y<H;y+=3){ g.fillStyle='rgba(255,250,235,'+(0.05+rnd()*0.1).toFixed(3)+')'; g.fillRect(0,y+rnd()*1.5,W,1);}
  for(let i=0;i<9000;i++){ const l=rnd()<0.5; g.fillStyle=l?'rgba(255,255,240,0.10)':'rgba(90,70,45,0.08)'; g.fillRect(rnd()*W,rnd()*H,2,2);} 
  // vignette / interior frame shadow
  const v=g.createRadialGradient(W/2,H/2,H*0.35,W/2,H/2,W*0.62);
  v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(40,25,12,0.22)');
  g.fillStyle=v; g.fillRect(0,0,W,H);
  let lg;
  lg=g.createLinearGradient(0,0,0,70); lg.addColorStop(0,'rgba(15,8,4,0.55)'); lg.addColorStop(1,'rgba(15,8,4,0)'); g.fillStyle=lg; g.fillRect(0,0,W,70);
  lg=g.createLinearGradient(0,0,90,0); lg.addColorStop(0,'rgba(15,8,4,0.4)'); lg.addColorStop(1,'rgba(15,8,4,0)'); g.fillStyle=lg; g.fillRect(0,0,90,H);
  lg=g.createLinearGradient(W,0,W-60,0); lg.addColorStop(0,'rgba(15,8,4,0.3)'); lg.addColorStop(1,'rgba(15,8,4,0)'); g.fillStyle=lg; g.fillRect(W-60,0,60,H);
  lg=g.createLinearGradient(0,H,0,H-50); lg.addColorStop(0,'rgba(15,8,4,0.3)'); lg.addColorStop(1,'rgba(15,8,4,0)'); g.fillStyle=lg; g.fillRect(0,H-50,W,50);
}

function retroNoise(g: CanvasRenderingContext2D,W: number,H: number,n: number,seed: number,a1: number,a2: number){
  let s=seed; const rnd=()=>((s=(s*16807)%2147483647)/2147483647);
  for(let i=0;i<n;i++){ const l=rnd()<0.5; g.fillStyle=l?'rgba(255,255,255,'+(a1*rnd()).toFixed(3)+')':'rgba(0,0,0,'+(a2*rnd()).toFixed(3)+')'; g.fillRect(rnd()*W,rnd()*H,1+rnd()*2,1+rnd()*2);} 
}

const KITS={
 early:{base:'#1f4d36', sleeve:'#1f4d36', rib:'#e9e6dc', pad:'#26282a'},
 mid:{base:'#1c2f63', sleeve:'#1c2f63', rib:'#16264f', pad:'#14203f'},
 late:{base:'#6b2230', sleeve:'#6b2230', rib:'#161417', pad:'#2b2d31'},
};

function drawRetroKit(g: CanvasRenderingContext2D,kit: RetroKit){
  const W=1536,H=1248;
  const o=retroOutline();
  const k=KITS[kit];
  // drop shadow on linen
  g.save(); g.shadowColor='rgba(20,12,6,0.55)'; g.shadowBlur=34; g.shadowOffsetX=14; g.shadowOffsetY=22;
  g.fillStyle=k.base; g.fill(o); g.restore();
  g.save(); g.clip(o);
  g.fillStyle=k.base; g.fillRect(0,0,W,H);

  if(kit==='early'){
    // tonal diamond jacquard
    g.save(); g.strokeStyle='rgba(255,255,255,0.055)'; g.lineWidth=2;
    for(let d=-H; d<W+H; d+=26){ g.beginPath(); g.moveTo(d,0); g.lineTo(d+H,H); g.stroke(); g.beginPath(); g.moveTo(d,H); g.lineTo(d+H,0); g.stroke(); }
    g.restore();
    // charcoal sleeves
    g.fillStyle='#26282a';
    g.beginPath(); g.moveTo(0,0); g.lineTo(436,0); g.lineTo(424,600); g.lineTo(0,600); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W,0); g.lineTo(1100,0); g.lineTo(1112,600); g.lineTo(W,600); g.closePath(); g.fill();
    // charcoal shoulders / yoke
    g.fillStyle='#26282a';
    g.beginPath(); g.moveTo(300,0); g.lineTo(1236,0); g.lineTo(1236,300); g.quadraticCurveTo(768,420,300,300); g.closePath(); g.fill();
    // diagonal chest chevrons (white / green) below yoke
    const chev=(y: number,col: string,t: number)=>{ g.fillStyle=col; g.beginPath(); g.moveTo(380,y); g.lineTo(768,y+150); g.lineTo(1156,y); g.lineTo(1156,y+t); g.lineTo(768,y+150+t); g.lineTo(380,y+t); g.closePath(); g.fill(); };
    chev(420,'#e9e6dc',26);
    chev(462,'#1f4d36',34);
    chev(510,'#e9e6dc',26);
    // piping along yoke bottom
    g.strokeStyle='#e9e6dc'; g.lineWidth=6; g.beginPath(); g.moveTo(300,300); g.quadraticCurveTo(768,420,1236,300); g.stroke();
  } else if(kit==='mid'){
    // subtle tonal texture
    g.save(); g.strokeStyle='rgba(255,255,255,0.04)'; g.lineWidth=2;
    for(let x=0;x<W;x+=14){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); }
    g.restore();
    // asymmetric panels: teal panel on wearer's right (viewer left) shoulder sweeping down
    g.fillStyle='#1f7a78';
    g.beginPath(); g.moveTo(300,0); g.lineTo(700,0); g.lineTo(560,560); g.lineTo(380,1126); g.lineTo(200,1126); g.lineTo(200,500); g.closePath(); g.fill();
    // gold thin stripe beside it
    g.fillStyle='#b8963e';
    g.beginPath(); g.moveTo(700,0); g.lineTo(740,0); g.lineTo(600,560); g.lineTo(420,1126); g.lineTo(380,1126); g.lineTo(560,560); g.closePath(); g.fill();
    // white piping edges
    g.strokeStyle='rgba(240,238,230,0.9)'; g.lineWidth=5;
    g.beginPath(); g.moveTo(740,0); g.lineTo(600,560); g.lineTo(420,1126); g.stroke();
    // right sleeve teal with gold band
    g.fillStyle='#1f7a78'; g.fillRect(1100,0,W-1100,600);
    g.fillStyle='#b8963e'; g.fillRect(1100,470,W-1100,34);
    g.fillStyle='#1f7a78'; g.fillRect(0,470,436,34);
  } else {
    // tonal vertical jacquard stripes
    for(let x=0;x<W;x+=44){ g.fillStyle='rgba(255,220,220,0.06)'; g.fillRect(x,0,18,H); g.fillStyle='rgba(0,0,0,0.08)'; g.fillRect(x+22,0,8,H);} 
    // charcoal sleeves (raglan)
    g.fillStyle='#3a3d43';
    g.beginPath(); g.moveTo(0,0); g.lineTo(420,0); g.lineTo(430,640); g.lineTo(0,640); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W,0); g.lineTo(1116,0); g.lineTo(1106,640); g.lineTo(W,640); g.closePath(); g.fill();
    // horizontal chest band
    g.fillStyle='#3a3d43'; g.fillRect(0,470,W,190);
    g.fillStyle='#c9b48a'; g.fillRect(0,462,W,10); g.fillRect(0,658,W,10);
    g.fillStyle='#3a3d43'; g.fillRect(0,470,436,0);
    // band continues on sleeves in darker tone
    g.fillStyle='#2b2d31'; g.fillRect(0,470,436,190); g.fillRect(1100,470,W-1100,190);
    // stitched raglan sleeve seams from the collar out to the underarm
    g.strokeStyle='rgba(0,0,0,0.45)'; g.lineWidth=3; g.setLineDash([8,6]);
    g.beginPath(); g.moveTo(640,200); g.quadraticCurveTo(520,330,432,560); g.stroke();
    g.beginPath(); g.moveTo(896,200); g.quadraticCurveTo(1016,330,1104,560); g.stroke();
    g.strokeStyle='rgba(255,255,255,0.14)'; g.lineWidth=2;
    g.beginPath(); g.moveTo(646,204); g.quadraticCurveTo(527,334,438,562); g.stroke();
    g.beginPath(); g.moveTo(890,204); g.quadraticCurveTo(1010,334,1098,562); g.stroke();
    g.setLineDash([]);
  }

  // side seams & underarm seams (stitched)
  const seam=(pts: Pt[],col?: string)=>{ g.strokeStyle=col||'rgba(0,0,0,0.35)'; g.lineWidth=3; g.setLineDash([7,6]); g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.stroke(); g.setLineDash([]); };
  seam([[440,560],[446,860],[450,1090]]);
  seam([[1096,560],[1090,860],[1086,1090]]);

  // elbow pads
  const pad=(cx: number,cy: number,ang: number)=>{
    g.save(); g.translate(cx,cy); g.rotate(ang);
    g.fillStyle=k.pad; g.beginPath(); g.roundRect(-78,-120,156,240,50); g.fill();
    g.strokeStyle='rgba(255,255,255,0.18)'; g.lineWidth=3; g.setLineDash([6,5]); g.beginPath(); g.roundRect(-66,-108,132,216,44); g.stroke(); g.setLineDash([]);
    // quilting diamonds
    g.save(); g.beginPath(); g.roundRect(-66,-108,132,216,44); g.clip();
    g.strokeStyle='rgba(0,0,0,0.35)'; g.lineWidth=3;
    for(let d=-300; d<300; d+=36){ g.beginPath(); g.moveTo(d,-130); g.lineTo(d+260,130); g.stroke(); g.beginPath(); g.moveTo(d,130); g.lineTo(d+260,-130); g.stroke(); }
    g.strokeStyle='rgba(255,255,255,0.10)'; g.lineWidth=2;
    for(let d=-300; d<300; d+=36){ g.beginPath(); g.moveTo(d+3,-130); g.lineTo(d+263,130); g.stroke(); }
    g.restore();
    // puff highlight
    const rg=g.createRadialGradient(-20,-40,10,0,0,140); rg.addColorStop(0,'rgba(255,255,255,0.12)'); rg.addColorStop(1,'rgba(0,0,0,0.18)');
    g.fillStyle=rg; g.beginPath(); g.roundRect(-78,-120,156,240,50); g.fill();
    g.restore();
  };
  pad(318,690,0.03); pad(1218,690,-0.03);

  // cuffs
  const cuff=(x0: number,x1: number,rib: string)=>{
    g.fillStyle=rib; g.fillRect(x0,890,x1-x0,120);
    for(let x=x0;x<x1;x+=9){ g.fillStyle='rgba(0,0,0,0.16)'; g.fillRect(x,890,3,120); g.fillStyle='rgba(255,255,255,0.12)'; g.fillRect(x+4,890,2,120);} 
    g.fillStyle='rgba(0,0,0,0.25)'; g.fillRect(x0,888,x1-x0,5);
  };
  const ribC = kit==='early' ? '#e9e6dc' : kit==='mid' ? '#16264f' : '#161417';
  cuff(200,440,ribC); cuff(1096,1340,ribC);
  if(kit==='mid'){ g.fillStyle='#b8963e'; cuff; g.fillRect(200,890,240,8); g.fillRect(1096,890,244,8); g.fillStyle='#eeeeea'; g.fillRect(200,900,240,5); g.fillRect(1096,900,244,5);} 
  if(kit==='early'){ g.fillStyle='#1f4d36'; g.fillRect(200,905,240,10); g.fillRect(1096,905,244,10); }

  // hem rib
  g.fillStyle=ribC; g.fillRect(440,1052,660,90);
  for(let x=440;x<1100;x+=9){ g.fillStyle='rgba(0,0,0,0.16)'; g.fillRect(x,1052,3,90); g.fillStyle='rgba(255,255,255,0.12)'; g.fillRect(x+4,1052,2,90);} 
  g.fillStyle='rgba(0,0,0,0.22)'; g.fillRect(440,1050,660,5);

  // fabric folds: soft vertical drape
  const fold=(x: number,w: number,a: number,y0: number,y1: number)=>{ const lg=g.createLinearGradient(x-w,0,x+w,0); lg.addColorStop(0,'rgba(0,0,0,0)'); lg.addColorStop(0.45,'rgba(0,0,0,'+a+')'); lg.addColorStop(0.55,'rgba(255,255,255,'+(a*0.7)+')'); lg.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=lg; g.fillRect(x-w,y0,2*w,y1-y0); };
  fold(560,40,0.16,380,1120); fold(700,34,0.12,420,1120); fold(860,38,0.14,420,1120); fold(990,36,0.15,380,1120);
  fold(320,30,0.14,380,880); fold(1216,30,0.14,380,880);
  // diagonal crease from underarms
  g.save(); g.globalAlpha=0.5;
  fold(640,26,0.10,560,900); 
  g.restore();

  // edge shading (rounded volume at silhouette edges)
  g.save(); g.clip(o); g.strokeStyle='rgba(0,0,0,0.28)'; g.lineWidth=26; g.filter='blur(10px)'; g.stroke(o); g.filter='none'; g.restore();
  // top light
  const tl=g.createLinearGradient(0,180,0,1120); tl.addColorStop(0,'rgba(255,255,255,0.10)'); tl.addColorStop(0.5,'rgba(255,255,255,0)'); tl.addColorStop(1,'rgba(0,0,0,0.14)');
  g.fillStyle=tl; g.fillRect(0,0,W,H);
  // satin sheen diagonal
  const sh=g.createLinearGradient(300,200,1200,1100); sh.addColorStop(0,'rgba(255,255,255,0)'); sh.addColorStop(0.38,'rgba(255,255,255,0)'); sh.addColorStop(0.47,'rgba(255,255,255,0.10)'); sh.addColorStop(0.55,'rgba(255,255,255,0)'); sh.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=sh; g.fillRect(0,0,W,H);
  retroNoise(g,W,H,60000,7,0.10,0.12);
  g.restore();

  // collar (drawn over, slightly outside neckline)
  retroCollar(g,kit);

  // crest
  retroCrest(g, 930, 380, kit);
}

function retroCollar(g: CanvasRenderingContext2D,kit: RetroKit){
  if(kit==='early'){
    // white fold-over polo collar: two leaves
    const leaf=(mirror: boolean)=>{
      g.save(); if(mirror){ g.translate(1536,0); g.scale(-1,1);} 
      g.shadowColor='rgba(0,0,0,0.35)'; g.shadowBlur=14; g.shadowOffsetY=8;
      g.fillStyle='#eceade';
      g.beginPath(); g.moveTo(640,176); g.quadraticCurveTo(560,180,520,226); g.lineTo(640,330); g.lineTo(756,318); g.lineTo(770,262); g.quadraticCurveTo(712,236,676,196); g.closePath(); g.fill();
      g.shadowColor='transparent';
      // shading on leaf
      const lg=g.createLinearGradient(520,180,760,330); lg.addColorStop(0,'rgba(255,255,255,0.35)'); lg.addColorStop(1,'rgba(120,110,90,0.25)');
      g.fillStyle=lg; g.fill();
      g.strokeStyle='rgba(90,80,60,0.35)'; g.lineWidth=3; g.stroke();
      // stitch line near edge
      g.strokeStyle='rgba(120,110,90,0.45)'; g.lineWidth=2; g.setLineDash([6,5]);
      g.beginPath(); g.moveTo(536,226); g.lineTo(644,318); g.stroke(); g.setLineDash([]);
      g.restore();
    };
    leaf(false); leaf(true);
    // placket
    g.fillStyle='#e6e3d8'; g.shadowColor='rgba(0,0,0,0.3)'; g.shadowBlur=8;
    g.beginPath(); g.roundRect(734,280,68,150,8); g.fill(); g.shadowColor='transparent';
    g.strokeStyle='rgba(90,80,60,0.35)'; g.lineWidth=2; g.stroke();
    for(const y of [320,382]){ g.fillStyle='#f4f1e6'; g.beginPath(); g.arc(768,y,11,0,Math.PI*2); g.fill(); g.strokeStyle='rgba(80,70,50,0.5)'; g.lineWidth=2; g.stroke(); g.fillStyle='rgba(80,70,50,0.6)'; g.fillRect(763,y-1,4,2); g.fillRect(767,y-5,2,4);} 
  } else {
    const col = kit==='mid' ? '#16264f' : '#161417';
    g.save(); g.shadowColor='rgba(0,0,0,0.4)'; g.shadowBlur=12; g.shadowOffsetY=6;
    g.fillStyle=col; g.beginPath();
    g.moveTo(640,168); g.quadraticCurveTo(700,176,768,262); g.quadraticCurveTo(836,176,896,168);
    g.lineTo(912,206); g.quadraticCurveTo(840,222,768,330); g.quadraticCurveTo(696,222,624,206); g.closePath(); g.fill();
    g.shadowColor='transparent';
    g.save(); g.clip();
    for(let x=600;x<940;x+=8){ g.fillStyle='rgba(0,0,0,0.25)'; g.fillRect(x,150,3,200); g.fillStyle='rgba(255,255,255,0.12)'; g.fillRect(x+4,150,2,200);} 
    g.restore();
    if(kit==='mid'){ g.strokeStyle='#eeeeea'; g.lineWidth=6; g.beginPath(); g.moveTo(628,200); g.quadraticCurveTo(700,216,768,318); g.quadraticCurveTo(836,216,908,200); g.stroke();
      g.strokeStyle='#b8963e'; g.lineWidth=5; g.beginPath(); g.moveTo(634,184); g.quadraticCurveTo(700,196,768,292); g.quadraticCurveTo(836,196,902,184); g.stroke(); }
    g.restore();
  }
}

function retroCrest(g: CanvasRenderingContext2D,x: number,y: number,kit: RetroKit){
  g.save(); g.translate(x,y);
  g.shadowColor='rgba(0,0,0,0.35)'; g.shadowBlur=4; g.shadowOffsetY=2;
  g.fillStyle= kit==='late' ? '#c9b48a' : '#e9e6dc';
  g.beginPath(); g.moveTo(0,-40); g.lineTo(34,-22); g.lineTo(28,20); g.lineTo(0,46); g.lineTo(-28,20); g.lineTo(-34,-22); g.closePath(); g.fill();
  g.shadowColor='transparent';
  g.strokeStyle= kit==='early' ? '#1f4d36' : kit==='mid' ? '#1c2f63' : '#6b2230'; g.lineWidth=4; g.stroke();
  g.fillStyle='#2a1e16'; g.font='700 17px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('GKHOF',0,2);
  g.restore();
}

/** Shadow-box interior: warm archival linen backing with the framed retro keeper jersey, drop shadow and interior frame shadow. */
function retroShadowBoxTexture(kit: RetroKit): THREE.CanvasTexture {
  return canvasTex(1536, 1248, (g) => {
    retroLinen(g, 1536, 1248, kit === "early" ? 11 : kit === "mid" ? 12 : 13);
    drawRetroKit(g, kit);
  });
}

function shapeWithBoxUVs(shape: THREE.Shape, x0: number, y0: number, w: number, h: number): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(shape, 12);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - x0) / w;
    uv[i * 2 + 1] = (pos.getY(i) - y0) / h;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Triangular wool-felt pennant, point to the right; letters run along its length. */
function pennantTexture(bg: string, ink: string, trim: string, text: string, sub: string): THREE.CanvasTexture {
  const W = 900;
  const H = 420;
  return canvasTex(W, H, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    let seed = 9;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)";
      g.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
    // Contrasting felt border following the triangle edges.
    g.strokeStyle = trim;
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(34, 26);
    g.lineTo(W - 30, H / 2);
    g.lineTo(34, H - 26);
    g.stroke();
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
    let size = 120;
    g.font = "700 " + size + "px " + SIGN_FONT;
    ls.letterSpacing = "8px";
    while (g.measureText(text).width > W * 0.5 && size > 20) {
      size -= 4;
      g.font = "700 " + size + "px " + SIGN_FONT;
    }
    g.fillText(text, W * 0.37, H * 0.47);
    g.font = "600 40px " + SIGN_FONT;
    ls.letterSpacing = "6px";
    g.fillStyle = trim;
    g.fillText(sub, W * 0.37, H * 0.66);
    ls.letterSpacing = "0px";
  });
}

function pennantShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.3);
  s.lineTo(0.62, 0.15);
  s.lineTo(0, 0.0);
  s.closePath();
  return s;
}

/** Ceramic mug side: matte glaze with centred lettering. */
function mugSideTexture(bg: string, ink: string, accent: string, big: string, small: string): THREE.CanvasTexture {
  const W = 512;
  const H = 320;
  return canvasTex(W, H, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";
      g.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
    // The visible front is the middle of the wrap.
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
    ls.letterSpacing = "4px";
    g.font = "700 " + (big.length > 3 ? 70 : 120) + "px " + SIGN_FONT;
    g.fillText(big, W / 2, H * 0.46);
    g.strokeStyle = accent;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(W / 2 - 70, H * 0.66);
    g.lineTo(W / 2 + 70, H * 0.66);
    g.stroke();
    g.fillStyle = accent;
    g.font = "600 30px " + SIGN_FONT;
    ls.letterSpacing = "5px";
    g.fillText(small, W / 2, H * 0.78);
    ls.letterSpacing = "0px";
  });
}

/** Classic truncated-icosahedron style panel layout on a ball. */
function matchBallTexture(base: string, panel: string, accent: string, label: string): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  return canvasTex(W, H, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    const pent = (cx: number, cy: number, r: number, rot: number, fill: string) => {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + (i * 2 * Math.PI) / 5;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = "rgba(30,26,23,0.55)";
      g.lineWidth = 2;
      g.stroke();
    };
    for (let i = 0; i < 6; i++) {
      pent((W / 6) * (i + 0.5), H * 0.36, 30, -Math.PI / 2, panel);
      pent((W / 6) * i, H * 0.78, 24, Math.PI / 2, accent);
    }
    g.fillStyle = "rgba(30,26,23,0.7)";
    g.font = "600 18px " + SIGN_FONT;
    g.textAlign = "center";
    g.fillText(label, W * 0.25, H * 0.6);
    g.fillText(label, W * 0.75, H * 0.6);
  });
}

function placardTexture(title: string, sub?: string): THREE.CanvasTexture {
  const lines: LabelLine[] = [{ text: title, size: 50, spacing: 2 }];
  // No subtitle: the title alone is centred vertically on the card by textTexture.
  if (sub !== undefined) lines.push({ text: sub, size: 30, color: "#7a5a32", font: SERIF });
  return textTexture(
    384,
    128,
    "#f3ead8",
    lines,
    "#b8914a",
  );
}


// ---- Dick, Kerr Ladies heritage jersey & cap (Museum Shop display) ----
/** Vintage long-sleeve lace-up football jersey outline in metres: hem at y = 0, centred on x. */
const DK_JERSEY_PTS: [number, number][] = [
  [-0.2, 0.0], [-0.205, 0.25], [-0.2, 0.45],
  [-0.318, 0.405], [-0.352, 0.452], [-0.356, 0.505], [-0.33, 0.548],
  [-0.2, 0.625], [-0.075, 0.662],
  [-0.056, 0.656], [-0.04, 0.622], [0, 0.608], [0.04, 0.622], [0.056, 0.656],
  [0.075, 0.662], [0.2, 0.625],
  [0.33, 0.548], [0.356, 0.505], [0.352, 0.452], [0.318, 0.405],
  [0.2, 0.45], [0.205, 0.25], [0.2, 0.0],
  [0.1, -0.008], [-0.1, -0.008],
];
const DK_X0 = -0.36;
const DK_W = 0.72;
const DK_Y0 = -0.012;
const DK_H = 0.69;

function dkJerseyShape(): THREE.Shape {
  const pts = DK_JERSEY_PTS;
  const n = pts.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const sh = new THREE.Shape();
  const m0 = mid(pts[n - 1], pts[0]);
  sh.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % n]);
    sh.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  sh.closePath();
  return sh;
}

function dkJerseyShapeGeometry(): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(dkJerseyShape(), 14);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - DK_X0) / DK_W;
    uv[i * 2 + 1] = (pos.getY(i) - DK_Y0) / DK_H;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Front of the Dick, Kerr Ladies heritage jersey: heavy cotton with black-and-white vertical stripes, white lace-up collar. */
function dkJerseyTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = Math.round((W * DK_H) / DK_W);
  return canvasTex(W, H, (g) =>
    paintDkJersey(
      g,
      (x) => ((x - DK_X0) / DK_W) * W,
      (y) => H - ((y - DK_Y0) / DK_H) * H,
      W,
      H,
    ),
  );
}

/** Paints the Dick, Kerr Ladies heritage jersey artwork (in jersey-metre coordinates via px/py) onto a canvas. */
function paintDkJersey(g: CanvasRenderingContext2D, px: (x: number) => number, py: (y: number) => number, W: number, H: number): void {
  {
    const BLACK = "#232120";
    const WHITE = "#ece6d8"; // warm, slightly aged cotton white
    g.fillStyle = WHITE;
    g.fillRect(0, 0, W, H);
    // Vertical stripes: broad black and white bands, symmetric about the centre.
    const stripes = 11;
    const bodyHalf = 0.215;
    const sw = (bodyHalf * 2) / stripes;
    for (let i = 0; i < stripes; i++) {
      if (i % 2 === 0) continue;
      g.fillStyle = BLACK;
      g.fillRect(px(-bodyHalf + i * sw), 0, (sw / DK_W) * W + 1, H);
    }
    // Sleeve stripes continue the vertical rhythm.
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const x0 = s < 0 ? -0.36 + k * 0.038 : 0.215 + k * 0.038;
        if (k % 2 === (s < 0 ? 0 : 1)) {
          g.fillStyle = BLACK;
          g.fillRect(px(x0), 0, (0.038 / DK_W) * W + 1, H);
        }
      }
      // Shoulder seam hint.
      g.strokeStyle = "rgba(0,0,0,0.22)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(px(s * 0.205), py(0.64));
      g.lineTo(px(s * 0.15), py(0.47));
      g.stroke();
    }
    // Knitted weave.
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26000; i++) {
      const l = rnd() < 0.5;
      g.fillStyle = l ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)";
      g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // Soft vertical drape folds.
    const fold = (x: number, w: number, a: number) => {
      const lg = g.createLinearGradient(px(x - w), 0, px(x + w), 0);
      lg.addColorStop(0, "rgba(0,0,0,0)");
      lg.addColorStop(0.45, "rgba(0,0,0," + a + ")");
      lg.addColorStop(0.55, "rgba(255,255,255," + a * 0.6 + ")");
      lg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lg;
      g.fillRect(px(x - w), py(0.6), px(x + w) - px(x - w), py(-0.01) - py(0.6));
    };
    fold(-0.12, 0.03, 0.13);
    fold(0.02, 0.025, 0.1);
    fold(0.13, 0.03, 0.12);
    // Hem and cuff bands (ribbed, dark).
    const rib = (x0: number, x1: number, y0: number, y1: number) => {
      g.fillStyle = "#2b2927";
      g.fillRect(px(x0), py(y1), px(x1) - px(x0), py(y0) - py(y1));
      for (let x = px(x0); x < px(x1); x += 6) {
        g.fillStyle = "rgba(255,255,255,0.10)";
        g.fillRect(x, py(y1), 2, py(y0) - py(y1));
      }
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(px(x0), py(y1), px(x1) - px(x0), 3);
    };
    rib(-0.22, 0.22, -0.02, 0.035);
    rib(-0.36, -0.325, 0.45, 0.585);
    rib(0.325, 0.36, 0.45, 0.585);
    // Edge shading for rounded volume.
    const es = g.createLinearGradient(0, py(0.67), 0, py(-0.01));
    es.addColorStop(0, "rgba(255,255,255,0.08)");
    es.addColorStop(0.5, "rgba(255,255,255,0)");
    es.addColorStop(1, "rgba(0,0,0,0.14)");
    g.fillStyle = es;
    g.fillRect(0, 0, W, H);

    // White lace-up collar: a pointed fold-down collar with a laced placket.
    const collar = (k: number) => {
      g.beginPath();
      g.moveTo(px(-0.062 * k), py(0.672));
      g.quadraticCurveTo(px(-0.1 * k), py(0.665), px(-0.112 * k), py(0.62));
      g.lineTo(px(-0.05 * k), py(0.575));
      g.lineTo(px(0), py(0.6));
      g.lineTo(px(0.05 * k), py(0.575));
      g.lineTo(px(0.112 * k), py(0.62));
      g.quadraticCurveTo(px(0.1 * k), py(0.665), px(0.062 * k), py(0.672));
      g.closePath();
    };
    g.save();
    g.shadowColor = "rgba(0,0,0,0.35)";
    g.shadowBlur = 8;
    g.shadowOffsetY = 4;
    g.fillStyle = "#f3eee2";
    collar(1);
    g.fill();
    g.restore();
    g.strokeStyle = "rgba(90,75,55,0.35)";
    g.lineWidth = 2;
    collar(1);
    g.stroke();
    // Neck opening.
    g.fillStyle = "#1b1917";
    g.beginPath();
    g.moveTo(px(-0.052), py(0.668));
    g.quadraticCurveTo(px(0), py(0.62), px(0.052), py(0.668));
    g.quadraticCurveTo(px(0), py(0.65), px(-0.052), py(0.668));
    g.fill();
    // Laced placket.
    g.fillStyle = "#f3eee2";
    g.beginPath();
    g.roundRect(px(-0.022), py(0.6), px(0.022) - px(-0.022), py(0.47) - py(0.6), 6);
    g.fill();
    g.strokeStyle = "rgba(90,75,55,0.35)";
    g.stroke();
    g.strokeStyle = "#3a322a";
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const ya = 0.585 - i * 0.03;
      const yb = ya - 0.02;
      g.beginPath();
      g.moveTo(px(-0.014), py(ya));
      g.lineTo(px(0.014), py(yb));
      g.stroke();
      g.beginPath();
      g.moveTo(px(0.014), py(ya));
      g.lineTo(px(-0.014), py(yb));
      g.stroke();
      g.fillStyle = "#3a322a";
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(px(s * 0.014), py(ya), 3, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Country pennants: real national-flag bunting wrapping around the Museum Shop interior.
// ---------------------------------------------------------------------------
type FlagDraw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

function star5(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot = -Math.PI / 2, ri = 0.382): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5;
    const rr = i % 2 ? r * ri : r;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

/** Union Jack in a box (used for the New Zealand canton). */
function unionJack(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = "#012169";
  g.fillRect(x, y, w, h);
  g.strokeStyle = "#ffffff";
  g.lineWidth = h * 0.2;
  g.beginPath();
  g.moveTo(x, y); g.lineTo(x + w, y + h);
  g.moveTo(x + w, y); g.lineTo(x, y + h);
  g.stroke();
  // Red diagonals, offset (simplified, symmetric enough at pennant size).
  g.strokeStyle = "#c8102e";
  g.lineWidth = h * 0.07;
  g.beginPath();
  g.moveTo(x, y); g.lineTo(x + w, y + h);
  g.moveTo(x + w, y); g.lineTo(x, y + h);
  g.stroke();
  g.fillStyle = "#ffffff";
  g.fillRect(x + w * 0.4, y, w * 0.2, h);
  g.fillRect(x, y + h * 0.367, w, h * 0.266);
  g.fillStyle = "#c8102e";
  g.fillRect(x + w * 0.433, y, w * 0.134, h);
  g.fillRect(x, y + h * 0.417, w, h * 0.166);
  g.restore();
}

const hstripes = (...cols: string[]): FlagDraw => (g, x, y, w, h) => {
  cols.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(x, y + (h * i) / cols.length, w, h / cols.length + 0.5);
  });
};
const vstripes = (...cols: string[]): FlagDraw => (g, x, y, w, h) => {
  cols.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(x + (w * i) / cols.length, y, w / cols.length + 0.5, h);
  });
};
const nordic = (bg: string, outer: string, inner?: string): FlagDraw => (g, x, y, w, h) => {
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  const cx = x + w * 0.36;
  const cy = y + h * 0.5;
  g.fillStyle = outer;
  g.fillRect(cx - h * 0.11, y, h * 0.22, h);
  g.fillRect(x, cy - h * 0.11, w, h * 0.22);
  if (inner) {
    g.fillStyle = inner;
    g.fillRect(cx - h * 0.055, y, h * 0.11, h);
    g.fillRect(x, cy - h * 0.055, w, h * 0.11);
  }
};

const FLAG_DRAW: Record<string, FlagDraw> = {
  England: (g, x, y, w, h) => {
    g.fillStyle = "#ffffff";
    g.fillRect(x, y, w, h);
    g.fillStyle = "#ce1124";
    g.fillRect(x + w * 0.5 - h * 0.1, y, h * 0.2, h);
    g.fillRect(x, y + h * 0.5 - h * 0.1, w, h * 0.2);
  },
  Italy: vstripes("#009246", "#ffffff", "#ce2b37"),
  Denmark: nordic("#c8102e", "#ffffff"),
  Sweden: nordic("#006aa7", "#fecc00"),
  Norway: nordic("#ba0c2f", "#ffffff", "#00205b"),
  Germany: hstripes("#000000", "#dd0000", "#ffce00"),
  Netherlands: hstripes("#ae1c28", "#ffffff", "#21468b"),
  France: vstripes("#0055a4", "#ffffff", "#ef4135"),
  Ireland: vstripes("#169b62", "#ffffff", "#ff883e"),
  Nigeria: vstripes("#008751", "#ffffff", "#008751"),
  China: (g, x, y, w, h) => {
    g.fillStyle = "#ee1c25";
    g.fillRect(x, y, w, h);
    g.fillStyle = "#ffff00";
    const bx = x + w * 0.17;
    const by = y + h * 0.27;
    star5(g, bx, by, h * 0.17);
    const small: [number, number, number][] = [[0.33, 0.1, 0.05], [0.4, 0.2, 0.23], [0.4, 0.37, 0.45], [0.33, 0.47, 0.62]];
    for (const [sx, sy, ang] of small) star5(g, x + w * sx, y + h * sy, h * 0.057, -Math.PI / 2 + ang * Math.PI);
  },
  Brazil: (g, x, y, w, h) => {
    g.fillStyle = "#009b3a";
    g.fillRect(x, y, w, h);
    g.fillStyle = "#fedf00";
    g.beginPath();
    g.moveTo(x + w * 0.06, y + h * 0.5);
    g.lineTo(x + w * 0.5, y + h * 0.08);
    g.lineTo(x + w * 0.94, y + h * 0.5);
    g.lineTo(x + w * 0.5, y + h * 0.92);
    g.closePath();
    g.fill();
    g.fillStyle = "#002776";
    g.beginPath();
    g.arc(x + w * 0.5, y + h * 0.5, h * 0.25, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = h * 0.045;
    g.beginPath();
    g.arc(x + w * 0.5, y + h * 0.78, h * 0.55, -Math.PI * 0.78, -Math.PI * 0.22);
    g.stroke();
  },
  Canada: (g, x, y, w, h) => {
    g.fillStyle = "#ffffff";
    g.fillRect(x, y, w, h);
    g.fillStyle = "#d52b1e";
    g.fillRect(x, y, w * 0.25, h);
    g.fillRect(x + w * 0.75, y, w * 0.25, h);
    // Stylised 11-point maple leaf.
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const s = h * 0.4;
    const leaf: [number, number][] = [
      [0, -1], [0.12, -0.62], [0.36, -0.72], [0.3, -0.42], [0.62, -0.46], [0.5, -0.16], [0.78, -0.05],
      [0.42, 0.22], [0.48, 0.4], [0.08, 0.34], [0.1, 0.95], [-0.1, 0.95], [-0.08, 0.34], [-0.48, 0.4],
      [-0.42, 0.22], [-0.78, -0.05], [-0.5, -0.16], [-0.62, -0.46], [-0.3, -0.42], [-0.36, -0.72], [-0.12, -0.62],
    ];
    g.beginPath();
    leaf.forEach(([lx, ly], i) => (i ? g.lineTo(cx + lx * s, cy + ly * s) : g.moveTo(cx + lx * s, cy + ly * s)));
    g.closePath();
    g.fill();
  },
  USA: (g, x, y, w, h) => {
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 2 ? "#ffffff" : "#b22234";
      g.fillRect(x, y + (h * i) / 13, w, h / 13 + 0.4);
    }
    const cw = w * 0.4;
    const ch = (h * 7) / 13;
    g.fillStyle = "#3c3b6e";
    g.fillRect(x, y, cw, ch);
    g.fillStyle = "#ffffff";
    for (let r = 0; r < 9; r++) {
      const n = r % 2 ? 5 : 6;
      for (let k = 0; k < n; k++) {
        const sx = x + (cw * (k + (r % 2 ? 1 : 0.5))) / 6;
        const sy = y + (ch * (r + 0.5)) / 9;
        star5(g, sx, sy, ch * 0.045);
      }
    }
  },
  Spain: (g, x, y, w, h) => {
    g.fillStyle = "#c60b1e";
    g.fillRect(x, y, w, h);
    g.fillStyle = "#ffc400";
    g.fillRect(x, y + h * 0.25, w, h * 0.5);
  },
  Japan: (g, x, y, w, h) => {
    g.fillStyle = "#ffffff";
    g.fillRect(x, y, w, h);
    g.fillStyle = "#bc002d";
    g.beginPath();
    g.arc(x + w * 0.5, y + h * 0.5, h * 0.3, 0, Math.PI * 2);
    g.fill();
  },
  Australia: (g, x, y, w, h) => {
    g.fillStyle = "#012169";
    g.fillRect(x, y, w, h);
    unionJack(g, x, y, w * 0.5, h * 0.5);
    g.fillStyle = "#ffffff";
    star5(g, x + w * 0.25, y + h * 0.75, h * 0.17, -Math.PI / 2, 0.42);
    for (const [sx, sy, sr] of [[0.75, 0.2, 0.09], [0.62, 0.47, 0.08], [0.86, 0.42, 0.08], [0.75, 0.78, 0.09], [0.7, 0.55, 0.05]] as [number, number, number][]) {
      star5(g, x + w * sx, y + h * sy, h * sr);
    }
  },
  Colombia: (g, x, y, w, h) => {
    g.fillStyle = "#fcd116";
    g.fillRect(x, y, w, h * 0.5 + 0.5);
    g.fillStyle = "#003893";
    g.fillRect(x, y + h * 0.5, w, h * 0.25 + 0.5);
    g.fillStyle = "#ce1126";
    g.fillRect(x, y + h * 0.75, w, h * 0.25);
  },
  "South Korea": (g, x, y, w, h) => {
    g.fillStyle = "#ffffff";
    g.fillRect(x, y, w, h);
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const r = h * 0.27;
    g.save();
    g.translate(cx, cy);
    g.rotate(-Math.PI * 0.28);
    g.fillStyle = "#cd2e3a";
    g.beginPath();
    g.arc(0, 0, r, Math.PI, 0);
    g.fill();
    g.fillStyle = "#0047a0";
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI);
    g.fill();
    g.beginPath();
    g.arc(-r / 2, 0, r / 2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#cd2e3a";
    g.beginPath();
    g.arc(r / 2, 0, r / 2, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // Four trigrams (simplified bars) in the corners.
    g.fillStyle = "#1b1b1d";
    for (const [sx, sy, a] of [[0.2, 0.2, 0.6], [0.8, 0.2, -0.6], [0.2, 0.8, -0.6], [0.8, 0.8, 0.6]] as [number, number, number][]) {
      g.save();
      g.translate(x + w * sx, y + h * sy);
      g.rotate(a);
      for (let k = -1; k <= 1; k++) g.fillRect(-w * 0.07, k * h * 0.045 - h * 0.012, w * 0.14, h * 0.024);
      g.restore();
    }
  },
  Switzerland: (g, x, y, w, h) => {
    g.fillStyle = "#d52b1e";
    g.fillRect(x, y, w, h);
    g.fillStyle = "#ffffff";
    g.fillRect(x + w * 0.5 - h * 0.1, y + h * 0.2, h * 0.2, h * 0.6);
    g.fillRect(x + w * 0.5 - h * 0.3, y + h * 0.4, h * 0.6, h * 0.2);
  },
  Scotland: (g, x, y, w, h) => {
    g.fillStyle = "#0065bd";
    g.fillRect(x, y, w, h);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.strokeStyle = "#ffffff";
    g.lineWidth = h * 0.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w, y + h);
    g.moveTo(x + w, y);
    g.lineTo(x, y + h);
    g.stroke();
    g.restore();
  },
  "New Zealand": (g, x, y, w, h) => {
    g.fillStyle = "#012169";
    g.fillRect(x, y, w, h);
    unionJack(g, x, y, w * 0.5, h * 0.5);
    const stars: [number, number, number][] = [[0.75, 0.17, 0.1], [0.62, 0.5, 0.085], [0.87, 0.42, 0.085], [0.75, 0.8, 0.11]];
    for (const [sx, sy, sr] of stars) {
      g.fillStyle = "#ffffff";
      star5(g, x + w * sx, y + h * sy, h * sr * 1.25);
      g.fillStyle = "#cc142b";
      star5(g, x + w * sx, y + h * sy, h * sr);
    }
  },
};

// One nation per pennant, no repeats anywhere in the shop. Order follows placement order:
// entrance-end wall (2), back wall zig-zag (11), far side (tee-rail) wall zig-zag (4), facade inner face (5).
const COUNTRY_PENNANTS = [
  "England", "Italy",
  "Germany", "Sweden", "Denmark", "Brazil", "USA", "France", "Norway", "Netherlands", "China", "Canada", "Ireland",
  "Nigeria", "New Zealand", "Japan", "Australia",
  "Spain", "South Korea", "Colombia", "Switzerland", "Scotland",
];

type PennantStyle = { bg: string; ink: string; spine: string; trim: string };
const PENNANT_STYLE: Record<string, PennantStyle> = {
  England: { bg: "#f1ebdd", ink: "#b3122a", spine: "#c8102e", trim: "#c8102e" },
  Italy: { bg: "#1c4f9c", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#d9b36c" },
  Germany: { bg: "#23201e", ink: "#f2c230", spine: "#c8102e", trim: "#f2c230" },
  Sweden: { bg: "#0f5c94", ink: "#f6c945", spine: "#f6c945", trim: "#f6c945" },
  Denmark: { bg: "#b3122a", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#f6f1e4" },
  Brazil: { bg: "#f2c81d", ink: "#155e34", spine: "#1f8a45", trim: "#1f5fa8" },
  USA: { bg: "#1f2a52", ink: "#f6f1e4", spine: "#b22234", trim: "#f6f1e4" },
  France: { bg: "#1d3f8f", ink: "#f6f1e4", spine: "#d23a3a", trim: "#f6f1e4" },
  Norway: { bg: "#a3122c", ink: "#f6f1e4", spine: "#1d2f6b", trim: "#f6f1e4" },
  Netherlands: { bg: "#e8722a", ink: "#1d1a18", spine: "#1d1a18", trim: "#f6f1e4" },
  China: { bg: "#c8161d", ink: "#f6d33a", spine: "#f6d33a", trim: "#f6d33a" },
  Canada: { bg: "#c8202f", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#f6f1e4" },
  Ireland: { bg: "#157a4c", ink: "#f6f1e4", spine: "#e8913a", trim: "#f6f1e4" },
  Nigeria: { bg: "#0d7a4c", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#f6f1e4" },
  "New Zealand": { bg: "#1b1b1d", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#c9c9c9" },
  Spain: { bg: "#c60b1e", ink: "#ffc400", spine: "#ffc400", trim: "#ffc400" },
  Japan: { bg: "#f6f1e4", ink: "#bc002d", spine: "#bc002d", trim: "#bc002d" },
  Australia: { bg: "#012169", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#f6f1e4" },
  "South Korea": { bg: "#f6f1e4", ink: "#1b1b1d", spine: "#1b1b1d", trim: "#cd2e3a" },
  Colombia: { bg: "#fcd116", ink: "#003893", spine: "#003893", trim: "#ce1126" },
  Switzerland: { bg: "#d52b1e", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#f6f1e4" },
  Scotland: { bg: "#0065bd", ink: "#f6f1e4", spine: "#f6f1e4", trim: "#f6f1e4" },
};

/** Classic sideways baseball/sports pennant: wide vertical hoist on the left tapering to a point on the right. */
function countryPennantTexture(country: string): THREE.CanvasTexture {
  const W = 768;
  const H = 320;
  const st = PENNANT_STYLE[country] ?? { bg: "#2f3e5c", ink: "#f3ead8", spine: "#c9a45a", trim: "#f3ead8" };
  return canvasTex(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W, H / 2);
    g.lineTo(0, H);
    g.closePath();
    g.clip();
    g.fillStyle = st.bg;
    g.fillRect(0, 0, W, H);
    // Felt weave.
    let seed = 17;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
      g.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
    // Contrasting felt spine strip along the hoist.
    const spineW = 54;
    g.fillStyle = st.spine;
    g.fillRect(0, 0, spineW, H);
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(spineW, 0, 4, H);
    // Stitched trim following the two slanted edges.
    g.strokeStyle = st.trim;
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(spineW + 22, 22);
    g.lineTo(W - 34, H / 2);
    g.lineTo(spineW + 22, H - 22);
    g.stroke();
    // National flag badge near the wide left side, with a cream felt border.
    const fw = 150;
    const fh = 108;
    const fx = spineW + 28;
    const fy = (H - fh) / 2;
    g.fillStyle = "#f3ead8";
    g.fillRect(fx - 7, fy - 7, fw + 14, fh + 14);
    g.save();
    g.beginPath();
    g.rect(fx, fy, fw, fh);
    g.clip();
    (FLAG_DRAW[country] ?? hstripes("#cccccc"))(g, fx, fy, fw, fh);
    g.restore();
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 2;
    g.strokeRect(fx, fy, fw, fh);
    // Country name running horizontally toward the point, as large as the taper allows.
    const tx0 = fx + fw + 24;
    g.fillStyle = st.ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
    ls.letterSpacing = "3px";
    const label = country.toUpperCase();
    let best = 30;
    let bestEnd = W * 0.8;
    for (let size = 170; size >= 30; size -= 2) {
      g.font = "700 " + size + "px " + SIGN_FONT;
      const tw = g.measureText(label).width;
      const end = tx0 + tw;
      if (end > W * 0.93) continue;
      // Half-height of the pennant at the text's right end, inside the stitched trim.
      const half = (H / 2) * (1 - end / W) - 24;
      if (size * 0.72 <= half * 2) {
        best = size;
        bestEnd = end;
        break;
      }
    }
    g.font = "700 " + best + "px " + SIGN_FONT;
    g.fillText(label, (tx0 + bestEnd) / 2, H / 2 + best * 0.04);
    ls.letterSpacing = "0px";
    g.restore();
  });
}

/** Sideways pennant geometry: hoist on the left (x = -w/2), point on the right (x = +w/2), centred on its middle. */
function sidePennantGeometry(w: number, h: number): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([-w / 2, h / 2, 0, w / 2, 0, 0, -w / 2, -h / 2, 0]);
  const uv = new Float32Array([0, 1, 1, 0.5, 0, 0]);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Shadow-box interior for the Dick, Kerr Ladies heritage jersey: the same warm archival linen backing, drop shadow and frame shadow as the retro keeper jerseys. */
function dkShadowBoxTexture(): THREE.CanvasTexture {
  const W = 1536;
  const H = 1248;
  return canvasTex(W, H, (g) => {
    retroLinen(g, W, H, 17);
    // Fit the jersey (with a margin) inside the linen, centred.
    const S = 1480; // px per metre; the jersey is centred in the linen now that the cap has moved to the shelf
    const px = (x: number) => W / 2 + x * S;
    const py = (y: number) => 128 + (0.672 - y) * S;
    const pts = DK_JERSEY_PTS;
    const n = pts.length;
    const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const o = new Path2D();
    const m0 = mid(pts[n - 1], pts[0]);
    o.moveTo(px(m0[0]), py(m0[1]));
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const m = mid(p, pts[(i + 1) % n]);
      o.quadraticCurveTo(px(p[0]), py(p[1]), px(m[0]), py(m[1]));
    }
    o.closePath();
    // Drop shadow on the linen.
    g.save();
    g.shadowColor = "rgba(20,12,6,0.55)";
    g.shadowBlur = 34;
    g.shadowOffsetX = 14;
    g.shadowOffsetY = 22;
    g.fillStyle = "#ece6d8";
    g.fill(o);
    g.restore();
    // Jersey artwork, clipped to the silhouette.
    g.save();
    g.clip(o);
    const jw = Math.ceil(px(DK_X0 + DK_W)) + 2;
    const jh = Math.ceil(py(DK_Y0)) + 2;
    const art = document.createElement("canvas");
    art.width = jw;
    art.height = jh;
    paintDkJersey(art.getContext("2d")!, px, py, jw, jh);
    g.drawImage(art, 0, 0);
    // Rounded volume at the silhouette edges.
    g.strokeStyle = "rgba(0,0,0,0.26)";
    g.lineWidth = 22;
    g.filter = "blur(9px)";
    g.stroke(o);
    g.filter = "none";
    g.restore();
    g.save();
    g.strokeStyle = "rgba(30,24,18,0.45)";
    g.lineWidth = 2.5;
    g.stroke(o);
    g.restore();
  });
}

/** Shared finishing for the framed historic keeper jerseys: folds, edge shading, light, sheen and fabric noise (as on the retro kits). */
function historicKitFinish(g: CanvasRenderingContext2D, o: Path2D) {
  const W = 1536, H = 1248;
  const fold = (x: number, w: number, a: number, y0: number, y1: number) => {
    const lg = g.createLinearGradient(x - w, 0, x + w, 0);
    lg.addColorStop(0, "rgba(0,0,0,0)");
    lg.addColorStop(0.45, "rgba(0,0,0," + a + ")");
    lg.addColorStop(0.55, "rgba(255,255,255," + a * 0.7 + ")");
    lg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = lg;
    g.fillRect(x - w, y0, 2 * w, y1 - y0);
  };
  fold(560, 40, 0.12, 380, 1120); fold(700, 34, 0.09, 420, 1120); fold(860, 38, 0.1, 420, 1120); fold(990, 36, 0.11, 380, 1120);
  fold(320, 30, 0.12, 380, 880); fold(1216, 30, 0.12, 380, 880);
  g.save(); g.clip(o); g.strokeStyle = "rgba(0,0,0,0.28)"; g.lineWidth = 26; g.filter = "blur(10px)"; g.stroke(o); g.filter = "none"; g.restore();
  const tl = g.createLinearGradient(0, 180, 0, 1120);
  tl.addColorStop(0, "rgba(255,255,255,0.10)"); tl.addColorStop(0.5, "rgba(255,255,255,0)"); tl.addColorStop(1, "rgba(0,0,0,0.14)");
  g.fillStyle = tl; g.fillRect(0, 0, W, H);
  const sh = g.createLinearGradient(300, 200, 1200, 1100);
  sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(0.38, "rgba(255,255,255,0)"); sh.addColorStop(0.47, "rgba(255,255,255,0.08)"); sh.addColorStop(0.55, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = sh; g.fillRect(0, 0, W, H);
  retroNoise(g, W, H, 60000, 7, 0.08, 0.1);
}

function historicSeams(g: CanvasRenderingContext2D) {
  g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 3; g.setLineDash([7, 6]);
  for (const pts of [[[440, 560], [446, 860], [450, 1090]], [[1096, 560], [1090, 860], [1086, 1090]]]) {
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
  }
  g.setLineDash([]);
}

function starPath(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.42 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.closePath();
}

/** 1999 Retro USWNT goalkeeper jersey: navy long sleeves, white No. 1 outlined red at centre, "3-FIFA WOMEN'S WORLD CUP / USA 1999" over the US Soccer crest on the wearer's left chest, red-and-white star at the right cuff. */
function drawScurryKit(g: CanvasRenderingContext2D) {
  const W = 1536, H = 1248;
  const o = retroOutline();
  const NAVY = "#1d2547";
  g.save(); g.shadowColor = "rgba(20,12,6,0.55)"; g.shadowBlur = 34; g.shadowOffsetX = 14; g.shadowOffsetY = 22;
  g.fillStyle = NAVY; g.fill(o); g.restore();
  g.save(); g.clip(o);
  g.fillStyle = NAVY; g.fillRect(0, 0, W, H);
  // Subtle tonal vertical texture.
  for (let x = 0; x < W; x += 12) { g.fillStyle = "rgba(255,255,255,0.018)"; g.fillRect(x, 0, 5, H); }
  historicSeams(g);
  // Plain navy cuffs and hem with a stitched edge.
  g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 3; g.setLineDash([9, 7]);
  g.beginPath(); g.moveTo(200, 905); g.lineTo(440, 905); g.stroke();
  g.beginPath(); g.moveTo(1096, 905); g.lineTo(1340, 905); g.stroke();
  g.beginPath(); g.moveTo(450, 1072); g.lineTo(1086, 1072); g.stroke();
  g.setLineDash([]);
  // Star at the cuff of the wearer's right sleeve (viewer's left).
  g.save(); g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 5; g.shadowOffsetY = 3;
  starPath(g, 318, 952, 34); g.fillStyle = "#f1eee6"; g.fill(); g.restore();
  starPath(g, 318, 952, 25); g.fillStyle = "#c8323a"; g.fill();

  historicKitFinish(g, o);
  g.restore();

  // Collar: plain navy crew with a fine ribbed band.
  g.save(); g.shadowColor = "rgba(0,0,0,0.4)"; g.shadowBlur = 12; g.shadowOffsetY = 6;
  g.fillStyle = "#1a2142"; g.beginPath();
  g.moveTo(640, 168); g.quadraticCurveTo(700, 176, 768, 262); g.quadraticCurveTo(836, 176, 896, 168);
  g.lineTo(912, 206); g.quadraticCurveTo(840, 222, 768, 330); g.quadraticCurveTo(696, 222, 624, 206); g.closePath(); g.fill();
  g.shadowColor = "transparent";
  g.save(); g.clip();
  for (let x = 600; x < 940; x += 8) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x, 150, 3, 200); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x + 4, 150, 2, 200); }
  g.restore();
  g.restore();
  // Inner back-neck.
  g.fillStyle = "#12162c"; g.beginPath();
  g.moveTo(656, 190); g.quadraticCurveTo(768, 262, 880, 190); g.quadraticCurveTo(768, 236, 656, 190); g.closePath(); g.fill();

  // No. 1 at centre: white with red outline.
  g.save();
  g.font = "700 230px " + SIGN_FONT;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.strokeStyle = "#c8323a"; g.lineWidth = 16;
  g.strokeText("1", 768, 470);
  g.fillStyle = "#f4f1ea"; g.fillText("1", 768, 470);
  g.restore();

  // Tournament legend on the wearer's left chest.
  g.save();
  g.fillStyle = "#f1eee6"; g.textAlign = "center"; g.textBaseline = "middle";
  const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
  g.font = "700 27px " + SIGN_FONT; ls.letterSpacing = "1px";
  g.fillText("3-FIFA WOMEN'S WORLD CUP", 936, 362);
  g.font = "700 30px " + SIGN_FONT; ls.letterSpacing = "3px";
  g.fillText("USA 1999", 936, 396);
  ls.letterSpacing = "0px";
  g.restore();

  // US Soccer crest patch below the legend: shield, red top bar with three stars, USA, stripes.
  g.save(); g.translate(936, 486);
  const shield = () => {
    g.beginPath();
    g.moveTo(-52, -58); g.lineTo(52, -58); g.lineTo(52, 8);
    g.quadraticCurveTo(50, 46, 0, 70); g.quadraticCurveTo(-50, 46, -52, 8); g.closePath();
  };
  g.shadowColor = "rgba(0,0,0,0.4)"; g.shadowBlur = 6; g.shadowOffsetY = 3;
  shield(); g.fillStyle = "#f3f0e8"; g.fill(); g.shadowColor = "transparent";
  g.save(); shield(); g.clip();
  g.fillStyle = "#c8323a"; g.fillRect(-52, -58, 104, 26);
  for (const sx of [-28, 0, 28]) { starPath(g, sx, -45, 9); g.fillStyle = "#f3f0e8"; g.fill(); }
  g.fillStyle = "#1d2f6b";
  for (let i = 0; i < 4; i++) g.fillRect(-52, 30 + i * 10, 104, 5);
  g.restore();
  g.strokeStyle = "#1d2f6b"; g.lineWidth = 4; shield(); g.stroke();
  g.fillStyle = "#c8323a"; g.font = "700 40px " + SIGN_FONT; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("U", -24, 4); g.fillText("S", 24, 4);
  // Small ball between the letters.
  g.fillStyle = "#f3f0e8"; g.beginPath(); g.arc(0, 6, 9, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#1d2f6b"; g.lineWidth = 2; g.stroke();
  g.fillStyle = "#1d2f6b"; g.beginPath(); g.arc(0, 6, 3.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** Bente Nordby's Norway goalkeeper jersey, Oslo 1995: black body with padded quilted maroon blocks, golden-yellow sleeves with a black jagged pattern and black elbow pads, plain black crew collar, NFF crest on the wearer's right chest and a round Norway-flag badge on the left. */
function drawNordbyKit(g: CanvasRenderingContext2D) {
  const W = 1536, H = 1248;
  const o = retroOutline();
  const BLACK = "#17161a";
  const MAROON = "#7a1f33";
  const GOLD = "#f0a81c";
  g.save(); g.shadowColor = "rgba(20,12,6,0.55)"; g.shadowBlur = 34; g.shadowOffsetX = 14; g.shadowOffsetY = 22;
  g.fillStyle = BLACK; g.fill(o); g.restore();
  g.save(); g.clip(o);
  g.fillStyle = BLACK; g.fillRect(0, 0, W, H);

  // Golden-yellow sleeves.
  g.fillStyle = GOLD;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(470, 0); g.lineTo(462, 1126); g.lineTo(0, 1126); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(W, 0); g.lineTo(1066, 0); g.lineTo(1074, 1126); g.lineTo(W, 1126); g.closePath(); g.fill();
  // Black jagged shards across the sleeves.
  g.fillStyle = BLACK;
  const shard = (pts: Pt[]) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  shard([[236, 250], [470, 330], [470, 372], [300, 330], [262, 420], [236, 400]]);
  shard([[200, 470], [262, 560], [440, 600], [446, 650], [300, 640], [236, 560], [200, 540]]);
  shard([[200, 690], [250, 760], [446, 800], [446, 850], [300, 830], [236, 780], [200, 780]]);
  shard([[330, 180], [380, 180], [420, 290], [372, 300]]);
  shard([[200, 860], [260, 900], [300, 1010], [236, 1010], [200, 960]]);
  // Mirror to the right sleeve.
  g.save(); g.translate(W, 0); g.scale(-1, 1);
  shard([[236, 250], [470, 330], [470, 372], [300, 330], [262, 420], [236, 400]]);
  shard([[200, 470], [262, 560], [440, 600], [446, 650], [300, 640], [236, 560], [200, 540]]);
  shard([[200, 690], [250, 760], [446, 800], [446, 850], [300, 830], [236, 780], [200, 780]]);
  shard([[330, 180], [380, 180], [420, 290], [372, 300]]);
  shard([[200, 860], [260, 900], [300, 1010], [236, 1010], [200, 960]]);
  g.restore();

  // Padded maroon blocks across the black body, in rows.
  const block = (x: number, y: number, w: number, h: number, r: number) => {
    g.save();
    g.shadowColor = "rgba(0,0,0,0.55)"; g.shadowBlur = 12; g.shadowOffsetY = 6;
    g.fillStyle = MAROON; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
    g.shadowColor = "transparent";
    // Quilted puff: lighter top-left, darker lower edge.
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
    const rg = g.createRadialGradient(x + w * 0.35, y + h * 0.3, 6, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.75);
    rg.addColorStop(0, "rgba(255,190,190,0.16)"); rg.addColorStop(0.6, "rgba(0,0,0,0)"); rg.addColorStop(1, "rgba(0,0,0,0.32)");
    g.fillStyle = rg; g.fillRect(x, y, w, h);
    // Crinkled quilting lines.
    g.strokeStyle = "rgba(0,0,0,0.16)"; g.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(x + w * (0.1 + k * 0.22), y + 4);
      g.quadraticCurveTo(x + w * (0.2 + k * 0.2), y + h * 0.5, x + w * (0.08 + k * 0.24), y + h - 4);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
    g.restore();
  };
  // Shoulder blocks.
  block(470, 250, 120, 120, 44);
  block(946, 250, 120, 120, 44);
  // Rows of torso blocks.
  const rows: [number, number][] = [[392, 150], [560, 160], [740, 160], [918, 150]];
  for (const [y, h] of rows) {
    block(476, y, 150, h, 52);
    block(652, y, 232, h, 46);
    block(910, y, 150, h, 52);
  }

  // Black elbow pads on the sleeves.
  const pad = (cx: number, cy: number) => {
    g.save(); g.translate(cx, cy);
    g.fillStyle = "#1d1c20"; g.beginPath(); g.roundRect(-70, -110, 140, 220, 46); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.roundRect(-58, -98, 116, 196, 40); g.stroke(); g.setLineDash([]);
    g.restore();
  };
  pad(318, 690); pad(1218, 690);

  // Black cuffs and hem.
  g.fillStyle = BLACK;
  g.fillRect(200, 890, 240, 240); g.fillRect(1096, 890, 244, 240);
  for (let x = 200; x < 440; x += 9) { g.fillStyle = "rgba(255,255,255,0.07)"; g.fillRect(x, 890, 3, 240); }
  for (let x = 1096; x < 1340; x += 9) { g.fillStyle = "rgba(255,255,255,0.07)"; g.fillRect(x, 890, 3, 240); }

  historicKitFinish(g, o);
  g.restore();

  // Plain black crew collar.
  g.save(); g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = 12; g.shadowOffsetY = 6;
  g.fillStyle = "#121114"; g.beginPath();
  g.moveTo(600, 176); g.quadraticCurveTo(690, 176, 768, 262); g.quadraticCurveTo(846, 176, 936, 176);
  g.lineTo(960, 214); g.quadraticCurveTo(860, 236, 768, 344); g.quadraticCurveTo(676, 236, 576, 214); g.closePath(); g.fill();
  g.shadowColor = "transparent";
  g.strokeStyle = "#6e1c2e"; g.lineWidth = 6;
  g.beginPath(); g.moveTo(580, 218); g.quadraticCurveTo(680, 240, 768, 348); g.quadraticCurveTo(856, 240, 956, 218); g.stroke();
  g.restore();
  g.fillStyle = "#121114"; g.beginPath();
  g.moveTo(656, 190); g.quadraticCurveTo(768, 262, 880, 190); g.quadraticCurveTo(768, 240, 656, 190); g.closePath(); g.fill();
  // (No maker wordmark or stripes on the collar: plain black crew collar.)

  // NFF crest on the wearer's right chest (viewer's left): small shield with red, blue and gold.
  g.save(); g.translate(606, 612);
  const crest = () => {
    g.beginPath(); g.moveTo(-34, -44); g.lineTo(34, -44); g.lineTo(34, 6);
    g.quadraticCurveTo(32, 36, 0, 54); g.quadraticCurveTo(-32, 36, -34, 6); g.closePath();
  };
  g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = 6; g.shadowOffsetY = 3;
  crest(); g.fillStyle = "#b3232e"; g.fill(); g.shadowColor = "transparent";
  g.save(); crest(); g.clip();
  g.fillStyle = "#1d3a7a"; g.fillRect(-34, -8, 68, 22);
  g.fillStyle = "#f2f0ea"; g.beginPath(); g.arc(0, 8, 12, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#1a1a1a"; g.lineWidth = 1.5; g.stroke();
  g.restore();
  g.strokeStyle = "#d8b24a"; g.lineWidth = 5; crest(); g.stroke();
  g.fillStyle = "#f2e6b8"; g.font = "700 17px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("NFF", 0, -26);
  g.restore();

  // Round Norway-flag badge on the wearer's left chest (viewer's right).
  g.save(); g.translate(936, 612);
  g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.fillStyle = "#f4f2ec"; g.beginPath(); g.arc(0, 0, 78, 0, Math.PI * 2); g.fill();
  g.shadowColor = "transparent";
  g.save(); g.beginPath(); g.arc(0, 0, 66, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#c8102e"; g.fillRect(-70, -70, 140, 140);
  g.fillStyle = "#f4f2ec"; g.fillRect(-16, -70, 26, 140); g.fillRect(-70, -13, 140, 26);
  g.fillStyle = "#00205b"; g.fillRect(-9, -70, 12, 140); g.fillRect(-70, -6, 140, 12);
  g.restore();
  g.restore();
}


/** Mary Earps' England goalkeeper jersey, FIFA Women's World Cup 2023: the green Nike home goalkeeper kit she wore in the
 *  final (BBC: "Mary Earps wore a green kit in the Women's World Cup Final"). Emerald-green body and sleeves covered in an
 *  all-over tonal pattern of darker and lighter green angular Art Deco facets, plain emerald crew-neck collar, England Three
 *  Lions crest (white shield, blue lions) on the wearer's left chest, and a small No. 1 low on the front. No maker logo. */
function drawEarpsKit(g: CanvasRenderingContext2D) {
  const W = 1536, H = 1248;
  const o = retroOutline();
  const GREEN = "#1f9a4c";
  const GREEN_DK = "#137a39";
  const GREEN_DKR = "#0f6630";
  const GREEN_LT = "#34b25f";
  const GREEN_LTR = "#46c06d";
  g.save(); g.shadowColor = "rgba(20,12,6,0.55)"; g.shadowBlur = 34; g.shadowOffsetX = 14; g.shadowOffsetY = 22;
  g.fillStyle = GREEN; g.fill(o); g.restore();
  g.save(); g.clip(o);
  g.fillStyle = GREEN; g.fillRect(0, 0, W, H);

  // All-over tonal Art Deco facet pattern: diagonal bands of angular shards in darker and lighter greens.
  const shard = (pts: number[][], col: string) => {
    g.fillStyle = col;
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fill();
  };
  let seed = 2023;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tones = [GREEN_DK, GREEN_LT, GREEN_DKR, GREEN, GREEN_LTR, GREEN_DK, GREEN_LT];
  // Diagonal bands running down-right, each split into irregular quadrilateral shards.
  const bandW = 118;
  let t = 0;
  for (let b = -12; b < 26; b++) {
    const x0 = b * bandW;
    for (let y = -200; y < H + 200; y += 150 + rnd() * 90) {
      const hgt = 150 + rnd() * 80;
      const slope = 0.62; // diagonal drift per unit y
      const xa = x0 + y * slope;
      const xb = xa + bandW;
      const ya2 = y + hgt;
      const xa2 = x0 + ya2 * slope;
      const xb2 = xa2 + bandW;
      const k = 0.35 + rnd() * 0.3;
      const xm1 = xa + (xb - xa) * k;
      const xm2 = xa2 + (xb2 - xa2) * (1 - k);
      shard([[xa, y], [xm1, y - 30 + rnd() * 60], [xm2, ya2], [xa2, ya2]], tones[t % tones.length]);
      shard([[xm1, y - 30 + rnd() * 60], [xb, y], [xb2, ya2], [xm2, ya2]], tones[(t + 3) % tones.length]);
      t++;
    }
  }
  // Soft top light so the pattern reads as fabric.
  const sheen = g.createLinearGradient(0, 180, 0, 1120);
  sheen.addColorStop(0, "rgba(255,255,255,0.08)"); sheen.addColorStop(0.5, "rgba(255,255,255,0)"); sheen.addColorStop(1, "rgba(0,0,0,0.10)");
  g.fillStyle = sheen; g.fillRect(0, 0, W, H);

  historicSeams(g);
  historicKitFinish(g, o);
  g.restore();

  // Plain emerald crew-neck collar with a slightly darker inner neck.
  g.save(); g.shadowColor = "rgba(0,0,0,0.4)"; g.shadowBlur = 12; g.shadowOffsetY = 6;
  g.fillStyle = "#188a42"; g.beginPath();
  g.moveTo(640, 170); g.quadraticCurveTo(768, 292, 896, 170);
  g.lineTo(916, 204); g.quadraticCurveTo(768, 352, 620, 204); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = "rgba(10,70,32,0.55)"; g.lineWidth = 4; g.beginPath();
  g.moveTo(622, 206); g.quadraticCurveTo(768, 350, 914, 206); g.stroke();
  g.fillStyle = "#0d5a2a"; g.beginPath();
  g.moveTo(656, 190); g.quadraticCurveTo(768, 262, 880, 190); g.quadraticCurveTo(768, 236, 656, 190); g.closePath(); g.fill();

  // England Three Lions crest on the wearer's left chest (viewer's right): white shield, thin red edge, blue lions.
  g.save(); g.translate(936, 392);
  const shield = () => { g.beginPath(); g.moveTo(-50, -58); g.lineTo(50, -58); g.lineTo(50, 10); g.quadraticCurveTo(48, 48, 0, 70); g.quadraticCurveTo(-48, 48, -50, 10); g.closePath(); };
  g.shadowColor = "rgba(0,0,0,0.4)"; g.shadowBlur = 6; g.shadowOffsetY = 3;
  shield(); g.fillStyle = "#f4f1ea"; g.fill(); g.shadowColor = "transparent";
  g.strokeStyle = "#b8202e"; g.lineWidth = 4; shield(); g.stroke();
  g.save(); shield(); g.clip();
  g.strokeStyle = "#1d3f8f"; g.lineWidth = 2; g.beginPath(); g.moveTo(-44, -52); g.lineTo(44, -52); g.lineTo(44, 9); g.quadraticCurveTo(42, 43, 0, 63); g.quadraticCurveTo(-42, 43, -44, 9); g.closePath(); g.stroke();
  g.restore();
  const lion = (cx: number, cy: number, sc: number) => {
    g.save(); g.translate(cx, cy); g.scale(sc, sc);
    g.fillStyle = "#1d3f8f";
    g.beginPath(); g.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(24, -8, 9, 0, Math.PI * 2); g.fill();
    g.fillRect(-20, 6, 6, 14); g.fillRect(-6, 6, 6, 14); g.fillRect(6, 6, 6, 14); g.fillRect(17, 6, 6, 14);
    g.strokeStyle = "#1d3f8f"; g.lineWidth = 4; g.beginPath(); g.moveTo(-24, -4); g.quadraticCurveTo(-36, -14, -30, -26); g.stroke();
    g.restore();
  };
  lion(-16, -34, 0.62); lion(18, -34, 0.62); lion(0, 6, 0.62);
  g.restore();

  // Small No. 1 low on the front, in deep green.
  g.save();
  g.font = "700 120px " + SIGN_FONT;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "rgba(12,80,36,0.85)"; g.fillText("1", 768, 960);
  g.restore();
}

type WallKit = "dk" | "scurry" | "nordby" | "earps";

/** Shadow-box interior for one of the three framed historic women's keeper jerseys. */
function historicShadowBoxTexture(kit: WallKit): THREE.CanvasTexture {
  if (kit === "dk") return dkShadowBoxTexture();
  return canvasTex(1536, 1248, (g) => {
    retroLinen(g, 1536, 1248, kit === "scurry" ? 12 : 13);
    if (kit === "scurry") drawScurryKit(g);
    else if (kit === "earps") drawEarpsKit(g);
    else drawNordbyKit(g);
  });
}



/** Small cream backing card for one collectible-size Women's World Cup mascot hard-enamel pin, with a crisp year label beneath. */
function mascotPinCardTexture(m: MascotPin): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  const SIGN = '"Barlow Condensed", Teko, "Arial Narrow", sans-serif';
  return canvasTex(W, H, (g) => {
    g.fillStyle = "#f4ecdc";
    g.fillRect(0, 0, W, H);
    const shade = g.createLinearGradient(0, 0, W, H);
    shade.addColorStop(0, "rgba(255,255,255,0.35)");
    shade.addColorStop(1, "rgba(120,90,50,0.10)");
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);
    g.lineWidth = 8;
    g.strokeStyle = "#c9b48a";
    g.strokeRect(6, 6, W - 12, H - 12);
    // Pin hole near the top of the card.
    g.fillStyle = "#d8ccb2";
    g.beginPath();
    g.arc(W / 2, 34, 9, 0, Math.PI * 2);
    g.fill();
    // The pin: gold-rimmed die-cut oval, 208 units wide in drawMascotPin space.
    const pinScale = 1.55; // ~4.9 cm wide collectible enamel pin
    drawMascotPin(g, m.id, W / 2, 60 + 132 * pinScale, pinScale);
    // Year label.
    g.strokeStyle = "#b8914a";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(W * 0.22, 528);
    g.lineTo(W * 0.78, 528);
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#33231a";
    g.font = "700 84px " + SIGN;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "6px";
    g.fillText(String(m.year), W / 2, 584);
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";
  });
}


/** Side of a Dick, Kerr Ladies panelled wool cap: eight alternating black and white gores with seams, soft wool shading. */
function dkCapSideTexture(): THREE.CanvasTexture {
  const W = 768;
  const H = 192;
  return canvasTex(W, H, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#e8e2d4" : "#232120";
      g.fillRect((i * W) / 8, 0, W / 8 + 1, H);
      g.strokeStyle = "rgba(120,100,70,0.5)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo((i * W) / 8, 0);
      g.lineTo((i * W) / 8, H);
      g.stroke();
    }
    const sh = g.createLinearGradient(0, 0, 0, H);
    sh.addColorStop(0, "rgba(255,250,235,0.14)");
    sh.addColorStop(0.6, "rgba(0,0,0,0)");
    sh.addColorStop(1, "rgba(0,0,0,0.30)");
    g.fillStyle = sh;
    g.fillRect(0, 0, W, H);
    let seed = 9;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.10)";
      g.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
  });
}

/** Small flat linen mat for the intentionally EMPTY 1970 retro goalkeeper gloves spot on the shelf: two dashed glove outlines and nothing in them. */
function gloves1970MatTexture(): THREE.CanvasTexture {
  const W = 1000;
  const H = 640;
  return canvasTex(W, H, (g) => {
    retroLinen(g, W, H, 1970);
    const glove = (cx: number, cy: number, mirror: boolean) => {
      g.save();
      g.translate(cx, cy);
      g.scale(mirror ? -1 : 1, 1);
      const p = new Path2D();
      p.moveTo(-118, 196);
      p.lineTo(-124, 40);
      p.quadraticCurveTo(-126, -6, -150, -40);
      p.quadraticCurveTo(-206, -96, -176, -128);
      p.quadraticCurveTo(-150, -150, -118, -104);
      p.quadraticCurveTo(-100, -76, -92, -70);
      p.lineTo(-98, -150);
      p.quadraticCurveTo(-100, -214, -70, -218);
      p.quadraticCurveTo(-44, -220, -42, -156);
      p.lineTo(-40, -176);
      p.quadraticCurveTo(-40, -262, -8, -266);
      p.quadraticCurveTo(22, -268, 22, -180);
      p.lineTo(24, -160);
      p.quadraticCurveTo(24, -244, 54, -244);
      p.quadraticCurveTo(82, -244, 82, -160);
      p.lineTo(84, -130);
      p.quadraticCurveTo(86, -196, 112, -194);
      p.quadraticCurveTo(138, -192, 134, -120);
      p.lineTo(128, 40);
      p.quadraticCurveTo(128, 120, 124, 196);
      p.quadraticCurveTo(2, 214, -118, 196);
      p.closePath();
      g.setLineDash([16, 12]);
      g.lineWidth = 6;
      g.strokeStyle = "rgba(122,90,50,0.66)";
      g.stroke(p);
      g.beginPath();
      g.moveTo(-122, 150);
      g.quadraticCurveTo(2, 166, 126, 150);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    };
    // Scale the outlines down so both fit above the caption.
    for (const [cx, mirror] of [[W * 0.3, false], [W * 0.7, true]] as [number, boolean][]) {
      g.save();
      g.translate(cx, H * 0.44);
      g.scale(0.82, 0.82);
      glove(0, 0, mirror);
      g.restore();
    }
    // Thin stitched border.
    g.setLineDash([10, 8]);
    g.lineWidth = 3;
    g.strokeStyle = "rgba(122,90,50,0.4)";
    g.strokeRect(22, 22, W - 44, H - 44);
    g.setLineDash([]);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(96,70,40,0.8)";
    g.font = "italic 44px " + SERIF;
    g.fillText("Gloves not yet in use, c. 1970", W / 2, H - 64);
  });
}

export function buildEntranceGiftShop(place: GiftShopPlacement): GiftShop {
  const group = new THREE.Group();
  group.name = "entranceGiftShop";
  const n = place.inward;
  // Local +x = viewer's right while facing the wall (n.z, -n.x).
  const rx = n.z;
  const rz = -n.x;
  const da = place.a.x * rx + place.a.z * rz;
  const db = place.b.x * rx + place.b.z * rz;
  const origin = da <= db ? place.a : place.b;
  const L = Math.abs(db - da);
  const H = place.ceiling;
  // The storefront's outer face lies on the wall line; the room is recessed DEPTH behind it.
  group.position.set(origin.x - n.x * DEPTH, 0, origin.z - n.z * DEPTH);
  group.rotation.y = Math.atan2(n.x, n.z);

  const P = new Parts();
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, flatShading: true });

  // Opening layout along the facade.
  const WIN0 = 0.3;
  const DOOR1 = L - 0.32;
  const DOOR0 = DOOR1 - 1.1;
  const WIN1 = DOOR0 - 0.34;
  const SILL = 0.55;
  const WIN_TOP = 2.34;
  const DOOR_TOP = 2.3;
  const fz = IN_D; // facade inner face z

  // Entrance-wall end: local coordinates of the front wall plane (through the corner).
  // xEnd(z) = the local x where the plane crosses depth z; the shop interior is x >= xEnd(z).
  let xEnd: (z: number) => number = () => 0;
  let endDir = { x: 0, z: -1 }; // along the end wall, local
  if (place.frontWall) {
    const fw = place.frontWall;
    const fl = Math.hypot(fw.normal.x, fw.normal.z) || 1;
    const fnx = fw.normal.x / fl;
    const fnz = fw.normal.z / fl;
    // local components of the front-wall inward normal
    const ax = fnx * rx + fnz * rz;
    const az = fnx * n.x + fnz * n.z;
    const px = (fw.point.x - group.position.x) * rx + (fw.point.z - group.position.z) * rz;
    const pz = (fw.point.x - group.position.x) * n.x + (fw.point.z - group.position.z) * n.z;
    xEnd = (z: number) => px - ((z - pz) * az) / ax;
    endDir = { x: -az, z: ax };
  }
  const meetsFront = !!place.frontWall;
  /**
   * Interior face of the entrance-end wall. The shop's outside end follows the entrance-door wall, which is
   * ~3.2 deg off square to the back wall (chord of the curved lobby wall), so that end wall used to be slanted:
   * it met the back-wall plane 0.18 m beyond the back wall's end, leaving a gap/overhang at the corner, and the
   * rectangular floor and ceiling (x >= 0) did not reach it. Inside, the end wall is now square to the back wall,
   * set just proud of the innermost point of the old slanted slab (its inner face at the facade, x ~ 0.078).
   */
  const END_FACE_X = 0.08;

  // ---- Interior shell (flat, warm, "lit") ----
  const wallTex = interiorWallTexture();
  const inMat = new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.DoubleSide });
  const shell = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(L, IN_H), inMat);
  back.position.set(L / 2, IN_H / 2, 0.005);
  shell.add(back);
  for (const sx of meetsFront ? [L - 0.005] : [0.005, L - 0.005]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(IN_D, IN_H), inMat);
    side.position.set(sx, IN_H / 2, IN_D / 2);
    side.rotation.y = Math.PI / 2;
    shell.add(side);
  }
  if (meetsFront) {
    // Interior entrance-end wall (retro jerseys): square to the back wall (pennants/bookcase) at x = END_FACE_X,
    // meeting it at a right-angled corner. The outside of this end stays on the slanted entrance-wall plane.
    const side = new THREE.Mesh(new THREE.PlaneGeometry(IN_D, IN_H), inMat);
    side.position.set(END_FACE_X + 0.001, IN_H / 2, IN_D / 2);
    side.rotation.y = Math.PI / 2;
    shell.add(side);
  }
  // Exterior faces of the shop's back wall and outer side wall: the interior plaster
  // planes are double-sided, so from outside the shop wing read as pale interior plaster.
  // Clad them with the warm travertine/limestone sandstone used on the other exterior walls.
  {
    const extStone = new THREE.MeshBasicMaterial({ color: 0xdccfb8, side: THREE.DoubleSide });
    const backExt = new THREE.Mesh(new THREE.PlaneGeometry(L + 0.15, H), extStone);
    backExt.position.set(L / 2 + 0.015, H / 2, -0.03);
    backExt.name = "gift-shop-exterior-back";
    shell.add(backExt);
    // Runs from 0.03 m behind the back wall to the facade's outer face (z = DEPTH + 0.05), and up to the 3.68 m
    // ceiling (H is 4 mm lower), so the cladding ends flush with the host-alcove cheek at the corner and
    // meets the ceiling with no slit.
    // Split at 0.16 m: the bottom band is the hall's flush sandstone footing (c4965a), so the footing
    // continues without a break from the shop side wall round into the host alcove.
    const sideTop = H + 0.004;
    const sideExt = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH + 0.08, sideTop - 0.16), extStone);
    sideExt.position.set(L + 0.09, 0.16 + (sideTop - 0.16) / 2, (DEPTH + 0.02) / 2);
    sideExt.rotation.y = Math.PI / 2;
    sideExt.name = "gift-shop-exterior-side";
    shell.add(sideExt);
    const sideFoot = new THREE.Mesh(
      new THREE.PlaneGeometry(DEPTH + 0.08, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xc4965a, side: THREE.DoubleSide }),
    );
    sideFoot.position.set(L + 0.09, 0.08, (DEPTH + 0.02) / 2);
    sideFoot.rotation.y = Math.PI / 2;
    sideFoot.name = "gift-shop-exterior-side-footing";
    shell.add(sideFoot);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(L, IN_D), new THREE.MeshBasicMaterial({ color: 0xfbf4e6, side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(L / 2, IN_H, IN_D / 2);
  shell.add(ceil);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L, IN_D), new THREE.MeshBasicMaterial({ color: 0xb88a5a }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(L / 2, FLOOR_Y, IN_D / 2);
  shell.add(floor);
  // Plank seams on the interior floor.
  for (let i = 1; i < 14; i++) P.box(0x9c7348, 0.02, FLOOR_Y, (IN_D / 14) * i, L - 0.04, 0.002, 0.006);
  // Museum Shop ceiling: the same quiet, contemporary museum ceiling as the main hall and Research
  // Library (see hallCeiling.ts) instead of the three bare glowing light strips. Warm plaster plane
  // (0xf6f1e7), a slim tone-on-tone plaster perimeter band with a soft reveal, three shallow recessed
  // coffer panels in a row along the shop, and flush pinhole downlights (one centred in each coffer,
  // plus one in each gap / end margin). Everything hangs within 14 mm of the 2.92 m ceiling plane,
  // well above the pennant tops (2.895 m), and no two faces are coplanar.
  ceil.material = new THREE.MeshBasicMaterial({ color: 0xf6f1e7, side: THREE.DoubleSide });
  {
    const ceilDetail = new THREE.Group();
    ceilDetail.name = "gift-shop-ceiling";
    const flatDown = (color: number) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const panelMat = flatDown(0xfaf7f0); // recessed coffer face, a touch lighter
    const bandMat = flatDown(0xf1ebdf); // shallow perimeter band / coffer surround
    const shadowMat = flatDown(0xe3dac9); // soft shadow side of a reveal
    const litMat = flatDown(0xf3eee3); // lit side of a reveal
    const rimMat = flatDown(0xd9d0c0);
    const coreMat = flatDown(0xfff3dc); // soft warm lens, reads against the coffer face
    const x0 = meetsFront ? END_FACE_X + 0.001 : 0.005;
    const x1 = L - 0.005;
    const z0 = 0.005;
    const z1 = IN_D - 0.014; // facade interior crown strip face (fz - 0.014)
    const down = (m: THREE.Mesh, x: number, y: number, z: number) => {
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      m.raycast = () => {};
      ceilDetail.add(m);
      return m;
    };
    const plate = (mat: THREE.Material, xa: number, xb: number, za: number, zb: number, y: number) =>
      down(new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, zb - za), mat), (xa + xb) / 2, y, (za + zb) / 2);
    // Vertical reveal face along x (at fixed z) or along z (at fixed x).
    const revealX = (mat: THREE.Material, xa: number, xb: number, z: number, yTop: number, yBot: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, yTop - yBot), mat);
      m.position.set((xa + xb) / 2, (yTop + yBot) / 2, z);
      m.raycast = () => {};
      ceilDetail.add(m);
    };
    const revealZ = (mat: THREE.Material, za: number, zb: number, x: number, yTop: number, yBot: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(zb - za, yTop - yBot), mat);
      m.rotation.y = Math.PI / 2;
      m.position.set(x, (yTop + yBot) / 2, (za + zb) / 2);
      m.raycast = () => {};
      ceilDetail.add(m);
    };
    // Perimeter band: 0.16 m wide, dropped 8 mm, with a 8 mm reveal on its inner edge.
    const BW = 0.16;
    const BAND_Y = IN_H - 0.008;
    const bx0 = x0 + BW, bx1 = x1 - BW, bz0 = z0 + BW, bz1 = z1 - BW;
    plate(bandMat, x0, x1, z0, bz0, BAND_Y);
    plate(bandMat, x0, x1, bz1, z1, BAND_Y);
    plate(bandMat, x0, bx0, bz0, bz1, BAND_Y);
    plate(bandMat, bx1, x1, bz0, bz1, BAND_Y);
    revealX(shadowMat, bx0, bx1, bz0, IN_H - 0.0005, BAND_Y);
    revealX(litMat, bx0, bx1, bz1, IN_H - 0.0005, BAND_Y);
    revealZ(litMat, bz0, bz1, bx0, IN_H - 0.0005, BAND_Y);
    revealZ(shadowMat, bz0, bz1, bx1, IN_H - 0.0005, BAND_Y);
    // Three shallow coffers in a row inside the band, each with a 0.07 m lighter surround
    // dropped 4 mm below the ceiling (4 mm above the perimeter band, so edges read as steps).
    const N = 3;
    const GAP = 0.34;
    const inset = 0.2;
    const cx0 = bx0 + inset, cx1 = bx1 - inset;
    const cz0 = bz0 + inset, cz1 = bz1 - inset;
    const cw = (cx1 - cx0 - GAP * (N - 1)) / N;
    const SUR_Y = IN_H - 0.004;
    const PAN_Y = IN_H - 0.012;
    const SW = 0.07;
    const centres: [number, number][] = [];
    for (let i = 0; i < N; i++) {
      const xa = cx0 + i * (cw + GAP), xb = xa + cw;
      plate(bandMat, xa, xb, cz0, cz1, SUR_Y);
      plate(panelMat, xa + SW, xb - SW, cz0 + SW, cz1 - SW, PAN_Y);
      // reveal between surround and recessed panel
      revealX(shadowMat, xa + SW, xb - SW, cz0 + SW, SUR_Y, PAN_Y);
      revealX(litMat, xa + SW, xb - SW, cz1 - SW, SUR_Y, PAN_Y);
      revealZ(litMat, cz0 + SW, cz1 - SW, xa + SW, SUR_Y, PAN_Y);
      revealZ(shadowMat, cz0 + SW, cz1 - SW, xb - SW, SUR_Y, PAN_Y);
      centres.push([(xa + xb) / 2, (cz0 + cz1) / 2]);
    }
    // Flush pinhole downlights.
    const pin = (x: number, z: number, faceY: number) => {
      down(new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), rimMat), x, faceY - 0.0025, z);
      down(new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), coreMat), x, faceY - 0.005, z);
    };
    for (const [x, z] of centres) pin(x, z, PAN_Y);
    const midZ = (cz0 + cz1) / 2;
    pin((cx0 + cw + GAP / 2), midZ, IN_H); // gap between coffers 1 and 2
    pin(cx0 + 2 * cw + 1.5 * GAP, midZ, IN_H); // gap between coffers 2 and 3
    pin((bx0 + cx0) / 2, midZ, IN_H); // end margin
    pin((cx1 + bx1) / 2, midZ, IN_H);
    shell.add(ceilDetail);
  }
  // Facade interior face: the storefront's inner plaster is the lit, vertex-coloured solid (C.plaster),
  // which renders warmer/yellower than the unlit cream wall liners on the back, side and entrance-end walls.
  // Line the solid parts of the facade's inner face (piers, sill, wall above the window and door) with the
  // same liner material, 6 mm proud of the inner face (fz), 2 mm proud of the interior fascia cover
  // (fz - 0.004) and 6 mm behind the facade pennants (fz - 0.012). The walnut trim stands 20 mm proud.
  {
    const linerZ = fz - 0.006;
    const lx0 = meetsFront ? END_FACE_X + 0.001 : 0.005;
    const lx1 = L - 0.005;
    const addLiner = (x0: number, x1: number, y0: number, y1: number) => {
      if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), inMat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, linerZ);
      m.name = "gift-shop-facade-interior-liner";
      shell.add(m);
    };
    addLiner(lx0, WIN0, 0, IN_H);
    addLiner(WIN1, DOOR0, 0, IN_H);
    addLiner(DOOR1, lx1, 0, IN_H);
    addLiner(WIN0, WIN1, 0, SILL);
    addLiner(WIN0, WIN1, WIN_TOP, IN_H);
    addLiner(DOOR0, DOOR1, DOOR_TOP, IN_H);
  }
  group.add(shell);

  // ---- Facade (plaster, walnut trim) ----
  const T = FACADE_T;
  const fb = (x0: number, x1: number, y0: number, y1: number, color = C.plaster) => P.box(color, x0, y0, fz, x1 - x0, y1 - y0, T);
  fb(0, WIN0, 0, FASCIA_Y0);
  fb(WIN1, DOOR0, 0, FASCIA_Y0);
  fb(DOOR1, L, 0, FASCIA_Y0);
  fb(WIN0, WIN1, 0, SILL);
  fb(WIN0, WIN1, WIN_TOP, FASCIA_Y0);
  fb(DOOR0, DOOR1, DOOR_TOP, FASCIA_Y0);
  fb(0, L, FASCIA_Y0, FASCIA_Y1, C.walnutDark);
  fb(0, L, FASCIA_Y1, H - 0.005);
  // Inside face of the storefront: the exterior walnut fascia band (2.60-3.02) reads from inside as a
  // chunky brown bar across the top of the facade wall, overlapping the country pennants. Cover it on the
  // interior with a thin plaster liner (proud of the fascia, behind the pennants 12 mm off the wall) and
  // leave only a slim walnut crown strip tucked against the interior ceiling. Exterior fascia unchanged.
  const CROWN_H = 0.06;
  const crownY0 = IN_H - CROWN_H;
  P.box(C.plaster, 0, FASCIA_Y0 - 0.002, fz - 0.004, L, crownY0 + 0.002 - (FASCIA_Y0 - 0.002), 0.006);
  P.box(C.walnutDark, 0, crownY0, fz - 0.014, L, IN_H + 0.003 - crownY0, 0.016);
  // Side returns back to the hall wall, full height.
  for (const sx of meetsFront ? [L] : [-0.06, L]) P.box(C.plaster, sx, 0, 0, 0.06, H - 0.005, DEPTH - T);
  if (meetsFront) {
    // End wall slab: outer face on the entrance-wall plane (inside the building shell), full height.
    // Its inner face is squared to the shop (x = END_FACE_X) so the interior corner with the back wall is a right angle;
    // the slab is therefore a wedge, thicker toward the back corner.
    const zA = -0.02;
    const zB = DEPTH - T + 0.002;
    const xA = xEnd(zA);
    const xB = xEnd(zB);
    const dl = Math.hypot(xB - xA, zB - zA);
    const len = dl + 0.04;
    const ux = (xB - xA) / dl;
    const uz = (zB - zA) / dl;
    // inward (into shop) local normal = front normal
    let ix = -(zB - zA) / dl;
    let iz = (xB - xA) / dl;
    if (ix < 0) {
      ix = -ix;
      iz = -iz;
    }
    const mx = (xA + xB) / 2;
    const mz = (zA + zB) / 2;
    const outerAt = (d: number) => ({ x: mx + ux * d + ix * 0.004, z: mz + uz * d + iz * 0.004 });
    const o0 = outerAt(-len / 2);
    const o1 = outerAt(len / 2);
    const y0 = 0;
    const y1 = H - 0.005;
    const xi = END_FACE_X;
    const pos: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const A0 = [o0.x, y0, o0.z], A1 = [o1.x, y0, o1.z], B1 = [xi, y0, o1.z], B0 = [xi, y0, o0.z];
    const A0t = [o0.x, y1, o0.z], A1t = [o1.x, y1, o1.z], B1t = [xi, y1, o1.z], B0t = [xi, y1, o0.z];
    quad(A0, A1, A1t, A0t); // outer face (entrance-wall plane)
    quad(B1, B0, B0t, B1t); // inner face (square to the shop)
    quad(B0, A0, A0t, B0t); // back end cap
    quad(A1, B1, B1t, A1t); // facade end cap
    quad(A0t, A1t, B1t, B0t); // top
    quad(B0, B1, A1, A0); // bottom
    const wedge = new THREE.BufferGeometry();
    wedge.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    wedge.computeVertexNormals();
    P.add(wedge, C.plaster, 0, 0, 0);
  }
  // Walnut base skirting along the facade and returns.
  // (non-overlapping runs: no coplanar faces)
  P.box(C.walnut, 0, 0, DEPTH, DOOR0, 0.16, 0.015);
  P.box(C.walnut, DOOR1, 0, DEPTH, L - DOOR1, 0.16, 0.015);
  // Trim frames around the window and door openings.
  const frame = (x0: number, x1: number, y0: number, y1: number, sill: boolean) => {
    const w = 0.07;
    const d = T + 0.04;
    // Each trim piece stands e proud of the plaster reveal it covers, so no trim
    // face is ever coplanar with a plaster face (that caused the sill/jamb flicker).
    const e = 0.006;
    const yb = sill ? y0 + e : y0;
    P.box(C.walnut, x0 - w, yb, fz - 0.02, w + e, y1 - yb + w, d);
    P.box(C.walnut, x1 - e, yb, fz - 0.02, w + e, y1 - yb + w, d);
    P.box(C.walnut, x0 - w - 0.002, y1 - e, fz - 0.024, x1 - x0 + 2 * w + 0.004, w + e, d + 0.008);
    if (sill) P.box(C.walnut, x0 - w - 0.03, y0 - 0.05, fz - 0.06, x1 - x0 + 2 * w + 0.06, 0.05 + e - 0.001, d + 0.1);
  };
  frame(WIN0, WIN1, SILL, WIN_TOP, true);
  frame(DOOR0, DOOR1, 0, DOOR_TOP, false);
  // Window mullion and brass threshold.
  P.box(C.walnut, (WIN0 + WIN1) / 2 - 0.02, SILL, fz + T / 2 - 0.02, 0.04, WIN_TOP - SILL, 0.04);
  P.box(C.brass, DOOR0 + 0.004, 0, fz - 0.03, DOOR1 - DOOR0 - 0.008, FLOOR_Y + 0.008, T + 0.06);
  // Brass sign brackets on the fascia ends.
  P.box(C.brass, 0.12, FASCIA_Y0 + 0.08, DEPTH, 0.03, FASCIA_Y1 - FASCIA_Y0 - 0.16, 0.02);
  P.box(C.brass, L - 0.15, FASCIA_Y0 + 0.08, DEPTH, 0.03, FASCIA_Y1 - FASCIA_Y0 - 0.16, 0.02);

  // Window glass.
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xdfeef0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WIN1 - WIN0, WIN_TOP - SILL), glassMat);
  glass.position.set((WIN0 + WIN1) / 2, (SILL + WIN_TOP) / 2, fz + T / 2);
  group.add(glass);
  // Subtle gold-leaf lettering on the glass would be gaudy; keep a thin brass line instead.
  P.box(C.brass, WIN0 + 0.08, SILL + 0.14, fz + T / 2 + 0.003, WIN1 - WIN0 - 0.16, 0.006, 0.002);

  // ---- Open door, propped inward on hinges at the right jamb ----
  {
    const DW = DOOR1 - DOOR0 - 0.02;
    const DH = DOOR_TOP - 0.02;
    const door = new THREE.Group();
    door.position.set(DOOR1 - 0.01, FLOOR_Y + 0.01, fz + 0.02);
    door.rotation.y = -Math.PI / 2 + 0.02; // swung fully open, square to the storefront, clear of the doorway
    const D = new Parts();
    const st = 0.09;
    D.box(C.walnut, -DW, 0, -0.045, DW, 0.26, 0.045);
    D.box(C.walnut, -DW, DH - st, -0.045, DW, st, 0.045);
    D.box(C.walnut, -DW, 0, -0.045, st, DH, 0.045);
    D.box(C.walnut, -st, 0, -0.045, st, DH, 0.045);
    D.box(C.walnut, -DW, 1.0, -0.045, DW, 0.06, 0.045);
    // Brass push bar and kick plate.
    D.box(C.brass, -DW + 0.12, 1.02, 0.0, DW - 0.3, 0.025, 0.02);
    D.box(C.brass, -DW + st, 0.04, 0.0, DW - 2 * st, 0.16, 0.004);
    const leaf = D.build(solid);
    door.add(leaf);
    const dg = new THREE.Mesh(new THREE.PlaneGeometry(DW - 2 * st, DH - st - 0.26), glassMat);
    dg.position.set(-DW / 2, 0.26 + (DH - st - 0.26) / 2, -0.022);
    door.add(dg);
    // Doorstop wedge on the floor by the leaf.
    group.add(door);
    P.box(C.espresso, DOOR1 + 0.07, 0, fz - 1.16, 0.08, FLOOR_Y + 0.035, 0.12);
  }

  // ---- Merchandise (real Everybody Soccer / GKHOF items) ----
  const redraws: THREE.CanvasTexture[] = [];
  const track = <T extends THREE.CanvasTexture>(t: T): T => {
    redraws.push(t);
    return t;
  };
  const flat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map });
  const itemHits: THREE.Mesh[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  /** Click target box in shop-local coords. */
  const itemHit = (title: string, text: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.05, x1 - x0), Math.max(0.05, y1 - y0), Math.max(0.05, z1 - z0)), hitMat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.userData.giftShop = true;
    m.userData.shopItem = { title, text, box: [x0, x1, y0, y1, z0, z1] } satisfies ShopItemData;
    group.add(m);
    itemHits.push(m);
  };
  /** Textured plane. Face: "+z" (default), "-z", "+x", "-x", or "up". */
  const panel = (map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, face: "+z" | "-z" | "+x" | "-x" | "up" = "+z", tilt = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(map));
    if (face === "-z") m.rotation.y = Math.PI;
    else if (face === "+x") m.rotation.y = Math.PI / 2;
    else if (face === "-x") m.rotation.y = -Math.PI / 2;
    else if (face === "up") m.rotation.x = -Math.PI / 2 + tilt;
    group.add(m);
    m.position.set(x, y, z);
    return m;
  };
  const obstaclesLocal: [number, number, number, number][] = [];
  const bookSpotsLocal: { college?: [number, number, number]; gkhof?: [number, number, number] } = {};

  const SH_D = 0.32;
  const zS = 0.02 + SH_D / 2;
  const shelfY = [0.5, 0.98, 1.46];

  // Back-wall bookcase bays separated by walnut uprights.
  // Four strictly equal-width bays between the end uprights.
  const bayStep = (L - 0.4) / 4;
  const bayEdges = [0, 1, 2, 3, 4].map((i) => 0.2 + i * bayStep);
  const bayMid = (i: number) => (bayEdges[i] + bayEdges[i + 1]) / 2;
  // The bookcase's left end used to stop at x = 0.178 (end upright outer face), ~9.7 cm short of the squared
  // entrance-end (retro jerseys) wall's interior face (x = END_FACE_X + 0.001 = 0.081). Run the plinth, shelves,
  // cornice and the left end upright out to 1 mm off that wall so the unit sits flush against it. The bay
  // divisions and everything on the shelves stay where they are.
  const bcLeft = meetsFront ? END_FACE_X + 0.002 : bayEdges[0] - 0.022;
  P.box(C.walnut, bcLeft, 0, 0.02, bayEdges[4] - bcLeft, 0.12, SH_D + 0.02); // plinth
  for (const y of shelfY) P.box(C.oakLight, bcLeft, y - 0.028, 0.02, bayEdges[4] - bcLeft, 0.028, SH_D);
  P.box(C.walnut, bcLeft, 1.9, 0.02, bayEdges[4] - bcLeft, 0.05, SH_D + 0.01); // top cornice
  bayEdges.forEach((x, i) => {
    // Left end upright keeps its 44 mm thickness, moved out against the jersey wall.
    if (i === 0) P.box(C.walnut, bcLeft, 0, 0.02, meetsFront ? 0.044 : bayEdges[0] + 0.022 - bcLeft, 1.95, SH_D + 0.005);
    else P.box(C.walnut, x - 0.022, 0, 0.02, 0.044, 1.95, SH_D + 0.005);
  });
  // Bay header labels on the cornice.
  const bayTitles = ["BOOKS", "RETRO", "KEEPER GLOVES", "CLEAN SHEETS"];
  bayTitles.forEach((t, i) => {
    const tex = track(textTexture(512, 80, "#33231a", [{ text: t, size: 50, color: "#ead3a0", spacing: 4 }], "#b8914a"));
    const w = Math.min(1.3, bayEdges[i + 1] - bayEdges[i] - 0.2);
    panel(tex, w, w * (80 / 512), bayMid(i), 1.925, 0.02 + SH_D + 0.016);
  });
  obstaclesLocal.push([Math.min(bayEdges[0] - 0.02, bcLeft), bayEdges[4] + 0.02, 0, SH_D + 0.06]);

  const faceOutBook = (cover: THREE.Texture, x: number, y: number, z: number, w: number, h: number, cloth: number) => {
    P.box(cloth, x - w / 2, y, z - 0.025, w, h, 0.04);
    P.box(C.cream, x - w / 2 + 0.006, y + 0.004, z + 0.015, w - 0.012, h - 0.008, 0.012); // page block
    panel(cover, w, h, x, y + h / 2, z + 0.028);
  };
  const stackBooks = (cover: THREE.Texture, x: number, y: number, z: number, w: number, d: number, count: number, cloth: number) => {
    for (let i = 0; i < count; i++) {
      const yy = y + i * 0.034;
      P.box(cloth, x - w / 2, yy, z - d / 2, w, 0.03, d);
      P.box(C.cream, x - w / 2 + 0.004, yy + 0.005, z + d / 2 - 0.004, w - 0.008, 0.02, 0.006);
    }
    // Top copy lies face up.
    const top = y + count * 0.034;
    P.box(cloth, x - w / 2, top, z - d / 2, w, 0.03, d);
    panel(cover, w - 0.01, d - 0.01, x, top + 0.0315, z, "up");
  };

  // ===== Bay 1: books & framed prints =====
  {
    const m = bayMid(0);
    const yearbook = track(
      textTexture(360, 490, "#f6efe2", [
        { text: "EVERYBODY SOCCER", size: 30, color: "#6e8575", spacing: 5, gap: 26 },
        { text: "WOMEN'S COLLEGE", size: 52, color: "#1e1915", gap: 4 },
        { text: "GOALKEEPERS", size: 52, color: "#1e1915", gap: 20 },
        { text: "YEARBOOK", size: 40, color: "#d15b27", spacing: 6, gap: 16 },
        { text: "The Archives & Schools", size: 28, color: "#6b5947", font: "italic " + SERIF },
      ], "#d15b27"),
    );
    const bios = track(
      textTexture(360, 490, "#2f3e5c", [
        { text: "EVERYBODY SOCCER", size: 28, color: "#d9c79f", spacing: 5, gap: 30 },
        { text: "WOMEN'S", size: 50, color: "#f4ead8", gap: 4 },
        { text: "GOALKEEPER", size: 50, color: "#f4ead8", gap: 4 },
        { text: "HALL OF FAME", size: 50, color: "#f4ead8", gap: 26 },
        { text: "INDUCTEE BIOS", size: 38, color: "#ead3a0", spacing: 5, gap: 14 },
        { text: "1990 \u2013 2025", size: 32, color: "#d9c79f", font: SERIF },
      ], "#b8914a"),
    );
    // Top shelf: face-out yearbooks.
    faceOutBook(yearbook, m - 0.36, shelfY[2], zS + 0.02, 0.3, 0.4, 0xe9dfc9);
    faceOutBook(yearbook, m, shelfY[2], zS + 0.02, 0.3, 0.4, 0xe9dfc9);
    faceOutBook(bios, m + 0.37, shelfY[2], zS + 0.02, 0.3, 0.4, C.navy);
    // Middle shelf: stacks.
    stackBooks(yearbook, m - 0.36, shelfY[1], zS, 0.3, 0.26, 3, 0xe9dfc9);
    stackBooks(bios, m + 0.02, shelfY[1], zS, 0.3, 0.26, 4, C.navy);
    stackBooks(yearbook, m + 0.4, shelfY[1], zS, 0.3, 0.26, 2, 0xe9dfc9);
    // Bottom shelf: boxed sets of the yearbook with a slipcase.
    for (const dx of [-0.36, 0.05, 0.42]) {
      P.box(0x6e5a45, m + dx - 0.17, shelfY[0], zS - 0.13, 0.34, 0.3, 0.26);
      panel(yearbook, 0.2, 0.26, m + dx, shelfY[0] + 0.15, zS + 0.132);
    }
    const lp = track(placardTexture("WOMEN'S COLLEGE GOALKEEPERS", "Yearbook \u00b7 Everybody Soccer"));
    P.box(C.brass, m - 0.2, shelfY[0] + 0.0, zS + SH_D / 2 - 0.03, 0.4, 0.005, 0.06);
    const pl = panel(lp, 0.38, 0.127, m, shelfY[0] + 0.07, zS + SH_D / 2 + 0.012, "+z");
    pl.rotation.x = -0.25;
    // Individual books open what they represent: the Women's College Goalkeepers
    // yearbooks open the College Encyclopedia; the navy Hall of Fame Inductee Bios
    // volumes open the flip-through GKHOF companion book.
    const bookHit = (action: "college" | "gkhof", title: string, text: string, x0: number, x1: number, y0: number, y1: number) => {
      itemHit(title, text, x0, x1, y0, y1, 0, 0.45);
      itemHits[itemHits.length - 1].userData.shopItem.action = action;
    };
    const COLLEGE_T = "College Encyclopedia \u00b7 Women's College Goalkeepers Yearbook";
    const COLLEGE_D = "The Everybody Soccer yearbook of every school's goalkeepers \u2014 The Archives & Schools \u2014 in a hardcover museum-shop edition.";
    const GKHOF_T = "GKHOF Book \u00b7 Women's Goalkeeper Hall of Fame Inductee Bios";
    const GKHOF_D = "The hardcover companion volume to the Hall of Fame, 1990 \u2013 2025.";
    const midX = m + 0.2; // between the centre yearbook (ends m+0.15) and the bios book (starts m+0.22)
    const stackSplitL = m - 0.17; // between the left yearbook stack and the bios stack
    const stackSplitR = m + 0.21; // between the bios stack and the right yearbook stack
    // Top shelf: two face-out yearbooks | face-out bios.
    bookHit("college", COLLEGE_T, COLLEGE_D, bayEdges[0], midX, shelfY[2] - 0.02, 1.9);
    bookHit("gkhof", GKHOF_T, GKHOF_D, midX, bayEdges[1], shelfY[2] - 0.02, 1.9);
    // Middle shelf: yearbook stack | bios stack | yearbook stack.
    bookHit("college", COLLEGE_T, COLLEGE_D, bayEdges[0], stackSplitL, shelfY[1] - 0.02, shelfY[2] - 0.02);
    bookHit("gkhof", GKHOF_T, GKHOF_D, stackSplitL, stackSplitR, shelfY[1] - 0.02, shelfY[2] - 0.02);
    bookHit("college", COLLEGE_T, COLLEGE_D, stackSplitR, bayEdges[1], shelfY[1] - 0.02, shelfY[2] - 0.02);
    // Bottom shelf: boxed yearbook sets.
    bookHit("college", COLLEGE_T, COLLEGE_D, bayEdges[0], bayEdges[1], 0.3, shelfY[1] - 0.02);
    bookSpotsLocal.college = [m - 0.18, 1.66, zS + 0.1];
    bookSpotsLocal.gkhof = [m + 0.37, 1.66, zS + 0.1];
  }

  // ===== Bay 2: Retro bay (formerly signed T-shirts; the folded tee stacks, their shelf placard and hitbox were removed; shirts now hang only on the wall tee rail) =====
  // The Dick, Kerr Ladies wool cap stack and its shelf card stay on the middle shelf.


  // ===== Dick, Kerr Ladies 1917 panelled wool caps: a neat stack on the middle shelf of the Retro bay =====
  {
    const m = bayMid(1);
    const shelfTopY = shelfY[1]; // top surface of the middle shelf board
    const cx = m;
    const cz = zS - 0.01;
    const R = 0.108; // crown radius at the cuff (~22 cm cap)
    const sideTex = track(dkCapSideTexture());
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.95 });
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.62 });
    const btnMat = new THREE.MeshStandardMaterial({ color: 0x2b2927, roughness: 0.9 });
    // Crown profile (radius, height) from the centre of the underside, out along the bottom, up the
    // folded rib-knit cuff, then over a softly rounded six-panel crown to the top button.
    const profile: [number, number][] = [
      [0.0, 0.006],
      [R * 0.9, 0.004],
      [R * 0.985, 0.0],
      [R * 1.0, 0.008],
      [R * 1.0, 0.03], // cuff
      [R * 0.975, 0.034], // seam where the cuff meets the crown
      [R * 1.0, 0.046],
      [R * 0.985, 0.062],
      [R * 0.93, 0.078],
      [R * 0.82, 0.092],
      [R * 0.64, 0.103],
      [R * 0.4, 0.11],
      [R * 0.16, 0.1135],
      [0.0, 0.1145],
    ];
    const crownGeo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 72);
    // Short stiff peak: a shallow crescent projecting forward (+z) from the cuff, slightly drooped.
    const peakGeo = (() => {
      const seg = 28;
      const half = 0.92; // half angular width of the peak around the front
      const proj = 0.058; // how far the peak reaches past the cuff
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const t = -half + (2 * half * i) / seg;
        const f = Math.cos((t / half) * (Math.PI / 2)); // 1 at centre, 0 at the ends
        const rr = R * 0.97;
        const out = proj * Math.pow(f, 0.8);
        const droop = 0.024 * Math.pow(f, 0.8);
        // inner edge tucked under the cuff, outer edge
        pos.push(Math.sin(t) * rr, 0.03, Math.cos(t) * rr);
        pos.push(Math.sin(t) * (rr + out), 0.03 - droop, Math.cos(t) * (rr + out));
      }
      for (let i = 0; i < seg; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    })();
    peakMat.side = THREE.DoubleSide;
    const nCaps = 3;
    const step = 0.084; // stacked with a slight overlap so each cap's crown, cuff and peak stay visible
    // Four neat stacks of three caps, evenly spaced across the bay.
    const nStacks = 4;
    const stackPitch = 0.37;
    for (let sIdx = 0; sIdx < nStacks; sIdx++) {
    const sx = cx + (sIdx - (nStacks - 1) / 2) * stackPitch;
    for (let k = 0; k < nCaps; k++) {
      const cap = new THREE.Group();
      cap.name = "dk-wool-cap-" + sIdx + "-" + k;
      cap.position.set(sx, shelfTopY + 0.0005 + k * step, cz - 0.035 - k * 0.010);
      cap.rotation.y = (k - 1) * 0.16 + (sIdx - 1.5) * 0.08;
      group.add(cap);
      const crown = new THREE.Mesh(crownGeo, sideMat);
      crown.name = "dk-wool-cap-crown";
      cap.add(crown);
      const peak = new THREE.Mesh(peakGeo, peakMat);
      peak.name = "dk-wool-cap-peak";
      cap.add(peak);
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 14, 10), btnMat);
      btn.scale.y = 0.6;
      btn.position.y = 0.1145;
      btn.name = "dk-wool-cap-button";
      cap.add(btn);
    }
    }
    // Cream shelf card in front of the stacks, centred, tilted back, standing on the shelf.
    const cardTex = track(placardTexture("1917 DICK, KERR LADIES WOOL CAP", "Black & White Panelled Wool"));
    const cardW = 0.24;
    const cardHh = 0.08;
    const card = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardHh), new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.85 }));
    const tilt = 0.22;
    card.rotation.x = -tilt;
    const frontZ = 0.02 + SH_D - 0.012;
    card.position.set(cx, shelfTopY + (cardHh / 2) * Math.cos(tilt) + 0.001, frontZ);
    card.scale.set(0.8, 0.8, 1);
    card.name = "dk-cap-shelf-card";
    group.add(card);
    itemHit(
      "1917 Dick, Kerr Ladies Wool Cap",
      "Four neat stacks of Dick, Kerr Ladies soft panelled wool caps from 1917, each made of six gores in alternating black and white with a folded cuff, a cloth-covered top button and a short dark peak \u2014 the caps the Preston mill workers' team wore with their striped jerseys.",
      cx - 1.5 * stackPitch - 0.17, cx + 1.5 * stackPitch + 0.17, shelfTopY - 0.01, shelfTopY + (nCaps - 1) * step + 0.13, 0.02, 0.02 + SH_D + 0.16,
    );
  }

  // ===== Women's World Cup mascot pins: walnut-framed burgundy easel tray on the top shelf of the Retro bay =====
  {
    // Moved off the entrance-end wall (below the retro jerseys) onto the eye-level top shelf (1.46 m)
    // of the Retro bay, centred in the bay. The tray leans back PIN_TILT so its face looks up
    // toward a visitor standing in the aisle.
    const m = bayMid(1);
    const shelfTop = shelfY[2];
    const PW = 1.36; // tray width
    const PH = 0.34; // tray height
    const PT = 0.016; // walnut back-board thickness
    const rail = 0.024; // walnut frame rail width
    const PIN_TILT = 0.26; // ~15 deg lean back
    const tray = new THREE.Group();
    tray.name = "wwc-mascot-pin-shelf-tray";
    // Local frame: origin on the bottom-front edge of the back board, +y up the board, +z toward the shop.
    // Leaning back by PIN_TILT drops the bottom-back edge below the origin, so lift by PT*sin(tilt).
    const frontZ = 0.02 + SH_D - 0.045; // bottom-front edge 45 mm behind the shelf front lip
    tray.position.set(m, shelfTop + PT * Math.sin(PIN_TILT) + 0.001, frontZ);
    tray.rotation.x = -PIN_TILT;
    group.add(tray);
    const wood = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const addBox = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, name?: string) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(x, y, z);
      if (name) b.name = name;
      tray.add(b);
      return b;
    };
    addBox(wood(C.walnut), PW, PH, PT, 0, PH / 2, -PT / 2, "pin-tray-back");
    // Burgundy felt inset.
    addBox(new THREE.MeshStandardMaterial({ color: 0x5a1f2b, roughness: 0.98 }), PW - 2 * rail, PH - 2 * rail, 0.004, 0, PH / 2, 0.002, "pin-tray-felt");
    // Walnut frame rails standing proud of the felt.
    const rd = 0.012;
    addBox(wood(C.walnut), PW, rail, rd, 0, PH - rail / 2, rd / 2);
    addBox(wood(C.walnut), PW, rail, rd, 0, rail / 2, rd / 2);
    addBox(wood(C.walnut), rail, PH - 2 * rail, rd, -PW / 2 + rail / 2, PH / 2, rd / 2);
    addBox(wood(C.walnut), rail, PH - 2 * rail, rd, PW / 2 - rail / 2, PH / 2, rd / 2);
    // Slim brass fillet on the inner edge of the frame.
    const brass = new THREE.MeshStandardMaterial({ color: C.brass, roughness: 0.35, metalness: 0.6 });
    const iw = PW - 2 * rail;
    const ih = PH - 2 * rail;
    addBox(brass, iw + 0.004, 0.003, 0.002, 0, PH - rail - 0.0015, rd + 0.001);
    addBox(brass, iw + 0.004, 0.003, 0.002, 0, rail + 0.0015, rd + 0.001);
    addBox(brass, 0.003, ih + 0.004, 0.002, -iw / 2 - 0.0015, PH / 2, rd + 0.001);
    addBox(brass, 0.003, ih + 0.004, 0.002, iw / 2 + 0.0015, PH / 2, rd + 0.001);
    // Brass title plate along the top of the felt.
    const titleTex = track(textTexture(640, 120, "#33231a", [{ text: "World Cup Pins", size: 84, color: "#ead3a0", spacing: 3 }], "#b8914a"));
    const plateW = 0.32;
    const plateH = 0.06;
    // Dropped 24 mm below the top rail so 'World Cup Pins' has clear breathing room above it inside the frame.
    const plateY = PH - rail - 0.036 - plateH / 2;
    addBox(wood(C.walnutDark), plateW + 0.016, plateH + 0.012, 0.004, 0, plateY, 0.006);
    const title = new THREE.Mesh(new THREE.PlaneGeometry(plateW, plateH), flat(titleTex));
    title.position.set(0, plateY, 0.0085);
    tray.add(title);
    // Rear easel strut so the leaning tray reads as standing on the shelf.
    {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, PH * 0.62, 0.01), wood(C.walnutDark));
      // Hinged near the top back, splayed backward and down to the shelf.
      strut.position.set(0, PH * 0.36, -PT - 0.045);
      strut.rotation.x = 0.42 - PIN_TILT;
      strut.name = "pin-tray-strut";
      tray.add(strut);
    }
    // Nine collectible-size pins on cream backing cards, left to right by tournament year
    // (facing the back wall, the visitor's right is +x), staggered in an alternating high/low
    // zig-zag like the back-wall pennants: 5 high (1991, 1999, 2011, 2019, 2027) and 4 low.
    const pins = [...MASCOT_PINS].sort((p, q) => p.year - q.year);
    const nP = pins.length;
    const cardW = 0.078;
    const cardH = cardW * (640 / 512);
    const cardLowY = rail + 0.014 + cardH / 2; // low row centre
    const zigRise = 0.06; // vertical offset between the low and high rows
    const pitch = (PW - 2 * rail - 0.05 - cardW) / (nP - 1);
    tray.updateMatrixWorld(true);
    pins.forEach((mm, i) => {
      const lx = -(PW / 2 - rail - 0.025 - cardW / 2) + i * pitch;
      const card = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), flat(track(mascotPinCardTexture(mm))));
      card.position.set(lx, cardLowY + (i % 2 === 0 ? zigRise : 0), 0.0045);
      card.name = "wwc-mascot-pin-card-" + mm.year;
      tray.add(card);
      // Individual click target (axis-aligned shop-local box around the leaning card) opening this pin's detail modal.
      tray.updateMatrixWorld(true);
      const corners: THREE.Vector3[] = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-0.004, 0.012]) {
        // Hug each card (8 mm side margin) so neighbouring high/low click boxes never overlap.
        corners.push(group.worldToLocal(card.localToWorld(new THREE.Vector3(sx * (cardW / 2 + 0.008), (sy * cardH) / 2, sz))));
      }
      const bb = new THREE.Box3().setFromPoints(corners);
      itemHit(mm.name + " \u00b7 " + mm.year, "Women's World Cup mascot pin", bb.min.x, bb.max.x, bb.min.y - 0.01, bb.max.y + 0.01, bb.min.z - 0.01, bb.max.z + 0.02);
      const hit = itemHits[itemHits.length - 1];
      hit.userData.shopItem.action = "mascot";
      hit.userData.shopItem.mascot = mm.id;
    });
  }

  // ===== 1970 retro goalkeeper gloves: the intentionally EMPTY display on the bottom shelf of the Retro bay =====
  {
    // Moved off the top shelf of the walnut side unit below the tee rail onto the bottom shelf (0.50 m)
    // of the Retro bay (bay 2), centred in the bay. A flat linen mat with two dashed glove outlines and
    // nothing in them, plus a small tilted cream shelf card in front.
    const m = bayMid(1);
    const shelfTop = shelfY[0];
    const matW = 0.44; // along the shelf (x)
    const matD = 0.2; // depth (z)
    const matZ = 0.02 + 0.035 + matD / 2; // 35 mm clear of the back of the shelf
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(matW, matD),
      new THREE.MeshStandardMaterial({ map: track(gloves1970MatTexture()), roughness: 0.95 }),
    );
    mat.rotation.set(-Math.PI / 2, 0, 0); // flat, facing up; caption edge toward the shop (+z)
    mat.position.set(m, shelfTop + 0.0015, matZ);
    mat.name = "gloves1970-shelf-mat";
    group.add(mat);
    // Cream shelf card in front of the mat, tilted back 0.32 rad, 1.5 mm above the board.
    const cardTilt = 0.32;
    const cardW = 0.26;
    const cardHH = 0.043;
    const cardBottomZ = 0.02 + SH_D - 0.012;
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW, cardHH * 2),
      new THREE.MeshStandardMaterial({
        map: track(placardTexture("1970 RETRO GOALKEEPER GLOVES")),
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    card.rotation.x = -cardTilt;
    card.position.set(m, shelfTop + 0.0015 + cardHH * Math.cos(cardTilt), cardBottomZ - cardHH * Math.sin(cardTilt));
    card.name = "gloves1970-shelf-card";
    group.add(card);
    itemHit(
      "1970 Retro Goalkeeper Gloves",
      "In 1970, goalkeepers almost universally played bare-handed, occasionally pulling on thin cotton or wool gloves in pouring rain. Padded latex goalkeeper gloves only began appearing in the mid-to-late 1970s and didn't become standard equipment until the 1980s \u2014 so a truly authentic 1970 goalkeeper glove display is an empty one.",
      m - matW / 2 - 0.03, m + matW / 2 + 0.03, shelfTop - 0.01, shelfTop + 0.18, 0.02, 0.02 + SH_D + 0.1,
    );
  }

  // ===== Bay 3: goalkeeper gloves on walnut stands =====
  {
    const m = bayMid(2);
    const gloveSets: { y: number; items: [number, number, string][] }[] = [
      { y: shelfY[2], items: [[C.white, C.navy, "CLASSIC"], [C.white, C.navy, "CLASSIC"]] },
      { y: shelfY[1], items: [[C.orange, C.espresso, "ROLL FINGER"], [C.sage, C.cream, "FLAT PALM"]] },
    ];
    const pizzaTex = track(pizzaGloveTexture());
    gloveSets.forEach((row) => {
      row.items.forEach(([col, cuff], i) => {
        const gx = m - 0.36 + i * 0.72;
        // Walnut display plinth.
        P.box(C.walnut, gx - 0.13, row.y, zS - 0.1, 0.26, 0.035, 0.22);
        addGloveOnStand(P, col, cuff, gx - 0.045, row.y + 0.035, zS, 0.1);
        addGloveOnStand(P, col, cuff, gx + 0.05, row.y + 0.035, zS - 0.01, -0.1);
      });
    });
    // Bottom shelf: "Late-Night Match Gloves", backhand-out with a subtle pizza-slice print.
    for (let i = 0; i < 2; i++) {
      const gx = m - 0.36 + i * 0.72;
      P.box(C.walnut, gx - 0.13, shelfY[0], zS - 0.1, 0.26, 0.035, 0.22);
      addPizzaGloveOnStand(group, pizzaTex, P, gx - 0.045, shelfY[0] + 0.035, zS, Math.PI + 0.1);
      addPizzaGloveOnStand(group, pizzaTex, P, gx + 0.05, shelfY[0] + 0.035, zS - 0.01, Math.PI - 0.1);
    }
    const labels: [number, string, string][] = [
      [shelfY[2], "CLASSIC KEEPER GLOVES", "White palm \u00b7 navy backhand"],
      [shelfY[1], "MODERN CUTS", "Roll finger & flat palm"],
      [shelfY[0], "LATE-NIGHT MATCH GLOVES", "4 mm grease-proof contact latex"],
    ];
    for (const [y, t, sub] of labels) {
      const tex = track(placardTexture(t, sub));
      P.box(C.walnut, m - 0.16, y, zS + SH_D / 2 - 0.05, 0.32, 0.012, 0.05);
      const pl = panel(tex, 0.32, 0.107, m, y + 0.06, zS + SH_D / 2 + 0.004);
      pl.rotation.x = -0.22;
    }
    itemHit(
      "Goalkeeper Gloves Display",
      "Replica keeper gloves on walnut stands: classic white-palm gloves with navy backs, plus modern roll-finger, flat-palm, negative-cut and hybrid-cut pairs.",
      bayEdges[2], bayEdges[3], shelfY[1] - 0.02, 1.9, 0, 0.45,
    );
    itemHit(
      "Late-Night Match Gloves",
      "Negative-cut and hybrid-cut replica goalkeeper gloves on walnut stands. 4 mm grease-proof contact latex \u00b7 negative cut \u00b7 removable wrist strap. Ivory backhand with a small repeating printed motif; clean white latex palm.",
      bayEdges[2], bayEdges[3], 0.3, shelfY[1] - 0.02, 0, 0.45,
    );
  }

  // ===== Bay 4: "Clean Sheets" linens & folded tees =====
  {
    const m = bayMid(3);
    const bandTex = track(
      textTexture(360, 120, "#f6efe2", [
        { text: "CLEAN SHEETS", size: 56, color: "#2a1e16", spacing: 5, gap: 4 },
        { text: "Everybody Soccer \u00b7 GKHOF", size: 26, color: "#7a5a32", font: SERIF },
      ], "#b8914a"),
    );
    // Hotel-folded white sheet stack tied with a ribbon and a CLEAN SHEETS belly band.
    const sheetStack = (x: number, y: number, count: number) => {
      for (let k = 0; k < count; k++) {
        const yy = y + k * 0.04;
        P.box(k % 2 ? 0xf7f4ec : C.white, x - 0.2, yy, zS - 0.13, 0.4, 0.036, 0.26);
        P.box(0xe4dfd2, x - 0.2, yy + 0.03, zS + 0.124, 0.4, 0.004, 0.006); // folded edge line
      }
      const h = count * 0.04;
      P.box(C.clay, x - 0.035, y, zS - 0.134, 0.07, h + 0.002, 0.272);
      P.box(0xb5694a, x - 0.204, y + h * 0.5 - 0.012, zS - 0.134, 0.408, 0.024, 0.272);
      panel(bandTex, 0.2, 0.067, x, y + h * 0.5, zS + 0.1405);
      // Small bow on top.
      P.box(0xb5694a, x - 0.06, y + h, zS - 0.02, 0.05, 0.018, 0.035);
      P.box(0xb5694a, x + 0.01, y + h, zS - 0.02, 0.05, 0.018, 0.035);
    };
    sheetStack(m - 0.38, shelfY[2], 4);
    sheetStack(m + 0.38, shelfY[2], 3);
    sheetStack(m - 0.38, shelfY[1], 3);
    sheetStack(m + 0.38, shelfY[1], 4);
    sheetStack(m, shelfY[0], 4);
    const lp = track(placardTexture("CLEAN SHEETS", "Crisp white linens \u00b7 a keeper's favourite"));
    const pl = panel(lp, 0.36, 0.12, m + 0.5, shelfY[0] + 0.07, zS + SH_D / 2 + 0.004);
    pl.rotation.x = -0.22;
    itemHit(
      "Clean Sheets",
      "The classic goalkeeper pun, folded for the linen closet: crisp, hotel-folded white sheets tied with a ribbon and a CLEAN SHEETS band.",
      bayEdges[3], bayEdges[4], 0.3, 1.9, 0, 0.45,
    );
  }


  // ===== Entrance-end wall: retro 90s keeper jerseys =====
  {
    // Frame on the square end wall (x = END_FACE_X when it meets the entrance wall, else x = 0):
    // position by distance u from the back wall, offset o into the room from the wall's interior face.
    const zA = 0;
    const xA = meetsFront ? END_FACE_X : xEnd(0);
    const dl = meetsFront ? IN_D : Math.hypot(xEnd(IN_D) - xA, IN_D);
    const dx = meetsFront ? 0 : (xEnd(IN_D) - xA) / dl;
    const dz = meetsFront ? 1 : IN_D / dl;
    let nxw = dz;
    let nzw = -dx;
    if (nxw < 0) {
      nxw = -nxw;
      nzw = -nzw;
    }
    const ry = Math.atan2(nxw, nzw);
    // Offsets o were authored from the entrance-wall plane; the old slanted slab's inner face stood 0.078 in front of it.
    const oShift = meetsFront ? -0.078 : 0;
    const at = (u: number, o: number) => ({ x: xA + dx * u + nxw * (o + oShift), z: zA + dz * u + nzw * (o + oShift) });
    const wallPanel = (map: THREE.Texture, w: number, h: number, u: number, y: number, o: number) => {
      const p = at(u, o);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(map));
      m.rotation.y = ry;
      m.position.set(p.x, y, p.z);
      group.add(m);
      return m;
    };
    const wallBox = (color: number, w: number, h: number, d: number, u: number, y: number, o: number) => {
      const p = at(u, o + d / 2);
      P.add(new THREE.BoxGeometry(w, h, d), color, p.x, y, p.z, 0, ry, 0);
    };
    // (No header sign above the retro jerseys: the framed jerseys and their plaques speak for themselves.)
    // Four realistic retro women's goalkeeper jerseys in a 2 x 2 grid, each pinned inside a recessed
    // walnut shadow box on archival linen. Larger boxes (1.00 x 0.84 m, was 0.85 x 0.71 m) so each
    // reads as a full-scale goalkeeper jersey, with roomy gaps between the columns and the rows.
    const kits: { kit: WallKit; label: string }[] = [
      { kit: "nordby", label: "NORWAY 1995" },
      { kit: "scurry", label: "USA 1999" },
      { kit: "dk", label: "DICK, KERR LADIES" },
      { kit: "earps", label: "ENGLAND 2023" },
    ];
    // Shift the whole grid 0.10 m toward the facade (+u): viewer's left when standing in the shop facing this wall.
    const J_UC = 1.62 + 0.1; // grid centred across the wall (was 1.62)
    const J_FW = 1.06;
    const J_FH = 0.885;
    const J_COLS = [J_UC - 0.66, J_UC + 0.66]; // column gap 0.26 m
    const J_ROWS = [1.975, 0.845]; // top row, bottom row: vertical gap ~0.13 m between a plaque and the box below
    const J_PLQ_DY = 0.5275; // plaque centre below the box centre
    const jerseySpots = kits.map((k, i) => ({ ...k, u: J_COLS[i % 2], yc: J_ROWS[Math.floor(i / 2)] }));
    jerseySpots.forEach((k) => {
      const u = k.u;
      const yc = k.yc;
      const FW = J_FW;
      const FH = J_FH;
      const fr = 0.048; // frame moulding width
      // Back board of the shadow box.
      wallBox(C.walnutDark, FW, FH, 0.02, u, yc, 0.07);
      // Linen backing with the jersey painted in, recessed behind the moulding.
      wallPanel(track(historicShadowBoxTexture(k.kit)), FW - 2 * fr + 0.004, FH - 2 * fr + 0.004, u, yc, 0.0915);
      // Walnut moulding: four rails standing proud of the linen, casting the interior shadow.
      const fd = 0.062;
      wallBox(C.walnut, FW, fr, fd, u, yc + FH / 2 - fr / 2, 0.088);
      wallBox(C.walnut, FW, fr, fd, u, yc - FH / 2 + fr / 2, 0.088);
      wallBox(C.walnut, fr, FH - 2 * fr, fd, u - FW / 2 + fr / 2, yc, 0.088);
      wallBox(C.walnut, fr, FH - 2 * fr, fd, u + FW / 2 - fr / 2, yc, 0.088);
      // Slim brass fillet on the inner edge of the moulding.
      const iw = FW - 2 * fr;
      const ih = FH - 2 * fr;
      wallBox(C.brass, iw + 0.008, 0.006, 0.004, u, yc + ih / 2 + 0.003, 0.15);
      wallBox(C.brass, iw + 0.008, 0.006, 0.004, u, yc - ih / 2 - 0.003, 0.15);
      wallBox(C.brass, 0.006, ih + 0.008, 0.004, u - iw / 2 - 0.003, yc, 0.15);
      wallBox(C.brass, 0.006, ih + 0.008, 0.004, u + iw / 2 + 0.003, yc, 0.15);
      const cap = track(textTexture(512, 64, "#f3ead8", [{ text: k.label, size: 30, spacing: 2 }], "#b8914a"));
      wallBox(C.brass, 0.72, 0.072, 0.01, u, yc - J_PLQ_DY, 0.086);
      wallPanel(cap, 0.7, 0.064, u, yc - J_PLQ_DY, 0.098);
    });
    // Brass picture rail above the mounted jerseys, just above the larger top row.
    wallBox(C.brass, 2.7, 0.015, 0.015, J_UC, 2.44, 0.1);

    // (The Women's World Cup mascot pin board that used to hang below the jerseys now stands
    //  as a tilted easel tray on the top shelf of the Retro bay — see below.)
    // Each shadow box opens its own museum label.
    const kitInfo: Record<WallKit, [string, string]> = {
      nordby: ["Retro Norway 1995 Goalkeeper Jersey", "Black, maroon and gold retro Norway 1995 goalkeeper jersey, framed in a walnut shadow box on archival linen."],
      scurry: ["1999 Retro USWNT Goalkeeper Jersey", "Navy retro USWNT 1999 goalkeeper jersey with the white No. 1 outlined in red, framed in a walnut shadow box on archival linen."],
      dk: ["Dick, Kerr Ladies Heritage Jersey \u00b7 1917", "The Dick, Kerr Ladies heritage jersey (1917): black-and-white vertical stripes with a white lace-up collar, centred in a walnut shadow box on archival linen. The matching black-and-white panelled wool caps are stacked on the shelf."],
      earps: [
        "Mary Earps \u00b7 England 2023 Goalkeeper Jersey",
        "Mary Earps' green England goalkeeper jersey from the 2023 FIFA Women's World Cup (the kit she wore in the final), where she won the Golden Glove. When replica versions of the shirt were not initially sold, fans' disappointment sparked a worldwide campaign and demand for women's goalkeeper shirts, framed in a walnut shadow box on archival linen.",
      ],
    };
    // One click target per shadow box, covering the box and its plaque.
    jerseySpots.forEach((k) => {
      const q0 = at(k.u - J_FW / 2 - 0.06, 0.02);
      const q1 = at(k.u + J_FW / 2 + 0.06, 0.24);
      itemHit(kitInfo[k.kit][0], kitInfo[k.kit][1], Math.min(q0.x, q1.x), Math.max(q0.x, q1.x), k.yc - J_PLQ_DY - 0.05, k.yc + J_FH / 2 + 0.03, Math.min(q0.z, q1.z), Math.max(q0.z, q1.z));
    });
  }

  // ===== Tee rack on the far side wall (clear of the open door leaf) =====
  const TEE_Z0 = 0.12;
  const TEE_Z1 = Math.min(IN_D - 1.1, 2.16); // leaves clearance to the open door leaf
  {
    const railY = 2.0; // slightly raised; hook reaches up from the larger hanger, clear of the pennant cord above
    const railX = L - 0.2; // rail stands off the wall so face-out shirts hang freely
    // Trim the rail's back (left) end: the rail used to start at z = 0.06, ~0.47 m behind the first shirt's
    // sleeve while its front end stopped only ~0.09 m past the last shirt. Start it so the brass rail and its
    // end brackets frame the three shirts with the same ~0.09 m margin at both ends.
    const TEE_VIS_Z0 = 0.5;
    const teeZ = (i: number) => TEE_VIS_Z0 + 0.27 + (i * (TEE_Z1 - TEE_VIS_Z0 - 0.54)) / 2;
    const TEE_HALF = 0.212 * 1.12;
    const railEnd1 = TEE_Z1 + 0.06;
    const railMargin = railEnd1 - (teeZ(2) + TEE_HALF);
    const railEnd0 = teeZ(0) - TEE_HALF - railMargin;
    for (const bz of [railEnd0 + 0.02, TEE_Z1 + 0.04]) {
      P.box(C.walnut, L - 0.2, railY - 0.012, bz - 0.012, 0.2, 0.024, 0.024);
      P.box(C.walnut, L - 0.045, railY - 0.12, bz - 0.014, 0.04, 0.13, 0.028);
    }
    P.add(new THREE.CylinderGeometry(0.011, 0.011, railEnd1 - railEnd0, 12), C.brass, railX, railY, (railEnd0 + railEnd1) / 2, Math.PI / 2, 0, 0);
    const shirts: { id: HofTeeId; cloth: number; collar: number }[] = ([
      "crest",
      "goalframe",
      "spread",
    ] as HofTeeId[]).map((id) => ({ id, cloth: HOF_TEES[id].cloth, collar: HOF_TEES[id].collar }));
    const nT = shirts.length;
    const shirtBottom = 1.17;
    const S = 1.12; // ~1.3x larger: realistic adult tee proportions
    shirts.forEach((sh, i) => {
      // Three shirts spread evenly across the rail that is actually visible: the back-wall
      // bookcase (depth ~0.35) hides the rail's back end, so start clear of it at z = 0.5.
      const visZ0 = 0.5;
      const tz = visZ0 + 0.27 + (i * (TEE_Z1 - visZ0 - 0.54)) / (nT - 1);
      // Extruded t-shirt silhouette, face-out toward the shop (-x).
      const body = new THREE.ExtrudeGeometry(teeShape(), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 12 });
      const bm = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color: sh.cloth, roughness: 0.92 }));
      bm.rotation.y = -Math.PI / 2;
      bm.scale.set(S, S, 1);
      bm.position.set(railX + 0.009, shirtBottom, tz);
      group.add(bm);
      const front = new THREE.Mesh(teeFrontGeometry(), new THREE.MeshBasicMaterial({ map: track(hofTeeTexture(sh.id)) }));
      front.rotation.y = -Math.PI / 2;
      front.scale.set(S, S, 1);
      front.position.set(railX - 0.0105, shirtBottom, tz); // 4.5 mm in front of the extruded body face, no z-fighting
      group.add(front);
      // Ribbed collar band along the crew-neck scoop.
      const collarPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const lx = -0.052 + 0.104 * t;
        const scoop = 1 - Math.pow(lx / 0.052, 2);
        collarPts.push(new THREE.Vector3(railX - 0.009, shirtBottom + S * (0.5 - 0.066 * scoop) + 0.004, tz + lx * S));
      }
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(collarPts), 24, 0.007, 6, false), new THREE.MeshStandardMaterial({ color: sh.collar, roughness: 0.95 })));
      // Curved wooden coat hanger with a lower bar.
      const hy = shirtBottom + 0.5 * S;
      const wood = new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.6 });
      const armPts = [
        new THREE.Vector3(railX, hy - 0.035, tz - 0.15 * S),
        new THREE.Vector3(railX, hy + 0.03, tz - 0.075 * S),
        new THREE.Vector3(railX, hy + 0.075, tz),
        new THREE.Vector3(railX, hy + 0.03, tz + 0.075 * S),
        new THREE.Vector3(railX, hy - 0.035, tz + 0.15 * S),
      ];
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 24, 0.007, 6, false), wood));
      P.add(new THREE.CylinderGeometry(0.005, 0.005, 0.3 * S, 8), 0xa8743f, railX, hy - 0.035, tz, Math.PI / 2, 0, 0);
      // Brass hook curling over the rail.
      const hookPts = [
        new THREE.Vector3(railX, hy + 0.075, tz),
        new THREE.Vector3(railX, railY - 0.012, tz),
        new THREE.Vector3(railX - 0.004, railY + 0.02, tz + 0.004),
        new THREE.Vector3(railX + 0.018, railY + 0.022, tz),
        new THREE.Vector3(railX + 0.02, railY - 0.004, tz - 0.004),
      ];
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hookPts), 24, 0.0035, 6, false), new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.35, metalness: 0.6 })));
    });
    obstaclesLocal.push([L - 0.3, L, railEnd0, TEE_Z1 + 0.06]);
    // One click target per Hall of Fame graphic tee: opens the full-size preview.
    const visZ0h = 0.5;
    shirts.forEach((sh, i) => {
      const tz = visZ0h + 0.27 + (i * (TEE_Z1 - visZ0h - 0.54)) / (shirts.length - 1);
      const half = 0.212 * 1.12;
      itemHit(HOF_TEES[sh.id].title, HOF_TEES[sh.id].text, L - 0.32, L, 1.1, 2.2, tz - half - 0.01, tz + half + 0.01);
      itemHits[itemHits.length - 1].userData.shopItem.tee = sh.id;
    });
  }


  // ===== Far side wall: walnut shelf of mugs, mini balls & knit scarves below the tees =====
  {
    const sideGroup = (x: number, y: number, z: number) => {
      const gr = new THREE.Group();
      gr.position.set(x, y, z);
      gr.rotation.y = -Math.PI / 2; // local +z faces into the shop (-x)
      group.add(gr);
      return gr;
    };
    // Walnut shelf unit below the hanging tees.
    // Its back end starts clear of the back-wall bookcase: the bookcase plinth reaches z = 0.36 and the
    // bottom-shelf CLEAN SHEETS placard in the end bay reaches z ~0.357 and x ~6.05, so starting the unit
    // at TEE_Z0 - 0.02 (z = 0.10) drove it ~26 cm into the bookcase. Leave an 8 cm gap after z = 0.36.
    const BOOKCASE_FRONT_Z = 0.36;
    const sz0 = BOOKCASE_FRONT_Z + 0.08;
    const sz1 = TEE_Z1 + 0.02;
    const sLen = sz1 - sz0;
    const sDep = 0.34;
    const xBack = L - 0.01;
    const xFront = xBack - sDep;
    const topY = 0.9;
    const midY = 0.46;
    // Shelf boards, plinth and back panel run only between the inner faces of the two end panels.
    // Running them the full sLen put their end faces exactly on the end panels' outer faces
    // (z = sz0 and z = sz1), and those coplanar faces z-fought as pale streaks across the end panels.
    P.box(C.oakLight, xFront, topY - 0.026, sz0 + 0.03, sDep, 0.026, sLen - 0.06);
    P.box(C.oakLight, xFront, midY - 0.026, sz0 + 0.03, sDep, 0.026, sLen - 0.06);
    P.box(C.walnut, xFront, 0, sz0 + 0.03, sDep, 0.1, sLen - 0.06); // plinth
    for (const zz of [sz0, sz1 - 0.03]) P.box(C.walnut, xFront, 0, zz, sDep, topY - 0.026, 0.03);
    P.box(C.walnut, xBack - 0.015, 0.1, sz0 + 0.03, 0.015, topY - 0.126, sLen - 0.06); // back panel
    obstaclesLocal.push([xFront - 0.02, L, sz0 - 0.02, sz1 + 0.02]);
    const zc = (sz0 + sz1) / 2;
    const xm = (xFront + xBack) / 2;

    // Top shelf: matte ceramic "Clean Sheet" / "0 GA" mugs, all standing in one row.
    const mugDefs = [
      { bg: "#efe4cf", ink: "#2f3e5c", accent: "#b5694a", big: "CLEAN SHEET", small: "GKHOF  \u00b7  MUSEUM SHOP", body: 0xefe4cf },
      { bg: "#b5694a", ink: "#fbf4e6", accent: "#f1e2c4", big: "0 GA", small: "CLEAN SHEET", body: 0xb5694a },
    ];
    const mugProfile = [
      [0.001, 0], [0.056, 0], [0.06, 0.008], [0.061, 0.04], [0.062, 0.12], [0.063, 0.135], [0.056, 0.135], [0.055, 0.12], [0.053, 0.014], [0.001, 0.012],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const mugGeo = new THREE.LatheGeometry(mugProfile, 28);
    // The lathe profile's lowest vertex is y = 0, so the mug base sits at the mesh's y.
    // Lift every mug 2 mm above the shelf top so the base never z-fights or sinks into the board.
    const mugShelfTopY = topY; // top shelf board: centre (topY - 0.013) + thickness 0.026 / 2
    const mugLift = 0.002;
    const mug = (d: (typeof mugDefs)[number], z: number, y: number) => {
      const m = new THREE.Mesh(mugGeo, new THREE.MeshStandardMaterial({ color: d.body, roughness: 0.82 }));
      m.position.set(xm, y, z);
      group.add(m);
      // Printed band wrapped around the mug, facing the shop.
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0638, 0.0632, 0.092, 28, 1, true, -Math.PI / 2 - 1.3, 2.6),
        new THREE.MeshStandardMaterial({ map: track(mugSideTexture(d.bg, d.ink, d.accent, d.big, d.small)), roughness: 0.8 }),
      );
      band.position.set(xm, y + 0.07, z);
      group.add(band);
      // Handle on the right side.
      // Complete C-loop handle: a 250-degree arc in the vertical plane through the mug axis, symmetric top/bottom.
      // Torus arc starts at angle 0 (+x); spin it about its own normal (z) so the arc is centred on +x, then turn
      // that plane into the y-z plane. The arc centre sits just inside the mug wall so both ends embed in the wall.
      const hArc = Math.PI * 1.39;
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0085, 10, 28, hArc), new THREE.MeshStandardMaterial({ color: d.body, roughness: 0.82 }));
      h.rotation.order = "YZX";
      h.rotation.z = -hArc / 2;
      h.rotation.y = -Math.PI / 2;
      h.position.set(xm, y + 0.068, z + 0.052);
      group.add(h);
    };
    // Clean Sheet mugs all stand directly on the shelf (none stacked): one evenly spaced row of five
    // along the top shelf, clear of both end posts. (The empty 1970 gloves spot that used to split the
    // row now sits on the bottom shelf of the Retro bay.)
    // Each mug spans 0.063 m behind its centre and 0.110 m ahead of it (the handle).
    const mugBack = 0.063;
    const mugFront = 0.110;
    {
      const n = 5;
      const from = sz0 + 0.03;
      const to = sz1 - 0.03;
      const gap = (to - from - n * (mugBack + mugFront)) / (n + 1);
      for (let i = 0; i < n; i++) {
        const z = from + gap + mugBack + i * (mugBack + mugFront + gap);
        mug(mugDefs[i % 2], z, mugShelfTopY + mugLift);
      }
    }
    const mugLab = track(placardTexture("CLEAN SHEET MUGS", "Matte ceramic \u00b7 0 GA"));
    const ml = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.087), flat(mugLab));
    ml.rotation.y = -Math.PI / 2;
    ml.rotation.x = -0.0;
    ml.position.set(xFront - 0.002, topY - 0.0, zc);
    void ml;
    const mugDesc = "Matte cream and terracotta ceramic coffee mugs lettered CLEAN SHEET and 0 GA \u2014 a keeper's morning cup.";
    itemHit("Clean Sheet Mugs", mugDesc, xFront - 0.05, L, topY, topY + 0.25, sz0, sz1);

    // Nine Women's World Cup official match balls (one per tournament, 1991-2023), high-res textured, on walnut ring stands.
    // Split across the unit's two lower shelves: five (1991-2011) on the middle shelf and four (2015-2023) on the bottom
    // shelf (plinth top, y = 0.10), all a bit larger (~1.25x) so they fill the shelves.
    const ballN = WWC_BALLS.length;
    const BS = 1.25; // ball / stand / card scale
    const br = 0.068 * BS;
    const cardTilt = 0.32;
    const cardHH = 0.028 * 1.15;
    const cardW = 0.15 * 1.15;
    const cardBottomX = xFront + 0.016 + 0.005; // just behind the walnut card rail (rail ends at xFront + 0.016)
    const ballRows: { shelfTop: number; idx: number[] }[] = [
      { shelfTop: midY, idx: [0, 1, 2, 3, 4] },
      { shelfTop: 0.1, idx: [5, 6, 7, 8] },
    ];
    const ballZ0 = sz0 + 0.03 + 0.12;
    const ballZ1 = sz1 - 0.03 - 0.12;
    for (const row of ballRows) {
      const n = row.idx.length;
      // Centre each row's balls evenly; rows with fewer balls use the same pitch as the five-ball row, centred.
      const pitch = (ballZ1 - ballZ0) / 4;
      const zStart = (ballZ0 + ballZ1) / 2 - (pitch * (n - 1)) / 2;
      row.idx.forEach((bi, i) => {
        const bd = WWC_BALLS[bi];
        const z = zStart + pitch * i;
        const sy = row.shelfTop;
        // Carved walnut ring stand: round foot and a cupped ring.
        P.add(new THREE.CylinderGeometry(0.046 * BS, 0.052 * BS, 0.012 * BS, 20), C.walnut, xm, sy + 0.006 * BS, z);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032 * BS, 0.008 * BS, 10, 24), new THREE.MeshStandardMaterial({ color: C.walnut, roughness: 0.55 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(xm, sy + 0.02 * BS, z);
        group.add(ring);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(br, 64, 40), wwcBallMaterial(bd));
        ball.position.set(xm, sy + 0.026 * BS + br * 0.86, z);
        // The texture's signature face (u = 0) lies on +z; turn it to face the shop (-x).
        ball.rotation.set(0.18, -Math.PI / 2 + bd.face + (bi % 2 ? 0.12 : -0.08), 0);
        ball.name = "wwc-ball-" + bd.year;
        group.add(ball);
        // Cream shelf card in front of each ball: year and ball name.
        const card = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardHH * 2), new THREE.MeshStandardMaterial({ map: track(wwcBallLabelTexture(bd)), roughness: 0.85 }));
        card.rotation.order = "ZYX";
        card.rotation.set(0, -Math.PI / 2, -cardTilt);
        card.position.set(cardBottomX + cardHH * Math.sin(cardTilt), sy + 0.0015 + cardHH * Math.cos(cardTilt), z);
        card.name = "wwc-ball-card-" + bd.year;
        group.add(card);
        P.box(C.walnut, xFront + 0.004, sy, z - (cardW / 2 + 0.005), 0.012, 0.012, cardW + 0.01);
      });
    }
    void ballN;
    itemHit(
      "Women's World Cup Match Balls",
      "Desk-size replica official FIFA Women's World Cup match balls, one for each tournament from 1991 to 2023: Etrusco Unico, Questra, Icon, Fevernova, Teamgeist, Speedcell, Conext 15 Final Vancouver, Tricolore 19 and Final Oceaunz, each on a carved walnut ring stand with its own shelf card, arranged across the two lower shelves.",
      xFront - 0.05, L, 0.1, topY - 0.03, sz0, sz1,
    );
  }

  // ===== Country pennants: sideways felt baseball-style pennants along the upper interior walls =====
  {
    const pw = 0.62;
    const ph = 0.25;
    const pennantMats = new Map<string, THREE.MeshBasicMaterial>();
    const matFor = (c: string) => {
      let m = pennantMats.get(c);
      if (!m) {
        m = new THREE.MeshBasicMaterial({ map: track(countryPennantTexture(c)), side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 });
        pennantMats.set(c, m);
      }
      return m;
    };
    const geo = sidePennantGeometry(pw, ph);
    const tackMat = new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.35, metalness: 0.6 });
    // Wall runs. Each: point at start, unit direction along wall, inward normal, length.
    type Run = { sx: number; sz: number; dx: number; dz: number; nx: number; nz: number; len: number; end?: boolean; back?: boolean };
    const ex0 = xEnd(0);
    const ex1 = xEnd(IN_D);
    const eLen = Math.hypot(ex1 - ex0, IN_D);
    const eDx = (ex1 - ex0) / eLen;
    const eDz = IN_D / eLen;
    let eNx = eDz;
    let eNz = -eDx;
    if (eNx < 0) {
      eNx = -eNx;
      eNz = -eNz;
    }
    const runs: Run[] = [
      meetsFront
        ? { sx: END_FACE_X, sz: 0.0, dx: 0, dz: 1, nx: 1, nz: 0, len: IN_D, end: true } // entrance-end wall, square to the back wall
        : { sx: ex0, sz: 0.0, dx: eDx, dz: eDz, nx: eNx, nz: eNz, len: eLen, end: true }, // entrance-end wall
      { sx: 0.0, sz: 0.0, dx: 1, dz: 0, nx: 0, nz: 1, len: L, back: true }, // back wall
      { sx: L, sz: 0.0, dx: 0, dz: 1, nx: -1, nz: 0, len: IN_D }, // far side wall
      { sx: 0.0, sz: IN_D, dx: 1, dz: 0, nx: 0, nz: -1, len: L }, // facade inner face
    ];
    const off = 0.012;
    let idx = 0;
    const put = (r: Run, u: number, w: number, h: number, y: number) => {
      const country = COUNTRY_PENNANTS[idx % COUNTRY_PENNANTS.length];
      idx++;
      const ry = Math.atan2(r.nx, r.nz);
      const m = new THREE.Mesh(w === pw && h === ph ? geo : sidePennantGeometry(w, h), matFor(country));
      m.position.set(r.sx + r.dx * u + r.nx * off, y, r.sz + r.dz * u + r.nz * off);
      m.rotation.y = ry;
      group.add(m);
      // Tiny brass tacks pinning the hoist corners flat to the wall.
      const tackR = 0.008 * Math.max(1, h / ph);
      const tackInset = 0.022 * (h / ph);
      for (const sy of [-1, 1]) {
        const t = new THREE.Mesh(new THREE.SphereGeometry(tackR, 8, 6), tackMat);
        // Hoist is on the mesh's local -x, which maps to world (-nz, nx) for rotation.y = atan2(nx, nz).
        const hx = -r.nz; // local -x (toward the hoist)
        const hz = r.nx;
        const cxp = r.sx + r.dx * u + r.nx * (off + 0.004);
        const czp = r.sz + r.dz * u + r.nz * (off + 0.004);
        t.position.set(cxp + hx * (w / 2 - tackInset), y + sy * (h / 2 - tackInset), czp + hz * (w / 2 - tackInset));
        group.add(t);
      }
    };
    // Evenly spaced centres for n pennants of width w across a run, keeping side margins.
    const spread = (len: number, n: number, w: number, margin: number) => {
      const usable = len - margin * 2;
      const step = n > 1 ? (usable - w) / (n - 1) : 0;
      return Array.from({ length: n }, (_, i) => (n > 1 ? margin + w / 2 + step * i : len / 2));
    };
    // Every pennant in the shop uses the size of the back-wall (above the bookcase / keeper gloves) pennants: 1.7x.
    // 1.55x pennants (Billy t1009u, Option 3B) so the high rows clear the 6 cm four-wall crown.
    const PSCALE = 1.55;
    const UW = pw * PSCALE;
    const UH = ph * PSCALE;
    // Back-wall zig-zag moved 25 mm up the wall (high tops 2.895 m, 25 mm under the 2.92 m ceiling).
    const PENNANT_UP = 0.025;
    let yHigh = 2.6575 + PENNANT_UP;
    const yLow = 2.2225 + PENNANT_UP;
    // Lower only the high zig-zag rows by 3.2 cm so they clear the 6 cm four-wall crown.
    yHigh -= 0.032;
    // Single-row walls line up with the back wall's high row, but never rise into the 2.86 m facade crown strip.
    const yRow = Math.min(yHigh, 2.845 - UH / 2);
    for (const r of runs) {
      if (r.end) {
        // Entrance-end wall above the retro jersey frames (header removed): two pennants spread across the wall.
        for (const u of spread(r.len, 2, UW, 0.3)) put(r, u, UW, UH, yHigh);
        continue;
      }
      if (r.back) {
        // Back wall above the bookcase (cornice top 1.95 m, ceiling 2.92 m): 11 pennants at 1.7x in an
        // up/down zig-zag, alternating high and low so each low pennant sits under the gap between two high ones.
        spread(r.len, 11, UW, 0.22).forEach((u, i) => put(r, u, UW, UH, i % 2 === 0 ? yHigh : yLow));
        continue;
      }
      if (r.nz === -1) {
        // Facade inner face: one row above the window/door heads (2.34 m), just under the crown strip.
        for (const u of spread(r.len, 5, UW, 0.26)) put(r, u, UW, UH, yRow);
        continue;
      }
      // Far side wall above the tee rail: 4 pennants in the same up/down zig-zag as the back wall
      // (high tops 2.895 m, low bottoms 2.035 m, just above the tee-rail hooks at ~2.02 m).
      spread(r.len, 4, UW, 0.22).forEach((u, i) => put(r, u, UW, UH, i % 2 === 0 ? yHigh : yLow));
    }
    itemHit(
      "Country Pennants",
      "Classic sideways felt sports pennants in national-team colours, each with its country's flag and name, mounted in an up-and-down zig-zag above the back-wall bookcase and along the top of the other Museum Shop walls.",
      0, L, 1.99, 2.9, 0, 0.12,
    );
    itemHits[itemHits.length - 1].userData.shopItem.wide = true;
  }

  // ---- Signs ----
  const signTex = signTexture();
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signW = Math.min(L - 0.5, 2.9);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW / 8), signMat);
  sign.position.set(L / 2, (FASCIA_Y0 + FASCIA_Y1) / 2, DEPTH + 0.004);
  group.add(sign);
  const openTex = openTexture();
  const openSign = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.14), new THREE.MeshBasicMaterial({ map: openTex }));
  openSign.position.set(WIN1 - 0.32, WIN_TOP - 0.36, fz + T / 2 - 0.03);
  group.add(openSign);
  // Hanging cords for the OPEN sign.
  P.box(C.brass, WIN1 - 0.44, WIN_TOP - 0.29, fz + T / 2 - 0.032, 0.004, 0.29, 0.004);
  P.box(C.brass, WIN1 - 0.204, WIN_TOP - 0.29, fz + T / 2 - 0.032, 0.004, 0.29, 0.004);
  void ensureBarlow().then(() => {
    for (const t of [signTex, openTex, ...redraws]) (t.userData as { redraw?: () => void }).redraw?.();
  });


  group.add(P.build(solid));

  // Gift Shop ceiling: Billy t1009u approved Option 3B. The starting hall / lobby smoked-walnut wide-plank
  // ceiling (hallCeiling.ts) continues into the shop, with its plank lines and scale aligned to the hall ceiling
  // outside the shop glass, a matched 6 cm walnut crown on all four walls with mitered corners, and three
  // recessed downlights with dark rims. The high pennant rows are lowered 3.2 cm and scaled 1.55x so they
  // clear the crown.
  {
      const detail = shell.getObjectByName("gift-shop-ceiling");
      if (detail) detail.visible = false;
      const root = new THREE.Group();
      root.name = "gift-shop-ceiling-wood";
      shell.add(root);
      const M = (color: number) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      const ivory = M(0xf7f1e5);
      const walnutDark = M(C.walnutDark);
      const lens = M(0xffe6bd);
      const x0 = meetsFront ? END_FACE_X + 0.001 : 0.005;
      const x1 = L - 0.005;
      const z0 = 0.005;
      const z1 = fz - 0.006;
      const add = (m: THREE.Mesh) => { m.raycast = () => {}; root.add(m); return m; };
      const downlight = (x: number, z: number, faceY: number, r: number, rim: THREE.Material) => {
        const a = new THREE.Mesh(new THREE.CircleGeometry(r, 28), rim); a.rotation.x = Math.PI / 2; a.position.set(x, faceY - 0.0015, z); add(a);
        const b = new THREE.Mesh(new THREE.CircleGeometry(r * 0.68, 28), lens); b.rotation.x = Math.PI / 2; b.position.set(x, faceY - 0.003, z); add(b);
      };
      ceil.material = ivory;

      const crownStrip = (wall: "back" | "front" | "left" | "right", y0: number, y1: number, d: number, mat: THREE.Material) => {
        let pts: [number, number][];
        if (wall === "back") pts = [[x0, z0], [x1, z0], [x1 - d, z0 + d], [x0 + d, z0 + d]];
        else if (wall === "front") pts = [[x0, z1], [x1, z1], [x1 - d, z1 - d], [x0 + d, z1 - d]];
        else if (wall === "left") pts = [[x0, z0], [x0, z1], [x0 + d, z1 - d], [x0 + d, z0 + d]];
        else pts = [[x1, z0], [x1, z1], [x1 - d, z1 - d], [x1 - d, z0 + d]];
        const pos: number[] = [];
        const quad = (a: number[], b: number[], c: number[], e: number[]) => { pos.push(...a, ...b, ...c, ...a, ...c, ...e); };
        for (let k = 0; k < 4; k++) {
          const p = pts[k], q = pts[(k + 1) % 4];
          quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]);
        }
        quad([pts[0][0], y0, pts[0][1]], [pts[1][0], y0, pts[1][1]], [pts[2][0], y0, pts[2][1]], [pts[3][0], y0, pts[3][1]]);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat);
        m.name = "gift-shop-crown-" + wall;
        add(m);
      };

      const coverFrontCrown = () => {
        // Hide the lone original front-wall walnut crown by pushing its vertices back to the liner plane
        // and recolouring them as interior plaster. Avoids a proud cover block and its bottom seam.
        const plaster = new THREE.Color(0xf4ecdf);
        group.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          const pos = mesh.geometry.getAttribute("position");
          const col = mesh.geometry.getAttribute("color");
          if (!pos || !col) return;
          let changed = false;
          for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i), z = pos.getZ(i);
            if (y < IN_H - 0.065 || y > IN_H + 0.006) continue;
            if (z < fz - 0.016 || z > fz + 0.003) continue;
            const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
            // walnutDark 0x33231a in linear or sRGB; accept dark brown vertices only.
            if (r > 0.25 || g > 0.18 || b > 0.14) continue;
            if (z < fz - 0.0055) pos.setZ(i, fz - 0.006);
            col.setXYZ(i, plaster.r, plaster.g, plaster.b);
            changed = true;
          }
          if (changed) { pos.needsUpdate = true; col.needsUpdate = true; }
        });
      };

      const crown6 = () => {
        coverFrontCrown();
        const CH = 0.06, d = 0.018;
        for (const w of ["back", "front", "left", "right"] as const) crownStrip(w, IN_H - CH, IN_H + 0.001, d, walnutDark);
      };
      crown6();
      const o = [x0, x1, z0, z1];
        // 3B: the starting hall / lobby smoked-walnut wide-plank ceiling texture (hallCeiling.ts),
        // with UVs continued from the hall ceiling outside the shop glass so plank lines and scale carry through.
        const N = 1024;
        const canvas = document.createElement("canvas");
        canvas.width = N; canvas.height = N;
        const g = canvas.getContext("2d")!;
        let seed = 4177;
        const rnd = () => {
          seed = (seed + 0x6d2b79f5) >>> 0;
          let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
          return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
        };
        const planks = 16, ph = N / planks;
        const base = [116, 80, 52];
        for (let i = 0; i < planks; i++) {
          const tone = 0.9 + rnd() * 0.2;
          const warm = (rnd() - 0.5) * 8;
          g.fillStyle = "rgb(" + Math.round(base[0] * tone + warm) + ", " + Math.round(base[1] * tone + warm * 0.5) + ", " + Math.round(base[2] * tone) + ")";
          g.fillRect(0, i * ph, N, ph + 1);
          for (let k = 0; k < 46; k++) {
            const y = i * ph + 2 + rnd() * (ph - 4);
            const dark = rnd() < 0.62;
            g.strokeStyle = dark ? "rgba(62, 40, 24, " + (0.08 + rnd() * 0.16) + ")" : "rgba(168, 124, 84, " + (0.06 + rnd() * 0.12) + ")";
            g.lineWidth = 0.6 + rnd() * 1.4;
            const amp = 0.6 + rnd() * 1.8;
            const freq = 1 + Math.floor(rnd() * 3);
            const phase = rnd() * Math.PI * 2;
            g.beginPath();
            for (let x = 0; x <= N; x += 8) {
              const yy = y + Math.sin((x / N) * Math.PI * 2 * freq + phase) * amp;
              if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
            }
            g.stroke();
          }
          g.fillStyle = "rgba(48, 30, 18, 0.55)";
          g.fillRect(0, i * ph, N, 1.6);
          if (rnd() < 0.55) {
            const bx = rnd() * N;
            g.fillStyle = "rgba(48, 30, 18, 0.4)";
            g.fillRect(bx, i * ph, 1.6, ph);
          }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 8;
        const geo = new THREE.PlaneGeometry(o[1] - o[0], o[3] - o[2]);
        const pos = geo.getAttribute("position");
        const uv = geo.getAttribute("uv");
        const cx = (o[0] + o[1]) / 2, cz = (o[2] + o[3]) / 2;
        for (let i = 0; i < pos.count; i++) {
          const lx = cx + pos.getX(i), lz = cz + pos.getY(i); // plane local +y -> shop +z after rotation.x = PI/2
          uv.setXY(i, -0.013885 * lx - 0.312086 * lz + 2.72782, 0.221293 * lx - 0.012204 * lz - 1.79629);
        }
        uv.needsUpdate = true;
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
        m.rotation.x = Math.PI / 2;
        m.position.set(cx, IN_H - 0.002, cz);
        m.name = "gift-shop-wood-plank-ceiling";
        add(m);
      const faceY = IN_H - 0.002;
      const mz = (z0 + z1) / 2;
      const rim = M(0x2e2016);
      for (const fx of [0.2, 0.5, 0.8]) downlight(x0 + (x1 - x0) * fx, mz, faceY, 0.075, rim);
  }

  // Invisible click target over the shop front.
  const hitMesh = new THREE.Mesh(new THREE.BoxGeometry(L, 2.6, 0.2), new THREE.MeshBasicMaterial({ visible: false }));
  hitMesh.position.set(L / 2, 1.3, DEPTH - 0.05);
  hitMesh.userData.giftShop = true;
  group.add(hitMesh);

  group.updateMatrixWorld(true);
  const frontV = new THREE.Vector3((DOOR0 + DOOR1) / 2, 0, DEPTH + 0.8).applyMatrix4(group.matrixWorld);
  // hall.ts hitObstacle: local x = dx*cos(yaw) - dz*sin(yaw) must run along the facade (rx, rz).
  const yaw = Math.atan2(-rz, rx);
  const ox = group.position.x;
  const oz = group.position.z;
  const toWorld = (lx: number, lz: number) => ({ x: ox + rx * lx + n.x * lz, z: oz + rz * lx + n.z * lz });
  const box = (x0: number, x1: number, z0: number, z1: number) => {
    const c = toWorld((x0 + x1) / 2, (z0 + z1) / 2);
    return { x: c.x, z: c.z, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, yaw };
  };
  const obstacles = [
    ...obstaclesLocal.map(([x0, x1, z0, z1]) => box(x0, x1, z0, z1)),
    box(DOOR1 - 0.04, DOOR1 + 0.08, IN_D - (DOOR1 - DOOR0) - 0.02, IN_D), // open door leaf
  ];
  const R = 0.32;
  const DOOR_IN0 = DOOR0 + 0.22;
  const DOOR_IN1 = DOOR1 - 0.22;
  const walkable = (x: number, z: number) => {
    const dx = x - ox;
    const dz = z - oz;
    const lx = dx * rx + dz * rz;
    const lz = dx * n.x + dz * n.z;
    // Room floor, kept a body-width off every wall.
    if (lx > R && lx < L - R && lz > R && lz < IN_D - R) return true;
    // The doorway, joining the room to the lobby walkway.
    return lx > DOOR_IN0 && lx < DOOR_IN1 && lz > IN_D - R - 0.12 && lz < DEPTH + 1.2;
  };
  const spotWorld = (p?: [number, number, number]) => {
    const w = p ? toWorld(p[0], p[2]) : { x: 0, z: 0 };
    return { x: w.x, y: p ? p[1] : 1.6, z: w.z };
  };
  const toLocalXZ = (x: number, z: number) => {
    const dx = x - ox;
    const dz = z - oz;
    return { x: dx * rx + dz * rz, z: dx * n.x + dz * n.z };
  };
  const focusSpace: ShopFocusSpace = {
    group,
    L,
    inD: IN_D,
    endX: meetsFront ? END_FACE_X : 0,
    ceiling: IN_H,
    toLocal: toLocalXZ,
    toWorld,
    solids: [
      { x0: bayEdges[0] - 0.02, x1: bayEdges[4] + 0.02, z0: 0, z1: SH_D + 0.06, top: 1.95 },
      { x0: L - 0.34, x1: L, z0: TEE_Z0 - 0.12, z1: TEE_Z1 + 0.08, top: 2.22 },
      { x0: L - 0.4, x1: L, z0: 0.4, z1: TEE_Z1 + 0.04, top: 1.18 },
      { x0: DOOR1 - 0.04, x1: DOOR1 + 0.08, z0: IN_D - (DOOR1 - DOOR0) - 0.02, z1: IN_D, top: 2.3 },
    ],
  };
  return {
    group,
    hitMesh,
    itemHits,
    focusSpace,
    /** World positions of the shop's books (for the walk-up "press Enter" prompts). */
    bookSpots: { college: spotWorld(bookSpotsLocal.college), gkhof: spotWorld(bookSpotsLocal.gkhof) },
    obstacles,
    walkable,
    front: { x: frontV.x, z: frontV.z },
  };

}

// ---- Toast when the shop is clicked ----
const TOAST_CSS = [
  ".shop-toast{position:absolute;left:50%;bottom:clamp(90px,16vh,150px);transform:translate(-50%,12px);opacity:0;pointer-events:none;z-index:30;",
  "background:#2a1e16;color:#f4ead8;border:1px solid #b8914a;padding:12px 20px 10px;max-width:min(86vw,460px);text-align:center;",
  "box-shadow:0 10px 28px rgba(0,0,0,.28);transition:opacity .25s ease,transform .25s ease}",
  ".shop-toast.is-on{opacity:1;transform:translate(-50%,0)}",
  ".shop-toast b{display:block;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:24px;letter-spacing:.12em;text-transform:uppercase;color:#ead3a0;line-height:1.05}",
  ".shop-toast span{display:block;font:500 13px/1.4 Montserrat,sans-serif;margin-top:3px}",
].join("");

let toastTimer = 0;
export function showGiftShopToast(host: HTMLElement, item?: { title: string; text: string }): void {
  if (!document.getElementById("shop-toast-css")) {
    const st = document.createElement("style");
    st.id = "shop-toast-css";
    st.textContent = TOAST_CSS;
    document.head.appendChild(st);
  }
  let el = host.querySelector<HTMLElement>(".shop-toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "shop-toast";
    el.setAttribute("role", "status");
    host.append(el);
  }
  const title = item?.title ?? "Museum Shop";
  const text = item?.text ?? "Inductee card packs, framed prints, keeper gloves, jerseys, books and more \u2014 step inside and browse!";
  el.replaceChildren();
  const b = document.createElement("b");
  b.textContent = title;
  const sp = document.createElement("span");
  sp.textContent = text;
  el.append(b, sp);
  const node = el;
  requestAnimationFrame(() => node.classList.add("is-on"));
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove("is-on"), 2800);
}

const TEE_MODAL_CSS = [
  ".hof-tee-modal{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(28,20,14,0.62);opacity:0;transition:opacity .18s ease;padding:18px;box-sizing:border-box}",
  ".hof-tee-modal.is-on{opacity:1}",
  ".hof-tee-card{position:relative;display:flex;gap:26px;align-items:stretch;max-width:min(1040px,96vw);max-height:92vh;background:#f6efe1;border:1px solid #b8914a;box-shadow:0 18px 60px rgba(0,0,0,.45),inset 0 0 0 6px #fbf7ee,inset 0 0 0 7px #d8c39a;padding:26px 28px;box-sizing:border-box;color:#33231a}",
  ".hof-tee-art{flex:0 1 auto;display:flex;align-items:center;justify-content:center;min-width:0}",
  ".hof-tee-art canvas{display:block;max-height:calc(92vh - 56px);max-width:min(52vw,520px);height:auto;width:auto;filter:drop-shadow(0 8px 14px rgba(40,28,18,.28))}",
  ".hof-tee-info{flex:1 1 260px;min-width:220px;display:flex;flex-direction:column;justify-content:center;gap:12px;padding-right:8px}",
  ".hof-tee-kicker{font:600 13px/1 \"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;letter-spacing:3px;color:#9a7536;text-transform:uppercase}",
  ".hof-tee-title{font:600 30px/1.15 Georgia,\"Times New Roman\",serif;color:#33231a;margin:0}",
  ".hof-tee-text{font:400 16px/1.5 Georgia,\"Times New Roman\",serif;color:#4a3a2c;margin:0}",
  ".hof-tee-rule{height:1px;background:#c9ad78;width:64px}",
  ".hof-tee-close{position:absolute;top:10px;right:12px;width:34px;height:34px;border:1px solid #b8914a;background:#fbf7ee;color:#33231a;font:600 18px/1 Georgia,serif;cursor:pointer;border-radius:2px}",
  ".hof-tee-close:hover{background:#efe3cc}",
  "@media (max-width:760px){.hof-tee-card{flex-direction:column;overflow:auto;gap:14px;padding:22px 18px}.hof-tee-art canvas{max-width:86vw;max-height:60vh}.hof-tee-info{min-width:0}}",
].join("\n");

let teeModal: HTMLElement | null = null;
function closeHofTeePreview() {
  if (!teeModal) return;
  const m = teeModal;
  teeModal = null;
  m.classList.remove("is-on");
  window.setTimeout(() => m.remove(), 200);
  window.removeEventListener("keydown", teeEsc, true);
}
function teeEsc(e: KeyboardEvent) {
  if (e.key === "Escape") {
    e.stopPropagation();
    closeHofTeePreview();
  }
}

/** Draw the shirt silhouette with its printed front onto a transparent canvas. */
function renderHofTeePreview(id: HofTeeId): HTMLCanvasElement {
  const S = 3;
  const W = Math.ceil(TEE_W * 1000 * S);
  const H = Math.ceil(TEE_H * 1000 * S);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const px = (x: number) => ((x - TEE_X0) / TEE_W) * W;
  const py = (y: number) => H - ((y - TEE_Y0) / TEE_H) * H;
  const path = () => {
    const pts = teeShape().getPoints(48);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(px(p.x), py(p.y)) : g.moveTo(px(p.x), py(p.y))));
    g.closePath();
  };
  const cloth = "#" + HOF_TEES[id].cloth.toString(16).padStart(6, "0");
  path();
  g.fillStyle = cloth;
  g.fill();
  const tex = hofTeeTexture(id, 4);
  const img = tex.image as HTMLCanvasElement;
  const paint = () => {
    g.save();
    path();
    g.clip();
    g.drawImage(img, 0, 0, W, H);
    g.restore();
    // Soft edge shading and a fine seam outline.
    g.save();
    path();
    g.clip();
    const sh = g.createLinearGradient(0, 0, W, 0);
    sh.addColorStop(0, "rgba(0,0,0,0.10)");
    sh.addColorStop(0.12, "rgba(0,0,0,0)");
    sh.addColorStop(0.88, "rgba(0,0,0,0)");
    sh.addColorStop(1, "rgba(0,0,0,0.10)");
    g.fillStyle = sh;
    g.fillRect(0, 0, W, H);
    g.restore();
    path();
    g.lineWidth = 2 * S * 0.6;
    g.strokeStyle = "rgba(30,22,16,0.35)";
    g.stroke();
  };
  paint();
  // Artwork may still be loading: repaint when it arrives.
  const waiter = window.setInterval(() => {
    if (!cv.isConnected && cv.dataset.done) return;
    paint();
  }, 250);
  window.setTimeout(() => window.clearInterval(waiter), 6000);
  tex.dispose();
  return cv;
}

/** Warm museum-style modal showing one Hall of Fame graphic tee at full resolution. */
export function showHofTeePreview(host: HTMLElement, id: HofTeeId): void {
  closeHofTeePreview();
  if (!document.getElementById("hof-tee-css")) {
    const st = document.createElement("style");
    st.id = "hof-tee-css";
    st.textContent = TEE_MODAL_CSS;
    document.head.appendChild(st);
  }
  const info = HOF_TEES[id];
  const m = document.createElement("div");
  m.className = "hof-tee-modal";
  m.setAttribute("role", "dialog");
  m.setAttribute("aria-modal", "true");
  m.setAttribute("aria-label", info.title);
  const card = document.createElement("div");
  card.className = "hof-tee-card";
  const art = document.createElement("div");
  art.className = "hof-tee-art";
  art.append(renderHofTeePreview(id));
  const inf = document.createElement("div");
  inf.className = "hof-tee-info";
  const k = document.createElement("div");
  k.className = "hof-tee-kicker";
  k.textContent = id === "crest" ? "Museum Gift Shop \u00b7 Everybody Soccer Tee" : "Museum Gift Shop \u00b7 Hall of Fame Graphic Tee";
  const h = document.createElement("h2");
  h.className = "hof-tee-title";
  h.textContent = info.title;
  const rule = document.createElement("div");
  rule.className = "hof-tee-rule";
  const t = document.createElement("p");
  t.className = "hof-tee-text";
  t.textContent = info.text;
  inf.append(k, h, rule, t);
  const close = document.createElement("button");
  close.className = "hof-tee-close";
  close.type = "button";
  close.setAttribute("aria-label", "Close");
  close.textContent = "\u00d7";
  close.addEventListener("click", closeHofTeePreview);
  card.append(art, inf, close);
  m.append(card);
  m.addEventListener("pointerdown", (e) => e.stopPropagation());
  m.addEventListener("click", (e) => {
    e.stopPropagation();
    if (e.target === m) closeHofTeePreview();
  });
  host.append(m);
  teeModal = m;
  window.addEventListener("keydown", teeEsc, true);
  requestAnimationFrame(() => m.classList.add("is-on"));
  close.focus();
}
