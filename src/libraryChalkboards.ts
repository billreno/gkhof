// Research Library back wall: two matched slate chalkboards in a technical
// "tactical science studio" drafting style.
//   FIG. 01  FREE-KICK WALL GEOMETRY   (wall numbers by zone / angle / distance)
//   FIG. 02  ANGLE REDUCTION & SET-PIECE ARCS (cutting down the angle, corner delivery arcs)
// Textures are drawn procedurally at high resolution; the boards are clickable exhibits
// that open a close-reading inspection overlay (see chalkboardInspect.ts).
import * as THREE from "three";

type Pt = { x: number; z: number };

export const BOARD_W = 2560;
export const BOARD_H = 1440;

const INK = "#f1ede4"; // off-white chalk
const INK_DIM = "rgba(241,237,228,0.62)";
const INK_FAINT = "rgba(241,237,228,0.30)";
const HAIR = "rgba(241,237,228,0.13)";
const OCHRE = "#d8a657";
const SAGE = "#8fb39c";
const TERR = "#d17a5e";
const SANS = '"Montserrat", "Helvetica Neue", Arial, sans-serif';

// Deterministic PRNG for slate grain / chalk dust.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function slateBackground(g: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const r = rng(seed);
  g.fillStyle = "#1d2325";
  g.fillRect(0, 0, w, h);
  // gentle tonal variation
  const grad = g.createRadialGradient(w * 0.5, h * 0.45, h * 0.1, w * 0.5, h * 0.5, w * 0.7);
  grad.addColorStop(0, "rgba(255,255,255,0.025)");
  grad.addColorStop(1, "rgba(0,0,0,0.16)");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // fine slate grain
  for (let i = 0; i < 26000; i++) {
    const x = r() * w;
    const y = r() * h;
    const light = r() > 0.5;
    g.fillStyle = light ? `rgba(255,255,255,${0.012 + r() * 0.03})` : `rgba(0,0,0,${0.03 + r() * 0.06})`;
    g.fillRect(x, y, 1 + r() * 2.2, 1 + r() * 1.4);
  }
  // faint erased-chalk atmospheric patina: broad soft smears
  for (let i = 0; i < 26; i++) {
    const x = r() * w;
    const y = r() * h;
    const rx = 160 + r() * 420;
    const ry = 30 + r() * 90;
    g.save();
    g.translate(x, y);
    g.rotate((r() - 0.5) * 0.5);
    const sm = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    sm.addColorStop(0, `rgba(226,222,210,${0.018 + r() * 0.02})`);
    sm.addColorStop(1, "rgba(226,222,210,0)");
    g.fillStyle = sm;
    g.scale(1, ry / rx);
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // chalk dust specks
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(241,237,228,${0.02 + r() * 0.06})`;
    g.fillRect(r() * w, r() * h, 1.2, 1.2);
  }
  // thin inner drafting border with corner ticks
  g.strokeStyle = "rgba(241,237,228,0.22)";
  g.lineWidth = 2;
  g.strokeRect(44, 44, w - 88, h - 88);
  g.strokeStyle = "rgba(216,166,87,0.55)";
  g.lineWidth = 3;
  const t = 26;
  for (const [cx, cy, sx, sy] of [[44, 44, 1, 1], [w - 44, 44, -1, 1], [44, h - 44, 1, -1], [w - 44, h - 44, -1, -1]] as const) {
    g.beginPath();
    g.moveTo(cx + sx * t, cy);
    g.lineTo(cx, cy);
    g.lineTo(cx, cy + sy * t);
    g.stroke();
  }
}

function text(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color = INK,
  weight = 500,
  align: CanvasTextAlign = "left",
  spacing = 0,
) {
  g.font = `${weight} ${size}px ${SANS}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  if (!spacing) {
    g.fillText(s, x, y);
    return g.measureText(s).width;
  }
  const chars = [...s];
  const widths = chars.map((c) => g.measureText(c).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let cx = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  const prev = g.textAlign;
  g.textAlign = "left";
  chars.forEach((c, i) => {
    g.fillText(c, cx, y);
    cx += widths[i];
  });
  g.textAlign = prev;
  return total;
}

function line(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color = INK, lw = 3, dash: number[] = []) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.setLineDash(dash);
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.restore();
}

function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color = INK, lw = 3, head = 16) {
  line(g, x0, y0, x1, y1, color, lw);
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.save();
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - head * Math.cos(a - 0.38), y1 - head * Math.sin(a - 0.38));
  g.lineTo(x1 - head * Math.cos(a + 0.38), y1 - head * Math.sin(a + 0.38));
  g.closePath();
  g.fill();
  g.restore();
}

function arc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, a0: number, a1: number, color = INK, lw = 3, dash: number[] = []) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.setLineDash(dash);
  g.beginPath();
  g.arc(cx, cy, r, a0, a1);
  g.stroke();
  g.restore();
}

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color = INK) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function ring(g: CanvasRenderingContext2D, x: number, y: number, r: number, color = INK, lw = 3) {
  arc(g, x, y, r, 0, Math.PI * 2, color, lw);
}

/** Small chalk label with a subtle slate backing so it stays legible over lines. */
function tag(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = INK, align: CanvasTextAlign = "left", weight = 500, spacing = 1) {
  g.font = `${weight} ${size}px ${SANS}`;
  const chars = [...s];
  const wdt = chars.reduce((a, c) => a + g.measureText(c).width + spacing, 0) - spacing;
  const x0 = align === "center" ? x - wdt / 2 : align === "right" ? x - wdt : x;
  g.fillStyle = "rgba(29,35,37,0.78)";
  g.fillRect(x0 - 8, y - size * 0.86, wdt + 16, size * 1.18);
  text(g, s, x, y, size, color, weight, align, spacing);
}

