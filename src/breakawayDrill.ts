import * as THREE from "three";
import { buildKeeperMesh } from "./gkWarsMatch3d";
import { gkWarsWoodMaterial } from "./woodFigure";
import { createSoccerBall } from "./soccerBall";

/**
 * Full-scale animated outdoor breakaway drill station southeast of Field 2
 * (just east of the two small-sided spread-save mini-goals), mounted in the
 * same outdoor local frame as sideVolleyField.ts.
 *
 * Regulation Field 2 scale:
 *  - Goal: 7.32 m (8 yd) wide x 2.44 m tall x 2.00 m deep, translucent net
 *  - Penalty spot: 12 yd (10.97 m) from goal line
 *  - Coach & ball stack: 18 yd (16.46 m) from goal, 10 yd (9.14 m) off center (west)
 *  - Runners / strikers starting line: 20 yd (18.29 m) from goal
 *
 * Participants (1 coach + 6 goalkeepers cycling continuously):
 *  - 1 coach standing over the ball stack passing a through ball toward the penalty spot
 *  - 1 live GK in goal + 2 in line beside/behind the east post
 *  - 1 live striker/runner at 20 yd + 2 in line behind them
 *  - After each attempt, live striker rotates to back of GK line and live GK rotates
 *    to back of striker line (continuous 6-cycle smooth rotation).
 *
 * 3 animated outcomes cycling cleanly:
 *  0. Ball played closer to GK -> GK slides on their side to collect cleanly.
 *  1. Ball played right between striker & GK -> GK drops into a spread save
 *     (exact technique matching the adjacent spread-save mini-goals).
 *  2. Ball played closer to striker -> GK brakes into a low athletic set stance
 *     to make a clean save.
 */

const KEEPER_WORLD_SCALE = 1.045 * 1.15; // 1.20175, matches GK Wars, Field 2 & spread-save keepers
const BALL_R = 0.11;
const LINE_COLOR = 0xf4f1e6;

// Regulation Field 2 goal dimensions
export const BREAKAWAY_GOAL = {
  width: 7.32,
  height: 2.44,
  depth: 2.0,
  topDepth: 0.85,
  postR: 0.06,
} as const;

// Exact placement in the outdoor local frame (verified clear of Field 2 walkway z~30.6,
// spread-save mini-goals x~27.3, east hill toe x>=52.75, and south tree canopies z>=60.9).
export const BREAKAWAY_LAYOUT = {
  goalX: 43.0,
  goalZ: 36.0,
  penaltyX: 43.0,
  penaltyZ: 36.0 + 10.97, // 12 yd = 10.97 m -> 46.97
  stackX: 43.0 - 9.14,    // 10 yd = 9.14 m off center (west) -> 33.86
  stackZ: 36.0 + 16.46,   // 18 yd = 16.46 m from goal -> 52.46
  coachX: 43.0 - 9.14 - 0.78, // 33.08
  coachZ: 36.0 + 16.46 + 0.42, // 52.88
  strikerStartZ: 36.0 + 18.29, // 20 yd = 18.29 m from goal -> 54.29
  cyclePeriod: 4.6,
} as const;

const { goalX: GX, goalZ: GZ, penaltyX: PX, penaltyZ: PZ, stackX: SX, stackZ: SZ, coachX: CX, coachZ: CZ, strikerStartZ: STZ, cyclePeriod: PERIOD } = BREAKAWAY_LAYOUT;

// Home positions for the 6 logical roles:
// 0 = Live GK, 1 = GK Line #1, 2 = GK Line #2, 3 = Live Striker, 4 = Striker Line #1, 5 = Striker Line #2
const ROLE_HOMES: readonly { x: number; z: number; yaw: number }[] = [
  { x: GX,        z: GZ + 1.15,  yaw: 0 },                // 0: Live GK in goal facing +Z
  { x: GX + 4.35, z: GZ + 0.65,  yaw: -0.22 },            // 1: GK line #1 beside east post
  { x: GX + 5.45, z: GZ + 1.55,  yaw: -0.32 },            // 2: GK line #2 behind GK line #1
  { x: GX,        z: STZ,        yaw: Math.PI },          // 3: Live striker at 20 yd facing -Z
  { x: GX,        z: STZ + 1.36, yaw: Math.PI },          // 4: Striker line #1
  { x: GX,        z: STZ + 2.72, yaw: Math.PI },          // 5: Striker line #2
];

// 6 distinct goalkeeper kits (understated contemporary museum palette)
const GK_KITS: readonly { jersey: number; shorts: number; number: number }[] = [
  { jersey: 0x19b8a6, shorts: 0x1c263b, number: 1 },  // teal
  { jersey: 0xe84855, shorts: 0x1f2433, number: 13 }, // crimson
  { jersey: 0xd99b26, shorts: 0x222733, number: 24 }, // warm gold
  { jersey: 0x2d6cdf, shorts: 0x1b2336, number: 18 }, // royal blue
  { jersey: 0x2e8b57, shorts: 0x1e2530, number: 30 }, // emerald
  { jersey: 0x7a5ea8, shorts: 0x222230, number: 21 }, // muted violet
];

export type BreakawayOutcome = "side-slide-collect" | "spread-save" | "set-save";

const OUTCOMES: readonly BreakawayOutcome[] = ["side-slide-collect", "spread-save", "set-save"];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const snapOut = (v: number) => {
  const t = clamp01(v);
  return 1 - Math.pow(1 - t, 2.6);
};
const angLerp = (a: number, b: number, t: number) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
};
const quadBez = (p0: number, p1: number, p2: number, t: number) => {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
};

/** Arc length along a quadratic bezier from its start to parameter t (sampled). */
function quadBezLen(x0: number, z0: number, x1: number, z1: number, x2: number, z2: number, t: number): number {
  const tt = clamp01(t);
  let len = 0;
  let px = x0;
  let pz = z0;
  const n = 12;
  for (let i = 1; i <= n; i++) {
    const q = (tt * i) / n;
    const x = quadBez(x0, x1, x2, q);
    const z = quadBez(z0, z1, z2, q);
    len += Math.hypot(x - px, z - pz);
    px = x;
    pz = z;
  }
  return len;
}

type RigJoints = {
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
  handL: THREE.Object3D;
  handR: THREE.Object3D;
  shadow: THREE.Mesh;
};

type PoseVec = {
  bodyRx: number;
  bodyRy: number;
  bodyRz: number;
  thighL: [number, number, number];
  shinL: [number, number, number];
  thighR: [number, number, number];
  shinR: [number, number, number];
  armL: [number, number, number];
  foreL: [number, number, number];
  armR: [number, number, number];
  foreR: [number, number, number];
};

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function applyPose(rig: RigJoints, a: PoseVec, b: PoseVec, t: number): void {
  rig.body.rotation.set(lerp(a.bodyRx, b.bodyRx, t), lerp(a.bodyRy, b.bodyRy, t), lerp(a.bodyRz, b.bodyRz, t));
  rig.hips.rotation.set(0, 0, 0);
  const tL = lerp3(a.thighL, b.thighL, t);
  const sL = lerp3(a.shinL, b.shinL, t);
  const tR = lerp3(a.thighR, b.thighR, t);
  const sR = lerp3(a.shinR, b.shinR, t);
  const aL = lerp3(a.armL, b.armL, t);
  const fL = lerp3(a.foreL, b.foreL, t);
  const aR = lerp3(a.armR, b.armR, t);
  const fR = lerp3(a.foreR, b.foreR, t);
  rig.thighL.rotation.set(tL[0], tL[1], tL[2]);
  rig.shinL.rotation.set(sL[0], sL[1], sL[2]);
  rig.thighR.rotation.set(tR[0], tR[1], tR[2]);
  rig.shinR.rotation.set(sR[0], sR[1], sR[2]);
  rig.armL.rotation.set(aL[0], aL[1], aL[2]);
  rig.foreL.rotation.set(fL[0], fL[1], fL[2]);
  rig.armR.rotation.set(aR[0], aR[1], aR[2]);
  rig.foreR.rotation.set(fR[0], fR[1], fR[2]);
}

