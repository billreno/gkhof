import * as THREE from "three";
import {
  ARCHIVE_DIVIDER_WALL_SEGMENTS,
  ARCHIVE_MONOLITHS,
  ARCHIVE_PARTITION_WALLS,
  ARCHIVE_PATH_BEZIERS,
  ARCHIVE_PATH_START,
  ARCHIVE_SIDE_ROOMS,
  svgToArchiveUV,
  type ArchiveMonolithSpec,
} from "./americanArchiveData";

/**
 * Central Everybody Soccer Lobby + American Goalkeeping Archive (Phase 1 architectural shell).
 *
 * Built in the entrance doorway's own coordinate frame anchored at s = ENTRANCE_S (-5.88):
 *   u = along the entrance wall (+u = visitor's LEFT when facing into the museum)
 *   v = perpendicular to the entrance wall (+v = OUTWARD toward parking lot, -v = INWARD)
 *
 * Local Three.js group axes (with rotation.y = atan2(-ef.tx, -ef.tz)):
 *   local +Z = +v (outward)
 *   local +X = -u (visitor's right)
 *   local +Y = +y (up)
 */

export interface ArchiveFrame {
  x: number;
  z: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
}

export type ArchiveObstacle = {
  x: number;
  z: number;
  hx: number;
  hz: number;
  yaw: number;
  ellipse?: boolean;
};

export const ARCHIVE_LAYOUT = {
  // Central Everybody Soccer Lobby (Option A: 6.0 m deep out front of s = -5.88)
  LOBBY_U_CENTER: 5.575,
  LOBBY_U_MIN: -3.25,
  LOBBY_U_MAX: 14.4,
  LOBBY_V_BACK: 0.0,
  LOBBY_V_FRONT: 6.0,
  WALL_T: 0.25,

  // Shifted front parking / landscaping origin offset relative to ENTRANCE_S
  PARKING_SHIFT_U: 5.575,
  PARKING_SHIFT_V: 6.0,

  // Main exterior doors (centered on lobby front wall v = 6.0)
  EXT_DOOR_W: 3.8,
  EXT_DOOR_CLEAR_W: 2.4,
  EXT_DOOR_H: 2.55,

  // Right interior portal -> Women's Goalkeeper Hall of Fame (aligns with entranceWall DOOR_W = 3.8 at u = 0)
  RIGHT_DOOR_U: 0.0,
  RIGHT_DOOR_W: 3.8,
  RIGHT_DOOR_H: 2.68,

  // Left interior portal -> American Goalkeeping Archive (symmetric at u = +11.15)
  LEFT_DOOR_U: 11.15,
  LEFT_DOOR_W: 3.6,
  LEFT_DOOR_H: 2.68,

  // Portal vestibule connecting lobby (v = 0) to Archive shell (v = -2.0)
  PORTAL_U_MIN: 9.35,
  PORTAL_U_MAX: 12.95,
  PORTAL_V_MIN: -2.0,
  PORTAL_V_MAX: 0.0,

  // American Goalkeeping Archive outer shell (24.0 m x 23.0 m = 552 m^2)
  ARCH_U_MIN: 9.4,
  ARCH_U_MAX: 33.4,
  ARCH_V_MIN: -25.0,
  ARCH_V_MAX: -2.0,
  ARCH_CENTER_U: 21.4,
  ARCH_CENTER_V: -13.5,

  // Central skylight well over the Braided Ring core
  SKYLIGHT_HALF: 4.1,

  // Vertical datums matching src/hofRoof.ts
  CEILING: 3.68,
  FRIEZE_BOT: 3.67,
  SOFFIT_Y: 4.4,
  EAVE_TOP: 4.66,
  PARAPET_TOP: 5.02,
  COPING_TOP: 5.08,
  RIDGE_RISE: 0.62,
  OVERHANG: 0.76,

  // Player spawn (Billy t835u: "i want to start outside the building from now on"): on the central
  // front approach walkway, 6.5 m straight out from the main sliding entrance doors, facing them
  // and the exterior "Goalkeeper Hall of Fame" sign. Centred on the lobby door axis (u = 5.575).
  SPAWN_U: 5.575,
  SPAWN_V: 12.5,
} as const;

export const EVERYBODY_SOCCER_PLAQUE_COPY = {
  heading: "EVERYBODY SOCCER",
  subhead: "EST. 2013  ·  CELEBRATING THE ART & HISTORY OF GOALKEEPING",
  body1:
    "Founded by Bill Reno in 2013, Everybody Soccer is dedicated to chronicling goalkeeping—shining a light on the lesser-known yet essential contributions that have shaped the position.",
  body2: "This facility brings together two companion wings under one roof:",
  leftTitle: "←  AMERICAN GOALKEEPING ARCHIVE",
  leftDesc:
    "A home for American goalkeeping history, centered on the U.S. Top 100 and the threads connecting keepers from past to present.",
  rightTitle: "WOMEN'S GOALKEEPER HALL OF FAME  →",
  rightDesc:
    "Honoring the pioneers, icons, championships, and research archives of women's goalkeeping worldwide.",
  footer: "Full introductory essay coming soon.",
} as const;

export interface ArchiveMonolithSpot {
  id: string;
  title: string;
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export interface AmericanArchiveBuild {
  group: THREE.Group;
  /** Animate the automatic sliding main exterior doors from the visitor position. */
  update: (dt: number, pos: { x: number; z: number }) => void;
  obstacles: ArchiveObstacle[];
  pickables: THREE.Object3D[];
  monolithSpots: ArchiveMonolithSpot[];
  walkable: (wx: number, wz: number) => boolean;
  blocksExterior: (wx: number, wz: number) => boolean;
  spawnWorld: { x: number; z: number; yaw: number };
  parkingOrigin: { x: number; z: number };
  footprintPolysWorld: { x: number; z: number }[][];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function canvasTex(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function wrapText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
): number {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, cy);
      line = w;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) {
    g.fillText(line, x, cy);
    cy += lineH;
  }
  return cy;
}

/** Matte cool-warm limestone terrazzo texture for the Archive floor. */
function archiveFloorTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = "#cfc9be";
  g.fillRect(0, 0, 512, 512);
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = "rgba(92,88,82,0.16)";
  g.lineWidth = 2;
  g.strokeRect(1, 1, 254, 254);
  g.strokeRect(257, 1, 254, 254);
  g.strokeRect(1, 257, 254, 254);
  g.strokeRect(257, 257, 254, 254);
  const specks = ["rgba(72,82,94,0.16)", "rgba(245,242,235,0.22)", "rgba(138,118,88,0.14)"];
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = specks[i % specks.length];
    g.fillRect(rnd() * 512, rnd() * 512, 1.5 + rnd() * 2.5, 1.5 + rnd() * 2.5);
  }
  const t = canvasTex(c, true);
  t.repeat.set(8, 8);
  return t;
}

/** Smooth medium-walnut wide-plank floor for the plaque side of the Central Everybody Soccer Lobby. */
function lobbyWalnutFloorTexture(): THREE.CanvasTexture {
  const W = 1024;
  const Hh = 1024;
  const [c, g] = makeCanvas(W, Hh);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Texture spans 4.8 m x 4.8 m: 6 wide planks of 0.80 m, staggered end joints every 2.4 m.
  const ROWS = 6;
  const ph = Hh / ROWS;
  const tones = ["#7a5538", "#80593b", "#75502f", "#7d5739", "#835c3d", "#785334"];
  for (let r = 0; r < ROWS; r++) {
    const y0 = r * ph;
    g.fillStyle = tones[r % tones.length];
    g.fillRect(0, y0, W, ph);
    // Soft lengthwise grain: long, low-contrast streaks.
    for (let i = 0; i < 46; i++) {
      const y = y0 + 3 + rnd() * (ph - 6);
      const light = rnd() < 0.45;
      g.strokeStyle = light ? "rgba(176,132,92," + (0.05 + rnd() * 0.07).toFixed(3) + ")" : "rgba(62,40,24," + (0.05 + rnd() * 0.08).toFixed(3) + ")";
      g.lineWidth = 0.8 + rnd() * 1.6;
      g.beginPath();
      const x0 = rnd() * W;
      g.moveTo(x0, y);
      g.bezierCurveTo(x0 + W * 0.3, y + (rnd() - 0.5) * 3, x0 + W * 0.6, y + (rnd() - 0.5) * 3, x0 + W, y);
      g.stroke();
    }
    // Staggered end joints.
    const jx = ((r % 2) * 0.5 + 0.25) * W;
    g.fillStyle = "rgba(48,30,18,0.32)";
    g.fillRect(jx - 1, y0, 2, ph);
    // Long seam between planks with a faint lighter lip.
    g.fillStyle = "rgba(44,28,16,0.38)";
    g.fillRect(0, y0, W, 1.6);
    g.fillStyle = "rgba(190,146,104,0.12)";
    g.fillRect(0, y0 + 1.6, W, 1.2);
  }
  const t = canvasTex(c, true);
  t.anisotropy = 8;
  return t;
}

/** Airy pale warm-ivory speckled terrazzo (subtle low-contrast flecks, smooth museum finish). */
export function paleTerrazzoTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = "#e6e1d6";
  g.fillRect(0, 0, S, S);
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const flecks = ["rgba(176,168,154,0.34)", "rgba(196,186,170,0.30)", "rgba(250,248,242,0.55)", "rgba(160,156,146,0.22)", "rgba(186,172,150,0.26)"];
  // Draw across the edges too so the tile repeats seamlessly.
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const w = 1.2 + rnd() * 2.6;
    const h = 1.0 + rnd() * 2.2;
    g.fillStyle = flecks[Math.floor(rnd() * flecks.length)];
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) g.fillRect(x + dx, y + dy, w, h);
  }
  const t = canvasTex(c, true);
  t.anisotropy = 8;
  return t;
}

