import * as THREE from "three";

/**
 * Rotund "Foundations: Dick, Kerr Ladies" wall protrusion built into the left foyer wall
 * between the recessed host alcove and the Pioneers wall.
 *
 * Architectural layout:
 *  - The left corridor wall widens smoothly outward around s = 5.46..9.50 so
 *    there is a generous ~3.1 m entry lane on the LEFT of the freestanding wall
 *    and a clean ~2.3 m return/exit lane on the RIGHT (glass-window side).
 *  - Front face (-s, facing spawn): slim dark-walnut & brass frieze
 *    ("01 · START HERE — FOUNDATIONS: DICK, KERR LADIES") above the 3-panel
 *    Dick, Kerr Ladies exhibition triptych with brass picture lights.
 *  - Back face (+s, facing returning visitors): warm sandstone plaster with a
 *    walnut-and-brass architectural rail and understated exit wayfinding plaque.
 *  - Flooring cues: tasteful inlaid dark-oak & brushed-brass runner curving to
 *    the LEFT around the freestanding wall toward Pioneers, plus a subtle
 *    return-lane brass cue on the right side for completing the loop.
 */

export type BayPt = { x: number; z: number };

export interface FoundationsWallFrame {
  s: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
  hL: number;
  hR: number;
}

export interface FoundationsWallPlacement {
  /** Path frame at the freestanding wall center (e.g. s = 6.8). */
  frame: FoundationsWallFrame;
  /** Corridor frame sampler for laying out the curved inlaid flooring loop cues. */
  frameAt: (s: number) => FoundationsWallFrame;
  /** Lateral offset along frame.lx (positive = left, negative = right). */
  lat: number;
}

export interface FoundationsWall {
  group: THREE.Group;
  /** Clickable exhibition panels (userData.exhibit = "foundations"). */
  pickables: THREE.Mesh[];
  /** Solid collision box for the freestanding partition wall. */
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number; ellipse?: boolean }[];
  /** Plan outline of the protrusion wall (drum arc + both tangent fillet returns), world XZ, entrance side first. */
  outline: BayPt[];
  /** Focal world point in front of the wall (for ENTER prompt range/facing). */
  spot: BayPt;
}


function makeCanvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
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

const WALL_H = 2.96;
/** Oval cylinder footprint: semi-axis along the wall width (lateral) and along the hall direction (depth). */
export const OVAL_A = 1.8;
export const OVAL_B = 0.95;

const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
const SER = '"EB Garamond", Georgia, serif';

