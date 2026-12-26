import * as THREE from "three";
import type { Room4Spot } from "./archiveRoom4";

export interface MiniStadiumBuildInput {
  group: THREE.Group;
  centerU: number;
  centerV: number;
  toWorld: (u: number, v: number) => { x: number; z: number };
  ef: { lx: number; lz: number; tx: number; tz: number };
  groupYaw: number;
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  pickables: THREE.Object3D[];
}

export const MINI_STADIUM_SPEC = {
  /** Aligned 1:1 with the surroundings mat centre (29.5, -17.7), which clears every monolith and the runner. */
  centerU: 29.5,
  centerV: -17.7,
  lengthU: 3.40,
  widthV: 2.50,
  deckY: 0.86,
  /** Horizontal scale only; deck height stays 0.86 m. */
  scaleXZ: 1.58,
} as const;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  return [c, g];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function drawPitchTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 640;
  const [c, g] = makeCanvas(W, H);
  const stripes = 14;
  const sw = W / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? "#3f6e47" : "#37633e";
    g.fillRect(i * sw, 0, sw + 1, H);
  }
  g.strokeStyle = "rgba(22, 36, 25, 0.28)";
  g.lineWidth = 28;
  g.strokeRect(0, 0, W, H);
  const padX = 56, padY = 44;
  const pw = W - padX * 2, ph = H - padY * 2;
  g.strokeStyle = "#f2ecdc";
  g.fillStyle = "#f2ecdc";
  g.lineWidth = 4;
  g.strokeRect(padX, padY, pw, ph);
  const cx = W / 2, cy = H / 2;
  g.beginPath(); g.moveTo(cx, padY); g.lineTo(cx, padY + ph); g.stroke();
  g.beginPath(); g.arc(cx, cy, 74, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
  const penW = 142, penH = 310, sixW = 50, sixH = 146;
  g.strokeRect(padX, cy - penH / 2, penW, penH);
  g.strokeRect(padX, cy - sixH / 2, sixW, sixH);
  g.beginPath(); g.arc(padX + 98, cy, 4.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(padX + 98, cy, 70, -0.66, 0.66); g.stroke();
  g.strokeRect(padX + pw - penW, cy - penH / 2, penW, penH);
  g.strokeRect(padX + pw - sixW, cy - sixH / 2, sixW, sixH);
  g.beginPath(); g.arc(padX + pw - 98, cy, 4.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(padX + pw - 98, cy, 70, Math.PI - 0.66, Math.PI + 0.66); g.stroke();
  const cr = 18;
  const corners: [number, number, number, number][] = [
    [padX, padY, 0, Math.PI / 2],
    [padX + pw, padY, Math.PI / 2, Math.PI],
    [padX + pw, padY + ph, Math.PI, Math.PI * 1.5],
    [padX, padY + ph, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [x, y, a0, a1] of corners) { g.beginPath(); g.arc(x, y, cr, a0, a1); g.stroke(); }
  return toTexture(c);
}

function drawSeatingTierTexture(): THREE.CanvasTexture {
  const W = 512, H = 256;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#3f3834";
  g.fillRect(0, 0, W, H);
  const rows = 10, rh = H / rows;
  for (let r = 0; r < rows; r++) {
    g.fillStyle = r % 2 === 0 ? "#4a423d" : "#38322e";
    g.fillRect(0, r * rh, W, rh - 2);
    g.fillStyle = "rgba(214, 185, 130, 0.22)";
    g.fillRect(0, r * rh + rh - 2, W, 2);
  }
  for (const ax of [64, 192, 320, 448]) {
    g.fillStyle = "#c8b9a3";
    g.fillRect(ax - 7, 0, 14, H);
    g.fillStyle = "#8f7a5e";
    for (let r = 0; r < rows * 2; r++) g.fillRect(ax - 6, r * (rh / 2), 12, 2);
  }
  return toTexture(c);
}

function drawLecternPlaqueTexture(): THREE.CanvasTexture {
  const W = 1024, H = 512;
  const [c, g] = makeCanvas(W, H);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#241d17");
  grad.addColorStop(1, "#18130f");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#c9a55b";
  g.lineWidth = 6;
  g.strokeRect(16, 16, W - 32, H - 32);
  g.strokeStyle = "rgba(201, 165, 91, 0.45)";
  g.lineWidth = 2;
  g.strokeRect(28, 28, W - 56, H - 56);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#d9b773";
  g.font = "700 22px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText("INTERACTIVE MINIATURE STADIUM · PLAYABLE EXHIBIT", W / 2, 72);
  g.fillStyle = "#faf3e4";
  g.font = "700 50px Georgia, Times New Roman, serif";
  g.fillText("STEP INTO THE CREASE", W / 2, 134);
  const moments = [
    ["1999 WWC FINAL", "Briana Scurry", "vs. Liu Ying"],
    ["1998 GOLD CUP", "Kasey Keller", "10 Saves vs. Brazil"],
    ["2014 WORLD CUP", "Tim Howard", "15 Saves vs. Belgium"],
  ];
  moments.forEach(([yr, name, sub], i) => {
    const cx = 196 + i * 316;
    g.fillStyle = "rgba(246, 239, 226, 0.08)";
    g.fillRect(cx - 140, 192, 280, 168);
    g.strokeStyle = "rgba(201, 165, 91, 0.55)";
    g.lineWidth = 2;
    g.strokeRect(cx - 140, 192, 280, 168);
    g.fillStyle = "#d9b773";
    g.font = "700 18px Montserrat, Helvetica Neue, Arial, sans-serif";
    g.fillText(yr, cx, 226);
    g.fillStyle = "#faf3e4";
    g.font = "700 27px Georgia, Times New Roman, serif";
    g.fillText(name, cx, 276);
    g.fillStyle = "#d8ccb5";
    g.font = "600 19px Montserrat, Helvetica Neue, Arial, sans-serif";
    g.fillText(sub, cx, 322);
  });
  g.fillStyle = "#b5914f";
  g.fillRect(212, 396, 600, 68);
  g.fillStyle = "#1c150f";
  g.font = "700 24px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText("WALK UP & CLICK OR PRESS ENTER TO PLAY", W / 2, 430);
  return toTexture(c);
}

export function buildArchiveMiniStadium(input: MiniStadiumBuildInput): { spots: Room4Spot[] } {
  const { group, centerU, centerV, toWorld, ef, groupYaw, obstacles, pickables } = input;
  const root = new THREE.Group();
  root.name = "archive-center-mini-stadium";
  root.position.set(-centerU, 0, centerV);
  group.add(root);
  const model = new THREE.Group();
  model.name = "archive-center-mini-stadium-model";
  model.scale.set(MINI_STADIUM_SPEC.scaleXZ, 1, MINI_STADIUM_SPEC.scaleXZ);
  root.add(model);

  const L = MINI_STADIUM_SPEC.lengthU;
  const W = MINI_STADIUM_SPEC.widthV;
  const deckY = MINI_STADIUM_SPEC.deckY;

  const bronzeMat = new THREE.MeshBasicMaterial({ color: 0x26201b });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x4b3626 });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: 0x36261a });
  const travertineMat = new THREE.MeshBasicMaterial({ color: 0xd9cfc0 });
  const travertineShadeMat = new THREE.MeshBasicMaterial({ color: 0xc5b9a7 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xb5914f });
  const canopyMat = new THREE.MeshBasicMaterial({ color: 0xe8e0d2, side: THREE.DoubleSide });
  const goalPostMat = new THREE.MeshBasicMaterial({ color: 0xf6f3eb });
  const goalNetMat = new THREE.MeshBasicMaterial({ color: 0xf2eee4, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
  const floodGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xf0d8a0, transparent: true, opacity: 0.10, depthWrite: false });
  const pitchMat = new THREE.MeshBasicMaterial({ map: drawPitchTexture() });
  const seatingMat = new THREE.MeshBasicMaterial({ map: drawSeatingTierTexture() });
  const seatingSideMat = new THREE.MeshBasicMaterial({ color: 0x3b3430 });
  const lecternMat = new THREE.MeshBasicMaterial({ map: drawLecternPlaqueTexture() });

  const clickableMeshes: THREE.Mesh[] = [];
  const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, name: string, clickable = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.name = name;
    model.add(m);
    if (clickable) clickableMeshes.push(m);
    return m;
  };

  // 1. Museum Architectural Pedestal Table (y = 0..0.86 m)
  addPart(new THREE.BoxGeometry(L - 0.18, 0.12, W - 0.18), bronzeMat, 0, 0.06, 0, "stadium-plinth");
  addPart(new THREE.BoxGeometry(L - 0.12, 0.025, W - 0.12), brassMat, 0, 0.132, 0, "stadium-plinth-brass");
  addPart(new THREE.BoxGeometry(L - 0.04, 0.66, W - 0.04), walnutMat, 0, 0.47, 0, "stadium-pedestal-body", true);
  addPart(new THREE.BoxGeometry(L - 0.44, 0.46, W - 0.01), travertineShadeMat, 0, 0.47, 0, "stadium-panel-ns");
  addPart(new THREE.BoxGeometry(L - 0.01, 0.46, W - 0.44), travertineShadeMat, 0, 0.47, 0, "stadium-panel-ew");
  addPart(new THREE.BoxGeometry(L, 0.045, W), walnutDarkMat, 0, 0.822, 0, "stadium-table-apron", true);
  addPart(new THREE.BoxGeometry(L + 0.025, 0.022, W + 0.025), brassMat, 0, 0.852, 0, "stadium-brass-lip");
  addPart(new THREE.BoxGeometry(L - 0.10, 0.026, W - 0.10), travertineMat, 0, deckY + 0.013, 0, "stadium-model-base", true);

  // 2. Miniature Pitch (1.84 m x 1.16 m)
  const pitchY = deckY + 0.032;
  const pitchL = 1.84, pitchW = 1.16;
  const pitchGeo = new THREE.PlaneGeometry(pitchL, pitchW);
  pitchGeo.rotateX(-Math.PI / 2);
  addPart(pitchGeo, pitchMat, 0, pitchY, 0, "stadium-pitch", true);
  const haloGeo = new THREE.PlaneGeometry(pitchL * 0.92, pitchW * 0.90);
  haloGeo.rotateX(-Math.PI / 2);
  addPart(haloGeo, haloMat, 0, pitchY + 0.003, 0, "stadium-pitch-halo");

  // 3. Miniature Soccer Goals
  const buildGoal = (side: -1 | 1) => {
    const gx = side * (pitchL / 2 - 0.10);
    const gw = 0.24, gh = 0.088, gd = 0.068, r = 0.006;
    const tag = side < 0 ? "west" : "east";
    addPart(new THREE.BoxGeometry(r * 2, gh, r * 2), goalPostMat, gx, pitchY + gh / 2, -gw / 2, "stadium-goal-" + tag + "-p1");
    addPart(new THREE.BoxGeometry(r * 2, gh, r * 2), goalPostMat, gx, pitchY + gh / 2, gw / 2, "stadium-goal-" + tag + "-p2");
    addPart(new THREE.BoxGeometry(r * 2, r * 2, gw + r * 2), goalPostMat, gx, pitchY + gh, 0, "stadium-goal-" + tag + "-bar");
    addPart(new THREE.BoxGeometry(gd, gh * 0.94, gw), goalNetMat, gx + side * (gd / 2), pitchY + gh * 0.47, 0, "stadium-goal-" + tag + "-net");
  };
  buildGoal(-1);
  buildGoal(1);

  // 4. Stepped Architectural Stadium Bowl
  const bowlBaseY = deckY + 0.026;
  const tierHeights = [0.075, 0.090, 0.105, 0.120];
  for (const s of [-1, 1] as const) {
    const tag = s < 0 ? "south" : "north";
    let curY = bowlBaseY;
    for (let t = 0; t < tierHeights.length; t++) {
      const td = 0.095;
      const zCenter = s * (pitchW / 2 + 0.08 + t * 0.095 + td / 2);
      const spanX = pitchL + 0.16 + t * 0.14;
      addPart(new THREE.BoxGeometry(spanX, tierHeights[t], td), [seatingSideMat, seatingSideMat, seatingMat, seatingSideMat, seatingMat, seatingMat], 0, curY + tierHeights[t] / 2, zCenter, "stadium-stand-" + tag + "-t" + t, true);
      curY += tierHeights[t] * 0.72;
    }
    const outerZ = s * (pitchW / 2 + 0.08 + tierHeights.length * 0.095 + 0.035);
    const facadeH = 0.38;
    const facadeSpan = pitchL + 0.62;
    addPart(new THREE.BoxGeometry(facadeSpan, facadeH, 0.07), travertineMat, 0, bowlBaseY + facadeH / 2, outerZ, "stadium-facade-" + tag, true);
    for (let i = -5; i <= 5; i++) {
      addPart(new THREE.BoxGeometry(0.038, facadeH + 0.02, 0.095), travertineShadeMat, i * 0.22, bowlBaseY + facadeH / 2, outerZ + s * 0.01, "stadium-rib-" + tag + "-" + i);
    }
    const canopy = addPart(new THREE.BoxGeometry(facadeSpan - 0.06, 0.022, 0.44), canopyMat, 0, bowlBaseY + facadeH + 0.125, outerZ - s * 0.14, "stadium-canopy-" + tag, true);
    canopy.rotation.x = s * 0.14;
    addPart(new THREE.BoxGeometry(facadeSpan - 0.04, 0.016, 0.018), brassMat, 0, bowlBaseY + facadeH + 0.096, outerZ - s * 0.35, "stadium-canopy-rim-" + tag);
    for (let i = -4; i <= 4; i += 2) {
      addPart(new THREE.BoxGeometry(0.022, 0.15, 0.022), brassMat, i * 0.26, bowlBaseY + facadeH + 0.065, outerZ - s * 0.01, "stadium-canopy-post-" + tag + "-" + i);
    }
  }
  for (const s of [-1, 1] as const) {
    const tag = s < 0 ? "west" : "east";
    let curY = bowlBaseY;
    for (let t = 0; t < 3; t++) {
      const td = 0.095;
      const xCenter = s * (pitchL / 2 + 0.08 + t * 0.095 + td / 2);
      const spanZ = pitchW + 0.14 + t * 0.14;
      addPart(new THREE.BoxGeometry(td, tierHeights[t], spanZ), [seatingMat, seatingMat, seatingMat, seatingSideMat, seatingSideMat, seatingSideMat], xCenter, curY + tierHeights[t] / 2, 0, "stadium-end-" + tag + "-t" + t, true);
      curY += tierHeights[t] * 0.72;
    }
    const outerX = s * (pitchL / 2 + 0.08 + 3 * 0.095 + 0.035);
    const facadeH = 0.30;
    const facadeSpanZ = pitchW + 0.56;
    addPart(new THREE.BoxGeometry(0.07, facadeH, facadeSpanZ), travertineMat, outerX, bowlBaseY + facadeH / 2, 0, "stadium-facade-" + tag, true);
    for (let i = -3; i <= 3; i++) {
      addPart(new THREE.BoxGeometry(0.092, facadeH + 0.02, 0.038), travertineShadeMat, outerX + s * 0.01, bowlBaseY + facadeH / 2, i * 0.24, "stadium-rib-" + tag + "-" + i);
    }
    addPart(new THREE.BoxGeometry(0.085, 0.018, facadeSpanZ + 0.02), brassMat, outerX, bowlBaseY + facadeH + 0.009, 0, "stadium-cap-" + tag);
  }

  // 4b. Four Travertine Architectural Corner Buttresses closing the bowl seams cleanly
  {
    const cX = pitchL / 2 + 0.08 + 3 * 0.095 + 0.035;
    const cZ = pitchW / 2 + 0.08 + 4 * 0.095 + 0.035;
    const cH = 0.36;
    const cPts: [number, number, string][] = [[-cX, -cZ, "sw"], [cX, -cZ, "se"], [-cX, cZ, "nw"], [cX, cZ, "ne"]];
    for (const [cx, cz, tag] of cPts) {
      addPart(new THREE.BoxGeometry(0.16, cH, 0.16), travertineMat, cx, bowlBaseY + cH / 2, cz, "stadium-corner-" + tag);
      addPart(new THREE.BoxGeometry(0.18, 0.02, 0.18), brassMat, cx, bowlBaseY + cH + 0.01, cz, "stadium-corner-cap-" + tag);
    }
  }

  // 5. Four Slender Antique-Brass Corner Floodlight Masts
  const mastX = pitchL / 2 + 0.38, mastZ = pitchW / 2 + 0.44, mastH = 0.84;
  const corners: [number, number, string][] = [[-mastX, -mastZ, "sw"], [mastX, -mastZ, "se"], [-mastX, mastZ, "nw"], [mastX, mastZ, "ne"]];
  for (const [cx, cz, tag] of corners) {
    addPart(new THREE.BoxGeometry(0.055, 0.04, 0.055), bronzeMat, cx, bowlBaseY + 0.02, cz, "stadium-mast-base-" + tag);
    addPart(new THREE.BoxGeometry(0.024, mastH, 0.024), brassMat, cx, bowlBaseY + mastH / 2, cz, "stadium-mast-" + tag);
    const headGroup = new THREE.Group();
    headGroup.position.set(cx, bowlBaseY + mastH, cz);
    headGroup.lookAt(0, pitchY + 0.05, 0);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.026), bronzeMat);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.055), floodGlowMat);
    glow.position.z = 0.015;
    headGroup.add(housing, glow);
    headGroup.name = "stadium-flood-" + tag;
    model.add(headGroup);
  }

  // 6. Two Integrated Angled Interactive Museum Lecterns (West & East ends)
  for (const side of [-1, 1] as const) {
    const tag = side < 0 ? "east" : "west";
    const lx = side * (L / 2 + 0.14);
    const lecGroup = new THREE.Group();
    lecGroup.position.set(lx, 0, 0);
    lecGroup.name = "stadium-lectern-" + tag;
    model.add(lecGroup);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.56), walnutDarkMat);
    post.position.set(-side * 0.04, 0.39, 0);
    lecGroup.add(post);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.96), walnutMat);
    deck.position.set(0.02 * side, 0.80, 0);
    deck.rotation.z = -side * 0.48;
    lecGroup.add(deck);
    clickableMeshes.push(deck);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.90, 0.45), lecternMat);
    face.rotation.order = "YXZ";
    face.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    face.rotation.x = -(Math.PI / 2 - 0.48);
    face.position.set(0.036 * side, 0.828, 0);
    face.name = "stadium-lectern-face-" + tag;
    lecGroup.add(face);
    clickableMeshes.push(face);
  }

  for (const m of clickableMeshes) {
    m.userData.exhibit = "archiveRoom4Playable";
    pickables.push(m);
  }

  const wc = toWorld(centerU, centerV);
  const S = MINI_STADIUM_SPEC.scaleXZ;
  obstacles.push({ x: wc.x, z: wc.z, hx: (L / 2 + 0.32) * S, hz: (W / 2 + 0.06) * S, yaw: groupYaw });

  const toWorldNormal = (nu: number, nv: number) => {
    const wx = ef.lx * nu - ef.tx * nv;
    const wz = ef.lz * nu - ef.tz * nv;
    const len = Math.hypot(wx, wz) || 1;
    return { nx: wx / len, nz: wz / len };
  };

  const spotOffsets: [string, number, number, number, number][] = [
    ["mini-stadium-west", (-L / 2 - 0.20) * S, 0, -1, 0],
    ["mini-stadium-east", (L / 2 + 0.20) * S, 0, 1, 0],
    ["mini-stadium-north", 0, (W / 2 + 0.10) * S, 0, 1],
    ["mini-stadium-south", 0, (-W / 2 - 0.10) * S, 0, -1],
  ];

  const spots: Room4Spot[] = spotOffsets.map(([id, du, dv, nu, nv]) => {
    const wp = toWorld(centerU + du, centerV + dv);
    const wn = toWorldNormal(nu, nv);
    return { id, kind: "playable", title: "Step Into the Crease: 3 Iconic Moments", x: wp.x, z: wp.z, nx: wn.nx, nz: wn.nz };
  });

  return { spots };
}


function roundedRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

function drawTree(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.fillStyle = "rgba(62, 74, 52, 0.28)";
  g.beginPath();
  g.arc(x + r * 0.12, y + r * 0.16, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#6d7a58";
  g.beginPath();
  g.arc(x, y, r * 0.86, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#7d8a64";
  g.beginPath();
  g.arc(x - r * 0.18, y - r * 0.16, r * 0.42, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#5c6848";
  g.beginPath();
  g.arc(x + r * 0.22, y + r * 0.18, r * 0.28, 0, Math.PI * 2);
  g.fill();
}

function drawParkingBay(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, vertical: boolean) {
  g.strokeStyle = "rgba(236, 230, 216, 0.78)";
  g.lineWidth = 2.2;
  if (vertical) {
    const n = Math.max(2, Math.round(w / 22));
    for (let i = 0; i <= n; i++) {
      const xx = x + (w * i) / n;
      g.beginPath();
      g.moveTo(xx, y);
      g.lineTo(xx, y + h);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w, y);
    g.stroke();
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x + w, y + h);
    g.stroke();
  } else {
    const n = Math.max(2, Math.round(h / 22));
    for (let i = 0; i <= n; i++) {
      const yy = y + (h * i) / n;
      g.beginPath();
      g.moveTo(x, yy);
      g.lineTo(x + w, yy);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + h);
    g.stroke();
    g.beginPath();
    g.moveTo(x + w, y);
    g.lineTo(x + w, y + h);
    g.stroke();
  }
}

function drawCrosswalk(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, verticalStripes: boolean) {
  g.fillStyle = "rgba(240, 234, 220, 0.82)";
  if (verticalStripes) {
    const n = 7;
    const sw = w / (n * 2 - 1);
    for (let i = 0; i < n; i++) g.fillRect(x + i * sw * 2, y, sw, h);
  } else {
    const n = 7;
    const sh = h / (n * 2 - 1);
    for (let i = 0; i < n; i++) g.fillRect(x, y + i * sh * 2, w, sh);
  }
}

/** Top-down architectural site plan of typical stadium surroundings, printed flat. */

export const STADIUM_DISTRICT_OUTLINE: readonly (readonly [number, number])[] = [[34.425, -36.263], [34.725, -35.862], [35.35, -34.638], [36.075, -32.763], [36.062, -32.675], [35.2, -32.663], [35.225, -30.062], [35.975, -30.038], [35.85, -29.512], [35.825, -28.913], [36.025, -28.137], [36.525, -27.413], [37.362, -26.575], [38.35, -25.737], [38.2, -25.712], [38.2, -23.362], [39.088, -23.35], [39.1, -25.038], [39.35, -24.788], [39.425, -24.512], [39.3, -24.038], [39.2, -22.712], [39.075, -22.312], [38.6, -21.162], [37.125, -18.188], [36.525, -16.762], [36.35, -16.012], [36.25, -14.762], [36.125, -14.212], [36.125, -13.287], [36.35, -12.312], [37.65, -8.887], [38.0, -7.712], [38.0, -7.387], [37.625, -6.787], [37.375, -6.137], [37.05, -6.287], [37.35, -6.287], [37.538, -8.825], [36.675, -8.887], [36.5, -6.787], [36.438, -6.625], [33.513, -8.55], [32.237, -9.25], [31.413, -9.525], [30.188, -9.525], [29.637, -9.65], [28.863, -9.65], [28.562, -9.6], [27.788, -9.325], [26.712, -8.725], [24.212, -7.125], [24.175, -7.137], [24.188, -7.7], [21.587, -7.775], [21.538, -6.9], [23.638, -6.825], [23.188, -6.6], [22.888, -6.575], [22.538, -6.675], [21.462, -6.8], [20.587, -6.975], [20.288, -6.975], [18.262, -7.325], [16.863, -7.225], [16.738, -7.55], [15.488, -7.125], [13.637, -6.975], [13.775, -8.037], [13.95, -10.712], [14.438, -11.175], [16.488, -12.5], [17.325, -13.237], [17.65, -13.787], [17.725, -14.087], [17.7, -14.862], [17.887, -15.575], [17.8, -13.562], [18.675, -13.512], [18.8, -16.137], [18.075, -16.188], [18.25, -17.087], [18.275, -17.688], [18.15, -18.462], [17.85, -19.062], [17.238, -19.675], [16.225, -20.287], [16.9, -22.562], [16.225, -22.788], [16.887, -23.35], [17.262, -23.275], [18.962, -22.25], [19.637, -21.95], [20.188, -21.8], [20.788, -21.8], [21.363, -21.925], [21.738, -22.1], [22.263, -22.45], [22.712, -22.825], [23.625, -23.788], [24.5, -24.612], [24.825, -25.288], [24.9, -25.962], [24.9, -26.837], [24.725, -28.837], [24.725, -29.737], [25.238, -29.225], [27.325, -31.188], [26.712, -31.825], [24.738, -29.975], [24.8, -30.663], [25.062, -30.925], [26.038, -31.425], [26.5, -31.863], [26.8, -32.312], [27.062, -32.575], [28.062, -33.2], [29.188, -33.8], [31.963, -35.125], [33.963, -35.975]];
export const STADIUM_DISTRICT_HOLES: readonly (readonly (readonly [number, number])[])[] = []; // monoliths stand on top of the flat mat

export const STADIUM_MAT_SPEC = {
  /** Stadium centre; the district artwork is drawn around this point. */
  centerU: 29.5,
  centerV: -17.7,
  y: 0.0046,
} as const;

const DISTRICT_TEX = { u0: 13.3, u1: 39.7, v0: -36.6, v1: -5.8, w: 3696, h: 4312 } as const;

type Pt = readonly [number, number];

/** Top-down architectural site plan of a stadium district, printed flat, in archive (u, v) metres. */
function drawStadiumDistrictTexture(): THREE.CanvasTexture {
  const T = DISTRICT_TEX;
  const [c, g] = makeCanvas(T.w, T.h);
  const spanU = T.u1 - T.u0, spanV = T.v1 - T.v0;
  const k = T.w / spanU; // px per metre
  const X = (u: number) => ((u - T.u0) / spanU) * T.w;
  const Y = (v: number) => ((T.v1 - v) / spanV) * T.h;
  const M = (m: number) => m * k;
  const SU = 29.5, SV = -17.7;

  const rrect = (u: number, v: number, w: number, h: number, r: number) => {
    // u,v = centre
    roundedRect(g, X(u - w / 2), Y(v + h / 2), M(w), M(h), M(r));
  };
  const fillRR = (u: number, v: number, w: number, h: number, r: number, fill: string) => {
    g.fillStyle = fill; rrect(u, v, w, h, r); g.fill();
  };
  const poly = (pts: Pt[]) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
    g.closePath();
  };
  const line = (pts: Pt[], color: string, wM: number, dash: number[] = []) => {
    g.strokeStyle = color; g.lineWidth = M(wM); g.setLineDash(dash.map(M));
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
    g.stroke(); g.setLineDash([]);
  };
  const ellipse = (u: number, v: number, ru: number, rv: number) => {
    g.beginPath(); g.ellipse(X(u), Y(v), M(ru), M(rv), 0, 0, Math.PI * 2);
  };
  const circle = (u: number, v: number, r: number, fill: string) => { g.fillStyle = fill; ellipse(u, v, r, r); g.fill(); };

  // ---------- ground: layered park lawns & greenbelts ----------
  g.fillStyle = "#6f8c58";
  g.fillRect(0, 0, T.w, T.h);
  // mowing bands
  g.fillStyle = "rgba(125, 154, 101, 0.55)";
  for (let v = T.v1; v > T.v0; v -= 2.4) g.fillRect(0, Y(v), T.w, M(1.2));
  // organic lawn tone variation
  for (let i = 0; i < 70; i++) {
    g.fillStyle = i % 2 ? "rgba(95, 124, 74, 0.28)" : "rgba(140, 168, 108, 0.22)";
    g.beginPath();
    g.ellipse((i * 733) % T.w, (i * 521) % T.h, M(1.6 + (i % 3) * 0.5), M(1.0 + (i % 4) * 0.3), i * 0.5, 0, Math.PI * 2);
    g.fill();
  }
  // warm-sandstone sidewalks framing the quiet streets
  const SIDEWALK = "#d8c8ab";
  const sidewalk = (pts: Pt[], w: number) => { g.lineCap = "butt"; g.lineJoin = "round"; line(pts, SIDEWALK, w); };
  sidewalk([[21.3, -4], [21.3, -38]], 3.3);
  sidewalk([[37.6, -4], [37.6, -38]], 3.1);
  sidewalk([[12, -11.9], [41, -11.9]], 3.1);
  sidewalk([[12, -27.6], [41, -27.6]], 3.1);
  // sandstone aprons around the buildings
  const apron = (u: number, v: number, w: number, h: number) => fillRR(u, v, w + 1.1, h + 1.1, 0.35, SIDEWALK);

  // ---------- street grid ----------
  // Quiet neighborhood lanes: ~60% of the former width, light warm stone-taupe, thin curb lines.
  const ROAD = "#b3a58e";
  const CURB = "rgba(128, 114, 94, 0.5)";
  const road = (pts: Pt[], w: number) => {
    g.lineCap = "butt"; g.lineJoin = "round";
    line(pts, CURB, w + 0.07);
    line(pts, ROAD, w);
  };
  // west street (vertical), east street (vertical), north street, south street
  road([[21.3, -4], [21.3, -38]], 1.38);
  road([[37.6, -4], [37.6, -38]], 1.26);
  road([[12, -11.9], [41, -11.9]], 1.32);
  road([[12, -27.6], [41, -27.6]], 1.32);

  // ---------- light-rail transit along the east street ----------
  // tracks on the east side of the east street
  line([[38.25, -4], [38.25, -38]], "#6d6358", 0.05);
  line([[38.55, -4], [38.55, -38]], "#6d6358", 0.05);
  g.strokeStyle = "#756a5d"; g.lineWidth = M(0.04);
  for (let v = -5; v > -37; v -= 0.45) { g.beginPath(); g.moveTo(X(38.15), Y(v)); g.lineTo(X(38.65), Y(v)); g.stroke(); }
  // station platform + canopy
  fillRR(39.25, -20.2, 0.95, 6.2, 0.2, "rgba(70, 58, 46, 0.22)");
  fillRR(39.15, -20.2, 0.95, 6.2, 0.2, "#cfc3b1");
  g.strokeStyle = "#8d7e6a"; g.lineWidth = M(0.05); rrect(39.15, -20.2, 0.95, 6.2, 0.2); g.stroke();
  fillRR(39.15, -20.2, 0.62, 5.6, 0.18, "#55728e");
  line([[39.15, -22.9], [39.15, -17.5]], "#3f5872", 0.05);
  for (let v = -22.6; v <= -17.6; v += 1.0) circle(39.15, v, 0.07, "#4e4740");
  // platform edge safety strip
  line([[38.72, -23.2], [38.72, -17.2]], "#d8c27a", 0.07, [0.18, 0.12]);

  // ---------- fan promenade / boulevard from the north street to the stadium ----------
  fillRR(SU, -13.6, 4.2, 4.8, 0.1, "#e3d5bc");
  // paving bands
  g.strokeStyle = "rgba(140, 124, 102, 0.35)"; g.lineWidth = M(0.03);
  for (let v = -11.6; v > -15.8; v -= 0.6) { g.beginPath(); g.moveTo(X(SU - 2.1), Y(v)); g.lineTo(X(SU + 2.1), Y(v)); g.stroke(); }
  // central decorative paving strip
  fillRR(SU, -13.7, 0.7, 4.2, 0.05, "#d9c8ab");
  // subtle warm-stone paver bands where the promenade crosses the quiet lanes
  const paverBand = (u: number, v: number, w: number, h: number) => {
    fillRR(u, v, w, h, 0.04, "rgba(206, 194, 174, 0.55)");
    g.strokeStyle = "rgba(140, 124, 102, 0.32)"; g.lineWidth = M(0.02);
    if (w > h) { for (let x = u - w / 2 + 0.3; x < u + w / 2; x += 0.3) { g.beginPath(); g.moveTo(X(x), Y(v + h / 2)); g.lineTo(X(x), Y(v - h / 2)); g.stroke(); } }
    else { for (let y = v - h / 2 + 0.3; y < v + h / 2; y += 0.3) { g.beginPath(); g.moveTo(X(u - w / 2), Y(y)); g.lineTo(X(u + w / 2), Y(y)); g.stroke(); } }
  };
  paverBand(SU, -11.9, 3.2, 1.32);
  for (const uu of [21.3, 37.6]) paverBand(uu, -11.9, uu === 21.3 ? 1.38 : 1.26, 3.0);

  // ---------- central travertine concourse plaza ----------
  g.fillStyle = "#e3d5bc"; ellipse(SU, SV, 5.44, 4.49); g.fill();
  g.strokeStyle = "#c9b48f"; g.lineWidth = M(0.07); ellipse(SU, SV, 5.44, 4.49); g.stroke();
  g.save(); ellipse(SU, SV, 5.31, 4.36); g.clip();
  g.strokeStyle = "rgba(150, 132, 108, 0.36)"; g.lineWidth = M(0.025);
  for (let u = SU - 4.4; u <= SU + 4.4; u += 0.4) { g.beginPath(); g.moveTo(X(u), Y(SV + 3.6)); g.lineTo(X(u), Y(SV - 3.6)); g.stroke(); }
  for (let v = SV - 3.6; v <= SV + 3.6; v += 0.4) { g.beginPath(); g.moveTo(X(SU - 4.4), Y(v)); g.lineTo(X(SU + 4.4), Y(v)); g.stroke(); }
  g.restore();
  // drop-off loop around the plaza
  g.strokeStyle = "rgba(128, 114, 94, 0.5)"; g.lineWidth = M(0.45); ellipse(SU, SV, 6.26, 5.25); g.stroke();
  g.strokeStyle = "#a89c8a"; g.lineWidth = M(0.38); ellipse(SU, SV, 6.26, 5.25); g.stroke();
  // connectors from the loop to the streets
  road([[SU, SV - 5.06], [SU, -27.6]], 0.8);
  road([[SU + 6.19, SV], [37.6, SV]], 0.8);
  road([[SU - 6.19, SV], [21.3, SV]], 0.8);
  // entry gates on the plaza rim (north, west, east, south)
  const gate = (u: number, v: number, horiz: boolean) => {
    const w = horiz ? 1.5 : 0.42, h = horiz ? 0.42 : 1.5;
    fillRR(u + 0.08, v - 0.08, w, h, 0.06, "rgba(60, 48, 38, 0.25)");
    fillRR(u, v, w, h, 0.06, "#cdbfa9");
    g.strokeStyle = "#6e604f"; g.lineWidth = M(0.04); rrect(u, v, w, h, 0.06); g.stroke();
    const n = 4;
    for (let i = 0; i < n; i++) {
      if (horiz) fillRR(u - w / 2 + (i + 0.5) * (w / n), v, 0.16, 0.2, 0.02, "#5d5146");
      else fillRR(u, v - h / 2 + (i + 0.5) * (h / n), 0.2, 0.16, 0.02, "#5d5146");
    }
  };
  gate(SU, SV + 4.74, true);
  gate(SU, SV - 4.74, true);
  gate(SU - 5.75, SV, false);
  gate(SU + 5.75, SV, false);
  // ticket booths flanking the north gate
  for (const s of [-1, 1]) {
    fillRR(SU + s * 1.9 + 0.06, SV + 5.12 - 0.06, 0.62, 0.62, 0.08, "rgba(60, 48, 38, 0.25)");
    fillRR(SU + s * 1.9, SV + 5.12, 0.62, 0.62, 0.08, "#b98a6c");
    g.strokeStyle = "#6e5040"; g.lineWidth = M(0.035); rrect(SU + s * 1.9, SV + 5.12, 0.62, 0.62, 0.08); g.stroke();
    fillRR(SU + s * 1.9, SV + 5.12, 0.3, 0.3, 0.04, "#e2d6c2");
  }

  // ---------- buildings ----------
  type Roof = { u: number; v: number; w: number; h: number; fill: string; ridge?: "u" | "v"; sky?: boolean; court?: boolean; label?: string };
  const building = (b: Roof) => {
    const { u, v, w, h } = b;
    apron(u, v, w, h);
    // flat drop shadow
    fillRR(u + 0.16, v - 0.16, w, h, 0.12, "rgba(58, 46, 36, 0.26)");
    fillRR(u, v, w, h, 0.12, b.fill);
    g.strokeStyle = "rgba(62, 50, 40, 0.75)"; g.lineWidth = M(0.05); rrect(u, v, w, h, 0.12); g.stroke();
    // parapet inset line
    g.strokeStyle = "rgba(255, 250, 240, 0.28)"; g.lineWidth = M(0.035); rrect(u, v, w - 0.3, h - 0.3, 0.08); g.stroke();
    if (b.ridge === "u") line([[u - w / 2 + 0.35, v], [u + w / 2 - 0.35, v]], "rgba(70, 58, 46, 0.45)", 0.05);
    if (b.ridge === "v") line([[u, v - h / 2 + 0.35], [u, v + h / 2 - 0.35]], "rgba(70, 58, 46, 0.45)", 0.05);
    if (b.sky) {
      const cols = Math.max(1, Math.floor((w - 0.8) / 0.9));
      const rows = Math.max(1, Math.floor((h - 0.8) / 0.9));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const su = u - ((cols - 1) * 0.9) / 2 + i * 0.9;
        const sv = v - ((rows - 1) * 0.9) / 2 + j * 0.9;
        fillRR(su, sv, 0.5, 0.34, 0.03, "#8fa3a8");
        g.strokeStyle = "rgba(50, 44, 38, 0.6)"; g.lineWidth = M(0.025); rrect(su, sv, 0.5, 0.34, 0.03); g.stroke();
      }
    }
    if (b.court) {
      fillRR(u, v, w * 0.42, h * 0.42, 0.08, "#6f8c58");
      g.strokeStyle = "rgba(62, 50, 40, 0.55)"; g.lineWidth = M(0.03); rrect(u, v, w * 0.42, h * 0.42, 0.08); g.stroke();
      circle(u, v, Math.min(w, h) * 0.07, "#4f6b3e");
    }
    // rooftop plant
    fillRR(u + w / 2 - 0.55, v - h / 2 + 0.5, 0.42, 0.32, 0.03, "rgba(90, 80, 70, 0.55)");
  };
  const buildings: Roof[] = [
    // north-west block: supporters' pub & restaurant
    { u: 17.55, v: -8.9, w: 5.3, h: 3.9, fill: "#b96248", ridge: "u" },
    // north: team store / fan pavilion
    { u: 25.6, v: -8.6, w: 4.8, h: 3.3, fill: "#cfa163", sky: true },
    // north-east: broadcast / press annex
    { u: 33.4, v: -8.5, w: 5.3, h: 3.2, fill: "#55728e", ridge: "u" },
    // west side mixed-use block with courtyard
    { u: 17.35, v: -18.2, w: 5.3, h: 7.0, fill: "#d8b279", court: true },
    // east mixed-use block
    { u: 34.1, v: -14.4, w: 4.1, h: 2.8, fill: "#cfa163", ridge: "v" },
    // south-west block
    { u: 17.6, v: -31.3, w: 5.0, h: 4.3, fill: "#a9553e", ridge: "u" },
    // south block: mixed-use with courtyard
    { u: 32.6, v: -32.1, w: 5.8, h: 4.7, fill: "#d8b279", court: true },
    // south-east small block
    { u: 35.2, v: -24.6, w: 1.9, h: 2.8, fill: "#496580", ridge: "v" },
  ];
  for (const b of buildings) building(b);

  // pub terrace: tables with umbrellas on the south side of the pub
  for (let i = 0; i < 4; i++) {
    const tu = 15.8 + i * 1.0, tv = -11.0 - 0.0;
    circle(tu + 0.04, tv - 0.04, 0.3, "rgba(58, 46, 36, 0.2)");
    circle(tu, tv, 0.3, i % 2 ? "#efe2c8" : "#b04a36");
    circle(tu, tv, 0.06, "#5a4a3a");
  }

  // ---------- fan plaza with fountain and food-stall tents (west) ----------
  fillRR(24.45, -21.9, 4.3, 5.9, 0.3, "#e0d1b6");
  g.strokeStyle = "rgba(140, 124, 102, 0.35)"; g.lineWidth = M(0.025);
  for (let v = -19.4; v > -24.5; v -= 0.5) { g.beginPath(); g.moveTo(X(22.35), Y(v)); g.lineTo(X(26.55), Y(v)); g.stroke(); }
  // fountain
  circle(24.55 + 0.08, -21.3 - 0.08, 1.0, "rgba(58, 46, 36, 0.18)");
  circle(24.55, -21.3, 1.15, "#d9c8ab");
  circle(24.55, -21.3, 0.98, "#5d92ad");
  circle(24.55, -21.3, 0.62, "#7cb1ca");
  circle(24.55, -21.3, 0.22, "#e6f0f2");
  // reflecting-pool strip south of the fountain
  fillRR(23.35, -22.55, 1.5, 0.42, 0.18, "#5d92ad");
  fillRR(25.75, -22.55, 1.5, 0.42, 0.18, "#5d92ad");
  g.strokeStyle = "#8d7e6a"; g.lineWidth = M(0.05); ellipse(24.55, -21.3, 1.0, 1.0); g.stroke();
  // food stall tents (striped flat canopies)
  const tent = (u: number, v: number, w: number, h: number, a: string, b: string) => {
    fillRR(u + 0.1, v - 0.1, w, h, 0.05, "rgba(58, 46, 36, 0.22)");
    g.save(); rrect(u, v, w, h, 0.05); g.clip();
    g.fillStyle = a; g.fillRect(X(u - w / 2), Y(v + h / 2), M(w), M(h));
    g.fillStyle = b;
    for (let x = -w / 2; x < w / 2; x += 0.36) g.fillRect(X(u + x), Y(v + h / 2), M(0.18), M(h));
    g.restore();
    g.strokeStyle = "rgba(62, 50, 40, 0.7)"; g.lineWidth = M(0.035); rrect(u, v, w, h, 0.05); g.stroke();
    line([[u - w / 2, v], [u + w / 2, v]], "rgba(62, 50, 40, 0.45)", 0.03);
  };
  tent(23.6, -23.6, 1.3, 0.9, "#f0e4cc", "#a8432f");
  tent(25.5, -23.6, 1.3, 0.9, "#f0e4cc", "#2f4666");
  tent(24.55, -19.55, 1.6, 0.8, "#f0e4cc", "#c08a2e");

  // ---------- community park + warm-up mini-pitch (south) ----------
  fillRR(27.6, -31.3, 8.2, 5.6, 0.6, "#5f7c4a");
  fillRR(27.6, -31.3, 7.8, 5.2, 0.5, "#7d9a65");
  // park paths
  line([[24.0, -31.3], [31.2, -31.3]], "#c9bca6", 0.28);
  line([[27.6, -28.8], [27.6, -33.8]], "#c9bca6", 0.28);
  // mini-pitch
  const PU = 27.6, PV = -31.3, PL = 4.7, PW = 2.95;
  fillRR(PU, PV, PL + 0.4, PW + 0.4, 0.06, "#5a7a45");
  g.strokeStyle = "rgba(242, 236, 220, 0.88)"; g.lineWidth = M(0.05);
  g.strokeRect(X(PU - PL / 2), Y(PV + PW / 2), M(PL), M(PW));
  g.beginPath(); g.moveTo(X(PU), Y(PV + PW / 2)); g.lineTo(X(PU), Y(PV - PW / 2)); g.stroke();
  g.beginPath(); g.arc(X(PU), Y(PV), M(0.5), 0, Math.PI * 2); g.stroke();
  g.strokeRect(X(PU - PL / 2), Y(PV + 0.7), M(0.6), M(1.4));
  g.strokeRect(X(PU + PL / 2 - 0.6), Y(PV + 0.7), M(0.6), M(1.4));

  // ---------- small parking lot (south-east), one modest piece ----------
  fillRR(33.9, -24.0, 3.6, 4.4, 0.12, "#bdae95");
  const bay = (x0: number, x1: number, vTop: number, vBot: number) => {
    g.strokeStyle = "rgba(232, 224, 208, 0.6)"; g.lineWidth = M(0.03);
    const n = Math.round((x1 - x0) / 0.5);
    for (let i = 0; i <= n; i++) { const xx = x0 + ((x1 - x0) * i) / n; g.beginPath(); g.moveTo(X(xx), Y(vTop)); g.lineTo(X(xx), Y(vBot)); g.stroke(); }
    g.beginPath(); g.moveTo(X(x0), Y(vTop)); g.lineTo(X(x1), Y(vTop)); g.stroke();
    g.beginPath(); g.moveTo(X(x0), Y(vBot)); g.lineTo(X(x1), Y(vBot)); g.stroke();
  };
  bay(32.35, 35.45, -22.25, -23.25);
  bay(32.35, 35.45, -24.6, -25.6);
  // drop-off bay on the south connector
  fillRR(SU + 1.0, -25.3, 0.55, 2.4, 0.1, "#bdae95");

  // ---------- trees ----------
  const tree = (u: number, v: number, r: number) => {
    circle(u + r * 0.14, v - r * 0.16, r, "rgba(50, 58, 42, 0.26)");
    circle(u, v, r * 0.88, "#4f7040");
    circle(u - r * 0.18, v + r * 0.16, r * 0.42, "#6f9456");
    circle(u + r * 0.22, v - r * 0.18, r * 0.28, "#3f5e34");
  };
  // promenade rows
  // promenade rows stop short of the enlarged concourse plaza (north rim at v ≈ -13.2)
  for (const v of [-12.0, -12.9]) { tree(SU - 2.5, v, 0.42); tree(SU + 2.5, v, 0.42); }
  // street trees along west & east streets
  for (let v = -6.5; v > -35.5; v -= 2.2) {
    if (Math.abs(v - -11.9) < 1.6 || Math.abs(v - -27.6) < 1.6) continue;
    tree(22.45, v, 0.36); tree(20.15, v, 0.36);
  }
  for (let v = -6.5; v > -35.5; v -= 2.2) {
    if (Math.abs(v - -11.9) < 1.6 || Math.abs(v - -27.6) < 1.6 || (v < -16.5 && v > -24)) continue;
    tree(36.5, v, 0.36);
  }
  // north & south street trees
  for (let u = 15; u < 37; u += 2.2) {
    if (Math.abs(u - 21.3) < 1.6 || Math.abs(u - 37.6) < 1.6 || Math.abs(u - SU) < 2.6) continue;
    tree(u, -13.1, 0.34); tree(u, -10.7, 0.34);
    tree(u, -26.4, 0.34); tree(u, -28.8, 0.34);
  }
  // park trees
  for (const [u, v, r] of [[24.35, -29.45, 0.45], [24.4, -33.15, 0.5], [30.85, -29.45, 0.45], [30.8, -33.15, 0.5], [27.6, -33.55, 0.36]] as const) tree(u, v, r);
  // plaza trees
  for (const [u, v] of [[23.1, -20.2], [26.0, -20.2], [23.1, -22.6], [26.0, -22.6]] as const) tree(u, v, 0.32);
  // greenbelt groves on the lawn pockets (west, east, north, south edges)
  for (const [u, v, r] of [
    [14.6, -14.0, 0.5], [15.2, -15.2, 0.4], [14.4, -24.2, 0.48], [15.3, -25.4, 0.38], [14.8, -34.0, 0.46],
    [38.6, -10.0, 0.42], [38.4, -28.6, 0.46], [38.7, -33.4, 0.4],
    [23.6, -6.6, 0.42], [28.4, -6.5, 0.4], [31.0, -6.7, 0.44],
    [22.6, -35.0, 0.46], [33.0, -35.3, 0.42], [35.6, -34.6, 0.4],
    [23.0, -25.6, 0.4], [34.6, -21.6, 0.42],
  ] as const) tree(u, v, r);
  // loop-side trees
  for (const [u, v] of [[22.9, -13.9], [36.1, -13.8], [22.9, -22.6], [36.2, -21.9]] as const) tree(u, v, 0.4);

  const tex = toTexture(c);
  tex.anisotropy = 16;
  return tex;
}

