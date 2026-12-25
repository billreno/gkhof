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
  centerU: 27.0,
  centerV: -21.0,
  lengthU: 3.40,
  widthV: 2.50,
  deckY: 0.86,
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
    root.add(m);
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
    root.add(headGroup);
  }

  // 6. Two Integrated Angled Interactive Museum Lecterns (West & East ends)
  for (const side of [-1, 1] as const) {
    const tag = side < 0 ? "east" : "west";
    const lx = side * (L / 2 + 0.14);
    const lecGroup = new THREE.Group();
    lecGroup.position.set(lx, 0, 0);
    lecGroup.name = "stadium-lectern-" + tag;
    root.add(lecGroup);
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
  obstacles.push({ x: wc.x, z: wc.z, hx: L / 2 + 0.32, hz: W / 2 + 0.06, yaw: groupYaw });

  const toWorldNormal = (nu: number, nv: number) => {
    const wx = ef.lx * nu - ef.tx * nv;
    const wz = ef.lz * nu - ef.tz * nv;
    const len = Math.hypot(wx, wz) || 1;
    return { nx: wx / len, nz: wz / len };
  };

  const spotOffsets: [string, number, number, number, number][] = [
    ["mini-stadium-west", -L / 2 - 0.20, 0, -1, 0],
    ["mini-stadium-east", L / 2 + 0.20, 0, 1, 0],
    ["mini-stadium-north", 0, W / 2 + 0.10, 0, 1],
    ["mini-stadium-south", 0, -W / 2 - 0.10, 0, -1],
  ];

  const spots: Room4Spot[] = spotOffsets.map(([id, du, dv, nu, nv]) => {
    const wp = toWorld(centerU + du, centerV + dv);
    const wn = toWorldNormal(nu, nv);
    return { id, kind: "playable", title: "Step Into the Crease: 3 Iconic Moments", x: wp.x, z: wp.z, nx: wn.nx, nz: wn.nz };
  });

  return { spots };
}