function panelChrome(g: CanvasRenderingContext2D, w: number, h: number, dark: boolean): void {
  g.fillStyle = dark ? "#2b211a" : "#f3ebdc";
  g.fillRect(0, 0, w, h);
  if (dark) {
    const glow = g.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.3, w * 0.85);
    glow.addColorStop(0, "rgba(214, 134, 52, 0.16)");
    glow.addColorStop(1, "rgba(214, 134, 52, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  }
  g.strokeStyle = dark ? "#c89f56" : "#b89254";
  g.lineWidth = 4;
  g.strokeRect(36, 36, w - 72, h - 72);
  g.strokeStyle = dark ? "rgba(200, 159, 86, 0.35)" : "rgba(74, 54, 38, 0.25)";
  g.lineWidth = 2;
  g.strokeRect(48, 48, w - 96, h - 96);
}

/** Front-left panel: essay Chapter I. */
function drawChapterI(): THREE.CanvasTexture {
  return makeCanvasTex(1000, 1360, (g, w, h) => {
    panelChrome(g, w, h, false);
    const L = 86;
    const maxW = w - 172;
    g.textAlign = "left";
    g.fillStyle = "#9c4b1e";
    g.font = "700 38px " + F;
    g.fillText("CHAPTER I  ·  1917–1920", L, 128);
    g.fillStyle = "#c89f56";
    g.fillRect(L, 148, 96, 6);

    g.fillStyle = "#261b14";
    g.font = "700 76px " + SER;
    g.fillText("The Crowds", L, 242);
    g.fillText("They Feared", L, 326);

    g.fillStyle = "#2b2018";
    g.fillRect(L, 384, maxW, 206);
    g.fillStyle = "#e8c27a";
    g.font = "700 112px " + F;
    g.fillText("53,000", L + 34, 498);
    g.fillStyle = "#f4ead8";
    g.font = "500 34px " + F;
    g.fillText("GOODISON PARK  ·  BOXING DAY 1920", L + 34, 556);

    g.fillStyle = "#36281e";
    g.font = "400 38px " + SER;
    let y = 664;
    y = wrapText(
      g,
      "Formed in 1917 by munitions workers at Dick, Kerr & Co. in Preston, the team drew 10,000 on Christmas Day 1917 and played England’s first recognized women’s internationals against France in 1920.",
      L,
      y,
      maxW,
      54,
    );
    y += 28;
    wrapText(
      g,
      "At Goodison Park on Boxing Day 1920, 53,000 packed the stands — with thousands more locked outside — setting a women’s club attendance record that stood for nearly a century.",
      L,
      y,
      maxW,
      54,
    );

    g.fillStyle = "#8a6a3a";
    g.font = "600 30px " + F;
    g.fillText("PRESTON, LANCASHIRE  ·  ENGLAND", L, h - 88);
  });
}

/** Front-right panel: essay Chapter II. */
function drawChapterII(): THREE.CanvasTexture {
  return makeCanvasTex(1000, 1360, (g, w, h) => {
    panelChrome(g, w, h, true);
    const L = 86;
    const maxW = w - 172;
    g.textAlign = "left";
    g.fillStyle = "#e8bc72";
    g.font = "700 38px " + F;
    g.fillText("CHAPTER II  ·  DECEMBER 5, 1921", L, 128);
    g.fillStyle = "#d96b27";
    g.fillRect(L, 148, 96, 6);

    g.fillStyle = "#faf3e6";
    g.font = "700 78px " + SER;
    g.fillText("An Unfair Ban", L, 246);

    // Quote card tall enough for the four wrapped quote lines plus the attribution
    // beneath them (the old 262 px card let the 4th quote line run into the attribution).
    const quoteTop = 300;
    const quoteH = 306;
    g.fillStyle = "rgba(184, 72, 34, 0.18)";
    g.fillRect(L, quoteTop, maxW, quoteH);
    g.fillStyle = "#d96b27";
    g.fillRect(L, quoteTop, 10, quoteH);
    g.fillStyle = "#fbf2e3";
    g.font = "italic 42px " + SER;
    wrapText(
      g,
      "“Council felt impelled to express the strong opinion that the game of football is quite unsuitable for females and should not be encouraged.”",
      L + 36,
      362,
      maxW - 60,
      54,
    );
    g.fillStyle = "#e0b673";
    g.font = "600 28px " + F;
    // Attribution sits below the last quote line (baseline 524, descenders to ~537).
    g.fillText("— THE FOOTBALL ASSOCIATION, DECEMBER 5, 1921", L + 36, quoteTop + quoteH - 24);

    g.fillStyle = "#ece0cc";
    g.font = "400 37px " + SER;
    let y = 680;
    y = wrapText(
      g,
      "The FA barred women’s matches from every affiliated ground and forbade FA referees from officiating them. Built on hollow pretexts, the real motive was jealousy and control.",
      L,
      y,
      maxW,
      52,
    );
    y += 26;
    wrapText(
      g,
      "With a single vote, an all-male governing body stripped women of England’s stadiums, qualified referees, and left that ban in place for fifty years, until 1971.",
      L,
      y,
      maxW,
      52,
    );

    const fy = h - 176;
    g.strokeStyle = "rgba(232, 194, 122, 0.35)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(L, fy);
    g.lineTo(w - L, fy);
    g.stroke();
    g.fillStyle = "#d9c4a2";
    g.font = "600 28px " + F;
    g.fillText("CLICK OR PRESS ENTER TO READ THE FULL ESSAY", L, fy + 56);
  });
}

/** Back panel: essay Chapter III (viewer's left on the back face). */
function drawChapterIII(): THREE.CanvasTexture {
  return makeCanvasTex(1000, 1360, (g, w, h) => {
    panelChrome(g, w, h, true);
    const L = 86;
    const maxW = w - 172;
    g.textAlign = "left";
    g.fillStyle = "#e8bc72";
    g.font = "700 38px " + F;
    g.fillText("CHAPTER III  ·  1922–1991", L, 128);
    g.fillStyle = "#d96b27";
    g.fillRect(L, 148, 96, 6);

    g.fillStyle = "#faf3e6";
    g.font = "700 78px " + SER;
    g.fillText("A Worldwide", L, 244);
    g.fillText("Setback", L, 328);

    // Timeline chips
    const chips: [string, string][] = [
      ["1922", "CANADA BARS DICK, KERR LADIES"],
      ["1941", "BRAZIL BAN (TO 1979)"],
      ["1955", "WEST GERMANY BAN (TO 1970)"],
      ["1991", "FIRST FIFA WOMEN’S WORLD CUP"],
    ];
    let cy = 376;
    for (const [yr, label] of chips) {
      g.fillStyle = "rgba(184, 72, 34, 0.18)";
      g.fillRect(L, cy, maxW, 62);
      g.fillStyle = "#d96b27";
      g.fillRect(L, cy, 8, 62);
      g.fillStyle = "#e8c27a";
      g.font = "700 40px " + F;
      g.fillText(yr, L + 26, cy + 43);
      g.fillStyle = "#f4ead8";
      g.font = "500 30px " + F;
      g.fillText(label, L + 130, cy + 42);
      cy += 74;
    }

    g.fillStyle = "#ece0cc";
    g.font = "400 37px " + SER;
    let y = cy + 56;
    y = wrapText(
      g,
      "Because England was football’s institutional gatekeeper, the FA’s 1921 resolution handed conservative federations around the world a blueprint for locking women out of the game.",
      L,
      y,
      maxW,
      52,
    );
    y += 26;
    wrapText(
      g,
      "Generations of players and goalkeepers were denied coaching, pitches, national teams, and professional pathways because the men running the sport chose to shut the gates.",
      L,
      y,
      maxW,
      52,
    );

    g.fillStyle = "#e8bc72";
    g.font = "700 32px " + F;
    g.fillText("CLICK OR PRESS ENTER TO READ THE FULL ESSAY", L, h - 88);
  });
}

/** Back panel: essay Chapter IV (viewer's right on the back face). */
function drawChapterIV(): THREE.CanvasTexture {
  return makeCanvasTex(1000, 1360, (g, w, h) => {
    panelChrome(g, w, h, false);
    const L = 86;
    const maxW = w - 172;
    g.textAlign = "left";
    g.fillStyle = "#9c4b1e";
    g.font = "700 38px " + F;
    g.fillText("CHAPTER IV  ·  1922–1965", L, 128);
    g.fillStyle = "#c89f56";
    g.fillRect(L, 148, 96, 6);

    g.fillStyle = "#261b14";
    g.font = "700 76px " + SER;
    g.fillText("Defiance: The Club", L, 242);
    g.fillText("That Refused to Fold", L, 326);

    g.fillStyle = "#2b2018";
    g.fillRect(L, 384, maxW, 206);
    g.fillStyle = "#e8c27a";
    g.font = "700 104px " + F;
    g.fillText("759 – 46 – 28", L + 34, 496);
    g.fillStyle = "#f4ead8";
    g.font = "500 34px " + F;
    g.fillText("833 MATCHES  ·  PRESTON LADIES UNTIL 1965", L + 34, 556);

    g.fillStyle = "#36281e";
    g.font = "400 37px " + SER;
    let y = 662;
    y = wrapText(
      g,
      "Manager Alfred “Pop” Frankland vowed the team would keep playing “even if we have to play on ploughed fields.” Locked out of FA stadiums, they played on rugby grounds, unaffiliated pitches, and public parks.",
      L,
      y,
      maxW,
      53,
    );
    y += 28;
    wrapText(
      g,
      "Blocked in Canada in 1922, they toured the U.S. and went 3–3–3 against American men’s clubs. Renamed Preston Ladies F.C. in 1926, the club kept playing until 1965.",
      L,
      y,
      maxW,
      53,
    );

    g.fillStyle = "#8a6a3a";
    g.font = "600 30px " + F;
    g.fillText("IN GOAL: E. CLAYTON · ANNIE HASTIE · EMMA GRICE · JUNE GREGSON", L, h - 88);
  });
}

/**
 * Open elliptical-cylinder shell spanning theta in [t0, t1] (theta 0 = front centre, +Z),
 * scaled so the unit cylinder becomes the oval (A, B) times k.
 */
function ovalShell(
  k: number,
  t0: number,
  t1: number,
  y0: number,
  y1: number,
  mat: THREE.Material,
  segs = 48,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(1, 1, y1 - y0, segs, 1, true, t0, t1 - t0);
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(OVAL_A * k, 1, OVAL_B * k);
  m.position.y = (y0 + y1) / 2;
  m.raycast = () => {};
  return m;
}

/** Solid elliptical cylinder (with caps). */
function ovalSolid(a: number, b: number, y0: number, y1: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(1, 1, y1 - y0, 128, 1, false);
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(a, 1, b);
  m.position.y = (y0 + y1) / 2;
  return m;
}

/** Point on the oval surface at angle theta, scaled by k, in wall-local coordinates. */
function ovalPoint(theta: number, k: number): { x: number; z: number; nx: number; nz: number } {
  const x = OVAL_A * k * Math.sin(theta);
  const z = OVAL_B * k * Math.cos(theta);
  // Outward normal of the ellipse (x/A)^2 + (z/B)^2 = 1.
  let nx = Math.sin(theta) / OVAL_A;
  let nz = Math.cos(theta) / OVAL_B;
  const l = Math.hypot(nx, nz) || 1;
  nx /= l;
  nz /= l;
  return { x, z, nx, nz };
}

/** Open cylindrical shell of radius R*k spanning theta in [t0, t1] (theta 0 = +Z, the foyer-facing apex). */
function drumShell(
  R: number,
  k: number,
  t0: number,
  t1: number,
  y0: number,
  y1: number,
  mat: THREE.Material,
  segs = 48,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(R * k, R * k, y1 - y0, segs, 1, true, t0, t1 - t0);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = (y0 + y1) / 2;
  m.raycast = () => {};
  return m;
}

/** Solid cylindrical segment (with caps) spanning theta in [t0, t1]. */
function drumSolid(R: number, t0: number, t1: number, y0: number, y1: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(R, R, y1 - y0, 96, 1, false, t0, t1 - t0);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = (y0 + y1) / 2;
  return m;
}

/** Radius of the former semi-cylindrical Dick, Kerr Ladies drum (kept for reference / audits). */
export const DRUM_R = 2.05;
/** How far the former drum axis sat inside the wall plane. */
export const DRUM_INSET = 0.05;

/**
 * Gentle wavy Foundations wall (Billy, t726u): replaces the protruding semi-cylindrical drum and its
 * cove returns with a shallow raised-cosine wave built into the left foyer wall. The wave leaves the
 * wall tangentially at the drum-side end of the extended host alcove, crests about half as far into the
 * foyer as the old drum, and eases tangentially back into the Pioneers wall.
 */
export const WAVE_S0 = 2.52; // ring boundary: drum-side cheek of the extended host alcove (was 1.68)
export const WAVE_S1_ORIG = 7.56; // original ring boundary on the Pioneers wall (old Pioneers return met the wall near s 7.62)
/** Billy (t784u): the outward indent before PIONEERS (Chapter IV) is softened by carrying the eased return on to s 8.2. */
export const WAVE_S1 = 8.2;
export const WAVE_BLEND_S = 6.0; // from here the return follows a cubic Hermite ease into the Pioneers wall
export const WAVE_AMP = 1.0;
export const WAVE_LIFT = 0.004; // small foyer-side lift so tangent ends are not coplanar with the wall behind

/** Original raised-cosine offset (kept for the stretch up to WAVE_BLEND_S and for the panel layout). */
function origOffset(s: number): number {
  const t = (s - WAVE_S0) / (WAVE_S1_ORIG - WAVE_S0);
  if (t <= 0 || t >= 1) return 0;
  return WAVE_AMP * 0.5 * (1 - Math.cos(2 * Math.PI * t));
}
function origLat(frameAt: (s: number) => FoundationsWallFrame, s: number): number {
  return frameAt(s).hL - origOffset(s);
}

type WP = { s: number; x: number; z: number; nx: number; nz: number; o: number; u: number; bx?: number; bz?: number };

/** Previous wavy curve (Billy t726u/t784u), kept only to anchor the new gentle curve at the same endpoints and tangents. */
function legacyWaveSamples(frameAt: (s: number) => FoundationsWallFrame, n = 270): WP[] {
  const out: WP[] = [];
  // Hermite ease from the original curve at WAVE_BLEND_S (position + slope) to the wall at WAVE_S1 (position + slope).
  const h = 0.002;
  const sa = WAVE_BLEND_S;
  const sb = WAVE_S1;
  const la = origLat(frameAt, sa);
  const ma = (origLat(frameAt, sa + h) - origLat(frameAt, sa - h)) / (2 * h);
  const lb = frameAt(sb).hL;
  const mb = (frameAt(sb + h).hL - frameAt(sb - h).hL) / (2 * h);
  const span = sb - sa;
  const ease = (s: number) => {
    const T = (s - sa) / span;
    const h00 = 2 * T ** 3 - 3 * T ** 2 + 1;
    const h10 = T ** 3 - 2 * T ** 2 + T;
    const h01 = -2 * T ** 3 + 3 * T ** 2;
    const h11 = T ** 3 - T ** 2;
    return h00 * la + h10 * span * ma + h01 * lb + h11 * span * mb;
  };
  for (let i = 0; i <= n; i++) {
    const s = WAVE_S0 + ((WAVE_S1 - WAVE_S0) * i) / n;
    const f = frameAt(s);
    const lat = s <= sa ? f.hL - origOffset(s) : ease(s);
    const o = f.hL - lat;
    out.push({ s, x: f.x + f.lx * lat, z: f.z + f.lz * lat, nx: -f.lx, nz: -f.lz, o, u: 0 });
  }
  for (let i = 1; i <= n; i++) out[i].u = out[i - 1].u + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z);
  return out;
}

