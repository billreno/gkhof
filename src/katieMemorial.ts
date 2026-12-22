import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeModal, type Modal } from "./modal";
import type { LandscapingAudit } from "./exteriorLandscaping";

/**
 * Katie Meyer memorial beside one of the exterior bench pockets: a pink flowering
 * ornamental tree (magnolia / Eastern redbud) in a circular warm-sandstone curb of
 * dark bark mulch, set on the open lawn beside the bench, and a flush brushed-brass
 * engraved nameplate on the walkway-facing face of the bench's backrest. Clicking the
 * nameplate opens a short museum tribute card.
 *
 * Built in the outdoor local frame and added to the exterior-landscaping group, so it
 * inherits that group's placement.
 */

const LAWN_Y = -0.02;
const BENCH_BASE_Y = LAWN_Y + 0.048;
const CURB_R = 1.05;
const CURB_H = 0.16;
/** Along-bench offset of the tree from the bench centre (bench pad half-length 1.35, backing bed half-length 1.8). */
const TREE_ALONG = 3.4;
/** Offset of the tree toward the walkway side of the bench centre line (negative = behind the bench). */
const TREE_FRONT_OFF = -0.1;

const SANDSTONE = 0xd3c4a7;
const SANDSTONE_SIDE = 0xb9a987;
const MULCH = 0x4a382a;
const BARK = 0x5a4334;
const BARK_DARK = 0x4a372a;
const BLOSSOM = [0xe9a9b8, 0xf0bcc6, 0xdc93a6, 0xf6cfd4, 0xe39fb0, 0xf3c3cc];
const PETAL = [0xf1bcc7, 0xf7d3d8, 0xe6a3b3];
/** Billy (t699u): the second (opposite-flank) tree keeps the same pink family but leans a touch
 * warmer blush / softer rose, so the pair reads as siblings rather than copies. */
const BLOSSOM_B = [0xf0b3b4, 0xf5c4bf, 0xe29aa4, 0xf8d6cf, 0xeba6ab, 0xf6cbc4];
const PETAL_B = [0xf4c2bf, 0xf9d9d2, 0xeaa8ac];

export type KatieTreeAudit = {
  side: 1 | -1;
  x: number;
  z: number;
  curbR: number;
  /** Lowest / highest vertex y of the tree + curb mesh. */
  baseY: number;
  topY: number;
  canopyR: number;
  heightScale: number;
  lean: number;
  yaw: number;
  primary: number;
  seed: number;
  vertices: number;
};

export type KatieMemorialAudit = {
  benchIndex: number;
  bench: { x: number; z: number; yaw: number };
  tree: { x: number; z: number; curbR: number };
  /** Both flanking pink trees (index 0 = original +along tree, index 1 = opposite -along tree). */
  trees: KatieTreeAudit[];
  plaque: { x: number; y: number; z: number; facing: { x: number; z: number } };
  canopyR: number;
  canopyTop: number;
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Painter {
  list: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, shadeMul = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (m) g.applyMatrix4(m);
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const c = new THREE.Color(color);
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const up = n.getY(i);
      const s = (0.78 + 0.26 * Math.max(0, Math.min(1, up * 0.5 + 0.5)) + 0.04 * n.getX(i)) * shadeMul;
      cols[i * 3] = c.r * s;
      cols[i * 3 + 1] = c.g * s;
      cols[i * 3 + 2] = c.b * s;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    this.list.push(g);
  }
  mesh(name: string) {
    const merged = mergeGeometries(this.list, false)!;
    const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.name = name;
    return mesh;
  }
}

const M4 = () => new THREE.Matrix4();
function trs(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) {
  return M4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
/** Matrix placing a unit cylinder (height 1 along +y, centred) between two points. */
function between(a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return { q, mid, len };
}

function limb(p: Painter, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, color: number) {
  const { q, mid, len } = between(a, b);
  // CylinderGeometry(radiusTop, radiusBottom): top is the b end
  const g = new THREE.CylinderGeometry(r1, r0, 1, 7, 1);
  const m = M4().compose(mid, q, new THREE.Vector3(1, len, 1));
  p.add(g, color, m);
}

function blossomCluster(p: Painter, blob: THREE.BufferGeometry, rnd: () => number, c: THREE.Vector3, r: number, palette: number[] = BLOSSOM) {
  const n = 5 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283;
    const e = (rnd() - 0.35) * 1.2;
    const d = r * (0.35 + rnd() * 0.55);
    const rr = r * (0.42 + rnd() * 0.32);
    const pos = new THREE.Vector3(c.x + Math.cos(a) * d, c.y + Math.sin(e) * d * 0.8, c.z + Math.sin(a) * d);
    const col = palette[Math.floor(rnd() * palette.length)];
    p.add(blob, col, trs(pos.x, pos.y, pos.z, rnd() * 3, rnd() * 3, rnd() * 3, rr * (0.9 + rnd() * 0.3), rr * (0.62 + rnd() * 0.2), rr * (0.9 + rnd() * 0.3)));
  }
}

function plaqueTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 560;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  // brushed brass: warm base with fine horizontal brush streaks
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#c9a765");
  base.addColorStop(0.5, "#d8b877");
  base.addColorStop(1, "#b8954f");
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  const rnd = mulberry32(19);
  for (let i = 0; i < 900; i++) {
    const y = rnd() * H;
    g.strokeStyle = rnd() < 0.5 ? "rgba(255,240,200,0.10)" : "rgba(90,64,24,0.08)";
    g.lineWidth = 1 + rnd() * 1.5;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y + (rnd() - 0.5) * 3);
    g.stroke();
  }
  // engraved rim line
  g.strokeStyle = "rgba(70,50,18,0.55)";
  g.lineWidth = 6;
  g.strokeRect(46, 40, W - 92, H - 80);
  g.strokeStyle = "rgba(255,240,205,0.35)";
  g.lineWidth = 3;
  g.strokeRect(52, 46, W - 104, H - 92);

  const engraved = (text: string, y: number, size: number, spacing: number) => {
    const font = (px: number) => `600 ${px}px Georgia, "Times New Roman", Times, serif`;
    g.textBaseline = "middle";
    g.textAlign = "left";
    const chars = [...text];
    const measure = (px: number, sp: number) => {
      g.font = font(px);
      return chars.reduce((s, ch) => s + g.measureText(ch).width, 0) + sp * (chars.length - 1);
    };
    // shrink to fit inside the engraved rim (with margin) whatever serif the browser supplies
    const maxW = W - 2 * 46 - 2 * 70;
    let px = size;
    let sp = spacing;
    if (measure(px, sp) > maxW) {
      const k = maxW / measure(px, sp);
      px = Math.floor(px * k);
      sp = spacing * k;
    }
    g.font = font(px);
    const widths = chars.map((ch) => g.measureText(ch).width);
    const total = widths.reduce((s, w) => s + w, 0) + sp * (chars.length - 1);
    let x = (W - total) / 2;
    chars.forEach((ch, i) => {
      // engraved: light lower lip, dark cut
      g.fillStyle = "rgba(255,238,196,0.55)";
      g.fillText(ch, x + 3, y + 4);
      g.fillStyle = "#3b2a14";
      g.fillText(ch, x, y);
      x += widths[i] + sp;
    });
  };
  // Billy (t698u): the bench plaque reads only "Katie Meyer" with "2000-2022" underneath,
  // the two lines balanced about the plate's vertical centre (canvas 2048 x 560, centre y = 280).
  engraved("Katie Meyer", 196, 168, 6);
  engraved("2000\u20132022", 382, 104, 10);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildKatieMemorial(audit: LandscapingAudit): { group: THREE.Group; hit: THREE.Mesh; audit: KatieMemorialAudit } {
  const group = new THREE.Group();
  group.name = "katie-meyer-memorial";
  // The east-side bench pocket (local x > 9) has clean open lawn immediately beside it on its +along side.
  let benchIndex = audit.benches.findIndex((b) => b.x > 9);
  if (benchIndex < 0) benchIndex = 0;
  const b = audit.benches[benchIndex];
  const front = { x: Math.sin(b.yaw), z: Math.cos(b.yaw) };
  const along = { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) };
  const rnd = mulberry32(1919);

  // ---------------- bench nameplate ----------------
  // Backrest: two walnut slats tilted rx = -0.12; their walkway-facing (+z local) faces.
  const tilt = -0.12;
  const nrm = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt)); // outward normal of the front faces
  const s0 = new THREE.Vector3(0, 0.66, -0.29).add(new THREE.Vector3(0, 0, 0.0175).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
  const s1 = new THREE.Vector3(0, 0.81, -0.315).add(new THREE.Vector3(0, 0, 0.0175).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
  // Billy (t711u): the plaque used to be centred between the two backrest slats (1.04 x 0.27 m),
  // spanning both pieces of wood and the gap. It is now a smaller plate centred on the upper
  // slat (s1) only: 0.285 x 0.074 m (same aspect; height ~67% of the 0.11 m slat), leaving
  // ~18 mm of wood above and below, and its back sits flush on the upper slat's front face.
  void s0;
  const plateT = 0.007;
  const plateW = 0.285;
  const plateH = 0.074;
  const plateLocal = s1.clone().add(nrm.clone().multiplyScalar(plateT / 2));
  const benchQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw);
  const toBench = (v: THREE.Vector3) => v.clone().applyQuaternion(benchQ).add(new THREE.Vector3(b.x, BENCH_BASE_Y, b.z));
  const platePos = toBench(plateLocal);
  const plateQ = benchQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));

  const plate = new THREE.Group();
  plate.name = "katie-meyer-bench-plaque";
  plate.position.copy(platePos);
  plate.quaternion.copy(plateQ);
  const side = new THREE.MeshBasicMaterial({ color: 0x9c7c40 });
  const brass = new THREE.MeshBasicMaterial({ color: 0xc8a45f });
  const face = new THREE.MeshBasicMaterial({ map: plaqueTexture() });
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z
  const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, plateT), [side, side, brass, side, face, brass]);
  plateMesh.name = "katie-meyer-plaque-plate";
  plate.add(plateMesh);
  // subtle chamfered rim: a thin darker frame just behind the face edges
  const PIN_R = 0.004;
  const PIN_INSET = 0.011;
  const pinMat = new THREE.MeshBasicMaterial({ color: 0xe0c27a });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 10), pinMat);
    pin.rotation.x = Math.PI / 2;
    // corner pins scaled with the smaller plate (radius 8.5 -> 4 mm, inset 30 -> 11 mm)
    pin.scale.set(PIN_R / 0.0085, 1, PIN_R / 0.0085);
    pin.position.set(sx * (plateW / 2 - PIN_INSET), sy * (plateH / 2 - PIN_INSET), plateT / 2 + 0.0015);
    plate.add(pin);
  }
  group.add(plate);

  // comfortable click target around the plaque (invisible)
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.5, 0.36),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hit.name = "katie-meyer-plaque-hit";
  hit.position.copy(platePos).add(nrm.clone().applyQuaternion(benchQ).multiplyScalar(0.08));
  hit.quaternion.copy(plateQ);
  hit.userData.exhibit = "katieMeyer";
  group.add(hit);

  // ---------------- circular sandstone tree curbs + flowering trees ----------------
  // Billy (t699u): two pink flowering trees flank the bench, one on either side along the
  // bench's local left/right axis, placed symmetrically (+/-TREE_ALONG). They are a matching
  // pair but subtly non-identical: the opposite tree is ~12% shorter, leans the other way,
  // is turned differently, has 4 primary limbs instead of 5 with different fork angles and
  // canopy lobe sizes, and uses a slightly warmer blush/rose blossom palette.
  type TreeVariant = {
    side: 1 | -1;
    seed: number;
    heightScale: number;
    leanX: number;
    leanZ: number;
    yaw: number;
    primary: number;
    yaw0: number;
    forkJitter: number;
    twigSpread: number;
    lobeScale: number;
    blossoms: number[];
    petals: number[];
    name: string;
  };
  const variants: TreeVariant[] = [
    {
      side: 1, seed: 1919, heightScale: 1, leanX: 0, leanZ: 0, yaw: 0, primary: 5, yaw0: 0.6,
      forkJitter: 0.5, twigSpread: 0.5, lobeScale: 1, blossoms: BLOSSOM, petals: PETAL,
      name: "katie-meyer-flowering-tree",
    },
    {
      side: -1, seed: 2022, heightScale: 0.82, leanX: -0.07, leanZ: 0.05, yaw: 2.35, primary: 4, yaw0: 1.45,
      forkJitter: 0.7, twigSpread: 0.65, lobeScale: 1.0, blossoms: BLOSSOM_B, petals: PETAL_B,
      name: "katie-meyer-flowering-tree-opposite",
    },
  ];
  const stone = new Painter();
  const y0 = LAWN_Y;
  const treesAudit: KatieTreeAudit[] = [];
  for (const v of variants) {
    const tx = b.x + along.x * TREE_ALONG * v.side + front.x * TREE_FRONT_OFF;
    const tz = b.z + along.z * TREE_ALONG * v.side + front.z * TREE_FRONT_OFF;
    stone.add(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), SANDSTONE_SIDE, trs(tx, y0 + CURB_H / 2, tz, 0, 0, 0, CURB_R, CURB_H, CURB_R));
    const ring = new THREE.RingGeometry(0.8, 1, 48);
    ring.rotateX(-Math.PI / 2);
    stone.add(ring, SANDSTONE, trs(tx, y0 + CURB_H + 0.002, tz, 0, 0, 0, CURB_R, 1, CURB_R));
    stone.add(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), SANDSTONE_SIDE, trs(tx, y0 + CURB_H / 2, tz, 0, 0, 0, CURB_R * 0.8, CURB_H, CURB_R * 0.8));
    const mulch = new THREE.CircleGeometry(1, 48);
    mulch.rotateX(-Math.PI / 2);
    stone.add(mulch, MULCH, trs(tx, y0 + CURB_H * 0.62, tz, 0, 0, 0, CURB_R * 0.81, 1, CURB_R * 0.81));

    const rnd = mulberry32(v.seed);
    const tree = new Painter();
    const mulchTop = y0 + CURB_H * 0.62;
    const blob = new THREE.IcosahedronGeometry(1, 1);
    const hs = v.heightScale;
    // trunk: slightly curved, tapering, with a root flare
    const trunkBase = new THREE.Vector3(tx, mulchTop - 0.02, tz);
    const trunkMid = new THREE.Vector3(tx + 0.03 + v.leanX * 0.5, mulchTop + 0.75 * hs, tz - 0.02 + v.leanZ * 0.5);
    const trunkTop = new THREE.Vector3(tx - 0.02 + v.leanX, mulchTop + 1.5 * hs, tz + 0.03 + v.leanZ);
    limb(tree, trunkBase, trunkMid, 0.15, 0.115, BARK);
    limb(tree, trunkMid, trunkTop, 0.115, 0.085, BARK);
    tree.add(new THREE.CylinderGeometry(0.15, 0.24, 0.16, 9), BARK_DARK, trs(tx, mulchTop + 0.06, tz, 0, 0, 0, 1, 1, 1));

    const tips: { p: THREE.Vector3; r: number }[] = [];
    const primary = v.primary;
    const yaw0 = v.yaw0;
    for (let i = 0; i < primary; i++) {
      const a = yaw0 + (i / primary) * 6.283 + (rnd() - 0.5) * v.forkJitter;
      const start = trunkMid.clone().lerp(trunkTop, 0.35 + rnd() * 0.6);
      const reach = (0.75 + rnd() * 0.45) * (0.6 + 0.4 * hs);
      const rise = (0.85 + rnd() * 0.45) * hs;
      const elbow = new THREE.Vector3(start.x + Math.sin(a) * reach * 0.5, start.y + rise * 0.55, start.z + Math.cos(a) * reach * 0.5);
      const tip = new THREE.Vector3(start.x + Math.sin(a) * reach, start.y + rise, start.z + Math.cos(a) * reach);
      limb(tree, start, elbow, 0.07, 0.048, BARK);
      limb(tree, elbow, tip, 0.048, 0.026, BARK_DARK);
      tips.push({ p: tip, r: 0.42 * v.lobeScale });
      // secondary twigs
      for (let k = 0; k < 2; k++) {
        const a2 = a + (k === 0 ? -1 : 1) * (v.twigSpread + rnd() * 0.5);
        const t2 = new THREE.Vector3(elbow.x + Math.sin(a2) * 0.5, elbow.y + (0.35 + rnd() * 0.25) * hs, elbow.z + Math.cos(a2) * 0.5);
        limb(tree, elbow.clone().lerp(tip, rnd() * 0.3), t2, 0.03, 0.014, BARK_DARK);
        tips.push({ p: t2, r: 0.34 * v.lobeScale });
      }
    }
    // leader
    const leader = new THREE.Vector3(trunkTop.x + 0.05 + v.leanX * 0.5, trunkTop.y + 1.05 * hs, trunkTop.z - 0.04 + v.leanZ * 0.5);
    limb(tree, trunkTop, leader, 0.085, 0.03, BARK);
    tips.push({ p: leader, r: 0.46 * v.lobeScale });
    tips.push({ p: trunkTop.clone().lerp(leader, 0.5), r: 0.44 * v.lobeScale });

    let canopyR = 0;
    let canopyTop = 0;
    for (const t of tips) {
      blossomCluster(tree, blob, rnd, t.p, t.r, v.blossoms);
      canopyR = Math.max(canopyR, Math.hypot(t.p.x - tx, t.p.z - tz) + t.r * 1.25);
      canopyTop = Math.max(canopyTop, t.p.y + t.r);
    }

    // fallen petals on the mulch
    const petal = new THREE.CircleGeometry(1, 7);
    petal.rotateX(-Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const a = rnd() * 6.283;
      const d = 0.2 + rnd() * (CURB_R * 0.72);
      const s = 0.035 + rnd() * 0.025;
      tree.add(petal, v.petals[i % v.petals.length], trs(tx + Math.cos(a) * d, mulchTop + 0.004, tz + Math.sin(a) * d, 0, rnd() * 6.28, 0, s * 1.5, 1, s));
    }
    const mesh = tree.mesh(v.name);
    if (v.yaw !== 0) {
      // turn the whole crown about the trunk axis so the two crowns face differently
      const m = M4().makeTranslation(tx, 0, tz).multiply(M4().makeRotationY(v.yaw)).multiply(M4().makeTranslation(-tx, 0, -tz));
      mesh.geometry.applyMatrix4(m);
    }
    group.add(mesh);
    mesh.geometry.computeBoundingBox();
    {
      // actual canopy radius from the blossom vertices (above the curb)
      const pos = mesh.geometry.getAttribute("position");
      let cr = 0;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < y0 + CURB_H + 0.3) continue;
        cr = Math.max(cr, Math.hypot(pos.getX(i) - tx, pos.getZ(i) - tz));
      }
      canopyR = cr;
      canopyTop = mesh.geometry.boundingBox!.max.y;
    }
    const bb = mesh.geometry.boundingBox!;
    treesAudit.push({
      side: v.side, x: tx, z: tz, curbR: CURB_R, baseY: bb.min.y, topY: bb.max.y, canopyR, heightScale: hs,
      lean: Math.hypot(v.leanX, v.leanZ), yaw: v.yaw, primary: v.primary, seed: v.seed,
      vertices: mesh.geometry.getAttribute("position").count,
    });
  }
  const curbMesh = stone.mesh("katie-meyer-tree-curb");
  group.add(curbMesh);
  curbMesh.geometry.computeBoundingBox();
  // curb bottoms are the lowest geometry; report the true grounded base per tree
  for (const t of treesAudit) t.baseY = Math.min(t.baseY, curbMesh.geometry.boundingBox!.min.y);
  const tx = treesAudit[0].x;
  const tz = treesAudit[0].z;
  const canopyR = treesAudit[0].canopyR;
  const canopyTop = treesAudit[0].topY;
  void tx; void tz;

  const facing = nrm.clone().applyQuaternion(benchQ);
  const auditOut: KatieMemorialAudit = {
    benchIndex,
    bench: { x: b.x, z: b.z, yaw: b.yaw },
    tree: { x: tx, z: tz, curbR: CURB_R },
    trees: treesAudit,
    plaque: { x: platePos.x, y: platePos.y, z: platePos.z, facing: { x: facing.x, z: facing.z } },
    canopyR,
    canopyTop,
  };
  group.userData.audit = auditOut;
  return { group, hit, audit: auditOut };
}

