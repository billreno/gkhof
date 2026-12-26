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

const GTEX = 1024;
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

function drawGloveBackhandTexture(gl: VerifiedGlovePair, mirrorText = false): THREE.CanvasTexture {
  const [c, g] = makeCanvas(GTEX, GTEX);
  const st = gl.style;
  g.fillStyle = st.backhandHex;
  g.fillRect(0, 0, GTEX, GTEX);
  g.save();
  traceGlove(g);
  g.clip();

  // Padded backhand: soft central highlight
  const hl = g.createRadialGradient(gx(-0.004), gy(0.09), 20, gx(-0.004), gy(0.09), 520);
  hl.addColorStop(0, "rgba(255,255,255,0.14)");
  hl.addColorStop(1, "rgba(0,0,0,0.10)");
  g.fillStyle = hl;
  g.fillRect(0, 0, GTEX, GTEX);

  // Punch-zone padding panels across the back of the hand
  g.strokeStyle = "rgba(0,0,0,0.20)";
  g.lineWidth = 5;
  for (let k = 0; k < 3; k++) {
    const y = 0.066 + k * 0.022;
    g.beginPath();
    g.moveTo(gx(-0.040), gy(y));
    g.quadraticCurveTo(gx(0.004), gy(y + 0.012), gx(0.048), gy(y));
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.16)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(gx(-0.040), gy(y + 0.004));
    g.quadraticCurveTo(gx(0.004), gy(y + 0.016), gx(0.048), gy(y + 0.004));
    g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.20)";
    g.lineWidth = 5;
  }

  // Finger segmentation lines (knuckle padding)
  const fingerXs: [number, number][] = [[-0.034, 0.150], [-0.002, 0.152], [0.029, 0.150], [0.057, 0.140]];
  g.strokeStyle = "rgba(0,0,0,0.18)";
  g.lineWidth = 4;
  for (const [fx, fy] of fingerXs) {
    for (const dy of [0, 0.022]) {
      g.beginPath();
      g.moveTo(gx(fx - 0.012), gy(fy + dy));
      g.lineTo(gx(fx + 0.012), gy(fy + dy));
      g.stroke();
    }
  }

  // Fingertip colorways
  if (st.fingertipHex && st.tipFingers) {
    const tips: { x: number; y: number }[] = [
      { x: -0.034, y: 0.206 },
      { x: -0.001, y: 0.222 },
      { x: 0.030, y: 0.207 },
      { x: 0.058, y: 0.174 },
    ];
    g.fillStyle = st.fingertipHex;
    for (const fi of st.tipFingers) {
      const t = tips[fi];
      g.beginPath();
      g.moveTo(gx(t.x - 0.016), gy(t.y - 0.030));
      g.lineTo(gx(t.x + 0.016), gy(t.y - 0.018));
      g.lineTo(gx(t.x + 0.016), gy(t.y + 0.02));
      g.lineTo(gx(t.x - 0.016), gy(t.y + 0.02));
      g.closePath();
      g.fill();
    }
  }

  // Diagonal accent band + brand wordmark on the backhand
  g.save();
  g.translate(gx(0.002), gy(0.112));
  g.rotate(-0.12);
  g.fillStyle = st.accentHex;
  g.globalAlpha = 0.92;
  const bw = gx(0.046) - gx(-0.046);
  g.fillRect(-bw / 2, -34, bw, 68);
  g.globalAlpha = 1;
  const accentIsLight = st.accentHex.toLowerCase() >= "#b00000" && st.accentHex.toLowerCase() !== "#c4242b";
  g.fillStyle = accentIsLight ? "#1d1e20" : "#f7f5f0";
  if (st.accentHex.toLowerCase() === st.backhandHex.toLowerCase()) g.fillStyle = "#f7f5f0";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "800 " + (st.brandMark.length > 6 ? 40 : 52) + "px Montserrat, Helvetica Neue, Arial, sans-serif";
  // The palm-up glove is turned over about its finger axis, which shows the
  // backhand artwork from behind and would reverse the wordmark. Pre-reverse
  // just the lettering so it still reads left-to-right.
  if (mirrorText) g.scale(-1, 1);
  g.fillText(st.brandMark, 0, 2);
  g.restore();

  // Wrist strap band
  g.fillStyle = st.strapHex;
  g.fillRect(0, gy(0.040), GTEX, gy(0.004) - gy(0.040));
  g.strokeStyle = "rgba(0,0,0,0.25)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, gy(0.040)); g.lineTo(GTEX, gy(0.040));
  g.moveTo(0, gy(0.004)); g.lineTo(GTEX, gy(0.004));
  g.stroke();
  // Strap stitch
  g.strokeStyle = "rgba(255,255,255,0.35)";
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(0, gy(0.034)); g.lineTo(GTEX, gy(0.034));
  g.stroke();
  g.setLineDash([]);

  g.restore();

  // Stitched edge
  traceGlove(g);
  g.strokeStyle = "rgba(0,0,0,0.30)";
  g.lineWidth = 6;
  g.stroke();
  g.setLineDash([6, 6]);
  g.strokeStyle = "rgba(255,255,255,0.30)";
  g.lineWidth = 2;
  g.stroke();
  g.setLineDash([]);
  return toTexture(c);
}

