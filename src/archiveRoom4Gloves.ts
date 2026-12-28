import * as THREE from "three";
import { bakeMuseumLightingVertexColors, type Room4JerseysBuildInput } from "./archiveRoom4Jerseys";

export interface VerifiedGlovePair {
  id: string;
  era: string;
  year: string;
  keeper: string;
  brand: string;
  model: string;
  cut: string;
  colorsLabel: string;
  verifiedSource: string;
  notes: string;
  style: {
    backhandHex: string;
    palmHex: string;
    accentHex: string;
    strapHex: string;
    fingertipHex?: string;
    tipFingers?: readonly number[]; // 0=index, 1=middle, 2=ring, 3=pinky
    brandMark: string;
  };
}

export const ROOM4_VERIFIED_GLOVES: readonly VerifiedGlovePair[] = [
  {
    id: "g-1970s-reusch-pioneer",
    era: "1970s Latex Pioneer Era",
    year: "1973–1979",
    keeper: "NASL Pioneers Era",
    brand: "Reusch",
    model: "Early Latex-Palm Match Glove",
    cut: "Classic Flat Cut",
    colorsLabel: "Cream Latex / Forest Green / Navy",
    verifiedSource: "Reusch Historical Archive (Gebhard Reusch & Sepp Maier early-1970s latex palm breakthrough)",
    notes: "Prior to the mid-1970s, American keepers like Bob Rigby (1973 SI cover) often played bare-handed or in thin cotton gloves. Gebhard Reusch's early-1970s latex-palm invention transformed goalkeeping across the NASL and world soccer.",
    style: {
      backhandHex: "#215c3a",
      palmHex: "#ede4ce",
      accentHex: "#1c2d48",
      strapHex: "#d9ceb6",
      brandMark: "REUSCH",
    },
  },
  {
    id: "g-1990s-friedel-umbro",
    era: "1990s–2000s Pro Era",
    year: "1998–2006",
    keeper: "Brad Friedel",
    brand: "Umbro",
    model: "Pro Match Flat-Palm Glove",
    cut: "Flat Palm with Heavy Backhand Embossing",
    colorsLabel: "Black / Crisp White",
    verifiedSource: "Brad Friedel Signed Black & White Umbro Match Glove Archive (Blackburn Rovers / USMNT era)",
    notes: "Heavy-padded black-and-white Umbro match gloves typical of Brad Friedel's Premier League and USMNT peak, pairing thick shock-absorbing latex backhands with a wide elastic wrist bandage.",
    style: {
      backhandHex: "#1c1e22",
      palmHex: "#f4f3ee",
      accentHex: "#f4f3ee",
      strapHex: "#1c1e22",
      brandMark: "UMBRO",
    },
  },
  {
    id: "g-2004-scurry-nike",
    era: "2004 Olympic Gold Era",
    year: "2004",
    keeper: "Briana Scurry",
    brand: "Nike",
    model: "2004 Athens Olympic Match Gloves",
    cut: "Traditional Flat / Wrap-Thumb Cut",
    colorsLabel: "White / Dark Navy Blue / Gold",
    verifiedSource: "Smithsonian NMAAHC Collection (2015.58.5a/b — Goalie gloves worn by Briana Scurry, 2004 Olympics)",
    notes: "Predominantly white with dark blue and gold backhand accents, worn by Briana Scurry during the USWNT's 2004 Athens Olympic Gold Medal triumph and preserved in the Smithsonian NMAAHC.",
    style: {
      backhandHex: "#f3f2ec",
      palmHex: "#f7f6f1",
      accentHex: "#1a2d54",
      strapHex: "#c9a043",
      fingertipHex: "#1a2d54",
      tipFingers: [0, 3],
      brandMark: "NIKE",
    },
  },
  {
    id: "g-2014-howard-vg3",
    era: "2014 World Cup Era",
    year: "2014",
    keeper: "Tim Howard",
    brand: "Nike",
    model: "Nike GK Vapor Grip 3 (Brazil 2014)",
    cut: "Patented Grip3 Wraparound Hybrid Cut",
    colorsLabel: "White / Vibrant Orange / Black",
    verifiedSource: "SoccerBible Launch Record (June 3, 2014 — Nike GK Vapor Grip 3 Brazil World Cup Colorway)",
    notes: "Mainly crisp white with signature diagonal orange tips on the middle and ring fingers, black Swoosh, ventilated finger gussets, and Grip3 latex wrapping around the thumb, index, and pinky.",
    style: {
      backhandHex: "#f6f5f0",
      palmHex: "#f8f7f2",
      accentHex: "#1d1e20",
      strapHex: "#f2f0e8",
      fingertipHex: "#f05a1e",
      tipFingers: [1, 2],
      brandMark: "NIKE",
    },
  },
  {
    id: "g-2024-turner-westcoast",
    era: "2020s Modern USMNT Era",
    year: "2022–2024",
    keeper: "Matt Turner",
    brand: "West Coast",
    model: "Quantum Turner Pro",
    cut: "Negative Hybrid with Extended Palm",
    colorsLabel: "Crimson Red / White",
    verifiedSource: "West Coast Goalkeeping Official Spec (Quantum Turner Pro, designed & worn by USMNT keeper Matt Turner)",
    notes: "Designed with USMNT goalkeeper Matt Turner: sculpted crimson-red backhand with high-relief punch zone, 4mm Pro German Monster Grip white latex palm, extended wrist palm, and negative-hybrid finger fit.",
    style: {
      backhandHex: "#c4242b",
      palmHex: "#f5f4f0",
      accentHex: "#f5f4f0",
      strapHex: "#b01e24",
      brandMark: "WEST COAST",
    },
  },
];

export function findRoom4Glove(id: string): VerifiedGlovePair | undefined {
  return ROOM4_VERIFIED_GLOVES.find((g) => g.id === id);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Unified goalkeeper-glove contour (right hand, backhand view: thumb on -x).
// Meters, y up, wrist bottom at y = 0, fingertips up.
// ---------------------------------------------------------------------------
const GLOVE_BOUNDS = { minX: -0.112, maxX: 0.074, minY: -0.004, maxY: 0.236 };

function buildGloveShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Wrist bottom-left
  s.moveTo(-0.036, 0.000);
  // Wrist left edge up to the heel of the palm
  s.quadraticCurveTo(-0.041, 0.026, -0.047, 0.052);
  // Thumb root sweeping out to the thumb
  s.bezierCurveTo(-0.062, 0.062, -0.080, 0.074, -0.092, 0.096);
  // Thumb outer edge to rounded thumb tip
  s.bezierCurveTo(-0.102, 0.114, -0.104, 0.132, -0.092, 0.142);
  s.quadraticCurveTo(-0.082, 0.148, -0.073, 0.138);
  // Inner thumb edge back down to the thumb-index web
  s.bezierCurveTo(-0.064, 0.126, -0.056, 0.116, -0.049, 0.118);
  // Index outer edge
  s.bezierCurveTo(-0.050, 0.140, -0.050, 0.166, -0.048, 0.184);
  // Index tip (rounded, slightly tapered)
  s.bezierCurveTo(-0.047, 0.202, -0.036, 0.208, -0.027, 0.203);
  s.bezierCurveTo(-0.020, 0.199, -0.019, 0.190, -0.019, 0.180);
  // Down to the index-middle gusset
  s.lineTo(-0.0185, 0.140);
  s.quadraticCurveTo(-0.0165, 0.133, -0.0145, 0.140);
  // Middle finger left edge
  s.lineTo(-0.0145, 0.196);
  s.bezierCurveTo(-0.0145, 0.216, -0.004, 0.224, 0.004, 0.219);
  s.bezierCurveTo(0.011, 0.215, 0.012, 0.206, 0.012, 0.196);
  // Middle-ring gusset
  s.lineTo(0.0125, 0.142);
  s.quadraticCurveTo(0.0145, 0.135, 0.0165, 0.142);
  // Ring finger
  s.lineTo(0.017, 0.184);
  s.bezierCurveTo(0.017, 0.202, 0.027, 0.209, 0.035, 0.204);
  s.bezierCurveTo(0.041, 0.200, 0.042, 0.192, 0.042, 0.182);
  // Ring-pinky gusset
  s.lineTo(0.0425, 0.136);
  s.quadraticCurveTo(0.0445, 0.130, 0.0465, 0.136);
  // Pinky (shorter, lower)
  s.lineTo(0.0475, 0.156);
  s.bezierCurveTo(0.048, 0.172, 0.057, 0.177, 0.063, 0.171);
  s.bezierCurveTo(0.068, 0.166, 0.068, 0.158, 0.067, 0.150);
  // Outer palm edge down to wrist
  s.bezierCurveTo(0.065, 0.124, 0.060, 0.096, 0.054, 0.072);
  s.quadraticCurveTo(0.048, 0.040, 0.040, 0.000);
  // Wrist bottom
  s.quadraticCurveTo(0.002, -0.004, -0.036, 0.000);
  s.closePath();
  return s;
}

