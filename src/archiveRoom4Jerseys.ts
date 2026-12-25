import * as THREE from "three";

export type JerseyPattern = "plain" | "chest-band" | "sash" | "contrasting-sleeves" | "predator-graphic" | "stripes" | "graphic";

export interface VerifiedNTJersey {
  id: string;
  island: "uswnt" | "usmnt";
  bay: 0 | 1 | 2;
  face: "north" | "south";
  keeper: string;
  number: string;
  team: "USWNT" | "USMNT";
  year: number;
  tournament: string;
  brand: string;
  colorsLabel: string;
  designLabel: string;
  verifiedSource: string;
  notes: string;
  kit: {
    baseHex: string;
    secondaryHex: string;
    accentHex: string;
    collarHex: string;
    numberHex: string;
    numberOutlineHex?: string;
    pattern: JerseyPattern;
    longSleeve: boolean;
  };
}

export const ROOM4_VERIFIED_JERSEYS: readonly VerifiedNTJersey[] = [
  // NORTH ISLAND: USWNT (6 verified jerseys)
  { id: "j-uswnt-1999-scurry", island: "uswnt", bay: 0, face: "south", keeper: "Briana Scurry", number: "1", team: "USWNT", year: 1999, tournament: "1999 FIFA Women's World Cup", brand: "Nike", colorsLabel: "Dark Navy Blue / White", designLabel: "Plain long-sleeve; white #1 outlined in red", verifiedSource: "Smithsonian NMAAHC (2015.58.1) & Football Kit Archive (USA Women 1999 GK 1)", notes: "Worn during the 1999 FIFA Women's World Cup title run; preserved in the Smithsonian NMAAHC.", kit: { baseHex: "#1b2847", secondaryHex: "#141f38", accentHex: "#c83232", collarHex: "#f2efe8", numberHex: "#f7f5f0", numberOutlineHex: "#c83232", pattern: "plain", longSleeve: true } },
  { id: "j-uswnt-2003-scurry", island: "uswnt", bay: 1, face: "south", keeper: "Briana Scurry", number: "1", team: "USWNT", year: 2003, tournament: "2003 FIFA Women's World Cup", brand: "Nike", colorsLabel: "Green / Black", designLabel: "Plain with black trim", verifiedSource: "Football Kit Archive (USA Women 2003 GK 1)", notes: "Nike primary USWNT goalkeeper shirt from the 2003 FIFA Women's World Cup hosted in the United States.", kit: { baseHex: "#2e7d47", secondaryHex: "#1e1e20", accentHex: "#1e1e20", collarHex: "#1e1e20", numberHex: "#f7f5f0", pattern: "plain", longSleeve: true } },
  { id: "j-uswnt-2007-solo", island: "uswnt", bay: 2, face: "south", keeper: "Hope Solo / Briana Scurry", number: "18", team: "USWNT", year: 2007, tournament: "2007 FIFA Women's World Cup", brand: "Nike", colorsLabel: "Blue / Navy", designLabel: "Plain royal blue with navy trim", verifiedSource: "Football Kit Archive (USA Women 2007 GK 2)", notes: "Nike second USWNT goalkeeper shirt worn during the 2007 FIFA Women's World Cup in China.", kit: { baseHex: "#2560a8", secondaryHex: "#172a4f", accentHex: "#f2efe8", collarHex: "#172a4f", numberHex: "#f7f5f0", pattern: "plain", longSleeve: true } },
  { id: "j-uswnt-2011-solo-purple", island: "uswnt", bay: 0, face: "north", keeper: "Hope Solo", number: "1", team: "USWNT", year: 2011, tournament: "2011 FIFA Women's World Cup", brand: "Nike", colorsLabel: "Purple", designLabel: "Plain purple (GK 1)", verifiedSource: "Football Kit Archive (USA Women 2011 GK 1)", notes: "Nike primary purple goalkeeper kit from the 2011 FIFA Women's World Cup in Germany, where Hope Solo won the Golden Glove.", kit: { baseHex: "#5c347d", secondaryHex: "#3e2257", accentHex: "#f2efe8", collarHex: "#3e2257", numberHex: "#f7f5f0", pattern: "plain", longSleeve: true } },
  { id: "j-uswnt-2011-solo-yellow", island: "uswnt", bay: 1, face: "north", keeper: "Hope Solo", number: "1", team: "USWNT", year: 2011, tournament: "2011 FIFA Women's World Cup", brand: "Nike", colorsLabel: "Yellow / Black", designLabel: "Plain yellow with black trim (GK 2)", verifiedSource: "Football Kit Archive (USA Women 2011 GK 2)", notes: "Nike alternate yellow-and-black goalkeeper kit worn by the USWNT during the 2011 FIFA Women's World Cup campaign.", kit: { baseHex: "#e8c42e", secondaryHex: "#1c1c1e", accentHex: "#1c1c1e", collarHex: "#1c1c1e", numberHex: "#1c1c1e", pattern: "plain", longSleeve: true } },
  { id: "j-uswnt-2023-naeher", island: "uswnt", bay: 2, face: "north", keeper: "Alyssa Naeher", number: "1", team: "USWNT", year: 2023, tournament: "2023 FIFA Women's World Cup", brand: "Nike", colorsLabel: "Sky Blue / White", designLabel: "Tonal vertical stripes (GK 2)", verifiedSource: "Football Kit Archive (USA Women 2023 GK 2)", notes: "Nike sky-blue-and-white striped goalkeeper kit from the 2023 FIFA Women's World Cup cycle.", kit: { baseHex: "#69b7e2", secondaryHex: "#eaf5fc", accentHex: "#1b2c4e", collarHex: "#1b2c4e", numberHex: "#1b2c4e", pattern: "stripes", longSleeve: false } },
  // SOUTH ISLAND: USMNT (6 verified jerseys)
  { id: "j-usmnt-1994-meola", island: "usmnt", bay: 0, face: "north", keeper: "Tony Meola", number: "1", team: "USMNT", year: 1994, tournament: "1994 FIFA World Cup", brand: "adidas", colorsLabel: "Red / Black / Yellow", designLabel: "adidas Predator graphic pattern", verifiedSource: "Football Kit Archive (USA 1994 GK Home)", notes: "Iconic 1994 adidas Predator-template goalkeeper shirt worn during the 1994 FIFA World Cup on home soil.", kit: { baseHex: "#c62c2c", secondaryHex: "#1b1b1d", accentHex: "#ebc42e", collarHex: "#1b1b1d", numberHex: "#f7f5f0", numberOutlineHex: "#1b1b1d", pattern: "predator-graphic", longSleeve: true } },
  { id: "j-usmnt-1998-keller", island: "usmnt", bay: 1, face: "north", keeper: "Kasey Keller", number: "18", team: "USMNT", year: 1998, tournament: "1998 Gold Cup & World Cup", brand: "Nike", colorsLabel: "Red / Navy / White", designLabel: "Bold horizontal chest band", verifiedSource: "Football Kit Archive (USA 1998 GK 1)", notes: "Nike 1998 USMNT goalkeeper shirt featuring a navy-and-white horizontal chest band across a red torso.", kit: { baseHex: "#be2a2f", secondaryHex: "#1b2847", accentHex: "#f4f2ec", collarHex: "#1b2847", numberHex: "#f7f5f0", pattern: "chest-band", longSleeve: true } },
  { id: "j-usmnt-2002-friedel", island: "usmnt", bay: 2, face: "north", keeper: "Brad Friedel", number: "1", team: "USMNT", year: 2002, tournament: "2002 FIFA World Cup", brand: "Nike", colorsLabel: "Gray / Yellow", designLabel: "Contrasting sleeves", verifiedSource: "Football Kit Archive (USA 2002 GK 1)", notes: "Nike gray-and-yellow contrasting-sleeve kit from the USMNT's quarterfinal run at the 2002 FIFA World Cup.", kit: { baseHex: "#8d9399", secondaryHex: "#e6c333", accentHex: "#1b2847", collarHex: "#1b2847", numberHex: "#1b2847", pattern: "contrasting-sleeves", longSleeve: true } },
  { id: "j-usmnt-2006-keller", island: "usmnt", bay: 0, face: "south", keeper: "Kasey Keller", number: "18", team: "USMNT", year: 2006, tournament: "2006 FIFA World Cup", brand: "Nike", colorsLabel: "Black / Red / White", designLabel: "Diagonal sash (Special Edition)", verifiedSource: "Football Kit Archive (USA 2006 GK Special)", notes: "Special-edition black Nike goalkeeper jersey with a diagonal red-and-white sash honoring the 1950 USMNT kit.", kit: { baseHex: "#1c1d20", secondaryHex: "#c62b2f", accentHex: "#f4f2ec", collarHex: "#f4f2ec", numberHex: "#f7f5f0", pattern: "sash", longSleeve: true } },
  { id: "j-usmnt-2014-howard", island: "usmnt", bay: 1, face: "south", keeper: "Tim Howard", number: "1", team: "USMNT", year: 2014, tournament: "2014 FIFA World Cup", brand: "Nike", colorsLabel: "Green / Yellow", designLabel: "Plain emerald green with yellow trim (GK 2)", verifiedSource: "Football Kit Archive (USA 2014 GK 2) & Nike #578659-330", notes: "Nike green-and-yellow goalkeeper shirt from the 2014 FIFA World Cup in Brazil, where Tim Howard made 15 saves vs. Belgium.", kit: { baseHex: "#219653", secondaryHex: "#d8e036", accentHex: "#16261d", collarHex: "#16261d", numberHex: "#f7f5f0", pattern: "plain", longSleeve: true } },
  { id: "j-usmnt-2022-turner", island: "usmnt", bay: 2, face: "south", keeper: "Matt Turner", number: "1", team: "USMNT", year: 2022, tournament: "2022 FIFA World Cup", brand: "Nike", colorsLabel: "Yellow / Black", designLabel: "Plain vivid yellow with black trim (GK 3)", verifiedSource: "Football Kit Archive (USA 2022 GK 3)", notes: "Nike yellow-and-black goalkeeper kit from the 2022 FIFA World Cup in Qatar, where Matt Turner wore #1.", kit: { baseHex: "#e9c92c", secondaryHex: "#1a1a1d", accentHex: "#1a1a1d", collarHex: "#1a1a1d", numberHex: "#1a1a1d", pattern: "plain", longSleeve: false } },
];

