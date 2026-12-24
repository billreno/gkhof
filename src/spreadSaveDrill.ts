import * as THREE from "three";
import { buildKeeperMesh } from "./gkWarsMatch3d";
import { gkWarsWoodMaterial } from "./woodFigure";
import { createSoccerBall } from "./soccerBall";

/**
 * Spread-save goalkeeper training pair positioned on the open grass behind the
 * Katie Meyer bench (completely unrelated to the bench memorial; just a wide,
 * clear lawn pocket with great sightlines from the main walkway).
 *
 * Two independent stations, each with:
 *  - a small portable training goal (2.60 m wide x 1.60 m tall x 1.10 m deep)
 *  - one goalkeeper working on the classic spread save ("FIG. 1 — THE SPREAD SAVE"):
 *      straight lead leg parallel to ground with toe up, back knee tucked in covering
 *      the 5-hole with back foot fanned wide, hips low, shoulders forward, arms wide
 *      with palms facing the shooter
 *  - one coach gently underhand-tossing balls to her and retrieving them
 *
 * Station 1: GK starts on her knees and breaks out into the spread save.
 * Station 2: GK starts on her feet in a low athletic squatting stance and breaks out
 *            into the spread save.
 */

const KEEPER_WORLD_SCALE = 1.045 * 1.15; // 1.20175, matches GK Wars & side-volley keepers
const BALL_R = 0.11;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Explosive ease-out: leaves the ready stance at full speed and settles crisply into the save. */
const snapOut = (v: number) => {
  const t = clamp01(v);
  return 1 - Math.pow(1 - t, 2.6);
};

// GK spread-save timing as fractions of each station's cycle (ball arrives at u = 0.50).
const DROP_START = 0.415;
const DROP_DUR = 0.075; // ends at 0.49, just before the ball reaches the seated spread
const RECOVER_START = 0.65;
const RECOVER_DUR = 0.25;

// Tossed ball flight ~2.5x faster (Billy t807u): same arrival at the spread (u = 0.50), later release.
const TOSS_RELEASE = 0.444; // flight 0.084 -> 0.056 of the cycle: 50% faster (Billy t836u)
const TOSS_SHIFT = TOSS_RELEASE - 0.29; // coach wind-up / release swing delayed to match the later release
const TOSS_ARC = 0.26;

export const SPREAD_DRILL_STATIONS = [
  {
    name: "spread-station-kneeling",
    startPose: "kneeling" as const,
    goalX: 26.2,
    goalZ: 44.2,
    gkX: 25.25,
    gkZ: 44.2,
    coachX: 20.25,
    coachZ: 44.2,
    jersey: 0x19b8a6,
    shorts: 0x1c263b,
    number: 1,
    coachTop: 0x365947,
    coachShorts: 0x4a463d,
    period: 5.8,
    offset: 0.0,
  },
  {
    name: "spread-station-squatting",
    startPose: "squatting" as const,
    goalX: 26.2,
    goalZ: 49.4,
    gkX: 25.25,
    gkZ: 49.4,
    coachX: 20.25,
    coachZ: 49.4,
    jersey: 0xe84855,
    shorts: 0x1f2433,
    number: 13,
    coachTop: 0x2b4570,
    coachShorts: 0x5a5347,
    period: 6.2,
    offset: 2.7,
  },
] as const;

export const MINI_GOAL = { width: 2.6, height: 1.6, depth: 1.1 } as const;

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

type StationState = {
  cfg: (typeof SPREAD_DRILL_STATIONS)[number];
  gk: RigJoints;
  coach: RigJoints;
  ball: THREE.Mesh;
  ballShadow: THREE.Mesh;
  goalGroup: THREE.Group;
  lastTossHandPos: THREE.Vector3;
  lastSavePos: THREE.Vector3;
  lastDeflectPos: THREE.Vector3;
};

