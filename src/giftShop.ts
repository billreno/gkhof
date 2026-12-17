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
    itemHit(
      "Women's College Goalkeepers Yearbook",
      "The Everybody Soccer yearbook of every school's goalkeepers \u2014 The Archives & Schools \u2014 in a hardcover museum-shop edition.",
      bayEdges[0], bayEdges[1], 0.3, 1.9, 0, 0.45,
    );
  }

  // ===== Bay 2: folded t-shirts =====
  {
    const m = bayMid(1);
    const teePrint = (bg: string, lines: LabelLine[], fg?: string) =>
      track(textTexture(220, 220, bg, lines.map((l) => ({ ...l, color: l.color ?? fg }))));
    const tees: { cloth: number; band: number; tex: THREE.CanvasTexture; name: string }[] = [
      { cloth: 0x35447a, band: C.cream, tex: track(heatherCrestTexture()), name: "EVERYBODY SOCCER CREST" },
      { cloth: C.navy, band: C.cream, tex: teePrint("#2f3e5c", [{ text: "CLEAN", size: 46, color: "#f4ead8" }, { text: "SHEET", size: 46, color: "#f4ead8" }]), name: "CLEAN SHEET" },
      { cloth: C.sage, band: C.cream, tex: teePrint("#8f9c7a", [{ text: "STOP THE", size: 38, color: "#f4ead8" }, { text: "SHOT", size: 46, color: "#f4ead8" }]), name: "STOP THE SHOT" },
      { cloth: C.espresso, band: C.brass, tex: teePrint("#2a1e16", [{ text: "GKHOF", size: 52, color: "#ead3a0", spacing: 4 }]), name: "GKHOF" },
    ];
    // A folded tee: stacked cloth layers, sleeves folded in, printed chest panel on top, paper band.
    const foldedTee = (t: (typeof tees)[number], x: number, y: number, count: number) => {
      for (let k = 0; k < count; k++) {
        const yy = y + k * 0.034;
        P.box(t.cloth, x - 0.17, yy, zS - 0.12, 0.34, 0.03, 0.24);
        P.box(t.cloth, x - 0.2, yy + 0.004, zS - 0.08, 0.03, 0.022, 0.16);
        P.box(t.cloth, x + 0.17, yy + 0.004, zS - 0.08, 0.03, 0.022, 0.16);
      }
      const top = y + (count - 1) * 0.034;
      if (t.name === "EVERYBODY SOCCER CREST") panel(t.tex, 0.32, 0.23, x, top + 0.0315, zS, "up");
      else panel(t.tex, 0.17, 0.17, x + 0.03, top + 0.0315, zS - 0.01, "up");
      P.box(t.band, x - 0.1, top + 0.03, zS - 0.125, 0.07, 0.004, 0.25);
    };
    foldedTee(tees[0], m - 0.4, shelfY[2], 4);
    foldedTee(tees[1], m + 0.4, shelfY[2], 3);
    foldedTee(tees[2], m - 0.4, shelfY[1], 3);
    foldedTee(tees[3], m + 0.4, shelfY[1], 4);
    foldedTee(tees[1], m - 0.4, shelfY[0], 4);
    foldedTee(tees[0], m + 0.4, shelfY[0], 3);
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
    const hdr = track(textTexture(768, 96, "#33231a", [{ text: "SIGNED ACTION PRINTS", size: 54, color: "#ead3a0", spacing: 5 }], "#b8914a"));
    wallPanel(hdr, 1.5, 0.1875, 1.62, 2.56, 0.1);
    wallBox(C.walnutDark, 1.56, 0.22, 0.02, 1.62, 2.56, 0.075);
    // Framed signed prints of the hall's Iconic Moment action illustrations, with a script signature.
    const signedPrint = (file: string, signature: string) => {
      const c = document.createElement("canvas");
      c.width = 560;
      c.height = 728;
      const g = c.getContext("2d")!;
      g.fillStyle = "#f3ead8";
      g.fillRect(0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const img = new Image();
      img.onload = () => {
        g.drawImage(img, 0, 0, c.width, c.height);
        // Signature scrawl across the bottom-right corner.
        // Cream signature slip so the scrawl reads over the print's dark caption.
        g.save();
        g.translate(c.width - 30, c.height - 26);
        g.rotate(-0.06);
        g.fillStyle = "#fbf6ea";
        g.strokeStyle = "#b8914a";
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(-300, -78, 312, 92, 8);
        g.fill();
        g.stroke();
        g.restore();
        g.save();
        g.translate(c.width - 46, c.height - 22);
        g.rotate(-0.12);
        g.fillStyle = "#1d2a55";
        g.font = '70px "Alex Brush", "Rouge Script", cursive';
        g.textAlign = "right";
        g.textBaseline = "alphabetic";
        g.fillText(signature, 0, 0);
        g.restore();
        t.needsUpdate = true;
      };
      img.src = import.meta.env.BASE_URL + file;
      return t;
    };
    const prints: [string, string, string][] = [
      ["art/murals/moment-1.jpg", "Briana Scurry", "BRIANA SCURRY  \u00b7  1999"],
      ["art/murals/moment-2.jpg", "Nadine Angerer", "NADINE ANGERER  \u00b7  2007"],
      ["art/murals/moment-3.jpg", "Hope Solo", "HOPE SOLO  \u00b7  2008"],
    ];
    prints.forEach(([file, sig, label], i) => {
      const u = 0.72 + i * 0.9;
      const w = 0.5;
      const h = 0.65;
      const y = 1.98;
      wallBox(C.walnut, w + 0.1, h + 0.1, 0.035, u, y, 0.086);
      wallBox(C.cream, w + 0.04, h + 0.04, 0.038, u, y, 0.086);
      wallPanel(signedPrint(file, sig), w - 0.02, (w - 0.02) * (728 / 560), u, y, 0.126);
      const cap = track(textTexture(384, 64, "#f3ead8", [{ text: label, size: 34, spacing: 2 }], "#b8914a"));
      wallBox(C.brass, 0.42, 0.07, 0.01, u, y - h / 2 - 0.1, 0.086);
      wallPanel(cap, 0.4, 0.063, u, y - h / 2 - 0.1, 0.098);
    });
    // Brass picture light rail above the frames.
    wallBox(C.brass, 2.7, 0.015, 0.015, 1.62, 2.4, 0.1);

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
      "Signed Action Prints & Enamel Pins",
      "Framed limited-edition prints of the Everybody Soccer Hall of Fame cards \u2014 Annie Hastie, Briana Scurry and Hope Solo \u2014 above enamel pins: Golden Glove, Goal Frame, '99 Penalty Save, Everybody Soccer and the GKHOF crest.",
      Math.min(e0.x, e1.x), Math.max(e0.x, e1.x), 0.5, 2.6, Math.min(e0.z, e1.z), Math.max(e0.z, e1.z),
    );
  }

  // ===== Jersey & tee rack on the far side wall (clear of the open door leaf) =====
  const TEE_Z0 = 0.5;
  const TEE_Z1 = Math.min(IN_D - 1.35, 2.0);
  {
    const rxw = L - 0.1;
    P.box(C.walnut, L - 0.05, 1.9, TEE_Z0 - 0.05, 0.05, 0.05, 0.04);
    P.box(C.walnut, L - 0.05, 1.9, TEE_Z1, 0.05, 0.05, 0.04);
    P.box(C.brass, rxw - 0.012, 1.92, TEE_Z0 - 0.05, 0.024, 0.024, TEE_Z1 - TEE_Z0 + 0.09);
    P.box(C.brass, rxw, 1.93, TEE_Z0 - 0.05, 0.05, 0.012, 0.012);
    P.box(C.brass, rxw, 1.93, TEE_Z1 + 0.026, 0.05, 0.012, 0.012);
    const shirts: { col: number; trim: number; lines: LabelLine[]; bg: string; crest?: boolean }[] = [
      { col: C.orange, trim: C.espresso, lines: [{ text: "GK", size: 60, color: "#2a1e16" }, { text: "PIONEERS", size: 30, color: "#2a1e16", spacing: 3 }], bg: "" },
      { col: 0x35447a, trim: 0x2a3766, lines: [], bg: "", crest: true },
      { col: C.navy, trim: C.cream, lines: [{ text: "CLEAN", size: 40, color: "#f4ead8" }, { text: "SHEET", size: 40, color: "#f4ead8" }], bg: "" },
      { col: C.sage, trim: C.cream, lines: [{ text: "STOP THE", size: 34, color: "#f4ead8" }, { text: "SHOT", size: 40, color: "#f4ead8" }], bg: "" },
      { col: C.espresso, trim: C.brass, lines: [{ text: "GKHOF", size: 46, color: "#ead3a0", spacing: 4 }], bg: "" },
    ];
    const nT = shirts.length;
    shirts.forEach((sh, i) => {
      const tz = TEE_Z0 + 0.26 + (i * (TEE_Z1 - TEE_Z0 - 0.52)) / (nT - 1);
      P.box(sh.col, rxw - 0.012, 1.22, tz - 0.15, 0.024, 0.56, 0.3);
      P.box(sh.col, rxw - 0.011, 1.6, tz - 0.22, 0.022, 0.16, 0.44);
      P.box(sh.trim, rxw - 0.016, 1.755, tz - 0.06, 0.026, 0.02, 0.12);
      P.box(C.brass, rxw - 0.004, 1.775, tz - 0.004, 0.008, 0.15, 0.008);
      if (sh.crest) {
        // Face-on display: the navy heather Everybody Soccer crest tee turned to face the shop.
        const face = tz;
        P.box(sh.col, rxw - 0.2, 1.18, face - 0.2, 0.022, 0.6, 0.4);
        P.box(sh.col, rxw - 0.2, 1.6, face - 0.31, 0.022, 0.17, 0.62);
        P.box(sh.trim, rxw - 0.222, 1.755, face - 0.075, 0.024, 0.03, 0.15);
        const crestTex = track(heatherCrestTexture(300, 300));
        panel(crestTex, 0.4, 0.6, rxw - 0.203, 1.48, face, "-x");
        P.box(C.brass, rxw - 0.19, 1.78, face - 0.004, 0.1, 0.15, 0.008);
      } else {
      const hex = "#" + sh.col.toString(16).padStart(6, "0");
      const tex = track(textTexture(200, 200, hex, sh.lines));
      panel(tex, 0.24, 0.24, rxw - 0.017, 1.47, tz, "-x");
      }
      if (i === 0) {
        // Retro keeper jersey: contrast shoulder stripes.
        P.box(C.espresso, rxw - 0.017, 1.7, tz - 0.21, 0.004, 0.025, 0.42);
      }
    });
    obstaclesLocal.push([L - 0.2, L, TEE_Z0 - 0.06, TEE_Z1 + 0.06]);
    itemHit(
      "Goalkeeper Jerseys & Tees",
      "The navy heather Everybody Soccer crest tee, face-out on a brass-and-walnut rail, beside a retro-style keeper jersey and Clean Sheet, Stop the Shot and GKHOF tees.",
      L - 0.25, L, 1.1, 2.0, TEE_Z0, TEE_Z1,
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
  return {
    group,
    hitMesh,
    itemHits,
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
