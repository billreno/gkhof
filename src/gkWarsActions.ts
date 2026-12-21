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
export type DiveKind = "LOW" | "MID" | "HIGH" | "COLLAPSE";

export type Dive = {
  kind: DiveKind;
  delay: number;
  t: number; // seconds since launch (negative before launch)
  side: number; // root-local lateral sign (+1 = toward root local +X)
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

/** Bend down and pick the ball up with both hands. */
export function applyPickup(k: PoseTarget, p: Pickup): void {
  const u = Math.min(1, p.t / p.dur);
  const bend = u < 0.4 ? smooth(u / 0.4) : u < 0.56 ? 1 : 1 - smooth((u - 0.56) / 0.44);
  const rise = smooth((u - 0.5) / 0.3); // ball brought up into the hands
  k.body.rotation.x = 1.1 * bend;
  k.body.position.y = -0.11 * bend;
  k.legL.rotation.x = -0.38 * bend;
  k.legR.rotation.x = -0.38 * bend;
  k.kneeL.rotation.x = 1.1 * bend;
  k.kneeR.rotation.x = 1.1 * bend;
  k.armL.rotation.x = -0.3 * bend - 1.05 * rise;
  k.armR.rotation.x = k.armL.rotation.x;
  k.elbowL.rotation.x = -0.1 - 1.15 * rise;
  k.elbowR.rotation.x = k.elbowL.rotation.x;
  k.armL.rotation.z = -0.08 - 0.12 * bend;
  k.armR.rotation.z = 0.08 + 0.12 * bend;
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

/** Dive: load -> full extension (low sprawl / mid-air / high fingertip) -> land -> scramble up. */
/**
 * Forward collapse / low-ball smother: step forward into the shot line, drop the knees and
 * shins forward-and-under, fold the torso forward over the ball, scoop and cushion it against
 * the chest / stomach on the turf, then rise smoothly back to standing with the ball secured.
 * Figure faces local +Z (toward the shooter); positive rotation.x tips the body forward.
 */
export function applyCollapse(k: PoseTarget, d: Dive): void {
  if (d.t < 0) return;
  const ext = d.flight;
  let down = 0; // 0 standing .. 1 fully collapsed over the ball
  let step = 0;
  let scoop = 0;
  let rise = -1;
  if (d.t < 0.08) {
    step = d.t / 0.08;
  } else if (d.t < ext) {
    const u = (d.t - 0.08) / (ext - 0.08);
    step = 1;
    down = smooth(u);
    scoop = smooth(u * 1.2);
  } else if (d.t < ext + d.hold) {
    step = 1;
    down = 1;
    scoop = 1;
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / d.getup);
    rise = u;
    down = 1 - smooth(u);
    scoop = 1;
    step = 1 - smooth(u);
  }
  // Knees drop forward-and-under: thighs swing forward, shins fold back under the body.
  k.legL.rotation.x = -0.35 * step * (1 - down) - 1.22 * down;
  k.legR.rotation.x = -0.35 * step * (1 - down) - 1.12 * down;
  k.kneeL.rotation.x = 0.7 * step * (1 - down) + 2.25 * down;
  k.kneeR.rotation.x = 0.7 * step * (1 - down) + 2.25 * down;
  k.legL.rotation.z = 0.1 * down;
  k.legR.rotation.z = -0.1 * down;
  // Torso folds forward over the ball.
  k.body.rotation.x = 0.22 * step * (1 - down) + 1.02 * down;
  k.body.position.y = -0.05 * step * (1 - down) - 0.2 * down;
  k.root.position.y = 0;
  // Arms reach forward / down to scoop the ball.
  k.armL.rotation.x = -0.9 * step * (1 - scoop) - 1.3 * scoop;
  k.armR.rotation.x = k.armL.rotation.x;
  k.elbowL.rotation.x = -0.2 * scoop - 0.75 * down;
  k.elbowR.rotation.x = k.elbowL.rotation.x;
  k.armL.rotation.z = -0.08 + 0.02 * down;
  k.armR.rotation.z = 0.08 - 0.02 * down;
  if (rise >= 0) {
    // rising: the ball stays hugged to the chest / stomach while the knees drive up
    const g = Math.sin(rise * Math.PI);
    const sr = smooth(rise);
    k.armL.rotation.x = lerp(-1.3, -1.05, sr);
    k.armR.rotation.x = k.armL.rotation.x;
    k.elbowL.rotation.x = lerp(-0.95, -1.25, sr);
    k.elbowR.rotation.x = k.elbowL.rotation.x;
    k.kneeL.rotation.x += 0.35 * g;
    k.kneeR.rotation.x += 0.35 * g;
  }
}

export function applyDive(k: PoseTarget, d: Dive): void {
  if (d.kind === "COLLAPSE") {
    applyCollapse(k, d);
    return;
  }
  const s = d.side;
  const ext = d.flight;
  let rollAmt = 0;
  let lift = 0;
  let reach = 0;
  let crouch = 0;
  let getup = -1;
  if (d.t < 0) return;
  if (d.t < 0.07) {
    crouch = d.t / 0.07;
  } else if (d.t < ext) {
    const u = (d.t - 0.07) / (ext - 0.07);
    rollAmt = smooth(u);
    reach = smooth(u * 1.25);
    crouch = 1 - u;
    if (d.kind === "LOW") lift = d.peak * Math.sin(u * Math.PI) * 0.5 + d.ground * rollAmt;
    else lift = d.peak * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.5);
  } else if (d.t < ext + d.hold) {
    const u = (d.t - ext) / d.hold;
    rollAmt = 1;
    reach = 1 - 0.2 * u;
    lift = d.kind === "LOW" ? d.ground : lerp(d.peak, d.ground, smooth(u * 1.5));
  } else {
    const u = Math.min(1, (d.t - ext - d.hold) / d.getup);
    getup = u;
    rollAmt = 1 - smooth(u);
    reach = (1 - smooth(u)) * 0.8;
    lift = d.ground * (1 - smooth(u));
  }
  k.body.rotation.z = s * d.roll * rollAmt;
  k.root.position.y = Math.max(0, lift);
  k.body.rotation.x = d.kind === "HIGH" ? -0.22 * rollAmt : 0.08 * rollAmt;
  const armUp = d.kind === "LOW" ? 2.4 : 2.95;
  k.armL.rotation.x = -armUp * reach - 0.35 * (1 - reach) * Math.min(1, d.t / 0.07);
  k.armR.rotation.x = -armUp * reach - 0.35 * (1 - reach) * Math.min(1, d.t / 0.07);
  k.armL.rotation.z = -0.08 - 0.22 * reach;
  k.armR.rotation.z = 0.08 + 0.22 * reach;
  k.elbowL.rotation.x = -0.06;
  k.elbowR.rotation.x = -0.06;
  k.kneeL.rotation.x = 0.95 * crouch + 0.25 * rollAmt;
  k.kneeR.rotation.x = 0.95 * crouch + 0.35 * rollAmt;
  k.legL.rotation.x = -0.3 * crouch + 0.25 * rollAmt;
  k.legR.rotation.x = -0.3 * crouch - 0.15 * rollAmt;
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
