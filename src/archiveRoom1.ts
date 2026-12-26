import * as THREE from "three";
import {
  ROOM1_BOUNDS,
  ROOM1_CEILING_SKIN,
  ROOM1_COLLEGE_RECORDS,
  ROOM1_D1_COVERAGE,
  ROOM1_EAST_CRESTS,
  ROOM1_EAST_HEADER,
  ROOM1_EAST_OVERVIEW,
  ROOM1_ENTRY_PLAQUES,
  ROOM1_FLOOR,
  ROOM1_NORTH_BRACKET,
  ROOM1_PALETTE,
  ROOM1_PENNANT,
  ROOM1_PENNANT_RAILS,
  ROOM1_SOUTH_COLLEGE,
  ROOM1_TABLE,
  ROOM1_USOC_FORTHCOMING,
  ROOM1_USOC_ROUNDS,
  ROOM1_WALL_SKINS,
  room1BracketInlay,
  room1FloorJoints,
  type Room1WallFixture,
} from "./archiveRoom1Data";
import { ROOM1_NCAA_PENNANTS, ROOM1_USOC_PENNANTS, drawPennantCanvas } from "./archiveRoom1Pennants";

export interface Room1Spot {
  id: string;
  tab: "college" | "usoc" | "overview";
  title: string;
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export interface Room1BuildInput {
  group: THREE.Group;
  toWorld: (u: number, v: number) => { x: number; z: number };
  ef: { lx: number; lz: number; tx: number; tz: number };
  groupYaw: number;
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  pickables: THREE.Object3D[];
}

const hex = (h: string) => new THREE.Color(h).getHex();
const SANS = "Montserrat, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function tracked(g: CanvasRenderingContext2D, s: string, cx: number, y: number, track: number): void {
  const widths = [...s].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + track * (s.length - 1);
  let x = cx - total / 2;
  const prev = g.textAlign;
  g.textAlign = "left";
  [...s].forEach((ch, i) => {
    g.fillText(ch, x, y);
    x += widths[i] + track;
  });
  g.textAlign = prev;
}

function panelBase(g: CanvasRenderingContext2D, W: number, H: number, fill: string = ROOM1_PALETTE.panelNavy): void {
  g.fillStyle = fill;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM1_PALETTE.mutedBrass;
  g.lineWidth = 6;
  g.strokeRect(12, 12, W - 24, H - 24);
  g.lineWidth = 2;
  g.strokeRect(24, 24, W - 48, H - 48);
}

function shieldPath(g: CanvasRenderingContext2D, cx: number, top: number, w: number, h: number): void {
  g.beginPath();
  g.moveTo(cx - w / 2, top);
  g.lineTo(cx + w / 2, top);
  g.lineTo(cx + w / 2, top + h * 0.55);
  g.quadraticCurveTo(cx + w / 2, top + h * 0.9, cx, top + h);
  g.quadraticCurveTo(cx - w / 2, top + h * 0.9, cx - w / 2, top + h * 0.55);
  g.closePath();
}

function drawHeaderTexture(): THREE.CanvasTexture {
  const W = 2048, H = 168;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H, ROOM1_PALETTE.slateNavyDeep);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 74px " + SERIF;
  tracked(g, "THE BIG TOURNAMENT", W / 2, 66, 10);
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 34px " + SANS;
  tracked(g, "D1 COLLEGE CUP   •   U.S. OPEN CUP", W / 2, 124, 6);
  return toTexture(c);
}