function header(g: CanvasRenderingContext2D, fig: string, title: string, sub: string) {
  text(g, fig, 96, 128, 34, OCHRE, 600, "left", 6);
  text(g, title, 290, 130, 54, INK, 600, "left", 5);
  text(g, sub, 2464, 126, 26, INK_DIM, 500, "right", 4);
  line(g, 96, 160, 2464, 160, "rgba(241,237,228,0.35)", 2);
  // drafting tick scale along the rule
  for (let x = 96; x <= 2464; x += 40) line(g, x, 160, x, x % 200 === 96 ? 172 : 167, "rgba(241,237,228,0.25)", 1.5);
}

function footer(g: CanvasRenderingContext2D, left: string, right: string) {
  line(g, 96, 1348, 2464, 1348, "rgba(241,237,228,0.22)", 1.5);
  text(g, left, 96, 1386, 22, INK_DIM, 500, "left", 3);
  text(g, right, 2464, 1386, 22, INK_DIM, 500, "right", 3);
}

function ball(g: CanvasRenderingContext2D, x: number, y: number, r = 13) {
  g.fillStyle = INK;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#1d2325";
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const px = x + Math.cos(a) * r * 0.45;
    const py = y + Math.sin(a) * r * 0.45;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

/** Player marker seen from above: small ring with a filled centre. */
function player(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, fill = true) {
  if (fill) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#1d2325";
    g.lineWidth = 2.5;
    g.stroke();
  } else {
    ring(g, x, y, r, color, 3.5);
  }
}

