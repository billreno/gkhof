import * as THREE from "three";
import { IS_MOBILE_TIER, createScaledCanvas } from "./mobileTier";
import { registerDeferredRoom } from "./mobileRooms";
import {
  ARCHIVE_DIVIDER_WALL_SEGMENTS,
  ARCHIVE_MONOLITHS,
  ARCHIVE_PARTITION_WALLS,
  ARCHIVE_INNER_POLY,
  ARCHIVE_OUTER_POLY,
  ARCHIVE_RUNNER_HALF_W,
  ARCHIVE_RUNNER_EXIT_FADE_START,
  archiveRunnerExitFade,
  ARCHIVE_SIDE_ROOMS,
  archiveRunnerPoints,
  smoothArchiveRunnerPoints,
  ARCHIVE_GLASS_CASES,
  archiveGlassCaseFootprint,
  archivePointInPoly,
  type ArchiveMonolithSpec,
  type ArchiveMonolithQuote,
} from "./americanArchiveData";
import { applyArchivePalette } from "./archivePalette";
import { archiveChapterContent, type ArchiveChapterItem } from "./archiveChapters";
import { applyArchiveFloor } from "./archiveFloor";
import { buildArchiveRoom1, type Room1Spot } from "./archiveRoom1";
import { buildArchiveRoom2, type Room2Spot } from "./archiveRoom2";
import { buildArchiveRoom3, type Room3InteractiveSpot } from "./archiveRoom3";
import { buildArchiveRoom4, type Room4Spot } from "./archiveRoom4";
import { hideArchiveRoom4BackingWalls } from "./archiveRoom4Backing";
import { buildArchiveMiniStadium, MINI_STADIUM_SPEC } from "./archiveMiniStadium";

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

  // GKH-327 (Billy t1051u: wants the Archive entrance to feel more open): the lobby doorway into the
  // Archive and the vestibule behind it are widened. OPEN_U_LO is the visitor's right (low u) jamb,
  // OPEN_U_HI the visitor's left (high u) jamb.
  OPEN_U_LO: 5.6,
  OPEN_U_HI: 14.05,
  // GKH-327 finish: the Museum Shop (entranceGiftShop, u up to ~8.78, its v = 0 end wall) and the
  // annex closer / west Archive wall (inner face u 9.66) stand inside the low-u part of the widened
  // vestibule, so the lobby doorway itself opens only from the west Archive wall's inner face.
  DOOR_U_LO: 9.66,

  // American Goalkeeping Archive outer shell (39.6 m x 42.0 m, 1403.6 m^2; +20% deeper, kicked left clear of Women's Hall alcove)
  ARCH_U_MIN: 9.4,
  ARCH_U_MAX: 58.76,
  ARCH_V_MIN: -44.0,
  ARCH_V_MAX: -2.0,
  ARCH_CENTER_U: 27.0,
  ARCH_CENTER_V: -21.0,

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
  heading: ["GOALKEEPER", "HALL OF FAME"],
  paragraphs: [
    "Since 2013, Everybody Soccer has been dedicated to highlighting and preserving the often-overlooked craft of goalkeeping. While the men's international game has a richly documented past, the histories of both women's international and American goalkeeping have been largely erased, or never recorded in the first place. This Goalkeeper Hall of Fame aims to fill in those gaps and draw a tangible line from past to present. Who came before us? What from the past matters today? Is any of it relevant at all?",
    "Goalkeeping's long and winding history is built on pioneers passing the baton, generation after generation. From day one, a young keeper has watched the best of their day and thought, \"I wonder if I could do that...\" Although goalkeeper remains soccer's most scrutinized position—where a single mistake can be remembered for decades and a brilliant save forgotten overnight—the excitement for young keepers to step back in goal to take on the pressures of the game is as bright as ever.",
    "This Hall of Fame exists to honor those who came before us and connect their legacy to the game today. While the rules and equipment may have changed, the need for a brave goalkeeper never has.",
  ],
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
  room1Spots: Room1Spot[];
  room2Spots: Room2Spot[];
  room3Spots: Room3InteractiveSpot[];
  room4Spots: Room4Spot[];
  walkable: (wx: number, wz: number) => boolean;
  blocksExterior: (wx: number, wz: number) => boolean;
  spawnWorld: { x: number; z: number; yaw: number };
  parkingOrigin: { x: number; z: number };
  footprintPolysWorld: { x: number; z: number }[][];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  return createScaledCanvas(w, h, 512);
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

/** Central lobby main plaque texture (GKH-326, Billy t1041u/t1043u): big "GOALKEEPER HALL OF FAME"
 *  headline over Billy's three approved paragraphs, and nothing else (no subhead, footer, rules or
 *  dividers). Portrait panel, 2.56 m wide x 3.36 m tall, drawn at 2x for crisp high-DPI lettering.
 *  Body is set flush-left with a ragged right edge so long paragraphs read evenly from lobby distance. */