let gloveGeoRight: THREE.BufferGeometry | null = null;
let gloveGeoLeft: THREE.BufferGeometry | null = null;

function makeGloveGeometry(mirror: boolean): THREE.BufferGeometry {
  const shape = buildGloveShape();
  const depth = 0.012;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.0035,
    bevelSegments: 3,
    curveSegments: 14,
    steps: 1,
  });
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const B = GLOVE_BOUNDS;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (mirror) x = -x;
    // Padded latex: dome the backhand slightly, palm slightly padded too
    const cx = (x - (mirror ? 0.004 : -0.004)) / 0.055;
    const cy = (y - 0.09) / 0.12;
    const dome = Math.max(0, 1 - (cx * cx + cy * cy));
    if (z > depth * 0.5) z += 0.004 * dome;
    else z -= 0.002 * dome;
    pos.setX(i, x);
    pos.setZ(i, z);
    // Planar UV over the glove bounding box (mirrored consistently for the left hand)
    const ux = mirror ? -x : x;
    uv[i * 2] = (ux - B.minX) / (B.maxX - B.minX);
    uv[i * 2 + 1] = (y - B.minY) / (B.maxY - B.minY);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (mirror) {
    // Mirroring reverses winding; flip triangle order so faces point outward
    const idx = geo.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const b = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, b);
      }
    }
  }
  geo.computeVertexNormals();
  splitGloveFaces(geo);
  bakeMuseumLightingVertexColors(geo, 0.80, 0.24);
  return geo;
}

/** Groups: 0 = backhand (+Z lid), 1 = side walls, 2 = palm (-Z lid). */
function splitGloveFaces(geo: THREE.BufferGeometry): void {
  if (!geo.getIndex()) {
    // three r170 ExtrudeGeometry is non-indexed, so without this the split bailed out and
    // both lids kept material 0: the palm-up glove showed its backhand art instead of the palm.
    const n = geo.getAttribute("position").count;
    const arr = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    for (let i = 0; i < n; i++) arr[i] = i;
    geo.setIndex(new THREE.BufferAttribute(arr, 1));
  }
  const index = geo.getIndex();
  const normal = geo.getAttribute("normal");
  if (!index) return;
  const lids = geo.groups.find((gr) => gr.materialIndex === 0);
  const sides = geo.groups.find((gr) => gr.materialIndex === 1);
  if (!lids || !sides) return;
  const back: number[] = [];
  const palm: number[] = [];
  const side: number[] = [];
  for (let i = lids.start; i < lids.start + lids.count; i++) {
    const vi = index.getX(i);
    (normal.getZ(vi) < -0.5 ? palm : back).push(vi);
  }
  for (let i = sides.start; i < sides.start + sides.count; i++) side.push(index.getX(i));
  geo.setIndex([...back, ...side, ...palm]);
  geo.clearGroups();
  geo.addGroup(0, back.length, 0);
  geo.addGroup(back.length, side.length, 1);
  geo.addGroup(back.length + side.length, palm.length, 2);
}

function getGloveGeometry(hand: "left" | "right"): THREE.BufferGeometry {
  if (hand === "right") return (gloveGeoRight ??= makeGloveGeometry(false));
  return (gloveGeoLeft ??= makeGloveGeometry(true));
}

const GTEX = 2048;
const PX = GTEX / 1024; // line widths below are authored in 1024-canvas pixels
function gx(x: number): number {
  return ((x - GLOVE_BOUNDS.minX) / (GLOVE_BOUNDS.maxX - GLOVE_BOUNDS.minX)) * GTEX;
}
function gy(y: number): number {
  return (1 - (y - GLOVE_BOUNDS.minY) / (GLOVE_BOUNDS.maxY - GLOVE_BOUNDS.minY)) * GTEX;
}

function traceGlove(g: CanvasRenderingContext2D): void {
  const pts = buildGloveShape().getPoints(40);
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(gx(p.x), gy(p.y)) : g.lineTo(gx(p.x), gy(p.y))));
  g.closePath();
}

type Pt = [number, number];

/** Polyline through glove-space points (meters). */
function gPath(g: CanvasRenderingContext2D, pts: readonly Pt[], close = false): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(gx(x), gy(y)) : g.lineTo(gx(x), gy(y))));
  if (close) g.closePath();
}

function gPoly(g: CanvasRenderingContext2D, pts: readonly Pt[], fill: string): void {
  gPath(g, pts, true);
  g.fillStyle = fill;
  g.fill();
}

function gStroke(g: CanvasRenderingContext2D, pts: readonly Pt[], color: string, w: number, close = false): void {
  gPath(g, pts, close);
  g.strokeStyle = color;
  g.lineWidth = w * PX;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.stroke();
}

/** Smooth curve through glove-space points. */
function gCurve(g: CanvasRenderingContext2D, pts: readonly Pt[], color: string, w: number): void {
  g.beginPath();
  g.moveTo(gx(pts[0][0]), gy(pts[0][1]));
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    g.quadraticCurveTo(gx(pts[i][0]), gy(pts[i][1]), gx(mx), gy(my));
  }
  const last = pts[pts.length - 1];
  g.lineTo(gx(last[0]), gy(last[1]));
  g.strokeStyle = color;
  g.lineWidth = w * PX;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.stroke();
}

/** Dashed stitching along a polyline. */
function gStitch(g: CanvasRenderingContext2D, pts: readonly Pt[], color: string, w = 1.6, dash: [number, number] = [6, 5]): void {
  g.save();
  g.setLineDash([dash[0] * PX, dash[1] * PX]);
  gStroke(g, pts, color, w);
  g.restore();
}