function drawCrestTexture(kind: "college" | "usoc"): THREE.CanvasTexture {
  const W = 600, H = 720;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H);
  shieldPath(g, W / 2, 70, 380, 440);
  g.fillStyle = ROOM1_PALETTE.slateNavy;
  g.fill();
  g.strokeStyle = ROOM1_PALETTE.brassLight;
  g.lineWidth = 8;
  g.stroke();
  shieldPath(g, W / 2, 92, 336, 396);
  g.lineWidth = 2;
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  if (kind === "college") {
    g.font = "600 64px " + SERIF;
    g.fillText("D1", W / 2, 250);
    g.font = "600 34px " + SANS;
    tracked(g, "COLLEGE CUP", W / 2, 320, 4);
    g.strokeStyle = ROOM1_PALETTE.mutedBrass;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(W / 2 - 110, 360);
    g.lineTo(W / 2 + 110, 360);
    g.stroke();
    g.fillStyle = ROOM1_PALETTE.brassLight;
    g.font = "500 28px " + SANS;
    g.fillText("MEN'S & WOMEN'S", W / 2, 405);
  } else {
    g.font = "600 60px " + SERIF;
    g.fillText("U.S.", W / 2, 240);
    g.font = "600 34px " + SANS;
    tracked(g, "OPEN CUP", W / 2, 310, 4);
    g.strokeStyle = ROOM1_PALETTE.mutedBrass;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(W / 2 - 110, 350);
    g.lineTo(W / 2 + 110, 350);
    g.stroke();
    g.fillStyle = ROOM1_PALETTE.brassLight;
    g.font = "500 26px " + SANS;
    g.fillText("BRACKET WALL", W / 2, 395);
  }
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 34px " + SANS;
  tracked(g, kind === "college" ? "MEN'S & WOMEN'S D1" : "U.S. OPEN CUP", W / 2, 590, 4);
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "500 26px " + SANS;
  g.fillText(kind === "college" ? "COLLEGE CUP GOALKEEPERS" : "TOURNAMENT BRACKET", W / 2, 640);
  return toTexture(c);
}

function drawOverviewTexture(): THREE.CanvasTexture {
  const W = 900, H = 900;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 52px " + SERIF;
  tracked(g, "TOURNAMENT OVERVIEW", W / 2, 90, 5);
  const men = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === "men");
  const women = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === "women");
  const cards: [string, string, string][] = [
    ["MEN'S D1 COLLEGE CUP", men.length + " goalkeeper records", ROOM1_D1_COVERAGE.menFrom + "–" + ROOM1_D1_COVERAGE.menTo],
    ["WOMEN'S D1 COLLEGE CUP", women.length + " goalkeeper records", ROOM1_D1_COVERAGE.womenFrom + "–" + ROOM1_D1_COVERAGE.womenTo],
    ["U.S. OPEN CUP BRACKET", "Bracket shell ready", "Match data awaiting import"],
  ];
  cards.forEach(([a, b, d], i) => {
    const y = 170 + i * 200;
    g.fillStyle = ROOM1_PALETTE.slateNavy;
    g.fillRect(80, y, W - 160, 170);
    g.strokeStyle = ROOM1_PALETTE.mutedBrass;
    g.lineWidth = 3;
    g.strokeRect(80, y, W - 160, 170);
    g.fillStyle = ROOM1_PALETTE.brassLight;
    g.font = "600 32px " + SANS;
    tracked(g, a, W / 2, y + 48, 3);
    g.fillStyle = ROOM1_PALETTE.ivoryText;
    g.font = "500 34px " + SANS;
    g.fillText(b, W / 2, y + 98);
    g.fillStyle = "#cdbf9f";
    g.font = "500 26px " + SANS;
    g.fillText(d, W / 2, y + 138);
  });
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 26px " + SANS;
  tracked(g, "CLICK TO OPEN THE ROOM 1 ARCHIVE", W / 2, 820, 3);
  return toTexture(c);
}

/** Bracket line graphic: cols rounds, mirrored optional. Draws empty slots only. */
function drawBracketLines(
  g: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  leaves: number,
  mirror: boolean,
): void {
  g.strokeStyle = ROOM1_PALETTE.brassLight;
  g.lineWidth = 3;
  const rounds = Math.log2(leaves);
  const colW = (x1 - x0) / (rounds + 0.6);
  let ys = Array.from({ length: leaves }, (_, i) => y0 + ((y1 - y0) * (i + 0.5)) / leaves);
  const X = (t: number) => (mirror ? x1 - t : x0 + t);
  for (let r = 0; r < rounds; r++) {
    const next: number[] = [];
    for (let i = 0; i < ys.length; i += 2) {
      const xa = X(colW * r);
      const xb = X(colW * r + colW * 0.55);
      const xc = X(colW * (r + 1));
      g.beginPath();
      g.moveTo(xa, ys[i]);
      g.lineTo(xb, ys[i]);
      g.lineTo(xb, ys[i + 1]);
      g.moveTo(xa, ys[i + 1]);
      g.lineTo(xb, ys[i + 1]);
      const ym = (ys[i] + ys[i + 1]) / 2;
      g.moveTo(xb, ym);
      g.lineTo(xc, ym);
      g.stroke();
      // empty slot ticks
      for (const yy of [ys[i], ys[i + 1]]) {
        g.fillStyle = ROOM1_PALETTE.slateNavy;
        g.fillRect(Math.min(xa, xb) + 6, yy - 11, Math.abs(xb - xa) - 12, 22);
        g.strokeRect(Math.min(xa, xb) + 6, yy - 11, Math.abs(xb - xa) - 12, 22);
      }
      next.push(ym);
    }
    ys = next;
  }
}

