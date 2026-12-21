import * as THREE from "three";

export const DOOR_S0 = 0.72;
export const DOOR_S1 = 3.12;

export type OutdoorFrame = {
  origin: { x: number; z: number };
  yaw: number;
  toWorld: (lx: number, lz: number) => { x: number; z: number };
  toLocal: (wx: number, wz: number) => { x: number; z: number };
};

export type GkWarsOutdoorResult = {
  group: THREE.Group;
  organizerPos: { x: number; z: number };
  organizerHit: THREE.Mesh;
  walkable: (wx: number, wz: number) => boolean;
  update: (t: number, camPos: THREE.Vector3) => void;
};

type FrameFn = (s: number) => {
  x: number;
  z: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
  right: { x: number; z: number };
};

function makeSignTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 300;
  const g = cv.getContext("2d")!;

  // Warm museum walnut & cream plaque matching the Hall's architectural signage
  g.fillStyle = "#f5efe2";
  g.fillRect(0, 0, cv.width, cv.height);

  // Outer brass border + inner hairline
  g.strokeStyle = "#b08a47";
  g.lineWidth = 10;
  g.strokeRect(10, 10, cv.width - 20, cv.height - 20);
  g.strokeStyle = "rgba(176,138,71,0.45)";
  g.lineWidth = 2;
  g.strokeRect(24, 24, cv.width - 48, cv.height - 48);

  // Subtle eyebrow
  g.fillStyle = "#8a6b35";
  g.font = "600 22px Montserrat, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("OUTDOOR GROUNDS · 3v3 TOURNAMENT", cv.width / 2, 64);

  // Main title: Goalkeeper Wars
  g.fillStyle = "#211c17";
  g.font = "700 58px Teko, Montserrat, sans-serif";
  g.fillText("GOALKEEPER WARS", cv.width / 2, 134);

  // Crisp vector directional arrow pointing left into the open double glass doors
  g.strokeStyle = "#9c742c";
  g.fillStyle = "#9c742c";
  g.lineWidth = 10;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(cv.width / 2 + 64, 218);
  g.lineTo(cv.width / 2 - 58, 218);
  g.moveTo(cv.width / 2 - 22, 188);
  g.lineTo(cv.width / 2 - 60, 218);
  g.lineTo(cv.width / 2 - 22, 248);
  g.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeLintelTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 640;
  cv.height = 128;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#2a241f";
  g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = "#c49c56";
  g.lineWidth = 4;
  g.strokeRect(6, 6, cv.width - 12, cv.height - 12);
  g.fillStyle = "#f4ecdc";
  g.font = "600 54px Teko, Montserrat, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  try { (g as any).letterSpacing = "3px"; } catch {}
  g.fillText("DICICCO SPORTS COMPLEX", cv.width / 2, cv.height / 2 + 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeClipboardSheetTexture(): THREE.CanvasTexture {
  // High-resolution portrait sheet (aspect matches the 0.24 x 0.33 sheet plane).
  const W = 960;
  const H = 1320;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fbf8f0";
  g.fillRect(0, 0, W, H);

  // Header
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#8a6b35";
  g.font = "600 36px Montserrat, sans-serif";
  g.fillText("GOALKEEPER WARS", W / 2, 62);
  g.fillStyle = "#211c17";
  g.font = "700 66px Teko, Montserrat, sans-serif";
  g.fillText("16-TEAM BRACKET", W / 2, 126);
  g.strokeStyle = "#9c742c";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(60, 170);
  g.lineTo(W - 60, 170);
  g.stroke();

  // Round labels
  g.fillStyle = "#6b5f50";
  g.font = "700 24px Montserrat, sans-serif";
  const labelY = 208;
  g.fillText("R16", 116, labelY);
  g.fillText("QF", 258, labelY);
  g.fillText("SF", 370, labelY);
  g.fillText("FINAL", W / 2, labelY);
  g.fillText("SF", W - 370, labelY);
  g.fillText("QF", W - 258, labelY);
  g.fillText("R16", W - 116, labelY);

  // Symmetrical split bracket: 8 seeds on the left feeding right, 8 on the right
  // feeding left, meeting at the centre Final / Champion.
  const top = 262;
  const bottom = 1170;
  const n = 8;
  const step = (bottom - top) / (n - 1);
  const seedsL = [1, 8, 4, 5, 2, 7, 3, 6];
  const seedsR = [7, 3, 6, 2, 5, 4, 8, 1];
  const ink = "#4a4238";
  g.lineCap = "square";

  const slot = (x0: number, x1: number, y: number, text: string, mirror: boolean) => {
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
    g.fillStyle = "#26211c";
    g.font = "700 26px Montserrat, sans-serif";
    g.textAlign = mirror ? "right" : "left";
    if (mirror) g.fillText(text, x0 - 8, y - 18);
    else g.fillText(text, x0 + 8, y - 18);
  };

  // Column x positions (left side); right side is mirrored.
  const c0a = 36;
  const c0b = 196; // seed slots
  const c1 = 312; // R16 winners
  const c2 = 414; // QF winners
  const c3 = 468; // SF winners -> final
  const mx = (a: number) => W - a;

  const drawHalf = (mirror: boolean, seeds: number[]): number => {
    const X = (x: number) => (mirror ? mx(x) : x);
    const ys = seeds.map((_, i) => top + i * step);
    seeds.forEach((sd, i) => slot(X(c0a), X(c0b), ys[i], String(sd), mirror));
    const link = (xa: number, xb: number, ya: number, yb: number) => {
      const ym = (ya + yb) / 2;
      g.strokeStyle = ink;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(X(xa), ya);
      g.lineTo(X(xa), yb);
      g.stroke();
      g.beginPath();
      g.moveTo(X(xa), ym);
      g.lineTo(X(xb), ym);
      g.stroke();
      return ym;
    };
    const r16: number[] = [];
    for (let i = 0; i < 4; i++) r16.push(link(c0b, c1, ys[2 * i], ys[2 * i + 1]));
    const qf: number[] = [];
    for (let i = 0; i < 2; i++) qf.push(link(c1, c2, r16[2 * i], r16[2 * i + 1]));
    return link(c2, c3, qf[0], qf[1]);
  };
  const sfL = drawHalf(false, seedsL);
  drawHalf(true, seedsR);

  // Centre final: both semifinal winners feed into the champion box.
  const finalY = sfL;
  g.strokeStyle = "#9c742c";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(c3, finalY);
  g.lineTo(W - c3, finalY);
  g.stroke();
  const bw = 170;
  const bh = 120;
  const boxTop = finalY - bh - 30;
  g.fillStyle = "#f3e7c9";
  g.fillRect(W / 2 - bw / 2, boxTop, bw, bh);
  g.strokeStyle = "#9c742c";
  g.lineWidth = 4;
  g.strokeRect(W / 2 - bw / 2, boxTop, bw, bh);
  // Little trophy cup
  g.fillStyle = "#b08a47";
  const ty = boxTop + 18;
  g.beginPath();
  g.moveTo(W / 2 - 28, ty);
  g.lineTo(W / 2 + 28, ty);
  g.lineTo(W / 2 + 17, ty + 36);
  g.lineTo(W / 2 - 17, ty + 36);
  g.closePath();
  g.fill();
  g.fillRect(W / 2 - 5, ty + 36, 10, 14);
  g.fillRect(W / 2 - 24, ty + 50, 48, 9);
  g.fillStyle = "#6b4f1d";
  g.font = "700 24px Montserrat, sans-serif";
  g.textAlign = "center";
  g.fillText("CHAMPION", W / 2, finalY + 34);

  // Footer legend
  g.fillStyle = "#6b5f50";
  g.font = "600 26px Montserrat, sans-serif";
  g.fillText("ROUND OF 16   \u203A   QUARTERFINALS   \u203A   SEMIFINALS   \u203A   FINAL", W / 2, 1252);
  g.font = "500 24px Montserrat, sans-serif";
  g.fillText("3v3 Goalkeeper Wars  \u00b7  First to 5 points", W / 2, 1290);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Builds:
 *  1. Permanently open double glass doors on the right glass wall (s = DOOR_S0..DOOR_S1)
 *     plus the "Goalkeeper Wars / ←" museum sign right beside the opening.
 *  2. Stone/gravel landscaped outdoor pathway exiting the doors, circling the fountain/pond,
 *     and looping completely around the main outdoor field on the right.
 *  3. A friendly 3D tournament organizer holding a clipboard standing between the main field
 *     and the Hall of Fame alongside the pathway.
 */
export function buildGkWarsOutdoor(
  frameAt: FrameFn,
  ceiling: number,
  outFrame: OutdoorFrame,
): GkWarsOutdoorResult {
  const root = new THREE.Group();
  root.name = "gk-wars-outdoor";

  // ---------------------------------------------------------------------------
  // 1. Permanently open double glass doors + architectural signage (world space)
  // ---------------------------------------------------------------------------
  const f0 = frameAt(DOOR_S0);
  const f1 = frameAt(DOOR_S1);
  const p0 = new THREE.Vector3(f0.right.x, 0, f0.right.z);
  const p1 = new THREE.Vector3(f1.right.x, 0, f1.right.z);
  const doorWidth = p0.distanceTo(p1);
  const wallDir = p1.clone().sub(p0).normalize(); // along increasing s
  const wallYaw = Math.atan2(wallDir.x, wallDir.z);
  // Outward normal (pointing out of the hall into the grounds)
  const midF = frameAt((DOOR_S0 + DOOR_S1) / 2);
  const outNormal = new THREE.Vector3(-midF.lx, 0, -midF.lz).normalize();
  const doorMid = p0.clone().add(p1).multiplyScalar(0.5);

  const frameMat = new THREE.MeshBasicMaterial({ color: 0x2c2825 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xc49c56 });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xcfe0e4,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const DOOR_H = 2.66;
  const leafW = doorWidth * 0.46;

  // Transom bar & glass above the doors so the opening integrates cleanly with the glass wall
  const transomBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, doorWidth + 0.04), frameMat);
  transomBar.position.set(doorMid.x, DOOR_H, doorMid.z);
  transomBar.rotation.y = wallYaw;
  root.add(transomBar);

  const transomH = ceiling - DOOR_H - 0.04;
  if (transomH > 0.08) {
    const transomGlass = new THREE.Mesh(new THREE.PlaneGeometry(doorWidth, transomH), glassMat);
    transomGlass.position.set(doorMid.x, DOOR_H + transomH / 2, doorMid.z);
    transomGlass.rotation.y = wallYaw + Math.PI / 2;
    transomGlass.renderOrder = 2;
    root.add(transomGlass);
  }

  // Jamb posts at both sides of the doorway
  for (const pt of [p0, p1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, ceiling, 0.09), frameMat);
    post.position.set(pt.x, ceiling / 2, pt.z);
    post.rotation.y = wallYaw;
    root.add(post);
  }

  // Threshold brass/stone sill strip flush with floor
  const threshold = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.014, doorWidth + 0.14),
    new THREE.MeshBasicMaterial({ color: 0xd9cbb1 }),
  );
  threshold.position.set(doorMid.x, 0.005, doorMid.z);
  threshold.rotation.y = wallYaw;
  root.add(threshold);

  // Two permanently open glass door leaves swung wide outward (~108 degrees)
  const buildDoorLeaf = (hingePt: THREE.Vector3, dirSign: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingePt.x, 0, hingePt.z);
    // Align pivot local +z along wallDir * dirSign, then swing outward around Y
    const baseYaw = Math.atan2(wallDir.x * dirSign, wallDir.z * dirSign);
    // Check which sign swings outward toward outNormal
    const testRot = baseYaw + (dirSign === 1 ? -1.86 : 1.86);
    const swungDir = new THREE.Vector3(Math.sin(testRot), 0, Math.cos(testRot));
    const swingAngle = swungDir.dot(outNormal) > 0 ? testRot : baseYaw + (dirSign === 1 ? 1.86 : -1.86);
    pivot.rotation.y = swingAngle;

    const leaf = new THREE.Group();
    // Stile + rail perimeter frame
    const stileA = new THREE.Mesh(new THREE.BoxGeometry(0.055, DOOR_H - 0.04, 0.065), frameMat);
    stileA.position.set(0, (DOOR_H - 0.04) / 2, 0.035);
    const stileB = new THREE.Mesh(new THREE.BoxGeometry(0.055, DOOR_H - 0.04, 0.065), frameMat);
    stileB.position.set(0, (DOOR_H - 0.04) / 2, leafW - 0.035);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, leafW), frameMat);
    topRail.position.set(0, DOOR_H - 0.06, leafW / 2);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, leafW), frameMat);
    botRail.position.set(0, 0.07, leafW / 2);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.12, DOOR_H - 0.24), glassMat);
    pane.position.set(0, DOOR_H / 2 + 0.03, leafW / 2);
    pane.rotation.y = Math.PI / 2;
    pane.renderOrder = 3;

    // Brushed brass pull handles on both sides of the leaf
    for (const sx of [-0.055, 0.055]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.42, 8), brassMat);
      handle.position.set(sx, 1.08, leafW - 0.12);
      leaf.add(handle);
      for (const hy of [0.91, 1.25]) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.02), brassMat);
        stand.position.set(sx * 0.55, hy, leafW - 0.12);
        leaf.add(stand);
      }
    }

    leaf.add(stileA, stileB, topRail, botRail, pane);
    pivot.add(leaf);
    root.add(pivot);
  };
  buildDoorLeaf(p0, 1);
  buildDoorLeaf(p1, -1);

  // Architectural sign right beside the open doors (on the s < DOOR_S0 right jamb when facing the glass wall)
  // so the "←" arrow points directly into the open double glass doors!
  const signTex = makeSignTexture();
  const signF = frameAt(DOOR_S0 - 0.38);
  const signGroup = new THREE.Group();
  const signPos = new THREE.Vector3(signF.right.x, 1.56, signF.right.z).addScaledVector(outNormal, -0.16);
  signGroup.position.copy(signPos);
  // Face inward toward the lobby (-outNormal)
  signGroup.rotation.y = Math.atan2(-outNormal.x, -outNormal.z);

  const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.036), frameMat);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.48),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signFace.position.z = 0.02;
  // Sleek brass mounting post to floor so the plaque stands cleanly beside the glass jamb
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.32, 10), frameMat);
  signPost.position.set(0, -0.9, -0.01);
  const signBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 14), brassMat);
  signBase.position.set(0, -1.55, -0.01);
  signGroup.add(signBack, signFace, signPost, signBase);
  root.add(signGroup);

  // Overhead lintel sign above the open doors (visible from both inside lobby and outside pathway)
  const lintelTex = makeLintelTexture();
  const lintelMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.36, 0.05),
    [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      new THREE.MeshBasicMaterial({ map: lintelTex }),
      new THREE.MeshBasicMaterial({ map: lintelTex }),
    ],
  );
  lintelMesh.position.set(doorMid.x, DOOR_H + 0.24, doorMid.z);
  lintelMesh.rotation.y = Math.atan2(-outNormal.x, -outNormal.z);
  root.add(lintelMesh);

  // ---------------------------------------------------------------------------
  // 2. Landscaped Outdoor Pathway (in outFrame local coordinates)
  // ---------------------------------------------------------------------------
  const outGroup = new THREE.Group();
  outGroup.position.set(outFrame.origin.x, 0, outFrame.origin.z);
  outGroup.rotation.y = outFrame.yaw;
  root.add(outGroup);

  const pathMat = new THREE.MeshBasicMaterial({ color: 0xe3d6bc });
  const curbMat = new THREE.MeshBasicMaterial({ color: 0xcab898 });

  const addPathRect = (cx: number, cz: number, w: number, d: number, rotY = 0) => {
    const curb = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.34, d + 0.34), curbMat);
    curb.rotation.x = -Math.PI / 2;
    curb.rotation.z = rotY;
    curb.position.set(cx, -0.012, cz);
    outGroup.add(curb);

    const surf = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat);
    surf.rotation.x = -Math.PI / 2;
    surf.rotation.z = rotY;
    surf.position.set(cx, -0.008, cz);
    outGroup.add(surf);
  };

  const addPathSegment = (x0: number, z0: number, x1: number, z1: number, width: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    addPathRect((x0 + x1) / 2, (z0 + z1) / 2, width, len + width * 0.4, angle);
  };

  // Doorway threshold terrace connecting directly to the open double glass doors
  const doorLoc = outFrame.toLocal(doorMid.x, doorMid.z);
  addPathRect(doorLoc.x + 0.4, doorLoc.z + 1.4, 4.4, 4.6);

  // Main spine from doors out past the clipboard organizer toward the main field
  const ORG_LX = -13.4;
  const ORG_LZ = 14.2;
  addPathSegment(doorLoc.x + 0.4, doorLoc.z + 2.2, -14.2, 20.8, 3.0);

  // Organizer greeting plaza pad right beside the pathway between Hall and Field
  const orgPad = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), pathMat);
  orgPad.rotation.x = -Math.PI / 2;
  orgPad.position.set(ORG_LX, -0.006, ORG_LZ);
  outGroup.add(orgPad);
  const orgRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.75, 28), curbMat);
  orgRing.rotation.x = -Math.PI / 2;
  orgRing.position.set(ORG_LX, -0.004, ORG_LZ);
  outGroup.add(orgRing);

  // Connector from spine/organizer over to the fountain/pond plaza (centered at 1.5, 12.5, r=6.55)
  addPathSegment(-13.4, 13.5, -4.4, 12.5, 2.8);

  // Full walkway ring circling the fountain/pond plaza (extends plaza cleanly to r=8.2)
  const pondRing = new THREE.Mesh(new THREE.RingGeometry(6.1, 8.2, 48), pathMat);
  pondRing.rotation.x = -Math.PI / 2;
  pondRing.position.set(1.5, -0.007, 12.5);
  outGroup.add(pondRing);
  const pondOuterCurb = new THREE.Mesh(new THREE.RingGeometry(8.15, 8.4, 48), curbMat);
  pondOuterCurb.rotation.x = -Math.PI / 2;
  pondOuterCurb.position.set(1.5, -0.004, 12.5);
  outGroup.add(pondOuterCurb);

  // Connector from fountain loop to the main field's near-left corner
  addPathSegment(4.8, 17.8, 7.2, 21.0, 2.8);

  // Perimeter walkway circling ALL FOUR SIDES of the main field on the right
  // (pitch center = (-15, 33), turf x = -35.1..+5.1, z = 23.2..42.8)
  const FX_MIN = -38.4;
  const FX_MAX = 8.4;
  const FZ_MIN = 20.6;
  const FZ_MAX = 45.8;
  const PW = 2.8;
  // Near sideline (between Hall/organizer and field)
  addPathSegment(FX_MIN, FZ_MIN, FX_MAX, FZ_MIN, PW);
  // Far sideline (behind field)
  addPathSegment(FX_MIN, FZ_MAX, FX_MAX, FZ_MAX, PW);
  // Right endline (-x)
  addPathSegment(FX_MIN, FZ_MIN, FX_MIN, FZ_MAX, PW);
  // Left endline (+x)
  addPathSegment(FX_MAX, FZ_MIN, FX_MAX, FZ_MAX, PW);

  // Subtle low wooden/stone viewing benches along the near sideline facing the field
  const benchWood = new THREE.MeshBasicMaterial({ color: 0x7b5b3e });
  const benchLeg = new THREE.MeshBasicMaterial({ color: 0x3b352f });
  for (const bx of [-22, -8]) {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, FZ_MIN - 1.55);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.48), benchWood);
    seat.position.y = 0.44;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.42), benchLeg);
    legL.position.set(-0.85, 0.21, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.42), benchLeg);
    legR.position.set(0.85, 0.21, 0);
    bGroup.add(seat, legL, legR);
    outGroup.add(bGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. Tournament Organizer with a Clipboard (between main field & Hall of Fame)
  // ---------------------------------------------------------------------------
  const orgWorld = outFrame.toWorld(ORG_LX + 1.35, ORG_LZ + 0.5);
  const orgGroup = new THREE.Group();
  orgGroup.position.set(orgWorld.x, 0, orgWorld.z);
  // Face toward visitors walking out from the doors
  const doorWorldPt = doorMid;
  const orgBaseYaw = Math.atan2(doorWorldPt.x - orgWorld.x, doorWorldPt.z - orgWorld.z);
  orgGroup.rotation.y = orgBaseYaw;

  const skinMat = new THREE.MeshBasicMaterial({ color: 0xe3b38c });
  const hairMat = new THREE.MeshBasicMaterial({ color: 0x2f231b });
  const jacketMat = new THREE.MeshBasicMaterial({ color: 0x213b54 }); // tailored museum navy jacket
  const shirtMat = new THREE.MeshBasicMaterial({ color: 0xf4efe4 });
  const pantsMat = new THREE.MeshBasicMaterial({ color: 0x3b3833 });
  const shoeMat = new THREE.MeshBasicMaterial({ color: 0x211d1a });
  const woodMat = new THREE.MeshBasicMaterial({ color: 0x8d5e35 });
  const clipMetal = new THREE.MeshBasicMaterial({ color: 0xc9a35a });

  const body = new THREE.Group();
  orgGroup.add(body);

  // Legs + shoes
  for (const sx of [-0.1, 0.1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.84, 10), pantsMat);
    leg.position.set(sx, 0.44, 0);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), shoeMat);
    shoe.position.set(sx, 0.035, 0.045);
    body.add(leg, shoe);
  }

  // Torso (jacket + collared shirt + lanyard badge)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.62, 12), jacketMat);
  torso.position.y = 1.15;
  torso.scale.set(1.05, 1, 0.72);
  const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, 0.04), shirtMat);
  shirtV.position.set(0, 1.31, 0.125);
  const lanyard = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.015), clipMetal);
  lanyard.position.set(0.02, 1.12, 0.15);
  body.add(torso, shirtV, lanyard);

  // Head pivot (tracks visitor smoothly)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.54, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.1, 10), skinMat);
  neck.position.y = -0.02;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  head.position.y = 0.09;
  head.scale.set(0.95, 1.06, 0.98);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.143, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 0.115, -0.015);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), hairMat);
  hairBack.position.set(0, 0.05, -0.095);
  headPivot.add(neck, head, hair, hairBack);
  body.add(headPivot);

  // Left arm holding the clipboard in front
  const armL = new THREE.Group();
  armL.position.set(-0.22, 1.38, 0.02);
  const upperL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.3, 8), jacketMat);
  upperL.position.set(0, -0.14, 0.05);
  upperL.rotation.x = -0.4;
  const foreL = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.28, 8), jacketMat);
  foreL.position.set(0.08, -0.27, 0.22);
  foreL.rotation.x = -1.25;
  foreL.rotation.z = 0.42;
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
  handL.position.set(0.14, -0.28, 0.34);
  armL.add(upperL, foreL, handL);
  body.add(armL);

  // Right arm holding a pen poised over the clipboard
  const armR = new THREE.Group();
  armR.position.set(0.22, 1.38, 0.02);
  const upperR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.3, 8), jacketMat);
  upperR.position.set(0, -0.14, 0.04);
  upperR.rotation.x = -0.35;
  const foreR = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.27, 8), jacketMat);
  foreR.position.set(-0.06, -0.25, 0.2);
  foreR.rotation.x = -1.15;
  foreR.rotation.z = -0.35;
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
  handR.position.set(-0.11, -0.25, 0.31);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.16, 6), clipMetal);
  pen.position.set(-0.12, -0.23, 0.34);
  pen.rotation.x = 0.9;
  pen.rotation.z = 0.35;
  armR.add(upperR, foreR, handR, pen);
  body.add(armR);

  // Wooden Clipboard with bracket sheet & brass clip held prominently in front!
  const clipboard = new THREE.Group();
  clipboard.position.set(-0.02, 1.11, 0.35);
  clipboard.rotation.x = -0.68;
  clipboard.rotation.y = 0.12;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.018), woodMat);
  const sheetTex = makeClipboardSheetTexture();
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.33),
    new THREE.MeshBasicMaterial({ map: sheetTex }),
  );
  sheet.position.z = 0.011;
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.028), clipMetal);
  clip.position.set(0, 0.165, 0.014);
  clipboard.add(board, sheet, clip);
  body.add(clipboard);

  // Invisible click / raycast hit target
  const organizerHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.95, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  organizerHit.position.set(0, 0.98, 0.08);
  organizerHit.userData.exhibit = "gkWars";
  orgGroup.add(organizerHit);
  root.add(orgGroup);

  // ---------------------------------------------------------------------------
  // 4. Outdoor Walkability Polygon Check (smoothly connects lobby -> doors -> pond -> field)
  // ---------------------------------------------------------------------------
  const distToSeg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const abx = bx - ax;
    const abz = bz - az;
    const len2 = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  };

  const walkable = (wx: number, wz: number): boolean => {
    const loc = outFrame.toLocal(wx, wz);
    const x = loc.x;
    const z = loc.z;

    // 1. Doorway passage & terrace (bridges interior lobby corridor right through open double doors)
    // Check world distance to doorway center along wall and normal
    const relX = wx - doorMid.x;
    const relZ = wz - doorMid.z;
    const along = relX * wallDir.x + relZ * wallDir.z;
    const outDist = relX * outNormal.x + relZ * outNormal.z;
    if (Math.abs(along) <= doorWidth * 0.44 && outDist >= -1.2 && outDist <= 3.6) {
      return true;
    }

    // Keep out of the organizer's physical body radius
    if (Math.hypot(wx - orgWorld.x, wz - orgWorld.z) < 0.58) return false;

    // 2. Door terrace rectangle
    if (x >= doorLoc.x - 2.2 && x <= doorLoc.x + 2.8 && z >= doorLoc.z - 0.8 && z <= doorLoc.z + 4.2) {
      return true;
    }

    // 3. Main spine from doors past organizer to near field path
    if (distToSeg(x, z, doorLoc.x + 0.4, doorLoc.z + 2.2, -14.2, 20.8) <= 2.1) {
      return true;
    }

    // 4. Organizer plaza pad
    if (Math.hypot(x - ORG_LX, z - ORG_LZ) <= 3.0) {
      return true;
    }

    // 5. Connector from spine to fountain plaza
    if (distToSeg(x, z, -13.4, 13.5, -4.4, 12.5) <= 1.9) {
      return true;
    }

    // 6. Fountain/pond circular plaza & ring (stay outside stone basin r = 2.85)
    const dPond = Math.hypot(x - 1.5, z - 12.5);
    if (dPond >= 2.85 && dPond <= 8.7) {
      return true;
    }

    // 7. Connector from fountain loop to main field near-left corner
    if (distToSeg(x, z, 4.8, 17.8, 7.2, 21.0) <= 1.9) {
      return true;
    }

    // 8a. Grass apron between the perimeter walkway and the touchlines / endlines, so
    // visitors can stroll right along either sideline and behind both goals. The playing
    // area inside the lines stays off-limits so nobody walks through the live match.
    {
      const OUT = 1.95;
      const inApron = x >= FX_MIN - OUT && x <= FX_MAX + OUT && z >= FZ_MIN - OUT && z <= FZ_MAX + OUT;
      const onPitch = x > -29.375 + 0.05 && x < -0.625 - 0.05 && z > 23.57 + 0.05 && z < 42.43 - 0.05;
      if (inApron && !onPitch) return true;
    }

    // 8. Complete 4-sided perimeter walkway circling the main field on the right
    if (
      distToSeg(x, z, FX_MIN, FZ_MIN, FX_MAX, FZ_MIN) <= 1.95 ||
      distToSeg(x, z, FX_MIN, FZ_MAX, FX_MAX, FZ_MAX) <= 1.95 ||
      distToSeg(x, z, FX_MIN, FZ_MIN, FX_MIN, FZ_MAX) <= 1.95 ||
      distToSeg(x, z, FX_MAX, FZ_MIN, FX_MAX, FZ_MAX) <= 1.95
    ) {
      return true;
    }

    return false;
  };

  // Gentle idle animation + look toward visitor when nearby
  const update = (t: number, camPos: THREE.Vector3) => {
    body.position.y = Math.sin(t * 1.9) * 0.012;
    armR.rotation.z = Math.sin(t * 2.6) * 0.04;
    const dx = camPos.x - orgWorld.x;
    const dz = camPos.z - orgWorld.z;
    const d = Math.hypot(dx, dz);
    if (d < 8.5) {
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - orgBaseYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      headPivot.rotation.y = Math.max(-0.85, Math.min(0.85, diff));
    } else {
      headPivot.rotation.y *= 0.94;
    }
  };

  return {
    group: root,
    organizerPos: { x: orgWorld.x, z: orgWorld.z },
    organizerHit,
    walkable,
    update,
  };
}