function setPose(rig: RigJoints, p: PoseVec): void {
  applyPose(rig, p, p, 0);
}

// ---- Reusable athletic poses ----

const POSE_IDLE_WAIT: PoseVec = {
  bodyRx: 0.05,
  bodyRy: 0,
  bodyRz: 0,
  thighL: [-0.06, 0, -0.07],
  shinL: [0.12, 0, 0],
  thighR: [0.06, 0, 0.07],
  shinR: [0.10, 0, 0],
  armL: [-0.14, 0, -0.18],
  foreL: [-0.36, 0, 0],
  armR: [-0.14, 0, 0.18],
  foreR: [-0.36, 0, 0],
};

// Alert GK ready stance in goal
const POSE_GK_READY: PoseVec = {
  bodyRx: 0.24,
  bodyRy: 0,
  bodyRz: 0,
  thighL: [-0.46, 0, -0.16],
  shinL: [0.74, 0, 0],
  thighR: [-0.46, 0, 0.16],
  shinR: [0.74, 0, 0],
  armL: [-0.54, 0, -0.34],
  foreL: [-0.72, 0, 0],
  armR: [-0.54, 0, 0.34],
  foreR: [-0.72, 0, 0],
};

// Outcome 2: Low athletic set stance (feet shoulder-width, knees bent, hips low, gloves forward)
const POSE_LOW_SET: PoseVec = {
  bodyRx: 0.38,
  bodyRy: 0,
  bodyRz: 0,
  thighL: [-0.84, 0, -0.22],
  shinL: [1.22, 0, 0],
  thighR: [-0.84, 0, 0.22],
  shinR: [1.22, 0, 0],
  armL: [-0.72, 0, -0.38],
  foreL: [-0.82, 0, 0],
  armR: [-0.72, 0, 0.38],
  foreR: [-0.82, 0, 0],
};

// Outcome 2 catch/save reaction (gloves brought together cleanly in front of midsection)
const POSE_SET_CATCH: PoseVec = {
  bodyRx: 0.44,
  bodyRy: 0,
  bodyRz: 0,
  thighL: [-0.90, 0, -0.22],
  shinL: [1.28, 0, 0],
  thighR: [-0.90, 0, 0.22],
  shinR: [1.28, 0, 0],
  armL: [-0.88, 0.24, -0.12],
  foreL: [-0.76, 0, 0],
  armR: [-0.88, -0.24, 0.12],
  foreR: [-0.76, 0, 0],
};

// Outcome 1: Exact spread-save pose matching spreadSaveDrill.ts ("FIG. 1 — THE SPREAD SAVE")
function spreadSavePose(leadSide: 1 | -1): PoseVec {
  const leadThigh: [number, number, number] = [-0.10, 0, leadSide * 1.52];
  const leadShin: [number, number, number] = [0, leadSide * 1.57, 0];
  const backThigh: [number, number, number] = [-0.465, leadSide * 0.712, -leadSide * 1.295];
  const backShin: [number, number, number] = [0.782, -leadSide * 1.222, -leadSide * 0.961];
  return {
    bodyRx: 0.10,
    bodyRy: 0,
    bodyRz: 0,
    thighL: leadSide < 0 ? leadThigh : backThigh,
    shinL: leadSide < 0 ? leadShin : backShin,
    thighR: leadSide > 0 ? leadThigh : backThigh,
    shinR: leadSide > 0 ? leadShin : backShin,
    armL: [-0.12, 0, -1.42],
    foreL: [-0.08, 0, 0],
    armR: [-0.12, 0, 1.42],
    foreR: [-0.08, 0, 0],
  };
}
const POSE_SPREAD_R = spreadSavePose(1);
const POSE_SPREAD_L = spreadSavePose(-1);

// Outcome 0: Side-slide smother/collect (lying/sliding on right side, legs scissored/tucked low,
// both gloved hands reaching forward-low to wrap cleanly around the ball on the turf).
const POSE_SIDE_SLIDE: PoseVec = {
  bodyRx: 0.22,
  bodyRy: 0.18,
  bodyRz: 1.32,
  thighL: [-0.58, 0, -0.18],
  shinL: [0.92, 0, 0],
  thighR: [-0.26, 0, 0.12],
  shinR: [0.54, 0, 0],
  armL: [-1.22, 0.22, -0.18],
  foreL: [-0.52, 0, 0],
  armR: [-1.18, -0.18, 0.16],
  foreR: [-0.56, 0, 0],
};

// Running gait. Local axes of buildKeeperMesh: the figure faces local +Z (shoe toe sits at
// knee-local z +0.035), and a NEGATIVE rotation.x on the hip swings the leg forward (+Z).
// A positive rotation.x on the knee bends the shin backward (heel up behind).
//
// One full cycle (phase += 2*PI) = two steps. Left leg:
//   phase 0        : foot strike, leg reaching forward, knee nearly straight
//   phase 0..PI    : stance, leg sweeps back under and behind the hip
//   phase PI..2PI  : swing, knee folds (heel lifts behind), thigh drives forward past the torso
// The right leg is half a cycle behind. Arms swing opposite to the legs on the same side.
const GAIT_STRIDE_M = 1.5 * KEEPER_WORLD_SCALE; // ground distance per full gait cycle (~3.6 m)
const gaitPhaseForDistance = (dist: number, offset = 0) => (dist / GAIT_STRIDE_M) * Math.PI * 2 + offset;

function legGait(phi: number, intensity: number): { thigh: number; shin: number } {
  const c = Math.cos(phi);
  const sn = Math.sin(phi);
  // Forward reach at strike (+1), trailing push-off at the end of stance (-1).
  // Slight forward bias so the recovery leg arrives in front of the hip before it plants,
  // instead of spending the swing as a heel kick behind the body.
  // The legs hang off the torso, and the running lean (bodyRx ~0.3) pitches them backward,
  // so the thigh bias cancels that lean. Without it the lead foot lands behind the hip and
  // the stride reads as a heel kick behind the body.
  const thigh = -0.46 - 0.95 * intensity * c;
  // Stance knee: slight flex. Swing knee: a modest fold that extends as the thigh drives
  // forward, so the recovering foot comes through in front of the hip and plants ahead of it
  // instead of staying kicked up behind.
  // sin < 0 is the swing half (back -> front); sin > 0 is the stance half (front -> back).
  const swing = Math.max(0, -sn);
  const stance = Math.max(0, sn);
  const shin = 0.10 + intensity * (0.85 * Math.pow(swing, 0.9) + 0.12 * stance)
    + 0.25 * intensity * Math.max(0, -c) * swing;
  return { thigh, shin };
}

function runPose(phase: number, intensity = 1.0): PoseVec {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const L = legGait(phase, intensity);
  const R = legGait(phase + Math.PI, intensity);
  return {
    bodyRx: 0.20 + 0.12 * intensity,
    bodyRy: -0.10 * s * intensity,
    bodyRz: 0.03 * c * intensity,
    thighL: [L.thigh, 0, -0.05],
    shinL: [L.shin, 0, 0],
    thighR: [R.thigh, 0, 0.05],
    shinR: [R.shin, 0, 0],
    // Left leg is forward when cos(phase) > 0, so the left arm swings back (positive rx) then.
    armL: [0.85 * intensity * c - 0.25, 0, -0.16],
    foreL: [-1.15 - 0.15 * intensity, 0, 0],
    armR: [-0.85 * intensity * c - 0.25, 0, 0.16],
    foreR: [-1.15 - 0.15 * intensity, 0, 0],
  };
}

/** Small vertical running bounce: highest mid-swing, zero at each foot strike. */
function runBounce(phase: number, intensity = 1.0): number {
  return 0.035 * intensity * Math.abs(Math.sin(phase));
}

const POSE_KICK_WINDUP: PoseVec = {
  bodyRx: 0.18,
  bodyRy: -0.24,
  bodyRz: -0.08,
  thighL: [-0.42, 0, -0.10],
  shinL: [0.46, 0, 0],
  thighR: [0.58, 0, 0.12],
  shinR: [0.95, 0, 0],
  armL: [-0.55, 0, -0.46],
  foreL: [-0.52, 0, 0],
  armR: [0.22, 0, 0.34],
  foreR: [-0.60, 0, 0],
};