type BP = { x: number; z: number };

function bernstein(n: number, i: number, t: number): number {
  let c = 1;
  for (let k = 1; k <= i; k++) c = (c * (n - k + 1)) / k;
  return c * t ** i * (1 - t) ** (n - i);
}

/**
 * Billy (t859u): "make the dick kerr wall less wavy and more straight ... not perfectly straight but
 * it's still far too wavy now". The visible wall was an S: it bowed ~0.94 m into the foyer and then
 * swung ~0.78 m back out toward the widened left wall (1.72 m peak-to-trough over a 6.44 m chord).
 * It is now one gentle quintic Bezier between the SAME endpoints, leaving and arriving with the SAME
 * tangents (so both junctions stay smooth). Handle lengths 1.0 m and a 1.4 m foyer-side pull on the
 * middle control keep it just on the foyer side of the original left wall where that wall pinches in
 * (s ~5.7), giving a shallow single bow of ~0.40 m peak-to-trough.
 */
export const CURVE_HANDLE_START = 1.0;
export const CURVE_HANDLE_END = 1.0;
export const CURVE_MID_PULL = 1.4;

/** Sample the gentle Dick, Kerr curve. */
export function foundationsWaveSamples(frameAt: (s: number) => FoundationsWallFrame, n = 270): WP[] {
  const legacy = legacyWaveSamples(frameAt, Math.max(n, 270));
  const m = legacy.length - 1;
  const a = legacy[0];
  const b = legacy[m];
  const unit = (x: number, z: number) => {
    const l = Math.hypot(x, z) || 1;
    return { x: x / l, z: z / l };
  };
  const t0 = unit(legacy[2].x - legacy[0].x, legacy[2].z - legacy[0].z);
  const t1 = unit(legacy[m].x - legacy[m - 2].x, legacy[m].z - legacy[m - 2].z);
  // Chord normal pointing into the foyer.
  let nx = -(b.z - a.z);
  let nz = b.x - a.x;
  const nl = Math.hypot(nx, nz) || 1;
  nx /= nl;
  nz /= nl;
  const f0 = frameAt(WAVE_S0);
  if (nx * -f0.lx + nz * -f0.lz < 0) {
    nx = -nx;
    nz = -nz;
  }
  const p1 = { x: a.x + t0.x * CURVE_HANDLE_START, z: a.z + t0.z * CURVE_HANDLE_START };
  const p3 = { x: b.x - t1.x * CURVE_HANDLE_END, z: b.z - t1.z * CURVE_HANDLE_END };
  const p2 = { x: (p1.x + p3.x) / 2 + nx * CURVE_MID_PULL, z: (p1.z + p3.z) / 2 + nz * CURVE_MID_PULL };
  const ctrl: BP[] = [{ x: a.x, z: a.z }, p1, p2, p3, { x: b.x, z: b.z }];
  // Dense base-wall polyline to measure how far each sample sits on the foyer side of the left wall.
  const base: { x: number; z: number; s: number }[] = [];
  for (let s = WAVE_S0 - 1.0; s <= WAVE_S1 + 1.0; s += 0.001) {
    const f = frameAt(s);
    base.push({ x: f.x + f.lx * f.hL, z: f.z + f.lz * f.hL, s });
  }
  const out: WP[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    let x = 0;
    let z = 0;
    for (let k = 0; k < ctrl.length; k++) {
      const B = bernstein(ctrl.length - 1, k, t);
      x += B * ctrl[k].x;
      z += B * ctrl[k].z;
    }
    const s = WAVE_S0 + (WAVE_S1 - WAVE_S0) * t;
    let bi = 0;
    let bd = Infinity;
    for (let k = 0; k < base.length; k++) {
      const d = (x - base[k].x) ** 2 + (z - base[k].z) ** 2;
      if (d < bd) {
        bd = d;
        bi = k;
      }
    }
    const fb = frameAt(base[bi].s);
    const bx = base[bi].x + fb.lx * 0.03;
    const bz = base[bi].z + fb.lz * 0.03;
    const o = (x - base[bi].x) * -fb.lx + (z - base[bi].z) * -fb.lz;
    out.push({ s, x, z, nx: -fb.lx, nz: -fb.lz, o, u: 0, bx, bz });
  }
  for (let i = 1; i <= n; i++) out[i].u = out[i - 1].u + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z);
  return out;
}

