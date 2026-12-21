import * as THREE from "three";

// ---------------------------------------------------------------------------
// GKH-144: Goalkeeper Wars action animation layer.
// Full-half locomotion blends, kick / throw releases, multi-keeper dives,
// get-up recoveries, reactions and ball pick-ups. Pure pose functions that
// write joint rotations on a wooden keeper figure (figure faces local +Z;
// negative rotation.x swings a hanging limb forward).
// ---------------------------------------------------------------------------

export type ReleaseStyle =
  | "DROP_KICK"
  | "SIDE_VOLLEY"
  | "LOW_VOLLEY"
  | "OVERHEAD_THROW"
  | "SIDEARM_THROW"
  // Ground-only teammate passes / shots off a teammate pass (ball stays on the turf):
  | "GROUND_ROLL" // bowled roll-out along the turf from the hands to a teammate's feet
  | "GROUND_PASS" // foot pass along the turf from a ball already at the feet
  | "GROUND_KICK"; // driven shot off the turf by a keeper who received a teammate pass
export type DiveKind =
  | "KNEE_DROP_SCOOP"
  | "LEGS_OUT_LOW"
  | "KICK_SAVE"
  | "BASKET_CATCH"
  | "HIGH_CATCH"
  | "STRETCH_DIVE"
  // One-leg collapse: hips drop straight down and shift slightly sideways, near leg folds
  // under, chest stays upright and square behind the ball, both hands scoop it.
  | "COLLAPSE_SAVE";

export type Dive = {
  kind: DiveKind;
  delay: number;
  t: number; // seconds since launch (negative before launch)
  side: number; // body roll sign (-localSide; positive tips head toward local -X)
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  saver: boolean;
  peak: number;
  ground: number;
  roll: number;
  flight: number;
  hold: number;
  getup: number;
  launched: boolean;
  landed: boolean;
  /** Per-save organic variation so consecutive saves never look canned. */
  reachVar?: number;
  legSplit?: number;
  pitchBias?: number;
  shuffleDur?: number;
  /** Uncapped point the dive is aimed at; used for the on-feet set step before launch. */
  aimX?: number;
  aimZ?: number;
  setStepped?: boolean;
};

export type SupportReactKind = "BACK_POST_COVER" | "REBOUND_LANE_DROP" | "TRACK_STANCE";

/** Distinct, staggered off-ball support reaction for non-saving defending teammates. */
export type SupportReact = {
  kind: SupportReactKind;
  delay: number;
  t: number; // negative while waiting out reaction delay
  dur: number;
  leanSide: number; // -1 or +1 subtle directional lean / head-torso track
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  stepPhase: number;
  /** Set once the support run begins (start point rebased to her actual position). */
  started?: boolean;
};

export type Release = {
  style: ReleaseStyle;
  t: number;
  contact: number;
  dur: number;
  released: boolean;
  launch: (() => void) | null;
  dropAt: number;
};

export type React = { kind: "CELEBRATE" | "CLAP"; t: number; dur: number };

export type Pickup = { t: number; dur: number; grabbed: boolean; onGrab: (() => void) | null };

