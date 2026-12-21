import * as THREE from "three";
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

export interface GiftShop {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  /** Invisible click targets on individual displays, each with userData.shopItem. */
  itemHits: THREE.Mesh[];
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
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  draw(g);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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

function glowTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, "rgba(255,226,170,0.55)");
    grd.addColorStop(1, "rgba(255,226,170,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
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

function addTote(P: Parts, print: number, x: number, yTop: number, z: number): void {
  const w = 0.3;
  const h = 0.34;
  P.add(new THREE.TorusGeometry(0.06, 0.006, 5, 12, Math.PI), C.canvas, x, yTop - 0.02, z + 0.02);
  P.add(new THREE.BoxGeometry(w, h, 0.025), C.canvas, x, yTop - 0.02 - h / 2, z + 0.02);
  // Simple printed glove + band.
  P.add(new THREE.BoxGeometry(0.09, 0.11, 0.003), print, x, yTop - 0.02 - h * 0.48, z + 0.034);
  P.add(new THREE.BoxGeometry(w * 0.8, 0.014, 0.003), print, x, yTop - 0.02 - h * 0.8, z + 0.034);
  // Wooden peg.
  P.add(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8), C.oak, x, yTop + 0.04, z + 0.035, Math.PI / 2, 0, 0);
}


// ---------------------------------------------------------------------------
// Museum Shop merchandise: real Everybody Soccer / GKHOF items only.
// ---------------------------------------------------------------------------

const CARD_ASPECT = 700 / 954;
const texLoader = new THREE.TextureLoader();
function cardTexture(year: number, back = false): THREE.Texture {
  const num = String(year - 1989).padStart(2, "0");
  const t = texLoader.load(import.meta.env.BASE_URL + "cards/ES-HOF-" + num + (back ? "b" : "") + ".jpg");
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

/** Top view of a neatly folded tee: fabric weave, folded collar at the back, sleeves folded in, chest print on the cloth. */
function foldedTopTexture(kind: TeeKind): THREE.CanvasTexture {
  const W = 680;
  const H = 520; // 0.34 m x 0.26 m
  return canvasTex(W, H, (g) => {
    const base = kind === "crest" ? "#35447a" : kind === "cleansheet" ? "#2f3e5c" : kind === "stoptheshot" ? "#8f9c7a" : "#2a1e16";
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    let seed = 5 + kind.length * 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < (kind === "crest" ? 7000 : 3800); i++) {
      const light = rnd() < 0.5;
      const a = (kind === "crest" ? 0.14 : 0.06) + rnd() * (kind === "crest" ? 0.22 : 0.09);
      g.fillStyle = light ? "rgba(170,180,210," + a.toFixed(2) + ")" : "rgba(20,24,48," + a.toFixed(2) + ")";
      g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2.2, 1 + rnd() * 1.6);
    }
    const shade = g.createLinearGradient(0, 0, W, 0);
    shade.addColorStop(0, "rgba(0,0,0,0.14)");
    shade.addColorStop(0.08, "rgba(0,0,0,0)");
    shade.addColorStop(0.92, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.14)");
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(0,0,0,0.13)";
    g.lineWidth = 2;
    for (const x of [W * 0.2, W * 0.8]) {
      g.beginPath();
      g.moveTo(x, H * 0.2);
      g.lineTo(x, H * 0.97);
      g.stroke();
    }
    g.strokeStyle = "rgba(255,255,255,0.07)";
    for (const x of [W * 0.2 + 3, W * 0.8 + 3]) {
      g.beginPath();
      g.moveTo(x, H * 0.2);
      g.lineTo(x, H * 0.97);
      g.stroke();
    }
    const collar = kind === "crest" ? "#2c3968" : kind === "cleansheet" ? "#283554" : kind === "stoptheshot" ? "#7f8c6b" : "#1d1510";
    g.fillStyle = "rgba(0,0,0,0.10)";
    g.fillRect(0, H * 0.2, W, 3);
    g.strokeStyle = collar;
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(W * 0.37, H * 0.07);
    g.quadraticCurveTo(W * 0.5, H * 0.2, W * 0.63, H * 0.07);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.16)";
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const x = W * (0.38 + 0.24 * t);
      const y = H * 0.07 + Math.sin(Math.PI * t) * H * 0.062;
      g.beginPath();
      g.moveTo(x, y - 7);
      g.lineTo(x, y + 7);
      g.stroke();
    }
    // Chest print drawn directly onto the folded fabric (no patch rectangle).
    g.save();
    g.translate(W / 2, 0);
    let cx = 0;
    const CW = W;
    const CH = H;
    const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
    if (kind === "crest") {
      g.scale(0.92, 0.92);
          // Pocket spot: wearer's left chest = viewer's right side of the folded top.
          cx = CW * 0.16;
          const cy = CH * 0.42;
          const sw = CW * 0.088;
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
    } else {
      const ink = "#f1e6cc";
      const accent = "#c9a45a";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const lines = kind === "cleansheet" ? ["CLEAN", "SHEET"] : kind === "stoptheshot" ? ["STOP THE", "SHOT"] : ["GKHOF"];
      const top = H * 0.4;
      g.fillStyle = ink;
      lines.forEach((t, i) => {
        let size = kind === "gkhof" ? 96 : 78;
        g.font = "600 " + size + "px " + SIGN_FONT;
        ls.letterSpacing = "6px";
        while (g.measureText(t).width > W * 0.5 && size > 10) {
          size -= 2;
          g.font = "600 " + size + "px " + SIGN_FONT;
        }
        g.fillText(t, cx, top + i * 80);
        ls.letterSpacing = "0px";
      });
      const ry = top + lines.length * 80 - 28;
      g.strokeStyle = accent;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx - W * 0.15, ry);
      g.lineTo(cx + W * 0.15, ry);
      g.stroke();
      g.fillStyle = accent;
      g.font = "600 28px " + SIGN_FONT;
      ls.letterSpacing = "5px";
      g.fillText(kind === "gkhof" ? "HALL OF FAME" : "EVERYBODY SOCCER  \u00b7  GKHOF", cx, ry + 28);
      ls.letterSpacing = "0px";
    }
    g.restore();  });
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

function placardTexture(title: string, sub: string): THREE.CanvasTexture {
  return textTexture(
    384,
    128,
    "#f3ead8",
    [
      { text: title, size: 50, spacing: 2 },
      { text: sub, size: 30, color: "#7a5a32", font: SERIF },
    ],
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
  const px = (x: number) => ((x - DK_X0) / DK_W) * W;
  const py = (y: number) => H - ((y - DK_Y0) / DK_H) * H;
  return canvasTex(W, H, (g) => {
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
  });
}

/** Top of the Dick, Kerr Ladies cap: six wool panels in alternating black and white, seen from above. */
function dkCapTopTexture(): THREE.CanvasTexture {
  return canvasTex(512, 512, (g) => {
    const cx = 256;
    const cy = 256;
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3 - Math.PI / 2;
      const a1 = a0 + Math.PI / 3;
      g.fillStyle = i % 2 ? "#e8e2d4" : "#232120";
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, 260, a0, a1);
      g.closePath();
      g.fill();
      // Panel seam.
      g.strokeStyle = "rgba(120,100,70,0.45)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a0) * 260, cy + Math.sin(a0) * 260);
      g.stroke();
    }
    // Soft shading: lit from the upper left.
    const sh = g.createRadialGradient(cx - 70, cy - 80, 20, cx, cy, 260);
    sh.addColorStop(0, "rgba(255,250,235,0.16)");
    sh.addColorStop(0.6, "rgba(0,0,0,0)");
    sh.addColorStop(1, "rgba(0,0,0,0.28)");
    g.fillStyle = sh;
    g.fillRect(0, 0, 512, 512);
    // Wool tweed flecks.
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.10)";
      g.fillRect(rnd() * 512, rnd() * 512, 2, 2);
    }
    // Cloth-covered top button.
    g.fillStyle = "#2b2927";
    g.beginPath();
    g.arc(cx, cy, 16, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(200,180,140,0.5)";
    g.lineWidth = 2;
    g.stroke();
  });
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
  Russia: hstripes("#ffffff", "#0039a6", "#d52b1e"),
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