export function findRoom4Jersey(id: string): VerifiedNTJersey | undefined {
  return ROOM4_VERIFIED_JERSEYS.find((j) => j.id === id);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function drawJerseyTorsoTexture(j: VerifiedNTJersey): THREE.CanvasTexture {
  const W = 512, H = 640;
  const [c, g] = makeCanvas(W, H);
  const k = j.kit;
  g.fillStyle = k.baseHex;
  g.fillRect(0, 0, W, H);
  if (k.pattern === "chest-band") {
    g.fillStyle = k.secondaryHex; g.fillRect(0, 175, W, 118);
    g.fillStyle = k.accentHex; g.fillRect(0, 165, W, 12); g.fillRect(0, 291, W, 12);
  } else if (k.pattern === "sash") {
    g.beginPath(); g.moveTo(W + 40, -20); g.lineTo(W + 40, 110); g.lineTo(120, H + 40); g.lineTo(-40, H + 40); g.closePath();
    g.fillStyle = k.accentHex; g.fill();
    g.beginPath(); g.moveTo(W + 40, 4); g.lineTo(W + 40, 86); g.lineTo(96, H + 40); g.lineTo(-16, H + 40); g.closePath();
    g.fillStyle = k.secondaryHex; g.fill();
  } else if (k.pattern === "predator-graphic") {
    g.fillStyle = k.secondaryHex;
    g.beginPath(); g.moveTo(0, 90); g.lineTo(190, 240); g.lineTo(0, 390); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W, 130); g.lineTo(310, 290); g.lineTo(W, 470); g.closePath(); g.fill();
    g.fillStyle = k.accentHex;
    g.beginPath(); g.moveTo(0, 135); g.lineTo(140, 240); g.lineTo(0, 345); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W, 175); g.lineTo(360, 290); g.lineTo(W, 425); g.closePath(); g.fill();
  } else if (k.pattern === "stripes") {
    const count = 9, sw = W / count;
    g.fillStyle = k.secondaryHex;
    for (let i = 0; i < count; i += 2) g.fillRect(i * sw, 0, sw * 0.48, H);
  } else if (k.pattern === "contrasting-sleeves") {
    g.fillStyle = k.secondaryHex; g.fillRect(0, 0, 42, H); g.fillRect(W - 42, 0, 42, H);
  }
  const drape = g.createLinearGradient(0, 0, W, 0);
  drape.addColorStop(0, "rgba(0,0,0,0.22)");
  drape.addColorStop(0.18, "rgba(255,255,255,0.06)");
  drape.addColorStop(0.5, "rgba(0,0,0,0.03)");
  drape.addColorStop(0.82, "rgba(255,255,255,0.05)");
  drape.addColorStop(1, "rgba(0,0,0,0.22)");
  g.fillStyle = drape; g.fillRect(0, 0, W, H);
  g.fillStyle = k.collarHex;
  g.beginPath(); g.moveTo(165, 0); g.lineTo(W / 2, 74); g.lineTo(W - 165, 0); g.lineTo(W - 190, 0); g.lineTo(W / 2, 48); g.lineTo(190, 0); g.closePath(); g.fill();
  const cx = 368, cy = 148;
  g.fillStyle = "#f4f2ec";
  g.beginPath(); g.moveTo(cx - 24, cy - 28); g.lineTo(cx + 24, cy - 28); g.lineTo(cx + 24, cy + 6); g.quadraticCurveTo(cx, cy + 34, cx - 24, cy + 6); g.closePath(); g.fill();
  g.fillStyle = "#1b2847"; g.fillRect(cx - 21, cy - 25, 42, 18);
  g.fillStyle = "#c83232"; for (let s = -16; s <= 14; s += 10) g.fillRect(cx + s, cy - 6, 5, 22);
  g.strokeStyle = "#b5914f"; g.lineWidth = 2; g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = k.numberHex;
  g.font = "700 22px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.brand.toUpperCase(), 144, 148);
  g.font = "700 132px Montserrat, Helvetica Neue, Arial, sans-serif";
  if (k.numberOutlineHex) { g.strokeStyle = k.numberOutlineHex; g.lineWidth = 10; g.strokeText(j.number, W / 2, 336); }
  g.fillStyle = k.numberHex; g.fillText(j.number, W / 2, 336);
  return toTexture(c);
}