function drawEverybodySoccerPlaque(): THREE.CanvasTexture {
  const K = 2;
  const W = 1408 * K;
  const H = 1848 * K;
  const [c, g] = makeCanvas(W, H);

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#f6f1e7");
  bg.addColorStop(1, "#ede6d8");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = "#8f744b";
  g.lineWidth = 6 * K;
  g.strokeRect(38 * K, 38 * K, W - 76 * K, H - 76 * K);
  g.strokeStyle = "rgba(143,116,75,0.45)";
  g.lineWidth = 2 * K;
  g.strokeRect(52 * K, 52 * K, W - 104 * K, H - 104 * K);

  const BODY = '"Georgia", "EB Garamond", serif';
  // Billy t1077u: "I want it to be a bit more elegant in font. right now the title is too demanding".
  // The headline is set in the museum's Cormorant Garamond at medium 500 (not bold), a little smaller,
  // with open letter-spacing, in warm deep espresso ink instead of heavy Montserrat Bold.
  const SERIF_HEAD = '"Cormorant Garamond", "EB Garamond", Georgia, "Times New Roman", serif';
  const C = EVERYBODY_SOCCER_PLAQUE_COPY;
  g.textBaseline = "top";

  const paintHeadline = () => {
    // Clear the headline band (keep the brass rules) before repainting.
    g.save();
    g.beginPath();
    g.rect(60 * K, 60 * K, W - 120 * K, 470 * K);
    g.clip();
    const band = g.createLinearGradient(0, 0, 0, H);
    band.addColorStop(0, "#f6f1e7");
    band.addColorStop(1, "#ede6d8");
    g.fillStyle = band;
    g.fillRect(0, 0, W, H);
    g.restore();

    g.textAlign = "left";
    g.textBaseline = "top";
    g.fillStyle = "#33291f";
    const headMaxW = W - 2 * 190 * K;
    let headPx = 124 * K;
    const tracking = () => Math.round(headPx * 0.16);
    const lineWidth = (t: string) => {
      const chars = Array.from(t);
      return chars.reduce((n, ch) => n + g.measureText(ch).width, 0) + tracking() * (chars.length - 1);
    };
    g.font = "500 " + headPx + "px " + SERIF_HEAD;
    const widest = Math.max(...C.heading.map(lineWidth));
    if (widest > headMaxW) {
      headPx = Math.floor((headPx * headMaxW) / widest);
      g.font = "500 " + headPx + "px " + SERIF_HEAD;
    }
    const headTop = 168 * K;
    const headLineH = Math.round(headPx * 1.2);
    C.heading.forEach((t, i) => {
      // Manual tracking so the centred line is measured exactly (no trailing letter-space offset).
      let x = (W - lineWidth(t)) / 2;
      for (const ch of Array.from(t)) {
        g.fillText(ch, x, headTop + i * headLineH);
        x += g.measureText(ch).width + tracking();
      }
    });
    return { headTop, headLineH };
  };
  const { headTop, headLineH } = paintHeadline();

  // Three paragraphs, flush left, comfortable leading and clear gaps between paragraphs.
  const marginX = 170 * K;
  const bodyW = W - 2 * marginX;
  g.textAlign = "left";
  g.fillStyle = "#221f1b";

  const wrap = (text: string): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const w of text.split(" ")) {
      const test = line ? line + " " + w : w;
      if (line && g.measureText(test).width > bodyW) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  };
  const bodyTop = headTop + 2 * headLineH + 90 * K;
  const bottomLimit = H - 140 * K;
  // Fit the body: start from a comfortable size and step down until all three paragraphs fit
  // between the headline and the bottom margin (no clipping).
  let bodyPx = 46 * K;
  let lineH = 0;
  let paraGap = 0;
  let wrapped: string[][] = [];
  let blockH = 0;
  for (;;) {
    g.font = "400 " + bodyPx + "px " + BODY;
    lineH = Math.round(bodyPx * 1.46);
    paraGap = Math.round(bodyPx * 1.05);
    wrapped = C.paragraphs.map(wrap);
    const totalLines = wrapped.reduce((n, l) => n + l.length, 0);
    blockH = totalLines * lineH + (wrapped.length - 1) * paraGap;
    if (blockH <= bottomLimit - bodyTop || bodyPx <= 24 * K) break;
    bodyPx -= 1 * K;
  }
  g.font = "400 " + bodyPx + "px " + BODY;
  // Centre the text block vertically in the space under the headline.
  let y = bodyTop + Math.max(0, (bottomLimit - bodyTop - blockH) / 2);
  for (const lines of wrapped) {
    for (const line of lines) {
      g.fillText(line, marginX, y);
      y += lineH;
    }
    y += paraGap;
  }

  const tex = canvasTex(c);
  // Cormorant Garamond arrives from Google Fonts after first paint; repaint the headline once it is ready
  // so the title is never drawn in a fallback face.
  if (typeof document !== "undefined" && document.fonts) {
    if (!document.querySelector("link[data-host-board-font], link[data-lobby-plaque-font]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.dataset.lobbyPlaqueFont = "1";
      link.href =
        "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Cinzel:wght@500&display=swap";
      document.head.appendChild(link);
    }
    const spec = '500 248px "Cormorant Garamond"';
    const ensure = async () => {
      // The stylesheet may still be downloading, so keep asking until the face is really usable.
      for (let i = 0; i < 60; i++) {
        try {
          await document.fonts.load(spec);
        } catch {
          /* retry */
        }
        if (document.fonts.check(spec)) return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return document.fonts.check(spec);
    };
    void ensure().then((ok) => {
      if (!ok) return;
      paintHeadline();
      tex.needsUpdate = true;
    });
  }
  return tex;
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
/** Build a watertight curved vertical slab centered at y=0, facing +localZ.
 *  bendDeg > 0 curves concavely toward the reader (+Z); bendDeg < 0 curves convexly. */
export function curvedSlabGeo(
  arcWidth: number,
  height: number,
  depth: number,
  bendDeg: number,
  segments = 18,
): THREE.BufferGeometry {
  if (Math.abs(bendDeg) < 0.05) {
    return new THREE.BoxGeometry(arcWidth, height, depth);
  }
  const sign = bendDeg > 0 ? 1 : -1;
  const theta = (Math.abs(bendDeg) * Math.PI) / 180;
  const R = arcWidth / theta;
  const sag = R * (1 - Math.cos(theta / 2));
  const zCenter = sign > 0 ? R - sag / 2 : -R + sag / 2;
  const rFront = sign > 0 ? R - depth / 2 : R + depth / 2;
  const rBack = sign > 0 ? R + depth / 2 : R - depth / 2;
  const y0 = -height / 2;
  const y1 = height / 2;

  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const pushV = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) => {
    const k = pos.length / 3;
    pos.push(x, y, z);
    norm.push(nx, ny, nz);
    uv.push(u, v);
    return k;
  };

  const fx: number[] = [], fz: number[] = [], bx: number[] = [], bz: number[] = [];
  const sinA: number[] = [], cosA: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments - 0.5) * theta;
    const s = Math.sin(a), c = Math.cos(a);
    sinA.push(s);
    cosA.push(c);
    fx.push(rFront * s);
    fz.push(zCenter - sign * rFront * c);
    bx.push(rBack * s);
    bz.push(zCenter - sign * rBack * c);
  }

  // 1. Front curved face (+localZ)
  const fBase = pos.length / 3;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const nx = -sign * sinA[i], nz = cosA[i];
    pushV(fx[i], y0, fz[i], nx, 0, nz, t, 0);
    pushV(fx[i], y1, fz[i], nx, 0, nz, t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = fBase + i * 2;
    idx.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }

  // 2. Back curved face (-localZ)
  const bBase = pos.length / 3;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const nx = sign * sinA[i], nz = -cosA[i];
    pushV(bx[i], y0, bz[i], nx, 0, nz, 1 - t, 0);
    pushV(bx[i], y1, bz[i], nx, 0, nz, 1 - t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = bBase + i * 2;
    idx.push(a + 2, a, a + 1, a + 2, a + 1, a + 3);
  }

  // 3. Top cap (+Y)
  const tBase = pos.length / 3;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pushV(fx[i], y1, fz[i], 0, 1, 0, t, 0);
    pushV(bx[i], y1, bz[i], 0, 1, 0, t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = tBase + i * 2;
    idx.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }

  // 4. Bottom cap (-Y)
  const btBase = pos.length / 3;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pushV(fx[i], y0, fz[i], 0, -1, 0, t, 0);
    pushV(bx[i], y0, bz[i], 0, -1, 0, t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = btBase + i * 2;
    idx.push(a, a + 3, a + 2, a, a + 1, a + 3);
  }

  // 5. Left end cap (i = 0)
  {
    const nx = -cosA[0], nz = -sign * sinA[0];
    const b0 = pushV(bx[0], y0, bz[0], nx, 0, nz, 0, 0);
    const f0 = pushV(fx[0], y0, fz[0], nx, 0, nz, 1, 0);
    const f1 = pushV(fx[0], y1, fz[0], nx, 0, nz, 1, 1);
    const b1 = pushV(bx[0], y1, bz[0], nx, 0, nz, 0, 1);
    idx.push(b0, f0, f1, b0, f1, b1);
  }

  // 6. Right end cap (i = segments)
  {
    const n = segments;
    const nx = cosA[n], nz = sign * sinA[n];
    const f0 = pushV(fx[n], y0, fz[n], nx, 0, nz, 0, 0);
    const b0 = pushV(bx[n], y0, bz[n], nx, 0, nz, 1, 0);
    const b1 = pushV(bx[n], y1, bz[n], nx, 0, nz, 1, 1);
    const f1 = pushV(fx[n], y1, fz[n], nx, 0, nz, 0, 1);
    idx.push(f0, b0, b1, f0, b1, f1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Concentric curved arc plaque surface sitting proudOffset outward from a curved slab's front or back face. */
function curvedArcFaceGeo(
  plaqueArcWidth: number,
  plaqueHeight: number,
  slabArcWidth: number,
  slabDepth: number,
  bendDeg: number,
  side: "front" | "back",
  proudOffset: number,
  segments = 18,
): THREE.BufferGeometry {
  if (Math.abs(bendDeg) < 0.05) {
    const g = new THREE.PlaneGeometry(plaqueArcWidth, plaqueHeight);
    if (side === "back") g.rotateY(Math.PI);
    g.translate(0, 0, side === "front" ? slabDepth / 2 + proudOffset : -(slabDepth / 2 + proudOffset));
    return g;
  }
  const sign = bendDeg > 0 ? 1 : -1;
  const thetaSlab = (Math.abs(bendDeg) * Math.PI) / 180;
  const R = slabArcWidth / thetaSlab;
  const sag = R * (1 - Math.cos(thetaSlab / 2));
  const zCenter = sign > 0 ? R - sag / 2 : -R + sag / 2;
  const rFace =
    side === "front"
      ? sign > 0
        ? R - slabDepth / 2 - proudOffset
        : R + slabDepth / 2 + proudOffset
      : sign > 0
        ? R + slabDepth / 2 + proudOffset
        : R - slabDepth / 2 - proudOffset;
  const thetaPlaque = plaqueArcWidth / rFace;
  const y0 = -plaqueHeight / 2;
  const y1 = plaqueHeight / 2;

  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = (t - 0.5) * thetaPlaque;
    const s = Math.sin(a), c = Math.cos(a);
    const x = rFace * s;
    const z = zCenter - sign * rFace * c;
    const nx = side === "front" ? -sign * s : sign * s;
    const nz = side === "front" ? c : -c;
    const u = side === "front" ? t : 1 - t;
    pos.push(x, y0, z, x, y1, z);
    norm.push(nx, 0, nz, nx, 0, nz);
    uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    if (side === "front") {
      idx.push(a, a + 2, a + 3, a, a + 3, a + 1);
    } else {
      idx.push(a + 2, a, a + 1, a + 2, a + 1, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Word-wrap helper returning line strings without drawing, for exact height measurement and zero overflow. */
function measureWrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (g.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

const monolithArtLoader = new THREE.TextureLoader();
const monolithArtBase = (import.meta.env.BASE_URL || "./") + "art/archive-monoliths/";

const americanKeeperBackArt: Record<string, string> = {
  "mono-00": "01-hope-solo", // Hope Solo — 2015 high claim
  "mono-02": "02-walter-romanowicz", // Walter Romanowicz — 1947 Fall River
  "mono-05": "03-tim-howard", // Tim Howard — 2014 vs. Belgium
  "mono-07": "04-marianne-rogers", // Marianne Rogers — early 1980s UNC
  "mono-08": "05-mary-harvey", // Mary Harvey — 1991 World Cup final
  "mono-10": "06-jimmy-douglas", // Jimmy Douglas — 1930 World Cup
  "mono-16": "07-frank-borghi", // Frank Borghi — 1950 vs. England
  "mono-19": "08-briana-scurry", // Briana Scurry — 1999 Rose Bowl
  "mono-21": "09-brad-friedel", // Brad Friedel — 2002 vs. South Korea
  "mono-22": "10-michelle-betos", // Michelle Betos — 2015 diving header
  "mono-27": "11-bob-rigby", // Bob Rigby — 1973 Philadelphia Atoms
  "mono-28": "12-tony-meola", // Tony Meola — 1994 vs. Colombia
  "mono-30": "13-alyssa-naeher", // Alyssa Naeher — 2019 vs. England
};

function loadMonolithBackArt(id: string, mat: THREE.MeshBasicMaterial): void {
  const keeperArt = americanKeeperBackArt[id];
  monolithArtLoader.load(
    keeperArt ? monolithArtBase + "american-keepers/" + keeperArt + ".webp" : monolithArtBase + id + ".webp",
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      mat.map = tex;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
    },
  );
}


/**
 * Archival photos for Archive monolith #1 (the double-wide mono-00 + mono-01 multi-sport monolith), Billy V request.
 * Local copies live under public/art/archive-monoliths/mono-00-photos/ so they never depend on the Squarespace CDN.
 * The two newspaper clippings are tightly cropped to the photograph, its printed caption and photo credit.
 */
export interface ArchiveMonolithPhoto {
  file: string;
  alt: string;
  caption: string;
  credit?: string;
}
export const MONO_00_ARCHIVE_PHOTOS: readonly ArchiveMonolithPhoto[] = [
  {
    file: "mono-00-virginia-baseball.webp",
    alt: "Tony Meola, in a Virginia baseball uniform, laying down a bunt.",
    caption: "Tony Meola, in a Virginia baseball uniform, laying down a bunt.",
  },
  {
    file: "mono-00-hope-solo-richland-basketball.webp",
    alt: "Newspaper photograph of Richland's Hope Solo reaching for a rebound against Kamiakin",
    caption:
      "\u201cA first-quarter rebound is up for grabs as Richland's Hope Solo, left, and Kamiakin's Kim Albano (15) and Emily Autrey move in during the Bombers' 42-32 Big Nine victory at Art Dawald Gym in Richland on Friday.\u201d",
    credit: "Herald/Andr\u00e9 Rarien",
  },
  {
    file: "mono-00-tim-howard-north-brunswick-basketball.webp",
    alt: "Newspaper photograph of Tim Howard of North Brunswick driving to the basket over a St. Joseph's defender",
    caption:
      "\u201cAIR HOWARD: Tim Howard of North Brunswick glides over Brian Wilson of St. Joseph's for a basket Saturday in the GMC Tournament championship game.\u201d",
    credit: "Mark R. Sullivan/Staff Photographer",
  },
  {
    file: "mono-00-red-sox-baseball.webp",
    alt: "Johnny Reder with two other Red Sox players, holding bats.",
    caption: "Johnny Reder with two other Red Sox players, holding bats.",
  },
  {
    file: "mono-00-baltimore-sun-1995-zach-thornton.webp",
    alt: "The Baltimore Sun clipping with lists of top lacrosse players and a photograph of Loyola midfielder Zach Thornton",
    caption:
      "The Baltimore Sun, Feb. 24, 1995, p. 154. “Loyola midfielder Zach Thornton is considered the fastest player in Division I.”",
    credit: "Kim Hairston/Sun Staff Photo",
  },
];
const mono00PhotoBase = (import.meta.env.BASE_URL || "./") + "art/archive-monoliths/mono-00-photos/";
const mono00PhotoImages: (HTMLImageElement | null)[] = MONO_00_ARCHIVE_PHOTOS.map(() => null);
let mono00PhotosRequested = false;
const mono00PhotoWaiters: (() => void)[] = [];

export function archiveMonolithPhotoUrl(file: string): string {
  return mono00PhotoBase + file;
}

function requestMono00Photos(onEach: () => void): void {
  mono00PhotoWaiters.push(onEach);
  if (mono00PhotosRequested) return;
  mono00PhotosRequested = true;
  MONO_00_ARCHIVE_PHOTOS.forEach((p, i) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      mono00PhotoImages[i] = img;
      for (const w of mono00PhotoWaiters) w();
    };
    img.src = mono00PhotoBase + p.file;
  });
}

/** Draw one archival photo, fully visible (contain), inside a walnut frame with a thin brass liner. */
function drawFramedArchivePhoto(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const frame = Math.max(5, Math.round(h * 0.028));
  g.save();
  g.shadowColor = "rgba(60, 42, 24, 0.30)";
  g.shadowBlur = 12;
  g.shadowOffsetY = 4;
  g.fillStyle = "#4a3424";
  g.fillRect(x, y, w, h);
  g.restore();
  const wood = g.createLinearGradient(x, y, x + w, y);
  wood.addColorStop(0, "#543b28");
  wood.addColorStop(0.5, "#5e4330");
  wood.addColorStop(1, "#4a3322");
  g.fillStyle = wood;
  g.fillRect(x, y, w, h);
  g.strokeStyle = "#c2a05c";
  g.lineWidth = 2;
  g.strokeRect(x + frame - 1, y + frame - 1, w - 2 * frame + 2, h - 2 * frame + 2);
  const ix = x + frame + 2;
  const iy = y + frame + 2;
  const iw = w - 2 * (frame + 2);
  const ih = h - 2 * (frame + 2);
  g.fillStyle = "#f3ecdf";
  g.fillRect(ix, iy, iw, ih);
  if (img && img.naturalWidth > 0) {
    const k = Math.min(iw / img.naturalWidth, ih / img.naturalHeight);
    const dw = img.naturalWidth * k;
    const dh = img.naturalHeight * k;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
  }
  g.strokeStyle = "rgba(40, 30, 20, 0.35)";
  g.lineWidth = 1;
  g.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);
}

/** High-contrast museum reading plaque texture for an Archive monolith (1024px tall, aspect-matched, zero overflow). */
/**
 * Billy t1058u: half as many Archive monoliths, each twice as wide. Each face pair is unified into one
 * double-wide monolith carrying both halves side by side; the unpaired exit monolith #31 is doubled too.
 * The 13 wide monoliths zig-zag on alternating sides of the runner, fronts angled toward the approaching
 * walker so the history reads in order without turning around. Positions were checked for clearance from
 * the runner, walls, the centre stadium and neighbouring monoliths.
 */
interface UnifiedMonolithLayout {
  id: string;
  partnerId: string | null;
  backId: string;
  u: number;
  v: number;
  nu: number;
  nv: number;
  /** Signed arc bend in degrees; falls back to the monolith spec's bendDeg when omitted. */
  bendDeg?: number;
}
// GKH-376: Billy V's adjusted Main Archive layout (floor-plan submission, t1179u).
// GKH-383: Billy V's restructured layout (floor-plan export, t1226u-t1230u): positions, rotations and bends.
// Monoliths 9, 11 and 13 are moved inward from the perimeter walls to leave a clear ochre margin.
// GKH-383: Billy V's floor-plan edit (t1249u): new positions, rotations and bends (45 deg curves; #9 and #13 flat, #10 at 22 deg).
export const ARCHIVE_UNIFIED_MONOLITHS: readonly UnifiedMonolithLayout[] = [
    { id: "mono-00", partnerId: "mono-01", backId: "mono-00", u: 17.465, v: -11.786, nu: -0.994, nv: 0.113, bendDeg: 45 }, // 1
    { id: "mono-02", partnerId: "mono-03", backId: "mono-02", u: 13.042, v: -17.902, nu: 0.674, nv: 0.739, bendDeg: 45 }, // 2
    { id: "mono-04", partnerId: "mono-05", backId: "mono-05", u: 20.067, v: -20.508, nu: -0.996, nv: -0.092, bendDeg: 45 }, // 3
    { id: "mono-06", partnerId: "mono-07", backId: "mono-07", u: 21.166, v: -29.346, nu: 0.191, nv: 0.982, bendDeg: 45 }, // 4
    { id: "mono-08", partnerId: "mono-09", backId: "mono-08", u: 29.21, v: -27.225, nu: -0.987, nv: -0.161, bendDeg: 45 }, // 5
    { id: "mono-10", partnerId: "mono-11", backId: "mono-10", u: 27.252, v: -35.656, nu: 0.592, nv: 0.806, bendDeg: 45 }, // 6
    { id: "mono-16", partnerId: "mono-17", backId: "mono-16", u: 34.037, v: -39.887, nu: -0.897, nv: 0.443, bendDeg: 45 }, // 7
    { id: "mono-18", partnerId: "mono-19", backId: "mono-19", u: 33.701, v: -25.755, nu: 0.589, nv: -0.808, bendDeg: 45 }, // 8
    { id: "mono-20", partnerId: "mono-21", backId: "mono-21", u: 42.8, v: -22.543, nu: -1, nv: -0.016, bendDeg: 0 }, // 9 flat
    { id: "mono-22", partnerId: "mono-23", backId: "mono-22", u: 36.882, v: -15.965, nu: 0.993, nv: 0.116, bendDeg: 22 }, // 10
    { id: "mono-26", partnerId: "mono-27", backId: "mono-27", u: 34.15, v: -3.68, nu: 0.126, nv: -0.992, bendDeg: 45 }, // 11
    { id: "mono-28", partnerId: "mono-29", backId: "mono-28", u: 28.404, v: -10.678, nu: 0.168, nv: 0.986, bendDeg: 45 }, // 12
    { id: "mono-30", partnerId: null, backId: "mono-30", u: 24.406, v: -3.714, nu: 0.002, nv: -1, bendDeg: 0 }, // 13 flat
];

/** Walk-order ids of the unified monoliths (primary id of each pair). */
export const ARCHIVE_UNIFIED_ORDER: readonly string[] = ARCHIVE_UNIFIED_MONOLITHS.map((m) => m.id);

/** Double-wide front plaque: one museum chapter, one warm palette, one continuous story. */
function drawUnifiedMonolithPlaque(
  primary: ArchiveMonolithSpec,
  partner: ArchiveMonolithSpec | null,
  aspect: number,
  onPhotosLoaded?: () => void,
): THREE.CanvasTexture {
  const { chapter, paragraphs, quotes, footnotes } = archiveChapterContent(primary, partner);
  const H = 1024;
  const W = Math.max(880, Math.round(H * aspect));
  const RES = IS_MOBILE_TIER ? Math.min(1.5, 512 / Math.max(W, H)) : 1.5;
  const [c, g] = makeCanvas(Math.round(W * RES), Math.round(H * RES));
  const SANS = '"Montserrat", "Helvetica Neue", Arial, sans-serif';
  const BODY = '"Georgia", "EB Garamond", serif';
  const INK = "#2b2118";
  const WALNUT = "#4d3624";
  const OCHRE = "#805a2b";
  const BRASS = "#b5914f";
  const CREAM = "#f8f0df";
  const items = chapter.items ?? [];

  const redraw = () => {
    g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    g.textBaseline = "top";
    g.textAlign = "left";

    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#f7efdf");
    bg.addColorStop(0.55, "#f1e6d0");
    bg.addColorStop(1, "#eadcc2");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Faint travertine veining, deterministic across redraws.
    let seed = 367 + primary.index * 31;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    g.save();
    for (let i = 0; i < 90; i++) {
      const x = rnd() * W, y = rnd() * H, len = 80 + rnd() * 420;
      g.strokeStyle = "rgba(130, 96, 52, " + (0.025 + rnd() * 0.035).toFixed(3) + ")";
      g.lineWidth = 1 + rnd() * 3;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + len * 0.3, y - 5, x + len * 0.65, y + 6, x + len, y + 1);
      g.stroke();
    }
    g.restore();

    g.fillStyle = WALNUT;
    g.fillRect(0, 0, W, 18);
    g.fillStyle = BRASS;
    g.fillRect(0, 18, W, 4);
    g.strokeStyle = "rgba(150, 112, 60, 0.48)";
    g.lineWidth = 2;
    g.strokeRect(22, 40, W - 44, H - 62);

    const PAD = 76;
    const X = PAD;
    const CW = W - PAD * 2;
    const BOTTOM = H - 66;
    const centered = chapter.layout === "closing";

    // Single chapter title and subtitle.
    let y = 72;
    g.textAlign = centered ? "center" : "left";
    const hx = centered ? W / 2 : X;
    let titlePx = 66;
    g.font = "700 " + titlePx + "px " + BODY;
    while (g.measureText(chapter.title).width > CW && titlePx > 40) {
      titlePx -= 2;
      g.font = "700 " + titlePx + "px " + BODY;
    }
    g.fillStyle = WALNUT;
    g.fillText(chapter.title, hx, y);
    y += titlePx + 14;
    if (chapter.subtitle) {
      g.font = "500 23px " + SANS;
      g.fillStyle = OCHRE;
      g.fillText(chapter.subtitle, hx, y);
      y += 40;
    }
    g.fillStyle = BRASS;
    g.fillRect(X, y + 6, CW, 2);
    y += 38;
    g.textAlign = "left";
    const TOP = y;

    type Block =
      | { t: "p"; text: string; lead?: boolean; center?: boolean }
      | { t: "q"; q: ArchiveMonolithQuote; dark?: boolean; plain?: boolean }
      | { t: "item"; item: ArchiveChapterItem; dark?: boolean; stat?: boolean };

    const P = (text: string, lead = false, center = false): Block => ({ t: "p", text, lead, center });
    const Q = (q: ArchiveMonolithQuote, dark = false, plain = false): Block => ({ t: "q", q, dark, plain });
    const I = (item: ArchiveChapterItem, dark = false, stat = false): Block => ({ t: "item", item, dark, stat });

    const lines = (text: string, font: string, width: number): string[] => {
      g.font = font;
      return measureWrapLines(g, text, Math.max(20, width));
    };
    const write = (ls: string[], x: number, yy: number, font: string, lh: number, color: string, align: CanvasTextAlign = "left") => {
      g.font = font;
      g.fillStyle = color;
      g.textAlign = align;
      g.textBaseline = "top";
      ls.forEach((l, i) => g.fillText(l, x, yy + i * lh));
      g.textAlign = "left";
    };

    const block = (b: Block, x: number, yy: number, w: number, s: number, draw: boolean): number => {
      if (b.t === "p") {
        const px = (b.lead ? 39 : 31) * s;
        const lh = px * 1.34;
        const font = (b.lead ? "italic 400 " : "400 ") + px + "px " + BODY;
        const ls = lines(b.text, font, w);
        if (draw) write(ls, b.center ? x + w / 2 : x, yy, font, lh, b.lead ? WALNUT : INK, b.center ? "center" : "left");
        return ls.length * lh;
      }
      if (b.t === "q") {
        const pad = b.plain ? 0 : 28;
        const px = 29 * s;
        const lh = px * 1.32;
        const font = "italic 400 " + px + "px " + BODY;
        const cpx = Math.max(16, 18 * s);
        const cfont = "600 " + cpx + "px " + SANS;
        const ls = lines("“" + b.q.text + "”", font, w - pad * 2);
        const cs = lines("— " + b.q.cite, cfont, w - pad * 2);
        const top = b.plain ? 0 : 26;
        const h = top + ls.length * lh + 14 + cs.length * (cpx + 6) + (b.plain ? 0 : 20);
        if (draw) {
          if (!b.plain) {
            g.fillStyle = b.dark ? WALNUT : "rgba(181, 145, 79, 0.16)";
            g.fillRect(x, yy, w, h);
            if (!b.dark) {
              g.fillStyle = BRASS;
              g.fillRect(x, yy, 5, h);
            }
          }
          write(ls, x + pad, yy + top, font, lh, b.dark ? CREAM : "#352719");
          write(cs, x + pad, yy + top + ls.length * lh + 14, cfont, cpx + 6, b.dark ? "#e5c991" : "#6c4d29");
        }
        return h;
      }
      const it = b.item;
      const fg = b.dark ? CREAM : WALNUT;
      const sub = b.dark ? "#f0e2c8" : INK;
      if (b.stat) {
        const bigPx = 132 * s;
        const bigFont = "700 " + bigPx + "px " + BODY;
        const font = "400 " + 29 * s + "px " + BODY;
        const ls = lines(it.text, font, w);
        const h = bigPx + 12 + ls.length * 29 * s * 1.3;
        if (draw) {
          write([it.big], x, yy, bigFont, bigPx, fg);
          write(ls, x, yy + bigPx + 12, font, 29 * s * 1.3, sub);
        }
        return h;
      }
      if (it.bar !== undefined) {
        const bigFont = "700 " + 48 * s + "px " + BODY;
        const font = "500 " + 27 * s + "px " + SANS;
        const h = 92 * s;
        if (draw) {
          write([it.big], x, yy, bigFont, 50 * s, fg);
          write([it.text], x + 100 * s, yy + 12 * s, font, 30 * s, sub);
          g.fillStyle = b.dark ? "rgba(248,240,223,0.16)" : "rgba(77,54,36,0.12)";
          g.fillRect(x, yy + 62 * s, w, 10 * s);
          g.fillStyle = b.dark ? "#d2ae6c" : OCHRE;
          g.fillRect(x, yy + 62 * s, w * it.bar, 10 * s);
        }
        return h;
      }
      // Timeline / milestone row: date or short label above its description.
      const bigPx = 34 * s;
      const bigFont = "700 " + bigPx + "px " + BODY;
      const px = 24 * s;
      const font = "400 " + px + "px " + BODY;
      const lh = px * 1.3;
      g.font = bigFont;
      const dateW = Math.min(w * 0.43, Math.max(112 * s, g.measureText(it.big).width + 22));
      const stacked = g.measureText(it.big).width + 22 > w * 0.43;
      if (stacked) {
        const bs = lines(it.big, bigFont, w);
        const ls = lines(it.text, font, w);
        const h = bs.length * bigPx * 1.15 + 5 + ls.length * lh;
        if (draw) {
          write(bs, x, yy, bigFont, bigPx * 1.15, fg);
          write(ls, x, yy + bs.length * bigPx * 1.15 + 5, font, lh, sub);
        }
        return h;
      }
      const ls = lines(it.text, font, w - dateW);
      const h = Math.max(bigPx * 1.15, ls.length * lh);
      if (draw) {
        write([it.big], x, yy, bigFont, bigPx * 1.15, b.dark ? "#e5c991" : OCHRE);
        write(ls, x + dateW, yy + 5 * s, font, lh, sub);
      }
      return h;
    };

    const stack = (bs: Block[], x: number, yy: number, w: number, s: number, draw: boolean, gap = 24): number => {
      let h = 0;
      bs.forEach((b, i) => {
        if (i > 0) h += (b.t === "item" && bs[i - 1].t === "item" ? gap * 0.85 : gap) * Math.min(1.15, s);
        h += block(b, x, yy + h, w, s, draw);
      });
      return h;
    };

    const place = (bs: Block[], x: number, top: number, w: number, bottom: number, s: number, gap = 24): void => {
      const h = stack(bs, x, top, w, s, false, gap);
      stack(bs, x, top + Math.max(0, (bottom - top - h) / 2), w, s, true, gap);
    };

    const footBlocks = footnotes.map((f) => P(f));
    const narrative = paragraphs.map((p) => P(p));
    if (chapter.narrativeQuote) {
      narrative.splice(chapter.narrativeQuote.afterParagraph + 1, 0, Q(chapter.narrativeQuote.quote));
    }
    const body = [...narrative, ...footBlocks];
    const avail = BOTTOM - TOP;

    // Choose the largest common scale for which every region fits.
    const fit = (check: (s: number) => boolean, max = 1.35): number => {
      for (let s = max; s >= 0.45; s -= 0.025) if (check(s)) return s;
      return 0.45;
    };

    const railBlocks = (dark: boolean): Block[] => {
      const stat = primary.id === "mono-22";
      const out: Block[] = [];
      if (stat) items.forEach((it) => out.push(I(it, dark, true)));
      quotes.forEach((q) => out.push(Q(q, dark, true)));
      if (!stat) items.forEach((it) => out.push(I(it, dark)));
      return out;
    };

    const drawRail = (narrative: Block[], top: number, s: number, draw: boolean): boolean => {
      const gap = 64;
      const split = chapter.split ?? 0.6;
      const lw = Math.round((CW - gap) * split);
      const rw = CW - gap - lw;
      const rx = X + lw + gap;
      const pad = 36;
      const dark = !!chapter.dark;
      const rb = railBlocks(dark);
      const lh = stack(narrative, 0, 0, lw, s, false);
      const rh = stack(rb, 0, 0, rw - pad * 2, s, false, 34);
      const bottom = BOTTOM;
      const fits = lh <= bottom - top && rh + pad * 2 <= bottom - top;
      if (!draw) return fits;
      place(narrative, X, top, lw, bottom, s);
      const panelH = Math.min(bottom - top, Math.max(rh + pad * 2 + 40, (bottom - top) * 0.78));
      const py = top + (bottom - top - panelH) / 2;
      g.fillStyle = dark ? WALNUT : "rgba(181, 145, 79, 0.17)";
      g.fillRect(rx, py, rw, panelH);
      g.fillStyle = BRASS;
      g.fillRect(rx, py, rw, 5);
      // Draw rail content with subtle separators between distinct highlights.
      let ry = py + (panelH - rh) / 2;
      rb.forEach((b, i) => {
        if (i > 0) {
          const gg = (b.t === "item" && rb[i - 1].t === "item" ? 34 * 0.85 : 34) * Math.min(1.15, s);
          if (b.t !== "item" || rb[i - 1].t !== "item") {
            g.fillStyle = dark ? "rgba(229,201,145,0.38)" : "rgba(150,112,60,0.38)";
            g.fillRect(rx + pad, ry + gg / 2, rw - pad * 2, 1.5);
          }
          ry += gg;
        }
        ry += block(b, rx + pad, ry, rw - pad * 2, s, true);
      });
      return fits;
    };

    if (chapter.layout === "photos") {
      const gap = 60;
      const lw = Math.round((CW - gap) * 0.50);
      const rw = CW - gap - lw;
      const rx = X + lw + gap;
      const left: Block[] = [...paragraphs.map((p) => P(p)), ...quotes.map((q) => Q(q)), ...footBlocks];
      const s = fit((sc) => stack(left, 0, 0, lw, sc, false) <= avail);
      place(left, X, TOP, lw, BOTTOM, s);

      const fallbackAspects = [1440 / 1365, 1522 / 2284, 590 / 1662, 1022 / 800, 2473 / 1457];
      const aspects = MONO_00_ARCHIVE_PHOTOS.map((_, i) => {
        const img = mono00PhotoImages[i];
        return img && img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : fallbackAspects[i];
      });
      const captions = [
        "Tony Meola, 1988",
        "Hope Solo, 1998",
        "Tim Howard, 1997",
        "Johnny Reder, 1932",
        "Zach Thornton, 1995",
      ];
      const capFont = "600 19px " + SANS;
      const capLh = 25;
      const capSpace = 12 + capLh;
      type Slot = { x: number; y: number; w: number; h: number };

      // Two tiers: the existing three photographs above, the two additions below.
      // Justified rows preserve each photograph's full frame and native aspect ratio.
      const rows = [[0, 1, 2], [3, 4]];
      const pg = 24;
      const rowGap = 26;
      g.font = capFont;
      const capWidths = captions.map((caption) => g.measureText(caption).width);
      const maxHeights = rows.map((row) =>
        (rw - pg * (row.length - 1)) / row.reduce((sum, i) => sum + aspects[i], 0),
      );

      // Add only the space needed to keep every caption centered under its photo.
      const makeRow = (r: number, h: number, y: number): Slot[] | null => {
        const row = rows[r];
        const widths = row.map((i) => h * aspects[i]);
        const leading = Math.max(0, (capWidths[row[0]] - widths[0]) / 2);
        const last = row.length - 1;
        const trailing = Math.max(0, (capWidths[row[last]] - widths[last]) / 2);
        const gaps = row.slice(1).map((i, j) => {
          const prev = row[j];
          const needed = (capWidths[prev] + capWidths[i]) / 2 + 16 - (widths[j] + widths[j + 1]) / 2;
          return Math.max(pg, needed);
        });
        const total = leading + widths.reduce((sum, w) => sum + w, 0) + gaps.reduce((sum, gap) => sum + gap, 0) + trailing;
        if (total > rw + 0.01) return null;
        let x = (rw - total) / 2 + leading;
        return row.map((_, j) => {
          const sl = { x, y, w: widths[j], h };
          x += widths[j] + (gaps[j] ?? 0);
          return sl;
        });
      };

      let best: Slot[] | null = null;
      let bestHeight = 0;
      let bestScore = -Infinity;
      for (let h0 = 120; h0 <= maxHeights[0]; h0 += 2) {
        const top = makeRow(0, h0, 0);
        if (!top) continue;
        const by = h0 + capSpace + rowGap;
        const h1 = Math.min(maxHeights[1], avail - by - capSpace);
        if (h1 < 120) continue;
        let bottom: Slot[] | null = null;
        let fittedBottom = h1;
        for (; fittedBottom >= 120; fittedBottom -= 2) {
          bottom = makeRow(1, fittedBottom, by);
          if (bottom) break;
        }
        if (!bottom) continue;
        const slots: Slot[] = [];
        rows[0].forEach((i, j) => { slots[i] = top[j]; });
        rows[1].forEach((i, j) => { slots[i] = bottom![j]; });
        const score = slots.reduce((sum, sl) => sum + Math.log(sl.w * sl.h), 0);
        if (score > bestScore) {
          bestScore = score;
          best = slots;
          bestHeight = by + fittedBottom + capSpace;
        }
      }
      if (best) {
        const oy = TOP + Math.max(0, (avail - bestHeight) / 2);
        best.forEach((sl, i) => {
          drawFramedArchivePhoto(g, mono00PhotoImages[i], rx + sl.x, oy + sl.y, sl.w, sl.h);
          write([captions[i]], rx + sl.x + sl.w / 2, oy + sl.y + sl.h + 12, capFont, capLh, "#5b432b", "center");
        });
      }
    } else if (chapter.layout === "rail") {
      const s = fit((sc) => drawRail(body, TOP, sc, false));
      drawRail(body, TOP, s, true);
    } else if (chapter.layout === "lead") {
      // A full-width opening sentence introduces the whole chapter; the story continues below.
      const first = paragraphs[0] ?? "";
      const cut = first.indexOf(". ");
      const lead = cut > 0 ? first.slice(0, cut + 1) : first;
      const rest = cut > 0 ? first.slice(cut + 2) : "";
      const remainder = [rest, ...paragraphs.slice(1)].filter(Boolean).map((p) => P(p)).concat(footBlocks);
      const leadBlock = [P(lead, true)];
      const s = fit((sc) => {
        const h = stack(leadBlock, 0, 0, CW, sc, false);
        return drawRail(remainder, TOP + h + 38, sc, false);
      });
      const h = stack(leadBlock, X, TOP, CW, s, true);
      drawRail(remainder, TOP + h + 38, s, true);
    } else if (chapter.layout === "bottom") {
      // Full-width continuous narrative above a single horizontal band of highlights.
      const inset = 36;
      const nw = CW - inset * 2;
      const cols = quotes.length > 0 ? quotes.length : items.length;
      const dark = !!chapter.dark;
      const pad = 30;
      const colGap = 34;
      const colW = (CW - pad * 2 - colGap * (cols - 1)) / Math.max(1, cols);

      const cell = (i: number, x: number, yy: number, s: number, draw: boolean): number => {
        if (quotes.length > 0) return block(Q(quotes[i], dark, true), x, yy, colW, s, draw);
        const it = items[i];
        const bp = 32 * s;
        const bf = "700 " + bp + "px " + BODY;
        const px = 22 * s;
        const f = "400 " + px + "px " + BODY;
        const bs = lines(it.big, bf, colW);
        const ls = lines(it.text, f, colW);
        const h = 22 + bs.length * bp * 1.15 + 8 + ls.length * px * 1.3;
        if (draw) {
          g.fillStyle = dark ? "#d2ae6c" : BRASS;
          g.beginPath();
          g.arc(x + 6, yy + 6, 6, 0, Math.PI * 2);
          g.fill();
          write(bs, x, yy + 22, bf, bp * 1.15, dark ? "#ecd29f" : OCHRE);
          write(ls, x, yy + 22 + bs.length * bp * 1.15 + 8, f, px * 1.3, dark ? CREAM : INK);
        }
        return h;
      };
      const bandH = (s: number) => {
        let m = 0;
        for (let i = 0; i < cols; i++) m = Math.max(m, cell(i, 0, 0, s, false));
        return m + pad * 2;
      };
      const s = fit((sc) => stack(body, 0, 0, nw, sc, false, 28) + 42 + bandH(sc) <= avail);
      const nh = stack(body, 0, 0, nw, s, false, 28);
      const bh = bandH(s);
      const free = Math.max(0, avail - nh - bh - 42);
      const ny = TOP + free * 0.35;
      stack(body, X + inset, ny, nw, s, true, 28);
      const by = ny + nh + 42 + free * 0.3;
      g.fillStyle = dark ? WALNUT : "rgba(181, 145, 79, 0.17)";
      g.fillRect(X, by, CW, bh);
      for (let i = 0; i < cols; i++) {
        const cx = X + pad + i * (colW + colGap);
        cell(i, cx, by + pad, s, true);
        if (i > 0) {
          g.fillStyle = dark ? "rgba(229,201,145,0.30)" : "rgba(150,112,60,0.32)";
          g.fillRect(cx - colGap / 2, by + pad, 1.5, bh - pad * 2);
        }
      }
    } else {
      // Closing chapter: a broad, centered final statement.
      const sentences = paragraphs.join(" ").split(/(?<=\.)\s+/);
      const last = sentences.length > 1 ? sentences[sentences.length - 1] : "";
      const main = sentences.length > 1 ? sentences.slice(0, -1).join(" ") : paragraphs.join(" ");
      const w = CW - 180;
      const bs: Block[] = [P(main, false, true), ...(last ? [P(last, true, true)] : []), ...footBlocks];
      const s = fit((sc) => stack(bs, 0, 0, w, sc, false, 48) <= avail, 1.65);
      place(bs, X + 90, TOP, w, BOTTOM, s, 48);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  };

  redraw();
  if (chapter.layout === "photos") requestMono00Photos(() => {
    redraw();
    if (onPhotosLoaded) onPhotosLoaded();
  });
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

/** Women's Hall classic floor-runner finish: slightly lighter warm sandstone with a faint weave. */
function archiveRunnerTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = "#e6e1d6";
  g.fillRect(0, 0, S, S);
  g.fillStyle = "rgba(236,214,176,0.62)";
  g.fillRect(0, 0, S, S);
  let seed = 77;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() > 0.5 ? "rgba(255,246,226,0.12)" : "rgba(160,124,80,0.08)";
    g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  g.strokeStyle = "rgba(160,124,80,0.05)";
  g.lineWidth = 1;
  for (let y = 0; y < S; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  const t = canvasTex(c, true);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1 / 2.4);
  return t;
}

/**
 * TEMPORARY walk numbers (Billy t853u): #01..#31 in the original counter-clockwise walking order,
 * starting from the lobby doorway. GKH-296: the approved v3 layout keeps the original walk numbers,
 * so each monolith keeps its original number (index + 1) and the numbers of the removed monoliths
 * (#13-#16, #25-#26) are simply skipped. Remove once Billy has given his monolith details.
 */
export const ARCHIVE_WALK_NUMBERS: ReadonlyMap<string, number> = new Map(
  ARCHIVE_MONOLITHS.map((s) => [s.id, s.index + 1] as [string, number]),
);

export function archiveWalkLabel(id: string): string {
  const k = ARCHIVE_WALK_NUMBERS.get(id);
  return k ? "#" + String(k).padStart(2, "0") : "";
}

/** Bold temporary number badge: cream pill with a dark numeral and brass rim, readable from several metres. */
function drawArchiveNumberBadge(label: string, compact = false): THREE.CanvasTexture {
  const W = 512, H = compact ? 300 : 300;
  const [c, g] = makeCanvas(W, H);
  g.clearRect(0, 0, W, H);
  const r = 56;
  const rr = (x: number, y: number, w: number, h: number, rad: number) => {
    g.beginPath();
    g.moveTo(x + rad, y);
    g.lineTo(x + w - rad, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rad);
    g.lineTo(x + w, y + h - rad);
    g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    g.lineTo(x + rad, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rad);
    g.lineTo(x, y + rad);
    g.quadraticCurveTo(x, y, x + rad, y);
    g.closePath();
  };
  rr(8, 8, W - 16, H - 16, r);
  g.fillStyle = "#1d1a16";
  g.fill();
  rr(22, 22, W - 44, H - 44, r - 12);
  g.fillStyle = "#f6f0e2";
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = "#b5914f";
  g.stroke();
  g.fillStyle = "#17130f";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = '800 210px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  g.fillText(label, W / 2, H / 2 + 8);
  const t = canvasTex(c);
  t.anisotropy = 8;
  return t;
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
  const monolithGreenMat = new THREE.MeshBasicMaterial({ color: 0x34485e }); // muted dusty slate-navy blue (Era B; series key stays "green")
  const monolithWalnutMat = new THREE.MeshBasicMaterial({ color: 0x5a3e29 }); // unified warm walnut front and sides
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
  const friezeMat = new THREE.MeshBasicMaterial({ color: 0xe2d6bf });
  const soffitMat = new THREE.MeshBasicMaterial({ color: 0xe2d6bf });
  const fasciaMat = new THREE.MeshBasicMaterial({ color: 0xe2d6bf });
  const parapetMat = new THREE.MeshBasicMaterial({ color: 0xe2d6bf }); // unified Option 3 warm honed sandstone parapet
  const copingMat = new THREE.MeshBasicMaterial({ color: 0xe2d6bf }); // unified Option 3 warm honed sandstone coping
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

  // Billy t905u: vertical prism over a plan polygon given in archive (u, v), for mitred wall trim.
  const addPrismUV = (poly: readonly (readonly [number, number])[], y0: number, y1: number, mat: THREE.Material, name?: string) => {
    const shape = new THREE.Shape();
    // local (x, z) = (-u, v); extrude along +Z then rotateX(-PI/2): (x, y, z) -> (x, z, -y), so shape y = -v.
    poly.forEach((p, i) => (i ? shape.lineTo(-p[0], -p[1]) : shape.moveTo(-p[0], -p[1])));
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y0;
    if (name) m.name = name;
    group.add(m);
    return m;
  };

  const obstacles: ArchiveObstacle[] = [];
  const pickables: THREE.Object3D[] = [];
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
  // Billy t890u: "i want this ceiling to be higher. it feels a bit crammed." The Central Lobby
  // ceiling rises into the lobby's own roof plenum: 4.62 m sits 2 cm under the slate roof deck
  // underside (EAVE_TOP + 0.08 = 4.72), +0.94 m (+26%). Nothing outside changes: the frieze, soffit
  // and fascia slabs of the lobby roof are hollowed into rings over the wall band only (same outer
  // faces), and the lobby wall linings are carried up to the new ceiling.
  const HC = 4.62;
  // Billy t898u: "the ceiling in the archives feels much too lower. raise that ceiling." The Archive
  // and its portal vestibule rise into their own roof plenum: 4.64 m is 2 cm under the lobby-side
  // parapet / fascia top (4.66) and 4 cm under the slate roof deck underside (4.68), +0.96 m (+26%). The frieze and
  // fascia slabs over the Archive become rings over the perimeter wall band (same outer faces, so the
  // exterior is unchanged) and the Archive wall linings are carried up to the new ceiling.
  const HA = L.EAVE_TOP - 0.02;

  // Lobby floor (Billy t888u: "how about the wooden floor extends to the entire width of the first lobby"):
  // the smooth medium-walnut wide planks now cover the whole Central Lobby interior, u = -3.00..14.15
  // (inside faces of the side walls) and v = 0.0..5.99 (Women's Hall doorway plane to just under the
  // front wall). Same texture, tile (4.8 m), plank direction (along u) and height (y = 0.001) as the
  // former plaque-side walnut patch. The old pale-terrazzo lobby patch and the curved sage-and-brass
  // inlay divider are gone, so there is no split seam and nothing coplanar.
  {
    const uA = L.LOBBY_U_MIN + T; // -3.00 interior faces
    const uB = L.LOBBY_U_MAX - T; // 14.15
    const vA = 0.0;
    const vB = L.LOBBY_V_FRONT - 0.01; // 5.99
    const Y = 0.001;
    const PLANK_M = 4.8; // walnut texture tile (6 planks of 0.8 m)
    const geo = new THREE.PlaneGeometry(uB - uA, vB - vA);
    geo.rotateX(-Math.PI / 2);
    const uvA = geo.getAttribute("uv");
    const posA = geo.getAttribute("position");
    // World u = -x; planks run along u (parallel to the plaque wall), UVs continuous across the room.
    for (let i = 0; i < uvA.count; i++) {
      const u = -posA.getX(i) + (uA + uB) / 2;
      const v = posA.getZ(i) + (vA + vB) / 2;
      uvA.setXY(i, u / PLANK_M, v / PLANK_M);
    }
    uvA.needsUpdate = true;
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: lobbyWalnutFloorTexture(), side: THREE.DoubleSide }));
    m.position.set(-(uA + uB) / 2, Y, (vA + vB) / 2);
    m.name = "central-lobby-floor-walnut";
    group.add(m);

    // Crisp dark-bronze threshold strips under the two back-wall doorways (v = 0): the shift from the
    // full-walnut lobby to the pale terrazzo / limestone floors beyond reads as an intentional,
    // museum-grade transition. Top at y = 0.0036: 2.6 mm above the walnut (0.001), 1.4 mm above the
    // Women's Hall floor (0.0022) and 1.6 mm above the Archive portal terrazzo (0.002); flush with the
    // clear opening width between the jambs.
    const thresholds: [number, number, string][] = [
      [L.RIGHT_DOOR_U - L.RIGHT_DOOR_W / 2, L.RIGHT_DOOR_U + L.RIGHT_DOOR_W / 2, "lobby-womens-hall-threshold-bronze"],
      [L.DOOR_U_LO, L.OPEN_U_HI, "lobby-archive-portal-threshold-bronze"],
    ];
    for (const [t0, t1, nm] of thresholds) {
      // Single upward-facing plane (no underside / side faces near the floors), v = -0.035..0.075
      // (bridges the doorway plane, tucked under the casing).
      const tg = new THREE.PlaneGeometry(t1 - t0, 0.11);
      tg.rotateX(-Math.PI / 2);
      const tm = new THREE.Mesh(tg, metalDoorMat);
      tm.position.set(-(t0 + t1) / 2, 0.0036, 0.02);
      tm.name = nm;
      group.add(tm);
    }
  }

  // Lobby ceiling
  {
    const cl = new THREE.Mesh(
      new THREE.PlaneGeometry(L.LOBBY_U_MAX - L.LOBBY_U_MIN, L.LOBBY_V_FRONT),
      ceilingLobbyMat,
    );
    cl.rotation.x = Math.PI / 2;
    cl.position.set(-(L.LOBBY_U_MIN + L.LOBBY_U_MAX) / 2, HC, L.LOBBY_V_FRONT / 2);
    cl.name = "central-lobby-ceiling";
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
    const yb = HC - BD;
    addBox(u0, u1, yb, HC, 0.12, 0.12 + BW, beamMat, "lobby-ceiling-beam-back");
    addBox(u0, u1, yb, HC, vF - BW, vF, beamMat, "lobby-ceiling-beam-front");
    addBox(u0, u0 + BW, yb, HC, 0.12, vF, beamMat, "lobby-ceiling-beam-left");
    addBox(u1 - BW, u1, yb, HC, 0.12, vF, beamMat, "lobby-ceiling-beam-right");
    // Slim dark track rail: runs along u in front of the plaque, its top seated into the ceiling.
    const pU = L.LOBBY_U_CENTER;
    addBox(pU - 1.75, pU + 1.75, HC - 0.045, HC, 1.555, 1.605, metalDoorMat, "lobby-track-rail");
  }

  // Lobby side walls
  addBox(L.LOBBY_U_MIN, L.LOBBY_U_MIN + T, -0.05, H, 0, L.LOBBY_V_FRONT, extStoneMat);
  addBox(L.LOBBY_U_MIN + T - 0.02, L.LOBBY_U_MIN + T + 0.01, 0, H, 0.02, L.LOBBY_V_FRONT - 0.02, lobbyWallMat);
  addBox(L.LOBBY_U_MIN + T + 0.01, L.LOBBY_U_MIN + T + 0.03, 0, 0.16, 0.02, L.LOBBY_V_FRONT - 0.02, walnutMat);
  addBox(L.LOBBY_U_MIN - 0.01, L.LOBBY_U_MIN + 0.02, 0, 0.16, 0, L.LOBBY_V_FRONT, extFootingMat);

  addBox(L.LOBBY_U_MAX - T, L.LOBBY_U_MAX, -0.05, H, 0, L.LOBBY_V_FRONT, extStoneMat);
  addBox(L.LOBBY_U_MAX - T - 0.01, L.LOBBY_U_MAX - T + 0.02, 0, H, 0.02, L.LOBBY_V_FRONT - 0.02, lobbyWallMat);
  addBox(L.LOBBY_U_MAX - T - 0.03, L.LOBBY_U_MAX - T - 0.01, 0, 0.16, 0.02, L.LOBBY_V_FRONT - 0.02, walnutMat);
  addBox(L.LOBBY_U_MAX - 0.02, L.LOBBY_U_MAX + 0.01, 0, 0.16, 0, L.LOBBY_V_FRONT, extFootingMat);

  // Lobby front exterior wall (v = 5.75..6.0) with centered Main Exterior Glass Doors
  const extDoorL = L.LOBBY_U_CENTER + L.EXT_DOOR_W / 2;
  const extDoorR = L.LOBBY_U_CENTER - L.EXT_DOOR_W / 2;
  addBox(L.LOBBY_U_MIN + T, extDoorR, -0.05, H, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT, extStoneMat);
  addBox(L.LOBBY_U_MIN + T, extDoorR, 0, H, L.LOBBY_V_FRONT - T - 0.01, L.LOBBY_V_FRONT - T + 0.01, lobbyWallMat);
  addBox(L.LOBBY_U_MIN, extDoorR, 0, 0.16, L.LOBBY_V_FRONT - 0.01, L.LOBBY_V_FRONT + 0.01, extFootingMat);
  addBox(extDoorL, L.LOBBY_U_MAX - T, -0.05, H, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT, extStoneMat);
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

    // Billy t899u: the sliding leaves ride on the lobby side (v 5.651..5.699) while the sidelight
    // mullions sit in the wall plane (v 5.825..5.925), ~130 mm behind them. The 30 mm lateral
    // overlap closed the joint only straight on; from oblique angles (and from outside) sightlines
    // slipped past the leaf stile and past the mullion through that depth gap, showing a bright
    // vertical slit beside each sidelight. Close it with a dark-bronze jamb stop behind each
    // mullion, running from 4 mm behind the deepest leaf back to 5 mm into the mullion, full height
    // from the floor up into the header, and extending 45 mm into the clear opening so even
    // grazing sightlines are blocked. The leaves slide in front of the stops (4 mm clearance).
    const stopV0 = leafV + 0.026; // 5.701, 2 mm behind the left leaf back face (5.699); the stile rear fins reach back to 5.709
    const stopV1 = dV - 0.045; // 5.830, 5 mm inside the mullion front face (5.825)
    const STOP_EXT = 0.045;
    addBox(extDoorR + sideW - 0.05, extDoorR + sideW + STOP_EXT, 0, L.EXT_DOOR_H - 0.05, stopV0, stopV1, metalDoorMat, "sliding-door-jamb-stop-right");
    addBox(extDoorL - sideW - STOP_EXT, extDoorL - sideW + 0.05, 0, L.EXT_DOOR_H - 0.05, stopV0, stopV1, metalDoorMat, "sliding-door-jamb-stop-left");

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
      // Billy t899u: rear fin on each stile, reaching back to v 5.709 so it overlaps the fixed
      // jamb stops (front 5.701) in depth; closes the sightline slot between the lobby-side
      // leaves and the stops/mullions ~130 mm behind them. Fins ride with the leaf.
      for (const e of [-1, 1]) {
        const finFront = lz + 0.018; // 2 mm inside the stile's back half
        const finBack = 0.034; // v 5.709 relative to leafV (5.675)
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.045, leafTop - leafBot, finBack - finFront), metalDoorMat);
        fin.position.set(e * (leafW / 2 - 0.0225), (leafTop + leafBot) / 2, (finFront + finBack) / 2);
        fin.name = "sliding-door-stile-rear-fin";
        lg.add(fin);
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
    extSign.position.set(-L.LOBBY_U_CENTER, 3.26, L.LOBBY_V_FRONT + 0.03);
    extSign.name = "exterior-goalkeeper-hall-of-fame-sign";
    group.add(extSign);

  // Lobby back wall (v = 0.0..0.12) with TWO symmetric open portals
  const rDoorR = L.RIGHT_DOOR_U - L.RIGHT_DOOR_W / 2;
  const rDoorL = L.RIGHT_DOOR_U + L.RIGHT_DOOR_W / 2;
  const lDoorR = L.LEFT_DOOR_U - L.LEFT_DOOR_W / 2;
  const lDoorL = L.LEFT_DOOR_U + L.LEFT_DOOR_W / 2;

  // Inset u by T (inside exterior side walls) and start v at 0.02 (2 cm behind Women's Hall entrance plaster at v = 0) so #5a5d45 never z-fights outdoors or into the foyer.
  addBox(L.LOBBY_U_MIN + T, rDoorR, 0, H, 0.02, 0.12, lobbyWallMat);
  addBox(rDoorL, L.DOOR_U_LO, 0, H, 0.02, 0.12, lobbyWallMat);
  addBox(L.OPEN_U_HI, L.LOBBY_U_MAX - T, 0, H, 0.02, 0.12, lobbyWallMat);
  // Transom bottoms sit 0.04 m above the walnut lintel underside (was coplanar at 2.68 -> striped z-fighting).
  addBox(rDoorR, rDoorL, L.RIGHT_DOOR_H + 0.04, H, 0.02, 0.12, lobbyWallMat);
  addBox(L.DOOR_U_LO, L.OPEN_U_HI, L.LEFT_DOOR_H + 0.04, H, 0.02, 0.12, lobbyWallMat);
  addBox(L.LOBBY_U_MIN + T, rDoorR, 0, 0.16, 0.12, 0.14, walnutMat);
  addBox(rDoorL, L.DOOR_U_LO, 0, 0.16, 0.12, 0.14, walnutMat);
  addBox(L.OPEN_U_HI, L.LOBBY_U_MAX - T, 0, 0.16, 0.12, 0.14, walnutMat);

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
  addBox(L.DOOR_U_LO - 0.14, L.DOOR_U_LO + 0.02, 0, L.LEFT_DOOR_H + 0.10, -0.02, 0.18, walnutMat);
  addBox(L.OPEN_U_HI - 0.02, L.OPEN_U_HI + 0.14, 0, L.LEFT_DOOR_H + 0.10, -0.02, 0.18, walnutMat);
  addBox(L.DOOR_U_LO - 0.14, L.OPEN_U_HI + 0.14, L.LEFT_DOOR_H, L.LEFT_DOOR_H + 0.14, -0.03, 0.19, walnutMat);
  addBox(L.DOOR_U_LO - 0.16, L.OPEN_U_HI + 0.16, L.LEFT_DOOR_H + 0.14, L.LEFT_DOOR_H + 0.18, 0.14, 0.2, bronzeMat);
  {
    const leftSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 0.56),
      new THREE.MeshBasicMaterial({
        map: drawPortalSign("AMERICAN GOALKEEPING ARCHIVE", "#263445", "#f2ebe0", "#9a7b4c"),
      }),
    );
    leftSign.position.set(-(L.DOOR_U_LO + L.OPEN_U_HI) / 2, 3.22, 0.16);
    leftSign.name = "lobby-sign-american-archive";
    group.add(leftSign);
  }


  // Lobby wall linings carried up from the old 3.68 m ceiling line to the raised ceiling (Billy t890u).
  // Interior linings keep their exact footprint; the core wall boxes above H stay 1 cm inside the
  // exterior faces so nothing shows outside or z-fights the exterior cladding.
  {
    const E = 0.01;
    addBox(L.LOBBY_U_MIN + E, L.LOBBY_U_MIN + T, H, HC, 0, L.LOBBY_V_FRONT, extStoneMat, "lobby-side-wall-core-raised-right");
    addBox(L.LOBBY_U_MAX - T, L.LOBBY_U_MAX - E, H, HC, 0, L.LOBBY_V_FRONT, extStoneMat, "lobby-side-wall-core-raised-left");
    addBox(L.LOBBY_U_MIN + T - 0.02, L.LOBBY_U_MIN + T + 0.01, H, HC, 0.02, L.LOBBY_V_FRONT - 0.02, lobbyWallMat, "lobby-side-lining-raised-right");
    addBox(L.LOBBY_U_MAX - T - 0.01, L.LOBBY_U_MAX - T + 0.02, H, HC, 0.02, L.LOBBY_V_FRONT - 0.02, lobbyWallMat, "lobby-side-lining-raised-left");
    addBox(L.LOBBY_U_MIN + T, extDoorR, H, HC, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT - E, extStoneMat, "lobby-front-wall-core-raised");
    addBox(extDoorL, L.LOBBY_U_MAX - T, H, HC, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT - E, extStoneMat, "lobby-front-wall-core-raised");
    addBox(extDoorR, extDoorL, H, HC, L.LOBBY_V_FRONT - T, L.LOBBY_V_FRONT - E, extStoneMat, "lobby-front-wall-core-raised");
    addBox(L.LOBBY_U_MIN + T, extDoorR, H, HC, L.LOBBY_V_FRONT - T - 0.01, L.LOBBY_V_FRONT - T + 0.01, lobbyWallMat, "lobby-front-lining-raised");
    addBox(extDoorL, L.LOBBY_U_MAX - T, H, HC, L.LOBBY_V_FRONT - T - 0.01, L.LOBBY_V_FRONT - T + 0.01, lobbyWallMat, "lobby-front-lining-raised");
    addBox(extDoorR, extDoorL, H, HC, L.LOBBY_V_FRONT - T - 0.01, L.LOBBY_V_FRONT - T + 0.01, lobbyWallMat, "lobby-front-lining-raised");
    addBox(L.LOBBY_U_MIN + T, rDoorR, H, HC, 0.02, 0.12, lobbyWallMat, "lobby-back-lining-raised");
    addBox(rDoorL, L.DOOR_U_LO, H, HC, 0.02, 0.12, lobbyWallMat, "lobby-back-lining-raised");
    addBox(L.OPEN_U_HI, L.LOBBY_U_MAX - T, H, HC, 0.02, 0.12, lobbyWallMat, "lobby-back-lining-raised");
    addBox(rDoorR, rDoorL, H, HC, 0.02, 0.12, lobbyWallMat, "lobby-back-lining-raised");
    addBox(L.DOOR_U_LO, L.OPEN_U_HI, H, HC, 0.02, 0.12, lobbyWallMat, "lobby-back-lining-raised");
  }

  // Big Everybody Soccer Wall Plaque squarely centered at u = 5.575, v = 0.12
  {
    const pU = L.LOBBY_U_CENTER;
    // Billy t890u: "I'd like this first plaque to be more vertical." Portrait plaque, 2.56 x 3.36 m
    // face (was 3.96 x 2.10 m landscape), centred at u = 5.575 between the two doorways, rising into
    // the raised wall; the walnut / bronze frame keeps the same border widths.
    // Billy t1157u: centre the whole assembly (frame bottom through picture-light top) in the
    // green wall field between the baseboard (0.16 m) and the ceiling crown (4.46 m).
    // Lowered 0.165 m, leaving 0.195 m of green wall above and below the assembly.
    const pCY = 2.255; // face centre height: face 0.575..3.935
    addBox(pU - 1.5, pU + 1.5, 0.355, 4.155, 0.12, 0.17, walnutMat, "everybody-soccer-plaque-backing");
    addBox(pU - 1.38, pU + 1.38, 0.475, 4.035, 0.17, 0.2, bronzeMat, "everybody-soccer-plaque-brass-frame");
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(2.56, 3.36),
      new THREE.MeshBasicMaterial({ map: drawEverybodySoccerPlaque() }),
    );
    face.position.set(-pU, pCY, 0.205);
    face.name = "everybody-soccer-plaque";
    group.add(face);
    // Brass picture light bar above the frame (top of walnut backing 4.155; beam underside 4.46).
    addBox(pU - 1.2, pU + 1.2, 4.205, 4.265, 0.14, 0.36, bronzeMat, "everybody-soccer-plaque-picture-light");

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
    halo.scale.set(3.9 / 5.8, 4.3 / 3.4, 1);
    halo.position.set(-pU, 2.455, 0.1235);
    halo.name = "everybody-soccer-plaque-wall-halo";
    group.add(halo);
  }

  // (Old short track at H-0.05..H-0.02 floated 2 cm under the ceiling; replaced by lobby-track-rail seated into the ceiling.)
    const target = new THREE.Vector3(-pU, pCY, 0.205);
    for (const off of [-0.95, 0.95]) {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.2, 14), metalDoorMat);
      const hp = new THREE.Vector3(-(pU + off), HC - 0.16, 1.58);
      head.position.copy(hp);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), target.clone().sub(hp).normalize());
      head.name = "plaque-spotlight-head";
      group.add(head);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), metalDoorMat);
      stem.position.set(-(pU + off), HC - 0.07, 1.58);
      group.add(stem);
    }
  }

  // =========================================================================
  // 2. PORTAL VESTIBULE BRIDGE (u: 9.35..12.95, v: -2.0..0.0)
  // =========================================================================
  {
    const fl = new THREE.Mesh(
      // GKH-327 finish: carry the vestibule floor back to v -2.32 (under the Archive wall line) so it
      // overlaps the Archive floor and no lawn can show along the Archive-side edge of the vestibule.
      new THREE.PlaneGeometry(L.OPEN_U_HI - L.OPEN_U_LO + 0.02, L.PORTAL_V_MAX - L.PORTAL_V_MIN + 0.34),
      new THREE.MeshBasicMaterial({ map: paleTerrazzoTexture() }),
    );
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(-(L.OPEN_U_LO + L.OPEN_U_HI) / 2, 0.002, (L.PORTAL_V_MIN + L.PORTAL_V_MAX) / 2 - 0.15);
    fl.name = "archive-portal-floor-terrazzo";
    group.add(fl);

    const cl = new THREE.Mesh(
      new THREE.PlaneGeometry(L.OPEN_U_HI - L.OPEN_U_LO + 0.02, L.PORTAL_V_MAX - L.PORTAL_V_MIN + 0.3),
      ceilingArchMat,
    );
    cl.rotation.x = Math.PI / 2;
    cl.position.set(-(L.OPEN_U_LO + L.OPEN_U_HI) / 2, HA, (L.PORTAL_V_MIN + L.PORTAL_V_MAX) / 2 - 0.1);
    cl.name = "archive-portal-ceiling";
    group.add(cl);

    // GKH-327 (Billy t1051u): the old vestibule side walls (u 9.10..9.35 and 12.95..13.20) are removed;
    // the widened vestibule side walls are built further out below.

    // Billy t847u: inside doorway jamb returns are warm ivory plaster + walnut baseboard, never the
    // exterior brick / cream plinth cladding. Thin ivory skins sit just proud of the clad end faces.
    for (const [ju0, ju1, bu0, bu1] of [
      [L.PORTAL_U_MIN - T, L.PORTAL_U_MIN + 0.01, L.PORTAL_U_MIN + 0.01, L.PORTAL_U_MIN + 0.03],
      [L.PORTAL_U_MAX - 0.01, L.PORTAL_U_MAX + T, L.PORTAL_U_MAX - 0.03, L.PORTAL_U_MAX - 0.01],
    ] as [number, number, number, number][]) {
      if (ju0 < 1e9) continue; // GKH-327: old jamb returns removed with the old vestibule side walls
      // lobby-side return (v = 0) and archive-side return (v = -2)
      addBox(ju0, ju1, 0, H, L.PORTAL_V_MAX, L.PORTAL_V_MAX + 0.012, archiveWallMat, "archive-portal-jamb-return-ivory");
      addBox(ju0, ju1, 0, 0.18, L.PORTAL_V_MAX + 0.012, L.PORTAL_V_MAX + 0.03, walnutMat);
      addBox(ju0, ju1, 0, H, L.PORTAL_V_MIN - 0.012, L.PORTAL_V_MIN, archiveWallMat, "archive-portal-jamb-return-ivory");
      addBox(ju0, ju1, 0, 0.18, L.PORTAL_V_MIN - 0.03, L.PORTAL_V_MIN - 0.012, archiveWalnutMat, "archive-portal-baseboard");
      void bu0; void bu1;
    }
    // lobby-side Archive wall end facing the opening (right jamb seen from the lobby)
    // GKH-327: old lobby-side Archive wall end skin removed (that wall now starts at OPEN_U_HI).
    // (Billy t891u/t904u: the baseboard end piece that used to sit here, u 12.92..12.938, v -2.28..-2.25,
    // protruded into the Archive beside the right reveal as a stray dark vertical notch; removed.)

    // Billy t898u: header on the Archive side of the Central Lobby back wall, over the Archive
    // doorway (u 9.35..12.95), from the old 3.68 m ceiling line up to the raised portal ceiling.
    // It continues the olive lobby-wall face seen from the Archive and hides the lobby roof frieze /
    // soffit / fascia lip (v -0.08..0.03) that would otherwise show above 3.68 m. The doorway
    // opening below 3.68 m is unchanged.
    // GKH-327 (Billy t1069u): the thin olive header (v -0.10..-0.085) left a horizontal slit between
    // itself and the lobby back wall / lining behind it, and stopped at the old doorway width. Make it a
    // solid olive wall from just under the old ceiling line up into the Archive ceiling, running back
    // into the lobby back wall (v 0.02), across the whole widened opening.
    // GKH-365: the proud olive header (south face v = -0.10) stuck out past the west Archive wall's
    // lower corner (v = 0.02) and read as a stepped notch above the doorway. Keep the header flush
    // with that corner across the west wall and its trim (u <= 9.72); the proud header remains over
    // the doorway itself, where it still hides the roof lip.
    // GKH-365 polish: the remaining proud piece over the doorway still showed its left end face
    // beside the west wall corner (a step at the header bottom) and, from grazing angles, the
    // sandstone roof band behind the flush piece showed as a pale slot. One flush olive header
    // across the whole opening, 4 mm proud of the v = 0.02 plane so it neither z-fights with the
    // lobby wall below nor lets the roof band (cut back to v = 0.026) show past it.
    addBox(L.OPEN_U_LO - 0.02, L.OPEN_U_HI + 0.02, H - 0.06, HA, 0.016, 0.03, lobbyWallMat, "archive-portal-lobby-header-raised");

    // Billy t898u: portal vestibule linings, jamb returns and wall cores carried up from 3.68 m to the
    // raised Archive ceiling. Cores stay 1 cm inside the exterior faces (hidden inside the roof rings).
    {
      const E = 0.01;
      const PU0 = L.PORTAL_U_MIN, PU1 = L.PORTAL_U_MAX, PV0 = L.PORTAL_V_MIN, PV1 = L.PORTAL_V_MAX;
      void E; void PU0; void PU1; void PV0; void PV1;
      // GKH-327: old raised vestibule side walls removed.
      for (const [ju0, ju1] of [] as [number, number][]) {
        addBox(ju0, ju1, H, HA, PV1, PV1 + 0.012, archiveWallMat, "archive-portal-jamb-return-raised");
      }
      // GKH-327 (Billy t1069u): old raised right jamb return (u 12.938..12.95) hung from the ceiling as a stray strip; removed.
    }

    // Billy t891u/t904u ("this is unfinished"): on the Archive side of the Central Lobby doorway, the
    // right-hand jamb return (Archive-facing end of the portal side wall, v = -2.00) sits 0.25 m behind
    // the interior face of the lobby-side Archive wall (v = -2.25). The reveal between them is the
    // exposed end face of that Archive wall (u = 13.203), which showed the exterior russet brick plinth
    // and sandstone ashlar from inside, and the return baseboard stopped short of the wall baseboard
    // with a stray dark end piece at the seam. Close the reveal with an ivory cheek on that end face,
    // floor to ceiling, running from the return face to the wall's interior lining, plus a walnut
    // baseboard that joins the return baseboard to the wall baseboard.
    {
      const uEnd = L.PORTAL_U_MAX + T + 0.003; // 13.203: start of the lobby-side Archive wall
      const vRet = L.PORTAL_V_MIN - 0.012; // -2.012: Archive face of the jamb return skin
      const vIn = L.ARCH_V_MAX - T - 0.01; // -2.26: inside face of the Archive wall lining
      void uEnd; void vIn; void vRet; // GKH-327: old right reveal cheek removed with the widened opening.
      // Billy t906u: cheek baseboard ends at the lobby-side wall end (uEnd) so it butts the lobby-side baseboard.

    }

    // Billy t891u/t904u: left (west) doorway corner. The west Archive wall stops at v = -2.253 while the
    // left portal jamb side wall ends at u = 9.35, leaving the wall's end face and the 0.05 m slot beside
    // the jamb open toward the west exterior; from the lobby, sightlines through the doorway slipped
    // past the left jamb return (which ends at u 9.36) and out to the lawn. Close the slot and line the
    // exposed end with ivory, floor to the raised ceiling, plus a walnut baseboard joining the return
    // baseboard line to the west wall baseboard.
    {
      const uJ = L.PORTAL_U_MIN; // 9.35
      const vRet = L.PORTAL_V_MIN - 0.012; // -2.012
      const vEnd = L.ARCH_V_MAX - T - 0.003; // -2.253: end of the west Archive wall
      // GKH-327: old left reveal slot filler and cheek removed with the widened opening.
      // Billy t905u/t906u: slot baseboard carried north to the jamb-return face (vRet) so the outside corner
      // with the return baseboard is wrapped, and south to the cheek baseboard face (vEnd - 0.012) so no 8 mm gap.
      void uJ; void vRet; void vEnd;
    }

    // Billy t891u/t904u + t898u: the Archive-side ivory jamb returns (v -2.012..-2.000) stopped at the old
    // 3.68 m ceiling line, leaving them short of the raised 4.64 m portal ceiling. Carry them up to HA.
    for (const [ju0, ju1] of [
      [L.PORTAL_U_MIN - T, L.PORTAL_U_MIN + 0.01],
      [L.PORTAL_U_MAX - 0.01, L.PORTAL_U_MAX + T],
    ] as [number, number][]) {
      void ju0; void ju1; // GKH-327: old raised jamb returns removed.
    }

    // GKH-327 (Billy t1051u): widened, opened-up Archive entrance vestibule.
    // Side walls move out to OPEN_U_LO (visitor's right) and OPEN_U_HI (visitor's left); the low-u
    // annex between the new side wall and the west Archive wall is closed on its Archive side by a
    // wall along v = -2 so nothing opens to the lawn. Walls run floor to the raised ceiling (HA).
    {
      const LO = L.OPEN_U_LO, HI = L.OPEN_U_HI;
      const PV0 = L.PORTAL_V_MIN, PV1 = L.PORTAL_V_MAX;
      const wall = (u0: number, u1: number, v0: number, v1: number, name: string) =>
        addBox(u0, u1, -0.05, HA, v0, v1, extStoneMat, name);
      // low-u side wall (exterior face LO - T)
      wall(LO - T, LO, PV0 - T, PV1, "archive-entry-wall-low");
      addBox(LO, LO + 0.012, 0, HA, PV0 - 0.01, PV1, archiveWallMat, "archive-entry-lining-low");
      addBox(LO + 0.012, LO + 0.032, 0, 0.18, PV0 - 0.01, PV1, archiveWalnutMat, "archive-footer-entry-low");
      // high-u side wall (exterior face HI + T), meets the lobby-side Archive wall at u = HI
      wall(HI, HI + T, PV0 - T, PV1, "archive-entry-wall-high");
      // GKH-327 finish: the Archive-side end of this wall (v -2.25..-2.01) was unlined, so the
      // lobby-side Archive wall's end face, clad in the dark exterior plinth up to 0.66 m, showed
      // inside the Archive as a dark slab. Carry the ivory lining and walnut baseboard back to the
      // lobby-side wall's interior face (v -2.26) and butt the baseboard into the lobby-side baseboard.
      addBox(HI - 0.012, HI, 0, HA, PV0 - T - 0.012, PV1, archiveWallMat, "archive-entry-lining-high");
      addBox(HI - 0.032, HI - 0.012, 0, 0.18, PV0 - T - 0.03, PV1, archiveWalnutMat, "archive-footer-entry-high");
      // annex closer along v = -2 (outer face v = -2.0, inner face v = -2.25), from the low-u wall to the west Archive wall
      // GKH-365: stop the annex closer behind the west lining's back face (u = 9.64) so its end
      // face cannot sit inside the lining and peek through as a vertical seam.
      wall(LO - T, L.ARCH_U_MIN + T - 0.03, PV0 - T, PV0, "archive-entry-annex-closer");
      // GKH-365: the annex is now closed off by the extended west wall; keep its ends buried behind that wall.
      addBox(LO, L.ARCH_U_MIN + T - 0.02, 0, HA, PV0, PV0 + 0.012, archiveWallMat, "archive-entry-annex-closer-lining");
      addBox(LO + 0.012, L.ARCH_U_MIN + T - 0.02, 0, 0.18, PV0 + 0.012, PV0 + 0.032, archiveWalnutMat, "archive-footer-entry-annex-closer");
      // Crown trim under the ceiling along the new walls, continuous around the annex corner.
      const crownRun = (u0: number, u1: number, v0: number, v1: number, name: string) => {
        addBox(u0, u1, 4.506, HA, v0, v1, archiveWalnutMat, "archive-header-crown-" + name);
        addBox(u0, u1, 4.492, 4.506, v0, v1, bronzeMat, "archive-header-bead-" + name);
      };
      crownRun(LO + 0.012, LO + 0.034, PV0 + 0.012, PV1, "entry-low");
      crownRun(HI - 0.034, HI - 0.012, PV0 - 0.034, PV1, "entry-high");
      crownRun(LO + 0.012, L.ARCH_U_MIN + T - 0.02, PV0 + 0.012, PV0 + 0.034, "entry-annex-closer");
      // GKH-365: solid backing behind the extended west Archive lining, from below the floor to just
      // above the ceiling, joining the existing west wall and annex closer to the lobby back wall.
      // Its room-side face stays behind the continuous plaster lining.
      addBox(L.ARCH_U_MIN + 0.005, L.ARCH_U_MIN + T - 0.03, -0.04, HA + 0.01, PV0 - T + 0.01, 0.06, archiveWallMat, "archive-west-extension-core");
      addColliderUV(L.ARCH_U_MIN, L.DOOR_U_LO + 0.02, PV0 - T, 0.12);

      // Lobby-side end faces of the new side walls (v = 0) seen from the lobby: ivory returns + walnut baseboard.
      addBox(LO - T, LO + 0.012, 0, HA, PV1, PV1 + 0.012, archiveWallMat, "archive-entry-end-low");
      addBox(HI - 0.012, HI + T, 0, HA, PV1, PV1 + 0.012, archiveWallMat, "archive-entry-end-high");
    }

    const backSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.44),
      new THREE.MeshBasicMaterial({
        map: drawPortalSign("CENTRAL LOBBY  ·  WOMEN'S HALL", "#222f3e", "#f2ebe0", "#9a7b4c"),
      }),
    );
    // GKH-327 (Billy t1069u: "sign should be on the wall, not free floating"): the sign used to hang
    // at v = -2.03 across the vestibule on a single-sided plane. Mount it flush on the olive wall above
    // the doorway header, on a solid walnut-framed backing board, readable from the Archive.
    {
      // From inside the Archive the west Archive wall (inner face u 9.66) hides the low-u part of the
      // widened opening, so centre the sign on the doorway as seen from the Archive: u 9.66..OPEN_U_HI.
      const sU = (9.66 + L.OPEN_U_HI) / 2;
      const face = 0.02; // Archive-side face of the lobby back wall (transom) above the doorway header
      addBox(sU - 1.68, sU + 1.68, 3.16 - 0.30, 3.16 + 0.30, face - 0.045, face + 0.005, walnutMat, "archive-portal-back-sign-frame");
      addBox(sU - 1.62, sU + 1.62, 3.16 - 0.24, 3.16 + 0.24, face - 0.052, face - 0.044, bronzeMat, "archive-portal-back-sign-backing");
      backSign.rotation.y = Math.PI;
      backSign.position.set(-sU, 3.16, face - 0.054);
      backSign.name = "archive-portal-back-sign";
      group.add(backSign);
    }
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

  // Expanded Archive floor: pale ivory speckled terrazzo over the whole interior polygon, carried
  // under the wall bases and across the lobby portal so no outdoor lawn shows through any seam.
  const uvShape = (poly: readonly (readonly [number, number])[], grow = 0) => {
    const shape = new THREE.Shape();
    const n = poly.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const pts = area < 0 ? [...poly].reverse() : [...poly];
    const use: [number, number][] = pts.map((p) => [p[0], p[1]]);
    if (grow !== 0) {
      const lines = use.map((p, i) => { const q = use[(i + 1) % n]; const dx = q[0] - p[0], dv = q[1] - p[1]; const l = Math.hypot(dx, dv); return { px: p[0] + (dv / l) * grow, pv: p[1] - (dx / l) * grow, dx, dv }; });
      for (let i = 0; i < n; i++) {
        const l1 = lines[(i + n - 1) % n], l2 = lines[i];
        const det = l1.dx * l2.dv - l1.dv * l2.dx;
        const t = ((l2.px - l1.px) * l2.dv - (l2.pv - l1.pv) * l2.dx) / det;
        use[i] = [l1.px + l1.dx * t, l1.pv + l1.dv * t];
      }
    }
    // local (x, z) = (-u, v); ShapeGeometry rotateX(-PI/2): shape (x, y) -> (x, 0, -y), so y = -v.
    use.forEach((p, i) => (i ? shape.lineTo(-p[0], -p[1]) : shape.moveTo(-p[0], -p[1])));
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / 2.4; uv[i * 2 + 1] = pos.getZ(i) / 2.4; }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return geo;
  };
  {
    const archTerrazzo = paleTerrazzoTexture();
    const archFl = new THREE.Mesh(uvShape(ARCHIVE_OUTER_POLY, -0.05), new THREE.MeshBasicMaterial({ map: archTerrazzo }));
    archFl.position.y = 0.001;
    archFl.name = "archive-main-floor";
    group.add(archFl);
  }
  {
    // Threshold underlay: terrazzo carried from the lobby floor (v >= 0) through the portal and into
    // the Archive, tucked under the wall bases, so no lawn can show at the doorway or floor edges.
    const under = new THREE.Mesh(new THREE.PlaneGeometry(L.OPEN_U_HI + T + 0.3 - (L.OPEN_U_LO - T - 0.3), 3.0), new THREE.MeshBasicMaterial({ map: paleTerrazzoTexture() }));
    under.rotation.x = -Math.PI / 2;
    under.position.set(-(L.OPEN_U_LO + L.OPEN_U_HI) / 2, 0.0006, -1.2);
    under.name = "archive-threshold-underlay-terrazzo";
    group.add(under);
  }

  // Approved v3 floor runner (GKH-296): Women's Hall floor-runner style (classic main-hall runner):
  // slightly lighter warm sandstone band, subliminal muted-bronze edge inlays with a faint lighter
  // lip, and a hairline centre line. An open serpentine centre-line starts at the lobby-portal spur
  // join (u 11.15, v -3.5), threads between #5 and #6, and ends at the exit tail toward #31. The
  // GKH-295: the exit tail fades out past #29/#30 and reaches zero at the tip near the welcome
  // monolith #31. A short runner spur links the lobby portal to the start.
  {
    const loop = smoothArchiveRunnerPoints(archiveRunnerPoints(28));
    const n = loop.length;
    const tang = loop.map((p, i) => {
      const a = loop[Math.max(0, i - 1)], b = loop[Math.min(n - 1, i + 1)];
      const tu = b.u - a.u, tv = b.v - a.v, l = Math.hypot(tu, tv) || 1;
      return { tu: tu / l, tv: tv / l };
    });
    const cum = [0];
    for (let i = 1; i < n; i++) { const a = loop[i - 1], b = loop[i]; cum.push(cum[i - 1] + Math.hypot(b.u - a.u, b.v - a.v)); }
    type P2 = { u: number; v: number };
    const offUV = (i: number, d: number): P2 => { const t = tang[i]; const p = loop[i]; return { u: p.u - t.tv * d, v: p.v + t.tu * d }; };
    const mkStrip = (A: P2[], B: P2[], y: number, mat: THREE.Material, name: string, sOf?: number[], alphaOf?: (s: number) => number) => {
      const pos: number[] = [], uv: number[] = [], idx: number[] = [], col: number[] = [];
      const m = Math.min(A.length, B.length);
      for (let i = 0; i < m; i++) {
        pos.push(-A[i].u, y, A[i].v, -B[i].u, y, B[i].v);
        const vv = sOf ? sOf[i] : cum[Math.min(i, n - 1)];
        uv.push(0, vv, 1, vv);
        if (alphaOf) { const a = alphaOf(vv); col.push(1, 1, 1, a, 1, 1, 1, a); }
      }
      for (let i = 0; i < m - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      // GKH-295: 4-component vertex colours carry the exit-tail alpha (three multiplies diffuse alpha by it).
      if (alphaOf) geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      group.add(mesh);
      return mesh;
    };
    const offsetLine = (d: number): P2[] => { const out: P2[] = []; for (let i = 0; i < n; i++) out.push(offUV(i, d)); return out; };
    // GKH-295: split every runner strip at the exit-fade start. The solid head keeps the original
    // materials; the tail shares the cut cross-section exactly (same offset points, same heights) and
    // carries a per-vertex alpha that eases from 1 at the cut to 0 at the tail tip.
    const total = cum[n - 1];
    // GKH-327: smoothing shortens the centre-line (110.908 m -> ~108.43 m), so keep the exit fade
    // anchored to the tail tip: it starts the same 2.308 m before the tip as on the v3 sampling.
    const fadeS = total - (110.908 - ARCHIVE_RUNNER_EXIT_FADE_START);
    let cutI = 0;
    while (cutI < n - 2 && cum[cutI + 1] < fadeS) cutI++;
    const cutT = (fadeS - cum[cutI]) / (cum[cutI + 1] - cum[cutI]);
    const onSample = cutT < 1e-9;
    const lerp2 = (a: P2, b: P2, t: number): P2 => ({ u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t });
    const headOf = (L: P2[]): { pts: P2[]; s: number[] } => {
      if (onSample) return { pts: L.slice(0, cutI + 1), s: cum.slice(0, cutI + 1) };
      return { pts: [...L.slice(0, cutI + 1), lerp2(L[cutI], L[cutI + 1], cutT)], s: [...cum.slice(0, cutI + 1), fadeS] };
    };
    const tailOf = (L: P2[]): { pts: P2[]; s: number[] } => {
      if (onSample) return { pts: L.slice(cutI), s: cum.slice(cutI) };
      return { pts: [lerp2(L[cutI], L[cutI + 1], cutT), ...L.slice(cutI + 1)], s: [fadeS, ...cum.slice(cutI + 1)] };
    };
    const fadeAlpha = (sv: number) => archiveRunnerExitFade(sv, total);
    const splitStrip = (d0: number, d1: number, y: number, solidMat: THREE.Material, tailMat: THREE.Material, name: string) => {
      const A = offsetLine(d0), B = offsetLine(d1);
      const hA = headOf(A), hB = headOf(B), tA = tailOf(A), tB = tailOf(B);
      mkStrip(hA.pts, hB.pts, y, solidMat, name, hA.s);
      mkStrip(tA.pts, tB.pts, y, tailMat, name + "-exit-fade", tA.s, fadeAlpha);
    };
    const RH = ARCHIVE_RUNNER_HALF_W;
    const runnerMat = new THREE.MeshBasicMaterial({ map: archiveRunnerTexture(), side: THREE.DoubleSide });
    // Tail fill: transparent, no depth writes, vertex alpha. Same height as the solid head (0.003).
    const runnerTailMat = runnerMat.clone();
    runnerTailMat.transparent = true;
    runnerTailMat.depthWrite = false;
    runnerTailMat.vertexColors = true;
    splitStrip(-RH, RH, 0.003, runnerMat, runnerTailMat, "archive-loop-runner");
    const lipMat = new THREE.MeshBasicMaterial({ color: 0xfff4de, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x966e42, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    const centreMat = new THREE.MeshBasicMaterial({ color: 0x966e42, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    const lipTailMat = lipMat.clone(); lipTailMat.vertexColors = true;
    const edgeTailMat = edgeMat.clone(); edgeTailMat.vertexColors = true;
    const centreTailMat = centreMat.clone(); centreTailMat.vertexColors = true;
    for (const k of [-1, 1]) {
      const e = k * RH;
      splitStrip(e - 0.045, e + 0.045, 0.0036, lipMat, lipTailMat, "archive-loop-runner-lip");
      splitStrip(e - 0.02, e + 0.02, 0.004, edgeMat, edgeTailMat, "archive-loop-runner-edge");
    }
    splitStrip(-0.012, 0.012, 0.0038, centreMat, centreTailMat, "archive-loop-runner-centre");

    // Spur from the portal threshold to the runner start.
    // The v3 centre-line leaves (11.15, -3.5) heading about 25 deg toward +u, while the doorway
    // spur is axis-aligned. A straight spur ending on a constant-v line therefore crosses the
    // loop's square start cap: it overlaps on one side and falls short on the other, leaving a
    // triangular floor gap, a kinked border, and no centre line. Blend with a cubic Hermite that
    // leaves the threshold heading straight into the Archive and arrives at the loop start with
    // the loop's own tangent, ending exactly on the loop's start cross-section.
    const blend: P2[] = (() => {
      // GKH-327 (Billy t1048u: "unfinished"): the cream spur used to stop at v = -1.7, leaving bare
      // gray terrazzo up to the lobby doorway. Start it at the Archive edge of the dark-bronze
      // threshold strip (v -0.035..0.075) so the pathway runs right up to the lobby threshold.
      const P0 = { u: 11.15, v: -0.035 };
      const P1 = { u: loop[0].u, v: loop[0].v };
      const T1 = tang[0];
      const chord = Math.hypot(P1.u - P0.u, P1.v - P0.v) || 1;
      const k = 1.3;
      const m0 = { u: 0, v: -chord * k };
      const m1 = { u: T1.tu * chord * k, v: T1.tv * chord * k };
      const N = 48;
      const pts: P2[] = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
        pts.push({
          u: h00 * P0.u + h10 * m0.u + h01 * P1.u + h11 * m1.u,
          v: h00 * P0.v + h10 * m0.v + h01 * P1.v + h11 * m1.v,
        });
      }
      pts[0] = { u: P0.u, v: P0.v };
      pts[N] = { u: P1.u, v: P1.v };
      return pts;
    })();
    const blendTang = blend.map((p, i) => {
      const a = blend[Math.max(0, i - 1)], b = blend[Math.min(blend.length - 1, i + 1)];
      const tu = b.u - a.u, tv = b.v - a.v, l = Math.hypot(tu, tv) || 1;
      return { tu: tu / l, tv: tv / l };
    });
    // Match the loop start tangent exactly so the shared cross-section offsets coincide.
    blendTang[blendTang.length - 1] = { tu: tang[0].tu, tv: tang[0].tv };
    blendTang[0] = { tu: 0, tv: -1 };
    const blendOff = (i: number, d: number): P2 => {
      const t = blendTang[i];
      const p = blend[i];
      return { u: p.u - t.tv * d, v: p.v + t.tu * d };
    };
    const blendStrip = (d0: number, d1: number, y: number, mat: THREE.Material, name: string) => {
      const A = blend.map((_, i) => blendOff(i, d0));
      const B = blend.map((_, i) => blendOff(i, d1));
      mkStrip(A, B, y, mat, name);
    };
    blendStrip(-RH, RH, 0.003, runnerMat, "archive-entry-runner");
    for (const k of [-1, 1]) {
      const e = k * RH;
      blendStrip(e - 0.045, e + 0.045, 0.0036, lipMat, "archive-entry-runner-lip");
      blendStrip(e - 0.02, e + 0.02, 0.004, edgeMat, "archive-entry-runner-edge");
    }
    blendStrip(-0.012, 0.012, 0.0038, centreMat, "archive-entry-runner-centre");
  }

  // Archive perimeter walls following the expanded footprint polygon (Billy t840u: extend much
  // further away from the main door). East side chamfers inward past v = -27.5 to stay clear of the
  // Women's Hall left wall, which curves outward there.
  const orientedWall = (
    u0: number, v0: number, u1: number, v1: number, y0: number, y1: number,
    off0: number, off1: number, mat: THREE.Material, name?: string,
  ) => {
    // off0..off1: offsets to the left of the directed edge (u0,v0)->(u1,v1), in (u, v).
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv) || 1;
    const lu = -dv / len, lv = du / len;
    const om = (off0 + off1) / 2, th = Math.abs(off1 - off0);
    const cu = (u0 + u1) / 2 + lu * om, cv = (v0 + v1) / 2 + lv * om;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, Math.abs(y1 - y0), th), mat);
    m.position.set(-cu, (y0 + y1) / 2, cv);
    m.rotation.y = Math.atan2(-dv, -du); // local +X = -u: a diagonal edge must not be mirrored
    if (name) m.name = name;
    group.add(m);
    return m;
  };
  const addWallCollider = (cu: number, cv: number, hu: number, hv: number, yawLocal: number) => {
    const c = toWorld(cu, cv);
    obstacles.push({ x: c.x, z: c.z, hx: hu, hz: hv, yaw: groupYaw + yawLocal });
  };
  {
    const P = ARCHIVE_OUTER_POLY;
    const I = ARCHIVE_INNER_POLY;
    const n = P.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const poly = area < 0 ? [...P].reverse() : [...P]; // CCW in (u,v): matches ARCHIVE_INNER_POLY vertex-for-vertex
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const ia = I[i], ib = I[(i + 1) % n];
      const [u0, v0, u1, v1] = [a[0], a[1], b[0], b[1]];
      const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
      const tu = du / len, tv = dv / len;
      const isPortalEdge = Math.abs(v0 - av1) < 1e-6 && Math.abs(v1 - av1) < 1e-6;
      if (isPortalEdge) {
        // lobby-side wall with the portal opening: mitered to meet the u = au1 outer wall cleanly (0 mm gap)
        const pU0 = L.OPEN_U_HI;
        addPrismUV([[pU0, av1], [au1, av1], [au1 - T, av1 - T], [pU0, av1 - T]], -0.05, H, extStoneMat, "archive-wall-lobby-side");
        orientedWall(pU0, av1, au1 - T, av1, 0, H, -T - 0.01, -T + 0.01, archiveWallMat);
        // Billy t898u: carried up to the raised Archive ceiling (core 1 cm inside the exterior face).
        orientedWall(pU0, av1, au1 - T, av1, H, HA, -T, -0.01, extStoneMat, "archive-wall-lobby-side-raised");
        orientedWall(pU0, av1, au1 - T, av1, H, HA, -T - 0.01, -T + 0.01, archiveWallMat, "archive-lining-raised");
        addWallCollider((L.OPEN_U_HI + au1) / 2, av1 - T / 2, (au1 - L.OPEN_U_HI) / 2, T / 2, 0);
        continue;
      }
      // Keep the portal west-jamb doorway reveal (u = 9.40..9.65, v = -2.00..-2.25) open on edge starting at (au0, av1)
      const isAfterPortal = Math.abs(u0 - au0) < 1e-6 && Math.abs(v0 - av1) < 1e-6;
      const oa: readonly [number, number] = isAfterPortal ? [au0, av1 - T] : a;
      // Watertight mitered wall prism sharing exact corner vertices with adjacent walls (0 mm corner gaps)
      addPrismUV([oa, b, ib, ia], -0.05, H, extStoneMat, "archive-perimeter-wall");
      // Interior ivory skin strictly along the inner polygon edge (never reaches exterior corner faces).
      // GKH-307: on the west wall edge starting at the portal (au0, av1) the inner corner ia sits at
      // v = av1 - T, but origin/main's skin ran from the outer start vertex (v = av1), covering the
      // doorway reveal side. Carry the skin back to v = av1 there so the left-jamb baseboard blocks
      // behind it stay hidden (GKH-316 look). It stays on the interior face, so no exterior corner changes.
      const lu = -tv, lv = tu;
      const sa: readonly [number, number] = isAfterPortal ? [a[0] + lu * T, a[1] + lv * T] : ia;
      // GKH-365 (Billy t1158u): carry the west Archive lining straight on to the Central Lobby wall,
      // closing the open recess beside the doorway. One continuous skin keeps the plaster seamless.
      // The lower skin meets the lobby wall's Archive face (v = 0.02) at a square corner; the upper
      // skin tucks into the raised olive header (v = -0.10..0.03).
      const saLow: readonly [number, number] = isAfterPortal ? [sa[0], 0.02] : sa;
      // GKH-365: upper skin ends on the same plane as the lower skin (v = 0.02) now that the
      // olive header beside the west wall is flush with that corner.
      const saHigh: readonly [number, number] = isAfterPortal ? [sa[0], 0.02] : sa;
      orientedWall(saLow[0], saLow[1], ib[0], ib[1], 0, H, -0.01, 0.01, archiveWallMat, isAfterPortal ? "archive-west-lining-to-lobby" : undefined);
      // Billy t898u: carried up to the raised Archive ceiling (core 1 cm inside the exterior face).
      orientedWall(oa[0], oa[1], b[0], b[1], H, HA, 0.01, T, extStoneMat, "archive-perimeter-wall-raised");
      orientedWall(saHigh[0], saHigh[1], ib[0], ib[1], H, HA, -0.01, 0.01, archiveWallMat, "archive-lining-raised");
      const yawLocal = Math.atan2(-dv, -du);
      addWallCollider((u0 + u1) / 2 + (-tv) * (T / 2), (v0 + v1) / 2 + tu * (T / 2), len / 2 + T, T / 2, yawLocal);
    }
  }

  // Phase 2: 4 Left-Side Archive Rooms + Open Walkable Doorways (1.80 m clear)
  {
    const DOOR_H = 2.65;
    const BASE_H = 0.18;

    // Divider wall solid segments (between main Archive hall and the 4 left-side rooms)
    for (let i = 0; i < ARCHIVE_DIVIDER_WALL_SEGMENTS.length; i++) {
      const seg = ARCHIVE_DIVIDER_WALL_SEGMENTS[i];
      // One continuous divider from floor to ceiling removes the horizontal joint and overlapping faces.
      addBox(seg.u0, seg.u1, 0, HA, seg.v0, seg.v1, archiveWallMat, "archive-room-divider-" + i);
      // Walnut baseboards on both faces (hall-facing u0 and room-facing u1)
      // Billy t906u: ends that meet the perimeter walls stop at the front of the perimeter baseboard;
      // opening ends stop at the divider end face (the footer caps close the end faces).
      const bv0 = i === 0 ? -43.72 : seg.v0;
      const bv1 = i === ARCHIVE_DIVIDER_WALL_SEGMENTS.length - 1 ? -2.28 : seg.v1;
      // GKH-296: the B2 binder vitrine stands flush on this pier, so the hall-face baseboard stops at its sides.
      // The walnut pedestal is inset 0.05 m from the 0.85 m case width. The bronze plinth is only 0.08 m tall
      // while the baseboard is 0.18 m, so ending the notch on the plinth sides (half-width 0.405 m) still left
      // an ivory slot beside the pedestal above the plinth. End the notch on the pedestal sides (0.375 m);
      // the wider plinth covers the buried baseboard ends below 0.08 m.
      if (i === ARCHIVE_DIVIDER_WALL_SEGMENTS.length - 1) {
        addBox(seg.u0 - 0.022, seg.u0, 0, BASE_H, bv0, -3.85 - 0.375, archiveWalnutMat, "archive-footer-divider-" + i);
        addBox(seg.u0 - 0.022, seg.u0, 0, BASE_H, -3.85 + 0.375, bv1, archiveWalnutMat, "archive-footer-divider-" + i);
      } else {
        addBox(seg.u0 - 0.022, seg.u0, 0, BASE_H, bv0, bv1, archiveWalnutMat, "archive-footer-divider-" + i);
      }
      addBox(seg.u1, seg.u1 + 0.022, 0, BASE_H, bv0, bv1, archiveWalnutMat, "archive-footer-divider-" + i);
      addColliderUV(seg.u0, seg.u1, seg.v0, seg.v1);
    }

    // 3 partition walls dividing the 4 side rooms
    for (let i = 0; i < ARCHIVE_PARTITION_WALLS.length; i++) {
      const pw = ARCHIVE_PARTITION_WALLS[i];
      addBox(pw.u0, pw.u1, 0, H, pw.v0, pw.v1, archiveWallMat, "archive-room-partition-" + i);
      addBox(pw.u0, pw.u1, H, HA, pw.v0, pw.v1, archiveWallMat, "archive-room-partition-raised-" + i);
      // Billy t906u: butt into the front faces of the divider-room and east wall baseboards.
      // Outer end butts into the front face of the left outer wall baseboard (lining face 1 cm
      // inside the wall's inner face, baseboard projecting 0.02 m). Follows the room depth (GKH-290).
      const partFootU1 = pw.u1 - 0.01 - 0.02;
      addBox(43.892, partFootU1, 0, BASE_H, pw.v0 - 0.022, pw.v0, archiveWalnutMat, "archive-footer-partition-" + i);
      addBox(43.892, partFootU1, 0, BASE_H, pw.v1, pw.v1 + 0.022, archiveWalnutMat, "archive-footer-partition-" + i);
      addColliderUV(pw.u0, pw.u1, pw.v0, pw.v1);
    }

    // Billy t841u: the 4 left-side rooms are open with NO door frames. Full-height openings with
    // flush plaster wall ends only: no lintel, jamb casing, header trim or threshold. Each room's
    // name plaque sits on the flat divider wall face beside its opening.
    const divU0 = ARCHIVE_DIVIDER_WALL_SEGMENTS[0].u0;
    const divU1 = ARCHIVE_DIVIDER_WALL_SEGMENTS[0].u1;
    for (const room of ARCHIVE_SIDE_ROOMS) {
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 0.236),
        new THREE.MeshBasicMaterial({ map: drawArchiveRoomPlaque(room.label) }),
      );
      plaque.rotation.y = Math.PI / 2;
      const pv = room.doorCenterV + room.doorWidth / 2 + 0.85;
      plaque.position.set(-(divU0 - 0.012), 2.45, pv);
      plaque.name = "archive-room-plaque-" + room.id;
      group.add(plaque);
    }
  }

  // Phase 2: 25 Widened, Gently Curved Readable Archive Monoliths (GKH-310; approved v3 layout
  const monolithSpots: ArchiveMonolithSpot[] = [];
  // with original walk numbers kept; #13-#16 and #25-#26 remain removed)
  {
    const PLINTH_H = 0.13;
    const CAP_H = 0.04;
    const CURVE_SEGS = 18;

    for (const layout of ARCHIVE_UNIFIED_MONOLITHS) {
      const base = ARCHIVE_MONOLITHS.find((m) => m.id === layout.id)!;
      const partner = layout.partnerId ? ARCHIVE_MONOLITHS.find((m) => m.id === layout.partnerId) ?? null : null;
      // Unified double-wide monolith: positioned and oriented by the consolidated layout.
      const spec: ArchiveMonolithSpec = {
        ...base,
        u: layout.u,
        v: layout.v,
        nu: layout.nu,
        nv: layout.nv,
        bendDeg: layout.bendDeg ?? base.bendDeg,
      };
      const monoGroup = new THREE.Group();
      monoGroup.name = "archive-monolith-" + spec.id;
      monoGroup.position.set(-spec.u, 0, spec.v);
      const localYaw = Math.atan2(-spec.nu, spec.nv);
      monoGroup.rotation.y = localYaw;

      const bodyMat = spec.series === "red" ? monolithRedMat : monolithGreenMat;
      const bodyH = spec.heightM - PLINTH_H - CAP_H;
      const bend = spec.bendDeg ?? 0;
      // Billy t1058u: twice the original width (both halves of the pair side by side).
      const monoW = partner ? base.widthM + partner.widthM : base.widthM * 2;

      // Matching curved dark bronze-walnut plinth resting flush at y = 0
      const plinth = new THREE.Mesh(
        curvedSlabGeo(monoW - 0.04, PLINTH_H, spec.depthM - 0.04, bend, CURVE_SEGS),
        plinthMat,
      );
      plinth.position.y = PLINTH_H / 2;
      plinth.name = "archive-monolith-plinth-" + spec.id;
      monoGroup.add(plinth);

      // Main curved satin lacquer monolith body
      const bodyGeo = curvedSlabGeo(monoW, bodyH, spec.depthM, bend, CURVE_SEGS);
      let bodyMaterial: THREE.Material | THREE.Material[] = bodyMat;
      if (Math.abs(bend) >= 0.05) {
        // curvedSlabGeo stores front, back, top, bottom, then the two ends.
        // Only the front, top and sides become walnut; the back keeps its approved matting.
        const face = CURVE_SEGS * 6;
        const total = bodyGeo.index!.count;
        bodyGeo.addGroup(0, face, 0);
        bodyGeo.addGroup(face, face, 1);
        bodyGeo.addGroup(face * 2, total - face * 2, 0);
        bodyMaterial = [monolithWalnutMat, bodyMat];
      }
      const body = new THREE.Mesh(bodyGeo, bodyMaterial);
      body.position.y = PLINTH_H + bodyH / 2;
      body.name = "archive-monolith-body-" + spec.id;
      monoGroup.add(body);
      body.userData.exhibit = "archiveMonolith";
      body.userData.monolithId = spec.id;
      pickables.push(body);

      // Crisp curved brushed-brass top cap overhanging slightly for clean shadow reveal
      const cap = new THREE.Mesh(
        curvedSlabGeo(monoW + 0.02, CAP_H, spec.depthM + 0.02, bend, CURVE_SEGS),
        brassMat,
      );
      cap.position.y = PLINTH_H + bodyH + CAP_H / 2;
      cap.name = "archive-monolith-cap-" + spec.id;
      monoGroup.add(cap);

      // Slim vertical brushed-brass edge reveals hugging the curved front left/right edges
      {
        const sign = bend >= 0 ? 1 : -1;
        const theta = (Math.abs(bend) * Math.PI) / 180;
        const R = theta > 1e-4 ? monoW / theta : 0;
        const sag = theta > 1e-4 ? R * (1 - Math.cos(theta / 2)) : 0;
        const zCenter = sign > 0 ? R - sag / 2 : -R + sag / 2;
        const rFront = theta > 1e-4 ? (sign > 0 ? R - spec.depthM / 2 : R + spec.depthM / 2) : 0;
        for (const sx of [-1, 1]) {
          // Keep the rail ends 4 mm inside the body so they are not coplanar with the body's top and bottom.
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.018, bodyH - 0.008, 0.014), brassMat);
          if (theta > 1e-4) {
            const a = sx * (theta / 2 - 0.018 / rFront);
            const rx = rFront * Math.sin(a);
            const rz = zCenter - sign * rFront * Math.cos(a);
            rail.position.set(rx, PLINTH_H + bodyH / 2, rz + 0.002);
            rail.rotation.y = -sign * a;
          } else {
            rail.position.set(sx * (monoW / 2 - 0.018), PLINTH_H + bodyH / 2, spec.depthM / 2 + 0.002);
          }
          monoGroup.add(rail);
        }
      }

      // High-contrast arc-length-mapped readable plaque on path-facing side (+localZ)
      const plaqueW = monoW - 0.14;
      const plaqueH = 2.16;
      const plaqueY = 1.58;
      const plaqueMat = new THREE.MeshBasicMaterial();
      const plaqueTex = drawUnifiedMonolithPlaque(base, partner, plaqueW / plaqueH, () => {
        plaqueTex.needsUpdate = true;
      });
      plaqueMat.map = plaqueTex;
      plaqueMat.needsUpdate = true;

      const frontPlaque = new THREE.Mesh(
        curvedArcFaceGeo(plaqueW, plaqueH, monoW, spec.depthM, bend, "front", 0.006, CURVE_SEGS),
        plaqueMat,
      );
      frontPlaque.position.y = plaqueY;
      frontPlaque.name = "archive-monolith-plaque-" + spec.id;
      frontPlaque.userData.exhibit = "archiveMonolith";
      frontPlaque.userData.monolithId = spec.id;
      pickables.push(frontPlaque);
      monoGroup.add(frontPlaque);

      // Back face: slim curved brushed-brass frame around a 3:4 vintage Americana goalkeeper print.
      {
        // Keep the approved 3:4 screenprint at its native aspect, centred on the wider back (body colour mats the sides).
        const artW = 1.58 * 1.12;
        const artH = 2.107 * 1.12;
        const border = 0.028;
        const artY = PLINTH_H + bodyH / 2;
        const frame = new THREE.Mesh(
          curvedArcFaceGeo(artW + border * 2, artH + border * 2, monoW, spec.depthM, bend, "back", 0.004, CURVE_SEGS),
          brassMat,
        );
        frame.position.y = artY;
        frame.name = "archive-monolith-back-frame-" + spec.id;
        monoGroup.add(frame);

        const artMat = new THREE.MeshBasicMaterial({ color: 0xf1e6d2 });
        const art = new THREE.Mesh(
          curvedArcFaceGeo(artW, artH, monoW, spec.depthM, bend, "back", 0.008, CURVE_SEGS),
          artMat,
        );
        art.position.y = artY;
        art.name = "archive-monolith-back-art-" + spec.id;
        monoGroup.add(art);
        loadMonolithBackArt(layout.backId, artMat);
      }

      group.add(monoGroup);
      {
        const wcSpot = toWorld(spec.u, spec.v);
        const wnx = ef.lx * spec.nu - ef.tx * spec.nv;
        const wnz = ef.lz * spec.nu - ef.tz * spec.nv;
        const wnl = Math.hypot(wnx, wnz) || 1;
        monolithSpots.push({
          id: spec.id,
          title: archiveChapterContent(base, partner).chapter.title,
          x: wcSpot.x,
          z: wcSpot.z,
          nx: wnx / wnl,
          nz: wnz / wnl,
        });
      }

      // Multi-segment OBB colliders (3 segments along the curved arc) for accurate walk-up collision
      const COLL_SEGS = 3;
      const theta = (Math.abs(bend) * Math.PI) / 180;
      const sign = bend >= 0 ? 1 : -1;
      const tu = -spec.nv;
      const tv = spec.nu;
      if (theta > 1e-4) {
        const R = monoW / theta;
        const sag = R * (1 - Math.cos(theta / 2));
        const zCenter = sign > 0 ? R - sag / 2 : -R + sag / 2;
        const segW = monoW / COLL_SEGS;
        for (let k = 0; k < COLL_SEGS; k++) {
          const a = ((k + 0.5) / COLL_SEGS - 0.5) * theta;
          const lx = R * Math.sin(a);
          const lz = zCenter - sign * R * Math.cos(a);
          const su = spec.u + tu * lx + spec.nu * lz;
          const sv = spec.v + tv * lx + spec.nv * lz;
          const sc = toWorld(su, sv);
          obstacles.push({
            x: sc.x,
            z: sc.z,
            hx: segW / 2 + 0.01,
            hz: spec.depthM / 2,
            yaw: groupYaw + localYaw - sign * a,
          });
        }
      } else {
        const wc = toWorld(spec.u, spec.v);
        obstacles.push({
          x: wc.x,
          z: wc.z,
          hx: monoW / 2,
          hz: spec.depthM / 2,
          yaw: groupYaw + localYaw,
        });
      }

    }
  }


  // =========================================================================
  // Flush-wall glass cases (approved GKH-306 spots, GKH-296): J1-J6 national-team jersey shadow
  // boxes (1.20 m wide x 0.32 m deep, slim plinth) and B1-B2 Joe Machnik educational binder
  // vitrines (0.85 m x 0.45 m pedestal table vitrine). Empty forthcoming displays: warm walnut
  // frames, matte dark-bronze plinths, clear glass, an empty interior rail / linen cradle and a
  // small brass label. Each back panel sits exactly on the visible finished wall face.
  // Local case frame: x along the wall, z from the wall face into the hall, origin at the back centre.
  // =========================================================================
  {
    const caseWalnutMat = new THREE.MeshBasicMaterial({ color: 0x5a3c24 });
    const caseBronzeMat = new THREE.MeshBasicMaterial({ color: 0x3b332c });
    const caseBrassMat = new THREE.MeshBasicMaterial({ color: 0xb5914f });
    const caseLinenMat = new THREE.MeshBasicMaterial({ color: 0xe4d6ba });
    const caseBackMat = new THREE.MeshBasicMaterial({ color: 0xd9cdb8 });
    const caseGlassMat = new THREE.MeshBasicMaterial({
      color: 0xd6e6ea, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
    });
    const labelTex = (title: string, sub: string) => {
      const W = 1024, Hh = 256;
      const [c, g] = makeCanvas(W, Hh);
      g.fillStyle = "#b5914f";
      g.fillRect(0, 0, W, Hh);
      g.fillStyle = "#a8833f";
      g.fillRect(10, 10, W - 20, Hh - 20);
      g.fillStyle = "#b5914f";
      g.fillRect(16, 16, W - 32, Hh - 32);
      g.fillStyle = "#2a2118";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = '600 74px "EB Garamond", Georgia, serif';
      g.fillText(title, W / 2, 92);
      g.font = '600 50px Montserrat, "Helvetica Neue", Arial, sans-serif';
      g.fillStyle = "#3a2c1c";
      g.fillText(sub.toUpperCase(), W / 2, 178);
      return canvasTex(c);
    };
    for (const c of ARCHIVE_GLASS_CASES) {
      const fp = archiveGlassCaseFootprint(c);
      const g = new THREE.Group();
      g.name = "archive-glass-case-" + c.id;
      g.position.set(-fp.back[0], 0, fp.back[1]);
      g.rotation.y = Math.atan2(-c.nu, c.nv);
      group.add(g);
      // local (x, y, z) -> archive: u = back.u + x*tu + z*nu, v = back.v + x*tv + z*nv.
      // The group maps local +X to world (cos yaw, -sin yaw) and local +Z to (sin yaw, cos yaw);
      // with yaw = atan2(-nu, nv) local +Z lands on the inward normal (-nu, nv) in world (x, z).
      const part = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), mat);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        m.name = "archive-glass-case-" + c.id + "-" + name;
        g.add(m);
        return m;
      };
      const W = c.widthM, Dp = c.depthM, hw = W / 2;
      if (c.kind === "jersey") {
        // Slim dark-bronze plinth from the floor, walnut shadow box above it.
        const PL0 = 0.0, PL1 = 0.42; // plinth
        const Y0 = PL1, Y1 = 2.46; // shadow box
        const F = 0.045; // frame face width
        const BACK = 0.014; // back panel thickness
        const GT = 0.008; // glass thickness
        part(-hw + 0.03, hw - 0.03, PL0, PL1, 0, Dp - 0.05, caseBronzeMat, "plinth");
        part(-hw + 0.015, hw - 0.015, PL1 - 0.012, PL1, 0, Dp - 0.035, caseBrassMat, "plinth-brass-reveal");
        // back panel (walnut frame back), its rear face exactly on the wall face
        part(-hw, hw, Y0, Y1, 0, BACK, caseWalnutMat, "back-panel");
        part(-hw + F, hw - F, Y0 + F, Y1 - F, BACK, BACK + 0.004, caseBackMat, "interior-back");
        // mitred-look frame: stiles run full height, rails butt between them
        part(-hw, -hw + F, Y0, Y1, BACK, Dp - GT, caseWalnutMat, "stile-left");
        part(hw - F, hw, Y0, Y1, BACK, Dp - GT, caseWalnutMat, "stile-right");
        part(-hw + F, hw - F, Y1 - F, Y1, BACK, Dp - GT, caseWalnutMat, "rail-top");
        part(-hw + F, hw - F, Y0, Y0 + F, BACK, Dp - GT, caseWalnutMat, "rail-bottom");
        // glass: front pane set into the frame rebate, side panes between stiles
        part(-hw + F - 0.006, hw - F + 0.006, Y0 + F - 0.006, Y1 - F + 0.006, Dp - GT, Dp, caseGlassMat, "glass-front");
        part(-hw, -hw + GT, Y0 + F, Y1 - F, BACK, Dp - GT, caseGlassMat, "glass-left");
        part(hw - GT, hw, Y0 + F, Y1 - F, BACK, Dp - GT, caseGlassMat, "glass-right");
        // empty interior mounting rail near the top of the shadow box
        part(-hw + F + 0.06, hw - F - 0.06, Y1 - F - 0.16, Y1 - F - 0.14, BACK + 0.05, BACK + 0.07, caseBrassMat, "mounting-rail");
        // subtle brass label plate on the lower rail
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), new THREE.MeshBasicMaterial({ map: labelTex(c.label, c.sublabel) }));
        plate.position.set(0, PL1 - 0.2, Dp - 0.05 + 0.0015);
        plate.name = "archive-glass-case-" + c.id + "-label";
        g.add(plate);
      } else {
        // Pedestal table vitrine: walnut pedestal, bronze plinth, glass hood, linen cradle.
        const PB0 = 0.0, PB1 = 0.08; // bronze plinth
        const PT = 0.86; // pedestal top / deck
        const DECK = 0.035;
        const HOOD = 0.34; // glass hood height
        const F = 0.03;
        const GT = 0.008;
        part(-hw + 0.02, hw - 0.02, PB0, PB1, 0, Dp - 0.02, caseBronzeMat, "plinth");
        part(-hw + 0.05, hw - 0.05, PB1, PT - DECK, 0, Dp - 0.05, caseWalnutMat, "pedestal");
        part(-hw, hw, PT - DECK, PT, 0, Dp, caseWalnutMat, "deck");
        part(-hw, hw, PT - DECK - 0.008, PT - DECK, 0.0, Dp - 0.0, caseBrassMat, "deck-brass-reveal");
        // linen cradle on the deck, empty
        part(-0.24, 0.24, PT, PT + 0.025, Dp / 2 - 0.15, Dp / 2 + 0.15, caseLinenMat, "linen-cradle");
        // glass hood: front, sides, top; back is open against the wall (wall face closes it)
        const H0 = PT, H1 = PT + HOOD;
        part(-hw + F, hw - F, H0, H1 - GT, Dp - GT, Dp, caseGlassMat, "glass-front");
        part(-hw, -hw + GT, H0, H1 - GT, 0, Dp - GT, caseGlassMat, "glass-left");
        part(hw - GT, hw, H0, H1 - GT, 0, Dp - GT, caseGlassMat, "glass-right");
        part(-hw, hw, H1 - GT, H1, 0, Dp, caseGlassMat, "glass-top");
        // slim walnut corner posts and top rim frame the hood
        for (const sx of [-1, 1]) {
          part(sx < 0 ? -hw : hw - F, sx < 0 ? -hw + F : hw, H0, H1, Dp - F, Dp, caseWalnutMat, "hood-post-front");
          part(sx < 0 ? -hw : hw - F, sx < 0 ? -hw + F : hw, H0, H1, 0, F, caseWalnutMat, "hood-post-back");
        }
        part(-hw, hw, H1 - F, H1, Dp - F, Dp, caseWalnutMat, "hood-rim-front");
        part(-hw, -hw + F, H1 - F, H1, 0, Dp, caseWalnutMat, "hood-rim-left");
        part(hw - F, hw, H1 - F, H1, 0, Dp, caseWalnutMat, "hood-rim-right");
        part(-hw, hw, H1 - F, H1, 0, F, caseWalnutMat, "hood-rim-back");
        // subtle brass label plate on the pedestal front
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), new THREE.MeshBasicMaterial({ map: labelTex(c.label, c.sublabel) }));
        plate.position.set(0, 0.62, Dp - 0.05 + 0.0015);
        plate.name = "archive-glass-case-" + c.id + "-label";
        g.add(plate);
      }
      // Oriented footprint collider so visitors cannot walk through the case.
      const cc = toWorld(fp.center[0], fp.center[1]);
      obstacles.push({
        x: cc.x,
        z: cc.z,
        hx: W / 2,
        hz: Dp / 2,
        yaw: groupYaw + Math.atan2(-c.nu, c.nv),
      });
    }
  }

  // Archive ceiling over the expanded footprint (kept at 3.68 m), with the central skylight well.
  {
    let ceilShape: THREE.BufferGeometry = uvShape(ARCHIVE_OUTER_POLY, 0);
    {
      // cut the open 8.2 m x 8.2 m central skylight well out of the ceiling
      const sk = L.SKYLIGHT_HALF;
      const shape = new THREE.Shape();
      ARCHIVE_OUTER_POLY.forEach((p, i) => (i ? shape.lineTo(-p[0], -p[1]) : shape.moveTo(-p[0], -p[1])));
      shape.closePath();
      const hole = new THREE.Path();
      [[acU - sk, acV - sk], [acU + sk, acV - sk], [acU + sk, acV + sk], [acU - sk, acV + sk]].forEach((p, i) =>
        i ? hole.lineTo(-p[0], -p[1]) : hole.moveTo(-p[0], -p[1]),
      );
      hole.closePath();
      shape.holes.push(hole);
      const hg = new THREE.ShapeGeometry(shape);
      hg.rotateX(-Math.PI / 2);
      const pos = hg.attributes.position as THREE.BufferAttribute;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / 2.4; uv[i * 2 + 1] = pos.getZ(i) / 2.4; }
      hg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      ceilShape.dispose();
      ceilShape = hg;
    }
    const m = new THREE.Mesh(ceilShape, ceilingArchMat);
    ceilingArchMat.side = THREE.DoubleSide; // visible from below
    m.position.y = HA;
    m.name = "archive-ceiling";
    group.add(m);
  }

  // Central Skylight Well (coffered shaft + smoked-oak louvers + luminous sky-glass)
  {
    const sk = L.SKYLIGHT_HALF;
    const skTop = 5.35;
    addBox(acU - sk - 0.14, acU + sk + 0.14, HA, skTop, acV + sk, acV + sk + 0.16, archiveWallMat);
    addBox(acU - sk - 0.14, acU + sk + 0.14, HA, skTop, acV - sk - 0.16, acV - sk, archiveWallMat);
    addBox(acU - sk - 0.16, acU - sk, HA, skTop, acV - sk, acV + sk, archiveWallMat);
    addBox(acU + sk, acU + sk + 0.16, HA, skTop, acV - sk, acV + sk, archiveWallMat);
    addBox(acU - sk - 0.24, acU + sk + 0.24, L.PARAPET_TOP, skTop + 0.1, acV + sk + 0.16, acV + sk + 0.26, parapetMat);
    addBox(acU - sk - 0.24, acU + sk + 0.24, L.PARAPET_TOP, skTop + 0.1, acV - sk - 0.26, acV - sk - 0.16, parapetMat);
    addBox(acU - sk - 0.26, acU - sk - 0.16, L.PARAPET_TOP, skTop + 0.1, acV - sk - 0.26, acV + sk + 0.26, parapetMat);
    addBox(acU + sk + 0.16, acU + sk + 0.26, L.PARAPET_TOP, skTop + 0.1, acV - sk - 0.26, acV + sk + 0.26, parapetMat);
    for (let i = -3; i <= 3; i++) {
      const lu = acU + i * 1.08;
      addBox(lu - 0.04, lu + 0.04, HA + 0.12, HA + 0.36, acV - sk, acV + sk, walnutMat);
    }
    addBox(acU - sk - 0.06, acU + sk + 0.06, HA - 0.04, HA + 0.04, acV + sk - 0.04, acV + sk + 0.06, bronzeMat);
    addBox(acU - sk - 0.06, acU + sk + 0.06, HA - 0.04, HA + 0.04, acV - sk - 0.06, acV - sk + 0.04, bronzeMat);
    const skyGlass = new THREE.Mesh(new THREE.PlaneGeometry(sk * 2 + 0.2, sk * 2 + 0.2), skylightGlassMat);
    skyGlass.rotation.x = Math.PI / 2;
    skyGlass.position.set(-acU, skTop - 0.02, acV);
    skyGlass.name = "archive-skylight-glass";
    group.add(skyGlass);
  }

  // =========================================================================
  // 4. ROOFLINE: flat straight parapet / fascia matching the front entrance (no deep overhang)
  // =========================================================================
  const addRoofModule = (u0: number, u1: number, v0: number, v1: number, cutSkylight = false) => {
    const ov = 0.06; // flush Option 3 flat sandstone parapet (no deep overhang)
    // Billy t890u: the lobby roof plenum is hollow so the lobby ceiling can rise to 4.62 m. Each slab
    // becomes a ring over the wall band with exactly the same outer faces (frieze outer +-0.08,
    // soffit/fascia outer +-0.06, tops and bottoms unchanged), so the exterior is identical. The ring
    // openings sit inside the wall thickness (u -3.015..14.165; back v 0.03, front v 5.765), hidden
    // behind the raised lobby linings.
    const ring = (a0: number, a1: number, y0: number, y1: number, b0: number, b1: number, mat: THREE.Material, nm: string) => {
      const iU0 = L.LOBBY_U_MIN + T - 0.015, iU1 = L.LOBBY_U_MAX - T + 0.015;
      const iV0 = v0 + 0.03, iV1 = v1 - T + 0.015;
      // Billy t898u: the back band hangs 8 cm into the portal vestibule (v -0.08..0) below the
      // raised 4.64 m Archive ceiling. Over the Archive doorway opening (u 9.35..12.95) cut that
      // overhang away up to the lobby back-lining plane (v 0.02); the raised lobby back lining
      // (v 0.02..0.12, up to 4.62) and the olive header on the Archive side hide the cut.
      const dU0 = L.OPEN_U_LO, dU1 = L.OPEN_U_HI;
      addBox(a0, dU0, y0, y1, b0, iV0, mat, nm);
      addBox(dU1, a1, y0, y1, b0, iV0, mat, nm);
      // ...and keep only the top skin (4.64..4.66, level with the raised portal ceiling) of the
      // fascia over the doorway reveal v 0..0.02, so the roof stays closed from above.
      // GKH-365 polish: keep the roof band behind the flush olive header (front v = 0.016).
      addBox(dU0, dU1, y0, y1, 0.026, iV0, mat, nm);
      if (y1 > HA + 1e-6) addBox(dU0, dU1, Math.max(y0, HA), y1, 0.0, 0.02, mat, nm);
      addBox(a0, a1, y0, y1, iV1, b1, mat, nm);
      addBox(a0, iU0, y0, y1, iV0, iV1, mat, nm);
      addBox(iU1, a1, y0, y1, iV0, iV1, mat, nm);
    };
    ring(u0 - 0.08, u1 + 0.08, L.FRIEZE_BOT, L.SOFFIT_Y, v0 - 0.08, v1 + 0.08, friezeMat, "lobby-roof-frieze-ring");
    ring(u0 - ov, u1 + ov, L.SOFFIT_Y - 0.02, L.SOFFIT_Y + 0.04, v0 - ov, v1 + ov, soffitMat, "lobby-roof-soffit-ring");
    ring(u0 - ov, u1 + ov, L.SOFFIT_Y + 0.04, L.EAVE_TOP, v0 - ov, v1 + ov, fasciaMat, "lobby-roof-fascia-ring");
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
    addBox(pu0 + pT, pu1 - pT, L.EAVE_TOP + 0.08, L.PARAPET_TOP - 0.02, pv0 + pT, pv1 - pT, slateRoofMat);
    void cutSkylight;
  };
  addRoofModule(L.LOBBY_U_MIN, L.LOBBY_U_MAX, L.LOBBY_V_BACK, L.LOBBY_V_FRONT, false);
  {
    // Portal vestibule roof: flat straight fascia flush with the wall line, cream parapet + coping.
    // GKH-327: roof follows the widened vestibule side walls.
    const u0 = L.OPEN_U_LO - T, u1 = L.OPEN_U_HI + T, v0 = L.PORTAL_V_MIN - T, v1 = L.PORTAL_V_MAX;
    const FAS = 0.06;
    // Billy t898u: hollow plenum over the portal vestibule: side bands only, over the portal side
    // walls (inner edge 2 cm inside the wall thickness), same outer faces as before.
    for (const [f0, f1, s0, s1] of [
      [u0 - 0.02, L.OPEN_U_LO - 0.02, u1 + 0.02, L.OPEN_U_HI + 0.02],
    ] as [number, number, number, number][]) {
      addBox(f0, f1, L.FRIEZE_BOT, L.SOFFIT_Y, v0, v1, friezeMat, "archive-portal-roof-frieze");
      addBox(s1, s0, L.FRIEZE_BOT, L.SOFFIT_Y, v0, v1, friezeMat, "archive-portal-roof-frieze");
      addBox(u0 - FAS, f1, L.SOFFIT_Y - 0.02, L.EAVE_TOP, v0, v1 + FAS, fasciaMat, "archive-portal-roof-fascia");
      addBox(s1, u1 + FAS, L.SOFFIT_Y - 0.02, L.EAVE_TOP, v0, v1 + FAS, fasciaMat, "archive-portal-roof-fascia");
    }
    for (const [a0, a1] of [[u0 - FAS, u0 + 0.26], [u1 - 0.26, u1 + FAS]] as [number, number][]) {
      addBox(a0, a1, L.EAVE_TOP, L.PARAPET_TOP, v0, v1 + FAS, parapetMat, "archive-portal-parapet");
      addBox(a0 - 0.03, a1 + 0.03, L.PARAPET_TOP, L.COPING_TOP, v0, v1 + FAS + 0.03, copingMat, "archive-portal-coping");
    }
    addBox(u0 + 0.26, u1 - 0.26, L.EAVE_TOP + 0.02, L.EAVE_TOP + 0.1, v0, v1, slateRoofMat, "archive-portal-roof-deck");
  }
  {
    // Expanded Archive: flat roof deck over the footprint, slim straight fascia band flush with the
    // wall line (+0.06), cream parapet and coping. Skylight well opening cut by four deck slabs.
    const FAS = 0.06;
    const deck = (poly: readonly (readonly [number, number])[], grow: number, y0: number, y1: number, mat: THREE.Material, name: string) => {

      const g = uvShape(poly, grow);
      g.computeBoundingBox();
      // extrude vertically by stacking? Use ExtrudeGeometry on the shape instead.
      void g;
      const shape = new THREE.Shape();
      const P = ARCHIVE_OUTER_POLY;
      const n = P.length;
      let area = 0;
      for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
      const pts = area < 0 ? [...P].reverse() : [...P];
      const use: [number, number][] = pts.map((p) => [p[0], p[1]]);
      if (grow !== 0) {
        const lines = use.map((p, i) => { const q = use[(i + 1) % n]; const dx = q[0] - p[0], dv = q[1] - p[1]; const l = Math.hypot(dx, dv); return { px: p[0] + (dv / l) * grow, pv: p[1] - (dx / l) * grow, dx, dv }; });
        for (let i = 0; i < n; i++) {
          const l1 = lines[(i + n - 1) % n], l2 = lines[i];
          const det = l1.dx * l2.dv - l1.dv * l2.dx;
          const t = ((l2.px - l1.px) * l2.dv - (l2.pv - l1.pv) * l2.dx) / det;
          use[i] = [l1.px + l1.dx * t, l1.pv + l1.dv * t];
        }
      }
      // ExtrudeGeometry works in XY then rotateX(-PI/2): (x, y) -> (x, 0, -y). Want (x, z) = (-u, v) so y = -v.
      use.forEach((p, i) => (i ? shape.lineTo(-p[0], -p[1]) : shape.moveTo(-p[0], -p[1])));
      shape.closePath();
      const eg = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
      eg.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(eg, mat);
      m.position.y = y0;
      m.name = name;
      group.add(m);
      void poly;
    };
    // Billy t898u: hollow plenum so the Archive ceiling can rise to 4.66 m. The frieze and fascia
    // slabs become rings of bands along the perimeter walls (outer faces unchanged: +0.08 / +0.06),
    // with the inner edge 0.23 m inside the outer wall line (2 cm inside the 0.25 m wall), hidden
    // behind the raised interior linings. On the lobby-side edge (v = -2) the band stops at the
    // portal vestibule roof edges so the portal stays open to the Archive.
    void deck;
    {
      const P = ARCHIVE_OUTER_POLY;
      const n = P.length;
      let ar = 0;
      for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }
      const poly = ar < 0 ? [...P].reverse() : [...P];
      const IN = T - 0.02;
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        const du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv);
        const tu = du / len, tv = dv / len;
        // Corner extensions: each end reaches the mitred outer corner of the grown outline, so the
        // ring's silhouette matches the old solid slab exactly (no corner pokes, no corner notches).
        const prev = poly[(i + n - 1) % n], next = poly[(i + 2) % n];
        const mitre = (g: number, from: readonly [number, number], dx: number, dy: number, nb: readonly [number, number]) => {
          let bx = nb[0] - from[0], by = nb[1] - from[1];
          const bl = Math.hypot(bx, by) || 1;
          bx /= bl; by /= bl;
          const cr = dx * by - dy * bx;
          if (Math.abs(cr) < 1e-9) return g;
          return Math.max(0, (g * (1 + dx * bx + dy * by)) / Math.abs(cr));
        };
        const lobbyEdge = Math.abs(a[1] - av1) < 1e-6 && Math.abs(b[1] - av1) < 1e-6;
        const slabs: [number, number, number, THREE.Material, string][] = [
          [0.08, L.FRIEZE_BOT, L.SOFFIT_Y, friezeMat, "archive-roof-frieze"],
          [FAS, L.SOFFIT_Y - 0.02, L.EAVE_TOP, fasciaMat, "archive-roof-fascia"],
        ];
        for (const [g, y0, y1, mat, nm] of slabs) {
          const eS = mitre(g, a, tu, tv, prev), eE = mitre(g, b, -tu, -tv, next);
          let spans: [number, number][];
          if (lobbyEdge) {
            // edge parameter of a u coordinate along this edge (runs in +-u)
            const tOf = (u: number) => (u - a[0]) / tu;
            const tp0 = tOf(L.OPEN_U_LO - T), tp1 = tOf(L.OPEN_U_HI + T);
            spans = [[-eS, Math.min(tp0, tp1)], [Math.max(tp0, tp1), len + eE]];
          } else spans = [[-eS, len + eE]];
          for (const [t0, t1] of spans) {
            if (t1 - t0 < 0.01) continue;
            orientedWall(a[0] + tu * t0, a[1] + tv * t0, a[0] + tu * t1, a[1] + tv * t1, y0, y1, -g, IN, mat, nm);
          }
        }
      }
    }
    // parapet ring: outer prism minus inner prism approximated by outer parapet walls along edges
    const P = ARCHIVE_OUTER_POLY;
    const n = P.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const poly = area < 0 ? [...P].reverse() : [...P];
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv);
      const tu = du / len, tv = dv / len;
      orientedWall(a[0] - tu * 0.3, a[1] - tv * 0.3, b[0] + tu * 0.3, b[1] + tv * 0.3, L.EAVE_TOP, L.PARAPET_TOP, -0.26, FAS, parapetMat, "archive-parapet");
      orientedWall(a[0] - tu * 0.32, a[1] - tv * 0.32, b[0] + tu * 0.32, b[1] + tv * 0.32, L.PARAPET_TOP, L.COPING_TOP, -0.3, FAS + 0.03, copingMat, "archive-coping");
    }
    // flat roof deck inside the parapet, following the footprint polygon, with the skylight opening
    {
      const sk = L.SKYLIGHT_HALF + 0.24;
      const g = uvShape(ARCHIVE_OUTER_POLY, -0.2);
      const hole = new THREE.Path();
      [[acU - sk, acV - sk], [acU + sk, acV - sk], [acU + sk, acV + sk], [acU - sk, acV + sk]].forEach((p, i) =>
        i ? hole.lineTo(-p[0], -p[1]) : hole.moveTo(-p[0], -p[1]),
      );
      hole.closePath();
      void g;
      const shape = new THREE.Shape();
      const P = ARCHIVE_OUTER_POLY;
      const n = P.length;
      let area = 0;
      for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
      const pts: [number, number][] = (area < 0 ? [...P].reverse() : [...P]).map((p) => [p[0], p[1]]);
      const grow = -0.2;
      const lines = pts.map((p, i) => { const q = pts[(i + 1) % n]; const dx = q[0] - p[0], dv = q[1] - p[1]; const l = Math.hypot(dx, dv); return { px: p[0] + (dv / l) * grow, pv: p[1] - (dx / l) * grow, dx, dv }; });
      for (let i = 0; i < n; i++) {
        const l1 = lines[(i + n - 1) % n], l2 = lines[i];
        const det = l1.dx * l2.dv - l1.dv * l2.dx;
        const t = ((l2.px - l1.px) * l2.dv - (l2.pv - l1.pv) * l2.dx) / det;
        pts[i] = [l1.px + l1.dx * t, l1.pv + l1.dv * t];
      }
      pts.forEach((p, i) => (i ? shape.lineTo(-p[0], -p[1]) : shape.moveTo(-p[0], -p[1])));
      shape.closePath();
      shape.holes.push(hole);
      const eg = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
      eg.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(eg, slateRoofMat);
      m.position.y = L.EAVE_TOP + 0.02;
      m.name = "archive-roof-deck";
      group.add(m);
    }
  }
  {
    // Billy t898u: the Archive roof frieze/fascia used to be solid slabs that closed the 0.20 m strip
    // between the Archive roof deck (inset 0.20 m, ends v -2.20) and the portal roof deck (starts
    // v -2.00) over the Archive doorway. Once they became perimeter rings, that strip was open to the
    // sky and the raised 4.64 m ceiling showed from above. Close it with a slate deck filler at the
    // same height as both decks (4.68..4.76), tucked between the side fascia bands.
    addBox(9.6, 13.2, L.EAVE_TOP + 0.02, L.EAVE_TOP + 0.1, -2.21, -1.99, slateRoofMat, "archive-roof-deck-portal-seam");
  }

  // =========================================================================
  // 5. WALKABILITY & EXTERIOR BLOCKING PREDICATES
  // =========================================================================
  const R = 0.34;

  // Expanded footprint polygon tests (inner faces are ARCHIVE_OUTER_POLY offset inward by T).
  const distToPoly = (u: number, v: number, poly: readonly (readonly [number, number])[]) => {
    let best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const du = b[0] - a[0], dv = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv)));
      best = Math.min(best, Math.hypot(u - a[0] - du * t, v - a[1] - dv * t));
    }
    return best;
  };
  const archiveInsideInset = (u: number, v: number, margin: number) =>
    archivePointInPoly(u, v, ARCHIVE_OUTER_POLY) && distToPoly(u, v, ARCHIVE_OUTER_POLY) >= T + margin;
  const archiveNearPoly = (u: number, v: number, poly: readonly (readonly [number, number])[], m: number) => distToPoly(u, v, poly) <= m;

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
    // GKH-365: the west side of the vestibule is now the extended west Archive wall.
    if (u >= L.DOOR_U_LO + R && u <= L.OPEN_U_HI - R && v >= L.PORTAL_V_MIN - R - 0.25 && v <= 0.65) {
      return true;
    }
    if (archiveInsideInset(u, v, R)) {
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
    if (u >= L.OPEN_U_LO - T - M && u <= L.OPEN_U_HI + T + M && v >= L.PORTAL_V_MIN - M && v <= L.PORTAL_V_MAX + M) {
      return true;
    }
    if (archivePointInPoly(u, v, ARCHIVE_OUTER_POLY) || archiveNearPoly(u, v, ARCHIVE_OUTER_POLY, M)) {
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


  // =========================================================================
  // Billy t905u: "the archives needs header and footer trim on the walls. it's tough to see
  // where anything is without it." Header (crown) band under the raised 4.64 m Archive ceiling on
  // every interior Archive wall face, in the same smoked walnut (#4a3424) as the 0.18 m footer
  // baseboards, with a slim bronze shadow bead under it. Footer caps close the bare divider end
  // faces at the 4 full-height side-room openings. Every corner is mitred from exact line
  // intersections; backs are buried 2 mm inside the wall face so no trim face is coplanar with a
  // wall face (no z-fighting).
  // =========================================================================
  {
    const D = 0.022; // projection into the room (matches divider / partition baseboards)
    const E = 0.002; // buried into the wall face
    const CROWN_BOT = 4.506;
    const BEAD_BOT = 4.492;
    const TOP = HA; // 4.64, flush with the Archive ceiling
    type P = [number, number];
    const crown = (poly: P[], name: string) => {
      addPrismUV(poly, CROWN_BOT, TOP, archiveWalnutMat, "archive-header-crown-" + name);
      addPrismUV(poly, BEAD_BOT, CROWN_BOT, bronzeMat, "archive-header-bead-" + name);
    };

    // --- angled SW wall: interior face offset 0.26 from the outer edge (9.4,-22)->(33,-44)
    const AL = Math.hypot(23.6, 22);
    const anx = 22 / AL, anv = 23.6 / AL;
    const angled = (off: number, other: "u" | "v", val: number): P => {
      const p: P = [9.4 + off * anx, -22 + off * anv];
      const d: P = [23.6 / AL, -22 / AL];
      const t = other === "u" ? (val - p[0]) / d[0] : (val - p[1]) / d[1];
      return [p[0] + d[0] * t, p[1] + d[1] * t];
    };
    // E_FACE: visible ivory lining face of the left outer wall, 1 cm proud of its inner face (GKH-351: 58.50).
    const W_FACE = 9.66, S_FACE = -43.74, E_FACE = +(ARCHIVE_PARTITION_WALLS[0].u1 - 0.01).toFixed(4), N_FACE = -2.26;
    // SW corner (west wall / angled wall)
    const swB = angled(0.26 - E, "u", W_FACE - E);
    const swF = angled(0.26 + D, "u", W_FACE + D);
    // S corner (angled wall / south wall)
    const sB = angled(0.26 - E, "v", S_FACE - E);
    const sF = angled(0.26 + D, "v", S_FACE + D);

    // West wall, from the SW mitre to the left doorway cheek face (v = -2.265)
    const CHEEK_L = -2.265;
    // The west ivory lining (u 9.64..9.66) carries on north to the Central Lobby wall, and the
    // west header and baseboard follow that face.
    // GKH-365: one continuous crown and bronze bead from the SW mitre to the lobby corner (v = 0.02),
    // so the old cheek joint at v = -2.265 no longer splits the trim.
    const CROWN_LOBBY_END = 0.02;
    crown([[W_FACE - E, swB[1]], [W_FACE - E, CROWN_LOBBY_END], [W_FACE + D, CROWN_LOBBY_END], [W_FACE + D, swF[1]]], "west");
    // Left doorway: cheek face (south-facing, v = -2.265), slot filler face (u = 9.404), jamb return (v = -2.012)
    const SLOT_F = 9.404, RET = -2.012;
    // GKH-327: removed old vestibule trim: 
    // GKH-327: removed old vestibule trim: 
    // GKH-327: removed old vestibule trim: 
    // Portal vestibule left wall (u = 9.36) from the return mitre to the lobby end (v = 0)
    // GKH-327: removed old vestibule trim: 

    // Angled SW wall between the two mitres
    crown([swB, sB, sF, swF], "angled-sw");
    // South wall
    crown([[sB[0], S_FACE - E], [E_FACE + E, S_FACE - E], [E_FACE - D, S_FACE + D], [sF[0], S_FACE + D]], "south");
    // East wall (south mitre to NE mitre)
    crown([[E_FACE + E, S_FACE - E], [E_FACE + E, N_FACE + E], [E_FACE - D, N_FACE - D], [E_FACE - D, S_FACE + D]], "east");
    // Lobby-side Archive wall (north), from NE mitre to the right reveal cheek (u = 13.191)
    const CHEEK_R = 13.191;
    crown([[E_FACE + E, N_FACE + E], [L.OPEN_U_HI + E, N_FACE + E], [L.OPEN_U_HI + E, N_FACE - D], [E_FACE - D, N_FACE - D]], "lobby-side");
    // Right doorway: cheek face (west-facing, u = 13.191) and jamb return (v = -2.012)
    // GKH-327: removed old vestibule trim: 
    // GKH-327: removed old vestibule trim: 
    // Portal vestibule right wall (u = 12.94)
    // GKH-327: removed old vestibule trim: 

    // --- Footer (baseboard) rebuild of the perimeter, mitred like the header (Billy t906u). The old
    // perimeter baseboards ran the full outer edge length, so they crossed at every corner ("+"
    // overshoots into the walls) and the west one ran past its wall end into the doorway reveal.
    // Same 0.18 m height, 0.02 m projection and smoked walnut as before.
    {
      const FD = 0.02;
      const foot = (poly: P[], name: string) => addPrismUV(poly, 0, 0.18, archiveWalnutMat, "archive-footer-" + name);
      const fswB = angled(0.26 - E, "u", W_FACE - E);
      const fswF = angled(0.26 + FD, "u", W_FACE + FD);
      const fsB = angled(0.26 - E, "v", S_FACE - E);
      const fsF = angled(0.26 + FD, "v", S_FACE + FD);
      // west wall: SW mitre to the left doorway cheek baseboard (v = -2.265)
      // GKH-365: one continuous baseboard from the SW mitre to the Archive face of the doorway casing.
      const FOOT_LOBBY_END = -0.02;
      foot([[W_FACE - E, fswB[1]], [W_FACE - E, FOOT_LOBBY_END], [W_FACE + FD, FOOT_LOBBY_END], [W_FACE + FD, fswF[1]]], "west");
      foot([fswB, fsB, fsF, fswF], "angled-sw");
      foot([[fsB[0], S_FACE - E], [E_FACE + E, S_FACE - E], [E_FACE - FD, S_FACE + FD], [fsF[0], S_FACE + FD]], "south");
      foot([[E_FACE + E, S_FACE - E], [E_FACE + E, N_FACE + E], [E_FACE - FD, N_FACE - FD], [E_FACE - FD, S_FACE + FD]], "east");
      // GKH-296: the B1 binder vitrine stands flush on the entry wall, so the baseboard stops at its sides.
      // The walnut pedestal is inset 0.05 m from the 0.85 m case width. The bronze plinth is only 0.08 m tall
      // while the baseboard is 0.18 m, so ending the notch on the plinth sides (half-width 0.405 m) still left
      // an ivory slot beside the pedestal above the plinth. End the notch on the pedestal sides (0.375 m);
      // the wider plinth covers the buried baseboard ends below 0.08 m.
      foot([[E_FACE + E, N_FACE + E], [15.30 + 0.375, N_FACE + E], [15.30 + 0.375, N_FACE - FD], [E_FACE - FD, N_FACE - FD]], "lobby-side");
      foot([[15.30 - 0.375, N_FACE + E], [L.OPEN_U_HI, N_FACE + E], [L.OPEN_U_HI, N_FACE - FD], [15.30 - 0.375, N_FACE - FD]], "lobby-side-west");
      // left doorway: close the gap between the jamb-return baseboard (ends u 9.36) and the slot
      // filler baseboard (starts u 9.404), along the return baseboard line v -2.03..-2.012.
      // Start at the jamb-return baseboard end (u 9.36), not the portal baseboard's outer face (u 9.38):
      // the portal baseboard is buried inside the slot filler here, which left a 20 mm ivory gap.
    // GKH-327: removed old vestibule trim: 
      // GKH-316: the join above sits on the archive side of the slot's north face (v -2.030..-2.012),
      // inside the slot filler, so from the doorway the portal baseboard and the slot baseboard stay
      // separated by bare ivory. Put the visible connector on the portal side of that face.
    // GKH-327: removed old vestibule trim: 
      // West lining north end (v = -2.00) and the recess between the slot filler and the lining:
      // the lining baseboard stops at the lining's north end, and the cheek baseboard sits behind
      // the cheek, so the recess reads as a broken baseboard. Line the recess and wrap the lining end.
    // GKH-327: removed old vestibule trim: 
      // GKH-365: former baseboard end cap removed; the baseboard now continues to the lobby doorway.
    // GKH-327: removed old vestibule trim: 
      // Close the north mouth of the left reveal recess so the slot baseboard meets the lining end cap.
    // GKH-327: removed old vestibule trim: 
    // GKH-327: removed old vestibule trim: 
      // Right doorway: the portal baseboard ends on the portal face, and the reveal face of the
      // portal wall (u 12.938..12.950) has no baseboard, so the run breaks at the jamb corner
      // before the return / cheek baseboards.
    // GKH-327: removed old vestibule trim: 
      // Archive-facing / portal-facing jamb face u = 12.938 had no baseboard, leaving an ivory gap.
    // GKH-327: removed old vestibule trim: 
      // GKH-316 follow-up: the south cap stopped at u 12.970, leaving a ~20 cm ivory gap to the cheek
      // baseboard (u 13.171) and its south face (v -2.270) sat 10 mm behind the cheek / lobby-side
      // baseboard front (v -2.280): a sawtooth break. Carry it east into the cheek baseboard and
      // south to the same front plane.
    // GKH-327: removed old vestibule trim: 
      // GKH-316 finisher: the reveal pocket u 12.970..13.171, v -2.250..-2.012 between the reveal
      // return baseboard and the cheek baseboard had no baseboard, so the floor showed as a bright
      // terrazzo patch framed by walnut. Fill it flush with the surrounding baseboard tops.
    // GKH-327: removed old vestibule trim: 
    }

    // --- Room divider (u 43.65..43.87): header on both faces; footer + header caps on opening ends.
    const DU0 = 43.65, DU1 = 43.87, BD = 0.022;
    const segs = ARCHIVE_DIVIDER_WALL_SEGMENTS;
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      // ends that butt into the perimeter walls run to the front face of that wall's header line
      const v0 = i === 0 ? S_FACE + D : sg.v0;
      const v1 = i === segs.length - 1 ? N_FACE - D : sg.v1;
      crown([[DU0 - BD, v0], [DU0 + E, v0], [DU0 + E, v1], [DU0 - BD, v1]], "divider-" + i + "-hall");
      crown([[DU1 - E, v0], [DU1 + BD, v0], [DU1 + BD, v1], [DU1 - E, v1]], "divider-" + i + "-room");
      // opening end caps (the divider's end faces at the full-height room openings)
      const caps: { v: number; dir: number }[] = [];
      if (i > 0) caps.push({ v: sg.v0, dir: -1 });
      if (i < segs.length - 1) caps.push({ v: sg.v1, dir: 1 });
      for (const c of caps) {
        const va = c.dir < 0 ? c.v - BD : c.v;
        const vb = c.dir < 0 ? c.v : c.v + BD;
        const u0 = DU0 - BD, u1 = DU1 + BD;
        addBox(u0, u1, 0, 0.18, va, vb, archiveWalnutMat, "archive-footer-cap-divider-" + i);
        crown([[u0, va], [u1, va], [u1, vb], [u0, vb]], "cap-divider-" + i);
      }
    }
    // --- Partitions between side rooms: header on both faces, butted into the divider-room and east headers.
    for (let i = 0; i < ARCHIVE_PARTITION_WALLS.length; i++) {
      const pw = ARCHIVE_PARTITION_WALLS[i];
      const u0 = DU1 + BD, u1 = E_FACE - D;
      crown([[u0, pw.v0 - BD], [u1, pw.v0 - BD], [u1, pw.v0 + E], [u0, pw.v0 + E]], "partition-" + i + "-south");
      crown([[u0, pw.v1 - E], [u1, pw.v1 - E], [u1, pw.v1 + BD], [u0, pw.v1 + BD]], "partition-" + i + "-north");
    }
  }

  applyArchivePalette(group);

  // Mobile proximity streaming: the four Archive side rooms are built only when the visitor
  // approaches them (see mobileRooms.ts). Desktop builds them all here exactly as before.
  const room1Spots: Room1Spot[] = [];
  const room2Spots: Room2Spot[] = [];
  const room3Spots: Room3InteractiveSpot[] = [];
  const room4Spots: Room4Spot[] = [];
  const buildSideRoom = (which: 1 | 2 | 3 | 4): THREE.Object3D | null => {
    if (which === 1) {
      room1Spots.push(...buildArchiveRoom1({ group, toWorld, ef, groupYaw, obstacles, pickables }).spots);
      return group.getObjectByName("archive-room-1-tournament") ?? null;
    }
    if (which === 2) {
      room2Spots.push(...buildArchiveRoom2({ group, toWorld, ef, groupYaw, obstacles, pickables }).spots);
      return group.getObjectByName("archive-room-2") ?? null;
    }
    if (which === 3) {
      // Archive Room 3 ("The Top 100 & Top 15 / Year" — Combined Ranking Archive)
      const room3 = buildArchiveRoom3({ toWorld, addColliderUV });
      group.add(room3.group);
      pickables.push(...room3.pickables);
      room3Spots.push(...room3.spots);
      return room3.group;
    }
    room4Spots.push(...buildArchiveRoom4({ group, toWorld, ef, groupYaw, obstacles, pickables }).spots);
    hideArchiveRoom4BackingWalls(group);
    return group.getObjectByName("archive-room-4-gallery") ?? null;
  };
  if (!IS_MOBILE_TIER) {
    buildSideRoom(1);
    buildSideRoom(2);
    buildSideRoom(3);
    buildSideRoom(4);
  } else {
    const roomCenters: Record<1 | 2 | 3 | 4, [number, number]> = {
      1: [51.19, -7.36],
      2: [51.19, -17.79],
      3: [51.19, -28.21],
      4: [51.19, -38.64],
    };
    for (const which of [1, 2, 3, 4] as const) {
      const [u, v] = roomCenters[which];
      registerDeferredRoom("archive-room-" + which, toWorld(u, v), () => buildSideRoom(which));
    }
  }
  const { spots: stadiumSpots } = buildArchiveMiniStadium({
    group,
    centerU: MINI_STADIUM_SPEC.centerU,
    centerV: MINI_STADIUM_SPEC.centerV,
    toWorld,
    ef,
    groupYaw,
    obstacles,
    pickables,
  });
  room4Spots.push(...stadiumSpots);

  applyArchiveFloor(group);

  return {
    group,
    update: (dt: number, pos: { x: number; z: number }) => slidingUpdate(dt, pos.x, pos.z),
    obstacles,
    pickables,
    monolithSpots,
    room1Spots,
    room2Spots,
    room3Spots,
    room4Spots,
    walkable,
    blocksExterior,
    spawnWorld: { x: spawnPos.x, z: spawnPos.z, yaw: Math.atan2(-ef.tx, -ef.tz) },
    parkingOrigin,
    footprintPolysWorld: [
      rectWorld(L.LOBBY_U_MIN, L.LOBBY_U_MAX, L.LOBBY_V_BACK, L.LOBBY_V_FRONT),
      rectWorld(L.PORTAL_U_MIN - T, L.PORTAL_U_MAX + T, L.PORTAL_V_MIN, L.PORTAL_V_MAX),
      ARCHIVE_OUTER_POLY.map((p) => toWorld(p[0], p[1])),
    ],
  };
}
