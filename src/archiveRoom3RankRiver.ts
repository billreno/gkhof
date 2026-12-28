/**
 * Archive Room 3 — Top 15 wall Rank Rivers (Women + Men), GKH-387 (Billy V t1233u):
 * "the top 15 wall has two random rank rivers (one for women and one for men) with a random gk
 * highlighted for each section, like the current random button works."
 *
 * Mirrors the Rank River on top100 (template-real.html):
 *   - rrRandomKeeper(): candidates are keepers with >= 3 ranked years (k.n >= 3), excluding the keeper
 *     already highlighted when there is another choice; weighted by total ranked appearances (k.n);
 *     window = [clamp(first - 1, Y0, Y1) .. clamp(last + 1, Y0, Y1)], widened to MINSPAN if needed.
 *   - Y ranks 1..15 top-to-bottom; smooth cubic Beziers (midpoint-X controls) across consecutive years;
 *     dotted connectors across gaps; muted HSL lines for others; selected keeper bold #005689 with dots.
 *   - Injury badge: red medical + at the midpoint of the SELECTED keeper's dotted gap when the gap spans
 *     an injured year (checked.json "injured"); never for unselected keepers.
 *
 * Self-contained: owns its wall fixture specs, canvas poster renderer, pick state and re-roll API so the
 * integration in archiveRoom3.ts stays to a few lines.
 */
import * as THREE from "three";
import { ROOM3_BOUNDS, ROOM3_PALETTE } from "./archiveRoom3Data";
import { RANK_RIVER_PACKED } from "./archiveRoom3RankRiverData";

export type RankRiverDivision = "men" | "women";

export interface RankRiverPanelSpec {
  id: string;
  wall: "east";
  wallFaceCoord: number;
  depthM: number;
  spanMin: number;
  spanMax: number;
  yMin: number;
  yMax: number;
  target: "top15";
  division: RankRiverDivision;
  label: string;
}

/**
 * East (back) wall — Top 15 wall. The former dual-timeline slider panel (v -32.42..-24.01, y 0.85..3.55)
 * is replaced by two Rank River posters. Facing the east wall, screen-left is the south side (low v),
 * so Women sits on the left and Men on the right. 0.30 m gap between the posters.
 */
export const ROOM3_RANK_RIVER_PANELS: readonly RankRiverPanelSpec[] = [
  {
    id: "r3-top15-rank-river-women",
    wall: "east",
    wallFaceCoord: ROOM3_BOUNDS.uEast,
    depthM: 0.06,
    spanMin: -32.42,
    spanMax: -28.365,
    yMin: 0.85,
    yMax: 3.55,
    target: "top15",
    division: "women",
    label: "Women's Top 15 Rank River",
  },
  {
    id: "r3-top15-rank-river-men",
    wall: "east",
    wallFaceCoord: ROOM3_BOUNDS.uEast,
    depthM: 0.06,
    spanMin: -28.065,
    spanMax: -24.01,
    yMin: 0.85,
    yMax: 3.55,
    target: "top15",
    division: "men",
    label: "Men's Top 15 Rank River",
  },
];

interface RiverKeeper {
  idx: number;
  name: string;
  display: string;
  ranks: Map<number, number>;
  years: number[];
  first: number;
  last: number;
  n: number;
  peak: number;
}

interface RiverModel {
  division: RankRiverDivision;
  Y0: number;
  Y1: number;
  keepers: RiverKeeper[];
  colorIdx: Map<number, number>;
  injured: Map<number, Set<number>>;
}

export interface RankRiverPick {
  division: RankRiverDivision;
  keeper: string;
  first: number;
  last: number;
  n: number;
  peak: number;
  windowStart: number;
  windowEnd: number;
  injuryMarks: number[];
}

const MINSPAN = 3; // smallest window, inclusive years (top100 MINSPAN)
const MAXR = 15;
const SELECTED = "#005689";
const INJ_RED = "#dc2626";

const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const MODELS = new Map<RankRiverDivision, RiverModel>();

