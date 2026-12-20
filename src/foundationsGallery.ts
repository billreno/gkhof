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
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  /** Focal world point in front of the wall (for ENTER prompt range/facing). */
  spot: BayPt;
}

const WALL_W = 3.5;
const WALL_H = 2.96;
const WALL_T = 0.28;
const BASE_H = 0.16;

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

/** Understated museum wayfinding plaque for the rear (Hall-facing) side of the freestanding wall. */
function drawBackWayfindingPlaque(): THREE.CanvasTexture {
  return makeCanvasTex(1400, 380, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    const SER = '"EB Garamond", Georgia, serif';
    g.fillStyle = "#2b211a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b8914a";
    g.lineWidth = 4;
    g.strokeRect(18, 18, w - 36, h - 36);
    g.strokeStyle = "rgba(184, 145, 74, 0.35)";
    g.lineWidth = 2;
    g.strokeRect(30, 30, w - 60, h - 60);

    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#d9b36a";
    g.font = "600 40px " + F;
    g.fillText("WOMEN’S GOALKEEPER HALL OF FAME", w / 2, 108);

    g.fillStyle = "#faf3e6";
    const backLine = "\u2190  Exit Loop to Foyer, Museum Shop & Goalkeeper Wars";
    let bSize = 54;
    while (bSize > 30) {
      g.font = "600 " + bSize + "px " + SER;
      if (g.measureText(backLine).width <= w - 140) break;
      bSize -= 2;
    }
    g.fillText(backLine, w / 2, 212);

    g.fillStyle = "#c9b698";
    g.font = "500 34px " + F;
    g.fillText("FOLLOW THE RIGHT-HAND WINDOW WALKWAY BACK TO THE MAIN ENTRANCE", w / 2, 302);
  });
}

/** Inlaid bronze-and-brass floor plaque directly in front of the wall hinting to continue LEFT into the Hall. */
function drawFrontFloorPlaque(): THREE.CanvasTexture {
  return makeCanvasTex(1280, 300, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    g.fillStyle = "#35271d";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c89f56";
    g.lineWidth = 9;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = "rgba(200, 159, 86, 0.4)";
    g.lineWidth = 3;
    g.strokeRect(28, 28, w - 56, h - 56);

    // Subtle brass arrow on the LEFT side pointing left (toward the widened entry lane)
    g.strokeStyle = "#e8c57e";
    g.lineWidth = 11;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(156, h / 2);
    g.lineTo(86, h / 2);
    g.moveTo(118, h / 2 - 34);
    g.lineTo(82, h / 2);
    g.lineTo(118, h / 2 + 34);
    g.stroke();

    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = "#e8c57e";
    g.font = "700 48px " + F;
    g.fillText("01  ·  START HERE", 214, 102);

    g.fillStyle = "#f7efe0";
    g.font = "600 62px " + F;
    g.fillText("CONTINUE LEFT INTO THE HALL OF FAME", 214, 198);
  });
}

/** Subtle inlaid return-lane marker on the right-hand glass-side walkway. */
function drawReturnFloorMarker(): THREE.CanvasTexture {
  return makeCanvasTex(768, 220, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    g.fillStyle = "#3a2c22";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b8914a";
    g.lineWidth = 7;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#e6c37d";
    g.font = "600 54px " + F;
    g.fillText("EXIT LOOP TO FOYER  →", w / 2, h / 2 + 4);
  });
}

