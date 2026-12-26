import * as THREE from "three";
import {
  ROOM3_BOUNDS,
  ROOM3_PALETTE,
  ROOM3_FLOOR_INSET,
  ROOM3_BAFFLES,
  ROOM3_TIMELINE_WALL,
  ROOM3_CHAPTER_HEADER,
  ROOM3_CHAPTER_PANELS,
  ROOM3_ERAS_HEADER,
  ROOM3_SOUTH_PANELS,
  ROOM3_ENTRY_PLAQUES,
  ROOM3_LECTERN,
  TOP100_THEMES,
  TOP100_KEEPERS,
  TOP100_SUMMARY,
  TOP100_GLOBAL_FLAGS,
  TOP15_SUMMARY,
  TOP15_MEN_CLEARED_YEARS,
  TOP15_WOMEN_CLEARED_YEARS,
  getTop100DecadeCounts,
  findTop15AppearancesForKeeper,
  type Room3WallFixtureSpec,
  type Top100Theme,
} from "./archiveRoom3Data";

import {
  USMNT_CHART_KEYS,
  USWNT_CHART_KEYS,
  USMNT_ROLLING_SERIES,
  USWNT_ROLLING_SERIES,
  USMNT_ERAS,
  USWNT_ERAS,
  type ErasProgram,
} from "./archiveRoom3ErasData";

export type Room3OpenTarget = "top100" | "top15" | "lectern" | "eras-usmnt" | "eras-uswnt";

export interface Room3InteractiveSpot {
  id: string;
  label: string;
  target: Room3OpenTarget;
  themeId?: number;
  x: number;
  z: number;
  y: number;
  radius: number;
}

export interface Room3BuildResult {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  spots: Room3InteractiveSpot[];
}

export interface Room3BuildContext {
  toWorld: (u: number, v: number) => { x: number; z: number };
  addColliderUV: (u0: number, u1: number, v0: number, v1: number) => void;
}

function makeCanvasTexture(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

function wrapText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 99,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let cy = y;
  let count = 0;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (g.measureText(test).width > maxWidth && line) {
      g.fillText(line, x, cy);
      cy += lineHeight;
      count++;
      if (count >= maxLines) return cy;
      line = w;
    } else {
      line = test;
    }
  }
  if (line && count < maxLines) {
    g.fillText(line, x, cy);
    cy += lineHeight;
  }
  return cy;
}

/** Procedural warm-oak herringbone floor texture matching ROOM3_PALETTE.warmOak (#C9A36E). */
function createHerringboneTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;

  g.fillStyle = "#C69F69";
  g.fillRect(0, 0, S, S);

  const cols = 8;
  const step = S / cols;
  const tones = ["#C9A36E", "#BC945D", "#D1AD7A", "#B58D57", "#CCA773", "#BF9761"];

  let seed = 3107;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let row = -2; row < cols * 2 + 2; row++) {
    for (let col = -2; col < cols + 2; col++) {
      const parity = (col + row) & 1;
      const x0 = col * step;
      const y0 = row * (step / 2);
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.beginPath();
      if (parity === 0) {
        g.moveTo(x0, y0);
        g.lineTo(x0 + step, y0 + step / 2);
        g.lineTo(x0 + step, y0 + step);
        g.lineTo(x0, y0 + step / 2);
      } else {
        g.moveTo(x0, y0 + step / 2);
        g.lineTo(x0 + step, y0);
        g.lineTo(x0 + step, y0 + step / 2);
        g.lineTo(x0, y0 + step);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(90, 62, 43, 0.24)";
      g.lineWidth = 1.2;
      g.stroke();

      g.strokeStyle = rnd() < 0.5 ? "rgba(242, 234, 218, 0.14)" : "rgba(74, 52, 36, 0.13)";
      g.lineWidth = 1;
      g.beginPath();
      if (parity === 0) {
        g.moveTo(x0 + 6, y0 + step * 0.22);
        g.lineTo(x0 + step - 6, y0 + step * 0.72);
      } else {
        g.moveTo(x0 + 6, y0 + step * 0.72);
        g.lineTo(x0 + step - 6, y0 + step * 0.22);
      }
      g.stroke();
    }
  }

  const tex = makeCanvasTexture(c, true);
  tex.anisotropy = 8;
  return tex;
}