function model(division: RankRiverDivision): RiverModel {
  const cached = MODELS.get(division);
  if (cached) return cached;
  const p = RANK_RIVER_PACKED[division];
  const keepers: RiverKeeper[] = p.names.map((name, idx) => ({
    idx,
    name,
    display: p.display[idx] ?? name,
    ranks: new Map(),
    years: [],
    first: 0,
    last: 0,
    n: 0,
    peak: MAXR,
  }));
  p.years.forEach((row, i) => {
    const y = p.y0 + i;
    row.forEach((kIdx, r0) => {
      keepers[kIdx].ranks.set(y, r0 + 1);
    });
  });
  for (const k of keepers) {
    k.years = [...k.ranks.keys()].sort((a, b) => a - b);
    k.first = k.years[0];
    k.last = k.years[k.years.length - 1];
    k.n = k.years.length;
    k.peak = Math.min(...k.years.map((y) => k.ranks.get(y)!));
  }
  const colorIdx = new Map<number, number>();
  keepers
    .slice()
    .sort((a, b) => a.first - b.first || a.idx - b.idx)
    .forEach((k, i) => colorIdx.set(k.idx, i));
  const injured = new Map<number, Set<number>>();
  for (const [y, arr] of Object.entries(p.injured)) injured.set(Number(y), new Set(arr));
  const m: RiverModel = {
    division,
    Y0: p.y0,
    Y1: p.y0 + p.years.length - 1,
    keepers,
    colorIdx,
    injured,
  };
  MODELS.set(division, m);
  return m;
}

interface PickState {
  keeper: RiverKeeper;
  start: number;
  end: number;
}
const PICKS = new Map<RankRiverDivision, PickState>();

function windowFor(m: RiverModel, k: RiverKeeper): { start: number; end: number } {
  let start = clampN(k.first - 1, m.Y0, m.Y1);
  let end = clampN(k.last + 1, m.Y0, m.Y1);
  // Keep at least MINSPAN inclusive years (only relevant if clamping squeezed the window).
  while (end - start < MINSPAN - 1 && (start > m.Y0 || end < m.Y1)) {
    if (start > m.Y0) start--;
    if (end - start < MINSPAN - 1 && end < m.Y1) end++;
  }
  return { start, end };
}

/** Same algorithm as top100 rrRandomKeeper(). */
export function randomizeRankRiver(division: RankRiverDivision, rng: () => number = Math.random): RankRiverPick {
  const m = model(division);
  const cands = m.keepers.filter((k) => k.n >= 3);
  const current = PICKS.get(division)?.keeper;
  let pool = cands.filter((k) => !current || k.idx !== current.idx);
  if (!pool.length) pool = cands;
  const total = pool.reduce((s, k) => s + k.n, 0);
  let x = rng() * total;
  let pick = pool[pool.length - 1];
  for (const k of pool) {
    x -= k.n;
    if (x < 0) {
      pick = k;
      break;
    }
  }
  const w = windowFor(m, pick);
  PICKS.set(division, { keeper: pick, start: w.start, end: w.end });
  refreshPanel(division);
  return describePick(division)!;
}

/** Verification helper: highlight a specific keeper by source name (same window rule). */
export function selectRankRiverKeeper(division: RankRiverDivision, name: string): RankRiverPick | null {
  const m = model(division);
  const k = m.keepers.find((kk) => kk.name === name || kk.display === name);
  if (!k) return null;
  const w = windowFor(m, k);
  PICKS.set(division, { keeper: k, start: w.start, end: w.end });
  refreshPanel(division);
  return describePick(division);
}

function ensurePick(division: RankRiverDivision): PickState {
  if (!PICKS.has(division)) randomizeRankRiver(division);
  return PICKS.get(division)!;
}

function injuredBetween(m: RiverModel, k: RiverKeeper, y1: number, y2: number): number[] {
  const out: number[] = [];
  for (let y = y1 + 1; y < y2; y++) if (m.injured.get(y)?.has(k.idx)) out.push(y);
  return out;
}

function describePick(division: RankRiverDivision): RankRiverPick | null {
  const st = PICKS.get(division);
  if (!st) return null;
  const m = model(division);
  const k = st.keeper;
  const marks: number[] = [];
  for (let i = 1; i < k.years.length; i++) {
    const a = k.years[i - 1];
    const b = k.years[i];
    if (b > a + 1) marks.push(...injuredBetween(m, k, a, b));
  }
  return {
    division,
    keeper: k.display,
    first: k.first,
    last: k.last,
    n: k.n,
    peak: k.peak,
    windowStart: st.start,
    windowEnd: st.end,
    injuryMarks: marks,
  };
}