function drawUsocWallTexture(): THREE.CanvasTexture {
  const W = 2220, H = 1020;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H, ROOM1_PALETTE.slateNavyDeep);
  // halo rim
  g.strokeStyle = ROOM1_PALETTE.haloNavy;
  g.lineWidth = 10;
  g.strokeRect(5, 5, W - 10, H - 10);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 64px " + SERIF;
  tracked(g, "U.S. OPEN CUP BRACKET", W / 2, 90, 8);

  // two mirrored halves converging on the final
  drawBracketLines(g, 90, 1000, 170, 800, 16, false);
  drawBracketLines(g, 1220, 2130, 170, 800, 16, true);
  // final node
  g.strokeStyle = ROOM1_PALETTE.brassLight;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(1000, 485);
  g.lineTo(1220, 485);
  g.stroke();
  g.fillStyle = ROOM1_PALETTE.slateNavy;
  g.fillRect(1010, 440, 200, 90);
  g.strokeRect(1010, 440, 200, 90);
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 28px " + SANS;
  tracked(g, "FINAL", 1110, 485, 4);

  // round labels
  const labels = [...ROOM1_USOC_ROUNDS].map((r) => r.label);
  g.font = "600 24px " + SANS;
  g.fillStyle = "#cdbf9f";
  const colW = (1000 - 90) / 4.6;
  labels.slice(0, 4).forEach((lb, i) => {
    g.fillText(lb.toUpperCase(), 90 + colW * i + colW * 0.3, 150);
    g.fillText(lb.toUpperCase(), 2130 - colW * i - colW * 0.3, 150);
  });

  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 34px " + SANS;
  g.fillText(ROOM1_USOC_FORTHCOMING, W / 2, 880);
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "500 26px " + SANS;
  tracked(g, "CLICK TO OPEN THE U.S. OPEN CUP BRACKET EXPLORER", W / 2, 945, 3);
  return toTexture(c);
}

function drawCollegeWallTexture(): THREE.CanvasTexture {
  const W = 2220, H = 1020;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H, ROOM1_PALETTE.slateNavyDeep);
  g.strokeStyle = ROOM1_PALETTE.haloNavy;
  g.lineWidth = 10;
  g.strokeRect(5, 5, W - 10, H - 10);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 60px " + SERIF;
  tracked(g, "MEN'S & WOMEN'S D1 COLLEGE CUP", W / 2, 88, 7);

  const drawSide = (gender: "men" | "women", x0: number, x1: number) => {
    const recs = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === gender);
    const champs = recs.filter((r) => r.role === "National Champion").sort((a, b) => b.year - a.year);
    g.fillStyle = ROOM1_PALETTE.brassLight;
    g.font = "600 34px " + SANS;
    tracked(g, gender === "men" ? "MEN'S DIVISION I" : "WOMEN'S DIVISION I", (x0 + x1) / 2, 165, 4);
    g.fillStyle = "#cdbf9f";
    g.font = "500 24px " + SANS;
    const from = gender === "men" ? ROOM1_D1_COVERAGE.menFrom : ROOM1_D1_COVERAGE.womenFrom;
    const to = gender === "men" ? ROOM1_D1_COVERAGE.menTo : ROOM1_D1_COVERAGE.womenTo;
    g.fillText("National champion goalkeepers · " + from + "–" + to, (x0 + x1) / 2, 205);
    // two columns of recent champions
    const show = champs.slice(0, 24);
    const rows = 12;
    g.textAlign = "left";
    show.forEach((r, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = x0 + 30 + col * ((x1 - x0 - 40) / 2);
      const y = 255 + row * 50;
      g.fillStyle = ROOM1_PALETTE.brassLight;
      g.font = "600 26px " + SANS;
      g.fillText(String(r.year), x, y);
      g.fillStyle = ROOM1_PALETTE.ivoryText;
      g.font = "500 26px " + SANS;
      let label = r.keeper + " · " + r.school;
      while (g.measureText(label).width > (x1 - x0) / 2 - 120 && label.length > 4) label = label.slice(0, -2) + "…";
      g.fillText(label, x + 78, y);
    });
    g.textAlign = "center";
  };
  drawSide("men", 60, 1090);
  drawSide("women", 1130, 2160);
  // centre divider
  g.strokeStyle = ROOM1_PALETTE.mutedBrass;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(1110, 150);
  g.lineTo(1110, 860);
  g.stroke();

  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "500 28px " + SANS;
  g.fillText("Only existing local D1 records on hand are loaded so far.", W / 2, 905);
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 26px " + SANS;
  tracked(g, "CLICK TO OPEN THE D1 COLLEGE CUP GOALKEEPERS", W / 2, 955, 3);
  return toTexture(c);
}