function drawGlovePalmTexture(gl: VerifiedGlovePair): THREE.CanvasTexture {
  const [c, g] = makeCanvas(GTEX, GTEX);
  const st = gl.style;
  g.fillStyle = st.palmHex;
  g.fillRect(0, 0, GTEX, GTEX);
  g.save();
  traceGlove(g);
  g.clip();

  // Latex grain
  g.fillStyle = "rgba(0,0,0,0.025)";
  for (let y = 0; y < GTEX; y += 6) g.fillRect(0, y, GTEX, 1.5);

  // Palm flex lines
  g.strokeStyle = "rgba(0,0,0,0.13)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(gx(-0.044), gy(0.112));
  g.quadraticCurveTo(gx(0.0), gy(0.092), gx(0.050), gy(0.104));
  g.stroke();
  g.beginPath();
  g.moveTo(gx(-0.040), gy(0.080));
  g.quadraticCurveTo(gx(-0.010), gy(0.060), gx(0.020), gy(0.046));
  g.stroke();
  g.beginPath();
  g.moveTo(gx(-0.046), gy(0.120));
  g.quadraticCurveTo(gx(-0.020), gy(0.080), gx(0.030), gy(0.052));
  g.stroke();

  // Finger flex creases
  const fx: [number, number][] = [[-0.034, 0.160], [-0.002, 0.164], [0.029, 0.160], [0.057, 0.146]];
  for (const [x, y] of fx) {
    for (const dy of [0, 0.020]) {
      g.beginPath();
      g.moveTo(gx(x - 0.010), gy(y + dy));
      g.lineTo(gx(x + 0.010), gy(y + dy));
      g.stroke();
    }
  }

  // Wraparound strap on the palm side of the wrist
  g.fillStyle = st.strapHex;
  g.fillRect(0, gy(0.040), GTEX, gy(0.004) - gy(0.040));
  g.fillStyle = "rgba(0,0,0,0.18)";
  g.fillRect(gx(0.012), gy(0.036), gx(0.040) - gx(0.012), gy(0.010) - gy(0.036));

  // Edge shading
  const eg = g.createRadialGradient(gx(0), gy(0.1), 200, gx(0), gy(0.1), 560);
  eg.addColorStop(0, "rgba(255,255,255,0.06)");
  eg.addColorStop(1, "rgba(0,0,0,0.10)");
  g.fillStyle = eg;
  g.fillRect(0, 0, GTEX, GTEX);
  g.restore();

  traceGlove(g);
  g.strokeStyle = "rgba(0,0,0,0.26)";
  g.lineWidth = 6;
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

function drawGloveVitrineHeaderTexture(): THREE.CanvasTexture {
  const W = 1536, H = 128;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#2a1f18";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 4;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f4ebd8";
  g.font = "700 38px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText("EVOLUTION OF THE GOALKEEPER GLOVE · 1970s – 2020s", W / 2, 46);
  g.fillStyle = "#d9b773";
  g.font = "600 21px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText("FIVE VERIFIED ERAS OF AMERICAN GOALKEEPING · CLICK ANY PAIR FOR ARCHIVAL DETAILS", W / 2, 92);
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
 * Centerpiece Goalkeeper Gloves Showcase Vitrine (u = 51.19, v = -38.64).
 * Each pair rests reclined ~32° on suede cradles: left glove palm-up, right glove backhand-up.
 */
export function buildArchiveRoom4Gloves(input: Room4JerseysBuildInput): void {
  const { r4Group, toWorld, groupYaw, obstacles, pickables } = input;
  const bronzeMat = new THREE.MeshBasicMaterial({ color: 0x201a16 });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x433022 });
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

  const centerU = 51.19;
  const centerV = -38.64;
  const L = 3.68;
  const D = 0.76;
  const PLH = 0.88;
  const HOOD_H = 0.62;

  const g = new THREE.Group();
  g.name = "r4-gloves-showcase";
  g.position.set(-centerU, 0, centerV);
  r4Group.add(g);

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  addBox(L - 0.10, PLH - 0.04, D - 0.10, 0, (PLH - 0.04) / 2, 0, bronzeMat);
  addBox(L - 0.02, 0.024, D - 0.02, 0, PLH - 0.022, 0, brassMat);
  addBox(L, 0.045, D, 0, PLH + 0.012, 0, walnutMat);
  addBox(L - 0.08, 0.018, D - 0.08, 0, PLH + 0.042, 0, velvetMat);

  const hdrTex = drawGloveVitrineHeaderTexture();
  const hdrMat = new THREE.MeshBasicMaterial({ map: hdrTex });
  for (const sgn of [1, -1] as const) {
    const hp = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.18, 0.16), hdrMat);
    hp.position.set(0, PLH - 0.14, sgn * (D / 2 - 0.046));
    if (sgn < 0) hp.rotation.y = Math.PI;
    g.add(hp);
  }

  const spacing = 0.68;
  const startX = -((ROOM4_VERIFIED_GLOVES.length - 1) * spacing) / 2;
  const RECLINE = THREE.MathUtils.degToRad(32);
  const trayTop = PLH + 0.051;

  for (let i = 0; i < ROOM4_VERIFIED_GLOVES.length; i++) {
    const gl = ROOM4_VERIFIED_GLOVES[i];
    const gx0 = startX + i * spacing;
    const pairG = new THREE.Group();
    pairG.name = "r4-glove-pair-" + gl.id;
    pairG.position.set(gx0, 0, 0);
    g.add(pairG);

    // Low walnut riser with brass reveal
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.030, 0.50), walnutMat);
    riser.position.set(0, trayTop + 0.015, 0);
    pairG.add(riser);
    const riserTrim = new THREE.Mesh(new THREE.BoxGeometry(0.612, 0.006, 0.512), brassMat);
    riserTrim.position.set(0, trayTop + 0.031, 0);
    pairG.add(riserTrim);
    const riserTop = trayTop + 0.034;

    // Two gloves: left-hand glove at -x shown palm-up, right-hand glove at +x shown backhand-up.
    // Shape is drawn as a right hand (thumb on -x). Left hand = mirrored geometry.
    // Turning the palm-up glove over about its finger axis swaps its left/right,
    // so it starts from the UNMIRRORED (right-hand) contour: after the flip its
    // thumb ends up on +x, facing inward toward the right glove's thumb on -x.
    // Using the mirrored contour here would cancel out and give two right hands.
    const placements: { hand: "left" | "right"; x: number; face: "palm" | "back"; geometry: "left" | "right" }[] = [
      { hand: "left", x: -0.135, face: "palm", geometry: "right" },
      { hand: "right", x: 0.135, face: "back", geometry: "right" },
    ];
    for (const p of placements) {
      // Suede cradle wedge: low at the wrist (front, +z), rising toward the fingers (-z)
      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.30), suedeMat);
      cradle.position.set(p.x, riserTop + 0.010, -0.14);
      cradle.rotation.x = RECLINE;
      pairG.add(cradle);

      const glove = buildUnifiedGlove(gl, p.geometry, p.face === "palm");
      // Lay flat: shape +Y (fingers) -> -Z, shape +Z (backhand) -> +Y
      const orient = new THREE.Group();
      orient.add(glove);
      // Lay flat with fingers toward the south aisle, backhand up.
      glove.rotation.x = -Math.PI / 2;
      if (p.face === "palm") {
        // Flip around the finger axis so the palm faces up and fingers still point south.
        glove.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
        glove.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
      }
      // Recline: raise the finger end toward the south viewer.
      orient.rotation.x = RECLINE;
      orient.scale.setScalar(1.35);
      orient.position.set(p.x, riserTop + 0.062, -0.02);
      pairG.add(orient);
    }

    // Dual angled plaques (North & South edges of the riser)
    const pTex = drawGlovePlaqueTexture(gl);
    const pMat = new THREE.MeshBasicMaterial({ map: pTex });
    for (const sgn of [1, -1] as const) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.165), pMat);
      pl.position.set(0, trayTop + 0.040, sgn * 0.262);
      pl.rotation.y = sgn > 0 ? 0 : Math.PI;
      pl.rotation.x = -0.62;
      pairG.add(pl);
    }

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.40, 0.66),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitBox.position.set(0, trayTop + 0.16, 0);
    hitBox.name = "r4-glove-hit-" + gl.id;
    hitBox.userData.exhibit = "archiveRoom4Glove";
    hitBox.userData.gloveId = gl.id;
    pairG.add(hitBox);
    pickables.push(hitBox);
  }

  const hoodY = PLH + 0.035 + HOOD_H / 2;
  const gW = L - 0.04, gD = D - 0.04;
  for (const sgn of [1, -1] as const) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(gW, HOOD_H), glassMat);
    side.position.set(0, hoodY, sgn * (gD / 2));
    side.renderOrder = 3;
    g.add(side);
  }
  for (const sgn of [1, -1] as const) {
    const end = new THREE.Mesh(new THREE.PlaneGeometry(gD, HOOD_H), glassMat);
    end.position.set(sgn * (gW / 2), hoodY, 0);
    end.rotation.y = Math.PI / 2;
    end.renderOrder = 3;
    g.add(end);
  }
  const topGlass = new THREE.Mesh(new THREE.PlaneGeometry(gW, gD), glassMat);
  topGlass.rotation.x = -Math.PI / 2;
  topGlass.position.set(0, PLH + 0.035 + HOOD_H, 0);
  topGlass.renderOrder = 3;
  g.add(topGlass);

  for (const sx of [-gW / 2, gW / 2]) {
    for (const sz of [-gD / 2, gD / 2]) {
      addBox(0.016, HOOD_H, 0.016, sx, hoodY, sz, brassMat);
    }
  }
  addBox(gW + 0.016, 0.016, 0.016, 0, PLH + 0.035 + HOOD_H, gD / 2, brassMat);
  addBox(gW + 0.016, 0.016, 0.016, 0, PLH + 0.035 + HOOD_H, -gD / 2, brassMat);
  addBox(0.016, 0.016, gD + 0.016, gW / 2, PLH + 0.035 + HOOD_H, 0, brassMat);
  addBox(0.016, 0.016, gD + 0.016, -gW / 2, PLH + 0.035 + HOOD_H, 0, brassMat);

  const wp = toWorld(centerU, centerV);
  obstacles.push({ x: wp.x, z: wp.z, hx: L / 2 + 0.14, hz: D / 2 + 0.14, yaw: groupYaw });
}