export function getRankRiverPick(division: RankRiverDivision): RankRiverPick | null {
  ensurePick(division);
  return describePick(division);
}

// ---------------------------------------------------------------------------------------------
// Poster rendering
// ---------------------------------------------------------------------------------------------

const POSTER_W = 2048;
const POSTER_H = 1364; // matches panel aspect 4.055 m x 2.70 m (1.5019)

function lineColor(i: number): string {
  const h = [200, 20, 140, 280, 40, 170, 320, 90];
  return "hsl(" + h[i % h.length] + ",18%,62%)";
}

function seriesFor(k: RiverKeeper, a: number, b: number): [number, number][][] {
  const segs: [number, number][][] = [];
  let cur: [number, number][] = [];
  for (let y = a - 1; y <= b; y++) {
    const r = k.ranks.get(y);
    if (r) cur.push([y, r]);
    else {
      if (cur.length) segs.push(cur);
      cur = [];
    }
  }
  if (cur.length) segs.push(cur);
  return segs;
}

function tracePath(g: CanvasRenderingContext2D, seg: [number, number][], X: (y: number) => number, Y: (r: number) => number): void {
  g.moveTo(X(seg[0][0]), Y(seg[0][1]));
  for (let i = 1; i < seg.length; i++) {
    const x0 = X(seg[i - 1][0]);
    const y0 = Y(seg[i - 1][1]);
    const x1 = X(seg[i][0]);
    const y1 = Y(seg[i][1]);
    const cx = (x0 + x1) / 2;
    g.bezierCurveTo(cx, y0, cx, y1, x1, y1);
  }
}

function drawInjuryMark(g: CanvasRenderingContext2D, mx: number, my: number, s: number): void {
  g.save();
  g.beginPath();
  g.arc(mx, my, 8.5 * s, 0, Math.PI * 2);
  g.fillStyle = "#ffffff";
  g.fill();
  g.lineWidth = 1 * s;
  g.strokeStyle = "rgba(220, 38, 38, 0.35)";
  g.stroke();
  g.fillStyle = INJ_RED;
  const bar = (w: number, h: number) => {
    g.beginPath();
    g.roundRect(mx - (w * s) / 2, my - (h * s) / 2, w * s, h * s, 0.6 * s);
    g.fill();
  };
  bar(11, 3.8);
  bar(3.8, 11);
  g.restore();
}

function fitFont(g: CanvasRenderingContext2D, text: string, weight: string, px: number, maxW: number, family: string): number {
  let size = px;
  g.font = weight + " " + size + "px " + family;
  while (size > 24 && g.measureText(text).width > maxW) {
    size -= 2;
    g.font = weight + " " + size + "px " + family;
  }
  return size;
}

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";

