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
}

export interface GiftShop {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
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
    g.fillStyle = "#c4551a";
    g.fillRect(0, 50, 256, 5);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "700 26px " + SIGN_FONT;
    g.fillText("GKHOF", 64, 28);
    // Little glove motif on the far side.
    g.fillStyle = "#c4551a";
    g.beginPath();
    g.roundRect(180, 14, 22, 26, 6);
    g.fill();
    for (let i = 0; i < 4; i++) g.fillRect(181 + i * 5.5, 6, 4, 12);
    g.fillRect(200, 22, 9, 6);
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

  // ---- Interior shell (flat, warm, "lit") ----
  const wallTex = interiorWallTexture();
  const inMat = new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.DoubleSide });
  const shell = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(L, IN_H), inMat);
  back.position.set(L / 2, IN_H / 2, 0.005);
  shell.add(back);
  for (const sx of [0.005, L - 0.005]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(IN_D, IN_H), inMat);
    side.position.set(sx, IN_H / 2, IN_D / 2);
    side.rotation.y = Math.PI / 2;
    shell.add(side);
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
  for (const sx of [-0.06, L]) P.box(C.plaster, sx, 0, 0, 0.06, H - 0.005, DEPTH - T);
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

  // ---- Fixtures: back-wall shelving (walnut uprights, oak boards) ----
  const SH_D = 0.3;
  const shelfYs = [0.86, 1.31, 1.76];
  const SH0 = 0.18;
  const SH1 = L - 0.18;
  const uprights = 4;
  for (let i = 0; i < uprights; i++) {
    const x = SH0 + ((SH1 - SH0 - 0.04) * i) / (uprights - 1);
    P.box(C.walnut, x, 0, 0.01, 0.04, 2.02, SH_D);
  }
  for (const y of shelfYs) P.box(C.oakLight, SH0, y - 0.03, 0.01, SH1 - SH0, 0.03, SH_D);
  P.box(C.walnut, SH0, 0, 0.01, SH1 - SH0, 0.2, SH_D + 0.02); // plinth cabinet
  P.box(C.oak, SH0, 0.2, 0.01, SH1 - SH0, 0.03, SH_D);
  const zS = 0.01 + SH_D / 2;

  // Shelf 1 (lowest): folded jerseys + mugs.
  const mugSpots: { x: number; y: number; z: number }[] = [];
  addJerseys(P, [C.orange, C.cream, C.navy], C.espresso, SH0 + 0.3, shelfYs[0], zS);
  addJerseys(P, [C.sage, C.mustard, C.orange], C.cream, SH0 + 0.62, shelfYs[0], zS);
  for (let i = 0; i < 4; i++) mugSpots.push({ x: SH0 + 1.0 + i * 0.13, y: shelfYs[0], z: zS + 0.02 });
  addJerseys(P, [C.plum, C.cream], C.mustard, SH0 + 1.7, shelfYs[0], zS);
  addJerseys(P, [C.navy, C.sage, C.cream], C.orange, SH0 + 2.02, shelfYs[0], zS);
  if (SH1 - SH0 > 2.9) addJerseys(P, [C.cream, C.clay], C.espresso, SH0 + 2.36, shelfYs[0], zS);
  for (let i = 0; i < 3; i++) mugSpots.push({ x: SH1 - 0.5 + i * 0.13, y: shelfYs[0], z: zS + 0.02 });

  // Shelf 2: mini gloves on stands + rolled scarves.
  const gloveCols: [number, number][] = [[C.orange, C.espresso], [C.sage, C.cream], [C.navy, C.cream], [C.cream, C.orange]];
  gloveCols.forEach(([c, cuff], i) => addGloveOnStand(P, c, cuff, SH0 + 0.22 + i * 0.2, shelfYs[1], zS + 0.04));
  addScarf(P, C.orange, C.cream, SH0 + 1.2, shelfYs[1], zS - 0.02);
  addScarf(P, C.navy, C.mustard, SH0 + 1.2, shelfYs[1] + 0.084, zS - 0.02);
  addScarf(P, C.sage, C.cream, SH0 + 1.48, shelfYs[1], zS - 0.02);
  gloveCols.forEach(([c, cuff], i) => addGloveOnStand(P, c, cuff, SH0 + 1.82 + i * 0.2, shelfYs[1], zS + 0.04, 0.15));
  if (SH1 - SH0 > 2.9) {
    addScarf(P, C.plum, C.cream, SH1 - 0.5, shelfYs[1], zS - 0.02);
    addScarf(P, C.orange, C.navy, SH1 - 0.22, shelfYs[1], zS - 0.02);
  }

  // Shelf 3: goalkeeper history books (upright and stacked) + mugs.
  addBooks(P, [C.navy, C.orange, C.cream, C.sage, C.espresso, C.clay, C.mustard, C.navy], SH0 + 0.12, shelfYs[2], zS, true);
  addBooks(P, [C.orange, C.cream, C.sage], SH0 + 0.82, shelfYs[2], zS, false);
  for (let i = 0; i < 3; i++) mugSpots.push({ x: SH0 + 1.2 + i * 0.13, y: shelfYs[2], z: zS + 0.02 });
  addBooks(P, [C.slate, C.cream, C.plum, C.orange, C.sage, C.navy, C.cream], SH0 + 1.72, shelfYs[2], zS, true);
  addBooks(P, [C.navy, C.mustard, C.cream, C.orange], SH1 - 0.42, shelfYs[2], zS, false);

  // Peg rail with canvas tote bags above the shelving.
  P.box(C.walnut, SH0, 2.52, 0.01, SH1 - SH0, 0.06, 0.03);
  const toteN = Math.max(3, Math.floor((SH1 - SH0) / 0.55));
  const toteCols = [C.orange, C.navy, C.sage, C.plum, C.espresso, C.orange];
  for (let i = 0; i < toteN; i++) addTote(P, toteCols[i % toteCols.length], SH0 + 0.3 + (i * (SH1 - SH0 - 0.6)) / (toteN - 1), 2.5, 0.01);

  // ---- Glass counter with register, just behind the display window ----
  const cx0 = WIN0 + 0.05;
  const cx1 = WIN0 + 0.95;
  const cz0 = IN_D - 0.5;
  const cz1 = IN_D - 0.12;
  P.box(C.walnut, cx0, 0, cz0, cx1 - cx0, 0.62, cz1 - cz0);
  P.box(C.oak, cx0 - 0.02, 0.62, cz0 - 0.02, cx1 - cx0 + 0.04, 0.025, cz1 - cz0 + 0.04);
  // Glass case frame (brass corner posts) with souvenirs inside.
  for (const px of [cx0, cx1 - 0.015]) for (const pz of [cz0, cz1 - 0.015]) P.box(C.brass, px, 0.645, pz, 0.015, 0.28, 0.015);
  P.box(C.brass, cx0, 0.915, cz0, cx1 - cx0, 0.012, cz1 - cz0);
  const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(cx1 - cx0, 0.27, cz1 - cz0), glassMat);
  caseGlass.position.set((cx0 + cx1) / 2, 0.645 + 0.135, (cz0 + cz1) / 2);
  group.add(caseGlass);
  addGlove(P, C.orange, C.cream, cx0 + 0.18, 0.648, (cz0 + cz1) / 2, 0.2);
  addGlove(P, C.navy, C.cream, cx0 + 0.36, 0.648, (cz0 + cz1) / 2, -0.15);
  for (let i = 0; i < 3; i++) P.add(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16), [C.brass, 0x9aa1a6, 0xa86a3a][i], cx0 + 0.58 + i * 0.09, 0.651, (cz0 + cz1) / 2 + 0.04);
  // Register on top.
  P.box(C.espresso, cx1 - 0.36, 0.927, cz0 + 0.06, 0.26, 0.1, 0.22);
  P.add(new THREE.BoxGeometry(0.2, 0.012, 0.1), C.cream, cx1 - 0.23, 1.04, cz0 + 0.2, -0.55, 0, 0);
  P.add(new THREE.BoxGeometry(0.16, 0.1, 0.02), C.walnutDark, cx1 - 0.23, 1.09, cz0 + 0.09, -0.2, 0, 0);
  P.add(new THREE.BoxGeometry(0.13, 0.07, 0.004), 0xd7e3d4, cx1 - 0.23, 1.09, cz0 + 0.102, -0.2, 0, 0);
  // Little card stand of postcards on the counter.
  P.box(C.oak, cx0 + 0.05, 0.927, cz0 + 0.1, 0.16, 0.02, 0.1);

  // ---- Mini ball bin (wooden crate) on the floor behind the counter ----
  {
    // Against the left side wall, mid-room, leaving a clear aisle to the table.
    const bx0 = 0.1;
    const bz0 = 1.32;
    const bw = 0.62;
    const bd = 0.44;
    const bh = 0.42;
    P.box(C.oak, bx0, 0, bz0, bw, 0.03, bd);
    P.box(C.oak, bx0, 0, bz0, bw, bh, 0.025);
    P.box(C.oak, bx0, 0, bz0 + bd - 0.025, bw, bh, 0.025);
    P.box(C.oak, bx0, 0, bz0, 0.025, bh, bd);
    P.box(C.oak, bx0 + bw - 0.025, 0, bz0, 0.025, bh, bd);
    for (const yy of [0.12, 0.28]) {
      P.box(C.walnut, bx0 - 0.003, yy, bz0 + bd - 0.02, bw + 0.006, 0.02, 0.025);
    }
    const ball = ballGeometry(0.075);
    const spots: [number, number, number][] = [
      [0.12, 0.38, 0.12], [0.3, 0.4, 0.11], [0.49, 0.38, 0.13], [0.2, 0.39, 0.3], [0.4, 0.41, 0.31], [0.31, 0.5, 0.21],
    ];
    for (const [ox, oy, oz] of spots) P.addColored(ball, bx0 + ox, oy, bz0 + oz);
    ball.dispose();
    // Brass label plate.
    P.box(C.brass, bx0 + bw / 2 - 0.08, 0.32, bz0 + bd + 0.004, 0.16, 0.05, 0.004);
  }

  // ---- Display table in the middle ----
  {
    // Free-standing in the middle of the room with walk-around aisles on every side.
    const tx0 = L / 2 - 0.5;
    const tx1 = L / 2 + 0.5;
    const tz0 = 1.28;
    const tz1 = 1.84;
    const th = 0.74;
    P.box(C.walnut, tx0, th - 0.04, tz0, tx1 - tx0, 0.04, tz1 - tz0);
    for (const lx of [tx0 + 0.03, tx1 - 0.07]) for (const lz of [tz0 + 0.03, tz1 - 0.07]) P.box(C.walnutDark, lx, 0, lz, 0.04, th - 0.04, 0.04);
    P.box(C.walnutDark, tx0 + 0.05, 0.16, tz0 + 0.05, tx1 - tx0 - 0.1, 0.02, tz1 - tz0 - 0.1);
    const tm = (tz0 + tz1) / 2;
    addJerseys(P, [C.orange, C.cream, C.navy, C.sage], C.espresso, tx0 + 0.18, th, tm);
    addGloveOnStand(P, C.orange, C.espresso, tx0 + 0.42, th, tm - 0.08);
    addGloveOnStand(P, C.sage, C.cream, tx0 + 0.52, th, tm + 0.1, 0.4);
    addBooks(P, [C.navy, C.cream, C.orange], tx1 - 0.18, th, tm - 0.06, false);
    mugSpots.push({ x: tx1 - 0.14, y: th, z: tm + 0.14 });
    mugSpots.push({ x: tx0 + 0.66, y: th, z: tm - 0.12 });
    // Lower shelf: balls and scarves.
    const ball = ballGeometry(0.07);
    P.addColored(ball, tx0 + 0.2, 0.18 + 0.07, tm);
    P.addColored(ball, tx0 + 0.36, 0.18 + 0.07, tm + 0.04);
    ball.dispose();
    addScarf(P, C.orange, C.cream, tx1 - 0.25, 0.18, tm);
  }

  // ---- Postcard spinner rack, beside the doorway ----
  const pcx = Math.min(DOOR0 - 0.45, WIN0 + 1.42);
  const pcz = IN_D - 0.5;
  P.add(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 16), C.walnutDark, pcx, 0.015, pcz);
  P.add(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 8), C.brass, pcx, 0.78, pcz);
  P.add(new THREE.SphereGeometry(0.025, 10, 8), C.brass, pcx, 1.55, pcz);
  const pcTex = postcardTexture();
  const pcMat = new THREE.MeshStandardMaterial({ map: pcTex, roughness: 0.9 });
  const pcGeos: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 4; tier++) {
    const y = 0.62 + tier * 0.24;
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + tier * 0.35 + 0.4;
      const g = new THREE.PlaneGeometry(0.1, 0.15);
      // Pick one quarter of the postcard atlas.
      const q = (k + tier) % 4;
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (q + uv.getX(i)) / 4);
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(pcx + Math.sin(ang) * 0.06, y, pcz + Math.cos(ang) * 0.06),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, ang, 0)),
        new THREE.Vector3(1, 1, 1),
      ));
      pcGeos.push(g);
      P.box(C.brass, pcx + Math.sin(ang) * 0.055 - 0.004, y - 0.08, pcz + Math.cos(ang) * 0.055 - 0.004, 0.008, 0.008, 0.008);
    }
  }
  const pcMesh = new THREE.Mesh(mergeGeometries(pcGeos, false)!, pcMat);
  for (const g of pcGeos) g.dispose();
  group.add(pcMesh);

  // ---- Hanging tee rack on the right side wall (clear of the open door leaf) ----
  const TEE_Z0 = 0.55;
  const TEE_Z1 = Math.min(IN_D - 1.35, 2.0);
  {
    const rx = L - 0.1;
    P.box(C.walnut, L - 0.05, 1.86, TEE_Z0 - 0.05, 0.05, 0.05, 0.04);
    P.box(C.walnut, L - 0.05, 1.86, TEE_Z1, 0.05, 0.05, 0.04);
    P.box(C.brass, rx - 0.012, 1.88, TEE_Z0 - 0.05, 0.024, 0.024, TEE_Z1 - TEE_Z0 + 0.09);
    P.box(C.brass, rx - 0.012 + 0.024, 1.89, TEE_Z0 - 0.05, L - 0.05 - rx - 0.012, 0.012, 0.012);
    P.box(C.brass, rx - 0.012 + 0.024, 1.89, TEE_Z1 + 0.026, L - 0.05 - rx - 0.012, 0.012, 0.012);
    const teeCols = [C.orange, C.cream, C.navy, C.sage, C.espresso, C.mustard, C.plum];
    const nT = Math.max(2, Math.floor((TEE_Z1 - TEE_Z0) / 0.5));
    for (let i = 0; i < nT; i++) {
      const tz = TEE_Z0 + 0.3 + (i * (TEE_Z1 - TEE_Z0 - 0.6)) / Math.max(1, nT - 1);
      const col = teeCols[i % teeCols.length];
      // Tee hung face-out toward the aisle: body, sleeves, collar trim, hanger hook.
      P.box(col, rx - 0.012, 1.2, tz - 0.22, 0.024, 0.56, 0.44);
      P.box(col, rx - 0.011, 1.58, tz - 0.3, 0.022, 0.16, 0.6);
      P.box(col === C.cream ? C.orange : C.cream, rx - 0.016, 1.735, tz - 0.07, 0.026, 0.02, 0.14);
      P.box(C.brass, rx - 0.004, 1.755, tz - 0.004, 0.008, 0.13, 0.008);
    }
  }

  // ---- Enamel pin board on the left side wall, above the ball bin ----
  {
    const pz0 = 1.25;
    const pz1 = 2.15;
    const py0 = 1.18;
    const py1 = 1.84;
    P.box(C.walnut, 0.01, py0 - 0.04, pz0 - 0.04, 0.035, py1 - py0 + 0.08, pz1 - pz0 + 0.08);
    P.box(0xb08a62, 0.045, py0, pz0, 0.012, py1 - py0, pz1 - pz0);
    const pinCols = [C.orange, C.navy, C.sage, C.cream, C.plum, C.mustard, C.espresso, C.brass];
    let k = 0;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const zz = pz0 + 0.09 + col * ((pz1 - pz0 - 0.18) / 5) + (row % 2 ? 0.035 : 0);
        const yy = py0 + 0.1 + row * ((py1 - py0 - 0.2) / 3);
        P.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 14), pinCols[k++ % pinCols.length], 0.063, yy, zz, 0, 0, Math.PI / 2);
        P.add(new THREE.CylinderGeometry(0.017, 0.017, 0.004, 12), C.brass, 0.0705, yy, zz, 0, 0, Math.PI / 2);
      }
    }
  }

  // ---- Mugs (textured bodies merged into one mesh; handles in the solid mesh) ----
  const mugTex = mugTexture();
  {
    const mugMat = new THREE.MeshStandardMaterial({ map: mugTex, roughness: 0.6 });
    const bodies: THREE.BufferGeometry[] = [];
    for (const m of mugSpots) {
      const g = new THREE.CylinderGeometry(0.042, 0.04, 0.1, 16, 1, false);
      // Face the printed "GKHOF" toward the viewer (+z).
      g.rotateY(-Math.PI / 2 + 0.3);
      g.translate(m.x, m.y + 0.05, m.z);
      bodies.push(g);
      P.add(new THREE.TorusGeometry(0.026, 0.007, 6, 10), C.cream, m.x + 0.048, m.y + 0.052, m.z, 0, 0, 0);
      P.add(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 14), 0x6b4a2e, m.x, m.y + 0.098, m.z);
    }
    const mugMesh = new THREE.Mesh(mergeGeometries(bodies, false)!, mugMat);
    for (const g of bodies) g.dispose();
    group.add(mugMesh);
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
    for (const t of [signTex, openTex, mugTex]) (t.userData as { redraw?: () => void }).redraw?.();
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
    box(SH0 - 0.02, SH1 + 0.02, 0, SH_D + 0.04), // back-wall shelving
    box(cx0 - 0.03, cx1 + 0.03, cz0 - 0.03, cz1 + 0.03), // glass counter
    box(L / 2 - 0.52, L / 2 + 0.52, 1.26, 1.86), // display table
    box(0.08, 0.74, 1.3, 1.78), // ball bin
    box(pcx - 0.17, pcx + 0.17, pcz - 0.17, pcz + 0.17), // postcard spinner
    box(L - 0.2, L, TEE_Z0 - 0.06, TEE_Z1 + 0.06), // tee rack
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
export function showGiftShopToast(host: HTMLElement): void {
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
    el.innerHTML = "<b>Museum Shop</b><span>Souvenir gloves, scarves, mugs and keeper history books \u2014 step inside and browse!</span>";
    host.append(el);
  }
  const node = el;
  requestAnimationFrame(() => node.classList.add("is-on"));
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove("is-on"), 2800);
}
