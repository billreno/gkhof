// Walk-in Research Library wing: entered through a dark-bronze glass wall with
// permanently open sliding glass doors on the cove's right wall, extending behind
// it for the full length of the Champions Wall. Houses three interactive stations:
//   1. Shelves of Yearbooks        -> Women's College Goalkeeper Yearbook
//   2. Wall-mounted Int'l Matches screen (left of the shelves) -> International Matches / Records
//   3. Computer Workstations       -> Today's Stars interactive action-shot viewer
import * as THREE from "three";
import { buildCoveFloor } from "./coveFloor";
import { drawStarClip } from "./starClips";
import { mountLibraryChalkboards } from "./libraryChalkboards";
import { mountPre1991Poster3D } from "./pre1991Tournaments";
import { mountMilestonePosters3D } from "./milestonePosters";
import { buildBookcaseCatalog, type BookVolume } from "./bookcaseCatalog";
import { buildLibrarySearchSign } from "./librarySearchSign";
import { INTL_MATCH_NATIONS } from "./intlMatchNations";

type Pt = { x: number; z: number };
type RingLike = { s: number; x: number; z: number; tx: number; tz: number; lx: number; lz: number; left: Pt; right: Pt };
type FrameLike = { s: number; x: number; z: number; tx: number; tz: number; lx: number; lz: number; left: Pt; right: Pt };
type Obstacle = { x: number; z: number; hx: number; hz: number; yaw: number; visitorKeepOut?: boolean };
type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;

const CEILING = 3.68;
const BASE = 0.16;
const RADIUS = 0.32;
const CHAMP_S0 = 27.75;
const JAMB_S = 37.95;

// Warm contemporary museum palette (matches GKHOF hall, walnut, brushed bronze, sandstone).
const WALL_COLOR = 0xdcd0be; // warm sandstone-parchment library plaster
const CEIL_COLOR = 0xf6f1e7; // warm alabaster ceiling
const COFFER_COLOR = 0xfaf7f0;
const REVEAL_COLOR = 0xe5dccb;
const BRONZE = 0x2d241e; // architectural dark bronze / espresso
const BRASS = 0xb89254; // brushed antique brass pulls & accents
const WALNUT = 0x5c3c24; // rich warm walnut joinery
const WALNUT_DARK = 0x3e2718;
const WALNUT_LIGHT = 0x765033;
const STONE_TOP = 0xeae0cf; // honed limestone counter top
const LEATHER = 0x7a482d; // warm cognac leather library chairs
const EXT_WALL = 0xe2d6bf; // unified Option 3 warm honed sandstone
const EXT_DECK = 0xcfc3ae;
const EXT_COPING = 0xe2d6bf;

export interface BookSlot {
  index: number;
  bay: number;
  row: number;
  localX: number;
  localY: number;
  baseZ: number;
  width: number;
  height: number;
  depth: number;
  mesh: THREE.Mesh;
  volume: BookVolume;
  worldPos: THREE.Vector3;
}

export interface BookcaseInfo {
  slots: BookSlot[];
  shelfGroup: THREE.Group;
  centerWorld: THREE.Vector3;
  normalWorld: THREE.Vector3;
  rightWorld: THREE.Vector3;
  totalW: number;
  totalH: number;
  shelfYs: number[];
}

export interface ResearchLibraryResult {
  walkable: (x: number, z: number) => boolean;
  spots: {
    entrance: Pt;
    shelves: Pt;
    cabinets: Pt;
    computers: Pt;
  };
  /** Debug helper: converts library-local (u, v) to world (x, z). */
  toWorld: (u: number, v: number) => Pt;
  /** Library local frame vectors for camera placement / tests. */
  frame: { origin: Pt; ux: number; uz: number; vx: number; vz: number; width: number; depth: number };
  /** Outer face of the back exterior sandstone wall (visible through the curved hall glass windows). */
  exteriorWall: { center: Pt; width: number; height: number; normal: Pt; yaw: number; wallColor: number };
  /** Centre of the set-piece chalkboard pair on the back wall. */
  chalkboardSpot: Pt;
  /** Viewing spot in front of the Pre-1991 Tournaments poster on the right wall. */
  pre1991PosterSpot: Pt;
  /** Standalone Title IX (1972) poster spot on the right wall. */
  titleIxSpot: Pt;
  /** Standalone Dallas Sting poster spot on the right wall. */
  dallasStingSpot: Pt;
  /** High-res chalkboard canvases (for the inspection overlay). */
  chalkboardCanvases: HTMLCanvasElement[];
  /** Interactive bookcase slots, transforms, and metadata for the shelf browser. */
  bookcase: BookcaseInfo;
  /** Ticks live animated Today's Stars clips on the workstation monitors when nearby. */
  update: (tSec: number, camX: number, camZ: number) => void;
}

export interface ResearchLibraryDeps {
  scene: THREE.Scene;
  coveRings: RingLike[];
  frameAt: (s: number) => FrameLike;
  pickables: THREE.Object3D[];
  obstacles: Obstacle[];
  garbage: { maps: Set<THREE.Texture> };
  trackGeo: TrackGeo;
  trackMat: TrackMat;
  applyWallPlaster: <M extends THREE.Material>(mat: M) => M;
  /** Main hallway floor painting continued past the right wall, for the cove floor. */
  hallwayFloorTexture: THREE.Texture;
}

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  garbage: { maps: Set<THREE.Texture> },
  srgb = true,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);
  (tex.userData as { redraw?: () => void }).redraw = () => {
    draw(g, w, h);
    tex.needsUpdate = true;
  };
  return tex;
}

// Wall-screen UI for the Research Library Int'l Matches display (formerly the tabletop screens on the
// filing-cabinet islands). Labels match the Women's Int'l Soccer archive overlay this screen opens.
function makeWallScreenTexture(garbage: { maps: Set<THREE.Texture> }): THREE.CanvasTexture {
  // Idle / pre-interaction screen: quiet warm charcoal-slate with a single centred upright title block.
  const W = 2048;
  const H = 1195; // matches the ~1.66 x 0.97 m display opening
  const tex = makeCanvasTexture(W, H, (g) => {
    g.fillStyle = "#171a1f";
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(201, 166, 107, 0.22)";
    g.lineWidth = 4;
    g.strokeRect(30, 30, W - 60, H - 60);

    const spaced = (text: string, x: number, y: number, spacing: number) => {
      const widths = [...text].map((ch) => g.measureText(ch).width);
      const total = widths.reduce((acc, b) => acc + b, 0) + spacing * (text.length - 1);
      let cx = x - total / 2;
      const prevAlign = g.textAlign;
      g.textAlign = "left";
      [...text].forEach((ch, i) => {
        g.fillText(ch, cx, y);
        cx += widths[i] + spacing;
      });
      g.textAlign = prevAlign;
    };

    g.save();
    g.translate(W / 2, 0);
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    // Billy (t866u): "just have 'International match archives' and click to explore". The board now shows only
    // a large two-line cream Teko title, "INTERNATIONAL" / "MATCH ARCHIVES", the brass rule and the brass
    // "CLICK TO EXPLORE" pill (magnifying glass and arrow kept). The small "RESEARCH LIBRARY" eyebrow, the
    // "WOMEN'S INT'L SOCCER" headline and the "Ratings / Games / Rankings by Date / Teams" subline are gone.
    // The title + rule + button group is centred vertically inside the brass frame (about 188 px of breathing
    // room above the title caps and below the button).
    g.fillStyle = "#f4efe6";
    g.font = '600 290px Teko, sans-serif';
    g.fillText("INTERNATIONAL", 0, 405);
    g.fillText("MATCH ARCHIVES", 0, 685);
    g.strokeStyle = "#c9a66b";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-230, 740);
    g.lineTo(230, 740);
    g.stroke();

    // Brass call-to-action pill button with a magnifying-glass icon, the call to action and an arrow.
    const ink = "#231a12";
    const label = "CLICK TO EXPLORE";
    const labelFont = '700 58px Montserrat, sans-serif';
    const labelSpacing = 6;
    g.font = labelFont;
    const labelW = [...label].reduce((acc, ch) => acc + g.measureText(ch).width, 0) + labelSpacing * (label.length - 1);
    const iconW = 70;
    const gapIcon = 36;
    const gapArrow = 40;
    const arrowW = 58;
    const padX = 84;
    const btnW = iconW + gapIcon + labelW + gapArrow + arrowW + padX * 2;
    const btnH = 160;
    const btnTop = 815;
    const btnBottom = btnTop + btnH;
    const btnMid = (btnTop + btnBottom) / 2;
    g.save();
    g.shadowColor = "rgba(0, 0, 0, 0.35)";
    g.shadowBlur = 18;
    g.shadowOffsetY = 8;
    g.fillStyle = "#c9a66b";
    g.beginPath();
    g.roundRect(-btnW / 2, btnTop, btnW, btnH, btnH / 2);
    g.fill();
    g.restore();
    g.strokeStyle = "#e6cf9f";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(-btnW / 2, btnTop, btnW, btnH, btnH / 2);
    g.stroke();

    let cursor = -btnW / 2 + padX;
    // Magnifying glass: ring plus handle.
    const lensR = 24;
    const lensX = cursor + lensR + 3;
    const lensY = btnMid - 7;
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.beginPath();
    g.arc(lensX, lensY, lensR, 0, Math.PI * 2);
    g.stroke();
    const hx = lensX + lensR * 0.72;
    const hy = lensY + lensR * 0.72;
    g.lineWidth = 11;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + 27, hy + 27);
    g.stroke();
    cursor += iconW + gapIcon;
    g.fillStyle = ink;
    g.font = labelFont;
    spaced(label, cursor + labelW / 2, btnMid + 20, labelSpacing);
    cursor += labelW + gapArrow;
    // Right arrow.
    g.strokeStyle = ink;
    g.lineWidth = 9;
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(cursor, btnMid);
    g.lineTo(cursor + arrowW - 6, btnMid);
    g.moveTo(cursor + arrowW - 30, btnMid - 24);
    g.lineTo(cursor + arrowW - 4, btnMid);
    g.lineTo(cursor + arrowW - 30, btnMid + 24);
    g.stroke();

    g.restore();
  }, garbage);
  if (typeof document !== "undefined" && document.fonts) {
    const redraw = (tex.userData as { redraw?: () => void }).redraw;
    if (redraw) void document.fonts.ready.then(() => redraw());
  }
  return tex;
}

function libraryFloorTexture(garbage: { maps: Set<THREE.Texture> }): THREE.CanvasTexture {
  const tex = makeCanvasTexture(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#b8905c";
      g.fillRect(0, 0, w, h);
      const planks = 8;
      const pw = w / planks;
      const tones = ["#b9915d", "#af8753", "#c09864", "#a9804d", "#b58d58", "#be9662", "#ad8551", "#b8905c"];
      for (let i = 0; i < planks; i++) {
        g.fillStyle = tones[i % tones.length];
        g.fillRect(i * pw, 0, pw, h);
        // Subtle wood grain lines
        g.strokeStyle = "rgba(62, 39, 24, 0.09)";
        g.lineWidth = 1;
        for (let k = 0; k < 10; k++) {
          const x = i * pw + ((k + 0.5) / 10) * pw;
          g.beginPath();
          g.moveTo(x, 0);
          g.bezierCurveTo(x + 2, h * 0.33, x - 2, h * 0.66, x, h);
          g.stroke();
        }
        // Plank seam
        g.strokeStyle = "rgba(52, 34, 20, 0.24)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(i * pw, 0);
        g.lineTo(i * pw, h);
        g.stroke();
        // Cross butt-joint staggered
        const jy = ((i * 157 + 64) % (h - 40)) + 20;
        g.beginPath();
        g.moveTo(i * pw, jy);
        g.lineTo((i + 1) * pw, jy);
        g.stroke();
      }
    },
    garbage,
  );
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function makeSignTexture(
  title: string,
  subtitle: string | null,
  garbage: { maps: Set<THREE.Texture> },
  variant: "entrance" | "plaque" = "entrance",
): THREE.CanvasTexture {
  const W = variant === "entrance" ? 1280 : 960;
  const H = variant === "entrance" ? 260 : 180;
  const tex = makeCanvasTexture(
    W,
    H,
    (g, w, h) => {
      if (variant === "entrance") {
        // Refined warm sandstone architectural sign plate with dark bronze trim & Barlow Condensed type
        g.fillStyle = "#e8dfd0";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "#2d241e";
        g.lineWidth = 6;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.strokeStyle = "#b89254";
        g.lineWidth = 2;
        g.strokeRect(20, 20, w - 40, h - 40);

        g.fillStyle = "#231912";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = '600 108px "Barlow Condensed", Teko, sans-serif';
        const spaced = title.toUpperCase().split("").join(" ");
        g.fillText(spaced, w / 2, subtitle ? h * 0.44 : h * 0.53);

        if (subtitle) {
          g.fillStyle = "#6e5642";
          g.font = '500 30px "Barlow Condensed", sans-serif';
          g.fillText(subtitle.toUpperCase(), w / 2, h * 0.77);
        }
      } else {
        // Brushed dark-bronze / walnut gallery station plaque
        g.fillStyle = "#2b211a";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "#b89254";
        g.lineWidth = 4;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = "#f4ebdc";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = '600 66px "Barlow Condensed", Teko, sans-serif';
        g.fillText(title.toUpperCase(), w / 2, subtitle ? h * 0.42 : h * 0.52);
        if (subtitle) {
          g.fillStyle = "#d1b78a";
          g.font = '500 28px "Barlow Condensed", sans-serif';
          g.fillText(subtitle.toUpperCase(), w / 2, h * 0.76);
        }
      }
    },
    garbage,
  );
  // Repaint once web fonts (Barlow Condensed / Teko) are ready so the lettering is crisp.
  if (typeof document !== "undefined" && document.fonts) {
    const redraw = (tex.userData as { redraw?: () => void }).redraw;
    if (redraw) void document.fonts.ready.then(() => redraw());
  }
  return tex;
}

interface AnimatedMonitorScreen {
  tex: THREE.CanvasTexture;
  update: (tSec: number) => void;
}

function makeMonitorScreenTexture(
  featuredIndex: number,
  garbage: { maps: Set<THREE.Texture> },
): AnimatedMonitorScreen {
  const BASE_URL = import.meta.env.BASE_URL;
  const slugs = [
    ["kailen-sheridan", "KAILEN SHERIDAN", "CANADA · NC COURAGE"],
    ["ann-katrin-berger", "ANN-KATRIN BERGER", "GERMANY · GOTHAM FC"],
    ["hannah-hampton", "HANNAH HAMPTON", "ENGLAND · CHELSEA"],
    ["christiane-endler", "CHRISTIANE ENDLER", "CHILE · OLYMPIQUE LYONNAIS"],
    ["cata-coll", "CATA COLL", "SPAIN · FC BARCELONA"],
    ["ayaka-yamashita", "AYAKA YAMASHITA", "JAPAN · MANCHESTER CITY"],
  ];

  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 640;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);

  const loaded: (HTMLImageElement | null)[] = slugs.map(() => null);
  const feat = slugs[featuredIndex % slugs.length];
  const fx = 34, fy = 118, fw = 320, fh = 426;
  const phaseOffset = featuredIndex * 0.95;

  const paintStaticChrome = () => {
    // Warm museum terminal interface
    g.fillStyle = "#f7f1e6";
    g.fillRect(0, 0, 1024, 640);

    // Top bar
    g.fillStyle = "#231912";
    g.fillRect(0, 0, 1024, 86);
    g.fillStyle = "#e07a28";
    g.fillRect(0, 86, 1024, 6);

    g.fillStyle = "#f7f1e6";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.font = '600 44px "Barlow Condensed", Teko, sans-serif';
    g.fillText("TODAY'S STARS", 34, 46);

    g.fillStyle = "#d9c5a5";
    g.textAlign = "right";
    g.font = '500 24px "Barlow Condensed", sans-serif';
    g.fillText("CLICK TO BROWSE ALL 12 KEEPERS", 990, 46);

    // Featured keeper frame border
    g.fillStyle = "#2a1e16";
    g.fillRect(fx - 6, fy - 6, fw + 12, fh + 12);

    // Featured caption bar
    g.fillStyle = "#231912";
    g.fillRect(fx - 6, fy + fh + 14, fw + 12, 54);
    g.fillStyle = "#f7f1e6";
    g.textAlign = "left";
    g.font = '600 26px "Barlow Condensed", Teko, sans-serif';
    g.fillText(feat[1], fx + 10, fy + fh + 32);
    g.fillStyle = "#e8902f";
    g.font = '600 17px "Barlow Condensed", sans-serif';
    g.fillText(feat[2], fx + 10, fy + fh + 54);

    // 3x2 gallery grid on right
    const gx0 = 392, gy0 = 118, cw = 186, ch = 228, gapX = 18, gapY = 20;
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = gx0 + col * (cw + gapX);
      const y = gy0 + row * (ch + gapY);
      const active = i === featuredIndex % slugs.length;
      g.fillStyle = active ? "#e07a28" : "#2a1e16";
      g.fillRect(x - 4, y - 4, cw + 8, ch + 8);
      g.fillStyle = "#efe5d3";
      g.fillRect(x, y, cw, ch);
      const im = loaded[i];
      if (im) g.drawImage(im, x, y, cw, ch - 34);
      g.fillStyle = "#f7f1e6";
      g.fillRect(x, y + ch - 34, cw, 34);
      g.fillStyle = "#231912";
      g.textAlign = "center";
      g.font = '600 20px "Barlow Condensed", Teko, sans-serif';
      g.fillText(slugs[i][1].split(" ").slice(-1)[0], x + cw / 2, y + ch - 16);
    }
  };

  const paintFeatured = (tSec: number) => {
    drawStarClip(g, feat[0], tSec + phaseOffset, fx, fy, fw, fh);
    tex.needsUpdate = true;
  };

  paintStaticChrome();
  paintFeatured(0);
  slugs.forEach(([slug], idx) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => {
      loaded[idx] = im;
      paintStaticChrome();
      paintFeatured(0);
    };
    im.src = `${BASE_URL}art/stars/${slug}.webp`;
  });

  return { tex, update: paintFeatured };
}