export type KeeperAnim = {
  dive: Dive | null;
  support: SupportReact | null;
  release: Release | null;
  react: React | null;
  pickup: Pickup | null;
  shuffle: number;
  shufflePh: number;
  setPos: number;
  holdHands: number;
  prevX: number;
  prevZ: number;
  speed: number;
  /** Smoothed off-ball steering velocity (pitch-local units / s). */
  vx: number;
  vz: number;
  /** Smoothed yaw rate (rad / s) and facing hysteresis state. */
  yawVel: number;
  faceMode: "move" | "look";
  travel: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

export type PoseTarget = {
  root: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  homeX: number;
  homeZ: number;
  gait: number;
  anim: KeeperAnim;
};

export function newAnim(): KeeperAnim {
  return {
    dive: null,
    support: null,
    release: null,
    react: null,
    pickup: null,
    shuffle: 0,
    shufflePh: 0,
    setPos: 0,
    holdHands: 0,
    prevX: NaN,
    prevZ: NaN,
    speed: 0,
    vx: 0,
    vz: 0,
    yawVel: 0,
    faceMode: "look",
    travel: 0,
    minX: Infinity,
    maxX: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
}

export const RELEASE_TIMING: Record<ReleaseStyle, { contact: number; dur: number; dropAt: number }> = {
  DROP_KICK: { contact: 0.78, dur: 1.18, dropAt: 0.46 },
  SIDE_VOLLEY: { contact: 0.72, dur: 1.2, dropAt: 0.4 },
  LOW_VOLLEY: { contact: 0.6, dur: 0.98, dropAt: 0.32 },
  OVERHEAD_THROW: { contact: 0.7, dur: 1.08, dropAt: 0 },
  SIDEARM_THROW: { contact: 0.64, dur: 1.0, dropAt: 0 },
  GROUND_ROLL: { contact: 0.66, dur: 1.02, dropAt: 0 },
  GROUND_PASS: { contact: 0.5, dur: 0.86, dropAt: 0 },
  GROUND_KICK: { contact: 0.56, dur: 0.94, dropAt: 0 },
};

export const isThrowStyle = (s: ReleaseStyle): boolean =>
  s === "OVERHEAD_THROW" || s === "SIDEARM_THROW" || s === "GROUND_ROLL";
/** Releases where the ball never leaves the turf (teammate passes and shots off a teammate pass). */
export const isGroundStyle = (s: ReleaseStyle): boolean => s === "GROUND_ROLL" || s === "GROUND_PASS" || s === "GROUND_KICK";

const lerp = THREE.MathUtils.lerp;
export const smooth = (u: number): number => {
  const v = Math.max(0, Math.min(1, u));
  return v * v * (3 - 2 * v);
};

export function angleDamp(cur: number, target: number, rate: number, dt: number): number {
  let d = target - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return cur + d * (1 - Math.exp(-rate * dt));
}

/** Full neutral pose: every joint, torso lean/roll and root lift. */
export function neutralPose(k: PoseTarget): void {
  k.legL.rotation.set(0, 0, 0);
  k.legR.rotation.set(0, 0, 0);
  k.kneeL.rotation.set(0, 0, 0);
  k.kneeR.rotation.set(0, 0, 0);
  k.armL.rotation.set(0, 0, -0.08);
  k.armR.rotation.set(0, 0, 0.08);
  k.elbowL.rotation.set(0, 0, 0);
  k.elbowR.rotation.set(0, 0, 0);
  k.body.rotation.set(0, 0, 0);
  k.body.position.set(0, 0, 0);
  k.root.rotation.x = 0;
  k.root.rotation.z = 0;
  k.root.position.y = 0;
}

/** Relaxed standing, or ball-in-hands carry pose. */
export function applyIdle(k: PoseTarget, t: number): void {
  const b = Math.sin(t * 2.1 + k.homeX);
  k.armL.rotation.x = -0.12 - 0.03 * b;
  k.armR.rotation.x = -0.12 + 0.03 * b;
  k.elbowL.rotation.x = -0.35;
  k.elbowR.rotation.x = -0.35;
  const h = k.anim.holdHands;
  if (h > 0.01) {
    k.armL.rotation.x = lerp(k.armL.rotation.x, -1.05, h);
    k.armR.rotation.x = lerp(k.armR.rotation.x, -1.05, h);
    k.elbowL.rotation.x = lerp(k.elbowL.rotation.x, -1.25, h);
    k.elbowR.rotation.x = lerp(k.elbowR.rotation.x, -1.25, h);
  }
}

/** Athletic side-shuffle: bent knees, lateral steps, arms out for balance, slight crouch. */
export function applyShuffle(k: PoseTarget, amt: number): void {
  if (amt < 0.01) return;
  const step = Math.sin(k.anim.shufflePh);
  k.legL.rotation.z = (0.1 + 0.18 * Math.max(0, step)) * amt;
  k.legR.rotation.z = (-0.1 - 0.18 * Math.max(0, -step)) * amt;
  k.kneeL.rotation.x = (0.45 + 0.2 * Math.max(0, step)) * amt;
  k.kneeR.rotation.x = (0.45 + 0.2 * Math.max(0, -step)) * amt;
  k.legL.rotation.x = -0.18 * amt;
  k.legR.rotation.x = -0.18 * amt;
  k.armL.rotation.z = -0.08 - 0.7 * amt;
  k.armR.rotation.z = 0.08 + 0.7 * amt;
  k.armL.rotation.x = -0.5 * amt;
  k.armR.rotation.x = -0.5 * amt;
  k.elbowL.rotation.x = -0.75 * amt;
  k.elbowR.rotation.x = -0.75 * amt;
  k.body.rotation.x = 0.16 * amt;
  k.body.position.y = (-0.05 + 0.014 * Math.abs(step)) * amt;
}

/** Ready stance / springy split-step right before a shot. */
export function applySetPosition(k: PoseTarget, amt: number, t: number): void {
  if (amt < 0.01) return;
  const hop = Math.max(0, Math.sin(t * 12 + k.homeZ));
  const m = Math.max(amt, 0);
  k.legL.rotation.x = lerp(k.legL.rotation.x, -0.24 * m, m);
  k.legR.rotation.x = lerp(k.legR.rotation.x, -0.24 * m, m);
  k.kneeL.rotation.x = lerp(k.kneeL.rotation.x, 0.58 * m, m);
  k.kneeR.rotation.x = lerp(k.kneeR.rotation.x, 0.58 * m, m);
  k.legL.rotation.z = lerp(k.legL.rotation.z, 0.13 * m, m);
  k.legR.rotation.z = lerp(k.legR.rotation.z, -0.13 * m, m);
  k.armL.rotation.x = lerp(k.armL.rotation.x, -0.9 * m, m);
  k.armR.rotation.x = lerp(k.armR.rotation.x, -0.9 * m, m);
  k.elbowL.rotation.x = lerp(k.elbowL.rotation.x, -0.8 * m, m);
  k.elbowR.rotation.x = lerp(k.elbowR.rotation.x, -0.8 * m, m);
  k.body.rotation.x = lerp(k.body.rotation.x, 0.24 * m, m);
  k.body.position.y = lerp(k.body.position.y, (-0.065 + 0.055 * hop) * m, m);
}

/** Kick / throw release pose. Right limbs are the kicking / throwing side. */
export function applyRelease(k: PoseTarget, r: Release): void {
  const c = r.contact;
  const t = r.t;
  const post = smooth((t - c) / Math.max(0.05, r.dur - c));
  if (!isThrowStyle(r.style)) {
    const drop = smooth((t - r.dropAt + 0.12) / 0.22);
    const swingBack = smooth((t - (c - 0.32)) / 0.17);
    const strike = smooth((t - (c - 0.2)) / 0.34);
    if (r.style === "SIDE_VOLLEY") {
      // Authentic side volley: hips open, torso leans ~40 deg away from the kicking (right) leg,
      // the opposite (left) hand drops the ball out to the kicking side, the right leg sweeps
      // horizontally across with the instep, then a full athletic follow-through and recovery.
      // Positive body.rotation.z tips the head toward local -X (away from the right leg).
      const wind = smooth((t - (c - 0.36)) / 0.18);
      // the sweep arrives at full extension (foot up at knee/hip height, out to the side) on the contact frame
      const sw = t < c ? smooth((t - (c - 0.2)) / 0.2) : 1;
      const tilt = smooth((t - (c - 0.42)) / 0.3) * (1 - smooth((t - c - 0.22) / 0.26));
      const hop = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - (c - 0.16)) / 0.5)));
      const carry = 1 - drop;
      k.body.rotation.z = 0.7 * tilt; // ~40 deg lateral tilt away from the kicking leg
      k.body.rotation.y = 0.42 * tilt; // hips open toward the kicking side
      k.body.rotation.x = -0.14 * tilt;
      k.legR.rotation.x = 0.22 * wind * (1 - sw) - 0.42 * sw + 0.12 * post;
      k.legR.rotation.z = -0.62 * wind * (1 - sw) + 1.22 * sw - 0.35 * post; // back and out, then sweep across
      k.legR.rotation.y = -0.3 * sw * (1 - post * 0.5);
      k.kneeR.rotation.x = 0.6 * wind * (1 - sw) + 0.06 * sw + 0.25 * post;
      k.legL.rotation.x = -0.06;
      k.kneeL.rotation.x = 0.16 + 0.14 * tilt;
      // kicking-side arm out for balance; opposite (left) hand carries, then extends out to the side to drop
      k.armR.rotation.z = 0.08 + 1.15 * tilt;
      k.armR.rotation.x = -0.35 * tilt;
      k.armL.rotation.x = -1.0 * carry - 0.55 * drop * (1 - post * 0.5);
      // positive rotation.z swings the left arm across the body toward the kicking (right) side
      k.armL.rotation.z = -0.08 + 0.95 * Math.max(drop, tilt) * (1 - post * 0.5);
      k.elbowL.rotation.x = -1.15 * carry - 0.2 * drop;
      k.elbowR.rotation.x = -0.3 * tilt;
      k.body.position.y = 0.07 * hop * (1 - post * 0.5);
    } else if (r.style === "LOW_VOLLEY") {
      // Sharp plant-and-drive off a bounce.
      k.body.rotation.x = 0.1 + 0.3 * strike * (1 - post * 0.6);
      k.legR.rotation.x = 0.75 * swingBack * (1 - strike) - 1.2 * strike + 0.45 * post;
      k.kneeR.rotation.x = 1.05 * swingBack * (1 - strike) + 0.05 * strike + 0.2 * post;
      k.legL.rotation.x = -0.12;
      k.kneeL.rotation.x = 0.35;
      k.armL.rotation.x = -1.0 * (1 - drop) - 0.5 * drop - 0.5 * strike;
      k.armR.rotation.x = -1.0 * (1 - drop) + 0.75 * strike * (1 - post * 0.5);
      k.armL.rotation.z = -0.08 - 0.7 * Math.max(drop, strike) * (1 - post * 0.6);
      k.armR.rotation.z = 0.08 + 0.55 * Math.max(drop, strike) * (1 - post * 0.6);
      k.elbowL.rotation.x = -1.1 * (1 - drop);
      k.elbowR.rotation.x = -1.1 * (1 - drop);
    } else {
      // Drop-kick / half-volley punt: backswing, snap through, high follow-through.
      k.body.rotation.x = 0.06 - 0.12 * swingBack * (1 - strike) - 0.2 * strike * (1 - post);
      k.legR.rotation.x = 0.95 * swingBack * (1 - strike) - 1.8 * strike + 0.95 * post;
      k.kneeR.rotation.x = 1.2 * swingBack * (1 - strike) + 0.04 * strike + 0.25 * post;
      k.legL.rotation.x = -0.08 - 0.12 * strike;
      k.kneeL.rotation.x = 0.2 + 0.15 * strike;
      const carry = 1 - drop;
      const spread = Math.max(drop, strike) * (1 - post * 0.45);
      k.armL.rotation.x = -1.0 * carry - 0.25 * drop - 0.45 * strike;
      k.armR.rotation.x = -1.0 * carry - 0.25 * drop + 0.95 * strike * (1 - post * 0.4);
      k.elbowL.rotation.x = -1.2 * carry;
      k.elbowR.rotation.x = -1.2 * carry;
      k.armL.rotation.z = -0.08 - 1.15 * spread;
      k.armR.rotation.z = 0.08 + 0.85 * spread;
      k.body.position.y = 0.07 * strike * (1 - post);
    }
  } else if (r.style === "GROUND_ROLL" || r.style === "GROUND_PASS" || r.style === "GROUND_KICK") {
    if (r.style === "GROUND_ROLL") {
      // Low bowling / roll-out throw: athletic crouch with the hips dropped and knees bent (shins
      // stay above the turf), torso folded forward, ball carried down low, throwing arm swung
      // back beside the hip, then swept forward low with the hand finishing just above the grass
      // so the ball rolls out along the turf.
      const load = smooth(t / Math.max(0.05, c - 0.24));
      const whip = smooth((t - (c - 0.24)) / 0.24);
      const stay = 1 - post * 0.85;
      k.body.position.y = -0.1 * load * stay;
      k.body.rotation.x = 0.9 * load * (1 - post * 0.6);
      k.body.rotation.y = 0.42 * load * (1 - whip) - 0.28 * whip * (1 - post * 0.5);
      k.legL.rotation.x = -0.2 * load * stay;
      k.kneeL.rotation.x = 1.2 * load * stay;
      k.legR.rotation.x = 0.1 * load * stay;
      k.kneeR.rotation.x = 1.4 * load * stay;
      // back-swing beside the hip, then forward and down; near straight arm at release
      k.armR.rotation.x = 0.85 * load * (1 - whip) - 0.5 * whip * (1 - post * 0.55);
      k.armR.rotation.z = 0.08 + 0.14 * load * (1 - post * 0.5);
      k.elbowR.rotation.x = -0.35 * load * (1 - whip) - 0.05 * whip;
      k.armL.rotation.x = -0.85 * load * (1 - whip * 0.5) * (1 - post * 0.5);
      k.armL.rotation.z = -0.08 - 0.6 * load * (1 - post * 0.5);
      k.elbowL.rotation.x = -0.35 * load;
    } else {
      // Ball already on the turf at the feet: short backswing, driven strike along the grass.
      const isShot = r.style === "GROUND_KICK";
      const swingBack = smooth((t - (c - 0.3)) / 0.16);
      const strike = smooth((t - (c - 0.18)) / 0.3);
      const power = isShot ? 1 : 0.7;
      k.body.rotation.x = 0.14 + 0.22 * strike * (1 - post * 0.6);
      k.legR.rotation.x = 0.6 * swingBack * (1 - strike) - 1.05 * power * strike + 0.45 * post;
      k.kneeR.rotation.x = 0.85 * swingBack * (1 - strike) + 0.06 * strike + 0.2 * post;
      k.legL.rotation.x = -0.1;
      k.kneeL.rotation.x = 0.3;
      k.armL.rotation.x = -0.45 - 0.35 * strike;
      k.armR.rotation.x = -0.2 + 0.6 * strike * (1 - post * 0.5);
      k.armL.rotation.z = -0.08 - 0.6 * Math.max(swingBack, strike) * (1 - post * 0.6);
      k.armR.rotation.z = 0.08 + 0.5 * Math.max(swingBack, strike) * (1 - post * 0.6);
      k.elbowL.rotation.x = -0.3;
      k.elbowR.rotation.x = -0.3;
    }
  } else if (r.style === "OVERHEAD_THROW") {
    // Overarm javelin / sling throw: torso coils and the shoulder rotates back with the ball
    // taken high behind the head, the non-throwing arm points forward as a counterbalance,
    // then a high over-the-top whip with the throwing arm extending fully; release at peak
    // forward extension, followed by a forward-leaning follow-through.
    const load = smooth(t / Math.max(0.05, c - 0.26));
    const whip = smooth((t - (c - 0.26)) / 0.26);
    const ft = 1 - post * 0.55;
    k.armR.rotation.x = -2.35 * load * (1 - whip) - 2.95 * whip * ft - 0.9 * post;
    k.elbowR.rotation.x = -1.75 * load * (1 - whip) - 0.05 * whip;
    k.armR.rotation.z = 0.08 + 0.32 * load * (1 - whip) + 0.05 * whip;
    // non-throwing arm: forward, slightly up, pointing at the target
    k.armL.rotation.x = -1.62 * load * (1 - post * 0.6) + 0.5 * whip * ft;
    k.elbowL.rotation.x = -0.12 - 0.25 * whip * ft;
    k.armL.rotation.z = -0.08 - 0.28 * load;
    // coil back (lean back, shoulders turned), then uncoil forward over the front leg
    k.body.rotation.x = -0.36 * load * (1 - whip) + 0.52 * whip * (1 - post * 0.5);
    k.body.rotation.y = 0.62 * load * (1 - whip) - 0.38 * whip * (1 - post * 0.5);
    k.body.rotation.z = -0.1 * load * (1 - whip) + 0.12 * whip * ft;
    // back (throwing-side) leg loaded, front leg strides and braces
    k.legR.rotation.x = 0.38 * load * (1 - whip) - 0.25 * whip * ft;
    k.kneeR.rotation.x = 0.5 * load * (1 - whip) + 0.1;
    k.legL.rotation.x = -0.25 * load * (1 - whip) - 0.62 * whip * (1 - post * 0.5);
    k.kneeL.rotation.x = 0.2 * load + 0.32 * whip * ft;
    k.body.position.y = -0.04 * load * (1 - whip) - 0.05 * whip * ft;
  } else {
    // Sidearm sling throw (shots): crouched coil, arm sweeps round from beside the hip.
    const load = smooth(t / Math.max(0.05, c - 0.22));
    const whip = smooth((t - (c - 0.22)) / 0.26);
    const stay = 1 - post * 0.8;
    k.body.position.y = -0.12 * load * stay;
    k.body.rotation.x = 0.32 * load * (1 - post * 0.6) + 0.12 * whip * (1 - post);
    k.body.rotation.y = 0.55 * load * (1 - whip) - 0.35 * whip * (1 - post * 0.5);
    k.kneeL.rotation.x = 0.8 * load * stay;
    k.kneeR.rotation.x = 0.95 * load * stay;
    k.legL.rotation.x = -0.35 * load - 0.3 * whip * (1 - post);
    k.legR.rotation.x = 0.25 * load * (1 - whip);
    k.armR.rotation.x = 0.95 * load * (1 - whip) - 2.35 * whip * (1 - post * 0.6);
    k.armR.rotation.z = 0.08 + 0.75 * load * (1 - whip * 0.6) * (1 - post * 0.5);
    k.elbowR.rotation.x = -0.25 * (1 - whip);
    k.armL.rotation.x = -1.35 * load * (1 - whip * 0.6) * (1 - post * 0.5);
    k.armL.rotation.z = -0.08 - 0.45 * load * (1 - post * 0.5);
    k.elbowL.rotation.x = -0.1;
  }
}

