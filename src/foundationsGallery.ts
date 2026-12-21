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

/** Slim header frieze sign on the front face of the freestanding wall, matching the Museum Shop style. */
function drawFriezeSign(): THREE.CanvasTexture {
  return makeCanvasTex(2048, 256, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    g.fillStyle = "#2e2119";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b8914a";
    g.lineWidth = 5;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.textBaseline = "middle";
    g.textAlign = "left";
    const ls = (v: string) => {
      (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = v;
    };
    const left = "01  \u00b7  START HERE";
    const right = "FOUNDATIONS: DICK, KERR LADIES";
    const gap = 160;
    let size = 122;
    let wl = 0;
    let wr = 0;
    for (;;) {
      ls("10px");
      g.font = "600 " + size + "px " + F;
      wl = g.measureText(left).width;
      wr = g.measureText(right).width;
      if (wl + gap + wr <= w - 130 || size < 40) break;
      size -= 4;
    }
    const total = wl + gap + wr;
    const x = (w - total) / 2;
    g.fillStyle = "#d9b36a";
    g.fillText(left, x, h / 2 + 6);
    g.fillStyle = "#b8914a";
    g.fillRect(x + wl + gap / 2 - 42, h / 2 - 2, 84, 4);
    g.fillStyle = "#ead3a0";
    g.fillText(right, x + wl + gap, h / 2 + 6);
    ls("0px");
  });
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

    g.fillStyle = "rgba(184, 72, 34, 0.18)";
    g.fillRect(L, 300, maxW, 262);
    g.fillStyle = "#d96b27";
    g.fillRect(L, 300, 10, 262);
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
    g.fillText("— THE FOOTBALL ASSOCIATION, DECEMBER 5, 1921", L + 36, 536);

    g.fillStyle = "#ece0cc";
    g.font = "400 37px " + SER;
    let y = 636;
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
    g.fillStyle = "#e8bc72";
    g.font = "700 36px " + F;
    g.fillText("CONTINUE AROUND THE RIGHT  →", L, fy + 56);
    g.fillStyle = "#d9c4a2";
    g.font = "600 28px " + F;
    g.fillText("CLICK OR PRESS ENTER TO READ THE FULL ESSAY", L, fy + 100);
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

/** Slim curved header band texture. */
function drawBandSign(left: string, right: string): THREE.CanvasTexture {
  return makeCanvasTex(2048, 256, (g, w, h) => {
    g.fillStyle = "#2e2119";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b8914a";
    g.lineWidth = 5;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.textBaseline = "middle";
    g.textAlign = "left";
    const ls = (v: string) => {
      (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = v;
    };
    const gap = 160;
    let size = 122;
    let wl = 0;
    let wr = 0;
    for (;;) {
      ls("10px");
      g.font = "600 " + size + "px " + F;
      wl = g.measureText(left).width;
      wr = g.measureText(right).width;
      if (wl + gap + wr <= w - 130 || size < 40) break;
      size -= 4;
    }
    const total = wl + gap + wr;
    const x = (w - total) / 2;
    g.fillStyle = "#d9b36a";
    g.fillText(left, x, h / 2 + 6);
    g.fillStyle = "#b8914a";
    g.fillRect(x + wl + gap / 2 - 42, h / 2 - 2, 84, 4);
    g.fillStyle = "#ead3a0";
    g.fillText(right, x + wl + gap, h / 2 + 6);
    ls("0px");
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

/** Radius of the semi-cylindrical Dick, Kerr Ladies rotund protrusion from the left foyer wall. */
export const DRUM_R = 1.75;
/** How far the drum axis sits inside the wall plane, so the drum meets the wall cleanly (slightly over a half-drum). */
export const DRUM_INSET = 0.05;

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

/**
 * Dick, Kerr Ladies rotund protrusion: a semi-cylindrical drum built into the left foyer wall
 * on the blank stretch between the recessed host alcove and the Pioneers wall. The drum axis
 * sits just inside the wall plane, so a little over half the drum bulges into the foyer and
 * joins the wall with no gap behind it. All four chapter panels and the header band wrap the
 * outward foyer arc, in walking order from the entrance side (Chapter I) to the Pioneers side
 * (Chapter IV).
 *
 * Local frame: origin on the drum axis, +Z = into the foyer (away from the left wall),
 * +X = along the wall toward the Pioneers gallery (+s).
 */
export function buildFoundationsFeatureWall(p: FoundationsWallPlacement): FoundationsWall {
  const { frame, lat, frameAt } = p;
  // Wall point at the drum centre, then pushed slightly into the wall.
  const wx = frame.x + frame.lx * lat;
  const wz = frame.z + frame.lz * lat;
  const cx = wx + frame.lx * DRUM_INSET;
  const cz = wz + frame.lz * DRUM_INSET;

  // Local +Z points out of the left wall into the foyer (-left).
  const yaw = Math.atan2(-frame.lx, -frame.lz);

  // Local frame: +Z = (-lx, -lz) into the foyer, +X = (-lz, lx) along the wall toward +s.
  const toLocal = (x: number, z: number) => {
    const dx = x - cx;
    const dz = z - cz;
    return { x: dx * -frame.lz + dz * frame.lx, z: dx * -frame.lx + dz * -frame.lz };
  };
  const toWorld = (q: { x: number; z: number }) => ({
    x: cx + -frame.lz * q.x + -frame.lx * q.z,
    z: cz + frame.lx * q.x + -frame.lz * q.z,
  });

  const rootGroup = new THREE.Group();
  rootGroup.name = "FoundationsFeatureWallRoot";
  const wallGroup = new THREE.Group();
  wallGroup.name = "FoundationsWallProtrusion";
  wallGroup.position.set(cx, 0, cz);
  wallGroup.rotation.y = yaw;
  rootGroup.add(wallGroup);

  const plasterMat = new THREE.MeshBasicMaterial({ color: 0xe3d5be });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x33231a });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: 0x261a12 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xc89f56 });
  const brassSubtleMat = new THREE.MeshBasicMaterial({ color: 0xb58f4b });

  const R = DRUM_R;

  // ---- 0. Smooth tangent returns (cove fillets) from the drum into the foyer wall on both sides ----
  // Each return is a circular arc of radius FILLET_R that touches the drum tangentially and meets the
  // actual left foyer wall (sampled from frameAt, so the curving Pioneers wall is honoured) tangentially.
  const FILLET_R = 0.6;
  const wallSamples: { s: number; x: number; z: number }[] = [];
  for (let ss = frame.s - 5; ss <= frame.s + 6; ss += 0.004) {
    const wf = frameAt(ss);
    const q = toLocal(wf.x + wf.lx * wf.hL, wf.z + wf.lz * wf.hL);
    wallSamples.push({ s: ss, x: q.x, z: q.z });
  }
  const filletFor = (sgn: 1 | -1) => {
    // Offset curve of the wall, FILLET_R toward the foyer.
    const off: { x: number; z: number }[] = [];
    for (let i = 1; i < wallSamples.length - 1; i++) {
      const A = wallSamples[i - 1];
      const B = wallSamples[i + 1];
      let tx = B.x - A.x;
      let tz = B.z - A.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      let nx = -tz;
      let nz = tx;
      if (nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      off.push({ x: wallSamples[i].x + nx * FILLET_R, z: wallSamples[i].z + nz * FILLET_R });
    }
    let F: { x: number; z: number } | null = null;
    for (let i = 1; i < off.length; i++) {
      const A = off[i - 1];
      const B = off[i];
      if ((sgn * (A.x + B.x)) / 2 < 0.8) continue;
      const ga = Math.hypot(A.x, A.z) - (R + FILLET_R);
      const gb = Math.hypot(B.x, B.z) - (R + FILLET_R);
      if (ga * gb <= 0) {
        const t = ga / (ga - gb);
        F = { x: A.x + t * (B.x - A.x), z: A.z + t * (B.z - A.z) };
      }
    }
    if (!F) throw new Error("Dick, Kerr return fillet not found");
    let best = wallSamples[0];
    let bd = Infinity;
    for (const w of wallSamples) {
      const d = Math.hypot(w.x - F.x, w.z - F.z);
      if (d < bd) {
        bd = d;
        best = w;
      }
    }
    const T1 = { x: best.x, z: best.z }; // tangent point on the wall
    const T2 = { x: (F.x * R) / (R + FILLET_R), z: (F.z * R) / (R + FILLET_R) }; // tangent point on the drum
    return { F, T1, T2, s1: best.s, th2: Math.atan2(T2.x, T2.z) };
  };
  const filE = filletFor(-1);
  const filP = filletFor(1);

  // Arc that lies on the foyer side of the wall plane (local z >= -DRUM_INSET), extended a
  // touch so the drum ends tuck into the wall. Used for the solid drum body.
  const tEdge = Math.acos(-DRUM_INSET / R);
  const tA = -tEdge - 0.02;
  const tB = tEdge + 0.02;

  // ---- 1. Drum body up to the ceiling, with walnut plinth and crown continuing the wall trim ----
  const DRUM_TOP = 3.665;
  const BASE_TOP = 0.17;
  const CROWN_H = 0.12;
  const body = drumSolid(R, tA, tB, 0, DRUM_TOP - CROWN_H, plasterMat);
  body.name = "FoundationsDrumBody";
  wallGroup.add(body);
  // Plinth: dark walnut foot + slim brass reveal
  wallGroup.add(drumSolid(R + 0.045, tA, tB, 0, BASE_TOP, walnutMat));
  wallGroup.add(drumSolid(R + 0.05, tA, tB, BASE_TOP, BASE_TOP + 0.014, brassSubtleMat));
  // Crown: dark walnut band at the top with a brass hairline just below
  wallGroup.add(drumSolid(R + 0.05, tA, tB, DRUM_TOP - CROWN_H, DRUM_TOP, walnutMat));
  wallGroup.add(drumSolid(R + 0.012, tA, tB, DRUM_TOP - CROWN_H - 0.03, DRUM_TOP - CROWN_H - 0.016, brassMat));

  // ---- 1b. Fillet return walls: vertical strip along each cove arc, with matching plinth, brass reveal and crown ----
  type LP = { x: number; z: number };
  const arcPts = (F: LP, A: LP, B: LP, r: number, n: number): LP[] => {
    const a0 = Math.atan2(A.z - F.z, A.x - F.x);
    let a1 = Math.atan2(B.z - F.z, B.x - F.x);
    let d = a1 - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const out: LP[] = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (d * i) / n;
      out.push({ x: F.x + r * Math.cos(a), z: F.z + r * Math.sin(a) });
    }
    return out;
  };
  // Outline, entrance side -> Pioneers side: wall touch, cove arc to drum, drum arc, cove arc to wall.
  const outlineL: LP[] = [];
  outlineL.push(...arcPts(filE.F, filE.T1, filE.T2, FILLET_R, 28));
  {
    const n = 96;
    for (let i = 1; i < n; i++) {
      const th = filE.th2 + ((filP.th2 - filE.th2) * i) / n;
      outlineL.push({ x: R * Math.sin(th), z: R * Math.cos(th) });
    }
  }
  outlineL.push(...arcPts(filP.F, filP.T2, filP.T1, FILLET_R, 28));

  /** Vertical strip following a polyline; `off` shifts it along the outward (foyer-side) normal. */
  const strip = (pts: LP[], off: number, y0: number, y1: number, mat: THREE.Material, name: string) => {
    const pos: number[] = [];
    const idx: number[] = [];
    const P = pts.map((q, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b.x - a.x;
      let tz = b.z - a.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      // Outward normal: for the entrance cove (concave) and drum, the foyer side.
      let nx = -tz;
      let nz = tx;
      // Ensure normal points away from drum centre for drum part; check later globally.
      return { x: q.x + nx * off, z: q.z + nz * off, nx, nz };
    });
    for (const q of P) {
      pos.push(q.x, y0, q.z, q.x, y1, q.z);
    }
    for (let i = 0; i < P.length - 1; i++) {
      const a = 2 * i;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.raycast = () => {};
    wallGroup.add(m);
    return m;
  };
  const dbl = (c: number) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  // Only the two cove returns are new wall; the drum body already exists.
  const coveE = outlineL.slice(0, 29);
  const coveP = outlineL.slice(outlineL.length - 29);
  for (const [cove, tag] of [[coveE, "Entrance"], [coveP, "Pioneers"]] as const) {
    strip(cove as LP[], 0, BASE_TOP, DRUM_TOP - CROWN_H, dbl(0xe3d5be), "FoundationsReturn" + tag);
    strip(cove as LP[], 0.045, 0, BASE_TOP, dbl(0x33231a), "FoundationsReturnPlinth" + tag);
    strip(cove as LP[], 0.05, BASE_TOP, BASE_TOP + 0.014, dbl(0xb58f4b), "FoundationsReturnReveal" + tag);
    strip(cove as LP[], 0.05, DRUM_TOP - CROWN_H, DRUM_TOP, dbl(0x33231a), "FoundationsReturnCrown" + tag);
    strip(cove as LP[], 0.012, DRUM_TOP - CROWN_H - 0.03, DRUM_TOP - CROWN_H - 0.016, dbl(0xc89f56), "FoundationsReturnBrass" + tag);
  }

  const pickables: THREE.Mesh[] = [];

  // ---- 2. Header band across the foyer arc ----
  const BAND_Y0 = 2.62;
  const BAND_Y1 = 2.96;
  const bandHalf = Math.min(1.36, Math.min(-filE.th2, filP.th2) - 0.06);
  const bandBacking = new THREE.MeshBasicMaterial({ color: 0x33231a, side: THREE.DoubleSide });
  wallGroup.add(drumShell(R, 1.012, -bandHalf - 0.03, bandHalf + 0.03, BAND_Y0 - 0.025, BAND_Y1 + 0.025, bandBacking, 64));
  const bandTex = drawBandSign("CHAPTERS I \u2013 IV", "FOUNDATIONS: DICK, KERR LADIES");
  wallGroup.add(drumShell(R, 1.02, -bandHalf, bandHalf, BAND_Y0, BAND_Y1, new THREE.MeshBasicMaterial({ map: bandTex, side: THREE.DoubleSide }), 64));

  // ---- 3. Four curved chapter panels around the foyer arc ----
  const PANEL_Y0 = 0.46;
  const PANEL_Y1 = 2.44;
  const mountCurvedPanel = (t0: number, t1: number, tex: THREE.CanvasTexture) => {
    const tc = (t0 + t1) / 2;
    wallGroup.add(drumShell(R, 1.012, t0 - 0.02, t1 + 0.02, PANEL_Y0 - 0.035, PANEL_Y1 + 0.035, walnutDarkMat, 32));
    wallGroup.add(drumShell(R, 1.018, t0 - 0.01, t1 + 0.01, PANEL_Y0 - 0.018, PANEL_Y1 + 0.018, brassMat, 32));
    const art = drumShell(R, 1.024, t0, t1, PANEL_Y0, PANEL_Y1, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), 32);
    art.raycast = THREE.Mesh.prototype.raycast;
    art.userData.exhibit = "foundations";
    wallGroup.add(art);
    pickables.push(art);

    // Brass picture light above the panel centre
    const qx = R * Math.sin(tc);
    const qz = R * Math.cos(tc);
    const lamp = new THREE.Group();
    lamp.position.set(qx, PANEL_Y1 + 0.09, qz);
    lamp.rotation.y = tc;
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
  };

  // Seen from the foyer looking at the left wall, the entrance is on the viewer's left, so the
  // entrance side of the arc is negative theta: Chapter I there, Chapter IV toward Pioneers.
  // Chapters I-IV stay evenly wrapped on the exposed drum arc between the two tangent returns.
  const PANEL_MARGIN = 0.07;
  const gap = 0.035;
  const arcLo = filE.th2 + PANEL_MARGIN;
  const arcHi = filP.th2 - PANEL_MARGIN;
  const span = (arcHi - arcLo - 3 * gap) / 4;
  const arcMid = (arcLo + arcHi) / 2;
  const centres = [-1.5 * (span + gap) + arcMid, -0.5 * (span + gap) + arcMid, 0.5 * (span + gap) + arcMid, 1.5 * (span + gap) + arcMid];
  const chapters = [drawChapterI(), drawChapterII(), drawChapterIII(), drawChapterIV()];
  centres.forEach((c, i) => mountCurvedPanel(c - span / 2, c + span / 2, chapters[i]));

  // ---- 4. Collision: circular footprint of the drum (the part behind the wall plane is inside the wall) ----
  const obsYaw = Math.atan2(-frame.lz, frame.lx);
  const obstacles: FoundationsWall["obstacles"] = [{ x: cx, z: cz, hx: R + 0.05, hz: R + 0.05, yaw: obsYaw, ellipse: true }];
  // Keep-out boxes along both cove returns (the part of each cove outside the drum circle).
  for (const cove of [coveE, coveP]) {
    for (let i = 0; i < cove.length - 1; i += 3) {
      const a = cove[i];
      const b = cove[Math.min(cove.length - 1, i + 3)];
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      // shift the box slightly behind the cove face (toward the wall) so its front face sits on the cove
      let nx = -(b.z - a.z) / (len || 1);
      let nz = (b.x - a.x) / (len || 1);
      const bx = mx - nx * 0.08;
      const bz = mz - nz * 0.08;
      const w = toWorld({ x: bx, z: bz });
      const wa = toWorld(a);
      const wb = toWorld(b);
      // Box local +x axis (cos yaw, -sin yaw) aligned with the segment direction.
      const yaw = Math.atan2(-(wb.z - wa.z), wb.x - wa.x);
      obstacles.push({ x: w.x, z: w.z, hx: len / 2 + 0.04, hz: 0.08, yaw });
    }
  }

  // Focal spot in front of the drum apex for the ENTER prompt & facing check
  const apexDist = R - DRUM_INSET + 0.1;
  const spot: BayPt = { x: wx - frame.lx * apexDist, z: wz - frame.lz * apexDist };

  const outline = outlineL.map((q) => toWorld(q));

  return { group: rootGroup, pickables, obstacles, spot, outline };
}