export type SpreadDrillHandle = {
  group: THREE.Group;
  update: (time: number) => void;
  stations: readonly {
    name: string;
    startPose: "kneeling" | "squatting";
    gkRoot: THREE.Group;
    coachRoot: THREE.Group;
    ball: THREE.Mesh;
    goalGroup: THREE.Group;
    gkHandL: THREE.Object3D;
    gkHandR: THREE.Object3D;
    coachHandR: THREE.Object3D;
    gkShinL: THREE.Group;
    gkShinR: THREE.Group;
    period: number;
    offset: number;
  }[];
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

/** Build a small portable goalkeeper training goal facing local -x (back net extends to +x). */
function buildMiniGoal(netMat: THREE.Material): THREE.Group {
  const goal = new THREE.Group();
  goal.name = "spread-mini-goal";
  const postMat = new THREE.MeshBasicMaterial({ color: 0xf7f6f0 });
  const baseMat = new THREE.MeshBasicMaterial({ color: 0x3b424c });
  const hw = MINI_GOAL.width / 2;
  const gh = MINI_GOAL.height;
  const gd = MINI_GOAL.depth;
  const gtop = 0.42;
  const pr = 0.036;

  const bar = (a: THREE.Vector3, b: THREE.Vector3, r = pr, mat: THREE.Material = postMat) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    goal.add(m);
  };
  const netPanel = (pts: THREE.Vector3[]) => {
    const [a, b, , d] = pts;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
    const u = a.distanceTo(b) * 3.6;
    const v = a.distanceTo(d) * 3.6;
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    goal.add(new THREE.Mesh(geo, netMat));
  };

  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const sz of [-1, 1]) {
    bar(V(0, 0, sz * hw), V(0, gh, sz * hw));
    bar(V(0, gh, sz * hw), V(gtop, gh, sz * hw), pr * 0.7);
    bar(V(gtop, gh, sz * hw), V(gd, 0.02, sz * hw), pr * 0.7, baseMat);
    bar(V(0, 0.02, sz * hw), V(gd, 0.02, sz * hw), pr * 0.65, baseMat);
  }
  bar(V(0, gh, -hw), V(0, gh, hw));
  bar(V(gd, 0.02, -hw), V(gd, 0.02, hw), pr * 0.65, baseMat);

  netPanel([V(0, gh, -hw), V(0, gh, hw), V(gtop, gh, hw), V(gtop, gh, -hw)]);
  netPanel([V(gd, 0.02, -hw), V(gd, 0.02, hw), V(gtop, gh, hw), V(gtop, gh, -hw)]);
  for (const sz of [-1, 1]) {
    netPanel([V(0, 0.02, sz * hw), V(gd, 0.02, sz * hw), V(gtop, gh, sz * hw), V(0, gh, sz * hw)]);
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
    // Coaches wear plain training polo + shorts (no jersey numbers, bare turned-wood hands instead of GK gloves).
    const woodMat = gkWarsWoodMaterial();
    const frontNum = km.body.getObjectByName("kitNumberFront");
    const backNum = km.body.getObjectByName("kitNumberBack");
    if (frontNum) frontNum.visible = false;
    if (backNum) backNum.visible = false;
    for (const elbow of [km.elbowL, km.elbowR]) {
      for (const ch of [...elbow.children]) {
        const m = ch as THREE.Mesh;
        if (!m.isMesh) continue;
        // Replace padded white gloves & wrist straps with clean rounded wood hands
        if (m.name === "keeperGloveL" || m.name === "keeperGloveR") {
          m.material = woodMat;
          m.scale.set(0.58, 0.72, 0.52);
        } else if (m.position.y < -0.19) {
          m.visible = false;
        }
      }
    }
  }

  // Group legs + shorts under hips for independent hip rotation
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

// Key sample points in knee-local and pelvis-local space for exact zero-penetration ground locking.
const KNEE_SAMPLE_PTS = [
  // Shoe bottom corners (shoe box: 0.09 x 0.06 x 0.19 centered at (0, -0.28, 0.035))
  new THREE.Vector3(-0.045, -0.31, -0.06),
  new THREE.Vector3(0.045, -0.31, -0.06),
  new THREE.Vector3(-0.045, -0.31, 0.13),
  new THREE.Vector3(0.045, -0.31, 0.13),
  // Shoe top front (matters when kneeling with toes trailing behind)
  new THREE.Vector3(0, -0.25, 0.13),
  // Knee sphere bottom / front / sides (radius 0.054 at knee origin)
  new THREE.Vector3(0, -0.054, 0),
  new THREE.Vector3(0, 0, 0.054),
  new THREE.Vector3(-0.054, 0, 0),
  new THREE.Vector3(0.054, 0, 0),
  // Mid-shin sides
  new THREE.Vector3(0, -0.15, 0.048),
  new THREE.Vector3(0, -0.15, -0.048),
];
const PELVIS_SAMPLE_PTS = [
  new THREE.Vector3(0, 0.50, 0),
  new THREE.Vector3(-0.12, 0.50, 0),
  new THREE.Vector3(0.12, 0.50, 0),
];
const _tmpP = new THREE.Vector3();

