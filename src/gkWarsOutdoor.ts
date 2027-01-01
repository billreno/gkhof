import * as THREE from "three";
import { IS_MOBILE_TIER } from "./mobileTier";
import { buildOutdoorPaving, inDoorWalkway, pavingContains } from "./outdoorPaving";
import { inCourtyardBenchPlanter } from "./courtyardBenchPlanters";
import { getOutdoorLandscapingSolids } from "./exteriorLandscaping";
import { scenicHillBlocksLocal, scenicHillToeRadius, HILL_WALK_BUFFER } from "./landscape";
import { gkWarsWoodMaterial } from "./woodFigure";

export const DOOR_S0 = 0.72;
export const DOOR_S1 = 3.12;

export type OutdoorFrame = {
  origin: { x: number; z: number };
  yaw: number;
  toWorld: (lx: number, lz: number) => { x: number; z: number };
  toLocal: (wx: number, wz: number) => { x: number; z: number };
};

export type GkWarsOutdoorResult = {
  group: THREE.Group;
  organizerPos: { x: number; z: number };
  organizerHit: THREE.Mesh;
  walkable: (wx: number, wz: number) => boolean;
  /** GKH-213: floor height (m above ground) under a world point; > 0 on the far-side bleacher. */
  floorHeight: (wx: number, wz: number) => number;
  /** GKH-360 outdoor flight: true everywhere inside the surrounding hillside ring, at any airborne altitude. */
  flightBounds: (wx: number, wz: number) => boolean;
  /** Signed distance past the hillside flight boundary (negative inside the valley). */
  flightMargin: (wx: number, wz: number) => number;
  /** GKH-358 outdoor flight: true over the museum complex footprint (building + Archive/lobby, with wall clearance). */
  overComplex: (wx: number, wz: number) => boolean;
  update: (t: number, camPos: THREE.Vector3) => void;
  setScoreboard: (st: GkWarsScoreboardState) => void;
  scoreboardPos: { x: number; z: number };
  /**
   * Drive the pitch-side referee each frame (GKH-200). live = a GK Wars match is under way;
   * ball = the live ball's outdoor-local position (for subtle ball tracking), if known.
   */
  setMatch: (live: boolean, ball: { x: number; z: number } | null) => void;
  /** Live referee state (world position, facing, clipboard pose) for audits / debugging. */
  refereeState: () => RefereeState;
};

export type RefereeState = {
  mode: "idle" | "toMidfield" | "officiating" | "toHome";
  world: { x: number; z: number };
  local: { x: number; z: number };
  yaw: number;
  /** 0 = clipboard held up in front (greeting), 1 = lowered naturally at the side. */
  clipboardLowered: number;
  hitWorld: { x: number; z: number };
};

type FrameFn = (s: number) => {
  x: number;
  z: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
  right: { x: number; z: number };
};

function makeSignTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 300;
  const g = cv.getContext("2d")!;

  // Warm museum walnut & cream plaque matching the Hall's architectural signage
  g.fillStyle = "#f5efe2";
  g.fillRect(0, 0, cv.width, cv.height);

  // Outer brass border + inner hairline
  g.strokeStyle = "#b08a47";
  g.lineWidth = 10;
  g.strokeRect(10, 10, cv.width - 20, cv.height - 20);
  g.strokeStyle = "rgba(176,138,71,0.45)";
  g.lineWidth = 2;
  g.strokeRect(24, 24, cv.width - 48, cv.height - 48);

  // Subtle eyebrow
  g.fillStyle = "#8a6b35";
  g.font = "600 22px Montserrat, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("OUTDOOR GROUNDS · 3v3 TOURNAMENT", cv.width / 2, 64);

  // Main title: Goalkeeper Wars
  g.fillStyle = "#211c17";
  g.font = "700 58px Teko, Montserrat, sans-serif";
  g.fillText("GOALKEEPER WARS", cv.width / 2, 134);

  // Crisp vector directional arrow pointing left into the open double glass doors
  g.strokeStyle = "#9c742c";
  g.fillStyle = "#9c742c";
  g.lineWidth = 10;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(cv.width / 2 + 64, 218);
  g.lineTo(cv.width / 2 - 58, 218);
  g.moveTo(cv.width / 2 - 22, 188);
  g.lineTo(cv.width / 2 - 60, 218);
  g.lineTo(cv.width / 2 - 22, 248);
  g.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeLintelTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 640;
  cv.height = 128;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#2a241f";
  g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = "#c49c56";
  g.lineWidth = 4;
  g.strokeRect(6, 6, cv.width - 12, cv.height - 12);
  g.fillStyle = "#f4ecdc";
  g.font = "600 54px Teko, Montserrat, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  try { (g as any).letterSpacing = "3px"; } catch {}
  g.fillText("DICICCO SPORTS COMPLEX", cv.width / 2, cv.height / 2 + 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeClipboardSheetTexture(): THREE.CanvasTexture {
  // High-resolution portrait sheet (aspect matches the 0.24 x 0.33 sheet plane).
  const W = 960;
  const H = 1320;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fbf8f0";
  g.fillRect(0, 0, W, H);

  // Header
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#8a6b35";
  g.font = "600 36px Montserrat, sans-serif";
  g.fillText("GOALKEEPER WARS", W / 2, 62);
  g.fillStyle = "#211c17";
  g.font = "700 66px Teko, Montserrat, sans-serif";
  g.fillText("16-TEAM BRACKET", W / 2, 126);
  g.strokeStyle = "#9c742c";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(60, 170);
  g.lineTo(W - 60, 170);
  g.stroke();

  // Round labels
  g.fillStyle = "#6b5f50";
  g.font = "700 24px Montserrat, sans-serif";
  const labelY = 208;
  g.fillText("R16", 116, labelY);
  g.fillText("QF", 258, labelY);
  g.fillText("SF", 370, labelY);
  g.fillText("FINAL", W / 2, labelY);
  g.fillText("SF", W - 370, labelY);
  g.fillText("QF", W - 258, labelY);
  g.fillText("R16", W - 116, labelY);

  // Symmetrical split bracket: 8 seeds on the left feeding right, 8 on the right
  // feeding left, meeting at the centre Final / Champion.
  const top = 262;
  const bottom = 1170;
  const n = 8;
  const step = (bottom - top) / (n - 1);
  const seedsL = [1, 8, 4, 5, 2, 7, 3, 6];
  const seedsR = [7, 3, 6, 2, 5, 4, 8, 1];
  const ink = "#4a4238";
  g.lineCap = "square";

  const slot = (x0: number, x1: number, y: number, text: string, mirror: boolean) => {
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
    g.fillStyle = "#26211c";
    g.font = "700 26px Montserrat, sans-serif";
    g.textAlign = mirror ? "right" : "left";
    if (mirror) g.fillText(text, x0 - 8, y - 18);
    else g.fillText(text, x0 + 8, y - 18);
  };

  // Column x positions (left side); right side is mirrored.
  const c0a = 36;
  const c0b = 196; // seed slots
  const c1 = 312; // R16 winners
  const c2 = 414; // QF winners
  const c3 = 468; // SF winners -> final
  const mx = (a: number) => W - a;

  const drawHalf = (mirror: boolean, seeds: number[]): number => {
    const X = (x: number) => (mirror ? mx(x) : x);
    const ys = seeds.map((_, i) => top + i * step);
    seeds.forEach((sd, i) => slot(X(c0a), X(c0b), ys[i], String(sd), mirror));
    const link = (xa: number, xb: number, ya: number, yb: number) => {
      const ym = (ya + yb) / 2;
      g.strokeStyle = ink;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(X(xa), ya);
      g.lineTo(X(xa), yb);
      g.stroke();
      g.beginPath();
      g.moveTo(X(xa), ym);
      g.lineTo(X(xb), ym);
      g.stroke();
      return ym;
    };
    const r16: number[] = [];
    for (let i = 0; i < 4; i++) r16.push(link(c0b, c1, ys[2 * i], ys[2 * i + 1]));
    const qf: number[] = [];
    for (let i = 0; i < 2; i++) qf.push(link(c1, c2, r16[2 * i], r16[2 * i + 1]));
    return link(c2, c3, qf[0], qf[1]);
  };
  const sfL = drawHalf(false, seedsL);
  drawHalf(true, seedsR);

  // Centre final: both semifinal winners feed into the champion box.
  const finalY = sfL;
  g.strokeStyle = "#9c742c";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(c3, finalY);
  g.lineTo(W - c3, finalY);
  g.stroke();
  const bw = 170;
  const bh = 120;
  const boxTop = finalY - bh - 30;
  g.fillStyle = "#f3e7c9";
  g.fillRect(W / 2 - bw / 2, boxTop, bw, bh);
  g.strokeStyle = "#9c742c";
  g.lineWidth = 4;
  g.strokeRect(W / 2 - bw / 2, boxTop, bw, bh);
  // Little trophy cup
  g.fillStyle = "#b08a47";
  const ty = boxTop + 18;
  g.beginPath();
  g.moveTo(W / 2 - 28, ty);
  g.lineTo(W / 2 + 28, ty);
  g.lineTo(W / 2 + 17, ty + 36);
  g.lineTo(W / 2 - 17, ty + 36);
  g.closePath();
  g.fill();
  g.fillRect(W / 2 - 5, ty + 36, 10, 14);
  g.fillRect(W / 2 - 24, ty + 50, 48, 9);
  g.fillStyle = "#6b4f1d";
  g.font = "700 24px Montserrat, sans-serif";
  g.textAlign = "center";
  g.fillText("CHAMPION", W / 2, finalY + 34);

  // Footer legend
  g.fillStyle = "#6b5f50";
  g.font = "600 26px Montserrat, sans-serif";
  g.fillText("ROUND OF 16   \u203A   QUARTERFINALS   \u203A   SEMIFINALS   \u203A   FINAL", W / 2, 1252);
  g.font = "500 24px Montserrat, sans-serif";
  g.fillText("3v3 Goalkeeper Wars  \u00b7  First to 5 points", W / 2, 1290);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Live Goalkeeper Wars midfield scoreboard (back / far sideline).
// Outdoor local frame: main pitch centre (-15, 33), far touchline z = 42.43,
// far perimeter walkway z = 45.8 +/- 1.95 (outer edge 47.75). The board stands
// on the lawn just beyond the far walkway, centred on midfield, facing -z
// toward the pitch and the near (Hall of Fame / visitor) sideline.
// ---------------------------------------------------------------------------
export const GK_WARS_SCOREBOARD = {
  lx: -15,
  lz: 48.75,
  // GKH-199: scoreboard enlarged 50% (cabinet, frame, trim, cap and posts all 1.5x).
  scale: 1.5,
  cabinetW: 2.7 * 1.5, // 4.05 m
  cabinetH: 1.5 * 1.5, // 2.25 m
  cabinetD: 0.22 * 1.5, // 0.33 m
  bottom: 1.9, // cabinet bottom edge above ground (unchanged: well above eye level)
  postX: 1.0 * 1.5, // post centres +/- from board centre (1.5 m)
  postSize: 0.14 * 1.5, // 0.21 m sturdy posts
  groundY: 0,
};

export type GkWarsScoreboardState = {
  leftLabel: string;
  rightLabel: string;
  leftScore: number;
  rightScore: number;
} | null;

// GKH-359 (Billy, t1150u): "add this at the bottom of the scoreboard like an advert. leave
// space for more adverts next to it". A dedicated sponsor fascia is added UNDER the existing
// score face: the cabinet grows downward-free by extending UPWARD (bottom edge stays 1.9 m,
// so the walk-under clearance is unchanged) and the score layout keeps its original size.
// Adverts are a data array; slot 0 is the leftmost. Empty slots stay clean dark panel.
const SCOREBOARD_SCORE_H = 540; // original design-space height of the score face
const SCOREBOARD_ADVERT_H = 176; // design-space height of the sponsor fascia
const SCOREBOARD_DESIGN_H = SCOREBOARD_SCORE_H + SCOREBOARD_ADVERT_H; // 664
const SCOREBOARD_ADVERT_SLOTS = 4;
type ScoreboardAdvert = { src: string; label: string };
const SCOREBOARD_ADVERTS: ScoreboardAdvert[] = [
  { src: (import.meta.env.BASE_URL || "./") + "art/sponsors/camp-shutout.png", label: "Camp Shutout" },
  { src: (import.meta.env.BASE_URL || "./") + "art/sponsors/everybody-soccer.png", label: "Everybody Soccer" },
  { src: (import.meta.env.BASE_URL || "./") + "art/sponsors/inside-the-18.png", label: "Inside the 18" },
  // Slot 4 remains open for a future advert.
];
const scoreboardAdvertImages: (HTMLImageElement | null)[] = SCOREBOARD_ADVERTS.map(() => null);

function drawScoreboardAdverts(g: CanvasRenderingContext2D, W: number): void {
  const top = SCOREBOARD_SCORE_H;
  const bottom = SCOREBOARD_DESIGN_H;
  // Dark sponsor panel under the score face, separated by a thin brass rail.
  g.fillStyle = "#0a0b0d";
  g.fillRect(22, top + 2, W - 44, bottom - top - 24);
  g.strokeStyle = "#a8874a";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(22, top + 2);
  g.lineTo(W - 22, top + 2);
  g.stroke();

  const left = 34;
  const right = W - 34;
  const slotW = (right - left) / SCOREBOARD_ADVERT_SLOTS;
  const panelTop = top + 12;
  const panelBot = bottom - 30;
  // Subtle dividers between the advert slots (no placeholder text or fake logos).
  g.strokeStyle = "rgba(168,135,74,0.38)";
  g.lineWidth = 2;
  for (let i = 1; i < SCOREBOARD_ADVERT_SLOTS; i++) {
    const x = left + slotW * i;
    g.beginPath();
    g.moveTo(x, panelTop + 8);
    g.lineTo(x, panelBot - 8);
    g.stroke();
  }
  for (let i = 0; i < SCOREBOARD_ADVERT_SLOTS; i++) {
    const img = scoreboardAdvertImages[i];
    if (!img || !img.naturalWidth) continue;
    const cx = left + slotW * i + slotW / 2;
    const cy = (panelTop + panelBot) / 2;
    // Matching painted backing and brass frame for each occupied slot.
    const frameW = slotW - 16;
    const frameH = panelBot - panelTop;
    g.fillStyle = "#08090b";
    g.fillRect(cx - frameW / 2, panelTop, frameW, frameH);
    g.strokeStyle = "rgba(168,135,74,0.55)";
    g.lineWidth = 1.5;
    g.strokeRect(cx - frameW / 2, panelTop, frameW, frameH);
    const pad = 5;
    const maxH = frameH - pad * 2;
    const maxW = frameW - pad * 2;
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  }
}

function drawScoreboard(g: CanvasRenderingContext2D, W: number, H: number, st: GkWarsScoreboardState): void {
  // Canvas is 1536 wide (1.5x); lay out in the original 1024-wide design space, now taller
  // by the sponsor fascia (1024 x 664).
  g.setTransform(W / 1024, 0, 0, H / SCOREBOARD_DESIGN_H, 0, 0);
  W = 1024;
  const scoreH = SCOREBOARD_SCORE_H;
  H = SCOREBOARD_DESIGN_H;
  // Matte slate face with a thin brass inner rule around the whole board.
  g.fillStyle = "#1d2228";
  g.fillRect(0, 0, W, H);
  // Score portion keeps its slate; the fascia below is the darker advert panel.
  g.fillStyle = "#1d2228";
  g.fillRect(0, 0, W, scoreH);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#d9bd7c";
  g.font = "600 62px Teko, Montserrat, sans-serif";
  try { (g as any).letterSpacing = "6px"; } catch {}
  g.fillText("GOALKEEPER WARS", W / 2, 84);
  try { (g as any).letterSpacing = "0px"; } catch {}
  g.strokeStyle = "rgba(168,135,74,0.55)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(70, 126);
  g.lineTo(W - 70, 126);
  g.stroke();

  const left = st ? st.leftLabel : "HOME";
  const right = st ? st.rightLabel : "AWAY";
  const ls = st ? String(st.leftScore) : "0";
  const rs = st ? String(st.rightScore) : "0";

  const fitLabel = (text: string, cx: number) => {
    let size = 50;
    const t = text.toUpperCase();
    do {
      g.font = "700 " + size + "px Montserrat, sans-serif";
      if (g.measureText(t).width <= 400) break;
      size -= 2;
    } while (size > 22);
    g.fillStyle = "#efe6d2";
    g.fillText(t, cx, 176);
  };
  const lx = W * 0.27;
  const rx = W * 0.73;
  fitLabel(left, lx);
  fitLabel(right, rx);

  // Large glowing warm-amber digits.
  g.save();
  g.shadowColor = "rgba(255, 184, 84, 0.75)";
  g.shadowBlur = 26;
  g.fillStyle = "#ffcf7a";
  g.font = "600 250px Teko, Montserrat, sans-serif";
  g.fillText(ls, lx, 372);
  g.fillText(rs, rx, 372);
  g.fillStyle = "#f3dfb0";
  g.font = "500 150px Teko, Montserrat, sans-serif";
  g.fillText("\u2014", W / 2, 366);
  g.restore();

  g.fillStyle = "#9b8f7a";
  g.font = "600 30px Montserrat, sans-serif";
  g.fillText("FIRST TO 5", W / 2, 520);

  drawScoreboardAdverts(g, W);

  // Brass inner rule around the full board, including the sponsor fascia.
  g.strokeStyle = "#a8874a";
  g.lineWidth = 6;
  g.strokeRect(16, 16, W - 32, H - 32);
}

function buildGkWarsScoreboard(outFrame: OutdoorFrame): {
  group: THREE.Group;
  setState: (st: GkWarsScoreboardState) => void;
} {
  const S = GK_WARS_SCOREBOARD;
  const k = S.scale;
  const group = new THREE.Group();
  group.name = "gk-wars-scoreboard";
  const w = outFrame.toWorld(S.lx, S.lz);
  group.position.set(w.x, S.groundY, w.z);
  // Face local -z (toward the pitch / near sideline / Hall of Fame).
  group.rotation.y = outFrame.yaw + Math.PI;

  const steel = new THREE.MeshBasicMaterial({ color: 0x3a3028 }); // dark-bronze / charcoal steel
  const steelDark = new THREE.MeshBasicMaterial({ color: 0x26211d });
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x4a3b2c }); // dark-bronze cabinet frame
  const slate = new THREE.MeshBasicMaterial({ color: 0x23282e });

  // Extend the cabinet upward by the sponsor-fascia height so the score face keeps its size
  // and the cabinet bottom (walk-under clearance, 1.9 m) stays put.
  const scoreFaceH0 = S.cabinetH - 0.16 * k;
  const fasciaExtra = scoreFaceH0 * (SCOREBOARD_ADVERT_H / SCOREBOARD_SCORE_H);
  const cabinetH = S.cabinetH + fasciaExtra;
  const top = S.bottom + cabinetH;
  // Posts + foot plates, anchored into the ground.
  for (const sx of [-1, 1]) {
    const postH = top - 0.12 * k;
    const post = new THREE.Mesh(new THREE.BoxGeometry(S.postSize, postH, S.postSize), steel);
    post.position.set(sx * S.postX, postH / 2, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34 * k, 0.06 * k, 0.34 * k), steelDark);
    foot.position.set(sx * S.postX, 0.03 * k, 0);
    group.add(post, foot);
  }
  // Cross brace between the posts just under the cabinet.
  const brace = new THREE.Mesh(new THREE.BoxGeometry(S.postX * 2, 0.07 * k, 0.07 * k), steel);
  brace.position.set(0, S.bottom - 0.1 * k, 0);
  group.add(brace);

  const cy = S.bottom + cabinetH / 2;
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(S.cabinetW, cabinetH, S.cabinetD), [frameMat, frameMat, frameMat, frameMat, slate, slate]);
  cabinet.position.set(0, cy, 0);
  group.add(cabinet);
  // Raised bronze trim frame around the front face (+z of this group faces the pitch).
  const trimT = 0.07 * k;
  const fz = S.cabinetD / 2 + 0.012 * k;
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(S.cabinetW + 0.04 * k, trimT, 0.03 * k), frameMat);
  trimTop.position.set(0, top - trimT / 2 + 0.02 * k, fz);
  const trimBot = trimTop.clone();
  trimBot.position.y = S.bottom + trimT / 2 - 0.02 * k;
  // Side trims butt between the top and bottom trims, avoiding overlapping coplanar corners.
  const sideTrimH = cabinetH + 0.04 * k - 2 * trimT;
  const trimL = new THREE.Mesh(new THREE.BoxGeometry(trimT, sideTrimH, 0.03 * k), frameMat);
  trimL.position.set(-S.cabinetW / 2 + trimT / 2 - 0.02 * k, cy, fz);
  const trimR = trimL.clone();
  trimR.position.x = S.cabinetW / 2 - trimT / 2 + 0.02 * k;
  group.add(trimTop, trimBot, trimL, trimR);
  // Small pitched cap.
  const cap = new THREE.Mesh(new THREE.BoxGeometry(S.cabinetW + 0.16 * k, 0.06 * k, S.cabinetD + 0.14 * k), steelDark);
  cap.position.set(0, top + 0.05 * k, 0);
  group.add(cap);

  const W = IS_MOBILE_TIER ? 256 : 1536; // 1.5x texture so the 1.5x face stays as sharp as before
  const H = Math.round((IS_MOBILE_TIER ? 135 : 810) * (SCOREBOARD_DESIGN_H / SCOREBOARD_SCORE_H)); // score face + sponsor fascia
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = IS_MOBILE_TIER ? 1 : 8;
  (tex.userData as { __keepCanvas?: boolean }).__keepCanvas = true;
  const faceW = S.cabinetW - 0.16 * k;
  const faceH = cabinetH - 0.16 * k;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(faceW, faceH), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0, cy, S.cabinetD / 2 + 0.004 * k);
  group.add(face);

  let lastKey = "";
  const stateFromKey = (k: string): GkWarsScoreboardState => {
    if (k === "idle") return null;
    const [a, b, c, d] = k.split("|");
    return { leftLabel: a, rightLabel: b, leftScore: Number(c), rightScore: Number(d) };
  };
  const setState = (st: GkWarsScoreboardState) => {
    const key = st ? st.leftLabel + "|" + st.rightLabel + "|" + st.leftScore + "|" + st.rightScore : "idle";
    if (key === lastKey) return; // redraw only when the score / teams actually change
    lastKey = key;
    drawScoreboard(g, W, H, st);
    tex.needsUpdate = true;
  };
  setState(null);
  const repaint = () => {
    drawScoreboard(g, W, H, stateFromKey(lastKey));
    tex.needsUpdate = true;
  };
  // Load sponsor logos asynchronously and repaint once each one arrives, so the advert
  // appears even when the first scoreboard draw happened before the image finished loading.
  SCOREBOARD_ADVERTS.forEach((ad, i) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      scoreboardAdvertImages[i] = img;
      repaint();
    };
    img.src = ad.src;
    if (img.complete && img.naturalWidth) {
      scoreboardAdvertImages[i] = img;
      repaint();
    }
  });
  // Repaint once the web fonts finish loading so the first paint is not a fallback face.
  const fonts = (document as any).fonts;
  if (fonts && fonts.ready && fonts.ready.then) {
    fonts.ready.then(() => {
      repaint();
    });
  }

  return { group, setState };
}