/**
 * Crouch down and pick the ball up with both hands, like a person would: the hips drop
 * straight down by bending both knees deeply (feet stay planted and flat), the torso leans
 * only modestly forward (~30 deg), and the arms reach down to scoop the ball up into the
 * chest. (The old pose pitched the whole figure ~63 deg forward about its feet, so she
 * looked like she was tipping over head-first.)
 */
export const PICKUP_PITCH = 0.61; // torso lean at full crouch (~30 deg)
export const PICKUP_KNEE = 1.6; // knee flexion at full crouch

export function applyPickup(k: PoseTarget, p: Pickup): void {
  const u = Math.min(1, p.t / p.dur);
  const bend = u < 0.4 ? smooth(u / 0.4) : u < 0.56 ? 1 : 1 - smooth((u - 0.56) / 0.44);
  const rise = smooth((u - 0.5) / 0.3); // ball brought up into the hands
  const pitch = PICKUP_PITCH * bend;
  const flex = PICKUP_KNEE * bend;
  k.body.rotation.x = pitch;
  // Legs hang from the body group. Thighs angle forward-down (knees travel forward); the
  // knee flexes so the shin stays vertical in the world and the shoe stays flat on the turf.
  k.legL.rotation.x = -flex - pitch;
  k.legR.rotation.x = -flex - pitch;
  k.kneeL.rotation.x = flex;
  k.kneeR.rotation.x = flex;
  k.body.position.y = pickupHipDrop(bend);
  // Arms reach down toward the ball at the feet, then bring it up into the chest.
  const reachDown = -0.3 * bend;
  k.armL.rotation.x = lerp(reachDown, -1.05, rise);
  k.armR.rotation.x = k.armL.rotation.x;
  k.elbowL.rotation.x = lerp(-0.05 * bend, -1.2, rise);
  k.elbowR.rotation.x = k.elbowL.rotation.x;
  k.armL.rotation.z = -0.08 + 0.02 * bend;
  k.armR.rotation.z = 0.08 - 0.02 * bend;
}

