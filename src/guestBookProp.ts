/**
 * 3D Guest Book prop for the reception desk: an open cream-and-espresso leather
 * guest book lying on the visitor's right-hand corner of the counter, a slender
 * brass pen beside it, and a small brass tabletop sign reading
 * "SIGN THE GUEST BOOK". Self-contained (own geometries/materials/canvas
 * textures); the hall only has to build it, add `group` to the scene and push
 * `hitMesh` onto its pickables list.
 *
 * Coordinate convention (matches placeDesk / host3d in hall.ts):
 *   - deskCenter: world centre of the front reception desk (placeDesk root:
 *     host point + 0.78 m toward the visitor). Only x/z are used.
 *   - deskForwardYaw: the desk's rotation.y, i.e. local +z points toward the visitor.
 *   - deskTopY: top surface of the counter, default 1.013.
 *
 * Desk facts used (hall.ts placeDesk): top 2.01 m wide x 0.72 m deep
 * (x ±1.005, z ±0.36 in desk space); papers stack at (-0.12, -0.1), loose page
 * pivot at (0.36, -0.1) extending to about x 0.63 / z 0.09. The prop occupies
 * roughly x 0.27..1.0, z 0.06..0.36, so it clears the papers.
 *
 * 7 meshes total (6 visible + 1 invisible hit box).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const DESK_TOP_Y = 1.013;

const ESPRESSO = 0x3b2418;
const CREAM_EDGE = 0xeadfc8;
const BRASS = 0x7a5a1e;
const BRASS_DARK = 0x8c6a2a;
const INK = "#3a2418";

function matte(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color });
}

/** Paints the two open pages: header, ruled signature lines, a slim centre gutter. */
function paintPages(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 704;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f7f0e1";
  g.fillRect(0, 0, c.width, c.height);
  // Warm vignette toward the outer edges.
  const vg = g.createLinearGradient(0, 0, c.width, 0);
  vg.addColorStop(0, "rgba(150,110,60,0.16)");
  vg.addColorStop(0.08, "rgba(150,110,60,0)");
  vg.addColorStop(0.92, "rgba(150,110,60,0)");
  vg.addColorStop(1, "rgba(150,110,60,0.16)");
  g.fillStyle = vg;
  g.fillRect(0, 0, c.width, c.height);
  // Gutter shadow.
  const gg = g.createLinearGradient(c.width / 2 - 60, 0, c.width / 2 + 60, 0);
  gg.addColorStop(0, "rgba(60,36,24,0)");
  gg.addColorStop(0.5, "rgba(60,36,24,0.32)");
  gg.addColorStop(1, "rgba(60,36,24,0)");
  g.fillStyle = gg;
  g.fillRect(c.width / 2 - 60, 0, 120, c.height);

  const page = (cx: number, right: boolean) => {
    g.fillStyle = INK;
    g.textAlign = "center";
    g.font = "600 58px 'Barlow Condensed', Teko, sans-serif";
    g.fillText(right ? "VISITORS" : "GUEST BOOK", cx, 112);
    g.strokeStyle = "#c8602f";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 120, 132);
    g.lineTo(cx + 120, 132);
    g.stroke();
    // Column labels.
    g.textAlign = "left";
    g.fillStyle = "rgba(58,36,24,0.55)";
    g.font = "500 24px 'Barlow Condensed', Teko, sans-serif";
    g.fillText("NAME", cx - 200, 180);
    g.fillText("MESSAGE", cx - 10, 180);
    for (let i = 0; i < 7; i++) {
      const y = 236 + i * 62;
      g.strokeStyle = "rgba(120,92,60,0.55)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - 205, y);
      g.lineTo(cx + 205, y);
      g.stroke();
      // Faint column divider tick.
      g.beginPath();
      g.moveTo(cx - 25, y - 26);
      g.lineTo(cx - 25, y);
      g.strokeStyle = "rgba(120,92,60,0.3)";
      g.stroke();
    }
  };
  page(256, false);
  page(768, true);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function paintSign(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, "#d9b45c");
  bg.addColorStop(1, "#b48a36");
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "#6e5018";
  g.lineWidth = 8;
  g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.fillStyle = "#2e1c10";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "600 62px 'Barlow Condensed', Teko, sans-serif";
  g.fillText("SIGN THE GUEST BOOK", c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1),
  );
  geo.applyMatrix4(m);
  return geo;
}

function cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, axis: "y" | "z" = "y", seg = 12): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (axis === "z") geo.rotateX(Math.PI / 2);
  geo.translate(x, y, z);
  return geo;
}