/** Shift rig.root.position.y so the lowest point of both legs + pelvis rests cleanly at targetY (never sinking < 0). */
function groundRig(rig: RigJoints, container: THREE.Object3D, targetY = 0.002): void {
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
  if (Number.isFinite(minY)) {
    rig.root.position.y = targetY - minY;
    // Keep contact shadow glued to grass regardless of root.position.y
    rig.shadow.position.y = 0.008 - rig.root.position.y;
    rig.root.updateMatrixWorld(true);
  }
}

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

// Station 1 start: kneeling upright on both knees, shins trailing back along the grass, gloves ready.
const POSE_KNEELING: PoseVec = {
  bodyRx: 0.12,
  bodyRy: 0,
  bodyRz: 0,
  thighL: [0.06, 0, -0.10],
  shinL: [1.50, 0, 0],
  thighR: [0.06, 0, 0.10],
  shinR: [1.50, 0, 0],
  armL: [-0.52, 0, -0.34],
  foreL: [-0.88, 0, 0],
  armR: [-0.52, 0, 0.34],
  foreR: [-0.88, 0, 0],
};

// Station 2 start: on her feet in a low athletic squatting ready position.
const POSE_SQUATTING: PoseVec = {
  bodyRx: 0.34,
  bodyRy: 0,
  bodyRz: 0,
  thighL: [-0.90, 0, -0.18],
  shinL: [1.34, 0, 0],
  thighR: [-0.90, 0, 0.18],
  shinR: [1.34, 0, 0],
  armL: [-0.62, 0, -0.40],
  foreL: [-0.78, 0, 0],
  armR: [-0.62, 0, 0.40],
  foreR: [-0.78, 0, 0],
};

/**
 * FIG. 1 — THE SPREAD SAVE (from public/art/hof-spread-alpha.png):
 * Seated finish (Billy t748u reference photo): the keeper ends sitting flat on the turf.
 *  - leadSide = +1: right leg (+x) extended nearly straight out wide along the ground, toe up;
 *                   left leg (-x) bent with the knee low on the turf and the shin + foot
 *                   fanned out wide to the side along the grass, sealing the low corner.
 *  - leadSide = -1: mirror image.
 *  - Seat flush on the grass, torso upright with a slight forward lean, both arms flung wide.
 */