/** Vertical body offset (figure units) for a pickup crouch of amount `bend`, keeping the soles planted. */
export function pickupHipDrop(bend: number): number {
  if (bend <= 0) return 0;
  const HIP_Y = 0.56;
  const THIGH = 0.25;
  const SOLE = 0.31; // knee pivot to sole
  const pitch = PICKUP_PITCH * bend;
  const flex = PICKUP_KNEE * bend;
  // shin vertical => sole is SOLE below the knee; knee is THIGH * cos(flex) below the hip (world)
  const hipAboveSole = SOLE + THIGH * Math.cos(flex);
  const hipAboveBodyOrigin = HIP_Y * Math.cos(pitch);
  return Math.min(0, hipAboveSole - hipAboveBodyOrigin);
}

export function applyReact(k: PoseTarget, r: React): void {
  const u = Math.min(1, r.t / r.dur);
  const a = Math.pow(Math.sin(u * Math.PI), 0.6);
  if (r.kind === "CELEBRATE") {
    const pump = 0.3 * Math.sin(r.t * 15);
    k.armL.rotation.x = -2.9 * a;
    k.armR.rotation.x = (-2.6 + pump) * a;
    k.elbowL.rotation.x = -0.45 * a;
    k.elbowR.rotation.x = -1.3 * a;
    k.armL.rotation.z = -0.08 - 0.45 * a;
    k.armR.rotation.z = 0.08 + 0.45 * a;
    k.body.position.y = 0.09 * a * Math.max(0, Math.sin(r.t * 9));
    k.kneeL.rotation.x = 0.3 * a;
    k.kneeR.rotation.x = 0.3 * a;
  } else {
    const clap = Math.abs(Math.sin(r.t * 14));
    k.armL.rotation.x = -1.35 * a;
    k.armR.rotation.x = -1.35 * a;
    k.elbowL.rotation.x = -1.1 * a;
    k.elbowR.rotation.x = -1.1 * a;
    k.armL.rotation.z = -0.08 + (0.4 - 0.34 * clap) * a;
    k.armR.rotation.z = 0.08 - (0.4 - 0.34 * clap) * a;
  }
}

