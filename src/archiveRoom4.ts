import * as THREE from "three";
import {
  ROOM4_ENTRY_PLAQUES,
  ROOM4_GAMES,
  ROOM4_LEDGER_PANELS,
  ROOM4_PLAYABLE_MOMENTS,
  ROOM4_PODIUM,
  ROOM4_SOURCE_POST,
  ROOM4_TOP10_PLAQUES,
  ROOM4_WALL_HEADERS,
  ROOM4_PALETTE,
  ROOM4_WALL_SKINS,
  ROOM4_CEILING_SKIN,
  ROOM4_FLOOR,
  ROOM4_SPOTLIGHTS,
  room4CreaseLines,
  findRoom4Game,
  type Room4GameEntry,
  type Room4WallFixture,
} from "./archiveRoom4Data";

export interface Room4Spot {
  id: string;
  kind: "game" | "ledger" | "playable";
  title: string;
  rank?: number;
  panelIndex?: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export interface Room4BuildInput {
  group: THREE.Group;
  toWorld: (u: number, v: number) => { x: number; z: number };
  ef: { lx: number; lz: number; tx: number; tz: number };
  groupYaw: number;
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  pickables: THREE.Object3D[];
}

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

function wrapText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + " " + words[i] : words[i];
    if (g.measureText(test).width > maxWidth && line) {
      lines++;
      if (lines >= maxLines) {
        g.fillText(line.replace(/[.,;:\s]+$/, "") + "…", x, y);
        return y + lineHeight;
      }
      g.fillText(line, x, y);
      y += lineHeight;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) {
    g.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

function drawWallHeaderTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const W = 1536;
  const H = 128;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#3a2a1e";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 4;
  g.strokeRect(8, 8, W - 16, H - 16);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f4ebd8";
  g.font = "700 40px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(title, W / 2, 48);

  g.fillStyle = "#d4b472";
  g.font = "600 22px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(subtitle, W / 2, 92);
  return toTexture(c);
}

function drawTop10PlaqueTexture(game: Room4GameEntry): THREE.CanvasTexture {
  const W = 768;
  const H = 960;
  const [c, g] = makeCanvas(W, H);

  // Warm sandstone/ivory gallery board
  g.fillStyle = "#f6efe2";
  g.fillRect(0, 0, W, H);

  // Subtle double brass inner border
  g.strokeStyle = "#b5914f";
  g.lineWidth = 6;
  g.strokeRect(18, 18, W - 36, H - 36);
  g.strokeStyle = "rgba(143, 116, 75, 0.45)";
  g.lineWidth = 2;
  g.strokeRect(30, 30, W - 60, H - 60);

  // Top dark-walnut header bar
  g.fillStyle = "#3d2c20";
  g.fillRect(30, 30, W - 60, 128);

  // Rank number
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#d9b773";
  g.font = "700 54px Georgia, 'Times New Roman', serif";
  g.fillText("#" + String(game.rank).padStart(2, "0"), 58, 96);

  // Team & Year pill on right of header
  g.textAlign = "right";
  g.fillStyle = "#e8dcc4";
  g.font = "700 24px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  const rightMeta = [game.team, game.year ? String(game.year) : ""].filter(Boolean).join(" · ");
  g.fillText(rightMeta, W - 58, 76);
  g.fillStyle = "#c8a96b";
  g.font = "600 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(game.playableMoment ? "★ PLAYABLE MOMENT" : "TOP 10 ARCHIVE", W - 58, 116);

  // Keeper Name
  g.textAlign = "left";
  g.textBaseline = "top";
  g.fillStyle = "#261d16";
  g.font = "700 50px Georgia, 'Times New Roman', serif";
  let y = wrapText(g, game.keeper, 58, 194, W - 116, 56, 2);

  // Opponent line
  g.fillStyle = "#7c3530";
  g.font = "700 30px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  y = wrapText(g, "vs. " + game.opponent, 58, y + 6, W - 116, 38, 2);

  // Competition & verified date
  g.fillStyle = "#5c4c3a";
  g.font = "600 24px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  const compLine = game.dateVerified ? game.competition + " · " + game.dateVerified : game.competition;
  y = wrapText(g, compLine, 58, y + 10, W - 116, 32, 2);

  // Ochre divider rule
  y += 18;
  g.fillStyle = "#b5914f";
  g.fillRect(58, y, 140, 4);
  y += 28;

  // Excerpt from "Why it's great" or "Setting"
  const excerpt = game.whyItsGreat || game.setting || "";
  g.fillStyle = "#332920";
  g.font = "400 25px Georgia, 'Times New Roman', serif";
  wrapText(g, excerpt, 58, y, W - 116, 36, 9);

  // Bottom stat / CTA bar
  g.fillStyle = "#ebe0cb";
  g.fillRect(30, H - 104, W - 60, 74);
  g.strokeStyle = "rgba(181, 145, 79, 0.55)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(30, H - 104);
  g.lineTo(W - 30, H - 104);
  g.stroke();

  g.textBaseline = "middle";
  g.textAlign = "left";
  g.fillStyle = "#4a3424";
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  const badgeText =
    game.confirmedSaveCount !== undefined
      ? game.confirmedSaveCount + " SAVES · CLICK TO READ"
      : game.embeddedVideoUrl
        ? "VIDEO ARCHIVE · CLICK TO READ"
        : "ARCHIVAL ENTRY · CLICK TO READ";
  g.fillText(badgeText, 58, H - 67);

  g.textAlign = "right";
  g.fillStyle = "#8a6830";
  g.font = "700 22px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("OPEN →", W - 58, H - 67);

  return toTexture(c);
}

function drawLedgerPanelTexture(rankStart: number, rankEnd: number): THREE.CanvasTexture {
  const W = 896;
  const H = 992;
  const [c, g] = makeCanvas(W, H);

  g.fillStyle = "#f5eee0";
  g.fillRect(0, 0, W, H);

  g.strokeStyle = "#b5914f";
  g.lineWidth = 6;
  g.strokeRect(16, 16, W - 32, H - 32);

  // Header
  g.fillStyle = "#325343";
  g.fillRect(28, 28, W - 56, 92);
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#f4ebd8";
  g.font = "700 32px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("BEST OF THE REST", 54, 62);
  g.fillStyle = "#d4be88";
  g.font = "600 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("RANKED ENTRIES #" + rankStart + " – #" + rankEnd, 54, 96);

  // Rows
  const subset = ROOM4_GAMES.filter((m) => m.rank >= rankStart && m.rank <= rankEnd);
  const rowTop = 144;
  const rowH = 92;
  subset.forEach((entry, idx) => {
    const ry = rowTop + idx * rowH;
    if (idx % 2 === 1) {
      g.fillStyle = "rgba(181, 145, 79, 0.11)";
      g.fillRect(32, ry, W - 64, rowH - 4);
    }
    g.strokeStyle = "rgba(143, 116, 75, 0.25)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(40, ry + rowH - 4);
    g.lineTo(W - 40, ry + rowH - 4);
    g.stroke();

    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = "#7c3530";
    g.font = "700 28px Georgia, 'Times New Roman', serif";
    g.fillText("#" + entry.rank, 48, ry + 32);

    g.fillStyle = "#221a14";
    g.font = "700 25px Georgia, 'Times New Roman', serif";
    const headline = entry.keeper + " vs. " + entry.opponent;
    g.fillText(headline.length > 38 ? headline.slice(0, 37) + "…" : headline, 126, ry + 30);

    g.fillStyle = "#5c4d3c";
    g.font = "600 19px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    const sub = entry.competition + " · " + entry.team;
    g.fillText(sub.length > 52 ? sub.slice(0, 51) + "…" : sub, 126, ry + 64);
  });

  // Footer CTA
  g.fillStyle = "#e8dcc6";
  g.fillRect(28, H - 86, W - 56, 58);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#3a2a1e";
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("CLICK PANEL TO OPEN FULL FILTERABLE ARCHIVE LEDGER (#11–#42)", W / 2, H - 57);

  return toTexture(c);
}

function drawEntryPlaqueTexture(kind: "intro" | "playable-guide"): THREE.CanvasTexture {
  const W = 1024;
  const H = 640;
  const [c, g] = makeCanvas(W, H);

  g.fillStyle = "#f5eee0";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 6;
  g.strokeRect(18, 18, W - 36, H - 36);

  g.fillStyle = kind === "intro" ? "#3d2c20" : "#2c3b4d";
  g.fillRect(30, 30, W - 60, 108);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#d9b773";
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(
    kind === "intro" ? "ARCHIVE ROOM 4 · GREATEST MATCHES GALLERY" : "INTERACTIVE CENTERPIECE · STEP INTO THE CREASE",
    58,
    64,
  );
  g.fillStyle = "#f6efe2";
  g.font = "700 32px Georgia, 'Times New Roman', serif";
  g.fillText(
    kind === "intro" ? ROOM4_SOURCE_POST.title : "Three Iconic US National Team Moments",
    58,
    106,
  );

  g.textBaseline = "top";
  if (kind === "intro") {
    g.fillStyle = "#6c563a";
    g.font = "600 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText("By " + ROOM4_SOURCE_POST.author + " · " + ROOM4_SOURCE_POST.site + " (" + ROOM4_SOURCE_POST.published + ")", 58, 166);

    g.fillStyle = "#261d16";
    g.font = "400 25px Georgia, 'Times New Roman', serif";
    wrapText(g, ROOM4_SOURCE_POST.intro, 58, 214, W - 116, 36, 5);

    g.fillStyle = "#b5914f";
    g.fillRect(58, 424, W - 116, 3);

    g.fillStyle = "#3d2c20";
    g.font = "700 21px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText("EAST & SOUTH WALLS: Top 10 Feature Plaques (#1–#10)", 58, 452);
    g.fillText("NORTH WALL: Best of the Rest Archival Ledger (#11–#42)", 58, 492);
    g.fillText("CENTER CONSOLE: Playable 3-Moment Crease Experience", 58, 532);
  } else {
    let y = 166;
    for (const pm of ROOM4_PLAYABLE_MOMENTS) {
      g.fillStyle = "#7c3530";
      g.font = "700 24px Georgia, 'Times New Roman', serif";
      g.fillText("#" + pm.rank + " · " + pm.shortTitle + " — " + pm.scoreline, 58, y);
      g.fillStyle = "#4b3e30";
      g.font = "600 19px Montserrat, 'Helvetica Neue', Arial, sans-serif";
      g.fillText(pm.dateDisplay + " · " + pm.venue + " · Target: " + pm.targetSaves + (pm.targetSaves === 1 ? " clutch save" : " saves"), 58, y + 34);
      y += 108;
    }

    g.fillStyle = "#3d2c20";
    g.fillRect(58, H - 104, W - 116, 56);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#f4ebd8";
    g.font = "700 21px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText("CLICK HERE OR APPROACH THE CENTER CONSOLE TO PLAY →", W / 2, H - 76);
  }

  return toTexture(c);
}

function drawPodiumScreenTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 640;
  const [c, g] = makeCanvas(W, H);

  // Deep museum slate-walnut display
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#1c2630");
  grad.addColorStop(1, "#2a2018");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Subtle brass frame
  g.strokeStyle = "#cfa95d";
  g.lineWidth = 8;
  g.strokeRect(20, 20, W - 40, H - 40);

  // Stylized goal-frame watermark
  g.strokeStyle = "rgba(207, 169, 93, 0.22)";
  g.lineWidth = 5;
  g.strokeRect(212, 180, 600, 250);
  g.beginPath();
  g.moveTo(212, 430);
  g.lineTo(812, 430);
  g.stroke();

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#d9b773";
  g.font = "700 26px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("INTERACTIVE ARCHIVE EXPERIENCE", W / 2, 86);

  g.fillStyle = "#faf3e4";
  g.font = "700 54px Georgia, 'Times New Roman', serif";
  g.fillText("STEP INTO THE CREASE", W / 2, 152);

  g.fillStyle = "#e6d8bd";
  g.font = "600 26px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("3 ICONIC US NATIONAL TEAM MOMENTS", W / 2, 214);

  // Three cards
  const labels = [
    ["1999 WWC FINAL", "Briana Scurry", "vs. Liu Ying"],
    ["1998 GOLD CUP", "Kasey Keller", "10 Saves vs. Brazil"],
    ["2014 WORLD CUP", "Tim Howard", "15 Saves vs. Belgium"],
  ];
  labels.forEach(([yr, name, sub], i) => {
    const cx = 198 + i * 314;
    g.fillStyle = "rgba(246, 239, 226, 0.08)";
    g.fillRect(cx - 134, 266, 268, 178);
    g.strokeStyle = "rgba(207, 169, 93, 0.55)";
    g.lineWidth = 2.5;
    g.strokeRect(cx - 134, 266, 268, 178);

    g.fillStyle = "#d9b773";
    g.font = "700 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText(yr, cx, 304);
    g.fillStyle = "#faf3e4";
    g.font = "700 28px Georgia, 'Times New Roman', serif";
    g.fillText(name, cx, 354);
    g.fillStyle = "#d7cbb4";
    g.font = "600 19px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText(sub, cx, 404);
  });

  // Launch button bar
  g.fillStyle = "#b5914f";
  g.fillRect(262, 488, 500, 82);
  g.fillStyle = "#1f1710";
  g.font = "700 26px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("CLICK OR PRESS ENTER TO PLAY", W / 2, 529);

  return toTexture(c);
}

/**
 * Mount a framed plaque flush against its finished wall face (0.000 m gap).
 * Local archive coords: Three.js x = -u, y = y, z = v.
 */
function mountWallFixture(
  parent: THREE.Group,
  spec: Room4WallFixture,
  faceMat: THREE.Material,
  frameMat: THREE.Material,
  brassMat: THREE.Material,
  name: string,
): { frameMesh: THREE.Mesh; faceMesh: THREE.Mesh } {
  const w = spec.widthM;
  const h = spec.heightM;
  const d = spec.depthM;

  // Center of the backing box shifted inward from wallFaceCoord by d/2 along (nu, nv)
  const cu = spec.centerU + spec.nu * (d / 2);
  const cv = spec.centerV + spec.nv * (d / 2);

  const isEastWest = spec.wall === "east" || spec.wall === "west";
  const boxGeo = isEastWest ? new THREE.BoxGeometry(d, h, w) : new THREE.BoxGeometry(w, h, d);
  const frameMesh = new THREE.Mesh(boxGeo, frameMat);
  frameMesh.position.set(-cu, spec.centerY, cv);
  frameMesh.name = name + "-frame";
  parent.add(frameMesh);

  // Subtle brass outer fillet proud by 2 mm along the border
  const rimT = 0.018;
  const rimGeo = isEastWest
    ? new THREE.BoxGeometry(d + 0.004, h + rimT, w + rimT)
    : new THREE.BoxGeometry(w + rimT, h + rimT, d + 0.004);
  const rimMesh = new THREE.Mesh(rimGeo, brassMat);
  rimMesh.position.set(-(spec.centerU + spec.nu * (d / 2 - 0.002)), spec.centerY, spec.centerV + spec.nv * (d / 2 - 0.002));
  rimMesh.name = name + "-brass-rim";
  parent.add(rimMesh);

  // Front art plane 1 mm in front of the backing box
  const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), faceMat);
  const fu = spec.centerU + spec.nu * (d + 0.002);
  const fv = spec.centerV + spec.nv * (d + 0.002);
  faceMesh.position.set(-fu, spec.centerY, fv);
  if (spec.wall === "east") faceMesh.rotation.y = Math.PI / 2;
  else if (spec.wall === "west") faceMesh.rotation.y = -Math.PI / 2;
  else if (spec.wall === "south") faceMesh.rotation.y = 0;
  else faceMesh.rotation.y = Math.PI;
  faceMesh.name = name + "-face";
  parent.add(faceMesh);

  return { frameMesh, faceMesh };
}

