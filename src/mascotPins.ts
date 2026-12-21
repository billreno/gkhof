// Women's World Cup mascot hard-enamel pins for the Museum Shop pin board.
// Mascot list verified against Mascotpedia "FIFA Women's World Cup Mascots" and FIFA's
// "All FIFA Women's World Cup mascots from 1991 to 2027": Ling Ling (1991), Fiffi (1995),
// Nutmeg (1999), no mascot in 2003, Hua Mulan (2007), Karla Kick (2011), Shuéme (2015),
// ettie (2019), Tazuni (2023) and Zanara (2027). Xochitl (1971) and Hua Tong (1988) predate
// the official competition and are unofficial. Each pin is an original, simplified
// enamel-style illustration of the mascot's species, colours and signature features.
import * as THREE from "three";
import { makeModal, type Modal } from "./modal";

export interface MascotPin {
  id: string;
  name: string;
  card: string;
  year: number;
  host: string;
  species: string;
  trivia: string;
}

export const MASCOT_PINS: MascotPin[] = [
  {
    id: "lingling", name: "Ling Ling", card: "LING LING", year: 1991, host: "China PR", species: "Phoenix",
    trivia: "The first official FIFA Women's World Cup mascot: an anthropomorphic phoenix, chosen for its links to harmony, beauty and longevity, and for the rebirth of women's soccer. Ling Ling appeared in football boots with a ball under one arm, a bunch of flowers held up in the other and a medal around the neck.",
  },
  {
    id: "fiffi", name: "Fiffi", card: "FIFFI", year: 1995, host: "Sweden", species: "Viking",
    trivia: "Fiffi wears the blue and yellow of the Swedish flag and a traditional horned Viking helmet, a nod to Scandinavia's Viking roots. Norway, inspired by Hege Riise, beat Germany in the final in Stockholm.",
  },
  {
    id: "nutmeg", name: "Nutmeg", card: "NUTMEG", year: 1999, host: "USA", species: "Fox",
    trivia: "A female fox chosen for the first Women's World Cup in North America to represent speed, guile and agility. She is named after the soccer skill and her brownish-orange fur. One of only two Women's World Cup mascots with a known creator, Warner Bros.",
  },
  {
    id: "mulan", name: "Hua Mulan", card: "HUA MULAN", year: 2007, host: "China PR", species: "Human (girl)",
    trivia: "With the tournament back in China, the mascot was a young girl rather than an animal, named after and inspired by the legend of Hua Mulan and the ancient Ballad of Mulan. Her dark hair is shaped into two football-sized bunches.",
  },
  {
    id: "karla", name: "Karla Kick", card: "KARLA KICK", year: 2011, host: "Germany", species: "Cat",
    trivia: "A curious, charismatic brown cat with the German flag painted on her cheeks, said to embody the key attributes of women's football: passion, fun and dynamism. She was unveiled in Bochum at the start of the 2010 FIFA U-20 Women's World Cup.",
  },
  {
    id: "shueme", name: "Shu\u00e9me", card: "SHU\u00c9ME", year: 2015, host: "Canada", species: "Snowy owl (great white owl)",
    trivia: "A young female great white owl, a bird that has been a striking symbol throughout Canada's history. Her name combines the French words \u201cchouette\u201d (owl) and \u201cfemme\u201d (woman), a tribute to Canada's bilingualism.",
  },
  {
    id: "ettie", name: "ettie", card: "ETTIE", year: 2019, host: "France", species: "Chicken",
    trivia: "A young chicken with a passion for life and football, and the daughter of Footix, the official mascot of the 1998 FIFA World Cup in France. Her name comes from \u201c\u00e9toile\u201d, French for star, and is officially styled in all lowercase.",
  },
  {
    id: "tazuni", name: "Tazuni", card: "TAZUNI", year: 2023, host: "Australia & New Zealand", species: "Little blue penguin",
    trivia: "A fun-loving, streetwise penguin based on the little blue penguin (Eudyptula minor), the smallest penguin species, with a signature blue tuft of hair. Her name fuses the Tasman Sea, which she calls home, and \u201cunity\u201d.",
  },
  {
    id: "zanara", name: "Zanara", card: "ZANARA", year: 2027, host: "Brazil", species: "Blue macaw",
    trivia: "A joyful, colourful macaw native to Brazil's Atlantic Forest, unveiled on 6 December 2026 as the mascot of the 2027 tournament. Her name comes from the Tupi language and means \u201cbird of many colors\u201d.",
  },
];

type G = CanvasRenderingContext2D;
const GOLD = "#d8b25a";
const GOLD_HI = "#f6e3a4";
const GOLD_DK = "#8c6a2a";
const OUT = "#2a2118";