// ============================================================================
// FIG. 01 — FREE-KICK WALL GEOMETRY (top-down attacking third)
// ============================================================================
export function drawBoard1(g: CanvasRenderingContext2D, w = BOARD_W, h = BOARD_H) {
  slateBackground(g, w, h, 11);
  header(g, "FIG. 01", "FREE-KICK WALL GEOMETRY", "SET-PIECE WALL CALIBRATION · TOP-DOWN PLAN");

  // Plan geometry: goal line at top, field running down. 1 yd = 27 px.
  const S = 27;
  const cx = 850; // goal centre x
  const gy = 262; // goal line y
  const Y = (yd: number) => gy + yd * S;
  const X = (yd: number) => cx + yd * S;

  // faint survey grid (5 yd)
  g.save();
  g.beginPath();
  g.rect(90, 190, 1560, 1130);
  g.clip();
  for (let yd = -30; yd <= 30; yd += 5) line(g, X(yd), 190, X(yd), 1320, HAIR, 1.2);
  for (let yd = 0; yd <= 40; yd += 5) line(g, 90, Y(yd), 1650, Y(yd), HAIR, 1.2);
  g.restore();

  // Goal & net
  g.fillStyle = "rgba(241,237,228,0.06)";
  g.fillRect(X(-4), gy - 44, 8 * S, 44);
  for (let k = -4; k <= 4; k += 1) line(g, X(k), gy - 44, X(k), gy, "rgba(241,237,228,0.18)", 1);
  for (let k = 1; k <= 2; k++) line(g, X(-4), gy - k * 15, X(4), gy - k * 15, "rgba(241,237,228,0.18)", 1);
  line(g, X(-4), gy - 44, X(4), gy - 44, INK_DIM, 2.5);
  line(g, X(-4), gy - 44, X(-4), gy, INK_DIM, 2.5);
  line(g, X(4), gy - 44, X(4), gy, INK_DIM, 2.5);

  // Goal line, boxes
  line(g, 130, gy, 1570, gy, INK, 4);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.strokeRect(X(-22), gy, 44 * S, 18 * S); // penalty area
  g.strokeRect(X(-10), gy, 20 * S, 6 * S); // goal area
  dot(g, cx, Y(12), 5, INK);
  // penalty arc
  const pa = Math.acos(6 / 10);
  arc(g, cx, Y(12), 10 * S, Math.PI / 2 - pa, Math.PI / 2 + pa, INK, 3);
  // goal posts
  dot(g, X(-4), gy, 8, OCHRE);
  dot(g, X(4), gy, 8, OCHRE);
  text(g, "GOAL 8 yd", cx, gy - 56, 22, INK_DIM, 500, "center", 3);
  tag(g, "6 yd", X(10) + 12, Y(3) + 6, 20, INK_DIM);
  tag(g, "18 yd", X(22) + 12, Y(12), 20, INK_DIM);
  tag(g, "PENALTY SPOT", cx - 14, Y(12) - 12, 18, INK_DIM, "right");

  // Distance arcs from goal centre, labels staggered down the left side
  const arcSpecs: [number, number][] = [
    [18, 62],
    [22, 54],
    [26, 48],
    [30, 43],
  ];
  for (const [yd, deg] of arcSpecs) {
    arc(g, cx, gy, yd * S, Math.PI * 0.03, Math.PI * 0.97, "rgba(241,237,228,0.42)", 2, [10, 9]);
    const a = Math.PI / 2 + (deg * Math.PI) / 180;
    tag(g, yd + " yd", cx + Math.cos(a) * yd * S, gy + Math.sin(a) * yd * S + 7, 21, INK_DIM, "center", 500, 1);
  }

  // Radial angle guide rays from goal centre at 25° and 55° off the centre line (both sides)
  for (const deg of [-55, -25, 25, 55]) {
    const a = Math.PI / 2 + (deg * Math.PI) / 180;
    line(g, cx, gy, cx + Math.cos(a) * 33.5 * S, gy + Math.sin(a) * 33.5 * S, "rgba(216,166,87,0.42)", 1.8, [4, 10]);
  }
  line(g, cx, gy, cx, Y(36.5), "rgba(241,237,228,0.28)", 1.6, [3, 9]);
  const zoneLab = (deg: number, s: string, color = OCHRE) => {
    const a = Math.PI / 2 + (deg * Math.PI) / 180;
    const rr = 35.2 * S;
    tag(g, s, cx + Math.cos(a) * rr, gy + Math.sin(a) * rr + 6, 22, color, "center", 600, 3);
  };
  zoneLab(0, "CENTRAL");
  zoneLab(-40, "HALF-SPACE");
  zoneLab(40, "HALF-SPACE");
  // right-side WIDE label omitted: it would run into the reference table
  zoneLab(70, "WIDE", TERR);
  // degree ticks where the boundary rays cross the 30 yd arc
  for (const deg of [-55, -25, 25, 55]) {
    const a = Math.PI / 2 + (deg * Math.PI) / 180;
    const rr = 30 * S;
    line(g, cx + Math.cos(a) * (rr - 12), gy + Math.sin(a) * (rr - 12), cx + Math.cos(a) * (rr + 12), gy + Math.sin(a) * (rr + 12), OCHRE, 3);
    const side = deg < 0 ? -1 : 1;
    tag(g, Math.abs(deg) + "°", cx + Math.cos(a) * (rr + 4) + side * 36, gy + Math.sin(a) * rr + 30, 19, OCHRE, "center");
  }

  // ---- Worked example: central free kick at 22 yd ----
  const bd = 22;
  const bx = cx;
  const by = Y(bd);
  // sightlines from ball to posts
  line(g, bx, by, X(-4), gy, INK_FAINT, 2, [8, 8]);
  line(g, bx, by, X(4), gy, INK_FAINT, 2, [8, 8]);
  // 10 yd regulation wall radius from the ball (toward goal)
  arc(g, bx, by, 10 * S, -Math.PI * 0.9, -Math.PI * 0.1, OCHRE, 3, [14, 9]);

  // Wall on the 10 yd arc: 5 players. Near post for this example = left post as drawn.
  const wallR = 10 * S;
  const nearPostAng = Math.atan2(gy - by, X(-4) - bx);
  const dAng = 19 / wallR;
  // outer edge of wall sits ~half a player beyond the ball -> near-post line
  const startAng = nearPostAng - dAng * 0.5;
  const wallPts: [number, number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const a = startAng + i * dAng;
    wallPts.push([bx + Math.cos(a) * wallR, by + Math.sin(a) * wallR, a]);
  }
  // ball -> near post line extended through the wall (ochre fine line)
  line(g, bx, by, bx + Math.cos(nearPostAng) * (wallR + 60), by + Math.sin(nearPostAng) * (wallR + 60), "rgba(216,166,87,0.7)", 1.8);

  // GK starting stance, just off the line, weighted toward the far post / open side (65 / 35)
  {
    const gkX = X(1.2);
    const gkY = gy + 1.1 * S;
    line(g, gkX, gkY + 14, bx + 12, by - 18, "rgba(209,122,94,0.9)", 2.5, [12, 8]);
    player(g, gkX, gkY, 13, TERR);
    tag(g, "GK", gkX + 24, gkY - 12, 20, TERR, "left", 600);
    line(g, X(-3.6), gy + 16, X(3.6), gy + 16, "rgba(209,122,94,0.55)", 2);
    for (const k of [-3.6, 3.6]) line(g, X(k), gy + 8, X(k), gy + 24, "rgba(209,122,94,0.55)", 2);
    line(g, gkX, gy + 8, gkX, gy + 24, TERR, 2.5);
    tag(g, "GK STANCE · 65 / 35 TOWARD FAR POST", X(4) + 30, gy + 24, 19, TERR, "left", 600, 1.5);
    tag(g, "CLEAR SIGHTLINE TO BALL", X(7.2), Y(8.6), 20, TERR, "left", 600, 1.5);
    line(g, X(7.2) - 6, Y(8.6) - 6, (gkX + bx) / 2 + 14, (gkY + by) / 2 + 6, "rgba(209,122,94,0.6)", 1.5);
  }

  for (const [px, py] of wallPts) player(g, px, py, 12, SAGE);

  // +1/2 player offset: dimension between the post line and the outer wall player
  {
    const lx = bx + Math.cos(nearPostAng) * wallR;
    const ly = by + Math.sin(nearPostAng) * wallR;
    const ox = wallPts[0][0];
    const oy = wallPts[0][1];
    const nx = Math.cos(nearPostAng + Math.PI / 2);
    const ny = Math.sin(nearPostAng + Math.PI / 2);
    const off = 40;
    const ax = lx - nx * off, ay = ly - ny * off;
    const bxx = ox - nx * off, byy = oy - ny * off;
    line(g, lx, ly, ax - nx * 8, ay - ny * 8, OCHRE, 1.5);
    line(g, ox, oy, bxx - nx * 8, byy - ny * 8, OCHRE, 1.5);
    arrow(g, ax, ay, bxx, byy, OCHRE, 2.5, 9);
    arrow(g, bxx, byy, ax, ay, OCHRE, 2.5, 9);
    const labx = (ax + bxx) / 2 - nx * 150;
    const laby = (ay + byy) / 2 - ny * 150;
    line(g, (ax + bxx) / 2 - nx * 6, (ay + byy) / 2 - ny * 6, labx + 110, laby + 6, "rgba(216,166,87,0.6)", 1.5);
    tag(g, "+½ PLAYER OUTSIDE POST LINE", labx + 100, laby, 20, OCHRE, "right", 600, 1.5);
    tag(g, "NEAR-POST LINE", bx + Math.cos(nearPostAng) * (wallR + 70) - 8, by + Math.sin(nearPostAng) * (wallR + 70) - 14, 18, OCHRE, "right", 500, 1.5);
  }

  // 10 yd radius dimension from ball to the arc, right side
  {
    const a = -Math.PI * 0.3;
    const ex = bx + Math.cos(a) * wallR;
    const ey = by + Math.sin(a) * wallR;
    line(g, bx + 14, by - 8, ex, ey, OCHRE, 2);
    tag(g, "10 yd WALL RADIUS", (bx + ex) / 2 + 20, (by + ey) / 2 + 44, 20, OCHRE, "left", 600, 1.5);
  }
  ball(g, bx, by, 14);
  tag(g, "BALL · 22 yd, CENTRAL", bx, by + 50, 21, INK, "center", 600, 2);

  // ---- Reference table (right) ----
  const tx0 = 1700;
  const tx1 = 2464;
  text(g, "WALL NUMBERS BY ZONE", tx0, 236, 30, INK, 600, "left", 4);
  text(g, "COACHING GUIDE · ADJUST FOR TAKER & RUNNERS", tx0, 270, 19, INK_DIM, 500, "left", 2);
  const rows: [string, string, string, string, string][] = [
    ["CENTRAL", "18–24 yd", "4–5", "High threat to both posts. Wall protects the", "near post, set +½ player outside the post line."],
    ["HALF-SPACE", "18–25 yd", "3–4", "Angled barrier covering the near post; GK takes", "the far two-thirds with a clear sightline."],
    ["WIDE / TIGHT ANGLE", "< 25°", "1–2", "Blocks the driven near-post shot or cutback;", "keeps defenders free to mark runners."],
    ["LONG RANGE", "26–32+ yd", "2–3", "Or 1–2 from wide areas; prioritise a clear GK", "sightline over a dense wall."],
  ];
  const cols = [SAGE, OCHRE, OCHRE, TERR];
  let ry = 300;
  const rh = 196;
  rows.forEach((r, i) => {
    g.fillStyle = "rgba(241,237,228,0.035)";
    g.fillRect(tx0, ry, tx1 - tx0, rh - 14);
    g.fillStyle = cols[i];
    g.fillRect(tx0, ry, 6, rh - 14);
    text(g, r[0], tx0 + 28, ry + 46, 28, INK, 600, "left", 3);
    text(g, r[1], tx0 + 28, ry + 84, 22, INK_DIM, 500, "left", 2);
    text(g, r[2], tx1 - 26, ry + 76, 62, cols[i], 600, "right", 1);
    text(g, "IN WALL", tx1 - 28, ry + 104, 16, INK_DIM, 500, "right", 3);
    text(g, r[3], tx0 + 28, ry + 128, 20, INK_DIM, 500);
    text(g, r[4], tx0 + 28, ry + 156, 20, INK_DIM, 500);
    ry += rh;
  });

  // legend under plan? put legend at bottom-left of plan area
  footer(g, "WALL MUST STAND 10 yd (9.15 m) FROM THE BALL", "ANGLES MEASURED FROM THE GOAL CENTRE LINE");
}

