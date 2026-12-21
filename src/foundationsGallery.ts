import * as THREE from "three";

/**
 * Freestanding perpendicular "01 · Start Here — Foundations: Dick, Kerr Ladies"
 * museum feature wall placed just past the reception host desk, facing incoming
 * visitors head-on.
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

export function buildFoundationsFeatureWall(p: FoundationsWallPlacement): FoundationsWall {
  const { frame, lat } = p;
  const cx = frame.x + frame.lx * lat;
  const cz = frame.z + frame.lz * lat;

  // Front face points toward the incoming visitor (-frame.tx, -frame.tz).
  const fnx = -frame.tx;
  const fnz = -frame.tz;
  const yaw = Math.atan2(fnx, fnz);

  const rootGroup = new THREE.Group();
  rootGroup.name = "FoundationsFeatureWallRoot";

  // Local wall group centered at (cx, 0, cz), local +Z = front face (toward spawn),
  // local -Z = back face (toward Hall), local +X = viewer's right when facing front (-frame.lx).
  const wallGroup = new THREE.Group();
  wallGroup.name = "FoundationsFeatureWall";
  wallGroup.position.set(cx, 0, cz);
  wallGroup.rotation.y = yaw;
  rootGroup.add(wallGroup);

  const plasterMat = new THREE.MeshBasicMaterial({ color: 0xe3d5be });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x33231a });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: 0x261a12 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xc89f56 });
  const brassSubtleMat = new THREE.MeshBasicMaterial({ color: 0xb58f4b });

  // ---- 1. Oval-cylinder stone body with walnut/brass plinth and cornice ----
  const BASE_TOP = 0.17;
  const CAP_H = 0.07;
  const body = ovalSolid(OVAL_A, OVAL_B, 0, WALL_H - CAP_H, plasterMat);
  body.name = "FoundationsOvalBody";
  wallGroup.add(body);

  // Plinth: dark walnut oval foot + slim brass reveal on top of it
  wallGroup.add(ovalSolid(OVAL_A + 0.045, OVAL_B + 0.045, 0, BASE_TOP, walnutMat));
  wallGroup.add(ovalSolid(OVAL_A + 0.05, OVAL_B + 0.05, BASE_TOP, BASE_TOP + 0.014, brassSubtleMat));
  // Cornice: dark walnut cap with a brass hairline just below
  wallGroup.add(ovalSolid(OVAL_A + 0.05, OVAL_B + 0.05, WALL_H - CAP_H, WALL_H, walnutMat));
  wallGroup.add(ovalSolid(OVAL_A + 0.012, OVAL_B + 0.012, WALL_H - CAP_H - 0.03, WALL_H - CAP_H - 0.016, brassMat));

  const pickables: THREE.Mesh[] = [];

  // ---- 2. Curved header bands (front and back) ----
  const BAND_Y0 = 2.5;
  const BAND_Y1 = 2.84;
  const bandHalf = 1.2; // radians of theta either side of the face centre
  const bandBacking = new THREE.MeshBasicMaterial({ color: 0x33231a, side: THREE.DoubleSide });
  const mountBand = (centre: number, tex: THREE.CanvasTexture) => {
    wallGroup.add(ovalShell(1.012, centre - bandHalf - 0.03, centre + bandHalf + 0.03, BAND_Y0 - 0.025, BAND_Y1 + 0.025, bandBacking, 64));
    const sign = ovalShell(1.02, centre - bandHalf, centre + bandHalf, BAND_Y0, BAND_Y1, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), 64);
    wallGroup.add(sign);
  };
  mountBand(0, drawBandSign("CHAPTERS I & II", "FOUNDATIONS: DICK, KERR LADIES"));
  mountBand(Math.PI, drawBandSign("CHAPTERS III & IV", "FOUNDATIONS: DICK, KERR LADIES"));

  // ---- 3. Curved chapter panels ----
  const PANEL_Y0 = 0.46;
  const PANEL_Y1 = 2.34;
  const mountCurvedPanel = (t0: number, t1: number, tex: THREE.CanvasTexture) => {
    const tc = (t0 + t1) / 2;
    // Dark walnut backing board, slightly larger than the panel
    wallGroup.add(ovalShell(1.012, t0 - 0.025, t1 + 0.025, PANEL_Y0 - 0.035, PANEL_Y1 + 0.035, walnutDarkMat, 40));
    // Slim brass liner
    wallGroup.add(ovalShell(1.018, t0 - 0.012, t1 + 0.012, PANEL_Y0 - 0.018, PANEL_Y1 + 0.018, brassMat, 40));
    const art = ovalShell(1.024, t0, t1, PANEL_Y0, PANEL_Y1, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), 40);
    art.raycast = THREE.Mesh.prototype.raycast;
    art.userData.exhibit = "foundations";
    wallGroup.add(art);
    pickables.push(art);

    // Brass picture light above the panel centre
    const q = ovalPoint(tc, 1.0);
    const lamp = new THREE.Group();
    lamp.position.set(q.x, PANEL_Y1 + 0.1, q.z);
    lamp.rotation.y = Math.atan2(q.nx, q.nz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.16), brassMat);
    arm.position.set(0, 0, 0.08);
    lamp.add(arm);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.028, 0.044), brassMat);
    hood.position.set(0, 0, 0.16);
    lamp.add(hood);
    lamp.traverse((o) => {
      o.raycast = () => {};
    });
    wallGroup.add(lamp);
  };

  // Front face (theta 0): viewer's left = negative theta. Chapter I left, Chapter II right.
  mountCurvedPanel(-1.2, -0.07, drawChapterI());
  mountCurvedPanel(0.07, 1.2, drawChapterII());
  // Back face (theta PI): increasing theta runs toward the back viewer's right.
  // Chapter III on the back viewer's left, Chapter IV on the right.
  mountCurvedPanel(Math.PI - 1.2, Math.PI - 0.07, drawChapterIII());
  mountCurvedPanel(Math.PI + 0.07, Math.PI + 1.2, drawChapterIV());

  // ---- 4. Collision: elliptical footprint matching the oval (smooth sliding around the curves) ----
  const obsYaw = Math.atan2(-frame.lz, frame.lx);
  const obstacles = [
    { x: cx, z: cz, hx: OVAL_A, hz: OVAL_B, yaw: obsYaw, ellipse: true },
  ];

  // Focal spot on the front face for ENTER prompt & facing check
  const spot: BayPt = { x: cx + fnx * (OVAL_B + 0.12), z: cz + fnz * (OVAL_B + 0.12) };

  return { group: rootGroup, pickables, obstacles, spot };
}
