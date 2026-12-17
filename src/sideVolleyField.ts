import * as THREE from "three";

/**
 * Second outdoor training field, to the LEFT of the existing training pitch as
 * seen looking out through the gallery glass, with four pairs of goalkeepers
 * working on partner side volleys.
 *
 * Self-contained, like landscape.ts: builds in the outdoor local frame used by
 * placeGlassWall() (origin = right-wall point at the middle of the glass,
 * local +z outward through the glass, local +x along the wall toward increasing
 * s). Looking out along local +z, the viewer's left is local +x, so the new
 * field sits on the +x side of the existing pitch (which spans local x -35..5).
 *
 *   import { buildSideVolleyField } from "./sideVolleyField";
 *   scene.add(buildSideVolleyField());
 *
 * The animation runs on its own requestAnimationFrame loop.
 */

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
const pulse = (u: number, a: number, b: number, c: number, d: number) => smooth((u - a) / (b - a)) * (1 - smooth((u - c) / (d - c)));

// Field placement in the outdoor local frame.
const FX0 = 27.0; // near (right) edge; leaves a clear grass buffer past the existing pitch edge (x 5.1) and the garden trees at x 15 / 20
const FX1 = 65.0;
const FZ0 = 24.0;
const FZ1 = 43.0;
const FCX = (FX0 + FX1) / 2;
const FCZ = (FZ0 + FZ1) / 2;

const TURF = 0x86b36e;
const STRIPE = 0x97bf80;
const LINE = 0xf4f1e6;

type Keeper = {
  root: THREE.Group;
  body: THREE.Group; // leans forward (x) and sideways (z)
  hips: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  thighL: THREE.Group;
  thighR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  foot: 1 | -1; // +1 right-footed, -1 left-footed
  home: THREE.Vector3; // standing spot
  dir: THREE.Vector3; // unit vector toward the partner
  side: THREE.Vector3; // unit vector to the keeper's right
  phase: number;
};

function soccerBallTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 128;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#faf9f4";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#222224";
  const spots: [number, number][] = [
    [0.1, 0.3], [0.35, 0.62], [0.6, 0.28], [0.85, 0.66], [0.22, 0.85], [0.72, 0.88], [0.48, 0.08], [0.95, 0.2],
  ];
  for (const [u, v] of spots) {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const x = u * W + Math.cos(a) * 11;
      const y = v * H + Math.sin(a) * 11;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  }
  g.strokeStyle = "rgba(60,60,60,0.55)";
  g.lineWidth = 1.5;
  for (const [u, v] of spots) {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5 + Math.PI / 5;
      g.beginPath();
      g.moveTo(u * W + Math.cos(a) * 12, v * H + Math.sin(a) * 12);
      g.lineTo(u * W + Math.cos(a) * 30, v * H + Math.sin(a) * 30);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
  g.fillRect(0, 0, W_(N), N);
  return new THREE.CanvasTexture(cv);
}
const W_ = (n: number) => n;