function drawEntryPlaqueTexture(kind: "college" | "usoc"): THREE.CanvasTexture {
  const W = 1150, H = 700;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 30px " + SANS;
  tracked(g, "ARCHIVE ROOM 1 · THE BIG TOURNAMENT", W / 2, 80, 4);
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 58px " + SERIF;
  if (kind === "college") {
    g.fillText("Men's & Women's", W / 2, 180);
    g.fillText("D1 College Cup", W / 2, 250);
    g.font = "500 30px " + SANS;
    g.fillStyle = "#e2d6bd";
    g.fillText("National champion, runner-up, semifinalist and", W / 2, 350);
    g.fillText("seeded goalkeepers — Division I only.", W / 2, 395);
    g.fillText("South wall · filter by era, school or name.", W / 2, 450);
  } else {
    g.fillText("U.S. Open Cup", W / 2, 180);
    g.fillText("Bracket", W / 2, 250);
    g.font = "500 30px " + SANS;
    g.fillStyle = "#e2d6bd";
    g.fillText("North wall · the bracket structure is ready", W / 2, 350);
    g.fillText("for the full multi-round import.", W / 2, 395);
    g.fillText(ROOM1_USOC_FORTHCOMING, W / 2, 450);
  }
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 26px " + SANS;
  tracked(g, "CLICK TO EXPLORE", W / 2, 600, 4);
  return toTexture(c);
}

function drawTableSheetTexture(kind: "program" | "bracket"): THREE.CanvasTexture {
  const W = 768, H = 1024;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#f3ecdc";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM1_PALETTE.mutedBrass;
  g.lineWidth = 6;
  g.strokeRect(24, 24, W - 48, H - 48);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.slateNavy;
  if (kind === "program") {
    g.font = "600 34px " + SANS;
    tracked(g, "MATCH PROGRAM", W / 2, 110, 6);
    g.font = "600 64px " + SERIF;
    g.fillText("D1 College Cup", W / 2, 200);
    g.strokeStyle = ROOM1_PALETTE.mutedBrass;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(160, 250);
    g.lineTo(W - 160, 250);
    g.stroke();
    const champs = ROOM1_COLLEGE_RECORDS.filter((r) => r.role === "National Champion");
    const men = champs.filter((r) => r.gender === "men").sort((a, b) => b.year - a.year).slice(0, 10);
    const women = champs.filter((r) => r.gender === "women").sort((a, b) => b.year - a.year).slice(0, 10);
    g.font = "600 28px " + SANS;
    g.fillText("Men's champions", W / 2, 300);
    g.font = "500 26px " + SANS;
    men.forEach((r, i) => g.fillText(r.year + "  " + r.keeper + " (" + r.school + ")", W / 2, 345 + i * 32));
    g.font = "600 28px " + SANS;
    g.fillText("Women's champions", W / 2, 690);
    g.font = "500 26px " + SANS;
    women.forEach((r, i) => g.fillText(r.year + "  " + r.keeper + " (" + r.school + ")", W / 2, 735 + i * 32));
  } else {
    g.font = "600 34px " + SANS;
    tracked(g, "BRACKET SHEET", W / 2, 110, 6);
    g.font = "600 64px " + SERIF;
    g.fillText("U.S. Open Cup", W / 2, 200);
    g.strokeStyle = ROOM1_PALETTE.brassLight;
    g.lineWidth = 3;
    const leaves = 8;
    const ys = Array.from({ length: leaves }, (_, i) => 320 + i * 70);
    let cur = ys;
    for (let r = 0; r < 3; r++) {
      const next: number[] = [];
      for (let i = 0; i < cur.length; i += 2) {
        const xa = 90 + r * 200, xb = xa + 110;
        g.beginPath();
        g.moveTo(xa, cur[i]);
        g.lineTo(xb, cur[i]);
        g.lineTo(xb, cur[i + 1]);
        g.moveTo(xa, cur[i + 1]);
        g.lineTo(xb, cur[i + 1]);
        const ym = (cur[i] + cur[i + 1]) / 2;
        g.moveTo(xb, ym);
        g.lineTo(xa + 200, ym);
        g.stroke();
        next.push(ym);
      }
      cur = next;
    }
    g.fillStyle = ROOM1_PALETTE.slateNavy;
    g.font = "500 28px " + SANS;
    g.fillText("Bracket structure ready —", W / 2, 920);
    g.fillText("USOC match data awaiting import", W / 2, 960);
  }
  return toTexture(c);
}