export function buildFoundationsFeatureWall(p: FoundationsWallPlacement): FoundationsWall {
  const { frameAt } = p;
  const rootGroup = new THREE.Group();
  rootGroup.name = "FoundationsFeatureWallRoot";
  const wallGroup = new THREE.Group();
  wallGroup.name = "FoundationsWavyWall";
  rootGroup.add(wallGroup);

  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: 0x261a12 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xc89f56 });
  const plasterMat = new THREE.MeshBasicMaterial({ color: 0xe3d5be, side: THREE.DoubleSide });
  const baseMat = new THREE.MeshBasicMaterial({ color: 0xc4965a, side: THREE.DoubleSide });

  const W = foundationsWaveSamples(frameAt);
  const TOP = 3.665;
  const BASE_TOP = 0.16;

  // Point and unit tangent / foyer-side normal at arc distance u along the wave.
  const at = (u: number) => {
    const uu = Math.min(W[W.length - 1].u, Math.max(0, u));
    let i = 1;
    while (i < W.length - 1 && W[i].u < uu) i++;
    const a = W[i - 1];
    const b = W[i];
    const t = (uu - a.u) / (b.u - a.u || 1);
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const ia = Math.max(0, i - 2);
    const ib = Math.min(W.length - 1, i + 1);
    let tx = W[ib].x - W[ia].x;
    let tz = W[ib].z - W[ia].z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    // Left of the walking direction (entrance -> Pioneers) points into the foyer.
    let nx = -tz;
    let nz = tx;
    const s = a.s + (b.s - a.s) * t;
    const f = frameAt(s);
    if (nx * -f.lx + nz * -f.lz < 0) {
      nx = -nx;
      nz = -nz;
    }
    return { x, z, tx, tz, nx, nz, s };
  };
  const total = W[W.length - 1].u;

  /** Curved vertical strip between arc distances u0..u1, offset `off` into the foyer. */
  const strip = (
    u0: number,
    u1: number,
    off: number,
    y0: number,
    y1: number,
    mat: THREE.Material,
    name: string,
    segs = 32,
    uv = false,
  ) => {
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const q = at(u0 + ((u1 - u0) * i) / segs);
      const x = q.x + q.nx * off;
      const z = q.z + q.nz * off;
      pos.push(x, y0, z, x, y1, z);
      uvs.push(i / segs, 0, i / segs, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = 2 * i;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.raycast = () => {};
    wallGroup.add(m);
    return m;
  };

  // ---- 1. Wavy wall: plain lobby plaster up to the ceiling line, flush 0.16 m sandstone base band ----
  // Lifted 4 mm into the foyer so the tangent ends never sit coplanar with the original wall behind.
  strip(0, total, WAVE_LIFT, BASE_TOP, TOP, plasterMat, "FoundationsWaveBody", 240);
  strip(0, total, WAVE_LIFT, 0, BASE_TOP, baseMat, "FoundationsWaveBase", 240);

  // ---- 1b. Seal the cavity between the wave and the original left wall: floor, ceiling cap and the
  // drum-side end (where the extended host alcove opens the original wall behind the wave start). ----
  // Point just behind the original left wall nearest to q (works even where the curve is no longer on
  // the frame's lateral line). Falls back to the old lateral construction if no back point is stored.
  const back = (q: WP, d: number) => {
    if (q.bx !== undefined && q.bz !== undefined) {
      const extra = Math.max(0, d - 0.03);
      return { x: q.bx + q.nx * -extra, z: q.bz + q.nz * -extra };
    }
    return { x: q.x - q.nx * (q.o + d), z: q.z - q.nz * (q.o + d) };
  };
  const fill = (y: number, name: string, mat: THREE.Material, up: boolean) => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (const q of W) {
      const b = back(q, 0.03); // includes the wall thickness
      pos.push(q.x, y, q.z, b.x, y, b.z);
    }
    for (let i = 0; i < W.length - 1; i++) {
      const a = 2 * i;
      if (up) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.raycast = () => {};
    wallGroup.add(m);
  };
  fill(0.0035, "FoundationsWaveCavityFloor", new THREE.MeshBasicMaterial({ color: 0xdcc096, side: THREE.DoubleSide }), true);
  fill(TOP - 0.003, "FoundationsWaveCavityCeiling", new THREE.MeshBasicMaterial({ color: 0xf3ead9, side: THREE.DoubleSide }), false);
  {
    // Drum-side end cap: from the wave start straight back through the wall line, closing the cavity
    // against the extended alcove's cheek.
    const q = W[0];
    const b = back(q, 0.12);
    // Billy t884u: the cap faces the alcove just past the drum-side cheek's alcove face, so its bottom
    // 0.16 m showed as a cream strip between the cheek's sandstone footing and the wave's sandstone base.
    // Split it like the wave itself: sandstone footing band below BASE_TOP, plaster above.
    const capQuad = (y0: number, y1: number, mat: THREE.Material, name: string) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([q.x, y0, q.z, b.x, y0, b.z, q.x, y1, q.z, b.x, y1, b.z], 3));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.name = name;
      m.raycast = () => {};
      wallGroup.add(m);
    };
    capQuad(0, BASE_TOP, baseMat, "FoundationsWaveStartCapBase");
    capQuad(BASE_TOP, TOP, plasterMat, "FoundationsWaveStartCap");
  }

  // ---- 2. Four curved chapter panels following the wave ----
  const pickables: THREE.Mesh[] = [];
  const PANEL_Y0 = 0.46;
  const PANEL_Y1 = 2.44;
  const panelRanges: { u0: number; u1: number; uc: number }[] = [];
  const mountPanel = (u0: number, u1: number, tex: THREE.CanvasTexture, i: number) => {
    strip(u0 - 0.041, u1 + 0.041, WAVE_LIFT + 0.0246, PANEL_Y0 - 0.035, PANEL_Y1 + 0.035, walnutDarkMat, "FoundationsPanelWalnut" + i, 32);
    strip(u0 - 0.0205, u1 + 0.0205, WAVE_LIFT + 0.0369, PANEL_Y0 - 0.018, PANEL_Y1 + 0.018, brassMat, "FoundationsPanelBrass" + i, 32);
    const art = strip(u0, u1, WAVE_LIFT + 0.0492, PANEL_Y0, PANEL_Y1, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), "FoundationsPanelArt" + i, 32, true);
    art.raycast = THREE.Mesh.prototype.raycast;
    art.userData.exhibit = "foundations";
    pickables.push(art);

    const uc = (u0 + u1) / 2;
    const q = at(uc);
    const lamp = new THREE.Group();
    lamp.name = "FoundationsPictureLight" + i;
    lamp.position.set(q.x + q.nx * WAVE_LIFT, PANEL_Y1 + 0.09, q.z + q.nz * WAVE_LIFT);
    lamp.rotation.y = Math.atan2(q.nx, q.nz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.16), brassMat);
    arm.position.set(0, 0, 0.08);
    lamp.add(arm);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.028, 0.044), brassMat);
    hood.position.set(0, 0, 0.16);
    lamp.add(hood);
    lamp.traverse((o) => {
      o.raycast = () => {};
    });
    wallGroup.add(lamp);
    panelRanges.push({ u0, u1, uc });
  };

  const MARGIN = 0.2;
  const gap = 0.072;
  // Panel layout stays as before the softened return: use the original wave's arc length (s 2.52..7.56),
  // so the four chapter panels keep their positions and the eased extension beyond is plain wall.
  let origTotal = 0;
  {
    let prev: { x: number; z: number } | null = null;
    for (let i = 0; i <= 240; i++) {
      const s = WAVE_S0 + ((WAVE_S1_ORIG - WAVE_S0) * i) / 240;
      const f = frameAt(s);
      const lat = f.hL - origOffset(s);
      const q = { x: f.x + f.lx * lat, z: f.z + f.lz * lat };
      if (prev) origTotal += Math.hypot(q.x - prev.x, q.z - prev.z);
      prev = q;
    }
  }
  const span = (Math.min(total, origTotal) - 2 * MARGIN - 3 * gap) / 4;
  const chapters = [drawChapterI(), drawChapterII(), drawChapterIII(), drawChapterIV()];
  for (let i = 0; i < 4; i++) {
    const u0 = MARGIN + i * (span + gap);
    mountPanel(u0, u0 + span, chapters[i], i + 1);
  }

  // ---- 3. Collision: thin boxes just behind the wave face, following the curve ----
  const obstacles: FoundationsWall["obstacles"] = [];
  const SEG = 0.3;
  for (let u = 0; u < total - 1e-6; u += SEG) {
    const ua = u;
    const ub = Math.min(total, u + SEG);
    const a = at(ua);
    const b = at(ub);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    let nx = a.nx + b.nx;
    let nz = a.nz + b.nz;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    const hz = 0.08;
    obstacles.push({
      x: mx - nx * hz,
      z: mz - nz * hz,
      hx: len / 2 + 0.03,
      hz,
      yaw: Math.atan2(-(b.z - a.z), b.x - a.x),
    });
  }

  // Focal spot in front of the middle of the wall (mid arc length) for the ENTER prompt & facing check.
  // (Previously the point of maximum offset from the left wall, which on the old S-curve was its crest.)
  const halfU = W[W.length - 1].u / 2;
  let crest = W[0];
  for (const q of W) if (Math.abs(q.u - halfU) < Math.abs(crest.u - halfU)) crest = q;
  const cf = frameAt(crest.s);
  const spot: BayPt = { x: crest.x - cf.lx * 0.1, z: crest.z - cf.lz * 0.1 };

  const outline: BayPt[] = W.map((q) => ({ x: q.x, z: q.z }));
  void panelRanges;
  return { group: rootGroup, pickables, obstacles, spot, outline };
}
