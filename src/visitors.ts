// Stylized 3D museum visitors who walk the hall, pause to admire exhibits,
// and walk on. Matte materials, smooth rounded shapes, articulated limbs.
import * as THREE from "three";
import { gkWarsWoodMaterial } from "./woodFigure";

type Pt = { x: number; z: number };
type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;
type RingLike = { x: number; z: number };

export interface VisitorSpots {
  stars: { x: number; z: number; nx: number; nz: number };
  foundations: Pt;
  map: Pt;
  murals: Pt[];
}

export interface VisitorDeps {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  trackGeo: TrackGeo;
  trackMat: TrackMat;
  garbage: { maps: Set<THREE.Texture> };
  frameAt: (s: number) => { x: number; z: number; tx: number; tz: number; lx: number; lz: number; hL: number; hR: number; left: Pt; right: Pt };
  rotundaCenter: () => Pt;
  coveRings: RingLike[];
  spots: VisitorSpots;
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number; visitorKeepOut?: boolean }[];
  contactShadow: () => THREE.CanvasTexture;
}

// ---------------------------------------------------------------- look

const SKIN = [0xf1c9a3, 0xe0ac82, 0xc68a5e, 0xa06a45, 0x7a4d33, 0x5a3826];
const HAIRC = [0x2b211c, 0x3b2a20, 0x5a3a26, 0x7a4a2c, 0xa86a3a, 0xc9a46a, 0x9a918a, 0xd8d2c8, 0x1f1a18];
const OUTFIT = [0xc0674a, 0xd4a03c, 0x8f9c7a, 0x6f7442, 0x3e3028, 0xefe4cf, 0x3f5273, 0x5d6872, 0xc98f8a, 0x7a3040, 0xb5654a, 0x4f6a62];
const BOTTOM = [0x3f5273, 0x3b342e, 0x6b5a45, 0x4a4f55, 0x7a6a52, 0x2f3a4a, 0x5a4a3a];
const SHOE = [0xf0e6d2, 0x3a2c22, 0x5a3d2a, 0x2a2420, 0xd8c7a8];

type Hair = "short" | "bob" | "bun" | "afro" | "pony" | "cap" | "beanie" | "crop" | "curls";
type Top = "jacket" | "sweater" | "coat" | "cardigan" | "hoodie";
type Bottom = "trousers" | "skirt";
type Acc = "none" | "tote" | "backpack" | "booklet" | "glasses" | "scarf";

export interface Look {
  height: number;
  child: boolean;
  skin: number;
  hair: Hair;
  hairColor: number;
  top: Top;
  topColor: number;
  inner: number;
  bottom: Bottom;
  bottomColor: number;
  shoe: number;
  acc: Acc;
  accColor: number;
  build: number;
}

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- shared geometry

export class Geo {
  cache = new Map<string, THREE.BufferGeometry>();
  constructor(private track: TrackGeo) {}
  get(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.cache.get(key);
    if (!g) {
      g = this.track(make());
      this.cache.set(key, g);
    }
    return g;
  }
}

const sphere = (g: Geo) => g.get("sphere", () => new THREE.SphereGeometry(1, 20, 14));
const cap = (g: Geo, r: number, len: number) =>
  g.get("cap:" + r.toFixed(3) + ":" + len.toFixed(3), () => new THREE.CapsuleGeometry(r, len, 5, 14));

function limb(parent: THREE.Object3D, geo: Geo, mat: THREE.Material, r0: number, r1: number, len: number, up = 0): THREE.Mesh {
  // Clean tapered limb with rounded ends: a top dome rising `up` above the pivot
  // (tucked inside the torso / pelvis), a straight taper down to y = -len, and a
  // rounded bottom. Profile runs bottom -> top so the lathe faces outward.
  const key = "limb2:" + [r0, r1, len, up].map((v) => v.toFixed(3)).join(":");
  const g = geo.get(key, () => {
    const pts: THREE.Vector2[] = [];
    const N = 8;
    for (let i = N; i >= 0; i--) {
      const a = (i / N) * Math.PI * 0.5;
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r1), -len - Math.sin(a) * r1));
    }
    const M = 6;
    for (let i = 1; i <= M; i++) {
      const t = i / M;
      pts.push(new THREE.Vector2(r1 + (r0 - r1) * t, -len + (len + up) * t));
    }
    for (let i = 1; i <= N; i++) {
      const a = (i / N) * Math.PI * 0.5;
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r0), up + Math.sin(a) * r0));
    }
    return new THREE.LatheGeometry(pts, 16);
  });
  const m = new THREE.Mesh(g, mat);
  parent.add(m);
  return m;
}

function lathe(geo: Geo, key: string, pts: [number, number][], seg = 22): THREE.BufferGeometry {
  return geo.get(key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg));
}

// ---------------------------------------------------------------- figure

function guestWalnutMaterial(): THREE.MeshLambertMaterial {
  // Exact same carved-wood material as the players (same tone AND the same wood-grain map),
  // Billy t1070u: visitors should have the wooden look that the players have.
  return gkWarsWoodMaterial();
}

// Booklet carry pose: upper arm hangs slightly forward, elbow bent so the forearm
// angles up and across toward the centre of the chest.
export const BOOKLET_SHOULDER_X = -0.35;
export const BOOKLET_ELBOW_X = -1.25;
export const BOOKLET_ELBOW_Y = 0;
// Rolls the forearm inward so the hand and booklet sit in front of the chest.
export const BOOKLET_ELBOW_Z = 0.45;

export interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  hips: THREE.Group[];
  knees: THREE.Group[];
  shoulders: THREE.Group[];
  elbows: THREE.Group[];
  head: THREE.Group;
  torso: THREE.Group;
  shadow: THREE.Mesh;
  look: Look;
  legLen: number;
}