const COUNTRY_PENNANTS = ["England", "Italy", "Germany", "Sweden", "Denmark", "Brazil", "USA", "France", "Norway", "Netherlands", "China", "Canada", "Ireland", "Nigeria", "New Zealand", "Russia"];

/** Downward-pointing triangular pennant: cream header band with the country name, national flag below. */
function countryPennantTexture(country: string): THREE.CanvasTexture {
  const W = 360;
  const H = 440;
  return canvasTex(W, H, (g) => {
    g.save();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W, 0);
    g.lineTo(W / 2, H);
    g.closePath();
    g.clip();
    g.fillStyle = "#f3ead8";
    g.fillRect(0, 0, W, H);
    const band = 92;
    // Flag area (4:3-ish), filling the triangle below the band.
    const fw = W;
    const fh = fw * 0.75;
    (FLAG_DRAW[country] ?? hstripes("#cccccc"))(g, 0, band, fw, fh);
    // Felt / cloth weave.
    let seed = 17;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)";
      g.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
    // Soft edge shading.
    const eg = g.createLinearGradient(0, 0, W, 0);
    eg.addColorStop(0, "rgba(0,0,0,0.10)");
    eg.addColorStop(0.12, "rgba(0,0,0,0)");
    eg.addColorStop(0.88, "rgba(0,0,0,0)");
    eg.addColorStop(1, "rgba(0,0,0,0.10)");
    g.fillStyle = eg;
    g.fillRect(0, 0, W, H);
    // Header band with the country name.
    g.fillStyle = "#f3ead8";
    g.fillRect(0, 0, W, band);
    g.fillStyle = "#b8914a";
    g.fillRect(0, band - 5, W, 5);
    g.fillStyle = "#3a2a1e";
    g.fillRect(0, 0, W, 10);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
    ls.letterSpacing = "4px";
    let size = 58;
    g.font = "700 " + size + "px " + SIGN_FONT;
    const label = country.toUpperCase();
    while (g.measureText(label).width > W * 0.86 && size > 20) {
      size -= 2;
      g.font = "700 " + size + "px " + SIGN_FONT;
    }
    g.fillText(label, W / 2, band / 2 + 4);
    ls.letterSpacing = "0px";
    // Thin stitched trim following the slanted edges.
    g.strokeStyle = "rgba(243,234,216,0.9)";
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(W / 2, H);
    g.lineTo(W, 0);
    g.stroke();
    g.restore();
  });
}

