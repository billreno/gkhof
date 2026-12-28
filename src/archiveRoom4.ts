import * as THREE from "three";
import { buildArchiveRoom4Jerseys, buildArchiveRoom4WallJerseys, ROOM4_WALL_JERSEYS } from "./archiveRoom4Jerseys";
import { buildArchiveRoom4Gloves } from "./archiveRoom4Gloves";
import {
  ROOM4_BOUNDS,
  ROOM4_GAMES,
  ROOM4_SOURCE_POST,
  ROOM4_PALETTE,
  ROOM4_WALL_SKINS,
  ROOM4_CEILING_SKIN,
  ROOM4_FLOOR,
  room4CreaseLines,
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
  g.font = "700 38px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(title, W / 2, 46);

  g.fillStyle = "#d4b472";
  g.font = "600 21px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(subtitle, W / 2, 90);
  return toTexture(c);
}

/**
 * High-resolution interactive museum touchscreen wall canvas condensing all 42 Top Performances
 * (#1-#10 featured + #11-#42 searchable archive + 3 Playable Crease Moments) onto ONE wall.
 */
function drawTopPerformancesScreenTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 960;
  const [c, g] = makeCanvas(W, H);

  // Sleek dark museum OLED screen backdrop
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#14181e");
  bg.addColorStop(0.5, "#1a1f28");
  bg.addColorStop(1, "#12151b");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Subtle brass screen bezel & top app bar
  g.strokeStyle = "#c8a45c";
  g.lineWidth = 6;
  g.strokeRect(18, 18, W - 36, H - 36);

  g.fillStyle = "#212733";
  g.fillRect(22, 22, W - 44, 108);
  g.fillStyle = "#c8a45c";
  g.fillRect(22, 128, W - 44, 3);

  // Header text
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#e3c584";
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("INTERACTIVE ARCHIVE TOUCHSCREEN  ·  EVERYBODY SOCCER CURATION", 56, 54);
  g.fillStyle = "#f7f2e7";
  g.font = "700 36px Georgia, 'Times New Roman', serif";
  g.fillText("The 42 Greatest Matches By a US National Goalkeeper", 56, 96);

  // Interactive filter pills on top right
  const tabs = ["TOP 10", "ALL 42 MATCHES", "BEST OF THE REST", "★ PLAYABLE CREASE"];
  let tx = W - 60;
  for (let i = tabs.length - 1; i >= 0; i--) {
    const lbl = tabs[i];
    g.font = "700 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    const tw = g.measureText(lbl).width + 36;
    tx -= tw;
    g.fillStyle = i === 0 ? "#c8a45c" : i === 3 ? "#8c3b2b" : "#2c3442";
    g.fillRect(tx, 54, tw, 44);
    g.strokeStyle = i === 0 ? "#f4ebd8" : "#6b7688";
    g.lineWidth = 2;
    g.strokeRect(tx, 54, tw, 44);
    g.fillStyle = i === 0 ? "#181410" : "#f4ebd8";
    g.textAlign = "center";
    g.fillText(lbl, tx + tw / 2, 77);
    tx -= 14;
  }

  // Left & Center Section: TOP 10 FEATURED CARDS (2 columns x 5 rows)
  g.textAlign = "left";
  g.fillStyle = "#d9b773";
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("TOP 10 PERFORMANCES  ·  SELECT ANY MATCH TO READ, WATCH VIDEO, OR PLAY", 56, 168);

  const top10 = ROOM4_GAMES.slice(0, 10);
  const colW = 610;
  const rowH = 128;
  for (let i = 0; i < top10.length; i++) {
    const gm = top10[i];
    const col = i < 5 ? 0 : 1;
    const row = i % 5;
    const x = 56 + col * (colW + 24);
    const y = 192 + row * (rowH + 12);

    g.fillStyle = gm.playableMoment ? "#252c38" : "#1e242f";
    g.fillRect(x, y, colW, rowH);
    g.strokeStyle = gm.playableMoment ? "#d9b773" : "rgba(200,164,92,0.38)";
    g.lineWidth = gm.playableMoment ? 2.5 : 1.5;
    g.strokeRect(x, y, colW, rowH);

    // Rank badge
    g.fillStyle = "#c8a45c";
    g.fillRect(x + 12, y + 14, 72, 52);
    g.fillStyle = "#181410";
    g.textAlign = "center";
    g.font = "700 30px Georgia, 'Times New Roman', serif";
    g.fillText("#" + gm.rank, x + 48, y + 41);

    // Keeper & opponent
    g.textAlign = "left";
    g.fillStyle = "#f7f2e7";
    g.font = "700 25px Georgia, 'Times New Roman', serif";
    g.fillText(gm.keeper + " vs. " + gm.opponent, x + 100, y + 36);

    // Competition & team
    g.fillStyle = "#c8a96b";
    g.font = "600 17px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText(gm.competition + "  ·  " + gm.team + (gm.year ? "  ·  " + gm.year : ""), x + 100, y + 66);

    // Short excerpt
    g.fillStyle = "#c9d0dc";
    g.font = "400 16px Georgia, 'Times New Roman', serif";
    const snippet = gm.whyItsGreat || gm.setting || gm.note || "";
    wrapText(g, snippet, x + 16, y + 98, colW - 32, 20, 1);

    if (gm.playableMoment) {
      g.fillStyle = "#8c3b2b";
      g.fillRect(x + colW - 144, y + 14, 130, 28);
      g.fillStyle = "#f7f2e7";
      g.textAlign = "center";
      g.font = "700 13px Montserrat, 'Helvetica Neue', Arial, sans-serif";
      g.fillText("★ PLAYABLE", x + colW - 79, y + 29);
    }
  }

  // Right Column: BEST OF THE REST (#11–#42) LEDGER PREVIEW + INTERACTIVE PROMPT
  const rx = 1336;
  const rw = W - rx - 56;
  g.fillStyle = "#1b212b";
  g.fillRect(rx, 192, rw, 536);
  g.strokeStyle = "rgba(200,164,92,0.45)";
  g.lineWidth = 2;
  g.strokeRect(rx, 192, rw, 536);

  g.textAlign = "left";
  g.fillStyle = "#d9b773";
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("BEST OF THE REST  ·  #11 – #42", rx + 24, 228);

  g.fillStyle = "#9aa5b6";
  g.font = "600 16px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("Filter all 32 additional matches by era, team, or keeper:", rx + 24, 258);

  const restSample = ROOM4_GAMES.slice(10, 22);
  for (let i = 0; i < restSample.length; i++) {
    const gm = restSample[i];
    const ry = 290 + i * 35;
    if (i % 2 === 0) {
      g.fillStyle = "rgba(255,255,255,0.035)";
      g.fillRect(rx + 16, ry - 15, rw - 32, 32);
    }
    g.fillStyle = "#d9b773";
    g.font = "700 17px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText("#" + gm.rank, rx + 24, ry + 1);
    g.fillStyle = "#f2ece0";
    g.font = "600 17px Georgia, 'Times New Roman', serif";
    g.fillText(gm.keeper + " vs. " + gm.opponent, rx + 76, ry + 1);
    g.textAlign = "right";
    g.fillStyle = "#9da7b8";
    g.font = "600 15px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText(gm.year ? String(gm.year) : gm.team, rx + rw - 24, ry + 1);
    g.textAlign = "left";
  }

  g.fillStyle = "#c8a96b";
  g.font = "700 16px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("+ 20 more verified matches (#23–#42) inside browser →", rx + 24, 706);

  // Bottom Right CTA Card: Click to Explore
  g.fillStyle = "#b5914f";
  g.fillRect(rx, 748, rw, 132);
  g.fillStyle = "#1a140f";
  g.textAlign = "center";
  g.font = "700 28px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("CLICK SCREEN TO OPEN ARCHIVE", rx + rw / 2, 796);
  g.font = "600 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("Browse All 42 Performances · Watch Match Video · Play 3 Moments", rx + rw / 2, 840);

  // Bottom Left Source Footer
  g.textAlign = "left";
  g.fillStyle = "#9aa5b6";
  g.font = "600 17px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("Source: " + ROOM4_SOURCE_POST.author + ", " + ROOM4_SOURCE_POST.site + " (" + ROOM4_SOURCE_POST.published + ")", 56, 910);

  return toTexture(c);
}