/**
 * Non-saving defending teammate reaction: staggered, role-distinct off-ball movement and
 * stance (back-post cover shuffle, rebound-lane drop, or balanced tracking stance).
 * Never dives or mirrors the primary shot-stopper.
 */
export function applySupportReact(k: PoseTarget, s: SupportReact): void {
  if (s.t < 0) {
    // Relaxed ready stance before her individual reaction delay elapses.
    k.kneeL.rotation.x = 0.28;
    k.kneeR.rotation.x = 0.28;
    k.legL.rotation.x = -0.1;
    k.legR.rotation.x = -0.1;
    k.armL.rotation.x = -0.55;
    k.armR.rotation.x = -0.55;
    k.elbowL.rotation.x = -0.7;
    k.elbowR.rotation.x = -0.7;
    k.body.rotation.x = 0.1;
    return;
  }
  const u = Math.min(1, s.t / Math.max(0.05, s.dur));
  const env = Math.sin(Math.min(1, u) * Math.PI);
  const settle = smooth(Math.min(1, u * 2.2)) * (1 - smooth((u - 0.72) / 0.28));

  if (s.kind === "BACK_POST_COVER") {
    const step = Math.sin(s.t * 11.5 + s.stepPhase);
    const a = settle;
    k.legL.rotation.z = (0.1 + 0.16 * Math.max(0, step)) * a;
    k.legR.rotation.z = (-0.1 - 0.16 * Math.max(0, -step)) * a;
    k.kneeL.rotation.x = 0.24 + (0.34 + 0.18 * Math.max(0, step)) * a;
    k.kneeR.rotation.x = 0.24 + (0.34 + 0.18 * Math.max(0, -step)) * a;
    k.legL.rotation.x = -0.16 * a;
    k.legR.rotation.x = -0.16 * a;
    k.armL.rotation.z = -0.08 - 0.52 * a;
    k.armR.rotation.z = 0.08 + 0.52 * a;
    k.armL.rotation.x = -0.48 * a;
    k.armR.rotation.x = -0.48 * a;
    k.elbowL.rotation.x = -0.68 * a;
    k.elbowR.rotation.x = -0.68 * a;
    k.body.rotation.x = 0.16 * a;
    k.body.rotation.y = s.leanSide * 0.28 * a;
    k.body.position.y = (-0.045 + 0.012 * Math.abs(step)) * a;
  } else if (s.kind === "REBOUND_LANE_DROP") {
    const a = settle;
    const step = Math.sin(s.t * 8.5 + s.stepPhase);
    k.legL.rotation.x = -0.26 * a + 0.12 * step * a;
    k.legR.rotation.x = -0.22 * a - 0.12 * step * a;
    k.kneeL.rotation.x = 0.26 + 0.46 * a;
    k.kneeR.rotation.x = 0.26 + 0.38 * a;
    k.legL.rotation.z = 0.12 * a;
    k.legR.rotation.z = -0.12 * a;
    k.armL.rotation.x = -0.82 * a;
    k.armR.rotation.x = -0.74 * a;
    k.elbowL.rotation.x = -0.85 * a;
    k.elbowR.rotation.x = -0.82 * a;
    k.armL.rotation.z = -0.08 - 0.22 * a;
    k.armR.rotation.z = 0.08 + 0.22 * a;
    k.body.rotation.x = 0.28 * a;
    k.body.rotation.z = s.leanSide * 0.1 * a;
    k.body.rotation.y = -s.leanSide * 0.16 * a;
    k.body.position.y = -0.075 * a;
  } else {
    // TRACK_STANCE: grounded ready-stance with delayed torso/head tracking and subtle weight shift
    const w = env;
    k.legL.rotation.x = -0.16 * w;
    k.legR.rotation.x = -0.16 * w;
    k.kneeL.rotation.x = 0.22 + 0.28 * w;
    k.kneeR.rotation.x = 0.22 + 0.22 * w;
    k.legL.rotation.z = 0.08 * w;
    k.legR.rotation.z = -0.08 * w;
    k.armL.rotation.x = -0.72 * w - 0.25 * (1 - w);
    k.armR.rotation.x = -0.72 * w - 0.25 * (1 - w);
    k.elbowL.rotation.x = -0.92 * w - 0.35 * (1 - w);
    k.elbowR.rotation.x = -0.92 * w - 0.35 * (1 - w);
    k.body.rotation.y = s.leanSide * 0.34 * w;
    k.body.rotation.z = s.leanSide * 0.12 * w;
    k.body.rotation.x = 0.14 * w;
    k.body.position.y = -0.04 * w;
  }
  k.root.position.y = 0;
}

/**
 * KNEE_DROP_SCOOP: Quick lateral shuffle into the ball's line, drop one knee onto the turf
 * as a low barrier behind the hands, scoop the ball cleanly to the chest, and pop briskly
 * back up to a standing stance.
 */