export function buildResearchLibrary(deps: ResearchLibraryDeps): ResearchLibraryResult {
  const { scene, coveRings, frameAt, pickables, obstacles, garbage, trackGeo, trackMat, applyWallPlaster } = deps;

  const group = new THREE.Group();
  group.name = "research-library";
  scene.add(group);
  const monitorScreens: AnimatedMonitorScreen[] = [];

  // ---- 1. Coordinate system along the cove's right wall (R0 -> R1) ----
  const R0: Pt = { x: coveRings[1].right.x, z: coveRings[1].right.z };
  const R1: Pt = { x: coveRings[coveRings.length - 1].right.x, z: coveRings[coveRings.length - 1].right.z };

  let ux = R1.x - R0.x;
  let uz = R1.z - R0.z;
  const width = Math.hypot(ux, uz) || 1;
  ux /= width;
  uz /= width;

  // Outward normal pointing from cove into the Research Library (opposite coveRings[1].lx/lz)
  let vx = -uz;
  let vz = ux;
  if (vx * coveRings[1].lx + vz * coveRings[1].lz > 0) {
    vx = -vx;
    vz = -vz;
  }

  const toWorld = (u: number, v: number): Pt => ({
    x: R0.x + ux * u + vx * v,
    z: R0.z + uz * u + vz * v,
  });

  const toLocal = (x: number, z: number): { u: number; v: number } => {
    const dx = x - R0.x;
    const dz = z - R0.z;
    return { u: dx * ux + dz * uz, v: dx * vx + dz * vz };
  };

  // Yaw for a local object whose +X runs along +u and +Z runs along +v
  // Three.js rotation.y: local +X -> (cos y, -sin y), local +Z -> (sin y, cos y)
  const roomYaw = Math.atan2(vx, vz);

  // Helper to place a mesh or group in library-local (u, y, v) coordinates
  const placeLocal = <T extends THREE.Object3D>(obj: T, u: number, y: number, v: number, extraYaw = 0): T => {
    const w = toWorld(u, v);
    obj.position.set(w.x, y, w.z);
    obj.rotation.y = roomYaw + extraYaw;
    group.add(obj);
    return obj;
  };

  group.add(
    buildCoveFloor({
      coveRings,
      toLocal,
      toWorld,
      frameAt,
      floorTexture: deps.hallwayFloorTexture,
      trackGeo,
      trackMat,
    }),
  );

  const addLocalObstacle = (u: number, v: number, hu: number, hv: number, extraYaw = 0, visitorKeepOut = false) => {
    const w = toWorld(u, v);
    obstacles.push({
      x: w.x,
      z: w.z,
      hx: hu,
      hz: hv,
      yaw: roomYaw + extraYaw,
      visitorKeepOut,
    });
  };

  // ---- 2. Sample the Champions-back left wall from jamb (s=37.95) to Champions start (s=27.75) ----
  const leftChainLocal: { u: number; v: number }[] = [{ u: 0, v: 0 }];
  const WALL_THICK = 0.2; // sits cleanly behind Champions Wall with zero z-fighting
  const steps = 22;
  for (let i = 1; i <= steps; i++) {
    const s = JAMB_S + ((CHAMP_S0 - JAMB_S) * i) / steps;
    const f = frameAt(s);
    // Outward from main hall right wall is (-f.lx, -f.lz)
    const wx = f.right.x - f.lx * WALL_THICK;
    const wz = f.right.z - f.lz * WALL_THICK;
    const loc = toLocal(wx, wz);
    leftChainLocal.push(loc);
  }
  const depth = leftChainLocal[leftChainLocal.length - 1].v;
  const uBackLeft = leftChainLocal[leftChainLocal.length - 1].u;

  // Interpolate left-wall u for any v in [0, depth]
  const leftWallU = (v: number): number => {
    if (v <= 0) return 0;
    if (v >= depth) return uBackLeft;
    for (let i = 0; i < leftChainLocal.length - 1; i++) {
      const a = leftChainLocal[i];
      const b = leftChainLocal[i + 1];
      if (v >= a.v && v <= b.v) {
        const t = (v - a.v) / (b.v - a.v || 1);
        return a.u + (b.u - a.u) * t;
      }
    }
    return uBackLeft;
  };

  // ---- 3. Architectural Enclosure: Floor, Ceiling, Walls, Baseboard, Exterior & Roof ----
  const wallMat = trackMat(applyWallPlaster(new THREE.MeshBasicMaterial({ color: WALL_COLOR, side: THREE.DoubleSide })));
  const baseMat = trackMat(new THREE.MeshBasicMaterial({ color: WALNUT_DARK, side: THREE.DoubleSide }));
  const ceilMat = trackMat(new THREE.MeshBasicMaterial({ color: CEIL_COLOR, side: THREE.DoubleSide }));
  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: BRONZE, roughness: 0.42, metalness: 0.45 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: BRASS, roughness: 0.34, metalness: 0.65 }));
  const walnutMat = trackMat(new THREE.MeshStandardMaterial({ color: WALNUT, roughness: 0.52, metalness: 0.06 }));
  const walnutDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: WALNUT_DARK, roughness: 0.55, metalness: 0.06 }));
  const walnutLightMat = trackMat(new THREE.MeshStandardMaterial({ color: WALNUT_LIGHT, roughness: 0.48, metalness: 0.05 }));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: STONE_TOP, roughness: 0.62, metalness: 0.04 }));
  const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: LEATHER, roughness: 0.65, metalness: 0.05 }));

  // Build exact room floor & ceiling polygon via strips between leftChainLocal and u = width
  {
    const floorPos: number[] = [];
    const floorUv: number[] = [];
    const ceilPos: number[] = [];
    const pushFloorTri = (a: { u: number; v: number }, b: { u: number; v: number }, c: { u: number; v: number }) => {
      for (const p of [a, b, c]) {
        const wp = toWorld(p.u, p.v);
        floorPos.push(wp.x, 0.003, wp.z);
        floorUv.push(p.u * 0.25, p.v * 0.25);
      }
      for (const p of [a, c, b]) {
        const wp = toWorld(p.u, p.v);
        ceilPos.push(wp.x, CEILING, wp.z);
      }
    };

    // Slight overlap (-0.06) into cove floor so there is zero floor seam
    const chainWithLip = [{ u: 0, v: -0.06 }, ...leftChainLocal];
    for (let i = 0; i < chainWithLip.length - 1; i++) {
      const aL = chainWithLip[i];
      const bL = chainWithLip[i + 1];
      const aR = { u: width, v: aL.v };
      const bR = { u: width, v: bL.v };
      pushFloorTri(aL, aR, bR);
      pushFloorTri(aL, bR, bL);
    }

    const fGeo = trackGeo(new THREE.BufferGeometry());
    fGeo.setAttribute("position", new THREE.Float32BufferAttribute(floorPos, 3));
    fGeo.setAttribute("uv", new THREE.Float32BufferAttribute(floorUv, 2));
    fGeo.computeVertexNormals();
    const fTex = libraryFloorTexture(garbage);
    const fMesh = new THREE.Mesh(fGeo, trackMat(new THREE.MeshBasicMaterial({ map: fTex, side: THREE.DoubleSide })));
    fMesh.raycast = () => {};
    group.add(fMesh);

    const cGeo = trackGeo(new THREE.BufferGeometry());
    cGeo.setAttribute("position", new THREE.Float32BufferAttribute(ceilPos, 3));
    cGeo.computeVertexNormals();
    const cMesh = new THREE.Mesh(cGeo, ceilMat);
    cMesh.raycast = () => {};
    group.add(cMesh);
  }

  // Subtle recessed contemporary ceiling coffers & flush pinhole downlights (matching hallCeiling.ts)
  {
    const cofferMat = trackMat(new THREE.MeshBasicMaterial({ color: COFFER_COLOR, side: THREE.DoubleSide }));
    const revMat = trackMat(new THREE.MeshBasicMaterial({ color: REVEAL_COLOR, side: THREE.DoubleSide }));
    const pinMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfffaf0, side: THREE.DoubleSide }));
    const rimMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xd9d0c0, side: THREE.DoubleSide }));

    // Two clean longitudinal coffer bays centered in the library
    for (const bayV of [2.6, 6.8]) {
      const bw = 6.2, bd = 3.2;
      const bu = width * 0.45;
      const panel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bw, bd)), cofferMat);
      panel.rotation.order = "YXZ";
      panel.rotation.x = Math.PI / 2;
      placeLocal(panel, bu, CEILING - 0.012, bayV);
      panel.raycast = () => {};

      // Thin surround shadow strips
      for (const side of [-1, 1]) {
        const s1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bw, 0.025)), revMat);
        placeLocal(s1, bu, CEILING - 0.014, bayV + side * (bd / 2));
        s1.raycast = () => {};
      }
    }
    // Flush pinhole downlights grid
    for (const lu of [1.5, 4.2, 6.8]) {
      for (const lv of [1.8, 4.8, 7.8]) {
        const rim = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.068, 18)), rimMat);
        rim.rotation.order = "YXZ";
        rim.rotation.x = Math.PI / 2;
        placeLocal(rim, lu, CEILING - 0.016, lv);
        rim.raycast = () => {};
        const core = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.044, 16)), pinMat);
        core.rotation.order = "YXZ";
        core.rotation.x = Math.PI / 2;
        placeLocal(core, lu, CEILING - 0.018, lv);
        core.raycast = () => {};
      }
    }
  }

  // Helper to build a solid wall strip + baseboard between two local (u, v) points
  const wallPos: number[] = [];
  const basePos: number[] = [];
  const pushWallSeg = (a: { u: number; v: number }, b: { u: number; v: number }) => {
    const wa = toWorld(a.u, a.v);
    const wb = toWorld(b.u, b.v);
    // Baseboard
    basePos.push(
      wa.x, 0, wa.z, wb.x, 0, wb.z, wb.x, BASE, wb.z,
      wa.x, 0, wa.z, wb.x, BASE, wb.z, wa.x, BASE, wa.z,
    );
    // Plaster wall
    wallPos.push(
      wa.x, BASE, wa.z, wb.x, BASE, wb.z, wb.x, CEILING, wb.z,
      wa.x, BASE, wa.z, wb.x, CEILING, wb.z, wa.x, CEILING, wa.z,
    );
  };

  // Left wall (backing Champions Wall)
  for (let i = 0; i < leftChainLocal.length - 1; i++) {
    pushWallSeg(leftChainLocal[i], leftChainLocal[i + 1]);
  }
  // Back wall (v = depth) is a floor-to-ceiling glass curtain wall overlooking the fields (built in section 7b).
  // Right wall (u = width)
  pushWallSeg({ u: width, v: depth }, { u: width, v: 0 });

  {
    const wGeo = trackGeo(new THREE.BufferGeometry());
    wGeo.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
    wGeo.computeVertexNormals();
    const wMesh = new THREE.Mesh(wGeo, wallMat);
    wMesh.raycast = () => {};
    group.add(wMesh);

    const bGeo = trackGeo(new THREE.BufferGeometry());
    bGeo.setAttribute("position", new THREE.Float32BufferAttribute(basePos, 3));
    bGeo.computeVertexNormals();
    const bMesh = new THREE.Mesh(bGeo, baseMat);
    bMesh.raycast = () => {};
    group.add(bMesh);
  }

  // Exterior sandstone shell & flat museum parapet roof (seen from outdoor courtyard / curved glass wall)
  {
    const extMat = trackMat(new THREE.MeshBasicMaterial({ color: EXT_WALL, side: THREE.DoubleSide }));
    const deckMat = trackMat(new THREE.MeshBasicMaterial({ color: EXT_DECK, side: THREE.DoubleSide }));
    const copMat = trackMat(new THREE.MeshBasicMaterial({ color: EXT_COPING, side: THREE.DoubleSide }));

    const eBackW = width - uBackLeft + 0.4;
    // Upper parapet band only above the ceiling plane, leaving y = 0..CEILING completely open for the glass curtain wall
    const eBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(eBackW, 0.56, 0.24)), extMat);
    placeLocal(eBack, (uBackLeft + width) / 2, CEILING + 0.28, depth + 0.14);
    eBack.raycast = () => {};

    const eRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, CEILING + 0.56, depth + 0.4)), extMat);
    placeLocal(eRight, width + 0.14, (CEILING + 0.56) / 2, depth / 2);
    eRight.raycast = () => {};

    // Flat roof deck
    const roofW = width - uBackLeft + 0.5;
    const roofD = depth + 0.5;
    const roofDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roofW, 0.14, roofD)), deckMat);
    placeLocal(roofDeck, (uBackLeft + width) / 2, CEILING + 0.14, depth / 2);
    roofDeck.raycast = () => {};

    // Slim dark-bronze coping along back & right parapet tops
    const copBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(eBackW + 0.08, 0.07, 0.3)), copMat);
    placeLocal(copBack, (uBackLeft + width) / 2, CEILING + 0.59, depth + 0.14);
    copBack.raycast = () => {};

    const copRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.07, depth + 0.48)), copMat);
    placeLocal(copRight, width + 0.14, CEILING + 0.59, depth / 2);
    copRight.raycast = () => {};
  }

  // ---- 4. Glass Wall Entrance with Permanently Open Sliding Glass Doors & "Research Library" Sign ----
  const DOOR_U0 = 2.55;
  const DOOR_U1 = 5.85; // 3.30 m wide permanently open walkthrough!
  const TRANSOM_Y = 2.86;
  const HEADER_H = CEILING - TRANSOM_Y;

  {
    // Upper architectural plaster header beam across the full glass wall width
    const header = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.06, HEADER_H, 0.18)), wallMat);
    placeLocal(header, width / 2, TRANSOM_Y + HEADER_H / 2, 0);
    header.raycast = () => {};

    // Crisp dark-bronze bottom transom rail & ceiling shadow channel
    const transom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.04, 0.075, 0.14)), bronzeMat);
    placeLocal(transom, width / 2, TRANSOM_Y, 0);
    transom.raycast = () => {};

    // Overhead "RESEARCH LIBRARY" architectural sign on the cove-facing plaster header,
    // centred above the open doorway (restores the original door-header sign moved in ce4547c).
    // Dark-bronze backing plate is let 4 mm into the header face (v = -0.09) so its back is buried,
    // not coplanar; the printed sandstone face sits 3 mm proud of the backing. Header spans
    // y = 2.86..3.68, so the 0.60 m plate (y ~2.99..3.59) clears the transom rail and ceiling.
    {
      const signW = 2.85;
      const signH = 0.56;
      const signU = (DOOR_U0 + DOOR_U1) / 2;
      const signY = TRANSOM_Y + HEADER_H * 0.52;
      const signTex = makeSignTexture("Research Library", null, garbage, "entrance");
      const signBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(signW + 0.04, signH + 0.04, 0.03)), bronzeMat);
      signBack.name = "researchLibraryEntranceSignBack";
      placeLocal(signBack, signU, signY, -0.101);
      signBack.raycast = () => {};

      const signFace = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(signW, signH)),
        trackMat(new THREE.MeshBasicMaterial({ map: signTex })),
      );
      signFace.name = "researchLibraryEntranceSign";
      placeLocal(signFace, signU, signY, -0.119, Math.PI);
      signFace.raycast = () => {};
    }


    // Clear low-iron architectural museum glass material
    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf4f2,
        transparent: true,
        opacity: 0.18,
        roughness: 0.06,
        metalness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    const doorGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdfeeec,
        transparent: true,
        opacity: 0.24,
        roughness: 0.05,
        metalness: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    // Fixed sidelight panes: left [0 .. DOOR_U0] and right [DOOR_U1 .. width]
    const buildSidelight = (u0: number, u1: number) => {
      const span = u1 - u0;
      const midU = (u0 + u1) / 2;
      // Glass sheet
      const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(span - 0.06, TRANSOM_Y - 0.08)), glassMat);
      placeLocal(pane, midU, TRANSOM_Y / 2, 0);
      pane.raycast = () => {};

      // Low floor sill
      const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span, 0.06, 0.1)), bronzeMat);
      placeLocal(sill, midU, 0.03, 0);
      sill.raycast = () => {};

      // Vertical end jambs + center mullion
      for (const mu of [u0 + 0.035, midU, u1 - 0.035]) {
        const mull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, TRANSOM_Y, 0.1)), bronzeMat);
        placeLocal(mull, mu, TRANSOM_Y / 2, 0);
        mull.raycast = () => {};
      }
    };
    buildSidelight(0, DOOR_U0);
    buildSidelight(DOOR_U1, width);

    // Overhead dark-bronze sliding door track rail spanning across doorway + open pocket zones
    const trackLen = DOOR_U1 - DOOR_U0 + 3.6;
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(trackLen, 0.055, 0.06)), bronzeMat);
    placeLocal(rail, (DOOR_U0 + DOOR_U1) / 2, TRANSOM_Y - 0.05, 0.09);
    rail.raycast = () => {};

    // Flush subtle floor threshold strip across the open doorway
    // Crisp flush brushed-brass threshold strip: 3 mm thin, top ~1 mm above the cove floor
    // (0.0046) and 2 mm above the library floor, spanning the doorway between the cove floor and
    // the library floor (was a raised 8 mm dark-bronze bar sitting 1 mm above the bare slab).
    const thresh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(DOOR_U1 - DOOR_U0, 0.0012, 0.12)), brassMat);
    placeLocal(thresh, (DOOR_U0 + DOOR_U1) / 2, 0.0054, 0);
    thresh.name = "LibraryBrassThreshold";
    thresh.raycast = () => {};

    // Two permanently open sliding glass door panels slid back over the sidelights
    const panelW = 1.66;
    const panelH = TRANSOM_Y - 0.09;
    const buildOpenSlidingLeaf = (centerU: number, handleSide: 1 | -1) => {
      const leaf = new THREE.Group();
      // Glass pane
      const gp = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(panelW - 0.08, panelH - 0.1)), doorGlassMat);
      gp.position.y = panelH / 2 + 0.02;
      gp.raycast = () => {};
      leaf.add(gp);

      // Slim dark-bronze perimeter stiles & rails
      const topR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(panelW, 0.055, 0.045)), bronzeMat);
      topR.position.y = panelH;
      leaf.add(topR);
      const botR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(panelW, 0.09, 0.045)), bronzeMat);
      botR.position.y = 0.045;
      leaf.add(botR);
      for (const sx of [-1, 1]) {
        const stile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, panelH, 0.045)), bronzeMat);
        stile.position.set(sx * (panelW / 2 - 0.025), panelH / 2, 0);
        leaf.add(stile);
      }

      // Two brushed-brass overhead roller carriages
      for (const rx of [-panelW * 0.34, panelW * 0.34]) {
        const car = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.07, 0.065)), brassMat);
        car.position.set(rx, panelH + 0.03, 0);
        leaf.add(car);
      }

      // Tall brushed-brass tubular vertical pull handle on the leading doorway edge
      const hx = handleSide * (panelW / 2 - 0.11);
      for (const sz of [-0.055, 0.055]) {
        const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.92, 12)), brassMat);
        bar.position.set(hx, 1.24, sz);
        leaf.add(bar);
        for (const sy of [0.88, 1.6]) {
          const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.055, 8)), brassMat);
          stand.rotation.x = Math.PI / 2;
          stand.position.set(hx, sy, sz * 0.5);
          leaf.add(stand);
        }
      }

      leaf.traverse((o) => { o.raycast = () => {}; });
      placeLocal(leaf, centerU, 0, 0.09);
    };
    // Left door slid open to the left of DOOR_U0; right door slid open to the right of DOOR_U1
    buildOpenSlidingLeaf(DOOR_U0 - panelW / 2 + 0.04, 1);
    buildOpenSlidingLeaf(DOOR_U1 + panelW / 2 - 0.04, -1);

    // Collision barriers only on the fixed glass wings (center 3.30 m doorway stays completely open!)
    addLocalObstacle(DOOR_U0 / 2, 0, DOOR_U0 / 2 - 0.06, 0.09, 0, false);
    addLocalObstacle((DOOR_U1 + width) / 2, 0, (width - DOOR_U1) / 2 - 0.06, 0.09, 0, false);
  }

  // ---- 5. STATION 1: Shelves of Yearbooks (Full width of the u = width wall, clear of entrance door & back glass mullion) ----
  const SHELVES_U = width - 0.26;
  const shelfV0 = 0.24; // clean clearance behind the open right sliding glass door leaf & rail
  const shelfV1 = depth - 0.16; // clean architectural corner clearance before the back glass curtain wall post
  // Wall layout along v (v grows toward the back wall; facing the shelves from inside the room, the viewer's
  // LEFT is -v, the entrance side).
  // [margin][wall screen][gap][two bookcase units][gap][Pathway to '91 poster][margin].
  // Billy: condense the shelves into just two vertical units, and put the Pathway to '91 on the right side of
  // the bookshelf. The wall-mounted Int'l Matches screen (left), the two-unit bookcase (centre) and the
  // Pathway to '91 poster (right) form one centred, symmetric composition with matching gaps and margins.
  const SCREEN_W = 1.8; // outer walnut frame width along the wall
  const POSTER_OUTER_W = 2.42 + 0.055 * 2; // Pathway to '91 poster including its walnut frame
  const CASE_W = 4.22; // two vertical units (2 x 2.11 m), wide enough for all 723 volumes at natural thickness
  const caseOuterW = CASE_W + 0.1; // crown is the widest case piece
  const wallSpan = shelfV1 - shelfV0;
  const SIDE_GAP = 0.3; // clear wall between each wall display and the bookcase crown
  const groupW = SCREEN_W + SIDE_GAP + caseOuterW + SIDE_GAP + POSTER_OUTER_W;
  const groupV0 = shelfV0 + Math.max(0.15, (wallSpan - groupW) / 2);
  const SCREEN_V = groupV0 + SCREEN_W / 2;
  const SHELVES_V = groupV0 + SCREEN_W + SIDE_GAP + caseOuterW / 2;
  const POSTER_V_SHELF_WALL = groupV0 + SCREEN_W + SIDE_GAP + caseOuterW + SIDE_GAP + POSTER_OUTER_W / 2;
  let bookcaseInfo!: BookcaseInfo;
  {
    const shelfGroup = new THREE.Group();
    // Billy: drop one vertical bookcase unit - four units instead of five, same unit width, centred on the wall.
    // Billy (later): drop one shelf as well -> three vertical units, same unit width. The freed wall on the
    // entrance side (viewer's left when facing the shelves) carries the wall-mounted Int'l Matches screen, so the
    // three units are set toward the back wall with balanced margins (see layout below).
    // Billy (later): condense the shelves into just two vertical units (three full-height posts), same unit width.
    const totalW = CASE_W;
    const totalH = 2.66;
    const shelfD = 0.44;
    const bays = 2;
    const centerBay = Math.floor(bays / 2);
    const bayW = totalW / bays;

    // Back panel
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW, totalH, 0.03)), walnutDarkMat);
    back.position.set(0, totalH / 2, -shelfD / 2 + 0.015);
    shelfGroup.add(back);

    // Base plinth & top cornice
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW + 0.06, 0.14, shelfD + 0.04)), walnutDarkMat);
    plinth.position.set(0, 0.07, 0.01);
    shelfGroup.add(plinth);
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW + 0.1, 0.08, shelfD + 0.08)), walnutMat);
    crown.position.set(0, totalH + 0.04, 0.02);
    shelfGroup.add(crown);

    // Vertical dividers
    for (let i = 0; i <= bays; i++) {
      const x = -totalW / 2 + i * bayW;
      const div = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, totalH, shelfD)), walnutMat);
      div.position.set(x, totalH / 2, 0);
      shelfGroup.add(div);
    }

    // Horizontal shelves + rows of clothbound archival yearbooks with readable embossed spines
    const shelfYs = [0.16, 0.56, 0.96, 1.42, 1.84, 2.26];
    const bookPalette: ReadonlyArray<{ hex: number; css: string; ink: string; accent: string; light: boolean }> = [
      { hex: 0x7c3024, css: "#7c3024", ink: "#f5e6c4", accent: "#cfa866", light: false }, // oxblood burgundy
      { hex: 0x2f4938, css: "#2f4938", ink: "#f4e6c6", accent: "#c8a35f", light: false }, // heritage forest
      { hex: 0x24354c, css: "#24354c", ink: "#f3e5c7", accent: "#c9a461", light: false }, // archival navy
      { hex: 0xdfd1ba, css: "#dfd1ba", ink: "#281c14", accent: "#8c6b39", light: true  }, // warm parchment
      { hex: 0x5e3f28, css: "#5e3f28", ink: "#f5e7c8", accent: "#cfa968", light: false }, // chestnut leather
      { hex: 0x9e6f30, css: "#9e6f30", ink: "#fff6e2", accent: "#f0d7a2", light: false }, // antique ochre
      { hex: 0x423831, css: "#423831", ink: "#f0e2c3", accent: "#c6a15e", light: false }, // espresso cloth
      { hex: 0x6c3b2c, css: "#6c3b2c", ink: "#f6e7c9", accent: "#d1ab6a", light: false }, // mahogany
      { hex: 0x354b54, css: "#354b54", ink: "#f3e5c7", accent: "#c9a461", light: false }, // slate teal
      { hex: 0xcbb899, css: "#cbb899", ink: "#241911", accent: "#7c5c30", light: true  }, // natural linen
    ];
    const bookMats = bookPalette.map((p) => trackMat(new THREE.MeshStandardMaterial({ color: p.hex, roughness: 0.72, metalness: 0.04 })));
    const pageMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf4ecdc }));

    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (const sy of shelfYs) {
      const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW, 0.032, shelfD - 0.02)), walnutLightMat);
      board.position.set(0, sy, 0.01);
      shelfGroup.add(board);
    }

    // Crisp walnut shelf divider / bookend with a satin-brass foot and front edge, seated on the shelf board
    const dividerFootMat = brassMat;
    const addShelfDivider = (x: number, shelfTop: number, h: number) => {
      const dD = shelfD - 0.1;
      const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, h, dD)), walnutDarkMat);
      fin.position.set(x, shelfTop + h / 2, -shelfD / 2 + 0.04 + dD / 2 + 0.03);
      shelfGroup.add(fin);
      const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.012, 0.05)), dividerFootMat);
      foot.position.set(x, shelfTop + 0.006, fin.position.z + dD / 2 - 0.03);
      shelfGroup.add(foot);
      const edge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, h - 0.02, 0.006)), dividerFootMat);
      edge.position.set(x, shelfTop + h / 2, fin.position.z + dD / 2 + 0.002);
      shelfGroup.add(edge);
    };

    function freeSegments(x0: number, x1: number, k: number): [number, number][] {
      const DIV_CLEAR = 0.014; // half divider thickness (incl. brass edge) + gap
      const POST_CLEAR = POST_T / 2 + 0.006;
      const END_CLEAR = 0.012;
      let a = k === 0 ? x0 + END_CLEAR : x0 + DIV_CLEAR;
      const b = k === 3 ? x1 - END_CLEAR : x1 - DIV_CLEAR;
      const segs: [number, number][] = [];
      for (const px of casePostXs) {
        if (px + POST_CLEAR <= a || px - POST_CLEAR >= b) continue;
        if (px - POST_CLEAR > a) segs.push([a, px - POST_CLEAR]);
        a = Math.max(a, px + POST_CLEAR);
      }
      if (b > a) segs.push([a, b]);
      return segs;
    }

    // Equal-width topic sections: the bookcase interior (between the inner faces of the two outer posts)
    // is split into four identical quarter bays, one per topic, left to right:
    // International | College Seasons & Awards | Conferences | School Yearbooks.
    const POST_T = 0.055;
    const innerL = -totalW / 2 + POST_T / 2;
    const innerR = totalW / 2 - POST_T / 2;
    const quarterW = (innerR - innerL) / 4;
    const quarterEdge = (k: number) => innerL + k * quarterW;
    const quarterCentre = (k: number) => innerL + (k + 0.5) * quarterW;
    // Internal full-height case posts (centres) that stand inside the quarter bays.
    const casePostXs = Array.from({ length: bays - 1 }, (_, i) => -totalW / 2 + (i + 1) * bayW);
    // The open-yearbook showcase (a College Yearbook) moves from the centre bay, which now straddles the
    // College/Conferences divider at the interior midpoint, into the College Seasons & Awards quarter.
    const nicheX = (() => {
      const k = 1;
      const segs = freeSegments(quarterEdge(k), quarterEdge(k + 1), k);
      segs.sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
      return (segs[0][0] + segs[0][1]) / 2;
    })();
    // Billy (t687u): "move the open yearbook up a row" -> shelf row 3 (was row 2), same bay.
    const NICHE_ROW = 3;
    const NICHE_HALF = 0.4; // open book + cradle half-width plus breathing room, kept clear of books on its shelf

    // First pass: generate book slot geometry across all 29 bay-shelves (leaving center niche bay=2, row=2 for open showcase)
    type RawSlot = {
      bay: number;
      row: number;
      x: number;
      y: number;
      z: number;
      bw: number;
      bh: number;
      bd: number;
      colorIdx: number;
      hasBand: boolean;
      natBw?: number; // natural slot width before any intermediate fit-scaling (GKH-191)
    };
    const rawSlots: RawSlot[] = [];

    for (let b = 0; b < bays; b++) {
      const bx0 = -totalW / 2 + b * bayW + 0.05;
      const bx1 = bx0 + bayW - 0.1;
      for (let si = 0; si < shelfYs.length; si++) {
        const sy = shelfYs[si] + 0.016;
        const maxH = (si < shelfYs.length - 1 ? shelfYs[si + 1] - shelfYs[si] : totalH - shelfYs[si]) - 0.06;
        if (b === centerBay && si === NICHE_ROW) {
          // Center showcase niche: angled walnut book cradle + open hardcover College Yearbook!
          const cradle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.34)), walnutDarkMat);
          cradle.position.set(nicheX, sy + 0.08, 0.02);
          cradle.rotation.x = 0.28;
          shelfGroup.add(cradle);

          for (const side of [-1, 1]) {
            const pg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.026, 0.3)), pageMat);
            pg.position.set(nicheX + side * 0.125, sy + 0.115, 0.025);
            pg.rotation.x = 0.28;
            pg.rotation.z = -side * 0.06;
            shelfGroup.add(pg);
          }
          const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.008, 0.32)), bookMats[0]);
          rib.position.set(nicheX, sy + 0.128, 0.04);
          rib.rotation.x = 0.28;
          shelfGroup.add(rib);
          continue;
        }
        let cursor = bx0 + 0.02;
        let lastRight: number | null = null;
        while (cursor < bx1 - 0.05) {
          const bw = 0.032 + rand() * 0.028;
          if (cursor + bw > bx1) break;
          const bh = Math.min(maxH, 0.23 + rand() * 0.11);
          const bd = 0.23 + rand() * 0.07;
          const colorIdx = Math.floor(rand() * bookPalette.length);
          const hasBand = rand() > 0.55;
          rawSlots.push({
            bay: b,
            row: si,
            x: cursor + bw / 2,
            y: sy + bh / 2,
            z: -shelfD / 2 + 0.04 + bd / 2 + 0.05,
            bw,
            bh,
            bd,
            colorIdx,
            hasBand,
            natBw: bw,
          });
          lastRight = cursor + bw;
          cursor += bw + 0.002;
        }
      }
    }

    // Group the collection by topic from left to right across the whole bookcase:
    // International (left) -> US college history / awards / general reference (left-center)
    // -> Conferences (own section) -> Schools (far right).
    const orderedSlots = [...rawSlots].sort((a, b) => (a.x - b.x) || (a.row - b.row));

    const rawCatalog = buildBookcaseCatalog(orderedSlots.length);
    const US_SERIES = new Set(["naia", "ncaa-d2", "ncaa-d3"]);
    const topicOf = (v: BookVolume): number => {
      if (v.kind === "school") return 3;
      if (v.kind === "conference") return 2;
      if (v.kind === "tournament" || v.kind === "nation") return 0;
      if (v.kind === "record-series") return v.series && !US_SERIES.has(v.series) && !v.id.startsWith("usports:") ? 0 : 1;
      return 1; // awards + college season archives (US college history)
    };
    const NATION_BW = 0.0245; // slot width of a nation volume (mesh 4 mm slimmer -> ~2.05 cm spine)
    const catalog = rawCatalog
      .map((v, i) => ({ v, i, t: topicOf(v) }))
      .sort((a, b) => (a.t - b.t) || (a.i - b.i))
      .map((e) => e.v);
    const slotTopic = new Map<RawSlot, number>();
    orderedSlots.forEach((s, i) => slotTopic.set(s, topicOf(catalog[i])));
    // GKH-191: natural thickness per volume id (slots and volumes are re-paired by later passes).
    const natBwById = new Map<string, number>();
    orderedSlots.forEach((s, i) => natBwById.set(catalog[i].id, s.bw));

    // Re-lay every shelf so each topic's volumes sit inside its own equal-width quarter bay.
    // International (dense) packs tightly; sparser sections spread their books evenly across the
    // free stretches of their bay (around the full-height case posts) so each quarter reads as filled.
    {
      const bySlotIndex = new Map<RawSlot, number>();
      orderedSlots.forEach((sl, i) => bySlotIndex.set(sl, i));
      for (let si = 0; si < shelfYs.length; si++) {
        for (let k = 0; k < 4; k++) {
          const books = rawSlots
            .filter((sl) => sl.row === si && slotTopic.get(sl) === k)
            .sort((p, q) => (bySlotIndex.get(p)! - bySlotIndex.get(q)!) || p.x - q.x);
          if (!books.length) continue;
          let segs = freeSegments(quarterEdge(k), quarterEdge(k + 1), k);
          if (k === 1 && si === NICHE_ROW) {
            // Keep the open showcase clear on its shelf.
            const cut: [number, number][] = [];
            for (const [a, b] of segs) {
              if (nicheX + NICHE_HALF <= a || nicheX - NICHE_HALF >= b) { cut.push([a, b]); continue; }
              if (nicheX - NICHE_HALF > a) cut.push([a, nicheX - NICHE_HALF]);
              if (nicheX + NICHE_HALF < b) cut.push([nicheX + NICHE_HALF, b]);
            }
            segs = cut;
          }
          const lens = segs.map(([a, b]) => b - a);
          const totalLen = lens.reduce((t, v) => t + v, 0);
          const n = books.length;
          // Share books between the free stretches in proportion to their lengths.
          const counts = lens.map((l) => Math.floor((n * l) / totalLen));
          let rem = n - counts.reduce((t, v) => t + v, 0);
          const frac = lens.map((l, i) => ({ i, f: (n * l) / totalLen - counts[i] })).sort((p, q) => q.f - p.f);
          for (let j = 0; rem > 0; j = (j + 1) % frac.length, rem--) counts[frac[j].i]++;
          // Width scale if a stretch would be over-full at natural thickness.
          let scale = 1;
          let bi = 0;
          segs.forEach(([a, b], si2) => {
            const m = counts[si2];
            const sum = books.slice(bi, bi + m).reduce((t, bk) => t + bk.bw, 0);
            if (m > 0 && sum + 0.002 * (m + 1) > b - a) scale = Math.min(scale, ((b - a) - 0.002 * (m + 1)) / sum);
            bi += m;
          });
          bi = 0;
          segs.forEach(([a, b], si2) => {
            const m = counts[si2];
            const group = books.slice(bi, bi + m);
            bi += m;
            if (!m) return;
            const widths = group.map((bk) => bk.bw * scale);
            const sum = widths.reduce((t, v) => t + v, 0);
            const gap = Math.max(0.002, (b - a - sum) / (m + 1));
            const used = sum + gap * (m + 1);
            let cursor = a + Math.max(0, (b - a - used) / 2) + gap;
            group.forEach((bk, j) => {
              bk.bw = widths[j];
              bk.x = cursor + bk.bw / 2;
              cursor += bk.bw + gap;
              bk.bay = Math.min(bays - 1, Math.max(0, Math.floor((bk.x + totalW / 2) / bayW)));
            });
          });
        }
      }
    }

    // Left International quarter: regroup the international volumes so each league/tournament is one
    // matching bound series. Reading order runs shelf by shelf from the top shelf down, left to right
    // (around the full-height case post); series follow in museum order and, within a series, strictly
    // oldest -> newest. Every volume of a series shares one binding colour, height, depth, thickness
    // and spine banding, with a small breathing gap between different series.
    const seriesKeyOf = (v: BookVolume): string => {
      if (v.kind === "tournament") {
        // The U.S. pro champions archive spans three distinct leagues; each league is its own series.
        if (v.tournamentId === "uscl") {
          const lg = /\b(WUSA|WPS|NWSL)\b/.exec(v.title);
          return lg ? `uscl:${lg[1]}` : "uscl";
        }
        return `tourn:${v.tournamentId}`;
      }
      return v.id.split(":")[0];
    };
    // Warm, understated museum bindings: cloth colour index into bookPalette, height, depth.
    const SERIES_STYLE: Record<string, { pal: number; h: number; d: number }> = {
      "tourn:wwc": { pal: 0, h: 0.305, d: 0.27 }, // oxblood burgundy
      "tourn:oly": { pal: 2, h: 0.29, d: 0.262 }, // archival navy
      "tourn:euro": { pal: 1, h: 0.3, d: 0.268 }, // heritage forest
      "tourn:uwcl": { pal: 6, h: 0.295, d: 0.265 }, // espresso cloth
      "uscl:WUSA": { pal: 4, h: 0.285, d: 0.26 }, // chestnut leather
      "uscl:WPS": { pal: 7, h: 0.285, d: 0.26 }, // mahogany
      "uscl:NWSL": { pal: 5, h: 0.29, d: 0.262 }, // antique ochre
      "tourn:concacaf": { pal: 8, h: 0.29, d: 0.262 }, // slate teal
      "tourn:copa": { pal: 7, h: 0.29, d: 0.262 }, // mahogany
      "tourn:afc": { pal: 1, h: 0.3, d: 0.268 }, // heritage forest
      "tourn:caf": { pal: 2, h: 0.295, d: 0.265 }, // archival navy
      "tourn:ofc": { pal: 5, h: 0.285, d: 0.26 }, // antique ochre
      wsl: { pal: 0, h: 0.29, d: 0.262 }, // oxblood burgundy
      fbl: { pal: 6, h: 0.3, d: 0.268 }, // espresso cloth
      d1f: { pal: 2, h: 0.295, d: 0.265 }, // archival navy
      dam: { pal: 1, h: 0.29, d: 0.262 }, // heritage forest
      jpn: { pal: 4, h: 0.29, d: 0.262 }, // chestnut leather
      alw: { pal: 8, h: 0.285, d: 0.26 }, // slate teal
      ligaf: { pal: 7, h: 0.295, d: 0.265 }, // mahogany
      seriea: { pal: 5, h: 0.3, d: 0.268 }, // antique ochre
      algarve: { pal: 0, h: 0.285, d: 0.26 }, // oxblood burgundy
      shebelieves: { pal: 2, h: 0.285, d: 0.26 }, // archival navy
      fawc: { pal: 1, h: 0.3, d: 0.268 }, // heritage forest
      dfbf: { pal: 6, h: 0.295, d: 0.265 }, // espresso cloth
      cdlr: { pal: 7, h: 0.29, d: 0.262 }, // mahogany
      cdff: { pal: 4, h: 0.285, d: 0.26 }, // chestnut leather
    };
    {
      const leftIdx: number[] = [];
      orderedSlots.forEach((s, i) => {
        if (topicOf(catalog[i]) === 0) leftIdx.push(i);
      });
      if (leftIdx.length > 0) {
        // Series order = order of first appearance (museum order); within a series, chronological.
        const seriesRank = new Map<string, number>();
        for (const i of leftIdx) {
          const k = seriesKeyOf(catalog[i]);
          if (!seriesRank.has(k)) seriesRank.set(k, seriesRank.size);
        }
        const leftVols = leftIdx
          .map((i) => ({ v: catalog[i], i }))
          .sort(
            (a, b) =>
              seriesRank.get(seriesKeyOf(a.v))! - seriesRank.get(seriesKeyOf(b.v))! ||
              (a.v.seasonYear ?? 0) - (b.v.seasonYear ?? 0) ||
              a.i - b.i,
          )
          .map((e) => e.v);

        // Free shelf stretches of the International quarter (clear of end bookend, case post and
        // the quarter divider), in reading order: top shelf first, left stretch then right stretch.
        type Run = { row: number; x0: number; x1: number; shelfTop: number };
        const runs: Run[] = [];
        for (let row = shelfYs.length - 1; row >= 0; row--) {
          for (const [x0, x1] of freeSegments(quarterEdge(0), quarterEdge(1), 0)) {
            runs.push({ row, x0, x1, shelfTop: shelfYs[row] + 0.016 });
          }
        }

        const BW = 0.0195; // uniform series thickness (slot width; mesh is 4 mm slimmer)
        const GAP = 0.0008; // hairline gap between neighbouring volumes of one series
        const SERIES_GAP = 0.01; // breathing gap between two different series on the same stretch
        const placements: { run: Run; left: number }[] = [];
        let vi = 0;
        for (const run of runs) {
          let cursor = run.x0;
          let prevKey: string | null = null;
          while (vi < leftVols.length) {
            const key = seriesKeyOf(leftVols[vi]);
            const lead = prevKey === null ? 0 : prevKey !== key ? SERIES_GAP : GAP;
            if (cursor + lead + BW > run.x1 + 1e-9) break;
            placements.push({ run, left: cursor + lead });
            cursor += lead + BW;
            prevKey = key;
            vi++;
          }
        }
        if (vi === leftVols.length && placements.length === leftIdx.length) {
          const slots = leftIdx.map((i) => orderedSlots[i]);
          placements.forEach((p, j) => {
            const s = slots[j];
            const v = leftVols[j];
            const st = SERIES_STYLE[seriesKeyOf(v)] ?? { pal: 6, h: 0.29, d: 0.262 };
            s.bw = BW;
            natBwById.set(v.id, BW);
            s.bh = st.h;
            s.bd = st.d;
            s.x = p.left + BW / 2;
            s.y = p.run.shelfTop + st.h / 2;
            s.z = -shelfD / 2 + 0.04 + st.d / 2 + 0.05;
            s.bay = Math.min(bays - 1, Math.max(0, Math.floor((s.x + totalW / 2) / bayW)));
            s.row = p.run.row;
            s.colorIdx = st.pal;
            s.hasBand = true;
            catalog[leftIdx[j]] = v;
          });
        } else {
          console.warn("Research Library: international series regrouping skipped (does not fit)", vi, leftVols.length);
        }
      }
    }


    // ---- Research Library shelf balance + College Seasons & Awards series order ----
    // 1) The shelf slots were generated at random 3-6 cm thicknesses, which capped the bookcase at 564
    //    volumes and silently dropped the tail of the catalog (NCAA D-II 2025, NCAA D-III, the later
    //    international league/cup series and U SPORTS). Restore every real catalog volume (never the
    //    "GK Index" filler) by adding the missing slots; placement below decides where they go.
    // 2) College Seasons & Awards quarter: group by series (Awards, NCAA D-I seasons, NCAA D-II,
    //    NCAA D-III, NAIA, U SPORTS), each series oldest -> newest, flowing shelf by shelf from the top,
    //    left to right, exactly like the International quarter. Each series shares one binding.
    // 3) International quarter: same series order as before, now spread over all six shelves.
    // 4) Every quarter on every shelf is packed from the left at a natural library spacing and the
    //    remaining space on the right is filled with plain, unlabeled archival cloth volumes (and a short
    //    horizontal stack when only a slim gap is left), so every shelf reads evenly full with no big
    //    empty gaps on the right.
    {
      // Billy: the College Seasons & Awards quarter keeps only the Awards and NCAA D-I season volumes;
      // the NCAA D-II, NCAA D-III, NAIA and U SPORTS books are removed from the shelves entirely.
      const DROP_COLLEGE = new Set(["ncaa-d2", "ncaa-d3", "naia", "usports"]);
      for (let i = orderedSlots.length - 1; i >= 0; i--) {
        if (!DROP_COLLEGE.has(catalog[i].id.split(":")[0])) continue;
        const s = orderedSlots[i];
        orderedSlots.splice(i, 1);
        catalog.splice(i, 1);
        const ri = rawSlots.indexOf(s);
        if (ri >= 0) rawSlots.splice(ri, 1);
      }

      // GKH-170 fix: the raw slot grid is generated from the bookcase width. The earlier harness ran the
      // library on a stub layout where the case was 5.4 m wide (~485 slots), but the real Research Library
      // wall carries a 9.68 m case, which generates 967 slots. buildBookcaseCatalog(orderedSlots.length)
      // returns the first N volumes of the full catalog, so the wider real case silently pulled in the
      // 482 later international league/cup record series (fbl, d1f, dam, jpn, ... cdff) that were never part
      // of the 485-volume collection. The per-bay counts sum to 485, so all 482 extra volumes were dumped
      // into the LAST bay (bottom shelf, rightmost column), which packed ~300 extra books from that bay
      // straight through the right end of the bookcase and out past the wall. Pin the shelves to the
      // established 485-volume collection regardless of how many slots the grid happens to generate.
      const SHELVED_PREFIXES = new Set(["award", "school", "conf", "season", "tourn", "wsl"]);
      const isShelvedVolume = (v: BookVolume) => SHELVED_PREFIXES.has(v.id.split(":")[0]) && !DROP_COLLEGE.has(v.id.split(":")[0]);
      for (let i = orderedSlots.length - 1; i >= 0; i--) {
        if (isShelvedVolume(catalog[i])) continue;
        const s = orderedSlots[i];
        orderedSlots.splice(i, 1);
        catalog.splice(i, 1);
        const ri = rawSlots.indexOf(s);
        if (ri >= 0) rawSlots.splice(ri, 1);
      }
      {
        const fullReal = buildBookcaseCatalog(100000).filter(isShelvedVolume);
        const present = new Set(catalog.map((v) => v.id));
        for (const v of fullReal) {
          if (present.has(v.id)) continue;
          const s: RawSlot = { ...rawSlots[rawSlots.length - 1] };
          rawSlots.push(s);
          orderedSlots.push(s);
          catalog.push(v);
        }
      }

      // Billy: add a book for every nation in the Int'l Matches archive, shelved in the International section
      // right after the international tournament / league series (alphabetical by nation).
      {
        const present = new Set(catalog.map((v) => v.id));
        for (const nation of INTL_MATCH_NATIONS) {
          const id = "nation:" + nation;
          if (present.has(id)) continue;
          const s: RawSlot = { ...rawSlots[rawSlots.length - 1] };
          s.bw = NATION_BW;
          natBwById.set(id, NATION_BW);
          s.bh = 0.285;
          s.bd = 0.258;
          s.colorIdx = 8; // slate teal binding, distinct from the tournament series
          s.hasBand = true;
          rawSlots.push(s);
          orderedSlots.push(s);
          catalog.push({
            id,
            title: nation,
            spineTitle: nation,
            category: "International Matches · Nations",
            subtitle: "Women's Int'l Soccer match archive · Teams",
            kind: "nation",
            nation,
          });
        }
      }

      const idxByTopic: number[][] = [[], [], [], []];
      orderedSlots.forEach((_, i) => idxByTopic[topicOf(catalog[i])].push(i));

      // College series
      const collegeKeyOf = (v: BookVolume): string => {
        if (v.kind === "award") return "awards";
        if (v.kind === "college-season") return "ncaa-d1";
        if (v.id.startsWith("usports:")) return "usports";
        return v.id.split(":")[0];
      };
      const COLLEGE_ORDER = ["awards", "ncaa-d1"];
      const COLLEGE_STYLE: Record<string, { pal: number; h: number; d: number }> = {
        awards: { pal: 0, h: 0.3, d: 0.268 }, // oxblood leather
        "ncaa-d1": { pal: 2, h: 0.295, d: 0.265 }, // archival navy
        "ncaa-d2": { pal: 1, h: 0.29, d: 0.262 }, // heritage forest
        "ncaa-d3": { pal: 7, h: 0.285, d: 0.26 }, // mahogany
        naia: { pal: 4, h: 0.29, d: 0.262 }, // chestnut leather
        usports: { pal: 8, h: 0.285, d: 0.26 }, // slate teal
      };
      const collegeRank = (v: BookVolume) => {
        const r = COLLEGE_ORDER.indexOf(collegeKeyOf(v));
        return r < 0 ? COLLEGE_ORDER.length : r;
      };
      const collegeIdx = idxByTopic[1]
        .map((i) => ({ i, v: catalog[i] }))
        .sort((a, b) => collegeRank(a.v) - collegeRank(b.v) || (a.v.seasonYear ?? 0) - (b.v.seasonYear ?? 0) || a.i - b.i);

      // International series (museum order = first appearance, then oldest -> newest), as before.
      const intlRank = new Map<string, number>();
      for (const i of idxByTopic[0]) {
        const k = seriesKeyOf(catalog[i]);
        if (!intlRank.has(k)) intlRank.set(k, intlRank.size);
      }
      const intlIdx = idxByTopic[0]
        .map((i) => ({ i, v: catalog[i] }))
        .sort(
          (a, b) =>
            intlRank.get(seriesKeyOf(a.v))! - intlRank.get(seriesKeyOf(b.v))! ||
            (a.v.seasonYear ?? 0) - (b.v.seasonYear ?? 0) ||
            a.i - b.i,
        );

      type QSeg = { row: number; a: number; b: number };
      const quarterSegs = (k: number): QSeg[] => {
        const out: QSeg[] = [];
        for (let row = shelfYs.length - 1; row >= 0; row--) {
          let segs = freeSegments(quarterEdge(k), quarterEdge(k + 1), k);
          if (k === 1 && row === NICHE_ROW) {
            const cut: [number, number][] = [];
            for (const [a, b] of segs) {
              if (nicheX + NICHE_HALF <= a || nicheX - NICHE_HALF >= b) { cut.push([a, b]); continue; }
              if (nicheX - NICHE_HALF > a) cut.push([a, nicheX - NICHE_HALF]);
              if (nicheX + NICHE_HALF < b) cut.push([nicheX + NICHE_HALF, b]);
            }
            segs = cut;
          }
          for (const [a, b] of segs) out.push({ row, a, b });
        }
        return out;
      };
      const rowMaxH = (row: number) => (row < shelfYs.length - 1 ? shelfYs[row + 1] - shelfYs[row] : totalH - shelfYs[row]) - 0.06;

      type QBook = { slot: RawSlot; w: number; series: string | null };
      const placed: { row: number; x: number; w: number }[] = [];

      const GAP = 0.0025; // natural gap between neighbouring volumes
      const SERIES_GAP = 0.009; // breathing gap between two different series
      const END_PAD = 0.003;

      const layoutQuarter = (k: number, books: QBook[]) => {
        const segs = quarterSegs(k);
        const rowsDesc = [5, 4, 3, 2, 1, 0];
        const rowSegs = rowsDesc.map((r) => segs.filter((s) => s.row === r));
        const rowLen = rowSegs.map((ss) => ss.reduce((t, s) => t + (s.b - s.a), 0));
        const totalLen = rowLen.reduce((t, v) => t + v, 0);
        // Split the ordered sequence into six contiguous shelf runs balanced by width.
        const widths = books.map((b) => b.w);
        const totalW = widths.reduce((t, v) => t + v, 0) + GAP * books.length;
        const rowBooks: QBook[][] = rowsDesc.map(() => []);
        let bi = 0;
        let cum = 0;
        for (let ri = 0; ri < rowsDesc.length; ri++) {
          const target = (totalW * rowLen.slice(0, ri + 1).reduce((t, v) => t + v, 0)) / totalLen;
          while (bi < books.length) {
            const next = cum + widths[bi] + GAP;
            if (ri < rowsDesc.length - 1 && next > target + (widths[bi] + GAP) / 2 && rowBooks[ri].length > 0) break;
            rowBooks[ri].push(books[bi]);
            cum = next;
            bi++;
          }
        }
        rowsDesc.forEach((row, ri) => {
          const ss = rowSegs[ri];
          const list = rowBooks[ri];
          // Shrink slightly only if a shelf run would overflow.
          const leads: number[] = list.map((b, j) => (j === 0 ? 0 : b.series !== null && list[j - 1].series !== null && b.series !== list[j - 1].series ? SERIES_GAP : GAP));
          const need = list.reduce((t, b) => t + b.w, 0) + leads.reduce((t, v) => t + v, 0) + GAP * 2;
          const len = rowLen[ri];
          const scale = need > len ? Math.max(0.5, (len - GAP * 2 - leads.reduce((t, v) => t + v, 0)) / Math.max(1e-6, list.reduce((t, b) => t + b.w, 0))) : 1;
          let si = 0;
          let cursor = ss.length ? ss[0].a + END_PAD : 0;
          let lastDepth = 0.25;
          list.forEach((b, j) => {
            const w = b.w * scale;
            let lead = j === 0 ? 0 : leads[j];
            while (si < ss.length && cursor + lead + w > ss[si].b - END_PAD + 1e-9) {
              si++;
              if (si < ss.length) cursor = ss[si].a + END_PAD;
              lead = 0;
            }
            if (si >= ss.length) {
              // (intermediate pass only; the column-by-column re-flow below places every volume)
              return;
            }
            const s = b.slot;
            s.bw = w + 0.004;
            s.x = cursor + lead + w / 2;
            s.row = row;
            s.y = shelfYs[row] + 0.016 + s.bh / 2;
            s.bay = Math.min(bays - 1, Math.max(0, Math.floor((s.x + totalW0 / 2) / bayW)));
            placed.push({ row, x: s.x, w });
            lastDepth = s.bd;
            cursor += lead + w + GAP;
          });
          // (No unlabeled filler volumes: open shelf space is dressed with museum accents after the column re-flow below.)
          void si;
          void cursor;
          void lastDepth;
        });
      };
      const totalW0 = totalW;

      const mk = (i: number, w: number, series: string | null): QBook => ({ slot: orderedSlots[i], w, series });
      // GKH-191: remember each slot's natural thickness (after series/college bindings are assigned, before the
      // intermediate quarter layouts may shrink it) so the final flow can restore legible spines.

      // International: keep its uniform thin series binding; spread across all six shelves.
      {
        const books = intlIdx.map(({ i }) => mk(i, orderedSlots[i].bw - 0.004, seriesKeyOf(catalog[i])));
        layoutQuarter(0, books);
      }
      // College Seasons & Awards: series bindings + uniform series thickness.
      {
        const CBW = 0.042; // mesh width (natural college-volume thickness; unlabeled archival volumes fill the right ends)
        const books = collegeIdx.map(({ i, v }) => mk(i, CBW, collegeKeyOf(v)));
        // Assign sorted volumes to the college slots in slot order so catalog[i] follows the slot.
        const slotsInOrder = idxByTopic[1].slice();
        collegeIdx.forEach((e, j) => {
          catalog[slotsInOrder[j]] = e.v;
          books[j].slot = orderedSlots[slotsInOrder[j]];
          const s = orderedSlots[slotsInOrder[j]];
          const st = COLLEGE_STYLE[collegeKeyOf(e.v)] ?? { pal: 6, h: 0.29, d: 0.262 };
          s.bh = st.h;
          s.bd = st.d;
          s.colorIdx = st.pal;
          s.hasBand = true;
          natBwById.set(e.v.id, CBW + 0.004);
        });
        layoutQuarter(1, books);
      }
      // Conferences and School Yearbooks: keep their existing order, balanced across shelves.
      for (const k of [2, 3]) {
        const books = idxByTopic[k].map((i) => mk(i, orderedSlots[i].bw - 0.004, null));
        layoutQuarter(k, books);
      }
      void placed;
    // ---- GKH: column-by-column library flow + no blank books ----
    // Each compartment between consecutive vertical brown separators (the full-height walnut case posts and
    // the walnut + brass quarter section dividers) is one shelving column. Within each topic section the
    // volumes read left-to-right along a shelf inside one column; when that shelf runs out of width the next
    // volume goes to the left end of the shelf directly below in the SAME column; after the bottom shelf the
    // next volume goes to the top-left shelf of the next column to the right. No run ever continues across a
    // vertical separator on the same shelf. Open space left on a shelf is dressed with small museum accents
    // (never unlabeled filler books).
    {
      type Col = { a: number; b: number; topic: number };
      const cols: Col[] = [];
      {
        const seps: { x: number; half: number }[] = [];
        for (const px of casePostXs) seps.push({ x: px, half: POST_T / 2 + 0.006 });
        // Quarter dividers that coincide with a full-height post (four units: every post sits on a quarter
        // line) are not separate separators; the post itself divides the columns.
        for (let k = 1; k < 4; k++) {
          const qx = quarterEdge(k);
          if (casePostXs.some((px) => Math.abs(px - qx) < POST_T / 2 + 0.014)) continue;
          seps.push({ x: qx, half: 0.014 });
        }
        seps.sort((p, q) => p.x - q.x);
        let a = innerL + 0.012;
        const push = (a0: number, b0: number) => {
          if (b0 - a0 < 0.05) return;
          const mid = (a0 + b0) / 2;
          let topic = 3;
          for (let k = 0; k < 4; k++) if (mid >= quarterEdge(k) && mid < quarterEdge(k + 1)) topic = k;
          cols.push({ a: a0, b: b0, topic });
        };
        for (const sp of seps) {
          push(a, sp.x - sp.half);
          a = sp.x + sp.half;
        }
        push(a, innerR - 0.012);
      }
      const nicheOn = (c: Col, row: number) => row === NICHE_ROW && !(nicheX + NICHE_HALF <= c.a || nicheX - NICHE_HALF >= c.b);
      const shelfTopOf = (row: number) => shelfYs[row] + 0.016;
      const meshW = (s: RawSlot) => s.bw - 0.004;
      const COL_GAP = 0.0025;
      const COL_SERIES_GAP = 0.009;
      const COL_PAD = 0.004;
      type FlowItem = { slot: RawSlot; series: string | null };
      const topicCells: { ci: number; row: number }[][] = [];
      const topicItems: FlowItem[][] = [];
      const flowTopic = (k: number, items: FlowItem[]) => {
        const cells: { ci: number; row: number }[] = [];
        cols.forEach((c, ci) => {
          if (c.topic !== k) return;
          for (let row = shelfYs.length - 1; row >= 0; row--) if (!nicheOn(c, row)) cells.push({ ci, row });
        });
        topicCells[k] = cells;
        topicItems[k] = items;
      };

      const slotSeries = (i: number, k: number): string | null =>
        k === 0 ? seriesKeyOf(catalog[i]) : k === 1 ? collegeKeyOf(catalog[i]) : null;
      for (let k = 0; k < 4; k++) {
        let idx = idxByTopic[k].slice();
        if (k === 0) idx = intlIdx.map((e) => e.i);
        if (k === 1) idx = collegeIdx.map((e) => e.i);
        flowTopic(k, idx.map((i) => ({ slot: orderedSlots[i], series: slotSeries(i, k) })));
      }

      // ---- Shelf accents for open space (no blank books) ----
      const accentRoot = new THREE.Group();
      accentRoot.name = "library-shelf-accents";
      shelfGroup.add(accentRoot);
      const terracottaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb5683f, roughness: 0.78, metalness: 0.02 }));
      const terracottaDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8e4d2e, roughness: 0.8, metalness: 0.02 }));
      const ceramicMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe9e0cf, roughness: 0.42, metalness: 0.02 }));
      const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.95 }));
      const leafMats = [
        trackMat(new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.7 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x557f45, roughness: 0.7 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x6f9455, roughness: 0.7 })),
      ];
      const ballMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8a5632, roughness: 0.55, metalness: 0.04 }));
      const ballSeamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.6 }));
      const gloveMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1ece1, roughness: 0.62 }));
      const glovePalmMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d4a63, roughness: 0.7 }));
      const gloveCuffMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8e2f2a, roughness: 0.66 }));
      const brassAccentMat = brassMat;
      const Z_MID = -shelfD / 2 + 0.04 + 0.13 + 0.05;
      const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
        const m = new THREE.Mesh(trackGeo(geo), mat);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
      };
      type Accent = { name: string; width: number; build: (g: THREE.Group, top: number, maxH: number) => void };
      const potBase = (g: THREE.Group, top: number, mat: THREE.Material, rTop: number, rBot: number, h: number) => {
        add(g, new THREE.CylinderGeometry(rTop, rBot, h, 20), mat, 0, top + h / 2, Z_MID);
        add(g, new THREE.CylinderGeometry(rTop + 0.006, rTop + 0.004, 0.016, 20), mat, 0, top + h - 0.004, Z_MID);
        add(g, new THREE.CylinderGeometry(rTop - 0.004, rTop - 0.004, 0.006, 20), soilMat, 0, top + h - 0.001, Z_MID);
        return h;
      };
      const accents: Accent[] = [
        {
          name: "succulent",
          width: 0.15,
          build: (g, top) => {
            const h = potBase(g, top, terracottaMat, 0.052, 0.04, 0.075);
            for (let ring = 0; ring < 2; ring++) {
              const n = ring === 0 ? 7 : 4;
              const rr = ring === 0 ? 0.034 : 0.016;
              for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + ring * 0.5;
                const leaf = add(g, new THREE.SphereGeometry(0.02, 10, 8), leafMats[(i + ring) % 3], Math.cos(a) * rr, top + h + 0.012 + ring * 0.014, Z_MID + Math.sin(a) * rr);
                leaf.scale.set(1.25, 0.45, 0.7);
                leaf.rotation.y = -a;
                leaf.rotation.z = ring === 0 ? 0.35 * Math.cos(a) : 0;
              }
            }
            add(g, new THREE.SphereGeometry(0.012, 8, 6), leafMats[2], 0, top + h + 0.036, Z_MID);
          },
        },
        {
          name: "vintage-ball",
          width: 0.19,
          build: (g, top) => {
            const R = 0.072;
            const ring = add(g, new THREE.TorusGeometry(0.05, 0.006, 8, 28), brassAccentMat, 0, top + 0.006, Z_MID);
            ring.rotation.x = Math.PI / 2;
            const ball = add(g, new THREE.SphereGeometry(R, 24, 18), ballMat, 0, top + 0.008 + R * 0.96, Z_MID);
            void ball;
            for (let i = 0; i < 3; i++) {
              const seam = add(g, new THREE.TorusGeometry(R + 0.0006, 0.0018, 6, 36), ballSeamMat, 0, top + 0.008 + R * 0.96, Z_MID);
              if (i === 0) seam.rotation.x = Math.PI / 2;
              else if (i === 1) seam.rotation.y = Math.PI / 2;
              else seam.rotation.set(Math.PI / 2, 0, Math.PI / 3);
            }
          },
        },
        {
          name: "trailing-ivy",
          width: 0.17,
          build: (g, top) => {
            const h = potBase(g, top, ceramicMat, 0.05, 0.038, 0.085);
            for (let i = 0; i < 9; i++) {
              const a = (i / 9) * Math.PI * 2;
              const lf = add(g, new THREE.SphereGeometry(0.022, 10, 8), leafMats[i % 3], Math.cos(a) * 0.03, top + h + 0.02 + (i % 2) * 0.012, Z_MID + Math.sin(a) * 0.03);
              lf.scale.set(1.3, 0.4, 0.9);
              lf.rotation.y = -a;
            }
            // Trailing strands down the front-right of the pot, kept above the shelf.
            for (const [sx, n] of [[0.046, 5], [-0.04, 3]] as [number, number][]) {
              for (let j = 0; j < n; j++) {
                const y = top + h - 0.004 - j * 0.017;
                if (y < top + 0.012) break;
                const lf = add(g, new THREE.SphereGeometry(0.013, 8, 6), leafMats[(j + 1) % 3], sx + (j % 2) * 0.008 * Math.sign(sx), y, Z_MID + 0.045);
                lf.scale.set(1.2, 0.45, 0.8);
              }
            }
          },
        },
        {
          name: "trophy-cup",
          width: 0.15,
          build: (g, top) => {
            add(g, new THREE.CylinderGeometry(0.046, 0.05, 0.014, 20), walnutDarkMat, 0, top + 0.007, Z_MID);
            add(g, new THREE.CylinderGeometry(0.036, 0.04, 0.008, 20), brassAccentMat, 0, top + 0.018, Z_MID);
            add(g, new THREE.CylinderGeometry(0.011, 0.016, 0.04, 14), brassAccentMat, 0, top + 0.042, Z_MID);
            add(g, new THREE.SphereGeometry(0.016, 12, 8), brassAccentMat, 0, top + 0.064, Z_MID);
            const cup = add(g, new THREE.CylinderGeometry(0.052, 0.026, 0.075, 22), brassAccentMat, 0, top + 0.108, Z_MID);
            void cup;
            add(g, new THREE.CylinderGeometry(0.047, 0.047, 0.004, 22), walnutDarkMat, 0, top + 0.144, Z_MID);
            for (const sd of [-1, 1]) {
              const hnd = add(g, new THREE.TorusGeometry(0.022, 0.0045, 8, 18), brassAccentMat, sd * 0.052, top + 0.112, Z_MID);
              void hnd;
            }
          },
        },
        {
          name: "folded-gloves",
          width: 0.2,
          build: (g, top) => {
            for (let j = 0; j < 2; j++) {
              const y0 = top + j * 0.026;
              const body = add(g, new THREE.BoxGeometry(0.15, 0.022, 0.11), j === 0 ? gloveMat : glovePalmMat, 0, y0 + 0.012, Z_MID);
              body.rotation.y = j === 0 ? 0.08 : -0.12;
              const cuff = add(g, new THREE.BoxGeometry(0.034, 0.024, 0.112), gloveCuffMat, -0.058, y0 + 0.013, Z_MID);
              cuff.rotation.y = body.rotation.y;
            }
          },
        },
      ];
      // Walnut + brass bookend: holds the end of a partial row upright.
      const bookendW = 0.07;
      const addBookend = (xRight: number, row: number, bookH: number) => {
        const g = new THREE.Group();
        g.name = "library-accent-bookend";
        const top = shelfTopOf(row);
        const h = Math.min(0.2, Math.max(0.14, bookH * 0.6));
        const zc = Z_MID;
        add(g, new THREE.BoxGeometry(0.014, h, 0.2), walnutDarkMat, xRight + 0.009, top + h / 2, zc);
        add(g, new THREE.BoxGeometry(bookendW, 0.01, 0.2), walnutDarkMat, xRight + bookendW / 2 + 0.002, top + 0.005, zc);
        add(g, new THREE.BoxGeometry(0.004, h - 0.03, 0.012), brassAccentMat, xRight + 0.017, top + h / 2, zc + 0.1);
        accentRoot.add(g);
      };


      // ---- GKH-170: even book counts on every shelf bay + one-of-a-kind gap fillers ----
      // Billy: there should be a very similar number of books on each shelf, then fill in the gaps, and no two
      // gap fillers identical. All 485 volumes now flow as ONE continuous collection in catalog reading order
      // (International -> College Seasons & Awards -> Conferences -> School Yearbooks) across the whole wall:
      // left-to-right along a shelf inside one column, then the shelf below in the same column, then the top
      // shelf of the next column to the right (the open showcase bay is skipped). Each of the 47 bays gets 10 or
      // 11 books; the narrow column 6 bays (0.24 m, holding school yearbooks) take 7-9 because 10 of those
      // volumes cannot physically fit there. Books keep their natural thickness and stand packed from the left
      // of the bay; the open space to their right is dressed with gap fillers, every one a unique design.
      type CellPlan = { k: number; ci: number; row: number; items: FlowItem[]; topic: number };
      const plans: CellPlan[] = [];
      // GKH-191: the intermediate passes above shrink volumes when their (now narrower) quarter stretches
      // overflow; the final continuous flow re-places every volume, so restore each book's natural thickness
      // first and keep spines legible.
      orderedSlots.forEach((sl, i) => {
        const v = catalog[i];
        let nb = natBwById.get(v.id);
        // Volumes restored after the series regrouping (later tournament / league series) never received the
        // uniform series binding thickness; give them the same 0.0195 slot width as their series.
        if (nb === undefined || (topicOf(v) === 0 && v.kind !== "nation")) nb = topicOf(v) === 0 && v.kind !== "nation" ? 0.0195 : nb;
        if (nb !== undefined) sl.bw = nb;
      });
      const meshWOf = meshW;
      const BOOK_GAP = 0.0012;
      const EDGE_PAD = 0.003;
      {
        const allCells: { ci: number; row: number }[] = [];
        cols.forEach((c, ci) => {
          for (let row = shelfYs.length - 1; row >= 0; row--) if (!nicheOn(c, row)) allCells.push({ ci, row });
        });
        const allItems: FlowItem[] = [];
        for (let k = 0; k < 4; k++) allItems.push(...topicItems[k]);
        const slotIndex = new Map<RawSlot, number>();
        orderedSlots.forEach((sl, i) => slotIndex.set(sl, i));
        const topicOfSlot = (sl: RawSlot) => topicOf(catalog[slotIndex.get(sl)!]);
        // Even visual fill: share the books out so every bay carries about the same total width of books
        // (proportional to bay width), instead of a fixed book count per bay. Thin international volumes
        // (~1.6 cm) otherwise left their bays looking nearly empty next to bays of ~4 cm college/school volumes.
        const itemW = (it: FlowItem) => meshWOf(it.slot) + BOOK_GAP;
        const totalItemW = allItems.reduce((t, it) => t + itemW(it), 0);
        const cellW = allCells.map((c) => cols[c.ci].b - cols[c.ci].a);
        const totalCellW = cellW.reduce((t, v) => t + v, 0);
        let bi = 0;
        let cumTarget = 0;
        let cumW = 0;
        allCells.forEach((c, j) => {
          const isLast = j === allCells.length - 1;
          cumTarget += (totalItemW * cellW[j]) / totalCellW;
          let take = 0;
          let w = 0;
          if (isLast) {
            take = allItems.length - bi;
          } else {
            while (bi + take < allItems.length) {
              const iw = itemW(allItems[bi + take]);
              // stop before crossing the cumulative target, unless that would leave the bay empty
              if (take > 0 && cumW + w + iw > cumTarget + iw / 2) break;
              w += iw;
              take++;
              // keep at least one book for every later bay
              if (allItems.length - (bi + take) <= allCells.length - 1 - j) break;
            }
          }
          cumW += w;
          const items = allItems.slice(bi, bi + take);
          bi += take;
          plans.push({ k: items.length ? topicOfSlot(items[0].slot) : 0, ci: c.ci, row: c.row, items, topic: items.length ? topicOfSlot(items[0].slot) : 0 });
        });
      }

      // ---- One-of-a-kind gap fillers (each design used at most once) ----
      const sageGlazeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8fa08a, roughness: 0.32, metalness: 0.04 }));
      const eucalyptusMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9fb39a, roughness: 0.75 }));
      const brassBowlMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb89254, roughness: 0.3, metalness: 0.7 }));
      const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7a482d, roughness: 0.5, metalness: 0.03 }));
      const stitchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6 }));
      const jerseyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 0.85 }));
      const goldTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.55, metalness: 0.2 }));
      const sepiaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb08a5e, roughness: 0.8 }));
      const sepiaDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6e5136, roughness: 0.8 }));
      const creamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xefe4cf, roughness: 0.7 }));
      const velvetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4a2230, roughness: 0.95 }));
      const darkStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.6 }));
      const travertineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9c9ad, roughness: 0.7 }));
      const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.42, metalness: 0.6 }));
      const glassClearMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdfe8e6, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.38 }));
      const sandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8b878, roughness: 0.9 }));
      const glowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45a, emissiveIntensity: 0.55, roughness: 0.4 }));
      const linenMats = [
        trackMat(new THREE.MeshStandardMaterial({ color: 0x8c3a2e, roughness: 0.8 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x34495e, roughness: 0.8 })),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xcbb899, roughness: 0.8 })),
      ];
      type Filler = { kind: string; width: number; build: (g: THREE.Group, top: number) => void };
      const fillers: Record<string, Filler> = {
        "terracotta-rosette-succulent": {
          kind: "terracotta-rosette-succulent", width: 0.15,
          build: (g, top) => {
            const h = potBase(g, top, terracottaMat, 0.052, 0.04, 0.075);
            for (let ring = 0; ring < 2; ring++) {
              const n = ring === 0 ? 7 : 4;
              const rr = ring === 0 ? 0.034 : 0.016;
              for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + ring * 0.5;
                const leaf = add(g, new THREE.SphereGeometry(0.02, 10, 8), leafMats[(i + ring) % 3], Math.cos(a) * rr, top + h + 0.012 + ring * 0.014, Z_MID + Math.sin(a) * rr);
                leaf.scale.set(1.25, 0.45, 0.7);
                leaf.rotation.y = -a;
                leaf.rotation.z = ring === 0 ? 0.35 * Math.cos(a) : 0;
              }
            }
            add(g, new THREE.SphereGeometry(0.012, 8, 6), leafMats[2], 0, top + h + 0.036, Z_MID);
          },
        },
        "sage-vase-eucalyptus": {
          kind: "sage-vase-eucalyptus", width: 0.15,
          build: (g, top) => {
            add(g, new THREE.CylinderGeometry(0.03, 0.042, 0.13, 22), sageGlazeMat, 0, top + 0.065, Z_MID);
            add(g, new THREE.SphereGeometry(0.044, 20, 14), sageGlazeMat, 0, top + 0.05, Z_MID).scale.set(1, 0.8, 1);
            add(g, new THREE.CylinderGeometry(0.02, 0.03, 0.035, 18), sageGlazeMat, 0, top + 0.145, Z_MID);
            add(g, new THREE.TorusGeometry(0.021, 0.004, 8, 20), sageGlazeMat, 0, top + 0.162, Z_MID).rotation.x = Math.PI / 2;
            for (let sIdx = 0; sIdx < 3; sIdx++) {
              const lean = (sIdx - 1) * 0.22;
              const stemH = 0.15 - Math.abs(sIdx - 1) * 0.02;
              const stem = add(g, new THREE.CylinderGeometry(0.002, 0.0025, stemH, 6), leafMats[1], Math.sin(lean) * stemH * 0.5, top + 0.16 + Math.cos(lean) * stemH * 0.5, Z_MID + (sIdx - 1) * 0.008);
              stem.rotation.z = -lean;
              for (let j = 0; j < 5; j++) {
                const t = 0.35 + j * 0.15;
                const side = j % 2 === 0 ? 1 : -1;
                const lf = add(g, new THREE.SphereGeometry(0.013, 8, 6), eucalyptusMat, Math.sin(lean) * stemH * t + side * 0.014, top + 0.16 + Math.cos(lean) * stemH * t, Z_MID + (sIdx - 1) * 0.008 + side * 0.004);
                lf.scale.set(1, 1, 0.25);
              }
            }
          },
        },
        "brass-bowl-trailing-ivy": {
          kind: "brass-bowl-trailing-ivy", width: 0.19,
          build: (g, top) => {
            add(g, new THREE.CylinderGeometry(0.075, 0.05, 0.045, 26), brassBowlMat, 0, top + 0.0245, Z_MID);
            add(g, new THREE.TorusGeometry(0.074, 0.004, 8, 28), brassBowlMat, 0, top + 0.046, Z_MID).rotation.x = Math.PI / 2;
            add(g, new THREE.CylinderGeometry(0.068, 0.068, 0.004, 24), soilMat, 0, top + 0.044, Z_MID);
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2;
              const lf = add(g, new THREE.SphereGeometry(0.02, 10, 8), leafMats[i % 3], Math.cos(a) * 0.035, top + 0.058 + (i % 2) * 0.012, Z_MID + Math.sin(a) * 0.03);
              lf.scale.set(1.3, 0.4, 0.9);
              lf.rotation.y = -a;
            }
            for (let j = 0; j < 4; j++) {
              const lf = add(g, new THREE.SphereGeometry(0.013, 8, 6), leafMats[(j + 1) % 3], 0.07 + j * 0.004, top + 0.04 - j * 0.009, Z_MID + 0.05);
              lf.scale.set(1.2, 0.45, 0.8);
            }
          },
        },
        "leather-football-ring-stand": {
          kind: "leather-football-ring-stand", width: 0.19,
          build: (g, top) => {
            add(g, new THREE.CylinderGeometry(0.06, 0.066, 0.014, 26), walnutDarkMat, 0, top + 0.007, Z_MID);
            add(g, new THREE.TorusGeometry(0.046, 0.005, 8, 28), brassAccentMat, 0, top + 0.019, Z_MID).rotation.x = Math.PI / 2;
            const R = 0.066;
            const cy = top + 0.022 + R * 0.92;
            const ball = add(g, new THREE.SphereGeometry(R, 24, 18), leatherMat, 0, cy, Z_MID);
            ball.scale.set(1.32, 0.9, 0.9);
            const lace = add(g, new THREE.BoxGeometry(0.05, 0.004, 0.008), stitchMat, 0, cy + R * 0.9 - 0.002, Z_MID);
            void lace;
            for (let i = 0; i < 5; i++) add(g, new THREE.BoxGeometry(0.003, 0.003, 0.018), stitchMat, -0.02 + i * 0.01, cy + R * 0.9 - 0.001, Z_MID);
          },
        },
        "folded-goalkeeper-jersey": {
          kind: "folded-goalkeeper-jersey", width: 0.2,
          build: (g, top) => {
            add(g, new THREE.BoxGeometry(0.19, 0.006, 0.15), walnutDarkMat, 0, top + 0.003, Z_MID);
            for (let j = 0; j < 3; j++) {
              add(g, new THREE.BoxGeometry(0.17 - j * 0.004, 0.012, 0.13 - j * 0.003), jerseyMat, 0, top + 0.012 + j * 0.012, Z_MID);
            }
            const topY = top + 0.012 + 2 * 0.012;
            add(g, new THREE.BoxGeometry(0.166, 0.003, 0.012), goldTrimMat, 0, topY + 0.0075, Z_MID + 0.056);
            add(g, new THREE.BoxGeometry(0.05, 0.006, 0.03), goldTrimMat, 0, topY + 0.008, Z_MID - 0.045);
            add(g, new THREE.BoxGeometry(0.034, 0.007, 0.02), jerseyMat, 0, topY + 0.0085, Z_MID - 0.045);
            for (const sd of [-1, 1]) add(g, new THREE.BoxGeometry(0.04, 0.01, 0.07), jerseyMat, sd * 0.058, topY + 0.009, Z_MID - 0.02).rotation.y = sd * 0.25;
          },
        },
        "vintage-gloves-brass-block": {
          kind: "vintage-gloves-brass-block", width: 0.17,
          build: (g, top) => {
            add(g, new THREE.BoxGeometry(0.15, 0.03, 0.11), brassAccentMat, 0, top + 0.015, Z_MID);
            add(g, new THREE.BoxGeometry(0.154, 0.004, 0.114), walnutDarkMat, 0, top + 0.002, Z_MID);
            for (const sd of [-1, 1]) {
              const glove = new THREE.Group();
              glove.position.set(sd * 0.034, top + 0.03, Z_MID);
              glove.rotation.z = sd * 0.12;
              g.add(glove);
              add(glove, new THREE.BoxGeometry(0.05, 0.07, 0.018), leatherMat, 0, 0.035, 0.012);
              add(glove, new THREE.BoxGeometry(0.052, 0.024, 0.02), creamMat, 0, 0.004, 0.012);
              for (let f = 0; f < 4; f++) add(glove, new THREE.CapsuleGeometry(0.0055, 0.026, 3, 8), leatherMat, -0.018 + f * 0.012, 0.084, 0.012);
              const thumb = add(glove, new THREE.CapsuleGeometry(0.006, 0.02, 3, 8), leatherMat, -sd * 0.03, 0.045, 0.012);
              thumb.rotation.z = sd * 0.8;
              add(glove, new THREE.BoxGeometry(0.046, 0.064, 0.004), creamMat, 0, 0.036, -0.0);
            }
          },
        },
        "sepia-photo-walnut-frame": {
          kind: "sepia-photo-walnut-frame", width: 0.17,
          build: (g, top) => {
            const frame = new THREE.Group();
            frame.position.set(0, top, Z_MID - 0.01);
            frame.rotation.x = -0.1;
            g.add(frame);
            add(frame, new THREE.BoxGeometry(0.15, 0.115, 0.012), walnutDarkMat, 0, 0.062, 0);
            add(frame, new THREE.BoxGeometry(0.124, 0.09, 0.003), sepiaMat, 0, 0.062, 0.0075);
            add(frame, new THREE.BoxGeometry(0.112, 0.078, 0.002), creamMat, 0, 0.062, 0.0095);
            add(frame, new THREE.SphereGeometry(0.014, 10, 8), sepiaDarkMat, -0.02, 0.07, 0.011).scale.set(1, 1.3, 0.2);
            add(frame, new THREE.BoxGeometry(0.03, 0.03, 0.002), sepiaDarkMat, -0.02, 0.045, 0.011);
            add(frame, new THREE.BoxGeometry(0.034, 0.026, 0.002), sepiaDarkMat, 0.025, 0.05, 0.011);
            const strut = add(g, new THREE.BoxGeometry(0.03, 0.09, 0.006), walnutDarkMat, 0, top + 0.045, Z_MID - 0.045);
            strut.rotation.x = 0.35;
          },
        },
        "brass-desk-globe": {
          kind: "brass-desk-globe", width: 0.16,
          build: (g, top) => {
            add(g, new THREE.CylinderGeometry(0.05, 0.058, 0.014, 24), walnutDarkMat, 0, top + 0.007, Z_MID);
            add(g, new THREE.CylinderGeometry(0.012, 0.02, 0.03, 14), walnutMat, 0, top + 0.029, Z_MID);
            add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.02, 10), brassAccentMat, 0, top + 0.052, Z_MID);
            const meridian = add(g, new THREE.TorusGeometry(0.064, 0.0035, 8, 36, Math.PI * 1.15), brassAccentMat, 0, top + 0.118, Z_MID);
            meridian.rotation.z = -Math.PI * 0.075;
            const globe = add(g, new THREE.SphereGeometry(0.055, 24, 18), sageGlazeMat, 0, top + 0.118, Z_MID);
            globe.rotation.z = 0.4;
            for (const yy of [-0.02, 0.018]) {
              const rr = Math.sqrt(0.055 * 0.055 - yy * yy) + 0.0008;
              add(g, new THREE.TorusGeometry(rr, 0.0012, 6, 32), brassAccentMat, 0, top + 0.118 + yy, Z_MID).rotation.x = Math.PI / 2;
            }
            add(g, new THREE.SphereGeometry(0.005, 8, 6), brassAccentMat, 0.022, top + 0.176, Z_MID);
          },
        },
        "brass-stopwatch-velvet-riser": {
          kind: "brass-stopwatch-velvet-riser", width: 0.13,
          build: (g, top) => {
            add(g, new THREE.BoxGeometry(0.11, 0.022, 0.09), velvetMat, 0, top + 0.011, Z_MID);
            add(g, new THREE.BoxGeometry(0.118, 0.005, 0.098), walnutDarkMat, 0, top + 0.0025, Z_MID);
            const watch = new THREE.Group();
            watch.position.set(0, top + 0.022, Z_MID + 0.005);
            watch.rotation.x = -0.22;
            g.add(watch);
            const body = add(watch, new THREE.CylinderGeometry(0.036, 0.036, 0.012, 28), brassAccentMat, 0, 0.038, 0);
            body.rotation.x = Math.PI / 2;
            const face = add(watch, new THREE.CylinderGeometry(0.029, 0.029, 0.002, 28), creamMat, 0, 0.038, 0.007);
            face.rotation.x = Math.PI / 2;
            const hand = add(watch, new THREE.BoxGeometry(0.002, 0.022, 0.001), darkStoneMat, 0.004, 0.045, 0.0085);
            hand.rotation.z = -0.5;
            add(watch, new THREE.CylinderGeometry(0.005, 0.006, 0.012, 10), brassAccentMat, 0, 0.08, 0);
            add(watch, new THREE.TorusGeometry(0.008, 0.002, 6, 16), brassAccentMat, 0, 0.091, 0);
          },
        },
        "brass-whistle-stone-plinth": {
          kind: "brass-whistle-stone-plinth", width: 0.14,
          build: (g, top) => {
            add(g, new THREE.BoxGeometry(0.12, 0.026, 0.08), darkStoneMat, 0, top + 0.013, Z_MID);
            const barrel = add(g, new THREE.CylinderGeometry(0.017, 0.017, 0.05, 18), brassAccentMat, 0.012, top + 0.043, Z_MID);
            barrel.rotation.z = Math.PI / 2;
            const ball = add(g, new THREE.SphereGeometry(0.021, 16, 12), brassAccentMat, -0.018, top + 0.045, Z_MID);
            void ball;
            add(g, new THREE.BoxGeometry(0.034, 0.012, 0.02), brassAccentMat, 0.045, top + 0.046, Z_MID);
            add(g, new THREE.TorusGeometry(0.009, 0.002, 6, 16), brassAccentMat, -0.043, top + 0.045, Z_MID).rotation.y = Math.PI / 2;
          },
        },
        "atlas-reading-easel": {
          kind: "atlas-reading-easel", width: 0.22,
          build: (g, top) => {
            add(g, new THREE.BoxGeometry(0.21, 0.012, 0.13), walnutDarkMat, 0, top + 0.006, Z_MID + 0.01);
            const back = add(g, new THREE.BoxGeometry(0.2, 0.15, 0.01), walnutMat, 0, top + 0.08, Z_MID - 0.035);
            back.rotation.x = -0.3;
            for (const sd of [-1, 1]) {
              const pg = add(g, new THREE.BoxGeometry(0.09, 0.008, 0.12), creamMat, sd * 0.047, top + 0.075, Z_MID - 0.012);
              pg.rotation.x = -0.3;
              pg.rotation.z = -sd * 0.04;
              const mapPatch = add(g, new THREE.BoxGeometry(0.06, 0.002, 0.07), sd < 0 ? sageGlazeMat : sepiaMat, sd * 0.047, top + 0.081, Z_MID - 0.01);
              mapPatch.rotation.x = -0.3;
            }
            add(g, new THREE.BoxGeometry(0.2, 0.012, 0.014), brassAccentMat, 0, top + 0.02, Z_MID + 0.058);
          },
        },
        "linen-folio-stack-magnifier": {
          kind: "linen-folio-stack-magnifier", width: 0.23,
          build: (g, top) => {
            for (let j = 0; j < 3; j++) {
              const f = add(g, new THREE.BoxGeometry(0.21 - j * 0.008, 0.018, 0.15 - j * 0.006), linenMats[j], (j - 1) * 0.004, top + 0.009 + j * 0.018, Z_MID);
              f.rotation.y = (j - 1) * 0.06;
              add(g, new THREE.BoxGeometry(0.004, 0.018, 0.15 - j * 0.006), creamMat, (j - 1) * 0.004 + 0.1 - j * 0.004, top + 0.009 + j * 0.018, Z_MID);
            }
            const lensY = top + 0.054 + 0.03;
            const lens = add(g, new THREE.TorusGeometry(0.03, 0.0035, 8, 28), brassAccentMat, -0.02, lensY, Z_MID + 0.005);
            lens.rotation.x = Math.PI / 2;
            const glass = add(g, new THREE.CylinderGeometry(0.028, 0.028, 0.002, 24), glassClearMat, -0.02, lensY, Z_MID + 0.005);
            void glass;
            const handle = add(g, new THREE.CylinderGeometry(0.005, 0.006, 0.07, 10), walnutDarkMat, 0.035, lensY, Z_MID + 0.005);
            handle.rotation.z = Math.PI / 2;
          },
        },
        "travertine-amphora": {
          kind: "travertine-amphora", width: 0.14,
          build: (g, top) => {
            add(g, new THREE.CylinderGeometry(0.034, 0.028, 0.012, 20), travertineMat, 0, top + 0.006, Z_MID);
            const body = add(g, new THREE.SphereGeometry(0.05, 22, 16), travertineMat, 0, top + 0.085, Z_MID);
            body.scale.set(1, 1.45, 1);
            add(g, new THREE.CylinderGeometry(0.018, 0.03, 0.06, 18), travertineMat, 0, top + 0.175, Z_MID);
            add(g, new THREE.CylinderGeometry(0.027, 0.02, 0.012, 18), travertineMat, 0, top + 0.21, Z_MID);
            for (const sd of [-1, 1]) {
              const hnd = add(g, new THREE.TorusGeometry(0.022, 0.0045, 8, 18, Math.PI), travertineMat, sd * 0.036, top + 0.16, Z_MID);
              hnd.rotation.z = sd < 0 ? 0 : Math.PI;
              hnd.rotation.y = Math.PI / 2;
            }
          },
        },
        "brass-banker-lantern": {
          kind: "brass-banker-lantern", width: 0.19,
          build: (g, top) => {
            add(g, new THREE.BoxGeometry(0.17, 0.014, 0.1), brassAccentMat, 0, top + 0.007, Z_MID);
            for (const sd of [-1, 1]) add(g, new THREE.CylinderGeometry(0.006, 0.008, 0.12, 12), brassAccentMat, sd * 0.07, top + 0.074, Z_MID);
            add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.15, 8), brassAccentMat, 0, top + 0.1, Z_MID).rotation.z = Math.PI / 2;
            const shade = add(g, new THREE.CylinderGeometry(0.034, 0.04, 0.15, 24, 1, false, 0, Math.PI), jerseyMat, 0, top + 0.125, Z_MID);
            shade.rotation.z = Math.PI / 2;
            shade.rotation.y = Math.PI / 2;
            const under = add(g, new THREE.CylinderGeometry(0.032, 0.038, 0.146, 24, 1, false, 0, Math.PI), glowMat, 0, top + 0.124, Z_MID);
            under.rotation.z = Math.PI / 2;
            under.rotation.y = Math.PI / 2;
            for (const sd of [-1, 1]) add(g, new THREE.SphereGeometry(0.008, 10, 8), brassAccentMat, sd * 0.07, top + 0.138, Z_MID);
          },
        },
        "bronze-glove-hand-bust": {
          kind: "bronze-glove-hand-bust", width: 0.14,
          build: (g, top) => {
            add(g, new THREE.BoxGeometry(0.11, 0.04, 0.09), darkStoneMat, 0, top + 0.02, Z_MID);
            add(g, new THREE.BoxGeometry(0.116, 0.004, 0.096), brassAccentMat, 0, top + 0.042, Z_MID);
            add(g, new THREE.CylinderGeometry(0.026, 0.032, 0.035, 16), bronzeMat, 0, top + 0.061, Z_MID);
            const palm = add(g, new THREE.SphereGeometry(0.04, 18, 14), bronzeMat, 0, top + 0.115, Z_MID);
            palm.scale.set(1, 1.15, 0.55);
            for (let f = 0; f < 4; f++) {
              const fg = add(g, new THREE.CapsuleGeometry(0.008, 0.034 - Math.abs(f - 1.5) * 0.006, 3, 8), bronzeMat, -0.024 + f * 0.016, top + 0.172, Z_MID);
              fg.rotation.x = -0.15;
            }
            const thumb = add(g, new THREE.CapsuleGeometry(0.009, 0.026, 3, 8), bronzeMat, 0.046, top + 0.12, Z_MID + 0.004);
            thumb.rotation.z = -0.7;
          },
        },
        "brass-hourglass": {
          kind: "brass-hourglass", width: 0.12,
          build: (g, top) => {
            add(g, new THREE.CylinderGeometry(0.042, 0.046, 0.01, 24), brassAccentMat, 0, top + 0.005, Z_MID);
            add(g, new THREE.CylinderGeometry(0.042, 0.046, 0.01, 24), brassAccentMat, 0, top + 0.165, Z_MID);
            add(g, new THREE.ConeGeometry(0.034, 0.07, 22), glassClearMat, 0, top + 0.045, Z_MID).rotation.x = Math.PI;
            add(g, new THREE.ConeGeometry(0.034, 0.07, 22), glassClearMat, 0, top + 0.125, Z_MID);
            add(g, new THREE.ConeGeometry(0.026, 0.03, 20), sandMat, 0, top + 0.026, Z_MID);
            add(g, new THREE.ConeGeometry(0.02, 0.04, 20), sandMat, 0, top + 0.14, Z_MID).rotation.x = Math.PI;
            for (let i = 0; i < 3; i++) {
              const a = (i / 3) * Math.PI * 2 + 0.4;
              add(g, new THREE.CylinderGeometry(0.003, 0.003, 0.15, 8), brassAccentMat, Math.cos(a) * 0.04, top + 0.085, Z_MID + Math.sin(a) * 0.04);
            }
          },
        },
      };
      // Curated, staggered spots (column, row; row 5 = top) and the unique design for each.
      const FILLER_SPOTS: { ci: number; row: number; kind: string }[] = [
        { ci: 0, row: 5, kind: "brass-desk-globe" },
        { ci: 0, row: 3, kind: "terracotta-rosette-succulent" },
        { ci: 0, row: 1, kind: "sepia-photo-walnut-frame" },
        { ci: 1, row: 5, kind: "sage-vase-eucalyptus" },
        { ci: 1, row: 3, kind: "folded-goalkeeper-jersey" },
        { ci: 1, row: 0, kind: "brass-hourglass" },
        { ci: 2, row: 3, kind: "brass-whistle-stone-plinth" },
        { ci: 2, row: 1, kind: "brass-stopwatch-velvet-riser" },
        { ci: 2, row: 4, kind: "leather-football-ring-stand" },
        { ci: 2, row: 2, kind: "atlas-reading-easel" },
        { ci: 2, row: 0, kind: "vintage-gloves-brass-block" },
        { ci: 3, row: 5, kind: "travertine-amphora" },
        { ci: 3, row: 4, kind: "linen-folio-stack-magnifier" },
        { ci: 3, row: 2, kind: "brass-banker-lantern" },
        { ci: 3, row: 1, kind: "bronze-glove-hand-bust" },
        { ci: 3, row: 0, kind: "brass-bowl-trailing-ivy" },
      ];

      let accentCount = 0;
      const accentKinds: string[] = [];
      const bayGaps: Record<string, number> = {};
      const FILL_GAP = 0.014;
      // GKH-191: Billy - "i don't want the gaps in the individuals levels to be the exact same from level to
      // level". Every bay used to be packed from the left, so the leftover space sat on the right of every bay
      // on every level and lined up into vertical columns of empty shelf. Now each bay's leftover space is placed
      // deliberately: flush (spread evenly between the books), left of the books, centred between two clusters,
      // or right of the books. The style cycles down each column, offset per column, so no two vertically
      // adjacent bays share a gap position. Gap fillers (each design used once) dress the gaps.
      type GapStyle = "R" | "L" | "C" | "F";
      const STYLE_CYCLE: GapStyle[] = ["R", "L", "C", "F"];
      const styleOf = (ci: number, row: number): GapStyle => STYLE_CYCLE[(5 - row + ci) % 4];
      const fillerOrder = FILLER_SPOTS.map((f) => f.kind);
      const slotIndex = new Map<RawSlot, number>();
      orderedSlots.forEach((sl, i) => slotIndex.set(sl, i));
      const topicOfSlot = (sl: RawSlot) => topicOf(catalog[slotIndex.get(sl)!]);
      let fillerCursor = 0;
      const usedFillers = new Set<string>();
      const bayStyles: Record<string, string> = {};
      const bayGapIntervals: Record<string, [number, number][]> = {};
      const bayFill: Record<string, number> = {};
      const round3 = (v: number) => Math.round(v * 1000) / 1000;
      const placeFiller = (kind: string, x: number, row: number) => {
        const filler = fillers[kind];
        const g = new THREE.Group();
        g.name = "library-gapfill-" + filler.kind;
        g.userData.gapFillKind = filler.kind;
        g.position.x = x;
        filler.build(g, shelfTopOf(row));
        accentRoot.add(g);
        accentKinds.push(filler.kind);
        usedFillers.add(kind);
        accentCount++;
      };
      const nextFiller = (avail: number): string | null => {
        for (let k = 0; k < fillerOrder.length; k++) {
          const kind = fillerOrder[(fillerCursor + k) % fillerOrder.length];
          if (usedFillers.has(kind)) continue;
          if (fillers[kind].width + 2 * FILL_GAP <= avail) {
            fillerCursor = (fillerCursor + k + 1) % fillerOrder.length;
            return kind;
          }
        }
        return null;
      };
      for (const p of plans) {
        const c = cols[p.ci];
        const row = p.row;
        const list = p.items;
        const m = list.length;
        const widths = list.map((it) => meshWOf(it.slot));
        const sumW = widths.reduce((t, w) => t + w, 0);
        const a0 = c.a + EDGE_PAD;
        const b0 = c.b - EDGE_PAD;
        const span = b0 - a0;
        const baseGaps = BOOK_GAP * Math.max(0, m - 1);
        const leftover = Math.max(0, span - sumW - baseGaps);
        let style = styleOf(p.ci, row);
        if (leftover < 0.05 || m < 2) style = "F";
        const key = p.ci + ":" + row;
        bayStyles[key] = style;
        bayFill[key] = Math.round(((sumW + baseGaps) / span) * 1000) / 1000;
        const gapsOut: [number, number][] = [];
        const put = (it: FlowItem, left: number) => {
          const sl = it.slot;
          const w = meshWOf(sl);
          sl.bw = w + 0.004;
          sl.x = left + w / 2;
          sl.row = row;
          sl.y = shelfTopOf(row) + sl.bh / 2;
          sl.bay = Math.min(bays - 1, Math.max(0, Math.floor((sl.x + totalW / 2) / bayW)));
        };
        let accentGap: [number, number] | null = null;
        if (style === "F") {
          const g = m > 1 ? BOOK_GAP + leftover / (m + 1) : 0;
          let cur = m > 1 ? a0 + g : a0 + leftover / 2;
          for (const it of list) {
            put(it, cur);
            cur += meshWOf(it.slot) + g;
          }
        } else if (style === "L") {
          let cur = a0 + leftover;
          for (const it of list) {
            put(it, cur);
            cur += meshWOf(it.slot) + BOOK_GAP;
          }
          gapsOut.push([a0, a0 + leftover]);
          accentGap = [a0, a0 + leftover];
        } else if (style === "R") {
          let cur = a0;
          for (const it of list) {
            put(it, cur);
            cur += meshWOf(it.slot) + BOOK_GAP;
          }
          const runRight = a0 + sumW + baseGaps;
          gapsOut.push([runRight, b0]);
          accentGap = [runRight, b0];
        } else {
          let best = 1;
          let bestScore = Infinity;
          let acc = 0;
          const idxOf = (it: FlowItem) => slotIndex.get(it.slot)!;
          for (let j = 1; j < m; j++) {
            acc += widths[j - 1];
            const balance = Math.abs(acc - sumW / 2) / Math.max(1e-6, sumW);
            const boundary =
              topicOfSlot(list[j].slot) !== topicOfSlot(list[j - 1].slot) ||
              catalog[idxOf(list[j])].id.split(":")[0] !== catalog[idxOf(list[j - 1])].id.split(":")[0];
            const score = balance - (boundary ? 0.08 : 0);
            if (score < bestScore) {
              bestScore = score;
              best = j;
            }
          }
          let cur = a0;
          for (let j = 0; j < best; j++) {
            put(list[j], cur);
            cur += widths[j] + BOOK_GAP;
          }
          const leftEnd = cur - BOOK_GAP;
          const midGap = leftover + BOOK_GAP;
          gapsOut.push([leftEnd, leftEnd + midGap]);
          accentGap = [leftEnd, leftEnd + midGap];
          cur = leftEnd + midGap;
          for (let j = best; j < m; j++) {
            put(list[j], cur);
            cur += widths[j] + BOOK_GAP;
          }
        }
        bayGaps[key] = round3(leftover);
        if (accentGap) {
          const avail = accentGap[1] - accentGap[0];
          const kind = nextFiller(avail);
          if (kind) placeFiller(kind, (accentGap[0] + accentGap[1]) / 2, row);
        }
        bayGapIntervals[key] = gapsOut.map(([g0, g1]) => [round3(g0), round3(g1)] as [number, number]);
      }
      accentRoot.userData.accentCount = accentCount;
      accentRoot.userData.accentKinds = accentKinds;
      accentRoot.userData.bayGaps = bayGaps;
      accentRoot.userData.bayStyles = bayStyles;
      accentRoot.userData.bayGapIntervals = bayGapIntervals;
      accentRoot.userData.bayFill = bayFill;
      accentRoot.userData.bayBookCounts = Object.fromEntries(plans.map((p) => [p.ci + ":" + p.row, p.items.length]));
    }

    }

    // ---- GKH-217: library sides reorganised by shelf (Billy t720u + t723u) ----
    // Left unit (International matches/history + College Seasons & Awards): "the countries on the left side of
    // the book shelf (just for international matches/history) should be all in the bottom three shelves. It
    // looks weird how it's broken up." The continuous flow had carried the nation volumes up the right-hand
    // column of the left unit (Mali-Russia on the top shelf, Rwanda-Tonga on the second) while the early/late
    // nations sat in the left column of the bottom three shelves. Now:
    //   * upper three shelves of the left unit: the international tournament / league series (museum order,
    //     oldest -> newest) followed by the College Seasons & Awards volumes (awards, then seasons
    //     1980 -> 2026), shelf by shelf from the top, left to right;
    //   * bottom three shelves of the left unit: every nation volume, A -> Z, one continuous run across the
    //     whole left unit (both columns), left to right, top to bottom.
    // Right unit: "The library bookshelf should have only conference book on its top shelf. Second shelf (on
    // the right) should then start with universities with A." The ACC and Big Ten conference records had
    // spilled onto the left unit and the column flow split the schools so the top shelf mixed conferences with
    // Miami (OH)... and the second shelf started with the tail-end conferences. Now:
    //   * top shelf of the right unit: all 33 conference records only (catalog order ACC, Big Ten, SEC ...);
    //   * second shelf down to the bottom: all 230 school yearbooks A -> Z, shelf by shelf left to right.
    // Each run is shared out between its shelves in proportion to the free shelf width; within a shelf the
    // volumes are packed from the left at the natural library gap inside each column (never across a divider
    // or post), and a series / topic change gets the small breathing gap.
    {
      type GItem = { slot: RawSlot; vol: BookVolume; w: number; key: string };
      const items: GItem[] = orderedSlots.map((slot, i) => ({
        slot,
        vol: catalog[i],
        w: (natBwById.get(catalog[i].id) ?? slot.bw) - 0.004,
        key: "",
      }));
      const isNation = (it: GItem) => it.vol.kind === "nation";
      const topic = (it: GItem) => topicOf(it.vol);
      const intlSeries = items.filter((it) => topic(it) === 0 && !isNation(it));
      intlSeries.forEach((it) => (it.key = "s:" + seriesKeyOf(it.vol)));
      const intlRankG = new Map<string, number>();
      for (const it of intlSeries) if (!intlRankG.has(seriesKeyOf(it.vol))) intlRankG.set(seriesKeyOf(it.vol), intlRankG.size);
      intlSeries.sort((a, b) => intlRankG.get(seriesKeyOf(a.vol))! - intlRankG.get(seriesKeyOf(b.vol))! || (a.vol.seasonYear ?? 0) - (b.vol.seasonYear ?? 0));
      const college = items.filter((it) => topic(it) === 1);
      const collegeKeyG = (v: BookVolume) => (v.kind === "award" ? "awards" : "ncaa-d1");
      college.forEach((it) => (it.key = "c:" + collegeKeyG(it.vol)));
      college.sort((a, b) => (a.vol.kind === "award" ? 0 : 1) - (b.vol.kind === "award" ? 0 : 1) || (a.vol.seasonYear ?? 0) - (b.vol.seasonYear ?? 0));
      const nations = items.filter(isNation);
      const natOrder = new Map(INTL_MATCH_NATIONS.map((n, j) => [n, j]));
      nations.sort((a, b) => (natOrder.get(a.vol.nation ?? a.vol.title) ?? 0) - (natOrder.get(b.vol.nation ?? b.vol.title) ?? 0));
      nations.forEach((it) => (it.key = "nation"));
      const confs = items.filter((it) => it.vol.kind === "conference");
      confs.forEach((it) => (it.key = "conf"));
      const schools = items.filter((it) => it.vol.kind === "school");
      schools.sort((a, b) => a.vol.title.localeCompare(b.vol.title, "en", { sensitivity: "base" }) || a.vol.title.localeCompare(b.vol.title, "en"));
      schools.forEach((it) => (it.key = "school"));

      const DIV_CLEAR = 0.014;
      const POST_CLEAR_G = POST_T / 2 + 0.006;
      const END_CLEAR = 0.012;
      const q1 = quarterEdge(1);
      const q3 = quarterEdge(3);
      // Columns of the left unit and of the right unit (between posts / quarter dividers).
      const leftCols: [number, number][] = [
        [innerL + END_CLEAR, q1 - DIV_CLEAR],
        [q1 + DIV_CLEAR, -POST_CLEAR_G],
      ];
      const rightCols: [number, number][] = [
        [POST_CLEAR_G, q3 - DIV_CLEAR],
        [q3 + DIV_CLEAR, innerR - END_CLEAR],
      ];
      const nicheL = nicheX - NICHE_HALF;
      const nicheR = nicheX + NICHE_HALF;
      const cutNiche = (cols: [number, number][], row: number): [number, number][] => {
        if (row !== NICHE_ROW) return cols;
        const out: [number, number][] = [];
        for (const [a, b] of cols) {
          if (nicheR <= a || nicheL >= b) { out.push([a, b]); continue; }
          if (nicheL > a) out.push([a, nicheL]);
          if (nicheR < b) out.push([nicheR, b]);
        }
        return out.filter(([a, b]) => b - a > 0.03);
      };
      const GAP = 0.0008;
      const KEY_GAP = 0.004;
      const PAD = 0.002;
      const leadOf = (list: GItem[], j: number) => (j === 0 ? 0 : list[j].key !== list[j - 1].key ? KEY_GAP : GAP);
      const runWidth = (list: GItem[]) => list.reduce((t, it, j) => t + it.w + leadOf(list, j), 0);
      const colLen = (cols: [number, number][]) => cols.reduce((t, [a, b]) => t + (b - a - 2 * PAD), 0);
      const placeRow = (row: number, cols: [number, number][], list: GItem[]) => {
        let ci = 0;
        let cursor = cols.length ? cols[0][0] + PAD : 0;
        list.forEach((it, j) => {
          let lead = leadOf(list, j);
          while (ci < cols.length && cursor + lead + it.w > cols[ci][1] - PAD + 1e-9) {
            ci++;
            if (ci < cols.length) cursor = cols[ci][0] + PAD;
            lead = 0;
          }
          if (ci >= cols.length) {
            // Should not happen (runs are sized to fit); park at the end of the last column rather than overlap.
            ci = cols.length - 1;
            cursor = cols[ci][1] - PAD - it.w;
            lead = 0;
          }
          const sl = it.slot;
          sl.bw = it.w + 0.004;
          sl.x = cursor + lead + it.w / 2;
          sl.row = row;
          sl.y = shelfYs[row] + 0.016 + sl.bh / 2;
          sl.bay = Math.min(bays - 1, Math.max(0, Math.floor((sl.x + totalW / 2) / bayW)));
          cursor += lead + it.w;
        });
      };
      // Split an ordered run into contiguous per-shelf runs: each shelf takes books up to its balanced share
      // of the total width, but never more than physically fits in its columns (a volume never crosses a
      // divider / post, so the tail of a column that is narrower than the next volume stays unused).
      const fitsIn = (list: GItem[], cols: [number, number][]) => {
        let ci = 0;
        let cursor = cols.length ? cols[0][0] + PAD : 0;
        for (let j = 0; j < list.length; j++) {
          let lead = leadOf(list, j);
          while (ci < cols.length && cursor + lead + list[j].w > cols[ci][1] - PAD + 1e-9) {
            ci++;
            if (ci < cols.length) cursor = cols[ci][0] + PAD;
            lead = 0;
          }
          if (ci >= cols.length) return false;
          cursor += lead + list[j].w;
        }
        return true;
      };
      const splitRows = (list: GItem[], colsPerRow: [number, number][][]): GItem[][] => {
        const lens = colsPerRow.map(colLen);
        const total = lens.reduce((t, v) => t + v, 0);
        const out: GItem[][] = lens.map(() => []);
        let bi = 0;
        let cum = 0;
        for (let ri = 0; ri < lens.length; ri++) {
          const target = (runWidth(list) * lens.slice(0, ri + 1).reduce((t, v) => t + v, 0)) / total;
          while (bi < list.length) {
            const add = list[bi].w + GAP;
            if (ri < lens.length - 1 && cum + add > target + add / 2 && out[ri].length > 0) break;
            if (!fitsIn([...out[ri], list[bi]], colsPerRow[ri])) break;
            out[ri].push(list[bi]);
            cum += add;
            bi++;
          }
        }
        // Anything left over: pull books back up the shelves (the first book of a shelf moves to the end of the
        // shelf above whenever that shelf still has room) until the remaining tail fits on the last shelf.
        while (bi < list.length) {
          let moved = false;
          for (let ri = 0; ri < lens.length - 1 && !moved; ri++) {
            if (!out[ri + 1].length) continue;
            const cand = out[ri + 1][0];
            if (fitsIn([...out[ri], cand], colsPerRow[ri])) {
              out[ri].push(cand);
              out[ri + 1].shift();
              moved = true;
            }
          }
          if (fitsIn([...out[out.length - 1], list[bi]], colsPerRow[colsPerRow.length - 1])) {
            out[out.length - 1].push(list[bi++]);
          } else if (!moved) {
            console.warn("GKH-217 shelf overflow", list[bi].vol.id);
            out[out.length - 1].push(list[bi++]);
          }
        }
        return out;
      };
      const layout = (list: GItem[], rows: number[], colsOf: (row: number) => [number, number][]) => {
        const cols = rows.map(colsOf);
        const parts = splitRows(list, cols);
        rows.forEach((row, ri) => placeRow(row, cols[ri], parts[ri]));
      };
      layout([...intlSeries, ...college], [5, 4, 3], (row) => cutNiche(leftCols, row));
      layout(nations, [2, 1, 0], (row) => cutNiche(leftCols, row));
      layout(confs, [5], () => rightCols);
      layout(schools, [4, 3, 2, 1, 0], (row) => cutNiche(rightCols, row));
    }

    // ---- GKH-230: staggered space fillers for the open ends of the left bookcase (Billy t733u) ----
    // "how about some space fillers for the left bookshelf in the library. but i don't want them all in a
    // vertical line." After the GKH-217 reorganisation the left unit's bottom three shelves (nation volumes
    // A-Z) end well short of the centre post, leaving ~0.30 m of open shelf at the right end of each; shelf
    // row 3 has two narrow pockets beside the open-yearbook niche. Warm, unlabeled museum-library objects
    // (no names, dates, titles or logos) dress those gaps. Billy t895u: the fillers now zigzag right / left /
    // right down rows 2, 1, 0 (see the t895u block below).
    {
      const fillRoot = new THREE.Group();
      fillRoot.name = "library-left-shelf-fillers";
      shelfGroup.add(fillRoot);
      const brassFill = trackMat(new THREE.MeshStandardMaterial({ color: BRASS, roughness: 0.34, metalness: 0.65 }));
      const linenFill = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.88 }));
      const linenLidFill = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9cdb3, roughness: 0.88 }));
      const ceramicFill = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.45 }));
      const ceramicDarkFill = trackMat(new THREE.MeshStandardMaterial({ color: 0xb9a98e, roughness: 0.5 }));
      const leatherFill = trackMat(new THREE.MeshStandardMaterial({ color: 0x7a4b2c, roughness: 0.55 }));
      const stitchFill = trackMat(new THREE.MeshStandardMaterial({ color: 0xeadfc6, roughness: 0.7 }));
      const clothFills = [
        trackMat(new THREE.MeshStandardMaterial({ color: 0x8a9a84, roughness: 0.82 })), // muted sage
        trackMat(new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.82 })), // ochre
        trackMat(new THREE.MeshStandardMaterial({ color: 0x4d5b66, roughness: 0.82 })), // slate
      ];
      const pageFill = trackMat(new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.9 }));
      const ZC = 0.005; // depth centre of the shelved volumes
      const addF = (g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
        const m = new THREE.Mesh(trackGeo(geo), mat);
        m.position.set(x, y, z);
        m.raycast = () => {};
        g.add(m);
        return m;
      };
      type LeftFiller = { kind: string; row: number; x: number; build: (g: THREE.Group, top: number) => void };
      const leftFillers: LeftFiller[] = [
        // Row 3, pocket between the last season volume before the niche and the open-yearbook cradle.
        {
          kind: "matte-ceramic-urn", row: 3, x: -0.873,
          build: (g, top) => {
            addF(g, new THREE.CylinderGeometry(0.03, 0.036, 0.012, 24), ceramicDarkFill, 0, top + 0.006, ZC);
            const body = addF(g, new THREE.SphereGeometry(0.046, 24, 16), ceramicFill, 0, top + 0.056, ZC);
            body.scale.set(1, 0.95, 1);
            addF(g, new THREE.CylinderGeometry(0.019, 0.026, 0.04, 20), ceramicFill, 0, top + 0.112, ZC);
            addF(g, new THREE.TorusGeometry(0.02, 0.004, 8, 22), ceramicDarkFill, 0, top + 0.131, ZC).rotation.x = Math.PI / 2;
          },
        },
        // Row 3, pocket between the open-yearbook cradle and the single season volume before the centre post.
        {
          kind: "rolled-archival-tubes", row: 3, x: -0.196,
          build: (g, top) => {
            const R = 0.017;
            const spots: [number, number][] = [[-R * 1.05, R], [R * 1.05, R], [0, R + R * 1.74]];
            for (const [dx, cy] of spots) {
              const tube = addF(g, new THREE.CylinderGeometry(R, R, 0.24, 18), linenFill, dx, top + cy, ZC - 0.01);
              tube.rotation.x = Math.PI / 2;
            }
            // leather strap around the bundle
            // (loop lies in the x-y plane, around the bundle's depth axis; stays above the shelf board)
            const strap = addF(g, new THREE.TorusGeometry(R * 2.0, 0.0035, 8, 28), leatherFill, 0, top + R * 1.72, ZC + 0.05);
            strap.scale.set(1.0, 0.74, 1);
          },
        },
        // Row 2 (nations): warm linen archival storage box with a small blank brass card pull, set toward the
        // centre post at the right of the open end (Billy t895u zigzag: right / left / right down the shelves).
        {
          kind: "linen-archival-box", row: 2, x: -0.120,
          build: (g, top) => {
            addF(g, new THREE.BoxGeometry(0.15, 0.17, 0.27), linenFill, 0, top + 0.085, ZC);
            addF(g, new THREE.BoxGeometry(0.156, 0.026, 0.276), linenLidFill, 0, top + 0.183, ZC);
            addF(g, new THREE.BoxGeometry(0.05, 0.03, 0.004), brassFill, 0, top + 0.125, ZC + 0.136);
            addF(g, new THREE.BoxGeometry(0.034, 0.012, 0.003), linenLidFill, 0, top + 0.125, ZC + 0.139);
          },
        },
        // Row 1 (nations): low stack of three cloth-bound unlabeled volumes, in the pocket opened at the LEFT of
        // the right-column book run (between the walnut/brass column divider and the shifted books).
        {
          kind: "cloth-volume-stack", row: 1, x: -0.881,
          build: (g, top) => {
            const hs = [0.04, 0.034, 0.03];
            const ws = [0.2, 0.19, 0.175];
            let y = top;
            hs.forEach((h, i) => {
              addF(g, new THREE.BoxGeometry(ws[i], h, 0.25 - i * 0.012), clothFills[i], (i - 1) * 0.004, y + h / 2, ZC);
              addF(g, new THREE.BoxGeometry(ws[i] - 0.012, h * 0.55, 0.004), pageFill, (i - 1) * 0.004, y + h / 2, ZC + (0.25 - i * 0.012) / 2 + 0.001);
              y += h;
            });
          },
        },
        // Row 0 (nations): small stitched leather ball resting in a brass display ring, toward the centre post
        // at the right of the open end.
        {
          kind: "brass-ring-leather-ball", row: 0, x: -0.1,
          build: (g, top) => {
            addF(g, new THREE.CylinderGeometry(0.052, 0.056, 0.01, 28), brassFill, 0, top + 0.005, ZC);
            addF(g, new THREE.TorusGeometry(0.04, 0.005, 10, 32), brassFill, 0, top + 0.024, ZC).rotation.x = Math.PI / 2;
            const R = 0.052;
            addF(g, new THREE.SphereGeometry(R, 28, 20), leatherFill, 0, top + 0.024 + Math.sqrt(R * R - 0.04 * 0.04), ZC);
            const cy = top + 0.024 + Math.sqrt(R * R - 0.04 * 0.04);
            for (let k = 0; k < 3; k++) {
              const seam = addF(g, new THREE.TorusGeometry(R + 0.0006, 0.0012, 6, 40), stitchFill, 0, cy, ZC);
              if (k === 0) seam.rotation.x = Math.PI / 2;
              else if (k === 1) seam.rotation.y = Math.PI / 2;
              else seam.rotation.y = Math.PI / 6;
            }
          },
        },
      ];
      for (const f of leftFillers) {
        const g = new THREE.Group();
        g.name = "library-left-filler-" + f.kind;
        g.userData.leftFillerKind = f.kind;
        g.userData.leftFillerRow = f.row;
        g.position.x = f.x;
        f.build(g, shelfYs[f.row] + 0.016);
        fillRoot.add(g);
      }
      fillRoot.userData.fillerCount = leftFillers.length;
    }

    // ---- Billy t895u: "i don't like how the space fillers are directly above each other. they should be
    // zigzagged up the shelves" ----
    // The three left-unit nation shelves (rows 2, 1, 0) all kept their books packed from the left, so every
    // filler sat in the open right end and, being wide relative to that ~0.30 m gap, consecutive fillers
    // overlapped horizontally (box/stack by ~10.5 cm, stack/ball by ~6.7 cm). Now they alternate sides:
    //   row 2 linen archival box -> right, beside the centre post;
    //   row 1 cloth-volume stack -> left: the row 1 right-column nation run slides right until its last book
    //         stops short of the centre post, opening a pocket between the column divider and the books, and
    //         the stack sits centred in that pocket;
    //   row 0 brass-ring leather ball -> right, beside the centre post (unchanged).
    {
      const ROW1_SHIFT = 0.284; // last row-1 book (-0.323) moves to -0.039, 12 mm short of the post face (-0.027)
      let shifted = 0;
      for (const sl of orderedSlots) {
        if (sl.row !== 1 || sl.x < -1.03 || sl.x > -0.03) continue;
        sl.x += ROW1_SHIFT;
        shifted++;
      }
      shelfGroup.userData.row1ShiftedBooks = shifted;
    }

    // Walnut + satin-brass section dividers at the exact quarter points of the interior on every shelf,
    // plus bookends at both ends of every shelf row.
    {
      for (let si = 0; si < shelfYs.length; si++) {
        const shelfTop = shelfYs[si] + 0.016;
        const h = 0.27;
        const rowSlots = rawSlots.filter((sl) => sl.row === si).sort((a, b) => a.x - b.x);
        if (rowSlots.length) {
          const first = rowSlots[0];
          const last = rowSlots[rowSlots.length - 1];
          addShelfDivider(Math.min(first.x - first.bw / 2 - 0.011, innerL + 0.012), shelfTop, h);
          addShelfDivider(Math.max(last.x + last.bw / 2 + 0.011, innerR - 0.012), shelfTop, h);
        }
        for (let k = 1; k < 4; k++) {
          // No shelf divider buried inside a full-height post (four-unit case: posts stand on the quarter lines).
          if (casePostXs.some((px) => Math.abs(px - quarterEdge(k)) < POST_T / 2 + 0.014)) continue;
          addShelfDivider(quarterEdge(k), shelfTop, h);
        }
      }
    }

    // Paint packed Spine Texture Atlases (32 cols x 2 rows = 64 spines per 2048x1024 canvas -> ~10 textures total)
    const ATLAS_COLS = 32;
    const ATLAS_ROWS = 2;
    const PER_ATLAS = ATLAS_COLS * ATLAS_ROWS;
    const CELL_W = 32;
    const CELL_H = 256;
    const atlasMats: THREE.MeshStandardMaterial[] = [];
    const atlasCount = Math.ceil(orderedSlots.length / PER_ATLAS);

    for (let ai = 0; ai < atlasCount; ai++) {
      const startIdx = ai * PER_ATLAS;
      const endIdx = Math.min(orderedSlots.length, startIdx + PER_ATLAS);
      const tex = makeCanvasTexture(
        ATLAS_COLS * CELL_W,
        ATLAS_ROWS * CELL_H,
        (g) => {
          g.fillStyle = "#3e2718";
          g.fillRect(0, 0, ATLAS_COLS * CELL_W, ATLAS_ROWS * CELL_H);
          for (let i = startIdx; i < endIdx; i++) {
            const localIdx = i - startIdx;
            const col = localIdx % ATLAS_COLS;
            const row = Math.floor(localIdx / ATLAS_COLS);
            const cx = col * CELL_W;
            const cy = row * CELL_H;
            const slot = orderedSlots[i];
            const vol = catalog[i];
            // Award archives get rich oxblood/navy/forest leather; others use warm museum cloth palette
            const palIdx = vol.kind === "award" ? (i % 3) : slot.colorIdx;
            const pal = bookPalette[palIdx];

            // Base spine color
            g.fillStyle = pal.css;
            g.fillRect(cx, cy, CELL_W, CELL_H);

            // Rounded spine edge shading (subtle 3D cylinder feel)
            const grad = g.createLinearGradient(cx, cy, cx + CELL_W, cy);
            grad.addColorStop(0, "rgba(0,0,0,0.34)");
            grad.addColorStop(0.16, "rgba(255,255,255,0.08)");
            grad.addColorStop(0.5, "rgba(255,255,255,0.03)");
            grad.addColorStop(0.84, "rgba(0,0,0,0.06)");
            grad.addColorStop(1, "rgba(0,0,0,0.38)");
            g.fillStyle = grad;
            g.fillRect(cx, cy, CELL_W, CELL_H);

            // Decorative top & bottom brass/gold rules (double rules on Award/Tournament volumes)
            g.fillStyle = pal.accent;
            g.fillRect(cx + 2, cy + 14, CELL_W - 4, vol.kind === "award" ? 4 : 3);
            g.fillRect(cx + 2, cy + CELL_H - 18, CELL_W - 4, vol.kind === "award" ? 4 : 3);
            if (slot.hasBand || vol.kind === "award" || vol.kind === "tournament") {
              g.fillRect(cx + 3, cy + 20, CELL_W - 6, 1.5);
              g.fillRect(cx + 3, cy + CELL_H - 22, CELL_W - 6, 1.5);
            }

            // Crisp embossed spine title, reading bottom-to-top (first letter at the foot of the spine)
            g.save();
            g.translate(cx + CELL_W / 2, cy + CELL_H / 2 - 6);
            g.rotate(-Math.PI / 2);
            g.textAlign = "center";
            g.textBaseline = "middle";
            const label = vol.spineTitle.toUpperCase();
            let fontSize = 15;
            g.font = `600 ${fontSize}px "Barlow Condensed", Georgia, serif`;
            const maxTextW = CELL_H - 64;
            let measured = g.measureText(label).width;
            if (measured > maxTextW) {
              fontSize = Math.max(9, Math.floor((fontSize * maxTextW) / measured));
              g.font = `600 ${fontSize}px "Barlow Condensed", Georgia, serif`;
            }
            // Subtle emboss shadow
            g.fillStyle = pal.light ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.55)";
            g.fillText(label, 1, 1.5);
            // Main crisp lettering
            g.fillStyle = pal.ink;
            g.fillText(label, 0, 0);
            g.restore();

            // Subtle catalog tag at foot of spine (e.g. conference abbr, year, or archive code)
            const footTag =
              vol.kind === "award"
                ? "AWD"
                : vol.kind === "school"
                  ? (vol.conference ? vol.conference.slice(0, 4).toUpperCase() : "COL")
                  : vol.seasonYear
                    ? String(vol.seasonYear)
                    : vol.kind === "conference"
                      ? "CONF"
                      : "ARC";
            g.fillStyle = pal.accent;
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.font = '600 8px "Barlow Condensed", sans-serif';
            g.fillText(footTag, cx + CELL_W / 2, cy + CELL_H - 29);
          }
        },
        garbage,
      );
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      atlasMats.push(trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.08 })));
    }

    // Build individual interactive book meshes with front (+Z) face UV-mapped to its spine atlas cell
    const bookSlots: BookSlot[] = [];
    for (let i = 0; i < orderedSlots.length; i++) {
      const s = orderedSlots[i];
      const vol = catalog[i];
      const ai = Math.floor(i / PER_ATLAS);
      const localIdx = i % PER_ATLAS;
      const col = localIdx % ATLAS_COLS;
      const row = Math.floor(localIdx / ATLAS_COLS);

      const geo = trackGeo(new THREE.BoxGeometry(s.bw - 0.004, s.bh, s.bd));
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      const u0 = (col + 0.04) / ATLAS_COLS;
      const u1 = (col + 0.96) / ATLAS_COLS;
      const vTop = 1 - (row + 0.015) / ATLAS_ROWS;
      const vBot = 1 - (row + 0.985) / ATLAS_ROWS;
      // Map all 5 non-spine faces to a clean solid cloth swatch at the top-center of this book's atlas cell
      // so each book uses ONE single material (1 draw call instead of 6!)
      const uSolid = (col + 0.5) / ATLAS_COLS;
      const vSolid = 1 - (row + 0.025) / ATLAS_ROWS;
      for (let vi = 0; vi < uv.count; vi++) {
        uv.setXY(vi, uSolid, vSolid);
      }
      // BoxGeometry +Z (front spine) face uses vertices 16 (TL), 17 (TR), 18 (BL), 19 (BR)
      uv.setXY(16, u0, vTop);
      uv.setXY(17, u1, vTop);
      uv.setXY(18, u0, vBot);
      uv.setXY(19, u1, vBot);
      uv.needsUpdate = true;

      // Own material instance per book so the shelf browser can brighten the selected spine and dim its neighbours
      const book = new THREE.Mesh(geo, atlasMats[ai].clone());
      book.position.set(s.x, s.y, s.z);
      shelfGroup.add(book);

      bookSlots.push({
        index: i,
        bay: s.bay,
        row: s.row,
        localX: s.x,
        localY: s.y,
        baseZ: s.z,
        width: s.bw - 0.004,
        height: s.bh,
        depth: s.bd,
        mesh: book,
        volume: vol,
        worldPos: new THREE.Vector3(),
      });
    }

    // Shelf-edge section titles: the overhead "College Yearbooks" plaque is gone; instead each shelf carries
    // small dark-bronze / brass-trim plates on its front edge, one centred under every topic section that shelf holds.
    // Sections are the same topic runs the walnut + brass dividers separate, read straight from the placed volumes.
    {
      const topicTitle = ["International", "College Seasons & Awards", "Conferences", "School Yearbooks"];
      const boardFrontZ = 0.01 + (shelfD - 0.02) / 2; // front face of each shelf board (flush with the case front)
      const makeShelfLabelTexture = (title: string, aspect: number) => {
        const H = 160;
        const W = Math.max(160, Math.round(H * aspect));
        const tex = makeCanvasTexture(W, H, (g, w, h) => {
          g.fillStyle = "#2b211a";
          g.fillRect(0, 0, w, h);
          g.strokeStyle = "#b89254";
          g.lineWidth = 7;
          g.strokeRect(6, 6, w - 12, h - 12);
          g.fillStyle = "#f4ebdc";
          g.textAlign = "center";
          g.textBaseline = "middle";
          const text = title.toUpperCase();
          const spaced = text.split("").join("\u2009");
          let size = 104;
          g.font = `600 ${size}px Teko, "Barlow Condensed", sans-serif`;
          const maxW = w - 44;
          const m = g.measureText(spaced).width;
          if (m > maxW) {
            size = Math.floor((size * maxW) / m);
            g.font = `600 ${size}px Teko, "Barlow Condensed", sans-serif`;
          }
          g.fillText(spaced, w / 2, h / 2 + size * 0.06);
        }, garbage);
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        return tex;
      };

      // GKH-170: the collection now flows continuously across the whole wall, so the fixed quarter plates would
      // contradict the books above them. Instead each shelf carries one plate per topic that has books on it,
      // centred under that topic's run of books on that shelf (a topic squeezed into a sliver under ~0.2 m is
      // left unlabelled on that shelf rather than given an unreadable plate).
      const topicRunsOf = (si: number) => {
        const rowBooks = bookSlots.filter((b) => b.row === si).sort((a, b) => a.localX - b.localX);
        const runs: { t: number; a: number; b: number }[] = [];
        for (const b of rowBooks) {
          const t = topicOf(b.volume);
          const L = b.localX - b.width / 2;
          const R = b.localX + b.width / 2;
          const last = runs[runs.length - 1];
          if (last && last.t === t) last.b = R;
          else runs.push({ t, a: L, b: R });
        }
        return runs;
      };
      for (let si = 0; si < shelfYs.length; si++) {
        // Bottom shelf: keep the plate on the visible board face above the projecting plinth; other shelves:
        // plate centred on the board edge, slightly taller than the 3.2 cm board, projecting forward of the books.
        const plateH = si === 0 ? 0.03 : 0.05;
        const plateY = shelfYs[si];
        for (const run of topicRunsOf(si)) {
          const span = run.b - run.a;
          if (span < 0.2) continue;
          const plateW = Math.min(0.62, Math.max(0.3, span - 0.04));
          const cx = (run.a + run.b) / 2;
          const back = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(plateW + 0.012, si === 0 ? plateH + 0.004 : plateH + 0.012, 0.008)),
            brassMat,
          );
          back.name = `library-shelf-label-${topicTitle[run.t]}`;
          back.position.set(cx, plateY, boardFrontZ + 0.004);
          shelfGroup.add(back);
          const face = new THREE.Mesh(
            trackGeo(new THREE.PlaneGeometry(plateW, plateH)),
            trackMat(new THREE.MeshBasicMaterial({ map: makeShelfLabelTexture(topicTitle[run.t], plateW / plateH) })),
          );
          face.position.set(cx, plateY, boardFrontZ + 0.0085);
          shelfGroup.add(face);
        }
      }
    }

    shelfGroup.traverse((o) => { o.raycast = () => {}; });
    // Face inward (-u): rotate +90deg around Y -> local +Z points along -u
    placeLocal(shelfGroup, SHELVES_U, 0, SHELVES_V, -Math.PI / 2);
    shelfGroup.updateMatrixWorld(true);
    for (const slot of bookSlots) {
      slot.worldPos.set(slot.localX, slot.localY, slot.baseZ + slot.depth / 2);
      shelfGroup.localToWorld(slot.worldPos);
    }
    const centerWorld = new THREE.Vector3(0, totalH / 2, 0);
    shelfGroup.localToWorld(centerWorld);
    const normalWorld = new THREE.Vector3(0, 0, 1).applyQuaternion(shelfGroup.quaternion).normalize();
    const rightWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(shelfGroup.quaternion).normalize();
    bookcaseInfo = {
      slots: bookSlots,
      shelfGroup,
      centerWorld,
      normalWorld,
      rightWorld,
      totalW,
      totalH,
      shelfYs,
    };

    // Hanging cursive search sign under the shelf directly above the open showcase yearbook (centre niche)
    {
      const sign = buildLibrarySearchSign({ shelfYs, shelfThickness: 0.032, brassMat, walnutMat, trackGeo, trackMat, garbage });
      sign.group.position.x = nicheX; // stays directly above the open showcase yearbook
      shelfGroup.add(sign.group);
      shelfGroup.updateMatrixWorld(true);
      pickables.push(sign.hit);
    }

    // Interactive clickable hitbox
    const hit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(totalW, totalH + 0.3, shelfD + 0.25)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.userData.exhibit = "collegeBook";
    placeLocal(hit, SHELVES_U - 0.05, (totalH + 0.3) / 2, SHELVES_V, -Math.PI / 2);
    pickables.push(hit);

    addLocalObstacle(SHELVES_U, SHELVES_V, shelfD / 2 + 0.08, totalW / 2 + 0.05, 0, true);
  }

  // ---- 6. STATION 3: Computer Workstations on the Right Wall (Champions-back wall) -> Today's Stars ----
  // "Right wall" as seen from the glass entrance looking into the library.
  // Along-wall arc length s of the Champions-back wall, measured from the glass-entrance corner
  // (s = 0) to the back-wall corner, so the posters and the desk can be spaced evenly along it.
  const wallArc: { v: number; s: number }[] = [{ v: 0, s: 0 }];
  {
    let prev = { u: leftWallU(0), v: 0 };
    let acc = 0;
    const N = 400;
    for (let i = 1; i <= N; i++) {
      const v = (depth * i) / N;
      const u = leftWallU(v);
      acc += Math.hypot(u - prev.u, v - prev.v);
      wallArc.push({ v, s: acc });
      prev = { u, v };
    }
  }
  const wallLen = wallArc[wallArc.length - 1].s;
  const vAtS = (s: number): number => {
    for (let i = 0; i < wallArc.length - 1; i++) {
      const a = wallArc[i];
      const b = wallArc[i + 1];
      if (s >= a.s && s <= b.s) return a.v + ((b.v - a.v) * (s - a.s)) / (b.s - a.s || 1);
    }
    return s <= 0 ? 0 : depth;
  };
  // Billy: move the Title IX poster to the left of the computers (the back-wall side when facing
  // this wall from inside the library), add a fourth computer, and even out the spacing.
  // Order from the entrance corner: Dallas Sting poster, four-computer desk, Title IX poster.
  const DESK_D = 0.82;
  const MON_PITCH = 1.3;
  const MON_COUNT = 4;
  const DESK_W = MON_PITCH * MON_COUNT + 0.2; // 5.40 m: same 0.75 m end margin past the outer monitors
  const DALLAS_W = 1.13; // framed poster width along the wall
  const TITLE_W = 1.12;
  const wallGap = (wallLen - DALLAS_W - DESK_W - 0.047 - TITLE_W) / 4;
  const dallasS = wallGap + DALLAS_W / 2;
  const deskS0 = wallGap + DALLAS_W + wallGap;
  const deskSc = deskS0 + (DESK_W + 0.047) / 2;
  const titleS = deskS0 + DESK_W + 0.047 + wallGap + TITLE_W / 2;
  const DALLAS_V = vAtS(dallasS);
  const TITLE_V = vAtS(titleS);
  // The desk centre sits ~0.47 m off the wall; along the slanted wall its foot lands ~0.148 m
  // toward the entrance in arc length, so pre-compensate to centre the desk on deskSc.
  const COMP_V = vAtS(deskSc + 0.148);
  const wallU0 = leftWallU(COMP_V - 1.5);
  const wallU1 = leftWallU(COMP_V + 1.5);
  const wallAngle = Math.atan2(wallU1 - wallU0, 3.0); // slope of the Champions-back wall in (u, v)
  const COMP_U = leftWallU(COMP_V) + 0.06 + DESK_D / 2;
  // Local +Z (user side, where chairs sit) faces into the room (+u), turned with the wall slope.
  const compYaw = Math.PI / 2 + wallAngle;
  {
    const deskGroup = new THREE.Group();
    const deskW = DESK_W;
    const deskD = DESK_D;
    const deskH = 0.76;

    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deskW, 0.055, deskD)), walnutMat);
    top.position.set(0, deskH, 0);
    deskGroup.add(top);
    // Modesty panel on the wall side, leaving the user side open so the chairs can slide under the top
    const modesty = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deskW - 0.3, 0.42, 0.03)), walnutDarkMat);
    modesty.position.set(0, 0.5, -(deskD / 2 - 0.08));
    deskGroup.add(modesty);

    for (const sx of [-deskW / 2 + 0.12, deskW / 2 - 0.12]) {
      for (const sz of [-deskD / 2 + 0.1, deskD / 2 - 0.1]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, deskH - 0.02, 0.06)), bronzeMat);
        leg.position.set(sx, (deskH - 0.02) / 2, sz);
        deskGroup.add(leg);
      }
      const sideBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, deskD - 0.2)), bronzeMat);
      sideBar.position.set(sx, 0.22, 0);
      deskGroup.add(sideBar);
    }
    const longStretcher = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deskW - 0.24, 0.045, 0.05)), bronzeMat);
    longStretcher.position.set(0, 0.22, -deskD / 2 + 0.1);
    deskGroup.add(longStretcher);

    // Four museum monitors; screens face the user (+Z), i.e. out into the room.
    const monXs = Array.from({ length: MON_COUNT }, (_, i) => (i - (MON_COUNT - 1) / 2) * MON_PITCH);
    monXs.forEach((mx, idx) => {
      const mon = new THREE.Group();
      mon.position.set(mx, deskH + 0.028, -0.16);

      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.014, 0.18)), bronzeMat);
      base.position.set(0, 0.007, 0);
      mon.add(base);
      const neck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.24, 0.03)), bronzeMat);
      neck.position.set(0, 0.13, -0.04);
      mon.add(neck);

      const sw = 0.7;
      const sh = 0.438;
      const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.028, sh + 0.028, 0.026)), bronzeMat);
      bezel.position.set(0, 0.35, 0);
      mon.add(bezel);

      const scrAnim = makeMonitorScreenTexture(idx, garbage);
      monitorScreens.push(scrAnim);
      const scr = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(sw, sh)),
        trackMat(new THREE.MeshBasicMaterial({ map: scrAnim.tex })),
      );
      scr.position.set(0, 0.35, 0.015);
      mon.add(scr);

      const kb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.012, 0.12)), bronzeMat);
      kb.position.set(-0.04, 0.008, 0.3);
      mon.add(kb);
      const mouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.016, 0.095)), bronzeMat);
      mouse.position.set(0.22, 0.009, 0.3);
      mon.add(mouse);

      deskGroup.add(mon);
    });

    // Brushed-brass reading lamps between the monitors, near the wall side
    for (const lx of monXs.slice(1).map((x) => x - MON_PITCH / 2)) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, deskH + 0.028, -0.26);
      const lBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.022, 16)), brassMat);
      lBase.position.y = 0.011;
      lamp.add(lBase);
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.38, 10)), brassMat);
      stem.position.y = 0.2;
      lamp.add(stem);
      const shade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 0.11, 18)), brassMat);
      shade.position.set(0, 0.4, 0.04);
      lamp.add(shade);
      const glow = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.11, 16)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xfff5dc, side: THREE.DoubleSide })),
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.set(0, 0.348, 0.04);
      lamp.add(glow);
      deskGroup.add(lamp);
    }

    // Three cognac-leather library chairs tucked in on the room side (+Z)
    for (const cx of monXs) {
      const chair = new THREE.Group();
      chair.position.set(cx, 0, deskD / 2 - 0.19); // seat slid under the tabletop; chair back sits just outside the desk edge
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.055, 0.44)), leatherMat);
      seat.position.y = 0.46;
      chair.add(seat);
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.34, 0.05)), leatherMat);
      back.position.set(0, 0.69, 0.2);
      back.rotation.x = 0.1;
      chair.add(back);
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.18, 0.18]) {
          const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.014, 0.46, 8)), walnutDarkMat);
          leg.position.set(lx, 0.23, lz);
          chair.add(leg);
        }
      }
      deskGroup.add(chair);
    }

    deskGroup.traverse((o) => { o.raycast = () => {}; });
    placeLocal(deskGroup, COMP_U, 0, COMP_V, compYaw);

    const hit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(deskW + 0.1, 1.5, deskD + 1.1)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.userData.exhibit = "stars";
    placeLocal(hit, COMP_U + 0.2, 0.8, COMP_V, compYaw);
    pickables.push(hit);

    // Collision hugs the workstation desk only: the tucked chairs stay rendered but no
    // longer block the player, so visitors can walk straight through them up to the desk edge.
    // Oriented with the desk itself (the Champions-back wall slopes ~18 deg, so the old
    // axis-aligned library-frame box blocked wedges of open floor at the desk ends), and the
    // old box also kept the reach of the chairs when they stood out in the aisle
    // (reach = DESK_D / 2 + 0.85), extending ~0.8 m past the tucked chair backs.
    // Obstacle local +X runs along the desk depth (toward the room), local +Z along its width.
    const backZ = -DESK_D / 2 - 0.06; // desk back edge, at the wall face
    const frontZ = DESK_D / 2 + 0.02; // just past the tabletop front edge (+0.41); chairs excluded
    const midZ = (backZ + frontZ) / 2;
    const deskYaw = roomYaw + compYaw;
    const zU = Math.sin(deskYaw) * ux + Math.cos(deskYaw) * uz;
    const zV = Math.sin(deskYaw) * vx + Math.cos(deskYaw) * vz;
    addLocalObstacle(COMP_U + zU * midZ, COMP_V + zV * midZ, (frontZ - backZ) / 2, deskW / 2 + 0.04, compYaw - Math.PI / 2, true);
  }

  // ---- 7. STATION 2: Wall-mounted Int'l Matches touchscreen on the shelves wall, LEFT of the bookcase -> Int'l Soccer ----
  // Billy: drop the cabinets in the library, and put the table top screen on the wall left of the shelves.
  // The two freestanding archival filing-cabinet islands (and their tabletop touchscreens, hit volumes and
  // colliders) are removed entirely; the same interactive screen is now a flush wall-mounted display in a warm
  // walnut frame with a dark-bronze bezel and a brushed-brass hairline, hung at museum eye level on the
  // entrance side (viewer's left) of the three bookcase units.
  const SCREEN_H = 1.08; // outer frame height
  const SCREEN_CY = 1.62; // frame centre height (eye level)
  const SCREEN_WALL_U = width + 0.02; // interior face of the shelves wall (exterior shell starts at width + 0.02)
  const wallScreenTex = makeWallScreenTexture(garbage);
  {
    const g = new THREE.Group();
    g.name = "library-wall-screen";
    // Local axes: +X along the wall (v), +Y up, +Z out into the room (-u). Built from the wall outward so
    // no two faces are coplanar (no z-fighting).
    const FW = SCREEN_W;
    const FH = SCREEN_H;
    const frameD = 0.05;
    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, name?: string) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      if (name) m.name = name;
      g.add(m);
      return m;
    };
    // Walnut outer frame: back face 4 mm off the wall.
    addBox(FW, FH, frameD, 0, 0, 0.004 + frameD / 2, walnutMat, "library-wall-screen-frame");
    // Dark-bronze bezel sitting proud of the walnut frame.
    const BZ = 0.05;
    const bezD = 0.018;
    const bezZ0 = 0.004 + frameD - 0.002; // 2 mm sunk into the frame front
    const bW = FW - BZ * 2;
    const bH = FH - BZ * 2;
    addBox(bW, bH, bezD, 0, 0, bezZ0 + bezD / 2, bronzeMat, "library-wall-screen-bezel");
    // Brushed-brass hairline around the bezel's outer edge (proud of the walnut, flush with bezel front).
    const hl = 0.006;
    const bezFront = bezZ0 + bezD;
    for (const [w, h, x, y] of [
      [bW + hl * 2, hl, 0, bH / 2 + hl / 2],
      [bW + hl * 2, hl, 0, -(bH / 2 + hl / 2)],
      [hl, bH, -(bW / 2 + hl / 2), 0],
      [hl, bH, bW / 2 + hl / 2, 0],
    ] as [number, number, number, number][]) {
      addBox(w, h, bezD - 0.004, x, y, bezZ0 + (bezD - 0.004) / 2, brassMat);
    }
    // Display glass, seated 3 mm behind the bezel front inside the bezel opening.
    const open = 0.022;
    const glass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(bW - open * 2, bH - open * 2)),
      trackMat(new THREE.MeshBasicMaterial({ map: wallScreenTex, toneMapped: false })),
    );
    glass.name = "library-wall-screen-glass";
    // Billy (t734u/t735u): "i want international match archives on this thing" / "the title i mean". The board
    // between the Mary Earps quote wall and the left bookcase looked completely blank because the dark-bronze
    // "bezel" is a solid slab (bW x bH), not a frame with an opening: its front face (bezFront) stood 3 mm in
    // front of the display glass, hiding the whole screen texture (title block, "INTERNATIONAL MATCH ARCHIVES"
    // and the brass call-to-action button) behind plain bronze. Seat the glass 2 mm proud of the bronze front
    // instead, so the textured display shows inside a 22 mm bronze border with no coplanar faces.
    glass.position.z = bezFront + 0.002;
    g.add(glass);
    // Slim brass picture light bar above the frame.
    addBox(0.62, 0.018, 0.018, 0, FH / 2 + 0.11, 0.05, brassMat, "library-wall-screen-light");
    for (const sx of [-0.24, 0.24]) addBox(0.012, 0.012, 0.05, sx, FH / 2 + 0.11, 0.025, brassMat);

    g.traverse((o) => { o.raycast = () => {}; });
    placeLocal(g, SCREEN_WALL_U, SCREEN_CY, SCREEN_V, -Math.PI / 2);

    // Invisible click volume in front of the screen (same exhibit the cabinet islands opened).
    const hit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(FW + 0.1, FH + 0.2, 0.3)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.name = "library-wall-screen-hit";
    hit.userData.exhibit = "intlSoccer";
    placeLocal(hit, SCREEN_WALL_U - 0.12, SCREEN_CY, SCREEN_V, -Math.PI / 2);
    pickables.push(hit);
    // No floor collider: the screen hangs on the wall above the bookcase's own keep-out zone depth.
  }

  // ---- 7b. Back wall (v = depth): fully solid museum wall. Warm plaster inside with a continuous
  // walnut baseboard, solid sandstone outside carrying the exterior crashing ball and the single
  // "GOALKEEPER HALL OF FAME" facade line.
  {
    const bu0 = uBackLeft;
    const bu1 = width;
    const EXT_T = 0.24;
    const extMat = trackMat(new THREE.MeshBasicMaterial({ color: EXT_WALL, side: THREE.DoubleSide }));
    const addBox = (mat: THREE.Material, u0: number, u1: number, y0: number, y1: number, vC: number, t: number) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(u1 - u0, y1 - y0, t)), mat);
      m.raycast = () => {};
      placeLocal(m, (u0 + u1) / 2, (y0 + y1) / 2, vC);
    };
    // Interior warm plaster skin (front face exactly on the v = depth wall plane)
    addBox(wallMat, bu0, bu1, 0, CEILING, depth - 0.01, 0.02);
    // Exterior sandstone shell
    addBox(extMat, bu0, bu1, 0, CEILING, depth + 0.02 + EXT_T / 2, EXT_T);
    // Interior walnut baseboard along the back wall (meets the side-wall baseboards at the corners)
    addBox(baseMat, bu0, bu1, 0, BASE, depth - 0.012, 0.024);
  }

  // ---- 7c. Mary Earps quote wall on the sage cove back wall,
  // ---- 7b-ii. Two slate set-piece chalkboards on the solid back wall ----
  const chalkboards = mountLibraryChalkboards({
    group,
    pickables,
    garbage,
    trackGeo,
    trackMat,
    toWorld,
    roomYaw,
    uBackLeft,
    width,
    depth,
  });

  // ---- 7b-iii. "Before 1991" winding dotted-path tournament poster on the right wall ----
  const pre1991Poster = mountPre1991Poster3D({
    group,
    pickables,
    garbage,
    trackGeo,
    trackMat,
    toWorld,
    roomYaw,
    leftWallU,
    depth,
    // Billy: put the Pathway to '91 on the right side of the bookshelf (shelves wall, back-wall side),
    // mirroring the wall-mounted Int'l Matches screen on the left at the same eye-level centre height.
    // GKH-207: the shelves wall's interior plaster face is the wall plane u = width (SCREEN_WALL_U = width + 0.02
    // is where the exterior sandstone shell begins, 20 mm behind the plaster). The frame's local z = 0 is the
    // back of its backing board and the print sits at local z = 0.024, so hanging the frame at
    // SCREEN_WALL_U + 0.004 put the print exactly on the plaster face (z-fighting). Pass the real plaster face;
    // mountPre1991Poster3D sets the backing 8 mm proud of it.
    shelvesWall: { u: width, v: POSTER_V_SHELF_WALL, y: SCREEN_CY },
  });

  // ---- 7b-iv. Standalone Title IX (1972) & Dallas Sting posters on the open right-wall plaster bay ----
  const milestonePosters = mountMilestonePosters3D({
    group,
    pickables,
    garbage,
    trackGeo,
    trackMat,
    toWorld,
    roomYaw,
    leftWallU,
    titleIxV: TITLE_V,
    dallasStingV: DALLAS_V,
  });

  // ---- 7c. "RESEARCH LIBRARY" wayfinding sign on the sage cove back wall,
  // between the World Map (cove left wall) and the glass entrance (cove right wall).
  // Framed action shot (cropped from her 2023 penalty-save mural) on the map side,
  // the quote painted in deep espresso museum serif on the warm-ivory cove back wall toward the library entrance.
  {
    const last = coveRings[coveRings.length - 1];
    const eL = toLocal(last.left.x, last.left.z);
    const eR = toLocal(last.right.x, last.right.z);
    // Direction along the back wall from its library-side end toward the map side, and the
    // inward normal pointing back down the cove toward the mouth.
    let ax = eL.u - eR.u;
    let av = eL.v - eR.v;
    const wallLen = Math.hypot(ax, av) || 1;
    ax /= wallLen;
    av /= wallLen;
    let nu = av;
    let nv = -ax;
    const mid = { u: (eL.u + eR.u) / 2, v: (eL.v + eR.v) / 2 };
    if (nu * (width / 2 - mid.u) + nv * (-2 - mid.v) < 0) {
      nu = -nu;
      nv = -nv;
    }
    const signYaw = Math.atan2(nu, nv);
    // Viewer's right when facing the wall from the cove = wall direction from map side to library side.
    const probe = new THREE.Object3D();
    probe.rotation.y = signYaw;
    probe.updateMatrix();
    const rx = probe.matrix.elements[0];
    const rz = probe.matrix.elements[2];
    const flip = rx * -ax + rz * -av < 0 ? -1 : 1;

    const PW = Math.min(4.56, wallLen - 0.16);
    const CH = 1560; // taller panel so the longer quote reads comfortably
    const PH = PW * (CH / 2400);
    const cy = 1.9;
    const c = document.createElement("canvas");
    const SC = 3;
    c.width = 2400 * SC;
    c.height = CH * SC;
    const g = c.getContext("2d")!;
    g.scale(SC, SC);
    if (flip < 0) {
      g.translate(2400, 0);
      g.scale(-1, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    garbage.maps.add(tex);

    const CREAM = "#f5eddc";
    const SERIF = '"EB Garamond", "Cormorant Garamond", Georgia, serif';
    const paint = (img: HTMLImageElement | null) => {
      g.save();
      g.setTransform(SC, 0, 0, SC, 0, 0);
      if (flip < 0) {
        g.translate(2400, 0);
        g.scale(-1, 1);
      }
      g.clearRect(0, 0, 2400, CH);
      // Framed action shot on the left (map side)
      const artH = 820;
      const artW = img ? (artH * img.naturalWidth) / img.naturalHeight : artH * (945 / 650);
      const ax0 = 30;
      const ay0 = (CH - artH) / 2;
      // soft shadow
      g.save();
      g.shadowColor = "rgba(30, 26, 18, 0.32)";
      g.shadowBlur = 34;
      g.shadowOffsetX = 8;
      g.shadowOffsetY = 14;
      g.fillStyle = "#2a2018";
      g.fillRect(ax0 - 22, ay0 - 22, artW + 44, artH + 44);
      g.restore();
      // walnut frame with a slim warm inner liner
      g.fillStyle = "#2e2118";
      g.fillRect(ax0 - 22, ay0 - 22, artW + 44, artH + 44);
      g.fillStyle = "#4a382a";
      g.fillRect(ax0 - 16, ay0 - 16, artW + 32, artH + 32);
      g.fillStyle = "#efe6d4";
      g.fillRect(ax0 - 7, ay0 - 7, artW + 14, artH + 14);
      if (img) g.drawImage(img, ax0, ay0, artW, artH);

      // Quote on the right (library side)
      const qx0 = ax0 + artW + 64;
      const qx1 = 2400 - 16;
      const qcx = (qx0 + qx1) / 2;
      // Billy (t894u): "nearly unreadable text". The cove wall was sage when this quote was
      // painted in cream; the walls became warm ivory (0xefe8da) in e415f81, so the cream ink now sits
      // at ~1.1:1 against the wall. Use deep espresso ink (>= 12:1) instead.
      g.fillStyle = "#231f1a";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const lines = [
        "\u201CThey should be celebrated",
        "and a part of our history.",
        "It\u2019s really special for us",
        "to now be able to see",
        "our own names etched",
        "into history and we can",
        "look at that with pride.\u201D",
      ];
      let size = 140;
      const maxW = qx1 - qx0;
      for (;;) {
        g.font = `600 italic ${size}px ${SERIF}`;
        if (lines.every((l) => g.measureText(l).width <= maxW) || size < 60) break;
        size -= 2;
      }
      // Billy (t907u): "make this font smaller". The fitted quote filled its column edge to edge
      // (longest line ~1088 of 1098 px, ~5 px side margins), so the text ran right up behind the
      // sliding-door mullion. Scale the fitted quote, attribution, caption, gaps and rule to 70%,
      // keeping the same seven-line wrap and the same dark ink.
      const QUOTE_SCALE = 0.7;
      size = Math.round(size * QUOTE_SCALE);
      const lh = size * 1.12;
      const blockH = lh * lines.length + 60 + 70;
      let y = CH / 2 - blockH / 2 + lh / 2 - 6 - 110;
      // opening quotation flourish
      for (const l of lines) {
        g.fillText(l, qcx, y);
        y += lh;
      }
      y += 18 * QUOTE_SCALE;
      // thin dark-bronze rule (was pale ochre rgba(214, 170, 104, 0.9), ~1.7:1 on the ivory wall)
      g.strokeStyle = "#4a3b2a";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(qcx - 70 * QUOTE_SCALE, y);
      g.lineTo(qcx + 70 * QUOTE_SCALE, y);
      g.stroke();
      y += 62 * QUOTE_SCALE;
      g.font = `500 italic ${Math.round(84 * QUOTE_SCALE)}px ${SERIF}`;
      g.fillStyle = "#2c251e";
      g.fillText("\u2014 Mary Earps", qcx, y);
      // Quiet context caption: why she said it (England Football, 6 October 2022)
      y += 96 * QUOTE_SCALE;
      const caption = [
        "On meeting England\u2019s 1972 pioneers,",
        "including goalkeeper Sue Whyatt, ahead of",
        "the 50th anniversary of England Women, 2022",
      ];
      let csize = 64;
      for (;;) {
        g.font = `600 ${csize}px ${SERIF}`;
        if (caption.every((l) => g.measureText(l).width <= maxW) || csize < 28) break;
        csize -= 1;
      }
      csize = Math.round(csize * QUOTE_SCALE);
      g.font = `600 ${csize}px ${SERIF}`;
      g.fillStyle = "#2c251e";
      for (const l of caption) {
        g.fillText(l, qcx, y);
        y += csize * 1.22;
      }
      g.restore();
      tex.needsUpdate = true;
    };
    paint(null);
    const img = new Image();
    img.onload = () => paint(img);
    img.src = `${import.meta.env.BASE_URL}art/murals/earps-action.webp`;
    if (typeof document !== "undefined" && document.fonts) {
      Promise.all([
        document.fonts.load(`600 italic 140px "EB Garamond"`),
        document.fonts.load(`600 italic 84px "EB Garamond"`),
      ])
        .then(() => paint(img.complete && img.naturalWidth ? img : null))
        .catch(() => undefined);
    }

    const panel = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(PW, PH)),
      trackMat(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })),
    );
    {
      const w = toWorld(mid.u + nu * 0.02, mid.v + nv * 0.02);
      panel.position.set(w.x, cy, w.z);
      panel.rotation.y = roomYaw + signYaw;
      panel.raycast = () => {};
      panel.name = "earps-quote-wall";
      group.add(panel);
    }
    console.debug("earps quote wall", { eL, eR, mid, nu, nv, wallLen, flip });
  }

  // ---- 8. Walkable bounds check for player collision ----
  const walkable = (x: number, z: number): boolean => {
    const { u, v } = toLocal(x, z);
    if (v < -0.45 || v > depth - RADIUS) return false;
    if (u > width - RADIUS) return false;
    const minU = leftWallU(Math.max(0, v)) + RADIUS;
    if (u < minU) return false;
    return true;
  };

  const computerSpot = toWorld(COMP_U + DESK_D / 2 + 1.3, COMP_V);
  let lastMonPaint = -1;
  const update = (tSec: number, camX: number, camZ: number) => {
    const dist = Math.hypot(computerSpot.x - camX, computerSpot.z - camZ);
    if (dist > 18) return;
    if (lastMonPaint >= 0 && tSec - lastMonPaint < 1 / 24) return;
    lastMonPaint = tSec;
    for (const scr of monitorScreens) scr.update(tSec);
  };

  return {
    chalkboardSpot: chalkboards.spot,
    pre1991PosterSpot: pre1991Poster.spot,
    titleIxSpot: milestonePosters.titleIxSpot,
    dallasStingSpot: milestonePosters.dallasStingSpot,
    chalkboardCanvases: chalkboards.canvases,
    bookcase: bookcaseInfo,
    walkable,
    spots: {
      entrance: toWorld((DOOR_U0 + DOOR_U1) / 2, 0),
      shelves: toWorld(SHELVES_U - 0.35, SHELVES_V),
      // Standing spot in front of the wall-mounted Int'l Matches screen (the filing cabinets are gone).
      cabinets: toWorld(SCREEN_WALL_U - 1.9, SCREEN_V),
      computers: computerSpot,
    },
    toWorld,
    frame: { origin: R0, ux, uz, vx, vz, width, depth },
    exteriorWall: {
      center: toWorld((uBackLeft + width) / 2, depth + 0.26),
      width: width - uBackLeft + 0.4,
      height: CEILING + 0.56,
      normal: { x: vx, z: vz },
      yaw: roomYaw,
      wallColor: EXT_WALL,
    },
    update,
  };
}
