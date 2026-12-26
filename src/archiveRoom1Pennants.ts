/**
 * Archive Room 1 heritage pennants (mockup): the most successful U.S. Open Cup clubs and
 * NCAA Division I soccer programs, drawn as felt crest banners on a high-resolution canvas.
 *
 * Title counts verified Dec 25 2026:
 *  - U.S. Open Cup: Wikipedia "List of U.S. Open Cup finals", titles by team + finals list
 *    (through the 2026 final, won by St. Louis City SC).
 *  - NCAA men: Wikipedia "NCAA Division I men's soccer tournament", list of champions through 2026
 *    (Oregon State). Vacated titles (San Francisco 1978, Howard 1971) are not counted.
 *  - NCAA women: Wikipedia "NCAA Division I women's soccer tournament", championships by school
 *    through 2026 (Duke).
 * Colours: club kit/crest colours from each club's Wikipedia infobox or colours section; school
 * colours from published brand hex codes (UNC brand guide; campusinsiders college colours table).
 *
 * Crests are original heraldic interpretations drawn on canvas (shield, motif, colours), not
 * reproductions of trademarked logos, so every pennant stays crisp and stylistically cohesive.
 */

export type PennantMotif =
  | "letter-b"
  | "star-of-david"
  | "flame"
  | "waves"
  | "stripes-sc"
  | "hoops"
  | "greek-cross"
  | "trident"
  | "eagle-bars"
  | "cyprus"
  | "galaxy"
  | "star-orbit"
  | "lone-star"
  | "columns"
  | "kutis"
  | "interlock"
  | "billiken"
  | "iu"
  | "sabres"
  | "spear"
  | "ucla"
  | "terrapin"
  | "paw"
  | "don"
  | "cardinal-s"
  | "nd"
  | "bronco"
  | "usc";

export interface Room1PennantDesign {
  group: "usoc" | "ncaa";
  /** Lines of the club / school name, top to bottom. */
  name: string[];
  /** Small line under the name (nickname or men's / women's program). */
  sub: string;
  titles: number;
  comp: string;
  felt: string;
  feltDark: string;
  trim: string;
  ink: string;
  shield: string;
  shieldInk: string;
  accent: string;
  motif: PennantMotif;
}

const USOC = "U.S. OPEN CUP";