const POSE_KICK_STRIKE: PoseVec = {
  bodyRx: 0.26,
  bodyRy: 0.22,
  bodyRz: 0.06,
  thighL: [-0.28, 0, -0.10],
  shinL: [0.36, 0, 0],
  thighR: [-0.92, -0.18, 0.12],
  shinR: [0.24, 0, 0],
  armL: [0.22, 0, -0.38],
  foreL: [-0.62, 0, 0],
  armR: [-0.58, 0, 0.42],
  foreR: [-0.54, 0, 0],
};

function softShadowTexture(): THREE.CanvasTexture {
  const N = 64;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const g = cv.getContext("2d")!;
  const grad = g.createRadialGradient(N / 2, N / 2, 2, N / 2, N / 2, N / 2);
  grad.addColorStop(0, "rgba(25,35,20,0.42)");
  grad.addColorStop(1, "rgba(25,35,20,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, N, N);
  return new THREE.CanvasTexture(cv);
}

function createNetTexture(): THREE.CanvasTexture {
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
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(64, i);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Build a Field 2 regulation goal (7.32 m x 2.44 m x 2.00 m) opening toward local +Z (net to -Z). */
function buildRegulationGoal(netMat: THREE.Material): THREE.Group {
  const goal = new THREE.Group();
  goal.name = "breakaway-regulation-goal";
  const postMat = new THREE.MeshBasicMaterial({ color: 0xfbfaf5 });
  const hw = BREAKAWAY_GOAL.width / 2;
  const gh = BREAKAWAY_GOAL.height;
  const gd = BREAKAWAY_GOAL.depth;
  const gtop = BREAKAWAY_GOAL.topDepth;
  const pr = BREAKAWAY_GOAL.postR;

  const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number = pr) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), postMat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    goal.add(m);
  };
  const netPanel = (pts: THREE.Vector3[]) => {
    const [a, b, , d] = pts;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
    const u = a.distanceTo(b) * 3;
    const v = a.distanceTo(d) * 3;
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    goal.add(new THREE.Mesh(geo, netMat));
  };

  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const sx of [-1, 1]) {
    bar(V(sx * hw, 0, 0), V(sx * hw, gh, 0));
    bar(V(sx * hw, gh, 0), V(sx * hw, gh, -gtop), pr * 0.6);
    bar(V(sx * hw, gh, -gtop), V(sx * hw, 0, -gd), pr * 0.6);
    bar(V(sx * hw, 0.02, 0), V(sx * hw, 0.02, -gd), pr * 0.5);
  }
  bar(V(-hw, gh, 0), V(hw, gh, 0));
  bar(V(-hw, 0.02, -gd), V(hw, 0.02, -gd), pr * 0.5);

  // Top, back, and two side net panels
  netPanel([V(-hw, gh, 0), V(hw, gh, 0), V(hw, gh, -gtop), V(-hw, gh, -gtop)]);
  netPanel([V(-hw, 0.02, -gd), V(hw, 0.02, -gd), V(hw, gh, -gtop), V(-hw, gh, -gtop)]);
  for (const sx of [-1, 1]) {
    netPanel([V(sx * hw, 0.02, 0), V(sx * hw, 0.02, -gd), V(sx * hw, gh, -gtop), V(sx * hw, gh, 0)]);
  }
  return goal;
}

/** Build a keeper or coach rig from the shared buildKeeperMesh sculpt. */
function makeFigureRig(
  kitPrimary: number,
  kitSecondary: number,
  number: number,
  isCoach: boolean,
  shadowM: THREE.Material,
  parent: THREE.Object3D,
): RigJoints {
  const root = new THREE.Group();
  parent.add(root);

  const km = buildKeeperMesh(kitPrimary, kitSecondary, number, false);
  km.root.scale.setScalar(KEEPER_WORLD_SCALE);
  root.add(km.root);

  if (isCoach) {
    const woodMat = gkWarsWoodMaterial();
    const frontNum = km.body.getObjectByName("kitNumberFront");
    const backNum = km.body.getObjectByName("kitNumberBack");
    if (frontNum) frontNum.visible = false;
    if (backNum) backNum.visible = false;
    for (const elbow of [km.elbowL, km.elbowR]) {
      for (const ch of [...elbow.children]) {
        const m = ch as THREE.Mesh;
        if (!m.isMesh) continue;
        if (m.name === "keeperGloveL" || m.name === "keeperGloveR") {
          m.material = woodMat;
          m.scale.set(0.58, 0.72, 0.52);
        } else if (m.position.y < -0.19) {
          m.visible = false;
        }
      }
    }
  }

  const hips = new THREE.Group();
  km.body.add(hips);
  for (const child of [...km.body.children]) {
    if (child === hips) continue;
    const m = child as THREE.Mesh;
    const isShorts = m.isMesh && (m.material === km.shortsMat || Math.abs(m.position.y - 0.512) < 1e-6);
    if (child === km.legL || child === km.legR || isShorts) hips.add(child);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15 * KEEPER_WORLD_SCALE, 0.85 * KEEPER_WORLD_SCALE),
    shadowM,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  root.add(shadow);

  const handL = km.elbowL.getObjectByName("keeperGloveL")!;
  const handR = km.elbowR.getObjectByName("keeperGloveR")!;

  return {
    root,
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
    handL,
    handR,
    shadow,
  };
}

// Sample points for exact zero-penetration ground locking (includes torso/shoulders for side-slide).
const KNEE_SAMPLE_PTS = [
  new THREE.Vector3(-0.045, -0.31, -0.06),
  new THREE.Vector3(0.045, -0.31, -0.06),
  new THREE.Vector3(-0.045, -0.31, 0.13),
  new THREE.Vector3(0.045, -0.31, 0.13),
  new THREE.Vector3(0, -0.25, 0.13),
  new THREE.Vector3(0, -0.054, 0),
  new THREE.Vector3(0, 0, 0.054),
  new THREE.Vector3(-0.054, 0, 0),
  new THREE.Vector3(0.054, 0, 0),
  new THREE.Vector3(0, -0.15, 0.048),
  new THREE.Vector3(0, -0.15, -0.048),
];
const PELVIS_SAMPLE_PTS = [
  new THREE.Vector3(0, 0.50, 0),
  new THREE.Vector3(-0.14, 0.50, 0),
  new THREE.Vector3(0.14, 0.50, 0),
];
const BODY_SLIDE_PTS = [
  new THREE.Vector3(-0.20, 0.85, 0),
  new THREE.Vector3(0.20, 0.85, 0),
  new THREE.Vector3(-0.22, 1.05, 0),
  new THREE.Vector3(0.22, 1.05, 0),
  new THREE.Vector3(0, 1.24, 0),
];
const _tmpP = new THREE.Vector3();

function groundRig(rig: RigJoints, container: THREE.Object3D, targetY = 0.002, includeTorso = false, bounce = 0): void {
  rig.root.position.y = 0;
  rig.root.updateMatrixWorld(true);
  let minY = Infinity;
  for (const shin of [rig.shinL, rig.shinR]) {
    for (const pt of KNEE_SAMPLE_PTS) {
      _tmpP.copy(pt);
      shin.localToWorld(_tmpP);
      container.worldToLocal(_tmpP);
      if (_tmpP.y < minY) minY = _tmpP.y;
    }
  }
  for (const pt of PELVIS_SAMPLE_PTS) {
    _tmpP.copy(pt);
    rig.hips.localToWorld(_tmpP);
    container.worldToLocal(_tmpP);
    if (_tmpP.y < minY) minY = _tmpP.y;
  }
  if (includeTorso) {
    for (const pt of BODY_SLIDE_PTS) {
      _tmpP.copy(pt);
      rig.body.localToWorld(_tmpP);
      container.worldToLocal(_tmpP);
      if (_tmpP.y < minY) minY = _tmpP.y;
    }
  }
  if (Number.isFinite(minY)) {
    rig.root.position.y = targetY - minY + bounce;
    rig.shadow.position.y = 0.008 - rig.root.position.y;
    rig.root.updateMatrixWorld(true);
  }
}