function drawEntryPlaqueTexture(kind: "intro" | "playable-guide"): THREE.CanvasTexture {
  const W = 640;
  const H = 960;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#f6efe2";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 6;
  g.strokeRect(16, 16, W - 32, H - 32);

  g.fillStyle = kind === "playable-guide" ? "#3b231d" : "#2f231a";
  g.fillRect(16, 16, W - 32, 136);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#d9b773";
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(kind === "playable-guide" ? "INTERACTIVE EXPERIENCE" : "ARCHIVE ROOM 4", W / 2, 54);
  g.fillStyle = "#f6efe2";
  g.font = "700 32px Georgia, 'Times New Roman', serif";
  g.fillText(kind === "playable-guide" ? "Step Into the Crease" : "Jerseys, Gloves &", W / 2, 102);

  g.textAlign = "left";
  if (kind === "playable-guide") {
    g.fillStyle = "#2b2119";
    g.font = "700 24px Georgia, 'Times New Roman', serif";
    g.fillText("Play 3 Historic Moments", 44, 210);
    g.font = "400 22px Georgia, 'Times New Roman', serif";
    const items = [
      "1. Briana Scurry vs. China (1999) — World Cup Final shootout save.",
      "2. Kasey Keller vs. Brazil (1998) — 10-save Gold Cup shutout.",
      "3. Tim Howard vs. Belgium (2014) — World Cup record 16 saves.",
    ];
    let y = 270;
    for (const it of items) {
      y = wrapText(g, it, 44, y, W - 88, 32, 4) + 22;
    }
    g.fillStyle = "#8c3b2b";
    g.fillRect(44, H - 126, W - 88, 72);
    g.fillStyle = "#f7f2e7";
    g.textAlign = "center";
    g.font = "700 24px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillText("CLICK TO PLAY →", W / 2, H - 90);
  } else {
    g.fillStyle = "#2b2119";
    g.font = "700 24px Georgia, 'Times New Roman', serif";
    g.fillText("Greatest Performances", 44, 210);
    g.font = "400 22px Georgia, 'Times New Roman', serif";
    wrapText(
      g,
      ROOM4_SOURCE_POST.intro + " Surrounding the gallery: 26 verified US national team, MLS, NASL, NWSL, WPS, WUSA, and NCAA champion jerseys plus four verified eras of goalkeeper gloves, shown in glass cases on the ends of the two jersey islands.",
      44,
      268,
      W - 88,
      34,
      14,
    );
  }
  return toTexture(c);
}