/** Left exhibition panel: 1917–1920 Origins & Peak Crowds. */
function drawLeftPanel(): THREE.CanvasTexture {
  return makeCanvasTex(960, 1360, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    const SER = '"EB Garamond", Georgia, serif';
    g.fillStyle = "#f3ebdc";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b89254";
    g.lineWidth = 4;
    g.strokeRect(36, 36, w - 72, h - 72);
    g.strokeStyle = "rgba(74, 54, 38, 0.25)";
    g.lineWidth = 2;
    g.strokeRect(48, 48, w - 96, h - 96);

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
      "At Goodison Park on Boxing Day 1920, 53,000 packed the stands — with thousands more locked outside — setting a women’s club attendance record that stood for 98 years.",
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

/** Center focal panel: Dec 5, 1921 FA Ban & Global Fallout. */
function drawCenterPanel(): THREE.CanvasTexture {
  return makeCanvasTex(1320, 1520, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    const SER = '"EB Garamond", Georgia, serif';
    g.fillStyle = "#2b211a";
    g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.3, w * 0.85);
    glow.addColorStop(0, "rgba(214, 134, 52, 0.16)");
    glow.addColorStop(1, "rgba(214, 134, 52, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);

    g.strokeStyle = "#c89f56";
    g.lineWidth = 4;
    g.strokeRect(40, 40, w - 80, h - 80);
    g.strokeStyle = "rgba(200, 159, 86, 0.35)";
    g.lineWidth = 2;
    g.strokeRect(54, 54, w - 108, h - 108);

    const L = 98;
    const maxW = w - 196;
    g.textAlign = "left";
    g.fillStyle = "#e8bc72";
    g.font = "700 40px " + F;
    g.fillText("01  ·  FOUNDATIONS OF THE GAME  ·  DECEMBER 5, 1921", L, 138);
    g.fillStyle = "#d96b27";
    g.fillRect(L, 160, 132, 7);

    g.fillStyle = "#faf3e6";
    g.font = "700 108px " + SER;
    g.fillText("Dick, Kerr Ladies", L, 274);
    g.fillStyle = "#e8c27a";
    g.font = "600 56px " + F;
    g.fillText("AND THE FIFTY-YEAR BAN THAT SHOOK THE WORLD", L, 352);

    g.fillStyle = "rgba(184, 72, 34, 0.18)";
    g.fillRect(L, 412, maxW, 248);
    g.fillStyle = "#d96b27";
    g.fillRect(L, 412, 10, 248);

    g.fillStyle = "#fbf2e3";
    g.font = "italic 46px " + SER;
    wrapText(
      g,
      "“...the game of football is quite unsuitable for females and should not be encouraged.”",
      L + 38,
      482,
      maxW - 64,
      60,
    );
    g.fillStyle = "#e0b673";
    g.font = "600 32px " + F;
    g.fillText("— ENGLISH FOOTBALL ASSOCIATION RESOLUTION, DEC 5, 1921", L + 38, 628);

    g.fillStyle = "#ece0cc";
    g.font = "400 40px " + SER;
    let y = 736;
    y = wrapText(
      g,
      "Built on flimsy pretexts and institutional jealousy, the FA’s 1921 ban locked women out of affiliated grounds and referees for fifty years (1921–1971).",
      L,
      y,
      maxW,
      56,
    );
    y += 28;
    wrapText(
      g,
      "Its fallout reached across the globe — emboldening bans in Canada (1922), Brazil (1941–1979), and West Germany (1955–1970), and delaying FIFA’s first Women’s World Cup until 1991. Yet Dick, Kerr Ladies refused to fold.",
      L,
      y,
      maxW,
      56,
    );

    const fy = h - 186;
    g.strokeStyle = "rgba(232, 194, 122, 0.35)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(L, fy);
    g.lineTo(w - L, fy);
    g.stroke();

    g.fillStyle = "#e8bc72";
    g.font = "700 44px " + F;
    g.fillText("CLICK OR PRESS ENTER TO READ THE FULL EXHIBITION ESSAY", L, fy + 76);
  });
}

/** Right exhibition panel: 1922–1965 Defiance, US Tour & Goalkeepers. */
function drawRightPanel(): THREE.CanvasTexture {
  return makeCanvasTex(960, 1360, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    const SER = '"EB Garamond", Georgia, serif';
    g.fillStyle = "#f3ebdc";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b89254";
    g.lineWidth = 4;
    g.strokeRect(36, 36, w - 72, h - 72);
    g.strokeStyle = "rgba(74, 54, 38, 0.25)";
    g.lineWidth = 2;
    g.strokeRect(48, 48, w - 96, h - 96);

    const L = 86;
    const maxW = w - 172;
    g.textAlign = "left";
    g.fillStyle = "#9c4b1e";
    g.font = "700 38px " + F;
    g.fillText("CHAPTER II  ·  1922–1965", L, 128);
    g.fillStyle = "#c89f56";
    g.fillRect(L, 148, 96, 6);

    g.fillStyle = "#261b14";
    g.font = "700 76px " + SER;
    g.fillText("The Club That", L, 242);
    g.fillText("Refused to Fold", L, 326);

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
      "Barred from FA grounds, they played on rugby pitches and public parks. Blocked in Canada in 1922, they toured the U.S. and went 3–3–3 against American men’s clubs.",
      L,
      y,
      maxW,
      53,
    );
    y += 28;
    wrapText(
      g,
      "In goal: E. Clayton (1917–20), Hall of Fame inaugural inductee Annie Hastie (1919–21), Emma Grice (1921), and June Gregson (1950s).",
      L,
      y,
      maxW,
      53,
    );

    g.fillStyle = "#8a6a3a";
    g.font = "600 30px " + F;
    g.fillText("LOOP LEFT TO PIONEERS  ←", L, h - 88);
  });
}