function applyKneeDropScoop(k: PoseTarget, d: Dive): void {
  if (d.t < 0) return;
  const shuf = d.shuffleDur ?? 0.2;
  const ext = d.flight;
  const dropLeft = d.side > 0;
  let down = 0;
  let scoop = 0;
  let rise = -1;

  if (d.t < shuf) {
    // Quick lateral shuffle steps into the shot line.
    const u = d.t / Math.max(0.05, shuf);
    const step = Math.sin(d.t * 24);
    const a = smooth(Math.min(1, u * 1.8));
    k.legL.rotation.z = (0.1 + 0.18 * Math.max(0, step)) * a;
    k.legR.rotation.z = (-0.1 - 0.18 * Math.max(0, -step)) * a;
    k.kneeL.rotation.x = (0.48 + 0.22 * Math.max(0, step)) * a;
    k.kneeR.rotation.x = (0.48 + 0.22 * Math.max(0, -step)) * a;
    k.legL.rotation.x = -0.2 * a;
    k.legR.rotation.x = -0.2 * a;
    k.armL.rotation.z = -0.08 - 0.58 * a;
    k.armR.rotation.z = 0.08 + 0.58 * a;
    k.armL.rotation.x = -0.58 * a;
    k.armR.rotation.x = -0.58 * a;
    k.elbowL.rotation.x = -0.72 * a;
    k.elbowR.rotation.x = -0.72 * a;
    k.body.rotation.x = 0.18 * a;
    k.body.position.y = (-0.055 + 0.015 * Math.abs(step)) * a;
    k.root.position.y = 0;
    return;
  } else if (d.t < ext) {
    const u = (d.t - shuf) / Math.max(0.05, ext - shuf);
    down = smooth(u);
    scoop = smooth(u * 1.25);
  } else if (d.t < ext + d.hold) {
    down = 1;
    scoop = 1;
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / Math.max(0.05, d.getup));
    rise = u;
    down = 1 - smooth(u);
    scoop = 1;
  }

  // Asymmetric one-knee drop: barrier knee drops down behind the hands, plant foot stays bent ~90 deg.
  const dropLeg = dropLeft ? k.legL : k.legR;
  const dropKnee = dropLeft ? k.kneeL : k.kneeR;
  const plantLeg = dropLeft ? k.legR : k.legL;
  const plantKnee = dropLeft ? k.kneeR : k.kneeL;
  const sgn = dropLeft ? -1 : 1;

  dropLeg.rotation.x = -0.98 * down;
  dropLeg.rotation.z = -sgn * 0.24 * down;
  dropKnee.rotation.x = 2.08 * down;

  plantLeg.rotation.x = -0.76 * down;
  plantLeg.rotation.z = sgn * 0.16 * down;
  plantKnee.rotation.x = 1.08 * down;

  k.body.rotation.x = 0.78 * down;
  k.body.rotation.y = sgn * 0.18 * down;
  k.body.position.y = -0.22 * down;
  k.root.position.y = 0;

  // Low scoop -> pull cleanly into chest.
  const tuck = d.t >= ext ? smooth((d.t - ext) / Math.max(0.08, d.hold)) : 0;
  k.armL.rotation.x = lerp(-1.32 * scoop, -1.06, tuck);
  k.armR.rotation.x = k.armL.rotation.x;
  k.elbowL.rotation.x = lerp(-0.42 * scoop, -1.24, tuck);
  k.elbowR.rotation.x = k.elbowL.rotation.x;
  k.armL.rotation.z = -0.08 + 0.1 * down;
  k.armR.rotation.z = 0.08 - 0.1 * down;

  if (rise >= 0) {
    // Quick pop-up: drive off the planted foot with ball hugged to chest.
    const g = Math.sin(rise * Math.PI);
    const sr = smooth(rise);
    k.armL.rotation.x = lerp(-1.08, -1.02, sr);
    k.armR.rotation.x = k.armL.rotation.x;
    k.elbowL.rotation.x = lerp(-1.24, -1.18, sr);
    k.elbowR.rotation.x = k.elbowL.rotation.x;
    plantKnee.rotation.x += 0.28 * g;
    dropKnee.rotation.x += 0.2 * g;
  }
}

/**
 * LEGS_OUT_LOW: Explosive low save where the keeper kicks both legs out sideways out from
 * under her hips while snapping both hands down low onto the turf to smother or parry a fast
 * tight low shot near the feet.
 */
function applyLegsOutLow(k: PoseTarget, d: Dive): void {
  if (d.t < 0) return;
  const s = d.side; // body roll sign toward shot side
  const localShot = -s; // +1 = local +X (R side), -1 = local -X (L side)
  const ext = d.flight;
  let load = 0;
  let drop = 0;
  let snap = 0;
  let getup = -1;

  if (d.t < 0.06) {
    load = d.t / 0.06;
  } else if (d.t < ext) {
    const u = (d.t - 0.06) / Math.max(0.05, ext - 0.06);
    load = 1 - u;
    drop = smooth(u);
    snap = smooth(u * 1.35);
  } else if (d.t < ext + d.hold) {
    drop = 1;
    snap = 1;
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / Math.max(0.05, d.getup));
    getup = u;
    drop = 1 - smooth(u);
    snap = (1 - smooth(u)) * 0.85;
  }

  // Hips drop low while torso angles down toward the turf (distinct from a flat 90-deg dive).
  k.body.rotation.z = s * 0.62 * drop;
  k.body.rotation.x = 0.24 * load + 0.56 * drop;
  k.body.rotation.y = -localShot * 0.22 * drop;
  k.body.position.y = -0.05 * load - 0.22 * drop;
  k.root.position.y = 0;

  // Both legs kick/sweep sharply sideways out from under the hips away from the hands.
  const kickOut = -localShot; // positive rotation.z swings hanging legs toward +X
  k.legL.rotation.z = kickOut * 0.86 * drop + 0.1 * load;
  k.legR.rotation.z = kickOut * 0.72 * drop - 0.1 * load;
  k.legL.rotation.x = -0.25 * load - 0.42 * drop;
  k.legR.rotation.x = -0.25 * load - 0.28 * drop;
  k.kneeL.rotation.x = 0.7 * load + 0.32 * drop;
  k.kneeR.rotation.x = 0.7 * load + 0.44 * drop;

  // Both hands snap decisively down low toward the turf on the shot side.
  k.armL.rotation.x = -0.55 * load - 1.44 * snap;
  k.armR.rotation.x = -0.55 * load - 1.44 * snap;
  k.armL.rotation.z = -0.08 + localShot * 0.36 * snap;
  k.armR.rotation.z = 0.08 + localShot * 0.36 * snap;
  k.elbowL.rotation.x = -0.18 * snap;
  k.elbowR.rotation.x = -0.18 * snap;

  if (getup >= 0) {
    const g = Math.sin(getup * Math.PI);
    k.kneeL.rotation.x += 1.05 * g;
    k.kneeR.rotation.x += 0.9 * g;
    k.legL.rotation.x -= 0.55 * g;
    k.legR.rotation.x -= 0.45 * g;
    k.body.rotation.x += 0.35 * g;
    k.elbowL.rotation.x = -0.55 * g;
    k.elbowR.rotation.x = -0.55 * g;
  }
}

/**
 * KICK_SAVE: Planted athletic lunge extending one leg and boot/shin out low and wide to
 * deflect a hard low shot away (arms out for counterbalance, torso leaning away from the kick).
 */