function ell(g: G, x: number, y: number, rx: number, ry: number, fill: string, rot = 0, stroke = OUT, lw = 3) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.lineWidth = lw;
    g.strokeStyle = stroke;
    g.stroke();
  }
}
function poly(g: G, pts: [number, number][], fill: string, stroke = OUT, lw = 3) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.lineWidth = lw;
    g.strokeStyle = stroke;
    g.lineJoin = "round";
    g.stroke();
  }
}
function eyes(g: G, x: number, y: number, dx: number, r: number, iris = "#2b2b2b") {
  for (const s of [-1, 1]) {
    ell(g, x + s * dx, y, r, r * 1.2, "#ffffff", 0, OUT, 2.2);
    ell(g, x + s * dx + r * 0.1, y + r * 0.15, r * 0.55, r * 0.7, iris, 0, "", 0);
    ell(g, x + s * dx - r * 0.15, y - r * 0.3, r * 0.2, r * 0.22, "#ffffff", 0, "", 0);
  }
}
function smile(g: G, x: number, y: number, w: number, color = OUT) {
  g.beginPath();
  g.arc(x, y, w, 0.15 * Math.PI, 0.85 * Math.PI);
  g.lineWidth = 3;
  g.strokeStyle = color;
  g.lineCap = "round";
  g.stroke();
}
function ball(g: G, x: number, y: number, r: number) {
  ell(g, x, y, r, r, "#f7f4ec", 0, OUT, 2.5);
  poly(g, [0, 1, 2, 3, 4].map((i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    return [x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42] as [number, number];
  }), "#1d1d1d", "", 0);
}
function flower(g: G, x: number, y: number, r: number, petal: string, heart: string) {
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ell(g, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, r * 0.5, petal, 0, OUT, 1.8);
  }
  ell(g, x, y, r * 0.32, r * 0.32, heart, 0, "", 0);
}

// Each mascot is drawn in a 240 x 260 design space, centred at x = 120.
type Draw = (g: G) => void;