/** Build a smooth flat floor ribbon mesh along a polyline of world (x, z) points. */
function buildFloorRibbon(
  pts: BayPt[],
  halfW: number,
  y: number,
  mat: THREE.Material,
): THREE.Mesh {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    pos.push(pts[i].x - nx * halfW, y, pts[i].z - nz * halfW);
    pos.push(pts[i].x + nx * halfW, y, pts[i].z + nz * halfW);
    if (i > 0) {
      const a = (i - 1) * 2;
      const b = a + 1;
      const c = i * 2;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.raycast = () => {};
  return mesh;
}

/** Subtle flat brass chevron inlay placed on the floor pointing along (dx, dz). */
function buildFloorChevron(
  p: BayPt,
  dx: number,
  dz: number,
  y: number,
  mat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const len = Math.hypot(dx, dz) || 1;
  const yaw = Math.atan2(dx / len, dz / len);
  const armLen = 0.24;
  const armW = 0.036;
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.PlaneGeometry(armW, armLen), mat);
    arm.rotation.x = -Math.PI / 2;
    arm.rotation.z = -side * 0.68;
    arm.position.set(side * 0.072, 0, -0.05);
    g.add(arm);
  }
  g.position.set(p.x, y, p.z);
  g.rotation.y = yaw;
  g.traverse((o) => {
    o.raycast = () => {};
  });
  return g;
}