export const ROOM1_USOC_PENNANTS: readonly Room1PennantDesign[] = [
  { group: "usoc", name: ["BETHLEHEM", "STEEL FC"], sub: "THE STEELMEN", titles: 5, comp: USOC, felt: "#0d1b4c", feltDark: "#081133", trim: "#e9e3d2", ink: "#f4efe2", shield: "#f4efe2", shieldInk: "#0d1b4c", accent: "#b5975c", motif: "letter-b" },
  { group: "usoc", name: ["MACCABEE", "LOS ANGELES"], sub: "THE MACCABEES", titles: 5, comp: USOC, felt: "#f0eadb", feltDark: "#ddd4c0", trim: "#1f5fbf", ink: "#163f86", shield: "#1f5fbf", shieldInk: "#f4efe2", accent: "#8fc1f2", motif: "star-of-david" },
  { group: "usoc", name: ["CHICAGO", "FIRE FC"], sub: "THE FIRE", titles: 4, comp: USOC, felt: "#b3122b", feltDark: "#8a0c20", trim: "#f1e6cf", ink: "#f8f1e2", shield: "#101f3f", shieldInk: "#f8f1e2", accent: "#c8a24a", motif: "flame" },
  { group: "usoc", name: ["SEATTLE", "SOUNDERS FC"], sub: "THE RAVE GREEN", titles: 4, comp: USOC, felt: "#5e8a1c", feltDark: "#476a14", trim: "#dbe7f2", ink: "#f6f8ee", shield: "#1f2f4a", shieldInk: "#8cc63f", accent: "#8cc63f", motif: "waves" },
  { group: "usoc", name: ["SPORTING", "KANSAS CITY"], sub: "SPORTING BLUE", titles: 4, comp: USOC, felt: "#14294a", feltDark: "#0d1c34", trim: "#a9c6e8", ink: "#f2f5f8", shield: "#7fa9d8", shieldInk: "#14294a", accent: "#a9c6e8", motif: "stripes-sc" },
  { group: "usoc", name: ["FALL RIVER", "MARKSMEN"], sub: "FALL RIVER F.C.", titles: 4, comp: USOC, felt: "#b8202a", feltDark: "#8c161e", trim: "#f4efe2", ink: "#fbf6ea", shield: "#f4efe2", shieldInk: "#b8202a", accent: "#f4efe2", motif: "hoops" },
  { group: "usoc", name: ["GREEK", "AMERICAN AA"], sub: "NEW YORK · ATLAS", titles: 4, comp: USOC, felt: "#1236a0", feltDark: "#0c2674", trim: "#f4efe2", ink: "#f8f5ec", shield: "#f4efe2", shieldInk: "#1236a0", accent: "#1236a0", motif: "greek-cross" },
  { group: "usoc", name: ["PHILADELPHIA", "UKRAINIAN", "NATIONALS"], sub: "THE TRIDENTS", titles: 4, comp: USOC, felt: "#1d4f9c", feltDark: "#143a76", trim: "#f5cf3d", ink: "#fdf6dc", shield: "#f5cf3d", shieldInk: "#1d4f9c", accent: "#f5cf3d", motif: "trident" },
  { group: "usoc", name: ["D.C. UNITED"], sub: "BLACK-AND-RED", titles: 3, comp: USOC, felt: "#17171a", feltDark: "#0c0c0e", trim: "#d7263d", ink: "#f6f1e6", shield: "#d7263d", shieldInk: "#17171a", accent: "#f6f1e6", motif: "eagle-bars" },
  { group: "usoc", name: ["NEW YORK", "PANCYPRIAN-", "FREEDOMS"], sub: "ASTORIA, QUEENS", titles: 3, comp: USOC, felt: "#1f4f9a", feltDark: "#163a74", trim: "#f4efe2", ink: "#f8f5ec", shield: "#f4efe2", shieldInk: "#1f4f9a", accent: "#d8a93a", motif: "cyprus" },
  { group: "usoc", name: ["LA GALAXY"], sub: "NAVY · GOLD · WHITE", titles: 2, comp: USOC, felt: "#16264d", feltDark: "#0e1a36", trim: "#d4b25a", ink: "#f6efd9", shield: "#f6efd9", shieldInk: "#16264d", accent: "#d4b25a", motif: "galaxy" },
  { group: "usoc", name: ["HOUSTON", "DYNAMO FC"], sub: "WILDCATTER ORANGE", titles: 2, comp: USOC, felt: "#e8721c", feltDark: "#bf5810", trim: "#1a2238", ink: "#141b2f", shield: "#141b2f", shieldInk: "#f28c28", accent: "#f4f1ea", motif: "star-orbit" },
  { group: "usoc", name: ["FC DALLAS"], sub: "TOROS", titles: 2, comp: USOC, felt: "#c4123a", feltDark: "#99102d", trim: "#d9dde3", ink: "#fbf6ea", shield: "#1b3f8b", shieldInk: "#fbf6ea", accent: "#d9dde3", motif: "lone-star" },
  { group: "usoc", name: ["BROOKLYN", "ITALIANS"], sub: "BROOKLYN, NEW YORK", titles: 2, comp: USOC, felt: "#0d1b4c", feltDark: "#081133", trim: "#f4efe2", ink: "#f8f5ec", shield: "#f4efe2", shieldInk: "#0d1b4c", accent: "#c8a24a", motif: "columns" },
  { group: "usoc", name: ["ST. LOUIS", "KUTIS SC"], sub: "KUTIS FUNERAL HOME", titles: 2, comp: USOC, felt: "#c4202a", feltDark: "#981820", trim: "#f4efe2", ink: "#fbf6ea", shield: "#141414", shieldInk: "#fbf6ea", accent: "#c4202a", motif: "kutis" },
];