/**
 * Mount a framed fixture flush against its finished wall face (0.000 m gap).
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

  const cu = spec.centerU + spec.nu * (d / 2);
  const cv = spec.centerV + spec.nv * (d / 2);

  const isEastWest = spec.wall === "east" || spec.wall === "west";
  const boxGeo = isEastWest ? new THREE.BoxGeometry(d, h, w) : new THREE.BoxGeometry(w, h, d);
  const frameMesh = new THREE.Mesh(boxGeo, frameMat);
  frameMesh.position.set(-cu, spec.centerY, cv);
  frameMesh.name = name + "-frame";
  parent.add(frameMesh);

  const rimT = 0.018;
  // Recess the brass rim 4 mm behind the walnut frame front; its outer border remains visible.
  const rimGeo = isEastWest
    ? new THREE.BoxGeometry(d, h + rimT, w + rimT)
    : new THREE.BoxGeometry(w + rimT, h + rimT, d);
  const rimMesh = new THREE.Mesh(rimGeo, brassMat);
  rimMesh.position.set(-(spec.centerU + spec.nu * (d / 2 - 0.004)), spec.centerY, spec.centerV + spec.nv * (d / 2 - 0.004));
  rimMesh.name = name + "-brass-rim";
  parent.add(rimMesh);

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

  const walnutMat = new THREE.MeshBasicMaterial({ color: ROOM4_PALETTE.darkWalnutFrame });
  const brassMat = new THREE.MeshBasicMaterial({ color: ROOM4_PALETTE.antiqueBrass });

  const spots: Room4Spot[] = [];
  const toWorldNormal = (nu: number, nv: number) => {
    const wx = ef.lx * nu - ef.tx * nv;
    const wz = ef.lz * nu - ef.tz * nv;
    const l = Math.hypot(wx, wz) || 1;
    return { nx: wx / l, nz: wz / l };
  };

  // 1. Wall Gallery Header Bands (all 4 walls clearly titled for the redesigned gallery)
  const headers: (Room4WallFixture & { title: string; subtitle: string })[] = [
    {
      id: "r4-header-north",
      wall: "north",
      centerU: 51.19,
      centerV: -33.54,
      centerY: 3.60,
      widthM: 8.60,
      heightM: 0.40,
      depthM: 0.032,
      wallFaceCoord: -33.54,
      nu: 0,
      nv: -1,
      title: "TOP 42 US GOALKEEPER PERFORMANCES · INTERACTIVE ARCHIVE",
      subtitle: "ALL 42 GREATEST MATCHES CONDENSED ONTO ONE TOUCHSCREEN · CLICK TO EXPLORE",
    },
    {
      id: "r4-header-east",
      wall: "east",
      centerU: 58.50,
      centerV: -38.64,
      centerY: 3.60,
      widthM: 8.80,
      heightM: 0.40,
      depthM: 0.032,
      wallFaceCoord: 58.50,
      nu: -1,
      nv: 0,
      title: "AMERICAN CLUB CHAMPIONS · MLS & NASL GOALKEEPER JERSEYS",
      subtitle: "VERIFIED MLS CUP & SOCCER BOWL KITS · CLICK ANY SHADOWBOX FOR DETAILS",
    },
    {
      id: "r4-header-south",
      wall: "south",
      centerU: 51.19,
      centerV: -43.74,
      centerY: 3.60,
      widthM: 8.60,
      heightM: 0.40,
      depthM: 0.032,
      wallFaceCoord: -43.74,
      nu: 0,
      nv: 1,
      title: "WOMEN'S PRO CHAMPIONS & PIONEERS · NWSL · WPS · WUSA",
      subtitle: "VERIFIED CHAMPIONSHIP & LEAGUE KITS · CLICK ANY SHADOWBOX FOR DETAILS",
    },
    {
      id: "r4-header-west-n",
      wall: "west",
      centerU: 43.87,
      centerV: -35.44,
      centerY: 3.60,
      widthM: 2.30,
      heightM: 0.36,
      depthM: 0.032,
      wallFaceCoord: 43.87,
      nu: 1,
      nv: 0,
      title: "NCAA D1 WOMEN'S CHAMPIONS",
      subtitle: "STANFORD · 2019",
    },
    {
      id: "r4-header-west-s",
      wall: "west",
      centerU: 43.87,
      centerV: -41.84,
      centerY: 3.60,
      widthM: 2.30,
      heightM: 0.36,
      depthM: 0.032,
      wallFaceCoord: 43.87,
      nu: 1,
      nv: 0,
      title: "NCAA D1 MEN'S CHAMPIONS",
      subtitle: "CLEMSON · 2021",
    },
  ];
  for (const hdr of headers) {
    const tex = drawWallHeaderTexture(hdr.title, hdr.subtitle);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    mountWallFixture(r4Group, hdr, mat, walnutMat, brassMat, hdr.id);
  }

  // 2. NORTH WALL: Single-Wall Condensed Interactive Top Performances Touchscreen Kiosk
  const screenSpec: Room4WallFixture = {
    id: "r4-top-performances-screen",
    wall: "north",
    centerU: 51.19,
    centerV: -33.54,
    centerY: 1.96,
    widthM: 5.56,
    heightM: 2.48,
    depthM: 0.09,
    wallFaceCoord: -33.54,
    nu: 0,
    nv: -1,
  };
  {
    const tex = drawTopPerformancesScreenTexture();
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const { frameMesh, faceMesh } = mountWallFixture(r4Group, screenSpec, mat, walnutMat, brassMat, screenSpec.id);
    for (const m of [frameMesh, faceMesh]) {
      m.userData.exhibit = "archiveRoom4Ledger";
      m.userData.panelIndex = -1; // open to All 42 / Top 10 overview!
      pickables.push(m);
    }

    // Sleek museum walnut & brass shelf rail beneath the touchscreen
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.075, 0.22), walnutMat);
    shelf.position.set(-51.19, 0.66, -33.54 - 0.11);
    shelf.name = "r4-screen-shelf";
    r4Group.add(shelf);
    const shelfRim = new THREE.Mesh(new THREE.BoxGeometry(5.70, 0.016, 0.23), brassMat);
    shelfRim.position.set(-51.19, 0.70, -33.54 - 0.11);
    r4Group.add(shelfRim);

    const wp = toWorld(screenSpec.centerU, screenSpec.centerV - screenSpec.depthM);
    const wn = toWorldNormal(0, -1);
    spots.push({
      id: screenSpec.id,
      kind: "ledger",
      panelIndex: -1,
      title: "Top 42 US Goalkeeper Performances Screen",
      x: wp.x,
      z: wp.z,
      nx: wn.nx,
      nz: wn.nz,
    });
  }

  // GKH-350: the two flanking North-Wall posters ("Step Into the Crease" playable guide at u 47.40 and the
  // "Archive Room 4" intro poster at u 54.98) are removed; their places hold the Jimmy Douglas 1930 USMNT and
  // Winston DuBose 1978 Tampa Bay Rowdies jersey shadowboxes (ROOM4_WALL_JERSEYS, wall "north"). The playable
  // moments stay reachable from the miniature stadium in the main Archive.

  // 3. WALL-MOUNTED JERSEY SHADOWBOXES (16 verified USMNT, USWNT, MLS, NASL, NWSL, WPS, WUSA, NCAA kits on East, South, West & North walls)
  buildArchiveRoom4WallJerseys({ r4Group, toWorld, groupYaw, obstacles, pickables });

  // 4. CENTER FLOOR ISLANDS: 12 USWNT & USMNT Sculpted 3D Jerseys + glass glove cases on the four island ends
  buildArchiveRoom4Jerseys({ r4Group, toWorld, groupYaw, obstacles, pickables });
  buildArchiveRoom4Gloves({ r4Group, toWorld, groupYaw, obstacles, pickables });

  // =========================================================================
  // 5. Dark espresso screening-gallery shell: espresso wall + ceiling skins, slate-travertine
  //    border with pitch-moss crease floor and ivory 6-yard-box inlay, ceiling pin-spots and washes.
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

    // Physical depth keeps the jerseys, shadowbox linings and LED strips visible at every
    // distance and angle. hideArchiveRoom4BackingWalls omits the covered lining behind these skins.
    const wallMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.espressoWall) });
    for (const sk of ROOM4_WALL_SKINS) box(sk.rect.u0, sk.rect.u1, sk.y0, sk.y1, sk.rect.v0, sk.rect.v1, wallMat, sk.id);

    const ceilMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.espressoCeiling) });
    const csk = ROOM4_CEILING_SKIN;
    {
      const g = new THREE.PlaneGeometry(Math.abs(csk.rect.u1 - csk.rect.u0), Math.abs(csk.rect.v1 - csk.rect.v0));
      g.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(g, ceilMat);
      m.position.set(-(csk.rect.u0 + csk.rect.u1) / 2, csk.y, (csk.rect.v0 + csk.rect.v1) / 2);
      m.name = "r4-ceiling-skin";
      r4Group.add(m);
    }

    // The shared pale terrazzo was cut out from under the Room 4 floor (GKH-351), so the exterior lawn
    // (y = -0.02) sits directly below the slate border and moss inset. With only 23-25 mm of separation
    // the lawn won the depth test across one of its large fan triangles and showed as a bright green
    // patch over the south border and the moss beside it. (The earlier fix pulled the floor layers
    // toward the camera with polygon offset; that is replaced by the underlay slab below.)
    // The polygon-offset depth bias that kept the lawn from winning under the floor also pushed the
    // slate and moss forward past the crease lines (only 2 mm above the moss), so the lines broke into
    // dashes on approach and inside the room. Use real geometry instead: an opaque slate underlay slab
    // sits between the lawn (y = -0.02) and the slate border, so even if the lawn wins the depth test
    // against it, only slate shows. The floor layers keep their heights and carry no depth bias.
    const slateMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.slateTravertine) });
    const mossMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.pitchMoss) });
    const lineMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.creaseLine) });
    {
      const ub = ROOM4_FLOOR.border.rect, inset = 0.01;
      box(ub.u0 + inset, ub.u1 - inset, -0.016, -0.006, ub.v0 + inset, ub.v1 - inset, slateMat, "r4-floor-underlay");
    }
    const o = ROOM4_FLOOR.border.rect, mRect = ROOM4_FLOOR.moss.rect;
    flat(o.u0, o.u1, o.v0, o.v1, ROOM4_FLOOR.border.y, slateMat, "r4-floor-slate-border");
    flat(mRect.u0, mRect.u1, mRect.v0, mRect.v1, ROOM4_FLOOR.moss.y, mossMat, "r4-floor-pitch-moss");

    const crease = room4CreaseLines();
    const lw = ROOM4_FLOOR.lineW, LY = ROOM4_FLOOR.lineY;
    for (const seg of crease.segs) {
      const u0 = Math.min(seg.u0, seg.u1), u1 = Math.max(seg.u0, seg.u1);
      const v0 = Math.min(seg.v0, seg.v1), v1 = Math.max(seg.v0, seg.v1);
      if (u1 - u0 < 0.001) flat(u0 - lw / 2, u0 + lw / 2, v0 - lw / 2, v1 + lw / 2, LY, lineMat, "r4-crease-" + seg.id);
      else flat(u0 - lw / 2, u1 + lw / 2, v0 - lw / 2, v0 + lw / 2, LY, lineMat, "r4-crease-" + seg.id);
    }
    for (let i = 0; i < crease.arc.length - 1; i++) {
      const a = crease.arc[i], b = crease.arc[i + 1];
      const len = Math.hypot(b.u - a.u, b.v - a.v);
      const g = new THREE.PlaneGeometry(len + lw * 0.4, lw);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, lineMat);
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

    // Re-aimed ceiling pin-spots & washes for the wall jersey shadowboxes, North interactive screen, and the island-end glove cases
    const housingMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.spotHousing) });
    const ringMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.antiqueBrass) });
    const lensMat = new THREE.MeshBasicMaterial({ color: hex(ROOM4_PALETTE.spotWarm) });
    const coneTex = (() => {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 128;
      const g = c.getContext("2d")!;
      const grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, "rgba(255,217,160,0.48)");
      grad.addColorStop(1, "rgba(255,217,160,0.0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const coneMat = (op: number) =>
      new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

    const spotlights: { id: string; u: number; v: number; targetU: number; targetV: number; targetY: number; kind: "pin" | "wash" }[] = [
      // Pin spots on every second wall jersey + both NCAA piers
      ...ROOM4_WALL_JERSEYS.filter((_, idx) => idx % 2 === 0 || idx >= 12).map((j) => ({
        id: "r4-spot-" + j.id,
        u: j.centerU + j.nu * 1.15,
        v: j.centerV + j.nv * 1.15,
        targetU: j.centerU + j.nu * 0.24,
        targetV: j.centerV + j.nv * 0.24,
        targetY: 2.04,
        kind: "pin" as const,
      })),
      // Soft washes over the North interactive Top Performances screen
      { id: "r4-wash-screen-w", u: 49.64, v: -34.85, targetU: 49.64, targetV: -33.63, targetY: 1.96, kind: "wash" },
      { id: "r4-wash-screen-e", u: 52.74, v: -34.85, targetU: 52.74, targetV: -33.63, targetY: 1.96, kind: "wash" },
      // Pin spots over the four island-end glove cases (west ends u 48.53, east ends u 53.85)
      { id: "r4-pin-gloves-uswnt-west", u: 48.53, v: -36.55, targetU: 48.53, targetV: -36.55, targetY: 1.0, kind: "pin" },
      { id: "r4-pin-gloves-uswnt-east", u: 53.85, v: -36.55, targetU: 53.85, targetV: -36.55, targetY: 1.0, kind: "pin" },
      { id: "r4-pin-gloves-usmnt-west", u: 48.53, v: -40.73, targetU: 48.53, targetV: -40.73, targetY: 1.0, kind: "pin" },
      { id: "r4-pin-gloves-usmnt-east", u: 53.85, v: -40.73, targetU: 53.85, targetV: -40.73, targetY: 1.0, kind: "pin" },
    ];

    const ceilY = ROOM4_CEILING_SKIN.y;
    for (const sp of spotlights) {
      const pin = sp.kind === "pin";
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.16, 14), housingMat);
      body.position.set(-sp.u, ceilY - 0.08, sp.v);
      body.name = sp.id + "-housing";
      r4Group.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 8, 18), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-sp.u, ceilY - 0.16, sp.v);
      r4Group.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.054, 14), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(-sp.u, ceilY - 0.162, sp.v);
      r4Group.add(lens);

      const top = new THREE.Vector3(-sp.u, ceilY - 0.17, sp.v);
      const tgt = new THREE.Vector3(-sp.targetU, sp.targetY, sp.targetV);
      const dir = tgt.clone().sub(top);
      const len = dir.length();
      const radius = pin ? 0.95 : 1.35;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, len, 24, 1, true), coneMat(pin ? 0.13 : 0.08));
      cone.geometry.translate(0, -len / 2, 0);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
      cone.position.copy(top);
      cone.renderOrder = 2;
      cone.name = sp.id + "-cone";
      r4Group.add(cone);
    }
    // Billy t1194u: depth bias can pull Room 4's interior surfaces through the corridor divider
    // when viewed edge-on, drawing a dark vertical line on the Main Archive wall and a pale strip
    // along its baseboard. Discard only fragments hidden from the corridor by the solid divider.
    // The original depth bias remains in effect for views into and inside Room 4.
    const occlusion = {
      r4WorldToArchive: { value: new THREE.Matrix4() },
      r4CameraLocal: { value: new THREE.Vector3() },
    };
    const occludedMaterials = new Set<THREE.Material>();
    const hideBehindDivider = (mat: THREE.MeshBasicMaterial) => {
      occludedMaterials.add(mat);
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, occlusion);
        shader.vertexShader =
          'uniform mat4 r4WorldToArchive; varying vec3 vR4Local;' + '\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>' + '\n' + 'vR4Local = (r4WorldToArchive * modelMatrix * vec4(transformed, 1.0)).xyz;'
          );
        shader.fragmentShader =
          'uniform vec3 r4CameraLocal; varying vec3 vR4Local;' + '\n' +
          shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            [
              '#include <clipping_planes_fragment>',
              '{',
              '  float cu = -r4CameraLocal.x;',
              '  float fu = -vR4Local.x;',
              '  if (cu < 43.87 && fu >= 43.869) {',
              '    float du = fu - cu;',
              '    for (int k = 0; k < 2; k++) {',
              '      float planeU = k == 0 ? 43.65 : 43.87;',
              '      if (planeU > cu && du > 0.00001) {',
              '        vec3 hit = mix(r4CameraLocal, vR4Local, (planeU - cu) / du);',
              `        if (hit.y >= -0.05 && hit.y <= 4.64 && (hit.z < ${ROOM4_BOUNDS.doorVMin.toFixed(3)} || hit.z > ${ROOM4_BOUNDS.doorVMax.toFixed(3)})) discard;`,
              '      }',
              '    }',
              '  }',
              '}',
            ].join('\n'),
          );
      };
      mat.customProgramCacheKey = () => 'archive-room4-divider-occlusion';
    };
    for (const mat of [wallMat, slateMat, mossMat, lineMat]) hideBehindDivider(mat);
    const updateOcclusion = (_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.Camera) => {
      group.updateWorldMatrix(true, false);
      occlusion.r4WorldToArchive.value.copy(group.matrixWorld).invert();
      camera.getWorldPosition(occlusion.r4CameraLocal.value).applyMatrix4(occlusion.r4WorldToArchive.value);
    };
    r4Group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !Array.isArray(m.material) && occludedMaterials.has(m.material)) m.onBeforeRender = updateOcclusion;
    });

  }

  return { spots };
}