function drawJerseyPlaqueTexture(j: VerifiedNTJersey): THREE.CanvasTexture {
  const W = 768, H = 256;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#f5eee0"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f"; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
  g.fillStyle = j.team === "USWNT" ? "#2d3b52" : "#3a2820";
  g.fillRect(10, 10, W - 20, 52);
  g.textAlign = "left"; g.textBaseline = "middle";
  g.fillStyle = "#e3c584"; g.font = "700 22px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.team + "  ·  " + j.year + "  ·  #" + j.number, 32, 36);
  g.textAlign = "right"; g.fillStyle = "#efe6d4"; g.font = "600 19px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.brand.toUpperCase(), W - 32, 36);
  g.textAlign = "left"; g.fillStyle = "#221a14"; g.font = "700 38px Georgia, Times New Roman, serif";
  g.fillText(j.keeper, 32, 108);
  g.fillStyle = "#6e4e35"; g.font = "700 23px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.tournament, 32, 156);
  g.fillStyle = "#473c32"; g.font = "600 20px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.colorsLabel + " — " + j.designLabel, 32, 202);
  return toTexture(c);
}

function drawIslandHeaderTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const W = 1536, H = 128;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#2a1f18"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f"; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#f4ebd8"; g.font = "700 40px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(title, W / 2, 48);
  g.fillStyle = "#d9b773"; g.font = "600 22px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(subtitle, W / 2, 94);
  return toTexture(c);
}