/** East (back) wall graphic: Top 15 / Year Dual-Timeline Slider (Men 1920-2026 & Women 1980-2026). */
function createTimelineWallTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 680;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = ROOM3_PALETTE.museumOchre;
  g.lineWidth = 3;
  g.strokeRect(20, 20, W - 40, H - 40);

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(20, 20, W - 40, 82);
  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.fillRect(20, 102, W - 40, 4);

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 30px Georgia, serif";
  g.textAlign = "left";
  g.fillText("TOP 15 / YEAR  —  DUAL-TIMELINE ARCHIVE SLIDER", 54, 72);

  g.fillStyle = "#E6CFA6";
  g.font = "500 20px system-ui, -apple-system, sans-serif";
  g.textAlign = "right";
  g.fillText("CLICK TO SCRUB YEARS & SEARCH KEEPERS", W - 54, 70);

  const trackX0 = 260;
  const trackX1 = W - 80;
  const trackW = trackX1 - trackX0;

  const drawTrack = (
    yMid: number,
    label: string,
    sub: string,
    minY: number,
    maxY: number,
    clearedYears: readonly number[],
    decadeStep: number,
    highlightYear: number,
  ) => {
    const clearedSet = new Set(clearedYears);
    g.textAlign = "left";
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.font = "700 26px Georgia, serif";
    g.fillText(label, 54, yMid - 8);
    g.fillStyle = ROOM3_PALETTE.smokedWalnut;
    g.font = "500 18px system-ui, -apple-system, sans-serif";
    g.fillText(sub, 54, yMid + 22);

    g.fillStyle = "#D8C8AC";
    g.fillRect(trackX0, yMid - 5, trackW, 10);
    g.fillStyle = ROOM3_PALETTE.museumOchre;
    g.fillRect(trackX0, yMid - 2, trackW, 4);

    const span = maxY - minY;
    for (let yr = minY; yr <= maxY; yr++) {
      const t = (yr - minY) / span;
      const x = trackX0 + t * trackW;
      const isCleared = clearedSet.has(yr);
      const isDecade = yr % decadeStep === 0 || yr === minY || yr === maxY;

      if (isCleared) {
        g.fillStyle = ROOM3_PALETTE.museumOchre;
        g.fillRect(x - 2.5, yMid - 18, 5, 36);
      } else {
        g.fillStyle = "rgba(90, 62, 43, 0.30)";
        g.fillRect(x - 1, yMid - 9, 2, 18);
      }

      if (isDecade) {
        g.fillStyle = ROOM3_PALETTE.blackBronze;
        g.fillRect(x - 1.5, yMid + 18, 3, 12);
        g.font = "600 18px ui-monospace, SFMono-Regular, monospace";
        g.textAlign = "center";
        g.fillText(String(yr), x, yMid + 50);
      }
    }

    const ht = (highlightYear - minY) / span;
    const hx = trackX0 + ht * trackW;
    g.strokeStyle = ROOM3_PALETTE.smokedWalnut;
    g.lineWidth = 4;
    g.strokeRect(hx - 44, yMid - 34, 88, 68);
    g.fillStyle = ROOM3_PALETTE.smokedWalnut;
    g.fillRect(hx - 32, yMid - 56, 64, 24);
    g.fillStyle = ROOM3_PALETTE.ivoryPaper;
    g.font = "700 16px ui-monospace, SFMono-Regular, monospace";
    g.textAlign = "center";
    g.fillText(String(highlightYear), hx, yMid - 39);
  };

  drawTrack(
    248,
    "MEN  1920–2026",
    TOP15_SUMMARY.men.years + " yrs · " + TOP15_SUMMARY.men.clearedYears + " cleared 15/15",
    TOP15_SUMMARY.men.minYear,
    TOP15_SUMMARY.men.maxYear,
    TOP15_MEN_CLEARED_YEARS,
    10,
    1994,
  );

  drawTrack(
    458,
    "WOMEN  1980–2026",
    TOP15_SUMMARY.women.years + " yrs · " + TOP15_SUMMARY.women.clearedYears + " cleared 15/15",
    TOP15_SUMMARY.women.minYear,
    TOP15_SUMMARY.women.maxYear,
    TOP15_WOMEN_CLEARED_YEARS,
    5,
    1999,
  );

  g.fillStyle = "#EAE0CD";
  g.fillRect(24, H - 96, W - 48, 72);
  g.strokeStyle = "rgba(178, 124, 60, 0.45)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(24, H - 96);
  g.lineTo(W - 24, H - 96);
  g.stroke();

  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.fillRect(54, H - 70, 14, 20);
  g.fillStyle = ROOM3_PALETTE.blackBronze;
  g.font = "600 18px system-ui, -apple-system, sans-serif";
  g.textAlign = "left";
  g.fillText(
    "Ochre bar = Cleared 15/15 year (" + TOP15_SUMMARY.men.clearedYears + " Men, " + TOP15_SUMMARY.women.clearedYears + " Women)   ·   Muted tick = Provisional / in-progress year",
    80,
    H - 54,
  );

  g.textAlign = "right";
  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.font = "600 18px ui-monospace, SFMono-Regular, monospace";
  g.fillText(
    "MEN: " + TOP15_SUMMARY.men.rows.toLocaleString() + " rows (" + TOP15_SUMMARY.men.uniqueKeepers + " keepers)  |  WOMEN: " + TOP15_SUMMARY.women.rows.toLocaleString() + " rows (" + TOP15_SUMMARY.women.uniqueKeepers + " keepers)",
    W - 54,
    H - 54,
  );

  return makeCanvasTexture(c);
}

/** North wall header rail above the 8 Top 100 chapter panels. */
function createChapterHeaderTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 128;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(0, 0, W, H);
  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.fillRect(0, H - 6, W, 6);
  g.fillRect(0, 0, W, 4);

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 42px Georgia, serif";
  g.textAlign = "left";
  g.fillText("THE TOP 100  —  EIGHT CHAPTERS", 48, 78);

  g.fillStyle = "#E6CFA6";
  g.font = "600 24px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "right";
  g.fillText(
    TOP100_SUMMARY.primaryTotal + " PRIMARY  ·  " + TOP100_SUMMARY.crossTagTotal + " CROSS-TAGS  ·  " + TOP100_SUMMARY.hofCount + " HOF  ·  " + TOP100_SUMMARY.fullBioCount + " FULL / " + TOP100_SUMMARY.needsBioCount + " FALLBACK BIOS",
    W - 48,
    75,
  );

  return makeCanvasTexture(c);
}

/** Individual Top 100 chapter panel texture (8 panels on the north wall). */
function createChapterPanelTexture(theme: Top100Theme): THREE.CanvasTexture {
  const W = 512;
  const H = 1180;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = ROOM3_PALETTE.museumOchre;
  g.lineWidth = 4;
  g.strokeRect(18, 18, W - 36, H - 36);

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(18, 18, W - 36, 92);

  g.fillStyle = "#E6CFA6";
  g.font = "700 24px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "left";
  g.fillText("CHAPTER 0" + theme.id, 40, 72);

  g.textAlign = "right";
  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 22px ui-monospace, SFMono-Regular, monospace";
  g.fillText(theme.primaryCount + "P · " + theme.crossTagCount + "X", W - 40, 72);

  let y = 162;
  g.textAlign = "left";
  g.fillStyle = ROOM3_PALETTE.blackBronze;
  g.font = "700 34px Georgia, serif";
  y = wrapText(g, theme.title, 40, y, W - 80, 42, 3);

  if (theme.workingTitle || theme.titleProvisional) {
    y += 4;
    const badgeText = theme.workingTitle ? "WORKING TITLE (PROVISIONAL)" : "PROVISIONAL TITLE";
    g.fillStyle = "rgba(178, 124, 60, 0.22)";
    g.fillRect(40, y - 22, W - 80, 32);
    g.fillStyle = "#7D4F1A";
    g.font = "700 16px ui-monospace, SFMono-Regular, monospace";
    g.fillText(badgeText, 52, y);
    y += 28;
  }

  y += 12;
  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.fillRect(40, y, W - 80, 3);
  y += 32;

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.font = "600 19px ui-monospace, SFMono-Regular, monospace";
  y = wrapText(g, theme.eraSpan, 40, y, W - 80, 26, 2);
  y += 16;

  g.fillStyle = "#3E362E";
  g.font = "400 22px Georgia, serif";
  y = wrapText(g, theme.scope, 40, y, W - 80, 30, 5);
  y += 24;

  g.fillStyle = "#EAE0CD";
  g.fillRect(40, y, W - 80, 86);
  g.strokeStyle = "rgba(90, 62, 43, 0.3)";
  g.lineWidth = 2;
  g.strokeRect(40, y, W - 80, 86);

  const cols: [string, string][] = [
    ["PRIMARY", String(theme.primaryCount)],
    ["CROSS-TAG", String(theme.crossTagCount)],
    ["TOTAL", String(theme.totalCount)],
  ];
  const colW = (W - 80) / 3;
  cols.forEach(([lbl, val], i) => {
    const cx = 40 + colW * i + colW / 2;
    g.textAlign = "center";
    g.fillStyle = ROOM3_PALETTE.smokedWalnut;
    g.font = "700 28px Georgia, serif";
    g.fillText(val, cx, y + 42);
    g.fillStyle = "#6C5B4B";
    g.font = "600 15px ui-monospace, SFMono-Regular, monospace";
    g.fillText(lbl, cx, y + 68);
  });
  y += 116;

  g.textAlign = "left";
  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.font = "700 18px ui-monospace, SFMono-Regular, monospace";
  g.fillText("PRIMARY KEEPERS IN CHAPTER", 40, y);
  y += 32;

  const primaryKeepers = TOP100_KEEPERS.filter((k) => k.primaryThemeId === theme.id).slice(0, 7);
  g.font = "500 22px Georgia, serif";
  for (const k of primaryKeepers) {
    if (y > H - 108) break;
    g.fillStyle = ROOM3_PALETTE.museumOchre;
    g.fillText("#" + k.rank, 40, y);
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.fillText(k.name + (k.hof ? " ★" : ""), 102, y);
    y += 34;
  }

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(40, H - 84, W - 80, 44);
  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 19px system-ui, -apple-system, sans-serif";
  g.textAlign = "center";
  g.fillText("CLICK TO OPEN CHAPTER", W / 2, H - 56);

  return makeCanvasTexture(c);
}