// ============================================================================
// FIG. 02 — ANGLE REDUCTION & SET-PIECE ARCS
// ============================================================================
export function drawBoard2(g: CanvasRenderingContext2D, w = BOARD_W, h = BOARD_H) {
  slateBackground(g, w, h, 29);
  header(g, "FIG. 02", "ANGLE REDUCTION & SET-PIECE ARCS", "GOALKEEPING GEOMETRY · TOP-DOWN PLAN");

  // vertical divider between the two studies
  line(g, 1450, 200, 1450, 1320, "rgba(241,237,228,0.18)", 1.5);
  text(g, "A · CUTTING DOWN THE ANGLE", 100, 222, 28, INK, 600, "left", 4);
  text(g, "B · CORNER & WIDE DELIVERY ARCS", 1500, 222, 28, INK, 600, "left", 4);

  // ======================= A · angle reduction =======================
  {
    const S = 40; // px per yard
    const cx = 760;
    const gy = 330;
    const Y = (yd: number) => gy + yd * S;
    const X = (yd: number) => cx + yd * S;

    // survey grid
    g.save();
    g.beginPath();
    g.rect(90, 250, 1330, 1000);
    g.clip();
    for (let yd = -16; yd <= 16; yd += 2) line(g, X(yd), 250, X(yd), 1250, HAIR, 1);
    for (let yd = -2; yd <= 24; yd += 2) line(g, 90, Y(yd), 1420, Y(yd), HAIR, 1);
    g.restore();

    // goal & net
    g.fillStyle = "rgba(241,237,228,0.06)";
    g.fillRect(X(-4), gy - 50, 8 * S, 50);
    for (let k = -4; k <= 4; k += 1) line(g, X(k), gy - 50, X(k), gy, "rgba(241,237,228,0.18)", 1);
    line(g, X(-4), gy - 50, X(4), gy - 50, INK_DIM, 2.5);
    line(g, X(-4), gy - 50, X(-4), gy, INK_DIM, 2.5);
    line(g, X(4), gy - 50, X(4), gy, INK_DIM, 2.5);
    line(g, 120, gy, 1400, gy, INK, 4);
    g.strokeStyle = INK_DIM;
    g.lineWidth = 2.5;
    g.strokeRect(X(-10), gy, 20 * S, 6 * S);
    dot(g, X(-4), gy, 8, OCHRE);
    dot(g, X(4), gy, 8, OCHRE);
    text(g, "GOAL LINE", 132, gy - 14, 18, INK_DIM, 500, "left", 3);

    // ball, slightly off centre
    const bx = X(2.2);
    const by = Y(17.5);
    const Lp: [number, number] = [X(-4), gy];
    const Rp: [number, number] = [X(4), gy];

    // shooting cone: sightlines ball -> posts, shaded
    g.fillStyle = "rgba(241,237,228,0.05)";
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(Lp[0], Lp[1]);
    g.lineTo(Rp[0], Rp[1]);
    g.closePath();
    g.fill();
    line(g, bx, by, Lp[0], Lp[1], INK, 2.5, [12, 8]);
    line(g, bx, by, Rp[0], Rp[1], INK, 2.5, [12, 8]);

    // bisector: ball -> goal centre
    line(g, bx, by, cx, gy, OCHRE, 2.2, [4, 8]);
    tag(g, "BISECTOR", (bx + cx) / 2 + 150, (by + gy) / 2 + 150, 19, OCHRE, "left", 600, 2);

    // shooting angle theta at the ball
    const aL = Math.atan2(Lp[1] - by, Lp[0] - bx);
    const aR = Math.atan2(Rp[1] - by, Rp[0] - bx);
    arc(g, bx, by, 120, aL, aR, INK, 2.5);
    tag(g, "θ  SHOOTING CONE", bx + 150, by - 118, 22, INK, "left", 600, 1.5);

    // GK positions along the bisector
    const ux = (cx - bx) / Math.hypot(cx - bx, gy - by);
    const uy = (gy - by) / Math.hypot(cx - bx, gy - by);
    const px = -uy, py = ux; // perpendicular
    const wing = 1.35 * S; // half wingspan
    type Pos = { d: number; label: string; color: string };
    const positions: Pos[] = [
      { d: 0.6, label: "GK ON LINE", color: TERR },
      { d: 4.2, label: "GK ADVANCED 3–5 yd", color: SAGE },
    ];
    const goalDist = Math.hypot(cx - bx, gy - by);
    const covered: { a0: number; a1: number }[] = [];
    for (const p of positions) {
      const gx = cx - ux * p.d * S;
      const gyk = gy - uy * p.d * S;
      // positioning arc centred on the ball through the GK
      const rr = Math.hypot(gx - bx, gyk - by);
      arc(g, bx, by, rr, aL - 0.04, aR + 0.04, p.color === TERR ? "rgba(209,122,94,0.45)" : "rgba(143,179,156,0.5)", 1.8, [3, 7]);
      // wingspan chord perpendicular to bisector
      const e0: [number, number] = [gx - px * wing, gyk - py * wing];
      const e1: [number, number] = [gx + px * wing, gyk + py * wing];
      line(g, e0[0], e0[1], e1[0], e1[1], p.color, 7);
      dot(g, gx, gyk, 6, p.color);
      // tangent lines from ball through chord ends, extended to the goal line
      const ext = (e: [number, number]) => {
        const dx = e[0] - bx, dy = e[1] - by;
        const t = (gy - by) / dy;
        return [bx + dx * t, gy] as [number, number];
      };
      const t0 = ext(e0), t1 = ext(e1);
      line(g, bx, by, t0[0], t0[1], p.color, 2, [8, 7]);
      line(g, bx, by, t1[0], t1[1], p.color, 2, [8, 7]);
      // covered span on the goal line
      const yy = p.d < 1 ? gy - 12 : gy - 26;
      line(g, t0[0], yy, t1[0], yy, p.color, 5);
      covered.push({ a0: Math.atan2(e0[1] - by, e0[0] - bx), a1: Math.atan2(e1[1] - by, e1[0] - bx) });
      void goalDist;
    }
    // labels for GK positions
    {
      const p0 = positions[0], p1 = positions[1];
      const g0: [number, number] = [cx - ux * p0.d * S, gy - uy * p0.d * S];
      const g1: [number, number] = [cx - ux * p1.d * S, gy - uy * p1.d * S];
      tag(g, p0.label, g0[0] + wing + 26, g0[1] + 8, 19, TERR, "left", 600, 1.5);
      tag(g, p1.label, g1[0] + wing + 26, g1[1] + 8, 19, SAGE, "left", 600, 1.5);
      // advance arrow along bisector
      const s0: [number, number] = [cx - ux * 1.3 * S - px * 46, gy - uy * 1.3 * S - py * 46];
      const s1: [number, number] = [cx - ux * 3.5 * S - px * 46, gy - uy * 3.5 * S - py * 46];
      arrow(g, s0[0], s0[1], s1[0], s1[1], OCHRE, 2.5, 12);
      tag(g, "Δd", (s0[0] + s1[0]) / 2 - 34, (s0[1] + s1[1]) / 2 + 8, 22, OCHRE, "center", 600);
    }
    ball(g, bx, by, 14);
    tag(g, "BALL", bx, by + 46, 20, INK, "center", 600, 2);

    // notes panel bottom-left
    const nx = 110, ny = 1060;
    g.fillStyle = "rgba(241,237,228,0.035)";
    g.fillRect(nx, ny, 560, 250);
    line(g, nx, ny, nx, ny + 250, OCHRE, 4);
    text(g, "ADVANCING OFF THE LINE   Δd → Δθ", nx + 24, ny + 42, 21, OCHRE, 600, "left", 1.5);
    text(g, "θ₁  exposed angle with the GK on the line", nx + 24, ny + 86, 20, TERR, 500);
    text(g, "θ₂  exposed angle, GK advanced 3–5 yd", nx + 24, ny + 120, 20, SAGE, 500);
    text(g, "θ₁ > θ₂   effective target reduced", nx + 24, ny + 164, 22, INK, 600);
    text(g, "Same reach covers a wider share of the", nx + 24, ny + 204, 19, INK_DIM, 500);
    text(g, "cone as the GK closes distance to the ball.", nx + 24, ny + 230, 19, INK_DIM, 500);
  }

  // ======================= B · corner & wide delivery =======================
  {
    const S = 38;
    const gx0 = 1560; // goal line x (goal on the left)
    const cy = 560; // goal centre y
    const Xd = (yd: number) => gx0 + yd * S; // distance out from goal line
    const Yw = (yd: number) => cy + yd * S; // across, + = toward bottom corner

    g.save();
    g.beginPath();
    g.rect(1480, 250, 1000, 1000);
    g.clip();
    for (let yd = -1; yd <= 22; yd += 2) line(g, Xd(yd), 250, Xd(yd), 1250, HAIR, 1);
    for (let yd = -9; yd <= 13; yd += 2) line(g, 1480, Yw(yd), 2480, Yw(yd), HAIR, 1);
    g.restore();

    // goal
    g.fillStyle = "rgba(241,237,228,0.06)";
    g.fillRect(gx0 - 46, Yw(-4), 46, 8 * S);
    line(g, gx0 - 46, Yw(-4), gx0, Yw(-4), INK_DIM, 2.5);
    line(g, gx0 - 46, Yw(4), gx0, Yw(4), INK_DIM, 2.5);
    line(g, gx0 - 46, Yw(-4), gx0 - 46, Yw(4), INK_DIM, 2.5);
    line(g, gx0, 262, gx0, 1240, INK, 4); // goal line
    g.strokeStyle = INK_DIM;
    g.lineWidth = 2.5;
    g.strokeRect(gx0, Yw(-10), 6 * S, 20 * S); // goal area
    g.strokeRect(gx0, Yw(-9) - 9 * S + 9 * S, 18 * S, 0); // noop
    g.strokeRect(gx0, cy - 22 * S > 250 ? cy - 22 * S : 250, 18 * S, 0);
    // penalty area (partial)
    line(g, gx0, Yw(-9) - 0, Xd(18), Yw(-9) - 0, INK_DIM, 2.5);
    line(g, Xd(18), Yw(-9), Xd(18), 1250, INK_DIM, 2.5);
    dot(g, gx0, Yw(-4), 8, OCHRE);
    dot(g, gx0, Yw(4), 8, OCHRE);
    tag(g, "FAR POST", gx0 - 56, Yw(-4) - 14, 18, OCHRE, "right", 600, 1.5);
    tag(g, "NEAR POST", gx0 - 56, Yw(4) + 30, 18, OCHRE, "right", 600, 1.5);

    // corner arc & flag at bottom right area: corner is where goal line meets touchline.
    const touchY = Yw(11.5);
    line(g, gx0, touchY, 2470, touchY, INK, 3);
    arc(g, gx0, touchY, S, -Math.PI / 2, 0, INK_DIM, 2);
    const fx = gx0 + 14, fy = touchY - 14;
    ball(g, fx, fy, 12);
    tag(g, "CORNER", fx + 30, fy + 34, 19, INK, "left", 600, 2);

    // delivery arcs from corner
    // inswinger: curves toward goal, arriving near the near-post / 6 yd area
    g.save();
    g.strokeStyle = OCHRE;
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(fx, fy);
    g.bezierCurveTo(Xd(9), Yw(8.2), Xd(4.2), Yw(3.2), Xd(1.6), Yw(1.2));
    g.stroke();
    g.restore();
    arrow(g, Xd(2.6), Yw(2.0), Xd(1.5), Yw(1.1), OCHRE, 3.5, 16);
    // outswinger: curves away from goal, arriving toward the far side / edge of the box
    g.save();
    g.strokeStyle = SAGE;
    g.lineWidth = 3.5;
    g.setLineDash([16, 9]);
    g.beginPath();
    g.moveTo(fx, fy);
    g.bezierCurveTo(Xd(12.5), Yw(6.0), Xd(11.5), Yw(-1.5), Xd(7.2), Yw(-5.2));
    g.stroke();
    g.restore();
    arrow(g, Xd(8.6), Yw(-4.2), Xd(7.1), Yw(-5.3), SAGE, 3, 16);
    tag(g, "INSWINGER · TOWARD GOAL", Xd(6.4), Yw(6.6), 19, OCHRE, "left", 600, 1.5);
    tag(g, "OUTSWINGER · AWAY FROM GOAL", Xd(12.6), Yw(1.2), 19, SAGE, "center", 600, 1.5);

    // zones
    g.fillStyle = "rgba(216,166,87,0.10)";
    g.fillRect(gx0, Yw(-3.2), 4.2 * S, 6.4 * S);
    g.strokeStyle = "rgba(216,166,87,0.6)";
    g.lineWidth = 1.8;
    g.setLineDash([6, 6]);
    g.strokeRect(gx0, Yw(-3.2), 4.2 * S, 6.4 * S);
    g.setLineDash([]);
    tag(g, "CLAIM ZONE", Xd(2.1), Yw(-3.2) - 12, 18, OCHRE, "center", 600, 1.5);

    // GK start ~1/3 off back post
    const gkX = Xd(1.4);
    const gkYv = Yw(-4 + 8 / 3);
    player(g, gkX, gkYv, 13, TERR);
    tag(g, "GK START · ~⅓ OFF BACK POST", gkX + 26, gkYv - 22, 18, TERR, "left", 600, 1);
    // open body shape 45°: short facing indicator toward ball and field
    const fa = Math.atan2(fy - gkYv, fx - gkX) - Math.PI / 4 * 0.0;
    arrow(g, gkX, gkYv, gkX + Math.cos(fa) * 70, gkYv + Math.sin(fa) * 70, TERR, 2.2, 11);
    tag(g, "OPEN BODY ~45° · SEE BALL + RUNNERS", gkX + 22, gkYv + 44, 17, TERR, "left", 500, 1);

    // danger vectors to near and far post
    arrow(g, Xd(5.4), Yw(6.8), gx0 + 14, Yw(3.6), "rgba(241,237,228,0.7)", 2, 12);
    arrow(g, Xd(6.0), Yw(-7.2), gx0 + 14, Yw(-3.8), "rgba(241,237,228,0.7)", 2, 12);

    // notes
    const nx = 1500, ny = 1078;
    g.fillStyle = "rgba(241,237,228,0.035)";
    g.fillRect(nx, ny, 950, 250);
    line(g, nx, ny, nx, ny + 250, SAGE, 4);
    text(g, "READING THE DELIVERY", nx + 24, ny + 42, 21, SAGE, 600, "left", 1.5);
    text(g, "Inswinger bends toward goal: attack the ball early, protect the near post.", nx + 24, ny + 86, 20, INK_DIM, 500);
    text(g, "Outswinger bends away: hold position, protect the goal line and far post.", nx + 24, ny + 122, 20, INK_DIM, 500);
    text(g, "Start ~⅓ of the goal width off the back post, body open ~45°", nx + 24, ny + 164, 20, INK, 500);
    text(g, "to see the ball and runners. Claim inside the 6 yd area; hold when crowded.", nx + 24, ny + 198, 20, INK, 500);
  }

  footer(g, "BISECTOR: LINE FROM BALL TO GOAL CENTRE", "CORNER ARCS SHOWN FROM THE NEAR CORNER");
}