const drawLingLing: Draw = (g) => {
  // tail feathers
  for (const [dx, c, rot] of [[-34, "#e8483f", -0.5], [-12, "#f2a23a", -0.2], [12, "#3f9bd8", 0.2], [34, "#6bbf59", 0.5]] as [number, string, number][])
    ell(g, 120 + dx, 214, 11, 40, c, rot);
  // legs + boots
  g.fillStyle = "#f0b43a"; g.fillRect(102, 196, 10, 24); g.fillRect(128, 196, 10, 24);
  ell(g, 104, 226, 17, 10, "#2d4fa3"); ell(g, 136, 226, 17, 10, "#2d4fa3");
  // body in white kit with red trim
  ell(g, 120, 170, 44, 44, "#fbf8f0");
  g.save(); g.beginPath(); g.ellipse(120, 170, 44, 44, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#d8342f"; g.fillRect(76, 196, 90, 10); g.fillRect(76, 132, 8, 80); g.fillRect(156, 132, 8, 80);
  g.restore();
  // wings
  ell(g, 74, 160, 14, 30, "#fbf8f0", 0.45); ell(g, 166, 160, 14, 30, "#fbf8f0", -0.45);
  // raised flowers (viewer's right = mascot's left)
  g.strokeStyle = "#3f8a3a"; g.lineWidth = 4; g.beginPath(); g.moveTo(168, 150); g.lineTo(190, 104); g.stroke();
  flower(g, 186, 92, 13, "#e23b3b", "#f6cf3c"); flower(g, 204, 106, 10, "#f08bb4", "#f6cf3c");
  // ball under right arm
  ball(g, 72, 178, 19);
  // head
  // swept crest feathers
  for (const [dx, dy, rot, c] of [[-30, -30, -0.9, "#f4f1e6"], [-8, -44, -0.3, "#f4f1e6"], [16, -44, 0.35, "#f4f1e6"], [36, -28, 0.9, "#f4f1e6"]] as [number, number, number, string][])
    ell(g, 120 + dx, 84 + dy, 10, 26, c, rot);
  ell(g, 120, 90, 48, 42, "#fbf8f0");
  eyes(g, 120, 86, 18, 10, "#3b6fb5");
  poly(g, [[108, 104], [132, 104], [120, 122]], "#f2b12e");
  // medal
  g.strokeStyle = "#c8322c"; g.lineWidth = 4; g.beginPath(); g.moveTo(108, 128); g.lineTo(120, 150); g.lineTo(132, 128); g.stroke();
  ell(g, 120, 156, 9, 9, GOLD_HI, 0, GOLD_DK, 2);
};

const drawFiffi: Draw = (g) => {
  // body: blue tunic with yellow trim
  ell(g, 80, 170, 14, 20, "#f3c99b", 0.3); ell(g, 160, 170, 14, 20, "#f3c99b", -0.3);
  poly(g, [[88, 136], [152, 136], [164, 214], [76, 214]], "#1f5fb5");
  g.fillStyle = "#f4cf3a"; g.fillRect(84, 190, 74, 9);
  // legs
  g.fillStyle = "#f3c99b"; g.fillRect(98, 212, 14, 16); g.fillRect(128, 212, 14, 16);
  ell(g, 103, 232, 16, 8, "#6b4423"); ell(g, 137, 232, 16, 8, "#6b4423");
  ball(g, 166, 204, 17);
  // horns
  poly(g, [[78, 78], [50, 52], [44, 26], [62, 44], [86, 60]], "#f1e6c8");
  poly(g, [[162, 78], [190, 52], [196, 26], [178, 44], [154, 60]], "#f1e6c8");
  // head
  ell(g, 120, 92, 44, 40, "#f3c99b");
  // helmet
  g.beginPath(); g.ellipse(120, 80, 48, 42, 0, Math.PI, Math.PI * 2); g.lineTo(168, 84); g.lineTo(72, 84); g.closePath();
  g.fillStyle = "#1f5fb5"; g.fill(); g.lineWidth = 3; g.strokeStyle = OUT; g.stroke();
  g.fillStyle = "#f4cf3a"; g.fillRect(74, 76, 92, 9);
  poly(g, [[114, 84], [126, 84], [126, 112], [120, 118], [114, 112]], "#c9ced6");
  eyes(g, 120, 98, 20, 8, "#2f5fa8");
  smile(g, 120, 112, 12);
  // beard hint
  g.beginPath(); g.moveTo(100, 124); g.quadraticCurveTo(120, 146, 140, 124); g.quadraticCurveTo(120, 134, 100, 124); g.closePath();
  g.fillStyle = "#e0b35a"; g.fill(); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke();
};

const drawNutmeg: Draw = (g) => {
  // tail
  ell(g, 176, 196, 18, 42, "#d8752e", -0.55); ell(g, 186, 166, 11, 16, "#fbf6ec", -0.55);
  // body
  poly(g, [[86, 140], [154, 140], [162, 214], [78, 214]], "#f7f5ee");
  g.fillStyle = "#c8322c"; g.fillRect(82, 196, 78, 7);
  g.fillStyle = "#27407f"; g.fillRect(84, 205, 76, 6);
  g.fillStyle = "#d8752e"; g.fillRect(98, 212, 13, 14); g.fillRect(129, 212, 13, 14);
  ell(g, 102, 230, 15, 7, "#2b2b2b"); ell(g, 138, 230, 15, 7, "#2b2b2b");
  ell(g, 80, 166, 12, 22, "#d8752e", 0.3);
  ball(g, 160, 176, 18);
  // ears
  poly(g, [[78, 78], [70, 22], [108, 54]], "#d8752e"); poly(g, [[80, 70], [76, 38], [98, 56]], "#3a2418", "", 0);
  poly(g, [[162, 78], [170, 22], [132, 54]], "#d8752e"); poly(g, [[160, 70], [164, 38], [142, 56]], "#3a2418", "", 0);
  // head
  ell(g, 120, 92, 50, 42, "#d8752e");
  ell(g, 96, 108, 22, 16, "#fbf6ec", 0, "", 0); ell(g, 144, 108, 22, 16, "#fbf6ec", 0, "", 0);
  ell(g, 120, 112, 20, 15, "#fbf6ec", 0, "", 0);
  eyes(g, 120, 88, 19, 9, "#3a6b3a");
  ell(g, 120, 106, 7, 5, "#1d1d1d", 0, "", 0);
  smile(g, 120, 112, 9);
};

const drawMulan: Draw = (g) => {
  // bunches (football-sized)
  ell(g, 64, 70, 26, 26, "#1e1714"); ell(g, 176, 70, 26, 26, "#1e1714");
  g.strokeStyle = "#f4f1ea"; g.lineWidth = 2;
  for (const cx of [64, 176]) { g.beginPath(); g.arc(cx, 70, 12, 0.2, 2.6); g.stroke(); }
  ell(g, 66, 96, 7, 6, "#d8342f", 0, "", 0); ell(g, 174, 96, 7, 6, "#d8342f", 0, "", 0);
  // legs
  g.fillStyle = "#f1c9a5"; g.fillRect(100, 200, 13, 22); g.fillRect(127, 200, 13, 22);
  ell(g, 104, 228, 16, 8, "#d8342f"); ell(g, 136, 228, 16, 8, "#d8342f");
  // shorts
  poly(g, [[86, 176], [154, 176], [158, 206], [124, 206], [120, 192], [116, 206], [82, 206]], "#27407f");
  // shirt
  poly(g, [[90, 134], [150, 134], [158, 180], [82, 180]], "#d8342f");
  g.fillStyle = "#f4cf3a"; g.fillRect(88, 168, 64, 6);
  ell(g, 78, 156, 11, 20, "#f1c9a5", 0.35); ell(g, 164, 150, 11, 20, "#f1c9a5", -0.5);
  ball(g, 172, 176, 17);
  // head and hair
  ell(g, 120, 92, 42, 40, "#1e1714");
  ell(g, 120, 98, 36, 34, "#f1c9a5", 0, "", 0);
  g.beginPath(); g.moveTo(84, 92); g.quadraticCurveTo(100, 52, 120, 62); g.quadraticCurveTo(142, 52, 156, 92); g.quadraticCurveTo(140, 76, 120, 78); g.quadraticCurveTo(100, 76, 84, 92); g.closePath();
  g.fillStyle = "#1e1714"; g.fill();
  eyes(g, 120, 100, 15, 8, "#2b1d14");
  smile(g, 120, 112, 9, "#b5483a");
  ell(g, 98, 112, 6, 3.5, "#f0a08a", 0, "", 0); ell(g, 142, 112, 6, 3.5, "#f0a08a", 0, "", 0);
};

const drawKarla: Draw = (g) => {
  // tail
  g.beginPath(); g.moveTo(150, 206); g.bezierCurveTo(196, 206, 200, 150, 178, 146); g.lineWidth = 16; g.strokeStyle = OUT; g.stroke();
  g.lineWidth = 11; g.strokeStyle = "#a8703f"; g.stroke();
  // body
  poly(g, [[86, 138], [154, 138], [162, 214], [78, 214]], "#f7f5ee");
  g.fillStyle = "#1d1d1d"; g.fillRect(84, 206, 74, 4);
  g.fillStyle = "#c8322c"; g.fillRect(98, 212, 13, 14); g.fillRect(129, 212, 13, 14);
  ell(g, 80, 168, 12, 22, "#a8703f", 0.3); ell(g, 160, 168, 12, 22, "#a8703f", -0.3);
  ball(g, 120, 190, 18);
  // ears
  poly(g, [[76, 70], [70, 18], [112, 48]], "#a8703f"); poly(g, [[82, 62], [78, 32], [102, 50]], "#e9a9a0", "", 0);
  poly(g, [[164, 70], [170, 18], [128, 48]], "#a8703f"); poly(g, [[158, 62], [162, 32], [138, 50]], "#e9a9a0", "", 0);
  // head
  ell(g, 120, 90, 52, 42, "#a8703f");
  // stripes on forehead
  g.save(); g.beginPath(); g.ellipse(120, 90, 52, 42, 0, 0, Math.PI * 2); g.clip();
  g.strokeStyle = "#6e4526"; g.lineWidth = 4;
  for (const dx of [-10, 0, 10]) { g.beginPath(); g.moveTo(120 + dx, 48); g.lineTo(120 + dx * 0.6, 66); g.stroke(); }
  g.restore();
  ell(g, 120, 108, 22, 14, "#f1dcc0", 0, "", 0);
  eyes(g, 120, 86, 19, 10, "#5a9a3a");
  poly(g, [[114, 102], [126, 102], [120, 109]], "#d9727a");
  smile(g, 113, 108, 6); smile(g, 127, 108, 6);
  // German flag cheek paint
  for (const s of [-1, 1]) {
    const x = 120 + s * 36 - 9;
    g.fillStyle = "#1d1d1d"; g.fillRect(x, 98, 18, 4);
    g.fillStyle = "#c8322c"; g.fillRect(x, 102, 18, 4);
    g.fillStyle = "#f4cf3a"; g.fillRect(x, 106, 18, 4);
    g.lineWidth = 1.5; g.strokeStyle = OUT; g.strokeRect(x, 98, 18, 12);
  }
  g.strokeStyle = OUT; g.lineWidth = 1.8;
  for (const s of [-1, 1]) for (const dy of [-3, 3]) { g.beginPath(); g.moveTo(120 + s * 26, 110 + dy); g.lineTo(120 + s * 60, 106 + dy * 2); g.stroke(); }
};

const drawShueme: Draw = (g) => {
  // wings
  ell(g, 76, 178, 16, 36, "#f4f2ec", 0.2); ell(g, 164, 178, 16, 36, "#f4f2ec", -0.2);
  // body red jersey
  poly(g, [[84, 136], [156, 136], [164, 222], [76, 222]], "#c8322c");
  g.fillStyle = "#f7f5ee"; g.font = '700 22px "Barlow Condensed", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("2015", 120, 186);
  ell(g, 104, 230, 12, 7, "#e0a33a"); ell(g, 136, 230, 12, 7, "#e0a33a");
  ball(g, 166, 206, 17);
  // head
  ell(g, 120, 90, 52, 46, "#f7f6f1");
  // facial disc
  ell(g, 100, 92, 22, 26, "#ffffff", 0, "#cfcabe", 2); ell(g, 140, 92, 22, 26, "#ffffff", 0, "#cfcabe", 2);
  // speckle marks
  g.fillStyle = "#8b8f96";
  for (const [x, y] of [[84, 60], [156, 60], [120, 50], [74, 100], [166, 100], [92, 128], [148, 128]] as [number, number][]) { g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill(); }
  eyes(g, 120, 90, 19, 12, "#e0b020");
  poly(g, [[113, 104], [127, 104], [120, 118]], "#2b2b2b");
};

const drawEttie: Draw = (g) => {
  // comb
  for (const [dx, r] of [[-14, 10], [0, 13], [14, 10]] as [number, number][]) ell(g, 120 + dx, 40 - (r - 10), r, r, "#d8342f");
  // legs
  g.fillStyle = "#e8a12e"; g.fillRect(102, 206, 8, 18); g.fillRect(130, 206, 8, 18);
  ell(g, 103, 229, 15, 7, "#c8322c"); ell(g, 137, 229, 15, 7, "#c8322c");
  // shorts
  poly(g, [[86, 184], [154, 184], [158, 208], [124, 208], [120, 196], [116, 208], [82, 208]], "#27407f");
  // striped shirt
  g.save();
  g.beginPath(); g.moveTo(88, 134); g.lineTo(152, 134); g.lineTo(158, 186); g.lineTo(82, 186); g.closePath(); g.clip();
  g.fillStyle = "#f7f5ee"; g.fillRect(70, 130, 100, 60);
  g.fillStyle = "#2b4f9e"; for (let y = 136; y < 190; y += 14) g.fillRect(70, y, 100, 7);
  g.restore();
  g.lineWidth = 3; g.strokeStyle = OUT; g.beginPath(); g.moveTo(88, 134); g.lineTo(152, 134); g.lineTo(158, 186); g.lineTo(82, 186); g.closePath(); g.stroke();
  // wings
  ell(g, 72, 160, 12, 24, "#f4cf3a", 0.5);
  for (let i = 0; i < 3; i++) ell(g, 164 + i * 4, 150 - i * 8, 9, 16, "#f4cf3a", -0.6);
  ball(g, 168, 184, 17);
  // head
  ell(g, 120, 88, 46, 42, "#f4cf3a");
  eyes(g, 120, 84, 17, 10, "#3b6fb5");
  poly(g, [[108, 98], [132, 98], [120, 114]], "#e8872a");
  ell(g, 120, 120, 6, 8, "#d8342f");
  ell(g, 94, 100, 7, 4, "#f0a08a", 0, "", 0); ell(g, 146, 100, 7, 4, "#f0a08a", 0, "", 0);
};

const drawTazuni: Draw = (g) => {
  // flippers
  ell(g, 74, 172, 12, 34, "#2b3a55", 0.35); ell(g, 166, 172, 12, 34, "#2b3a55", -0.35);
  // feet
  ell(g, 102, 230, 17, 8, "#e4762e"); ell(g, 138, 230, 17, 8, "#e4762e");
  // legs with orange socks
  g.fillStyle = "#f7f5ee"; g.fillRect(98, 206, 12, 20); g.fillRect(130, 206, 12, 20);
  g.fillStyle = "#e4762e"; g.fillRect(98, 214, 12, 10); g.fillRect(130, 214, 12, 10);
  // shorts
  poly(g, [[84, 184], [156, 184], [158, 208], [124, 208], [120, 196], [116, 208], [82, 208]], "#2b3a55");
  // shirt grey/white
  poly(g, [[86, 136], [154, 136], [160, 186], [80, 186]], "#d9dde2");
  g.fillStyle = "#e4762e"; g.fillRect(84, 176, 74, 6);
  ball(g, 168, 150, 17);
  // head
  ell(g, 120, 88, 48, 44, "#2b3a55");
  // blue tuft
  for (const [dx, rot] of [[-12, -0.5], [0, 0], [12, 0.5]] as [number, number][]) ell(g, 120 + dx, 36, 8, 18, "#3f86d6", rot);
  // white face
  ell(g, 104, 96, 20, 24, "#f7f5ee", 0, "", 0); ell(g, 136, 96, 20, 24, "#f7f5ee", 0, "", 0);
  ell(g, 120, 108, 24, 16, "#f7f5ee", 0, "", 0);
  eyes(g, 120, 88, 16, 9, "#3b6fb5");
  poly(g, [[110, 102], [130, 102], [120, 116]], "#e4762e");
  smile(g, 120, 114, 8);
};

const drawZanara: Draw = (g) => {
  // tail feathers
  for (const [dx, c] of [[-16, "#2f6fd0"], [0, "#d8342f"], [16, "#f4cf3a"]] as [number, string][]) ell(g, 120 + dx, 214, 9, 34, c, dx * 0.02);
  // feet
  ell(g, 104, 228, 14, 7, "#6b6f78"); ell(g, 136, 228, 14, 7, "#6b6f78");
  // legs
  g.fillStyle = "#2f8fd0"; g.fillRect(100, 200, 11, 24); g.fillRect(129, 200, 11, 24);
  g.fillStyle = "#f7f5ee"; g.fillRect(98, 196, 15, 12); g.fillRect(127, 196, 15, 12);
  // shorts navy
  poly(g, [[84, 176], [156, 176], [158, 200], [124, 200], [120, 188], [116, 200], [82, 200]], "#1f2f5c");
  // green shirt with blue/yellow diagonal
  g.save(); g.beginPath(); g.moveTo(86, 134); g.lineTo(154, 134); g.lineTo(160, 178); g.lineTo(80, 178); g.closePath(); g.clip();
  g.fillStyle = "#6fbf3a"; g.fillRect(70, 130, 100, 52);
  g.strokeStyle = "#f4cf3a"; g.lineWidth = 10; g.beginPath(); g.moveTo(80, 176); g.lineTo(150, 134); g.stroke();
  g.strokeStyle = "#2f6fd0"; g.lineWidth = 5; g.beginPath(); g.moveTo(84, 180); g.lineTo(154, 138); g.stroke();
  g.restore();
  g.lineWidth = 3; g.strokeStyle = OUT; g.beginPath(); g.moveTo(86, 134); g.lineTo(154, 134); g.lineTo(160, 178); g.lineTo(80, 178); g.closePath(); g.stroke();
  // wings (orange underside)
  ell(g, 74, 164, 13, 30, "#e4762e", 0.3); ell(g, 166, 164, 13, 30, "#e4762e", -0.3);
  ball(g, 162, 168, 18);
  // crest feathers sweeping back
  for (const [dx, dy, rot, c] of [[10, -50, 0.5, "#6fbf3a"], [26, -44, 0.9, "#f4cf3a"], [40, -32, 1.2, "#2f6fd0"], [46, -16, 1.5, "#d8342f"]] as [number, number, number, string][])
    ell(g, 120 + dx, 84 + dy, 9, 26, c, rot);
  // head
  ell(g, 120, 88, 46, 42, "#2f8fd0");
  // dark crown patch
  g.save(); g.beginPath(); g.ellipse(120, 88, 46, 42, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#1c1a22"; g.beginPath(); g.ellipse(92, 70, 30, 36, 0.3, 0, Math.PI * 2); g.fill();
  g.restore();
  // white eye patches
  ell(g, 104, 84, 15, 18, "#f7f5ee", 0, OUT, 2); ell(g, 134, 84, 15, 18, "#f7f5ee", 0, OUT, 2);
  eyes(g, 119, 84, 15, 7, "#2b2b2b");
  // big hooked beak
  g.beginPath(); g.moveTo(104, 98); g.quadraticCurveTo(120, 92, 138, 100); g.quadraticCurveTo(136, 130, 118, 138); g.quadraticCurveTo(112, 120, 104, 112); g.closePath();
  g.fillStyle = "#1c1a22"; g.fill(); g.lineWidth = 2.5; g.strokeStyle = OUT; g.stroke();
};

const DRAW: Record<string, Draw> = {
  lingling: drawLingLing, fiffi: drawFiffi, nutmeg: drawNutmeg, mulan: drawMulan, karla: drawKarla,
  shueme: drawShueme, ettie: drawEttie, tazuni: drawTazuni, zanara: drawZanara,
};

const SIGN = '"Barlow Condensed", Teko, "Arial Narrow", sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function goldRim(g: G, path: () => void, lw: number) {
  g.save();
  g.lineJoin = "round";
  path();
  g.lineWidth = lw + 3;
  g.strokeStyle = GOLD_DK;
  g.stroke();
  path();
  const grad = g.createLinearGradient(0, 0, 240, 260);
  grad.addColorStop(0, GOLD_HI);
  grad.addColorStop(0.45, GOLD);
  grad.addColorStop(0.7, "#b98f3c");
  grad.addColorStop(1, GOLD_HI);
  g.lineWidth = lw;
  g.strokeStyle = grad;
  g.stroke();
  g.restore();
}

/** Hard-enamel pin: the mascot's die-cut silhouette wrapped in a raised gold rim, on a soft drop shadow. */
export function drawMascotPin(g: G, id: string, cx: number, cy: number, scale: number) {
  g.save();
  g.translate(cx - 120 * scale, cy - 132 * scale);
  g.scale(scale, scale);
  // shadow
  g.save();
  g.shadowColor = "rgba(40,26,14,0.38)";
  g.shadowBlur = 12;
  g.shadowOffsetX = 5;
  g.shadowOffsetY = 7;
  g.beginPath();
  g.ellipse(120, 140, 92, 112, 0, 0, Math.PI * 2);
  g.fillStyle = "rgba(0,0,0,0.25)";
  g.fill();
  g.restore();
  // die-cut gold backing plate (slightly larger than the art), giving the cloisonne edge
  g.save();
  g.beginPath();
  g.ellipse(120, 132, 104, 124, 0, 0, Math.PI * 2);
  const plate = g.createLinearGradient(20, 10, 220, 250);
  plate.addColorStop(0, GOLD_HI);
  plate.addColorStop(0.5, GOLD);
  plate.addColorStop(1, "#a8802f");
  g.fillStyle = plate;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = GOLD_DK;
  g.stroke();
  g.restore();
  // enamel field
  g.save();
  g.beginPath();
  g.ellipse(120, 132, 97, 117, 0, 0, Math.PI * 2);
  g.clip();
  const field = g.createLinearGradient(0, 20, 0, 250);
  field.addColorStop(0, "#f3ecdc");
  field.addColorStop(1, "#e2d4b8");
  g.fillStyle = field;
  g.fillRect(0, 0, 240, 264);
  g.save();
  g.translate(0, 4);
  DRAW[id](g);
  g.restore();
  // enamel gloss
  g.beginPath();
  g.ellipse(78, 60, 70, 30, -0.6, 0, Math.PI * 2);
  g.fillStyle = "rgba(255,255,255,0.16)";
  g.fill();
  g.restore();
  goldRim(g, () => { g.beginPath(); g.ellipse(120, 132, 97, 117, 0, 0, Math.PI * 2); }, 4);
  g.restore();
}

function fitText(g: G, text: string, maxW: number, size: number, font: (s: number) => string) {
  let s = size;
  g.font = font(s);
  while (g.measureText(text).width > maxW && s > 8) {
    s -= 1;
    g.font = font(s);
  }
}

/** Cream museum backing card with one pin and its "NAME · YEAR" caption. */
export function drawMascotCard(g: G, m: MascotPin, w: number, h: number) {
  // card
  g.fillStyle = "#f4ecdc";
  g.fillRect(0, 0, w, h);
  const shade = g.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, "rgba(255,255,255,0.35)");
  shade.addColorStop(1, "rgba(120,90,50,0.10)");
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  g.lineWidth = Math.max(2, w * 0.012);
  g.strokeStyle = "#c9b48a";
  g.strokeRect(g.lineWidth / 2 + 2, g.lineWidth / 2 + 2, w - g.lineWidth - 4, h - g.lineWidth - 4);
  // pin hole
  g.fillStyle = "#d8ccb2";
  g.beginPath();
  g.arc(w / 2, h * 0.045, w * 0.018, 0, Math.PI * 2);
  g.fill();
  const pinScale = (w * 0.84) / 208;
  drawMascotPin(g, m.id, w / 2, h * 0.075 + 132 * pinScale, pinScale);
  // caption
  const capY = h * 0.885;
  g.strokeStyle = "#b8914a";
  g.lineWidth = Math.max(1.5, w * 0.006);
  g.beginPath();
  g.moveTo(w * 0.2, capY - h * 0.055);
  g.lineTo(w * 0.8, capY - h * 0.055);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#33231a";
  const label = m.card + "  \u00b7  " + m.year;
  fitText(g, label, w * 0.86, Math.round(w * 0.13), (s) => "600 " + s + "px " + SIGN);
  (g as G & { letterSpacing?: string }).letterSpacing = Math.round(w * 0.006) + "px";
  g.fillText(label, w / 2, capY);
  (g as G & { letterSpacing?: string }).letterSpacing = "0px";
  g.fillStyle = "#7a5a32";
  g.font = "italic " + Math.round(w * 0.07) + "px " + SERIF;
  g.fillText(m.host, w / 2, capY + h * 0.052);
}