export function buildFoundationsFeatureWall(p: FoundationsWallPlacement): FoundationsWall {
  const { frame, frameAt, lat } = p;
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
  const plasterSideMat = new THREE.MeshBasicMaterial({ color: 0xd8c8ae });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x33231a });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: 0x261a12 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xc89f56 });
  const brassSubtleMat = new THREE.MeshBasicMaterial({ color: 0xb58f4b });

  // ---- 1. Freestanding Architectural Partition Core ----
  // Main sandstone plaster monolith (cleanly below ceiling so the curved Hall breathes overhead)
  const core = new THREE.Mesh(new THREE.BoxGeometry(WALL_W, WALL_H - 0.04, WALL_T), plasterMat);
  core.position.set(0, (WALL_H - 0.04) / 2, 0);
  wallGroup.add(core);

  // Subtle side-end sandstone/walnut reveals
  for (const sx of [-1, 1]) {
    const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.036, WALL_H - 0.04, WALL_T + 0.014), plasterSideMat);
    endCap.position.set(sx * (WALL_W / 2 + 0.008), (WALL_H - 0.04) / 2, 0);
    wallGroup.add(endCap);
    // Slim vertical brass edge accent
    const edgeBrass = new THREE.Mesh(new THREE.BoxGeometry(0.012, WALL_H - 0.24, 0.012), brassSubtleMat);
    edgeBrass.position.set(sx * (WALL_W / 2 + 0.022), WALL_H / 2, 0);
    wallGroup.add(edgeBrass);
  }

  // Wrapping dark-walnut museum plinth/baseboard around all 4 sides
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(WALL_W + 0.06, BASE_H, WALL_T + 0.04), walnutMat);
  plinth.position.set(0, BASE_H / 2, 0);
  wallGroup.add(plinth);

  // Sleek dark-walnut top cornice cap + slim brass hairline reveal
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(WALL_W + 0.09, 0.055, WALL_T + 0.07), walnutMat);
  topCap.position.set(0, WALL_H - 0.0275, 0);
  wallGroup.add(topCap);
  const topBrass = new THREE.Mesh(new THREE.BoxGeometry(WALL_W + 0.07, 0.014, WALL_T + 0.05), brassMat);
  topBrass.position.set(0, WALL_H - 0.06, 0);
  wallGroup.add(topBrass);

  // ---- 2. Front Face (+Z, facing incoming visitor): Frieze + 3-Panel Dick, Kerr Ladies Triptych ----
  const frontZ = WALL_T / 2;

  // Slim dark-walnut frieze matching the Museum Shop fascia aesthetic
  const friezeY = 2.66;
  const friezeH = 0.34;
  const friezeBand = new THREE.Mesh(new THREE.BoxGeometry(WALL_W + 0.02, friezeH, 0.016), walnutMat);
  friezeBand.position.set(0, friezeY, frontZ + 0.008);
  wallGroup.add(friezeBand);

  const signW = WALL_W - 0.14;
  const signH = friezeH - 0.05;
  const friezeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshBasicMaterial({ map: drawFriezeSign() }),
  );
  friezeSign.position.set(0, friezeY, frontZ + 0.018);
  wallGroup.add(friezeSign);

  // Three framed Dick, Kerr Ladies exhibition panels across the front face
  const pickables: THREE.Mesh[] = [];
  const mountPanel = (xLocal: number, pw: number, ph: number, cy: number, tex: THREE.CanvasTexture) => {
    const ft = 0.04;
    const back = new THREE.Mesh(new THREE.BoxGeometry(pw + ft * 2, ph + ft * 2, 0.036), walnutDarkMat);
    back.position.set(xLocal, cy, frontZ + 0.018);
    wallGroup.add(back);
    const liner = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.02, ph + 0.02, 0.01), brassMat);
    liner.position.set(xLocal, cy, frontZ + 0.034);
    wallGroup.add(liner);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex }));
    art.position.set(xLocal, cy, frontZ + 0.041);
    art.userData.exhibit = "foundations";
    wallGroup.add(art);
    pickables.push(art);

    // Subtle brass picture light bar above each panel
    const lampW = Math.min(0.42, pw * 0.46);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.16), brassMat);
    arm.position.set(xLocal, cy + ph / 2 + 0.085, frontZ + 0.08);
    wallGroup.add(arm);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.028, 0.044), brassMat);
    hood.position.set(xLocal, cy + ph / 2 + 0.085, frontZ + 0.16);
    wallGroup.add(hood);
  };

  // Viewer's left = -X, center = 0, viewer's right = +X
  mountPanel(-1.14, 0.86, 1.22, 1.56, drawLeftPanel());
  mountPanel(0, 1.2, 1.38, 1.58, drawCenterPanel());
  mountPanel(1.14, 0.86, 1.22, 1.56, drawRightPanel());

  // ---- 3. Back Face (-Z, facing returning visitors from the Hall): Architectural Finish + Exit Wayfinding ----
  const backZ = -WALL_T / 2;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(WALL_W + 0.02, 0.04, 0.022), walnutMat);
  rail.position.set(0, 1.05, backZ - 0.011);
  wallGroup.add(rail);
  const railBrass = new THREE.Mesh(new THREE.BoxGeometry(WALL_W + 0.02, 0.01, 0.024), brassSubtleMat);
  railBrass.position.set(0, 1.074, backZ - 0.012);
  wallGroup.add(railBrass);

  const bW = 1.96;
  const bH = 0.53;
  const bFrame = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.06, bH + 0.06, 0.028), walnutDarkMat);
  bFrame.position.set(0, 1.72, backZ - 0.014);
  wallGroup.add(bFrame);
  const bPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(bW, bH),
    new THREE.MeshBasicMaterial({ map: drawBackWayfindingPlaque() }),
  );
  bPlaque.rotation.y = Math.PI;
  bPlaque.position.set(0, 1.72, backZ - 0.03);
  wallGroup.add(bPlaque);

  // ---- 4. Inlaid Museum Flooring Cues: Left-Side Entry Sweep & Right-Side Return Loop ----
  const oakInlayMat = new THREE.MeshBasicMaterial({ color: 0x4c3727, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const brassInlayMat = new THREE.MeshBasicMaterial({ color: 0xc49c54, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  const returnInlayMat = new THREE.MeshBasicMaterial({ color: 0x9e7d45, transparent: true, opacity: 0.55, side: THREE.DoubleSide });

  const ptAt = (s: number, l: number): BayPt => {
    const f = frameAt(s);
    return { x: f.x + f.lx * l, z: f.z + f.lz * l };
  };

  // Smooth cubic curve sweeping from in front of the wall (s=5.1, lat=0.55) -> LEFT around the wall (s=6.8, lat=3.75) -> into the Pioneers corridor (s=9.4, lat=0.55)
  const leftPathPts: BayPt[] = [];
  const leftCtrl: [number, number][] = [
    [4.4, 0.4],
    [5.1, 0.8],
    [5.6, 1.85],
    [6.1, 3.05],
    [6.8, 3.72],
    [7.55, 3.62],
    [8.25, 2.75],
    [8.9, 1.55],
    [9.6, 0.55],
  ];
  // Catmull-Rom smooth interpolation across control points in (s, lat)
  const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  for (let i = 0; i < leftCtrl.length - 1; i++) {
    const a = leftCtrl[Math.max(0, i - 1)];
    const b = leftCtrl[i];
    const c = leftCtrl[i + 1];
    const d = leftCtrl[Math.min(leftCtrl.length - 1, i + 2)];
    const steps = 6;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      leftPathPts.push(ptAt(cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)));
    }
  }
  leftPathPts.push(ptAt(leftCtrl[leftCtrl.length - 1][0], leftCtrl[leftCtrl.length - 1][1]));

  // Tonal dark-oak inlaid runner band + twin slim brass edge strips along the left entry curve
  rootGroup.add(buildFloorRibbon(leftPathPts, 0.44, 0.0085, oakInlayMat));
  // Outer brass edges by offsetting left/right along the curve normals
  for (const side of [-1, 1]) {
    const edgePts: BayPt[] = leftPathPts.map((pt, i) => {
      const prev = leftPathPts[Math.max(0, i - 1)];
      const next = leftPathPts[Math.min(leftPathPts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      return { x: pt.x + (-dz / len) * side * 0.45, z: pt.z + (dx / len) * side * 0.45 };
    });
    rootGroup.add(buildFloorRibbon(edgePts, 0.02, 0.0095, brassInlayMat));
  }

  // Three tasteful inlaid brass directional chevrons along the left-sweep curve
  for (const idx of [14, 24, 34]) {
    const p0 = leftPathPts[idx];
    const p1 = leftPathPts[Math.min(leftPathPts.length - 1, idx + 2)];
    rootGroup.add(buildFloorChevron(p0, p1.x - p0.x, p1.z - p0.z, 0.0105, brassInlayMat));
  }

  // Inlaid bronze-and-brass directional floor plaque right in front of the wall
  const frontPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 0.42),
    new THREE.MeshBasicMaterial({ map: drawFrontFloorPlaque() }),
  );
  frontPlaque.rotation.x = -Math.PI / 2;
  frontPlaque.position.set(0, 0.011, frontZ + 1.15);
  frontPlaque.raycast = () => {};
  wallGroup.add(frontPlaque);

  // Right-side return/exit loop: subtle inlaid brass lane running from s=8.8 back past the right of the wall to s=4.8
  const rightCtrl: [number, number][] = [
    [9.1, -0.75],
    [8.2, -1.65],
    [7.4, -2.15],
    [6.8, -2.3],
    [6.1, -2.25],
    [5.3, -1.55],
  ];
  const rightPathPts: BayPt[] = [];
  for (let i = 0; i < rightCtrl.length - 1; i++) {
    const a = rightCtrl[Math.max(0, i - 1)];
    const b = rightCtrl[i];
    const c = rightCtrl[i + 1];
    const d = rightCtrl[Math.min(rightCtrl.length - 1, i + 2)];
    const steps = 6;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      rightPathPts.push(ptAt(cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)));
    }
  }
  rightPathPts.push(ptAt(rightCtrl[rightCtrl.length - 1][0], rightCtrl[rightCtrl.length - 1][1]));
  rootGroup.add(buildFloorRibbon(rightPathPts, 0.025, 0.0095, returnInlayMat));
  // Subtle return chevrons pointing BACK toward the foyer
  for (const idx of [8, 18]) {
    const p0 = rightPathPts[idx];
    const p1 = rightPathPts[Math.min(rightPathPts.length - 1, idx + 2)];
    rootGroup.add(buildFloorChevron(p0, p1.x - p0.x, p1.z - p0.z, 0.0105, returnInlayMat));
  }
  // Small inlaid floor marker in the right return lane
  const retPos = ptAt(6.8, -2.32);
  const retMarker = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.32),
    new THREE.MeshBasicMaterial({ map: drawReturnFloorMarker() }),
  );
  retMarker.rotation.x = -Math.PI / 2;
  retMarker.rotation.z = yaw + Math.PI / 2;
  retMarker.position.set(retPos.x, 0.0105, retPos.z);
  retMarker.raycast = () => {};
  rootGroup.add(retMarker);

  // ---- 5. Solid Collision Obstacle for the Freestanding Wall ----
  // Obstacle local +x runs along wall width (frame.lx, frame.lz), local +z along thickness (frame.tx, frame.tz)
  const obsYaw = Math.atan2(-frame.lz, frame.lx);
  const obstacles = [
    { x: cx, z: cz, hx: WALL_W / 2 + 0.08, hz: WALL_T / 2 + 0.08, yaw: obsYaw },
  ];

  // Focal spot on the front face for ENTER prompt & facing check
  const spot: BayPt = { x: cx + fnx * (WALL_T / 2 + 0.12), z: cz + fnz * (WALL_T / 2 + 0.12) };

  return { group: rootGroup, pickables, obstacles, spot };
}