function districtShapePath(pts: readonly Pt[], path: THREE.Path) {
  pts.forEach((p, i) => (i ? path.lineTo(-p[0], -p[1]) : path.moveTo(-p[0], -p[1])));
  path.closePath();
}

/** Thin flat border ribbon following a closed contour, centred on the contour. */
function borderRibbon(pts: readonly Pt[], width: number, y: number, mat: THREE.Material, name: string): THREE.Mesh {
  const n = pts.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const n1 = [-(p[1] - a[1]), p[0] - a[0]], n2 = [-(b[1] - p[1]), b[0] - p[0]];
    const l1 = Math.hypot(n1[0], n1[1]) || 1, l2 = Math.hypot(n2[0], n2[1]) || 1;
    let nx = n1[0] / l1 + n2[0] / l2, nv = n1[1] / l1 + n2[1] / l2;
    const ln = Math.hypot(nx, nv) || 1; nx /= ln; nv /= ln;
    const miter = Math.min(2, 1 / Math.max(0.5, (nx * n2[0]) / l2 + (nv * n2[1]) / l2));
    const hw = (width / 2) * miter;
    pos.push(-(p[0] + nx * hw), y, p[1] + nv * hw, -(p[0] - nx * hw), y, p[1] - nv * hw);
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = i * 2 + 1, c2 = ((i + 1) % n) * 2, d = ((i + 1) % n) * 2 + 1;
    idx.push(a, b, c2, b, d, c2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.renderOrder = 2;
  return mesh;
}

/** Flat walkable stadium-district mat, clipped to the inner edge of the winding runner. No collider. */
export function buildStadiumSurroundingsMat(input: {
  group: THREE.Group;
  centerU: number;
  centerV: number;
}): void {
  const { group } = input;
  const shape = new THREE.Shape();
  districtShapePath(STADIUM_DISTRICT_OUTLINE, shape);
  for (const hole of STADIUM_DISTRICT_HOLES) {
    const p = new THREE.Path();
    districtShapePath(hole, p);
    shape.holes.push(p);
  }
  const geo = new THREE.ShapeGeometry(shape, 8);
  geo.rotateX(-Math.PI / 2);
  const T = DISTRICT_TEX;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const u = -pos.getX(i);
    const v = pos.getZ(i);
    uv[i * 2] = (u - T.u0) / (T.u1 - T.u0);
    uv[i * 2 + 1] = (v - T.v0) / (T.v1 - T.v0); // flipY: uv.y=1 is the canvas top (v = v1)
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const mat = new THREE.MeshBasicMaterial({
    map: drawStadiumDistrictTexture(),
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = STADIUM_MAT_SPEC.y;
  mesh.name = "archive-stadium-surroundings-mat";
  mesh.renderOrder = 1;
  group.add(mesh);

  const walnut = new THREE.MeshBasicMaterial({ color: 0x4a3728, side: THREE.DoubleSide });
  const brass = new THREE.MeshBasicMaterial({ color: 0xb5914f, side: THREE.DoubleSide });
  const loops: (readonly Pt[])[] = [STADIUM_DISTRICT_OUTLINE, ...STADIUM_DISTRICT_HOLES];
  loops.forEach((loop, i) => {
    group.add(borderRibbon(loop, 0.11, STADIUM_MAT_SPEC.y + 0.0006, walnut, "archive-stadium-mat-border-" + i));
    group.add(borderRibbon(loop, 0.035, STADIUM_MAT_SPEC.y + 0.001, brass, "archive-stadium-mat-border-brass-" + i));
  });
}
