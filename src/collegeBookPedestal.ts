/**
 * 3D pedestal for the Women's College Goalkeepers encyclopedia: an angled
 * dark-espresso walnut lectern with brass trim and a brass plaque
 * ("WOMEN'S COLLEGE GOALKEEPERS / THE ARCHIVES & SCHOOLS") holding an
 * oversized open leather-bound book with gently arched cream pages, a painted
 * miniature spread, and a burnt-orange ribbon bookmark.
 *
 * Self-contained: the hall builds it, adds `group` to the scene (position and
 * rotate it as needed), pushes `hitMesh` onto its pickables list, and opens the
 * flip-book viewer (openCollegeBook from ./collegeBook) when it is clicked.
 *
 * Coordinates: origin on the floor at the centre of the base; the front
 * (plaque side, the side a visitor reads from) faces local +z. The reading
 * surface slopes down toward +z.
 *
 * 12 meshes total (11 visible + 1 invisible hit box), matte MeshBasicMaterial
 * (matches the hall's unlit exhibit style), one 1024x512 canvas texture for the
 * open spread and one small 512x192 texture for the plaque. No shadows.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const WALNUT = 0x3a2418;
const WALNUT_DARK = 0x2a1911;
const LEATHER = 0x4a241c;
const LEATHER_DARK = 0x341812;
const PAGE_EDGE = 0xe6d8bb;
const BRASS = 0xb08a3e;
const RIBBON = 0xd15b27;

const TILT = THREE.MathUtils.degToRad(24); // slope of the reading surface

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
  if (!out) throw new Error("collegeBookPedestal: geometry merge failed");
  return out;
}

/** Painted miniature spread for the open pages (1024x512: left page | right page). */
function spreadTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#F6EFE2";
  g.fillRect(0, 0, 1024, 512);
  // Gutter shading down the spine.
  const gutter = g.createLinearGradient(440, 0, 584, 0);
  gutter.addColorStop(0, "rgba(70,45,20,0)");
  gutter.addColorStop(0.5, "rgba(70,45,20,0.28)");
  gutter.addColorStop(1, "rgba(70,45,20,0)");
  g.fillStyle = gutter;
  g.fillRect(440, 0, 144, 512);

  const display = '"Barlow Condensed", Teko, "Arial Narrow", sans-serif';
  const body = 'Georgia, "Times New Roman", serif';
  g.textAlign = "center";
  g.textBaseline = "middle";

  // Left page: title.
  // The orange "GK" circle emblem was removed from the yearbook cover (Billy t183u).
  g.fillStyle = "#6E8575";
  g.font = "600 24px " + display;
  g.fillText("E V E R Y B O D Y   S O C C E R", 256, 196);
  g.fillStyle = "#1E1915";
  g.font = "600 62px " + display;
  g.fillText("WOMEN'S COLLEGE", 256, 250);
  g.fillText("GOALKEEPERS", 256, 308);
  g.fillStyle = "#D15B27";
  g.fillRect(206, 340, 100, 5);
  g.fillStyle = "#D15B27";
  g.font = "600 30px " + display;
  g.fillText("THE ARCHIVES & SCHOOLS", 256, 372);
  g.fillStyle = "#6b5947";
  g.font = "italic 19px " + body;
  g.fillText("A yearbook of every school's goalkeepers", 256, 420);

  // Right page: contents-style columns with a small crest.
  g.fillStyle = "#1E1915";
  g.font = "600 40px " + display;
  g.fillText("CONTENTS", 768, 70);
  g.fillStyle = "#D15B27";
  g.fillRect(718, 96, 100, 4);
  const rows: [string, string][] = [
    ["THE ARCHIVES", ""],
    ["All-America", ""],
    ["National Title", ""],
    ["Tournament Seeds", ""],
    ["Everybody Soccer", ""],
    ["THE SCHOOLS · A–Z", ""],
  ];
  g.textAlign = "left";
  rows.forEach(([label], i) => {
    const y = 136 + i * 36;
    const heading = i === 0 || i === 5;
    g.fillStyle = heading ? "#6E8575" : "#1E1915";
    g.font = (heading ? "600 27px " : "22px ") + (heading ? display : body);
    g.fillText(label, 566, y);
    if (!heading) {
      g.strokeStyle = "rgba(30,25,21,.35)";
      g.lineWidth = 1.5;
      g.setLineDash([2, 5]);
      g.beginPath();
      g.moveTo(566 + g.measureText(label).width + 10, y + 4);
      g.lineTo(880, y + 4);
      g.stroke();
      g.setLineDash([]);
    }
  });
  // Lettered index strip.
  g.textAlign = "center";
  const letters = "ABCDEFGHIJKL";
  for (let i = 0; i < letters.length; i++) {
    const x = 566 + i * 27;
    g.strokeStyle = "rgba(30,25,21,.35)";
    g.lineWidth = 1.5;
    g.strokeRect(x, 360, 22, 26);
    g.fillStyle = "#1E1915";
    g.font = "600 19px " + display;
    g.fillText(letters[i], x + 11, 374);
  }
  g.fillStyle = "#6b5947";
  g.font = "italic 18px " + body;
  g.fillText("Select the book to turn the pages", 768, 424);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function plaqueTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, "#d4ad5c");
  grad.addColorStop(0.5, "#b08a3e");
  grad.addColorStop(1, "#8f6d2c");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 192);
  g.strokeStyle = "#5e461b";
  g.lineWidth = 6;
  g.strokeRect(9, 9, 494, 174);
  g.fillStyle = "#2a1a0c";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const display = '"Barlow Condensed", Teko, "Arial Narrow", sans-serif';
  g.font = "700 50px " + display;
  g.fillText("WOMEN'S COLLEGE", 256, 58);
  g.fillText("GOALKEEPERS", 256, 104);
  g.font = "600 30px " + display;
  g.fillText("THE ARCHIVES & SCHOOLS", 256, 150);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * One half of the open page surface: a sheet that rises from the outer edge
 * toward the spine in a gentle arch. `side` is -1 for the left page, +1 for the right.
 */