function gEllipse(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, fill: string, rot = 0): void {
  g.beginPath();
  g.ellipse(gx(cx), gy(cy), Math.abs(gx(cx + rx) - gx(cx)), Math.abs(gy(cy + ry) - gy(cy)), rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

interface TextOpts {
  size: number; // 1024-canvas px
  color: string;
  weight?: number;
  font?: string;
  rotate?: number; // radians, canvas space
  mirror?: boolean;
  align?: CanvasTextAlign;
  spacing?: number;
}

/** Text placed at a glove-space point. mirror pre-reverses lettering for the flipped palm-up glove. */
function gText(g: CanvasRenderingContext2D, text: string, x: number, y: number, o: TextOpts): void {
  g.save();
  g.translate(gx(x), gy(y));
  if (o.rotate) g.rotate(o.rotate);
  if (o.mirror) g.scale(-1, 1);
  g.fillStyle = o.color;
  g.textAlign = o.align ?? "center";
  g.textBaseline = "middle";
  g.font = (o.weight ?? 800) + " " + Math.round(o.size * PX) + "px " + (o.font ?? "Montserrat, Helvetica Neue, Arial, sans-serif");
  if (o.spacing) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = o.spacing * PX + "px";
  g.fillText(text, 0, 0);
  g.restore();
}

/** Nike-style swoosh centred near (cx, cy), length len (meters). */
function drawSwoosh(g: CanvasRenderingContext2D, cx: number, cy: number, len: number, color: string, rot = 0): void {
  g.save();
  g.translate(gx(cx), gy(cy));
  g.rotate(rot);
  const s = (len / 0.05) * PX * 1.9;
  g.scale(s, s);
  g.beginPath();
  g.moveTo(-46, -6);
  g.bezierCurveTo(-30, 14, -8, 20, 14, 10);
  g.bezierCurveTo(30, 2, 42, -14, 50, -30);
  g.bezierCurveTo(34, -12, 18, -2, 2, 0);
  g.bezierCurveTo(-14, 2, -30, -2, -46, -6);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.restore();
}

/** Umbro double-diamond mark. */
function drawUmbroDiamond(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, color: string, rot = 0): void {
  g.save();
  g.translate(gx(cx), gy(cy));
  g.rotate(rot);
  const W = Math.abs(gx(cx + w) - gx(cx));
  const H = W * 0.62;
  g.strokeStyle = color;
  g.lineJoin = "miter";
  g.lineWidth = W * 0.11;
  g.beginPath();
  g.moveTo(0, -H); g.lineTo(W, 0); g.lineTo(0, H); g.lineTo(-W, 0); g.closePath();
  g.stroke();
  g.lineWidth = W * 0.09;
  const k = 0.46;
  g.beginPath();
  g.moveTo(0, -H * k); g.lineTo(W * k, 0); g.lineTo(0, H * k); g.lineTo(-W * k, 0); g.closePath();
  g.stroke();
  g.restore();
}

/** West Coast swirl roundel: ring with an inner wave. */
function drawSwirlRoundel(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, ring: string, fill: string | null): void {
  const R = Math.abs(gx(cx + r) - gx(cx));
  if (fill) {
    g.beginPath(); g.arc(gx(cx), gy(cy), R, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
  }
  g.beginPath(); g.arc(gx(cx), gy(cy), R * 0.86, 0, Math.PI * 2);
  g.strokeStyle = ring; g.lineWidth = R * 0.13; g.stroke();
  g.save();
  g.translate(gx(cx), gy(cy));
  g.beginPath();
  g.moveTo(-R * 0.55, R * 0.18);
  g.bezierCurveTo(-R * 0.35, -R * 0.55, R * 0.25, -R * 0.62, R * 0.5, -R * 0.2);
  g.bezierCurveTo(R * 0.2, -R * 0.42, -R * 0.12, -R * 0.25, -R * 0.2, R * 0.05);
  g.bezierCurveTo(-R * 0.26, R * 0.3, -R * 0.05, R * 0.5, R * 0.2, R * 0.42);
  g.bezierCurveTo(-R * 0.2, R * 0.66, -R * 0.62, R * 0.5, -R * 0.55, R * 0.18);
  g.closePath();
  g.fillStyle = ring;
  g.fill();
  g.restore();
}

// Finger centre lines (right-hand contour, thumb on -x): [x, baseY, tipY, halfWidth]
const FINGERS: readonly [number, number, number, number][] = [
  [-0.0345, 0.140, 0.205, 0.0150], // index
  [-0.0010, 0.142, 0.221, 0.0135], // middle
  [0.0295, 0.142, 0.206, 0.0128], // ring
  [0.0570, 0.136, 0.174, 0.0105], // pinky
];

/** Clip to one finger's column. */
function clipFinger(g: CanvasRenderingContext2D, fi: number, extra = 0.002): void {
  const [x, y0, y1, hw] = FINGERS[fi];
  g.beginPath();
  g.rect(gx(x - hw - extra), gy(y1 + 0.012), gx(x + hw + extra) - gx(x - hw - extra), gy(y0 - 0.01) - gy(y1 + 0.012));
  g.clip();
}

function fingerRibs(g: CanvasRenderingContext2D, fi: number, color: string, w: number, step: number, from = 0, to = 1): void {
  const [x, y0, y1, hw] = FINGERS[fi];
  g.save();
  clipFinger(g, fi);
  for (let t = from; t <= to; t += step) {
    const y = y0 + (y1 - y0) * t;
    gStroke(g, [[x - hw - 0.004, y - 0.0015], [x + hw + 0.004, y + 0.0015]], color, w);
  }
  g.restore();
}

/** Latex foam grain: fine speckles. */
function latexGrain(g: CanvasRenderingContext2D, alpha: number, dark = true): void {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = dark ? "rgba(0,0,0," + alpha + ")" : "rgba(255,255,255," + alpha + ")";
  const n = Math.round(9000 * (GTEX / 1024) ** 2 / 4);
  for (let i = 0; i < n; i++) {
    const x = rnd() * GTEX, y = rnd() * GTEX;
    g.fillRect(x, y, 1.6 * PX * 0.7, 1.6 * PX * 0.7);
  }
}

function softShade(g: CanvasRenderingContext2D, inner: string, outer: string): void {
  const hl = g.createRadialGradient(gx(-0.004), gy(0.1), 30 * PX, gx(-0.004), gy(0.1), 520 * PX);
  hl.addColorStop(0, inner);
  hl.addColorStop(1, outer);
  g.fillStyle = hl;
  g.fillRect(0, 0, GTEX, GTEX);
}

/** Perforated mesh breathability panel: rows of small holes. */
function meshPanel(g: CanvasRenderingContext2D, pts: readonly Pt[], base: string, hole: string, step = 0.0042): void {
  g.save();
  gPath(g, pts, true);
  g.clip();
  g.fillStyle = base;
  g.fill();
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let row = 0;
  for (let y = y0; y <= y1; y += step * 0.87, row++) {
    for (let x = x0 + (row % 2) * step * 0.5; x <= x1; x += step) {
      gEllipse(g, x, y, 0.0012, 0.0012, hole);
    }
  }
  g.restore();
  gStroke(g, pts, "rgba(0,0,0,0.28)", 1.4, true);
}

/** Edge seam + stitching around the whole glove outline. */
function edgeSeam(g: CanvasRenderingContext2D, seam: string, stitch: string): void {
  traceGlove(g);
  g.strokeStyle = seam;
  g.lineWidth = 5 * PX;
  g.stroke();
  g.save();
  g.setLineDash([6 * PX, 5 * PX]);
  traceGlove(g);
  g.strokeStyle = stitch;
  g.lineWidth = 1.8 * PX;
  g.stroke();
  g.restore();
}

// Finger gusset seams between fingers (inner edges), used for stitching detail.
const GUSSET_SEAMS: readonly (readonly Pt[])[] = [
  [[-0.0188, 0.140], [-0.0188, 0.184]],
  [[-0.0143, 0.140], [-0.0143, 0.198]],
  [[0.0123, 0.142], [0.0123, 0.198]],
  [[0.0168, 0.142], [0.0168, 0.186]],
  [[0.0423, 0.136], [0.0423, 0.184]],
  [[0.0468, 0.136], [0.0468, 0.152]],
];

// ---------------------------------------------------------------------------
// BACKHAND designs, one per verified era glove.
// ---------------------------------------------------------------------------

function backReusch1970s(g: CanvasRenderingContext2D, m: boolean): void {
  // Early latex-palm era: padded foam backhand in forest green with navy side panels.
  g.fillStyle = "#215c3a";
  g.fillRect(0, 0, GTEX, GTEX);
  // Navy outer-palm panel and thumb base
  gPoly(g, [[0.040, -0.01], [0.080, -0.01], [0.080, 0.19], [0.056, 0.19], [0.050, 0.13], [0.044, 0.06]], "#1c2d48");
  gPoly(g, [[-0.12, 0.05], [-0.05, 0.05], [-0.046, 0.10], [-0.07, 0.125], [-0.12, 0.15]], "#1c2d48");
  softShade(g, "rgba(255,255,255,0.12)", "rgba(0,0,0,0.14)");
  latexGrain(g, 0.05);
  // Quilted padding: diamond stitch across the back of the hand
  g.save();
  g.beginPath(); g.rect(gx(-0.05), gy(0.135), gx(0.05) - gx(-0.05), gy(0.045) - gy(0.135)); g.clip();
  for (let k = -8; k <= 8; k++) {
    gStitch(g, [[-0.06 + k * 0.014, 0.04], [0.02 + k * 0.014, 0.14]], "rgba(236,228,206,0.55)", 1.5, [4, 3]);
    gStitch(g, [[-0.06 + k * 0.014, 0.14], [0.02 + k * 0.014, 0.04]], "rgba(236,228,206,0.55)", 1.5, [4, 3]);
  }
  g.restore();
  // Finger panel seams
  for (const [x, y0, y1, hw] of FINGERS) {
    gStitch(g, [[x - hw + 0.003, y0], [x - hw + 0.003, y1 - 0.012]], "rgba(236,228,206,0.5)", 1.4, [4, 3]);
    gStitch(g, [[x + hw - 0.003, y0], [x + hw - 0.003, y1 - 0.012]], "rgba(236,228,206,0.5)", 1.4, [4, 3]);
  }
  // Thumb seam
  gStitch(g, [[-0.052, 0.112], [-0.078, 0.128]], "rgba(236,228,206,0.5)", 1.4, [4, 3]);
  // Cream knitted wrist cuff with navy stripes (1970s style)
  g.fillStyle = "#e6dcc4";
  g.fillRect(0, gy(0.046), GTEX, gy(-0.01) - gy(0.046));
  g.fillStyle = "#1c2d48";
  g.fillRect(0, gy(0.040), GTEX, gy(0.035) - gy(0.040));
  g.fillRect(0, gy(0.006), GTEX, gy(0.001) - gy(0.006));
  g.strokeStyle = "rgba(0,0,0,0.10)";
  g.lineWidth = 1.2 * PX;
  for (let x = 0; x < GTEX; x += 5 * PX) { g.beginPath(); g.moveTo(x, gy(0.046)); g.lineTo(x, gy(-0.01)); g.stroke(); }
  gStroke(g, [[-0.12, 0.046], [0.08, 0.046]], "rgba(0,0,0,0.35)", 2);
  // Small period wordmark on the backhand
  gText(g, "REUSCH", 0.000, 0.058, { size: 22, color: "#ece4ce", weight: 800, spacing: 3, mirror: m });
}

function backFriedelUmbro(g: CanvasRenderingContext2D, m: boolean): void {
  // Black backhand with white ribbed finger spines, white-outlined Umbro diamond, "umbro" on the pinky.
  g.fillStyle = "#15171b";
  g.fillRect(0, 0, GTEX, GTEX);
  softShade(g, "rgba(255,255,255,0.07)", "rgba(0,0,0,0.18)");
  // White ribbed spines on index, middle and ring fingers
  for (const fi of [0, 1, 2]) {
    const [x, y0, y1, hw] = FINGERS[fi];
    g.save();
    clipFinger(g, fi, 0.0);
    g.fillStyle = "#f1f0ea";
    g.fillRect(gx(x - hw + 0.0022), gy(y1 + 0.01), gx(x + hw - 0.0022) - gx(x - hw + 0.0022), gy(y0 - 0.004) - gy(y1 + 0.01));
    g.restore();
    fingerRibs(g, fi, "rgba(120,120,116,0.55)", 1.6, 0.075, 0.06, 0.96);
    fingerRibs(g, fi, "rgba(255,255,255,0.9)", 1.0, 0.075, 0.085, 0.96);
  }
  // Thumb: black with a thin white edge line
  gStitch(g, [[-0.098, 0.104], [-0.092, 0.136]], "rgba(255,255,255,0.35)", 1.4, [5, 4]);
  // Panel seams on the back of the hand
  gStroke(g, [[-0.046, 0.128], [-0.020, 0.118], [0.010, 0.124], [0.044, 0.118]], "rgba(255,255,255,0.22)", 1.6);
  gStroke(g, [[0.040, 0.130], [0.034, 0.080], [0.030, 0.046]], "rgba(255,255,255,0.25)", 1.6);
  // Umbro diamond, white outline, sitting on the black backhand toward the outer palm
  drawUmbroDiamond(g, 0.012, 0.094, 0.020, "#f1f0ea", -0.35);
  // "umbro" down the pinky
  g.save();
  clipFinger(g, 3, 0.001);
  gText(g, "umbro", 0.0575, 0.156, { size: 19, color: "#f1f0ea", weight: 800, rotate: Math.PI / 2, mirror: m });
  g.restore();
  // Wrist: black band, white strap with diagonal ribs and grip dots, black pull tab to the side
  g.fillStyle = "#101114";
  g.fillRect(0, gy(0.050), GTEX, gy(-0.01) - gy(0.050));
  g.fillStyle = "#ecebe5";
  g.fillRect(0, gy(0.043), GTEX, gy(0.004) - gy(0.043));
  for (let k = -3; k < 12; k++) {
    gStroke(g, [[-0.12 + k * 0.018, 0.006], [-0.10 + k * 0.018, 0.041]], "rgba(170,170,165,0.75)", 3.2);
  }
  g.fillStyle = "rgba(40,40,44,0.55)";
  for (let y = 0.008; y < 0.041; y += 0.0055) for (let x = -0.112; x < -0.07; x += 0.0055) gEllipse(g, x + ((Math.round(y * 1000) % 2) * 0.0027), y, 0.0011, 0.0011, "rgba(40,40,44,0.55)");
  gStroke(g, [[-0.12, 0.043], [0.08, 0.043]], "rgba(255,255,255,0.35)", 1.5);
  gStroke(g, [[-0.12, 0.004], [0.08, 0.004]], "rgba(0,0,0,0.45)", 1.5);
  // pull tab
  gPoly(g, [[0.040, 0.040], [0.074, 0.034], [0.074, 0.012], [0.040, 0.008]], "#101114");
}

function backScurryNike(g: CanvasRenderingContext2D, m: boolean): void {
  // Predominantly white with dark blue and gold decoration; dark blue swoosh; gold "BioAlign Technology" script.
  g.fillStyle = "#f1efe6";
  g.fillRect(0, 0, GTEX, GTEX);
  softShade(g, "rgba(255,255,255,0.18)", "rgba(90,80,60,0.10)");
  latexGrain(g, 0.035);
  const NAVY = "#1b2f5b", GOLD = "#c9a23f";
  // Gold + navy sweep along the thumb and outer index
  gPoly(g, [[-0.112, 0.088], [-0.094, 0.080], [-0.070, 0.118], [-0.052, 0.150], [-0.050, 0.206], [-0.060, 0.206], [-0.066, 0.160], [-0.086, 0.140], [-0.104, 0.136], [-0.112, 0.120]], GOLD);
  gPoly(g, [[-0.112, 0.100], [-0.098, 0.094], [-0.078, 0.124], [-0.062, 0.150], [-0.058, 0.150], [-0.074, 0.128], [-0.094, 0.112], [-0.112, 0.116]], NAVY);
  // Navy panel on the outer pinky side with gold piping
  gPoly(g, [[0.050, 0.176], [0.080, 0.176], [0.080, 0.040], [0.056, 0.040], [0.050, 0.090], [0.046, 0.140]], NAVY);
  gCurve(g, [[0.048, 0.176], [0.044, 0.140], [0.048, 0.090], [0.054, 0.040]], GOLD, 4);
  // Gold piping tracing the finger spines
  for (const fi of [0, 1, 2, 3]) {
    const [x, y0, y1, hw] = FINGERS[fi];
    gCurve(g, [[x - hw + 0.003, y0 + 0.004], [x - hw + 0.002, (y0 + y1) / 2], [x - hw + 0.004, y1 - 0.012]], GOLD, 2.2);
    gCurve(g, [[x + hw - 0.003, y0 + 0.004], [x + hw - 0.002, (y0 + y1) / 2], [x + hw - 0.004, y1 - 0.012]], GOLD, 2.2);
  }
  // Navy accent flashes on the index and pinky fingertips (existing exhibit cue)
  for (const fi of [0, 3]) {
    const [x, , y1, hw] = FINGERS[fi];
    g.save(); clipFinger(g, fi);
    gPoly(g, [[x - hw - 0.003, y1 - 0.012], [x + hw + 0.003, y1 - 0.004], [x + hw + 0.003, y1 + 0.02], [x - hw - 0.003, y1 + 0.02]], NAVY);
    g.restore();
  }
  // Embossed finger channels
  for (const [x, y0, y1] of FINGERS) {
    gCurve(g, [[x, y0 + 0.012], [x, (y0 + y1) / 2], [x, y1 - 0.022]], "rgba(120,110,90,0.22)", 1.6);
  }
  // Dark blue Nike swoosh on the back of the hand
  drawSwoosh(g, -0.004, 0.104, 0.050, NAVY, -0.25);
  // Gold script near the thumb joint
  gText(g, "BioAlign Technology", -0.030, 0.074, { size: 11, color: "#b08c2e", weight: 600, font: "Georgia, 'Times New Roman', serif", rotate: -0.55, mirror: m });
  // Grey fabric at the thumb joint and wrist
  gPoly(g, [[-0.056, 0.112], [-0.046, 0.104], [-0.044, 0.122], [-0.054, 0.128]], "#a7a7a4");
  // Cream velcro wristband with a gold-and-navy "1"
  g.fillStyle = "#e9e4d6";
  g.fillRect(0, gy(0.044), GTEX, gy(-0.01) - gy(0.044));
  g.fillStyle = "#a7a7a4";
  g.fillRect(0, gy(0.046), GTEX, gy(0.043) - gy(0.046));
  gStroke(g, [[-0.12, 0.044], [0.08, 0.044]], "rgba(0,0,0,0.25)", 1.5);
  gStitch(g, [[-0.12, 0.040], [0.08, 0.040]], "rgba(90,80,60,0.45)", 1.3);
  gStitch(g, [[-0.12, 0.002], [0.08, 0.002]], "rgba(90,80,60,0.45)", 1.3);
  gText(g, "1", 0.004, 0.022, { size: 30, color: GOLD, weight: 800, mirror: m });
  g.save();
  g.translate(1.2 * PX, 1.2 * PX);
  gText(g, "1", 0.004, 0.022, { size: 30, color: NAVY, weight: 800, mirror: m });
  g.restore();
  // Pull tab at the strap end
  gPoly(g, [[0.040, 0.040], [0.070, 0.036], [0.070, 0.012], [0.040, 0.008]], "#d9d2c0");
  gStroke(g, [[0.040, 0.040], [0.070, 0.036], [0.070, 0.012], [0.040, 0.008]], "rgba(0,0,0,0.25)", 1.2);
}

function backHowardVG3(g: CanvasRenderingContext2D, m: boolean): void {
  // Crisp white backhand, black swoosh, orange finger spines on middle and ring fingers, grey mesh gussets.
  g.fillStyle = "#f5f4ef";
  g.fillRect(0, 0, GTEX, GTEX);
  softShade(g, "rgba(255,255,255,0.2)", "rgba(80,80,80,0.10)");
  latexGrain(g, 0.03);
  const ORANGE = "#f05a1e", BLACK = "#1d1e20", GREY = "#c9ccd0";
  // Grey mesh breathability gussets between fingers and at the thumb web
  meshPanel(g, [[-0.0205, 0.136], [-0.0125, 0.136], [-0.0125, 0.176], [-0.0205, 0.176]], "#d5d7da", "#7d8288", 0.0036);
  meshPanel(g, [[0.0110, 0.138], [0.0185, 0.138], [0.0185, 0.172], [0.0110, 0.172]], "#d5d7da", "#7d8288", 0.0036);
  meshPanel(g, [[0.0410, 0.132], [0.0480, 0.132], [0.0480, 0.160], [0.0410, 0.160]], "#d5d7da", "#7d8288", 0.0036);
  meshPanel(g, [[-0.056, 0.104], [-0.046, 0.100], [-0.044, 0.120], [-0.054, 0.126]], "#d5d7da", "#7d8288", 0.0036);
  // Orange spines on middle and ring fingers (rounded tabs with punch holes)
  for (const fi of [1, 2]) {
    const [x, y0, y1, hw] = FINGERS[fi];
    g.save();
    clipFinger(g, fi, 0.0);
    const w = hw - 0.0025;
    g.beginPath();
    const top = y1 - 0.004, bot = y0 + 0.004;
    g.moveTo(gx(x - w), gy(bot));
    g.lineTo(gx(x - w), gy(top - 0.012));
    g.quadraticCurveTo(gx(x - w), gy(top), gx(x), gy(top));
    g.quadraticCurveTo(gx(x + w), gy(top), gx(x + w), gy(top - 0.012));
    g.lineTo(gx(x + w), gy(bot));
    g.closePath();
    g.fillStyle = ORANGE;
    g.fill();
    g.strokeStyle = "rgba(120,40,10,0.55)";
    g.lineWidth = 1.4 * PX;
    g.setLineDash([3 * PX, 2.5 * PX]);
    g.stroke();
    g.setLineDash([]);
    for (let k = 0; k < 4; k++) {
      const y = bot + 0.012 + k * 0.012;
      gEllipse(g, x - w * 0.45, y, 0.0016, 0.0016, "rgba(90,30,8,0.55)");
      gEllipse(g, x + w * 0.45, y, 0.0016, 0.0016, "rgba(90,30,8,0.55)");
    }
    g.restore();
  }
  // Panel lines on the back of the hand
  gStroke(g, [[-0.046, 0.130], [-0.020, 0.124], [0.012, 0.128], [0.046, 0.122]], "rgba(60,60,60,0.28)", 1.6);
  gStitch(g, [[-0.046, 0.127], [-0.020, 0.121], [0.012, 0.125], [0.046, 0.119]], "rgba(60,60,60,0.35)", 1.2, [4, 3]);
  for (const s of GUSSET_SEAMS) gStitch(g, s, "rgba(60,60,60,0.35)", 1.1, [3, 3]);
  // Black Nike swoosh
  drawSwoosh(g, -0.006, 0.098, 0.046, BLACK, -0.2);
  gText(g, "VAPOR GRIP 3", 0.020, 0.066, { size: 9, color: "rgba(40,40,44,0.8)", weight: 700, spacing: 1, rotate: -0.1, mirror: m });
  void GREY;
  // White wrap strap with a black-edged pull tab
  g.fillStyle = "#eeece5";
  g.fillRect(0, gy(0.046), GTEX, gy(-0.01) - gy(0.046));
  gStroke(g, [[-0.12, 0.046], [0.08, 0.046]], "rgba(0,0,0,0.30)", 1.6);
  gStitch(g, [[-0.12, 0.041], [0.08, 0.041]], "rgba(80,80,80,0.45)", 1.2);
  gStitch(g, [[-0.12, 0.003], [0.08, 0.003]], "rgba(80,80,80,0.45)", 1.2);
  // hook-and-loop texture patch
  g.fillStyle = "rgba(150,150,150,0.18)";
  g.fillRect(gx(-0.034), gy(0.038), gx(0.030) - gx(-0.034), gy(0.008) - gy(0.038));
  gPoly(g, [[0.038, 0.042], [0.072, 0.038], [0.072, 0.012], [0.038, 0.008]], "#f7f6f1");
  gStroke(g, [[0.038, 0.042], [0.072, 0.038], [0.072, 0.012], [0.038, 0.008]], BLACK, 1.6);
  g.fillStyle = ORANGE;
  g.fillRect(gx(0.064), gy(0.037), gx(0.070) - gx(0.064), gy(0.013) - gy(0.037));
}

function backTurnerWestCoast(g: CanvasRenderingContext2D, m: boolean): void {
  // Crimson backhand with sculpted punch-zone panels, white swirl roundel, WEST COAST on the index, signature on the pinky.
  const RED = "#c4242b", DARK = "#8f161c", WHITE = "#f5f4f0";
  g.fillStyle = RED;
  g.fillRect(0, 0, GTEX, GTEX);
  softShade(g, "rgba(255,255,255,0.12)", "rgba(40,0,0,0.20)");
  latexGrain(g, 0.05);
  // Raised punch-zone panels on each finger (stitched outlines, slightly darker inset)
  for (let fi = 0; fi < 4; fi++) {
    const [x, y0, y1, hw] = FINGERS[fi];
    g.save();
    clipFinger(g, fi, 0.0);
    const w = hw - 0.0028;
    const panel: Pt[] = [[x - w, y0 + 0.004], [x - w, y1 - 0.016], [x, y1 - 0.006], [x + w, y1 - 0.016], [x + w, y0 + 0.004]];
    gPoly(g, panel, "#cc2a31");
    gStroke(g, panel, DARK, 1.8);
    gStitch(g, panel, "rgba(255,210,210,0.55)", 1.1, [3, 3]);
    // diagonal punch ridges
    for (let k = 0; k < 3; k++) {
      const y = y0 + 0.012 + k * 0.013;
      gStroke(g, [[x - w, y], [x + w, y + 0.006]], "rgba(90,10,14,0.45)", 1.6);
    }
    g.restore();
  }
  // Mesh breathability between fingers
  meshPanel(g, [[-0.0205, 0.136], [-0.0125, 0.136], [-0.0125, 0.170], [-0.0205, 0.170]], "#7a1218", "#3a0608", 0.0034);
  meshPanel(g, [[0.0110, 0.138], [0.0185, 0.138], [0.0185, 0.168], [0.0110, 0.168]], "#7a1218", "#3a0608", 0.0034);
  // Back-of-hand punch zone: angular panels around the roundel
  const punch: Pt[] = [[-0.040, 0.124], [-0.020, 0.136], [0.016, 0.134], [0.040, 0.120], [0.034, 0.070], [0.000, 0.056], [-0.034, 0.070]];
  gPoly(g, punch, "#cb2830");
  gStroke(g, punch, DARK, 2.2, true);
  gStitch(g, punch, "rgba(255,210,210,0.5)", 1.1, [3, 3]);
  gPoly(g, [[-0.034, 0.070], [0.000, 0.056], [0.034, 0.070], [0.026, 0.050], [-0.026, 0.050]], "#b81f26");
  gStroke(g, [[-0.034, 0.070], [0.000, 0.056], [0.034, 0.070]], DARK, 1.8);
  drawSwirlRoundel(g, -0.002, 0.098, 0.019, WHITE, "#b21f26");
  // WEST COAST vertically along the index finger
  g.save();
  clipFinger(g, 0, 0.0);
  gText(g, "WEST COAST", -0.0345, 0.172, { size: 15, color: WHITE, weight: 800, rotate: -Math.PI / 2, spacing: 1, mirror: m });
  g.restore();
  // Signature on the pinky
  g.save();
  clipFinger(g, 3, 0.001);
  gText(g, "M. Turner", 0.0575, 0.156, { size: 9, color: WHITE, weight: 500, font: "'Segoe Script', 'Brush Script MT', cursive", rotate: -Math.PI / 2, mirror: m });
  g.restore();
  // Thumb edge stitch
  gStitch(g, [[-0.094, 0.100], [-0.090, 0.136]], "rgba(255,210,210,0.5)", 1.2, [3, 3]);
  // Red wrist strap with hook-and-loop pad and pull tab with swirl
  g.fillStyle = "#b01e24";
  g.fillRect(0, gy(0.048), GTEX, gy(-0.01) - gy(0.048));
  gStroke(g, [[-0.12, 0.048], [0.08, 0.048]], DARK, 2);
  gPoly(g, [[-0.030, 0.040], [0.030, 0.040], [0.028, 0.008], [-0.028, 0.008]], "#9c1a20");
  gStroke(g, [[-0.030, 0.040], [0.030, 0.040], [0.028, 0.008], [-0.028, 0.008]], DARK, 1.6, true);
  g.fillStyle = "rgba(255,255,255,0.10)";
  for (let y = 0.011; y < 0.038; y += 0.004) for (let x = -0.026; x < 0.027; x += 0.004) g.fillRect(gx(x), gy(y), 1.4 * PX, 1.4 * PX);
  gStitch(g, [[-0.12, 0.044], [0.08, 0.044]], "rgba(255,210,210,0.5)", 1.2);
  gPoly(g, [[0.040, 0.044], [0.072, 0.040], [0.072, 0.010], [0.040, 0.006]], "#c4242b");
  gStroke(g, [[0.040, 0.044], [0.072, 0.040], [0.072, 0.010], [0.040, 0.006]], DARK, 1.4);
  drawSwirlRoundel(g, 0.057, 0.025, 0.007, WHITE, null);
}

function drawGloveBackhandTexture(gl: VerifiedGlovePair, mirrorText = false): THREE.CanvasTexture {
  const [c, g] = makeCanvas(GTEX, GTEX);
  g.fillStyle = gl.style.backhandHex;
  g.fillRect(0, 0, GTEX, GTEX);
  g.save();
  traceGlove(g);
  g.clip();
  switch (gl.id) {
    case "g-1970s-reusch-pioneer": backReusch1970s(g, mirrorText); break;
    case "g-1990s-friedel-umbro": backFriedelUmbro(g, mirrorText); break;
    case "g-2004-scurry-nike": backScurryNike(g, mirrorText); break;
    case "g-2014-howard-vg3": backHowardVG3(g, mirrorText); break;
    case "g-2024-turner-westcoast": backTurnerWestCoast(g, mirrorText); break;
    default: backReusch1970s(g, mirrorText);
  }
  g.restore();
  const dark = gl.id === "g-1990s-friedel-umbro" || gl.id === "g-2024-turner-westcoast" || gl.id === "g-1970s-reusch-pioneer";
  edgeSeam(g, "rgba(0,0,0,0.38)", dark ? "rgba(255,255,255,0.32)" : "rgba(70,60,50,0.40)");
  return toTexture(c);
}

// ---------------------------------------------------------------------------
// PALM designs.
// ---------------------------------------------------------------------------

function palmLatexBase(g: CanvasRenderingContext2D, color: string): void {
  g.fillStyle = color;
  g.fillRect(0, 0, GTEX, GTEX);
  latexGrain(g, 0.04);
  // latex grip texture: faint horizontal tooth
  g.fillStyle = "rgba(0,0,0,0.022)";
  for (let y = 0; y < GTEX; y += 5 * PX) g.fillRect(0, y, GTEX, 1.2 * PX);
  // Palm flex lines
  gCurve(g, [[-0.044, 0.112], [0.0, 0.092], [0.050, 0.104]], "rgba(0,0,0,0.11)", 3);
  gCurve(g, [[-0.040, 0.080], [-0.010, 0.060], [0.020, 0.046]], "rgba(0,0,0,0.10)", 3);
  gCurve(g, [[-0.046, 0.120], [-0.020, 0.080], [0.030, 0.052]], "rgba(0,0,0,0.09)", 3);
  for (const [x, y0] of FINGERS) {
    for (const dy of [0.018, 0.038]) gStroke(g, [[x - 0.009, y0 + dy], [x + 0.009, y0 + dy]], "rgba(0,0,0,0.10)", 2.4);
  }
  const eg = g.createRadialGradient(gx(0), gy(0.1), 200 * PX, gx(0), gy(0.1), 560 * PX);
  eg.addColorStop(0, "rgba(255,255,255,0.06)");
  eg.addColorStop(1, "rgba(0,0,0,0.10)");
  g.fillStyle = eg;
  g.fillRect(0, 0, GTEX, GTEX);
}

/** Latex wrap visible around the finger edges on the palm side. */
function palmEdgeWrap(g: CanvasRenderingContext2D, color: string, w: number): void {
  traceGlove(g);
  g.strokeStyle = color;
  g.lineWidth = w * PX;
  g.stroke();
}

function palmStrap(g: CanvasRenderingContext2D, color: string, edge: string, top = 0.044): void {
  g.fillStyle = color;
  g.fillRect(0, gy(top), GTEX, gy(-0.01) - gy(top));
  gStroke(g, [[-0.12, top], [0.08, top]], edge, 1.8);
  gStitch(g, [[-0.12, top - 0.005], [0.08, top - 0.005]], edge, 1.2);
}

function drawGlovePalmTexture(gl: VerifiedGlovePair): THREE.CanvasTexture {
  const [c, g] = makeCanvas(GTEX, GTEX);
  const st = gl.style;
  g.save();
  traceGlove(g);
  g.clip();
  palmLatexBase(g, st.palmHex);
  switch (gl.id) {
    case "g-1970s-reusch-pioneer": {
      // Cream latex palm, early flat palm, simple stitched finger seams, cream knitted cuff with navy stripes
      palmEdgeWrap(g, "rgba(33,92,58,0.55)", 7);
      for (const s of GUSSET_SEAMS) gStitch(g, s, "rgba(60,50,40,0.45)", 1.3, [4, 3]);
      g.fillStyle = "#e6dcc4";
      g.fillRect(0, gy(0.046), GTEX, gy(-0.01) - gy(0.046));
      g.fillStyle = "#1c2d48";
      g.fillRect(0, gy(0.040), GTEX, gy(0.035) - gy(0.040));
      g.fillRect(0, gy(0.006), GTEX, gy(0.001) - gy(0.006));
      gStroke(g, [[-0.12, 0.046], [0.08, 0.046]], "rgba(0,0,0,0.35)", 2);
      break;
    }
    case "g-1990s-friedel-umbro": {
      // Cream latex palm with black finger-edge binding, black wrist, white ribbed wrap strap
      palmEdgeWrap(g, "#15171b", 8);
      g.fillStyle = "#101114";
      g.fillRect(0, gy(0.050), GTEX, gy(-0.01) - gy(0.050));
      g.fillStyle = "#ecebe5";
      g.fillRect(0, gy(0.043), GTEX, gy(0.004) - gy(0.043));
      for (let k = -3; k < 12; k++) gStroke(g, [[-0.12 + k * 0.018, 0.006], [-0.10 + k * 0.018, 0.041]], "rgba(170,170,165,0.75)", 3.2);
      gStroke(g, [[-0.12, 0.043], [0.08, 0.043]], "rgba(0,0,0,0.45)", 1.5);
      break;
    }
    case "g-2004-scurry-nike": {
      // Smithsonian: palms completely white; grey fabric at the wrist
      palmEdgeWrap(g, "rgba(201,162,63,0.55)", 5);
      palmStrap(g, "#e9e4d6", "rgba(0,0,0,0.25)");
      g.fillStyle = "#a7a7a4";
      g.fillRect(0, gy(0.046), GTEX, gy(0.043) - gy(0.046));
      break;
    }
    case "g-2014-howard-vg3": {
      // White Grip3 latex wrapping around thumb, index and pinky
      palmEdgeWrap(g, "rgba(190,190,186,0.9)", 6);
      for (const fi of [0, 3]) {
        const [x, y0, y1, hw] = FINGERS[fi];
        g.save(); clipFinger(g, fi);
        g.strokeStyle = "rgba(150,150,146,0.7)"; g.lineWidth = 5 * PX;
        g.strokeRect(gx(x - hw), gy(y1 + 0.01), gx(x + hw) - gx(x - hw), gy(y0) - gy(y1 + 0.01));
        g.restore();
      }
      palmStrap(g, "#eeece5", "rgba(0,0,0,0.30)", 0.046);
      g.fillStyle = "rgba(150,150,150,0.16)";
      g.fillRect(gx(-0.034), gy(0.038), gx(0.030) - gx(-0.034), gy(0.008) - gy(0.038));
      break;
    }
    case "g-2024-turner-westcoast": {
      // White latex palm, crimson negative-hybrid gussets and fingertip caps, cream extended-palm strap
      palmEdgeWrap(g, "#c4242b", 7);
      for (let fi = 0; fi < 4; fi++) {
        const [x, , y1, hw] = FINGERS[fi];
        g.save(); clipFinger(g, fi, 0.001);
        g.fillStyle = "#c4242b";
        g.fillRect(gx(x - hw - 0.003), gy(y1 + 0.02), gx(x + hw + 0.003) - gx(x - hw - 0.003), gy(y1 - 0.012) - gy(y1 + 0.02));
        g.restore();
      }
      // thumb tip cap
      gPoly(g, [[-0.112, 0.128], [-0.080, 0.128], [-0.074, 0.150], [-0.112, 0.150]], "#c4242b");
      for (const s of GUSSET_SEAMS) gStitch(g, s, "rgba(120,20,24,0.55)", 1.2, [3, 3]);
      // cream extended palm strap with swirl roundel and STAND YOUR GROUND
      g.fillStyle = "#f1efe6";
      g.fillRect(0, gy(0.050), GTEX, gy(-0.01) - gy(0.050));
      gStroke(g, [[-0.12, 0.050], [0.08, 0.050]], "rgba(120,20,24,0.45)", 1.6);
      gStitch(g, [[-0.034, 0.046], [-0.034, 0.000]], "rgba(120,20,24,0.4)", 1.1, [3, 3]);
      gStitch(g, [[0.036, 0.046], [0.036, 0.000]], "rgba(120,20,24,0.4)", 1.1, [3, 3]);
      gText(g, "STAND YOUR GROUND", 0.001, 0.036, { size: 8, color: "#1d1e20", weight: 700, spacing: 0.5 });
      drawSwirlRoundel(g, 0.001, 0.017, 0.011, "#1d1e20", null);
      break;
    }
  }
  g.restore();
  traceGlove(g);
  g.strokeStyle = "rgba(0,0,0,0.30)";
  g.lineWidth = 5 * PX;
  g.stroke();
  return toTexture(c);
}

function drawGlovePlaqueTexture(gl: VerifiedGlovePair): THREE.CanvasTexture {
  const W = 512, H = 192;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#f5eee0";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 5;
  g.strokeRect(8, 8, W - 16, H - 16);

  g.fillStyle = "#2b2018";
  g.fillRect(8, 8, W - 16, 42);
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#e3c584";
  g.font = "700 18px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(gl.year + "  ·  " + gl.brand.toUpperCase(), 22, 29);

  g.fillStyle = "#1f1812";
  g.font = "700 26px Georgia, Times New Roman, serif";
  g.fillText(gl.keeper, 22, 82);

  g.fillStyle = "#6c5236";
  g.font = "700 17px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(gl.model, 22, 118);

  g.fillStyle = "#473c32";
  g.font = "600 15px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(gl.cut, 22, 152);
  return toTexture(c);
}

/**
 * One unified goalkeeper glove. faceUp selects which side faces the viewer above.
 * The glove is built lying in its local XY plane then laid flat; the caller orients it.
 */
function buildUnifiedGlove(gl: VerifiedGlovePair, hand: "left" | "right", mirrorText = false): THREE.Group {
  const grp = new THREE.Group();
  const backMat = new THREE.MeshBasicMaterial({ map: drawGloveBackhandTexture(gl, mirrorText), vertexColors: true });
  const palmMat = new THREE.MeshBasicMaterial({ map: drawGlovePalmTexture(gl), vertexColors: true });
  const sideMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(gl.style.backhandHex).multiplyScalar(0.78), vertexColors: true });
  const mesh = new THREE.Mesh(getGloveGeometry(hand), [backMat, sideMat, palmMat]);
  mesh.name = "r4-glove-" + gl.id + "-" + hand;
  grp.add(mesh);
  return grp;
}

/**
 * GKH-385: the goalkeeper gloves move onto the ends of the two jersey islands.
 * One glass case holding one pair stands on each of the four island ends
 * (USWNT island west/east, USMNT island west/east). The former central
 * five-pair showcase between the islands is removed.
 */
export function buildArchiveRoom4Gloves(input: Room4JerseysBuildInput): void {
  const { r4Group, toWorld, groupYaw, obstacles, pickables } = input;
  const bronzeMat = new THREE.MeshBasicMaterial({ color: 0x201a16 });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x463223 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xb5914f });
  const velvetMat = new THREE.MeshBasicMaterial({ color: 0x2d241e });
  const suedeMat = new THREE.MeshBasicMaterial({ color: 0x3b2c22 });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xeaf1f4,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Jersey islands (archiveRoom4Jerseys): centre u 51.19, length L along u, depth D along v.
  const ISLAND_U = 51.19;
  const ISLAND_L = 4.68;
  const ISLAND_D = 0.72;
  // Island-end glove case footprint. Local case frame: +z points outward, away from the island end.
  const CW = 0.66; // across the island end (along v), inset 3 cm from each island side
  const CD = 0.64; // outward from the island end face
  const BACK = 0.03; // case back panel overlaps 3 cm into the island end so the joint is closed
  const BASE_TOP = 0.90; // top of the walnut deck
  const HOOD_H = 0.50;
  const byId = (id: string) => ROOM4_VERIFIED_GLOVES.find((g) => g.id === id)!;

  // Four island ends, four pairs. The Brad Friedel Umbro pair stays in the verified data but is not
  // displayed: its archival record is tied to his Blackburn Rovers / Premier League years.
  const placements: { island: "uswnt" | "usmnt"; islandV: number; end: 1 | -1; glove: VerifiedGlovePair }[] = [
    { island: "uswnt", islandV: -36.55, end: 1, glove: byId("g-2004-scurry-nike") },
    { island: "uswnt", islandV: -36.55, end: -1, glove: byId("g-2024-turner-westcoast") },
    { island: "usmnt", islandV: -40.73, end: 1, glove: byId("g-1970s-reusch-pioneer") },
    { island: "usmnt", islandV: -40.73, end: -1, glove: byId("g-2014-howard-vg3") },
  ];

  for (const pc of placements) {
    const g = new THREE.Group();
    const endTag = pc.end > 0 ? "west" : "east";
    g.name = "r4-island-glove-case-" + pc.island + "-" + endTag;
    // Island local +x runs toward -u, so end +1 (local +x) is the west end.
    const endLocalX = pc.end * (ISLAND_L / 2);
    g.position.set(-(ISLAND_U - endLocalX), 0, pc.islandV);
    g.rotation.y = pc.end > 0 ? Math.PI / 2 : -Math.PI / 2;
    r4Group.add(g);

    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, name?: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (name) m.name = name;
      g.add(m);
      return m;
    };

    const zBack = -BACK;
    const zFront = CD;
    const zMid = (zBack + zFront) / 2;
    const zLen = zFront - zBack;

    // Pedestal: bronze plinth, brass reveal, walnut deck — same stack as the jersey island base.
    addBox(CW - 0.06, 0.83, zLen - 0.06, 0, 0.415, zMid, bronzeMat, g.name + "-plinth");
    addBox(CW - 0.02, 0.025, zLen - 0.02, 0, 0.8425, zMid, brassMat, g.name + "-plinth-brass");
    addBox(CW, 0.045, zLen, 0, 0.8775, zMid, walnutMat, g.name + "-deck");
    // Velvet display bed, inset from the deck edge; top 4 mm above the deck top.
    addBox(CW - 0.08, 0.012, zLen - 0.08, 0, BASE_TOP - 0.004, zMid, velvetMat, g.name + "-bed");
    const bedTop = BASE_TOP + 0.002;

    // Solid walnut back panel closing the joint against the island end.
    const hoodTop = BASE_TOP + HOOD_H;
    addBox(CW - 0.03, HOOD_H + 0.03, 0.036, 0, BASE_TOP + (HOOD_H + 0.03) / 2 - 0.012, zBack + 0.018, walnutMat, g.name + "-back");

    // A solid wedge supports an inclined display piece without letting it sink into the base.
    const addWedge = (name: string, cx: number, width: number, back: number, front: number,
      bottom: number, topAt: (z: number) => number, mat: THREE.Material) => {
      const x0 = cx - width / 2, x1 = cx + width / 2;
      const v = [
        [x0, bottom, back], [x0, topAt(back), back], [x0, topAt(front), front], [x0, bottom, front],
        [x1, bottom, back], [x1, topAt(back), back], [x1, topAt(front), front], [x1, bottom, front],
      ];
      const faces = [
        [0, 1, 2], [0, 2, 3],
        [4, 6, 5], [4, 7, 6],
        [0, 4, 5], [0, 5, 1],
        [3, 2, 6], [3, 6, 7],
        [1, 5, 6], [1, 6, 2],
        [0, 3, 7], [0, 7, 4],
      ];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(faces.flatMap((f) => [f[0], f[2], f[1]].flatMap((i) => v[i])), 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      g.add(mesh);
      return mesh;
    };

    // Interior: walnut riser with brass reveal, ending behind the front label.
    const riserTop = bedTop + 0.034;
    addBox(0.58, 0.030, 0.398, 0, bedTop + 0.015, 0.230, walnutMat, g.name + "-riser");
    addBox(0.592, 0.006, 0.410, 0, bedTop + 0.031, 0.230, brassMat, g.name + "-riser-trim");

    const gl = pc.glove;
    const pairG = new THREE.Group();
    pairG.name = "r4-glove-pair-" + gl.id;
    g.add(pairG);
    const RECLINE = THREE.MathUtils.degToRad(32);
    // Left-hand glove at case -x shown palm-up, right-hand glove at +x shown backhand-up
    // (same pairing logic as the former central showcase).
    const hands: { x: number; face: "palm" | "back"; geometry: "left" | "right" }[] = [
      { x: -0.135, face: "palm", geometry: "right" },
      { x: 0.135, face: "back", geometry: "right" },
    ];
    for (const p of hands) {
      const glove = buildUnifiedGlove(gl, p.geometry, p.face === "palm");
      glove.rotation.x = -Math.PI / 2;
      if (p.face === "palm") {
        glove.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
        glove.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
      }
      const orient = new THREE.Group();
      orient.add(glove);
      orient.rotation.x = RECLINE;
      orient.scale.setScalar(1.25);
      // Normalize the underside of palm-up and backhand-up gloves.
      glove.position.y = p.face === "palm" ? 0.014 : 0;
      orient.position.set(p.x, riserTop + 0.060, 0.30 - 0.02);
      // Fingers point toward the back and rise, presenting the glove face to the end viewer.
      orient.position.set(p.x, riserTop + 0.060, 0.405);
      pairG.add(orient);

      // Suede cradle directly beneath the glove, supported by a solid walnut wedge.
      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.22 / 1.25, 0.014 / 1.25, 0.30 / 1.25), suedeMat);
      cradle.name = "r4-glove-cradle-" + gl.id;
      cradle.position.set(0, -0.007 - 0.008 / 1.25, -0.116);
      orient.add(cradle);

      const originY = orient.position.y;
      const originZ = orient.position.z;
      const cradleBottom = -0.007 * 1.25 - 0.015;
      const supportTop = (z: number) =>
        originY - (z - originZ) * Math.tan(RECLINE) + (cradleBottom + 0.001) / Math.cos(RECLINE);
      addWedge("r4-glove-cradle-support-" + gl.id, p.x, 0.18,
        originZ - 0.215, originZ - 0.025, riserTop - 0.001, supportTop, walnutMat);
    }

    // Glass hood: front pane, two side panes, top pane. Panes sit inside the brass frame.
    const hoodY = BASE_TOP + HOOD_H / 2;
    const gx = CW / 2 - 0.012;
    const gzF = zFront - 0.012;
    const gzB = zBack + 0.036;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(gx * 2, HOOD_H - 0.012), glassMat);
    front.position.set(0, hoodY, gzF);
    front.renderOrder = 3;
    g.add(front);
    for (const s of [-1, 1] as const) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(gzF - gzB, HOOD_H - 0.012), glassMat);
      side.position.set(s * gx, hoodY, (gzF + gzB) / 2);
      side.rotation.y = Math.PI / 2;
      side.renderOrder = 3;
      g.add(side);
    }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(gx * 2, gzF - gzB), glassMat);
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, hoodTop - 0.010, (gzF + gzB) / 2);
    top.renderOrder = 3;
    g.add(top);

    // Brass corner posts and top rails.
    for (const sx of [-1, 1] as const) {
      for (const zz of [gzB, gzF]) {
        addBox(0.018, HOOD_H + 0.006, 0.018, sx * (CW / 2 - 0.009), BASE_TOP + (HOOD_H + 0.006) / 2, zz, brassMat);
      }
    }
    const railY = hoodTop + 0.004;
    addBox(CW, 0.016, 0.018, 0, railY, gzF, brassMat);
    addBox(CW - 0.036, 0.016, 0.018, 0, railY, gzB, brassMat);
    for (const sx of [-1, 1] as const) {
      addBox(0.018, 0.016, gzF - gzB - 0.018, sx * (CW / 2 - 0.009), railY, (gzF + gzB) / 2, brassMat);
    }

    // Angled brass-framed museum label on the front lip of the deck, facing the end viewer.
    const pTex = drawGlovePlaqueTexture(gl);
    // Raise the whole label 20 mm: its lowest edge clears the bed, and it stands in front of the riser.
    const plaqueY = BASE_TOP + 0.050;
    const plaqueZ = zFront - 0.105;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.012, 0.19), brassMat);
    frame.name = g.name + "-plaque-frame";
    frame.position.set(0, plaqueY, plaqueZ);
    frame.rotation.x = 0.42; // Same slope as the label: high at the back, low toward the viewer.
    g.add(frame);
    addWedge(g.name + "-plaque-wedge", 0, 0.46, 0.455, 0.595, bedTop - 0.001,
      (z) => plaqueY + (-0.005 - (z - plaqueZ) * Math.sin(0.42)) / Math.cos(0.42), walnutMat);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.17), new THREE.MeshBasicMaterial({ map: pTex }));
    plaque.position.set(0, plaqueY + 0.0095 * Math.cos(0.42), plaqueZ + 0.0095 * Math.sin(0.42));
    plaque.rotation.x = -Math.PI / 2 + 0.42;
    plaque.name = "r4-glove-plaque-" + gl.id;
    g.add(plaque);

    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(CW, HOOD_H + 0.2, zLen), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.position.set(0, BASE_TOP + HOOD_H / 2, zMid);
    hitBox.name = "r4-glove-hit-" + gl.id;
    hitBox.userData.exhibit = "archiveRoom4Glove";
    hitBox.userData.gloveId = gl.id;
    g.add(hitBox);
    pickables.push(hitBox, plaque);
    plaque.userData.exhibit = "archiveRoom4Glove";
    plaque.userData.gloveId = gl.id;

    const caseCenterU = ISLAND_U - pc.end * (ISLAND_L / 2 + (zFront + zBack) / 2);
    const wp = toWorld(caseCenterU, pc.islandV);
    obstacles.push({ x: wp.x, z: wp.z, hx: (zLen / 2) + 0.12, hz: CW / 2 + 0.12, yaw: groupYaw });
  }
}