// ---------------------------------------------------------------- tribute card
let modal: Modal | null = null;

export function mountKatieMeyerTribute(parent: HTMLElement): void {
  modal = makeModal(parent, "katie-meyer", "Katie Meyer", "2000\u20132022 \u00b7 Stanford Cardinal #19 goalkeeper and captain", "katie-meyer-overlay");
  modal.body.innerHTML =
    '<section class="foundations-section katie-tribute">' +
    "<p>Katie Meyer was the Stanford Cardinal goalkeeper who led her team to the 2019 NCAA Division I Women\u2019s Soccer Championship. In the College Cup final against North Carolina, after a scoreless match, she saved two penalty kicks in the shootout \u2014 Taylor Otto\u2019s opening kick and Tori Hansen\u2019s sixth-round kick \u2014 to clinch the title, and was named the match\u2019s most valuable player.</p>" +
    "<p>She captained Stanford for the following two seasons. In September 2026, Stanford retired her No. 19 in honor of her impact on Stanford women\u2019s soccer.</p>" +
    "<p>Katie is remembered for her joy, her leadership and the uplifting influence she had on those around her. After her passing in 2022, her family founded <em>Katie\u2019s Save</em>, which works for systemic changes at colleges and universities to promote mental health, protect students and prevent suicide.</p>" +
    "</section>" +
    '<p class="katie-tribute-note">This bench and the flowering tree beside it are dedicated to her memory.</p>';
}

export function openKatieMeyerTribute(): void {
  modal?.open();
}