export function buildArchiveRoom4(input: Room4BuildInput): { spots: Room4Spot[] } {
  const { group, toWorld, ef, groupYaw, obstacles, pickables } = input;
  const r4Group = new THREE.Group();
  r4Group.name = "archive-room-4-gallery";
  group.add(r4Group);

  // Approved espresso screening-gallery reskin: dark walnut frames with antique brass trim.
  const walnutMat = new THREE.MeshBasicMaterial({ color: ROOM4_PALETTE.darkWalnutFrame });
  const darkPlinthMat = new THREE.MeshBasicMaterial({ color: 0x1a1614 });
  const brassMat = new THREE.MeshBasicMaterial({ color: ROOM4_PALETTE.antiqueBrass });
  const consoleMat = new THREE.MeshBasicMaterial({ color: ROOM4_PALETTE.espressoConsole });
  const warmGlowMat = new THREE.MeshBasicMaterial({
    color: 0xe6c680,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  const spots: Room4Spot[] = [];
  const toWorldNormal = (nu: number, nv: number) => {
    const wx = ef.lx * nu - ef.tx * nv;
    const wz = ef.lz * nu - ef.tz * nv;
    const l = Math.hypot(wx, wz) || 1;
    return { nx: wx / l, nz: wz / l };
  };

  // 1. Wall gallery header bands (East, South, North)
  for (const hdr of ROOM4_WALL_HEADERS) {
    const tex = drawWallHeaderTexture(hdr.title, hdr.subtitle);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    mountWallFixture(r4Group, hdr, mat, walnutMat, brassMat, hdr.id);
  }

  // 2. Top 10 Feature Plaques (#1-#5 East wall, #6-#10 South wall)
  for (const spec of ROOM4_TOP10_PLAQUES) {
    const game = findRoom4Game(spec.rank);
    if (!game) continue;
    const tex = drawTop10PlaqueTexture(game);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const { frameMesh, faceMesh } = mountWallFixture(r4Group, spec, mat, walnutMat, brassMat, spec.id);
    for (const m of [frameMesh, faceMesh]) {
      m.userData.exhibit = "archiveRoom4Game";
      m.userData.rank = game.rank;
      pickables.push(m);
    }
    const wp = toWorld(spec.centerU + spec.nu * spec.depthM, spec.centerV + spec.nv * spec.depthM);
    const wn = toWorldNormal(spec.nu, spec.nv);
    spots.push({
      id: spec.id,
      kind: "game",
      rank: game.rank,
      title: "#" + game.rank + " " + game.keeper + " vs. " + game.opponent,
      x: wp.x,
      z: wp.z,
      nx: wn.nx,
      nz: wn.nz,
    });
  }

  // 3. Best of the Rest (#11-#42) Archival Ledger Panels (North wall)
  for (const spec of ROOM4_LEDGER_PANELS) {
    const tex = drawLedgerPanelTexture(spec.rankStart, spec.rankEnd);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const { frameMesh, faceMesh } = mountWallFixture(r4Group, spec, mat, walnutMat, brassMat, spec.id);
    for (const m of [frameMesh, faceMesh]) {
      m.userData.exhibit = "archiveRoom4Ledger";
      m.userData.panelIndex = spec.panelIndex;
      pickables.push(m);
    }
    const wp = toWorld(spec.centerU + spec.nu * spec.depthM, spec.centerV + spec.nv * spec.depthM);
    const wn = toWorldNormal(spec.nu, spec.nv);
    spots.push({
      id: spec.id,
      kind: "ledger",
      panelIndex: spec.panelIndex,
      title: spec.title,
      x: wp.x,
      z: wp.z,
      nx: wn.nx,
      nz: wn.nz,
    });
  }

  // 4. West Entry-Wall Interior Plaques (Intro + Playable Guide)
  for (const spec of ROOM4_ENTRY_PLAQUES) {
    const tex = drawEntryPlaqueTexture(spec.kind);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const { frameMesh, faceMesh } = mountWallFixture(r4Group, spec, mat, walnutMat, brassMat, spec.id);
    if (spec.kind === "playable-guide") {
      for (const m of [frameMesh, faceMesh]) {
        m.userData.exhibit = "archiveRoom4Playable";
        pickables.push(m);
      }
    }
  }

  // 5. Centerpiece Interactive 3-Moment Playable Console Podium
  {
    const P = ROOM4_PODIUM;
    const podGroup = new THREE.Group();
    podGroup.name = P.id;
    podGroup.position.set(-P.u, 0, P.v);
    r4Group.add(podGroup);

    // Recessed dark-bronze plinth (y 0..0.14)
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(P.depthU - 0.1, 0.14, P.widthV - 0.1),
      darkPlinthMat,
    );
    plinth.position.set(0, 0.07, 0);
    plinth.name = "r4-podium-plinth";
    podGroup.add(plinth);

    // Warm walnut pedestal body (y 0.14..0.92)
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(P.depthU, 0.78, P.widthV),
      consoleMat,
    );
    body.position.set(0, 0.53, 0);
    body.name = "r4-podium-body";
    podGroup.add(body);

    // Brushed brass reveal collar (y 0.92..0.96)
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(P.depthU + 0.02, 0.04, P.widthV + 0.02),
      brassMat,
    );
    collar.position.set(0, 0.94, 0);
    collar.name = "r4-podium-collar";
    podGroup.add(collar);

    // Angled walnut console top housing (tilted toward entering visitor on -u => +x)
    const topDeck = new THREE.Mesh(
      new THREE.BoxGeometry(P.depthU - 0.04, 0.12, P.widthV - 0.04),
      consoleMat,
    );
    topDeck.position.set(-0.02, 1.03, 0);
    topDeck.rotation.z = -0.34;
    topDeck.name = "r4-podium-deck";
    podGroup.add(topDeck);

    // Illuminated museum screen mounted flush on the angled console top
    const screenTex = drawPodiumScreenTexture();
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(P.widthV - 0.16, 0.74), screenMat);
    // PlaneGeometry faces +z; rotate so it lies on the tilted top deck facing +x/+y (toward entering visitor)
    screenMesh.rotation.order = "YXZ";
    screenMesh.rotation.y = Math.PI / 2;
    screenMesh.rotation.x = -(Math.PI / 2 - 0.34);
    screenMesh.position.set(0.015, 1.095, 0);
    screenMesh.name = "r4-podium-screen";
    podGroup.add(screenMesh);

    // Subtle brass bezel & warm ambient halo around screen
    const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(P.widthV - 0.08, 0.82), warmGlowMat);
    glowPlane.rotation.order = "YXZ";
    glowPlane.rotation.y = Math.PI / 2;
    glowPlane.rotation.x = -(Math.PI / 2 - 0.34);
    glowPlane.position.set(0.01, 1.09, 0);
    glowPlane.name = "r4-podium-glow";
    podGroup.add(glowPlane);

    // Make podium meshes clickable
    for (const m of [body, topDeck, screenMesh]) {
      m.userData.exhibit = "archiveRoom4Playable";
      pickables.push(m);
    }

    // Tight OBB collider matching podium footprint
    const wc = toWorld(P.u, P.v);
    obstacles.push({
      x: wc.x,
      z: wc.z,
      hx: P.depthU / 2 + 0.02,
      hz: P.widthV / 2 + 0.02,
      yaw: groupYaw,
    });

    const wn = toWorldNormal(P.nu, P.nv);
    spots.push({
      id: P.id,
      kind: "playable",
      title: "Step Into the Crease: 3 Iconic Moments",
      x: wc.x,
      z: wc.z,
      nx: wn.nx,
      nz: wn.nz,
    });
  }


  // =========================================================================
  // 6. Approved dark espresso screening-gallery shell: espresso wall + ceiling skins, slate-travertine
  //    border with pitch-moss crease floor and ivory 6-yard-box inlay, ceiling pin-spots and washes.
  //    Decorative only (no colliders, not pickable); every layer has its own y so nothing z-fights.
  // =========================================================================
  {
    const hex = (h: string) => new THREE.Color(h).getHex();
    const box = (u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, mat: THREE.Material, name: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(v1 - v0)), mat);
      m.position.set(-(u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
      m.name = name;
      r4Group.add(m);
      return m;
    };
    const flat = (u0: number, u1: number, v0: number, v1: number, y: number, mat: THREE.Material, name: string) => {
      const g = new THREE.PlaneGeometry(Math.abs(u1 - u0), Math.abs(v1 - v0));
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, mat);
      m.position.set(-(u0 + u1) / 2, y, (v0 + v1) / 2);
      m.name = name;
      r4Group.add(m);
      return m;
    };

    // Espresso wall skins (2 mm proud; hidden behind baseboards below 0.18 m and crown above 4.49 m)
    const wallMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.espressoWall) });
    for (const sk of ROOM4_WALL_SKINS) box(sk.rect.u0, sk.rect.u1, sk.y0, sk.y1, sk.rect.v0, sk.rect.v1, wallMat, sk.id);

    // Espresso ceiling skin
    const ceilMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.espressoCeiling), side: THREE.DoubleSide });
    const C = ROOM4_CEILING_SKIN;
    flat(C.rect.u0, C.rect.u1, C.rect.v0, C.rect.v1, C.y, ceilMat, "r4-ceiling-espresso");

    // Floor: slate-travertine border slab, pitch-moss crease inset, ivory crease lines
    const borderMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.slateTravertine) });
    const mossMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.pitchMoss) });
    const lineMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.creaseLine) });
    const FB = ROOM4_FLOOR.border.rect, FM = ROOM4_FLOOR.moss.rect;
    flat(FB.u0, FB.u1, FB.v0, FB.v1, ROOM4_FLOOR.border.y, borderMat, "r4-floor-slate-travertine-border");
    flat(FM.u0, FM.u1, FM.v0, FM.v1, ROOM4_FLOOR.moss.y, mossMat, "r4-floor-pitch-moss");

    const LY = ROOM4_FLOOR.lineY, LW = ROOM4_FLOOR.lineW;
    const crease = room4CreaseLines();
    for (const sg of crease.segs) {
      const u0 = Math.min(sg.u0, sg.u1), u1 = Math.max(sg.u0, sg.u1);
      const v0 = Math.min(sg.v0, sg.v1), v1 = Math.max(sg.v0, sg.v1);
      const alongV = v1 - v0 > u1 - u0;
      flat(
        alongV ? u0 - LW / 2 : u0,
        alongV ? u1 + LW / 2 : u1,
        alongV ? v0 : v0 - LW / 2,
        alongV ? v1 : v1 + LW / 2,
        LY,
        lineMat,
        "r4-crease-" + sg.id,
      );
    }
    for (let i = 0; i + 1 < crease.arc.length; i++) {
      const a = crease.arc[i], b = crease.arc[i + 1];
      const len = Math.hypot(b.u - a.u, b.v - a.v) + LW * 0.6;
      const g = new THREE.PlaneGeometry(len, LW);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, lineMat);
      // After rotateX(-PI/2) the plane's local +x is world +x (= -u). rotation.y = t maps local +x to
      // (cos t, 0, -sin t), i.e. direction (u, v) = (-cos t, -sin t); solving gives t = atan2(-dv, -du).
      m.rotation.y = Math.atan2(-(b.v - a.v), -(b.u - a.u));
      m.position.set(-(a.u + b.u) / 2, LY, (a.v + b.v) / 2);
      m.name = "r4-crease-arc-" + i;
      r4Group.add(m);
    }
    {
      const g = new THREE.CircleGeometry(0.09, 20);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, lineMat);
      m.position.set(-crease.spot.u, LY, crease.spot.v);
      m.name = "r4-crease-penalty-spot";
      r4Group.add(m);
    }

    // Ceiling pin-spots / washes: dark housings with brass ring and warm lens, plus soft translucent
    // light cones (the Archive uses unlit materials, so light is painted, never a real light source).
    const housingMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.spotHousing) });
    const ringMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.antiqueBrass) });
    const lensMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.spotWarm) });
    const coneTex = (() => {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 128;
      const g = c.getContext("2d")!;
      const grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, "rgba(255,217,160,0.55)");
      grad.addColorStop(1, "rgba(255,217,160,0.0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const poolTex = (() => {
      const c = document.createElement("canvas");
      c.width = 128; c.height = 128;
      const g = c.getContext("2d")!;
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0, "rgba(255,217,160,0.42)");
      grad.addColorStop(0.6, "rgba(255,217,160,0.16)");
      grad.addColorStop(1, "rgba(255,217,160,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const coneMat = (opacity: number) => new THREE.MeshBasicMaterial({
      map: coneTex, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const poolMat = (opacity: number) => new THREE.MeshBasicMaterial({
      map: poolTex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const ceilY = ROOM4_CEILING_SKIN.y;
    for (const sp of ROOM4_SPOTLIGHTS) {
      const pin = sp.kind === "pin";
      const rOut = pin ? 0.075 : 0.1;
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(rOut, rOut * 0.92, 0.16, 20), housingMat);
      housing.position.set(-sp.u, ceilY - 0.08, sp.v);
      housing.name = sp.id + "-housing";
      r4Group.add(housing);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(rOut + 0.008, rOut + 0.008, 0.018, 20), ringMat);
      ring.position.set(-sp.u, ceilY - 0.15, sp.v);
      ring.name = sp.id + "-brass-ring";
      r4Group.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(rOut * 0.7, 20), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(-sp.u, ceilY - 0.161, sp.v);
      lens.name = sp.id + "-lens";
      r4Group.add(lens);

      // Cone from the lens toward the lit target
      const top = new THREE.Vector3(-sp.u, ceilY - 0.17, sp.v);
      const tgt = new THREE.Vector3(-sp.targetU, sp.targetY, sp.targetV);
      const dir = tgt.clone().sub(top);
      const len = dir.length();
      const radius = pin ? 1.05 : 1.45;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, len, 28, 1, true), coneMat(pin ? 0.16 : 0.09));
      // ConeGeometry apex at +y/2; move apex to origin then orient +y toward -dir
      cone.geometry.translate(0, -len / 2, 0);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
      cone.position.copy(top);
      cone.renderOrder = 2;
      cone.name = sp.id + "-cone";
      r4Group.add(cone);

      // Soft warm pool on the lit surface: on the wall for frames/ledgers, on the floor for the console
      if (sp.id === "r4-wash-console") {
        const pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), poolMat(0.55));
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(-sp.targetU, ROOM4_FLOOR.lineY + 0.002, sp.targetV);
        pool.name = sp.id + "-floor-pool";
        r4Group.add(pool);
      } else {
        const du = sp.targetU - sp.u, dv = sp.targetV - sp.v;
        const l = Math.hypot(du, dv) || 1;
        const nu = du / l, nv = dv / l;
        const pool = new THREE.Mesh(new THREE.CircleGeometry(pin ? 1.25 : 1.5, 32), poolMat(pin ? 0.7 : 0.45));
        // orient the disc to face into the room (opposite of the wall direction)
        const normal = new THREE.Vector3(nu, 0, nv); // wall is in +normal direction from the spot
        pool.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().negate());
        pool.position.set(-(sp.targetU - nu * 0.004), sp.targetY, sp.targetV - nv * 0.004);
        pool.renderOrder = 1;
        pool.name = sp.id + "-wall-pool";
        r4Group.add(pool);
      }
    }
  }

  return { spots };
}