export const ROOM1_NCAA_PENNANTS: readonly Room1PennantDesign[] = [
  { group: "ncaa", name: ["NORTH", "CAROLINA"], sub: "WOMEN'S SOCCER", titles: 22, comp: "NCAA TITLES", felt: "#4b9cd3", feltDark: "#3a84b8", trim: "#13294b", ink: "#13294b", shield: "#13294b", shieldInk: "#4b9cd3", accent: "#ffffff", motif: "interlock" },
  { group: "ncaa", name: ["SAINT LOUIS"], sub: "MEN'S SOCCER", titles: 10, comp: "NCAA TITLES", felt: "#003da5", feltDark: "#002d7a", trim: "#f4efe2", ink: "#f8f5ec", shield: "#f4efe2", shieldInk: "#003da5", accent: "#f4efe2", motif: "billiken" },
  { group: "ncaa", name: ["INDIANA"], sub: "MEN'S SOCCER", titles: 8, comp: "NCAA TITLES", felt: "#990000", feltDark: "#750000", trim: "#edebeb", ink: "#f4f0e6", shield: "#edebeb", shieldInk: "#990000", accent: "#edebeb", motif: "iu" },
  { group: "ncaa", name: ["VIRGINIA"], sub: "MEN'S SOCCER", titles: 7, comp: "NCAA TITLES", felt: "#232d4b", feltDark: "#182036", trim: "#f84c1e", ink: "#f8f1e2", shield: "#f84c1e", shieldInk: "#232d4b", accent: "#f84c1e", motif: "sabres" },
  { group: "ncaa", name: ["FLORIDA", "STATE"], sub: "WOMEN'S SOCCER", titles: 5, comp: "NCAA TITLES", felt: "#782f40", feltDark: "#5a2230", trim: "#ceb888", ink: "#f6ecd2", shield: "#ceb888", shieldInk: "#782f40", accent: "#ceb888", motif: "spear" },
  { group: "ncaa", name: ["UCLA"], sub: "MEN'S SOCCER", titles: 4, comp: "NCAA TITLES", felt: "#2774ae", feltDark: "#1d5a88", trim: "#f2a900", ink: "#fff6dc", shield: "#f2a900", shieldInk: "#2774ae", accent: "#f2a900", motif: "ucla" },
  { group: "ncaa", name: ["MARYLAND"], sub: "MEN'S SOCCER", titles: 4, comp: "NCAA TITLES", felt: "#e03a3e", feltDark: "#b82a2e", trim: "#ffd520", ink: "#fff8e0", shield: "#111111", shieldInk: "#ffd520", accent: "#ffd520", motif: "terrapin" },
  { group: "ncaa", name: ["CLEMSON"], sub: "MEN'S SOCCER", titles: 4, comp: "NCAA TITLES", felt: "#f56600", feltDark: "#cc5400", trim: "#522d80", ink: "#522d80", shield: "#522d80", shieldInk: "#f56600", accent: "#ffffff", motif: "paw" },
  { group: "ncaa", name: ["SAN", "FRANCISCO"], sub: "MEN'S SOCCER", titles: 4, comp: "NCAA TITLES", felt: "#00543c", feltDark: "#003d2b", trim: "#fdbb30", ink: "#fff3d0", shield: "#fdbb30", shieldInk: "#00543c", accent: "#fdbb30", motif: "don" },
  { group: "ncaa", name: ["STANFORD"], sub: "WOMEN'S SOCCER", titles: 3, comp: "NCAA TITLES", felt: "#8c1515", feltDark: "#6b0f0f", trim: "#f4efe2", ink: "#fbf6ea", shield: "#f4efe2", shieldInk: "#8c1515", accent: "#f4efe2", motif: "cardinal-s" },
  { group: "ncaa", name: ["NOTRE", "DAME"], sub: "WOMEN'S SOCCER", titles: 3, comp: "NCAA TITLES", felt: "#0c2340", feltDark: "#08182c", trim: "#c99700", ink: "#f8ecc4", shield: "#c99700", shieldInk: "#0c2340", accent: "#c99700", motif: "nd" },
  { group: "ncaa", name: ["STANFORD"], sub: "MEN'S SOCCER", titles: 3, comp: "NCAA TITLES", felt: "#8c1515", feltDark: "#6b0f0f", trim: "#f4efe2", ink: "#fbf6ea", shield: "#f4efe2", shieldInk: "#8c1515", accent: "#f4efe2", motif: "cardinal-s" },
  { group: "ncaa", name: ["UCLA"], sub: "WOMEN'S SOCCER", titles: 2, comp: "NCAA TITLES", felt: "#2774ae", feltDark: "#1d5a88", trim: "#f2a900", ink: "#fff6dc", shield: "#f2a900", shieldInk: "#2774ae", accent: "#f2a900", motif: "ucla" },
  { group: "ncaa", name: ["SANTA", "CLARA"], sub: "WOMEN'S SOCCER", titles: 2, comp: "NCAA TITLES", felt: "#862633", feltDark: "#661c26", trim: "#f4efe2", ink: "#fbf6ea", shield: "#f4efe2", shieldInk: "#862633", accent: "#f4efe2", motif: "bronco" },
  { group: "ncaa", name: ["USC"], sub: "WOMEN'S SOCCER", titles: 2, comp: "NCAA TITLES", felt: "#9d2235", feltDark: "#7a1a29", trim: "#ffc72c", ink: "#fff4cf", shield: "#ffc72c", shieldInk: "#9d2235", accent: "#ffc72c", motif: "usc" },
];

// ---------------------------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------------------------

const SANS = "Montserrat, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";

/** Pennant canvas: width maps across the pennant, height from the top edge down to the tip. */
export const PENNANT_TEX_W = 1024;
export const PENNANT_TEX_H = 1280;
/** Fraction of the pennant height where the straight sides end and the point begins (matches geometry). */
export const PENNANT_SHOULDER_FRAC = (4.12 - 3.42) / (4.12 - 3.02);

function shieldPath(g: CanvasRenderingContext2D, cx: number, top: number, w: number, h: number): void {
  g.beginPath();
  g.moveTo(cx - w / 2, top);
  g.lineTo(cx + w / 2, top);
  g.lineTo(cx + w / 2, top + h * 0.56);
  g.quadraticCurveTo(cx + w / 2, top + h * 0.9, cx, top + h);
  g.quadraticCurveTo(cx - w / 2, top + h * 0.9, cx - w / 2, top + h * 0.56);
  g.closePath();
}