export function buildSideVolleyField(): THREE.Group {
  const frame = defaultFrame();
  const root = new THREE.Group();
  root.name = "sideVolleyField";
  root.position.set(frame.origin.x, 0, frame.origin.z);
  root.rotation.y = frame.yaw;

  const flat = (color: number) => new THREE.MeshBasicMaterial({ color });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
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

  // ---- Field surface: slightly wider mown surround, then the pitch. ----
  const surround = ground(new THREE.PlaneGeometry(FX1 - FX0 + 4, FZ1 - FZ0 + 4), flat(0x8fb877), FCX, -0.014, FCZ);
  void surround;
  ground(new THREE.PlaneGeometry(FX1 - FX0, FZ1 - FZ0), flat(TURF), FCX, -0.01, FCZ);
  const stripeM = flat(STRIPE);
  const nStripes = 8;
  const sw = (FX1 - FX0 - 2) / nStripes;
  for (let i = 0; i < nStripes; i += 2) {
    ground(new THREE.PlaneGeometry(sw, FZ1 - FZ0 - 1), stripeM, FX0 + 1 + (i + 0.5) * sw, -0.008, FCZ);
  }
  const lineM = flat(LINE);
  const LW = 0.14;
  const rect = (x0: number, x1: number, z0: number, z1: number) => {
    ground(new THREE.PlaneGeometry(x1 - x0 + LW, LW), lineM, (x0 + x1) / 2, -0.004, z0);
    ground(new THREE.PlaneGeometry(x1 - x0 + LW, LW), lineM, (x0 + x1) / 2, -0.004, z1);
    ground(new THREE.PlaneGeometry(LW, z1 - z0), lineM, x0, -0.004, (z0 + z1) / 2);
    ground(new THREE.PlaneGeometry(LW, z1 - z0), lineM, x1, -0.004, (z0 + z1) / 2);
  };
  rect(FX0 + 1, FX1 - 1, FZ0 + 1, FZ1 - 1); // touchlines + goal lines
  ground(new THREE.PlaneGeometry(LW, FZ1 - FZ0 - 2), lineM, FCX, -0.004, FCZ); // halfway line
  const circle = ground(new THREE.RingGeometry(3.0, 3.14, 48), lineM, FCX, -0.003, FCZ);
  void circle;
  ground(new THREE.CircleGeometry(0.18, 12), lineM, FCX, -0.003, FCZ);
  // Penalty areas and goal areas on the two goal lines (x ends).
  for (const s of [-1, 1] as const) {
    const gx = s < 0 ? FX0 + 1 : FX1 - 1;
    const pd = 5.2;
    const px = gx + s * -pd;
    ground(new THREE.PlaneGeometry(pd, LW), lineM, (gx + px) / 2, -0.004, FCZ - 6.2);
    ground(new THREE.PlaneGeometry(pd, LW), lineM, (gx + px) / 2, -0.004, FCZ + 6.2);
    ground(new THREE.PlaneGeometry(LW, 12.4), lineM, px, -0.004, FCZ);
    const gd = 2.0;
    const qx = gx - s * gd;
    ground(new THREE.PlaneGeometry(gd, LW), lineM, (gx + qx) / 2, -0.004, FCZ - 3.0);
    ground(new THREE.PlaneGeometry(gd, LW), lineM, (gx + qx) / 2, -0.004, FCZ + 3.0);
    ground(new THREE.PlaneGeometry(LW, 6.0), lineM, qx, -0.004, FCZ);
    ground(new THREE.CircleGeometry(0.14, 10), lineM, gx - s * 3.6, -0.003, FCZ);
  }
  // Small training goals on the goal lines, matching the existing pitch's white goals.
  const postM = flat(0xf7f6f1);
  for (const s of [-1, 1] as const) {
    const gx = s < 0 ? FX0 + 1 : FX1 - 1;
    const goal = new THREE.Group();
    goal.position.set(gx, 0, FCZ);
    root.add(goal);
    const GW = 5.0;
    const GH = 2.0;
    for (const dz of [-GW / 2, GW / 2]) {
      add(new THREE.CylinderGeometry(0.06, 0.06, GH, 8), postM, 0, GH / 2, dz, goal);
    }
    const bar = add(new THREE.CylinderGeometry(0.06, 0.06, GW + 0.12, 8), postM, 0, GH, 0, goal);
    bar.rotation.x = Math.PI / 2;
    const netM = new THREE.MeshBasicMaterial({ color: 0xf2f2ea, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    const back = add(new THREE.PlaneGeometry(GW, GH * 0.95), netM, -s * 1.2, GH * 0.45, 0, goal);
    back.rotation.y = Math.PI / 2;
    for (const dz of [-GW / 2, GW / 2]) {
      add(new THREE.PlaneGeometry(1.2, GH * 0.95), netM, -s * 0.6, GH * 0.45, dz, goal);
    }
  }
  // Corner cones, a small goalkeeper-training touch.
  const coneM = flat(0xf08a2a);
  for (const x of [FX0 + 1, FX1 - 1]) for (const z of [FZ0 + 1, FZ1 - 1]) add(new THREE.ConeGeometry(0.16, 0.42, 8), coneM, x, 0.21, z);

  // ---- Keepers ----
  const skinTones = [0xf1c9a5, 0xc68c62, 0x8d5a3b, 0xe8b48c, 0xa8714e, 0xf3d2b5, 0x6f4630, 0xd9a077];
  const hairTones = [0x3a2a22, 0x1f1a17, 0x6b4a2e, 0x2a2420, 0x4a3328, 0x8a6a3e, 0x1a1614, 0x5a3b24];
  const jerseys = [0x9be22d, 0xff7a1a, 0x2fd0c4, 0xff5fa2, 0xffd23a, 0x7b5cff, 0xff4b3a, 0x3aa0ff];
  const shadowTex = softShadowTexture();
  const shadowM = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

  const limb = (r0: number, r1: number, len: number) => new THREE.CapsuleGeometry(r1, Math.max(0.01, len - r1), 3, 10);
  void limb;

  const makeKeeper = (x: number, z: number, seed: number, foot: 1 | -1, faceDir: THREE.Vector3): Keeper => {
    const S = 2.3;
    const r = new THREE.Group();
    r.position.set(x, 0, z);
    r.scale.setScalar(S);
    r.rotation.y = Math.atan2(faceDir.x, faceDir.z);
    root.add(r);
    const skin = flat(skinTones[seed % skinTones.length]);
    const shirt = flat(jerseys[seed % jerseys.length]);
    const shorts = flat(0x23283a);
    const sock = flat(0xe9e6dc);
    const shoe = flat(0x1c1a18);
    const hair = flat(hairTones[seed % hairTones.length]);
    const glove = flat(0xf7f4ea);

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), shadowM);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.004 / S;
    r.add(sh);

    const hipY = 0.56;
    const body = new THREE.Group();
    body.position.y = hipY;
    r.add(body);
    const hips = new THREE.Group();
    body.add(hips);

    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), shorts);
    pelvis.scale.set(0.135, 0.08, 0.095);
    pelvis.position.y = -0.01;
    hips.add(pelvis);
    const shortsM = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0, -0.2], [0.15, -0.2], [0.152, -0.17], [0.145, -0.06], [0.138, 0.04], [0.1, 0.07], [0, 0.07]].map(
          ([a, b]) => new THREE.Vector2(Math.max(0.0005, a), b),
        ),
        18,
      ),
      shorts,
    );
    shortsM.scale.z = 0.72;
    hips.add(shortsM);

    const mkLeg = (sx: number) => {
      const thigh = new THREE.Group();
      thigh.position.set(sx * 0.07, 0, 0);
      hips.add(thigh);
      const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 3, 10), shorts);
      th.position.y = -0.14;
      thigh.add(th);
      const shin = new THREE.Group();
      shin.position.y = -0.27;
      thigh.add(shin);
      const sn = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.17, 3, 10), sock);
      sn.position.y = -0.12;
      shin.add(sn);
      const ft = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), shoe);
      ft.scale.set(0.055, 0.035, 0.085);
      ft.position.set(0, -0.25, 0.03);
      shin.add(ft);
      return { thigh, shin };
    };
    const L = mkLeg(-1);
    const R = mkLeg(1);

    const torso = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0, -0.03], [0.13, -0.03], [0.135, 0.02], [0.138, 0.18], [0.145, 0.34], [0.14, 0.42], [0.1, 0.47], [0.05, 0.49], [0, 0.49]].map(
          ([a, b]) => new THREE.Vector2(Math.max(0.0005, a), b),
        ),
        18,
      ),
      shirt,
    );
    torso.scale.z = 0.68;
    body.add(torso);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), skin);
    neck.position.y = 0.5;
    body.add(neck);
    const headY = 0.64;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin);
    head.scale.set(0.95, 1.08, 1.0);
    head.position.y = headY;
    body.add(head);
    const style = seed % 4;
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * (style === 0 ? 0.46 : 0.56)), hair);
    hairCap.scale.set(0.13, 0.15, 0.136);
    hairCap.position.set(0, headY + 0.01, -0.006);
    body.add(hairCap);
    if (style === 2) {
      const tie = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), hair);
      tie.scale.set(0.035, 0.06, 0.035);
      tie.position.set(0, headY - 0.05, -0.125);
      body.add(tie);
    } else if (style === 3) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), hair);
      bun.scale.set(0.05, 0.048, 0.05);
      bun.position.set(0, headY + 0.06, -0.115);
      body.add(bun);
    }

    const mkArm = (sx: number) => {
      const arm = new THREE.Group();
      arm.position.set(sx * 0.15, 0.4, 0);
      body.add(arm);
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.12, 3, 10), shirt);
      up.position.y = -0.09;
      arm.add(up);
      const fore = new THREE.Group();
      fore.position.y = -0.18;
      arm.add(fore);
      const fo = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.11, 3, 10), shirt);
      fo.position.y = -0.08;
      fore.add(fo);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), glove);
      gl.scale.set(0.06, 0.085, 0.045);
      gl.position.set(0, -0.2, 0.01);
      fore.add(gl);
      return { arm, fore };
    };
    const AL = mkArm(-1);
    const AR = mkArm(1);

    const dir = faceDir.clone().normalize();
    // Keeper's right when facing dir: rotate dir by -90° about y.
    const side = new THREE.Vector3(-dir.z, 0, dir.x).negate();
    return {
      root: r,
      body,
      hips,
      armL: AL.arm,
      armR: AR.arm,
      foreL: AL.fore,
      foreR: AR.fore,
      thighL: L.thigh,
      thighR: R.thigh,
      shinL: L.shin,
      shinR: R.shin,
      foot,
      home: new THREE.Vector3(x, 0, z),
      dir,
      side,
      phase: 0,
    };
  };

  // Four pairs spread across the field in a 2 x 2 layout; partners face each
  // other across the field depth (along z), ~18 m apart.
  type Pair = { a: Keeper; b: Keeper; ball: THREE.Mesh; offset: number; period: number };
  const pairs: Pair[] = [];
  const ballTex = soccerBallTexture();
  const ballM = new THREE.MeshBasicMaterial({ map: ballTex });
  const cols = [34.0, 44.0, 53.0, 61.5];
  const zNear = [24.8, 25.4, 24.6, 25.2];
  const zFar = [42.4, 41.9, 42.6, 42.0];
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
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), ballM);
    root.add(ball);
    pairs.push({ a, b, ball, offset: offsets[i], period: periods[i] });
  }

  // ---- Animation ----
  // Each half-cycle (one delivery): the server holds the ball, takes two steps
  // forward, drops it to the kicking side, side-volleys, follows through and
  // walks back; the partner sets, catches into the chest and resets.
  const S = 2.3;
  const handPoint = (k: Keeper, out: THREE.Vector3) => {
    // Ball held in both gloves in front of the chest.
    out.copy(k.home);
    out.addScaledVector(k.dir, 0.0);
    return out;
  };
  void handPoint;

  const heldBallPos = (k: Keeper, forward: number, out: THREE.Vector3) => {
    out.copy(k.root.position);
    out.y = 0;
    out.addScaledVector(k.dir, 0.3 * S * 0.62 + forward * 0);
    out.y = 1.02 + k.root.position.y * 0;
    return out;
  };

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  const poseKeeper = (
    k: Keeper,
    t: number,
    o: {
      fwd: number; // metres walked forward from home
      lat: number; // metres shifted to own right
      hold: number; // 0..1 ball held in hands
      kick: number; // -1..1 swing of kicking leg (negative = backswing)
      kickAmt: number; // 0..1 how much the kicking action shapes the body
      lean: number; // 0..1 lateral lean away
      catch: number; // 0..1 arms reaching to catch
      caught: number; // 0..1 ball gathered to chest
      set: number; // 0..1 athletic ready stance
      stride: number; // walking stride phase signal
      crouch: number;
    },
  ) => {
    k.root.position.copy(k.home).addScaledVector(k.dir, o.fwd).addScaledVector(k.side, o.lat);
    k.root.position.y = -0.08 * o.set - 0.05 * o.crouch;
    const f = k.foot;
    const kickLegThigh = f > 0 ? k.thighR : k.thighL;
    const kickLegShin = f > 0 ? k.shinR : k.shinL;
    const plantThigh = f > 0 ? k.thighL : k.thighR;
    const plantShin = f > 0 ? k.shinL : k.shinR;

    // Walking: alternate leg swing.
    const sw = Math.sin(o.stride) * 0.45 * (Math.abs(o.stride) > 0 ? 1 : 0);
    const walking = o.stride !== 0 ? 1 : 0;
    plantThigh.rotation.set(sw * walking * 0.8 - 0.12 * o.set, 0, 0);
    plantShin.rotation.set(Math.max(0, -sw) * 0.6 * walking + 0.25 * o.set, 0, 0);
    kickLegThigh.rotation.set(-sw * walking * 0.8 - 0.12 * o.set, 0, 0);
    kickLegShin.rotation.set(Math.max(0, sw) * 0.6 * walking + 0.25 * o.set, 0, 0);
    kickLegThigh.rotation.y = 0;
    plantThigh.rotation.y = 0;

    if (o.kickAmt > 0) {
      const kk = o.kick; // -1 backswing .. +1 follow-through
      // Kicking leg sweeps forward and across the body; hip opens outward.
      kickLegThigh.rotation.x = lerp(kickLegThigh.rotation.x, 0.75 * Math.max(0, -kk) - 1.25 * Math.max(0, kk) - 0.15, o.kickAmt);
      kickLegThigh.rotation.z = -f * lerp(0, 0.55 + 0.55 * Math.max(0, kk), o.kickAmt);
      kickLegThigh.rotation.y = f * 0.6 * o.kickAmt;
      kickLegShin.rotation.x = lerp(kickLegShin.rotation.x, 0.9 * Math.max(0, -kk) + 0.15 + 0.1 * Math.max(0, kk), o.kickAmt);
      // Plant foot firm, slightly flexed.
      plantThigh.rotation.x = lerp(plantThigh.rotation.x, 0.08, o.kickAmt);
      plantShin.rotation.x = lerp(plantShin.rotation.x, 0.18, o.kickAmt);
      plantThigh.rotation.z = f * 0.08 * o.kickAmt;
    }

    // Body: forward lean a little when setting, lateral lean away from the kicking side.
    k.body.rotation.x = 0.18 * o.set + 0.12 * o.kickAmt + 0.1 * o.hold * 0;
    // rotation.z > 0 tilts the top toward local -x (keeper's left). Lean away from
    // the kicking foot: right-footed (f=+1) leans to the left => positive z.
    k.body.rotation.z = f * 0.52 * o.lean + 0.0 * t;
    k.body.rotation.y = -f * 0.25 * o.kickAmt;
    k.hips.rotation.y = -f * 0.2 * o.kickAmt;

    // Arms.
    const armOut = (arm: THREE.Group, fore: THREE.Group, sx: number) => {
      // sx = -1 left, +1 right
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
    // Opposite arm (non-kicking side) reaches out for counterbalance during the strike.
    if (o.lean > 0) {
      const opp = f > 0 ? k.armL : k.armR;
      const oppFore = f > 0 ? k.foreL : k.foreR;
      const sx = -f;
      opp.rotation.z = sx * lerp(0.12, 1.35, o.lean);
      opp.rotation.x = lerp(opp.rotation.x, -0.35, o.lean);
      oppFore.rotation.x = lerp(oppFore.rotation.x, -0.2, o.lean);
      const same = f > 0 ? k.armR : k.armL;
      same.rotation.z = f * lerp(0.12, 0.55, o.lean);
      same.rotation.x = lerp(same.rotation.x, 0.35, o.lean);
    }
    // Walking arm swing while holding is suppressed.
    if (walking && o.hold < 0.5 && o.set < 0.5) {
      k.armL.rotation.x = sw * 0.6;
      k.armR.rotation.x = -sw * 0.6;
    }
  };

  const update = (time: number) => {
    for (const p of pairs) {
      const tt = time + p.offset;
      const cyc = p.period;
      const half = cyc / 2;
      const n = Math.floor(tt / half);
      const u = (tt / half) % 1; // 0..1 within this delivery
      const server = n % 2 === 0 ? p.a : p.b;
      const receiver = n % 2 === 0 ? p.b : p.a;

      // Server timeline
      const approach = smooth((u - 0.04) / 0.26); // two steps forward
      const back = smooth((u - 0.62) / 0.3); // walk back to spot
      const fwd = 1.7 * approach * (1 - back);
      const stridePhase = u < 0.32 ? ((u - 0.04) / 0.26) * Math.PI * 2 : u > 0.62 && u < 0.92 ? ((u - 0.62) / 0.3) * Math.PI * 2 : 0;
      const hold = 1 - smooth((u - 0.3) / 0.05) + 0; // holding until the drop
      const drop = smooth((u - 0.3) / 0.1); // ball released, falling
      const kickAmt = pulse(u, 0.3, 0.37, 0.5, 0.62);
      const kick = lerp(-1, 1.15, smooth((u - 0.35) / 0.08));
      const lean = pulse(u, 0.32, 0.41, 0.47, 0.6);
      const contact = 0.415;
      poseKeeper(server, time, {
        fwd,
        lat: 0,
        hold: u < 0.32 ? 1 : u > 0.9 ? smooth((u - 0.9) / 0.08) * 0 : 0,
        kick,
        kickAmt,
        lean,
        catch: 0,
        caught: 0,
        set: 0,
        stride: stridePhase,
        crouch: 0,
      });
      void hold;
      void drop;

      // Receiver timeline
      const set = pulse(u, 0.36, 0.5, 0.62, 0.7) ;
      const catchA = pulse(u, 0.5, 0.58, 0.62, 0.68);
      const caught = smooth((u - 0.62) / 0.06) * (1 - smooth((u - 0.97) / 0.03));
      const shift = Math.sin(n * 1.7 + p.offset) * 0.35;
      poseKeeper(receiver, time, {
        fwd: -0.3 * set,
        lat: shift * set,
        hold: 0,
        kick: 0,
        kickAmt: 0,
        lean: 0,
        catch: catchA,
        caught,
        set: Math.max(set, caught * 0.4),
        stride: 0,
        crouch: 0,
      });

      // Ball
      const ball = p.ball;
      const f = server.foot;
      // release point: kicking side of the server, around hip height, slightly ahead
      const rel = tmpA.copy(server.home).addScaledVector(server.dir, 1.7 + 0.45).addScaledVector(server.side, f * 0.42);
      rel.y = 0.78;
      // catch point: in front of receiver's chest
      const cat = tmpB.copy(receiver.home).addScaledVector(receiver.dir, -0.3 + 0.55).addScaledVector(receiver.side, shift * 0.0);
      cat.y = 1.12;
      if (u < 0.3) {
        heldBallPos(server, 0, ball.position);
        ball.position.addScaledVector(server.dir, 0.0);
      } else if (u < contact) {
        // dropped to the kicking side, falling from chest height to ~ knee/mid-thigh
        const m = (u - 0.3) / (contact - 0.3);
        heldBallPos(server, 0, ball.position);
        const start = ball.position.clone();
        start.addScaledVector(server.side, f * 0.12);
        ball.position.lerpVectors(start, rel, smooth(m * 1.2));
        ball.position.y = lerp(start.y, rel.y, m * m);
      } else if (u < 0.6) {
        const m = (u - contact) / (0.6 - contact);
        ball.position.lerpVectors(rel, cat, m);
        // driven low-medium arc
        ball.position.y = lerp(rel.y, cat.y, m) + Math.sin(m * Math.PI) * 2.3;
        ball.rotation.x -= server.dir.z * 0.35; // backspin
        ball.rotation.z += 0.05;
      } else if (u < 0.7) {
        const m = smooth((u - 0.6) / 0.1);
        ball.position.copy(cat);
        heldBallPos(receiver, 0, tmpA);
        ball.position.lerp(tmpA, m);
      } else {
        heldBallPos(receiver, 0, ball.position);
      }
    }
  };

  let last = performance.now();
  void last;
  const fixed = typeof location !== "undefined" ? new URLSearchParams(location.search).get("svt") : null;
  const t0 = performance.now();
  const loop = () => {
    update(fixed !== null ? Number(fixed) : (performance.now() - t0) / 1000 + 0.0);
    requestAnimationFrame(loop);
  };
  update(0);
  requestAnimationFrame(loop);
  return root;
}