export function buildFigure(look: Look, geo: Geo, mat: (c: number) => THREE.Material, shadowMat: THREE.Material): Rig {
  const H = look.height;
  const child = look.child;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Vertical landmarks as fractions of height.
  const hipY = H * (child ? 0.47 : 0.505);
  const ankleY = H * 0.045;
  const legLen = hipY - ankleY;
  const thigh = legLen * 0.52;
  const shin = legLen - thigh;
  const shoulderY = H * (child ? 0.76 : 0.795);
  const torsoTop = shoulderY + H * 0.01;
  const neckTop = H * (child ? 0.8 : 0.835);
  const headR = H * (child ? 0.105 : 0.072);
  const headC = neckTop + headR * 0.92;
  const wide = 1.0; // every person shares the same wooden architectural build

  // Unified turned-walnut finish for head, neck, hands and bare legs, in the exact
  // 10%-darker Goalkeeper Wars player tone (Billy: guests were too light vs the players).
  // Same wood-grain finish as the Goalkeeper Wars players.
  const skinM: THREE.Material = guestWalnutMaterial();
  const topM = mat(look.topColor);
  const innerM = mat(look.inner);
  const botM = mat(look.bottomColor);
  const shoeM = mat(look.shoe);

  const torso = new THREE.Group();
  torso.position.y = hipY;
  body.add(torso);
  const th = torsoTop - hipY;

  // Hips / pelvis block, rounded.
  const hipW = H * 0.082 * wide;
  const pelvis = new THREE.Mesh(sphere(geo), botM);
  // Kept inside the torso hem / skirt waist so the pelvis never bulges out of the clothing.
  pelvis.scale.set(hipW * 0.86, H * 0.055, hipW * 0.6);
  pelvis.position.y = H * 0.005;
  torso.add(pelvis);

  // Torso: lathe, tapered at the waist, fuller at the chest, rounded shoulders.
  const waist = H * (look.top === "coat" ? 0.092 : look.top === "hoodie" ? 0.094 : 0.084) * wide;
  const chest = H * (look.top === "coat" ? 0.108 : look.top === "hoodie" ? 0.104 : 0.1) * wide;
  const hem = look.top === "coat" ? -H * 0.07 : look.top === "cardigan" ? -H * 0.03 : 0;
  const prof: [number, number][] = [
    [0.0, hem],
    [waist * 0.98, hem],
    [waist * 1.02, hem + H * 0.02],
    [waist, th * 0.3],
    [chest * 0.99, th * 0.62],
    [chest, th * 0.82],
    [chest * 0.93, th * 0.94],
    [chest * 0.62, th * 1.0],
    [H * 0.034, th * 1.025],
    [0, th * 1.03],
  ];
  const torsoMesh = new THREE.Mesh(lathe(geo, "torso:" + look.top + ":" + H.toFixed(2) + ":" + wide.toFixed(2), prof), topM);
  torsoMesh.scale.z = 0.7;
  torso.add(torsoMesh);

  // Inner shirt / collar at the neckline.
  const collar = new THREE.Mesh(sphere(geo), innerM);
  collar.scale.set(H * 0.036, H * 0.02, H * 0.03);
  collar.position.set(0, th * 0.975, H * 0.012);
  torso.add(collar);
  if (look.top === "jacket" || look.top === "cardigan" || look.top === "coat") {
    // Shirt front visible in a narrow V / strip.
    const strip = new THREE.Mesh(sphere(geo), innerM);
    strip.scale.set(H * 0.026, th * 0.3, H * 0.012);
    strip.position.set(0, th * 0.72, chest * 0.66);
    torso.add(strip);
    // Lapels / open front edges.
    for (const sx of [-1, 1]) {
      const lap = new THREE.Mesh(sphere(geo), topM);
      lap.scale.set(H * 0.018, th * 0.26, H * 0.01);
      lap.position.set(sx * H * 0.03, th * 0.74, chest * 0.68);
      lap.rotation.z = sx * 0.25;
      torso.add(lap);
    }
  }
  if (look.top === "hoodie") {
    const hood = new THREE.Mesh(sphere(geo), topM);
    hood.scale.set(H * 0.075, H * 0.05, H * 0.05);
    hood.position.set(0, th * 0.97, -H * 0.04);
    torso.add(hood);
    // No kangaroo-pocket disc: the flattened sphere still read as a round bulge on the belly.
  }

  // Neck and head.
  const neck = new THREE.Mesh(geo.get("neck", () => new THREE.CylinderGeometry(1, 1.08, 1, 12)), skinM);
  neck.scale.set(H * 0.026, neckTop - torsoTop + H * 0.02, H * 0.026);
  neck.position.y = (torsoTop + neckTop) / 2 - hipY - H * 0.005;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.y = headC - hipY;
  torso.add(head);
  const skull = new THREE.Mesh(sphere(geo), skinM);
  skull.scale.set(headR * 0.92, headR * 1.08, headR * 0.96);
  head.add(skull);

  // No hair: a smooth hairless turned-wood head. Caps and beanies stay as clothing.
  if (look.hair === "cap") {
    const c = new THREE.Mesh(geo.get("cap-dome", () => new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), mat(look.accColor));
    c.scale.set(headR * 1.02, headR * 0.78, headR * 1.05);
    c.position.set(0, headR * 0.42, -headR * 0.02);
    head.add(c);
    const brim = new THREE.Mesh(sphere(geo), mat(look.accColor));
    brim.scale.set(headR * 0.8, headR * 0.07, headR * 0.62);
    brim.position.set(0, headR * 0.46, headR * 0.95);
    head.add(brim);
  } else if (look.hair === "beanie") {
    const b = new THREE.Mesh(geo.get("beanie", () => new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)), mat(look.accColor));
    b.scale.set(headR * 1.02, headR * 1.02, headR * 1.04);
    b.position.set(0, headR * 0.12, -headR * 0.03);
    head.add(b);
    const band = new THREE.Mesh(geo.get("band", () => new THREE.CylinderGeometry(1, 1.02, 1, 22)), mat(look.accColor));
    band.scale.set(headR * 1.03, headR * 0.22, headR * 1.05);
    band.position.set(0, headR * 0.3, -headR * 0.03);
    head.add(band);
  }

  if (look.acc === "glasses") {
    const gm = mat(0x2a1e16);
    const ring = geo.get("gring", () => new THREE.TorusGeometry(1, 0.07, 6, 20));
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(ring, gm);
      r.scale.setScalar(headR * 0.3);
      r.position.set(sx * headR * 0.36, headR * 0.02, headR * 0.93);
      head.add(r);
      const arm = new THREE.Mesh(geo.get("garm", () => new THREE.BoxGeometry(1, 1, 1)), gm);
      arm.scale.set(headR * 0.035, headR * 0.035, headR * 0.9);
      arm.position.set(sx * headR * 0.78, headR * 0.04, headR * 0.45);
      head.add(arm);
    }
    const bridge = new THREE.Mesh(geo.get("garm", () => new THREE.BoxGeometry(1, 1, 1)), gm);
    bridge.scale.set(headR * 0.2, headR * 0.035, headR * 0.035);
    bridge.position.set(0, headR * 0.05, headR * 0.97);
    head.add(bridge);
  }
  if (look.acc === "scarf") {
    const sc = new THREE.Mesh(geo.get("scarf", () => new THREE.TorusGeometry(1, 0.32, 10, 22)), mat(look.accColor));
    sc.scale.set(H * 0.046, H * 0.046, H * 0.04);
    sc.rotation.x = Math.PI / 2;
    sc.position.y = th * 1.0;
    torso.add(sc);
    const tailS = new THREE.Mesh(sphere(geo), mat(look.accColor));
    tailS.scale.set(H * 0.022, H * 0.1, H * 0.012);
    tailS.position.set(H * 0.03, th * 0.76, chest * 0.7);
    torso.add(tailS);
  }

  // Arms: one smooth tapered sleeve per arm, pivoting at the shoulder. The sleeve's
  // rounded top rises above the pivot and sits inside the torso, so no shoulder seam
  // or ball ever shows while the arm swings. No elbow joint: the sleeve is one piece.
  const shoulders: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  const upperArm = H * 0.16;
  const foreArm = H * 0.145;
  const armR = H * 0.03 * wide;
  const armLen = upperArm + foreArm * 0.8;
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * chest * 0.56, shoulderY - hipY - H * 0.045, 0);
    torso.add(sh);
    const holdsBooklet = look.acc === "booklet" && sx === -1;
    const el = new THREE.Group();
    el.position.y = -upperArm;
    sh.add(el);
    // Hand: soft oval that overlaps the sleeve cuff.
    const hand = new THREE.Mesh(sphere(geo), skinM);
    hand.scale.set(armR * 0.8, armR * 1.3, armR * 0.62);
    hand.position.y = -(armLen - upperArm) - armR * 0.55;
    if (!holdsBooklet) {
      limb(sh, geo, topM, armR * 1.05, armR * 0.8, armLen + H * 0.025, armR * 0.5);
      sh.add(hand);
    } else {
      // Booklet arm: separate upper arm and forearm hinged at the elbow, so the forearm
      // can bend up and inward and hold the booklet in front of the chest. Previously the
      // sleeve was one straight piece swung forward from the shoulder, which (seen from
      // behind / three-quarter) read as a detached arm sticking straight out sideways.
      const foreLen = armLen - upperArm;
      limb(sh, geo, topM, armR * 1.05, armR * 0.9, upperArm, armR * 0.5);
      limb(el, geo, topM, armR * 0.92, armR * 0.78, foreLen + H * 0.02, armR * 0.85);
      el.add(hand);
    }
    sh.rotation.z = sx * 0.18;
    shoulders.push(sh);
    elbows.push(el);

    if (look.acc === "booklet" && sx === -1) {
      const bk = new THREE.Group();
      const cover = new THREE.Mesh(geo.get("book", () => new THREE.BoxGeometry(1, 1, 1)), mat(0xefe4cf));
      cover.scale.set(H * 0.11, H * 0.15, H * 0.008);
      bk.add(cover);
      const band = new THREE.Mesh(geo.get("book", () => new THREE.BoxGeometry(1, 1, 1)), mat(0xd2601c));
      band.scale.set(H * 0.11, H * 0.03, H * 0.009);
      band.position.y = H * 0.045;
      bk.add(band);
      // Hold the booklet just outside the palm: shifted along its own outward normal so the
      // whole hand (and the sleeve cuff) sits behind the back cover and nothing pokes
      // through the cream/orange front face.
      bk.position.set(0, -(armLen - upperArm) - armR * 0.2 - H * 0.0650, armR * 1.05 - H * 0.0259);
      // Stand the booklet upright, face outward, resting against the palm.
      bk.rotation.x = 1.95;
      el.add(bk);
      // Resting carry pose (animation keeps this pose every frame).
      sh.rotation.x = BOOKLET_SHOULDER_X;
      el.rotation.x = BOOKLET_ELBOW_X;
      el.rotation.y = BOOKLET_ELBOW_Y;
      el.rotation.z = BOOKLET_ELBOW_Z;
    }
  }

  // Legs: one continuous tapered trouser leg (or bare leg under a skirt) per side,
  // pivoting at the hip with its rounded top tucked up inside the pelvis / skirt.
  // The knee pivot stays (shoes and socks ride on it) but carries no joint mesh.
  const hips: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  const legR = H * 0.046 * wide;
  const skirt = look.bottom === "skirt";
  if (skirt) {
    const sk = new THREE.Mesh(
      lathe(geo, "skirt:" + H.toFixed(2), [
        [0, -H * 0.25],
        [H * 0.135 * wide, -H * 0.25],
        [H * 0.132 * wide, -H * 0.24],
        [H * 0.1 * wide, -H * 0.08],
        [hipW * 1.02, 0.0],
        [0, 0.0],
      ]),
      botM,
    );
    sk.scale.z = 0.78;
    torso.add(sk);
  }
  for (const sx of [-1, 1]) {
    const hp = new THREE.Group();
    hp.position.set(sx * hipW * 0.5, hipY - H * 0.01, 0);
    body.add(hp);
    const legMat = skirt ? skinM : botM;
    const lr = skirt ? legR * 0.82 : legR;
    limb(hp, geo, legMat, lr * 1.04, lr * 0.68, legLen - H * 0.012, H * 0.05);
    const kn = new THREE.Group();
    kn.position.y = -thigh;
    hp.add(kn);
    if (skirt) {
      // Socks: a touch wider than the bare leg and finely segmented, so the leg never
      // pokes through the sock wall in jagged slivers (it did with a 10-sided cylinder
      // whose radius nearly matched the leg). Bottom tucked down into the shoe.
      const sock = new THREE.Mesh(geo.get("sock", () => new THREE.CylinderGeometry(1, 1, 1, 28)), mat(0xefe4cf));
      sock.scale.set(lr * 0.9, shin * 0.3 + H * 0.02, lr * 0.9);
      sock.position.y = -thigh - shin + shin * 0.15 + H * 0.02 - H * 0.01;
      hp.add(sock);
    }
    const shoe = new THREE.Mesh(sphere(geo), shoeM);
    shoe.scale.set(lr * 0.98, H * 0.026, H * 0.064);
    shoe.position.set(0, -legLen + H * 0.004, H * 0.02);
    hp.add(shoe);
    hips.push(hp);
    knees.push(kn);
  }

  // Accessories on the body.
  if (look.acc === "backpack") {
    const bp = new THREE.Mesh(sphere(geo), mat(look.accColor));
    bp.scale.set(H * 0.075, H * 0.1, H * 0.045);
    bp.position.set(0, th * 0.55, -chest * 0.72 - H * 0.03);
    torso.add(bp);
    const flap = new THREE.Mesh(sphere(geo), mat(look.accColor));
    flap.scale.set(H * 0.07, H * 0.04, H * 0.02);
    flap.position.set(0, th * 0.7, -chest * 0.72 - H * 0.055);
    torso.add(flap);
    for (const sx of [-1, 1]) {
      const strap = new THREE.Mesh(sphere(geo), mat(look.accColor));
      strap.scale.set(H * 0.012, th * 0.3, H * 0.01);
      strap.position.set(sx * chest * 0.45, th * 0.62, chest * 0.66);
      torso.add(strap);
    }
  }
  if (look.acc === "tote") {
    const bagM = mat(look.accColor);
    // Flat strap from the right shoulder, across the chest and the back, down to the bag on the left hip.
    const strapGeo = geo.get("totestrap", () => new THREE.BoxGeometry(1, 1, 1));
    const top = new THREE.Vector3(chest * 0.72, th * 0.97, 0);
    const low = new THREE.Vector3(-(chest * 0.95 + H * 0.02), th * 0.2, 0);
    for (const sz of [1, -1]) {
      const a = new THREE.Vector3(top.x, top.y, sz * chest * 0.25);
      const b = new THREE.Vector3(low.x, low.y, sz * chest * 0.55);
      const dir = b.clone().sub(a);
      const strap = new THREE.Mesh(strapGeo, bagM);
      strap.scale.set(H * 0.022, dir.length(), H * 0.006);
      strap.position.copy(a).add(b).multiplyScalar(0.5);
      strap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      torso.add(strap);
    }
    const over = new THREE.Mesh(strapGeo, bagM);
    over.scale.set(H * 0.024, chest * 0.55, H * 0.007);
    over.position.set(top.x, top.y + H * 0.004, 0);
    over.rotation.z = Math.PI / 2;
    torso.add(over);
    const bag = new THREE.Mesh(sphere(geo), bagM);
    bag.scale.set(H * 0.022, H * 0.1, H * 0.085);
    bag.position.set(-(chest * 0.95 + H * 0.03), th * 0.1, 0);
    torso.add(bag);
  }

  const shadow = new THREE.Mesh(geo.get("shadow", () => new THREE.PlaneGeometry(1, 1)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  // Billy (t723u): above the raised outdoor stone paving (y 0.024) so contact shadows never
  // sit coplanar with the pavers and z-fight / flicker while walking outside.
  shadow.position.y = 0.03;
  shadow.scale.set(H * 0.42, H * 0.3, 1);
  root.add(shadow);

  root.traverse((o) => {
    o.raycast = () => {};
  });
  return { root, body, hips, knees, shoulders, elbows, head, torso, shadow, look, legLen };
}

// ---------------------------------------------------------------- routes

type Node = { x: number; z: number; look?: Pt; dwell?: number };

interface Agent {
  rig: Rig;
  nodes: Node[];
  seg: number; // travelling from seg to seg+1
  t: number; // 0..1 along segment
  dir: 1 | -1;
  state: "walk" | "pause" | "turn";
  timer: number;
  pauseLen: number;
  speed: number;
  phase: number;
  yaw: number;
  walkAmt: number;
  x: number;
  z: number;
  partner: Agent | null;
  side: number; // lateral offset for the follower of a pair
  dx: number; // displayed position (eased toward the desired position so nothing snaps)
  dz: number;
  shown: boolean;
  idle: number;
  lookTarget: Pt | null;
  pauseIndex: Set<number>;
}

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function placeVisitors(d: VisitorDeps): { update: (t: number, dt: number) => void; positions: () => number[][]; count: number } {
  const geo = new Geo(d.trackGeo);
  const mats = new Map<number, THREE.Material>();
  const mat = (c: number) => {
    let m = mats.get(c);
    if (!m) {
      m = d.trackMat(new THREE.MeshLambertMaterial({ color: c }));
      mats.set(c, m);
    }
    return m;
  };
  const shadowTex = d.contactShadow();
  d.garbage.maps.add(shadowTex);
  const shadowMat = d.trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  // Soft warm fill so the matte figures read as rounded forms. Lambert-only: the
  // hall's basic materials ignore lights, and the bronze keeps its own look.
  const hemi = new THREE.HemisphereLight(0xfff4e2, 0x9c8462, 1.35);
  const key = new THREE.DirectionalLight(0xfff1dc, 1.25);
  key.position.set(6, 10, 4);
  d.scene.add(hemi, key);

  const F = d.frameAt;
  const at = (s: number, lat: number): Pt => {
    const f = F(s);
    return { x: f.x + f.lx * lat, z: f.z + f.lz * lat };
  };
  const wallPoint = (s: number, side: 1 | -1, along = 0): Pt => {
    const f = F(s + along);
    return side === 1 ? f.left : f.right;
  };

  // Cove geometry.
  const rings = d.coveRings;
  const coveMid = (t: number): Pt => {
    const i = Math.max(0, Math.min(rings.length - 1, t * (rings.length - 1)));
    const a = rings[Math.floor(i)];
    const b = rings[Math.min(rings.length - 1, Math.floor(i) + 1)];
    const k = i - Math.floor(i);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  };
  const coveMouth = at(40.5, -1.2);
  const coveMidPt = coveMid(0.5);
  const coveDeep = coveMid(0.78);

  // Rotunda.
  const C = d.rotundaCenter();
  const fR = F(57.6);
  const rot = (ang: number, r: number): Pt => ({ x: C.x + fR.tx * r * Math.cos(ang) + fR.lx * r * Math.sin(ang) * 0 + 0, z: 0 });
  void rot;
  // Angle 0 points back toward the hall along -tangent.
  const rotPt = (ang: number, r: number): Pt => {
    const bx = -fR.tx;
    const bz = -fR.tz;
    return { x: C.x + (bx * Math.cos(ang) + bz * Math.sin(ang)) * r, z: C.z + (bz * Math.cos(ang) - bx * Math.sin(ang)) * r };
  };

  // Exhibit look targets.
  const statue = at(31.8, 3.75);
  const honorLook = statue;
  const portraitL = (s: number) => wallPoint(s, 1);
  const muralAt = (i: number) => d.spots.murals[Math.min(i, d.spots.murals.length - 1)];

  type Stop = { p: Pt; look: Pt; dwell: number };
  const stop = (p: Pt, look: Pt, dwell: number): Stop => ({ p, look, dwell });

  // Detour waypoints skirting the rotunda display case on its local +x side, in the case's own frame.
  const caseYaw = Math.atan2(-fR.tx, -fR.tz);
  const caseLocal = (lx: number, lz: number): Pt => ({
    x: C.x + lx * Math.cos(caseYaw) + lz * Math.sin(caseYaw),
    z: C.z - lx * Math.sin(caseYaw) + lz * Math.cos(caseYaw),
  });
  const caseDetour = (): Stop[] => [W(caseLocal(2.9, -2.3)), W(caseLocal(3.0, 0.4)), W(caseLocal(2.7, 2.6))];

  // Keep-out footprints the walking visitors must never enter (e.g. the rotunda display case).
  const keepOuts = d.obstacles.filter((o) => o.visitorKeepOut);
  const VISITOR_RADIUS = 0.34;
  const avoidKeepOuts = (a: { x: number; z: number }) => {
    for (const box of keepOuts) {
      const dx = a.x - box.x;
      const dz = a.z - box.z;
      const cos = Math.cos(box.yaw);
      const sin = Math.sin(box.yaw);
      let lx = dx * cos - dz * sin;
      let lz = dx * sin + dz * cos;
      const hx = box.hx + VISITOR_RADIUS;
      const hz = box.hz + VISITOR_RADIUS;
      if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) continue;
      // Push out through the nearest side.
      const penX = hx - Math.abs(lx);
      const penZ = hz - Math.abs(lz);
      if (penX < penZ) lx = (lx >= 0 ? 1 : -1) * hx;
      else lz = (lz >= 0 ? 1 : -1) * hz;
      a.x = box.x + lx * cos + lz * sin;
      a.z = box.z - lx * sin + lz * cos;
    }
  };

  // Precomputed corridor centerline frames for fast wall-clearance clamping so no visitor
  // (or family child offset, separation push, or display-easing step) can ever clip into or
  // poke through a curved corridor, cove, or rotunda wall.
  const WALL_MARGIN = 0.52;
  const ROT_WALK_R = 7.85;
  const COVE_HALF_WALK = 2.05;
  const CORRIDOR_SAMPLES: (ReturnType<typeof F> & { s: number })[] = [];
  for (let s = 0; s <= 59.0; s += 0.25) CORRIDOR_SAMPLES.push({ ...F(s), s });
  const nearestFrame = (x: number, z: number) => {
    let best = CORRIDOR_SAMPLES[0];
    let bestD2 = Infinity;
    for (let i = 0; i < CORRIDOR_SAMPLES.length; i++) {
      const f = CORRIDOR_SAMPLES[i];
      const dx = x - f.x, dz = z - f.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = f; }
    }
    return best;
  };
  const clampToHallWalls = (a: { x: number; z: number }) => {
    const rdx = a.x - C.x, rdz = a.z - C.z;
    const rDist = Math.hypot(rdx, rdz);
    const f = nearestFrame(a.x, a.z);
    if (f.s >= 56.0 && rDist < 9.5) {
      if (rDist > ROT_WALK_R && rDist > 1e-6) {
        a.x = C.x + (rdx / rDist) * ROT_WALK_R;
        a.z = C.z + (rdz / rDist) * ROT_WALK_R;
      }
      return;
    }
    const lat = (a.x - f.x) * f.lx + (a.z - f.z) * f.lz;
    if (f.s >= 37.5 && f.s <= 43.8 && lat < -(f.hR - 0.8)) {
      if (rings.length >= 2) {
        let bestD2 = Infinity, bx = a.x, bz = a.z;
        for (let i = 0; i < rings.length - 1; i++) {
          const p0 = rings[i], p1 = rings[i + 1];
          const sx = p1.x - p0.x, sz = p1.z - p0.z;
          const L2 = sx * sx + sz * sz || 1;
          const t = Math.max(0, Math.min(1, ((a.x - p0.x) * sx + (a.z - p0.z) * sz) / L2));
          const qx = p0.x + sx * t, qz = p0.z + sz * t;
          const d2 = (a.x - qx) ** 2 + (a.z - qz) ** 2;
          if (d2 < bestD2) { bestD2 = d2; bx = qx; bz = qz; }
        }
        const d = Math.sqrt(bestD2);
        if (d > COVE_HALF_WALK && d > 1e-6) {
          a.x = bx + ((a.x - bx) / d) * COVE_HALF_WALK;
          a.z = bz + ((a.z - bz) / d) * COVE_HALF_WALK;
        }
      }
      return;
    }
    const maxLat = f.hL - WALL_MARGIN;
    const minLat = -(f.hR - WALL_MARGIN);
    if (lat > maxLat) {
      a.x = f.x + f.lx * maxLat;
      a.z = f.z + f.lz * maxLat;
    } else if (lat < minLat) {
      a.x = f.x + f.lx * minLat;
      a.z = f.z + f.lz * minLat;
    }
  };

  // Subdivide long corridor segments along frameAt(s) so routes follow the curved hall
  // instead of cutting straight-line chords through curved walls.
  const curveWalk = (s0: number, lat0: number, s1: number, lat1: number): Stop[] => {
    const dist = Math.abs(s1 - s0);
    const steps = Math.max(1, Math.ceil(dist / 2.2));
    const out: Stop[] = [];
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const s = s0 + (s1 - s0) * t;
      const f = F(s);
      const rawLat = lat0 + (lat1 - lat0) * t;
      const clampedLat = Math.max(-(f.hR - 0.85), Math.min(f.hL - 0.85, rawLat));
      out.push(W(at(s, clampedLat)));
    }
    return out;
  };

  // Routes are lists of walk points and stops. Each route ping-pongs.
  const R: Stop[][] = [];
  const W = (p: Pt): Stop => ({ p, look: p, dwell: 0 });

  // Route 1: lobby -> Dick, Kerr Ladies wall -> left entry loop -> portraits -> statue -> champions -> murals -> rotunda
  R.push([
    W(at(0.8, 2.0)),
    stop(at(4.7, 2.25), d.spots.foundations, 5),
    W(at(6.4, 2.6)),
    W(at(7.6, 3.0)),
    stop(at(10.5, 1.1), portraitL(10.5), 6),
    ...curveWalk(10.5, 1.1, 19.5, 1.05),
    stop(at(19.5, 1.05), portraitL(19.5), 5),
    ...curveWalk(19.5, 1.05, 28.5, 1.4),
    W(at(28.5, 1.4)),
    stop(at(30.3, 1.9), honorLook, 7),
    ...curveWalk(30.3, 1.9, 37.5, 0.6),
    W(at(37.5, 0.6)),
    ...curveWalk(37.5, 0.6, 47.2, -0.9),
    stop(at(47.2, -0.9), muralAt(1), 6),
    ...curveWalk(47.2, -0.9, 53.4, -0.9),
    stop(at(53.4, -0.9), muralAt(4), 6),
    W(at(58.5, 0)),
    stop(rotPt(-1.3, 5.0), rotPt(-1.3, 8.4), 7),
    stop(rotPt(0.4, 5.2), rotPt(0.4, 8.4), 6),
  ]);
  // Route 2: lobby (glass return lane) -> glass side -> champions wall -> cove -> back
  R.push([
    W(at(4.0, -1.2)),
    W(at(6.8, -1.4)),
    W(at(9.0, -1.4)),
    ...curveWalk(9.0, -1.4, 15.5, 1.0),
    stop(at(15.5, 1.0), portraitL(15.5), 5),
    ...curveWalk(15.5, 1.0, 24.0, 1.0),
    stop(at(24.0, 1.0), portraitL(24.0), 6),
    ...curveWalk(24.0, 1.0, 31.0, -0.9),
    stop(at(31.0, -0.9), wallPoint(31.5, -1), 7),
    stop(at(35.2, -0.9), wallPoint(35.2, -1), 6),
    W(at(40.5, -1.0)),
    W(coveMouth),
    stop(coveMidPt, d.spots.stars, 7),
    stop(coveDeep, d.spots.map, 6),
    W(coveMidPt),
    W(coveMouth),
    W(at(43.0, -0.4)),
    stop(at(50.0, -0.9), muralAt(2), 6),
    W(at(57.0, 0.3)),
    stop(rotPt(2.0, 5.0), rotPt(2.0, 8.4), 7),
  ]);
  // Route 3: rotunda -> murals -> statue -> lobby
  R.push([
    stop(rotPt(-2.6, 4.8), rotPt(-2.6, 8.4), 6),
    stop(rotPt(2.9, 4.6), rotPt(2.9, 8.4), 7),
    // Walk around the rotunda display case (centre of the rotunda) on the way back to the hall,
    // instead of cutting straight across the middle and through the case.
    ...caseDetour(),
    W(at(57.5, 0.2)),
    stop(at(51.0, -0.8), muralAt(3), 6),
    ...curveWalk(51.0, -0.8, 44.0, 0.2),
    W(at(44.0, 0.2)),
    ...curveWalk(44.0, 0.2, 33.5, 1.8),
    stop(at(33.5, 1.8), honorLook, 7),
    ...curveWalk(33.5, 1.8, 22.0, 1.0),
    stop(at(22.0, 1.0), portraitL(22.0), 5),
    ...curveWalk(22.0, 1.0, 12.5, 1.0),
    stop(at(12.5, 1.0), portraitL(12.5), 6),
    ...curveWalk(12.5, 1.0, 6.6, 2.6),
    W(at(6.6, 2.6)),
    W(at(1.0, 2.2)),
  ]);
  // Route 4: cove loop (stars, map)
  R.push([
    W(at(38.5, -0.6)),
    W(coveMouth),
    // Foundations of the Game moved to the lobby entrance, so this cove stop now faces the map wall.
    stop(coveMidPt, d.spots.map, 7),
    stop(coveDeep, d.spots.map, 6),
    stop({ x: coveMidPt.x + (d.spots.stars.x - coveMidPt.x) * 0.5, z: coveMidPt.z + (d.spots.stars.z - coveMidPt.z) * 0.5 }, d.spots.stars, 7),
    W(coveMouth),
    W(at(36.0, -0.3)),
    stop(at(30.0, -0.8), wallPoint(30.0, -1), 6),
    W(at(26.0, 0.6)),
    ...curveWalk(26.0, 0.6, 17.0, 1.0),
    stop(at(17.0, 1.0), portraitL(17.0), 5),
  ]);
  // Route 5: family route, lobby to rotunda around the widened left entry loop
  R.push([
    W(at(5.0, 2.4)),
    W(at(7.2, 2.6)),
    ...curveWalk(7.2, 2.6, 13.5, 0.9),
    stop(at(13.5, 0.9), portraitL(13.5), 6),
    ...curveWalk(13.5, 0.9, 25.0, 0.8),
    W(at(25.0, 0.8)),
    ...curveWalk(25.0, 0.8, 31.6, 1.6),
    stop(at(31.6, 1.6), honorLook, 8),
    ...curveWalk(31.6, 1.6, 39.0, 0.6),
    W(at(39.0, 0.6)),
    ...curveWalk(39.0, 0.6, 48.6, -0.6),
    stop(at(48.6, -0.6), muralAt(1), 7),
    ...curveWalk(48.6, -0.6, 57.5, -0.2),
    W(at(57.5, -0.2)),
    stop(rotPt(-0.6, 4.6), rotPt(-0.6, 8.4), 8),
    stop(rotPt(-2.2, 4.8), rotPt(-2.2, 8.4), 6),
  ]);

  // Looks.
  const rnd = mulberry(20261216);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const adultLook = (o: Partial<Look>): Look => ({
    height: 1.68 + rnd() * 0.12,
    child: false,
    skin: pick(SKIN),
    hair: pick<Hair>(["short", "bob", "bun", "afro", "pony", "crop", "curls"]),
    hairColor: pick(HAIRC.slice(0, 7)),
    top: pick<Top>(["jacket", "sweater", "coat", "cardigan"]),
    topColor: pick(OUTFIT),
    inner: pick([0xefe4cf, 0xf6efe2, 0xd9c7a8, 0x3f5273]),
    bottom: rnd() < 0.22 ? "skirt" : "trousers",
    bottomColor: pick(BOTTOM),
    shoe: pick(SHOE),
    acc: pick<Acc>(["none", "tote", "booklet", "glasses", "scarf", "none"]),
    accColor: pick(OUTFIT),
    build: 0.94 + rnd() * 0.14,
    ...o,
  });
  const childLook = (o: Partial<Look>): Look => ({
    ...adultLook({}),
    height: 1.12 + rnd() * 0.12,
    child: true,
    hairColor: pick(HAIRC.slice(0, 6)),
    top: pick<Top>(["hoodie", "sweater"]),
    bottom: "trousers",
    acc: pick<Acc>(["backpack", "backpack", "none"]),
    shoe: pick([0xf0e6d2, 0xd8c7a8, 0xc0674a]),
    ...o,
  });

  const agents: Agent[] = [];
  const addAgent = (look: Look, route: Stop[], startSeg: number, startT: number, speed: number): Agent => {
    const rig = buildFigure(look, geo, mat, shadowMat);
    d.scene.add(rig.root);
    // Never let frustum culling pop a visitor out of view (same guard as the Archive visitors).
    rig.root.traverse((o) => {
      o.frustumCulled = false;
    });
    const nodes: Node[] = route.map((s) => ({ x: s.p.x, z: s.p.z, look: s.dwell > 0 ? s.look : undefined, dwell: s.dwell }));
    const pauseIndex = new Set<number>();
    nodes.forEach((n, i) => {
      if (n.dwell) pauseIndex.add(i);
    });
    const a: Agent = {
      rig,
      nodes,
      seg: startSeg,
      t: startT,
      dir: 1,
      state: "walk",
      timer: 0,
      pauseLen: 0,
      speed,
      phase: rnd() * 6,
      yaw: 0,
      walkAmt: 1,
      x: 0,
      z: 0,
      partner: null,
      side: 0,
      dx: 0,
      dz: 0,
      shown: false,
      idle: rnd() * 6,
      lookTarget: null,
      pauseIndex,
    };
    agents.push(a);
    return a;
  };

  // Cast: 20 visitors, three family pairs.
  const cast: { look: Look; route: number; seg: number; t: number; speed: number }[] = [
    { look: adultLook({ top: "sweater", topColor: 0xd4a03c, hair: "curls", hairColor: 0x1f1a18, bottomColor: 0x6f7442, acc: "tote", accColor: 0xefe4cf, skin: 0xa06a45 }), route: 0, seg: 0, t: 0.2, speed: 1.05 },
    { look: adultLook({ top: "jacket", topColor: 0x3f5273, hair: "bob", hairColor: 0x7a4a2c, acc: "glasses", inner: 0xefe4cf, skin: 0xf1c9a3 }), route: 0, seg: 4, t: 0.3, speed: 0.95 },
    { look: adultLook({ top: "sweater", topColor: 0xc0674a, hair: "short", hairColor: 0x2b211c, bottomColor: 0x3f5273, skin: 0x7a4d33, acc: "none" }), route: 0, seg: 7, t: 0.5, speed: 1.1 },
    { look: adultLook({ top: "cardigan", topColor: 0x6f7442, hair: "bob", hairColor: 0x3b2a20, bottom: "skirt", bottomColor: 0xd4a03c, acc: "scarf", accColor: 0xc0674a, skin: 0xe0ac82 }), route: 1, seg: 1, t: 0.4, speed: 1.0 },
    { look: adultLook({ top: "jacket", topColor: 0x6f7442, hair: "short", hairColor: 0x2b211c, bottomColor: 0x3b342e, acc: "booklet", skin: 0x7a4d33 }), route: 1, seg: 6, t: 0.2, speed: 1.08 },
    { look: adultLook({ top: "cardigan", topColor: 0xd4a03c, hair: "short", hairColor: 0xd8d2c8, acc: "glasses", bottomColor: 0x6b5a45, skin: 0xf1c9a3, height: 1.68 }), route: 1, seg: 12, t: 0.5, speed: 0.85 },
    { look: adultLook({ top: "coat", topColor: 0x7a3040, hair: "bun", hairColor: 0x2b211c, bottom: "skirt", bottomColor: 0x3b342e, skin: 0xc68a5e }), route: 2, seg: 0, t: 0.3, speed: 0.98 },
    { look: adultLook({ top: "sweater", topColor: 0x8f9c7a, hair: "afro", hairColor: 0x1f1a18, bottomColor: 0x7a6a52, skin: 0x5a3826 }), route: 2, seg: 3, t: 0.6, speed: 1.05 },
    { look: adultLook({ top: "jacket", topColor: 0x5d6872, hair: "cap", accColor: 0xd4a03c, hairColor: 0x3b2a20, bottomColor: 0x3f5273, skin: 0xa06a45 }), route: 2, seg: 6, t: 0.1, speed: 1.0 },
    { look: adultLook({ top: "sweater", topColor: 0xefe4cf, hair: "pony", hairColor: 0x5a3a26, bottomColor: 0x3f5273, acc: "tote", accColor: 0x7a3040, skin: 0xe0ac82 }), route: 3, seg: 1, t: 0.5, speed: 1.02 },
    { look: adultLook({ top: "cardigan", topColor: 0xc98f8a, hair: "bun", hairColor: 0x9a918a, acc: "glasses", bottomColor: 0x4a4f55, skin: 0xf1c9a3, height: 1.66 }), route: 3, seg: 5, t: 0.2, speed: 0.84 },
    { look: adultLook({ top: "jacket", topColor: 0x3e3028, hair: "crop", hairColor: 0x2b211c, bottomColor: 0x6b5a45, acc: "scarf", accColor: 0x8f9c7a, skin: 0xc68a5e }), route: 3, seg: 8, t: 0.4, speed: 1.06 },
    { look: adultLook({ top: "sweater", topColor: 0x4f6a62, hair: "short", hairColor: 0x9a918a, bottomColor: 0x3b342e, skin: 0xa06a45, height: 1.7 }), route: 1, seg: 3, t: 0.7, speed: 0.9 },
    { look: adultLook({ top: "coat", topColor: 0x3f5273, hair: "bob", hairColor: 0x1f1a18, bottomColor: 0x5a4a3a, acc: "booklet", skin: 0x7a4d33 }), route: 0, seg: 2, t: 0.6, speed: 1.0 },
  ];
  for (const c of cast) addAgent(c.look, R[c.route], c.seg, c.t, c.speed);

  // Families: parent leads, child follows alongside.
  const families: { parent: Look; child: Look; route: number; seg: number; t: number; speed: number; side: number }[] = [
    {
      parent: adultLook({ top: "sweater", topColor: 0x5d6872, hair: "bob", hairColor: 0x2b211c, bottomColor: 0x3b342e, skin: 0xc68a5e, acc: "tote", accColor: 0xefe4cf }),
      child: childLook({ top: "hoodie", topColor: 0xc0674a, hair: "curls", hairColor: 0x1f1a18, skin: 0xc68a5e, acc: "backpack", accColor: 0x3f5273 }),
      route: 4, seg: 1, t: 0.2, speed: 0.9, side: 0.55,
    },
    {
      parent: adultLook({ top: "jacket", topColor: 0x6f7442, hair: "short", hairColor: 0x3b2a20, bottomColor: 0x3f5273, skin: 0x7a4d33 }),
      child: childLook({ top: "sweater", topColor: 0xd4a03c, hair: "short", hairColor: 0x2b211c, skin: 0x7a4d33, acc: "backpack", accColor: 0xc0674a }),
      route: 2, seg: 4, t: 0.5, speed: 0.88, side: -0.55,
    },
    {
      parent: adultLook({ top: "cardigan", topColor: 0xd4a03c, hair: "short", hairColor: 0xd8d2c8, acc: "glasses", bottomColor: 0x6b5a45, skin: 0xe0ac82 }),
      child: childLook({ top: "hoodie", topColor: 0x3f5273, hair: "pony", hairColor: 0x3b2a20, skin: 0xe0ac82, acc: "backpack", accColor: 0xc0674a }),
      route: 3, seg: 2, t: 0.3, speed: 0.82, side: 0.55,
    },
  ];
  for (const f of families) {
    const p = addAgent(f.parent, R[f.route], f.seg, f.t, f.speed);
    const k = addAgent(f.child, R[f.route], f.seg, f.t, f.speed);
    k.partner = p;
    k.side = f.side;
    p.partner = k;
  }

  // Initialise positions and headings.
  const segLen = (a: Agent, i: number) => {
    const n = a.nodes[i];
    const m = a.nodes[i + 1];
    return Math.hypot(m.x - n.x, m.z - n.z) || 1e-3;
  };
  const posOnRoute = (a: Agent): Pt => {
    const n = a.nodes[a.seg];
    const m = a.nodes[Math.min(a.nodes.length - 1, a.seg + 1)];
    return { x: n.x + (m.x - n.x) * a.t, z: n.z + (m.z - n.z) * a.t };
  };
  for (const a of agents) {
    if (a.partner && a.side !== 0) continue;
    const p = posOnRoute(a);
    a.x = p.x;
    a.z = p.z;
    const n = a.nodes[a.seg];
    const m = a.nodes[a.seg + 1];
    a.yaw = Math.atan2(m.x - n.x, m.z - n.z);
  }

  const arriveNode = (a: Agent): number => (a.dir === 1 ? a.seg + 1 : a.seg);

  const advance = (a: Agent, dt: number) => {
    // Move along the route; returns distance moved.
    let remaining = a.speed * dt * a.walkAmt;
    let moved = 0;
    let guard = 0;
    while (remaining > 0 && guard++ < 4) {
      const L = segLen(a, a.seg);
      if (a.dir === 1) {
        const left = (1 - a.t) * L;
        if (remaining < left) {
          a.t += remaining / L;
          moved += remaining;
          remaining = 0;
        } else {
          moved += left;
          remaining -= left;
          a.seg += 1;
          a.t = 0;
          let idx = a.seg;
          if (idx >= a.nodes.length - 1) {
            // Reached the end of the route: turn around. Keep seg on the last
            // valid segment (seg = nodes.length - 1 has no next node).
            idx = a.nodes.length - 1;
            a.dir = -1;
            a.seg = a.nodes.length - 2;
            a.t = 1;
          }
          if (a.pauseIndex.has(idx)) {
            a.state = "pause";
            a.timer = 0;
            a.pauseLen = a.nodes[idx].dwell ?? 5;
            a.lookTarget = a.nodes[idx].look ?? null;
            remaining = 0;
          }
        }
      } else {
        const left = a.t * L;
        if (remaining < left) {
          a.t -= remaining / L;
          moved += remaining;
          remaining = 0;
        } else {
          moved += left;
          remaining -= left;
          a.seg -= 1;
          a.t = 1;
          let idx = a.seg;
          if (idx <= 0) {
            // Reached the start of the route: turn around. Keep seg >= 0.
            idx = 0;
            a.dir = 1;
            a.seg = 0;
            a.t = 0;
          }
          if (a.pauseIndex.has(idx)) {
            a.state = "pause";
            a.timer = 0;
            a.pauseLen = a.nodes[idx].dwell ?? 5;
            a.lookTarget = a.nodes[idx].look ?? null;
            remaining = 0;
          }
        }
      }
    }
    return moved;
  };

  const tmp: Pt = { x: 0, z: 0 };
  void tmp;
  void arriveNode;

  const update = (time: number, dt: number) => {
    // Leaders first.
    for (const a of agents) {
      if (a.partner && a.side !== 0) continue;
      let moved = 0;
      if (a.state === "walk") {
        a.walkAmt += (1 - a.walkAmt) * Math.min(1, dt * 3);
        moved = advance(a, dt);
      } else if (a.state === "pause") {
        a.walkAmt += (0 - a.walkAmt) * Math.min(1, dt * 4);
        a.timer += dt;
        if (a.timer > a.pauseLen) a.state = "walk";
      }
      const p = posOnRoute(a);
      a.x = p.x;
      a.z = p.z;
      // Heading.
      let targetYaw = a.yaw;
      if (a.state === "pause" && a.lookTarget) {
        targetYaw = Math.atan2(a.lookTarget.x - a.x, a.lookTarget.z - a.z);
      } else {
        const n = a.nodes[a.seg];
        const m = a.nodes[Math.min(a.nodes.length - 1, a.seg + 1)];
        targetYaw = Math.atan2((m.x - n.x) * a.dir, (m.z - n.z) * a.dir);
      }
      a.yaw += angDiff(targetYaw, a.yaw) * Math.min(1, dt * 3.2);
      // Stride phase tied to distance travelled.
      const stride = a.rig.legLen * 1.35;
      a.phase += (moved / stride) * Math.PI * 2;
      void time;
    }
    // Followers: beside their parent, same pace.
    for (const a of agents) {
      if (!(a.partner && a.side !== 0)) continue;
      const p = a.partner;
      // Use the parent's travel direction, not facing, so the child stays beside while admiring.
      const n = p.nodes[p.seg];
      const m = p.nodes[Math.min(p.nodes.length - 1, p.seg + 1)];
      const dx = (m.x - n.x) * p.dir;
      const dz = (m.z - n.z) * p.dir;
      const L = Math.hypot(dx, dz) || 1;
      const rx = -dz / L;
      const rz = dx / L;
      const tx = p.x + rx * a.side;
      const tz = p.z + rz * a.side;
      const moved = Math.hypot(tx - a.x, tz - a.z);
      a.x = tx;
      a.z = tz;
      a.state = p.state;
      a.walkAmt += ((p.state === "walk" ? p.walkAmt : 0) - a.walkAmt) * Math.min(1, dt * 4);
      let targetYaw = p.yaw;
      if (p.state === "pause" && p.lookTarget) targetYaw = Math.atan2(p.lookTarget.x - a.x, p.lookTarget.z - a.z);
      else if (p.state === "walk") targetYaw = Math.atan2(dx, dz);
      a.yaw += angDiff(targetYaw, a.yaw) * Math.min(1, dt * 3.2);
      const stride = a.rig.legLen * 1.35;
      a.phase += (Math.min(moved, a.speed * dt * 1.5) / stride) * Math.PI * 2 * (p.state === "walk" ? 1 : 0.0);
    }

    // Gentle separation so visitors don't walk through each other.
    for (let i = 0; i < agents.length; i++) {
      for (let j = i + 1; j < agents.length; j++) {
        const a = agents[i];
        const b = agents[j];
        if (a.partner === b) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minD = 0.62;
        if (dist > 1e-4 && dist < minD) {
          const push = (minD - dist) * 0.5;
          const ux = dx / dist;
          const uz = dz / dist;
          const aFixed = a.partner && a.side !== 0;
          const bFixed = b.partner && b.side !== 0;
          if (!aFixed) {
            a.x -= ux * push * (bFixed ? 2 : 1);
            a.z -= uz * push * (bFixed ? 2 : 1);
          }
          if (!bFixed) {
            b.x += ux * push * (aFixed ? 2 : 1);
            b.z += uz * push * (aFixed ? 2 : 1);
          }
        }
      }
    }

    // Solid props & hall walls: never let a visitor stand inside a keep-out or clip any wall.
    if (keepOuts.length) for (const a of agents) avoidKeepOuts(a);
    for (const a of agents) clampToHallWalls(a);

    // Display easing. Separation pushes, keep-out pushes and a family child's side
    // offset (which flips across the parent when the parent turns back at a route end,
    // or swings round at a sharp corner) can move the desired position by up to ~1.2 m
    // in a single frame, which reads as a teleport. Ease the drawn position toward the
    // desired one, capping the extra correction so a guest never jumps.
    for (const a of agents) {
      if (!a.shown) {
        a.dx = a.x;
        a.dz = a.z;
        a.shown = true;
        continue;
      }
      const ddx = a.x - a.dx;
      const ddz = a.z - a.dz;
      const dd = Math.hypot(ddx, ddz);
      // Normal walking (<= ~1.2 m/s) passes straight through; only sudden corrections are eased.
      const allow = a.speed * dt * 1.6 + dt * 0.35;
      if (dd > allow && dd > 1e-9) {
        const catchUp = Math.min(dd, allow + dt * 1.4);
        a.dx += (ddx / dd) * catchUp;
        a.dz += (ddz / dd) * catchUp;
      } else {
        a.dx = a.x;
        a.dz = a.z;
      }
    }

    // Pose.
    for (const a of agents) {
      const r = a.rig;
      {
        const dp = { x: a.dx, z: a.dz };
        clampToHallWalls(dp);
        a.dx = dp.x;
        a.dz = dp.z;
      }
      r.root.position.set(a.dx, 0, a.dz);
      r.root.rotation.y = a.yaw;
      const w = Math.max(0, Math.min(1, a.walkAmt));
      const ph = a.phase;
      const swing = 0.4 * w;
      const s0 = Math.sin(ph);
      const s1 = Math.sin(ph + Math.PI);
      // Legs. Forward swing is negative rotation.x (figure faces +z).
      r.hips[0].rotation.x = -s0 * swing;
      r.hips[1].rotation.x = -s1 * swing;
      // Knee bends while the leg swings forward and just after toe-off.
      const k0 = Math.max(0, Math.sin(ph - 2.2)) * 0.95 * w + 0.06 * w;
      const k1 = Math.max(0, Math.sin(ph + Math.PI - 2.2)) * 0.95 * w + 0.06 * w;
      // Straight, continuous trouser legs: the knee bend only lets the shoe pitch a little.
      r.knees[0].rotation.x = k0 * 0.18;
      r.knees[1].rotation.x = k1 * 0.18;
      // Arms swing opposite to the leg on the same side, elbows slightly bent.
      r.shoulders[0].rotation.x = -s1 * 0.32 * w;
      r.shoulders[1].rotation.x = -s0 * 0.32 * w;
      // One-piece sleeves: hands stay fixed on the sleeve; no elbow hinge.
      r.elbows[0].rotation.x = 0;
      r.elbows[1].rotation.x = 0;
      // Holding a booklet: left arm bent up in front while walking and standing.
      if (r.look.acc === "booklet") {
        r.shoulders[0].rotation.x = BOOKLET_SHOULDER_X;
        r.elbows[0].rotation.x = BOOKLET_ELBOW_X;
        r.elbows[0].rotation.y = BOOKLET_ELBOW_Y;
        r.elbows[0].rotation.z = BOOKLET_ELBOW_Z;
      }
      // Bob twice per stride, torso twist.
      const bob = (1 - Math.cos(ph * 2)) * 0.012 * w * (r.look.height / 1.75);
      const breathe = Math.sin(time * 1.6 + a.idle) * 0.004 * (1 - w);
      r.body.position.y = bob + breathe;
      r.torso.rotation.y = s0 * 0.08 * w;
      // Idle: weight shift and slow head look while admiring.
      const idleShift = Math.sin(time * 0.8 + a.idle) * 0.025 * (1 - w);
      r.body.rotation.z = idleShift;
      const headLook = Math.sin(time * 0.45 + a.idle) * 0.22 * (1 - w);
      r.head.rotation.y = headLook + s0 * 0.03 * w;
      r.head.rotation.x = (a.state === "pause" ? -0.06 : 0) + Math.sin(time * 0.6 + a.idle) * 0.03 * (1 - w);
    }
  };

  return {
    update,
    positions: () => agents.map((a) => [a.shown ? a.dx : a.x, a.shown ? a.dz : a.z, a.state === "walk" ? 1 : 0]),
    count: agents.length,
  };
}