function star(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, points = 5, rot = -Math.PI / 2): void {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 === 0 ? r : r * 0.42;
    const a = rot + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function trackedText(g: CanvasRenderingContext2D, s: string, cx: number, y: number, track: number): void {
  const widths = [...s].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + track * Math.max(0, s.length - 1);
  let x = cx - total / 2;
  const prev = g.textAlign;
  g.textAlign = "left";
  for (let i = 0; i < s.length; i++) {
    g.fillText(s[i], x, y);
    x += widths[i] + track;
  }
  g.textAlign = prev;
}

function fitFont(g: CanvasRenderingContext2D, s: string, weight: number, size: number, maxW: number, family = SANS, track = 0): number {
  let sz = size;
  for (;;) {
    g.font = weight + " " + sz + "px " + family;
    const w = g.measureText(s).width + track * Math.max(0, s.length - 1);
    if (w <= maxW || sz <= 18) return sz;
    sz -= 2;
  }
}

function drawMotif(g: CanvasRenderingContext2D, d: Room1PennantDesign, cx: number, cy: number, s: number): void {
  const ink = d.shieldInk;
  const acc = d.accent;
  g.save();
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineCap = "round";
  g.lineJoin = "round";
  const letter = (t: string, size: number, dx = 0, dy = 0, family = SERIF, weight = 700) => {
    g.font = weight + " " + size + "px " + family;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(t, cx + dx, cy + dy);
  };
  switch (d.motif) {
    case "letter-b": {
      letter("B", s * 1.25, 0, s * 0.04);
      break;
    }
    case "star-of-david": {
      g.lineWidth = s * 0.11;
      for (const flip of [1, -1]) {
        g.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 * flip + (i * 2 * Math.PI) / 3 * flip;
          const x = cx + Math.cos(a) * s * 0.78;
          const y = cy + Math.sin(a) * s * 0.78 * flip * flip;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.closePath();
        g.stroke();
      }
      break;
    }
    case "flame": {
      g.fillStyle = "#e03a2f";
      g.beginPath();
      g.moveTo(cx, cy - s * 0.9);
      g.bezierCurveTo(cx + s * 0.55, cy - s * 0.35, cx + s * 0.62, cy + s * 0.25, cx + s * 0.2, cy + s * 0.75);
      g.bezierCurveTo(cx + s * 0.1, cy + s * 0.4, cx - s * 0.05, cy + s * 0.35, cx - s * 0.1, cy + s * 0.1);
      g.bezierCurveTo(cx - s * 0.3, cy + s * 0.35, cx - s * 0.3, cy + s * 0.6, cx - s * 0.18, cy + s * 0.78);
      g.bezierCurveTo(cx - s * 0.7, cy + s * 0.35, cx - s * 0.55, cy - s * 0.25, cx, cy - s * 0.9);
      g.closePath();
      g.fill();
      g.fillStyle = acc;
      g.beginPath();
      g.moveTo(cx + s * 0.02, cy - s * 0.25);
      g.bezierCurveTo(cx + s * 0.3, cy + s * 0.1, cx + s * 0.25, cy + s * 0.55, cx, cy + s * 0.72);
      g.bezierCurveTo(cx - s * 0.25, cy + s * 0.55, cx - s * 0.22, cy + s * 0.15, cx + s * 0.02, cy - s * 0.25);
      g.fill();
      break;
    }
    case "waves": {
      g.lineWidth = s * 0.13;
      g.strokeStyle = ink;
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        const y = cy + k * s * 0.42;
        g.moveTo(cx - s * 0.75, y);
        g.bezierCurveTo(cx - s * 0.4, y - s * 0.28, cx - s * 0.1, y + s * 0.28, cx + s * 0.2, y);
        g.bezierCurveTo(cx + s * 0.45, y - s * 0.24, cx + s * 0.6, y + s * 0.2, cx + s * 0.78, y - s * 0.05);
        g.stroke();
      }
      break;
    }
    case "stripes-sc": {
      g.save();
      shieldPath(g, cx, cy - s * 1.05, s * 1.7, s * 2.05);
      g.clip();
      g.fillStyle = ink;
      for (let k = 0; k < 6; k++) g.fillRect(cx - s, cy - s * 0.95 + k * s * 0.32, s * 0.78, s * 0.16);
      g.restore();
      letter("SC", s * 0.78, s * 0.36, s * 0.05, SANS, 800);
      break;
    }
    case "hoops": {
      g.fillStyle = ink;
      for (let k = 0; k < 4; k++) g.fillRect(cx - s * 0.62, cy - s * 0.78 + k * s * 0.42, s * 1.24, s * 0.2);
      break;
    }
    case "greek-cross": {
      // Greek-flag canton: blue field with a white cross.
      g.fillStyle = ink;
      g.fillRect(cx - s * 0.72, cy - s * 0.72, s * 1.44, s * 1.44);
      g.fillStyle = d.shield;
      g.fillRect(cx - s * 0.13, cy - s * 0.72, s * 0.26, s * 1.44);
      g.fillRect(cx - s * 0.72, cy - s * 0.13, s * 1.44, s * 0.26);
      break;
    }
    case "trident": {
      g.lineWidth = s * 0.13;
      g.beginPath();
      g.moveTo(cx, cy - s * 0.55);
      g.lineTo(cx, cy + s * 0.85);
      g.stroke();
      g.beginPath();
      g.moveTo(cx - s * 0.55, cy - s * 0.35);
      g.lineTo(cx - s * 0.55, cy + s * 0.05);
      g.quadraticCurveTo(cx - s * 0.55, cy + s * 0.42, cx, cy + s * 0.42);
      g.quadraticCurveTo(cx + s * 0.55, cy + s * 0.42, cx + s * 0.55, cy + s * 0.05);
      g.lineTo(cx + s * 0.55, cy - s * 0.35);
      g.stroke();
      g.beginPath();
      g.moveTo(cx, cy - s * 0.95);
      g.lineTo(cx - s * 0.14, cy - s * 0.55);
      g.lineTo(cx + s * 0.14, cy - s * 0.55);
      g.closePath();
      g.fill();
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + sx * s * 0.55, cy - s * 0.72);
        g.lineTo(cx + sx * s * 0.55 - s * 0.12, cy - s * 0.35);
        g.lineTo(cx + sx * s * 0.55 + s * 0.12, cy - s * 0.35);
        g.closePath();
        g.fill();
      }
      g.fillRect(cx - s * 0.26, cy + s * 0.78, s * 0.52, s * 0.1);
      break;
    }
    case "eagle-bars": {
      // Three stars over three vertical bars.
      g.fillStyle = d.shield;
      for (const dx of [-0.46, 0, 0.46]) {
        star(g, cx + dx * s, cy - s * 0.55, s * 0.2);
        g.fill();
      }
      g.fillStyle = ink;
      for (const dx of [-0.42, 0, 0.42]) g.fillRect(cx + dx * s - s * 0.12, cy - s * 0.18, s * 0.24, s * 0.95);
      break;
    }
    case "cyprus": {
      g.fillStyle = acc;
      g.beginPath();
      g.moveTo(cx - s * 0.75, cy - s * 0.25);
      g.lineTo(cx - s * 0.2, cy - s * 0.4);
      g.lineTo(cx + s * 0.25, cy - s * 0.3);
      g.lineTo(cx + s * 0.55, cy - s * 0.5);
      g.lineTo(cx + s * 0.8, cy - s * 0.42);
      g.lineTo(cx + s * 0.5, cy - s * 0.1);
      g.lineTo(cx + s * 0.2, cy + s * 0.12);
      g.lineTo(cx - s * 0.15, cy + s * 0.1);
      g.lineTo(cx - s * 0.35, cy + s * 0.45);
      g.lineTo(cx - s * 0.5, cy + s * 0.05);
      g.closePath();
      g.fill();
      g.strokeStyle = "#3f7d3a";
      g.lineWidth = s * 0.07;
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + sx * s * 0.62, cy + s * 0.8);
        g.quadraticCurveTo(cx + sx * s * 0.85, cy + s * 0.35, cx + sx * s * 0.5, cy + s * 0.2);
        g.stroke();
      }
      break;
    }
    case "galaxy": {
      g.fillStyle = acc;
      star(g, cx, cy - s * 0.05, s * 0.78);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = s * 0.07;
      g.beginPath();
      g.ellipse(cx, cy + s * 0.05, s * 0.95, s * 0.3, -0.45, 0, Math.PI * 2);
      g.stroke();
      break;
    }
    case "star-orbit": {
      g.fillStyle = ink;
      star(g, cx, cy, s * 0.62);
      g.fill();
      g.strokeStyle = acc;
      g.lineWidth = s * 0.08;
      g.beginPath();
      g.ellipse(cx, cy, s * 0.95, s * 0.36, -0.5, 0, Math.PI * 2);
      g.stroke();
      break;
    }
    case "lone-star": {
      g.fillStyle = ink;
      star(g, cx, cy, s * 0.82);
      g.fill();
      break;
    }
    case "columns": {
      // Italian-flag bands behind two classical columns.
      const bw = s * 1.5;
      g.fillStyle = "#1f8a4c";
      g.fillRect(cx - bw / 2, cy - s * 0.85, bw / 3, s * 1.7);
      g.fillStyle = "#f4efe2";
      g.fillRect(cx - bw / 2 + bw / 3, cy - s * 0.85, bw / 3, s * 1.7);
      g.fillStyle = "#c8302c";
      g.fillRect(cx - bw / 2 + (2 * bw) / 3, cy - s * 0.85, bw / 3, s * 1.7);
      g.fillStyle = ink;
      for (const dx of [-0.3, 0.3]) {
        g.fillRect(cx + dx * s - s * 0.13, cy - s * 0.5, s * 0.26, s * 1.05);
        g.fillRect(cx + dx * s - s * 0.22, cy - s * 0.64, s * 0.44, s * 0.14);
        g.fillRect(cx + dx * s - s * 0.22, cy + s * 0.55, s * 0.44, s * 0.14);
      }
      g.fillRect(cx - s * 0.62, cy - s * 0.8, s * 1.24, s * 0.14);
      break;
    }
    case "kutis": {
      letter("K", s * 1.3, 0, s * 0.02);
      g.fillStyle = acc;
      g.fillRect(cx - s * 0.55, cy + s * 0.72, s * 1.1, s * 0.1);
      break;
    }
    case "interlock": {
      g.font = "800 " + s * 1.05 + "px " + SANS;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("NC", cx, cy + s * 0.04);
      break;
    }
    case "billiken": {
      // Billiken: round smiling head with pointed ears.
      g.fillStyle = ink;
      g.beginPath();
      g.arc(cx, cy + s * 0.08, s * 0.62, 0, Math.PI * 2);
      g.fill();
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + sx * s * 0.42, cy - s * 0.32);
        g.lineTo(cx + sx * s * 0.78, cy - s * 0.92);
        g.lineTo(cx + sx * s * 0.62, cy - s * 0.12);
        g.closePath();
        g.fill();
      }
      g.fillStyle = d.shield;
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.arc(cx + sx * s * 0.22, cy - s * 0.02, s * 0.08, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = d.shield;
      g.lineWidth = s * 0.07;
      g.beginPath();
      g.arc(cx, cy + s * 0.12, s * 0.32, 0.2 * Math.PI, 0.8 * Math.PI);
      g.stroke();
      break;
    }
    case "iu": {
      g.font = "800 " + s * 1.0 + "px " + SERIF;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("IU", cx, cy + s * 0.04);
      break;
    }
    case "sabres": {
      g.lineWidth = s * 0.11;
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx - sx * s * 0.7, cy + s * 0.75);
        g.quadraticCurveTo(cx, cy + s * 0.1, cx + sx * s * 0.55, cy - s * 0.8);
        g.stroke();
        g.beginPath();
        g.moveTo(cx - sx * s * 0.42, cy + s * 0.32);
        g.lineTo(cx - sx * s * 0.72, cy + s * 0.5);
        g.stroke();
      }
      break;
    }
    case "spear": {
      g.lineWidth = s * 0.1;
      g.beginPath();
      g.moveTo(cx - s * 0.7, cy + s * 0.75);
      g.lineTo(cx + s * 0.5, cy - s * 0.5);
      g.stroke();
      g.beginPath();
      g.moveTo(cx + s * 0.78, cy - s * 0.8);
      g.lineTo(cx + s * 0.32, cy - s * 0.52);
      g.lineTo(cx + s * 0.56, cy - s * 0.28);
      g.closePath();
      g.fill();
      g.fillStyle = "#b5342c";
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.ellipse(cx - s * 0.25 + k * s * 0.2, cy + s * 0.02 + k * s * 0.2, s * 0.08, s * 0.2, -0.8, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case "ucla": {
      g.font = "800 " + s * 0.78 + "px " + SANS;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("UCLA", cx, cy + s * 0.04);
      break;
    }
    case "terrapin": {
      // Maryland flag quadrants, simplified.
      const q = s * 0.72;
      g.fillStyle = "#e03a3e";
      g.fillRect(cx - q, cy - q, q, q);
      g.fillRect(cx, cy, q, q);
      g.fillStyle = "#111111";
      g.fillRect(cx, cy - q, q, q);
      g.fillRect(cx - q, cy, q, q);
      g.fillStyle = "#ffd520";
      g.fillRect(cx - q, cy - q * 0.12, q * 2, q * 0.24);
      g.fillRect(cx - q * 0.12, cy - q, q * 0.24, q * 2);
      g.strokeStyle = "#ffd520";
      g.lineWidth = s * 0.06;
      g.strokeRect(cx - q, cy - q, q * 2, q * 2);
      break;
    }
    case "paw": {
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(cx, cy + s * 0.28, s * 0.46, s * 0.36, 0, 0, Math.PI * 2);
      g.fill();
      const toes: [number, number][] = [[-0.5, -0.12], [-0.18, -0.42], [0.18, -0.42], [0.5, -0.12]];
      for (const [dx, dy] of toes) {
        g.beginPath();
        g.ellipse(cx + dx * s, cy + dy * s, s * 0.15, s * 0.2, dx * 0.6, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case "don": {
      // Don's hat: wide brim and rounded crown.
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(cx, cy + s * 0.32, s * 0.9, s * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(cx - s * 0.48, cy + s * 0.3);
      g.quadraticCurveTo(cx - s * 0.5, cy - s * 0.62, cx, cy - s * 0.66);
      g.quadraticCurveTo(cx + s * 0.5, cy - s * 0.62, cx + s * 0.48, cy + s * 0.3);
      g.closePath();
      g.fill();
      g.fillStyle = "#b5342c";
      g.fillRect(cx - s * 0.49, cy + s * 0.08, s * 0.98, s * 0.18);
      break;
    }
    case "cardinal-s": {
      letter("S", s * 1.35, 0, s * 0.04);
      break;
    }
    case "nd": {
      letter("ND", s * 0.95, 0, s * 0.04, SERIF, 700);
      break;
    }
    case "bronco": {
      // Bronco: horse head silhouette.
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(cx - s * 0.35, cy + s * 0.8);
      g.quadraticCurveTo(cx - s * 0.55, cy + s * 0.1, cx - s * 0.25, cy - s * 0.35);
      g.lineTo(cx - s * 0.38, cy - s * 0.85);
      g.lineTo(cx - s * 0.08, cy - s * 0.55);
      g.lineTo(cx + s * 0.08, cy - s * 0.9);
      g.lineTo(cx + s * 0.18, cy - s * 0.5);
      g.quadraticCurveTo(cx + s * 0.55, cy - s * 0.3, cx + s * 0.72, cy + s * 0.05);
      g.lineTo(cx + s * 0.5, cy + s * 0.2);
      g.quadraticCurveTo(cx + s * 0.25, cy + s * 0.05, cx + s * 0.15, cy + s * 0.25);
      g.lineTo(cx + s * 0.25, cy + s * 0.8);
      g.closePath();
      g.fill();
      break;
    }
    case "usc": {
      g.font = "800 " + s * 0.9 + "px " + SERIF;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("USC", cx, cy + s * 0.04);
      break;
    }
  }
  g.restore();
}

let grainPattern: CanvasPattern | null = null;
function feltGrain(g: CanvasRenderingContext2D): CanvasPattern | null {
  if (grainPattern) return grainPattern;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const gg = c.getContext("2d")!;
  const img = gg.createImageData(128, 128);
  let seed = 1234567;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const v = seed % 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 34;
  }
  gg.putImageData(img, 0, 0);
  // Woven threads.
  gg.strokeStyle = "rgba(255,255,255,0.05)";
  gg.lineWidth = 1;
  for (let k = 0; k < 128; k += 4) {
    gg.beginPath();
    gg.moveTo(0, k + 0.5);
    gg.lineTo(128, k + 0.5);
    gg.stroke();
    gg.beginPath();
    gg.moveTo(k + 0.5, 0);
    gg.lineTo(k + 0.5, 128);
    gg.stroke();
  }
  grainPattern = g.createPattern(c, "repeat");
  return grainPattern;
}

function pennantOutline(g: CanvasRenderingContext2D, W: number, H: number, inset: number): void {
  const shoulder = H * PENNANT_SHOULDER_FRAC;
  // Inset along the slanted edges approximately by inset.
  g.beginPath();
  g.moveTo(inset, inset);
  g.lineTo(W - inset, inset);
  g.lineTo(W - inset, shoulder);
  g.lineTo(W / 2, H - inset * 2.2);
  g.lineTo(inset, shoulder);
  g.closePath();
}

export interface PennantTextBox {
  text: string;
  x0: number;
  x1: number;
  yTop: number;
  yBot: number;
}
export type PennantCanvas = HTMLCanvasElement & {
  pennantTextBoxes?: PennantTextBox[];
  pennantSafeWidthAt?: (y: number) => number;
};

/** Draw one felt crest pennant. Returns the canvas (transparent outside the pennant outline). */
export function drawPennantCanvas(d: Room1PennantDesign): HTMLCanvasElement {
  const W = PENNANT_TEX_W;
  const H = PENNANT_TEX_H;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, W, H);

  // Felt body with a soft vertical shade.
  pennantOutline(g, W, H, 0);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, d.felt);
  grad.addColorStop(1, d.feltDark);
  g.fillStyle = grad;
  g.fill();
  g.save();
  pennantOutline(g, W, H, 0);
  g.clip();
  const pat = feltGrain(g);
  if (pat) {
    g.fillStyle = pat;
    g.fillRect(0, 0, W, H);
  }
  g.restore();

  // Stitched trim: solid band + dashed stitch line.
  pennantOutline(g, W, H, 34);
  g.strokeStyle = d.trim;
  g.lineWidth = 12;
  g.stroke();
  pennantOutline(g, W, H, 62);
  g.strokeStyle = d.trim;
  g.lineWidth = 5;
  g.setLineDash([22, 14]);
  g.stroke();
  g.setLineDash([]);

  const cx = W / 2;
  g.textAlign = "center";
  g.textBaseline = "middle";

  // ---- Safe text zone -------------------------------------------------------
  // Inner edge of the dashed stitch (inset 62, 5 px stroke) and a generous breathing margin.
  const shoulder = H * PENNANT_SHOULDER_FRAC;
  const stitchTipY = H - 62 * 2.2;
  const safeHalfWidthAt = (y: number): number => {
    let left = 62;
    if (y > shoulder) {
      const t = Math.min(1, (y - shoulder) / (stitchTipY - shoulder));
      left = 62 + t * (W / 2 - 62);
    }
    // 3 px covers the inner half of the 5 px dashed stroke; 56 px breathing room.
    return Math.max(0, W / 2 - left - 3 - 56);
  };
  const safeWidthAt = (y: number) => safeHalfWidthAt(y) * 2;

  const boxes: PennantTextBox[] = [];
  const record = (text: string, x0: number, x1: number, yTop: number, yBot: number) => {
    boxes.push({ text, x0, x1, yTop, yBot });
  };

  /** Fit a tracked line so it is inside the safe width at the lowest row of its own glyph box. */
  const fitTracked = (text: string, weight: number, size: number, track: number, y: number): number => {
    let sz = size;
    for (;;) {
      g.font = weight + " " + sz + "px " + SANS;
      const m = g.measureText(text);
      const w = m.width + track * Math.max(0, text.length - 1);
      const bottom = y + (m.actualBoundingBoxDescent || sz * 0.35);
      if (w <= safeWidthAt(bottom) || sz <= 16) return sz;
      sz -= 1;
    }
  };
  const drawTracked = (text: string, weight: number, size: number, track: number, y: number, alpha = 1) => {
    const sz = fitTracked(text, weight, size, track, y);
    g.font = weight + " " + sz + "px " + SANS;
    const m = g.measureText(text);
    const w = m.width + track * Math.max(0, text.length - 1);
    const asc = m.actualBoundingBoxAscent || sz * 0.75;
    const desc = m.actualBoundingBoxDescent || sz * 0.25;
    g.globalAlpha = alpha;
    trackedText(g, text, cx, y, track);
    g.globalAlpha = 1;
    record(text, cx - w / 2, cx + w / 2, y - asc, y + desc);
    return sz;
  };

  // Competition eyebrow.
  g.fillStyle = d.ink;
  drawTracked(d.group === "usoc" ? "U.S. OPEN CUP" : "NCAA DIVISION I", 600, 44, 9, 118);
  g.strokeStyle = d.trim;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx - 250, 156);
  g.lineTo(cx - 40, 156);
  g.moveTo(cx + 40, 156);
  g.lineTo(cx + 250, 156);
  g.stroke();
  g.save();
  g.translate(cx, 156);
  g.rotate(Math.PI / 4);
  g.fillStyle = d.trim;
  g.fillRect(-11, -11, 22, 22);
  g.restore();

  // Crest shield (slightly smaller and higher so the text stack sits in the full-width body).
  const shTop = 168;
  const shW = 330;
  const shH = 276;
  g.save();
  g.shadowColor = "rgba(0,0,0,0.28)";
  g.shadowBlur = 18;
  g.shadowOffsetY = 8;
  shieldPath(g, cx, shTop, shW, shH);
  g.fillStyle = d.shield;
  g.fill();
  g.restore();
  shieldPath(g, cx, shTop, shW, shH);
  g.strokeStyle = d.trim;
  g.lineWidth = 12;
  g.stroke();
  shieldPath(g, cx, shTop + 16, shW - 32, shH - 32);
  g.strokeStyle = d.shieldInk;
  g.globalAlpha = 0.55;
  g.lineWidth = 4;
  g.stroke();
  g.globalAlpha = 1;
  drawMotif(g, d, cx, shTop + shH * 0.47, 96);

  // Name + subtitle + title count, stacked upward from a fixed bottom so every pennant ends
  // above the taper, inside the full-width body.
  const lines = d.name;
  const n = lines.length;
  const nameSize = n >= 3 ? 64 : 80;
  const nameLineH = n >= 3 ? 68 : 84;
  const countY = 800;
  const subY = countY - 88;
  const lastNameY = subY - 66;
  const firstNameY = lastNameY - (n - 1) * nameLineH;

  g.fillStyle = d.ink;
  let size = nameSize;
  lines.forEach((ln, i) => {
    size = Math.min(size, fitTracked(ln, 800, nameSize, 4, firstNameY + i * nameLineH));
  });
  lines.forEach((ln, i) => {
    drawTracked(ln, 800, size, 4, firstNameY + i * nameLineH);
  });

  drawTracked(d.sub, 600, 40, 6, subY, 0.9);

  // Title count: big "N×" plus the competition label, scaled together to fit the safe width.
  const label = d.titles + "×";
  const gap = 22;
  const countTrack = 4;
  let cs = 104;
  let cw = 0;
  let compW = 0;
  let compSize = 46;
  let top = countY;
  let bot = countY;
  for (;;) {
    compSize = Math.round(cs * 0.44);
    g.font = "700 " + cs + "px " + SANS;
    const m1 = g.measureText(label);
    cw = m1.width;
    g.font = "700 " + compSize + "px " + SANS;
    const m2 = g.measureText(d.comp);
    compW = m2.width + countTrack * (d.comp.length - 1);
    const total = cw + gap + compW;
    top = countY - Math.max(m1.actualBoundingBoxAscent || cs * 0.75, m2.actualBoundingBoxAscent || compSize * 0.75);
    bot = countY + Math.max(m1.actualBoundingBoxDescent || cs * 0.1, m2.actualBoundingBoxDescent || compSize * 0.1) + 8;
    if (total <= safeWidthAt(bot) || cs <= 30) break;
    cs -= 1;
  }
  const totalW = cw + gap + compW;
  const left = cx - totalW / 2;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = d.ink;
  g.font = "700 " + cs + "px " + SANS;
  g.fillText(label, left, countY + 6);
  g.font = "700 " + compSize + "px " + SANS;
  let x = left + cw + gap;
  for (const ch of d.comp) {
    g.fillText(ch, x, countY + 18);
    x += g.measureText(ch).width + countTrack;
  }
  g.textAlign = "center";
  record(label + " " + d.comp, left, left + totalW, top, bot);

  (c as PennantCanvas).pennantTextBoxes = boxes;
  (c as PennantCanvas).pennantSafeWidthAt = safeWidthAt;
  return c;
}