/** South wall left panel: Editorial explanation of how Top 100 and Top 15/Year sit together. */
function createSouthAboutTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 720;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM3_PALETTE.museumOchre;
  g.lineWidth = 4;
  g.strokeRect(20, 20, W - 40, H - 40);

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(20, 20, W - 40, 76);
  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 28px Georgia, serif";
  g.textAlign = "left";
  g.fillText("ABOUT THIS COMBINED RANKING ARCHIVE", 48, 68);

  let y = 144;
  g.fillStyle = ROOM3_PALETTE.blackBronze;
  g.font = "400 24px Georgia, serif";
  y = wrapText(
    g,
    "Two complementary lenses share this reading room: the all-time Top 100 organized into eight thematic chapters on the north wall, and the year-by-year Top 15 dual timeline on the east wall.",
    48,
    y,
    W - 96,
    34,
  );
  y += 22;
  y = wrapText(
    g,
    "The Top 100 spans birth years " + TOP100_SUMMARY.birthYearMin + " to " + TOP100_SUMMARY.birthYearMax + ", pairing " + TOP100_SUMMARY.primaryTotal + " primary chapter placements with " + TOP100_SUMMARY.crossTagTotal + " cross-tags so multi-faceted careers can be read across eras.",
    48,
    y,
    W - 96,
    34,
  );
  y += 22;
  y = wrapText(
    g,
    "The Top 15 / Year archive tracks annual snapshots across " + TOP15_SUMMARY.men.years + " men's seasons (" + TOP15_SUMMARY.men.minYear + "–" + TOP15_SUMMARY.men.maxYear + ") and " + TOP15_SUMMARY.women.years + " women's seasons (" + TOP15_SUMMARY.women.minYear + "–" + TOP15_SUMMARY.women.maxYear + ").",
    48,
    y,
    W - 96,
    34,
  );

  y += 24;
  g.fillStyle = "#EAE0CD";
  g.fillRect(48, y, W - 96, 176);
  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.fillRect(48, y, 8, 176);
  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.font = "700 20px ui-monospace, SFMono-Regular, monospace";
  g.fillText("EDITORIAL TRANSPARENCY", 74, y + 36);
  g.fillStyle = ROOM3_PALETTE.blackBronze;
  g.font = "400 21px Georgia, serif";
  wrapText(
    g,
    "Top 100 biographies include " + TOP100_SUMMARY.fullBioCount + " full essays and " + TOP100_SUMMARY.needsBioCount + " fallback fact summaries awaiting full write-ups. In Top 15 / Year, " + TOP15_SUMMARY.men.clearedYears + " men's years and " + TOP15_SUMMARY.women.clearedYears + " women's years are fully cleared (15/15); all other years are labeled provisional while verification continues.",
    74,
    y + 70,
    W - 144,
    30,
  );

  return makeCanvasTexture(c);
}

/** South wall right panel: Strictly JSON-computed HOF & Era Ledger. */
function createSouthLedgerTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 720;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM3_PALETTE.museumOchre;
  g.lineWidth = 4;
  g.strokeRect(20, 20, W - 40, H - 40);

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(20, 20, W - 40, 76);
  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 28px Georgia, serif";
  g.textAlign = "left";
  g.fillText("BY THE NUMBERS  —  HOF & ERA LEDGER", 48, 68);

  const overlapCount = TOP100_KEEPERS.filter((k) => findTop15AppearancesForKeeper(k.name).length > 0).length;

  const stats: [string, string][] = [
    ["TOP 100 KEEPERS", String(TOP100_SUMMARY.keepers)],
    ["NATIONAL SOCCER HOF", String(TOP100_SUMMARY.hofCount)],
    ["UNCAPPED STANDOUTS", String(TOP100_SUMMARY.uncappedCount)],
    ["CROSS-LINKED TO TOP 15", overlapCount + " / 100"],
    ["MEN TOP 15/YR ROWS", TOP15_SUMMARY.men.rows.toLocaleString() + " (" + TOP15_SUMMARY.men.uniqueKeepers + ")"],
    ["WOMEN TOP 15/YR ROWS", TOP15_SUMMARY.women.rows.toLocaleString() + " (" + TOP15_SUMMARY.women.uniqueKeepers + ")"],
  ];

  const gx = 48;
  const gy = 122;
  const cw = (W - 96 - 24) / 3;
  const ch = 96;
  stats.forEach(([lbl, val], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = gx + col * (cw + 12);
    const y = gy + row * (ch + 12);
    g.fillStyle = "#EAE0CD";
    g.fillRect(x, y, cw, ch);
    g.fillStyle = ROOM3_PALETTE.museumOchre;
    g.fillRect(x, y, cw, 4);
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.font = "700 28px Georgia, serif";
    g.textAlign = "left";
    g.fillText(val, x + 16, y + 48);
    g.fillStyle = ROOM3_PALETTE.smokedWalnut;
    g.font = "600 14px ui-monospace, SFMono-Regular, monospace";
    g.fillText(lbl, x + 16, y + 76);
  });

  const decades = getTop100DecadeCounts();
  const maxC = Math.max(...decades.map((d) => d.count), 1);
  const chartY = 368;
  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.font = "700 18px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "left";
  g.fillText("TOP 100 BIRTH-DECADE DISTRIBUTION (COMPUTED FROM ARCHIVE JSON)", 48, chartY);

  const barAreaX = 48;
  const barAreaW = W - 96;
  const barBaseY = 636;
  const barMaxH = 210;
  const bw = barAreaW / decades.length;

  decades.forEach((d, i) => {
    const bh = Math.max(8, (d.count / maxC) * barMaxH);
    const x = barAreaX + i * bw + 8;
    const w = bw - 16;
    g.fillStyle = i % 2 === 0 ? ROOM3_PALETTE.smokedWalnut : ROOM3_PALETTE.museumOchre;
    g.fillRect(x, barBaseY - bh, w, bh);
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.font = "700 18px ui-monospace, SFMono-Regular, monospace";
    g.textAlign = "center";
    g.fillText(String(d.count), x + w / 2, barBaseY - bh - 10);
    g.fillStyle = "#5A4B3D";
    g.font = "600 15px ui-monospace, SFMono-Regular, monospace";
    g.fillText(d.decade, x + w / 2, barBaseY + 26);
  });

  return makeCanvasTexture(c);
}

