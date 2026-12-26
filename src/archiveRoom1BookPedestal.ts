/**
 * 3D corner pedestal & open leather-bound archival reference book for Archive Room 1.
 * Crafted in Room 1's walnut, slate-navy, and muted-brass palette:
 *  - Stepped dark-walnut plinth, fluted/paneled column, brass molding, brass front plaque
 *  - Angled walnut lectern desk (24 deg slope) with brass book-stop lip
 *  - Oversized open slate-navy leather-bound reference book with arched cream parchment
 *    pages, painted two-page spread (Tournament Bracket | Champions & Goalkeepers), and
 *    a muted-gold silk bookmark ribbon draped over the front edge.
 *
 * Local coordinates: origin on floor at base center; reading front faces +z.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const WALNUT = 0x5e412c;
const WALNUT_DARK = 0x3e2a1c;
const WALNUT_TOP = 0x6e4d34;
const LEATHER = 0x1e2833;
const LEATHER_TRIM = 0x263445;
const PAGE_EDGE = 0xe8ddc6;
const BRASS = 0xa98a52;
const BRASS_LIGHT = 0xb5975c;
const RIBBON = 0xb58d3d;

const TILT = THREE.MathUtils.degToRad(24);
const SANS = "Montserrat, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";

function matte(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color });
}

function place(geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1),
  );
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(m);
  return g;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!out) throw new Error("archiveRoom1BookPedestal: geometry merge failed");
  return out;
}

/** Painted miniature two-page spread (1024x512: left = Tournament Bracket, right = Champions & GKs). */
function spreadTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;

  g.fillStyle = "#f4ecdc";
  g.fillRect(0, 0, 1024, 512);

  // Subtle parchment border on each page
  g.strokeStyle = "#b5975c";
  g.lineWidth = 3;
  g.strokeRect(26, 24, 456, 464);
  g.strokeRect(542, 24, 456, 464);
  g.lineWidth = 1;
  g.strokeRect(34, 32, 440, 448);
  g.strokeRect(550, 32, 440, 448);

  // Gutter shading along the center spine
  const gutter = g.createLinearGradient(456, 0, 568, 0);
  gutter.addColorStop(0, "rgba(42,30,18,0)");
  gutter.addColorStop(0.5, "rgba(42,30,18,0.32)");
  gutter.addColorStop(1, "rgba(42,30,18,0)");
  g.fillStyle = gutter;
  g.fillRect(456, 0, 112, 512);

  g.textAlign = "center";
  g.textBaseline = "middle";

  // Left page: Tournament Bracket diagram
  g.fillStyle = "#a98a52";
  g.font = "700 16px " + SANS;
  g.fillText("ARCHIVE ROOM 1  ·  REFERENCE VOLUME", 254, 62);
  g.fillStyle = "#1e2833";
  g.font = "700 34px " + SERIF;
  g.fillText("Big Tournaments", 254, 100);
  g.font = "600 17px " + SANS;
  g.fillStyle = "#5e412c";
  g.fillText("BRACKETS & FINAL ROUNDS", 254, 130);

  // Draw miniature bracket lines on left page
  g.strokeStyle = "#263445";
  g.lineWidth = 2.5;
  const drawHalfBracket = (xStart: number, dir: 1 | -1) => {
    const ys = [180, 232, 284, 336];
    for (let i = 0; i < 4; i += 2) {
      const y1 = ys[i], y2 = ys[i + 1], ym = (y1 + y2) / 2;
      g.beginPath();
      g.moveTo(xStart, y1);
      g.lineTo(xStart + dir * 72, y1);
      g.lineTo(xStart + dir * 72, y2);
      g.moveTo(xStart, y2);
      g.lineTo(xStart + dir * 72, y2);
      g.moveTo(xStart + dir * 72, ym);
      g.lineTo(xStart + dir * 136, ym);
      g.stroke();
    }
    const yTop = (ys[0] + ys[1]) / 2;
    const yBot = (ys[2] + ys[3]) / 2;
    const yMid = (yTop + yBot) / 2;
    g.beginPath();
    g.moveTo(xStart + dir * 136, yTop);
    g.lineTo(xStart + dir * 136, yBot);
    g.moveTo(xStart + dir * 136, yMid);
    g.lineTo(xStart + dir * 170, yMid);
    g.stroke();
  };
  drawHalfBracket(64, 1);
  drawHalfBracket(444, -1);
  // Center trophy box
  g.fillStyle = "#263445";
  g.fillRect(216, 238, 76, 40);
  g.strokeStyle = "#a98a52";
  g.lineWidth = 2;
  g.strokeRect(216, 238, 76, 40);
  g.fillStyle = "#f1e5c9";
  g.font = "700 13px " + SANS;
  g.fillText("FINAL", 254, 258);

  // Five tournament badges along bottom of left page
  g.fillStyle = "#263445";
  g.font = "600 14px " + SANS;
  g.fillText("MEN'S U.S. OPEN CUP  ·  1914–2026", 254, 386);
  g.fillText("USASA WOMEN'S OPEN & AMATEUR", 254, 412);
  g.fillText("NCAA D1 MEN'S & WOMEN'S COLLEGE CUP", 254, 438);

  // Right page: Champions & Known Goalkeepers ledger
  g.fillStyle = "#a98a52";
  g.font = "700 16px " + SANS;
  g.fillText("CHAMPIONS & GOALKEEPERS", 770, 62);
  g.fillStyle = "#1e2833";
  g.font = "700 30px " + SERIF;
  g.fillText("Archival Ledger", 770, 98);

  const ledgerRows: [string, string, string][] = [
    ["2026", "St. Louis City SC", "Ben Lundt"],
    ["2025", "Nashville SC", "Brian Schwake"],
    ["2024", "Los Angeles FC", "Hugo Lloris"],
    ["2023", "Houston Dynamo FC", "Andrew Tarbell"],
    ["2022", "Orlando City SC", "Pedro Gallese"],
    ["2016", "Olympic Club (W-Open)", "—"],
    ["2026", "Rochester Lazers (W-Am)", "—"],
    ["2025", "NCAA D1 Champions", "Full Roster"],
    ["1914", "Brooklyn Field Club", "—"],
  ];
  g.textAlign = "left";
  ledgerRows.forEach(([yr, team, gk], i) => {
    const y = 148 + i * 32;
    if (i % 2 === 0) {
      g.fillStyle = "rgba(169,138,82,0.12)";
      g.fillRect(566, y - 13, 408, 26);
    }
    g.fillStyle = "#8a6d36";
    g.font = "700 14px " + SANS;
    g.fillText(yr, 576, y);
    g.fillStyle = "#1e2833";
    g.font = "600 14px " + SANS;
    g.fillText(team, 632, y);
    g.fillStyle = "#5e412c";
    g.font = "500 14px " + SANS;
    g.fillText(gk, 838, y);
  });

  g.textAlign = "center";
  g.fillStyle = "#8a6d36";
  g.font = "700 14px " + SANS;
  g.fillText("CLICK TO OPEN REFERENCE BOOK", 770, 452);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Brass front plaque on the pedestal column. */
function plaqueTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 512, 192);
  bg.addColorStop(0, "#c8a866");
  bg.addColorStop(0.5, "#a98a52");
  bg.addColorStop(1, "#8e713d");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 192);
  g.strokeStyle = "#3e2a1c";
  g.lineWidth = 6;
  g.strokeRect(10, 10, 492, 172);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#1e2833";
  g.font = "700 34px " + SERIF;
  g.fillText("TOURNAMENTS ARCHIVE", 256, 62);
  g.font = "700 22px " + SANS;
  g.fillText("BRACKETS & GOALKEEPERS", 256, 108);
  g.font = "600 17px " + SANS;
  g.fillStyle = "#2f2014";
  g.fillText("OPEN CUP · USASA WOMEN · NCAA D1", 256, 148);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function archedPage(side: -1 | 1, width: number, depth: number, arch: number, u0: number, u1: number): THREE.BufferGeometry {
  const segX = 16;
  const segZ = 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= segZ; j++) {
    for (let i = 0; i <= segX; i++) {
      const t = i / segX;
      const x = side * t * width;
      const z = (j / segZ - 0.5) * depth;
      const y = arch * Math.pow(1 - t, 1.6) + 0.004 * Math.sin(t * Math.PI);
      pos.push(x, y, z);
      uv.push(u0 + (u1 - u0) * t, 1 - j / segZ);
    }
  }
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i;
      const b = a + segX + 1;
      if (side < 0) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function pageBlock(side: -1 | 1, width: number, depth: number, arch: number, thickness: number): THREE.BufferGeometry {
  const segX = 16;
  const pos: number[] = [];
  const idx: number[] = [];
  const zf = depth / 2;
  for (let i = 0; i <= segX; i++) {
    const t = i / segX;
    const x = side * t * width;
    const top = arch * Math.pow(1 - t, 1.6) + 0.004 * Math.sin(t * Math.PI) - 0.001;
    pos.push(x, top, zf, x, top, -zf, x, -thickness, zf, x, -thickness, -zf);
  }
  for (let i = 0; i < segX; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    idx.push(a, a + 2, b, b, a + 2, b + 2);
    idx.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3);
    idx.push(a + 2, a + 3, b + 2, b + 2, a + 3, b + 3);
  }
  const e = segX * 4;
  idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  // GKH-354: the side/bottom faces above were wound inconsistently, so from the reading side the
  // front page edges were back-face culled and the navy cover showed through as torn strips.
  // Orient every triangle outward from the block centre, then close the top with a surface 1.5 mm
  // below the printed page so the page never shares a plane with the block.
  const ni = geo.toNonIndexed();
  const P = ni.getAttribute("position") as THREE.BufferAttribute;
  const cx = (side * width) / 2, cy = -thickness / 2;
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  const cen = new THREE.Vector3(), nrm = new THREE.Vector3();
  for (let t = 0; t < P.count; t += 3) {
    va.fromBufferAttribute(P, t); vb.fromBufferAttribute(P, t + 1); vc.fromBufferAttribute(P, t + 2);
    nrm.copy(vb).sub(va).cross(cen.copy(vc).sub(va));
    cen.copy(va).add(vb).add(vc).multiplyScalar(1 / 3).sub(new THREE.Vector3(cx, cy, 0));
    if (nrm.dot(cen) < 0) {
      for (const k of ["position"]) {
        const A = P;
        const tmp = [A.getX(t + 1), A.getY(t + 1), A.getZ(t + 1)];
        A.setXYZ(t + 1, A.getX(t + 2), A.getY(t + 2), A.getZ(t + 2));
        A.setXYZ(t + 2, tmp[0], tmp[1], tmp[2]);
      }
    }
  }
  // top surface (just under the printed page)
  const topPos: number[] = [];
  const drop = 0.0015;
  for (let i = 0; i < segX; i++) {
    const t0 = i / segX, t1 = (i + 1) / segX;
    const x0 = side * t0 * width, x1 = side * t1 * width;
    const y0 = arch * Math.pow(1 - t0, 1.6) + 0.004 * Math.sin(t0 * Math.PI) - 0.001 - drop;
    const y1 = arch * Math.pow(1 - t1, 1.6) + 0.004 * Math.sin(t1 * Math.PI) - 0.001 - drop;
    const quad = side > 0
      ? [x0, y0, zf, x0, y0, -zf, x1, y1, zf, x1, y1, zf, x0, y0, -zf, x1, y1, -zf]
      : [x0, y0, zf, x1, y1, zf, x0, y0, -zf, x1, y1, zf, x1, y1, -zf, x0, y0, -zf];
    topPos.push(...quad);
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute("position", new THREE.Float32BufferAttribute(topPos, 3));
  const mergedTop = mergeGeometries([ni, topGeo], false)!;
  mergedTop.computeVertexNormals();
  return mergedTop;
}