export function renderRankRiverPoster(division: RankRiverDivision): HTMLCanvasElement {
  const m = model(division);
  const st = ensurePick(division);
  const sel = st.keeper;
  const rrStart = st.start;
  const rrEnd = st.end;

  const c = document.createElement("canvas");
  c.width = POSTER_W;
  c.height = POSTER_H;
  const g = c.getContext("2d")!;
  const P = ROOM3_PALETTE;

  // Parchment ground with a fine warm border.
  g.fillStyle = P.ivoryPaper;
  g.fillRect(0, 0, POSTER_W, POSTER_H);
  g.strokeStyle = P.museumOchre;
  g.lineWidth = 3;
  g.strokeRect(20, 20, POSTER_W - 40, POSTER_H - 40);

  // Walnut header band.
  g.fillStyle = P.smokedWalnut;
  g.fillRect(20, 20, POSTER_W - 40, 92);
  g.fillStyle = P.museumOchre;
  g.fillRect(20, 112, POSTER_W - 40, 5);
  g.fillStyle = P.ivoryPaper;
  g.font = "600 36px " + SERIF;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const divLabel = division === "women" ? "WOMEN" : "MEN";
  g.fillText(divLabel + "  ·  TOP 15 RANK RIVER", 58, 80);
  g.fillStyle = "#E6CFA6";
  g.font = "500 26px " + SANS;
  g.textAlign = "right";
  g.fillText(m.Y0 + "–" + m.Y1 + "   ·   CLICK TO EXPLORE", POSTER_W - 58, 78);

  // Highlighted keeper callout.
  g.textAlign = "left";
  g.fillStyle = P.museumOchre;
  g.font = "700 24px " + SANS;
  g.fillText("RANDOM FEATURED GOALKEEPER", 58, 166);
  g.fillStyle = SELECTED;
  fitFont(g, sel.display, "700", 70, POSTER_W - 116, SERIF);
  g.fillText(sel.display, 56, 238);
  const span = sel.first === sel.last ? String(sel.first) : sel.first + "–" + sel.last;
  const stats =
    "Ranked " + span + "   ·   " + sel.n + (sel.n === 1 ? " year" : " years") + " in the Top 15   ·   Best #" + sel.peak +
    "   ·   Window " + rrStart + "–" + rrEnd;
  g.fillStyle = P.blackBronze;
  g.font = "500 30px " + SANS;
  g.fillText(stats, 58, 286);

  // Chart geometry (top100 RR proportions, scaled up).
  const S = 2.0;
  const cx0 = 40;
  const cy0 = 312;
  const cw = POSTER_W - 80;
  const ch = 960;
  const ML = 44 * S;
  const MR = 36 * S;
  const MT = 40 * S;
  const MB = 34 * S;
  const X = (y: number) => cx0 + ML + ((y - rrStart) / Math.max(1, rrEnd - rrStart)) * (cw - ML - MR);
  const Y = (r: number) => cy0 + MT + ((r - 1) / (MAXR - 1)) * (ch - MT - MB);

  // Plot card.
  g.fillStyle = "#FBF7EE";
  g.fillRect(cx0, cy0, cw, ch);
  g.strokeStyle = "rgba(178, 124, 60, 0.45)";
  g.lineWidth = 2;
  g.strokeRect(cx0, cy0, cw, ch);

  // Rank gridlines + labels.
  for (let r = 1; r <= MAXR; r++) {
    const y = Y(r);
    g.strokeStyle = r <= 3 ? "#DCCDB2" : "#E8DDC9";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx0 + ML - 8 * S, y);
    g.lineTo(cx0 + cw - MR + 8 * S, y);
    g.stroke();
    if (r === 1 || r % 5 === 0 || r === MAXR || r % 2 === 1) {
      g.fillStyle = r === 1 ? P.smokedWalnut : "#6B5644";
      g.font = (r === 1 || r % 5 === 0 || r === MAXR ? "700 " : "500 ") + "24px " + SANS;
      g.textAlign = "right";
      g.fillText("#" + r, cx0 + ML - 14 * S, y + 8);
    }
  }

  // Year gridlines + labels.
  const nYears = rrEnd - rrStart + 1;
  const labelStep = nYears <= 12 ? 1 : nYears <= 24 ? 2 : nYears <= 48 ? 5 : 10;
  for (let yy = rrStart; yy <= rrEnd; yy++) {
    const x = X(yy);
    g.strokeStyle = "#EADFCB";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, cy0 + MT - 8 * S);
    g.lineTo(x, cy0 + ch - MB + 4 * S);
    g.stroke();
    if ((yy - rrStart) % labelStep === 0 || yy === rrEnd) {
      // Avoid crowding the final label against the previous stepped label.
      if (yy === rrEnd && (yy - rrStart) % labelStep !== 0 && ((yy - rrStart) % labelStep) < labelStep / 2) continue;
      g.fillStyle = "#5A4636";
      g.font = "600 24px ui-monospace, SFMono-Regular, Menlo, monospace";
      g.textAlign = "center";
      g.fillText(String(yy), x, cy0 + ch - MB + 22 * S);
    }
  }

  // Series, clipped to the plot.
  g.save();
  g.beginPath();
  g.rect(cx0 + ML - 8 * S, cy0, cw - ML - MR + 16 * S, ch);
  g.clip();
  const visible = m.keepers.filter((k) => {
    for (let y = rrStart - 1; y <= rrEnd + 1; y++) if (k.ranks.has(y)) return true;
    return false;
  });
  const ordered = visible.slice().sort((a, b) => Number(a.idx === sel.idx) - Number(b.idx === sel.idx));
  const injuryMarks: [number, number][] = [];
  for (const k of ordered) {
    const isA = k.idx === sel.idx;
    const segs = seriesFor(k, rrStart, rrEnd);
    const col = isA ? SELECTED : lineColor(m.colorIdx.get(k.idx) ?? 0);
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const seg of segs) {
      if (seg.length > 1) {
        g.beginPath();
        tracePath(g, seg, X, Y);
        g.strokeStyle = col;
        g.lineWidth = isA ? 4.5 * S : 2 * S;
        g.globalAlpha = isA ? 1 : 0.35;
        g.stroke();
      } else if (seg[0][0] >= rrStart - 1 && !isA) {
        g.beginPath();
        g.arc(X(seg[0][0]), Y(seg[0][1]), 3 * S, 0, Math.PI * 2);
        g.fillStyle = col;
        g.globalAlpha = 0.35;
        g.fill();
      }
      g.globalAlpha = 1;
      for (const p of seg) {
        if (p[0] < rrStart - 1 || p[0] > rrEnd + 1) continue;
        g.beginPath();
        g.arc(X(p[0]), Y(p[1]), (isA ? 5.5 : 2.6) * S, 0, Math.PI * 2);
        g.fillStyle = isA ? SELECTED : col;
        g.globalAlpha = isA ? 1 : 0.35;
        g.fill();
        if (isA) {
          g.lineWidth = 1.5 * S;
          g.strokeStyle = "#ffffff";
          g.stroke();
        }
        g.globalAlpha = 1;
      }
    }
    for (let i = 1; i < segs.length; i++) {
      const a = segs[i - 1][segs[i - 1].length - 1];
      const b = segs[i][0];
      const inj = injuredBetween(m, k, a[0], b[0]);
      g.beginPath();
      g.moveTo(X(a[0]), Y(a[1]));
      g.lineTo(X(b[0]), Y(b[1]));
      g.setLineDash([3 * S, 4 * S]);
      g.strokeStyle = col;
      g.lineWidth = (isA ? 2.5 : 1.2) * S;
      g.globalAlpha = isA ? 0.9 : 0.25;
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
      if (inj.length && isA) injuryMarks.push([(X(a[0]) + X(b[0])) / 2, (Y(a[1]) + Y(b[1])) / 2]);
    }
  }
  for (const [mx, my] of injuryMarks) drawInjuryMark(g, mx, my, S * 1.25);
  g.restore();

  // Name label beside the selected keeper's last visible ranked year.
  {
    let last: [number, number] | null = null;
    for (let y = Math.min(rrEnd, sel.last); y >= Math.max(rrStart, sel.first); y--) {
      const r = sel.ranks.get(y);
      if (r) {
        last = [y, r];
        break;
      }
    }
    if (last) {
      const lx = X(last[0]);
      const ly = Y(last[1]);
      const right = lx > cx0 + cw - MR - 260;
      g.font = "700 36px " + SERIF;
      g.textAlign = right ? "right" : "left";
      g.lineWidth = 9;
      g.strokeStyle = "#FBF7EE";
      g.lineJoin = "round";
      const tx = right ? lx - 22 : lx + 22;
      // Place the label just above the dot unless that would collide with the top of the plot.
      const ty = ly - 20 < cy0 + 40 ? ly + 46 : ly - 20;
      g.strokeText(sel.display, tx, ty);
      g.fillStyle = SELECTED;
      g.fillText(sel.display, tx, ty);
    }
  }

  // Footer legend.
  const fy = POSTER_H - 50;
  g.textAlign = "left";
  let fx = 58;
  g.strokeStyle = SELECTED;
  g.lineWidth = 8;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(fx, fy - 8);
  g.lineTo(fx + 54, fy - 8);
  g.stroke();
  g.fillStyle = SELECTED;
  g.beginPath();
  g.arc(fx + 27, fy - 8, 9, 0, Math.PI * 2);
  g.fill();
  fx += 68;
  g.fillStyle = P.blackBronze;
  g.font = "600 24px " + SANS;
  g.fillText("Featured goalkeeper", fx, fy);
  fx += g.measureText("Featured goalkeeper").width + 44;

  g.strokeStyle = "hsl(200,18%,62%)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(fx, fy - 8);
  g.lineTo(fx + 54, fy - 8);
  g.stroke();
  fx += 68;
  g.fillStyle = P.blackBronze;
  g.fillText("Other Top 15 goalkeepers", fx, fy);
  fx += g.measureText("Other Top 15 goalkeepers").width + 44;

  g.strokeStyle = "#6B5644";
  g.lineWidth = 4;
  g.setLineDash([6, 8]);
  g.beginPath();
  g.moveTo(fx, fy - 8);
  g.lineTo(fx + 54, fy - 8);
  g.stroke();
  g.setLineDash([]);
  fx += 68;
  g.fillStyle = P.blackBronze;
  g.fillText("Years outside the Top 15", fx, fy);
  fx += g.measureText("Years outside the Top 15").width + 44;

  if (division === "women") {
    drawInjuryMark(g, fx + 14, fy - 8, 1.7);
    fx += 44;
    g.fillStyle = P.blackBronze;
    g.fillText("Injured year", fx, fy);
  }

  g.textAlign = "right";
  g.fillStyle = P.smokedWalnut;
  g.font = "600 22px " + SANS;
  g.fillText("Rank 1 at top", POSTER_W - 58, fy);

  return c;
}