function applyKickSave(k: PoseTarget, d: Dive): void {
  if (d.t < 0) return;
  const s = d.side;
  const localShot = -s; // +1 = R leg kicks toward +X, -1 = L leg kicks toward -X
  const kickRight = localShot > 0;
  const ext = d.flight;
  let lunge = 0;
  let kick = 0;
  let rec = -1;

  if (d.t < 0.06) {
    lunge = (d.t / 0.06) * 0.4;
  } else if (d.t < ext) {
    const u = (d.t - 0.06) / Math.max(0.05, ext - 0.06);
    lunge = 0.4 + 0.6 * smooth(u);
    kick = smooth(u * 1.25);
  } else if (d.t < ext + d.hold) {
    lunge = 1;
    kick = 1;
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / Math.max(0.05, d.getup));
    rec = u;
    lunge = 1 - smooth(u);
    kick = 1 - smooth(u);
  }

  const kickLeg = kickRight ? k.legR : k.legL;
  const kickKnee = kickRight ? k.kneeR : k.kneeL;
  const plantLeg = kickRight ? k.legL : k.legR;
  const plantKnee = kickRight ? k.kneeL : k.kneeR;

  // Outstretched blocking leg sweeps low and wide toward the shot side.
  kickLeg.rotation.z = localShot * 1.18 * kick;
  kickLeg.rotation.x = -0.36 * kick;
  kickKnee.rotation.x = 0.1 * kick;

  // Planted leg bends deeply to absorb the lunge.
  plantLeg.rotation.x = -0.38 * lunge;
  plantLeg.rotation.z = -localShot * 0.16 * lunge;
  plantKnee.rotation.x = 0.92 * lunge;

  // Torso leans away from the kicking leg for counterbalance while facing the shot.
  k.body.rotation.z = localShot * 0.34 * kick;
  k.body.rotation.x = 0.24 * lunge;
  k.body.rotation.y = -localShot * 0.26 * kick;
  k.body.position.y = -0.15 * lunge;
  k.root.position.y = 0;

  // Arms flung wide-low for balance.
  k.armL.rotation.z = -0.08 - 0.85 * kick;
  k.armR.rotation.z = 0.08 + 0.85 * kick;
  k.armL.rotation.x = -0.45 * lunge;
  k.armR.rotation.x = -0.45 * lunge;
  k.elbowL.rotation.x = -0.35 * lunge;
  k.elbowR.rotation.x = -0.35 * lunge;

  if (rec >= 0) {
    const g = Math.sin(rec * Math.PI);
    plantKnee.rotation.x += 0.22 * g;
  }
}

/**
 * BASKET_CATCH: Upright athletic step-in and clean chest/midriff basket catch with tucked
 * elbows and soft knee absorption — never hits the deck.
 */
function applyBasketCatch(k: PoseTarget, d: Dive): void {
  if (d.t < 0) return;
  const ext = d.flight;
  let absorb = 0;
  let cradle = 0;
  if (d.t < ext) {
    const u = d.t / Math.max(0.05, ext);
    absorb = smooth(u);
    cradle = smooth(u * 1.15);
  } else if (d.t < ext + d.hold) {
    absorb = 1;
    cradle = 1;
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / Math.max(0.05, d.getup));
    absorb = 1 - smooth(u);
    cradle = 1 - smooth(u) * 0.3;
  }
  k.legL.rotation.x = -0.2 * absorb;
  k.legR.rotation.x = -0.14 * absorb;
  k.kneeL.rotation.x = 0.46 * absorb;
  k.kneeR.rotation.x = 0.42 * absorb;
  k.legL.rotation.z = 0.1 * absorb;
  k.legR.rotation.z = -0.1 * absorb;
  k.body.rotation.x = 0.22 * absorb;
  k.body.rotation.z = d.side * 0.08 * absorb;
  k.body.position.y = -0.065 * absorb;
  k.root.position.y = 0;
  k.armL.rotation.x = -1.08 * cradle;
  k.armR.rotation.x = -1.08 * cradle;
  k.elbowL.rotation.x = -1.32 * cradle;
  k.elbowR.rotation.x = -1.32 * cradle;
  k.armL.rotation.z = -0.08 + 0.16 * cradle;
  k.armR.rotation.z = 0.08 - 0.16 * cradle;
}

/**
 * HIGH_CATCH: Upright athletic hop and overhead high-reach catch or fingertip tip, landing
 * cleanly on both feet without collapsing to the turf.
 */
function applyHighCatch(k: PoseTarget, d: Dive): void {
  if (d.t < 0) return;
  const ext = d.flight;
  let hop = 0;
  let reach = 0;
  let land = 0;
  if (d.t < 0.07) {
    land = d.t / 0.07;
  } else if (d.t < ext) {
    const u = (d.t - 0.07) / Math.max(0.05, ext - 0.07);
    hop = Math.sin(u * Math.PI * 0.65);
    reach = smooth(u * 1.25);
    land = 1 - u;
  } else if (d.t < ext + d.hold) {
    const u = (d.t - ext) / Math.max(0.05, d.hold);
    hop = Math.cos(u * Math.PI * 0.5);
    reach = 1 - 0.18 * u;
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / Math.max(0.05, d.getup));
    hop = 0;
    reach = (1 - smooth(u)) * 0.45;
    land = Math.sin(u * Math.PI) * 0.75;
  }
  k.root.position.y = Math.max(0, d.peak * hop);
  k.body.rotation.x = -0.15 * reach + 0.14 * land;
  k.body.rotation.z = d.side * 0.18 * reach;
  k.body.position.y = -0.06 * land;
  k.armL.rotation.x = lerp(-1.05, -2.62, reach);
  k.armR.rotation.x = lerp(-1.05, -2.62, reach);
  k.elbowL.rotation.x = lerp(-1.15, -0.2, reach);
  k.elbowR.rotation.x = lerp(-1.15, -0.2, reach);
  k.armL.rotation.z = -0.08 - 0.14 * reach;
  k.armR.rotation.z = 0.08 + 0.14 * reach;
  k.kneeL.rotation.x = 0.62 * land + 0.18 * hop;
  k.kneeR.rotation.x = 0.62 * land + 0.34 * hop;
  k.legL.rotation.x = -0.22 * land - 0.12 * hop;
  k.legR.rotation.x = -0.22 * land + 0.08 * hop;
}

/**
 * COLLAPSE_SAVE: one-leg collapse for shots just to the side of the keeper. The near-side leg
 * folds underneath (knee bent, tucked down toward the turf) while the trail leg angles out for
 * balance; the hips drop straight down and shift a little toward the ball. The chest stays
 * upright and square to the shot (only a slight forward lean, almost no sideways roll), and both
 * hands come together low on the shot side to form a clean scoop / basket behind the ball.
 */