/** West entry pier plaques (north = Reading Guide, south = Archival Notes & Data Provenance). */
/** South wall header rail texture above the USMNT & USWNT Goalkeeper Eras panels. */
function createErasHeaderTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 140;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(0, 0, W, H);
  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.fillRect(0, 0, W, 6);
  g.fillRect(0, H - 6, W, 6);

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "700 40px Georgia, serif";
  g.textAlign = "left";
  g.fillText("USMNT & USWNT GOALKEEPER ERAS  —  1924–2026", 48, 84);

  g.fillStyle = "#E6CFA6";
  g.font = "600 22px system-ui, -apple-system, sans-serif";
  g.textAlign = "right";
  g.fillText("BILL RENO / EVERYBODY SOCCER WORKBOOK  ·  UPDATED THROUGH DEC. 2026", W - 48, 82);

  return makeCanvasTexture(c);
}

/** South wall large architectural panel: USMNT or USWNT Rolling 12-Month Cap Share & Era Cards. */
function createErasWallTexture(program: ErasProgram): THREE.CanvasTexture {
  const W = 2048;
  const H = 1170;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  const isMen = program === "usmnt";
  const series = isMen ? USMNT_ROLLING_SERIES : USWNT_ROLLING_SERIES;
  const keys = isMen ? USMNT_CHART_KEYS : USWNT_CHART_KEYS;
  const eras = isMen ? USMNT_ERAS : USWNT_ERAS;

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.fillRect(0, 0, W, H);

  // Outer museum ochre border
  g.strokeStyle = ROOM3_PALETTE.museumOchre;
  g.lineWidth = 4;
  g.strokeRect(20, 20, W - 40, H - 40);

  // Top header band
  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(20, 20, W - 40, 80);
  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.fillRect(20, 100, W - 40, 4);

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "700 32px Georgia, serif";
  g.textAlign = "left";
  g.fillText(
    isMen ? "USMNT GOALKEEPER ERAS  (1924–2026)" : "USWNT GOALKEEPING ERAS  (1985–2026)",
    50,
    72,
  );

  g.fillStyle = "#E6CFA6";
  g.font = "600 20px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "right";
  g.fillText(
    isMen ? "6 ERAS · ROLLING 12-MONTH CAP SHARE · CLICK TO EXPLORE" : "5 ERAS · 29 GKs IN 42 YRS · CLICK TO EXPLORE",
    W - 50,
    69,
  );

  // Chart subtitle
  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.font = "700 18px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "left";
  g.fillText(
    isMen
      ? "ROLLING 12-MONTH CAP SHARE (1972–2026)  —  WORKBOOK DATA 1972–NOV. 2016 + VERIFIED 2017–2026 EXTENSION"
      : "ROLLING 12-MONTH CAP SHARE (1986–2026)  —  WORKBOOK DATA 1986–APR. 2017 + VERIFIED 2017–2026 EXTENSION",
    50,
    136,
  );

  // Stacked area chart bounds
  const cx0 = 112;
  const cx1 = W - 56;
  const cy0 = 154;
  const cy1 = 446;
  const cw = cx1 - cx0;
  const ch = cy1 - cy0;

  // Chart background
  g.fillStyle = "#F8F3E8";
  g.fillRect(cx0, cy0, cw, ch);
  g.strokeStyle = "rgba(90, 62, 43, 0.25)";
  g.lineWidth = 1.5;
  g.strokeRect(cx0, cy0, cw, ch);

  const minY = series[0].y;
  const maxY = series[series.length - 1].y;
  const xForYear = (yr: number) => cx0 + ((yr - minY) / (maxY - minY)) * cw;

  // Precompute cumulative stacked curves per point
  const nPts = series.length;
  const cumLower: number[][] = [];
  const cumUpper: number[][] = [];
  const prevTop = new Array(nPts).fill(0);

  for (let ki = 0; ki < keys.length; ki++) {
    const k = keys[ki].key;
    const low: number[] = [];
    const high: number[] = [];
    for (let pi = 0; pi < nPts; pi++) {
      const val = series[pi].s[k] ?? 0;
      const b = prevTop[pi];
      const t = Math.min(1, b + val);
      low.push(b);
      high.push(t);
      prevTop[pi] = t;
    }
    cumLower.push(low);
    cumUpper.push(high);
  }

  // Draw stacked areas
  for (let ki = 0; ki < keys.length; ki++) {
    const low = cumLower[ki];
    const high = cumUpper[ki];
    let hasAny = false;
    for (let pi = 0; pi < nPts; pi++) {
      if (high[pi] - low[pi] > 0.002) { hasAny = true; break; }
    }
    if (!hasAny) continue;

    g.fillStyle = keys[ki].color;
    g.beginPath();
    for (let pi = 0; pi < nPts; pi++) {
      const x = xForYear(series[pi].y);
      const y = cy1 - high[pi] * ch;
      if (pi === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    for (let pi = nPts - 1; pi >= 0; pi--) {
      const x = xForYear(series[pi].y);
      const y = cy1 - low[pi] * ch;
      g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  }

  // Horizontal percentage gridlines & labels
  g.font = "600 17px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "right";
  for (const pct of [0, 25, 50, 75, 100]) {
    const y = cy1 - (pct / 100) * ch;
    g.strokeStyle = pct === 0 || pct === 100 ? "rgba(46, 42, 39, 0.35)" : "rgba(46, 42, 39, 0.16)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx0, y);
    g.lineTo(cx1, y);
    g.stroke();

    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.fillText(pct + "%", cx0 - 12, y + 6);
  }

  // Workbook cutoff dashed line
  const cutoffYear = isMen ? 2016.85 : 2017.25;
  const cutoffX = xForYear(cutoffYear);
  g.save();
  g.setLineDash([7, 5]);
  g.strokeStyle = ROOM3_PALETTE.blackBronze;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(cutoffX, cy0);
  g.lineTo(cutoffX, cy1);
  g.stroke();
  g.restore();

  // Small pill labeling 2017–2026 verified update zone
  const badgeW = 216;
  const badgeX = Math.min(cx1 - badgeW - 8, cutoffX + 8);
  g.fillStyle = "rgba(46, 42, 39, 0.88)";
  g.fillRect(badgeX, cy0 + 8, badgeW, 28);
  g.fillStyle = "#F2EADA";
  g.font = "700 14px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "center";
  g.fillText("2017–2026 VERIFIED UPDATE", badgeX + badgeW / 2, cy0 + 27);

  // X-axis year ticks
  const ticks = isMen
    ? [1972, 1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2026]
    : [1986, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2026];
  g.font = "600 17px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "center";
  for (const yr of ticks) {
    const x = xForYear(Math.min(maxY, Math.max(minY, yr)));
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.fillRect(x - 1, cy1, 2, 8);
    g.fillText(String(yr), x, cy1 + 27);
  }

  // Compact horizontal color legend
  const legY = 496;
  let lx = 50;
  g.font = "600 16px system-ui, -apple-system, sans-serif";
  g.textAlign = "left";
  for (const item of keys) {
    const tw = g.measureText(item.label).width;
    if (lx + 24 + tw + 18 > W - 50) break;
    g.fillStyle = item.color;
    g.fillRect(lx, legY - 13, 16, 16);
    g.strokeStyle = "rgba(46,42,39,0.35)";
    g.lineWidth = 1;
    g.strokeRect(lx, legY - 13, 16, 16);
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.fillText(item.label, lx + 22, legY + 1);
    lx += 22 + tw + 20;
  }

  // Divider line above era cards
  g.fillStyle = "rgba(90, 62, 43, 0.25)";
  g.fillRect(48, 520, W - 96, 2);

  // Era cards grid (6 cards = 3x2 for USMNT; 5 cards = 3 on row 1 + 2 wider on row 2 for USWNT)
  const gridX = 48;
  const gridW = W - 96;
  const row1Y = 538;
  const cardH = 262;
  const gapX = 18;
  const gapY = 18;

  const drawEraCard = (
    era: (typeof eras)[number],
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    g.fillStyle = era.updated2026 ? "#E6D9C2" : "#EAE0CD";
    g.fillRect(x, y, w, h);
    g.fillStyle = era.updated2026 ? "#9E4F38" : ROOM3_PALETTE.museumOchre;
    g.fillRect(x, y, w, 6);
    g.strokeStyle = "rgba(90, 62, 43, 0.22)";
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);

    // Span + optional 2026 badge
    g.fillStyle = era.updated2026 ? "#8C3D28" : ROOM3_PALETTE.smokedWalnut;
    g.font = "700 18px ui-monospace, SFMono-Regular, monospace";
    g.textAlign = "left";
    g.fillText(era.shortSpan.toUpperCase(), x + 18, y + 34);

    if (era.updated2026) {
      g.fillStyle = "#9E4F38";
      g.fillRect(x + w - 154, y + 15, 136, 24);
      g.fillStyle = "#F2EADA";
      g.font = "700 13px ui-monospace, SFMono-Regular, monospace";
      g.textAlign = "center";
      g.fillText("UPDATED 2026", x + w - 86, y + 32);
    }

    // Era title
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.font = "700 24px Georgia, serif";
    g.textAlign = "left";
    g.fillText(era.title, x + 18, y + 66, w - 36);

    // Peak note
    g.fillStyle = ROOM3_PALETTE.smokedWalnut;
    g.font = "600 16px system-ui, -apple-system, sans-serif";
    g.fillText(era.peakNote, x + 18, y + 92, w - 36);

    // Separator
    g.fillStyle = "rgba(90, 62, 43, 0.2)";
    g.fillRect(x + 18, y + 104, w - 36, 1.5);

    // Keepers summary line
    const keeperStr = era.keepers
      .slice(0, 5)
      .map((k) => (k.caps !== undefined ? k.name + " (" + k.caps + ")" : k.name))
      .join(" · ");
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.font = "700 16px system-ui, -apple-system, sans-serif";
    const afterKeepersY = wrapText(g, keeperStr, x + 18, y + 128, w - 36, 22, 2);

    // Concise milestones / note
    const msStr = era.milestones.join("  ·  ");
    g.fillStyle = "#4A3A2E";
    g.font = "400 16px Georgia, serif";
    wrapText(g, msStr, x + 18, Math.max(afterKeepersY + 10, y + 184), w - 36, 22, 3);
  };

  if (isMen) {
    const cw3 = (gridW - gapX * 2) / 3;
    eras.forEach((era, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      drawEraCard(era, gridX + col * (cw3 + gapX), row1Y + row * (cardH + gapY), cw3, cardH);
    });
  } else {
    const cw3 = (gridW - gapX * 2) / 3;
    const cw2 = (gridW - gapX) / 2;
    for (let i = 0; i < 3; i++) {
      drawEraCard(eras[i], gridX + i * (cw3 + gapX), row1Y, cw3, cardH);
    }
    for (let i = 3; i < 5; i++) {
      drawEraCard(eras[i], gridX + (i - 3) * (cw2 + gapX), row1Y + cardH + gapY, cw2, cardH);
    }
  }

  // Footer attribution bar
  g.fillStyle = "#EAE0CD";
  g.fillRect(24, H - 64, W - 48, 40);
  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.font = "600 16px system-ui, -apple-system, sans-serif";
  g.textAlign = "left";
  g.fillText(
    isMen
      ? "Source: Bill Reno / Everybody Soccer Workbook (Jan. 1924–Nov. 2016, 819 GK apps) + Verified U.S. Soccer Stats through Dec. 2026"
      : "Source: Bill Reno / Everybody Soccer Workbook (Jul. 1985–Apr. 2017, 701 GK apps) + Verified U.S. Soccer Stats through Dec. 7, 2026",
    48,
    H - 38,
  );

  return makeCanvasTexture(c);
}

function createEntryPlaqueTexture(kind: "guide" | "provenance"): THREE.CanvasTexture {
  const W = 768;
  const H = 680;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM3_PALETTE.museumOchre;
  g.lineWidth = 4;
  g.strokeRect(18, 18, W - 36, H - 36);

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(18, 18, W - 36, 78);
  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 26px Georgia, serif";
  g.textAlign = "left";

  if (kind === "guide") {
    g.fillText("ARCHIVE ROOM 3  ·  READING GUIDE", 44, 67);
    let y = 144;
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.font = "700 32px Georgia, serif";
    g.fillText("The Top 100 & Top 15 / Year", 44, y);
    y += 46;
    g.font = "400 22px Georgia, serif";
    y = wrapText(
      g,
      "Step into the combined ranking reading room. Every wall and the offset walnut lectern open directly into the searchable archive reader:",
      44,
      y,
      W - 88,
      32,
    );
    y += 22;
    const bullets = [
      "NORTH WALL — Click any of the 8 chapter panels to filter the Top 100 to that theme.",
      "EAST WALL — Click the dual-timeline slider to scrub Men (1920–2026) and Women (1980–2026) annual Top 15 lists.",
      "SOUTH WALL — Explore USMNT (1924–2026) and USWNT (1985–2026) Goalkeeper Eras rolling 12-month cap shares.",
      "WALNUT LECTERN — Open the combined reader, search across all archives, and jump between rankings and eras.",
    ];
    for (const b of bullets) {
      g.fillStyle = ROOM3_PALETTE.museumOchre;
      g.fillRect(44, y - 16, 10, 10);
      g.fillStyle = ROOM3_PALETTE.blackBronze;
      y = wrapText(g, b, 68, y, W - 112, 30);
      y += 18;
    }
  } else {
    g.fillText("ARCHIVAL NOTES & DATA PROVENANCE", 44, 67);
    let y = 144;
    g.fillStyle = ROOM3_PALETTE.blackBronze;
    g.font = "400 21px Georgia, serif";
    y = wrapText(
      g,
      "Dataset version: " + TOP100_SUMMARY.version + ". All counts, rankings, and biographies are loaded verbatim with provisional markers preserved:",
      44,
      y,
      W - 88,
      30,
    );
    y += 22;
    const notes = [
      "• Cleared 15/15 years: " + TOP15_SUMMARY.men.clearedYears + " of " + TOP15_SUMMARY.men.years + " Men's years and " + TOP15_SUMMARY.women.clearedYears + " of " + TOP15_SUMMARY.women.years + " Women's years. Unchecked rows remain marked provisional.",
      "• Chapter titles marked provisional in source data (Theme 2 & Theme 3 working title) display their provisional badge.",
      ...TOP100_GLOBAL_FLAGS.slice(0, 3).map((f) => "• " + (f.name ? f.name + ": " : "") + f.note),
    ];
    for (const n of notes) {
      if (y > H - 64) break;
      y = wrapText(g, n, 44, y, W - 88, 28, 3);
      y += 14;
    }
  }

  return makeCanvasTexture(c);
}

/** Ivory folio sheet resting on the sloped reading lectern. */
function createLecternFolioTexture(): THREE.CanvasTexture {
  const W = 768;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM3_PALETTE.museumOchre;
  g.lineWidth = 4;
  g.strokeRect(18, 18, W - 36, H - 36);

  g.strokeStyle = "rgba(90, 62, 43, 0.25)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(W / 2, 24);
  g.lineTo(W / 2, H - 24);
  g.stroke();

  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.font = "700 18px ui-monospace, SFMono-Regular, monospace";
  g.textAlign = "left";
  g.fillText("ARCHIVE INDEX · I", 44, 68);
  g.fillStyle = ROOM3_PALETTE.blackBronze;
  g.font = "700 32px Georgia, serif";
  g.fillText("The Top 100", 44, 114);
  g.font = "400 20px Georgia, serif";
  wrapText(
    g,
    TOP100_SUMMARY.themes + " thematic chapters · " + TOP100_SUMMARY.hofCount + " HOF · " + TOP100_SUMMARY.crossTagTotal + " cross-tags. Search by keeper, era, or chapter.",
    44,
    158,
    W / 2 - 76,
    29,
  );

  g.fillStyle = ROOM3_PALETTE.museumOchre;
  g.font = "700 18px ui-monospace, SFMono-Regular, monospace";
  g.fillText("ARCHIVE INDEX · II", W / 2 + 28, 68);
  g.fillStyle = ROOM3_PALETTE.blackBronze;
  g.font = "700 32px Georgia, serif";
  g.fillText("Top 15 / Year", W / 2 + 28, 114);
  g.font = "400 20px Georgia, serif";
  wrapText(
    g,
    "Men " + TOP15_SUMMARY.men.minYear + "–" + TOP15_SUMMARY.men.maxYear + " (" + TOP15_SUMMARY.men.years + " yrs) & Women " + TOP15_SUMMARY.women.minYear + "–" + TOP15_SUMMARY.women.maxYear + " (" + TOP15_SUMMARY.women.years + " yrs).",
    W / 2 + 28,
    158,
    W / 2 - 76,
    29,
  );

  g.fillStyle = ROOM3_PALETTE.smokedWalnut;
  g.fillRect(44, H - 96, W - 88, 52);
  g.fillStyle = ROOM3_PALETTE.ivoryPaper;
  g.font = "600 22px system-ui, -apple-system, sans-serif";
  g.textAlign = "center";
  g.fillText("CLICK LECTERN TO OPEN COMBINED READER", W / 2, H - 62);

  return makeCanvasTexture(c);
}

function addFlushWallFixture(
  parent: THREE.Group,
  spec: Room3WallFixtureSpec,
  texture: THREE.CanvasTexture,
  frameMat: THREE.Material,
  trimMat: THREE.Material,
  pickables: THREE.Object3D[],
): THREE.Mesh {
  const spanW = spec.spanMax - spec.spanMin;
  const spanMid = (spec.spanMin + spec.spanMax) / 2;
  const h = spec.yMax - spec.yMin;
  const yMid = (spec.yMin + spec.yMax) / 2;
  const d = spec.depthM;

  let boxW: number;
  let boxD: number;
  let cu: number;
  let cv: number;
  let faceRotY: number;
  let faceU: number;
  let faceV: number;

  if (spec.wall === "east") {
    boxW = d;
    boxD = spanW;
    cu = spec.wallFaceCoord - d / 2;
    cv = spanMid;
    faceRotY = Math.PI / 2;
    faceU = spec.wallFaceCoord - d - 0.002;
    faceV = spanMid;
  } else if (spec.wall === "west") {
    boxW = d;
    boxD = spanW;
    cu = spec.wallFaceCoord + d / 2;
    cv = spanMid;
    faceRotY = -Math.PI / 2;
    faceU = spec.wallFaceCoord + d + 0.002;
    faceV = spanMid;
  } else if (spec.wall === "north") {
    boxW = spanW;
    boxD = d;
    cu = spanMid;
    cv = spec.wallFaceCoord - d / 2;
    faceRotY = Math.PI;
    faceU = spanMid;
    faceV = spec.wallFaceCoord - d - 0.002;
  } else {
    boxW = spanW;
    boxD = d;
    cu = spanMid;
    cv = spec.wallFaceCoord + d / 2;
    faceRotY = 0;
    faceU = spanMid;
    faceV = spec.wallFaceCoord + d + 0.002;
  }

  const frame = new THREE.Mesh(new THREE.BoxGeometry(boxW, h, boxD), frameMat);
  frame.position.set(-cu, yMid, cv);
  frame.name = spec.id + "-frame";
  frame.userData.exhibit = "archiveRoom3";
  frame.userData.room3Target = spec.target;
  if (spec.themeId !== undefined) frame.userData.room3ThemeId = spec.themeId;
  parent.add(frame);

  const stripH = 0.012;
  for (const sy of [spec.yMin + stripH / 2, spec.yMax - stripH / 2]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(
        spec.wall === "east" || spec.wall === "west" ? d + 0.004 : spanW + 0.006,
        stripH,
        spec.wall === "east" || spec.wall === "west" ? spanW + 0.006 : d + 0.004,
      ),
      trimMat,
    );
    strip.position.set(-cu, sy, cv);
    parent.add(strip);
  }

  const inset = 0.025;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(0.1, spanW - inset * 2), Math.max(0.1, h - inset * 2)),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  face.position.set(-faceU, yMid, faceV);
  face.rotation.y = faceRotY;
  face.name = spec.id + "-face";
  face.userData.exhibit = "archiveRoom3";
  face.userData.room3Target = spec.target;
  if (spec.themeId !== undefined) face.userData.room3ThemeId = spec.themeId;
  parent.add(face);

  pickables.push(frame, face);
  return face;
}

