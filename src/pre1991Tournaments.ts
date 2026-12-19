// Research Library right wall: "Before 1991 — International Tournaments on the Road to the First World Cup"
// Framed archival museum poster with a winding dotted path marking 15 verified pre-1991
// women's international tournaments (1969–1991). Clicking the poster in 3D (or pressing Enter
// nearby) opens an interactive winding-path modal where every stop is clickable.
import * as THREE from "three";
import { makeModal, type Modal } from "./modal";

type Pt = { x: number; z: number };

export interface Pre1991Stop {
  id: string;
  num: number;
  year: string;
  shortLabel: string;
  subLabel: string;
  officialName: string;
  host: string;
  dates: string;
  teams: string;
  champion: string;
  runnerUp?: string;
  significance: string;
  goalkeeperNote?: string;
  /** Normalized poster coordinates (0..1, origin top-left) shared by 3D canvas, UV hit-test & modal SVG. */
  x: number;
  y: number;
  /** Whether the compact poster label sits above or below the stop node. */
  labelPos: "above" | "below";
}

export const PRE1991_STOPS: Pre1991Stop[] = [
  {
    id: "1969-coppa-europa",
    num: 1,
    year: "1969",
    shortLabel: "Coppa Europa",
    subLabel: "Italy · 4 teams",
    officialName: "1969 European Competition for Women's Football (Coppa Europa per Nazioni)",
    host: "Italy (Novara, Aosta & Turin)",
    dates: "1–2 November 1969",
    teams: "4 nations (Italy, Denmark, England, France)",
    champion: "Italy",
    runnerUp: "Denmark (3–1)",
    significance:
      "Organized by the Federazione Italiana Calcio Femminile (FICF), this four-nation invitational was Europe's first cross-border women's international tournament and laid the groundwork for the FIEFF World Cups that followed the next summer.",
    x: 0.13,
    y: 0.33,
    labelPos: "above",
  },
  {
    id: "1970-wwc",
    num: 2,
    year: "1970",
    shortLabel: "Coppa del Mondo",
    subLabel: "Italy · FIEFF",
    officialName: "1970 Women's World Cup (Coppa del Mondo / Martini & Rossi Cup)",
    host: "Italy (7 cities; final in Turin)",
    dates: "6–15 July 1970",
    teams: "7 nations across Europe & the Americas",
    champion: "Denmark",
    runnerUp: "Italy (2–0 in Turin)",
    significance:
      "Organized by the Federation of Independent European Female Football (FIEFF), this was the first tournament staged under the name 'Women's World Cup,' bringing seven national sides together across Italy.",
    goalkeeperNote: "Jytta Termansen kept a clean sheet in goal for Denmark in the 2–0 final win over hosts Italy in Turin.",
    x: 0.31,
    y: 0.30,
    labelPos: "below",
  },
  {
    id: "1971-wwc",
    num: 3,
    year: "1971",
    shortLabel: "Mundial 1971",
    subLabel: "Mexico · Azteca",
    officialName: "1971 Women's World Cup (Campeonato de Fútbol Femenil)",
    host: "Mexico (Mexico City & Guadalajara)",
    dates: "15 August – 5 September 1971",
    teams: "6 finalists (Denmark, Mexico, Italy, Argentina, England, France)",
    champion: "Denmark",
    runnerUp: "Mexico (3–0 at Estadio Azteca)",
    significance:
      "The first major women's international tournament hosted in Latin America. Denmark defended its title before 110,000 spectators at Estadio Azteca, while European qualifying produced the April 1971 France–Netherlands match—the first FIFA-recognized women's international.",
    goalkeeperNote: "Birte Kjems stood in net for Denmark, shutting out hosts Mexico 3–0 in front of 110,000 at Estadio Azteca.",
    x: 0.49,
    y: 0.33,
    labelPos: "above",
  },
  {
    id: "1974-nordic",
    num: 4,
    year: "1974–82",
    shortLabel: "Nordic Championship",
    subLabel: "9 annual editions",
    officialName: "Women's Nordic Football Championship",
    host: "Rotated annually across Finland, Denmark, Sweden & Norway",
    dates: "Annual, 1974–1982 (9 editions)",
    teams: "3–4 nations (Denmark, Sweden, Finland; Norway joined in 1978)",
    champion: "Sweden (5 titles) · Denmark (4 titles)",
    significance:
      "Held every summer for nine straight years before UEFA launched its own competition, the Nordic Championship gave Scandinavian nations regular, high-level international competition and built the competitive foundation for early European and world play.",
    x: 0.67,
    y: 0.30,
    labelPos: "below",
  },
  {
    id: "1975-afc",
    num: 5,
    year: "1975",
    shortLabel: "AFC Asian Cup",
    subLabel: "Hong Kong · 1st confed.",
    officialName: "1975 AFC Women's Championship (Asian Cup Ladies Football Tournament)",
    host: "Hong Kong (followed by 7 more pre-1991 editions)",
    dates: "25 August – 3 September 1975",
    teams: "6 teams (New Zealand, Thailand, Australia, Malaysia, Hong Kong, Singapore)",
    champion: "New Zealand",
    runnerUp: "Thailand (3–1)",
    significance:
      "The world's first confederation-level women's championship—predating UEFA's official tournament by nearly a decade. Subsequent pre-1991 editions were won by Taiwan (1977, 1980, 1981), Thailand (1983), and China PR (1986, 1989, 1991).",
    x: 0.85,
    y: 0.33,
    labelPos: "above",
  },
  {
    id: "1978-taiwan",
    num: 6,
    year: "1978–87",
    shortLabel: "Chunghua Cup",
    subLabel: "Taipei · 4 editions",
    officialName: "Women's World Invitational Tournament (Chunghua Cup)",
    host: "Taipei, Taiwan (1978, 1981, 1984 & 1987)",
    dates: "Triennial, 1978–1987",
    teams: "10–14 invited national & elite club sides per edition",
    champion: "Reims FF & HJK Helsinki (1978) · SSG Bergisch Gladbach (1981, 1984) · Taiwan WNFT (1987)",
    significance:
      "Organized by the Chinese Taipei Football Association, this prestigious global invitational brought together national teams and powerhouse clubs across continents—helping build sustained pressure on FIFA to create an official women's World Cup.",
    x: 0.84,
    y: 0.58,
    labelPos: "below",
  },
  {
    id: "1979-euro",
    num: 7,
    year: "1979",
    shortLabel: "Unofficial Euro",
    subLabel: "Italy · 12 teams",
    officialName: "1979 Unofficial European Competition for Women's Football",
    host: "Italy (Naples & Rimini)",
    dates: "19–27 July 1979",
    teams: "12 European nations",
    champion: "Denmark",
    runnerUp: "Italy (2–0 at Stadio San Paolo)",
    significance:
      "Tripling the field of 1969's Coppa Europa to twelve European nations, the 1979 tournament proved women's international football had taken root across Europe and directly spurred UEFA to launch its own European competition.",
    x: 0.67,
    y: 0.55,
    labelPos: "above",
  },
  {
    id: "1981-mundialito",
    num: 8,
    year: "1981–88",
    shortLabel: "Mundialito",
    subLabel: "Japan & Italy · 5 eds.",
    officialName: "Mundialito (International Ladies Football Festival)",
    host: "Japan (1981) & Northern Italy (1984, 1985, 1986, 1988)",
    dates: "5 editions, 1981–1988",
    teams: "4–6 invited national teams per edition",
    champion: "Italy (1981, 1984, 1986) · England (1985, 1988)",
    significance:
      "Nicknamed the 'Little World Cup,' Mundialito was the premier global national-team showcase of the 1980s. Its 1985 edition in Italy also hosted the first-ever international matches of the United States women's national team.",
    goalkeeperNote:
      "Verified winning goalkeepers include Daniela Sogliani (Italy, 1981), Eva Russo (Italy, 1984), and Theresa Wiseman (England, 1988, 2–1 a.e.t. vs Italy).",
    x: 0.49,
    y: 0.58,
    labelPos: "below",
  },
  {
    id: "1983-ofc",
    num: 9,
    year: "1983",
    shortLabel: "OFC Championship",
    subLabel: "New Caledonia · 1st",
    officialName: "1983 OFC Women's Championship",
    host: "New Caledonia (Nouméa) — followed by 1986, 1989 & 1991 editions",
    dates: "28 November – 4 December 1983",
    teams: "4 nations (New Zealand, Australia, New Caledonia, Fiji)",
    champion: "New Zealand",
    runnerUp: "Australia (3–2 a.e.t.)",
    significance:
      "Oceania's inaugural confederation women's championship established regular regional competition across the South Pacific (with Taiwan winning the 1986 and 1989 editions before New Zealand reclaimed the title in 1991).",
    goalkeeperNote: "Angela Hall guarded the net for New Zealand in the 3–2 extra-time final win over Australia.",
    x: 0.31,
    y: 0.55,
    labelPos: "above",
  },
  {
    id: "1984-uefa",
    num: 10,
    year: "1984",
    shortLabel: "UEFA Euro 1984",
    subLabel: "1st UEFA comp.",
    officialName: "1984 UEFA European Competition for Women's Football",
    host: "Home-and-away knockout (final legs in Gothenburg & Luton)",
    dates: "8 April – 27 May 1984 (16 nations in qualifying)",
    teams: "4 semi-finalists (Sweden, England, Italy, Denmark)",
    champion: "Sweden",
    runnerUp: "England (1–1 agg., 4–3 on penalties)",
    significance:
      "UEFA's first women's European competition brought the continent's national teams under official confederation governance, played with 35-minute halves and culminating in a dramatic two-legged final.",
    goalkeeperNote:
      "Elisabeth Leidinge anchored Sweden through both final legs and the decisive 4–3 penalty shootout at Kenilworth Road in Luton.",
    x: 0.14,
    y: 0.58,
    labelPos: "below",
  },
  {
    id: "1985-cabo-frio",
    num: 11,
    year: "1985",
    shortLabel: "Mundialito Cabo Frio",
    subLabel: "Brazil · clubs & nations",
    officialName: "1985 Torneio Internacional de Futebol Feminino (Mundialito de Cabo Frio)",
    host: "Cabo Frio, Rio de Janeiro, Brazil (Estádio do Correião, opened by the tournament)",
    dates: "Late January – early February 1985",
    teams: "6 teams in a round-robin: FSV Frankfurt (West Germany), Ajax Soccer Club (USA), EC Radar (Brazil), Argentina, Chile & Suriname",
    champion: "FSV Frankfurt (West Germany)",
    runnerUp: "Ajax Soccer Club of Manhattan Beach, California (USA) — second, one point back · EC Radar (Brazil) third",
    significance:
      "Staged to open a new stadium in Cabo Frio and promoted by the Rio de Janeiro football federation (FERJ) with CBF and FIFA authorization, this pioneering invitational mixed foreign clubs with national teams. Ajax, representing the United States, went 4–1 and finished second by one point; its only defeat was 2–1 to West Germany, while Radar drew Frankfurt 1–1 and beat Argentina 9–0.",
    goalkeeperNote:
      "Lori Farber kept goal for Ajax. On 8 February 1985 Ajax beat EC Radar 1–0 (Robin Queen scoring from a Heidi Redner assist), ending Radar's 80-match unbeaten run—one of only two international defeats Radar suffered.",
    x: 0.14,
    y: 0.83,
    labelPos: "above",
  },
  {
    id: "1987-uefa",
    num: 12,
    year: "1987",
    shortLabel: "UEFA Euro 1987",
    subLabel: "Norway · 1st finals host",
    officialName: "1987 UEFA European Competition for Women's Football",
    host: "Norway (Oslo, Moss & Drammen)",
    dates: "11–14 June 1987",
    teams: "4 finalists (Norway, Sweden, Italy, England)",
    champion: "Norway",
    runnerUp: "Sweden (2–1 in Oslo)",
    significance:
      "The first UEFA women's finals staged in a single host nation rather than home-and-away legs. Hosts Norway defeated defending champions Sweden in Oslo, marking Norway's arrival among the world's elite.",
    goalkeeperNote: "Janne Andreassen kept goal for Norway in the 2–1 final victory over Sweden.",
    x: 0.295,
    y: 0.80,
    labelPos: "below",
  },
  {
    id: "1988-fifa-pilot",
    num: 13,
    year: "1988",
    shortLabel: "FIFA Pilot Cup",
    subLabel: "China · 12 nations",
    officialName: "1988 FIFA Women's Invitation Tournament",
    host: "China (Guangdong Province — Guangzhou, Foshan, Jiangmen & Panyu)",
    dates: "1–12 June 1988",
    teams: "12 nations representing all 6 FIFA confederations",
    champion: "Norway",
    runnerUp: "Sweden (1–0 in Guangzhou)",
    significance:
      "FIFA's official test event to determine whether a global Women's World Cup was viable. Its six-confederation field and strong crowds in Guangdong convinced FIFA to greenlight the first Women's World Cup in China three years later.",
    goalkeeperNote: "Hege Ludvigsen kept a clean sheet for Norway in the 1–0 final win over Sweden in Guangzhou.",
    x: 0.45,
    y: 0.83,
    labelPos: "above",
  },
  {
    id: "1989-uefa",
    num: 14,
    year: "1989",
    shortLabel: "UEFA Euro 1989",
    subLabel: "West Germany",
    officialName: "1989 UEFA European Competition for Women's Football",
    host: "West Germany (Osnabrück, Siegen & Lüdenscheid)",
    dates: "28 June – 2 July 1989",
    teams: "4 finalists (West Germany, Norway, Sweden, Italy)",
    champion: "West Germany",
    runnerUp: "Norway (4–1 in Osnabrück)",
    significance:
      "Drawing 35,500 spectators across four matches, West Germany's breakthrough European title raised the tournament's media profile across Europe and launched Germany's long-standing international dynasty.",
    goalkeeperNote: "Marion Isbert was in goal for West Germany in the 4–1 final victory over defending champions Norway.",
    x: 0.605,
    y: 0.80,
    labelPos: "below",
  },
  {
    id: "1991-qualifiers",
    num: 15,
    year: "1991",
    shortLabel: "Continental Qualifiers",
    subLabel: "All 6 confederations",
    officialName: "1991 Pre-World Cup Continental Championships & Qualifiers",
    host: "Haiti (CONCACAF) · Brazil (CONMEBOL) · Home/Away (CAF) · Denmark (UEFA) · plus AFC & OFC",
    dates: "February – July 1991",
    teams: "All 6 FIFA confederations contesting 12 World Cup berths",
    champion: "USA (CONCACAF) · Brazil (CONMEBOL) · Nigeria (CAF) · Germany (UEFA) · China PR (AFC) · New Zealand (OFC)",
    significance:
      "In the spring and summer of 1991, South America, CONCACAF, and Africa staged their inaugural women's championships alongside UEFA, AFC, and OFC—completing the global qualifying road to the inaugural November 1991 FIFA Women's World Cup in China.",
    goalkeeperNote:
      "Title-winning keepers included Kimberlee Maslin-Kammerdeiner (USA, CONCACAF), Margarete Pioresan (Brazil, CONMEBOL), and Marion Isbert (Germany, UEFA).",
    x: 0.76,
    y: 0.83,
    labelPos: "above",
  },
];