function applyCollapseSave(k: PoseTarget, d: Dive): void {
  if (d.t < 0) return;
  const s = d.side; // body roll sign toward shot side
  const localShot = -s; // +1 = shot on local +X (right), -1 = left
  const ext = d.flight;
  let drop = 0;
  let scoop = 0;
  let getup = -1;
  if (d.t < ext) {
    const u = d.t / Math.max(0.05, ext);
    drop = smooth(u);
    scoop = smooth(u * 1.2);
  } else if (d.t < ext + d.hold) {
    drop = 1;
    scoop = 1;
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / Math.max(0.05, d.getup));
    getup = u;
    drop = 1 - smooth(u);
    scoop = 1 - smooth(u) * 0.4;
  }
  const near = localShot > 0 ? { leg: k.legR, knee: k.kneeR, sign: 1 } : { leg: k.legL, knee: k.kneeL, sign: -1 };
  const trail = localShot > 0 ? { leg: k.legL, knee: k.kneeL, sign: -1 } : { leg: k.legR, knee: k.kneeR, sign: 1 };

  // Chest upright and square behind the ball: slight forward lean, very slight side tilt.
  k.body.rotation.x = 0.2 * drop;
  k.body.rotation.z = s * 0.1 * drop;
  k.body.rotation.y = -localShot * 0.08 * drop;
  k.body.position.y = -0.25 * drop;
  k.root.position.y = 0;

  // Near leg collapses underneath: thigh swings out toward the shot and forward, knee deeply bent.
  near.leg.rotation.z = -near.sign * 0.62 * drop + near.sign * 0.0;
  near.leg.rotation.x = -0.42 * drop;
  near.knee.rotation.x = 2.25 * drop;
  // Trail leg angles out to the other side, knee bent, for balance.
  trail.leg.rotation.z = -trail.sign * 0.78 * drop;
  trail.leg.rotation.x = -0.2 * drop;
  trail.knee.rotation.x = 1.25 * drop;

  // Both hands together low on the shot side, forming a scoop behind the ball, then into the chest.
  const tuck = d.t >= ext && getup < 0 ? smooth((d.t - ext) / Math.max(0.08, d.hold)) : 0;
  const ax = lerp(-1.05 * scoop, -1.05, tuck);
  k.armL.rotation.x = ax;
  k.armR.rotation.x = ax;
  k.elbowL.rotation.x = lerp(-0.35 * scoop, -1.2, tuck);
  k.elbowR.rotation.x = k.elbowL.rotation.x;
  k.armL.rotation.z = -0.08 + localShot * 0.55 * scoop;
  k.armR.rotation.z = 0.08 + localShot * 0.55 * scoop;

  if (getup >= 0) {
    const g = Math.sin(getup * Math.PI);
    k.kneeL.rotation.x += 0.5 * g;
    k.kneeR.rotation.x += 0.5 * g;
    k.body.rotation.x += 0.15 * g;
  }
}

/** Full-stretch power dive with organic per-dive variation, or dispatches to specialized save poses. */
export function applyDive(k: PoseTarget, d: Dive): void {
  if (d.kind === "COLLAPSE_SAVE") {
    applyCollapseSave(k, d);
    return;
  }
  if (d.kind === "KNEE_DROP_SCOOP") {
    applyKneeDropScoop(k, d);
    return;
  }
  if (d.kind === "LEGS_OUT_LOW") {
    applyLegsOutLow(k, d);
    return;
  }
  if (d.kind === "KICK_SAVE") {
    applyKickSave(k, d);
    return;
  }
  if (d.kind === "BASKET_CATCH") {
    applyBasketCatch(k, d);
    return;
  }
  if (d.kind === "HIGH_CATCH") {
    applyHighCatch(k, d);
    return;
  }

  // STRETCH_DIVE: full-stretch power dive with natural variation in reach, roll, and leg split.
  const s = d.side;
  const ext = d.flight;
  const reachVar = d.reachVar ?? 1;
  const legSplit = d.legSplit ?? 0;
  const pitchBias = d.pitchBias ?? 0;
  let rollAmt = 0;
  let lift = 0;
  let reach = 0;
  let crouch = 0;
  let getup = -1;
  if (d.t < 0) return;
  if (d.t < 0.07) {
    crouch = d.t / 0.07;
  } else if (d.t < ext) {
    const u = (d.t - 0.07) / Math.max(0.05, ext - 0.07);
    rollAmt = smooth(u);
    reach = smooth(u * 1.25);
    crouch = 1 - u;
    lift = d.peak * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.5) + d.ground * rollAmt * 0.25;
  } else if (d.t < ext + d.hold) {
    const u = (d.t - ext) / Math.max(0.05, d.hold);
    rollAmt = 1;
    reach = 1 - 0.2 * u;
    lift = lerp(d.peak, d.ground, smooth(u * 1.5));
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / Math.max(0.05, d.getup));
    getup = u;
    rollAmt = 1 - smooth(u);
    reach = (1 - smooth(u)) * 0.8;
    lift = d.ground * (1 - smooth(u));
  }
  k.body.rotation.z = s * d.roll * rollAmt;
  k.root.position.y = Math.max(0, lift);
  k.body.rotation.x = pitchBias * rollAmt;
  const armUp = 2.72 * reachVar;
  k.armL.rotation.x = -armUp * reach - 0.35 * (1 - reach) * Math.min(1, d.t / 0.07);
  k.armR.rotation.x = -(armUp * (0.94 + 0.08 * (1 - Math.abs(legSplit)))) * reach - 0.35 * (1 - reach) * Math.min(1, d.t / 0.07);
  k.armL.rotation.z = -0.08 - 0.22 * reach;
  k.armR.rotation.z = 0.08 + 0.22 * reach;
  k.elbowL.rotation.x = -0.08;
  k.elbowR.rotation.x = -0.08;
  k.kneeL.rotation.x = 0.95 * crouch + (0.24 + legSplit * 0.5) * rollAmt;
  k.kneeR.rotation.x = 0.95 * crouch + (0.34 - legSplit * 0.5) * rollAmt;
  k.legL.rotation.x = -0.3 * crouch + (0.22 + legSplit) * rollAmt;
  k.legR.rotation.x = -0.3 * crouch + (-0.16 - legSplit) * rollAmt;
  k.body.position.y = -0.07 * crouch;
  if (d.t >= ext && d.t < ext + d.hold) {
    k.kneeL.rotation.x = 0.45;
    k.kneeR.rotation.x = 0.3;
  }
  if (getup >= 0) {
    const g = Math.sin(getup * Math.PI);
    k.kneeL.rotation.x = 0.25 + 1.35 * g;
    k.kneeR.rotation.x = 0.25 + 1.15 * g;
    k.legL.rotation.x = -0.95 * g;
    k.legR.rotation.x = -0.65 * g;
    k.body.rotation.x = 0.6 * g;
    k.armL.rotation.x = lerp(k.armL.rotation.x, -0.8, smooth(getup));
    k.armR.rotation.x = lerp(k.armR.rotation.x, -0.8, smooth(getup));
    k.elbowL.rotation.x = -0.6 * g;
    k.elbowR.rotation.x = -0.6 * g;
    k.body.position.y = -0.08 * g;
  }
}