export function buildGuestBookProp(
  deskCenter: THREE.Vector3,
  deskForwardYaw: number,
  deskTopY: number = DESK_TOP_Y,
): { group: THREE.Group; hitMesh: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = "guestBookProp";
  group.position.set(deskCenter.x, 0, deskCenter.z);
  group.rotation.y = deskForwardYaw;

  const leather: THREE.BufferGeometry[] = [];
  const paper: THREE.BufferGeometry[] = [];
  const brass: THREE.BufferGeometry[] = [];

  // ---- Book: placed on the visitor's right front corner, turned slightly toward them.
  const book = new THREE.Group();
  // Visitor's left end of the counter, clear of the staff exit gap at the right end, and set in from
  // the shop-side cheek wall and the counter's back edge (>= 0.12 m from every counter edge).
  book.position.set(-0.37, deskTopY, 0.03);
  book.rotation.y = -0.1;
  group.add(book);

  const BW = 0.5; // open width
  const BD = 0.25; // depth
  // Leather cover, a touch larger than the page block.
  leather.push(box(BW + 0.03, 0.008, BD + 0.026, 0, 0.004, 0));
  // Raised spine ridge along the centre.
  leather.push(cyl(0.006, 0.006, BD + 0.026, 0, 0.008, 0, "z", 10));
  // Page block (cream edges) and the slightly domed look from two stacked leaves.
  paper.push(box(BW, 0.018, BD, 0, 0.008 + 0.009, 0));
  // Gently lifted inner edges near the spine: two thin leaves tilted up toward the middle.
  for (const s of [-1, 1]) {
    paper.push(box(BW / 2 - 0.01, 0.003, BD - 0.006, s * (BW / 4 + 0.004), 0.0275, 0, 0, 0, -s * 0.035));
  }

  const leatherMesh = new THREE.Mesh(mergeGeometries(leather, false)!, matte(ESPRESSO));
  const paperMesh = new THREE.Mesh(mergeGeometries(paper, false)!, matte(CREAM_EDGE));
  book.add(leatherMesh, paperMesh);

  // Printed pages (top surface), following the slight leaf tilt as one flat plane
  // just above them.
  const pagesTex = paintPages();
  const pages = new THREE.Mesh(
    new THREE.PlaneGeometry(BW - 0.012, BD - 0.012),
    new THREE.MeshBasicMaterial({ map: pagesTex }),
  );
  pages.rotation.x = -Math.PI / 2;
  pages.position.y = 0.0315;
  book.add(pages);

  // ---- Brass pen, lying in front of the book, parallel to its bottom edge.
  const penParts: THREE.BufferGeometry[] = [];
  penParts.push(cyl(0.0065, 0.0065, 0.13, 0, 0, 0, "z", 10)); // barrel
  penParts.push(cyl(0.0065, 0.001, 0.024, 0, 0, 0.077, "z", 10)); // tip
  penParts.push(cyl(0.007, 0.007, 0.009, 0, 0, -0.067, "z", 10)); // end cap band
  const pen = new THREE.Mesh(mergeGeometries(penParts, false)!, matte(BRASS));
  pen.position.set(-0.37, deskTopY + 0.0068, 0.215);
  pen.rotation.y = Math.PI / 2 - 0.1;
  group.add(pen);

  // ---- Brass tabletop sign, left of the book on the visitor edge, facing the visitor.
  const sign = new THREE.Group();
  sign.position.set(-0.37, deskTopY, -0.185);
  sign.rotation.y = 0.1;
  group.add(sign);
  brass.push(box(0.19, 0.008, 0.05, 0, 0.004, 0)); // base
  brass.push(box(0.006, 0.03, 0.006, -0.07, 0.02, -0.004)); // supports
  brass.push(box(0.006, 0.03, 0.006, 0.07, 0.02, -0.004));
  // Plate backing (dark brass), tilted with the plate.
  brass.push(box(0.186, 0.062, 0.004, 0, 0.04, 0.0015, -0.18));
  const signFrame = new THREE.Mesh(mergeGeometries(brass, false)!, matte(BRASS_DARK));
  sign.add(signFrame);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.056),
    new THREE.MeshBasicMaterial({ map: paintSign() }),
  );
  plate.position.set(0, 0.04, 0.004);
  plate.rotation.x = -0.18;
  sign.add(plate);

  // ---- Invisible, generous click target covering book, pen and sign.
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.16, 0.52),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.set(-0.37, deskTopY + 0.07, 0.01);
  hitMesh.userData.guestBook = true;
  hitMesh.name = "guestBookHit";
  group.add(hitMesh);

  return { group, hitMesh };
}