export function buildArchiveRoom3(ctx: Room3BuildContext): Room3BuildResult {
  const roomGroup = new THREE.Group();
  roomGroup.name = "archive-room-3-top100-top15";

  const pickables: THREE.Object3D[] = [];
  const spots: Room3InteractiveSpot[] = [];

  const walnutMat = new THREE.MeshBasicMaterial({ color: ROOM3_PALETTE.smokedWalnutHex });
  const ochreMat = new THREE.MeshBasicMaterial({ color: ROOM3_PALETTE.museumOchreHex });
  const bronzeMat = new THREE.MeshBasicMaterial({ color: ROOM3_PALETTE.blackBronzeHex });
  const stoneMat = new THREE.MeshBasicMaterial({ color: ROOM3_PALETTE.stoneBorderHex });
  const coveWashMat = new THREE.MeshBasicMaterial({ color: ROOM3_PALETTE.coveWashHex });
  const coveGlowMat = new THREE.MeshBasicMaterial({ color: 0xf7e3be });

  // 1. FLOOR — Warm Oak Herringbone Inset inside Stone Border (strictly in bounds)
  {
    const B = ROOM3_BOUNDS;
    const F = ROOM3_FLOOR_INSET;
    const pad = B.baseboardDepth + 0.004;
    const su0 = B.uWest + pad;
    const su1 = B.uEast - pad;
    const sv0 = B.vSouth + pad;
    const sv1 = B.vNorth - pad;
    const stoneGeo = new THREE.PlaneGeometry(su1 - su0, sv1 - sv0);
    stoneGeo.rotateX(-Math.PI / 2);
    const stoneMesh = new THREE.Mesh(stoneGeo, stoneMat);
    stoneMesh.position.set(-(su0 + su1) / 2, F.yStone, (sv0 + sv1) / 2);
    stoneMesh.name = "r3-floor-stone-border";
    roomGroup.add(stoneMesh);

    const oakW = F.uMax - F.uMin;
    const oakD = F.vMax - F.vMin;
    const oakTex = createHerringboneTexture();
    oakTex.repeat.set(oakW / 1.45, oakD / 1.45);
    const oakGeo = new THREE.PlaneGeometry(oakW, oakD);
    oakGeo.rotateX(-Math.PI / 2);
    const oakMesh = new THREE.Mesh(oakGeo, new THREE.MeshBasicMaterial({ map: oakTex }));
    oakMesh.position.set(-(F.uMin + F.uMax) / 2, F.yOak, (F.vMin + F.vMax) / 2);
    oakMesh.name = "r3-floor-oak-herringbone";
    roomGroup.add(oakMesh);

    const iw = F.inlayWidthM;
    const addInlayStrip = (u0: number, u1: number, v0: number, v1: number, nm: string) => {
      const g = new THREE.PlaneGeometry(u1 - u0, v1 - v0);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, ochreMat);
      m.position.set(-(u0 + u1) / 2, F.yInlay, (v0 + v1) / 2);
      m.name = nm;
      roomGroup.add(m);
    };
    addInlayStrip(F.uMin - iw, F.uMax + iw, F.vMin - iw, F.vMin, "r3-floor-inlay-south");
    addInlayStrip(F.uMin - iw, F.uMax + iw, F.vMax, F.vMax + iw, "r3-floor-inlay-north");
    addInlayStrip(F.uMin - iw, F.uMin, F.vMin, F.vMax, "r3-floor-inlay-west");
    addInlayStrip(F.uMax, F.uMax + iw, F.vMin, F.vMax, "r3-floor-inlay-east");

    const thGeo = new THREE.PlaneGeometry(F.thresholdU1 - F.thresholdU0, F.thresholdV1 - F.thresholdV0);
    thGeo.rotateX(-Math.PI / 2);
    const thMesh = new THREE.Mesh(thGeo, bronzeMat);
    thMesh.position.set(-(F.thresholdU0 + F.thresholdU1) / 2, F.thresholdY, (F.thresholdV0 + F.thresholdV1) / 2);
    thMesh.name = "r3-doorway-threshold";
    roomGroup.add(thMesh);
  }

  // 2. CEILING — Smoked Walnut Acoustic Baffles + Warm Cove Lighting Wash
  {
    const B = ROOM3_BOUNDS;
    const BF = ROOM3_BAFFLES;
    const cPad = B.crownDepth + 0.04;
    const cu0 = B.uWest + cPad;
    const cu1 = B.uEast - cPad;
    const cv0 = B.vSouth + cPad;
    const cv1 = B.vNorth - cPad;
    const coveGeo = new THREE.PlaneGeometry(cu1 - cu0, cv1 - cv0);
    coveGeo.rotateX(Math.PI / 2);
    const coveMesh = new THREE.Mesh(coveGeo, coveWashMat);
    coveMesh.position.set(-(cu0 + cu1) / 2, BF.coveWashY, (cv0 + cv1) / 2);
    coveMesh.name = "r3-ceiling-cove-wash";
    roomGroup.add(coveMesh);

    const bLen = BF.uMax - BF.uMin;
    const bU = (BF.uMin + BF.uMax) / 2;
    const bH = BF.yTop - BF.yBot;
    const bY = (BF.yBot + BF.yTop) / 2;
    for (let i = 0; i < BF.count; i++) {
      const t = BF.count > 1 ? i / (BF.count - 1) : 0.5;
      const bv = BF.vFirst + t * (BF.vLast - BF.vFirst);
      const slat = new THREE.Mesh(new THREE.BoxGeometry(bLen, bH, BF.thicknessV), walnutMat);
      slat.position.set(-bU, bY, bv);
      slat.name = "r3-ceiling-baffle-" + i;
      roomGroup.add(slat);

      const edge = new THREE.Mesh(new THREE.BoxGeometry(bLen, 0.012, BF.thicknessV + 0.004), ochreMat);
      edge.position.set(-bU, BF.yBot + 0.006, bv);
      roomGroup.add(edge);
    }

    const stripOff = 0.28;
    const addCoveStrip = (u0: number, u1: number, v0: number, v1: number, nm: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, 0.025, v1 - v0), coveGlowMat);
      m.position.set(-(u0 + u1) / 2, BF.coveStripY, (v0 + v1) / 2);
      m.name = nm;
      roomGroup.add(m);
    };
    addCoveStrip(B.uEast - stripOff - 0.04, B.uEast - stripOff, BF.vFirst, BF.vLast, "r3-cove-light-east");
    addCoveStrip(BF.uMin, BF.uMax, B.vNorth - stripOff - 0.04, B.vNorth - stripOff, "r3-cove-light-north");
    addCoveStrip(BF.uMin, BF.uMax, B.vSouth + stripOff, B.vSouth + stripOff + 0.04, "r3-cove-light-south");
  }

  // 3. EAST (BACK) WALL — Top 15 / Year Dual-Timeline Slider (0.000 m flush)
  {
    const tl = ROOM3_TIMELINE_WALL;
    addFlushWallFixture(roomGroup, tl, createTimelineWallTexture(), walnutMat, ochreMat, pickables);

    const sliderFrontU = tl.wallFaceCoord - tl.depthM - 0.022;
    const addSliderCursor = (vPos: number, yPos: number, nm: string) => {
      const cur = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.28), ochreMat);
      cur.position.set(-sliderFrontU, yPos, vPos);
      cur.name = nm;
      cur.userData.exhibit = "archiveRoom3";
      cur.userData.room3Target = "top15";
      roomGroup.add(cur);
      pickables.push(cur);
    };
    addSliderCursor(-27.85, 2.56, "r3-timeline-cursor-men");
    addSliderCursor(-29.15, 1.72, "r3-timeline-cursor-women");

    const tlWorld = ctx.toWorld(tl.wallFaceCoord - 1.2, (tl.spanMin + tl.spanMax) / 2);
    spots.push({
      id: tl.id,
      label: "Browse Top 15 / Year Dual Timeline",
      target: "top15",
      x: tlWorld.x,
      z: tlWorld.z,
      y: 1.9,
      radius: 3.6,
    });
  }

  // 4. NORTH WALL — Top 100 Eight Chapters Wall (0.000 m flush)
  {
    addFlushWallFixture(
      roomGroup,
      ROOM3_CHAPTER_HEADER,
      createChapterHeaderTexture(),
      walnutMat,
      ochreMat,
      pickables,
    );

    for (const panel of ROOM3_CHAPTER_PANELS) {
      const theme = TOP100_THEMES.find((t) => t.id === panel.themeId);
      if (!theme) continue;
      addFlushWallFixture(
        roomGroup,
        panel,
        createChapterPanelTexture(theme),
        walnutMat,
        ochreMat,
        pickables,
      );
    }

    const chMidU = (ROOM3_CHAPTER_HEADER.spanMin + ROOM3_CHAPTER_HEADER.spanMax) / 2;
    const chWorld = ctx.toWorld(chMidU, ROOM3_BOUNDS.vNorth - 1.3);
    spots.push({
      id: "r3-top100-wall",
      label: "Explore Top 100 — Eight Chapters",
      target: "top100",
      x: chWorld.x,
      z: chWorld.z,
      y: 1.9,
      radius: 3.8,
    });
  }

  // 5. SOUTH WALL & WEST ENTRY PIERS — USMNT & USWNT Goalkeeper Eras (1924–2026) + Entry Plaques
  {
    addFlushWallFixture(
      roomGroup,
      ROOM3_ERAS_HEADER,
      createErasHeaderTexture(),
      walnutMat,
      ochreMat,
      pickables,
    );

    const [usmntSpec, uswntSpec] = ROOM3_SOUTH_PANELS;
    addFlushWallFixture(roomGroup, usmntSpec, createErasWallTexture("usmnt"), walnutMat, ochreMat, pickables);
    addFlushWallFixture(roomGroup, uswntSpec, createErasWallTexture("uswnt"), walnutMat, ochreMat, pickables);

    const usmntWorld = ctx.toWorld((usmntSpec.spanMin + usmntSpec.spanMax) / 2, ROOM3_BOUNDS.vSouth + 1.3);
    spots.push({
      id: usmntSpec.id,
      label: "Explore USMNT Goalkeeper Eras (1924–2026)",
      target: "eras-usmnt",
      x: usmntWorld.x,
      z: usmntWorld.z,
      y: 1.9,
      radius: 3.4,
    });

    const uswntWorld = ctx.toWorld((uswntSpec.spanMin + uswntSpec.spanMax) / 2, ROOM3_BOUNDS.vSouth + 1.3);
    spots.push({
      id: uswntSpec.id,
      label: "Explore USWNT Goalkeeping Eras (1985–2026)",
      target: "eras-uswnt",
      x: uswntWorld.x,
      z: uswntWorld.z,
      y: 1.9,
      radius: 3.4,
    });

    const [northPierSpec, southPierSpec] = ROOM3_ENTRY_PLAQUES;
    addFlushWallFixture(roomGroup, northPierSpec, createEntryPlaqueTexture("guide"), walnutMat, bronzeMat, pickables);
    addFlushWallFixture(roomGroup, southPierSpec, createEntryPlaqueTexture("provenance"), walnutMat, bronzeMat, pickables);
  }

  // 6. CENTERPIECE — Offset Sloped Smoked-Walnut Reading Lectern + OBB Collider
  {
    const L = ROOM3_LECTERN;
    const lecternGroup = new THREE.Group();
    lecternGroup.name = L.id;
    lecternGroup.position.set(-L.u, 0, L.v);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(L.depthU, 0.08, L.widthV), bronzeMat);
    plinth.position.y = 0.04;
    lecternGroup.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(L.depthU - 0.08, 0.92, L.widthV - 0.08), walnutMat);
    body.position.y = 0.54;
    body.userData.exhibit = "archiveRoom3";
    body.userData.room3Target = "lectern";
    lecternGroup.add(body);

    for (const sx of [-(L.depthU - 0.08) / 2 - 0.003, (L.depthU - 0.08) / 2 + 0.003]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.84, 0.04), ochreMat);
      band.position.set(sx, 0.54, 0);
      lecternGroup.add(band);
    }

    const deskGroup = new THREE.Group();
    deskGroup.position.set(0, 1.05, 0);
    deskGroup.rotation.z = -0.30;

    const deskSlab = new THREE.Mesh(new THREE.BoxGeometry(L.depthU + 0.04, 0.05, L.widthV + 0.04), walnutMat);
    deskSlab.userData.exhibit = "archiveRoom3";
    deskSlab.userData.room3Target = "lectern";
    deskGroup.add(deskSlab);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, L.widthV + 0.04), ochreMat);
    lip.position.set((L.depthU + 0.04) / 2 - 0.015, 0.04, 0);
    deskGroup.add(lip);

    const folio = new THREE.Mesh(
      new THREE.PlaneGeometry(L.widthV - 0.08, L.depthU - 0.08),
      new THREE.MeshBasicMaterial({ map: createLecternFolioTexture() }),
    );
    folio.rotation.x = -Math.PI / 2;
    folio.rotation.z = -Math.PI / 2;
    folio.position.set(0, 0.028, 0);
    folio.name = "r3-lectern-folio";
    folio.userData.exhibit = "archiveRoom3";
    folio.userData.room3Target = "lectern";
    deskGroup.add(folio);

    lecternGroup.add(deskGroup);
    roomGroup.add(lecternGroup);

    pickables.push(body, deskSlab, folio);
    ctx.addColliderUV(L.uMin, L.uMax, L.vMin, L.vMax);

    const lecWorld = ctx.toWorld(L.u, L.v);
    spots.push({
      id: L.id,
      label: "Open Combined Ranking Archive (Top 100 & Top 15/Year)",
      target: "lectern",
      x: lecWorld.x,
      z: lecWorld.z,
      y: 1.12,
      radius: 3.1,
    });
  }

  return { group: roomGroup, pickables, spots };
}