/**
 * Mount a framed fixture flush against the 2 mm wall skin (0.000 m gap between the fixture back
 * and the skin face). spec.centerU/centerV is the skin face coordinate.
 */
function mountWallFixture(
  parent: THREE.Group,
  spec: Room1WallFixture,
  faceMat: THREE.Material,
  frameMat: THREE.Material,
  brassMat: THREE.Material,
): THREE.Mesh[] {
  const w = spec.widthM, h = spec.heightM, d = spec.depthM;
  const cu = spec.centerU + spec.nu * (d / 2);
  const cv = spec.centerV + spec.nv * (d / 2);
  const ew = spec.wall === "east" || spec.wall === "west";
  const frame = new THREE.Mesh(ew ? new THREE.BoxGeometry(d, h, w) : new THREE.BoxGeometry(w, h, d), frameMat);
  frame.position.set(-cu, spec.centerY, cv);
  frame.name = spec.id + "-frame";
  parent.add(frame);

  const rimT = 0.018;
  const rim = new THREE.Mesh(
    ew ? new THREE.BoxGeometry(d + 0.004, h + rimT, w + rimT) : new THREE.BoxGeometry(w + rimT, h + rimT, d + 0.004),
    brassMat,
  );
  rim.position.set(-(spec.centerU + spec.nu * (d / 2 - 0.002)), spec.centerY, spec.centerV + spec.nv * (d / 2 - 0.002));
  rim.name = spec.id + "-brass-rim";
  parent.add(rim);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), faceMat);
  face.position.set(-(spec.centerU + spec.nu * (d + 0.001)), spec.centerY, spec.centerV + spec.nv * (d + 0.001));
  if (spec.wall === "east") face.rotation.y = Math.PI / 2;
  else if (spec.wall === "west") face.rotation.y = -Math.PI / 2;
  else if (spec.wall === "south") face.rotation.y = 0;
  else face.rotation.y = Math.PI;
  face.name = spec.id + "-face";
  parent.add(face);
  return [frame, face, rim];
}