export const CARD_W = 360;
export const CARD_H = 500;

export function mascotCardTexture(m: MascotPin): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = CARD_W;
  cv.height = CARD_H;
  const g = cv.getContext("2d")!;
  const redraw = () => {
    g.clearRect(0, 0, CARD_W, CARD_H);
    drawMascotCard(g, m, CARD_W, CARD_H);
  };
  redraw();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  (tex.userData as { redraw?: () => void }).redraw = redraw;
  return tex;
}

export function mascotCardDataURL(m: MascotPin, scale = 2): string {
  const cv = document.createElement("canvas");
  cv.width = CARD_W * scale;
  cv.height = CARD_H * scale;
  const g = cv.getContext("2d")!;
  g.scale(scale, scale);
  drawMascotCard(g, m, CARD_W, CARD_H);
  return cv.toDataURL("image/png");
}

// ---- Detail modal ----
const CSS = [
  ".mascot-sheet{width:min(94vw,860px)}",
  ".mascot-body{display:grid;grid-template-columns:minmax(220px,320px) 1fr;gap:26px;align-items:center;padding:6px 4px 4px}",
  ".mascot-art{width:100%;height:auto;display:block;filter:drop-shadow(0 10px 18px rgba(0,0,0,.25))}",
  ".mascot-kicker{font:600 15px/1 \"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#8c6a2a;margin:0 0 6px}",
  ".mascot-name{font:600 clamp(34px,5vw,52px)/1 \"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#33231a;margin:0 0 14px}",
  ".mascot-facts{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0 0 16px;font:500 14px/1.45 Montserrat,sans-serif;color:#33231a}",
  ".mascot-facts dt{font:600 14px/1.45 \"Barlow Condensed\",Teko,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#7a5a32}",
  ".mascot-facts dd{margin:0}",
  ".mascot-trivia{font:400 14.5px/1.6 Georgia,serif;color:#3a2b20;margin:0 0 18px}",
  ".mascot-nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}",
  ".mascot-nav button{font:600 14px \"Barlow Condensed\",Teko,sans-serif;letter-spacing:.12em;text-transform:uppercase;background:#33231a;color:#ead3a0;border:1px solid #b8914a;padding:7px 14px;cursor:pointer}",
  ".mascot-nav span{font:500 12px Montserrat,sans-serif;color:#7a5a32}",
  "@media (max-width:640px){.mascot-body{grid-template-columns:1fr;gap:14px}.mascot-art{max-width:240px;margin:0 auto}}",
].join("");