export function renderBoard(which: 1 | 2): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = BOARD_W;
  c.height = BOARD_H;
  const g = c.getContext("2d")!;
  if (which === 1) drawBoard1(g);
  else drawBoard2(g);
  return c;
}

// ---------------------------------------------------------------------------
// Physical boards on the Research Library back wall
// ---------------------------------------------------------------------------
export interface ChalkboardMountDeps {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  garbage: { maps: Set<THREE.Texture> };
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  toWorld: (u: number, v: number) => { x: number; z: number };
  roomYaw: number;
  uBackLeft: number;
  width: number;
  depth: number;
}

export interface ChalkboardMountResult {
  /** Centre of the pair on the wall, for proximity prompts. */
  spot: { x: number; z: number };
  canvases: HTMLCanvasElement[];
}

export function mountLibraryChalkboards(d: ChalkboardMountDeps): ChalkboardMountResult {
  const canvases = [renderBoard(1), renderBoard(2)];
  const textures = canvases.map((c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    d.garbage.maps.add(t);
    return t;
  });
  // Redraw once the bundled Montserrat faces are ready so labels use the intended type.
  if (typeof document !== "undefined" && document.fonts) {
    Promise.all([document.fonts.load('600 40px "Montserrat"'), document.fonts.load('500 40px "Montserrat"')])
      .then(() => {
        [1, 2].forEach((n, i) => {
          const g = canvases[i].getContext("2d")!;
          if (n === 1) drawBoard1(g);
          else drawBoard2(g);
          textures[i].needsUpdate = true;
        });
      })
      .catch(() => {});
  }

  const wallW = d.width - d.uBackLeft;
  const gap = 0.42;
  const sideMargin = 0.62;
  const bw = (wallW - gap - sideMargin * 2) / 2;
  const bh = bw * (BOARD_H / BOARD_W);
  const top = 3.36;
  const cy = top - bh / 2;
  const face = d.depth - 0.02; // interior plaster face (front plane)
  const boardV = face - 0.012; // lift the slate just off the plaster to avoid z-fighting

  const walnut = d.trackMat(new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.55, metalness: 0.05 }));
  const walnutLight = d.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b472c, roughness: 0.5 }));
  const bronze = d.trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.38, metalness: 0.55 }));
  const brass = d.trackMat(new THREE.MeshStandardMaterial({ color: 0xb89254, roughness: 0.34, metalness: 0.65 }));
  const chalkWhite = d.trackMat(new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.9 }));
  const chalkOchre = d.trackMat(new THREE.MeshStandardMaterial({ color: 0xd8a657, roughness: 0.9 }));
  const felt = d.trackMat(new THREE.MeshStandardMaterial({ color: 0x5b5148, roughness: 0.95 }));
  const eraserWood = d.trackMat(new THREE.MeshStandardMaterial({ color: 0x8a6442, roughness: 0.6 }));

  const place = (o: THREE.Object3D, u: number, y: number, v: number) => {
    const wpt = d.toWorld(u, v);
    o.position.set(wpt.x, y, wpt.z);
    // local +Z of the board group points into the room (-v): rotate by PI
    o.rotation.y = d.roomYaw + Math.PI;
    d.group.add(o);
  };

  const fw = 0.065; // frame width
  const centres = [
    d.uBackLeft + sideMargin + bw / 2,
    d.width - sideMargin - bw / 2,
  ];
  // The PI yaw reverses local +X, so the viewer's left is the higher-u end: put FIG. 01 there.
  const order = [1, 0];
  centres.forEach((cu, ci) => {
    const i = order[ci];
    const bg = new THREE.Group();
    bg.name = "library-chalkboard-" + (i + 1);
    // backing board
    const back = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(bw + fw * 2, bh + fw * 2, 0.035)), walnut);
    back.position.set(0, 0, -0.02);
    bg.add(back);
    // slate surface. Group +Z faces into the room after the PI yaw, which mirrors local X;
    // flip the texture horizontally so the drafting reads correctly.
    const tex = textures[i].clone();
    tex.needsUpdate = true;
    d.garbage.maps.add(tex);
    const slate = new THREE.Mesh(
      d.trackGeo(new THREE.PlaneGeometry(bw, bh)),
      d.trackMat(new THREE.MeshBasicMaterial({ map: tex })),
    );
    slate.position.set(0, 0, 0.0);
    slate.userData.exhibit = "chalkboard";
    slate.userData.board = i;
    bg.add(slate);
    d.pickables.push(slate);
    // mitered frame: four bars with slight proud depth
    const fd = 0.05;
    const mk = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(w, h, fd)), walnut);
      m.position.set(x, y, fd / 2 - 0.012);
      bg.add(m);
    };
    mk(bw + fw * 2, fw, 0, bh / 2 + fw / 2);
    mk(bw + fw * 2, fw, 0, -bh / 2 - fw / 2);
    mk(fw, bh, -bw / 2 - fw / 2, 0);
    mk(fw, bh, bw / 2 + fw / 2, 0);
    // hairline brass inlay on the inner frame edge
    const inlay = 0.006;
    const mkI = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(w, h, 0.004)), brass);
      m.position.set(x, y, fd - 0.011);
      bg.add(m);
    };
    mkI(bw + inlay * 2, inlay, 0, bh / 2 + inlay / 2);
    mkI(bw + inlay * 2, inlay, 0, -bh / 2 - inlay / 2);
    mkI(inlay, bh, -bw / 2 - inlay / 2, 0);
    mkI(inlay, bh, bw / 2 + inlay / 2, 0);

    // chalk tray / ledge
    const trayY = -bh / 2 - fw - 0.025;
    const tray = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(bw + fw * 2 + 0.06, 0.035, 0.13)), walnutLight);
    tray.position.set(0, trayY, 0.055);
    bg.add(tray);
    const lip = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(bw + fw * 2 + 0.06, 0.022, 0.012)), bronze);
    lip.position.set(0, trayY + 0.02, 0.115);
    bg.add(lip);
    // chalk sticks
    const stickX = -bw * 0.32;
    [chalkWhite, chalkWhite, chalkOchre].forEach((mat, k) => {
      const s = new THREE.Mesh(d.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 10)), mat);
      s.rotation.z = Math.PI / 2;
      s.rotation.y = (k - 1) * 0.12;
      s.position.set(stickX + k * 0.035, trayY + 0.027, 0.05 + (k % 2) * 0.018);
      bg.add(s);
    });
    // felt eraser with walnut cap
    const er = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.15, 0.035, 0.06)), felt);
    er.position.set(bw * 0.3, trayY + 0.035, 0.055);
    bg.add(er);
    const erTop = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.15, 0.014, 0.06)), eraserWood);
    erTop.position.set(bw * 0.3, trayY + 0.059, 0.055);
    bg.add(erTop);

    // slim bronze linear picture light above the board, on two short arms
    const ly = bh / 2 + fw + 0.2;
    const bar = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(bw * 0.46, 0.028, 0.035)), bronze);
    bar.position.set(0, ly, 0.2);
    bg.add(bar);
    const glow = new THREE.Mesh(
      d.trackGeo(new THREE.BoxGeometry(bw * 0.44, 0.006, 0.02)),
      d.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe6b8 })),
    );
    glow.position.set(0, ly - 0.016, 0.2);
    bg.add(glow);
    [-bw * 0.16, bw * 0.16].forEach((ax) => {
      const arm = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.014, 0.014, 0.21)), bronze);
      arm.position.set(ax, ly, 0.1);
      bg.add(arm);
    });

    bg.traverse((o) => {
      if (o !== slate) o.raycast = () => {};
    });
    place(bg, cu, cy, boardV);
  });

  return { spot: d.toWorld((d.uBackLeft + d.width) / 2, d.depth - 0.05), canvases };
}