// ---------------------------------------------------------------------------------------------
// Live panel registry (lets the modal re-roll the wall posters)
// ---------------------------------------------------------------------------------------------

const PANEL_TEXTURES = new Map<RankRiverDivision, THREE.CanvasTexture>();

function refreshPanel(division: RankRiverDivision): void {
  const tex = PANEL_TEXTURES.get(division);
  if (!tex) return;
  tex.image = renderRankRiverPoster(division);
  tex.needsUpdate = true;
}

export function createRankRiverPanelTexture(division: RankRiverDivision): THREE.CanvasTexture {
  ensurePick(division);
  const t = new THREE.CanvasTexture(renderRankRiverPoster(division));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  PANEL_TEXTURES.set(division, t);
  return t;
}

export function rerollRankRivers(): { women: RankRiverPick | null; men: RankRiverPick | null } {
  randomizeRankRiver("women");
  randomizeRankRiver("men");
  return { women: describePick("women"), men: describePick("men") };
}

/** Add the "Randomize Rank Rivers" control to the Room 3 Top 15 modal tab. */
export function mountRankRiverModalControls(body: HTMLElement): void {
  ensurePick("women");
  ensurePick("men");
  const bar = document.createElement("div");
  bar.className = "r3-rank-river-controls";
  bar.dataset.r3RankRiver = "1";
  bar.style.cssText =
    "display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 12px;padding:8px 12px;background:#FBF8F1;border:1px solid rgba(178,124,60,0.45);border-radius:8px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;color:#2E2A27;";
  const title = document.createElement("strong");
  title.textContent = "Top 15 Wall · Rank Rivers";
  title.style.color = "#5A3E2B";
  const status = document.createElement("span");
  status.dataset.r3RankRiverStatus = "1";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "r3-btn is-ghost";
  btn.dataset.r3RankRiverReroll = "1";
  btn.textContent = "Randomize Rank Rivers";
  const sync = () => {
    const w = describePick("women");
    const m = describePick("men");
    status.textContent =
      "Women: " + (w ? w.keeper : "—") + "   ·   Men: " + (m ? m.keeper : "—");
  };
  btn.addEventListener("click", () => {
    rerollRankRivers();
    sync();
  });
  sync();
  bar.append(title, status, btn);
  body.append(bar);
}

// Debug/verification hook (read picks, force a keeper, re-roll).
if (typeof window !== "undefined") {
  (window as unknown as { __room3RankRiver?: unknown }).__room3RankRiver = {
    picks: () => ({ women: getRankRiverPick("women"), men: getRankRiverPick("men") }),
    reroll: () => rerollRankRivers(),
    select: (division: RankRiverDivision, name: string) => selectRankRiverKeeper(division, name),
    poster: (division: RankRiverDivision) => renderRankRiverPoster(division).toDataURL("image/png"),
  };
}