/** Geometry of a downward triangle pennant (width w, height h), top edge on y = 0, hanging down. */
function downPennantGeometry(w: number, h: number): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, 0, -h, 0]);
  const uv = new Float32Array([0, 1, 1, 1, 0.5, 0]);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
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
    // End wall lying on the entrance-wall plane, running from the back wall to the facade.
    const zA = 0.0;
    const zB = IN_D;
    const xA = xEnd(zA);
    const xB = xEnd(zB);
    const len = Math.hypot(xB - xA, zB - zA);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(len, IN_H), inMat);
    side.position.set((xA + xB) / 2 + 0.006, IN_H / 2, (zA + zB) / 2);
    side.rotation.y = Math.atan2(-(zB - zA), xB - xA); // plane width runs along the end wall
    shell.add(side);
    // Close the wedge outside the building line behind the end wall (dark, never seen from inside).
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
  // Warm light strips along the interior ceiling.
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff1d2 });
  for (const lz of [0.35, IN_D / 2, IN_D - 0.3]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, 0.05), lightMat);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(L / 2, IN_H - 0.004, lz);
    shell.add(strip);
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
  // Side returns back to the hall wall, full height.
  for (const sx of meetsFront ? [L] : [-0.06, L]) P.box(C.plaster, sx, 0, 0, 0.06, H - 0.005, DEPTH - T);
  if (meetsFront) {
    // End wall slab: outer face on the entrance-wall plane (inside the building shell), full height.
    const zA = -0.02;
    const zB = DEPTH - T + 0.002;
    const xA = xEnd(zA);
    const xB = xEnd(zB);
    const len = Math.hypot(xB - xA, zB - zA) + 0.04;
    const ang = Math.atan2(-(zB - zA), xB - xA); // rotation about y mapping local +x to the wall direction
    const th = 0.08;
    // inward (into shop) local normal = front normal
    const dl = Math.hypot(xB - xA, zB - zA);
    let ix = -(zB - zA) / dl;
    let iz = (xB - xA) / dl;
    if (ix < 0) {
      ix = -ix;
      iz = -iz;
    }
    P.add(new THREE.BoxGeometry(len, H - 0.005, th), C.plaster, (xA + xB) / 2 + ix * (th / 2 + 0.004), (H - 0.005) / 2, (zA + zB) / 2 + iz * (th / 2 + 0.004), 0, ang, 0);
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
    m.userData.shopItem = { title, text };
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
  const bayEdges = [0.2, 1.78, 3.36, 4.94, L - 0.2];
  const bayMid = (i: number) => (bayEdges[i] + bayEdges[i + 1]) / 2;
  P.box(C.walnut, bayEdges[0], 0, 0.02, bayEdges[4] - bayEdges[0], 0.12, SH_D + 0.02); // plinth
  for (const y of shelfY) P.box(C.oakLight, bayEdges[0], y - 0.028, 0.02, bayEdges[4] - bayEdges[0], 0.028, SH_D);
  P.box(C.walnut, bayEdges[0], 1.9, 0.02, bayEdges[4] - bayEdges[0], 0.05, SH_D + 0.01); // top cornice
  for (const x of bayEdges) P.box(C.walnut, x - 0.022, 0, 0.02, 0.044, 1.95, SH_D + 0.005);
  // Bay header labels on the cornice.
  const bayTitles = ["BOOKS", "T-SHIRTS", "KEEPER GLOVES", "CLEAN SHEETS"];
  bayTitles.forEach((t, i) => {
    const tex = track(textTexture(512, 80, "#33231a", [{ text: t, size: 50, color: "#ead3a0", spacing: 4 }], "#b8914a"));
    const w = Math.min(1.3, bayEdges[i + 1] - bayEdges[i] - 0.2);
    panel(tex, w, w * (80 / 512), bayMid(i), 1.925, 0.02 + SH_D + 0.016);
  });
  obstaclesLocal.push([bayEdges[0] - 0.02, bayEdges[4] + 0.02, 0, SH_D + 0.06]);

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

  // ===== Bay 2: folded t-shirts =====
  {
    const m = bayMid(1);
    const tees: { kind: TeeKind; cloth: number; band: number }[] = [
      { kind: "crest", cloth: 0x35447a, band: C.cream },
      { kind: "cleansheet", cloth: C.navy, band: C.cream },
      { kind: "stoptheshot", cloth: C.sage, band: C.cream },
      { kind: "gkhof", cloth: C.espresso, band: C.brass },
    ];
    // Neat folded tee stack: square, even layers with soft folded edges, the folded collar
    // and the chest print painted straight onto the top shirt's fabric (one lit canvas), and a slim paper band.
    const foldedTex = new Map<TeeKind, THREE.CanvasTexture>();
    const texFor = (k: TeeKind) => {
      let t = foldedTex.get(k);
      if (!t) {
        t = track(foldedTopTexture(k));
        foldedTex.set(k, t);
      }
      return t;
    };
    const foldedTee = (t: (typeof tees)[number], x: number, y: number, count: number) => {
      const w = 0.34;
      const d = 0.26;
      const lh = 0.017;
      const gap = 0.0015;
      const edge = new THREE.Color(t.cloth).multiplyScalar(0.82).getHex();
      for (let k = 0; k < count; k++) {
        const yy = y + k * (lh + gap);
        P.box(t.cloth, x - w / 2, yy, zS - d / 2, w, lh, d);
        // Thin fold seam along the front and side edges of each layer.
        P.box(edge, x - w / 2 + 0.004, yy + lh * 0.42, zS + d / 2 - 0.0005, w - 0.008, 0.0016, 0.0012);
      }
      const top = y + (count - 1) * (lh + gap) + lh;
      const tp = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.002, d - 0.002), new THREE.MeshStandardMaterial({ map: texFor(t.kind), roughness: 0.95 }));
      tp.rotation.x = -Math.PI / 2;
      tp.position.set(x, top + 0.0012, zS);
      group.add(tp);
      // Slim paper band wrapped around the front third of the stack.
      const bz = zS + d / 2 - 0.075;
      const stackH = top - y;
      P.box(t.band, x - w / 2 - 0.002, y, bz - 0.022, w + 0.004, stackH + 0.0022, 0.044);
    };
    foldedTee(tees[0], m - 0.4, shelfY[2], 5);
    foldedTee(tees[1], m + 0.4, shelfY[2], 4);
    foldedTee(tees[2], m - 0.4, shelfY[1], 4);
    foldedTee(tees[3], m + 0.4, shelfY[1], 5);
    foldedTee(tees[1], m - 0.4, shelfY[0], 5);
    foldedTee(tees[0], m + 0.4, shelfY[0], 4);
    const lp = track(placardTexture("T-SHIRTS", "Everybody Soccer \u00b7 GKHOF"));
    const pl = panel(lp, 0.32, 0.107, m, shelfY[0] + 0.07, zS + SH_D / 2 + 0.004);
    pl.rotation.x = -0.22;
    itemHit(
      "T-Shirts",
      "Neatly folded tees, stacked and banded: the navy heather Everybody Soccer crest tee, plus Clean Sheet, Stop the Shot and GKHOF \u2014 more hang on the rail by the door.",
      bayEdges[1], bayEdges[2], 0.3, 1.9, 0, 0.45,
    );
  }

  // ===== Bay 3: goalkeeper gloves on walnut stands =====
  {
    const m = bayMid(2);
    const gloveSets: { y: number; items: [number, number, string][] }[] = [
      { y: shelfY[2], items: [[C.white, C.navy, "CLASSIC"], [C.white, C.navy, "CLASSIC"]] },
      { y: shelfY[1], items: [[C.orange, C.espresso, "ROLL FINGER"], [C.sage, C.cream, "FLAT PALM"]] },
      { y: shelfY[0], items: [[C.navy, C.cream, "NEGATIVE CUT"], [C.cream, C.orange, "HYBRID CUT"]] },
    ];
    gloveSets.forEach((row) => {
      row.items.forEach(([col, cuff], i) => {
        const gx = m - 0.36 + i * 0.72;
        // Walnut display plinth.
        P.box(C.walnut, gx - 0.13, row.y, zS - 0.1, 0.26, 0.035, 0.22);
        addGloveOnStand(P, col, cuff, gx - 0.045, row.y + 0.035, zS, 0.1);
        addGloveOnStand(P, col, cuff, gx + 0.05, row.y + 0.035, zS - 0.01, -0.1);
      });
    });
    const labels: [number, string, string][] = [
      [shelfY[2], "CLASSIC KEEPER GLOVES", "White palm \u00b7 navy backhand"],
      [shelfY[1], "MODERN CUTS", "Roll finger & flat palm"],
      [shelfY[0], "MATCH GLOVES", "Negative cut & hybrid cut"],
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
      bayEdges[2], bayEdges[3], 0.3, 1.9, 0, 0.45,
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

  // Hanging canvas totes on a peg rail above the bookcase.
  {
    const toteTex = track(
      textTexture(300, 340, "#e2d4b8", [
        { text: "EVERYBODY", size: 52, spacing: 3, gap: 2 },
        { text: "SOCCER", size: 52, spacing: 3, gap: 14 },
        { text: "GKHOF", size: 34, color: "#7a5a32", spacing: 8 },
      ]),
    );
    P.box(C.walnut, bayEdges[0], 2.5, 0.01, bayEdges[4] - bayEdges[0], 0.05, 0.03);
    const nT = 6;
    for (let i = 0; i < nT; i++) {
      const x = bayEdges[0] + 0.5 + (i * (bayEdges[4] - bayEdges[0] - 1.0)) / (nT - 1);
      addTote(P, C.canvas, x, 2.48, 0.01);
      panel(toteTex, 0.2, 0.226, x, 2.48 - 0.2, 0.01 + 0.02 + 0.0165);
    }
  }

  // ===== Checkout counter with register & receipt pad, behind the window near the entrance end =====
  const cx0 = Math.max(xEnd(IN_D) + 0.35, 0.42);
  const cx1 = cx0 + 1.25;
  const cz0 = IN_D - 0.5;
  const cz1 = IN_D - 0.14;
  {
    P.box(C.walnut, cx0, 0, cz0, cx1 - cx0, 0.92, cz1 - cz0);
    P.box(C.oak, cx0 - 0.025, 0.92, cz0 - 0.025, cx1 - cx0 + 0.05, 0.03, cz1 - cz0 + 0.05);
    P.box(C.walnutDark, cx0 + 0.02, 0.1, cz0 - 0.006, cx1 - cx0 - 0.04, 0.02, 0.006);
    // Front panel plaque facing the shop interior (-z).
    const front = track(textTexture(640, 160, "#33231a", [{ text: "MUSEUM SHOP  \u00b7  CHECKOUT", size: 64, color: "#ead3a0", spacing: 5 }], "#b8914a"));
    panel(front, 0.9, 0.225, (cx0 + cx1) / 2, 0.6, cz0 - 0.004, "-z");
    // Register.
    const rx0 = cx1 - 0.42;
    P.box(C.espresso, rx0, 0.95, cz0 + 0.04, 0.3, 0.11, 0.26);
    P.add(new THREE.BoxGeometry(0.24, 0.012, 0.12), C.cream, rx0 + 0.15, 1.075, cz0 + 0.21, -0.5, 0, 0);
    P.add(new THREE.BoxGeometry(0.2, 0.12, 0.02), C.walnutDark, rx0 + 0.15, 1.14, cz0 + 0.06, -0.2, 0, 0);
    P.add(new THREE.BoxGeometry(0.17, 0.09, 0.004), 0xd7e3d4, rx0 + 0.15, 1.14, cz0 + 0.072, -0.2, 0, 0);
    // Receipt pad and pen.
    const receipt = track(textTexture(200, 280, "#fbf7ee", [{ text: "GKHOF", size: 40, gap: 8 }, { text: "MUSEUM SHOP", size: 30, color: "#7a5a32", gap: 18 }, { text: "Thank you", size: 30, font: "italic " + SERIF }], "#b8914a"));
    P.box(C.walnutDark, cx0 + 0.1, 0.95, cz0 + 0.04, 0.2, 0.012, 0.27);
    panel(receipt, 0.17, 0.24, cx0 + 0.2, 0.9635, cz0 + 0.175, "up");
    P.add(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8), C.brass, cx0 + 0.36, 0.958, cz0 + 0.17, Math.PI / 2, 0.4, 0);
    // Card display stand with three inductee cards on the counter.
    [2011, 2017, 2025].forEach((yr, i) => {
      const x = cx0 + 0.5 + i * 0.13;
      P.box(C.oak, x - 0.055, 0.95, cz0 + 0.1, 0.11, 0.012, 0.08);
      const c = panel(cardTexture(yr), 0.1, 0.1 / CARD_ASPECT, x, 0.962 + 0.05 / CARD_ASPECT, cz0 + 0.14, "-z");
      c.rotation.x = 0.18;
      P.box(C.cream, x - 0.05, 0.962, cz0 + 0.145, 0.1, 0.1 / CARD_ASPECT, 0.006);
    });
    obstaclesLocal.push([cx0 - 0.03, cx1 + 0.03, cz0 - 0.03, cz1 + 0.03]);
    itemHit(
      "Museum Shop Checkout",
      "Walnut checkout counter with the shop register, a GKHOF receipt pad and a stand of Everybody Soccer Hall of Fame inductee cards.",
      cx0, cx1, 0, 1.3, cz0 - 0.1, cz1,
    );
  }

  // ===== Centre table: one glass case of rings, cleats & gloves, with room to walk all the way around =====
  const tableTop = 0.76;
  const mkTable = (x0: number, x1: number, z0: number, z1: number) => {
    P.box(C.walnut, x0, tableTop - 0.04, z0, x1 - x0, 0.04, z1 - z0);
    for (const lx of [x0 + 0.03, x1 - 0.07]) for (const lz of [z0 + 0.03, z1 - 0.07]) P.box(C.walnutDark, lx, 0, lz, 0.04, tableTop - 0.04, 0.04);
    P.box(C.walnutDark, x0 + 0.05, 0.18, z0 + 0.05, x1 - x0 - 0.1, 0.02, z1 - z0 - 0.1);
    obstaclesLocal.push([x0 - 0.02, x1 + 0.02, z0 - 0.02, z1 + 0.02]);
  };
  {
    const x0 = 2.55;
    const x1 = 4.45;
    const z0 = 1.4;
    const z1 = 1.88;
    mkTable(x0, x1, z0, z1);
    const tm = (z0 + z1) / 2;
    const gh = 0.32;
    const gm = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.08, gh, z1 - z0 - 0.08), glassMat);
    gm.position.set((x0 + x1) / 2, tableTop + gh / 2, tm);
    group.add(gm);
    for (const px of [x0 + 0.04, x1 - 0.052]) for (const pz of [z0 + 0.04, z1 - 0.052]) P.box(C.brass, px, tableTop, pz, 0.012, gh, 0.012);
    {
      const rx0 = x0 + 0.04, rx1 = x1 - 0.04, rz0 = z0 + 0.04, rz1 = z1 - 0.04, rw = 0.012;
      P.box(C.brass, rx0, tableTop + gh, rz0, rx1 - rx0, 0.01, rw);
      P.box(C.brass, rx0, tableTop + gh, rz1 - rw, rx1 - rx0, 0.01, rw);
      P.box(C.brass, rx0, tableTop + gh, rz0, rw, 0.01, rz1 - rz0);
      P.box(C.brass, rx1 - rw, tableTop + gh, rz0, rw, 0.01, rz1 - rz0);
      const lid = new THREE.Mesh(new THREE.PlaneGeometry(rx1 - rx0 - 2 * rw, rz1 - rz0 - 2 * rw), glassMat);
      lid.rotation.x = -Math.PI / 2;
      lid.position.set((rx0 + rx1) / 2, tableTop + gh + 0.005, (rz0 + rz1) / 2);
      group.add(lid);
    }
    // Espresso velvet base inside the case.
    P.box(0x2e1a22, x0 + 0.06, tableTop, z0 + 0.06, x1 - x0 - 0.12, 0.012, z1 - z0 - 0.12);
    const base = tableTop + 0.012;
    // Rings on velvet cones (left third).
    const ringMetal = [0xd4af52, 0xe6e2d8, 0xb8914a];
    ringMetal.forEach((metal, i) => {
      const x = x0 + 0.2 + i * 0.2;
      const z = tm + (i === 1 ? -0.06 : 0.05);
      P.add(new THREE.CylinderGeometry(0.05, 0.058, 0.012, 16), 0x2e1a22, x, base + 0.006, z);
      P.add(new THREE.CylinderGeometry(0.018, 0.034, 0.075, 16), 0x3a222b, x, base + 0.012 + 0.0375, z);
      const ring = new THREE.TorusGeometry(0.024, 0.006, 8, 20);
      P.add(ring, metal, x, base + 0.05, z);
      P.add(new THREE.CylinderGeometry(0.011, 0.013, 0.008, 8), i === 1 ? 0x6e8575 : 0x8c2f2f, x, base + 0.05, z + 0.027, Math.PI / 2, 0, 0);
    });
    const ringLab = track(placardTexture("HALL OF FAME RINGS", "Inductee keepsakes"));
    panel(ringLab, 0.3, 0.1, x0 + 0.4, base + 0.03, z1 - 0.075, "+z", 0);
    // Keeper gloves on walnut stands (middle).
    const pairs: [number, number][] = [[C.white, C.navy], [C.orange, C.espresso]];
    pairs.forEach(([c, cuff], i) => {
      const x = x0 + 0.82 + i * 0.36;
      P.box(C.walnut, x - 0.14, base, tm - 0.1, 0.28, 0.025, 0.22);
      addGloveOnStand(P, c, cuff, x - 0.05, base + 0.025, tm, 0.15);
      addGloveOnStand(P, c, cuff, x + 0.05, base + 0.025, tm - 0.01, -0.15);
    });
    // Cleats on angled walnut risers (right third).
    const cleat = (upper: number, accent: number, x: number, z: number, ry: number) => {
      const riser = new THREE.Group();
      void riser;
      P.add(new THREE.BoxGeometry(0.26, 0.05, 0.14), C.walnut, x, base + 0.025, z, 0, ry, 0);
      const yb = base + 0.05;
      const q = (dx: number, dz: number) => ({ x: x + dx * Math.cos(ry) + dz * Math.sin(ry), z: z - dx * Math.sin(ry) + dz * Math.cos(ry) });
      // Sole plate with studs.
      let p = q(0, 0);
      P.add(new THREE.BoxGeometry(0.25, 0.012, 0.085), C.espresso, p.x, yb + 0.018, p.z, 0, ry, 0);
      for (const [dx, dz] of [[-0.09, -0.025], [-0.09, 0.025], [-0.02, -0.028], [-0.02, 0.028], [0.06, -0.025], [0.06, 0.025]]) {
        p = q(dx, dz);
        P.add(new THREE.CylinderGeometry(0.006, 0.009, 0.014, 8), 0xd9d3c5, p.x, yb + 0.007, p.z);
      }
      // Upper: toe box, midfoot, heel collar, with a lighter side stripe.
      p = q(0.07, 0);
      P.add(new THREE.SphereGeometry(0.042, 12, 8), upper, p.x, yb + 0.04, p.z, 0, ry, 0, 1.35, 0.62, 1);
      p = q(-0.01, 0);
      P.add(new THREE.BoxGeometry(0.12, 0.05, 0.08), upper, p.x, yb + 0.048, p.z, 0, ry, 0);
      p = q(-0.085, 0);
      P.add(new THREE.BoxGeometry(0.06, 0.085, 0.078), upper, p.x, yb + 0.066, p.z, 0, ry, 0);
      p = q(-0.085, 0);
      P.add(new THREE.BoxGeometry(0.04, 0.012, 0.05), C.espresso, p.x, yb + 0.106, p.z, 0, ry, 0); // collar opening
      p = q(0.0, 0.041);
      P.add(new THREE.BoxGeometry(0.12, 0.014, 0.003), accent, p.x, yb + 0.05, p.z, 0, ry, 0.25);
      // Laces.
      p = q(-0.03, 0);
      P.add(new THREE.BoxGeometry(0.05, 0.006, 0.05), C.cream, p.x, yb + 0.075, p.z, 0, ry, 0);
    };
    cleat(C.white, C.navy, x1 - 0.46, tm - 0.07, 0.35);
    cleat(C.orange, C.espresso, x1 - 0.2, tm + 0.06, -0.25);
    // Lower shelf: folded tees and a Clean Sheets stack.
    for (let k = 0; k < 3; k++) P.box([C.navy, C.cream, C.sage][k], x0 + 0.18, 0.2 + k * 0.03, tm - 0.12, 0.34, 0.027, 0.24);
    for (let k = 0; k < 4; k++) P.box(k % 2 ? 0xf7f4ec : C.white, x1 - 0.56, 0.2 + k * 0.036, tm - 0.13, 0.4, 0.032, 0.26);
    P.box(0xb5694a, x1 - 0.39, 0.2, tm - 0.134, 0.06, 0.146, 0.268);
    itemHit(
      "Rings, Gloves & Cleats",
      "A glass case of Hall of Fame rings on velvet cones, replica keeper gloves on walnut stands, and goalkeeper cleats on angled walnut risers. Folded tees and a Clean Sheets stack sit on the shelf below.",
      x0, x1, 0.1, 1.3, z0, z1,
    );
  }

  // ===== Entrance-end wall: framed limited-edition prints + enamel pin board =====
  {
    // Frame on the slanted end wall: position by distance u from the back wall, offset o into the room.
    const zA = 0;
    const xA = xEnd(0);
    const dl = Math.hypot(xEnd(IN_D) - xA, IN_D);
    const dx = (xEnd(IN_D) - xA) / dl;
    const dz = IN_D / dl;
    let nxw = dz;
    let nzw = -dx;
    if (nxw < 0) {
      nxw = -nxw;
      nzw = -nzw;
    }
    const ry = Math.atan2(nxw, nzw);
    const at = (u: number, o: number) => ({ x: xA + dx * u + nxw * o, z: zA + dz * u + nzw * o });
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
    // Header.
    const hdr = track(textTexture(768, 96, "#33231a", [{ text: "RETRO 90s KEEPER JERSEYS", size: 52, color: "#ead3a0", spacing: 5 }], "#b8914a"));
    wallPanel(hdr, 1.6, 0.2, 1.62, 2.62, 0.1);
    wallBox(C.walnutDark, 1.66, 0.23, 0.02, 1.62, 2.62, 0.075);
    // Three realistic retro 90s long-sleeve keeper jerseys, each pinned inside a recessed walnut shadow box on archival linen.
    const kits: { kit: RetroKit; label: string }[] = [
      { kit: "early", label: "EARLY 90s  \u00b7  1991" },
      { kit: "mid", label: "MID 90s  \u00b7  1995" },
      { kit: "late", label: "LATE 90s  \u00b7  1999" },
    ];
    kits.forEach((k, i) => {
      const u = 0.72 + i * 0.9;
      const yc = 1.94;
      const FW = 0.85;
      const FH = 0.71;
      const fr = 0.042; // frame moulding width
      // Back board of the shadow box.
      wallBox(C.walnutDark, FW, FH, 0.02, u, yc, 0.07);
      // Linen backing with the jersey painted in, recessed behind the moulding.
      wallPanel(track(retroShadowBoxTexture(k.kit)), FW - 2 * fr + 0.004, FH - 2 * fr + 0.004, u, yc, 0.0915);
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
      const cap = track(textTexture(384, 64, "#f3ead8", [{ text: k.label, size: 32, spacing: 2 }], "#b8914a"));
      wallBox(C.brass, 0.46, 0.065, 0.01, u, 1.52, 0.086);
      wallPanel(cap, 0.44, 0.058, u, 1.52, 0.098);
    });
    // Brass picture rail above the mounted jerseys.
    wallBox(C.brass, 2.7, 0.015, 0.015, 1.62, 2.44, 0.1);

    // Enamel pin board below.
    const bu0 = 0.5;
    const bu1 = 2.75;
    wallBox(C.walnut, bu1 - bu0, 0.74, 0.035, (bu0 + bu1) / 2, 0.9, 0.086);
    wallBox(0xb08a62, bu1 - bu0 - 0.08, 0.66, 0.04, (bu0 + bu1) / 2, 0.9, 0.086);
    const pinDefs: { title: string; draw: (g: CanvasRenderingContext2D, cx: number, cy: number, r: number) => void; bg: string }[] = [
      {
        title: "GOLDEN GLOVE",
        bg: "#b8914a",
        draw: (g, cx, cy, r) => {
          g.fillStyle = "#f4e3b2";
          g.beginPath();
          g.roundRect(cx - r * 0.42, cy - r * 0.1, r * 0.84, r * 0.62, r * 0.16);
          g.fill();
          for (let i = 0; i < 4; i++) g.fillRect(cx - r * 0.4 + i * r * 0.21, cy - r * 0.55, r * 0.14, r * 0.5);
          g.fillRect(cx + r * 0.36, cy - r * 0.02, r * 0.26, r * 0.16);
        },
      },
      {
        title: "GOAL FRAME",
        bg: "#2f3e5c",
        draw: (g, cx, cy, r) => {
          g.strokeStyle = "#f4f1ea";
          g.lineWidth = r * 0.14;
          g.strokeRect(cx - r * 0.6, cy - r * 0.42, r * 1.2, r * 0.84);
          g.lineWidth = r * 0.04;
          for (let i = 1; i < 4; i++) {
            g.beginPath();
            g.moveTo(cx - r * 0.6 + i * r * 0.3, cy - r * 0.42);
            g.lineTo(cx - r * 0.6 + i * r * 0.3, cy + r * 0.42);
            g.stroke();
          }
        },
      },
      {
        title: "'99 PENALTY SAVE",
        bg: "#2a1e16",
        draw: (g, cx, cy, r) => {
          g.fillStyle = "#ead3a0";
          g.font = "700 " + Math.round(r * 0.8) + "px " + SIGN_FONT;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("'99", cx, cy + r * 0.04);
        },
      },
      {
        title: "EVERYBODY SOCCER",
        bg: "#f6efe2",
        draw: (g, cx, cy, r) => {
          g.strokeStyle = "#d15b27";
          g.lineWidth = r * 0.1;
          g.beginPath();
          g.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = "#d15b27";
          g.font = "600 " + Math.round(r * 0.62) + "px " + SIGN_FONT;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("GK", cx, cy + r * 0.04);
        },
      },
      {
        title: "GKHOF CREST",
        bg: "#6e8575",
        draw: (g, cx, cy, r) => {
          g.fillStyle = "#ead3a0";
          g.beginPath();
          g.moveTo(cx, cy - r * 0.62);
          g.lineTo(cx + r * 0.52, cy - r * 0.36);
          g.lineTo(cx + r * 0.42, cy + r * 0.3);
          g.lineTo(cx, cy + r * 0.64);
          g.lineTo(cx - r * 0.42, cy + r * 0.3);
          g.lineTo(cx - r * 0.52, cy - r * 0.36);
          g.closePath();
          g.fill();
          g.fillStyle = "#2a1e16";
          g.font = "700 " + Math.round(r * 0.34) + "px " + SIGN_FONT;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("GKHOF", cx, cy);
        },
      },
    ];
    pinDefs.forEach((pd, i) => {
      const tex = track(
        canvasTex(192, 192, (g) => {
          g.fillStyle = "#c9a45a";
          g.beginPath();
          g.arc(96, 96, 92, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = pd.bg;
          g.beginPath();
          g.arc(96, 96, 80, 0, Math.PI * 2);
          g.fill();
          pd.draw(g, 96, 96, 80);
        }),
      );
      const u = bu0 + 0.3 + i * ((bu1 - bu0 - 0.6) / 4);
      const y = 1.0;
      wallPanel(tex, 0.17, 0.17, u, y, 0.128);
      const lab = track(textTexture(256, 56, "#f3ead8", [{ text: pd.title, size: 34, spacing: 1 }], "#b8914a"));
      wallPanel(lab, 0.3, 0.066, u, 0.8, 0.128);
    });
    const bh = track(textTexture(512, 80, "#33231a", [{ text: "ENAMEL PINS", size: 50, color: "#ead3a0", spacing: 5 }], "#b8914a"));
    wallPanel(bh, 0.7, 0.11, (bu0 + bu1) / 2, 1.36, 0.1);
    wallBox(C.walnutDark, 0.74, 0.14, 0.02, (bu0 + bu1) / 2, 1.36, 0.078);
    const e0 = at(0.3, 0);
    const e1 = at(3.0, 0.2);
    itemHit(
      "Retro 90s Keeper Jerseys & Enamel Pins",
      "Three realistic retro 90s long-sleeve throwback goalkeeper jerseys (early, mid and late 90s kits) pinned in walnut shadow boxes on linen, above enamel pins: Golden Glove, Goal Frame, '99 Penalty Save, Everybody Soccer and the GKHOF crest.",
      Math.min(e0.x, e1.x), Math.max(e0.x, e1.x), 0.5, 2.6, Math.min(e0.z, e1.z), Math.max(e0.z, e1.z),
    );
  }

  // ===== Tee rack on the far side wall (clear of the open door leaf) =====
  const TEE_Z0 = 0.12;
  const TEE_Z1 = Math.min(IN_D - 1.1, 2.16); // leaves clearance to the open door leaf
  {
    const railY = 2.0; // slightly raised; hook reaches up from the larger hanger, clear of the pennant cord above
    const railX = L - 0.2; // rail stands off the wall so face-out shirts hang freely
    for (const bz of [TEE_Z0 - 0.04, TEE_Z1 + 0.04]) {
      P.box(C.walnut, L - 0.2, railY - 0.012, bz - 0.012, 0.2, 0.024, 0.024);
      P.box(C.walnut, L - 0.045, railY - 0.12, bz - 0.014, 0.04, 0.13, 0.028);
    }
    P.add(new THREE.CylinderGeometry(0.011, 0.011, TEE_Z1 - TEE_Z0 + 0.12, 12), C.brass, railX, railY, (TEE_Z0 + TEE_Z1) / 2, Math.PI / 2, 0, 0);
    const shirts: { kind: TeeKind; cloth: number; collar: number }[] = [
      { kind: "crest", cloth: 0x35447a, collar: 0x2c3968 },
      { kind: "cleansheet", cloth: C.navy, collar: 0x283554 },
      { kind: "gkhof", cloth: C.espresso, collar: 0x221811 },
    ];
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
      const front = new THREE.Mesh(teeFrontGeometry(), new THREE.MeshBasicMaterial({ map: track(teeFrontTexture(sh.kind)) }));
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
    obstaclesLocal.push([L - 0.3, L, TEE_Z0 - 0.06, TEE_Z1 + 0.06]);
    itemHit(
      "Museum Shop Tees",
      "Face-out tees on wooden hangers: the navy heather Everybody Soccer crest tee, plus Clean Sheet and GKHOF.",
      L - 0.32, L, 1.1, 2.05, TEE_Z0, TEE_Z1,
    );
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
    const sz0 = TEE_Z0 - 0.02;
    const sz1 = TEE_Z1 + 0.02;
    const sLen = sz1 - sz0;
    const sDep = 0.34;
    const xBack = L - 0.01;
    const xFront = xBack - sDep;
    const topY = 0.9;
    const midY = 0.46;
    P.box(C.oakLight, xFront, topY - 0.026, sz0, sDep, 0.026, sLen);
    P.box(C.oakLight, xFront, midY - 0.026, sz0, sDep, 0.026, sLen);
    P.box(C.walnut, xFront, 0, sz0, sDep, 0.1, sLen); // plinth
    for (const zz of [sz0, sz1 - 0.03]) P.box(C.walnut, xFront, 0, zz, sDep, topY - 0.026, 0.03);
    P.box(C.walnut, xBack - 0.015, 0.1, sz0, 0.015, topY - 0.126, sLen); // back panel
    obstaclesLocal.push([xFront - 0.02, L, sz0 - 0.02, sz1 + 0.02]);
    const zc = (sz0 + sz1) / 2;
    const xm = (xFront + xBack) / 2;

    // Top shelf: matte ceramic "Clean Sheet" / "0 GA" mugs, with a couple stacked.
    const mugDefs = [
      { bg: "#efe4cf", ink: "#2f3e5c", accent: "#b5694a", big: "CLEAN SHEET", small: "GKHOF  \u00b7  MUSEUM SHOP", body: 0xefe4cf },
      { bg: "#b5694a", ink: "#fbf4e6", accent: "#f1e2c4", big: "0 GA", small: "CLEAN SHEET", body: 0xb5694a },
    ];
    const mugProfile = [
      [0.001, 0], [0.056, 0], [0.06, 0.008], [0.061, 0.04], [0.062, 0.12], [0.063, 0.135], [0.056, 0.135], [0.055, 0.12], [0.053, 0.014], [0.001, 0.012],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const mugGeo = new THREE.LatheGeometry(mugProfile, 28);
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
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0085, 8, 18, Math.PI * 1.15), new THREE.MeshStandardMaterial({ color: d.body, roughness: 0.82 }));
      h.position.set(xm, y + 0.07, z + 0.062);
      h.rotation.y = Math.PI / 2;
      h.rotation.x = -Math.PI * 0.08;
      group.add(h);
    };
    const mugZ = [sz0 + 0.22, sz0 + 0.5, sz0 + 0.8];
    mug(mugDefs[0], mugZ[0], topY);
    mug(mugDefs[1], mugZ[1], topY);
    mug(mugDefs[0], mugZ[2], topY);
    // Stack of two mugs behind? keep single row plus one inverted stack beside.
    const stackZ = sz1 - 0.22;
    mug(mugDefs[1], stackZ, topY);
    mug(mugDefs[0], stackZ, topY + 0.136);
    const mugLab = track(placardTexture("CLEAN SHEET MUGS", "Matte ceramic \u00b7 0 GA"));
    const ml = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.087), flat(mugLab));
    ml.rotation.y = -Math.PI / 2;
    ml.rotation.x = -0.0;
    ml.position.set(xFront - 0.002, topY - 0.0, zc);
    void ml;
    itemHit(
      "Clean Sheet Mugs",
      "Matte cream and terracotta ceramic coffee mugs lettered CLEAN SHEET and 0 GA \u2014 a keeper's morning cup.",
      xFront - 0.05, L, topY, topY + 0.25, sz0, sz1,
    );

    // Lower shelf: mini replica match balls on carved walnut ring stands, plus folded knit scarves.
    const ballDefs = [
      { base: "#f4f1ea", panel: "#1e1a17", accent: "#b8914a", label: "1999" },
      { base: "#f4f1ea", panel: "#2f3e5c", accent: "#c4551a", label: "2011" },
      { base: "#f1e2c4", panel: "#b5694a", accent: "#2f3e5c", label: "2015" },
      { base: "#f4f1ea", panel: "#6b3fa0", accent: "#1f8f8a", label: "2019" },
    ];
    const br = 0.082;
    ballDefs.forEach((bd, i) => {
      const z = sz0 + 0.17 + i * 0.25;
      // Carved walnut ring stand: round foot and a cupped ring.
      P.add(new THREE.CylinderGeometry(0.052, 0.058, 0.012, 20), C.walnut, xm, midY + 0.006, z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 10, 24), new THREE.MeshStandardMaterial({ color: C.walnut, roughness: 0.55 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(xm, midY + 0.02, z);
      group.add(ring);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(br, 28, 18), new THREE.MeshStandardMaterial({ map: track(matchBallTexture(bd.base, bd.panel, bd.accent, bd.label)), roughness: 0.5 }));
      ball.position.set(xm, midY + 0.026 + br * 0.86, z);
      ball.rotation.y = 0.6 + i * 0.9;
      group.add(ball);
    });
    // Folded knit scarves stacked at the right end: striped terracotta/navy/cream/brass.
    const scarfZ = sz1 - 0.2;
    const scarfCols = [0xb5694a, 0x2f3e5c, 0xefe4cf, 0xb8914a];
    scarfCols.forEach((c, k) => {
      const yy = midY + k * 0.024;
      P.box(c, xm - 0.075, yy, scarfZ - 0.14, 0.16, 0.022, 0.28);
      // Folded-over end band in a contrasting stripe.
      P.box(scarfCols[(k + 2) % 4], xm - 0.077, yy, scarfZ + 0.08, 0.164, 0.0225, 0.05);
      // Knit ribbing hinted by thin darker lines on the shop-facing edge.
      P.box(new THREE.Color(c).multiplyScalar(0.8).getHex(), xm - 0.0765, yy + 0.009, scarfZ - 0.14, 0.002, 0.003, 0.22);
    });
    // Twisted fringe hanging over the front edge of the shelf from the bottom scarf.
    for (let f = 0; f < 9; f++) {
      const zz = scarfZ - 0.13 + f * 0.032;
      P.box(f % 2 ? 0xefe4cf : 0xb8914a, xFront - 0.004, midY - 0.07, zz, 0.006, 0.075, 0.012);
    }
    itemHit(
      "Mini Match Balls & Knit Scarves",
      "Desk-size replica match balls with classic panel patterns on carved walnut ring stands, beside neatly folded knit scarves in terracotta, navy, cream and brass.",
      xFront - 0.05, L, midY, topY - 0.03, sz0, sz1,
    );
  }


  // ===== Dick, Kerr Ladies heritage jersey & cap: freestanding walnut display by the entrance =====
  {
    const dx = 5.02;
    const dz = 2.42;
    const pedTop = 0.86;
    const pedW = 0.98;
    const pedD = 0.46;
    // Walnut pedestal with a plinth and a moulded top.
    P.box(C.walnutDark, dx - pedW / 2 - 0.03, 0, dz - pedD / 2 - 0.03, pedW + 0.06, 0.07, pedD + 0.06);
    P.box(C.walnut, dx - pedW / 2, 0.07, dz - pedD / 2, pedW, pedTop - 0.1, pedD);
    P.box(C.walnutDark, dx - pedW / 2 - 0.025, pedTop - 0.03, dz - pedD / 2 - 0.025, pedW + 0.05, 0.03, pedD + 0.05);
    // Archival linen top.
    P.box(0xd9ccb0, dx - pedW / 2 + 0.01, pedTop, dz - pedD / 2 + 0.01, pedW - 0.02, 0.006, pedD - 0.02);
    const top = pedTop + 0.006;
    // Brass title plate on the pedestal front (+z, toward the entrance).
    const plate = track(textTexture(768, 150, "#33231a", [
      { text: "DICK, KERR LADIES", size: 70, color: "#ead3a0", spacing: 5, gap: 6 },
      { text: "Heritage Jersey & Cap  \u00b7  Preston, 1917", size: 36, color: "#d9c79f", font: SERIF },
    ], "#b8914a"));
    P.box(C.brass, dx - 0.36, 0.56, dz + pedD / 2, 0.72, 0.16, 0.012);
    panel(plate, 0.7, 0.137, dx, 0.64, dz + pedD / 2 + 0.013);

    // Two walnut uprights at the back of the pedestal carrying a brass rail; the jersey hangs face-out.
    const railY = 1.9;
    const backZ = dz - pedD / 2 + 0.06;
    for (const s of [-1, 1]) {
      P.box(C.walnut, dx + s * 0.44 - 0.016, top, backZ - 0.018, 0.032, railY - top + 0.02, 0.032);
    }
    P.add(new THREE.CylinderGeometry(0.01, 0.01, 0.92, 12), C.brass, dx, railY, backZ, 0, 0, Math.PI / 2);
    // Small walnut finials.
    for (const s of [-1, 1]) P.add(new THREE.SphereGeometry(0.02, 12, 8), C.walnut, dx + s * 0.462, railY, backZ);

    const jx = dx - 0.17;
    const S = 0.86;
    const hemY = 0.99;
    const jz = backZ + 0.035;
    const body = new THREE.ExtrudeGeometry(dkJerseyShape(), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 14 });
    const bm = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color: 0xe4ddcd, roughness: 0.94 }));
    bm.scale.set(S, S, 1);
    bm.position.set(jx, hemY, jz - 0.017);
    group.add(bm);
    const front = new THREE.Mesh(dkJerseyShapeGeometry(), new THREE.MeshBasicMaterial({ map: track(dkJerseyTexture()), side: THREE.DoubleSide }));
    front.scale.set(S, S, 1);
    front.position.set(jx, hemY, jz + 0.0005 + 0.003);
    group.add(front);
    // Back of the jersey carries the same stripes, so it reads from inside the shop too.
    const back = new THREE.Mesh(dkJerseyShapeGeometry(), new THREE.MeshBasicMaterial({ map: front.material.map, side: THREE.DoubleSide }));
    back.scale.set(S, S, 1);
    back.rotation.y = Math.PI;
    back.position.set(jx, hemY, jz - 0.017 - 0.0035);
    group.add(back);
    // Wooden hanger and brass hook.
    const hy = hemY + 0.672 * S;
    const wood = new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.6 });
    const armPts = [
      new THREE.Vector3(jx - 0.15, hy - 0.026, backZ),
      new THREE.Vector3(jx - 0.075, hy + 0.03, backZ),
      new THREE.Vector3(jx, hy + 0.07, backZ),
      new THREE.Vector3(jx + 0.075, hy + 0.03, backZ),
      new THREE.Vector3(jx + 0.15, hy - 0.026, backZ),
    ];
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 24, 0.007, 6, false), wood));
    P.add(new THREE.CylinderGeometry(0.005, 0.005, 0.30, 8), 0xa8743f, jx, hy - 0.026, backZ, 0, 0, Math.PI / 2);
    const hookPts = [
      new THREE.Vector3(jx, hy + 0.07, backZ),
      new THREE.Vector3(jx, railY - 0.012, backZ),
      new THREE.Vector3(jx + 0.004, railY + 0.02, backZ - 0.004),
      new THREE.Vector3(jx, railY + 0.024, backZ - 0.02),
      new THREE.Vector3(jx - 0.004, railY - 0.002, backZ - 0.02),
    ];
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hookPts), 24, 0.0035, 6, false), new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.35, metalness: 0.6 })));

    // Heritage cap on a turned walnut stand at the right of the pedestal top: a 1920s soft
    // panelled wool cap (six alternating black and white panels) with a short dark peak.
    const cxp = dx + 0.28;
    const czp = dz + 0.0;
    P.add(new THREE.CylinderGeometry(0.07, 0.08, 0.012, 24), C.walnutDark, cxp, top + 0.006, czp);
    P.add(new THREE.CylinderGeometry(0.012, 0.017, 0.07, 16), C.walnut, cxp, top + 0.012 + 0.035, czp);
    const crownY = top + 0.082;
    const panelSide = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.95 });
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.1, 0.05, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.95, side: THREE.DoubleSide }));
    lower.scale.set(1.02, 1, 0.98);
    lower.position.set(cxp, crownY + 0.025, czp);
    group.add(lower);
    void panelSide;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: track(dkCapTopTexture()), roughness: 0.95 }),
    );
    crown.scale.set(1.0, 0.42, 0.96);
    crown.position.set(cxp, crownY + 0.05, czp);
    group.add(crown);
    // Short stiffened peak at the front (+z), slightly drooped.
    const peakShape = new THREE.Shape();
    peakShape.absellipse(0, 0, 0.098, 0.062, 0, Math.PI * 2, false, 0);
    const peak = new THREE.Mesh(new THREE.ExtrudeGeometry(peakShape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 24 }), new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.55 }));
    peak.rotation.x = -Math.PI / 2 + 0.22;
    peak.position.set(cxp, crownY + 0.004, czp + 0.088);
    group.add(peak);

    // Brass-edged placards on the pedestal top, in front of each piece.
    const jLab = track(placardTexture("HERITAGE JERSEY", "Black & white stripes"));
    const jl = panel(jLab, 0.3, 0.1, jx, top + 0.045, dz + pedD / 2 - 0.07);
    jl.rotation.x = -0.3;
    const cLab = track(placardTexture("HERITAGE CAP", "Panelled wool"));
    const cl = panel(cLab, 0.26, 0.087, cxp, top + 0.04, dz + pedD / 2 - 0.07);
    cl.rotation.x = -0.3;

    obstaclesLocal.push([dx - pedW / 2 - 0.04, dx + pedW / 2 + 0.04, dz - pedD / 2 - 0.04, dz + pedD / 2 + 0.04]);
    itemHit(
      "Dick, Kerr Ladies Heritage Jersey",
      "A tribute to Dick, Kerr Ladies F.C., founded in 1917 by women munitions workers in Preston: a heavy cotton long-sleeve jersey in the club's famous black-and-white vertical stripes, with a white lace-up collar.",
      jx - 0.37, jx + 0.37, 0.9, 2.05, backZ - 0.05, jz + 0.06,
    );
    itemHit(
      "Dick, Kerr Ladies Heritage Cap",
      "A panelled wool heritage cap in alternating black and white, echoing the Dick, Kerr Ladies stripes, shown on a turned walnut stand beside the heritage jersey.",
      cxp - 0.14, cxp + 0.14, top, crownY + 0.08, czp - 0.13, dz + pedD / 2,
    );
    itemHit(
      "Dick, Kerr Ladies \u00b7 Heritage Collection",
      "The Dick, Kerr Ladies heritage jersey and cap, honouring the Preston pioneers founded in 1917 whose packed grounds helped make women's football a national phenomenon.",
      dx - pedW / 2 - 0.03, dx + pedW / 2 + 0.03, 0, 0.9, dz - pedD / 2, dz + pedD / 2 + 0.03,
    );
  }


  // ===== Country pennants: national-flag bunting wrapping around the shop interior =====
  {
    const cordY = 2.87;
    const pw = 0.3;
    const ph = 0.35;
    const pennantMats = new Map<string, THREE.MeshBasicMaterial>();
    const matFor = (c: string) => {
      let m = pennantMats.get(c);
      if (!m) {
        m = new THREE.MeshBasicMaterial({ map: track(countryPennantTexture(c)), side: THREE.DoubleSide });
        pennantMats.set(c, m);
      }
      return m;
    };
    const geo = downPennantGeometry(pw, ph);
    // Wall runs, in visiting order around the room. Each: point at start, direction along wall, inward normal, length.
    type Run = { sx: number; sz: number; dx: number; dz: number; nx: number; nz: number; len: number; skip?: [number, number][] };
    const runs: Run[] = [
      { sx: 0.0, sz: 0.0, dx: 0, dz: 1, nx: 1, nz: 0, len: IN_D }, // entrance-end wall
      { sx: 0.0, sz: 0.0, dx: 1, dz: 0, nx: 0, nz: 1, len: L }, // back wall
      { sx: L, sz: 0.0, dx: 0, dz: 1, nx: -1, nz: 0, len: IN_D }, // far side wall
      { sx: 0.0, sz: IN_D, dx: 1, dz: 0, nx: 0, nz: -1, len: L }, // facade inner face
    ];
    // Entrance-end wall: keep the "RETRO 90s KEEPER JERSEYS" header (top ~2.735) clear by hanging smaller pennants.
    const cordOff = 0.055;
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.8 });
    let idx = 0;
    const placed: string[] = [];
    for (const r of runs) {
      const isEnd = r === runs[0];
      const margin = 0.22;
      const usable = r.len - margin * 2;
      const spacing = 0.5;
      const n = Math.max(1, Math.floor(usable / spacing));
      const step = usable / n;
      // Cord along the wall.
      {
        const cx = r.sx + r.dx * (r.len / 2) + r.nx * cordOff;
        const cz = r.sz + r.dz * (r.len / 2) + r.nz * cordOff;
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, r.len - 0.02, 6), cordMat);
        c.position.set(cx, cordY, cz);
        if (r.dx !== 0) c.rotation.z = Math.PI / 2;
        else c.rotation.x = Math.PI / 2;
        group.add(c);
      }
      for (let i = 0; i < n; i++) {
        const u = margin + step * (i + 0.5);
        const country = COUNTRY_PENNANTS[idx % COUNTRY_PENNANTS.length];
        idx++;
        placed.push(country);
        const off = cordOff + 0.004;
        const px = r.sx + r.dx * u + r.nx * off;
        const pz = r.sz + r.dz * u + r.nz * off;
        const m = new THREE.Mesh(geo, matFor(country));
        m.position.set(px, cordY - 0.006, pz);
        m.rotation.y = Math.atan2(r.nx, r.nz);
        // Header on the entrance-end wall reaches up to ~2.735: shorten pennants that overlap it.
        if (isEnd && u > 1.62 - 0.83 - pw / 2 - 0.04 && u < 1.62 + 0.83 + pw / 2 + 0.04) continue;
        group.add(m);
        // Small brass ring where the pennant meets the cord.
        const ring = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.35, metalness: 0.6 }));
        ring.position.set(r.sx + r.dx * u + r.nx * (cordOff + 0.002), cordY, r.sz + r.dz * u + r.nz * (cordOff + 0.002));
        group.add(ring);
      }
    }
    void placed;
    itemHit(
      "Country Pennants",
      "A string of triangular pennants carrying the national flags of the countries represented in the Hall of Fame, running around the top of the Museum Shop walls.",
      0, L, 2.5, 2.9, 0, 0.12,
    );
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

  // Warm light spilling from the open door onto the hall floor.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.set((DOOR0 + DOOR1) / 2, 0.012, DEPTH + 0.8);
  group.add(glow);

  group.add(P.build(solid));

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
  return {
    group,
    hitMesh,
    itemHits,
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
