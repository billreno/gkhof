import * as THREE from "three";

/**
 * Architectural "01 · Start Here — Foundations: Dick, Kerr Ladies" gallery bay,
 * recessed behind the left lobby wall between the Museum Shop (s = 5.46) and
 * the PIONEERS lettering (s = 8.40).
 *
 * Local frame:
 *   origin = back-left corner of the bay on the floor (facing into the bay from the lobby)
 *   +x     = along the opening from a (s=5.46) to b (s=8.40)
 *   +z     = inward toward the lobby (z = 0 is the recessed back exhibition wall, z = DEPTH is the hall wall line)
 *   +y     = up
 */

export type BayPt = { x: number; z: number };

export interface FoundationsBayPlacement {
  /** Opening endpoints on the left hall wall line (a at SHOP_S1=5.46, b at FOUNDATIONS_S1=8.40). */
  a: BayPt;
  b: BayPt;
  /** Unit normal pointing from the left wall into the hall. */
  inward: BayPt;
  /** Hall ceiling height. */
  ceiling: number;
  /** Lobby spawn point, used to place the subtle directional floor plaque along the sightline. */
  spawn: BayPt;
}

export interface FoundationsBay {
  group: THREE.Group;
  /** Clickable exhibition panels (userData.exhibit = "foundations"). */
  pickables: THREE.Mesh[];
  /** Wall collision boxes for hall.ts hitObstacle. */
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  /** True where a visitor may walk inside the recessed Foundations bay. */
  walkable: (x: number, z: number) => boolean;
  /** Focal world point inside the bay (for ENTER prompt range/facing). */
  spot: BayPt;
}

const DEPTH = 2.15;
/** Museum Shop fascia band elevation — the Foundations frieze shares it exactly. */
const FRIEZE_Y0 = 2.6;
const FRIEZE_Y1 = 3.02;
/** Top of the recessed opening (plaster header wall above, carrying the frieze). */
const OPEN_TOP = 2.5;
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

/** Slim header frieze sign, styled exactly like the Museum Shop fascia sign. */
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
    const gap = 170;
    // Fit the single line inside the brass border, counting letter-spacing.
    let size = 124;
    let wl = 0;
    let wr = 0;
    for (;;) {
      ls("10px");
      g.font = "600 " + size + "px " + F;
      wl = g.measureText(left).width;
      wr = g.measureText(right).width;
      if (wl + gap + wr <= w - 140 || size < 40) break;
      size -= 4;
    }
    const total = wl + gap + wr;
    const x = (w - total) / 2;
    g.fillStyle = "#d9b36a";
    g.fillText(left, x, h / 2 + 6);
    g.fillStyle = "#b8914a";
    g.fillRect(x + wl + gap / 2 - 44, h / 2 - 2, 88, 4);
    g.fillStyle = "#ead3a0";
    g.fillText(right, x + wl + gap, h / 2 + 6);
    ls("0px");
  });
}

/** Subtle inlaid stone-and-brass directional floor plaque in the lobby foyer pointing into the bay. */
function drawFloorPlaque(): THREE.CanvasTexture {
  return makeCanvasTex(1024, 340, (g, w, h) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    // Warm dark walnut-bronze inlaid plate
    g.fillStyle = "#3a2b20";
    g.fillRect(0, 0, w, h);
    // Double brushed-brass border
    g.strokeStyle = "#c89f56";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = "rgba(200, 159, 86, 0.45)";
    g.lineWidth = 3;
    g.strokeRect(30, 30, w - 60, h - 60);

    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = "#e8c57e";
    g.font = "700 54px " + F;
    g.fillText("01  ·  START HERE", 72, 114);

    g.fillStyle = "#f7efe0";
    g.font = "600 66px " + F;
    g.fillText("FOUNDATIONS: DICK, KERR LADIES", 72, 214);

    // Tasteful brass directional chevron on the right pointing toward the bay
    g.strokeStyle = "#e8c57e";
    g.lineWidth = 12;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(w - 150, h / 2);
    g.lineTo(w - 86, h / 2);
    g.moveTo(w - 116, h / 2 - 34);
    g.lineTo(w - 82, h / 2);
    g.lineTo(w - 116, h / 2 + 34);
    g.stroke();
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

    // Big archival stat block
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
    // Deep espresso-walnut museum plaque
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

    // Highlighted verbatim FA quote box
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

    // Body summary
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

    // Footer CTA bar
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

    // Record stat box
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
    g.fillText("NEXT: PIONEERS GALLERY  →", L, h - 88);
  });
}

function warmPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, "rgba(255, 224, 168, 0.16)");
  grad.addColorStop(0.55, "rgba(246, 200, 128, 0.06)");
  grad.addColorStop(1, "rgba(246, 200, 128, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildFoundationsGallery(p: FoundationsBayPlacement): FoundationsBay {
  const ux = p.b.x - p.a.x;
  const uz = p.b.z - p.a.z;
  const L = Math.hypot(ux, uz) || 1;
  const tx = ux / L;
  const tz = uz / L;
  const nx = p.inward.x;
  const nz = p.inward.z;
  const H = p.ceiling;

  // Local group: origin at back-left floor corner (p.a - inward * DEPTH),
  // local +x along (tx, tz), local +z along (nx, nz), local +y up.
  const group = new THREE.Group();
  group.name = "FoundationsGalleryBay";
  const yaw = Math.atan2(nx, nz);
  group.position.set(p.a.x - nx * DEPTH, 0, p.a.z - nz * DEPTH);
  group.rotation.y = yaw;

  // Ensure local +x matches (tx, tz) — check sign of rotated +x
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const xSign = rx * tx + rz * tz >= 0 ? 1 : -1;
  const lxOf = (s: number) => (xSign > 0 ? s : -s);
  const xCenter = lxOf(L / 2);

  // Materials matching the warm contemporary museum palette
  const wallMat = new THREE.MeshBasicMaterial({ color: 0xe6dcc9, side: THREE.DoubleSide });
  const backAccentMat = new THREE.MeshBasicMaterial({ color: 0xddd0ba, side: THREE.DoubleSide });
  const ceilMat = new THREE.MeshBasicMaterial({ color: 0xf4eee2, side: THREE.DoubleSide });
  const floorMat = new THREE.MeshBasicMaterial({ color: 0xc6a97d });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.62, metalness: 0.06 });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: 0x261a12 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89f56, roughness: 0.35, metalness: 0.55 });
  const brassBasicMat = new THREE.MeshBasicMaterial({ color: 0xc89f56 });

  // ---- 1. Watertight Architectural Shell (Floor, Ceiling, Back & Side Walls, Baseboards) ----
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L + 0.08, DEPTH + 0.16), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(xCenter, 0.004, DEPTH / 2 + 0.04);
  group.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(L + 0.08, DEPTH + 0.12), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(xCenter, H - 0.003, DEPTH / 2);
  group.add(ceil);

  // Back exhibition wall (z = 0)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(L + 0.24, H, 0.14), backAccentMat);
  backWall.position.set(xCenter, H / 2, -0.07);
  group.add(backWall);

  // Side walls (x = 0 and x = lxOf(L))
  for (const sx of [lxOf(-0.07), lxOf(L + 0.07)]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, H, DEPTH + 0.08), wallMat);
    sw.position.set(sx, H / 2, (DEPTH - 0.08) / 2);
    group.add(sw);
  }

  // Continuous walnut baseboards inside the bay
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(L, BASE_H, 0.025), walnutMat);
  backBase.position.set(xCenter, BASE_H / 2, 0.012);
  group.add(backBase);
  for (const sx of [lxOf(0.012), lxOf(L - 0.012)]) {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.025, BASE_H, DEPTH), walnutMat);
    sb.position.set(sx, BASE_H / 2, DEPTH / 2);
    group.add(sb);
  }

  // ---- 2. Flush plaster header wall + slim frieze (matching the Museum Shop) ----
  // Lobby-facing sandstone plaster, the same tone as the corridor wall (hall.ts WALL_TONES.lobby).
  const lobbyPlasterMat = new THREE.MeshBasicMaterial({ color: 0xe3d5be, side: THREE.DoubleSide });
  const friezeMat = new THREE.MeshBasicMaterial({ color: 0x33231a });
  // Header wall from just above the opening up to the ceiling, its lobby face a hair proud of
  // the hall wall plane so it meets the neighbouring plaster cleanly with no coplanar faces.
  const headerFront = DEPTH + 0.006;
  const headerBack = DEPTH - 0.16;
  const header = new THREE.Mesh(
    new THREE.BoxGeometry(L + 0.02, H - OPEN_TOP + 0.01, headerFront - headerBack),
    lobbyPlasterMat,
  );
  header.position.set(xCenter, (OPEN_TOP + H + 0.01) / 2, (headerFront + headerBack) / 2);
  group.add(header);
  // Underside (soffit) of the opening: same bay plaster as the side reveals.
  const soffit = new THREE.Mesh(new THREE.PlaneGeometry(L, DEPTH - 0.02), wallMat);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(xCenter, OPEN_TOP - 0.002, DEPTH / 2 - 0.01);
  group.add(soffit);

  // Slim dark-walnut frieze band across the header, at the Museum Shop fascia height.
  const friezeH = FRIEZE_Y1 - FRIEZE_Y0;
  const frieze = new THREE.Mesh(new THREE.BoxGeometry(L + 0.02, friezeH, 0.018), friezeMat);
  frieze.position.set(xCenter, (FRIEZE_Y0 + FRIEZE_Y1) / 2, headerFront + 0.009);
  group.add(frieze);
  const signAspect = 2048 / 256;
  const signH = friezeH - 0.07;
  const signW = Math.min(L - 0.16, signH * signAspect);
  const friezeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshBasicMaterial({ map: drawFriezeSign() }),
  );
  friezeSign.position.set(xCenter, (FRIEZE_Y0 + FRIEZE_Y1) / 2, headerFront + 0.019);
  group.add(friezeSign);

  // ---- 3. Inlaid Brass & Dark-Oak Floor Threshold + Foyer Directional Floor Plaque ----
  // Wide dark-oak & brass threshold strip across the entire widened opening
  const threshOak = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.04, 0.26), walnutDarkMat);
  threshOak.rotation.x = -Math.PI / 2;
  threshOak.position.set(xCenter, 0.008, DEPTH + 0.02);
  group.add(threshOak);

  for (const dz of [-0.11, 0.11]) {
    const brassLine = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.04, 0.028), brassBasicMat);
    brassLine.rotation.x = -Math.PI / 2;
    brassLine.position.set(xCenter, 0.01, DEPTH + 0.02 + dz);
    group.add(brassLine);
  }

  // Warm museum floor spotlight pools (inside the bay and spilling softly onto the threshold)
  const poolTex = warmPoolTexture();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false });
  const poolIn = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.92, DEPTH * 0.95), poolMat);
  poolIn.rotation.x = -Math.PI / 2;
  poolIn.position.set(xCenter, 0.011, DEPTH * 0.52);
  group.add(poolIn);

  const poolOut = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.85, 1.85), poolMat);
  poolOut.rotation.x = -Math.PI / 2;
  poolOut.position.set(xCenter, 0.011, DEPTH + 0.92);
  group.add(poolOut);

  // Inlaid directional floor plaque sitting just out in the lobby foyer (z = DEPTH + 1.05),
  // cleanly legible to visitors walking in from the main entrance and pointing into the bay!
  const plaqueTex = drawFloorPlaque();
  const plaqueW = 1.68;
  const plaqueH = 0.56;
  const floorPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(plaqueW, plaqueH),
    new THREE.MeshBasicMaterial({ map: plaqueTex }),
  );
  floorPlaque.rotation.x = -Math.PI / 2;
  // Rotate slightly so text faces a visitor approaching from the entrance doors
  floorPlaque.rotation.z = xSign > 0 ? 0.22 : -0.22;
  floorPlaque.position.set(xCenter, 0.013, DEPTH + 1.02);
  group.add(floorPlaque);

  // ---- 4. Warm Gallery Track Lights & Picture Lamps Inside the Bay ----
  const trackBar = new THREE.Mesh(new THREE.BoxGeometry(L - 0.5, 0.035, 0.045), walnutDarkMat);
  trackBar.position.set(xCenter, H - 0.06, 0.85);
  group.add(trackBar);
  for (const frac of [0.2, 0.5, 0.8]) {
    const lx = lxOf(L * frac);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.12, 12), brassMat);
    can.position.set(lx, H - 0.12, 0.85);
    can.rotation.x = 0.42;
    group.add(can);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.034, 12), new THREE.MeshBasicMaterial({ color: 0xfff3d4 }));
    bulb.position.set(lx, H - 0.17, 0.81);
    bulb.rotation.x = Math.PI / 2 + 0.42;
    group.add(bulb);
  }

  // ---- 5. Three-Panel Curated Dick, Kerr Ladies Exhibition Wall (z = 0) ----
  const pickables: THREE.Mesh[] = [];
  const mountPanel = (
    uFrac: number,
    pw: number,
    ph: number,
    cy: number,
    tex: THREE.CanvasTexture,
  ) => {
    const px = lxOf(L * uFrac);
    const frameT = 0.045;
    // Walnut frame backing
    const back = new THREE.Mesh(new THREE.BoxGeometry(pw + frameT * 2, ph + frameT * 2, 0.042), walnutDarkMat);
    back.position.set(px, cy, 0.022);
    group.add(back);
    // Brass inner liner
    const liner = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.024, ph + 0.024, 0.012), brassBasicMat);
    liner.position.set(px, cy, 0.042);
    group.add(liner);
    // Artwork plane
    const art = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex }));
    art.position.set(px, cy, 0.05);
    art.userData.exhibit = "foundations";
    group.add(art);
    pickables.push(art);

    // Subtle brass picture light bar above each panel
    const lampW = Math.min(0.46, pw * 0.48);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.18), brassMat);
    arm.position.set(px, cy + ph / 2 + 0.1, 0.09);
    group.add(arm);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.032, 0.05), brassMat);
    hood.position.set(px, cy + ph / 2 + 0.1, 0.18);
    group.add(hood);
  };

  // Fit 3 crisp panels cleanly across L (~3.68 m) with balanced museum margins
  const centerW = 1.24;
  const centerH = 1.43;
  const sideW = 0.88;
  const sideH = 1.25;
  mountPanel(0.18, sideW, sideH, 1.72, drawLeftPanel());
  mountPanel(0.50, centerW, centerH, 1.74, drawCenterPanel());
  mountPanel(0.82, sideW, sideH, 1.72, drawRightPanel());

  // ---- 6. Walkability & Collision Obstacles ----
  // Transform world (x, z) into bay local (lx along opening 0..L, lz from back wall 0..DEPTH)
  const originX = p.a.x - nx * DEPTH;
  const originZ = p.a.z - nz * DEPTH;
  const walkable = (x: number, z: number): boolean => {
    const dx = x - originX;
    const dz = z - originZ;
    const lx = dx * tx + dz * tz;
    const lz = dx * nx + dz * nz;
    // Allow walking cleanly inside the bay up to 0.42m from back/side walls and smoothly across the threshold
    return lx > 0.36 && lx < L - 0.36 && lz > 0.42 && lz < DEPTH + 0.65;
  };

  // Solid obstacle boxes for the back wall and the two side pilasters so visitors cannot clip through
  const toWorld = (sAlong: number, zLocal: number) => ({
    x: originX + tx * sAlong + nx * zLocal,
    z: originZ + tz * sAlong + nz * zLocal,
  });
  const obsYaw = Math.atan2(-tz, tx);
  const backW = toWorld(L / 2, -0.07);
  const leftW = toWorld(-0.07, DEPTH / 2);
  const rightW = toWorld(L + 0.07, DEPTH / 2);
  const obstacles = [
    { x: backW.x, z: backW.z, hx: L / 2 + 0.2, hz: 0.14, yaw: obsYaw },
    { x: leftW.x, z: leftW.z, hx: 0.16, hz: DEPTH / 2 + 0.08, yaw: obsYaw },
    { x: rightW.x, z: rightW.z, hx: 0.16, hz: DEPTH / 2 + 0.08, yaw: obsYaw },
  ];

  const spot = toWorld(L / 2, 0.25);

  return { group, pickables, obstacles, walkable, spot };
}