export interface Room1BookPedestalBuild {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  halfW: number;
  halfD: number;
}

export function buildRoom1BookPedestal(): Room1BookPedestalBuild {
  const group = new THREE.Group();
  group.name = "r1-corner-book-pedestal";

  // 1. Dark walnut stepped plinth + pedestal column
  const walnutDarkParts: THREE.BufferGeometry[] = [
    place(new THREE.BoxGeometry(0.68, 0.07, 0.56), 0, 0.035, 0),
    place(new THREE.BoxGeometry(0.58, 0.05, 0.48), 0, 0.095, 0),
    place(new THREE.BoxGeometry(0.46, 0.06, 0.38), 0, 0.88, 0),
  ];
  const darkMesh = new THREE.Mesh(merged(walnutDarkParts), matte(WALNUT_DARK));
  darkMesh.name = "r1-book-pedestal-base";
  group.add(darkMesh);

  const walnutParts: THREE.BufferGeometry[] = [
    place(new THREE.BoxGeometry(0.40, 0.74, 0.32), 0, 0.49, 0),
  ];
  const colMesh = new THREE.Mesh(merged(walnutParts), matte(WALNUT));
  colMesh.name = "r1-book-pedestal-column";
  group.add(colMesh);

  // Brass bands around base & capital
  const brassParts: THREE.BufferGeometry[] = [
    place(new THREE.BoxGeometry(0.60, 0.016, 0.50), 0, 0.125, 0),
    place(new THREE.BoxGeometry(0.48, 0.018, 0.40), 0, 0.85, 0),
    place(new THREE.BoxGeometry(0.48, 0.018, 0.40), 0, 0.915, 0),
  ];
  const brassMesh = new THREE.Mesh(merged(brassParts), matte(BRASS));
  brassMesh.name = "r1-book-pedestal-brass";
  group.add(brassMesh);

  // Front brass plaque
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.128, 0.016), matte(BRASS_LIGHT));
  plaqueFrame.position.set(0, 0.62, 0.165);
  group.add(plaqueFrame);
  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.30, 0.112),
    new THREE.MeshBasicMaterial({ map: plaqueTexture() }),
  );
  plaqueFace.position.set(0, 0.62, 0.174);
  plaqueFace.name = "r1-book-pedestal-plaque";
  group.add(plaqueFace);

  // 2. Angled lectern desk + open leather-bound archival book
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0.96, 0);
  deskGroup.rotation.x = TILT;
  group.add(deskGroup);

  const deskW = 0.78, deskD = 0.54, deskT = 0.036;
  const deskSlab = new THREE.Mesh(new THREE.BoxGeometry(deskW, deskT, deskD), matte(WALNUT_TOP));
  deskSlab.position.set(0, 0, 0);
  deskGroup.add(deskSlab);

  const deskRim = new THREE.Mesh(new THREE.BoxGeometry(deskW + 0.014, 0.014, deskD + 0.014), matte(BRASS));
  deskRim.position.set(0, -0.008, 0);
  deskGroup.add(deskRim);

  // Front brass book-stop lip
  const stopLip = new THREE.Mesh(new THREE.BoxGeometry(deskW - 0.04, 0.034, 0.018), matte(BRASS_LIGHT));
  stopLip.position.set(0, deskT / 2 + 0.014, deskD / 2 - 0.012);
  deskGroup.add(stopLip);

  // Open archival book resting on desk
  const bookY = deskT / 2 + 0.012;
  const coverW = 0.68, coverD = 0.44, coverT = 0.014;
  const leatherCover = new THREE.Mesh(new THREE.BoxGeometry(coverW, coverT, coverD), matte(LEATHER));
  leatherCover.position.set(0, bookY, -0.01);
  deskGroup.add(leatherCover);

  // Gold-tooled spine ridge + corner bosses on cover
  const spineRidge = new THREE.Mesh(new THREE.BoxGeometry(0.036, coverT + 0.006, coverD + 0.006), matte(LEATHER_TRIM));
  spineRidge.position.set(0, bookY, -0.01);
  deskGroup.add(spineRidge);

  const pageW = 0.305, pageD = 0.40, arch = 0.028, blockT = 0.024;
  const pageBaseY = bookY + coverT / 2 + blockT;

  const pageBlocks = new THREE.Mesh(
    merged([
      place(pageBlock(-1, pageW, pageD, arch, blockT), 0, pageBaseY, -0.01),
      place(pageBlock(1, pageW, pageD, arch, blockT), 0, pageBaseY, -0.01),
    ]),
    matte(PAGE_EDGE),
  );
  pageBlocks.name = "r1-book-page-blocks";
  deskGroup.add(pageBlocks);

  const spreadMat = new THREE.MeshBasicMaterial({ map: spreadTexture() });
  const leftPage = new THREE.Mesh(archedPage(-1, pageW, pageD, arch, 0.5, 0), spreadMat);
  leftPage.position.set(0, pageBaseY + 0.001, -0.01);
  deskGroup.add(leftPage);
  const rightPage = new THREE.Mesh(archedPage(1, pageW, pageD, arch, 0.5, 1), spreadMat);
  rightPage.position.set(0, pageBaseY + 0.001, -0.01);
  deskGroup.add(rightPage);

  // Gold silk bookmark ribbon running down the spine & draping over the front edge
  const ribbonGeo = new THREE.BoxGeometry(0.018, 0.004, pageD + 0.09);
  const ribbon = new THREE.Mesh(ribbonGeo, matte(RIBBON));
  ribbon.position.set(0.012, pageBaseY + arch * 0.85, 0.035);
  deskGroup.add(ribbon);
  const ribbonTail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.11, 0.004), matte(RIBBON));
  ribbonTail.position.set(0.012, pageBaseY - 0.035, pageD / 2 + 0.075);
  ribbonTail.rotation.x = -TILT;
  deskGroup.add(ribbonTail);

  // Invisible hit box enclosing the entire pedestal & open book for easy clicking
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.24, 0.66),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.set(0, 0.62, 0);
  hitMesh.name = "r1-corner-book-hit";
  group.add(hitMesh);

  return { group, hitMesh, halfW: 0.42, halfD: 0.34 };
}