/** Big Everybody Soccer lobby wall plaque texture (Montserrat + clean editorial hierarchy). */
function drawEverybodySoccerPlaque(): THREE.CanvasTexture {
  const W = 2048;
  const H = 1090;
  const [c, g] = makeCanvas(W, H);

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#f6f1e7");
  bg.addColorStop(1, "#ede6d8");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = "#8f744b";
  g.lineWidth = 6;
  g.strokeRect(38, 38, W - 76, H - 76);
  g.strokeStyle = "rgba(143,116,75,0.45)";
  g.lineWidth = 2;
  g.strokeRect(52, 52, W - 104, H - 104);

  const SANS = '"Montserrat", "Helvetica Neue", Arial, sans-serif';
  const BODY = '"Georgia", "EB Garamond", serif';
  g.textAlign = "center";
  g.textBaseline = "top";

  g.fillStyle = "#1e2731";
  g.font = "700 84px " + SANS;
  g.fillText(EVERYBODY_SOCCER_PLAQUE_COPY.heading, W / 2, 92);

  g.fillStyle = "#5e4726";
  g.font = "600 26px " + SANS;
  g.fillText(EVERYBODY_SOCCER_PLAQUE_COPY.subhead, W / 2, 198);

  g.fillStyle = "#8f744b";
  g.fillRect(W / 2 - 140, 248, 280, 3);

  g.fillStyle = "#1d1c19";
  g.font = "400 36px " + BODY;
  let y = wrapText(g, EVERYBODY_SOCCER_PLAQUE_COPY.body1, W / 2, 286, W - 260, 52);
  g.font = "600 30px " + SANS;
  g.fillStyle = "#36424f";
  y = wrapText(g, EVERYBODY_SOCCER_PLAQUE_COPY.body2, W / 2, y + 22, W - 280, 44);

  const boxY = y + 36;
  const boxH = 310;
  const gap = 56;
  const boxW = (W - 220 - gap) / 2;
  const leftX = 110;
  const rightX = leftX + boxW + gap;

  g.fillStyle = "#263445";
  g.fillRect(leftX, boxY, boxW, boxH);
  g.strokeStyle = "#9a7b4c";
  g.lineWidth = 3;
  g.strokeRect(leftX + 10, boxY + 10, boxW - 20, boxH - 20);
  g.fillStyle = "#f2ebe0";
  g.font = "700 31px " + SANS;
  g.fillText(EVERYBODY_SOCCER_PLAQUE_COPY.leftTitle, leftX + boxW / 2, boxY + 42);
  g.fillStyle = "#d5dce4";
  g.font = "400 28px " + BODY;
  wrapText(g, EVERYBODY_SOCCER_PLAQUE_COPY.leftDesc, leftX + boxW / 2, boxY + 108, boxW - 76, 42);

  g.fillStyle = "#2d3c30";
  g.fillRect(rightX, boxY, boxW, boxH);
  g.strokeStyle = "#b8914a";
  g.lineWidth = 3;
  g.strokeRect(rightX + 10, boxY + 10, boxW - 20, boxH - 20);
  g.fillStyle = "#f5efe2";
  g.font = "700 31px " + SANS;
  g.fillText(EVERYBODY_SOCCER_PLAQUE_COPY.rightTitle, rightX + boxW / 2, boxY + 42);
  g.fillStyle = "#dce3d6";
  g.font = "400 28px " + BODY;
  wrapText(g, EVERYBODY_SOCCER_PLAQUE_COPY.rightDesc, rightX + boxW / 2, boxY + 108, boxW - 76, 42);

  g.fillStyle = "#4f493f";
  g.font = "italic 400 24px " + BODY;
  g.fillText(EVERYBODY_SOCCER_PLAQUE_COPY.footer, W / 2, boxY + boxH + 46);

  return canvasTex(c);
}

/** Architectural transom / portal header sign in Montserrat Bold. */
function drawPortalSign(text: string, bgHex: string, fgHex: string, accentHex: string): THREE.CanvasTexture {
  const [c, g] = makeCanvas(1400, 220);
  g.fillStyle = bgHex;
  g.fillRect(0, 0, 1400, 220);
  g.strokeStyle = accentHex;
  g.lineWidth = 6;
  g.strokeRect(14, 14, 1372, 192);
  g.fillStyle = fgHex;
  let signPx = 54;
  g.font = '700 ' + signPx + 'px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  while (g.measureText(text).width > 1240 && signPx > 30) {
    signPx -= 1;
    g.font = '700 ' + signPx + 'px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 700, 114);
  return canvasTex(c);
}

/** Understated Archive entry pedestal sign (zero fabricated keeper info). */
function drawArchivePedestalSign(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(1024, 640);
  g.fillStyle = "#222f3e";
  g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = "#9a7b4c";
  g.lineWidth = 8;
  g.strokeRect(24, 24, 976, 592);
  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillStyle = "#f2ece1";
  g.font = '700 44px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  g.fillText("AMERICAN GOALKEEPING", 512, 84);
  g.fillText("ARCHIVE", 512, 142);
  g.fillStyle = "#9a7b4c";
  g.fillRect(362, 220, 300, 3);
  g.fillStyle = "#d4dce6";
  g.font = '400 34px "Georgia", serif';
  wrapText(
    g,
    "Curated exhibit & Top 100 pairings in development.",
    512,
    274,
    800,
    50,
  );
  g.fillStyle = "#9aa7b8";
  g.font = '600 24px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  g.fillText("THE BRAIDED RING  ·  PAST TO PRESENT", 512, 490);
  return canvasTex(c);
}

/** Build a flat ribbon geometry along a closed 2D loop in local (x=-u, z=v) at height y. */
/** High-contrast museum reading plaque texture for an Archive monolith. */
function drawMonolithPlaque(spec: ArchiveMonolithSpec): THREE.CanvasTexture {
  const W = 512;
  const H = 680;
  const [c, g] = makeCanvas(W, H);
  const isRed = spec.series === "red";
  const accentHex = isRed ? "#7c3530" : "#325343";
  const accentLight = isRed ? "#9e4d47" : "#4a735f";

  // Warm museum parchment reading field
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#f7f2e7");
  bg.addColorStop(1, "#eee7d8");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Top series color header band
  g.fillStyle = accentHex;
  g.fillRect(0, 0, W, 86);
  g.fillStyle = "#b5914f";
  g.fillRect(0, 86, W, 5);

  // Subtle brass inner hairline frame
  g.strokeStyle = "rgba(181, 145, 79, 0.55)";
  g.lineWidth = 3;
  g.strokeRect(18, 108, W - 36, H - 126);

  const SANS = '"Montserrat", "Helvetica Neue", Arial, sans-serif';
  const BODY = '"Georgia", "EB Garamond", serif';

  // Badge inside colored top band
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f7f2e7";
  let badgePx = 21;
  g.font = "700 " + badgePx + "px " + SANS;
  while (g.measureText(spec.badge).width > W - 44 && badgePx > 14) {
    badgePx -= 1;
    g.font = "700 " + badgePx + "px " + SANS;
  }
  g.fillText(spec.badge, W / 2, 44);

  // Title
  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillStyle = "#1f1b16";
  g.font = "700 31px " + SANS;
  let y = wrapText(g, spec.title, W / 2, 134, W - 68, 39);

  // Subtitle
  g.fillStyle = accentLight;
  g.font = "600 18px " + SANS;
  y = wrapText(g, spec.subtitle.toUpperCase(), W / 2, y + 10, W - 76, 25);

  // Divider rule
  g.fillStyle = "#b5914f";
  g.fillRect(W / 2 - 58, y + 14, 116, 2.5);
  y += 34;

  // Body paragraphs (left-aligned for clean museum reading)
  g.textAlign = "left";
  g.fillStyle = "#2b251e";
  const bodyPx = spec.role === "intro" ? 21 : 22;
  const bodyLh = spec.role === "intro" ? 31 : 33;
  g.font = "400 " + bodyPx + "px " + BODY;
  for (const para of spec.paragraphs) {
    const words = para.split(" ");
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (g.measureText(test).width > W - 84 && line) {
        if (y < H - 72) g.fillText(line, 42, y);
        y += bodyLh;
        line = w;
      } else {
        line = test;
      }
    }
    if (line && y < H - 72) {
      g.fillText(line, 42, y);
      y += bodyLh;
    }
    y += 14;
  }

  // Bottom click-to-read cue
  g.textAlign = "center";
  g.fillStyle = "#7a6646";
  g.font = "600 15px " + SANS;
  g.fillText("CLICK OR TAP TO READ IN FULL", W / 2, H - 46);

  const tex = canvasTex(c);
  tex.anisotropy = 8;
  return tex;
}

/** Subtle brass-framed doorway header plaque for the 4 left-side Archive rooms. */
function drawArchiveRoomPlaque(label: string): THREE.CanvasTexture {
  const W = 640;
  const H = 128;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#4a3424";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 6;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.fillStyle = "#f4efe4";
  g.font = '700 34px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, W / 2, H / 2 + 2);
  const tex = canvasTex(c);
  tex.anisotropy = 8;
  return tex;
}

