import * as THREE from "three";
import { buildKeeperMesh } from "./gkWarsMatch3d";
import { createSoccerBall } from "./soccerBall";
import { lawnWorldUVs, pitchMaterial } from "./lawnTexture";
import { buildSpreadSaveDrills, type SpreadDrillHandle } from "./spreadSaveDrill";
import { buildBreakawayDrill, type BreakawayDrillHandle } from "./breakawayDrill";
import { pickField2ShankTarget, type Field2GuestHandle } from "./field2ShankBridge";

/**
 * Second outdoor training field, to the LEFT of the existing training pitch as
 * seen looking out through the gallery glass, with four pairs of goalkeepers
 * working on partner side volleys — plus the spread-save training pair behind
 * the Katie Meyer bench (mounted in the same outdoor local frame).
 *
 * Self-contained, like landscape.ts: builds in the outdoor local frame used by
 * placeGlassWall().
 */

export const SIDE_VOLLEY_SHANK_CHANCE = 0.02; // 2% live chance per side-volley strike (Billy t749u; was 1%)

const GLASS_END_S = 26.9;
function centerPath(s: number): { x: number; z: number } {
  return { x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4), z: -s };
}
function defaultFrame(): { origin: { x: number; z: number }; yaw: number } {
  const s = (0.02 + GLASS_END_S) / 2;
  const p = centerPath(s);
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, 1) || 1;
  const tx = dx / len;
  const tz = -1 / len;
  const lx = tz;
  const lz = -tx;
  let hR = 2.38;
  if (s <= 4.5) hR = 4.55;
  else if (s < 9.2) {
    const t = (s - 4.5) / 4.7;
    hR = 4.55 + (2.38 - 4.55) * t * t * (3 - 2 * t);
  }
  return { origin: { x: p.x - lx * hR, z: p.z - lz * hR }, yaw: Math.atan2(-lx, -lz) };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth pulse: 0 before a, 1 between b and c, 0 after d. */
const pulse = (u: number, a: number, b: number, c: number, d: number) =>
  smooth((u - a) / (b - a)) * (1 - smooth((u - c) / (d - c)));
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Field placement in the outdoor local frame.
const FX0 = 23.0;
const FX1 = 55.0;
const FZ0 = 3.0;
const FZ1 = 24.0;
const FCX = (FX0 + FX1) / 2;
const FCZ = (FZ0 + FZ1) / 2;
const BALL_R = 0.11;
const LINE = 0xf4f1e6;

// Goal bounding boxes (for steering the ball-fetching keeper cleanly around posts/nets)
const GOAL_BOXES = [
  { x0: FX0 + 2.6, x1: FX0 + 5.4, z0: FCZ - 4.1, z1: FCZ + 4.1 },
  { x0: FX1 - 5.4, x1: FX1 - 2.6, z0: FCZ - 4.1, z1: FCZ + 4.1 },
];

export type Keeper = {
  root: THREE.Group;
  body: THREE.Group;
  hips: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  thighL: THREE.Group;
  thighR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  shadow: THREE.Mesh;
  foot: 1 | -1; // +1 right-footed, -1 left-footed
  gloveL: THREE.Object3D;
  gloveR: THREE.Object3D;
  home: THREE.Vector3;
  dir: THREE.Vector3;
  side: THREE.Vector3;
  phase: number;
};

type ShankState = {
  phase: "flight" | "bounce" | "fetch" | "pickup" | "return";
  t: number;
  totalT: number;
  server: Keeper;
  receiver: Keeper;
  guest: Field2GuestHandle;
  launchPos: THREE.Vector3;
  hitPos: THREE.Vector3;
  settlePos: THREE.Vector3;
  flightDur: number;
  bounceDur: number;
  ballPos: THREE.Vector3;
  hitTriggered: boolean;
  /** Which keeper serves next (0 = pair.a, 1 = pair.b) once normal volleys resume. */
  nextServerParity: 0 | 1;
  fetchX: number;
  fetchZ: number;
  fetchYaw: number;
  fetchPhase: number;
};

type Pair = {
  a: Keeper;
  b: Keeper;
  ball: THREE.Mesh;
  offset: number;
  period: number;
  launch: THREE.Vector3 | null;
  tossStart: THREE.Vector3 | null;
  lastCycleN: number;
  rolledForCycleN: number;
  shank: ShankState | null;
};

export type SideVolleySystem = {
  root: THREE.Group;
  update: (time: number, dt?: number) => void;
  pairs: readonly {
    a: Keeper;
    b: Keeper;
    ball: THREE.Mesh;
    period: number;
    offset: number;
    getShankPhase: () => ShankState["phase"] | null;
  }[];
  spreadDrills: SpreadDrillHandle;
  breakawayDrill: BreakawayDrillHandle;
  /** Deterministic test hook for audits: forces the next strike roll on pairIdx to shank toward an available guest. */
  forceNextShank: (pairIdx: number) => void;
};

