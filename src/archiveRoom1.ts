import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ROOM1_BOUNDS,
  ROOM1_CEILING_SKIN,
  ROOM1_COLLEGE_RECORDS,
  ROOM1_D1_COVERAGE,
  ROOM1_EAST_CRESTS,
  ROOM1_EAST_HEADER,
  ROOM1_EAST_OVERVIEW,
  ROOM1_EAST_LEAGUE_POSTERS,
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
import { ROOM1_BOOK_PEDESTAL, ROOM1_USASA_AMATEUR_CHAMPIONS, ROOM1_USASA_OPEN_CHAMPIONS, ROOM1_USOC_CHAMPIONS } from "./archiveRoom1CupsData";
import { buildRoom1BookPedestal } from "./archiveRoom1BookPedestal";
import { ROOM1_D1_LEAGUES, room1LeagueById, type Room1League } from "./archiveRoom1LeaguesData";
import { cupGapLabel, cupTimeline, cupYearLabel, type CupCompetition, type CupGapStatus } from "./archiveRoom1CupTimeline";

export interface Room1Spot {
  id: string;
  tab: "college" | "usoc" | "overview" | "book" | "leagues";
  league?: string;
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
  g.font = "600 28px " + SANS;
  tracked(g, "U.S. OPEN CUP  •  USASA WOMEN'S CUPS  •  NCAA D1 COLLEGE CUP", W / 2, 124, 4);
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
    g.fillText("& USASA WOMEN'S", W / 2, 395);
  }
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 34px " + SANS;
  tracked(g, kind === "college" ? "MEN'S & WOMEN'S D1" : "U.S. OPEN CUP", W / 2, 590, 4);
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "500 26px " + SANS;
  g.fillText(kind === "college" ? "COLLEGE CUP GOALKEEPERS" : "OPEN & AMATEUR CUPS", W / 2, 640);
  return toTexture(c);
}

function drawOverviewTexture(): THREE.CanvasTexture {
  const W = 900, H = 900;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 48px " + SERIF;
  tracked(g, "TOURNAMENT OVERVIEW", W / 2, 80, 5);
  const men = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === "men");
  const women = ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === "women");
  const cards: [string, string, string][] = [
    ["MEN'S U.S. OPEN CUP", ROOM1_USOC_CHAMPIONS.length + " champions · 1914–2026", "Verified final GKs 2010–2026 · North Wall"],
    ["USASA WOMEN'S OPEN & AMATEUR", ROOM1_USASA_OPEN_CHAMPIONS.length + " Open · " + ROOM1_USASA_AMATEUR_CHAMPIONS.length + " Amateur titles", "1980–2026 champions · North Wall"],
    ["NCAA D1 COLLEGE CUPS", men.length + " Men's · " + women.length + " Women's GK records", "1974–2026 champions & GKs · South Wall"],
  ];
  cards.forEach(([a, b, d], i) => {
    const y = 150 + i * 204;
    g.fillStyle = ROOM1_PALETTE.slateNavy;
    g.fillRect(72, y, W - 144, 178);
    g.strokeStyle = ROOM1_PALETTE.mutedBrass;
    g.lineWidth = 3;
    g.strokeRect(72, y, W - 144, 178);
    g.fillStyle = ROOM1_PALETTE.brassLight;
    g.font = "600 28px " + SANS;
    tracked(g, a, W / 2, y + 48, 2);
    g.fillStyle = ROOM1_PALETTE.ivoryText;
    g.font = "500 30px " + SANS;
    g.fillText(b, W / 2, y + 98);
    g.fillStyle = "#cdbf9f";
    g.font = "500 23px " + SANS;
    g.fillText(d, W / 2, y + 140);
  });
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 23px " + SANS;
  tracked(g, "OPEN THE CORNER BOOK FOR BRACKETS & GKS", W / 2, 826, 2);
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

function fitText(g: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (g.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 3 && g.measureText(s + "…").width > maxW) s = s.slice(0, -1);
  return s + "…";
}