/**
 * Modern pro soccer referee jersey (GKH-192 redesign): bright referee yellow with a fine tonal
 * texture, a black polo collar with a short placket, narrow black side panels, two subtle
 * stitched chest pockets and a small referee crest on the left chest. Painted into one crisp
 * 1024x1024 canvas that wraps the torso, so there is no extra stripe / pocket / collar geometry.
 * u = 0.5 is the centre front (the torso mesh is turned so the cylinder's UV seam sits at the
 * centre back); canvas y = 0 is the top (neck) edge of the shirt.
 */
/** GKH-213 (Billy, t723u): charcoal referee shirt, clearly distinct from Clean Sheet FC gold and every team kit. */
export const REFEREE_SHIRT = "#2b2f34";

function makeRefereeJerseyTexture(): THREE.CanvasTexture {
  const S = 1024;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const g = cv.getContext("2d")!;
  const YELLOW = REFEREE_SHIRT; // GKH-213: charcoal shirt (was referee yellow #f5cf1c)
  const YELLOW_DK = "#c9cdd2"; // light piping on the charcoal shirt
  const BLACK = "#eceae4"; // collar, side panels and crest: off-white on charcoal
  const STITCH = "rgba(200, 204, 210, 0.5)";
  // Body-space mapping: torso spans y 0.84..1.46 (0.62 m); around the body u runs over the
  // perimeter. xFrontM converts a body-frame x (m) on the chest to canvas px.
  const yPx = (y: number) => ((1.46 - y) / 0.62) * S;
  const uOf = (x: number, y: number, back = false) => {
    const t = Math.max(0, Math.min(1, (y - 0.84) / 0.62));
    const r = 0.16 + 0.03 * t;
    const rx = r * 1.05;
    const rz = r * 0.72;
    const q = Math.max(0, 1 - (x * x) / (rx * rx));
    const z = (back ? -1 : 1) * rz * Math.sqrt(q);
    // local cylinder angle before the mesh's PI turn: theta = atan2(xLocal, zLocal), local = -body
    let th = Math.atan2(-x, -z);
    if (th < 0) th += Math.PI * 2;
    return th / (Math.PI * 2);
  };
  const xPx = (x: number, y: number, back = false) => uOf(x, y, back) * S;

  // Base cloth + fine tonal vertical knit texture (subtle, tone-on-tone).
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 4) {
    g.fillStyle = (x / 4) % 2 === 0 ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.08)";
    g.fillRect(x, 0, 2, S);
  }
  // Soft shading toward the sides / under the arms for a little roundness.
  for (const uc of [0.25, 0.75]) {
    const grd = g.createLinearGradient((uc - 0.12) * S, 0, (uc + 0.12) * S, 0);
    grd.addColorStop(0, "rgba(0, 0, 0, 0)");
    grd.addColorStop(0.5, "rgba(0, 0, 0, 0.14)");
    grd.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = grd;
    g.fillRect((uc - 0.12) * S, 0, 0.24 * S, S);
  }

  // Black side panels (narrow, at the body's left/right sides u ~ 0.25 / 0.75) with thin yellow piping.
  for (const uc of [0.25, 0.75]) {
    const cx = uc * S;
    g.fillStyle = BLACK;
    g.fillRect(cx - 11, yPx(1.36), 22, S - yPx(1.36));
    g.fillStyle = YELLOW_DK;
    g.fillRect(cx - 15, yPx(1.36), 3, S - yPx(1.36));
    g.fillRect(cx + 12, yPx(1.36), 3, S - yPx(1.36));
  }

  // Chest pockets (both breasts): subtle stitched patch with a flap, tone-on-tone.
  const pocket = (cx: number) => {
    const w = 0.066;
    const top = 1.295;
    const bot = 1.215;
    const L = xPx(cx - w / 2, top);
    const R = xPx(cx + w / 2, top);
    const T = yPx(top);
    const B = yPx(bot);
    g.fillStyle = "rgba(20, 22, 25, 0.55)";
    g.fillRect(L, T, R - L, B - T);
    // pointed pocket bottom
    g.beginPath();
    g.moveTo(L, B - 1);
    g.lineTo((L + R) / 2, B + (R - L) * 0.22);
    g.lineTo(R, B - 1);
    g.closePath();
    g.fill();
    // flap
    g.fillStyle = "rgba(52, 57, 63, 0.95)";
    g.beginPath();
    g.moveTo(L - 2, T);
    g.lineTo(R + 2, T);
    g.lineTo(R + 2, T + 12);
    g.lineTo((L + R) / 2, T + 24);
    g.lineTo(L - 2, T + 12);
    g.closePath();
    g.fill();
    // stitching
    g.strokeStyle = STITCH;
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath();
    g.moveTo(L + 4, T + 26);
    g.lineTo(L + 4, B - 2);
    g.lineTo((L + R) / 2, B + (R - L) * 0.22 - 5);
    g.lineTo(R - 4, B - 2);
    g.lineTo(R - 4, T + 26);
    g.stroke();
    g.beginPath();
    g.moveTo(L, T + 12);
    g.lineTo((L + R) / 2, T + 23);
    g.lineTo(R, T + 12);
    g.stroke();
    g.setLineDash([]);
    // flap button
    g.fillStyle = BLACK;
    g.beginPath();
    g.arc((L + R) / 2, T + 15, 3, 0, Math.PI * 2);
    g.fill();
  };
  pocket(-0.083);
  pocket(0.083);

  // Referee crest on the left chest (referee's left = body +x), sitting on the pocket flap.
  {
    const cx = xPx(0.083, 1.33);
    const cy = yPx(1.333);
    const w = 30;
    const h = 38;
    g.fillStyle = BLACK;
    g.beginPath();
    g.moveTo(cx - w / 2, cy - h / 2);
    g.lineTo(cx + w / 2, cy - h / 2);
    g.lineTo(cx + w / 2, cy + h * 0.1);
    g.quadraticCurveTo(cx + w / 2, cy + h / 2, cx, cy + h / 2);
    g.quadraticCurveTo(cx - w / 2, cy + h / 2, cx - w / 2, cy + h * 0.1);
    g.closePath();
    g.fill();
    g.strokeStyle = "#c9cdd2";
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = "#1f2226";
    g.font = "bold 15px Arial, Helvetica, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("REF", cx, cy - 3);
    g.fillStyle = "#c9cdd2";
    g.fillRect(cx - 9, cy + 8, 18, 2);
  }

  // Black polo collar: a neat band around the neckline, two folded collar leaves whose tips
  // point down-inward to a shallow V at the centre front, and a short placket with two buttons.
  {
    const cf = S / 2; // centre front
    const bandBot = yPx(1.438);
    g.fillStyle = BLACK;
    g.fillRect(0, 0, S, bandBot);
    // collar leaves (canvas px; ~1.2 px per mm across the chest)
    const leaf = (sx: number) => {
      const X = (dx: number) => cf + sx * dx;
      g.beginPath();
      g.moveTo(X(104), bandBot - 6);
      g.lineTo(X(112), bandBot + 44);
      g.lineTo(X(62), bandBot + 104); // collar tip
      g.lineTo(X(15), bandBot + 58);
      g.lineTo(X(34), bandBot - 6);
      g.closePath();
      g.fill();
      // fine edge stitch just inside the leaf outline
      g.strokeStyle = "rgba(120, 112, 96, 0.75)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X(106), bandBot + 42);
      g.lineTo(X(62), bandBot + 96);
      g.lineTo(X(21), bandBot + 58);
      g.stroke();
    };
    leaf(-1);
    leaf(1);
    // placket
    g.fillStyle = BLACK;
    g.fillRect(cf - 15, bandBot + 56, 30, 88);
    g.fillStyle = "#d8d4ca";
    for (const dy of [80, 122]) {
      g.beginPath();
      g.arc(cf, bandBot + dy, 3.4, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Hem: thin darker band with a stitch line at the bottom edge.
  g.fillStyle = "rgba(0, 0, 0, 0.35)";
  g.fillRect(0, S - 16, S, 16);
  g.strokeStyle = STITCH;
  g.lineWidth = 2;
  g.setLineDash([6, 4]);
  g.beginPath();
  g.moveTo(0, S - 20);
  g.lineTo(S, S - 20);
  g.stroke();
  g.setLineDash([]);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Referee short sleeves: referee yellow knit with a clean black cuff band at the hem. */
function makeRefereeSleeveTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  g.fillStyle = REFEREE_SHIRT;
  g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 4) {
    g.fillStyle = (x / 4) % 2 === 0 ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.08)";
    g.fillRect(x, 0, 2, H);
  }
  // white cuff: canvas bottom = sleeve hem (uv v = 0)
  g.fillStyle = "#eceae4";
  g.fillRect(0, H - 70, W, 70);
  g.fillStyle = "#c9cdd2";
  g.fillRect(0, H - 78, W, 6);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * Builds:
 *  1. Permanently open double glass doors on the right glass wall (s = DOOR_S0..DOOR_S1)
 *     plus the "Goalkeeper Wars / ←" museum sign right beside the opening.
 *  2. Stone/gravel landscaped outdoor pathway exiting the doors, circling the fountain/pond,
 *     and looping completely around the main outdoor field on the right.
 *  3. A friendly 3D tournament organizer holding a clipboard standing on the grass apron
 *     beside the main field's near (visitor-side) touchline, right where the straight
 *     walkway from the Hall doors reaches the sideline.
 */
// ---------------------------------------------------------------------------
// GKH-213 (Billy, t723u): "Add a simple bleacher (5 rows going up) on the backside of the
// main field that the user can go up to watch. It should wrap around the scoreboard."
// Outdoor-local frame: pitch centre (-15, 33), far perimeter walkway outer edge z = 47.75,
// scoreboard at (-15, 48.75) facing -z (cabinet 4.05 m wide, posts at x = -16.5 / -13.5,
// cabinet bottom 1.9 m). The bleacher stands just behind the far walkway and wraps the
// scoreboard in a U: two 5-row wings flanking it, joined by a rear deck behind it at the
// top-row height. The centre channel in front of the scoreboard stays open from the ground,
// so the scoreboard face is never obstructed from the pitch and the posts are clear.
// Access: a stepped stair at each outer end climbs the five 0.30 m rows.
// ---------------------------------------------------------------------------
export const GK_WARS_BLEACHER = {
  xMin: -27.0,
  xMax: -3.0,
  zFront: 47.75,
  tread: 0.72,
  rows: 5,
  rise: 0.3,
  rearDeckDepth: 0.8,
  /** Centre channel (open, ground level) around the scoreboard. */
  gapHalf: 2.6,
  cx: -15,
  /** Stair width at each outer end. */
  stairW: 1.3,
  stairStepsPerRow: 2,
  railH: 1.0,
  get zRowsBack() {
    return this.zFront + this.rows * this.tread; // 51.55
  },
  get zBack() {
    return this.zRowsBack + this.rearDeckDepth; // 52.35
  },
  get topY() {
    return this.rows * this.rise; // 1.50
  },
};

type BL = typeof GK_WARS_BLEACHER;

/** Footprint of the bleacher structure incl. end stairs (outdoor local). */
export function inGkWarsBleacherFootprint(x: number, z: number): boolean {
  const B = GK_WARS_BLEACHER;
  return x >= B.xMin - B.stairW && x <= B.xMax + B.stairW && z >= B.zFront && z <= B.zBack;
}

// GKH-244 (Billy, t795u): "the stands are too difficult to walk. i want them easier to walk on".
//  - Eye height on the bleacher is now one continuous eased ramp in z (0 at the front lip, the
//    row-centre height on each row, top height on the rear deck), shared by the rows and both end
//    stairs, instead of 0.30 m / 0.15 m step snaps and a stair/row mismatch.
//  - The outer side rails of the end stairs had no collision at all (walk straight off the side
//    from up to 1.5 m), and the 0.12 m back-rail strip could be skipped by one long frame step
//    (0.2075 m at dt = 0.05 s), dropping 1.5 m behind the stands. Guard bands now sit OUTSIDE the
//    structure (lawn side), thicker than one max frame step, so the full stair width and rear deck
//    depth stay walkable.
//  - The centre channel around the scoreboard is open ground again (walk round the posts / under
//    the 1.9 m cabinet), separated from the raised wings and rear deck by guard bands.
export const GK_WARS_BLEACHER_GUARD = 0.3;

const smooth01 = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/** Continuous bleacher walking height (m) as a function of outdoor-local z. */
export function gkWarsBleacherRampY(z: number): number {
  const B = GK_WARS_BLEACHER;
  const zr = z - B.zFront;
  const depth = B.rows * B.tread;
  if (zr <= 0) return 0;
  if (zr >= depth) return B.topY;
  // knots: front lip at ground, centre of each row at that row's tread height, back of rows at top.
  let a = 0;
  let ha = 0;
  for (let k = 0; k <= B.rows; k++) {
    const b = k < B.rows ? (k + 0.5) * B.tread : depth;
    const hb = Math.min(k + 1, B.rows) * B.rise;
    if (zr <= b) return ha + (hb - ha) * smooth01((zr - a) / (b - a));
    a = b;
    ha = hb;
  }
  return B.topY;
}

/**
 * Walkable floor height (m) of the bleacher at outdoor-local (x, z), or null when the point is
 * not on a walkable bleacher surface (outside, guard bands, rails).
 */
export function gkWarsBleacherFloorLocal(x: number, z: number): number | null {
  const B: BL = GK_WARS_BLEACHER;
  if (z < B.zFront || z > B.zBack) return null;
  const G = GK_WARS_BLEACHER_GUARD;
  const inRearDeck = z >= B.zRowsBack;
  const gL = B.cx - B.gapHalf;
  const gR = B.cx + B.gapHalf;
  const y = gkWarsBleacherRampY(z);
  // end stairs (full width; the side rails are guarded from outside)
  if ((x >= B.xMin - B.stairW && x <= B.xMin) || (x >= B.xMax && x <= B.xMax + B.stairW)) return y;
  if (x < B.xMin || x > B.xMax) return null;
  const inGap = x > gL && x < gR;
  if (inGap) {
    if (inRearDeck) return B.topY;
    // ground-level centre channel, with guard bands against the raised rear deck and wing edges
    if (z >= B.zRowsBack - G) return null;
    if (x < gL + G || x > gR - G) return null;
    return 0;
  }
  return inRearDeck ? B.topY : y;
}

/**
 * GKH-244: guard bands on the lawn just outside the bleacher's outer side rails and back rail, and
 * at the ground-level foot of the rear deck inside the centre channel. Outdoor local.
 */
export function inGkWarsBleacherGuard(x: number, z: number): boolean {
  const B = GK_WARS_BLEACHER;
  const G = GK_WARS_BLEACHER_GUARD;
  const oL = B.xMin - B.stairW;
  const oR = B.xMax + B.stairW;
  if (z >= B.zFront && z <= B.zBack + G) {
    if (x >= oL - G && x < oL) return true;
    if (x > oR && x <= oR + G) return true;
  }
  if (x >= oL - G && x <= oR + G && z > B.zBack && z <= B.zBack + G) return true;
  return false;
}

export function buildGkWarsBleacher(): THREE.Group {
  const B = GK_WARS_BLEACHER;
  const g = new THREE.Group();
  g.name = "gk-wars-bleacher";
  const steel = new THREE.MeshBasicMaterial({ color: 0x4a4038 }); // warm brushed steel / dark bronze
  const steelDark = new THREE.MeshBasicMaterial({ color: 0x2e2823 });
  const plank = new THREE.MeshBasicMaterial({ color: 0x8a6440 }); // warm walnut / cedar bench planks
  const plankEdge = new THREE.MeshBasicMaterial({ color: 0x6f4f31 });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, name: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.name = name;
    g.add(mesh);
    return mesh;
  };
  const gL = B.cx - B.gapHalf;
  const gR = B.cx + B.gapHalf;
  const wings: [number, number][] = [
    [B.xMin, gL],
    [gR, B.xMax],
  ];
  // 5 stepped rows per wing: closed riser + seat/tread plank on top, side stringers.
  for (const [x0, x1] of wings) {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    for (let i = 0; i < B.rows; i++) {
      const y = (i + 1) * B.rise;
      const z0 = B.zFront + i * B.tread;
      const zc = z0 + B.tread / 2;
      box(w, y - 0.06, B.tread - 0.02, steel, cx, (y - 0.06) / 2, zc, "bleacher-riser");
      box(w, 0.06, B.tread, plank, cx, y - 0.03, zc, "bleacher-tread");
      box(w, 0.012, 0.03, plankEdge, cx, y + 0.004, z0 + 0.015, "bleacher-tread-nose");
    }
  }
  // Rear deck behind the scoreboard, full width at top height, joining both wings.
  {
    const d = B.rearDeckDepth;
    const zc = B.zRowsBack + d / 2;
    const w = B.xMax - B.xMin;
    box(w, B.topY - 0.06, d - 0.02, steel, B.cx, (B.topY - 0.06) / 2, zc, "bleacher-rear-deck-riser");
    box(w, 0.06, d, plank, B.cx, B.topY - 0.03, zc, "bleacher-rear-deck");
  }
  // End stairs: half-rise steps, two per row.
  for (const [x0, x1] of [
    [B.xMin - B.stairW, B.xMin],
    [B.xMax, B.xMax + B.stairW],
  ] as [number, number][]) {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    const n = B.rows * B.stairStepsPerRow;
    const sd = B.tread / B.stairStepsPerRow;
    for (let j = 0; j < n; j++) {
      const y = (j + 1) * (B.rise / B.stairStepsPerRow);
      const zc = B.zFront + (j + 0.5) * sd;
      box(w, y - 0.04, sd - 0.01, steelDark, cx, (y - 0.04) / 2, zc, "bleacher-stair-riser");
      box(w, 0.04, sd, plank, cx, y - 0.02, zc, "bleacher-stair-tread");
    }
    box(w, B.topY - 0.06, B.rearDeckDepth - 0.02, steel, cx, (B.topY - 0.06) / 2, B.zRowsBack + B.rearDeckDepth / 2, "bleacher-stair-landing");
    box(w, 0.06, B.rearDeckDepth, plank, cx, B.topY - 0.03, B.zRowsBack + B.rearDeckDepth / 2, "bleacher-stair-landing-tread");
  }
  // Rails: low dark-bronze rails with posts on the outer sides, along the centre channel edges,
  // and along the back of the rear deck.
  const rail = (x0: number, z0: number, x1: number, z1: number, baseY: number, name: string) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const top = box(horiz ? len : 0.05, 0.05, horiz ? 0.05 : len, steel, (x0 + x1) / 2, baseY + B.railH, (z0 + z1) / 2, name);
    void top;
    const mid = box(horiz ? len : 0.03, 0.03, horiz ? 0.03 : len, steel, (x0 + x1) / 2, baseY + B.railH * 0.52, (z0 + z1) / 2, name + "-mid");
    void mid;
    const posts = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      box(0.06, B.railH, 0.06, steelDark, x0 + (x1 - x0) * t, baseY + B.railH / 2, z0 + (z1 - z0) * t, name + "-post");
    }
  };
  const zB = B.zBack - 0.06;
  // back rail across the whole rear (incl. end stair landings)
  rail(B.xMin - B.stairW, zB, B.xMax + B.stairW, zB, B.topY, "bleacher-back-rail");
  // outer side rails of the end stairs (stepped base approximated by per-row segments)
  for (const sx of [B.xMin - B.stairW + 0.04, B.xMax + B.stairW - 0.04]) {
    for (let i = 0; i < B.rows; i++) {
      rail(sx, B.zFront + i * B.tread, sx, B.zFront + (i + 1) * B.tread, (i + 1) * B.rise, "bleacher-side-rail");
    }
    rail(sx, B.zRowsBack, sx, zB, B.topY, "bleacher-side-rail");
  }
  // centre-channel rails on the inner edges of both wings
  for (const gx of [gL - 0.05, gR + 0.05]) {
    for (let i = 0; i < B.rows; i++) {
      rail(gx, B.zFront + i * B.tread, gx, B.zFront + (i + 1) * B.tread, (i + 1) * B.rise, "bleacher-gap-rail");
    }
  }
  return g;
}