function softShadowTexture(): THREE.CanvasTexture {
  const N = 64;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const g = cv.getContext("2d")!;
  const grad = g.createRadialGradient(N / 2, N / 2, 2, N / 2, N / 2, N / 2);
  grad.addColorStop(0, "rgba(30,40,25,0.42)");
  grad.addColorStop(1, "rgba(30,40,25,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, N, N);
  return new THREE.CanvasTexture(cv);
}

// Shoe bottom corners in knee-local space (shoe box 0.09 x 0.06 x 0.19 at (0, -0.28, 0.035))
// Big forward stride into the side-volley strike (Billy t746u): the plant thigh swings well
// forward and the plant knee stays bent, so the lead foot lands far out in front of the hips
// before contact. The old outward splay of the plant thigh during the sideways lean swung the
// lead foot back behind the hips, so it is removed to keep the stride pointing forward.
// Billy (t788u): the big forward stride had dropped the hips (and the side-volley contact) low;
// ease the stride to a clear-but-shorter forward plant with a bent knee so the hips ride higher
// and the keeper meets the ball up near hip height, while the lead foot still lands well in front.
// Post-contact follow-through peak and recovery plant for the striking leg (Billy t1062u).
const FT_MID_AT = 0.45;
const FM_THIGH_X = -1.25;
const FM_THIGH_Y = 0.15;
const FM_THIGH_Z = 1.0;
const FM_KNEE_BEND = 0.3;
const FT_THIGH_X = -2.3;
const FT_THIGH_Y = 0.7;
const FT_THIGH_Z = 0.6;
const FT_KNEE_BEND = 0.38;
const LD_THIGH_X = -0.42;
const LD_THIGH_Y = 0.0;
const LD_THIGH_Z = -0.22;
const LD_KNEE_BEND = 0.18;
const PLANT_THIGH_X = -0.9;
const PLANT_KNEE_BEND = 0.25;
const SHOE_BOTTOM_PTS = [
  new THREE.Vector3(-0.045, -0.31, -0.06),
  new THREE.Vector3(0.045, -0.31, -0.06),
  new THREE.Vector3(-0.045, -0.31, 0.13),
  new THREE.Vector3(0.045, -0.31, 0.13),
];
const _gTmp = new THREE.Vector3();

/** Shift keeper root.position.y so the lowest point of both cleats rests cleanly at targetY (zero ground sinking). */
function groundKeeperFeet(k: Keeper, container: THREE.Object3D, targetY = 0.002): void {
  k.root.position.y = 0;
  k.root.updateMatrixWorld(true);
  let minY = Infinity;
  for (const shin of [k.shinL, k.shinR]) {
    for (const pt of SHOE_BOTTOM_PTS) {
      _gTmp.copy(pt);
      shin.localToWorld(_gTmp);
      container.worldToLocal(_gTmp);
      if (_gTmp.y < minY) minY = _gTmp.y;
    }
  }
  if (Number.isFinite(minY)) {
    k.root.position.y = targetY - minY;
    k.shadow.position.y = 0.008 - k.root.position.y;
    k.root.updateMatrixWorld(true);
  }
}

/** Clamp a settle point so it stays outside both goal boxes and within reachable Field 2 grounds. */
function clampSettlePos(p: THREE.Vector3): THREE.Vector3 {
  p.x = Math.max(15.2, Math.min(61.2, p.x));
  p.z = Math.max(1.4, Math.min(30.2, p.z));
  for (const g of GOAL_BOXES) {
    if (p.x > g.x0 && p.x < g.x1 && p.z > g.z0 && p.z < g.z1) {
      // Push out toward the center of the field
      p.x = p.x < FCX ? g.x1 + 0.45 : g.x0 - 0.45;
    }
  }
  p.y = BALL_R;
  return p;
}

/** Compute a small steering nudge if a running step enters a goal box. */
function avoidGoals(x: number, z: number, tx: number, tz: number): { dx: number; dz: number } {
  let dx = tx - x;
  let dz = tz - z;
  const dist = Math.hypot(dx, dz) || 1;
  const nx = x + (dx / dist) * 0.9;
  const nz = z + (dz / dist) * 0.9;
  for (const g of GOAL_BOXES) {
    if (nx > g.x0 && nx < g.x1 && nz > g.z0 && nz < g.z1) {
      // Route around the closer z-side of the goal
      const outZ = z < FCZ ? g.z0 - 0.5 : g.z1 + 0.5;
      dz = outZ - z;
      dx *= 0.25;
    }
  }
  return { dx, dz };
}

export function createSideVolleySystem(opts?: {
  rng?: () => number;
  shankChance?: number;
  autoLoop?: boolean;
}): SideVolleySystem {
  const rng = opts?.rng ?? Math.random;
  const shankChance = opts?.shankChance ?? SIDE_VOLLEY_SHANK_CHANCE;
  const autoLoop = opts?.autoLoop ?? true;

  const frame = defaultFrame();
  const root = new THREE.Group();
  root.name = "sideVolleyField";
  root.position.set(frame.origin.x, 0, frame.origin.z);
  root.rotation.y = frame.yaw;

  const flat = (color: number) => new THREE.MeshBasicMaterial({ color });
  const add = (
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = root,
  ) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const ground = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = add(geo, m, x, y, z);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  };

  // ---- Field surface ----
  const turf = ground(lawnWorldUVs(new THREE.PlaneGeometry(FX1 - FX0, FZ1 - FZ0), FCX, FCZ), pitchMaterial(), FCX, -0.01, FCZ);
  turf.name = "side-volley-pitch-turf";
  const lineM = flat(LINE);
  const LW = 0.14;
  const rect = (x0: number, x1: number, z0: number, z1: number) => {
    ground(new THREE.PlaneGeometry(x1 - x0 + LW, LW), lineM, (x0 + x1) / 2, -0.004, z0);
    ground(new THREE.PlaneGeometry(x1 - x0 + LW, LW), lineM, (x0 + x1) / 2, -0.004, z1);
    ground(new THREE.PlaneGeometry(LW, z1 - z0), lineM, x0, -0.004, (z0 + z1) / 2);
    ground(new THREE.PlaneGeometry(LW, z1 - z0), lineM, x1, -0.004, (z0 + z1) / 2);
  };
  rect(FX0 + 5.0, FX1 - 5.0, FZ0 + 1, FZ1 - 1);
  ground(new THREE.PlaneGeometry(LW, FZ1 - FZ0 - 2), lineM, FCX, -0.004, FCZ);
  ground(new THREE.RingGeometry(3.0, 3.14, 48), lineM, FCX, -0.003, FCZ);
  ground(new THREE.CircleGeometry(0.18, 12), lineM, FCX, -0.003, FCZ);
  // Billy (t745u): the converted (scaled) 6-yard goal-area and 18-yard penalty-area box
  // lines and their penalty spots were removed from Field 2; outer lines, halfway line,
  // centre circle/spot, goals remain.


  // ---- Regulation goals ----
  const postM = flat(0xfbfaf5);
  const GW = 7.32;
  const GH = 2.44;
  const GD = 2.0;
  const GTOP = 0.85;
  const POST_R = 0.06;
  const netTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 64;
    const g = cv.getContext("2d")!;
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = "rgba(255, 255, 255, 0.85)";
    g.lineWidth = 2;
    for (let i = 0; i <= 64; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 64);
      g.stroke();
    }
    for (let j = 0; j <= 64; j += 16) {
      g.beginPath();
      g.moveTo(0, j);
      g.lineTo(64, j);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  const goalBar = (a: THREE.Vector3, b: THREE.Vector3, parent: THREE.Object3D, r = POST_R) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), postM);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    parent.add(m);
  };
  const netPanel = (pts: THREE.Vector3[], parent: THREE.Object3D, uv?: [number, number]) => {
    const [a, b, , d] = pts;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
    const u = uv ? uv[0] : a.distanceTo(b) * 3;
    const v = uv ? uv[1] : a.distanceTo(d) * 3;
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    parent.add(new THREE.Mesh(geo, netMat));
  };
  const GOAL_INSET = 5.0;
  for (const s of [-1, 1] as const) {
    const gx = s < 0 ? FX0 + GOAL_INSET : FX1 - GOAL_INSET;
    const goal = new THREE.Group();
    goal.position.set(gx, 0, FCZ);
    root.add(goal);
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x * s, y, z);
    const hw = GW / 2;
    for (const sz of [-1, 1]) {
      goalBar(V(0, 0, sz * hw), V(0, GH, sz * hw), goal);
      goalBar(V(0, GH, sz * hw), V(GTOP, GH, sz * hw), goal, POST_R * 0.6);
      goalBar(V(GTOP, GH, sz * hw), V(GD, 0, sz * hw), goal, POST_R * 0.6);
      goalBar(V(0, 0.02, sz * hw), V(GD, 0.02, sz * hw), goal, POST_R * 0.5);
    }
    goalBar(V(0, GH, -hw), V(0, GH, hw), goal);
    goalBar(V(GD, 0.02, -hw), V(GD, 0.02, hw), goal, POST_R * 0.5);
    netPanel([V(0, GH, -hw), V(0, GH, hw), V(GTOP, GH, hw), V(GTOP, GH, -hw)], goal);
    netPanel([V(GD, 0, -hw), V(GD, 0, hw), V(GTOP, GH, hw), V(GTOP, GH, -hw)], goal);
    for (const sz of [-1, 1]) {
      netPanel([V(0, 0, sz * hw), V(GD, 0, sz * hw), V(GTOP, GH, sz * hw), V(0, GH, sz * hw)], goal, [GD * 3, GH * 3]);
    }
  }

  // ---- Keepers ----
  const jerseys = [0x9be22d, 0xff7a1a, 0x2fd0c4, 0xff5fa2, 0xffd23a, 0x7b5cff, 0xff4b3a, 0x3aa0ff];
  const KEEPER_WORLD_SCALE = 1.045 * 1.15;
  const MOTION = KEEPER_WORLD_SCALE / 2.3;
  const shadowTex = softShadowTexture();
  const shadowM = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

  const hemi = new THREE.HemisphereLight(0xfff4e2, 0x8f9a6a, 1.45);
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.35);
  sun.position.set(FCX - 6, 12, FCZ - 8);
  const fill = new THREE.DirectionalLight(0xe8f0ff, 0.55);
  fill.position.set(FCX + 7, 8, FCZ + 9);
  root.add(hemi, sun, fill);

  // Mount the spread-save training pair behind the Katie Meyer bench in the same outdoor local frame.
  const spreadDrills = buildSpreadSaveDrills(root);
  const breakawayDrill = buildBreakawayDrill(root);
  root.userData.breakawayDrill = breakawayDrill;

  const makeKeeper = (x: number, z: number, seed: number, foot: 1 | -1, faceDir: THREE.Vector3): Keeper => {
    const r = new THREE.Group();
    r.position.set(x, 0, z);
    r.rotation.y = Math.atan2(faceDir.x, faceDir.z);
    root.add(r);

    const km = buildKeeperMesh(jerseys[seed % jerseys.length], 0x23283a, (seed % 9) + 1, false);
    km.root.scale.setScalar(KEEPER_WORLD_SCALE);
    r.add(km.root);

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * KEEPER_WORLD_SCALE, 0.8 * KEEPER_WORLD_SCALE), shadowM);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.008;
    r.add(sh);

    const hips = new THREE.Group();
    km.body.add(hips);
    for (const child of [...km.body.children]) {
      if (child === hips) continue;
      const m = child as THREE.Mesh;
      const isShorts = m.isMesh && (m.material === km.shortsMat || Math.abs(m.position.y - 0.512) < 1e-6);
      if (child === km.legL || child === km.legR || isShorts) hips.add(child);
    }

    const gloveL = km.elbowL.getObjectByName("keeperGloveL")!;
    const gloveR = km.elbowR.getObjectByName("keeperGloveR")!;

    const dir = faceDir.clone().normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x).negate();
    return {
      root: r,
      body: km.body,
      hips,
      armL: km.armL,
      armR: km.armR,
      foreL: km.elbowL,
      foreR: km.elbowR,
      thighL: km.legL,
      thighR: km.legR,
      shinL: km.kneeL,
      shinR: km.kneeR,
      shadow: sh,
      foot,
      gloveL,
      gloveR,
      home: new THREE.Vector3(x, 0, z),
      dir,
      side,
      phase: 0,
    };
  };

  const pairs: Pair[] = [];
  const cols = [31.5, 36.5, 41.5, 46.5];
  const zNear = [4.6, 5.2, 4.4, 5.0];
  const zFar = [22.4, 21.9, 22.6, 22.0];
  const feet: (1 | -1)[][] = [
    [1, -1],
    [-1, 1],
    [1, 1],
    [-1, -1],
  ];
  const offsets = [0.0, 2.1, 4.3, 6.2];
  const periods = [8.4, 8.9, 8.1, 8.7];
  for (let i = 0; i < 4; i++) {
    const x = cols[i] + (i % 2 === 0 ? 0 : 0.4);
    const a = makeKeeper(x, zNear[i], i * 2, feet[i][0], new THREE.Vector3(0, 0, 1));
    const b = makeKeeper(x + (i === 2 ? -0.5 : 0.3), zFar[i], i * 2 + 1, feet[i][1], new THREE.Vector3(0, 0, -1));
    const ball = createSoccerBall(BALL_R, "sideVolleyBall");
    root.add(ball);
    pairs.push({
      a,
      b,
      ball,
      offset: offsets[i],
      period: periods[i],
      launch: null,
      tossStart: null,
      lastCycleN: -1,
      rolledForCycleN: -1,
      shank: null,
    });
  }

  const forcedShankPairs = new Set<number>();

  const gA = new THREE.Vector3();
  const gB = new THREE.Vector3();
  const heldBallPos = (k: Keeper, out: THREE.Vector3) => {
    k.gloveL.updateWorldMatrix(true, false);
    k.gloveR.updateWorldMatrix(true, false);
    k.gloveL.getWorldPosition(gA);
    k.gloveR.getWorldPosition(gB);
    out.copy(gA).add(gB).multiplyScalar(0.5);
    root.worldToLocal(out);
    return out;
  };
  const oppHandBallPos = (k: Keeper, out: THREE.Vector3) => {
    const oppGlove = k.foot > 0 ? k.gloveL : k.gloveR;
    oppGlove.updateWorldMatrix(true, false);
    oppGlove.getWorldPosition(out);
    root.worldToLocal(out);
    // Offset slightly above the palm so the ball rests on the tossing hand
    out.y += 0.06;
    return out;
  };

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  /** Pose a keeper running / bending during ball retrieval after a shank. */
  const poseRunner = (k: Keeper, x: number, z: number, yaw: number, runPhase: number, runAmt: number, bend: number, holdBall: number) => {
    k.root.position.set(x, 0, z);
    k.root.rotation.y = yaw;
    const sw = Math.sin(runPhase) * 0.72 * runAmt;
    k.body.rotation.set(0.18 * runAmt + 0.62 * bend, 0, 0);
    k.hips.rotation.set(0, 0, 0);
    k.thighL.rotation.set(-sw - 0.38 * bend, 0, -0.04);
    k.shinL.rotation.set(Math.max(0.08, Math.sin(runPhase - 1.1) * 0.85 * runAmt) + 0.68 * bend, 0, 0);
    k.thighR.rotation.set(sw - 0.38 * bend, 0, 0.04);
    k.shinR.rotation.set(Math.max(0.08, Math.sin(runPhase + Math.PI - 1.1) * 0.85 * runAmt) + 0.68 * bend, 0, 0);

    if (holdBall > 0.5) {
      k.armL.rotation.set(-0.72, 0, -0.10);
      k.foreL.rotation.set(-1.05, 0, 0);
      k.armR.rotation.set(-0.72, 0, 0.10);
      k.foreR.rotation.set(-1.05, 0, 0);
    } else if (bend > 0.05) {
      k.armL.rotation.set(-0.95 * bend, 0, -0.14);
      k.foreL.rotation.set(-0.28 * bend, 0, 0);
      k.armR.rotation.set(-0.95 * bend, 0, 0.14);
      k.foreR.rotation.set(-0.28 * bend, 0, 0);
    } else {
      k.armL.rotation.set(sw * 0.75, 0, -0.14);
      k.foreL.rotation.set(-0.75 * runAmt, 0, 0);
      k.armR.rotation.set(-sw * 0.75, 0, 0.14);
      k.foreR.rotation.set(-0.75 * runAmt, 0, 0);
    }
    groundKeeperFeet(k, root, 0.002);
  };

  const poseKeeper = (
    k: Keeper,
    _t: number,
    o: {
      fwd: number;
      lat: number;
      hold: number; // 0..1 both-hands chest hold
      oppHold: number; // 0..1 opposite-hand ball cradle before toss
      oppToss: number; // 0..1 opposite-hand gentle upward toss swing
      plantAmt: number; // 0..1 strong forward step onto bent planting knee
      kick: number; // -1..1 kicking leg swing
      kickAmt: number; // 0..1 kicking action
      follow?: number; // 0..1 post-contact follow-through: striking leg carries across the body (Billy t1062u)
      land?: number; // 0..1 recovery: striking leg swings down from the follow-through to plant on the turf
      settle?: number; // 0..1 blend from the planted recovery pose back into the walk-back stride
      lean: number; // 0..1 lateral lean away from striking foot
      catch: number;
      caught: number;
      set: number;
      stride: number;
      crouch: number;
    },
  ) => {
    k.root.position.copy(k.home).addScaledVector(k.dir, o.fwd).addScaledVector(k.side, o.lat);
    k.root.rotation.y = Math.atan2(k.dir.x, k.dir.z);
    const f = k.foot;
    const kickLegThigh = f > 0 ? k.thighR : k.thighL;
    const kickLegShin = f > 0 ? k.shinR : k.shinL;
    const plantThigh = f > 0 ? k.thighL : k.thighR;
    const plantShin = f > 0 ? k.shinL : k.shinR;

    // Walking: alternate leg swing.
    const sw = Math.sin(o.stride) * 0.45 * (Math.abs(o.stride) > 0 ? 1 : 0);
    const walking = o.stride !== 0 ? 1 : 0;
    plantThigh.rotation.set(sw * walking * 0.8 - 0.14 * o.set, 0, 0);
    plantShin.rotation.set(Math.max(0, -sw) * 0.6 * walking + 0.28 * o.set, 0, 0);
    kickLegThigh.rotation.set(-sw * walking * 0.8 - 0.14 * o.set, 0, 0);
    kickLegShin.rotation.set(Math.max(0, sw) * 0.6 * walking + 0.28 * o.set, 0, 0);
    kickLegThigh.rotation.y = 0;
    plantThigh.rotation.y = 0;

    // Strong forward step onto bent planting knee (before and through the side-volley strike)
    if (o.plantAmt > 0) {
      // Negative rotation.x swings the thigh FORWARD (+z); positive shin.rotation.x bends the knee!
      plantThigh.rotation.x = lerp(plantThigh.rotation.x, PLANT_THIGH_X, o.plantAmt);
      plantShin.rotation.x = lerp(plantShin.rotation.x, PLANT_KNEE_BEND, o.plantAmt);
      plantThigh.rotation.z = lerp(plantThigh.rotation.z, 0, o.plantAmt);
      // Slight cocking of the kicking knee as the keeper plants onto her lead foot
      kickLegShin.rotation.x = Math.max(kickLegShin.rotation.x, 0.48 * o.plantAmt);
    }

    if (o.kickAmt > 0) {
      const kk = o.kick;
      kickLegThigh.rotation.x = lerp(
        kickLegThigh.rotation.x,
        0.72 * Math.max(0, -kk) - 0.34 * Math.max(0, kk) - 0.12,
        o.kickAmt,
      );
      // Lift the kicking leg to parallel with the turf at contact (was ~-9 deg, a downward side-punt angle).
      const swing = lerp(0.42, 0.93, smooth((kk + 1) / 1.6));
      kickLegThigh.rotation.z = f * lerp(0, swing, o.kickAmt);
      kickLegThigh.rotation.y = f * 0.55 * o.kickAmt;
      kickLegShin.rotation.x = lerp(kickLegShin.rotation.x, 0.88 * Math.max(0, -kk) + 0.12, o.kickAmt);
      kickLegShin.rotation.z = 0;
      // Follow-through (Billy t788u): after contact the kicking leg keeps swinging, rising and
      // carrying across past the strike line, then returns smoothly as the kick pose releases.
      const ft = smooth((kk - 1.15) / 0.85);
      if (ft > 0) {
        kickLegThigh.rotation.z = f * (kickLegThigh.rotation.z * f + 0.42 * ft * o.kickAmt);
        kickLegThigh.rotation.x -= 0.30 * ft * o.kickAmt;
      }
      // Reinforce bent forward plant leg through strike (kept pointing forward, no outward splay)
      plantThigh.rotation.z = lerp(plantThigh.rotation.z, 0, o.kickAmt);
    }

    // Athletic follow-through + recovery (Billy t1062u): right after contact the striking leg
    // keeps its momentum and swings forward and across the body (toward the target line) with a
    // bent knee, instead of hanging out to the kicking side; then it swings down and across to
    // plant on the turf in a natural recovery step, and eases back into the walk-back stride.
    {
      const fo = o.follow ?? 0;
      const ld = o.land ?? 0;
      const st = o.settle ?? 0;
      if (fo > 0 || ld > 0) {
        const tx = kickLegThigh.rotation.x;
        const ty = kickLegThigh.rotation.y * f;
        const tz = kickLegThigh.rotation.z * f;
        const sx = kickLegShin.rotation.x;
        // Early follow-through waypoint: leg carried forward at contact height, knee bending.
        const e1 = Math.min(1, fo / FT_MID_AT);
        const e2 = Math.max(0, (fo - FT_MID_AT) / (1 - FT_MID_AT));
        // Peak follow-through: thigh swung forward and across, knee softly bent.
        const px = fo < FT_MID_AT ? lerp(tx, FM_THIGH_X, e1) : lerp(FM_THIGH_X, FT_THIGH_X, e2);
        const py = fo < FT_MID_AT ? lerp(ty, FM_THIGH_Y, e1) : lerp(FM_THIGH_Y, FT_THIGH_Y, e2);
        const pz = fo < FT_MID_AT ? lerp(tz, FM_THIGH_Z, e1) : lerp(FM_THIGH_Z, FT_THIGH_Z, e2);
        const ps = fo < FT_MID_AT ? lerp(sx, FM_KNEE_BEND, e1) : lerp(FM_KNEE_BEND, FT_KNEE_BEND, e2);
        // Recovery: leg comes down and across to plant just in front of / across the standing foot.
        const qx = lerp(px, LD_THIGH_X, ld);
        const qy = lerp(py, LD_THIGH_Y, ld);
        const qz = lerp(pz, LD_THIGH_Z, ld);
        const qs = lerp(ps, LD_KNEE_BEND, ld);
        // Settle: blend from the planted recovery pose back into the natural walk-back stride.
        kickLegThigh.rotation.x = lerp(qx, tx, st);
        kickLegThigh.rotation.y = f * lerp(qy, ty, st);
        kickLegThigh.rotation.z = f * lerp(qz, tz, st);
        kickLegShin.rotation.x = lerp(qs, sx, st);
      }
    }


    // Body: forward lean when setting/stepping; lateral lean away from kicking side during strike.
    k.body.rotation.x = 0.18 * o.set + 0.14 * o.plantAmt + 0.08 * o.kickAmt;
    k.body.rotation.z = f * 0.82 * o.lean;
    k.body.rotation.y = -f * 0.24 * Math.max(o.kickAmt, o.plantAmt * 0.5);
    k.hips.rotation.y = -f * 0.20 * o.kickAmt;

    // Arms.
    const armOut = (arm: THREE.Group, fore: THREE.Group, sx: number) => {
      let rx = -0.1;
      let rz = sx * 0.12;
      let fx = -0.15;
      if (o.hold > 0) {
        rx = lerp(rx, -0.75, o.hold);
        rz = lerp(rz, sx * 0.05, o.hold);
        fx = lerp(fx, -1.05, o.hold);
      }
      if (o.set > 0 && o.hold < 0.5) {
        rx = lerp(rx, -0.55, o.set);
        rz = lerp(rz, sx * 0.55, o.set);
        fx = lerp(fx, -0.9, o.set);
      }
      if (o.catch > 0) {
        rx = lerp(rx, -1.25, o.catch);
        rz = lerp(rz, sx * 0.18, o.catch);
        fx = lerp(fx, -0.35, o.catch);
      }
      if (o.caught > 0) {
        rx = lerp(rx, -0.8, o.caught);
        rz = lerp(rz, sx * 0.05, o.caught);
        fx = lerp(fx, -1.15, o.caught);
      }
      arm.rotation.set(rx, 0, rz);
      fore.rotation.set(fx, 0, 0);
    };
    armOut(k.armL, k.foreL, -1);
    armOut(k.armR, k.foreR, 1);

    // Opposite hand (non-kicking side) gently holds and tosses the ball upward before striking!
    const opp = f > 0 ? k.armL : k.armR;
    const oppFore = f > 0 ? k.foreL : k.foreR;
    const same = f > 0 ? k.armR : k.armL;
    const sameFore = f > 0 ? k.foreR : k.foreL;
    const oppSx = -f;

    if (o.oppHold > 0 || o.oppToss > 0) {
      const h = Math.max(o.oppHold, o.oppToss);
      // Cradle slightly forward/inward, then lift gently upward during toss
      const rxToss = lerp(-0.52, -0.96, o.oppToss);
      const rzToss = oppSx * lerp(0.10, 0.22, o.oppToss);
      const fxToss = lerp(-0.62, -0.25, o.oppToss);
      opp.rotation.x = lerp(opp.rotation.x, rxToss, h);
      opp.rotation.z = lerp(opp.rotation.z, rzToss, h);
      oppFore.rotation.x = lerp(oppFore.rotation.x, fxToss, h);
      // Same-side arm drops slightly out of the way for balance as opposite hand takes the ball
      same.rotation.x = lerp(same.rotation.x, -0.20, h);
      same.rotation.z = lerp(same.rotation.z, f * 0.32, h);
      sameFore.rotation.x = lerp(sameFore.rotation.x, -0.35, h);
    }

    // Opposite arm extends out for counterbalance after toss release during the side-volley strike.
    if (o.lean > 0) {
      const cb = o.lean * (1 - o.oppHold * 0.7);
      opp.rotation.z = lerp(opp.rotation.z, oppSx * 1.25, cb);
      opp.rotation.x = lerp(opp.rotation.x, -0.35, cb);
      oppFore.rotation.x = lerp(oppFore.rotation.x, -0.2, cb);
      same.rotation.z = lerp(same.rotation.z, f * 0.55, cb);
      same.rotation.x = lerp(same.rotation.x, 0.32, cb);
    }

    if (walking && o.hold < 0.5 && o.oppHold < 0.5 && o.set < 0.5) {
      k.armL.rotation.x = sw * 0.6;
      k.armR.rotation.x = -sw * 0.6;
    }

    // Exact zero-penetration ground locking so planting leg NEVER sinks into the ground.
    groundKeeperFeet(k, root, 0.002);
  };

  let prevTime = 0;

  const update = (time: number, dtIn?: number) => {
    const dt = dtIn !== undefined ? Math.min(0.1, Math.max(0.001, dtIn)) : Math.min(0.1, Math.max(0.001, time - prevTime || 1 / 60));
    prevTime = time;

    spreadDrills.update(time);
    breakawayDrill.update(time);

    for (let pi = 0; pi < pairs.length; pi++) {
      const p = pairs[pi];

      // ---- Active 1% shank-hits-guest sequence ----
      if (p.shank) {
        const sh = p.shank;
        sh.t += dt;
        sh.totalT += dt;

        // Guaranteed safety timeout so the pair can never get stuck
        if (sh.totalT > 22.0) {
          p.shank = null;
          p.offset = p.period * 0.5 * sh.nextServerParity - time + 0.02 * (p.period * 0.5);
          continue;
        }

        // Server watches sheepishly from home spot
        poseKeeper(sh.server, time, {
          fwd: 0,
          lat: 0,
          hold: 0,
          oppHold: 0,
          oppToss: 0,
          plantAmt: 0,
          kick: 0,
          kickAmt: 0,
          lean: 0,
          catch: 0,
          caught: 0,
          set: 0.25,
          stride: 0,
          crouch: 0,
        });

        if (sh.phase === "flight") {
          // Track guest's head closely so impact is clean even if guest moves slightly
          sh.guest.getHeadLocalPos(sh.hitPos);
          const m = clamp01(sh.t / sh.flightDur);
          p.ball.position.lerpVectors(sh.launchPos, sh.hitPos, m);
          const arcH = Math.min(3.4, 1.1 + sh.launchPos.distanceTo(sh.hitPos) * 0.09);
          p.ball.position.y = lerp(sh.launchPos.y, sh.hitPos.y, m) + Math.sin(m * Math.PI) * arcH;
          p.ball.rotation.x += 0.42;
          p.ball.rotation.z += 0.28;

          // Catching GK stands alert watching the shank sail off target
          const lookYaw = Math.atan2(sh.hitPos.x - sh.receiver.home.x, sh.hitPos.z - sh.receiver.home.z);
          poseRunner(sh.receiver, sh.receiver.home.x, sh.receiver.home.z, lookYaw, 0, 0, 0, 0);

          if (sh.t >= sh.flightDur) {
            p.ball.position.copy(sh.hitPos);
            sh.hitTriggered = true;
            sh.guest.onHeadHit({ x: sh.server.root.position.x, z: sh.server.root.position.z });
            // Ricochet ball slightly back toward field/pathway edge so it settles cleanly
            const backX = sh.launchPos.x - sh.hitPos.x;
            const backZ = sh.launchPos.z - sh.hitPos.z;
            const bl = Math.hypot(backX, backZ) || 1;
            sh.settlePos.set(
              sh.hitPos.x + (backX / bl) * 2.4 + (backZ / bl) * 0.9,
              BALL_R,
              sh.hitPos.z + (backZ / bl) * 2.4 - (backX / bl) * 0.9,
            );
            clampSettlePos(sh.settlePos);
            sh.phase = "bounce";
            sh.t = 0;
            sh.fetchX = sh.receiver.home.x;
            sh.fetchZ = sh.receiver.home.z;
            sh.fetchYaw = Math.atan2(sh.settlePos.x - sh.fetchX, sh.settlePos.z - sh.fetchZ);
            sh.fetchPhase = 0;
          }
        } else if (sh.phase === "bounce") {
          const m = clamp01(sh.t / sh.bounceDur);
          p.ball.position.lerpVectors(sh.hitPos, sh.settlePos, smooth(m));
          // Two realistic damped bounces off the head onto the ground
          let yOff = 0;
          if (m < 0.55) {
            const u1 = m / 0.55;
            p.ball.position.y = lerp(sh.hitPos.y, BALL_R, u1 * u1) + Math.sin(u1 * Math.PI) * 0.85;
          } else if (m < 0.85) {
            const u2 = (m - 0.55) / 0.30;
            yOff = Math.sin(u2 * Math.PI) * 0.38;
            p.ball.position.y = BALL_R + yOff;
          } else {
            const u3 = (m - 0.85) / 0.15;
            yOff = Math.sin(u3 * Math.PI) * 0.11;
            p.ball.position.y = BALL_R + yOff;
          }
          p.ball.position.y = Math.max(BALL_R, p.ball.position.y);
          p.ball.rotation.x += 0.25 * (1 - m);

          // Catching GK already starts sprinting toward the ricocheting ball!
          const { dx, dz } = avoidGoals(sh.fetchX, sh.fetchZ, sh.settlePos.x, sh.settlePos.z);
          const dist = Math.hypot(dx, dz);
          if (dist > 0.55) {
            const step = Math.min(dist, 4.1 * dt);
            sh.fetchX += (dx / dist) * step;
            sh.fetchZ += (dz / dist) * step;
            const wantYaw = Math.atan2(dx, dz);
            sh.fetchYaw += angDiff(wantYaw, sh.fetchYaw) * Math.min(1, dt * 8);
            sh.fetchPhase += step * 3.8;
          }
          poseRunner(sh.receiver, sh.fetchX, sh.fetchZ, sh.fetchYaw, sh.fetchPhase, dist > 0.55 ? 1 : 0, 0, 0);

          if (sh.t >= sh.bounceDur) {
            p.ball.position.copy(sh.settlePos);
            sh.phase = "fetch";
            sh.t = 0;
          }
        } else if (sh.phase === "fetch") {
          p.ball.position.copy(sh.settlePos);
          const { dx, dz } = avoidGoals(sh.fetchX, sh.fetchZ, sh.settlePos.x, sh.settlePos.z);
          const dist = Math.hypot(dx, dz);
          const step = Math.min(dist, 4.3 * dt);
          if (dist > 0.42) {
            sh.fetchX += (dx / dist) * step;
            sh.fetchZ += (dz / dist) * step;
            const wantYaw = Math.atan2(dx, dz);
            sh.fetchYaw += angDiff(wantYaw, sh.fetchYaw) * Math.min(1, dt * 9);
            sh.fetchPhase += step * 3.8;
            poseRunner(sh.receiver, sh.fetchX, sh.fetchZ, sh.fetchYaw, sh.fetchPhase, 1, 0, 0);
          } else {
            sh.phase = "pickup";
            sh.t = 0;
          }
        } else if (sh.phase === "pickup") {
          const u = clamp01(sh.t / 0.45);
          const bend = Math.sin(u * Math.PI);
          const hold = u > 0.5 ? 1 : 0;
          poseRunner(sh.receiver, sh.fetchX, sh.fetchZ, sh.fetchYaw, sh.fetchPhase, 0, bend, hold);
          if (u < 0.5) {
            p.ball.position.copy(sh.settlePos);
          } else {
            heldBallPos(sh.receiver, p.ball.position);
          }
          if (sh.t >= 0.45) {
            sh.phase = "return";
            sh.t = 0;
          }
        } else if (sh.phase === "return") {
          const { dx, dz } = avoidGoals(sh.fetchX, sh.fetchZ, sh.receiver.home.x, sh.receiver.home.z);
          const dist = Math.hypot(dx, dz);
          if (dist > 0.25) {
            const step = Math.min(dist, 3.7 * dt);
            sh.fetchX += (dx / dist) * step;
            sh.fetchZ += (dz / dist) * step;
            const wantYaw = Math.atan2(dx, dz);
            sh.fetchYaw += angDiff(wantYaw, sh.fetchYaw) * Math.min(1, dt * 8);
            sh.fetchPhase += step * 3.5;
            poseRunner(sh.receiver, sh.fetchX, sh.fetchZ, sh.fetchYaw, sh.fetchPhase, 1, 0, 1);
            heldBallPos(sh.receiver, p.ball.position);
          } else {
            // Reached home! Turn smoothly back toward partner & restart normal side volleys.
            sh.receiver.root.position.copy(sh.receiver.home);
            sh.receiver.root.rotation.y = Math.atan2(sh.receiver.dir.x, sh.receiver.dir.z);
            const half = p.period / 2;
            const curHalfIdx = Math.floor((time + p.offset) / half);
            let targetN = curHalfIdx + 1;
            if ((targetN % 2 === 0 ? 0 : 1) !== sh.nextServerParity) targetN++;
            p.offset = targetN * half + 0.02 * half - time;
            p.lastCycleN = targetN;
            p.rolledForCycleN = targetN;
            p.launch = null;
            p.tossStart = null;
            p.shank = null;
          }
        }
        continue;
      }

      // ---- Normal side-volley cycle ----
      const tt = Math.max(0, time + p.offset);
      const cyc = p.period;
      const half = cyc / 2;
      const n = Math.floor(tt / half);
      const u = (tt / half) % 1;
      const server = n % 2 === 0 ? p.a : p.b;
      const receiver = n % 2 === 0 ? p.b : p.a;

      if (n !== p.lastCycleN) {
        p.lastCycleN = n;
        p.launch = null;
        p.tossStart = null;
      }

      // Server timeline:
      // u 0.04..0.28: approach steps forward
      // u 0.24..0.33: transfer ball to opposite hand + strong forward plant step onto bent knee
      // u 0.28..0.34: opposite hand gently tosses ball upward (release at u = 0.33)
      // u 0.33..0.42: ball arcs gently upward (~0.42 m) then drops to striking foot at u = 0.42
      // u 0.35..0.52: side-volley strike & follow-through
      // u 0.62..0.92: walk back to home spot
      const uTossRelease = 0.33;
      const contact = 0.42;

      const approach = smooth((u - 0.04) / 0.24);
      const plantStep = pulse(u, 0.24, 0.33, 0.46, 0.58);
      const back = smooth((u - 0.62) / 0.3);
      const fwd = (1.55 * approach + 0.46 * plantStep) * (1 - back);
      const stridePhase =
        u < 0.29 ? ((u - 0.04) / 0.25) * Math.PI * 2 : u > 0.62 && u < 0.92 ? ((u - 0.62) / 0.3) * Math.PI * 2 : 0;

      const bothHold = u < 0.25 ? 1 : 1 - smooth((u - 0.25) / 0.04);
      const oppHold = pulse(u, 0.23, 0.27, 0.31, 0.35);
      const oppToss = pulse(u, 0.28, 0.33, 0.35, 0.40);
      // Kick pose stays fully engaged through the follow-through and the recovery plant, and only
      // releases once the striking foot is back on the turf (Billy t1062u).
      const kickAmt = pulse(u, 0.32, 0.38, 0.64, 0.70);
      const kick = lerp(-1, 1.15, smooth((u - 0.36) / 0.09)) + 0.85 * smooth((u - 0.42) / 0.10);
      // Follow-through starts immediately after contact and peaks ~0.2 later; recovery then swings
      // the leg down to plant before the walk back begins at u = 0.62.
      const follow = smooth((u - contact) / 0.10);
      const land = smooth((u - 0.525) / 0.095);
      const settle = smooth((u - 0.65) / 0.08);
      // Lean away from the striking leg holds through the follow-through, then the torso returns
      // upright as the striking foot plants.
      const lean = pulse(u, 0.34, 0.42, 0.53, 0.64);

      poseKeeper(server, time, {
        fwd,
        lat: 0,
        hold: bothHold,
        oppHold,
        oppToss,
        plantAmt: plantStep,
        kick,
        kickAmt,
        follow,
        land,
        settle,
        lean,
        catch: 0,
        caught: 0,
        set: 0,
        stride: stridePhase,
        crouch: 0,
      });

      // Receiver timeline
      const set = pulse(u, 0.36, 0.50, 0.62, 0.70);
      const catchA = pulse(u, 0.50, 0.58, 0.62, 0.68);
      const caught = smooth((u - 0.62) / 0.06) * (1 - smooth((u - 0.97) / 0.03));
      const shift = Math.sin(n * 1.7 + p.offset) * 0.35;
      poseKeeper(receiver, time, {
        fwd: -0.3 * set,
        lat: shift * set,
        hold: 0,
        oppHold: 0,
        oppToss: 0,
        plantAmt: 0,
        kick: 0,
        kickAmt: 0,
        lean: 0,
        catch: catchA,
        caught,
        set: Math.max(set, caught * 0.4),
        stride: 0,
        crouch: 0,
      });

      // Ball & strike contact
      const ball = p.ball;
      const f = server.foot;
      const kShin = f > 0 ? server.shinR : server.shinL;
      kShin.updateWorldMatrix(true, false);
      const footNow = tmpA.set(0, -0.29, 0.035);
      kShin.localToWorld(footNow);
      root.worldToLocal(footNow);
      footNow.addScaledVector(server.side, f * 0.16 * MOTION);

      if (u < contact || p.launch === null) p.launch = footNow.clone();
      const rel = u < contact ? footNow.clone() : p.launch.clone();
      const cat = heldBallPos(receiver, tmpB).clone();

      // Check 1% shank roll once right as the strike hits contact!
      if (u >= contact && p.rolledForCycleN !== n) {
        p.rolledForCycleN = n;
        const forced = forcedShankPairs.delete(pi);
        if (forced || rng() < shankChance) {
          const guest = pickField2ShankTarget(server.root.position.x, server.root.position.z, 40);
          if (guest) {
            const hitPos = guest.getHeadLocalPos(new THREE.Vector3());
            guest.onShankIncoming({ x: server.root.position.x, z: server.root.position.z });
            const dist = rel.distanceTo(hitPos);
            p.shank = {
              phase: "flight",
              t: 0,
              totalT: 0,
              server,
              receiver,
              guest,
              launchPos: rel.clone(),
              hitPos,
              settlePos: hitPos.clone(),
              flightDur: Math.max(0.55, Math.min(1.45, dist / 18.0)),
              bounceDur: 1.1,
              ballPos: rel.clone(),
              hitTriggered: false,
              nextServerParity: n % 2 === 0 ? 1 : 0,
              fetchX: receiver.home.x,
              fetchZ: receiver.home.z,
              fetchYaw: Math.atan2(receiver.dir.x, receiver.dir.z),
              fetchPhase: 0,
            };
            ball.position.copy(rel);
            continue;
          }
        }
      }

      if (u < 0.25) {
        heldBallPos(server, ball.position);
      } else if (u < uTossRelease) {
        // Ball shifts cleanly into opposite hand and rises with the gentle upward toss
        const blend = smooth((u - 0.25) / 0.04);
        heldBallPos(server, tmpB);
        oppHandBallPos(server, ball.position);
        ball.position.lerpVectors(tmpB, ball.position, blend);
        p.tossStart = ball.position.clone();
      } else if (u < contact) {
        // Gentle upward toss arc from opposite hand peaking ~0.42 m above release before meeting striking boot
        const m = (u - uTossRelease) / (contact - uTossRelease);
        const start = p.tossStart ?? oppHandBallPos(server, new THREE.Vector3());
        ball.position.lerpVectors(start, rel, m);
        // Gentle parabolic toss upward (~0.40 m peak above waist release) before dropping cleanly into the striking foot
        ball.position.y = lerp(start.y, rel.y, m) + 4 * 0.68 * m * (1 - m);
      } else if (u < 0.62) {
        const m = (u - contact) / (0.62 - contact);
        ball.position.lerpVectors(rel, cat, m);
        ball.position.y = lerp(rel.y, cat.y, m) + Math.sin(m * Math.PI) * 2.3 * MOTION;
        ball.rotation.x -= server.dir.z * 0.35;
        ball.rotation.z += 0.05;
      } else if (u < 0.72) {
        const m = smooth((u - 0.62) / 0.10);
        ball.position.copy(cat);
        heldBallPos(receiver, tmpA);
        ball.position.lerp(tmpA, m);
      } else {
        heldBallPos(receiver, ball.position);
      }
    }
  };

  if (autoLoop) {
    const fixed = typeof location !== "undefined" ? new URLSearchParams(location.search).get("svt") : null;
    const t0 = performance.now();
    const loop = () => {
      update(fixed !== null ? Number(fixed) : (performance.now() - t0) / 1000);
      requestAnimationFrame(loop);
    };
    update(fixed !== null ? Number(fixed) : 0);
    requestAnimationFrame(loop);
  } else {
    update(0, 0.01);
  }

  return {
    root,
    update,
    pairs: pairs.map((p) => ({
      a: p.a,
      b: p.b,
      ball: p.ball,
      period: p.period,
      offset: p.offset,
      getShankPhase: () => p.shank?.phase ?? null,
    })),
    spreadDrills,
    breakawayDrill,
    forceNextShank: (pairIdx: number) => {
      forcedShankPairs.add(pairIdx);
    },
  };
}

export function buildSideVolleyField(): THREE.Group {
  return createSideVolleySystem({ autoLoop: true }).root;
}