export function buildArchiveRoom1(input: Room1BuildInput): { spots: Room1Spot[] } {
  const { group, toWorld, ef, groupYaw, obstacles, pickables } = input;
  const r1 = new THREE.Group();
  r1.name = "archive-room-1-tournament";
  group.add(r1);

  const P = ROOM1_PALETTE;
  const navyMat = new THREE.MeshBasicMaterial({ color: hex(P.slateNavy) });
  const brassMat = new THREE.MeshBasicMaterial({ color: hex(P.mutedBrass) });
  const brassLightMat = new THREE.MeshBasicMaterial({ color: hex(P.brassLight) });
  const oakMat = new THREE.MeshBasicMaterial({ color: hex(P.bleachedOak) });
  const frameMat = new THREE.MeshBasicMaterial({ color: hex(P.slateNavyDeep) });
  const walnutMat = new THREE.MeshBasicMaterial({ color: hex(P.walnut) });
  const walnutTopMat = new THREE.MeshBasicMaterial({ color: hex(P.walnutTop) });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: hex(P.walnutDark) });

  const spots: Room1Spot[] = [];
  const toWorldNormal = (nu: number, nv: number) => {
    const wx = ef.lx * nu - ef.tx * nv;
    const wz = ef.lz * nu - ef.tz * nv;
    const l = Math.hypot(wx, wz) || 1;
    return { nx: wx / l, nz: wz / l };
  };
  const addSpot = (spec: { id: string; centerU: number; centerV: number; nu: number; nv: number; depthM: number }, tab: Room1Spot["tab"], title: string) => {
    const wp = toWorld(spec.centerU + spec.nu * (spec.depthM + 0.6), spec.centerV + spec.nv * (spec.depthM + 0.6));
    const wn = toWorldNormal(spec.nu, spec.nv);
    spots.push({ id: spec.id, tab, title, x: wp.x, z: wp.z, nx: wn.nx, nz: wn.nz });
  };
  const tag = (meshes: THREE.Object3D[], exhibit: string) => {
    for (const m of meshes) {
      m.userData.exhibit = exhibit;
      pickables.push(m);
    }
  };

  const box = (u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, mat: THREE.Material, name: string) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(v1 - v0)), mat);
    m.position.set(-(u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
    m.name = name;
    r1.add(m);
    return m;
  };
  const flat = (u0: number, u1: number, v0: number, v1: number, y: number, mat: THREE.Material, name: string) => {
    const geo = new THREE.PlaneGeometry(Math.abs(u1 - u0), Math.abs(v1 - v0));
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(-(u0 + u1) / 2, y, (v0 + v1) / 2);
    m.name = name;
    r1.add(m);
    return m;
  };

  // 1. Shell: slate-navy wall skins (incl. inside jamb reveals), sandstone ceiling, limestone floor.
  for (const sk of ROOM1_WALL_SKINS) box(sk.rect.u0, sk.rect.u1, sk.y0, sk.y1, sk.rect.v0, sk.rect.v1, navyMat, sk.id);
  {
    const C = ROOM1_CEILING_SKIN;
    flat(C.rect.u0, C.rect.u1, C.rect.v0, C.rect.v1, C.y, new THREE.MeshBasicMaterial({ color: hex(P.sandstone), side: THREE.DoubleSide }), "r1-ceiling-sandstone");
  }
  {
    const F = ROOM1_FLOOR.limestone.rect;
    flat(F.u0, F.u1, F.v0, F.v1, ROOM1_FLOOR.limestone.y, new THREE.MeshBasicMaterial({ color: hex(P.limestone) }), "r1-floor-limestone");
    const jointMat = new THREE.MeshBasicMaterial({ color: hex(P.limestoneJoint) });
    for (const s of room1FloorJoints()) {
      const alongV = Math.abs(s.v1 - s.v0) > Math.abs(s.u1 - s.u0);
      const hw = ROOM1_FLOOR.jointW / 2;
      flat(alongV ? s.u0 - hw : Math.min(s.u0, s.u1), alongV ? s.u0 + hw : Math.max(s.u0, s.u1), alongV ? Math.min(s.v0, s.v1) : s.v0 - hw, alongV ? Math.max(s.v0, s.v1) : s.v0 + hw, ROOM1_FLOOR.jointY, jointMat, "r1-floor-" + s.id);
    }
    for (const s of room1BracketInlay()) {
      const alongV = Math.abs(s.v1 - s.v0) > Math.abs(s.u1 - s.u0);
      const hw = ROOM1_FLOOR.brassW / 2;
      flat(
        alongV ? s.u0 - hw : Math.min(s.u0, s.u1) - hw,
        alongV ? s.u0 + hw : Math.max(s.u0, s.u1) + hw,
        alongV ? Math.min(s.v0, s.v1) - hw : s.v0 - hw,
        alongV ? Math.max(s.v0, s.v1) + hw : s.v0 + hw,
        ROOM1_FLOOR.brassY,
        brassMat,
        "r1-floor-brass-" + s.id,
      );
    }
  }

  // 2. Suspended bleached-oak rails with felt crest pennants, perpendicular to entry.
  //    North half of every rail: most successful U.S. Open Cup clubs. South half: most successful NCAA programs.
  {
    const ceilY = ROOM1_CEILING_SKIN.y;
    const texCache = new Map<string, THREE.CanvasTexture>();
    const textureFor = (group: "usoc" | "ncaa", rank: number) => {
      const key = group + "-" + rank;
      let t = texCache.get(key);
      if (!t) {
        const list = group === "usoc" ? ROOM1_USOC_PENNANTS : ROOM1_NCAA_PENNANTS;
        t = toTexture(drawPennantCanvas(list[rank % list.length]));
        t.anisotropy = 8;
        texCache.set(key, t);
      }
      return t;
    };
    const P_ = ROOM1_PENNANT;
    const makeGeo = (hw: number, mirror: boolean) => {
      const shape = new THREE.Shape();
      shape.moveTo(-hw, P_.topY);
      shape.lineTo(hw, P_.topY);
      shape.lineTo(hw, P_.shoulderY);
      shape.lineTo(0, P_.tipY);
      shape.lineTo(-hw, P_.shoulderY);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      // ShapeGeometry UVs are raw shape coordinates; normalise to the pennant bounding box.
      const pos = geo.getAttribute("position");
      const uv = geo.getAttribute("uv");
      for (let i = 0; i < pos.count; i++) {
        let uu = (pos.getX(i) + hw) / (2 * hw);
        if (mirror) uu = 1 - uu;
        uv.setXY(i, uu, (pos.getY(i) - P_.tipY) / (P_.topY - P_.tipY));
      }
      uv.needsUpdate = true;
      geo.rotateY(-Math.PI / 2);
      return geo;
    };
    for (const rail of ROOM1_PENNANT_RAILS) {
      box(rail.u - 0.05, rail.u + 0.05, rail.railBottomY, rail.railTopY, rail.v0, rail.v1, oakMat, rail.id);
      for (const v of [rail.v0 + 0.1, (rail.v0 + rail.v1) / 2, rail.v1 - 0.1]) {
        box(rail.u - 0.008, rail.u + 0.008, rail.railTopY, ceilY, v - 0.008, v + 0.008, brassMat, rail.id + "-hanger");
      }
      for (const p of rail.pennants) {
        const hw = p.halfW;
        const map = textureFor(p.group, p.rank);
        // Two single-sided faces 3 mm apart: the back face uses mirrored UVs so its text is never mirrored.
        const front = new THREE.Mesh(makeGeo(hw, false), new THREE.MeshBasicMaterial({ map, side: THREE.FrontSide, transparent: true, alphaTest: 0.5 }));
        front.position.set(-(rail.u - 0.003), 0, p.v);
        front.name = p.id;
        r1.add(front);
        const back = new THREE.Mesh(makeGeo(hw, true), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, transparent: true, alphaTest: 0.5 }));
        back.position.set(-(rail.u + 0.003), 0, p.v);
        back.name = p.id + "-back";
        r1.add(back);
        // Brass sleeve over the top hem, wrapped around the rail underside so the pennant hangs from the rail.
        box(rail.u - 0.014, rail.u + 0.014, P_.topY - 0.035, rail.railBottomY + 0.03, p.v - hw - 0.012, p.v + hw + 0.012, brassLightMat, p.id + "-sleeve");
      }
    }
  }

  // 3. East focal wall: header band, crest shields, interactive overview.
  {
    const meshes = mountWallFixture(r1, ROOM1_EAST_HEADER, new THREE.MeshBasicMaterial({ map: drawHeaderTexture() }), frameMat, brassMat);
    tag(meshes, "archiveRoom1Overview");
    addSpot(ROOM1_EAST_HEADER, "overview", "The Big Tournament overview");
    for (const crest of ROOM1_EAST_CRESTS) {
      const kind = crest.exhibit === "college" ? "college" : "usoc";
      const ms = mountWallFixture(r1, crest, new THREE.MeshBasicMaterial({ map: drawCrestTexture(kind) }), frameMat, brassMat);
      tag(ms, kind === "college" ? "archiveRoom1College" : "archiveRoom1Usoc");
    }
    const ms = mountWallFixture(r1, ROOM1_EAST_OVERVIEW, new THREE.MeshBasicMaterial({ map: drawOverviewTexture() }), frameMat, brassMat);
    tag(ms, "archiveRoom1Overview");
    addSpot(ROOM1_EAST_OVERVIEW, "overview", "The Big Tournament overview");
  }

  // 4. North wall: U.S. Open Cup bracket wall.
  {
    const ms = mountWallFixture(r1, ROOM1_NORTH_BRACKET, new THREE.MeshBasicMaterial({ map: drawUsocWallTexture() }), frameMat, brassMat);
    tag(ms, "archiveRoom1Usoc");
    addSpot(ROOM1_NORTH_BRACKET, "usoc", "U.S. Open Cup Bracket");
  }

  // 5. South wall: Men's & Women's D1 College Cup wall.
  {
    const ms = mountWallFixture(r1, ROOM1_SOUTH_COLLEGE, new THREE.MeshBasicMaterial({ map: drawCollegeWallTexture() }), frameMat, brassMat);
    tag(ms, "archiveRoom1College");
    addSpot(ROOM1_SOUTH_COLLEGE, "college", "D1 College Cup Goalkeepers");
  }

  // 6. West entry pier intro plaques.
  for (const pl of ROOM1_ENTRY_PLAQUES) {
    const ms = mountWallFixture(r1, pl, new THREE.MeshBasicMaterial({ map: drawEntryPlaqueTexture(pl.kind) }), frameMat, brassMat);
    tag(ms, "archiveRoom1Overview");
    addSpot(pl, pl.kind, pl.kind === "college" ? "D1 College Cup Goalkeepers" : "U.S. Open Cup Bracket");
  }

  // 7. Centerpiece: low walnut match-program & trophy-case table with glass top.
  {
    const T = ROOM1_TABLE;
    const tg = new THREE.Group();
    tg.name = T.id;
    tg.position.set(-T.u, 0, T.v);
    r1.add(tg);
    const hu = T.depthU / 2, hv = T.widthV / 2;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(T.depthU - 0.16, 0.1, T.widthV - 0.16), walnutDarkMat);
    plinth.position.set(0, 0.05, 0);
    plinth.name = "r1-table-plinth";
    tg.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(T.depthU, T.bodyTopY - 0.1, T.widthV), walnutMat);
    body.position.set(0, (T.bodyTopY + 0.1) / 2, 0);
    body.name = "r1-table-body";
    tg.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(T.depthU + 0.12, T.topY - T.bodyTopY, T.widthV + 0.12), walnutTopMat);
    top.position.set(0, (T.topY + T.bodyTopY) / 2, 0);
    top.name = "r1-table-top";
    tg.add(top);
    // brass inlay line around the top edge
    const trim = new THREE.Mesh(new THREE.BoxGeometry(T.depthU + 0.13, 0.012, T.widthV + 0.13), brassMat);
    trim.position.set(0, T.bodyTopY + 0.006, 0);
    trim.name = "r1-table-brass-trim";
    tg.add(trim);

    // archival sheets lying on the table top, under the glass
    const sheetY = T.topY + 0.002;
    const sheets: [number, "program" | "bracket"][] = [[-0.66, "program"], [0.66, "bracket"]];
    for (const [dz, kind] of sheets) {
      // Portrait sheet 0.78 m (u) x 1.04 m (v), laid side by side along u, fully on the table top.
      const geo = new THREE.PlaneGeometry(0.78, 1.04);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: drawTableSheetTexture(kind) }));
      m.position.set(-dz, sheetY, 0);
      m.name = "r1-table-sheet-" + kind;
      tg.add(m);
    }

    // glass vitrine: low glass box over the sheets
    const glassMat = new THREE.MeshBasicMaterial({ color: hex(P.glass), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    const gw = T.widthV - 0.12, gd = T.depthU - 0.12, gh = T.glassTopY - T.topY;
    const glassTop = new THREE.Mesh(new THREE.PlaneGeometry(gd, gw), glassMat);
    glassTop.rotation.x = -Math.PI / 2;
    glassTop.position.set(0, T.glassTopY, 0);
    glassTop.name = "r1-table-glass-top";
    tg.add(glassTop);
    const sides: [number, number, number, number][] = [
      [gd, gh, 0, gw / 2],
      [gd, gh, 0, -gw / 2],
    ];
    for (const [w, h, x, z] of sides) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
      m.position.set(x, T.topY + h / 2, z);
      m.name = "r1-table-glass-side";
      tg.add(m);
    }
    for (const x of [-gd / 2, gd / 2]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), glassMat);
      m.rotation.y = Math.PI / 2;
      m.position.set(x, T.topY + gh / 2, 0);
      m.name = "r1-table-glass-end";
      tg.add(m);
    }
    // brass corner posts of the vitrine
    for (const x of [-gd / 2, gd / 2]) for (const z of [-gw / 2, gw / 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, gh, 0.02), brassMat);
      post.position.set(x, T.topY + gh / 2, z);
      post.name = "r1-table-glass-post";
      tg.add(post);
    }

    tag([body, top, glassTop], "archiveRoom1Overview");

    const wc = toWorld(T.u, T.v);
    obstacles.push({ x: wc.x, z: wc.z, hx: hu + 0.06 + 0.02, hz: hv + 0.06 + 0.02, yaw: groupYaw });
    const wn = toWorldNormal(-1, 0);
    spots.push({ id: T.id, tab: "overview", title: "Match Program & Trophy Table", x: wc.x, z: wc.z, nx: wn.nx, nz: wn.nz });
  }

  void ROOM1_BOUNDS;
  return { spots };
}