export type BreakawayDrillHandle = {
  group: THREE.Group;
  update: (time: number) => void;
  setTimeOverride: (t: number | null) => void;
  getState: () => {
    time: number;
    cycleN: number;
    u: number;
    outcome: BreakawayOutcome;
  };
  goalGroup: THREE.Group;
  coach: THREE.Group;
  keepers: readonly THREE.Group[];
  ball: THREE.Mesh;
};

export function buildBreakawayDrill(parent: THREE.Object3D): BreakawayDrillHandle {
  const group = new THREE.Group();
  group.name = "breakawayDrill";
  parent.add(group);

  const shadowTex = softShadowTexture();
  const shadowM = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  const netMat = new THREE.MeshBasicMaterial({
    map: createNetTexture(),
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // ---- Regulation Goal ----
  const goalGroup = buildRegulationGoal(netMat);
  goalGroup.position.set(GX, 0, GZ);
  group.add(goalGroup);

  // ---- Ground Markings (goal line, 12-yd penalty spot, 20-yd subtle training disc cones) ----
  const lineMat = new THREE.MeshBasicMaterial({ color: LINE_COLOR });
  const goalLine = new THREE.Mesh(new THREE.PlaneGeometry(BREAKAWAY_GOAL.width + 0.12, 0.12), lineMat);
  goalLine.rotation.x = -Math.PI / 2;
  goalLine.position.set(GX, 0.004, GZ);
  group.add(goalLine);

  const penaltySpot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), lineMat);
  penaltySpot.rotation.x = -Math.PI / 2;
  penaltySpot.position.set(PX, 0.005, PZ);
  group.add(penaltySpot);

  const coneMat = new THREE.MeshBasicMaterial({ color: 0xd98a3c });
  for (const dx of [-1.15, 1.15]) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 0.055, 12), coneMat);
    cone.position.set(GX + dx, 0.0275, STZ);
    group.add(cone);
  }

  // ---- Spare Ball Stack at 18 yd / 10 yd off center ----
  const stackOffsets: readonly [number, number, number][] = [
    [-0.14, BALL_R, -0.11],
    [0.14, BALL_R, -0.11],
    [-0.14, BALL_R, 0.13],
    [0.14, BALL_R, 0.13],
    [0.0, BALL_R * 2.55, 0.01], // neat pyramid top ball
  ];
  for (const [ox, oy, oz] of stackOffsets) {
    const b = createSoccerBall(BALL_R, "breakawayStackBall");
    b.position.set(SX + ox, oy, SZ + oz);
    b.rotation.set(ox * 9, oz * 7, oy * 5);
    group.add(b);
  }
  const stackShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), shadowM);
  stackShadow.rotation.x = -Math.PI / 2;
  stackShadow.position.set(SX, 0.007, SZ);
  group.add(stackShadow);

  // ---- Coach ----
  const coachYaw = Math.atan2(PX - CX, PZ - CZ);
  const coach = makeFigureRig(0x2f4e45, 0x4a463d, 0, true, shadowM, group);
  coach.root.position.set(CX, 0, CZ);
  coach.root.rotation.y = coachYaw;

  // ---- 6 Goalkeepers ----
  const keepers: RigJoints[] = GK_KITS.map((k) =>
    makeFigureRig(k.jersey, k.shorts, k.number, false, shadowM, group),
  );

  // ---- Live Drill Ball ----
  const ball = createSoccerBall(BALL_R, "breakawayLiveBall");
  group.add(ball);
  const ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), shadowM);
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.008;
  group.add(ballShadow);

  const handPos = (obj: THREE.Object3D, out: THREE.Vector3) => {
    obj.updateWorldMatrix(true, false);
    obj.getWorldPosition(out);
    group.worldToLocal(out);
    return out;
  };
  const tmpL = new THREE.Vector3();
  const tmpR = new THREE.Vector3();

  let timeOverride: number | null = null;
  let lastState = { time: 0, cycleN: 0, u: 0, outcome: OUTCOMES[0] as BreakawayOutcome };

  const update = (rawTime: number) => {
    const t = timeOverride !== null ? timeOverride : rawTime;
    const cycleN = Math.floor(t / PERIOD);
    const u = ((t % PERIOD) + PERIOD) % PERIOD / PERIOD;
    const outcomeIdx = ((cycleN % 3) + 3) % 3;
    const outcome = OUTCOMES[outcomeIdx];
    // 50% scoring for every keeper approach: reps 0..2 are saves, reps 3..5 are goals,
    // and the approach cycles every rep, so each approach is saved once and beaten once per 6 reps.
    const scored = Math.floor((((cycleN % 6) + 6) % 6) / 3) === 1;
    const leadSide: 1 | -1 = cycleN % 2 === 0 ? 1 : -1;
    lastState = { time: t, cycleN, u, outcome };

    // ---- 1. Coach Animation ----
    // Pass at u = 0.08: windup u 0.02..0.07, strike u 0.07..0.13, follow-through settle 0.13..0.22
    coach.root.position.set(CX, 0, CZ);
    const passTargetX = outcomeIdx === 0 ? GX - 0.3 : outcomeIdx === 1 ? PX : GX + 0.15;
    const passTargetZ = outcomeIdx === 0 ? GZ + 8.6 : outcomeIdx === 1 ? PZ : GZ + 12.8;
    const passYaw = Math.atan2(passTargetX - CX, passTargetZ - CZ);
    coach.root.rotation.y = passYaw;

    if (u < 0.07) {
      applyPose(coach, POSE_IDLE_WAIT, POSE_KICK_WINDUP, smooth((u - 0.01) / 0.06));
    } else if (u < 0.13) {
      applyPose(coach, POSE_KICK_WINDUP, POSE_KICK_STRIKE, snapOut((u - 0.07) / 0.06));
    } else if (u < 0.24) {
      applyPose(coach, POSE_KICK_STRIKE, POSE_IDLE_WAIT, smooth((u - 0.13) / 0.11));
    } else {
      // Subtle idle weight shift while watching the breakaway
      const sway = Math.sin(t * 1.4) * 0.04;
      setPose(coach, POSE_IDLE_WAIT);
      coach.body.rotation.y = sway;
    }
    groundRig(coach, group, 0.002);

    // ---- 2. Determine each GK's role for this cycle ----
    // role = ((i - cycleN) % 6 + 6) % 6
    // When cycleN increments: 0 -> 5 (Live GK to back of striker line),
    // 1 -> 0, 2 -> 1, 3 -> 2 (Live Striker to back of GK line), 4 -> 3, 5 -> 4.
    const ROT_START = 0.68;
    const rotT = u >= ROT_START ? smooth((u - ROT_START) / (1.0 - ROT_START)) : 0;

    // Track end positions of Live GK & Live Striker at u = ROT_START so rotation starts seamlessly
    let gkEndX = GX;
    let gkEndZ = GZ + 1.15;
    let gkEndYaw = 0;
    let stEndX = GX;
    let stEndZ = STZ;
    let stEndYaw = Math.PI;

    let liveGkRig: RigJoints | null = null;

    for (let i = 0; i < 6; i++) {
      // Gait phase follows ground distance so the stride frequency matches the running speed.
      let gaitPh = 0;
      let gaitBounce = 0;
      const rig = keepers[i];
      const role = (((i - cycleN) % 6) + 6) % 6;

      if (role === 0) {
        // ---- LIVE GK ----
        liveGkRig = rig;
        if (outcomeIdx === 0) {
          // OUTCOME 0: SIDE-SLIDE COLLECT (ball closer to GK at (GX - 0.3, GZ + 8.6))
          const sprintEnd = 0.36;
          const slidePeak = 0.46;
          const holdEnd = 0.58;
          const standEnd = 0.68;
          gkEndX = GX - 0.35;
          gkEndZ = GZ + 8.15;
          gkEndYaw = 0.35;

          if (u < sprintEnd) {
            const p = smooth((u - 0.06) / (sprintEnd - 0.06));
            const x = lerp(GX, GX - 0.2, p);
            const z = lerp(GZ + 1.15, GZ + 7.1, p);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = Math.atan2(-0.2, 5.95);
            gaitPh = gaitPhaseForDistance(p * Math.hypot(0.2, 5.95));
            gaitBounce = runBounce(gaitPh, 1.0);
            if (u < 0.09) {
              applyPose(rig, POSE_GK_READY, runPose(gaitPh, 0.9), smooth((u - 0.05) / 0.04));
            } else {
              setPose(rig, runPose(gaitPh, 1.0));
            }
            groundRig(rig, group, 0.002);
          } else if (u < holdEnd) {
            const slideAmt = snapOut((u - sprintEnd) / (slidePeak - sprintEnd));
            const x = lerp(GX - 0.2, gkEndX, slideAmt);
            const z = lerp(GZ + 7.1, gkEndZ, slideAmt);
            rig.root.position.set(x, 0, z);
            // Rotate perpendicular across the ball path as they slide on their side
            rig.root.rotation.y = lerp(0, 1.15, slideAmt);
            gaitPh = gaitPhaseForDistance(Math.hypot(0.2, 5.95));
            applyPose(rig, runPose(gaitPh, 0.6), POSE_SIDE_SLIDE, slideAmt);
            groundRig(rig, group, 0.002, true);
          } else if (u < standEnd) {
            const rec = smooth((u - holdEnd) / (standEnd - holdEnd));
            rig.root.position.set(gkEndX, 0, gkEndZ);
            rig.root.rotation.y = lerp(1.15, gkEndYaw, rec);
            applyPose(rig, POSE_SIDE_SLIDE, POSE_IDLE_WAIT, rec);
            groundRig(rig, group, 0.002, rec < 0.7);
          } else {
            // Rotate Live GK -> Striker Line #2 via WEST flank
            const x = quadBez(gkEndX, GX - 5.0, ROLE_HOMES[5].x, rotT);
            const z = quadBez(gkEndZ, GZ + 13.5, ROLE_HOMES[5].z, rotT);
            const tx = quadBez(gkEndX, GX - 5.0, ROLE_HOMES[5].x, Math.min(1, rotT + 0.03)) - x;
            const tz = quadBez(gkEndZ, GZ + 13.5, ROLE_HOMES[5].z, Math.min(1, rotT + 0.03)) - z;
            const moveYaw = Math.hypot(tx, tz) > 1e-4 ? Math.atan2(tx, tz) : ROLE_HOMES[5].yaw;
            const arriveBlend = smooth((rotT - 0.82) / 0.18);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = angLerp(moveYaw, ROLE_HOMES[5].yaw, arriveBlend);
            gaitPh = gaitPhaseForDistance(quadBezLen(gkEndX, gkEndZ, GX - 5.0, GZ + 13.5, ROLE_HOMES[5].x, ROLE_HOMES[5].z, rotT));
            gaitBounce = runBounce(gaitPh, 0.7) * (1 - arriveBlend);
            applyPose(rig, runPose(gaitPh, 0.68), POSE_IDLE_WAIT, arriveBlend);
            groundRig(rig, group, 0.002);
          }
        } else if (outcomeIdx === 1) {
          // OUTCOME 1: SPREAD SAVE (50/50 ball right at penalty spot PZ)
          const sprintEnd = 0.40;
          const dropEnd = 0.47;
          const holdEnd = 0.58;
          const standEnd = 0.68;
          const targetSpread = leadSide > 0 ? POSE_SPREAD_R : POSE_SPREAD_L;
          gkEndX = GX + leadSide * 0.14;
          gkEndZ = PZ - 1.55; // ~45.42, right in front of penalty spot
          gkEndYaw = 0;

          if (u < sprintEnd) {
            const p = smooth((u - 0.06) / (sprintEnd - 0.06));
            rig.root.position.set(GX, 0, lerp(GZ + 1.15, PZ - 2.1, p));
            rig.root.rotation.y = 0;
            gaitPh = gaitPhaseForDistance(p * ((PZ - 2.1) - (GZ + 1.15)));
            gaitBounce = runBounce(gaitPh, 1.0);
            if (u < 0.09) {
              applyPose(rig, POSE_GK_READY, runPose(gaitPh, 0.9), smooth((u - 0.05) / 0.04));
            } else {
              setPose(rig, runPose(gaitPh, 1.0));
            }
            groundRig(rig, group, 0.002);
          } else if (u < holdEnd) {
            const spreadAmt = snapOut((u - sprintEnd) / (dropEnd - sprintEnd));
            rig.root.position.set(GX + leadSide * 0.14 * spreadAmt, 0, lerp(PZ - 2.1, gkEndZ, spreadAmt));
            rig.root.rotation.y = 0;
            applyPose(rig, POSE_GK_READY, targetSpread, spreadAmt);
            groundRig(rig, group, 0.002);
          } else if (u < standEnd) {
            const rec = smooth((u - holdEnd) / (standEnd - holdEnd));
            rig.root.position.set(gkEndX, 0, gkEndZ);
            rig.root.rotation.y = 0;
            applyPose(rig, targetSpread, POSE_IDLE_WAIT, rec);
            groundRig(rig, group, 0.002);
          } else {
            // Rotate Live GK -> Striker Line #2 via WEST flank
            const x = quadBez(gkEndX, GX - 5.2, ROLE_HOMES[5].x, rotT);
            const z = quadBez(gkEndZ, GZ + 14.5, ROLE_HOMES[5].z, rotT);
            const tx = quadBez(gkEndX, GX - 5.2, ROLE_HOMES[5].x, Math.min(1, rotT + 0.03)) - x;
            const tz = quadBez(gkEndZ, GZ + 14.5, ROLE_HOMES[5].z, Math.min(1, rotT + 0.03)) - z;
            const moveYaw = Math.hypot(tx, tz) > 1e-4 ? Math.atan2(tx, tz) : ROLE_HOMES[5].yaw;
            const arriveBlend = smooth((rotT - 0.82) / 0.18);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = angLerp(moveYaw, ROLE_HOMES[5].yaw, arriveBlend);
            gaitPh = gaitPhaseForDistance(quadBezLen(gkEndX, gkEndZ, GX - 5.2, GZ + 14.5, ROLE_HOMES[5].x, ROLE_HOMES[5].z, rotT));
            gaitBounce = runBounce(gaitPh, 0.7) * (1 - arriveBlend);
            applyPose(rig, runPose(gaitPh, 0.68), POSE_IDLE_WAIT, arriveBlend);
            groundRig(rig, group, 0.002);
          }
        } else {
          // OUTCOME 2: LOW SET STANCE SAVE (ball closer to striker; GK cuts angle and sets)
          const sprintEnd = 0.34;
          const setDone = 0.44;
          const catchTime = 0.50;
          const holdEnd = 0.61;
          const standEnd = 0.68;
          gkEndX = GX + 0.05;
          gkEndZ = GZ + 5.6;
          gkEndYaw = 0;

          if (u < sprintEnd) {
            const p = smooth((u - 0.06) / (sprintEnd - 0.06));
            rig.root.position.set(lerp(GX, gkEndX, p), 0, lerp(GZ + 1.15, gkEndZ, p));
            rig.root.rotation.y = 0;
            gaitPh = gaitPhaseForDistance(p * Math.hypot(gkEndX - GX, gkEndZ - (GZ + 1.15)));
            gaitBounce = runBounce(gaitPh, 0.88);
            if (u < 0.09) {
              applyPose(rig, POSE_GK_READY, runPose(gaitPh, 0.85), smooth((u - 0.05) / 0.04));
            } else {
              setPose(rig, runPose(gaitPh, 0.88));
            }
            groundRig(rig, group, 0.002);
          } else if (u < catchTime) {
            const setAmt = smooth((u - sprintEnd) / (setDone - sprintEnd));
            rig.root.position.set(gkEndX, 0, gkEndZ);
            rig.root.rotation.y = 0;
            applyPose(rig, POSE_GK_READY, POSE_LOW_SET, setAmt);
            groundRig(rig, group, 0.002);
          } else if (u < holdEnd) {
            const catchAmt = snapOut((u - catchTime) / 0.04);
            rig.root.position.set(gkEndX, 0, gkEndZ);
            rig.root.rotation.y = 0;
            applyPose(rig, POSE_LOW_SET, POSE_SET_CATCH, catchAmt);
            groundRig(rig, group, 0.002);
          } else if (u < standEnd) {
            const rec = smooth((u - holdEnd) / (standEnd - holdEnd));
            rig.root.position.set(gkEndX, 0, gkEndZ);
            rig.root.rotation.y = 0;
            applyPose(rig, POSE_SET_CATCH, POSE_IDLE_WAIT, rec);
            groundRig(rig, group, 0.002);
          } else {
            // Rotate Live GK -> Striker Line #2 via WEST flank
            const x = quadBez(gkEndX, GX - 5.0, ROLE_HOMES[5].x, rotT);
            const z = quadBez(gkEndZ, GZ + 12.0, ROLE_HOMES[5].z, rotT);
            const tx = quadBez(gkEndX, GX - 5.0, ROLE_HOMES[5].x, Math.min(1, rotT + 0.03)) - x;
            const tz = quadBez(gkEndZ, GZ + 12.0, ROLE_HOMES[5].z, Math.min(1, rotT + 0.03)) - z;
            const moveYaw = Math.hypot(tx, tz) > 1e-4 ? Math.atan2(tx, tz) : ROLE_HOMES[5].yaw;
            const arriveBlend = smooth((rotT - 0.82) / 0.18);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = angLerp(moveYaw, ROLE_HOMES[5].yaw, arriveBlend);
            gaitPh = gaitPhaseForDistance(quadBezLen(gkEndX, gkEndZ, GX - 5.0, GZ + 12.0, ROLE_HOMES[5].x, ROLE_HOMES[5].z, rotT));
            gaitBounce = runBounce(gaitPh, 0.7) * (1 - arriveBlend);
            applyPose(rig, runPose(gaitPh, 0.68), POSE_IDLE_WAIT, arriveBlend);
            groundRig(rig, group, 0.002);
          }
        }
      } else if (role === 3) {
        // ---- LIVE STRIKER / RUNNER ----
        if (outcomeIdx === 0 && scored) {
          // Goal rep: striker wins the race to the ball and finishes past the sliding keeper into the far side of the net.
          stEndX = GX + 1.35;
          stEndZ = GZ + 8.6;
          stEndYaw = Math.PI - 0.3;
          if (u < 0.38) {
            const p = smooth((u - 0.05) / 0.33);
            const x = lerp(GX, GX + 0.45, p);
            const z = lerp(STZ, GZ + 9.9, p);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = Math.PI;
            gaitPh = gaitPhaseForDistance(Math.hypot(x - GX, z - STZ), 1.1);
            gaitBounce = runBounce(gaitPh, 1.0);
            setPose(rig, runPose(gaitPh, 1.0));
          } else if (u < 0.42) {
            const p = smooth((u - 0.38) / 0.04);
            rig.root.position.set(GX + 0.45, 0, lerp(GZ + 9.9, GZ + 9.55, p));
            rig.root.rotation.y = Math.PI;
            applyPose(rig, runPose(gaitPhaseForDistance(STZ - (GZ + 9.9), 1.1), 0.5), POSE_KICK_WINDUP, p);
          } else if (u < 0.47) {
            const p = snapOut((u - 0.42) / 0.05);
            rig.root.position.set(GX + 0.45, 0, lerp(GZ + 9.55, GZ + 9.25, p));
            rig.root.rotation.y = Math.PI;
            applyPose(rig, POSE_KICK_WINDUP, POSE_KICK_STRIKE, p);
          } else if (u < ROT_START) {
            const p = smooth((u - 0.47) / 0.18);
            rig.root.position.set(lerp(GX + 0.45, stEndX, p), 0, lerp(GZ + 9.25, stEndZ, p));
            rig.root.rotation.y = lerp(Math.PI, stEndYaw, p);
            applyPose(rig, POSE_KICK_STRIKE, POSE_IDLE_WAIT, p);
          } else {
            const x = quadBez(stEndX, GX + 6.2, ROLE_HOMES[2].x, rotT);
            const z = quadBez(stEndZ, GZ + 5.5, ROLE_HOMES[2].z, rotT);
            const tx = quadBez(stEndX, GX + 6.2, ROLE_HOMES[2].x, Math.min(1, rotT + 0.03)) - x;
            const tz = quadBez(stEndZ, GZ + 5.5, ROLE_HOMES[2].z, Math.min(1, rotT + 0.03)) - z;
            const moveYaw = Math.hypot(tx, tz) > 1e-4 ? Math.atan2(tx, tz) : ROLE_HOMES[2].yaw;
            const arriveBlend = smooth((rotT - 0.80) / 0.20);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = angLerp(moveYaw, ROLE_HOMES[2].yaw, arriveBlend);
            gaitPh = gaitPhaseForDistance(quadBezLen(stEndX, stEndZ, GX + 6.2, GZ + 5.5, ROLE_HOMES[2].x, ROLE_HOMES[2].z, rotT));
            gaitBounce = runBounce(gaitPh, 0.7) * (1 - arriveBlend);
            applyPose(rig, runPose(gaitPh, 0.65), POSE_IDLE_WAIT, arriveBlend);
          }
          groundRig(rig, group, 0.002);
        } else if (outcomeIdx === 0) {
          // Sprints hard toward ball at GZ + 8.6, GK wins race, striker veers slightly east to avoid collision
          stEndX = GX + 1.45;
          stEndZ = GZ + 9.4;
          stEndYaw = Math.PI - 0.35;
          if (u < 0.44) {
            const p = smooth((u - 0.06) / 0.38);
            const x = lerp(GX, GX + 0.55, p * p);
            const z = lerp(STZ, GZ + 10.6, p);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = Math.PI - 0.12 * p;
            gaitPh = gaitPhaseForDistance(Math.hypot(x - GX, z - STZ), 1.1);
            gaitBounce = runBounce(gaitPh, 1.0);
            setPose(rig, runPose(gaitPh, 1.0));
          } else if (u < ROT_START) {
            const decel = smooth((u - 0.44) / 0.16);
            const x = lerp(GX + 0.55, stEndX, decel);
            const z = lerp(GZ + 10.6, stEndZ, decel);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = lerp(Math.PI - 0.12, stEndYaw, decel);
            gaitPh = gaitPhaseForDistance(Math.hypot(x - GX, z - STZ), 1.1);
            applyPose(rig, runPose(gaitPh, 0.55 * (1 - decel)), POSE_IDLE_WAIT, decel);
          } else {
            // Rotate Live Striker -> GK Line #2 via EAST flank
            const x = quadBez(stEndX, GX + 6.2, ROLE_HOMES[2].x, rotT);
            const z = quadBez(stEndZ, GZ + 5.5, ROLE_HOMES[2].z, rotT);
            const tx = quadBez(stEndX, GX + 6.2, ROLE_HOMES[2].x, Math.min(1, rotT + 0.03)) - x;
            const tz = quadBez(stEndZ, GZ + 5.5, ROLE_HOMES[2].z, Math.min(1, rotT + 0.03)) - z;
            const moveYaw = Math.hypot(tx, tz) > 1e-4 ? Math.atan2(tx, tz) : ROLE_HOMES[2].yaw;
            const arriveBlend = smooth((rotT - 0.80) / 0.20);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = angLerp(moveYaw, ROLE_HOMES[2].yaw, arriveBlend);
            gaitPh = gaitPhaseForDistance(quadBezLen(stEndX, stEndZ, GX + 6.2, GZ + 5.5, ROLE_HOMES[2].x, ROLE_HOMES[2].z, rotT));
            gaitBounce = runBounce(gaitPh, 0.7) * (1 - arriveBlend);
            applyPose(rig, runPose(gaitPh, 0.65), POSE_IDLE_WAIT, arriveBlend);
          }
          groundRig(rig, group, 0.002);
        } else if (outcomeIdx === 1) {
          // 50/50 race to penalty spot PZ, striker pokes a low shot at u=0.41..0.46, then peels east
          stEndX = GX + 1.6;
          stEndZ = PZ - 0.6;
          stEndYaw = Math.PI - 0.3;
          if (u < 0.39) {
            const p = smooth((u - 0.05) / 0.34);
            rig.root.position.set(GX, 0, lerp(STZ, PZ + 0.45, p));
            rig.root.rotation.y = Math.PI;
            gaitPh = gaitPhaseForDistance(p * (STZ - (PZ + 0.45)), 0.7);
            gaitBounce = runBounce(gaitPh, 1.0);
            setPose(rig, runPose(gaitPh, 1.0));
          } else if (u < 0.44) {
            const p = smooth((u - 0.39) / 0.05);
            rig.root.position.set(GX, 0, lerp(PZ + 0.45, PZ + 0.15, p));
            rig.root.rotation.y = Math.PI;
            applyPose(rig, POSE_KICK_WINDUP, POSE_KICK_STRIKE, p);
          } else if (u < ROT_START) {
            const p = smooth((u - 0.44) / 0.20);
            rig.root.position.set(lerp(GX, stEndX, p), 0, lerp(PZ + 0.15, stEndZ, p));
            rig.root.rotation.y = lerp(Math.PI, stEndYaw, p);
            applyPose(rig, POSE_KICK_STRIKE, POSE_IDLE_WAIT, p);
          } else {
            const x = quadBez(stEndX, GX + 6.4, ROLE_HOMES[2].x, rotT);
            const z = quadBez(stEndZ, GZ + 6.2, ROLE_HOMES[2].z, rotT);
            const tx = quadBez(stEndX, GX + 6.4, ROLE_HOMES[2].x, Math.min(1, rotT + 0.03)) - x;
            const tz = quadBez(stEndZ, GZ + 6.2, ROLE_HOMES[2].z, Math.min(1, rotT + 0.03)) - z;
            const moveYaw = Math.hypot(tx, tz) > 1e-4 ? Math.atan2(tx, tz) : ROLE_HOMES[2].yaw;
            const arriveBlend = smooth((rotT - 0.80) / 0.20);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = angLerp(moveYaw, ROLE_HOMES[2].yaw, arriveBlend);
            gaitPh = gaitPhaseForDistance(quadBezLen(stEndX, stEndZ, GX + 6.4, GZ + 6.2, ROLE_HOMES[2].x, ROLE_HOMES[2].z, rotT));
            gaitBounce = runBounce(gaitPh, 0.7) * (1 - arriveBlend);
            applyPose(rig, runPose(gaitPh, 0.65), POSE_IDLE_WAIT, arriveBlend);
          }
          groundRig(rig, group, 0.002);
        } else {
          // Ball closer to striker: striker reaches (GX+0.15, GZ+12.8) first, drives shot at u=0.43
          stEndX = GX + 1.3;
          stEndZ = GZ + 11.4;
          stEndYaw = Math.PI - 0.25;
          if (u < 0.37) {
            const p = smooth((u - 0.05) / 0.32);
            rig.root.position.set(lerp(GX, GX + 0.15, p), 0, lerp(STZ, GZ + 12.9, p));
            rig.root.rotation.y = Math.PI;
            gaitPh = gaitPhaseForDistance(p * Math.hypot(0.15, STZ - (GZ + 12.9)), 0.4);
            gaitBounce = runBounce(gaitPh, 0.96);
            setPose(rig, runPose(gaitPh, 0.96));
          } else if (u < 0.42) {
            const p = smooth((u - 0.37) / 0.05);
            rig.root.position.set(GX + 0.15, 0, lerp(GZ + 12.9, GZ + 12.2, p));
            rig.root.rotation.y = Math.PI;
            gaitPh = gaitPhaseForDistance(Math.hypot(0.15, STZ - (GZ + 12.9)), 0.4);
            applyPose(rig, runPose(gaitPh, 0.5), POSE_KICK_WINDUP, p);
          } else if (u < 0.47) {
            const p = snapOut((u - 0.42) / 0.05);
            rig.root.position.set(GX + 0.15, 0, lerp(GZ + 12.2, GZ + 11.8, p));
            rig.root.rotation.y = Math.PI;
            applyPose(rig, POSE_KICK_WINDUP, POSE_KICK_STRIKE, p);
          } else if (u < ROT_START) {
            const p = smooth((u - 0.47) / 0.18);
            rig.root.position.set(lerp(GX + 0.15, stEndX, p), 0, lerp(GZ + 11.8, stEndZ, p));
            rig.root.rotation.y = lerp(Math.PI, stEndYaw, p);
            applyPose(rig, POSE_KICK_STRIKE, POSE_IDLE_WAIT, p);
          } else {
            const x = quadBez(stEndX, GX + 6.4, ROLE_HOMES[2].x, rotT);
            const z = quadBez(stEndZ, GZ + 7.0, ROLE_HOMES[2].z, rotT);
            const tx = quadBez(stEndX, GX + 6.4, ROLE_HOMES[2].x, Math.min(1, rotT + 0.03)) - x;
            const tz = quadBez(stEndZ, GZ + 7.0, ROLE_HOMES[2].z, Math.min(1, rotT + 0.03)) - z;
            const moveYaw = Math.hypot(tx, tz) > 1e-4 ? Math.atan2(tx, tz) : ROLE_HOMES[2].yaw;
            const arriveBlend = smooth((rotT - 0.80) / 0.20);
            rig.root.position.set(x, 0, z);
            rig.root.rotation.y = angLerp(moveYaw, ROLE_HOMES[2].yaw, arriveBlend);
            gaitPh = gaitPhaseForDistance(quadBezLen(stEndX, stEndZ, GX + 6.4, GZ + 7.0, ROLE_HOMES[2].x, ROLE_HOMES[2].z, rotT));
            gaitBounce = runBounce(gaitPh, 0.7) * (1 - arriveBlend);
            applyPose(rig, runPose(gaitPh, 0.65), POSE_IDLE_WAIT, arriveBlend);
          }
          groundRig(rig, group, 0.002);
        }
      } else {
        // ---- WAITING LINE GKs (roles 1, 2, 4, 5) ----
        // Each steps up one role during rotation: 1->0, 2->1, 4->3, 5->4
        const nextRole = role - 1;
        const from = ROLE_HOMES[role];
        const to = ROLE_HOMES[nextRole];
        if (u < ROT_START) {
          rig.root.position.set(from.x, 0, from.z);
          rig.root.rotation.y = from.yaw + Math.sin(t * 1.1 + i * 1.7) * 0.04;
          setPose(rig, POSE_IDLE_WAIT);
        } else {
          const x = lerp(from.x, to.x, rotT);
          const z = lerp(from.z, to.z, rotT);
          const moveYaw = Math.atan2(to.x - from.x, to.z - from.z);
          const arriveBlend = smooth((rotT - 0.72) / 0.28);
          rig.root.position.set(x, 0, z);
          rig.root.rotation.y = angLerp(moveYaw, to.yaw, arriveBlend);
          const walkAmp = Math.sin(rotT * Math.PI) * 0.85;
          gaitPh = gaitPhaseForDistance(rotT * Math.hypot(to.x - from.x, to.z - from.z), i * 0.9);
          gaitBounce = runBounce(gaitPh, walkAmp) * (1 - arriveBlend);
          applyPose(rig, POSE_IDLE_WAIT, runPose(gaitPh, walkAmp), Math.min(1, walkAmp * 2));
        }
        groundRig(rig, group, 0.002);
      }
      if (gaitBounce > 0) {
        rig.root.position.y += gaitBounce;
        rig.shadow.position.y = 0.008 - rig.root.position.y;
      }
    }

    // ---- 3. Live Drill Ball Trajectory ----
    let bx = SX;
    let by = BALL_R;
    let bz = SZ;

    if (u < 0.08) {
      // Resting at coach's feet ready for pass
      bx = SX + 0.35;
      bz = SZ - 0.15;
      by = BALL_R;
    } else if (scored) {
      // GOAL rep: the striker finishes past the keeper's approach into the regulation net,
      // the ball settles against the back net, then rolls back to the coach's stack.
      const startX = SX + 0.35;
      const startZ = SZ - 0.15;
      // Where the finish is struck from, when it is struck, and where it ends up in the net.
      const shotX = outcomeIdx === 0 ? GX + 0.45 : outcomeIdx === 1 ? PX : GX + 0.15;
      const shotZ = outcomeIdx === 0 ? GZ + 9.3 : outcomeIdx === 1 ? PZ + 0.15 : GZ + 11.7;
      const shotU = outcomeIdx === 0 ? 0.42 : outcomeIdx === 1 ? 0.42 : 0.43;
      const arriveU = outcomeIdx === 2 ? 0.37 : shotU;
      const netX = outcomeIdx === 1 ? GX - leadSide * 2.55 : GX + 2.45;
      const netZ = GZ - 1.25;
      const netY = outcomeIdx === 2 ? 0.62 : 0.30;
      const passFromX = outcomeIdx === 2 ? startX : startX;
      if (u < arriveU) {
        const p = snapOut((u - 0.08) / (arriveU - 0.08));
        bx = lerp(passFromX, shotX, p);
        bz = lerp(startZ, outcomeIdx === 2 ? GZ + 12.8 : shotZ, p);
        by = BALL_R;
        ball.rotation.x += 0.22;
      } else if (u < shotU) {
        // Outcome 2: striker's touch before the strike.
        const p = smooth((u - arriveU) / Math.max(1e-3, shotU - arriveU));
        bx = shotX;
        bz = lerp(GZ + 12.8, shotZ, p);
        by = BALL_R;
      } else if (u < shotU + 0.11) {
        const p = (u - shotU) / 0.11;
        bx = lerp(shotX, netX, p);
        bz = lerp(shotZ, netZ, p);
        by = lerp(BALL_R, netY, Math.sin(p * Math.PI * 0.5));
        ball.rotation.x -= 0.55;
      } else if (u < shotU + 0.20) {
        // Drops off the net and settles on the turf inside the goal.
        const p = smooth((u - shotU - 0.11) / 0.09);
        bx = lerp(netX, netX * 0.15 + GX * 0.85, p * 0.35);
        bz = lerp(netZ, GZ - 1.45, p);
        by = lerp(netY, BALL_R, p) + Math.sin(p * Math.PI) * 0.08;
      } else if (u < 0.66) {
        bx = lerp(netX, GX, 0.35);
        bz = GZ - 1.45;
        by = BALL_R;
      } else if (u < 0.90) {
        const p = smooth((u - 0.66) / 0.24);
        bx = lerp(lerp(netX, GX, 0.35), startX, p);
        bz = lerp(GZ - 1.45, startZ, p);
        by = BALL_R;
      } else {
        bx = startX;
        bz = startZ;
        by = BALL_R;
      }
    } else if (outcomeIdx === 0) {
      // Side-slide collect: pass to (GX - 0.3, GZ + 8.6), smothered by GK at u=0.45..0.64, rolled back 0.64..0.88
      const startX = SX + 0.35;
      const startZ = SZ - 0.15;
      const targetX = GX - 0.3;
      const targetZ = GZ + 8.6;
      if (u < 0.45) {
        const p = snapOut((u - 0.08) / 0.37);
        bx = lerp(startX, targetX, p);
        bz = lerp(startZ, targetZ, p);
        by = BALL_R;
        ball.rotation.x += 0.22;
        ball.rotation.z -= 0.18;
      } else if (u < 0.64 && liveGkRig) {
        handPos(liveGkRig.handL, tmpL);
        handPos(liveGkRig.handR, tmpR);
        bx = (tmpL.x + tmpR.x) * 0.5;
        by = Math.max(BALL_R, (tmpL.y + tmpR.y) * 0.5);
        bz = (tmpL.z + tmpR.z) * 0.5;
      } else if (u < 0.88) {
        const p = smooth((u - 0.64) / 0.24);
        bx = lerp(targetX, startX, p);
        bz = lerp(targetZ, startZ, p);
        by = BALL_R;
        ball.rotation.x -= 0.16;
      } else {
        bx = startX;
        bz = startZ;
        by = BALL_R;
      }
    } else if (outcomeIdx === 1) {
      // Spread save: pass to penalty spot (PX, PZ), striker pokes low shot at u=0.42..0.48 into GK spread barrier,
      // deflects cleanly off to side (GX - 2.6, PZ + 0.8) with a soft bounce, then returns to coach.
      const startX = SX + 0.35;
      const startZ = SZ - 0.15;
      const saveX = GX + leadSide * 0.10;
      const saveZ = PZ - 1.32;
      const deflectX = GX - 2.6 * leadSide;
      const deflectZ = PZ + 0.85;
      if (u < 0.42) {
        const p = snapOut((u - 0.08) / 0.34);
        bx = lerp(startX, PX, p);
        bz = lerp(startZ, PZ, p);
        by = BALL_R;
        ball.rotation.x += 0.24;
        ball.rotation.z -= 0.16;
      } else if (u < 0.48) {
        const p = (u - 0.42) / 0.06;
        bx = lerp(PX, saveX, p);
        bz = lerp(PZ, saveZ, p);
        by = lerp(BALL_R, 0.22, p);
        ball.rotation.x -= 0.42;
      } else if (u < 0.72) {
        const p = smooth((u - 0.48) / 0.24);
        bx = lerp(saveX, deflectX, p);
        bz = lerp(saveZ, deflectZ, p);
        const bounce = p < 0.45 ? Math.sin((p / 0.45) * Math.PI) * 0.26 : 0;
        by = BALL_R + bounce;
        ball.rotation.z += 0.22 * (1 - p);
      } else if (u < 0.90) {
        const p = smooth((u - 0.72) / 0.18);
        bx = lerp(deflectX, startX, p);
        bz = lerp(deflectZ, startZ, p);
        by = BALL_R;
      } else {
        bx = startX;
        bz = startZ;
        by = BALL_R;
      }
    } else {
      // Set save: pass deeper to striker at (GX+0.15, GZ+12.8), striker takes touch & shoots at u=0.43..0.50,
      // GK catches cleanly in low set stance at u=0.50..0.64, rolls back 0.64..0.88.
      const startX = SX + 0.35;
      const startZ = SZ - 0.15;
      const touchX = GX + 0.15;
      const touchZ = GZ + 12.8;
      const shotZ = GZ + 11.7;
      const saveX = GX + 0.05;
      const saveZ = GZ + 5.95;
      if (u < 0.37) {
        const p = snapOut((u - 0.08) / 0.29);
        bx = lerp(startX, touchX, p);
        bz = lerp(startZ, touchZ, p);
        by = BALL_R;
        ball.rotation.x += 0.22;
      } else if (u < 0.43) {
        const p = smooth((u - 0.37) / 0.06);
        bx = touchX;
        bz = lerp(touchZ, shotZ, p);
        by = BALL_R;
      } else if (u < 0.50) {
        const p = (u - 0.43) / 0.07;
        bx = lerp(touchX, saveX, p);
        bz = lerp(shotZ, saveZ, p);
        by = lerp(BALL_R, 0.74, Math.sin(p * Math.PI * 0.5));
        ball.rotation.x -= 0.48;
      } else if (u < 0.64 && liveGkRig) {
        handPos(liveGkRig.handL, tmpL);
        handPos(liveGkRig.handR, tmpR);
        bx = (tmpL.x + tmpR.x) * 0.5;
        by = Math.max(BALL_R, (tmpL.y + tmpR.y) * 0.5);
        bz = (tmpL.z + tmpR.z) * 0.5;
      } else if (u < 0.88) {
        const p = smooth((u - 0.64) / 0.24);
        bx = lerp(saveX, startX, p);
        bz = lerp(saveZ, startZ, p);
        by = BALL_R;
      } else {
        bx = startX;
        bz = startZ;
        by = BALL_R;
      }
    }

    ball.position.set(bx, by, bz);
    ballShadow.position.set(bx, 0.008, bz);
    const sScale = Math.max(0.55, 1 - (by - BALL_R) * 0.35);
    ballShadow.scale.setScalar(sScale);
  };

  // Initialize cleanly at t = 0
  update(0);

  return {
    group,
    update,
    setTimeOverride: (t: number | null) => {
      timeOverride = t;
      if (t !== null) update(t);
    },
    getState: () => lastState,
    goalGroup,
    coach: coach.root,
    keepers: keepers.map((k) => k.root),
    ball,
  };
}