function drawUsocWallTexture(): THREE.CanvasTexture {
  const W = 2400, H = 1100;
  const [c, g] = makeCanvas(W, H);
  panelBase(g, W, H, ROOM1_PALETTE.slateNavyDeep);
  g.strokeStyle = ROOM1_PALETTE.haloNavy;
  g.lineWidth = 10;
  g.strokeRect(5, 5, W - 10, H - 10);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ROOM1_PALETTE.ivoryText;
  g.font = "600 56px " + SERIF;
  tracked(g, "OPEN & AMATEUR CUP CHAMPIONS & GOALKEEPERS", W / 2, 74, 5);

  type CupRow = { yr: string; startYear: number; endYear: number; team: string; gk: string; gap?: CupGapStatus };
  const cupRows = (
    competition: CupCompetition,
    records: readonly { year: number; winner: string; goalkeeper: string | null }[],
    from?: number,
    to?: number,
  ): CupRow[] => cupTimeline(competition, records, from, to).map((slot) => slot.record
    ? { yr: cupYearLabel(slot), startYear: slot.year, endYear: slot.year, team: slot.record.winner, gk: slot.record.goalkeeper ?? "—" }
    : { yr: cupYearLabel(slot), startYear: slot.startYear ?? slot.year, endYear: slot.year, team: cupGapLabel(slot.status), gk: "", gap: slot.status });

  const recentMen = ROOM1_USOC_CHAMPIONS.slice(-21);
  const recentAmateur = ROOM1_USASA_AMATEUR_CHAMPIONS.slice(-15);
  const firstAmateur = ROOM1_USASA_AMATEUR_CHAMPIONS.slice(0, 6);
  const cols: { x0: number; x1: number; title: string; sub: string; rows: CupRow[]; footer: string }[] = [
    {
      x0: 54,
      x1: 816,
      title: "MEN'S U.S. OPEN CUP",
      sub: "1914–2026 · 111 Editions (Recent & Verified GKs)",
      rows: cupRows("usoc", ROOM1_USOC_CHAMPIONS, recentMen[0].year, recentMen[recentMen.length - 1].year),
      footer: "1914–2003 (90 earlier champions) in Corner Book",
    },
    {
      x0: 842,
      x1: 1580,
      title: "USASA WOMEN'S OPEN",
      sub: "1996–2016 · All 21 Championship Editions",
      rows: cupRows("usasa-open", ROOM1_USASA_OPEN_CHAMPIONS),
      footer: "Complete 1996–2016 list · Corner Book for brackets & GKs",
    },
    {
      x0: 1606,
      x1: 2346,
      title: "USASA WOMEN'S AMATEUR",
      sub: "1980–2026 · 35 Documented Champions",
      rows: [
        ...cupRows("usasa-amateur", ROOM1_USASA_AMATEUR_CHAMPIONS, recentAmateur[0].year, recentAmateur[recentAmateur.length - 1].year),
        ...cupRows("usasa-amateur", ROOM1_USASA_AMATEUR_CHAMPIONS, firstAmateur[0].year, firstAmateur[firstAmateur.length - 1].year),
      ],
      footer: "Dashed: winner not yet identified · 1986–1999 in Corner Book",
    },
  ];

  cols.forEach((col, ci) => {
    const cx = (col.x0 + col.x1) / 2;
    const cw = col.x1 - col.x0;
    // Column card backdrop
    g.fillStyle = "rgba(38,52,69,0.55)";
    g.fillRect(col.x0, 120, cw, 868);
    g.strokeStyle = ROOM1_PALETTE.mutedBrass;
    g.lineWidth = 2.5;
    g.strokeRect(col.x0, 120, cw, 868);

    // Header
    g.textAlign = "center";
    g.fillStyle = ROOM1_PALETTE.brassLight;
    g.font = "700 28px " + SANS;
    tracked(g, col.title, cx, 154, 2);
    g.fillStyle = "#cdbf9f";
    g.font = "500 19px " + SANS;
    g.fillText(col.sub, cx, 186);

    // Column subheaders
    const yHdr = 220;
    g.fillStyle = ROOM1_PALETTE.slateNavy;
    g.fillRect(col.x0 + 12, yHdr - 15, cw - 24, 30);
    g.textAlign = "left";
    g.fillStyle = ROOM1_PALETTE.brassLight;
    g.font = "700 17px " + SANS;
    const xYr = col.x0 + 22;
    const xTeam = col.x0 + 92;
    const xGk = col.x1 - 210;
    g.fillText("YEAR", xYr, yHdr);
    g.fillText("WINNING TEAM", xTeam, yHdr);
    g.fillText("GOALKEEPER", xGk, yHdr);

    // Keep every previously displayed champion and fit the intervening years above the footer.
    const dense = col.rows.length > 21;
    const isBreak = (ri: number) => ri > 0 && col.rows[ri - 1].startYear - col.rows[ri].endYear > 1;
    const breaks = col.rows.filter((_, ri) => isBreak(ri)).length;
    const breakH = 22;
    const top = 239;
    const bottom = 944;
    const pitch = dense ? (bottom - top - breaks * breakH) / col.rows.length : 32.5;
    const fontSize = dense ? Math.min(20, Math.floor(pitch * 0.82)) : 20;
    const drawFitted = (text: string, x: number, y: number, maxW: number, weight: string, size: number) => {
      let px = size;
      g.font = weight + " " + px + "px " + SANS;
      while (g.measureText(text).width > maxW && px > 10) {
        px -= 0.5;
        g.font = weight + " " + px + "px " + SANS;
      }
      g.fillText(text, x, y);
    };
    let breakOffset = 0;
    col.rows.forEach((row, ri) => {
      if (isBreak(ri)) {
        const by = top + ri * pitch + breakOffset + breakH / 2;
        const label = (row.endYear + 1) + "–" + (col.rows[ri - 1].startYear - 1) + " · see Corner Book";
        g.font = "500 15px " + SANS;
        const half = g.measureText(label).width / 2 + 12;
        g.fillStyle = "#c9bb9e";
        g.textAlign = "center";
        g.fillText(label, cx, by);
        g.textAlign = "left";
        g.strokeStyle = "rgba(169,138,82,0.55)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(col.x0 + 16, by);
        g.lineTo(cx - half, by);
        g.moveTo(cx + half, by);
        g.lineTo(col.x1 - 16, by);
        g.stroke();
        breakOffset += breakH;
      }
      const y = dense ? top + (ri + 0.5) * pitch + breakOffset : 252 + ri * 32.5;
      if (row.gap) {
        const slotH = pitch - (dense ? 3 : 5);
        g.save();
        if (row.gap === "unidentified") {
          g.fillStyle = "rgba(12,18,26,0.22)";
          g.fillRect(xTeam - 8, y - slotH / 2, col.x1 - 16 - (xTeam - 8), slotH);
          g.strokeStyle = "rgba(169,138,82,0.48)";
          g.lineWidth = 1;
          g.setLineDash([5, 5]);
          g.strokeRect(xTeam - 8, y - slotH / 2, col.x1 - 16 - (xTeam - 8), slotH);
        }
        g.restore();
        g.fillStyle = ROOM1_PALETTE.brassLight;
        g.font = "600 " + fontSize + "px " + SANS;
        if (row.startYear !== row.endYear) {
          drawFitted(row.yr, xYr, y, xTeam - xYr - 12, "600", fontSize);
        } else {
          g.fillText(row.yr, xYr, y);
        }
        g.fillStyle = "#b8ad96";
        g.font = (row.gap === "unidentified" ? "500 " : "italic 500 ") + Math.max(15, fontSize - 1) + "px " + SANS;
        g.fillText(row.team, xTeam, y);
        return;
      }
      if (ri % 2 === 1) {
        g.fillStyle = "rgba(255,255,255,0.035)";
        g.fillRect(col.x0 + 12, y - (dense ? pitch / 2 : 15), cw - 24, dense ? pitch - 1 : 31);
      }
      g.fillStyle = ROOM1_PALETTE.brassLight;
      g.font = "600 " + fontSize + "px " + SANS;
      g.fillText(row.yr, xYr, y);

      g.fillStyle = ROOM1_PALETTE.ivoryText;
      drawFitted(row.team, xTeam, y, xGk - xTeam - 16, "500", fontSize);

      g.fillStyle = row.gk === "—" ? "#9e937d" : "#d9c391";
      drawFitted(row.gk, xGk, y, col.x1 - xGk - 18, row.gk === "—" ? "500" : "600", Math.min(19, fontSize));
    });

    // Column footer
    g.textAlign = "center";
    g.fillStyle = "#c9bb9e";
    g.font = "500 18px " + SANS;
    drawFitted(col.footer, cx, 962, cw - 36, "500", 18);
    void ci;
  });

  g.textAlign = "center";
  g.fillStyle = ROOM1_PALETTE.brassLight;
  g.font = "600 24px " + SANS;
  tracked(g, "VISIT THE CORNER REFERENCE BOOK FOR COMPLETE LEDGERS, BRACKETS & KNOWN GOALKEEPERS", W / 2, 1036, 2);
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
      const label = r.school + " · " + r.keeper;
      let px = 26;
      while (g.measureText(label).width > (x1 - x0) / 2 - 120 && px > 12) {
        px -= 0.5;
        g.font = "500 " + px + "px " + SANS;
      }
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
  g.fillText("Winning School · Champion Goalkeeper — Full Final Four brackets & 420+ known GKs in the Corner Reference Book.", W / 2, 905);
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
    g.fillText("Open & Amateur", W / 2, 180);
    g.fillText("Cups", W / 2, 250);
    g.font = "500 28px " + SANS;
    g.fillStyle = "#e2d6bd";
    g.fillText("North wall · Men's U.S. Open Cup (1914–2026),", W / 2, 345);
    g.fillText("USASA Women's Open & Women's Amateur Cup.", W / 2, 392);
    g.fillText("Northeast corner · Reference Book with brackets.", W / 2, 444);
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

/** Division I league poster: champion club's goalkeeper by season, parchment with walnut/brass detailing. */
function fitFont(g: CanvasRenderingContext2D, text: string, maxW: number, weight: string, size: number, family: string): void {
  let s = size;
  g.font = weight + " " + s + "px " + family;
  while (s > 12 && g.measureText(text).width > maxW) {
    s -= 1;
    g.font = weight + " " + s + "px " + family;
  }
}

function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (g.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawLeaguePosterTexture(league: Room1League): THREE.CanvasTexture {
  const W = 2320, H = 1088;
  const [c, g] = makeCanvas(W, H);
  // Parchment ground with a soft warm vignette.
  g.fillStyle = "#efe3cb";
  g.fillRect(0, 0, W, H);
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
  vg.addColorStop(0, "rgba(255,250,238,0.35)");
  vg.addColorStop(1, "rgba(150,118,70,0.16)");
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#a98a52";
  g.lineWidth = 7;
  g.strokeRect(22, 22, W - 44, H - 44);
  g.lineWidth = 2;
  g.strokeRect(36, 36, W - 72, H - 72);

  const ink = "#2a241c";
  const walnut = "#5e412c";
  const brass = "#8c6f3c";
  g.textBaseline = "middle";

  // Header: league abbreviation block at left, name and span.
  g.fillStyle = "#263445";
  g.fillRect(60, 58, 300, 150);
  g.strokeStyle = "#b5975c";
  g.lineWidth = 4;
  g.strokeRect(70, 68, 280, 130);
  g.fillStyle = "#f1e5c9";
  g.textAlign = "center";
  fitFont(g, league.abbr, 250, "600", 104, SERIF);
  g.fillText(league.abbr, 210, 136);

  g.textAlign = "left";
  g.fillStyle = ink;
  fitFont(g, league.name, 1380, "600", 78, SERIF);
  g.fillText(league.name, 400, 112);
  g.fillStyle = brass;
  g.font = "600 34px " + SANS;
  const genderLabel = league.gender === "men" ? "MEN'S DIVISION I" : "WOMEN'S DIVISION I";
  trackedLeft(g, genderLabel + "  ·  " + league.span, 402, 178, 3);

  // Right side: champion count
  const titled = league.seasons.filter((s) => s.keeper !== null || !/No championship/.test(s.club)).length;
  g.textAlign = "right";
  g.fillStyle = walnut;
  g.font = "600 30px " + SANS;
  g.fillText(titled + " CHAMPIONSHIPS", W - 70, 112);
  g.fillStyle = brass;
  g.font = "500 26px " + SANS;
  g.fillText("STARTING GOALKEEPERS", W - 70, 160);

  g.strokeStyle = "#a98a52";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(60, 232);
  g.lineTo(W - 60, 232);
  g.stroke();

  // Rows
  const seasons = league.seasons;
  const cols = seasons.length > 9 ? 2 : 1;
  const perCol = Math.ceil(seasons.length / cols);
  const top = 262;
  const bottom = H - 150;
  const rowH = Math.min(cols === 1 ? 118 : 92, (bottom - top - 44) / perCol);
  const colW = (W - 120 - (cols - 1) * 60) / cols;
  const fs = cols === 1 ? 46 : Math.min(40, rowH * 0.52);

  for (let ci = 0; ci < cols; ci++) {
    const x0 = 60 + ci * (colW + 60);
    // column headings
    g.fillStyle = brass;
    g.font = "700 " + Math.round(fs * 0.62) + "px " + SANS;
    g.textAlign = "left";
    g.fillText("SEASON", x0 + 8, top + 16);
    g.fillText("CHAMPION", x0 + (cols === 1 ? 300 : 190), top + 16);
    g.textAlign = "right";
    g.fillText("GOALKEEPER", x0 + colW - 8, top + 16);
    g.strokeStyle = "rgba(140,111,60,0.7)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, top + 36);
    g.lineTo(x0 + colW, top + 36);
    g.stroke();

    for (let ri = 0; ri < perCol; ri++) {
      const idx = ci * perCol + ri;
      if (idx >= seasons.length) break;
      const s = seasons[idx];
      const y = top + 44 + rowH * ri;
      if (ri % 2 === 1) {
        g.fillStyle = "rgba(169,138,82,0.11)";
        g.fillRect(x0, y, colW, rowH);
      }
      const cy = y + rowH / 2;
      const seasonW = cols === 1 ? 270 : 170;
      g.textAlign = "left";
      g.fillStyle = walnut;
      fitFont(g, s.season, seasonW - 16, "700", fs, SANS);
      g.fillText(s.season, x0 + 8, cy);

      const clubX = x0 + (cols === 1 ? 300 : 190);
      const keeperRight = x0 + colW - 8;
      const keeper = s.keeper ?? "—";
      g.font = "600 " + fs + "px " + SANS;
      const keeperW = Math.min(g.measureText(keeper).width, colW * 0.46);
      const clubMax = keeperRight - keeperW - 40 - clubX;
      g.fillStyle = /No championship/.test(s.club) ? "#7a6c58" : ink;
      fitFont(g, s.club, clubMax, "500", fs, SANS);
      g.fillText(s.club, clubX, cy);

      g.textAlign = "right";
      if (s.keeper) {
        g.fillStyle = "#1f2c3a";
        fitFont(g, s.keeper, colW * 0.46, "700", fs, SANS);
      } else {
        g.fillStyle = "#8a7a62";
        g.font = "600 " + fs + "px " + SANS;
      }
      g.fillText(keeper, keeperRight, cy);
    }
    if (cols === 2 && ci === 0) {
      g.strokeStyle = "rgba(140,111,60,0.45)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x0 + colW + 30, top);
      g.lineTo(x0 + colW + 30, bottom);
      g.stroke();
    }
  }

  // Footer note
  g.textAlign = "center";
  g.fillStyle = walnut;
  g.font = "500 27px " + SANS;
  const lines = wrapLines(g, league.footnote, W - 200).slice(0, 2);
  lines.forEach((ln, i) => g.fillText(ln, W / 2, H - 112 + i * 34 - (lines.length - 1) * 17));
  g.fillStyle = brass;
  g.font = "600 22px " + SANS;
  tracked(g, "CLICK FOR THE FULL RECORD", W / 2, H - 52, 3);
  return toTexture(c);
}

function trackedLeft(g: CanvasRenderingContext2D, s: string, x: number, y: number, track: number): void {
  const prev = g.textAlign;
  g.textAlign = "left";
  let cx = x;
  for (const ch of s) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + track;
  }
  g.textAlign = prev;
}

function centerPlaqueTexture(): THREE.CanvasTexture {
  const W = 1240, H = 56;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#3e2a1c";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5975c";
  g.lineWidth = 2;
  g.strokeRect(5, 5, W - 10, H - 10);
  g.fillStyle = "#f1e5c9";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "600 28px " + SANS;
  tracked(g, "THE BIG TOURNAMENTS  ·  REFERENCE BOOK", W / 2, H / 2 + 1, 3);
  return toTexture(c);
}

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

  // Brass rim as four separate bars standing proud of the frame front (GKH-354). The old rim was a
  // solid box whose front face was exactly coplanar with the frame's front face, so the two fought
  // (diagonal z-fighting bands across the plaque and speckled outer edges at oblique angles).
  // Horizontal bars run the full outer width; vertical bars butt exactly between them, so no two
  // bars share overlapping coplanar faces at the corners.
  const rimT = 0.018; // rim width beyond the frame edge (half each side of the old box: 9 mm)
  const rimOut = rimT / 2;
  const rimBack = 0; // bar back sits exactly on the frame front plane (touching, no overlap with the frame side faces)
  const rimFront = 0.006; // proud of the frame front (face plane is 1 mm proud)
  const rimDepth = rimFront + rimBack;
  const rimMid = (rimFront - rimBack) / 2; // offset of bar centre from the frame front, outward
  const rimParts: THREE.BufferGeometry[] = [];
  const addBar = (along0: number, along1: number, y0: number, y1: number) => {
    const len = along1 - along0, bh = y1 - y0;
    const geo = ew ? new THREE.BoxGeometry(rimDepth, bh, len) : new THREE.BoxGeometry(len, bh, rimDepth);
    if (ew) geo.translate(-spec.nu * rimMid, (y0 + y1) / 2, (along0 + along1) / 2);
    else geo.translate((along0 + along1) / 2, (y0 + y1) / 2, spec.nv * rimMid);
    rimParts.push(geo);
  };
  const hw = w / 2, hh = h / 2;
  addBar(-hw - rimOut, hw + rimOut, hh, hh + rimOut); // top
  addBar(-hw - rimOut, hw + rimOut, -hh - rimOut, -hh); // bottom
  addBar(-hw - rimOut, -hw, -hh, hh); // left
  addBar(hw, hw + rimOut, -hh, hh); // right
  const rimGeo = mergeGeometries(rimParts, false);
  rimParts.forEach((g) => g.dispose());
  if (!rimGeo) throw new Error("archiveRoom1: brass rim merge failed");
  const rim = new THREE.Mesh(rimGeo, brassMat);
  rim.position.set(-(spec.centerU + spec.nu * d), spec.centerY, spec.centerV + spec.nv * d);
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

  // 3. East focal wall: six Division I league posters (ASL, NASL, MLS / WUSA, WPS, NWSL) listing the
  //    champion club's starting goalkeeper by season (GKH-390, Billy t1239u). Each opens the D1 Leagues table.
  {
    for (const poster of ROOM1_EAST_LEAGUE_POSTERS) {
      const league = room1LeagueById(poster.league)!;
      const ms = mountWallFixture(r1, poster, new THREE.MeshBasicMaterial({ map: drawLeaguePosterTexture(league) }), walnutMat, brassMat);
      for (const m of ms) m.userData.league = league.id;
      tag(ms, "archiveRoom1League");
      const wp = toWorld(poster.centerU + poster.nu * (poster.depthM + 0.6), poster.centerV + poster.nv * (poster.depthM + 0.6));
      const wn = toWorldNormal(poster.nu, poster.nv);
      spots.push({ id: poster.id, tab: "leagues", league: league.id, title: league.abbr + " Champion Goalkeepers", x: wp.x, z: wp.z, nx: wn.nx, nz: wn.nz });
    }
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

  // 7. Centerpiece: enlarged open reference book on a sculptural stepped platform (GKH-390, Billy t1240u),
  //    replacing the former match-program & trophy-case island. Opens the same Reference Book reader as the corner book.
  {
    const T = ROOM1_TABLE;
    const cg = new THREE.Group();
    cg.name = "r1-center-book-platform";
    cg.position.set(-T.u, 0, T.v);
    // Reading front (pedestal local +z) faces the west entry doorway: local +z -> room +x (decreasing u).
    cg.rotation.y = Math.PI / 2;
    r1.add(cg);

    const sandstoneMat = new THREE.MeshBasicMaterial({ color: hex("#d9c9aa") });
    const travertineMat = new THREE.MeshBasicMaterial({ color: hex("#cdbb99") });
    const limestoneMat = new THREE.MeshBasicMaterial({ color: hex("#e2d6bf") });

    // Stepped stone platform: each tier is narrower and starts 4 mm below the tier beneath its top, so no
    // horizontal faces are coplanar. Bottoms sit at y 0.004, above the 0.003 limestone floor.
    const tiers: [number, number, number, number, THREE.Material, string][] = [
      // width(x), depth(z), yBottom, yTop, material
      [3.10, 2.30, 0.004, 0.10, travertineMat, "base"],
      [2.86, 2.06, 0.096, 0.19, sandstoneMat, "middle"],
      [2.62, 1.82, 0.186, 0.27, limestoneMat, "top"],
    ];
    for (const [w, d, y0, y1, mat, nm] of tiers) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, d), mat);
      m.position.set(0, (y0 + y1) / 2, 0);
      m.name = "r1-center-platform-" + nm;
      cg.add(m);
    }
    // Thin brass inlay band around the middle tier, standing 4 mm proud of its sides (no coplanar faces).
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.868, 0.022, 2.068), brassMat);
    band.position.set(0, 0.143, 0);
    band.name = "r1-center-platform-brass-band";
    cg.add(band);

    // Enlarged pedestal and open book (1.7x the corner Reference Book), standing on the top tier.
    const ped = buildRoom1BookPedestal();
    const S = 1.7;
    ped.group.scale.setScalar(S);
    ped.group.position.set(0, 0.266, 0);
    ped.group.name = "r1-center-enlarged-book";
    cg.add(ped.group);
    tag([ped.hitMesh], "archiveRoom1Book");

    // Brass title plaque on the entry-facing side of the platform base.
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.07, 0.016), brassLightMat);
    plaqueFrame.position.set(0, 0.052, 2.30 / 2 + 0.004);
    plaqueFrame.name = "r1-center-platform-plaque-frame";
    cg.add(plaqueFrame);
    const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.056), new THREE.MeshBasicMaterial({ map: centerPlaqueTexture() }));
    plaqueFace.position.set(0, 0.052, 2.30 / 2 + 0.014);
    plaqueFace.name = "r1-center-platform-plaque";
    cg.add(plaqueFace);

    const wc = toWorld(T.u, T.v);
    // Collider around the platform footprint (local x runs along v after the quarter turn).
    obstacles.push({ x: wc.x, z: wc.z, hx: 2.30 / 2 + 0.08, hz: 3.10 / 2 + 0.08, yaw: groupYaw });
    const wn = toWorldNormal(-1, 0);
    spots.push({ id: "r1-center-reference-book", tab: "book", title: "Big Tournaments Reference Book", x: wc.x, z: wc.z, nx: wn.nx, nz: wn.nz });
  }

  // 8. Northeast corner: Dark-walnut museum pedestal with open leather-bound Big Tournaments Reference Book.
  {
    const P_ = ROOM1_BOOK_PEDESTAL;
    const ped = buildRoom1BookPedestal();
    ped.group.position.set(-P_.u, 0, P_.v);
    ped.group.rotation.y = P_.yaw;
    r1.add(ped.group);
    tag([ped.hitMesh], "archiveRoom1Book");
    const wc = toWorld(P_.u, P_.v);
    obstacles.push({ x: wc.x, z: wc.z, hx: 0.44, hz: 0.44, yaw: groupYaw });
    const wn = toWorldNormal(-0.707, -0.707);
    spots.push({ id: P_.id, tab: "book", title: "Big Tournaments Reference Book", x: wc.x, z: wc.z, nx: wn.nx, nz: wn.nz });
  }

  void ROOM1_BOUNDS;
  return { spots };
}