export function buildGkWarsOutdoor(
  frameAt: FrameFn,
  ceiling: number,
  outFrame: OutdoorFrame,
  extraBuildingBlocked?: (wx: number, wz: number) => boolean,
  hillRoadBlockedWorld?: (wx: number, wz: number) => boolean,
): GkWarsOutdoorResult {
  const root = new THREE.Group();
  root.name = "gk-wars-outdoor";

  // ---------------------------------------------------------------------------
  // 1. Permanently open double glass doors + architectural signage (world space)
  // ---------------------------------------------------------------------------
  const f0 = frameAt(DOOR_S0);
  const f1 = frameAt(DOOR_S1);
  const p0 = new THREE.Vector3(f0.right.x, 0, f0.right.z);
  const p1 = new THREE.Vector3(f1.right.x, 0, f1.right.z);
  const doorWidth = p0.distanceTo(p1);
  const wallDir = p1.clone().sub(p0).normalize(); // along increasing s
  const wallYaw = Math.atan2(wallDir.x, wallDir.z);
  // Outward normal (pointing out of the hall into the grounds)
  const midF = frameAt((DOOR_S0 + DOOR_S1) / 2);
  const outNormal = new THREE.Vector3(-midF.lx, 0, -midF.lz).normalize();
  const doorMid = p0.clone().add(p1).multiplyScalar(0.5);

  const frameMat = new THREE.MeshBasicMaterial({ color: 0x2c2825 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xc49c56 });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xcfe0e4,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const DOOR_H = 2.66;
  const leafW = doorWidth * 0.46;

  // Transom bar & glass above the doors so the opening integrates cleanly with the glass wall
  const transomBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, doorWidth + 0.04), frameMat);
  transomBar.position.set(doorMid.x, DOOR_H, doorMid.z);
  transomBar.rotation.y = wallYaw;
  root.add(transomBar);

  const transomH = ceiling - DOOR_H - 0.04;
  if (transomH > 0.08) {
    const transomGlass = new THREE.Mesh(new THREE.PlaneGeometry(doorWidth, transomH), glassMat);
    transomGlass.position.set(doorMid.x, DOOR_H + transomH / 2, doorMid.z);
    transomGlass.rotation.y = wallYaw + Math.PI / 2;
    transomGlass.renderOrder = 2;
    root.add(transomGlass);
  }

  // Jamb posts at both sides of the doorway
  for (const pt of [p0, p1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, ceiling, 0.09), frameMat);
    post.position.set(pt.x, ceiling / 2, pt.z);
    post.rotation.y = wallYaw;
    root.add(post);
  }

  // Threshold brass/stone sill strip flush with floor.
  // GKH-336 (Billy t1075u): the strip used to run doorWidth + 0.14, i.e. 2.5 cm past the outer
  // face of each 9 cm jamb post, so pale tabs stuck out past both jambs onto the indoor floor and
  // the strip (top y = 0.012) crossed in front of the jamb feet and the sill-rail ends, biting
  // notches out of the jamb-to-bottom-rail joints. It now spans exactly the clear opening
  // between the jamb inner faces (jamb posts are 0.09 m square, centred on the doorway ends).
  const threshold = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.014, doorWidth - 0.09),
    new THREE.MeshBasicMaterial({ color: 0xd9cbb1 }),
  );
  threshold.position.set(doorMid.x, 0.005, doorMid.z);
  threshold.rotation.y = wallYaw;
  root.add(threshold);

  // Two permanently open glass door leaves swung wide outward (~108 degrees)
  const buildDoorLeaf = (hingePt: THREE.Vector3, dirSign: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingePt.x, 0, hingePt.z);
    // Align pivot local +z along wallDir * dirSign, then swing outward around Y
    const baseYaw = Math.atan2(wallDir.x * dirSign, wallDir.z * dirSign);
    // Check which sign swings outward toward outNormal
    const testRot = baseYaw + (dirSign === 1 ? -1.86 : 1.86);
    const swungDir = new THREE.Vector3(Math.sin(testRot), 0, Math.cos(testRot));
    const swingAngle = swungDir.dot(outNormal) > 0 ? testRot : baseYaw + (dirSign === 1 ? 1.86 : -1.86);
    pivot.rotation.y = swingAngle;

    const leaf = new THREE.Group();
    // Stile + rail perimeter frame
    const stileA = new THREE.Mesh(new THREE.BoxGeometry(0.055, DOOR_H - 0.04, 0.065), frameMat);
    stileA.position.set(0, (DOOR_H - 0.04) / 2, 0.035);
    const stileB = new THREE.Mesh(new THREE.BoxGeometry(0.055, DOOR_H - 0.04, 0.065), frameMat);
    stileB.position.set(0, (DOOR_H - 0.04) / 2, leafW - 0.035);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, leafW), frameMat);
    topRail.position.set(0, DOOR_H - 0.06, leafW / 2);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, leafW), frameMat);
    botRail.position.set(0, 0.07, leafW / 2);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.12, DOOR_H - 0.24), glassMat);
    pane.position.set(0, DOOR_H / 2 + 0.03, leafW / 2);
    pane.rotation.y = Math.PI / 2;
    pane.renderOrder = 3;

    // Brushed brass pull handles on both sides of the leaf
    for (const sx of [-0.055, 0.055]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.42, 8), brassMat);
      handle.position.set(sx, 1.08, leafW - 0.12);
      leaf.add(handle);
      for (const hy of [0.91, 1.25]) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.02), brassMat);
        stand.position.set(sx * 0.55, hy, leafW - 0.12);
        leaf.add(stand);
      }
    }

    leaf.add(stileA, stileB, topRail, botRail, pane);
    pivot.add(leaf);
    root.add(pivot);
  };
  buildDoorLeaf(p0, 1);
  buildDoorLeaf(p1, -1);

  // Architectural sign right beside the open doors (on the s < DOOR_S0 right jamb when facing the glass wall)
  // so the "←" arrow points directly into the open double glass doors!
  const signTex = makeSignTexture();
  const signF = frameAt(DOOR_S0 - 0.38);
  const signGroup = new THREE.Group();
  const signPos = new THREE.Vector3(signF.right.x, 1.56, signF.right.z).addScaledVector(outNormal, -0.16);
  signGroup.position.copy(signPos);
  // Face inward toward the lobby (-outNormal)
  signGroup.rotation.y = Math.atan2(-outNormal.x, -outNormal.z);

  const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.036), frameMat);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.48),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signFace.position.z = 0.02;
  // Sleek brass mounting post to floor so the plaque stands cleanly beside the glass jamb
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.32, 10), frameMat);
  signPost.position.set(0, -0.9, -0.01);
  const signBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 14), brassMat);
  signBase.position.set(0, -1.55, -0.01);
  signGroup.add(signBack, signFace, signPost, signBase);
  root.add(signGroup);

  // Overhead lintel sign above the open doors (visible from both inside lobby and outside pathway)
  const lintelTex = makeLintelTexture();
  const lintelMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.36, 0.05),
    [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      new THREE.MeshBasicMaterial({ map: lintelTex }), // +z local = indoor face (kept)
      frameMat, // -z local = outdoor face: Billy (t723u) asked to remove the outdoor sign
    ],
  );
  lintelMesh.position.set(doorMid.x, DOOR_H + 0.24, doorMid.z);
  lintelMesh.rotation.y = Math.atan2(-outNormal.x, -outNormal.z);
  root.add(lintelMesh);

  // ---------------------------------------------------------------------------
  // 2. Landscaped Outdoor Pathway (in outFrame local coordinates)
  // ---------------------------------------------------------------------------
  const outGroup = new THREE.Group();
  outGroup.position.set(outFrame.origin.x, 0, outFrame.origin.z);
  outGroup.rotation.y = outFrame.yaw;
  root.add(outGroup);

  // Continuous stone-paver walkway: one merged union footprint with a tileable
  // honed-limestone paver texture and 3D curb only along the outer grass edges
  // (replaces the old stack of beige strips with crossing curb rings).
  const doorLoc = outFrame.toLocal(doorMid.x, doorMid.z);
  const ORG_LX = -13.4;
  const ORG_LZ = 14.2;
  const FX_MIN = -38.4;
  const FX_MAX = 8.4;
  const FZ_MIN = 20.6;
  const FZ_MAX = 45.8;
  outGroup.add(buildOutdoorPaving(doorLoc));

  const scoreboard = buildGkWarsScoreboard(outFrame);
  root.add(scoreboard.group);

  // GKH-213: 5-row walkable bleacher on the backside of the main field, wrapping the scoreboard.
  outGroup.add(buildGkWarsBleacher());

  // Subtle low wooden/stone viewing benches along the near sideline facing the field
  const benchWood = new THREE.MeshBasicMaterial({ color: 0x7b5b3e });
  const benchLeg = new THREE.MeshBasicMaterial({ color: 0x3b352f });
  for (const bx of [-22, -8]) {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, FZ_MIN - 1.55);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.48), benchWood);
    seat.position.y = 0.44;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.42), benchLeg);
    legL.position.set(-0.85, 0.21, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.42), benchLeg);
    legR.position.set(0.85, 0.21, 0);
    bGroup.add(seat, legL, legR);
    outGroup.add(bGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. Tournament Organizer with a Clipboard (between main field & Hall of Fame)
  // ---------------------------------------------------------------------------
  // Stand on the grass apron just outside the visitor-side (near) touchline, immediately
  // to the right of where the straight walkway from the doors meets the near sideline,
  // so visitors walking straight out of the Hall see the organizer and can walk right up.
  const ORG_STAND_LX = -22.8;
  const ORG_STAND_LZ = 22.55;
  const orgWorld = outFrame.toWorld(ORG_STAND_LX, ORG_STAND_LZ);
  const orgGroup = new THREE.Group();
  orgGroup.position.set(orgWorld.x, 0, orgWorld.z);
  // Face the spot where the approach walkway meets the near sideline (arriving visitors),
  // turned slightly toward the field... then turned 90 degrees so the referee faces the
  // visitors walking up the straight approach walkway from the Hall doors (Billy, t650u).
  const arriveWorld = outFrame.toWorld(-26.47, 20.6);
  const arriveYaw = Math.atan2(arriveWorld.x - orgWorld.x, arriveWorld.z - orgWorld.z);
  const fieldPt = outFrame.toWorld(ORG_STAND_LX, ORG_STAND_LZ + 1);
  const fieldYaw = Math.atan2(fieldPt.x - orgWorld.x, fieldPt.z - orgWorld.z);
  let yawDelta = fieldYaw - arriveYaw;
  while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
  while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
  const orgBaseYaw = arriveYaw + yawDelta * 0.25 - Math.PI / 2;
  orgGroup.rotation.y = orgBaseYaw;
  // Soft daylight so the organizer's lit medium-walnut wooden head and hands read warmly.
  // (Only Lambert materials respond; the outdoor MeshBasicMaterial scenery is unaffected.)
  const orgHemi = new THREE.HemisphereLight(0xfff4e2, 0x8f9a6a, 1.45);
  const orgSun = new THREE.DirectionalLight(0xfff1dc, 1.35);
  orgSun.position.set(orgWorld.x - 4, 10, orgWorld.z - 6);
  orgSun.target.position.set(orgWorld.x, 1, orgWorld.z);
  orgGroup.add(orgHemi, orgSun, orgSun.target);

  const skinMat = gkWarsWoodMaterial(); // hairless walnut turned wood, same tone as the players
  
  // Modern soccer referee kit: referee-yellow jersey with black polo collar, black trim and cuffs,
  // black shorts and black socks with white turnover bands.
  const shirtMat = new THREE.MeshBasicMaterial({ map: makeRefereeJerseyTexture() });
  const sleeveMat = new THREE.MeshBasicMaterial({ map: makeRefereeSleeveTexture() });
  const refBlackMat = new THREE.MeshBasicMaterial({ color: 0x171614 });
  const sockBandMat = new THREE.MeshBasicMaterial({ color: 0xf1efe9 });
  const lanyardMat = new THREE.MeshBasicMaterial({ color: 0x1a1917 });
  const whistleMat = new THREE.MeshBasicMaterial({ color: 0xc9ced3 }); // brushed silver pea whistle
  const shoeMat = new THREE.MeshBasicMaterial({ color: 0x211d1a });
  const woodMat = new THREE.MeshBasicMaterial({ color: 0x8d5e35 });
  const clipMetal = new THREE.MeshBasicMaterial({ color: 0xc9a35a });

  const body = new THREE.Group();
  orgGroup.add(body);

  // Legs: black referee shorts, black knee-high socks with a white turnover band, black boots
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.19, 0.16, 20), refBlackMat);
  shorts.name = "referee-shorts-waist";
  shorts.position.y = 0.8;
  shorts.scale.set(1.05, 1, 0.8);
  body.add(shorts);
  // Each leg hangs from a hip pivot (top of the shorts, y = 0.86) so the referee can take an
  // articulated walking stride; at rest (pivot rotation 0) the pose is exactly as before.
  const HIP_Y = 0.86;
  const legPivots: THREE.Group[] = [];
  for (const sx of [-0.1, 0.1]) {
    const hip = new THREE.Group();
    hip.name = "referee-hip";
    hip.position.set(sx, HIP_Y, 0);
    const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.08, 0.32, 12), refBlackMat);
    shortLeg.name = "referee-shorts";
    shortLeg.position.set(0, 0.7 - HIP_Y, 0);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.47, 12), refBlackMat);
    sock.name = "referee-sock";
    sock.position.set(0, 0.305 - HIP_Y, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.067, 0.035, 12), sockBandMat);
    band.name = "referee-sock-band";
    band.position.set(0, 0.522 - HIP_Y, 0);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), shoeMat);
    shoe.position.set(0, 0.035 - HIP_Y, 0.045);
    hip.add(shortLeg, sock, band, shoe);
    body.add(hip);
    legPivots.push(hip);
  }

  // Torso: referee jersey. Turned half a turn so the cylinder's UV seam (u = 0/1) sits at the
  // centre back and the printed collar / pockets / crest (centred on u = 0.5) face the front.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.62, 48), shirtMat);
  torso.name = "referee-shirt";
  torso.position.y = 1.15;
  torso.rotation.y = Math.PI;
  torso.scale.set(1.05, 1, 0.72);
  // Smooth black collar band around the base of the neck (the polo collar itself is printed).
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.084, 0.045, 32), refBlackMat);
  collar.name = "referee-collar";
  collar.position.y = 1.465;
  collar.scale.set(1.05, 1, 0.85);
  body.add(torso, collar);

  // Whistle on a thin dark lanyard around the neck, hanging over the upper chest
  const lanyard = new THREE.Group();
  lanyard.name = "referee-lanyard";
  const neckLoop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.0055, 6, 24), lanyardMat);
  neckLoop.rotation.x = Math.PI / 2;
  neckLoop.position.set(0, 1.475, 0);
  neckLoop.scale.set(1, 1.0, 1);
  lanyard.add(neckLoop);
  // Cords leave the neck loop at the sides of the collar, come forward over the collar's
  // front edge, then run down the striped chest (just proud of the shirt) to the whistle.
  const cordPts = (sx: number) => [
    new THREE.Vector3(sx * 0.058, 1.474, 0.036),
    new THREE.Vector3(sx * 0.05, 1.466, 0.078),
    new THREE.Vector3(sx * 0.038, 1.43, 0.143),
    new THREE.Vector3(sx * 0.02, 1.395, 0.143),
    new THREE.Vector3(sx * 0.006, 1.366, 0.149),
  ];
  for (const sxx of [-1, 1]) {
    const pts = cordPts(sxx);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dir = b.clone().sub(a);
      const len = dir.length();
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, len + 0.004, 6), lanyardMat);
      cord.name = "referee-lanyard-cord";
      cord.position.copy(a).add(b).multiplyScalar(0.5);
      cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      lanyard.add(cord);
    }
  }
  const whistle = new THREE.Group();
  whistle.name = "referee-whistle";
  whistle.position.set(0, 1.338, 0.149);
  const wBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.04, 14), whistleMat);
  wBarrel.rotation.z = Math.PI / 2; // barrel across the chest
  const wMouth = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.009, 0.024), whistleMat);
  wMouth.position.set(0.0, 0.017, -0.002);
  const wRing = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.002, 6, 12), whistleMat);
  wRing.position.set(0, 0.021, 0);
  whistle.add(wBarrel, wMouth, wRing);
  lanyard.add(whistle);
  body.add(lanyard);

  // Head pivot (tracks visitor smoothly)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.54, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.1, 10), skinMat);
  neck.position.y = -0.02;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  head.position.y = 0.09;
  head.scale.set(0.95, 1.06, 0.98);
  // No hair: smooth hairless turned-wood head.
  headPivot.add(neck, head);
  body.add(headPivot);

  // Left arm holding the clipboard in front
  const armL = new THREE.Group();
  armL.position.set(-0.22, 1.38, 0.02);
  const upperL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.3, 20), sleeveMat);
  upperL.name = "referee-sleeve";
  upperL.position.set(0, -0.14, 0.05);
  upperL.rotation.x = -0.4;
  const foreL = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.28, 8), skinMat);
  foreL.position.set(0.08, -0.27, 0.22);
  foreL.rotation.x = -1.25;
  foreL.rotation.z = 0.42;
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
  handL.position.set(0.14, -0.28, 0.34);
  armL.add(upperL, foreL, handL);
  body.add(armL);

  // Right arm holding a pen poised over the clipboard
  const armR = new THREE.Group();
  armR.position.set(0.22, 1.38, 0.02);
  const upperR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.3, 20), sleeveMat);
  upperR.name = "referee-sleeve";
  upperR.position.set(0, -0.14, 0.04);
  upperR.rotation.x = -0.35;
  const foreR = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.27, 8), skinMat);
  foreR.position.set(-0.06, -0.25, 0.2);
  foreR.rotation.x = -1.15;
  foreR.rotation.z = -0.35;
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
  handR.position.set(-0.11, -0.25, 0.31);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.16, 6), clipMetal);
  pen.position.set(-0.12, -0.23, 0.34);
  pen.rotation.x = 0.9;
  pen.rotation.z = 0.35;
  armR.add(upperR, foreR, handR, pen);
  body.add(armR);

  // Wooden Clipboard with bracket sheet & brass clip held prominently in front!
  const clipboard = new THREE.Group();
  clipboard.position.set(-0.02, 1.11, 0.35);
  clipboard.rotation.x = -0.68;
  clipboard.rotation.y = 0.12;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.018), woodMat);
  const sheetTex = makeClipboardSheetTexture();
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.33),
    new THREE.MeshBasicMaterial({ map: sheetTex }),
  );
  sheet.position.z = 0.011;
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.028), clipMetal);
  clip.position.set(0, 0.165, 0.014);
  clipboard.add(board, sheet, clip);
  body.add(clipboard);

  // Invisible click / raycast hit target
  const organizerHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.95, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  organizerHit.position.set(0, 0.98, 0.08);
  organizerHit.userData.exhibit = "gkWars";
  orgGroup.add(organizerHit);
  root.add(orgGroup);

  // ---------------------------------------------------------------------------
  // 4. Outdoor Walkability Polygon Check (smoothly connects lobby -> doors -> pond -> field)
  // ---------------------------------------------------------------------------
  const distToSeg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const abx = bx - ax;
    const abz = bz - az;
    const len2 = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  };

  // GKH-228 (Billy t740u/t744u): "i don't want to be constrained to just the path anymore when
  // i'm outside... the only place i shouldn't be able to walk on outside is the field. but i like
  // being able to stand in the goal". The outdoor grounds are now free-roam: lawn, paving and
  // plaza corners are all walkable. Blocked: outside the grounds perimeter, inside the museum
  // building (except the doorway passage), the fountain basin, solid landscaping (tree curbs,
  // benches, planters, beds), the curved bench-planters, sideline benches, scoreboard, bleacher
  // rails / centre channel, the organizer, the playing pitches, and goal posts / nets (goal
  // interiors stay walkable through the open goal mouth).
  type LP = { x: number; z: number };
  const pipL = (x: number, z: number, poly: LP[]) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
    }
    return c;
  };
  const dsegL = (px: number, pz: number, a: LP, b: LP) => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1e-12;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
    return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
  };
  // Left wall point (hall frameAt exposes only `right` here): mirror of hall.ts halfFor(s, 1).
  const leftWall = (s: number): LP => {
    const f = frameAt(s);
    const ss = (t: number) => {
      const q = Math.min(1, Math.max(0, t));
      return q * q * (3 - 2 * q);
    };
    let h = s <= 4.5 ? 5.35 : s >= 9.2 ? 2.38 : 5.35 + (2.38 - 5.35) * ss((s - 4.5) / 4.7);
    const bump = (q: number) => {
      if (!(q > 5.46 && q < 9.5)) return 0;
      const c = Math.cos((((q - 7.48) / 2.02) * Math.PI) / 2);
      return 2.55 * c * c;
    };
    if (s <= 8.6) h += bump(s);
    else if (s < 10.5) {
      const e0 = bump(8.6);
      const lin = e0 * (1 - (s - 8.6) / 1.9);
      const w1 = ss((s - 8.6) / 0.3);
      h += bump(s) * (1 - w1) + lin * w1;
    }
    if (s > 27.4 && s < 36.2) {
      const c = Math.cos((((s - 31.8) / 4.4) * Math.PI) / 2);
      h += 2.85 * c * c;
    }
    return outFrame.toLocal(f.x + f.lx * h, f.z + f.lz * h);
  };
  // Museum building footprint (outdoor local), same construction as exteriorLandscaping.
  const buildingPolysL: LP[][] = [];
  {
    
    const R = (f: ReturnType<FrameFn>) => outFrame.toLocal(f.right.x, f.right.z);
    const Ls: LP[] = [];
    const Rs: LP[] = [];
    for (let s = -5.88; s <= 57.6 + 1e-6; s += 0.21) {
      const f = frameAt(Math.min(s, 57.6));
      Ls.push(leftWall(Math.min(s, 57.6)));
      Rs.push(R(f));
    }
    buildingPolysL.push([...Ls, ...Rs.reverse()]);
    {
      const a: LP[] = [];
      const b: LP[] = [];
      for (let s = -5.88; s <= -0.42 + 1e-6; s += 0.21) {
        const f = frameAt(Math.min(s, -0.42));
        a.push(leftWall(Math.min(s, -0.42)));
        const l = leftWall(Math.min(s, -0.42));
        const lw = outFrame.toWorld(l.x, l.z);
        const w = outFrame.toLocal(lw.x + f.lx * 3.6, lw.z + f.lz * 3.6);
        b.push(w);
      }
      buildingPolysL.push([...a, ...b.reverse()]);
    }
    {
      const br = { s: 40.5, turn: -1.08, length: 7.6, mouth: 2.55 };
      const door = frameAt(br.s);
      let tx = door.tx * Math.cos(br.turn) + door.lx * Math.sin(br.turn);
      let tz = door.tz * Math.cos(br.turn) + door.lz * Math.sin(br.turn);
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const lx = tz;
      const lz = -tx;
      const jA = frameAt(br.s - br.mouth).right;
      const jB = frameAt(br.s + br.mouth).right;
      const mid = { x: (jA.x + jB.x) / 2, z: (jA.z + jB.z) / 2 };
      const score = (p: LP) => (p.x - mid.x) * lx + (p.z - mid.z) * lz;
      const left0 = score(jA) >= score(jB) ? jA : jB;
      const right0 = left0 === jA ? jB : jA;
      const half = Math.hypot(left0.x - right0.x, left0.z - right0.z) / 2;
      const end = { x: mid.x + tx * (br.length + 0.6), z: mid.z + tz * (br.length + 0.6) };
      const back = { x: mid.x - tx * 1.25, z: mid.z - tz * 1.25 };
      const tl = (p: LP) => outFrame.toLocal(p.x, p.z);
      buildingPolysL.push(
        [
          { x: back.x + lx * half, z: back.z + lz * half },
          { x: end.x + lx * half, z: end.z + lz * half },
          { x: end.x - lx * half, z: end.z - lz * half },
          { x: back.x - lx * half, z: back.z - lz * half },
        ].map(tl),
      );
      const R0 = left0;
      const R1 = { x: mid.x + tx * br.length - lx * half, z: mid.z + tz * br.length - lz * half };
      let ux = R1.x - R0.x;
      let uz = R1.z - R0.z;
      const width = Math.hypot(ux, uz) || 1;
      ux /= width;
      uz /= width;
      let vx = -uz;
      let vz = ux;
      if (vx * lx + vz * lz > 0) {
        vx = -vx;
        vz = -vz;
      }
      const TW = (u: number, v: number): LP => tl({ x: R0.x + ux * u + vx * v, z: R0.z + uz * u + vz * v });
      let depth = 0;
      let uBL = 0;
      for (let i = 0; i <= 22; i++) {
        const s = 37.95 + ((27.75 - 37.95) * i) / 22;
        const f = frameAt(s);
        const wx = f.right.x - f.lx * 0.2;
        const wz = f.right.z - f.lz * 0.2;
        const v = (wx - R0.x) * vx + (wz - R0.z) * vz;
        if (i === 22) {
          depth = v;
          uBL = (wx - R0.x) * ux + (wz - R0.z) * uz;
        }
      }
      buildingPolysL.push([TW(-0.6, -0.6), TW(width + 0.6, -0.6), TW(width + 0.6, depth + 0.6), TW(uBL - 0.6, depth + 0.6)]);
    }
  }
  const rotF = frameAt(57.6);
  const rotCL = outFrame.toLocal(rotF.x + rotF.tx * 8.4, rotF.z + rotF.tz * 8.4);
  const WALL_CLEAR = 0.3; // keep the walker's body off the glass / exterior walls
  const insideBuilding = (x: number, z: number) => {
    if (Math.hypot(x - rotCL.x, z - rotCL.z) < 8.6 + WALL_CLEAR) return true;
    for (const p of buildingPolysL) {
      if (pipL(x, z, p)) return true;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (dsegL(x, z, p[j], p[i]) < WALL_CLEAR) return true;
    }
    return false;
  };
  const GROUND_C = outFrame.toLocal(0, 0);
  const inSolid = (x: number, z: number) => {
    for (const o of getOutdoorLandscapingSolids()) {
      if (o.kind === "circle") {
        if (Math.hypot(x - o.x, z - o.z) < o.r + 0.2) return true;
      } else {
        if (pipL(x, z, o.pts)) return true;
        for (let i = 0, j = o.pts.length - 1; i < o.pts.length; j = i++) if (dsegL(x, z, o.pts[j], o.pts[i]) < 0.2) return true;
      }
    }
    return false;
  };
  // Katie Meyer memorial trees (built after the landscaping, fixed spots beside the east bench pocket).
  const KATIE_TREES: [number, number][] = [
    [11.59, 50.07],
    [11.6, 43.27],
  ];
  // Near-sideline viewing benches.
  const SIDE_BENCHES: [number, number][] = [
    [-22, FZ_MIN - 1.55],
    [-8, FZ_MIN - 1.55],
  ];
  // Goals. Main GK Wars goals stand on the goal lines x = -29.375 / -0.625, mouth |z-33| <= 3.66,
  // 2.0 m deep behind the line. Field 2 goals stand on x = 28 / 50, mouth |z-13.5| <= 3.66, 2.0 m deep.
  const GOAL_HW = 3.66;
  const GOAL_D = 2.0;
  const inGoalShell = (x: number, z: number, lineX: number, dir: 1 | -1, cz: number) => {
    // dir: +1 if the net is on the +x side of the goal line
    const u = (x - lineX) * dir; // depth behind the goal line
    const w = Math.abs(z - cz);
    const m = 0.22;
    for (const sz of [-1, 1]) if (Math.hypot(x - lineX, z - (cz + sz * GOAL_HW)) < 0.1 + 0.12) return true; // posts
    // Side nets block behind the goal line, but stop 0.5 m short of it so a walker can step
    // around the outside of either post (from beside the goal, off the pitch) into the goal mouth.
    if (u > 0.5 && u < GOAL_D + m && w > GOAL_HW - m && w < GOAL_HW + m + 0.1) return true; // side nets
    if (Math.abs(u - GOAL_D) < m && w < GOAL_HW + m) return true; // back net
    return false;
  };
  const inGoalInterior = (x: number, z: number, lineX: number, dir: 1 | -1, cz: number) => {
    const u = (x - lineX) * dir;
    return u >= 0 && u <= GOAL_D && Math.abs(z - cz) <= GOAL_HW;
  };
  const goalBlocked = (x: number, z: number) =>
    inGoalShell(x, z, -29.375, -1, 33) ||
    inGoalShell(x, z, -0.625, 1, 33) ||
    inGoalShell(x, z, 28.0, -1, 13.5) ||
    inGoalShell(x, z, 50.0, 1, 13.5);
  const onMainPitch = (x: number, z: number) => x > -29.375 && x < -0.625 && z > 23.57 && z < 42.43;
  // Billy (t744u): only Field 2's white-lined playing pitch (goal lines x = 28 / 50, touchlines
  // z = 4 / 23) is off-limits. The 5 m green apron behind each goal line and the strips outside
  // the touchlines stay walkable, so both Field 2 goal interiors can be entered around the posts
  // (goal posts / side and back nets still block via goalBlocked).
  const onField2 = (x: number, z: number) => x > 28.0 && x < 50.0 && z > 4.0 && z < 23.0;

  const walkable = (wx: number, wz: number): boolean => {
    const loc = outFrame.toLocal(wx, wz);
    const x = loc.x;
    const z = loc.z;

    // 1. Doorway passage & terrace (bridges interior lobby corridor right through open double doors)
    const relX = wx - doorMid.x;
    const relZ = wz - doorMid.z;
    const along = relX * wallDir.x + relZ * wallDir.z;
    const outDist = relX * outNormal.x + relZ * outNormal.z;
    if (Math.abs(along) <= doorWidth * 0.44 && outDist >= -1.2 && outDist <= 3.6) {
      return true;
    }

    // Grounds perimeter (the lawn disc has radius 150 about the world origin).
    if (Math.hypot(wx, wz) > 140) return false;
    // GKH-245 (Billy t796u): the pale-green perimeter hill is not walkable. Stop 0.75 m before
    // its toe contour (smooth radius 67-91.3 m about the outdoor-frame origin), on the flat dark-green lawn.
    if (scenicHillBlocksLocal(x, z)) return false;
    // GKH-247: the parking-lot access road climbing the hill is not walkable (players and visitors).
    if (hillRoadBlockedWorld?.(wx, wz)) return false;
    void GROUND_C;

    if (insideBuilding(x, z)) return false;
    if (extraBuildingBlocked?.(wx, wz)) return false;

    // Scoreboard posts / cabinet footprint (behind the far walkway).
    // GKH-244: only the two posts + foot plates are solid at walking height (cabinet bottom 1.9 m),
    // so the centre channel beside and between the posts is walkable.
    for (const sx of [-1, 1]) {
      const px = GK_WARS_SCOREBOARD.lx + sx * GK_WARS_SCOREBOARD.postX;
      if (Math.abs(x - px) < (0.34 * GK_WARS_SCOREBOARD.scale) / 2 + 0.08 && Math.abs(z - GK_WARS_SCOREBOARD.lz) < (0.34 * GK_WARS_SCOREBOARD.scale) / 2 + 0.08) return false;
    }

    // GKH-244: outer guard bands beside / behind the far-side bleacher.
    if (inGkWarsBleacherGuard(x, z)) return false;

    // Far-side bleacher: rows, end stairs and rear deck walkable; rails, centre channel and scoreboard not.
    if (inGkWarsBleacherFootprint(x, z)) return gkWarsBleacherFloorLocal(x, z) !== null;

    if (Math.hypot(wx - orgLive.x, wz - orgLive.z) < 0.58) return false;

    // Fountain basin.
    if (Math.hypot(x - 1.5, z - 12.5) < 2.85) return false;

    if (inCourtyardBenchPlanter(x, z)) return false;
    if (inSolid(x, z)) return false;
    for (const [tx, tz] of KATIE_TREES) if (Math.hypot(x - tx, z - tz) < 1.05 + 0.2) return false;
    for (const [bx, bz] of SIDE_BENCHES) if (Math.abs(x - bx) < 1.1 + 0.2 && Math.abs(z - bz) < 0.24 + 0.2) return false;

    if (goalBlocked(x, z)) return false;
    if (onMainPitch(x, z)) return false;
    if (onField2(x, z)) return false;

    return true;
  };

  // ------------------------------------------------------------------------------------------
  // GKH-200: match-time referee movement. Idle: stands at the organizer spot greeting visitors
  // with the clipboard held up in front. When a match starts: turns and walks along the near
  // grass apron (strictly off the pitch, clear of the sideline benches) to midfield just off the
  // touchline, turns to face the pitch and lowers the clipboard to the side, subtly tracking the
  // ball along the pitch. When the match ends: walks back and resumes the greeting pose.
  // ------------------------------------------------------------------------------------------
  const REF_MID_LX = -15; // midfield
  const REF_MID_LZ = 22.5; // ~1.07 m off the near touchline (z = 23.57), on the grass apron
  const WALK_LZ = 22.3; // walking lane along the apron
  const WALK_MPS = 1.35;
  const TURN_RATE = 3.2; // rad/s max facing turn
  const wrapPi = (a: number) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  // Yaw that makes the referee face outdoor-local direction (dx, dz).
  const yawForLocalDir = (dx: number, dz: number) => {
    const a = outFrame.toWorld(0, 0);
    const b = outFrame.toWorld(dx, dz);
    return Math.atan2(b.x - a.x, b.z - a.z);
  };
  const facePitchYaw = yawForLocalDir(0, 1);
  type WP = { x: number; z: number };
  const HOME: WP = { x: ORG_STAND_LX, z: ORG_STAND_LZ };
  const MID: WP = { x: REF_MID_LX, z: REF_MID_LZ };
  const pathToMid: WP[] = [HOME, { x: ORG_STAND_LX, z: WALK_LZ }, { x: REF_MID_LX, z: WALK_LZ }, MID];
  const pathToHome: WP[] = [MID, { x: REF_MID_LX, z: WALK_LZ }, { x: ORG_STAND_LX, z: WALK_LZ }, HOME];

  let mode: RefereeState["mode"] = "idle";
  let matchLive = false;
  let ballLocal: { x: number; z: number } | null = null;
  const cur: WP = { ...HOME };
  let curYaw = orgBaseYaw;
  let pathIdx = 1;
  let speed = 0;
  let stride = 0;
  let strideAmp = 0;
  let lowered = 0;
  let lastT: number | null = null;
  const armLGreet = armL.rotation.x;
  const armRGreet = armR.rotation.x;
  const clipGreet = {
    px: clipboard.position.x, py: clipboard.position.y, pz: clipboard.position.z,
    rx: clipboard.rotation.x, ry: clipboard.rotation.y, rz: clipboard.rotation.z,
  };
  // Lowered clipboard: hanging at the referee's left side, face turned outward.
  const clipLow = { px: -0.31, py: 0.8, pz: 0.05, rx: 0.04, ry: -Math.PI / 2, rz: 0 };
  const lerp = THREE.MathUtils.lerp;
  const smooth = (u: number) => u * u * (3 - 2 * u);
  const orgLive = { x: orgWorld.x, z: orgWorld.z };

  const setMatch = (live: boolean, ball: { x: number; z: number } | null) => {
    matchLive = live;
    ballLocal = ball;
  };

  const turnToward = (target: number, dt: number, rate = TURN_RATE) => {
    const d = wrapPi(target - curYaw);
    const step = Math.max(-rate * dt, Math.min(rate * dt, d));
    curYaw = wrapPi(curYaw + step);
  };

  const updateMotion = (dt: number) => {
    if (matchLive && (mode === "idle" || mode === "toHome")) {
      mode = "toMidfield";
      pathIdx = 0; // nearest point on the outbound route is found below
    } else if (!matchLive && (mode === "officiating" || mode === "toMidfield")) {
      mode = "toHome";
      pathIdx = 0;
    }
    let moving = false;
    if (mode === "toMidfield" || mode === "toHome") {
      const path = mode === "toMidfield" ? pathToMid : pathToHome;
      if (pathIdx === 0) {
        // Start from wherever we are: pick the first waypoint ahead along the route.
        let best = 1;
        let bestD = Infinity;
        for (let i = 1; i < path.length; i++) {
          const d = Math.hypot(path[i].x - cur.x, path[i].z - cur.z);
          if (d < bestD) { bestD = d; best = i; }
        }
        pathIdx = best;
        // If the nearest waypoint is behind us on the route, move on to the next one.
        if (best < path.length - 1) {
          const nx = path[best + 1];
          const dNext = Math.hypot(nx.x - cur.x, nx.z - cur.z);
          const seg = Math.hypot(nx.x - path[best].x, nx.z - path[best].z);
          if (dNext < seg) pathIdx = best + 1;
        }
      }
      while (pathIdx < path.length && Math.hypot(path[pathIdx].x - cur.x, path[pathIdx].z - cur.z) < 0.03) pathIdx++;
      if (pathIdx >= path.length) {
        speed = 0;
        mode = mode === "toMidfield" ? "officiating" : "idle";
      } else {
        const wp = path[pathIdx];
        const dx = wp.x - cur.x;
        const dz = wp.z - cur.z;
        const dist = Math.hypot(dx, dz);
        const travelYaw = yawForLocalDir(dx, dz);
        const faceErr = Math.abs(wrapPi(travelYaw - curYaw));
        let remaining = dist;
        for (let i = pathIdx + 1; i < path.length; i++) remaining += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
        let want = WALK_MPS;
        if (faceErr > 0.35) want = WALK_MPS * Math.max(0.1, 1 - (faceErr - 0.35) / 1.2);
        want = Math.min(want, Math.max(0.22, remaining * 1.3));
        const acc = 1.6;
        speed += Math.max(-acc * dt, Math.min(acc * dt, want - speed));
        turnToward(travelYaw, dt);
        const stepLen = Math.min(dist, speed * dt);
        if (dist > 1e-6) {
          cur.x += (dx / dist) * stepLen;
          cur.z += (dz / dist) * stepLen;
        }
        stride += stepLen * 2.6;
        moving = speed > 0.05;
      }
    } else {
      speed = 0;
    }
    if (mode === "officiating") {
      let target = facePitchYaw;
      if (ballLocal && Number.isFinite(ballLocal.x) && Number.isFinite(ballLocal.z)) {
        // Subtle body tracking of the ball side to side (clamped).
        const bx = ballLocal.x - cur.x;
        const bz = Math.max(1.5, ballLocal.z - cur.z);
        target = facePitchYaw + Math.max(-0.55, Math.min(0.55, Math.atan2(bx, bz))) * 0.6;
      }
      turnToward(target, dt, 1.4);
    }
    if (mode === "idle") turnToward(orgBaseYaw, dt, 2.4);

    const ampTarget = moving ? 1 : 0;
    strideAmp += (ampTarget - strideAmp) * Math.min(1, dt * 6);
    const sw = Math.sin(stride) * 0.42 * strideAmp;
    legPivots[0].rotation.x = sw;
    legPivots[1].rotation.x = -sw;
    // Clipboard lowered while away from the idle greeting (walking / officiating).
    const lowTarget = mode === "idle" ? 0 : 1;
    lowered += (lowTarget - lowered) * Math.min(1, dt * 2.2);
    if (Math.abs(lowTarget - lowered) < 0.002) lowered = lowTarget;
    const L = smooth(lowered);
    const armSwing = Math.sin(stride) * 0.32 * strideAmp * L;
    armL.rotation.x = lerp(armLGreet, armSwing, L);
    armR.rotation.x = lerp(armRGreet, -armSwing, L);
    clipboard.position.set(lerp(clipGreet.px, clipLow.px, L), lerp(clipGreet.py, clipLow.py, L), lerp(clipGreet.pz, clipLow.pz, L));
    clipboard.rotation.set(lerp(clipGreet.rx, clipLow.rx, L), lerp(clipGreet.ry, clipLow.ry, L), lerp(clipGreet.rz, clipLow.rz, L));

    const w = outFrame.toWorld(cur.x, cur.z);
    orgGroup.position.set(w.x, 0, w.z);
    orgGroup.rotation.y = curYaw;
    orgLive.x = w.x;
    orgLive.z = w.z;
  };

  // Gentle idle animation + look toward visitor when nearby
  const update = (t: number, camPos: THREE.Vector3) => {
    const dt = lastT === null ? 1 / 60 : Math.max(0, Math.min(0.1, t - lastT));
    lastT = t;
    updateMotion(dt);
    body.position.y = mode === "idle" ? Math.sin(t * 1.9) * 0.012 * (1 - lowered) : Math.abs(Math.sin(stride)) * 0.025 * strideAmp;
    armR.rotation.z = mode === "idle" && lowered === 0 ? Math.sin(t * 2.6) * 0.04 : 0;
    const dx = camPos.x - orgLive.x;
    const dz = camPos.z - orgLive.z;
    const d = Math.hypot(dx, dz);
    if (mode === "idle" && lowered === 0 && d < 8.5) {
      const targetYaw = Math.atan2(dx, dz);
      const diff = wrapPi(targetYaw - curYaw);
      headPivot.rotation.y = Math.max(-0.85, Math.min(0.85, diff));
    } else if (mode === "officiating" && ballLocal) {
      // Head follows the ball a little further than the body.
      const bw = outFrame.toWorld(ballLocal.x, ballLocal.z);
      const diff = wrapPi(Math.atan2(bw.x - orgLive.x, bw.z - orgLive.z) - curYaw);
      const want = Math.max(-0.7, Math.min(0.7, diff));
      headPivot.rotation.y += (want - headPivot.rotation.y) * Math.min(1, dt * 3);
    } else {
      headPivot.rotation.y *= 0.94;
    }
  };

  const refereeState = (): RefereeState => {
    const hp = new THREE.Vector3();
    organizerHit.getWorldPosition(hp);
    return {
      mode,
      world: { x: orgLive.x, z: orgLive.z },
      local: { x: cur.x, z: cur.z },
      yaw: curYaw,
      clipboardLowered: lowered,
      hitWorld: { x: hp.x, z: hp.z },
    };
  };

  return {
    group: root,
    organizerPos: orgLive,
    organizerHit,
    walkable,
    flightBounds: (wx: number, wz: number) => {
      const loc = outFrame.toLocal(wx, wz);
      return !scenicHillBlocksLocal(loc.x, loc.z);
    },
    flightMargin: (wx: number, wz: number) => {
      const loc = outFrame.toLocal(wx, wz);
      return Math.hypot(loc.x, loc.z) - (scenicHillToeRadius(Math.atan2(loc.x, loc.z)) - HILL_WALK_BUFFER);
    },
    overComplex: (wx: number, wz: number) => {
      const loc = outFrame.toLocal(wx, wz);
      return insideBuilding(loc.x, loc.z) || (extraBuildingBlocked?.(wx, wz) ?? false);
    },
    floorHeight: (wx: number, wz: number) => {
      const loc = outFrame.toLocal(wx, wz);
      return gkWarsBleacherFloorLocal(loc.x, loc.z) ?? 0;
    },
    update,
    setScoreboard: scoreboard.setState,
    scoreboardPos: outFrame.toWorld(GK_WARS_SCOREBOARD.lx, GK_WARS_SCOREBOARD.lz),
    setMatch,
    refereeState,
  };
}