export interface Room4JerseysBuildInput {
  r4Group: THREE.Group;
  toWorld: (u: number, v: number) => { x: number; z: number };
  groupYaw: number;
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  pickables: THREE.Object3D[];
}

export function buildArchiveRoom4Jerseys(input: Room4JerseysBuildInput): void {
  const { r4Group, toWorld, groupYaw, obstacles, pickables } = input;
  const bronzeMat = new THREE.MeshBasicMaterial({ color: 0x201a16 });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x463223 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xb5914f });
  const linenMat = new THREE.MeshBasicMaterial({ color: 0xd9d0c1 });
  const coveLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xeaf1f4, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });

  const islands: { key: "uswnt" | "usmnt"; centerU: number; centerV: number; title: string; subtitle: string }[] = [
    { key: "uswnt", centerU: 48.75, centerV: -36.55, title: "USWNT GOALKEEPER JERSEYS · 1999 – 2023", subtitle: "VERIFIED NATIONAL TEAM ARCHIVE · CLICK ANY JERSEY FOR DETAILS" },
    { key: "usmnt", centerU: 48.75, centerV: -40.73, title: "USMNT GOALKEEPER JERSEYS · 1994 – 2022", subtitle: "VERIFIED NATIONAL TEAM ARCHIVE · CLICK ANY JERSEY FOR DETAILS" },
  ];

  const L = 4.68, D = 0.72, PLH = 0.46, TOP_Y = 2.24, CORNICE_H = 0.14;
  const bayCentersLocalX = [-1.52, 0, 1.52];

  for (const isl of islands) {
    const g = new THREE.Group();
    g.name = "r4-jersey-island-" + isl.key;
    g.position.set(-isl.centerU, 0, isl.centerV);
    r4Group.add(g);
    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, name: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.name = name; g.add(m); return m;
    };
    addBox(L - 0.08, PLH - 0.02, D - 0.08, 0, (PLH - 0.02) / 2, 0, bronzeMat, isl.key + "-plinth");
    addBox(L - 0.02, 0.025, D - 0.02, 0, PLH - 0.012, 0, brassMat, isl.key + "-plinth-brass");
    addBox(L, 0.045, D, 0, PLH + 0.022, 0, walnutMat, isl.key + "-deck");
    const spineH = TOP_Y - CORNICE_H - (PLH + 0.045);
    addBox(L - 0.10, spineH, 0.05, 0, PLH + 0.045 + spineH / 2, 0, linenMat, isl.key + "-linen-spine");
    const postXs = [-L / 2 + 0.03, -0.76, 0.76, L / 2 - 0.03];
    for (let i = 0; i < postXs.length; i++) {
      addBox(0.055, spineH, D - 0.02, postXs[i], PLH + 0.045 + spineH / 2, 0, walnutMat, isl.key + "-post-" + i);
      addBox(0.014, spineH, D + 0.004, postXs[i], PLH + 0.045 + spineH / 2, 0, brassMat, isl.key + "-post-brass-" + i);
    }
    addBox(L + 0.03, CORNICE_H, D + 0.03, 0, TOP_Y - CORNICE_H / 2, 0, walnutMat, isl.key + "-cornice");
    addBox(L + 0.04, 0.018, D + 0.04, 0, TOP_Y - CORNICE_H + 0.009, 0, brassMat, isl.key + "-cornice-brass");
    addBox(L - 0.16, 0.012, 0.04, 0, TOP_Y - CORNICE_H - 0.008, D / 2 - 0.12, coveLightMat, isl.key + "-led-n");
    addBox(L - 0.16, 0.012, 0.04, 0, TOP_Y - CORNICE_H - 0.008, -(D / 2 - 0.12), coveLightMat, isl.key + "-led-s");
    const hdrTex = drawIslandHeaderTexture(isl.title, isl.subtitle);
    const hdrMat = new THREE.MeshBasicMaterial({ map: hdrTex });
    for (const faceSign of [-1, 1] as const) {
      const hm = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.24, CORNICE_H - 0.024), hdrMat);
      hm.position.set(0, TOP_Y - CORNICE_H / 2, faceSign * (D / 2 + 0.018));
      if (faceSign < 0) hm.rotation.y = Math.PI;
      hm.name = isl.key + "-header-" + (faceSign > 0 ? "n" : "s");
      g.add(hm);
    }
    const glassH = spineH - 0.02, glassY = PLH + 0.045 + spineH / 2;
    const paneNS = new THREE.PlaneGeometry(L - 0.10, glassH);
    const gn = new THREE.Mesh(paneNS, glassMat); gn.position.set(0, glassY, D / 2 - 0.012); gn.name = isl.key + "-glass-north";
    const gs = new THREE.Mesh(paneNS, glassMat); gs.position.set(0, glassY, -(D / 2 - 0.012)); gs.rotation.y = Math.PI; gs.name = isl.key + "-glass-south";
    g.add(gn, gs);
    const paneEW = new THREE.PlaneGeometry(D - 0.06, glassH);
    const gw = new THREE.Mesh(paneEW, glassMat); gw.position.set(L / 2 - 0.012, glassY, 0); gw.rotation.y = Math.PI / 2;
    const ge = new THREE.Mesh(paneEW, glassMat); ge.position.set(-(L / 2 - 0.012), glassY, 0); ge.rotation.y = -Math.PI / 2;
    g.add(gw, ge);

    const list = ROOM4_VERIFIED_JERSEYS.filter((j) => j.island === isl.key);
    for (const j of list) {
      const bx = bayCentersLocalX[j.bay];
      const fSign = j.face === "north" ? 1 : -1;
      const jGroup = new THREE.Group();
      jGroup.position.set(bx, 0, fSign * 0.16);
      if (fSign < 0) jGroup.rotation.y = Math.PI;
      jGroup.name = "r4-jersey-" + j.id;
      g.add(jGroup);
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.38, 0.018), brassMat);
      rod.position.set(0, PLH + 0.045 + 0.69, -0.05); jGroup.add(rod);
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.022), brassMat);
      hanger.position.set(0, 1.84, -0.02); jGroup.add(hanger);
      const torsoTex = drawJerseyTorsoTexture(j);
      const torsoFrontMat = new THREE.MeshBasicMaterial({ map: torsoTex });
      const baseColorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(j.kit.baseHex) });
      const sleeveHex = j.kit.pattern === "contrasting-sleeves" || j.kit.pattern === "predator-graphic" ? j.kit.secondaryHex : j.kit.baseHex;
      const sleeveMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(sleeveHex) });
      const cuffMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(j.kit.collarHex) });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.085), [baseColorMat, baseColorMat, baseColorMat, baseColorMat, torsoFrontMat, baseColorMat]);
      torso.position.set(0, 1.48, 0.0); torso.name = "r4-jersey-torso-" + j.id; jGroup.add(torso);
      const sleeveLen = j.kit.longSleeve ? 0.56 : 0.25, sleeveW = 0.135;
      for (const sSign of [-1, 1] as const) {
        const sGroup = new THREE.Group();
        sGroup.position.set(sSign * 0.29, 1.77, 0); sGroup.rotation.z = sSign * 0.34;
        const sl = new THREE.Mesh(new THREE.BoxGeometry(sleeveW, sleeveLen, 0.072), sleeveMat);
        sl.position.set(0, -sleeveLen / 2, 0); sGroup.add(sl);
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(sleeveW + 0.006, 0.035, 0.076), cuffMat);
        cuff.position.set(0, -sleeveLen + 0.015, 0); sGroup.add(cuff);
        jGroup.add(sGroup);
      }
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.038, 0.092), cuffMat);
      collar.position.set(0, 1.855, 0); jGroup.add(collar);
      const plaqueTex = drawJerseyPlaqueTexture(j);
      const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });
      const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.38, 0.022), walnutMat);
      plaqueBack.position.set(0, 0.74, 0.06); plaqueBack.rotation.x = -0.32; jGroup.add(plaqueBack);
      const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.35), plaqueMat);
      plaqueFace.position.set(0, 0.744, 0.073); plaqueFace.rotation.x = -0.32; plaqueFace.name = "r4-jersey-plaque-" + j.id; jGroup.add(plaqueFace);
      for (const m of [torso, plaqueBack, plaqueFace]) {
        m.userData.exhibit = "archiveRoom4Jersey";
        m.userData.jerseyId = j.id;
        pickables.push(m);
      }
    }
    const wc = toWorld(isl.centerU, isl.centerV);
    obstacles.push({ x: wc.x, z: wc.z, hx: L / 2 + 0.06, hz: D / 2 + 0.06, yaw: groupYaw });
  }
}