function archedPage(side: -1 | 1, width: number, depth: number, arch: number, u0: number, u1: number): THREE.BufferGeometry {
  const segX = 18;
  const segZ = 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= segZ; j++) {
    for (let i = 0; i <= segX; i++) {
      const t = i / segX; // 0 at spine, 1 at outer edge
      const x = side * t * width;
      const z = (j / segZ - 0.5) * depth;
      // Arch: high near the spine, easing down to the outer edge, with a slight lip at the edge.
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

/** Solid page block under the arched pages: a wedge that follows the same arch on top. */
function pageBlock(side: -1 | 1, width: number, depth: number, arch: number, thickness: number): THREE.BufferGeometry {
  const segX = 18;
  const pos: number[] = [];
  const idx: number[] = [];
  const zf = depth / 2;
  // vertices: for each x sample, top-front, top-back, bottom-front, bottom-back
  for (let i = 0; i <= segX; i++) {
    const t = i / segX;
    const x = side * t * width;
    const top = arch * Math.pow(1 - t, 1.6) + 0.004 * Math.sin(t * Math.PI) - 0.001;
    pos.push(x, top, zf, x, top, -zf, x, -thickness, zf, x, -thickness, -zf);
  }
  for (let i = 0; i < segX; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    // front (+z)
    idx.push(a, a + 2, b, b, a + 2, b + 2);
    // back (-z)
    idx.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3);
    // bottom
    idx.push(a + 2, a + 3, b + 2, b + 2, a + 3, b + 3);
  }
  // outer edge cap
  const e = segX * 4;
  idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const ni = geo.toNonIndexed();
  ni.computeVertexNormals();
  return ni;
}

/**
 * Flat ribbon of the given width swept along a curve. `up` is the direction the
 * strip should face (page normal in book space); the width runs across the
 * curve, perpendicular to both the tangent and `up`.
 */
function ribbonStrip(curve: THREE.CatmullRomCurve3, segments: number, width: number, up: THREE.Vector3, notch = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  // Parallel-transport a width direction so the strip never flips where the
  // ribbon turns over the front edge and hangs down.
  const tans: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) tans.push(curve.getTangentAt(i / segments).normalize());
  let side = new THREE.Vector3().crossVectors(tans[0], up);
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  side.normalize();
  const rot = new THREE.Quaternion();
  for (let i = 0; i <= segments; i++) {
    if (i > 0) {
      rot.setFromUnitVectors(tans[i - 1], tans[i]);
      side = side.clone().applyQuaternion(rot);
      side.addScaledVector(tans[i], -side.dot(tans[i]));
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
    }
    const p = curve.getPointAt(i / segments);
    const a = p.clone().addScaledVector(side, width / 2);
    const b = p.clone().addScaledVector(side, -width / 2);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  if (notch > 0) {
    // Swallowtail (V-notched) end: two pointed tips with the centre cut back.
    const end = curve.getPointAt(1);
    const tan = curve.getTangentAt(1).normalize();
    const last = segments * 2;
    const mid = end.clone().addScaledVector(tan, -notch);
    const pa = new THREE.Vector3().fromArray(pos, last * 3);
    const pb = new THREE.Vector3().fromArray(pos, (last + 1) * 3);
    const tipA = pos.length / 3;
    const ta = pa.clone().addScaledVector(tan, notch * 0.55);
    const tb = pb.clone().addScaledVector(tan, notch * 0.55);
    pos.push(ta.x, ta.y, ta.z, mid.x, mid.y, mid.z, tb.x, tb.y, tb.z);
    idx.push(last, last + 1, tipA + 1, last, tipA + 1, tipA, last + 1, tipA + 2, tipA + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export type CollegeBookPedestal = {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  /** Approx. footprint radius on the floor, handy for collision boxes. */
  footprint: { halfWidth: number; halfDepth: number };
};

export function buildCollegeBookPedestal(): CollegeBookPedestal {
  const group = new THREE.Group();
  group.name = "collegeBookPedestal";

  // ---------------- Lectern ----------------
  const walnut: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const brass: THREE.BufferGeometry[] = [];

  // Base plinth with a brass toe band.
  walnut.push(place(new THREE.BoxGeometry(0.86, 0.08, 0.66), 0, 0.04, 0));
  dark.push(place(new THREE.BoxGeometry(0.78, 0.03, 0.58), 0, 0.095, 0));
  brass.push(place(new THREE.BoxGeometry(0.87, 0.012, 0.67), 0, 0.082, 0));

  // Tapered column (square, slightly narrower at the top).
  const column = new THREE.CylinderGeometry(0.2, 0.25, 0.92, 4, 1);
  column.rotateY(Math.PI / 4);
  walnut.push(place(column, 0, 0.11 + 0.46, 0));
  // Brass collar where the column meets the angled top.
  brass.push(place(new THREE.BoxGeometry(0.36, 0.025, 0.36), 0, 1.035, 0, 0, Math.PI / 4));

  // Angled top: a support block plus the reading board, tilted down toward +z.
  const topY = 1.1;
  const board = new THREE.Group();
  board.position.set(0, topY, 0);
  board.rotation.x = TILT;
  const boardParts: THREE.BufferGeometry[] = [];
  boardParts.push(place(new THREE.BoxGeometry(1.5, 0.045, 0.8), 0, 0, 0));
  // Front lip that keeps the book from sliding.
  boardParts.push(place(new THREE.BoxGeometry(1.5, 0.05, 0.035), 0, 0.045, 0.385));
  const boardGeo = merged(boardParts);
  boardGeo.applyMatrix4(new THREE.Matrix4().makeRotationX(TILT));
  boardGeo.translate(0, topY, 0);
  walnut.push(boardGeo);
  // Brass edge trim along the front lip.
  const trim = place(new THREE.BoxGeometry(1.51, 0.012, 0.04), 0, 0.072, 0.385);
  trim.applyMatrix4(new THREE.Matrix4().makeRotationX(TILT));
  trim.translate(0, topY, 0);
  brass.push(trim);
  // Angled support wedge under the board.
  dark.push(place(new THREE.BoxGeometry(0.5, 0.08, 0.46), 0, 1.06, -0.02));

  const walnutMesh = new THREE.Mesh(merged(walnut), matte(WALNUT));
  const darkMesh = new THREE.Mesh(merged(dark), matte(WALNUT_DARK));
  const brassMesh = new THREE.Mesh(merged(brass), matte(BRASS));
  group.add(walnutMesh, darkMesh, brassMesh);

  // Plaque on the front face of the column, tilted to follow the taper.
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.012), matte(0x6e5322));
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.1425), new THREE.MeshBasicMaterial({ map: plaqueTexture() }));
  const plaqueY = 0.72;
  const taper = Math.atan2(0.05, 0.92);
  const frontZ = 0.25 - (plaqueY - 0.11) * (0.05 / 0.92) * Math.SQRT2 + 0.004;
  for (const m of [plaqueFrame, plaque]) {
    m.position.set(0, plaqueY, frontZ + (m === plaque ? 0.007 : 0));
    m.rotation.x = -taper;
    group.add(m);
  }

  // ---------------- Book ----------------
  const book = new THREE.Group();
  book.position.set(0, topY, 0);
  book.rotation.x = TILT;
  group.add(book);

  const pageW = 0.6; // half-width of the open spread
  const pageD = 0.7;
  const arch = 0.045;
  const coverT = 0.022;
  const blockT = 0.05;

  // Leather cover boards, slightly splayed, with a rounded spine.
  const leatherParts: THREE.BufferGeometry[] = [];
  const splay = 0.045;
  for (const side of [-1, 1] as const) {
    const w = pageW + 0.05;
    const geo = new THREE.BoxGeometry(w, coverT, pageD + 0.07);
    const m = new THREE.Matrix4()
      .makeTranslation(side * (w / 2 - 0.01), 0.045, 0)
      .multiply(new THREE.Matrix4().makeRotationZ(-side * splay));
    const gg = geo.toNonIndexed();
    gg.applyMatrix4(m);
    leatherParts.push(gg);
  }
  const spine = new THREE.CylinderGeometry(0.035, 0.035, pageD + 0.07, 12, 1, false, 0, Math.PI);
  spine.rotateZ(-Math.PI / 2);
  spine.rotateX(Math.PI / 2);
  leatherParts.push(place(spine, 0, 0.03, 0));
  const leather = new THREE.Mesh(merged(leatherParts), matte(LEATHER));
  book.add(leather);

  // Cover underside shadow line (dark leather) just below the boards.
  const under = new THREE.Mesh(place(new THREE.BoxGeometry(1.26, 0.012, pageD + 0.05), 0, 0.028, 0), matte(LEATHER_DARK));
  book.add(under);

  // Page block edges (stacked cream pages), left and right.
  const blockGeo = merged([pageBlock(-1, pageW, pageD, arch, blockT), pageBlock(1, pageW, pageD, arch, blockT)]);
  blockGeo.translate(0, 0.045 + coverT + blockT, 0);
  const block = new THREE.Mesh(blockGeo, matte(PAGE_EDGE));
  book.add(block);

  // Arched open pages with the painted spread.
  const pagesGeo = merged([
    archedPage(-1, pageW - 0.005, pageD - 0.004, arch, 0.5, 0.0),
    archedPage(1, pageW - 0.005, pageD - 0.004, arch, 0.5, 1.0),
  ]);
  pagesGeo.translate(0, 0.045 + coverT + blockT + 0.001, 0);
  const pages = new THREE.Mesh(
    pagesGeo,
    new THREE.MeshBasicMaterial({ map: spreadTexture(), side: THREE.DoubleSide }),
  );
  book.add(pages);

  // Burnt-orange silk ribbon bookmark, bound into the head of the spine.
  // It starts tucked inside the top (head) end of the spine, comes up out of the
  // headband just behind the page block, folds over the top edge of the pages at
  // the spine, then lies straight down the spine crease / inner gutter to the
  // bottom edge. There it folds over the fore-edge of the page block, crosses the
  // front leather margin and drapes a short notched tail onto the lectern's front
  // lip. (The old ribbon began mid-page at z -0.12 and ran diagonally across the
  // right page, so it read as a loose strip lying on the book.)
  const pageBase = 0.045 + coverT + blockT + 0.001;
  const crest = pageBase + arch; // page surface height along the spine (x = 0)
  const rib = 0.0016; // sit just proud of the paper: no clipping, no floating
  const pageBack = -pageD / 2; // -0.35
  const pageFront = pageD / 2; // 0.35
  const ribbonPts = [
    new THREE.Vector3(0, crest - 0.03, pageBack + 0.0015), // end hidden down inside the head of the gutter
    new THREE.Vector3(0, crest - 0.006, pageBack + 0.0015),
    new THREE.Vector3(0, crest + rib, pageBack + 0.004), // emerges at the top edge of the spine crease
    new THREE.Vector3(0, crest + rib, -0.15),
    new THREE.Vector3(0, crest + rib, 0.1),
    new THREE.Vector3(0, crest + rib, pageFront - 0.012),
    new THREE.Vector3(0, crest + rib + 0.001, pageFront + 0.003), // over the bottom edge
    new THREE.Vector3(0, 0.12, pageFront + 0.0065), // down the fore-edge of the page block
    new THREE.Vector3(0, 0.0745, pageFront + 0.008),
    new THREE.Vector3(0, 0.0735, 0.372), // across the front leather margin
    new THREE.Vector3(0, 0.0733, 0.386), // resting on the lectern front lip
    new THREE.Vector3(0, 0.0731, 0.394), // notched tail ends on the lip
  ];
  const ribbon = new THREE.Mesh(
    ribbonStrip(new THREE.CatmullRomCurve3(ribbonPts, false, "centripetal"), 160, 0.03, new THREE.Vector3(0, 1, 0), 0.012),
    new THREE.MeshBasicMaterial({ color: RIBBON, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  );
  book.add(ribbon);

  // ---------------- Hit box ----------------
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 1.75, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.set(0, 0.875, 0.02);
  hitMesh.userData.exhibit = "collegeBook";
  hitMesh.userData.label = "Women's College Goalkeepers";
  hitMesh.userData.prompt = "Open the book";
  group.add(hitMesh);

  return { group, hitMesh, footprint: { halfWidth: 0.45, halfDepth: 0.36 } };
}