function spreadSavePose(leadSide: 1 | -1): PoseVec {
  // Straight lead leg out wide along the turf, foot rolled so the toe points up.
  const leadThigh: [number, number, number] = [-0.10, 0, leadSide * 1.52];
  const leadShin: [number, number, number] = [0, leadSide * 1.57, 0];
  // Back leg: knee out to the opposite side and slightly forward, bent ~98°, lower leg fanned out wide along the grass.
  // Thigh angled out and forward so the knee sits ahead of the hip and the knee can bend naturally (~98°).
  const backThigh: [number, number, number] = [-0.465, leadSide * 0.712, -leadSide * 1.295];
  // Shin + foot fan outward and slightly forward along the turf (Billy t787u), not folded back behind the hip.
  // Shin folds back from the forward knee and fans out to the side along the turf (Billy t787u + t807u):
  // bent knee, seated, foot out wide rather than a straight-legged split.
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

export function buildSpreadSaveDrills(parent: THREE.Object3D): SpreadDrillHandle {
  const group = new THREE.Group();
  group.name = "spreadSaveDrills";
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

  const states: StationState[] = [];

  for (const cfg of SPREAD_DRILL_STATIONS) {
    const goalGroup = buildMiniGoal(netMat);
    goalGroup.position.set(cfg.goalX, 0, cfg.goalZ);
    group.add(goalGroup);

    const gk = makeFigureRig(cfg.jersey, cfg.shorts, cfg.number, false, shadowM, group);
    gk.root.position.set(cfg.gkX, 0, cfg.gkZ);
    gk.root.rotation.y = -Math.PI / 2; // facing -x (toward coach & walkway)

    const coach = makeFigureRig(cfg.coachTop, cfg.coachShorts, 0, true, shadowM, group);
    coach.root.position.set(cfg.coachX, 0, cfg.coachZ);
    coach.root.rotation.y = Math.PI / 2; // facing +x (toward GK)

    const ball = createSoccerBall(BALL_R, "spreadDrillBall");
    group.add(ball);

    const ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), shadowM);
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.008;
    group.add(ballShadow);

    states.push({
      cfg,
      gk,
      coach,
      ball,
      ballShadow,
      goalGroup,
      lastTossHandPos: new THREE.Vector3(cfg.coachX + 0.3, 0.85, cfg.coachZ),
      lastSavePos: new THREE.Vector3(cfg.gkX - 0.55, 0.22, cfg.gkZ),
      lastDeflectPos: new THREE.Vector3(cfg.gkX - 1.9, BALL_R, cfg.gkZ),
    });
  }

  const handPos = (obj: THREE.Object3D, out: THREE.Vector3) => {
    obj.updateWorldMatrix(true, false);
    obj.getWorldPosition(out);
    group.worldToLocal(out);
    return out;
  };

  const tmpH = new THREE.Vector3();
  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();

  const update = (time: number) => {
    for (const st of states) {
      const { cfg, gk, coach, ball, ballShadow } = st;
      const tt = Math.max(0, time + cfg.offset);
      const rep = Math.floor(tt / cfg.period);
      const u = (tt / cfg.period) % 1;
      const leadSide: 1 | -1 = rep % 2 === 0 ? 1 : -1;
      const startPose = cfg.startPose === "kneeling" ? POSE_KNEELING : POSE_SQUATTING;
      const targetSpread = leadSide > 0 ? POSE_SPREAD_R : POSE_SPREAD_L;

      // ---- GK timeline ----
      // u 0.00..DROP_START: ready in starting pose (kneeling or squatting), slight attentive breathing
      // DROP_START..+DROP_DUR: quick explosive drop (~0.55 m toward coach) into the seated spread save
      // ...RECOVER_START: hold the seated spread as ball hits barrier & deflects
      // RECOVER_START..+RECOVER_DUR: recover smoothly back to starting spot & starting stance
      // ..1.00: settled back in starting stance
      // Quick, snappy drop: fast reaction out of the ready stance, decelerating crisply into the seat.
      const spreadOut = snapOut((u - DROP_START) / DROP_DUR);
      const recover = smooth((u - RECOVER_START) / RECOVER_DUR);
      const spreadAmt = spreadOut * (1 - recover);

      // Slight lateral shift toward the ball side + forward attack angle (0.55 m toward coach = -x)
      const fwdStep = 0.55 * spreadAmt;
      const latShift = leadSide * 0.16 * spreadAmt;
      gk.root.position.set(cfg.gkX - fwdStep, 0, cfg.gkZ + latShift);
      gk.root.rotation.y = -Math.PI / 2;

      applyPose(gk, startPose, targetSpread, spreadAmt);
      // Subtle ready breathing when settled
      if (spreadAmt < 0.05) {
        const b = Math.sin(time * 2.4 + cfg.offset) * 0.025;
        gk.body.rotation.x += b;
      }
      groundRig(gk, group, 0.008);

      // ---- Coach timeline ----
      // u 0.00..0.14: holding ball ready at waist
      // u 0.14..0.26: backswing for gentle underhand toss
      // u 0.26..0.34: forward underhand toss release at u = 0.30
      // u 0.34..0.72: watch GK make spread save & ball deflect back
      // u 0.72..0.88: step slightly forward, bend to scoop ball at u = 0.84
      // u 0.88..1.00: step back to ready stance holding ball
      const tossBack = smooth((u - 0.12 - TOSS_SHIFT) / 0.10) * (1 - smooth((u - 0.22 - TOSS_SHIFT) / 0.06));
      const tossFwd = smooth((u - 0.22 - TOSS_SHIFT) / 0.09) * (1 - smooth((u - 0.36 - TOSS_SHIFT) / 0.14));
      const scoopStep = smooth((u - 0.70) / 0.12) * (1 - smooth((u - 0.88) / 0.10));
      const scoopBend = smooth((u - 0.76) / 0.08) * (1 - smooth((u - 0.86) / 0.09));

      const coachX = cfg.coachX + 0.35 * tossFwd + 0.65 * scoopStep;
      coach.root.position.set(coachX, 0, cfg.coachZ + leadSide * 0.12 * scoopStep);
      coach.root.rotation.y = Math.PI / 2;

      coach.body.rotation.set(0.08 + 0.16 * tossFwd + 0.55 * scoopBend, -0.10 * tossBack + 0.12 * tossFwd, 0);
      coach.hips.rotation.set(0, 0, 0);
      // Athletic stance / step on toss & scoop
      coach.thighL.rotation.set(-0.26 * tossFwd - 0.35 * scoopBend, 0, -0.06);
      coach.shinL.rotation.set(0.32 * tossFwd + 0.65 * scoopBend, 0, 0);
      coach.thighR.rotation.set(0.18 * tossFwd - 0.30 * scoopBend, 0, 0.06);
      coach.shinR.rotation.set(0.22 * tossFwd + 0.55 * scoopBend, 0, 0);

      // Right arm does the gentle underhand toss; both arms scoop on retrieval
      const rArmRx = -0.35 + 0.75 * tossBack - 0.85 * tossFwd - 0.55 * scoopBend;
      const lArmRx = -0.25 - 0.25 * tossFwd - 0.65 * scoopBend;
      coach.armR.rotation.set(rArmRx, 0, 0.14);
      coach.foreR.rotation.set(-0.45 * (1 - tossFwd * 0.5) - 0.25 * scoopBend, 0, 0);
      coach.armL.rotation.set(lArmRx, 0, -0.14);
      coach.foreL.rotation.set(-0.35 - 0.30 * scoopBend, 0, 0);
      groundRig(coach, group, 0.006);

      // ---- Ball trajectory ----
      const uRelease = TOSS_RELEASE;
      const uSave = 0.50;
      const uSettle = 0.72;
      const uScoop = 0.84;

      // Coach tossing hand position
      handPos(coach.handR, tmpH);
      // Add slight palm offset forward so ball sits on the hand cleanly
      tmpH.x += 0.06;
      tmpH.y += 0.03;

      // Target save point right in front of the GK's low spread barrier (lead shin / lower body)
      const saveX = cfg.gkX - 0.55 - 0.22;
      const saveZ = cfg.gkZ + leadSide * 0.28;
      const saveY = 0.24;

      // Where the saved ball deflects & rolls back toward coach
      const deflectX = cfg.coachX + 1.05;
      const deflectZ = cfg.coachZ + leadSide * 0.15;

      if (u < uRelease) {
        ball.position.copy(tmpH);
        st.lastTossHandPos.copy(tmpH);
      } else if (u < uSave) {
        // Gentle underhand toss from coach hand to GK's low spread save barrier
        const m = (u - uRelease) / (uSave - uRelease);
        tmpStart.copy(st.lastTossHandPos);
        tmpEnd.set(saveX, saveY, saveZ);
        ball.position.lerpVectors(tmpStart, tmpEnd, m);
        // Crisp underhand toss arc (quicker, flatter than the old slow lob)
        ball.position.y = lerp(tmpStart.y, tmpEnd.y, m) + Math.sin(m * Math.PI) * TOSS_ARC;
        ball.rotation.z -= 0.12;
        st.lastSavePos.copy(tmpEnd);
      } else if (u < uSettle) {
        // Blocked by GK spread barrier -> soft deflection & 1 small bounce rolling back toward coach
        const m = (u - uSave) / (uSettle - uSave);
        tmpStart.copy(st.lastSavePos);
        tmpEnd.set(deflectX, BALL_R, deflectZ);
        ball.position.lerpVectors(tmpStart, tmpEnd, smooth(m));
        const bounce = m < 0.55 ? Math.sin((m / 0.55) * Math.PI) * 0.28 : Math.sin(((m - 0.55) / 0.45) * Math.PI) * 0.08;
        ball.position.y = Math.max(BALL_R, lerp(tmpStart.y, BALL_R, Math.min(1, m * 1.4)) + bounce);
        ball.rotation.z += 0.18;
        st.lastDeflectPos.copy(tmpEnd);
      } else if (u < uScoop) {
        // Ball rolls gently into coach's scoop reach
        const m = (u - uSettle) / (uScoop - uSettle);
        ball.position.lerpVectors(st.lastDeflectPos, tmpH, smooth(m));
        ball.position.y = Math.max(BALL_R, ball.position.y);
      } else {
        // Coach holds ball ready for next toss
        ball.position.copy(tmpH);
      }

      ballShadow.position.set(ball.position.x, 0.008, ball.position.z);
      const sScale = Math.max(0.55, 1 - (ball.position.y - BALL_R) * 0.22);
      ballShadow.scale.setScalar(sScale);
    }
  };

  update(0);

  return {
    group,
    update,
    stations: states.map((s) => ({
      name: s.cfg.name,
      startPose: s.cfg.startPose,
      gkRoot: s.gk.root,
      coachRoot: s.coach.root,
      ball: s.ball,
      goalGroup: s.goalGroup,
      gkHandL: s.gk.handL,
      gkHandR: s.gk.handR,
      coachHandR: s.coach.handR,
      gkShinL: s.gk.shinL,
      gkShinR: s.gk.shinR,
      period: s.cfg.period,
      offset: s.cfg.offset,
    })),
  };
}