/** Flat closed-loop ribbon strip geometry along 2D (localX, localZ) points at height y. */
function closedRibbonGeo(pts: { x: number; z: number }[], width: number, y: number): THREE.BufferGeometry {
  const halfW = width / 2;
  const n = pts.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    pos.push(cur.x + nx * halfW, y, cur.z + nz * halfW);
    pos.push(cur.x - nx * halfW, y, cur.z - nz * halfW);
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = ((i + 1) % n) * 2;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Flat open-curve ribbon strip geometry along 2D (localX, localZ) points at height y. */
function openRibbonGeo(pts: { x: number; z: number }[], width: number, y: number): THREE.BufferGeometry {
  const halfW = width / 2;
  const n = pts.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const cur = pts[i];
    const next = pts[Math.min(n - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    pos.push(cur.x + nx * halfW, y, cur.z + nz * halfW);
    pos.push(cur.x - nx * halfW, y, cur.z - nz * halfW);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    const b = (i + 1) * 2;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function braidedRibbonGeo(
  centerU: number,
  centerV: number,
  meanR: number,
  amp: number,
  sign: 1 | -1,
  halfW: number,
  y: number,
  segs = 180,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const pts: { x: number; z: number }[] = [];
  for (let i = 0; i < segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    const r = meanR + sign * amp * Math.sin(3 * th);
    const u = centerU + Math.cos(th) * r;
    const v = centerV + Math.sin(th) * r;
    pts.push({ x: -u, z: v });
  }
  for (let i = 0; i < segs; i++) {
    const prev = pts[(i - 1 + segs) % segs];
    const cur = pts[i];
    const next = pts[(i + 1) % segs];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    pos.push(cur.x + nx * halfW, y, cur.z + nz * halfW);
    pos.push(cur.x - nx * halfW, y, cur.z - nz * halfW);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = ((i + 1) % segs) * 2;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildAmericanArchive(ef: ArchiveFrame): AmericanArchiveBuild {
  const L = ARCHIVE_LAYOUT;
  const group = new THREE.Group();
  group.name = "american-goalkeeping-archive";
  group.position.set(ef.x, 0, ef.z);
  const groupYaw = Math.atan2(-ef.tx, -ef.tz);
  group.rotation.y = groupYaw;

  const toWorld = (u: number, v: number) => ({
    x: ef.x + ef.lx * u - ef.tx * v,
    z: ef.z + ef.lz * u - ef.tz * v,
  });
  const toUV = (wx: number, wz: number) => {
    const dx = wx - ef.x;
    const dz = wz - ef.z;
    return { u: dx * ef.lx + dz * ef.lz, v: dx * -ef.tx + dz * -ef.tz };
  };

  // Materials
  const lobbyWallMat = new THREE.MeshBasicMaterial({ color: 0x5a5d45 }); // moody olive-pine lobby walls, softly dimmed (Billy t818u/t821u, Combo B; was 0x8c8273 taupe)
  const archiveWallMat = new THREE.MeshBasicMaterial({ color: 0xefe8da }); // Combo B warm ivory gallery walls
  const archiveWalnutMat = new THREE.MeshBasicMaterial({ color: 0x4a3424 }); // Combo B walnut baseboards & trim
  const monolithRedMat = new THREE.MeshBasicMaterial({ color: 0x7c3530 }); // muted museum oxblood-crimson (Era A)
  const monolithGreenMat = new THREE.MeshBasicMaterial({ color: 0x325343 }); // muted museum forest-sage (Era B)
  const plinthMat = new THREE.MeshBasicMaterial({ color: 0x382e26 }); // recessed dark bronze-walnut plinth
  const slateAccentMat = new THREE.MeshBasicMaterial({ color: 0x2c3b4d });
  const ceilingLobbyMat = new THREE.MeshBasicMaterial({ color: 0x87815f }); // recessed pale-sage central lobby ceiling (Billy t821u; was 0x7d766b)
  const ceilingArchMat = new THREE.MeshBasicMaterial({ color: 0xf0eee8 });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x3b2b20 });
  const bronzeMat = new THREE.MeshBasicMaterial({ color: 0x8f744b });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xb5914f });
  const metalDoorMat = new THREE.MeshBasicMaterial({ color: 0x2c2825 });
  const glassDoorMat = new THREE.MeshBasicMaterial({
    color: 0xc9d9df,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const skylightGlassMat = new THREE.MeshBasicMaterial({
    color: 0xdcebf5,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const extStoneMat = new THREE.MeshBasicMaterial({ color: 0xdccfb8 });
  const extFootingMat = new THREE.MeshBasicMaterial({ color: 0xc4965a });
  const friezeMat = new THREE.MeshBasicMaterial({ color: 0xd6c9b1 });
  const soffitMat = new THREE.MeshBasicMaterial({ color: 0x4a3a2c });
  const fasciaMat = new THREE.MeshBasicMaterial({ color: 0xe2d7c2 });
  const parapetMat = new THREE.MeshBasicMaterial({ color: 0xdccfb8 });
  const copingMat = new THREE.MeshBasicMaterial({ color: 0x3a332e });
  const slateRoofMat = new THREE.MeshBasicMaterial({ color: 0x8d8578 });

  const addBox = (
    u0: number,
    u1: number,
    y0: number,
    y1: number,
    v0: number,
    v1: number,
    mat: THREE.Material,
    name?: string,
  ) => {
    const w = Math.abs(u1 - u0);
    const h = Math.abs(y1 - y0);
    const d = Math.abs(v1 - v0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(-(u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
    if (name) m.name = name;
    group.add(m);
    return m;
  };

  const obstacles: ArchiveObstacle[] = [];
  const pickables: THREE.Object3D[] = [];
  const monolithSpots: ArchiveMonolithSpot[] = [];
  const addColliderUV = (u0: number, u1: number, v0: number, v1: number) => {
    const c = toWorld((u0 + u1) / 2, (v0 + v1) / 2);
    obstacles.push({
      x: c.x,
      z: c.z,
      hx: Math.abs(u1 - u0) / 2,
      hz: Math.abs(v1 - v0) / 2,
      yaw: groupYaw,
    });
  };

  // =========================================================================
  // 1. CENTRAL EVERYBODY SOCCER LOBBY (u: -3.25..14.40, v: 0.0..6.0)
  // =========================================================================
  const T = L.WALL_T;
  const H = L.CEILING;

  // Lobby floor (Billy t821u, Combo B): smooth medium-walnut wide planks on the plaque side, sweeping
  // across a curved slim sage-and-brass inlay into pale speckled terrazzo that leads out through the
  // Women's Hall doorway (u = 0) into the curved hall. Both floor patches sit at the old floor height
  // (y = 0.001) and share the curve exactly, so they neither overlap nor leave a gap.
  {
    const uA = L.LOBBY_U_MIN + T; // -3.00 interior faces
    const uB = L.LOBBY_U_MAX - T; // 14.15
    const vA = 0.0;
    const vB = L.LOBBY_V_FRONT - 0.01; // 5.99
    // Boundary u(v): terrazzo on the low-u (Women's Hall doorway) side, walnut toward the plaque.
    const curveU = (v: number) => {
      const t = (v - vA) / (vB - vA);
      return 2.62 + 0.5 * Math.sin(Math.PI * Math.pow(t, 0.85)) - 0.42 * t;
    };
    const N = 96;
    const vs: number[] = [];
    for (let i = 0; i <= N; i++) vs.push(vA + ((vB - vA) * i) / N);
    const Y = 0.001;
    const PLANK_M = 4.8; // walnut texture tile (6 planks of 0.8 m)
    const TERR_M = 2.4; // terrazzo texture tile
    const buildPatch = (side: "walnut" | "terrazzo") => {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (const v of vs) {
        const uc = curveU(v);
        const u0 = side === "terrazzo" ? uA : uc;
        const u1 = side === "terrazzo" ? uc : uB;
        const tile = side === "walnut" ? PLANK_M : TERR_M;
        for (const u of [u0, u1]) {
          pos.push(-u, Y, v);
          // Walnut planks run along u (parallel to the plaque wall).
          if (side === "walnut") uv.push(u / tile, v / tile);
          else uv.push(u / tile, v / tile);
        }
      }
      for (let i = 0; i < N; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mat = new THREE.MeshBasicMaterial({
        map: side === "walnut" ? lobbyWalnutFloorTexture() : paleTerrazzoTexture(),
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(geo, mat);
      m.name = side === "walnut" ? "central-lobby-floor-walnut" : "central-lobby-floor-terrazzo";
      group.add(m);
    };
    buildPatch("walnut");
    buildPatch("terrazzo");

    // Curved inlay strip: muted sage band edged by two slim brass lines, 2 mm above the floor.
    {
      const YI = 0.003;
      const bands: [number, number, number, string][] = [
        [-0.075, -0.057, 0xb5914f, "lobby-floor-inlay-brass-a"],
        [-0.057, 0.057, 0x7f8a72, "lobby-floor-inlay-sage"],
        [0.057, 0.075, 0xb5914f, "lobby-floor-inlay-brass-b"],
      ];
      for (const [o0, o1, col, nm] of bands) {
        const pos: number[] = [];
        const idx: number[] = [];
        for (const v of vs) {
          const uc = curveU(v);
          pos.push(-(uc + o0), YI, v, -(uc + o1), YI, v);
        }
        for (let i = 0; i < N; i++) {
          const a = i * 2;
          idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
        m.name = nm;
        group.add(m);
      }
    }
  }

  // Lobby ceiling
  {
    const cl = new THREE.Mesh(
      new THREE.PlaneGeometry(L.LOBBY_U_MAX - L.LOBBY_U_MIN, L.LOBBY_V_FRONT),
      ceilingLobbyMat,
    );
    cl.rotation.x = Math.PI / 2;
    cl.position.set(-(L.LOBBY_U_MIN + L.LOBBY_U_MAX) / 2, H, L.LOBBY_V_FRONT / 2);
    group.add(cl);
  }

  // Walnut ceiling beams framing the recessed pale-sage centre plane, and a slim dark track rail
  // carrying the two plaque spotlights (Billy t821u). All pieces touch the ceiling plane (top at H).
  {
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x4a3424 });
    const u0 = L.LOBBY_U_MIN + T;
    const u1 = L.LOBBY_U_MAX - T;
    const vF = L.LOBBY_V_FRONT - T; // 5.75 interior face of the front wall
    const BW = 0.34; // beam width
    const BD = 0.16; // beam drop below the ceiling
    const yb = H - BD;
    addBox(u0, u1, yb, H, 0.12, 0.12 + BW, beamMat, "lobby-ceiling-beam-back");
    addBox(u0, u1, yb, H, vF - BW, vF, beamMat, "lobby-ceiling-beam-front");
    addBox(u0, u0 + BW, yb, H, 0.12, vF, beamMat, "lobby-ceiling-beam-left");
    addBox(u1 - BW, u1, yb, H, 0.12, vF, beamMat, "lobby-ceiling-beam-right");
    // Slim dark track rail: runs along u in front of the plaque, its top seated into the ceiling.
    const pU = L.LOBBY_U_CENTER;
    addBox(pU - 1.75, pU + 1.75, H - 0.045, H, 1.555, 1.605, metalDoorMat, "lobby-track-rail");
  }

  // Lobby side walls
  addBox(L.LOBBY_U_MIN, L.LOBBY_U_MIN + T, 0, H, 0, L.LOBBY_V_FRONT, extStoneMat);
  addBox(L.LOBBY_U_MIN + T - 0.02, L.LOBBY_U_MIN + T + 0.01, 0, H, 0.02, L.LOBBY_V_FRONT - 0.02, lobbyWallMat);
  addBox(L.LOBBY_U_MIN + T + 0.01, L.LOBBY_U_MIN + T + 0.03, 0, 0.16, 0.02, L.LOBBY_V_FRONT - 0.02, walnutMat);
  addBox(L.LOBBY_U_MIN - 0.01, L.LOBBY_U_MIN + 0.02, 0, 0.16, 0, L.LOBBY_V_FRONT, extFootingMat);

  addBox(L.LOBBY_U_MAX - T, L.LOBBY_U_MAX, 0, H, 0, L.LOBBY_V_FRONT, extStoneMat);
  addBox(L.LOBBY_U_MAX - T - 0.01, L.LOBBY_U_MAX - T + 0.02, 0, H, 0.02, L.LOBBY_V_FRONT - 0.02, lobbyWallMat);
  addBox(L.LOBBY_U_MAX - T - 0.03, L.LOBBY_U_MAX - T - 0.01, 0, 0.16, 0.02, L.LOBBY_V_FRONT - 0.02, walnutMat);
  addBox(L.LOBBY_U_MAX - 0.02, L.LOBBY_U_MAX + 0.01, 0, 0.16, 0, L.LOBBY_V_FRONT, extFootingMat);

  // Lobby front exterior wall (v = 5.75..6.0) with centered Main Exterior Glass Doors
  const extDoorL = L.LOBBY_U_CENTER + L.EXT_DOOR_W / 2;
  const extDoorR = L.LOBBY_U_CENTER - L.EXT_DOOR_W / 2;
  addBox(L.LOBBY_U_MIN, extDoorR, 0, H, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT, extStoneMat);
  addBox(L.LOBBY_U_MIN + T, extDoorR, 0, H, L.LOBBY_V_FRONT - T - 0.01, L.LOBBY_V_FRONT - T + 0.01, lobbyWallMat);
  addBox(L.LOBBY_U_MIN, extDoorR, 0, 0.16, L.LOBBY_V_FRONT - 0.01, L.LOBBY_V_FRONT + 0.01, extFootingMat);
  addBox(extDoorL, L.LOBBY_U_MAX, 0, H, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT, extStoneMat);
  addBox(extDoorL, L.LOBBY_U_MAX - T, 0, H, L.LOBBY_V_FRONT - T - 0.01, L.LOBBY_V_FRONT - T + 0.01, lobbyWallMat);
  addBox(extDoorL, L.LOBBY_U_MAX, 0, 0.16, L.LOBBY_V_FRONT - 0.01, L.LOBBY_V_FRONT + 0.01, extFootingMat);
  addBox(extDoorR, extDoorL, L.EXT_DOOR_H, H, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT, extStoneMat);
  addBox(extDoorR, extDoorL, L.EXT_DOOR_H, H, L.LOBBY_V_FRONT - T - 0.01, L.LOBBY_V_FRONT - T + 0.01, lobbyWallMat);
  // Interior brown footer trim on the front wall (inside face), both sides of the doorway.
  addBox(L.LOBBY_U_MIN + T, extDoorR, 0, 0.16, L.LOBBY_V_FRONT - T - 0.03, L.LOBBY_V_FRONT - T - 0.01, walnutMat, "lobby-front-trim-right");
  addBox(extDoorL, L.LOBBY_U_MAX - T, 0, 0.16, L.LOBBY_V_FRONT - T - 0.03, L.LOBBY_V_FRONT - T - 0.01, walnutMat, "lobby-front-trim-left");

  // Main exterior automatic sliding glass doors (proximity-triggered, slide into side pockets).
  let slidingUpdate: (dt: number, wx: number, wz: number) => void = () => {};
  {
    const sideW = (L.EXT_DOOR_W - L.EXT_DOOR_CLEAR_W) / 2;
    const dV = L.LOBBY_V_FRONT - T / 2;
    const leafV = L.LOBBY_V_FRONT - T - 0.075; // 5.675, on the lobby side of the interior wall face (5.75)
    // Sliding-leaf vertical datums (Billy t804u): the leaves now run from the floor up behind the
    // black header bar, and overlap the sidelight mullions, so no gap shows inside the frame.
    const leafBot = 0.0;
    const leafTop = L.EXT_DOOR_H - 0.05; // 2.50, tucked 0.03 m behind the header (header bottom 2.47)
    addBox(extDoorR, extDoorR + 0.08, 0, L.EXT_DOOR_H, dV - 0.06, dV + 0.06, metalDoorMat);
    addBox(extDoorL - 0.08, extDoorL, 0, L.EXT_DOOR_H, dV - 0.06, dV + 0.06, metalDoorMat);
    addBox(extDoorR, extDoorL, L.EXT_DOOR_H - 0.08, L.EXT_DOOR_H, dV - 0.06, dV + 0.06, metalDoorMat);
    addBox(extDoorR + sideW - 0.05, extDoorR + sideW, 0, L.EXT_DOOR_H, dV - 0.05, dV + 0.05, metalDoorMat);
    addBox(extDoorL - sideW, extDoorL - sideW + 0.05, 0, L.EXT_DOOR_H, dV - 0.05, dV + 0.05, metalDoorMat);
    addBox(extDoorR + 0.08, extDoorR + sideW - 0.05, 0.08, L.EXT_DOOR_H - 0.08, dV - 0.01, dV + 0.01, glassDoorMat);
    addBox(extDoorL - sideW + 0.05, extDoorL - 0.08, 0.08, L.EXT_DOOR_H - 0.08, dV - 0.01, dV + 0.01, glassDoorMat);

    // Billy t808u: the interior side "pockets" (flat bronze back panels floating 0.17 m above the
    // floor, thin hanging end strips, and a bronze header rail running 1.3 m past the frame on each
    // side) read as blobby slabs. Replaced by a crisp full-height surround seated on the floor.
    const trackU0 = extDoorR;
    const trackU1 = extDoorL;
    addBox(trackU0, trackU1, 0.0, 0.018, leafV - 0.05, leafV + 0.05, metalDoorMat, "sliding-door-floor-track");

    // Interior entrance surround: dark anodized frame members on the lobby face, floor to header.
    const surV0 = L.LOBBY_V_FRONT - T - 0.045; // 5.705, lobby-side face of the surround
    const surV1 = L.LOBBY_V_FRONT - T + 0.002; // 5.752, seated into the interior wall face (5.75)
    const surTop = L.EXT_DOOR_H + 0.07; // 2.62
    const pilW = 0.09;
    addBox(extDoorR - pilW, extDoorR, 0, surTop, surV0, surV1, metalDoorMat, "entrance-surround-pilaster-right");
    addBox(extDoorL, extDoorL + pilW, 0, surTop, surV0, surV1, metalDoorMat, "entrance-surround-pilaster-left");
    addBox(extDoorR - pilW, extDoorL + pilW, L.EXT_DOOR_H, surTop, surV0, surV1, metalDoorMat, "entrance-surround-header");
    // Slim bronze reveal line along the header's lower edge, kept inside the pilasters.
    addBox(extDoorR, extDoorL, L.EXT_DOOR_H - 0.012, L.EXT_DOOR_H, surV0 - 0.004, surV0 + 0.002, bronzeMat, "entrance-surround-header-reveal");

    // Sidelight bays: bottom rails down to the floor (sidelight glass stops at 0.08) so nothing floats.
    for (const [s0, s1, nm] of [
      [extDoorR + 0.08, extDoorR + sideW - 0.05, "entrance-sidelight-sill-right"],
      [extDoorL - sideW + 0.05, extDoorL - 0.08, "entrance-sidelight-sill-left"],
    ] as [number, number, string][]) {
      addBox(s0, s1, 0, 0.08, dV - 0.03, dV + 0.03, metalDoorMat, nm);
    }

    const JAMB_OVERLAP = 0.03; // outer stile slides 0.03 m behind its sidelight mullion when closed
    const MEET_OVERLAP = 0.006; // centre stiles overlap 2 x 0.006 m at the meeting line
    const leafW = L.EXT_DOOR_CLEAR_W / 2 + JAMB_OVERLAP + MEET_OVERLAP;
    const leaves: { g: THREE.Group; closedU: number; dir: 1 | -1 }[] = [];
    for (const sd of [-1, 1] as const) {
      const closedU = L.LOBBY_U_CENTER + sd * (L.EXT_DOOR_CLEAR_W / 4 + (JAMB_OVERLAP - MEET_OVERLAP) / 2);
      // One leaf sits 8 mm deeper so the overlapping centre stiles never z-fight.
      const lz = sd < 0 ? -0.004 : 0.004;
      const lg = new THREE.Group();
      lg.name = sd < 0 ? "sliding-door-leaf-right" : "sliding-door-leaf-left";
      lg.position.set(-closedU, 0, leafV);
      const railB0 = leafBot;
      const railB1 = leafBot + 0.1;
      const railT0 = leafTop - 0.08;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.02, railT0 - railB1 + 0.02, 0.025), glassDoorMat);
      pane.position.set(0, (railB1 + railT0) / 2, lz);
      lg.add(pane);
      for (const [y0, y1] of [[railB0, railB1], [railT0, leafTop]] as [number, number][]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(leafW, y1 - y0, 0.04), metalDoorMat);
        rail.position.set(0, (y0 + y1) / 2, lz);
        lg.add(rail);
      }
      for (const e of [-1, 1]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(0.045, leafTop - leafBot, 0.04), metalDoorMat);
        stile.position.set(e * (leafW / 2 - 0.0225), (leafTop + leafBot) / 2, lz);
        lg.add(stile);
      }
      group.add(lg);
      leaves.push({ g: lg, closedU, dir: sd });
    }

    // Motion sensor mounted on the face of the interior surround header (was floating 0.10 m above
    // the door header on the bare wall).
    addBox(L.LOBBY_U_CENTER - 0.32, L.LOBBY_U_CENTER + 0.32, L.EXT_DOOR_H + 0.005, L.EXT_DOOR_H + 0.062, surV0 - 0.026, surV0 + 0.002, metalDoorMat, "sliding-door-sensor");

    const doorC = toWorld(L.LOBBY_U_CENTER, L.LOBBY_V_FRONT - T / 2);
    const OPEN_D = 3.8;
    const CLOSE_D = 4.8;
    const SLIDE_S = 0.75;
    const TRAVEL = L.EXT_DOOR_CLEAR_W / 2 + JAMB_OVERLAP + MEET_OVERLAP + 0.02; // fully clears the opening
    // Start closed: the visitor now begins outside, beyond the sensor range, and the doors
    // slide open as they walk up (proximity thresholds unchanged).
    let open = 0;
    let wantOpen = false;
    slidingUpdate = (dt: number, wx: number, wz: number) => {
      const d = Math.hypot(wx - doorC.x, wz - doorC.z);
      if (d <= OPEN_D) wantOpen = true;
      else if (d >= CLOSE_D) wantOpen = false;
      const step = Math.min(0.05, Math.max(0, dt)) / SLIDE_S;
      open = wantOpen ? Math.min(1, open + step) : Math.max(0, open - step);
      const e = open * open * (3 - 2 * open);
      for (const lf of leaves) {
        // local +x = -u. Lower-u leaf (dir -1) slides toward -u, i.e. local +x.
        lf.g.position.x = -lf.closedU - lf.dir * TRAVEL * e;
      }
    };
    (group.userData as Record<string, unknown>).slidingDoor = {
      state: () => ({ open, wantOpen }),
      leaves: () => leaves.map((lf) => ({ x: lf.g.position.x, closedX: -lf.closedU })),
      doorCenter: doorC,
      openD: OPEN_D,
      closeD: CLOSE_D,
      travel: TRAVEL,
    };
  }

    const extSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.62),
      new THREE.MeshBasicMaterial({ map: drawPortalSign("GOALKEEPER HALL OF FAME", "#f2ebe0", "#222a33", "#8f744b") }),
    );
    extSign.position.set(-L.LOBBY_U_CENTER, 3.16, L.LOBBY_V_FRONT + 0.03);
    extSign.name = "exterior-goalkeeper-hall-of-fame-sign";
    group.add(extSign);

  // Lobby back wall (v = 0.0..0.12) with TWO symmetric open portals
  const rDoorR = L.RIGHT_DOOR_U - L.RIGHT_DOOR_W / 2;
  const rDoorL = L.RIGHT_DOOR_U + L.RIGHT_DOOR_W / 2;
  const lDoorR = L.LEFT_DOOR_U - L.LEFT_DOOR_W / 2;
  const lDoorL = L.LEFT_DOOR_U + L.LEFT_DOOR_W / 2;

  addBox(L.LOBBY_U_MIN, rDoorR, 0, H, 0.0, 0.12, lobbyWallMat);
  addBox(rDoorL, lDoorR, 0, H, 0.0, 0.12, lobbyWallMat);
  addBox(lDoorL, L.LOBBY_U_MAX, 0, H, 0.0, 0.12, lobbyWallMat);
  // Transom bottoms sit 0.04 m above the walnut lintel underside (was coplanar at 2.68 -> striped z-fighting).
  addBox(rDoorR, rDoorL, L.RIGHT_DOOR_H + 0.04, H, 0.0, 0.12, lobbyWallMat);
  addBox(lDoorR, lDoorL, L.LEFT_DOOR_H + 0.04, H, 0.0, 0.12, lobbyWallMat);
  addBox(L.LOBBY_U_MIN + T, rDoorR, 0, 0.16, 0.12, 0.14, walnutMat);
  addBox(rDoorL, lDoorR, 0, 0.16, 0.12, 0.14, walnutMat);
  addBox(lDoorL, L.LOBBY_U_MAX - T, 0, 0.16, 0.12, 0.14, walnutMat);

  // Right portal casing & Montserrat Bold header sign
  addBox(rDoorR - 0.14, rDoorR + 0.02, 0, L.RIGHT_DOOR_H + 0.10, -0.02, 0.18, walnutMat);
  addBox(rDoorL - 0.02, rDoorL + 0.14, 0, L.RIGHT_DOOR_H + 0.10, -0.02, 0.18, walnutMat);
  // Underside lowered to 2.52 so the Women's Hall entrance-wall header (bottom y = 2.55) no longer shows beneath it.
  addBox(rDoorR - 0.14, rDoorL + 0.14, 2.52, L.RIGHT_DOOR_H + 0.14, -0.03, 0.19, walnutMat);
  addBox(rDoorR - 0.16, rDoorL + 0.16, L.RIGHT_DOOR_H + 0.14, L.RIGHT_DOOR_H + 0.18, 0.14, 0.2, brassMat);
  {
    const rightSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.1, 0.56),
      new THREE.MeshBasicMaterial({
        map: drawPortalSign("WOMEN'S GOALKEEPER HALL OF FAME", "#2d3c30", "#f5efe2", "#b8914a"),
      }),
    );
    rightSign.position.set(-L.RIGHT_DOOR_U, 3.22, 0.16);
    rightSign.name = "lobby-sign-womens-hof";
    group.add(rightSign);
  }

  // Left portal casing & Montserrat Bold header sign
  addBox(lDoorR - 0.14, lDoorR + 0.02, 0, L.LEFT_DOOR_H + 0.10, -0.02, 0.18, walnutMat);
  addBox(lDoorL - 0.02, lDoorL + 0.14, 0, L.LEFT_DOOR_H + 0.10, -0.02, 0.18, walnutMat);
  addBox(lDoorR - 0.14, lDoorL + 0.14, L.LEFT_DOOR_H, L.LEFT_DOOR_H + 0.14, -0.03, 0.19, walnutMat);
  addBox(lDoorR - 0.16, lDoorL + 0.16, L.LEFT_DOOR_H + 0.14, L.LEFT_DOOR_H + 0.18, 0.14, 0.2, bronzeMat);
  {
    const leftSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 0.56),
      new THREE.MeshBasicMaterial({
        map: drawPortalSign("AMERICAN GOALKEEPING ARCHIVE", "#263445", "#f2ebe0", "#9a7b4c"),
      }),
    );
    leftSign.position.set(-L.LEFT_DOOR_U, 3.22, 0.16);
    leftSign.name = "lobby-sign-american-archive";
    group.add(leftSign);
  }

  // Big Everybody Soccer Wall Plaque squarely centered at u = 5.575, v = 0.12
  {
    const pU = L.LOBBY_U_CENTER;
    addBox(pU - 2.2, pU + 2.2, 0.62, 3.04, 0.12, 0.17, walnutMat, "everybody-soccer-plaque-backing");
    addBox(pU - 2.08, pU + 2.08, 0.72, 2.94, 0.17, 0.2, bronzeMat);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(3.96, 2.1),
      new THREE.MeshBasicMaterial({ map: drawEverybodySoccerPlaque() }),
    );
    face.position.set(-pU, 1.83, 0.205);
    face.name = "everybody-soccer-plaque";
    group.add(face);
    addBox(pU - 1.9, pU + 1.9, 3.08, 3.14, 0.14, 0.36, bronzeMat);

    // Focused accent lighting on the Everybody Soccer plaque (no new scene lights).
  // Billy t805u: the old additive glow plane sat 7 mm IN FRONT of the plaque face and washed out the
  // text. The soft warm wash now lives strictly BEHIND the walnut backing, on the lobby back wall,
  // as a halo around the frame, so nothing is drawn over a single pixel of the plaque face.
  {
    const haloC = document.createElement("canvas");
    haloC.width = 256;
    haloC.height = 192;
    const hg = haloC.getContext("2d")!;
    const hgr = hg.createRadialGradient(128, 70, 30, 128, 96, 128);
    hgr.addColorStop(0, "rgba(255,232,188,0.30)");
    hgr.addColorStop(0.6, "rgba(255,224,172,0.12)");
    hgr.addColorStop(1, "rgba(255,220,170,0)");
    hg.fillStyle = hgr;
    hg.fillRect(0, 0, 256, 192);
    const haloTex = new THREE.CanvasTexture(haloC);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 3.4),
      new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    halo.position.set(-pU, 2.25, 0.1235);
    halo.name = "everybody-soccer-plaque-wall-halo";
    group.add(halo);
  }

  // (Old short track at H-0.05..H-0.02 floated 2 cm under the ceiling; replaced by lobby-track-rail seated into the ceiling.)
    const target = new THREE.Vector3(-pU, 1.83, 0.205);
    for (const off of [-0.95, 0.95]) {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.2, 14), metalDoorMat);
      const hp = new THREE.Vector3(-(pU + off), H - 0.16, 1.58);
      head.position.copy(hp);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), target.clone().sub(hp).normalize());
      head.name = "plaque-spotlight-head";
      group.add(head);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), metalDoorMat);
      stem.position.set(-(pU + off), H - 0.07, 1.58);
      group.add(stem);
    }
  }

  // =========================================================================
  // 2. PORTAL VESTIBULE BRIDGE (u: 9.35..12.95, v: -2.0..0.0)
  // =========================================================================
  {
    const fl = new THREE.Mesh(
      new THREE.PlaneGeometry(L.PORTAL_U_MAX - L.PORTAL_U_MIN, L.PORTAL_V_MAX - L.PORTAL_V_MIN + 0.04),
      new THREE.MeshBasicMaterial({ map: paleTerrazzoTexture() }),
    );
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(-(L.PORTAL_U_MIN + L.PORTAL_U_MAX) / 2, 0.002, (L.PORTAL_V_MIN + L.PORTAL_V_MAX) / 2);
    fl.name = "archive-portal-floor-terrazzo";
    group.add(fl);

    const cl = new THREE.Mesh(
      new THREE.PlaneGeometry(L.PORTAL_U_MAX - L.PORTAL_U_MIN, L.PORTAL_V_MAX - L.PORTAL_V_MIN),
      ceilingArchMat,
    );
    cl.rotation.x = Math.PI / 2;
    cl.position.set(-(L.PORTAL_U_MIN + L.PORTAL_U_MAX) / 2, H, (L.PORTAL_V_MIN + L.PORTAL_V_MAX) / 2);
    group.add(cl);

    addBox(L.PORTAL_U_MIN - T, L.PORTAL_U_MIN, 0, H, L.PORTAL_V_MIN, L.PORTAL_V_MAX, extStoneMat);
    addBox(L.PORTAL_U_MIN - 0.01, L.PORTAL_U_MIN + 0.01, 0, H, L.PORTAL_V_MIN, L.PORTAL_V_MAX, archiveWallMat);
    addBox(L.PORTAL_U_MIN + 0.01, L.PORTAL_U_MIN + 0.03, 0, 0.18, L.PORTAL_V_MIN, L.PORTAL_V_MAX, walnutMat);

    addBox(L.PORTAL_U_MAX, L.PORTAL_U_MAX + T, 0, H, L.PORTAL_V_MIN, L.PORTAL_V_MAX, extStoneMat);
    addBox(L.PORTAL_U_MAX - 0.01, L.PORTAL_U_MAX + 0.01, 0, H, L.PORTAL_V_MIN, L.PORTAL_V_MAX, archiveWallMat);
    addBox(L.PORTAL_U_MAX - 0.03, L.PORTAL_U_MAX - 0.01, 0, 0.18, L.PORTAL_V_MIN, L.PORTAL_V_MAX, walnutMat);

    const backSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.44),
      new THREE.MeshBasicMaterial({
        map: drawPortalSign("CENTRAL LOBBY  ·  WOMEN'S HALL", "#222f3e", "#f2ebe0", "#9a7b4c"),
      }),
    );
    backSign.rotation.y = Math.PI;
    backSign.position.set(-L.LEFT_DOOR_U, 3.16, L.PORTAL_V_MIN - 0.03);
    group.add(backSign);
  }

  // =========================================================================
  // 3. AMERICAN GOALKEEPING ARCHIVE SHELL (u: 9.40..33.40, v: -25.0..-2.0)
  // =========================================================================
  const au0 = L.ARCH_U_MIN;
  const au1 = L.ARCH_U_MAX;
  const av0 = L.ARCH_V_MIN;
  const av1 = L.ARCH_V_MAX;
  const acU = L.ARCH_CENTER_U;
  const acV = L.ARCH_CENTER_V;

  {
    const archTerrazzo = paleTerrazzoTexture();
    archTerrazzo.repeat.set(9, 9);
    const archFl = new THREE.Mesh(
      new THREE.PlaneGeometry(au1 - au0 - 2 * T, av1 - av0 - 2 * T),
      new THREE.MeshBasicMaterial({ map: archTerrazzo }),
    );
    archFl.rotation.x = -Math.PI / 2;
    archFl.position.set(-acU, 0.001, acV);
    archFl.name = "archive-main-floor";
    group.add(archFl);
  }

  // Phase 2: Smooth winding serpentine gallery pathway (honed warm limestone + slim brushed-bronze border)
  {
    const pathShape = new THREE.Shape();
    const s0 = svgToArchiveUV(ARCHIVE_PATH_START.x, ARCHIVE_PATH_START.y);
    // Shape uses 2D (x, y) -> after rotateX(-Math.PI/2), shape.x -> localX (-u), shape.y -> -localZ (-v)
    pathShape.moveTo(-s0.u, -s0.v);
    for (const seg of ARCHIVE_PATH_BEZIERS) {
      const c1 = svgToArchiveUV(seg.x1, seg.y1);
      const c2 = svgToArchiveUV(seg.x2, seg.y2);
      const p3 = svgToArchiveUV(seg.x, seg.y);
      pathShape.bezierCurveTo(-c1.u, -c1.v, -c2.u, -c2.v, -p3.u, -p3.v);
    }
    pathShape.closePath();

    const pathFillGeo = new THREE.ShapeGeometry(pathShape, 14);
    pathFillGeo.rotateX(-Math.PI / 2);
    const pathFillMat = new THREE.MeshBasicMaterial({
      color: 0xf4efe4,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pathFill = new THREE.Mesh(pathFillGeo, pathFillMat);
    pathFill.position.y = 0.004;
    pathFill.name = "archive-winding-path-fill";
    group.add(pathFill);

    // Slim brushed-bronze border inlay tracing the exact serpentine perimeter
    const borderPts2 = pathShape.getSpacedPoints(360).map((pt) => ({ x: pt.x, z: -pt.y }));
    borderPts2.pop(); // remove duplicate closing vertex
    const bronzeBorderMat = new THREE.MeshBasicMaterial({
      color: 0xb5914f,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const pathBorder = new THREE.Mesh(closedRibbonGeo(borderPts2, 0.085, 0.006), bronzeBorderMat);
    pathBorder.name = "archive-winding-path-border";
    group.add(pathBorder);

    // Subtle inlaid brushed-bronze entrance runner curving from the portal doorway into the winding path
    const entryCurve = new THREE.CubicBezierCurve(
      new THREE.Vector2(-11.15, 2.35),
      new THREE.Vector2(-11.55, 3.65),
      new THREE.Vector2(-14.6, 3.65),
      new THREE.Vector2(-18.6, 3.45),
    );
    const entryPts = entryCurve.getPoints(32).map((pt) => ({ x: pt.x, z: -pt.y }));
    const entryRunner = new THREE.Mesh(openRibbonGeo(entryPts, 0.075, 0.005), bronzeBorderMat);
    entryRunner.name = "archive-entrance-runner";
    group.add(entryRunner);
  }

  // Archive perimeter walls
  addBox(L.PORTAL_U_MAX, au1, 0, H, av1 - T, av1, extStoneMat);
  addBox(L.PORTAL_U_MAX, au1 - T, 0, H, av1 - T - 0.01, av1 - T + 0.01, archiveWallMat);
  addBox(L.PORTAL_U_MAX, au1 - T, 0, 0.18, av1 - T - 0.03, av1 - T - 0.01, walnutMat);
  addBox(L.PORTAL_U_MAX, au1, 0, 0.16, av1 - 0.01, av1 + 0.01, extFootingMat);

  addBox(au0, au1, 0, H, av0, av0 + T, extStoneMat);
  addBox(au0 + T, au1 - T, 0, H, av0 + T - 0.01, av0 + T + 0.01, archiveWallMat);
  addBox(au0 + T, au1 - T, 0, 0.18, av0 + T + 0.01, av0 + T + 0.03, walnutMat);
  addBox(au0, au1, 0, 0.16, av0 - 0.01, av0 + 0.01, extFootingMat);

  addBox(au0, au0 + T, 0, H, av0, av1, extStoneMat);
  addBox(au0 + T - 0.01, au0 + T + 0.01, 0, H, av0 + T, av1 - T, archiveWallMat);
  addBox(au0 + T + 0.01, au0 + T + 0.03, 0, 0.18, av0 + T, av1 - T, walnutMat);
  addBox(au0 - 0.01, au0 + 0.01, 0, 0.16, av0, av1, extFootingMat);

  addBox(au1 - T, au1, 0, H, av0, av1, extStoneMat);
  addBox(au1 - T - 0.01, au1 - T + 0.01, 0, H, av0 + T, av1 - T, archiveWallMat);
  addBox(au1 - T - 0.03, au1 - T - 0.01, 0, 0.18, av0 + T, av1 - T, walnutMat);
  addBox(au1 - 0.01, au1 + 0.01, 0, 0.16, av0, av1, extFootingMat);

  // Phase 2: 4 Left-Side Archive Rooms + Open Walkable Doorways (1.80 m clear)
  {
    const DOOR_H = 2.65;
    const BASE_H = 0.18;

    // Divider wall solid segments (between main Archive hall and the 4 left-side rooms)
    for (let i = 0; i < ARCHIVE_DIVIDER_WALL_SEGMENTS.length; i++) {
      const seg = ARCHIVE_DIVIDER_WALL_SEGMENTS[i];
      addBox(seg.u0, seg.u1, 0, H, seg.v0, seg.v1, archiveWallMat, "archive-room-divider-" + i);
      // Walnut baseboards on both faces (hall-facing u0 and room-facing u1)
      addBox(seg.u0 - 0.022, seg.u0, 0, BASE_H, seg.v0, seg.v1, archiveWalnutMat);
      addBox(seg.u1, seg.u1 + 0.022, 0, BASE_H, seg.v0, seg.v1, archiveWalnutMat);
      addColliderUV(seg.u0, seg.u1, seg.v0, seg.v1);
    }

    // 3 partition walls dividing the 4 side rooms
    for (let i = 0; i < ARCHIVE_PARTITION_WALLS.length; i++) {
      const pw = ARCHIVE_PARTITION_WALLS[i];
      addBox(pw.u0, pw.u1, 0, H, pw.v0, pw.v1, archiveWallMat, "archive-room-partition-" + i);
      addBox(pw.u0, pw.u1, 0, BASE_H, pw.v0 - 0.022, pw.v0, archiveWalnutMat);
      addBox(pw.u0, pw.u1, 0, BASE_H, pw.v1, pw.v1 + 0.022, archiveWalnutMat);
      addColliderUV(pw.u0, pw.u1, pw.v0, pw.v1);
    }

    // Open doorways: lintels, walnut jamb/header trim, bronze thresholds, and subtle room header plaques
    const divU0 = ARCHIVE_DIVIDER_WALL_SEGMENTS[0].u0;
    const divU1 = ARCHIVE_DIVIDER_WALL_SEGMENTS[0].u1;
    for (const room of ARCHIVE_SIDE_ROOMS) {
      const dv0 = room.doorCenterV - room.doorWidth / 2;
      const dv1 = room.doorCenterV + room.doorWidth / 2;
      // Clean lintel above doorway (y = DOOR_H .. H)
      addBox(divU0, divU1, DOOR_H, H, dv0, dv1, archiveWallMat, "archive-door-lintel-" + room.id);
      // Walnut jambs & header casing
      addBox(divU0 - 0.028, divU1 + 0.028, 0, DOOR_H + 0.04, dv0 - 0.055, dv0 + 0.015, archiveWalnutMat);
      addBox(divU0 - 0.028, divU1 + 0.028, 0, DOOR_H + 0.04, dv1 - 0.015, dv1 + 0.055, archiveWalnutMat);
      addBox(divU0 - 0.028, divU1 + 0.028, DOOR_H, DOOR_H + 0.06, dv0 - 0.055, dv1 + 0.055, archiveWalnutMat);
      // Flush bronze threshold strip
      addBox(divU0 - 0.02, divU1 + 0.02, 0.002, 0.008, dv0 + 0.02, dv1 - 0.02, brassMat);
      // Subtle brass-framed room header plaque facing the main hall (-u -> local +X)
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 0.236),
        new THREE.MeshBasicMaterial({ map: drawArchiveRoomPlaque(room.label) }),
      );
      plaque.rotation.y = Math.PI / 2;
      plaque.position.set(-(divU0 - 0.012), DOOR_H + 0.28, room.doorCenterV);
      plaque.name = "archive-room-plaque-" + room.id;
      group.add(plaque);
    }

    // Refined walnut ceiling trim beam along the divider wall
    addBox(divU0 - 0.04, divU1 + 0.04, H - 0.08, H, av0 + T, av1 - T, archiveWalnutMat, "archive-divider-ceiling-beam");
  }

  // Phase 2: 31 Readable Archive Monoliths (16 crimson Era A + 15 forest-green Era B)
  {
    const PLINTH_H = 0.10;
    const CAP_H = 0.03;

    for (const spec of ARCHIVE_MONOLITHS) {
      const monoGroup = new THREE.Group();
      monoGroup.name = "archive-monolith-" + spec.id;
      monoGroup.position.set(-spec.u, 0, spec.v);
      const localYaw = Math.atan2(-spec.nu, spec.nv);
      monoGroup.rotation.y = localYaw;

      const bodyMat = spec.series === "red" ? monolithRedMat : monolithGreenMat;
      const bodyH = spec.heightM - PLINTH_H - CAP_H;

      // Recessed dark bronze-walnut plinth resting flush at y = 0
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(spec.widthM - 0.04, PLINTH_H, spec.depthM - 0.04),
        plinthMat,
      );
      plinth.position.y = PLINTH_H / 2;
      monoGroup.add(plinth);

      // Main satin lacquer monolith body
      const body = new THREE.Mesh(new THREE.BoxGeometry(spec.widthM, bodyH, spec.depthM), bodyMat);
      body.position.y = PLINTH_H + bodyH / 2;
      body.userData.exhibit = "archiveMonolith";
      body.userData.monolithId = spec.id;
      monoGroup.add(body);
      pickables.push(body);

      // Slim brushed-brass top cap
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(spec.widthM + 0.016, CAP_H, spec.depthM + 0.016),
        brassMat,
      );
      cap.position.y = PLINTH_H + bodyH + CAP_H / 2;
      monoGroup.add(cap);

      // Slim vertical brushed-brass edge reveals framing the front face
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.018, bodyH, 0.014), brassMat);
        rail.position.set(sx * (spec.widthM / 2 - 0.018), PLINTH_H + bodyH / 2, spec.depthM / 2 + 0.002);
        monoGroup.add(rail);
      }

      // High-contrast readable info plaque on path-facing side (+localZ)
      const plaqueW = Math.max(0.76, spec.widthM - 0.14);
      const plaqueH = Math.min(1.42, plaqueW * (680 / 512));
      const plaqueY = PLINTH_H + bodyH * 0.56;
      const plaqueTex = drawMonolithPlaque(spec);
      const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });

      const frontPlaque = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), plaqueMat);
      frontPlaque.position.set(0, plaqueY, spec.depthM / 2 + 0.006);
      frontPlaque.userData.exhibit = "archiveMonolith";
      frontPlaque.userData.monolithId = spec.id;
      frontPlaque.name = "archive-monolith-plaque-" + spec.id;
      monoGroup.add(frontPlaque);
      pickables.push(frontPlaque);

      // Dual-sided plaque for the lone welcome monolith (#30) so visitors approaching from the lobby read it immediately
      if (spec.dualSided) {
        const backPlaque = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), plaqueMat);
        backPlaque.rotation.y = Math.PI;
        backPlaque.position.set(0, plaqueY, -(spec.depthM / 2 + 0.006));
        backPlaque.userData.exhibit = "archiveMonolith";
        backPlaque.userData.monolithId = spec.id;
        backPlaque.name = "archive-monolith-plaque-back-" + spec.id;
        monoGroup.add(backPlaque);
        pickables.push(backPlaque);
      }

      group.add(monoGroup);

      // Tight OBB collider matching the monolith's actual footprint
      const wc = toWorld(spec.u, spec.v);
      obstacles.push({
        x: wc.x,
        z: wc.z,
        hx: spec.widthM / 2,
        hz: spec.depthM / 2,
        yaw: groupYaw + localYaw,
      });

      // Proximity reading prompt spot with world-space normal
      const wnx = ef.lx * spec.nu - ef.tx * spec.nv;
      const wnz = ef.lz * spec.nu - ef.tz * spec.nv;
      const wnl = Math.hypot(wnx, wnz) || 1;
      monolithSpots.push({
        id: spec.id,
        title: spec.title,
        x: wc.x,
        z: wc.z,
        nx: wnx / wnl,
        nz: wnz / wnl,
      });
    }
  }

  // Archive ceiling framing the open 8.2 m x 8.2 m central skylight well
  const sk = L.SKYLIGHT_HALF;
  const addCeilRect = (u0: number, u1: number, v0: number, v1: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), ceilingArchMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(-(u0 + u1) / 2, H, (v0 + v1) / 2);
    group.add(m);
  };
  addCeilRect(au0, au1, acV + sk, av1);
  addCeilRect(au0, au1, av0, acV - sk);
  addCeilRect(au0, acU - sk, acV - sk, acV + sk);
  addCeilRect(acU + sk, au1, acV - sk, acV + sk);

  // Central Skylight Well (coffered shaft + smoked-oak louvers + luminous sky-glass)
  {
    const skTop = 5.35;
    addBox(acU - sk - 0.14, acU + sk + 0.14, H, skTop, acV + sk, acV + sk + 0.16, archiveWallMat);
    addBox(acU - sk - 0.14, acU + sk + 0.14, H, skTop, acV - sk - 0.16, acV - sk, archiveWallMat);
    addBox(acU - sk - 0.16, acU - sk, H, skTop, acV - sk, acV + sk, archiveWallMat);
    addBox(acU + sk, acU + sk + 0.16, H, skTop, acV - sk, acV + sk, archiveWallMat);
    addBox(acU - sk - 0.24, acU + sk + 0.24, L.PARAPET_TOP, skTop + 0.1, acV + sk + 0.16, acV + sk + 0.26, parapetMat);
    addBox(acU - sk - 0.24, acU + sk + 0.24, L.PARAPET_TOP, skTop + 0.1, acV - sk - 0.26, acV - sk - 0.16, parapetMat);
    addBox(acU - sk - 0.26, acU - sk - 0.16, L.PARAPET_TOP, skTop + 0.1, acV - sk - 0.26, acV + sk + 0.26, parapetMat);
    addBox(acU + sk + 0.16, acU + sk + 0.26, L.PARAPET_TOP, skTop + 0.1, acV - sk - 0.26, acV + sk + 0.26, parapetMat);
    for (let i = -3; i <= 3; i++) {
      const lu = acU + i * 1.08;
      addBox(lu - 0.04, lu + 0.04, H + 0.12, H + 0.36, acV - sk, acV + sk, walnutMat);
    }
    addBox(acU - sk - 0.06, acU + sk + 0.06, H - 0.04, H + 0.04, acV + sk - 0.04, acV + sk + 0.06, bronzeMat);
    addBox(acU - sk - 0.06, acU + sk + 0.06, H - 0.04, H + 0.04, acV - sk - 0.06, acV - sk + 0.04, bronzeMat);
    const skyGlass = new THREE.Mesh(new THREE.PlaneGeometry(sk * 2 + 0.2, sk * 2 + 0.2), skylightGlassMat);
    skyGlass.rotation.x = Math.PI / 2;
    skyGlass.position.set(-acU, skTop - 0.02, acV);
    skyGlass.name = "archive-skylight-glass";
    group.add(skyGlass);
  }

  // =========================================================================
  // 4. CONTINUOUS ARCHITECTURAL ROOFLINE (matching src/hofRoof.ts datums!)
  // =========================================================================
  const addRoofModule = (u0: number, u1: number, v0: number, v1: number, cutSkylight = false) => {
    const ov = L.OVERHANG;
    addBox(u0 - 0.08, u1 + 0.08, L.FRIEZE_BOT, L.SOFFIT_Y, v0 - 0.08, v1 + 0.08, friezeMat);
    addBox(u0 - ov, u1 + ov, L.SOFFIT_Y - 0.02, L.SOFFIT_Y + 0.04, v0 - ov, v1 + ov, soffitMat);
    addBox(u0 - ov, u1 + ov, L.SOFFIT_Y + 0.04, L.EAVE_TOP, v0 - ov, v1 + ov, fasciaMat);
    const pT = 0.28;
    const pu0 = u0 - ov + 0.1;
    const pu1 = u1 + ov - 0.1;
    const pv0 = v0 - ov + 0.1;
    const pv1 = v1 + ov - 0.1;
    addBox(pu0, pu1, L.EAVE_TOP, L.PARAPET_TOP, pv1 - pT, pv1, parapetMat);
    addBox(pu0, pu1, L.EAVE_TOP, L.PARAPET_TOP, pv0, pv0 + pT, parapetMat);
    addBox(pu0, pu0 + pT, L.EAVE_TOP, L.PARAPET_TOP, pv0, pv1, parapetMat);
    addBox(pu1 - pT, pu1, L.EAVE_TOP, L.PARAPET_TOP, pv0, pv1, parapetMat);
    addBox(pu0 - 0.03, pu1 + 0.03, L.PARAPET_TOP, L.COPING_TOP, pv1 - pT - 0.03, pv1 + 0.03, copingMat);
    addBox(pu0 - 0.03, pu1 + 0.03, L.PARAPET_TOP, L.COPING_TOP, pv0 - 0.03, pv0 + pT + 0.03, copingMat);
    addBox(pu0 - 0.03, pu0 + pT + 0.03, L.PARAPET_TOP, L.COPING_TOP, pv0, pv1, copingMat);
    addBox(pu1 - pT - 0.03, pu1 + 0.03, L.PARAPET_TOP, L.COPING_TOP, pv0, pv1, copingMat);
    if (!cutSkylight) {
      addBox(pu0 + pT, pu1 - pT, L.EAVE_TOP + 0.08, L.PARAPET_TOP - 0.02, pv0 + pT, pv1 - pT, slateRoofMat);
    } else {
      const s0u = acU - sk - 0.24;
      const s1u = acU + sk + 0.24;
      const s0v = acV - sk - 0.24;
      const s1v = acV + sk + 0.24;
      const rY0 = L.EAVE_TOP + 0.08;
      const rY1 = L.PARAPET_TOP - 0.02;
      addBox(pu0 + pT, pu1 - pT, rY0, rY1, s1v, pv1 - pT, slateRoofMat);
      addBox(pu0 + pT, pu1 - pT, rY0, rY1, pv0 + pT, s0v, slateRoofMat);
      addBox(pu0 + pT, s0u, rY0, rY1, s0v, s1v, slateRoofMat);
      addBox(s1u, pu1 - pT, rY0, rY1, s0v, s1v, slateRoofMat);
    }
  };
  addRoofModule(L.LOBBY_U_MIN, L.LOBBY_U_MAX, L.LOBBY_V_BACK, L.LOBBY_V_FRONT, false);
  addRoofModule(L.PORTAL_U_MIN - T, L.PORTAL_U_MAX + T, L.PORTAL_V_MIN, L.PORTAL_V_MAX, false);
  addRoofModule(au0, au1, av0, av1, true);

  // =========================================================================
  // 5. WALKABILITY & EXTERIOR BLOCKING PREDICATES
  // =========================================================================
  const R = 0.34;

  const walkable = (wx: number, wz: number): boolean => {
    const { u, v } = toUV(wx, wz);
    if (u >= L.LOBBY_U_MIN + T + R && u <= L.LOBBY_U_MAX - T - R && v >= 0.12 + R && v <= L.LOBBY_V_FRONT - T - R) {
      return true;
    }
    if (Math.abs(u - L.LOBBY_U_CENTER) <= L.EXT_DOOR_CLEAR_W / 2 - 0.22 && v >= L.LOBBY_V_FRONT - T - R - 0.2 && v <= L.LOBBY_V_FRONT + 0.85) {
      return true;
    }
    if (Math.abs(u - L.RIGHT_DOOR_U) <= L.RIGHT_DOOR_W / 2 - R && v >= -0.85 && v <= 0.65) {
      return true;
    }
    if (u >= L.PORTAL_U_MIN + R && u <= L.PORTAL_U_MAX - R && v >= L.PORTAL_V_MIN - R - 0.25 && v <= 0.65) {
      return true;
    }
    if (u >= au0 + T + R && u <= au1 - T - R && v >= av0 + T + R && v <= av1 - T - R) {
      return true;
    }
    return false;
  };

  const blocksExterior = (wx: number, wz: number): boolean => {
    const { u, v } = toUV(wx, wz);
    const M = 0.28;
    if (Math.abs(u - L.LOBBY_U_CENTER) <= L.EXT_DOOR_CLEAR_W / 2 - 0.22 && v >= L.LOBBY_V_FRONT - 0.8 && v <= L.LOBBY_V_FRONT + 0.85) {
      return false;
    }
    if (u >= L.LOBBY_U_MIN - M && u <= L.LOBBY_U_MAX + M && v >= L.LOBBY_V_BACK - M && v <= L.LOBBY_V_FRONT + M) {
      return true;
    }
    if (u >= L.PORTAL_U_MIN - T - M && u <= L.PORTAL_U_MAX + T + M && v >= L.PORTAL_V_MIN - M && v <= L.PORTAL_V_MAX + M) {
      return true;
    }
    if (u >= au0 - M && u <= au1 + M && v >= av0 - M && v <= av1 + M) {
      return true;
    }
    return false;
  };

  const spawnPos = toWorld(L.SPAWN_U, L.SPAWN_V);
  const parkingOrigin = toWorld(L.PARKING_SHIFT_U, L.PARKING_SHIFT_V);

  const rectWorld = (u0: number, u1: number, v0: number, v1: number) => [
    toWorld(u0, v0),
    toWorld(u1, v0),
    toWorld(u1, v1),
    toWorld(u0, v1),
  ];

  return {
    group,
    update: (dt: number, pos: { x: number; z: number }) => slidingUpdate(dt, pos.x, pos.z),
    obstacles,
    pickables,
    monolithSpots,
    walkable,
    blocksExterior,
    spawnWorld: { x: spawnPos.x, z: spawnPos.z, yaw: Math.atan2(-ef.tx, -ef.tz) },
    parkingOrigin,
    footprintPolysWorld: [
      rectWorld(L.LOBBY_U_MIN, L.LOBBY_U_MAX, L.LOBBY_V_BACK, L.LOBBY_V_FRONT),
      rectWorld(L.PORTAL_U_MIN - T, L.PORTAL_U_MAX + T, L.PORTAL_V_MIN, L.PORTAL_V_MAX),
      rectWorld(au0, au1, av0, av1),
    ],
  };
}