/** Destination marker at the end of the winding dotted path. */
const GOAL_NODE = { x: 0.905, y: 0.81 };

/** Build a smooth cubic-Bezier serpentine path passing through all 15 stops and ending at GOAL_NODE. */
function buildPathSegments(): { d: string; points: { x: number; y: number }[] } {
  const pts = [...PRE1991_STOPS.map((s) => ({ x: s.x, y: s.y })), GOAL_NODE];
  // Scale to a 1000 x 620 SVG viewBox for crispness
  const W = 1000;
  const H = 620;
  const P = (i: number) => ({ x: pts[i].x * W, y: pts[i].y * H });

  const segs: string[] = [];
  segs.push(`M ${P(0).x.toFixed(1)} ${P(0).y.toFixed(1)}`);

  // Row 1: stops 0 -> 4 (left to right)
  for (let i = 0; i < 4; i++) {
    const a = P(i);
    const b = P(i + 1);
    const mx = (a.x + b.x) / 2;
    segs.push(`C ${mx.toFixed(1)} ${a.y.toFixed(1)}, ${mx.toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  }

  // Right-side U-turn: stop 4 (index 4) -> stop 5 (index 5)
  {
    const a = P(4);
    const b = P(5);
    const bulgeX = Math.max(a.x, b.x) + 108;
    segs.push(`C ${bulgeX.toFixed(1)} ${a.y.toFixed(1)}, ${bulgeX.toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  }

  // Row 2: stops 5 -> 9 (right to left)
  for (let i = 5; i < 9; i++) {
    const a = P(i);
    const b = P(i + 1);
    const mx = (a.x + b.x) / 2;
    segs.push(`C ${mx.toFixed(1)} ${a.y.toFixed(1)}, ${mx.toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  }

  // Left-side U-turn: stop 9 -> stop 10
  {
    const a = P(9);
    const b = P(10);
    const bulgeX = Math.min(a.x, b.x) - 102;
    segs.push(`C ${bulgeX.toFixed(1)} ${a.y.toFixed(1)}, ${bulgeX.toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  }

  // Row 3: stops 10 -> 13 -> GOAL_NODE (left to right)
  for (let i = 10; i < pts.length - 1; i++) {
    const a = P(i);
    const b = P(i + 1);
    const mx = (a.x + b.x) / 2;
    segs.push(`C ${mx.toFixed(1)} ${a.y.toFixed(1)}, ${mx.toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  }

  return { d: segs.join(" "), points: pts };
}

const PATH_DATA = buildPathSegments();

/** Map a 3D PlaneGeometry UV (u: 0..1 left-to-right, v: 0..1 bottom-to-top) to the closest tournament stop. */
export function nearestStopFromUV(u: number, v: number): number {
  const px = u;
  const py = 1 - v;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < PRE1991_STOPS.length; i++) {
    const s = PRE1991_STOPS[i];
    const d = Math.hypot(s.x - px, s.y - py);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestDist < 0.11 ? bestIdx : 0;
}

// ---- High-resolution archival wall poster CanvasTexture ----

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawPosterCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const r = rng(199107);

  // Archival warm parchment / linen background
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#f5eee0");
  bg.addColorStop(0.5, "#f0e6d3");
  bg.addColorStop(1, "#e9dcc5");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Subtle paper fiber texture
  for (let i = 0; i < 18000; i++) {
    const x = r() * w;
    const y = r() * h;
    g.fillStyle = r() > 0.5 ? `rgba(120, 92, 60, ${0.014 + r() * 0.025})` : `rgba(255, 252, 245, ${0.02 + r() * 0.03})`;
    g.fillRect(x, y, 1 + r() * 2.4, 1 + r() * 1.4);
  }

  // Soft cartographic latitude/longitude hairlines in background
  g.strokeStyle = "rgba(138, 108, 72, 0.09)";
  g.lineWidth = 1.5;
  for (let gx = 160; gx < w - 120; gx += 220) {
    g.beginPath();
    g.moveTo(gx, 96);
    g.lineTo(gx, h - 96);
    g.stroke();
  }
  for (let gy = 260; gy < h - 100; gy += 190) {
    g.beginPath();
    g.moveTo(96, gy);
    g.lineTo(w - 96, gy);
    g.stroke();
  }

  // Double museum hairline border with brass corner brackets
  g.strokeStyle = "rgba(74, 49, 29, 0.35)";
  g.lineWidth = 3;
  g.strokeRect(46, 46, w - 92, h - 92);
  g.strokeStyle = "rgba(184, 146, 84, 0.55)";
  g.lineWidth = 1.5;
  g.strokeRect(60, 60, w - 120, h - 120);

  // Header typography
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#8a5a2b";
  g.font = '600 26px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  g.fillText("RESEARCH LIBRARY · INTERNATIONAL ARCHIVES", w / 2, 106);

  g.fillStyle = "#2b1e16";
  g.font = '700 84px "EB Garamond", Georgia, serif';
  g.fillText("BEFORE 1991", w / 2, 174);

  g.fillStyle = "#5c4634";
  g.font = '500 29px "Montserrat", "Helvetica Neue", Arial, sans-serif';
  g.fillText("International Women's Tournaments on the Road to the First World Cup", w / 2, 232);

  // Thin ornamental rule under title
  g.strokeStyle = "rgba(184, 146, 84, 0.7)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(w * 0.28, 264);
  g.lineTo(w * 0.72, 264);
  g.stroke();

  // Draw the winding dotted path using Path2D scaled from 1000 x 620 -> w x h
  g.save();
  g.scale(w / 1000, h / 620);
  const path2d = new Path2D(PATH_DATA.d);

  // Soft warm parchment shadow under dotted path
  g.strokeStyle = "rgba(184, 146, 84, 0.28)";
  g.lineWidth = 11;
  g.lineCap = "round";
  g.setLineDash([]);
  g.stroke(path2d);

  // Crisp winding dotted trail
  g.strokeStyle = "#b55a26";
  g.lineWidth = 5;
  g.lineCap = "round";
  g.setLineDash([2, 15]);
  g.stroke(path2d);
  g.restore();

  // Draw each of the 15 tournament stops
  for (const stop of PRE1991_STOPS) {
    const cx = stop.x * w;
    const cy = stop.y * h;

    // Outer cream halo
    g.beginPath();
    g.arc(cx, cy, 34, 0, Math.PI * 2);
    g.fillStyle = "#f4ecdc";
    g.fill();

    // Terracotta / espresso stop ring
    g.beginPath();
    g.arc(cx, cy, 27, 0, Math.PI * 2);
    g.fillStyle = "#2d221b";
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = "#c86a2a";
    g.stroke();

    // Stop number inside node
    g.fillStyle = "#f6efe2";
    g.font = '700 24px "Montserrat", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(stop.num), cx, cy + 1);

    // Year + tournament label above or below (always top-to-bottom: year, title, sublabel)
    const isAbove = stop.labelPos === "above";
    const yearY = isAbove ? cy - 120 : cy + 62;
    const titleY = isAbove ? cy - 86 : cy + 96;
    const subY = isAbove ? cy - 58 : cy + 124;

    // Year badge
    g.fillStyle = "#c86a2a";
    g.font = '700 30px "Montserrat", sans-serif';
    g.fillText(stop.year, cx, yearY);

    // Tournament short name
    g.fillStyle = "#2a1e16";
    g.font = '700 26px "EB Garamond", Georgia, serif';
    g.fillText(stop.shortLabel, cx, titleY);

    // Sub-caption
    g.fillStyle = "#6c5643";
    g.font = '500 20px "Montserrat", sans-serif';
    g.fillText(stop.subLabel, cx, subY);
  }

  // Destination star medallion: NOV 1991 FIRST FIFA WOMEN'S WORLD CUP
  {
    const gx = GOAL_NODE.x * w;
    const gy = GOAL_NODE.y * h;
    g.beginPath();
    g.arc(gx, gy, 44, 0, Math.PI * 2);
    g.fillStyle = "#c86a2a";
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = "#f5eee0";
    g.stroke();
    g.beginPath();
    g.arc(gx, gy, 50, 0, Math.PI * 2);
    g.lineWidth = 2.5;
    g.strokeStyle = "#c86a2a";
    g.stroke();

    // Small 5-point star inside medallion
    g.fillStyle = "#fbf6ec";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? 20 : 8.5;
      const sx = gx + Math.cos(ang) * rad;
      const sy = gy + Math.sin(ang) * rad;
      if (i === 0) g.moveTo(sx, sy);
      else g.lineTo(sx, sy);
    }
    g.closePath();
    g.fill();

    g.textAlign = "center";
    g.fillStyle = "#9b491c";
    g.font = '700 26px "Montserrat", sans-serif';
    g.fillText("NOV 1991", gx, gy - 76);
    g.fillStyle = "#2b1e16";
    g.font = '700 24px "EB Garamond", Georgia, serif';
    g.fillText("1st FIFA World Cup", gx, gy + 74);
    g.fillStyle = "#6c5643";
    g.font = '500 19px "Montserrat", sans-serif';
    g.fillText("China · 12 teams", gx, gy + 100);
  }

  // Footer interactive cue
  g.fillStyle = "#6f5842";
  g.font = '600 22px "Montserrat", sans-serif';
  g.textAlign = "center";
  g.fillText("CLICK ANY STOP ALONG THE PATH TO EXPLORE EACH TOURNAMENT", w / 2, h - 76);

  return c;
}

// ---- 3D Research Library Right-Wall Mount ----

export interface Pre1991Poster3DDeps {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  garbage: { maps: Set<THREE.Texture> };
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  toWorld: (u: number, v: number) => Pt;
  roomYaw: number;
  leftWallU: (v: number) => number;
  depth: number;
}

export function mountPre1991Poster3D(deps: Pre1991Poster3DDeps): { spot: Pt } {
  const { group, pickables, garbage, trackGeo, trackMat, toWorld, roomYaw, leftWallU, depth } = deps;

  // Mount cleanly in the open bay on the Research Library RIGHT wall (Champions-back wall, u = leftWallU(v))
  // between the computer workstation desk (which ends at v = 7.05) and the back chalkboard wall (v = depth ~ 10.2).
  const POSTER_W = 2.42;
  const POSTER_H = 1.50;
  const POSTER_Y = 1.76; // comfortable gallery eye level (bottom ~1.01m, top ~2.51m)
  const bayStart = 7.05;
  const POSTER_V = Math.min(depth - POSTER_W / 2 - 0.28, Math.max(bayStart + POSTER_W / 2 + 0.28, (bayStart + depth) / 2));

  const v0 = POSTER_V - POSTER_W / 2;
  const v1 = POSTER_V + POSTER_W / 2;
  const u0 = leftWallU(v0);
  const uMid = leftWallU(POSTER_V);
  const u1 = leftWallU(v1);
  // Wall slope along v; local +Z faces inward into the library (+u)
  const wallAngle = Math.atan2(u1 - u0, v1 - v0);
  const posterYaw = Math.PI / 2 + wallAngle;

  // Compute max inward wall bulge along the poster span so the frame sits cleanly proud of the plaster
  const chordMid = (u0 + u1) / 2;
  const bulge = Math.max(0, uMid - chordMid);
  const mountU = chordMid + bulge + 0.022;

  const posterCanvas = drawPosterCanvas(2560, 1580);
  const tex = new THREE.CanvasTexture(posterCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);

  const frameGroup = new THREE.Group();
  const walnutMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x4c301c }));
  const walnutDarkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x331f12 }));
  const brassMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xb89254 }));

  const frameT = 0.055; // walnut moulding width
  const frameD = 0.042; // frame depth off the wall

  // Recessed dark backing
  const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(POSTER_W + frameT * 2, POSTER_H + frameT * 2, 0.014)), walnutDarkMat);
  back.position.set(0, 0, 0.007);
  back.raycast = () => {};
  frameGroup.add(back);

  // Walnut frame rails (top, bottom, left, right)
  const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(POSTER_W + frameT * 2, frameT, frameD)), walnutMat);
  topRail.position.set(0, POSTER_H / 2 + frameT / 2, frameD / 2);
  topRail.raycast = () => {};
  frameGroup.add(topRail);

  const botRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(POSTER_W + frameT * 2, frameT, frameD)), walnutMat);
  botRail.position.set(0, -(POSTER_H / 2 + frameT / 2), frameD / 2);
  botRail.raycast = () => {};
  frameGroup.add(botRail);

  const leftRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frameT, POSTER_H, frameD)), walnutMat);
  leftRail.position.set(-(POSTER_W / 2 + frameT / 2), 0, frameD / 2);
  leftRail.raycast = () => {};
  frameGroup.add(leftRail);

  const rightRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frameT, POSTER_H, frameD)), walnutMat);
  rightRail.position.set(POSTER_W / 2 + frameT / 2, 0, frameD / 2);
  rightRail.raycast = () => {};
  frameGroup.add(rightRail);

  // Slim brushed-brass museum picture light above the frame
  const lampY = POSTER_H / 2 + frameT + 0.09;
  const lampBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 12)), brassMat);
  lampBar.rotation.z = Math.PI / 2;
  lampBar.position.set(0, lampY, 0.14);
  lampBar.raycast = () => {};
  frameGroup.add(lampBar);

  for (const sx of [-0.22, 0.22]) {
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.016, 0.14)), brassMat);
    arm.position.set(sx, lampY, 0.07);
    arm.raycast = () => {};
    frameGroup.add(arm);
  }

  // Clickable poster face (keeps UV so clicking a specific stop opens directly to that tournament)
  const posterMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(POSTER_W, POSTER_H)),
    trackMat(new THREE.MeshBasicMaterial({ map: tex })),
  );
  posterMesh.position.set(0, 0, 0.022);
  posterMesh.userData.exhibit = "pre1991";
  frameGroup.add(posterMesh);
  pickables.push(posterMesh);

  const worldPos = toWorld(mountU, POSTER_V);
  frameGroup.position.set(worldPos.x, POSTER_Y, worldPos.z);
  frameGroup.rotation.y = roomYaw + posterYaw;
  group.add(frameGroup);

  // Viewing spot ~1.6m in front of the poster for the grounded bottom-center action prompt
  return { spot: toWorld(mountU + 1.55, POSTER_V) };
}

// ---- Interactive Click-to-Explore Modal ----

let modal: Modal | null = null;
let selectedIndex = 0;
let selectStopFn: ((idx: number) => void) | null = null;

export function isPre1991OverlayOpen(): boolean {
  return modal?.isOpen() ?? false;
}

export function openPre1991Overlay(stopIndex = 0): void {
  if (!modal) return;
  const clamped = Math.max(0, Math.min(PRE1991_STOPS.length - 1, stopIndex));
  selectStopFn?.(clamped);
  modal.open();
}

export function mountPre1991Overlay(parent: HTMLElement): void {
  modal = makeModal(
    parent,
    "pre1991",
    "Before 1991: International Tournaments",
    "Click any stop along the winding path to explore the tournaments that led to the first FIFA Women's World Cup.",
    "pre1991-overlay",
  );

  const layout = document.createElement("div");
  layout.className = "pre1991-layout";

  // Left / top: Interactive winding dotted-path poster (SVG)
  const posterWrap = document.createElement("div");
  posterWrap.className = "pre1991-poster-wrap";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 1000 620");
  svg.setAttribute("class", "pre1991-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Interactive winding dotted-path timeline of pre-1991 women's international football tournaments");

  // Subtle parchment background + border + header inside SVG poster
  svg.innerHTML = `
    <defs>
      <linearGradient id="pre1991-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f6efe2"/>
        <stop offset="100%" stop-color="#e9dcc5"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="1000" height="620" rx="4" fill="url(#pre1991-bg)"/>
    <rect x="18" y="18" width="964" height="584" fill="none" stroke="#4a311d" stroke-opacity="0.32" stroke-width="1.5"/>
    <rect x="24" y="24" width="952" height="572" fill="none" stroke="#b89254" stroke-opacity="0.55" stroke-width="1"/>
    <text x="500" y="54" text-anchor="middle" class="pre1991-svg-kicker">RESEARCH LIBRARY · ROAD TO CHINA 1991</text>
    <text x="500" y="88" text-anchor="middle" class="pre1991-svg-title">BEFORE 1991</text>
    <line x1="300" y1="103" x2="700" y2="103" stroke="#b89254" stroke-opacity="0.7" stroke-width="1.2"/>
    <path d="${PATH_DATA.d}" fill="none" stroke="#b89254" stroke-opacity="0.28" stroke-width="10" stroke-linecap="round"/>
    <path d="${PATH_DATA.d}" fill="none" stroke="#b55a26" stroke-width="4.2" stroke-linecap="round" stroke-dasharray="2 13"/>
  `;

  // Destination 1991 World Cup medallion
  const gx = GOAL_NODE.x * 1000;
  const gy = GOAL_NODE.y * 620;
  const goalG = document.createElementNS(SVG_NS, "g");
  goalG.setAttribute("class", "pre1991-goal-node");
  goalG.innerHTML = `
    <circle cx="${gx}" cy="${gy}" r="22" fill="none" stroke="#c86a2a" stroke-width="1.5"/>
    <circle cx="${gx}" cy="${gy}" r="18" fill="#c86a2a" stroke="#f6efe2" stroke-width="2.5"/>
    <text x="${gx}" y="${gy + 5}" text-anchor="middle" fill="#fbf6ec" font-size="14" font-weight="700">★</text>
    <text x="${gx}" y="${gy - 30}" text-anchor="middle" class="pre1991-node-year">NOV 1991</text>
    <text x="${gx}" y="${gy + 34}" text-anchor="middle" class="pre1991-node-label">1st FIFA WWC</text>
    <text x="${gx}" y="${gy + 48}" text-anchor="middle" class="pre1991-node-sub">China · 12 teams</text>
  `;
  svg.append(goalG);

  // Interactive clickable stop nodes along the dotted path
  const nodeGroups: SVGGElement[] = [];
  PRE1991_STOPS.forEach((stop, idx) => {
    const cx = stop.x * 1000;
    const cy = stop.y * 620;
    const isAbove = stop.labelPos === "above";
    const yearY = isAbove ? cy - 44 : cy + 31;
    const labelY = isAbove ? cy - 28 : cy + 47;

    const g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("class", "pre1991-node");
    g.setAttribute("role", "button");
    g.setAttribute("tabindex", "0");
    g.setAttribute("aria-label", `${stop.year} ${stop.officialName}`);
    g.dataset.index = String(idx);

    g.innerHTML = `
      <circle cx="${cx}" cy="${cy}" r="28" fill="transparent"/>
      <circle cx="${cx}" cy="${cy}" r="18" class="pre1991-node-halo"/>
      <circle cx="${cx}" cy="${cy}" r="13.5" class="pre1991-node-dot"/>
      <text x="${cx}" y="${cy + 4}" text-anchor="middle" class="pre1991-node-num">${stop.num}</text>
      <text x="${cx}" y="${yearY}" text-anchor="middle" class="pre1991-node-year">${stop.year}</text>
      <text x="${cx}" y="${labelY}" text-anchor="middle" class="pre1991-node-label">${stop.shortLabel}</text>
    `;

    g.addEventListener("click", () => selectStop(idx));
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectStop(idx);
      }
    });
    svg.append(g);
    nodeGroups.push(g);
  });

  posterWrap.append(svg);

  // Right / bottom: Detail card for the selected tournament stop
  const detail = document.createElement("aside");
  detail.className = "pre1991-detail";
  detail.setAttribute("aria-live", "polite");

  const stepMeta = document.createElement("div");
  stepMeta.className = "pre1991-step-meta";

  const titleEl = document.createElement("h3");
  titleEl.className = "pre1991-detail-title";

  const factsEl = document.createElement("dl");
  factsEl.className = "pre1991-facts";

  const sigEl = document.createElement("p");
  sigEl.className = "pre1991-significance";

  const gkEl = document.createElement("div");
  gkEl.className = "pre1991-gk-note";

  const navBar = document.createElement("div");
  navBar.className = "pre1991-nav";

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "pre1991-nav-btn";
  prevBtn.textContent = "← Previous";
  prevBtn.addEventListener("click", () => selectStop((selectedIndex - 1 + PRE1991_STOPS.length) % PRE1991_STOPS.length));

  const counterEl = document.createElement("span");
  counterEl.className = "pre1991-counter";

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "pre1991-nav-btn";
  nextBtn.textContent = "Next →";
  nextBtn.addEventListener("click", () => selectStop((selectedIndex + 1) % PRE1991_STOPS.length));

  navBar.append(prevBtn, counterEl, nextBtn);
  detail.append(stepMeta, titleEl, factsEl, sigEl, gkEl, navBar);

  layout.append(posterWrap, detail);
  modal.body.append(layout);

  const addFact = (label: string, value: string) => {
    const row = document.createElement("div");
    row.className = "pre1991-fact-row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    row.append(dt, dd);
    factsEl.append(row);
  };

  function selectStop(idx: number) {
    selectedIndex = idx;
    const stop = PRE1991_STOPS[idx];
    nodeGroups.forEach((g, i) => {
      const active = i === idx;
      g.setAttribute("class", active ? "pre1991-node is-active" : "pre1991-node");
      g.setAttribute("aria-pressed", active ? "true" : "false");
      const halo = g.querySelector(".pre1991-node-halo");
      const dot = g.querySelector(".pre1991-node-dot");
      if (halo) {
        halo.setAttribute("fill", active ? "#fff8ea" : "#f5eee0");
        halo.setAttribute("stroke", active ? "#c86a2a" : "none");
      }
      if (dot) {
        dot.setAttribute("fill", active ? "#c86a2a" : "#2d221b");
        dot.setAttribute("stroke", active ? "#2b1e16" : "#c86a2a");
        dot.setAttribute("stroke-width", active ? "3" : "2.4");
      }
    });

    stepMeta.textContent = `STOP ${stop.num} OF ${PRE1991_STOPS.length} · ${stop.year}`;
    titleEl.textContent = stop.officialName;

    factsEl.replaceChildren();
    addFact("Host", stop.host);
    addFact("Dates", stop.dates);
    addFact("Field", stop.teams);
    addFact("Champion", stop.champion);
    if (stop.runnerUp) addFact("Runner-up", stop.runnerUp);

    sigEl.textContent = stop.significance;

    if (stop.goalkeeperNote) {
      gkEl.hidden = false;
      gkEl.innerHTML = "";
      const k = document.createElement("strong");
      k.textContent = "In Goal: ";
      gkEl.append(k, document.createTextNode(stop.goalkeeperNote));
    } else {
      gkEl.hidden = true;
      gkEl.textContent = "";
    }

    counterEl.textContent = `${idx + 1} / ${PRE1991_STOPS.length}`;
  }

  selectStopFn = selectStop;
  selectStop(0);

  // Left / Right arrow keys navigate along the winding path while the modal is open
  window.addEventListener("keydown", (e) => {
    if (!modal?.isOpen()) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      selectStop((selectedIndex + 1) % PRE1991_STOPS.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectStop((selectedIndex - 1 + PRE1991_STOPS.length) % PRE1991_STOPS.length);
    }
  });
}