let modal: Modal | null = null;
let current = 0;
let artEl: HTMLImageElement;
let kickerEl: HTMLElement;
let nameEl: HTMLElement;
let factsEl: HTMLElement;
let triviaEl: HTMLElement;
let countEl: HTMLElement;

function render() {
  const m = MASCOT_PINS[current];
  artEl.src = mascotCardDataURL(m, 2);
  artEl.alt = m.name + " hard-enamel pin on its museum backing card";
  kickerEl.textContent = "Women's World Cup Mascot Pin  \u00b7  " + m.year;
  nameEl.textContent = m.name;
  factsEl.replaceChildren();
  const rows: [string, string][] = [
    ["Tournament", "FIFA Women's World Cup " + m.year],
    ["Host", m.host],
    ["Mascot", m.species],
  ];
  for (const [k, v] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = k;
    const dd = document.createElement("dd");
    dd.textContent = v;
    factsEl.append(dt, dd);
  }
  triviaEl.textContent = m.trivia;
  countEl.textContent = current + 1 + " of " + MASCOT_PINS.length;
}

export function mountMascotPins(parent: HTMLElement) {
  if (modal) return;
  const st = document.createElement("style");
  st.id = "mascot-pins-css";
  st.textContent = CSS;
  document.head.appendChild(st);
  modal = makeModal(parent, "mascot-pins", "Women's World Cup Mascot Pins", "Museum Shop \u00b7 Hard-enamel pin collection, 1991 \u2013 2027", "mascot-overlay");
  modal.sheet.classList.add("mascot-sheet");
  const body = document.createElement("div");
  body.className = "mascot-body";
  artEl = document.createElement("img");
  artEl.className = "mascot-art";
  const info = document.createElement("div");
  kickerEl = document.createElement("p");
  kickerEl.className = "mascot-kicker";
  nameEl = document.createElement("h3");
  nameEl.className = "mascot-name";
  factsEl = document.createElement("dl");
  factsEl.className = "mascot-facts";
  triviaEl = document.createElement("p");
  triviaEl.className = "mascot-trivia";
  const nav = document.createElement("div");
  nav.className = "mascot-nav";
  const prev = document.createElement("button");
  prev.type = "button";
  prev.textContent = "\u2039 Previous";
  const next = document.createElement("button");
  next.type = "button";
  next.textContent = "Next \u203a";
  countEl = document.createElement("span");
  prev.addEventListener("click", () => { current = (current + MASCOT_PINS.length - 1) % MASCOT_PINS.length; render(); });
  next.addEventListener("click", () => { current = (current + 1) % MASCOT_PINS.length; render(); });
  nav.append(prev, next, countEl);
  info.append(kickerEl, nameEl, factsEl, triviaEl, nav);
  body.append(artEl, info);
  modal.body.append(body);
}

export function openMascotPin(id: string) {
  if (!modal) return;
  const i = MASCOT_PINS.findIndex((m) => m.id === id);
  current = i < 0 ? 0 : i;
  render();
  modal.open();
}

export function isMascotPinsOpen(): boolean {
  return !!modal && modal.isOpen();
}
