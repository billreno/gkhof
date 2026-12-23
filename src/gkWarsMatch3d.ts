import * as THREE from "three";
import {
  applyPostPointSubstitution,
  createTeamMatchState,
  pointWinProbabilityForRatings,
  type GkTeam,
  type Role111,
  type TeamMatchState,
} from "./gkWarsEngine";
import type { OutdoorFrame } from "./gkWarsOutdoor";
import type { CrowdEvent, CrowdFieldState, CrowdThreat } from "./gkWarsCrowd";
import { gkWarsWoodMaterial } from "./woodFigure";
import { createSoccerBall } from "./soccerBall";
import {
  angleDamp,
  applyDive,
  applyIdle,
  applyPickup,
  applyReact,
  applyRelease,
  applySetPosition,
  applyShuffle,
  applySupportReact,
  isGroundStyle,
  isThrowStyle,
  neutralPose,
  newAnim,
  RELEASE_TIMING,
  type Dive,
  type DiveKind,
  type KeeperAnim,
  type ReleaseStyle,
  type SupportReactKind,
} from "./gkWarsActions";

export interface MatchHudSnapshot {
  stateA: TeamMatchState;
  stateB: TeamMatchState;
  playByPlay: string;
  deficitSide: "A" | "B" | null;
  deficitPlayerName: string | null;
  finished: boolean;
  winner: GkTeam | null;
  /** Per-keeper match stats from the match actually played (reset at every startMatch). */
  stats: MatchStatsSnapshot;
}

/** One keeper's tally for the current match. */
export interface KeeperMatchStats {
  id: string;
  name: string;
  saves: number;
  goalsScored: number;
  shotsChased: number;
}

export interface TeamMatchStats {
  team: GkTeam;
  score: number;
  /** Every keeper on the team's 5-player roster, in roster order. */
  keepers: KeeperMatchStats[];
  totals: { saves: number; goalsScored: number; shotsChased: number };
}

export interface MatchStatsSnapshot {
  teamA: TeamMatchStats;
  teamB: TeamMatchStats;
  /** True if "Skip to Final Score" resolved part of the match without playing it out. */
  skippedRemainder: boolean;
}

type Side = "A" | "B";

// ---------------------------------------------------------------------------
// Real-world scale. The pitch group is scaled 1.15, so local units = metres / 1.15.
// ---------------------------------------------------------------------------
const PS = 1.15;
const M = (metres: number) => metres / PS;
const BALL_R = M(0.11); // FIFA size 5
const GOAL_HALF_W = M(7.32 / 2); // regulation goal mouth half-width
const CROSSBAR = M(2.44); // regulation crossbar height
const TOUCH_Z = 8.2; // touchlines (pitch local)
const SIDE_Z = 9.3; // outer sideline route for ball chasers (outside the touchline)
const HALF_MARGIN = M(0.35); // keep active keepers this far on their own side of halfway
const GOAL_LINE = 12.5;

/** Life-size keeper scale: the sculpt is ~1.45 units tall, pitch group is scaled 1.15. */
const KEEPER_SCALE = 1.045;
/** Brisk but realistic sprint pace for a keeper chasing a shanked ball (metres / second). */
const SPRINT_MPS = 6.6;
/** GKH-231: loose-ball chaser stoop pickup / hand carry timings. */
const CHASE_PICKUP_DUR = 0.56;
const CHASE_SETDOWN_DUR = 0.62;
const CHASE_CARRY_MPS = 4.3;
/** Easy jog pace when dribbling the ball at the feet (metres / second). */
const JOG_MPS = 3.2;
/** Share of eligible hand-held shots / distributions struck as a side volley. */
const SIDE_VOLLEY_HAND_SHARE = 0.74;

type Chase = {
  active: boolean;
  deposited: boolean;
  depositIdx: number;
  side: Side;
  idx: number;
  path: { x: number; z: number }[];
  seg: number;
  segStart: { x: number; z: number };
  segT: number;
  pickedUp: boolean;
  ballPos: THREE.Vector3;
  attacksLeft: number;
  arrivedHome: boolean;
  name: string;
  /** Segment index at whose completion she reaches the ball. */
  ballSeg: number;
  /** Early chase: she started sprinting as soon as the miss cleared the frame, while the
   *  shanked ball is still in flight; the ball is handed to the chase mesh when it settles. */
  awaitingBall: boolean;
  behindGoal: boolean;
  /** GKH-231 (Billy, t736u): she stoops to scoop the loose ball up with her hands, carries it
   *  in her hands back to her pile, and bends to set it down there. */
  scoop: "none" | "pickup" | "carry" | "setdown";
  scoopT: number;
  setFrom: THREE.Vector3 | null;
  setTo: THREE.Vector3 | null;
  released: boolean;
  /** A teammate is using the single loose-ball mesh, so this chase keeps the old turf dribble. */
  dribbleOnly: boolean;
  /** Route was extended out to the resting ball (once per chase). */
  extended: boolean;
  /** This chase's own loose-ball mesh. */
  mesh: THREE.Mesh;
};

type KeeperMesh = {
  root: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group; // shoulder pivot
  armR: THREE.Group; // shoulder pivot
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  legL: THREE.Group; // hip pivot
  legR: THREE.Group; // hip pivot
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  shirtMat: THREE.Material;
  shortsMat: THREE.Material;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  /** Floating role + surname nameplate sprite above the keeper. */
  labelSprite: THREE.Sprite;
  /** Whether this keeper was built with a nameplate at all (side-volley figures pass false). */
  labelShown: boolean;
  homeX: number;
  homeZ: number;
  curX: number;
  curZ: number;
  divePhase: number;
  diveDir: number;
  outOfPlay: boolean;
  gait: number; // stride phase (radians)
  runAmt: number; // 0..1 sprint blend
  jogAmt: number; // 0..1 jog blend
  anim: KeeperAnim;
};

type RallyAction = {
  kind: "HOLD_THROW" | "DRIBBLE_KICK";
  side: Side;
  actorIdx: 0 | 1 | 2;
  outcome: "SAVE" | "GOAL" | "MISS_CHASE";
  saverIdx: 0 | 1 | 2;
  targetY: number;
  targetZ: number;
  missKind?: "WIDE" | "OVER";
  missSeverity?: 1 | 2 | 3;
  landX?: number;
  landZ?: number;
  style?: ReleaseStyle;
  channel?: number;
};

type Duty = {
  tx: number;
  tz: number;
  pace: number; // m/s cap
  shuffle: boolean; // face the ball and side-shuffle
  frozen: boolean;
};

type ShotPlan = {
  act: RallyAction;
  defSide: Side;
  arrive: number;
  clock: number;
  divers: number[];
  resolved: boolean;
};

type Pile = { side: Side; x: number; z: number; balls: THREE.Mesh[]; count: number; replenishT: number };
type PileAnim = {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  hide: boolean;
};

type GoalDrop = {
  t: number;
  dir: number;
  x: number;
  z: number;
  y0: number;
  vy: number;
  settled: boolean;
  rollVz: number;
  bounced: boolean;
  settleT?: number;
};

type ShotLog = { t: number; outcome: string; defenders: number; divers: number; kinds: string[]; saverDived: boolean };
type ReleaseLog = { t: number; style: ReleaseStyle; shot: boolean; gap: number; ballY: number };
type GoalLog = { t: number; minYAfterNet: number; settledY: number; retrieverDist: number; pickedUp: boolean; maxBend: number; fell: boolean };


const yaw2 = (dx: number, dz: number) => Math.atan2(dx, dz);
const PILE_START = 6;
/**
 * GKH-213 (Billy, t712u): both extra-ball stacks sit behind their own team's goal, just outside
 * the back of the net (back bar |x| = 12.5 + 2.0 m = 14.239 local), slightly off-centre toward
 * the +z (A) / -z (B) post so the duck-around-the-post route reaches them cleanly.
 */
const PILE_BACK_X = 15.1;
const PILE_BACK_Z = 2.5;
/** Pile slots: 4 base balls, 3 above, 1 on top, then a second tier of extras (dx, y, dz). */
const PILE_SLOTS: [number, number, number][] = (() => {
  const R = BALL_R;
  const d = R * 2.02;
  const up = d * Math.sqrt(2 / 3);
  const base = R * 0.97;
  const out: [number, number, number][] = [];
  const ring = (n: number, rad: number, y: number, off: number) => {
    for (let i = 0; i < n; i++) {
      const a = off + (i * Math.PI * 2) / n;
      out.push([Math.cos(a) * rad, y, Math.sin(a) * rad]);
    }
  };
  ring(4, d * 0.71, base, 0.4);
  ring(3, d * 0.58, base + up, 0.9);
  out.push([0, base + 2 * up, 0]);
  ring(3, d * 1.9, base, 0.2);
  return out;
})();

type Fetch = {
  side: Side;
  idx: number;
  stage: "toPile" | "pickup" | "drop" | "back";
  dropT: number;
  spot: { x: number; z: number };
  ball: THREE.Mesh | null;
  fast?: boolean;
  /** Waypoints around the outside of her own goal to the pile stand spot. */
  path: { x: number; z: number }[];
  wp: number;
  /** Waypoints back around the goal into her attacking half. */
  backPath: { x: number; z: number }[];
  backWp: number;
  /** Where she brings the fresh ball back into play. */
  home: { x: number; z: number };
};

type ReboundCollect = {
  side: Side;
  idx: number;
  x: number;
  z: number;
  t: number;
};

/** Ground-strike pacing (Billy t709u): brief settle with the ball at her feet, then a short dribble at a brisk pace. */
const GROUND_SETTLE = 0.25;
const GROUND_DRIBBLE_MAX = 3.0;
const GROUND_DRIBBLE_MPS = 4.4;

type Retrieve = {
  side: Side;
  idx: number;
  stage: "wait" | "go" | "pickup" | "drop" | "out";
  dropT: number;
  log: GoalLog;
  /** true once the next attack has restarted with a fresh ball: the scored ball lives on the spare mesh. */
  background?: boolean;
  deposit?: { x: number; z: number };
  /** Billy (t731u): approach gate in front of her own goal mouth (entered once, from the field side). */
  mouth?: { x: number; z: number } | null;
  via?: { x: number; z: number };
};

/** Seconds from a goal crossing the line to the conceding team restarting with a fresh ball. */
const GOAL_RESTART_DELAY = 0.75;

/** Scripted put-down / dribble / pick-up sequence for a keeper in possession. */
type Carry = {
  pace?: number;
  stage: "drop" | "move" | "pickup";
  t: number;
  dur: number;
  tx: number;
  tz: number;
  moveT: number;
  /** What happens after the dribble: pick the ball back up into the hands (to throw), or
   *  leave it at the feet (to shoot off the turf). */
  then: "PICKUP" | "FEET";
};

type Dist = {
  side: Side;
  idx: number;
  style: ReleaseStyle;
  launch: () => void;
};

type Flight = {
  from: THREE.Vector3;
  to: THREE.Vector3;
  apex: number; // extra height at mid-flight (parabola)
  dur: number;
  t: number;
  roll?: { dir: THREE.Vector3; dist: number; bounce: number };
  driven?: boolean;
  fresh?: boolean;
  onDone: () => void;
};

function drawRoleBadge(cv: HTMLCanvasElement, role: Role111 | "SUB", lastName: string, bgHex: string) {
  const g = cv.getContext("2d")!;
  g.clearRect(0, 0, cv.width, cv.height);
  g.fillStyle = "rgba(24, 20, 16, 0.82)";
  g.beginPath();
  g.roundRect(4, 4, cv.width - 8, cv.height - 8, 12);
  g.fill();
  g.strokeStyle = bgHex;
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = "#f7f1e3";
  g.font = "700 22px Montserrat, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const short = lastName.length > 11 ? lastName.slice(0, 10) + "…" : lastName;
  g.fillText(short, cv.width / 2, cv.height / 2 + 1);
}

function lastNameOf(fullName: string): string {
  const cleaned = fullName.replace(/\s*\([^)]*\)/g, "").trim();
  const parts = cleaned.split(/\s+/);
  return parts[parts.length - 1] || cleaned;
}

function kitNumberTexture(number: number, fg: number, kit: number): THREE.CanvasTexture {
  // High-resolution athletic block numerals with a clean contrast keyline.
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const g = cv.getContext("2d")!;
  g.clearRect(0, 0, S, S);
  const text = String(number);
  const fgHex = "#" + fg.toString(16).padStart(6, "0");
  const outline = lum(fg) > 0.5 ? "rgba(18, 16, 14, 0.92)" : "rgba(247, 243, 232, 0.95)";
  void kit;
  const family = '"Arial Black", "Helvetica Neue", Arial, Montserrat, sans-serif';
  let fontUsed = "";
  let size = text.length > 1 ? 330 : 410;
  g.font = "900 " + size + "px " + family;
  fontUsed = g.font;
  const maxW = S * (text.length > 1 ? 0.86 : 0.62);
  const w = g.measureText(text).width;
  if (w > maxW) {
    size = Math.floor(size * (maxW / w));
    g.font = "900 " + size + "px " + family;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.miterLimit = 2;
  // subtle soft backing shadow, then crisp keyline, then the solid numeral
  g.save();
  g.shadowColor = "rgba(0, 0, 0, 0.28)";
  g.shadowBlur = 10;
  g.shadowOffsetY = 4;
  g.lineWidth = Math.round(size * 0.11);
  g.strokeStyle = outline;
  g.strokeText(text, S / 2, S / 2 + size * 0.04);
  g.restore();
  g.fillStyle = fgHex;
  g.fillText(text, S / 2, S / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.userData.kitNumber = { size: S, font: "900 " + size + "px " + family, text };
  return tex;
}

/**
 * Curved decal that follows the tapered elliptical jersey torso, offset a fixed
 * distance outside the cloth, so a back number never sinks into or z-fights the shirt.
 */
function torsoDecalGeometry(cx: number, cy: number, w: number, h: number, back: boolean, offset: number): THREE.BufferGeometry {
  const segU = 16;
  const segV = 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const radiusAt = (y: number) => {
    const t = THREE.MathUtils.clamp((y - 0.72) / 0.48, 0, 1);
    return 0.135 + (0.165 - 0.135) * t;
  };
  for (let j = 0; j <= segV; j++) {
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const v = j / segV;
      const x = cx + (u - 0.5) * w;
      const y = cy + (v - 0.5) * h;
      const r = radiusAt(y);
      const rx = r * 1.05;
      const rz = r * 0.72;
      const q = Math.max(0, 1 - (x * x) / (rx * rx));
      const zSurf = rz * Math.sqrt(q);
      // outward normal of the ellipse x^2/rx^2 + z^2/rz^2 = 1
      const zs = back ? -zSurf : zSurf;
      let nx = x / (rx * rx);
      let nz = zs / (rz * rz);
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      pos.push(x + nx * offset, y, zs + nz * offset);
      // viewed from behind, screen-right is -x: mirror u so digits are not mirrored
      uv.push(back ? 1 - u : u, v);
    }
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + 1;
      const c = a + segU + 1;
      const d = c + 1;
      // back decal faces -Z (toward the viewer behind the keeper); front faces +Z
      if (back) idx.push(a, c, b, b, c, d);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Perceived luminance 0..1 of a hex colour. */
function lum(hex: number): number {
  return (0.2126 * ((hex >> 16) & 255) + 0.7152 * ((hex >> 8) & 255) + 0.0722 * (hex & 255)) / 255;
}

/**
 * Medium-walnut wooden architectural / foosball keeper:
 * smooth hairless turned-wood head, tapered team jersey, articulated wooden arms
 * (shoulder + elbow) with oversized white keeper gloves, and articulated wooden
 * legs (hip + knee) with tall team socks and dark cleats.
 */
/**
 * GKH-214: Goalkeeper Wars player nameplates are only shown to a visitor who is outdoors
 * near the pitch. Walking away from the pitch, or stepping back inside the Hall of Fame
 * (lobby, hallway, rotunda, library), fades them out and hides them.
 *
 * Outdoor-local frame: the glass wall sits near lz = 0 (local +z points outdoors), the
 * doorway passage reaches in to about lz = -3, and the pitch is centred at (-15, 33).
 * Returns opacity 0..1.
 */
export const GK_WARS_NAMEPLATE_ZONE = {
  pitchLX: -15,
  pitchLZ: 33,
  fullRadius: 24, // fully visible within this distance of the pitch centre (covers the perimeter walkway)
  hideRadius: 29, // fully hidden beyond this distance
  indoorLZ: 1.0, // at or behind this outdoor-local z the camera is at the doorway / inside the HOF: hidden
  outdoorLZ: 4.0, // fully outdoors past this z
} as const;

export function gkWarsNameplateOpacity(camLX: number, camLZ: number): number {
  const Z = GK_WARS_NAMEPLATE_ZONE;
  const smooth = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };
  const outdoor = smooth((camLZ - Z.indoorLZ) / (Z.outdoorLZ - Z.indoorLZ));
  const d = Math.hypot(camLX - Z.pitchLX, camLZ - Z.pitchLZ);
  const near = 1 - smooth((d - Z.fullRadius) / (Z.hideRadius - Z.fullRadius));
  return outdoor * near;
}

export function buildKeeperMesh(
  kitPrimary: number,
  kitSecondary: number,
  number: number,
  showLabel = true,
): KeeperMesh {
  const root = new THREE.Group();
  root.scale.setScalar(KEEPER_SCALE);

  const woodMat = gkWarsWoodMaterial();
  const shirtMat = new THREE.MeshLambertMaterial({ color: kitPrimary });
  const shortsMat = new THREE.MeshLambertMaterial({ color: kitSecondary });
  const sockMat = new THREE.MeshLambertMaterial({ color: kitSecondary });
  const trimColor = Math.abs(lum(kitSecondary) - lum(kitPrimary)) > 0.18 ? kitSecondary : 0xf4efe4;
  const trimMat = new THREE.MeshLambertMaterial({ color: trimColor });
  const gloveMat = new THREE.MeshLambertMaterial({ color: 0xf7f5ee });
  const strapMat = new THREE.MeshLambertMaterial({ color: 0xd9d3c4 });
  const shoeMat = new THREE.MeshLambertMaterial({ color: 0x1a1816 });

  const body = new THREE.Group();
  root.add(body);

  // ---- Legs: hip pivot -> thigh (shorts hem) -> knee pivot -> walnut lower leg -> sock -> cleat.
  const HIP_Y = 0.56;
  const THIGH = 0.25;
  const mkLeg = (sx: number) => {
    const hip = new THREE.Group();
    hip.position.set(sx, HIP_Y, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, THIGH + 0.02, 10), shortsMat);
    thigh.position.y = -THIGH / 2 + 0.01;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    hip.add(knee);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), woodMat);
    knee.add(joint);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.27, 10), woodMat);
    shin.position.y = -0.135;
    knee.add(shin);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.046, 0.2, 10), sockMat);
    sock.position.y = -0.18;
    knee.add(sock);
    const sockBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0545, 0.054, 0.035, 10), trimMat);
    sockBand.position.y = -0.095;
    knee.add(sockBand);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.19), shoeMat);
    shoe.position.set(0, -0.28, 0.035);
    knee.add(shoe);
    return { hip, knee };
  };
  const L = mkLeg(-0.085);
  const R = mkLeg(0.085);
  const legL = L.hip;
  const legR = R.hip;

  // Shorts with a thin side trim.
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.158, 0.24, 12), shortsMat);
  shorts.position.y = 0.62;
  const shortsHem = new THREE.Mesh(new THREE.CylinderGeometry(0.159, 0.16, 0.025, 12), trimMat);
  shortsHem.position.y = 0.512;

  // Clean geometric tapered jersey torso (slightly narrower at the waist), subtle side stripe.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.135, 0.48, 12), shirtMat);
  torso.position.y = 0.96;
  torso.scale.set(1.05, 1, 0.72);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 0.012), trimMat);
  stripe.position.set(0.1, 0.96, 0.1);
  stripe.rotation.z = -0.06;
  // Contrast collar ring at the neckline.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 6, 16), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.2;

  // Jersey numbers: front chest and back.
  const numFg = Math.abs(lum(trimColor) - lum(kitPrimary)) > 0.18 ? trimColor : 0xf7f1e3;
  const numTex = kitNumberTexture(number, numFg, kitPrimary);
  const numMat = new THREE.MeshBasicMaterial({
    map: numTex,
    transparent: true,
    alphaTest: 0.35,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  // Front chest number and back number: curved decals ~7 mm off the jersey cloth.
  const numPlate = new THREE.Mesh(torsoDecalGeometry(-0.02, 1.0, 0.13, 0.13, false, 0.007), numMat);
  numPlate.name = "kitNumberFront";
  numPlate.renderOrder = 1;
  const backNum = new THREE.Mesh(torsoDecalGeometry(0, 1.0, 0.23, 0.23, true, 0.007), numMat);
  backNum.name = "kitNumberBack";
  backNum.renderOrder = 1;

  // Smooth hairless turned-wood neck and head.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.09, 10), woodMat);
  neck.position.y = 1.225;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), woodMat);
  head.position.y = 1.325;
  head.scale.set(0.95, 1.08, 0.98);

  // ---- Arms: shoulder pivot -> sleeve -> elbow pivot -> walnut forearm -> padded white glove.
  const UPPER = 0.2;
  const makeArm = (sx: -1 | 1) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.2, 1.14, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, UPPER + 0.02, 10), shirtMat);
    sleeve.position.y = -UPPER / 2 + 0.01;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.051, 0.025, 10), trimMat);
    cuff.position.y = -UPPER + 0.02;
    piv.add(sleeve, cuff);
    piv.rotation.z = sx * 0.08;
    const elbow = new THREE.Group();
    elbow.position.y = -UPPER;
    piv.add(elbow);
    const ej = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), woodMat);
    elbow.add(ej);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.19, 10), woodMat);
    fore.position.y = -0.095;
    elbow.add(fore);
    // Oversized padded keeper glove with a wrist strap.
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.045, 10), strapMat);
    strap.position.y = -0.2;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), gloveMat);
    glove.position.set(0, -0.27, 0.012);
    glove.scale.set(1.0, 1.25, 0.62);
    glove.name = sx < 0 ? "keeperGloveL" : "keeperGloveR";
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), gloveMat);
    thumb.position.set(-sx * 0.06, -0.25, 0.02);
    thumb.scale.set(0.8, 1.4, 0.8);
    elbow.add(strap, glove, thumb);
    return { piv, elbow };
  };
  const AL = makeArm(-1);
  const AR = makeArm(1);
  const armL = AL.piv;
  const armR = AR.piv;

  body.add(legL, legR, shorts, shortsHem, torso, stripe, collar, numPlate, backNum, neck, head, armL, armR);

  // Floating role + surname sprite above keeper
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 256;
  labelCanvas.height = 56;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: true, depthWrite: false }),
  );
  sprite.name = "gkWarsNameplate";
  sprite.position.set(0, 1.72, 0);
  sprite.scale.set(1.5, 0.34, 1);
  // Normal depth testing: walls, glass frames and objects occlude the nameplate instead of
  // it drawing over everything (it used to bleed through the HOF walls).
  sprite.visible = showLabel;
  root.add(sprite);

  return {
    root,
    body,
    armL,
    armR,
    elbowL: AL.elbow,
    elbowR: AR.elbow,
    legL,
    legR,
    kneeL: L.knee,
    kneeR: R.knee,
    shirtMat,
    shortsMat,
    labelCanvas,
    labelTex,
    labelSprite: sprite,
    labelShown: showLabel,
    homeX: 0,
    homeZ: 0,
    curX: 0,
    curZ: 0,
    divePhase: 0,
    diveDir: 1,
    outOfPlay: false,
    gait: 0,
    runAmt: 0,
    jogAmt: 0,
    anim: newAnim(),
  };
}


/** GKH-231: arms cradling a ball at the chest / upper waist while jogging back with it. */
function applyChaseCarryArms(k: KeeperMesh, jog: number): void {
  const sway = Math.sin(k.gait) * 0.05 * jog;
  k.armL.rotation.x = -0.92 + sway;
  k.armR.rotation.x = -0.92 - sway;
  k.elbowL.rotation.x = -1.28;
  k.elbowR.rotation.x = -1.28;
  k.armL.rotation.z = -0.2;
  k.armR.rotation.z = 0.2;
}

/** GKH-231: bend down to set the carried ball onto the pile (u 0..1: down, release at ~0.5, back up). */
function applyChaseSetDown(k: KeeperMesh, u: number): void {
  u = Math.max(0, Math.min(1, u));
  const bend = u < 0.42 ? smooth(u / 0.42) : u < 0.56 ? 1 : 1 - smooth((u - 0.56) / 0.44);
  const held = 1 - smooth((u - 0.3) / 0.2); // arms lower the ball as she bends
  const pitch = 0.61 * bend;
  const flex = 1.6 * bend;
  k.body.rotation.x = pitch;
  k.legL.rotation.x = -flex - pitch;
  k.legR.rotation.x = -flex - pitch;
  k.kneeL.rotation.x = flex;
  k.kneeR.rotation.x = flex;
  const HIP_Y = 0.56, THIGH = 0.25, SOLE = 0.31;
  k.body.position.y = bend > 0 ? Math.min(0, SOLE + THIGH * Math.cos(flex) - HIP_Y * Math.cos(pitch)) : 0;
  const down = -0.3 * bend;
  k.armL.rotation.x = down * (1 - held) + -0.95 * held * (1 - bend) + (-0.55) * held * bend;
  k.armL.rotation.x = held > 0.5 ? -0.95 + 0.4 * bend : down;
  k.armR.rotation.x = k.armL.rotation.x;
  k.elbowL.rotation.x = held > 0.5 ? -1.2 + 0.9 * bend : -0.05 * bend;
  k.elbowR.rotation.x = k.elbowL.rotation.x;
  k.armL.rotation.z = -0.08 - 0.1 * held;
  k.armR.rotation.z = 0.08 + 0.1 * held;
}

const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));

/** Reset a keeper to a relaxed standing pose (all articulated joints). */
function resetPose(k: KeeperMesh): void {
  k.legL.rotation.set(0, 0, 0);
  k.legR.rotation.set(0, 0, 0);
  k.kneeL.rotation.set(0, 0, 0);
  k.kneeR.rotation.set(0, 0, 0);
  k.armL.rotation.set(0, 0, k.armL.rotation.z);
  k.armR.rotation.set(0, 0, k.armR.rotation.z);
  k.elbowL.rotation.set(0, 0, 0);
  k.elbowR.rotation.set(0, 0, 0);
  k.body.rotation.x = 0;
  k.body.position.y = 0;
}

/**
 * Athletic gait driven through hip + knee + shoulder + elbow pivots.
 *   sprint: high knees (hip drive ~0.95 rad, knee flexion up to ~1.35 rad on the
 *           swing/recovery), elbows bent ~1.35 rad pumping in opposition to the
 *           opposite leg, ~0.21 rad forward torso lean, stride bounce.
 *   jog:    softer version for dribbling.
 * Sign convention (figure faces local +Z): negative rotation.x swings a hanging
 * limb forward; positive rotation.x flexes the knee (heel back) and bends the elbow.
 */
function applyGait(k: KeeperMesh, sprint: number, jog: number): void {
  const amt = Math.max(sprint, jog);
  if (amt < 0.01) return;
  const ph = k.gait;
  const hipAmp = 0.42 * jog + 0.95 * sprint;
  const kneeLift = 0.35 * jog + 1.2 * sprint;
  const armAmp = 0.3 * jog + 0.9 * sprint;
  const elbowBase = 0.55 * jog + 1.35 * sprint;

  const legPose = (hip: THREE.Group, knee: THREE.Group, p: number) => {
    const fwd = Math.sin(p); // +1 = leg fully forward
    hip.rotation.x = -fwd * hipAmp * amt;
    // Knee flexes sharply while the leg swings forward (recovery / lift), and
    // extends again on the forward reach and push-off.
    const swing = Math.max(0, Math.cos(p));
    const trail = Math.max(0, -fwd);
    knee.rotation.x = (0.12 + kneeLift * swing * swing + 0.45 * sprint * trail) * amt;
  };
  legPose(k.legL, k.kneeL, ph);
  legPose(k.legR, k.kneeR, ph + Math.PI);

  const armPose = (shoulder: THREE.Group, elbow: THREE.Group, legPhase: number) => {
    // Opposite to the leg on the same side: arm swings forward as that leg goes back.
    const armFwd = -Math.sin(legPhase);
    shoulder.rotation.x = -armFwd * armAmp * amt;
    elbow.rotation.x = -(elbowBase + 0.15 * sprint * Math.max(0, armFwd)) * amt;
  };
  armPose(k.armL, k.elbowL, ph);
  armPose(k.armR, k.elbowR, ph + Math.PI);

  k.body.rotation.x = (0.06 * jog + 0.21 * sprint) * amt;
  // Stride bounce: lowest at mid-stance, highest in flight.
  k.body.position.y = (0.012 * jog + 0.035 * sprint) * amt * (0.5 - 0.5 * Math.cos(2 * ph));
}

const smooth = (u: number) => {
  const v = Math.max(0, Math.min(1, u));
  return v * v * (3 - 2 * v);
};

/**
 * Live 3D 3v3 Goalkeeper Wars spectator match mounted on the main outdoor field.
 * Pitch local coordinates (matching hall.ts):
 *   outLocal center = (-15, 33), scale = 1.15
 *   x in [-12.5, +12.5] (goals at x = -12.5 for Team A and x = +12.5 for Team B)
 *   z in [-8.2, +8.2] touchlines
 *
 * Rules enforced here:
 *   - The ball is always either travelling (shot / pass / roll / spare-ball roll-in)
 *     or held still in a keeper's hands / at their feet. It never teleports.
 *   - Active keepers never cross the halfway line.
 *   - A keeper who shanks a shot off the frame leaves to retrieve it by running
 *     around the OUTSIDE of the pitch along the sideline, and stays out of play for
 *     1, 2 or 3 opposing attacks on their goal depending on how far the shank went.
 *   - No moving with the ball in hand: while a keeper holds the ball in her hands she
 *     stays planted (pivoting / winding up is fine). She either distributes from where
 *     she stands, or puts the ball down on the turf at her feet first and then dribbles
 *     with her feet.
 */
export class GkWarsMatch3D {
  readonly group: THREE.Group;
  private readonly pitchGroup: THREE.Group;
  private readonly outFrame: OutdoorFrame;
  private readonly ball: THREE.Mesh;
  private readonly chaseBall: THREE.Mesh;
  private readonly extraChaseBalls: THREE.Mesh[] = [];
  private readonly spareBall: THREE.Mesh;
  private keepersA: KeeperMesh[] = [];
  private keepersB: KeeperMesh[] = [];
  /** Sideline substitutes: [team A sub 0, team A sub 1, team B sub 0, team B sub 1]. */
  private benchFigs: { side: Side; slot: 0 | 1; k: KeeperMesh; shownId: string | null; swapT: number; baseX: number; baseZ: number }[] = [];

  private stateA!: TeamMatchState;
  private stateB!: TeamMatchState;
  private speed = 1;
  private active = false;
  private finished = false;
  private winner: GkTeam | null = null;
  private playByPlay = "Teams taking the pitch in 1-1-1 formation.";
  private onHudUpdate: ((snap: MatchHudSnapshot) => void) | null = null;
  private onCrowdEvent: ((ev: CrowdEvent) => void) | null = null;
  private prevCrowdPos = new Map<string, { x: number; z: number }>();
  private statsA = new Map<string, KeeperMatchStats>();
  private statsB = new Map<string, KeeperMatchStats>();
  private skippedRemainder = false;

  private rallyQueue: RallyAction[] = [];
  private currentAction: RallyAction | null = null;
  private pointWinnerPending: Side = "A";
  private deficitSide: Side | null = null;
  private deficitPlayerName: string | null = null;

  // Sequencing
  private pending: { t: number; fn: () => void }[] = [];
  private flight: Flight | null = null;
  private ballHolder: { side: Side; idx: number; mode: "HANDS" | "FEET"; viaPass?: boolean } | null = null;
  // No-carry rule: spot where each keeper stood when she took the ball into her hands.
  private handsAnchor = new Map<KeeperMesh, { x: number; z: number }>();
  private prepCarry: Carry | null = null;
  private ballVisibleMain = true;
  private kickoffPending = false;
  private chases: Chase[] = [];

  // GKH-144 action state
  private simT = 0;
  private seq = 0;
  private lanes: Record<Side, number[]> = { A: [0, 1, 2], B: [0, 1, 2] };
  private duties = new Map<KeeperMesh, Duty>();
  private shotPlan: ShotPlan | null = null;
  private piles: Record<Side, Pile> | null = null;
  private pileAnims: PileAnim[] = [];
  private goalDrop: GoalDrop | null = null;
  private looseBall: { x: number; z: number } | null = null;
  private ballAnchor: THREE.Vector3 | null = null;
  private lastSaveKind: DiveKind | null = null;
  private recentSaveKinds: DiveKind[] = [];
  private currentSaveKind: DiveKind | null = null;
  private reboundCollect: ReboundCollect | null = null;
  readonly debug = {
    shots: [] as ShotLog[],
    releases: [] as ReleaseLog[],
    piles: [] as { t: number; side: Side; count: number; why: string }[],
    goals: [] as GoalLog[],
    carries: { drops: 0, dribbles: 0, pickupsAfterDribble: 0, stationaryHandShots: 0, stationaryHandPasses: 0, fetchDribbles: 0, retrieveDribbles: 0, chaseDribbles: 0 },
    handTravel: { maxEpisodeM: 0, totalM: 0, episodes: 0, violations: 0 },
    passes: [] as { t: number; fromSide: Side; fromIdx: number; toSide: Side; toIdx: number; style: ReleaseStyle | "ROLL"; teammate: boolean; receiverMode: "HANDS" | "FEET"; startY: number; maxY: number; endY: number }[],
    volley: { eligibleHandShots: 0, sideVolleys: 0, feetShots: 0 },
    feetToHands: 0,
    overMisses: [] as { samples: { x: number; y: number; z: number; t: number }[]; dir: number; landDistM: number; minHorizRatio: number; maxDropJump: number }[],
    collapses: [] as { t: number; outcome: string; targetY: number; lateral: number; saver: boolean }[],
    saveKinds: {
      KNEE_DROP_SCOOP: 0,
      LEGS_OUT_LOW: 0,
      KICK_SAVE: 0,
      BASKET_CATCH: 0,
      HIGH_CATCH: 0,
      STRETCH_DIVE: 0,
      COLLAPSE_SAVE: 0,
    } as Record<DiveKind, number>,
    rebounds: {
      cleanCatches: 0,
      inBounds: 0,
      outOfBounds: 0,
      oobChases: 0,
      oobImmediateRestarts: 0,
    },
    supportReacts: {
      BACK_POST_COVER: 0,
      REBOUND_LANE_DROP: 0,
      TRACK_STANCE: 0,
    } as Record<SupportReactKind, number>,
    simultaneousTeamDives: 0,
    frames: 0,
    nan: 0,
    minRootY: Infinity,
    minJointWorldY: Infinity,
  };

  constructor(outFrame: OutdoorFrame) {
    this.outFrame = outFrame;
    this.group = new THREE.Group();
    this.group.name = "gk-wars-live-match";
    this.group.position.set(outFrame.origin.x, 0, outFrame.origin.z);
    this.group.rotation.y = outFrame.yaw;
    this.group.visible = false;

    this.pitchGroup = new THREE.Group();
    this.pitchGroup.position.set(-15, 0, 33);
    this.pitchGroup.scale.setScalar(PS);
    this.group.add(this.pitchGroup);

    // Crisp true-3D 32-panel match ball (shared geometry/materials), outer radius BALL_R.
    this.ball = createSoccerBall(BALL_R, "gkWarsBall");
    this.ball.position.set(0, BALL_R, 0);
    this.pitchGroup.add(this.ball);

    // The shanked ball, left lying where it went out while its shooter retrieves it.
    this.chaseBall = createSoccerBall(BALL_R, "gkWarsChaseBall");
    this.chaseBall.visible = false;
    for (const xb of this.extraChaseBalls) xb.visible = false;
    this.pitchGroup.add(this.chaseBall);

    // Spare ball from the ball supply behind the defending goal, rolled in after a miss.
    this.spareBall = createSoccerBall(BALL_R, "gkWarsSpareBall");
    this.spareBall.visible = false;
    this.pitchGroup.add(this.spareBall);

    // Soft daylight for the lit medium-walnut wooden figures (Lambert). The rest of
    // the outdoor scene uses unlit MeshBasicMaterial, which ignores these lights.
    const hemi = new THREE.HemisphereLight(0xfff4e2, 0x8f9a6a, 1.45);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.35);
    sun.position.set(-6, 12, -8); // from the spectator / near-sideline side
    const fill = new THREE.DirectionalLight(0xe8f0ff, 0.55);
    fill.position.set(7, 8, 9); // gentle fill from the far side
    this.pitchGroup.add(hemi, sun, fill);
  }

  /** Substitutes wait behind their own goal, either side of the net. */
  private benchSpot(side: Side, slot: 0 | 1): { x: number; z: number } {
    const x = side === "A" ? -15.0 : 15.0;
    return { x, z: slot === 0 ? -1.35 : 1.35 };
  }

  private buildBench(teamA: GkTeam, teamB: GkTeam): void {
    for (const side of ["A", "B"] as const) {
      const team = side === "A" ? teamA : teamB;
      for (const slot of [0, 1] as const) {
        const k = buildKeeperMesh(team.kitPrimary, team.kitSecondary, slot + 4);
        const sp = this.benchSpot(side, slot);
        k.homeX = k.curX = sp.x;
        k.homeZ = k.curZ = sp.z;
        k.root.position.set(sp.x, 0, sp.z);
        // Face in toward the pitch from behind the goal.
        k.root.rotation.y = side === "A" ? Math.PI / 2 : -Math.PI / 2;
        // Relaxed ready stance: elbows slightly bent, gloves in front of the hips.
        k.armL.rotation.x = -0.25;
        k.armR.rotation.x = -0.25;
        k.elbowL.rotation.x = -0.55;
        k.elbowR.rotation.x = -0.55;
        this.pitchGroup.add(k.root);
        this.benchFigs.push({ side, slot, k, shownId: null, swapT: 0, baseX: sp.x, baseZ: sp.z });
      }
    }
    this.syncBench(true);
  }

  /** Keep the sideline figures showing whoever is currently on each team's bench. */
  private syncBench(force = false): void {
    for (const b of this.benchFigs) {
      const st = this.state(b.side);
      const p = st.bench[b.slot];
      if (!p) continue;
      if (force || b.shownId !== p.id) {
        if (b.shownId !== null && b.shownId !== p.id) b.swapT = 1; // clean visual swap: quick hop + turn
        b.shownId = p.id;
        drawRoleBadge(b.k.labelCanvas, "SUB", lastNameOf(p.name), st.team.cssColor);
        b.k.labelTex.needsUpdate = true;
      }
    }
  }

  private updateBench(dt: number, t: number): void {
    if (!this.benchFigs.length) return;
    this.syncBench();
    const ballZ = this.ball.position.z;
    const ballX = this.ball.position.x;
    for (const b of this.benchFigs) {
      const k = b.k;
      const ph = t * 1.6 + (b.side === "A" ? 0 : 1.7) + b.slot * 2.3;
      // Light weight shift and gentle knee bounce, ready to come on.
      const shift = Math.sin(ph * 0.5);
      k.body.position.x = shift * 0.025;
      k.body.position.y = Math.max(0, Math.sin(ph)) * 0.018;
      k.body.rotation.z = shift * 0.035;
      k.legL.rotation.x = -0.04 - Math.max(0, Math.sin(ph)) * 0.06;
      k.legR.rotation.x = -0.04 - Math.max(0, -Math.sin(ph)) * 0.06;
      k.kneeL.rotation.x = 0.1 + Math.max(0, Math.sin(ph)) * 0.14;
      k.kneeR.rotation.x = 0.1 + Math.max(0, -Math.sin(ph)) * 0.14;
      // Occasional glove tap in front of the chest.
      const tap = Math.max(0, Math.sin(t * 0.9 + b.slot * 3.1 + (b.side === "B" ? 1.3 : 0)));
      const tapAmt = tap * tap * tap;
      k.armL.rotation.x = -0.25 - tapAmt * 0.75;
      k.armR.rotation.x = -0.25 - tapAmt * 0.75;
      k.elbowL.rotation.x = -0.55 - tapAmt * 0.7;
      k.elbowR.rotation.x = -0.55 - tapAmt * 0.7;
      // Watch the ball across the pitch (turn the body a little toward it).
      const dx = ballX - b.baseX;
      const dz = ballZ - b.baseZ;
      const want = THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.7, 0.7);
      const base = b.side === "A" ? Math.PI / 2 : -Math.PI / 2;
      k.root.rotation.y = angleDamp(k.root.rotation.y, base + want * 0.6, 2.5, dt);
      // Occasional stretch: arms overhead.
      const stretch = Math.max(0, Math.sin(t * 0.45 + b.slot * 2.2 + (b.side === "B" ? 2.0 : 0)) - 0.85) / 0.15;
      if (stretch > 0) {
        k.armL.rotation.x = THREE.MathUtils.lerp(k.armL.rotation.x, -2.9, stretch);
        k.armR.rotation.x = THREE.MathUtils.lerp(k.armR.rotation.x, -2.9, stretch);
      }
      // Substitution swap: a quick hop and spin-settle so the change reads cleanly.
      if (b.swapT > 0) {
        b.swapT = Math.max(0, b.swapT - dt * 1.6);
        const u = 1 - b.swapT;
        k.root.position.y = Math.sin(u * Math.PI) * 0.22;
        k.root.scale.setScalar(KEEPER_SCALE * (0.82 + 0.18 * smooth(u)));
      } else {
        k.root.position.y = 0;
        k.root.scale.setScalar(KEEPER_SCALE);
      }
    }
  }

  isActive(): boolean {
    return this.active;
  }

  /** True while a live match is under way and not yet decided (GKH-200 referee officiating). */
  isInPlay(): boolean {
    return this.active && !this.finished;
  }

  /** Live ball position in outdoor-local coordinates (pitch group sits at (-15, 33), scale PS). */
  ballOutdoorLocal(): { x: number; z: number } {
    const b = this.ball.visible || !this.chaseBall.visible ? this.ball : this.chaseBall;
    return { x: -15 + b.position.x * PS, z: 33 + b.position.z * PS };
  }

  setCrowdEventListener(cb: ((ev: CrowdEvent) => void) | null): void {
    this.onCrowdEvent = cb;
  }

  private emitCrowdEvent(kind: CrowdEvent["kind"], pitchX: number, pitchZ: number): void {
    if (!this.onCrowdEvent) return;
    this.onCrowdEvent({ kind, pos: { x: -15 + pitchX * PS, z: 33 + pitchZ * PS } });
  }

  /**
   * Live outdoor-local positions & velocities of all active balls and on-field/chasing keepers
   * so tournament spectators can track play and hop/slide cleanly out of the way.
   */
  getCrowdFieldState(dt: number): CrowdFieldState {
    const invDt = dt > 1e-4 ? 1 / Math.min(0.1, dt) : 0;
    const toThreat = (key: string, px: number, pz: number): CrowdThreat => {
      const x = -15 + px * PS;
      const z = 33 + pz * PS;
      const prev = this.prevCrowdPos.get(key);
      let vx = 0;
      let vz = 0;
      if (prev && invDt > 0) {
        vx = Math.max(-24, Math.min(24, (x - prev.x) * invDt));
        vz = Math.max(-24, Math.min(24, (z - prev.z) * invDt));
      }
      this.prevCrowdPos.set(key, { x, z });
      return { x, z, vx, vz };
    };

    const balls: CrowdThreat[] = [];
    if (this.active) {
      if (this.ball.visible) balls.push(toThreat("ball", this.ball.position.x, this.ball.position.z));
      if (this.chaseBall.visible) balls.push(toThreat("chaseBall", this.chaseBall.position.x, this.chaseBall.position.z));
      if (this.spareBall.visible) balls.push(toThreat("spareBall", this.spareBall.position.x, this.spareBall.position.z));
    }

    const keepers: CrowdThreat[] = [];
    if (this.active) {
      for (let i = 0; i < this.keepersA.length; i++) {
        const k = this.keepersA[i];
        keepers.push(toThreat("A" + i, k.root.position.x, k.root.position.z));
      }
      for (let i = 0; i < this.keepersB.length; i++) {
        const k = this.keepersB[i];
        keepers.push(toThreat("B" + i, k.root.position.x, k.root.position.z));
      }
    }

    return {
      balls,
      keepers,
      focus: this.active ? this.ballOutdoorLocal() : null,
    };
  }

  setSpeed(mult: 1 | 2): void {
    this.speed = mult;
  }

  /** Seated sideline vantage: eye height ~1.2 m on the near sideline beside midfield. */
  getSpectatorCameraPose(): { pos: THREE.Vector3; lookAt: THREE.Vector3 } {
    const camW = this.outFrame.toWorld(-15, 22.0);
    const lookW = this.outFrame.toWorld(-15, 33.0);
    return {
      pos: new THREE.Vector3(camW.x, 1.22, camW.z),
      lookAt: new THREE.Vector3(lookW.x, 0.9, lookW.z),
    };
  }

  startMatch(teamA: GkTeam, teamB: GkTeam, onHudUpdate: (snap: MatchHudSnapshot) => void): void {
    this.clearKeepers();
    this.prevCrowdPos.clear();
    this.stateA = createTeamMatchState(teamA);
    this.stateB = createTeamMatchState(teamB);
    this.onHudUpdate = onHudUpdate;
    this.active = true;
    this.resetMatchStats(teamA, teamB);
    this.finished = false;
    this.winner = null;
    this.deficitSide = null;
    this.deficitPlayerName = null;
    this.pending = [];
    this.flight = null;
    this.overFlight = null;
    this.chases = [];
    this.ballHolder = null;
    // clear any goal-drop / retrieval / fetch left over from a previous match on this instance
    this.goalDrop = null;
    this.retrieve = null;
    this.retrieveStarted = false;
    this.retrieveThenRestart = null;
    this.goalQuickRestart = null;
    this.freshGoalRestart = false;
    this.scoredBallOnSpare = false;
    this.fetch = null;
    this.reboundCollect = null;
    this.lastSaveKind = null;
    this.recentSaveKinds = [];
    this.currentSaveKind = null;
    this.shotPlan = null;
    this.dist = null;
    this.activePass = null;
    this.ballAnchor = null;
    this.looseBall = null;
    this.chaseBall.visible = false;
    for (const xb of this.extraChaseBalls) xb.visible = false;
    this.spareBall.visible = false;
    this.ball.visible = true;
    this.group.visible = true;

    const posA: [number, number][] = [
      [-10.8, 0],
      [-6.4, -1.8],
      [-2.5, 1.7],
    ];
    const posB: [number, number][] = [
      [10.8, 0],
      [6.4, 1.8],
      [2.5, -1.7],
    ];

    for (let i = 0; i < 3; i++) {
      const ka = buildKeeperMesh(teamA.kitPrimary, teamA.kitSecondary, i + 1);
      ka.homeX = ka.curX = posA[i][0];
      ka.homeZ = ka.curZ = posA[i][1];
      ka.root.position.set(ka.curX, 0, ka.curZ);
      ka.root.rotation.y = Math.PI / 2;
      this.pitchGroup.add(ka.root);
      this.keepersA.push(ka);

      const kb = buildKeeperMesh(teamB.kitPrimary, teamB.kitSecondary, i + 1);
      kb.homeX = kb.curX = posB[i][0];
      kb.homeZ = kb.curZ = posB[i][1];
      kb.root.position.set(kb.curX, 0, kb.curZ);
      kb.root.rotation.y = -Math.PI / 2;
      this.pitchGroup.add(kb.root);
      this.keepersB.push(kb);
    }
    this.buildBench(teamA, teamB);
    this.clearPiles();
    this.buildPiles();

    this.refreshKeeperLabels();
    this.playByPlay = "Kickoff! " + teamA.name + " vs " + teamB.name + " — First to 5 points (1-1-1 Goalkeeper Wars).";
    this.ball.position.set(0, BALL_R, 0);
    this.scheduleNextPoint();
    this.kickoffPending = true;
    this.after(0.8, () => this.beginNextAction());
    this.emitHud();
  }

  // ---------------------------------------------------------------- post-match stats
  private resetMatchStats(teamA: GkTeam, teamB: GkTeam): void {
    const fresh = (team: GkTeam) => {
      const m = new Map<string, KeeperMatchStats>();
      for (const p of team.roster) m.set(p.id, { id: p.id, name: p.name, saves: 0, goalsScored: 0, shotsChased: 0 });
      return m;
    };
    this.statsA = fresh(teamA);
    this.statsB = fresh(teamB);
    this.skippedRemainder = false;
  }

  private statFor(side: Side, idx: number): KeeperMatchStats | null {
    const st = side === "A" ? this.stateA : this.stateB;
    const slot = st?.onField[idx];
    if (!slot) return null;
    const map = side === "A" ? this.statsA : this.statsB;
    let row = map.get(slot.player.id);
    if (!row) {
      row = { id: slot.player.id, name: slot.player.name, saves: 0, goalsScored: 0, shotsChased: 0 };
      map.set(slot.player.id, row);
    }
    return row;
  }

  private teamStats(side: Side): TeamMatchStats {
    const st = side === "A" ? this.stateA : this.stateB;
    const map = side === "A" ? this.statsA : this.statsB;
    const keepers = st.team.roster.map((p) => ({ ...(map.get(p.id) ?? { id: p.id, name: p.name, saves: 0, goalsScored: 0, shotsChased: 0 }) }));
    for (const row of map.values()) if (!keepers.some((k) => k.id === row.id)) keepers.push({ ...row });
    const totals = { saves: 0, goalsScored: 0, shotsChased: 0 };
    for (const k of keepers) {
      totals.saves += k.saves;
      totals.goalsScored += k.goalsScored;
      totals.shotsChased += k.shotsChased;
    }
    return { team: st.team, score: st.score, keepers, totals };
  }

  getMatchStats(): MatchStatsSnapshot {
    return { teamA: this.teamStats("A"), teamB: this.teamStats("B"), skippedRemainder: this.skippedRemainder };
  }

  /**
   * "Skip to Final Score": resolve the rest of the match instantly from the current
   * score and rotation state with the same calibrated per-point probability and the
   * same post-point substitution rule, then present the final score.
   */
  skipToFinalScore(): void {
    if (!this.active || this.finished) return;
    // Stop every in-flight animation / callback so nothing keeps running.
    this.pending = [];
    this.flight = null;
    this.spareRoll = null;
    this.rallyQueue = [];
    this.currentAction = null;
    this.phase = "IDLE";
    this.ballHolder = null;
    this.reboundCollect = null;
    this.fetch = null;
    this.retrieve = null;
    this.retrieveThenRestart = null;
    this.goalQuickRestart = null;
    this.freshGoalRestart = false;
    this.scoredBallOnSpare = false;
    this.goalDrop = null;
    this.looseBall = null;
    this.shotPlan = null;
    this.currentSaveKind = null;
    for (const c of this.chases) {
      const k = this.list(c.side)[c.idx];
      k.outOfPlay = false;
    }
    this.chases = [];
    this.chaseBall.visible = false;
    for (const xb of this.extraChaseBalls) xb.visible = false;
    this.spareBall.visible = false;
    this.ballVisibleMain = true;
    this.ball.visible = true;
    for (const side of ["A", "B"] as const) {
      for (const k of this.list(side)) {
        k.curX = k.homeX;
        k.curZ = k.homeZ;
        k.root.position.set(k.curX, 0, k.curZ);
        k.root.rotation.y = side === "A" ? Math.PI / 2 : -Math.PI / 2;
        k.body.rotation.x = 0;
        k.body.position.y = 0;
        k.divePhase = 0;
        k.armL.rotation.set(0, 0, 0);
        k.armR.rotation.set(0, 0, 0);
        k.legL.rotation.set(0, 0, 0);
        k.legR.rotation.set(0, 0, 0);
        k.kneeL.rotation.set(0, 0, 0);
        k.kneeR.rotation.set(0, 0, 0);
        k.elbowL.rotation.set(0, 0, 0);
        k.elbowR.rotation.set(0, 0, 0);
        k.runAmt = 0;
        k.jogAmt = 0;
        k.anim.dive = null;
        k.anim.support = null;
        k.anim.pickup = null;
        k.anim.release = null;
        k.anim.react = null;
      }
    }
    this.ball.position.set(0, BALL_R, 0);
    this.deficitSide = null;
    this.deficitPlayerName = null;

    // Attribute each skipped point to a random on-field keeper of the side that won it so the
    // per-keeper Goals Scored still add up to the final score.
    this.skippedRemainder = true;
    const creditSkippedGoal = (side: Side) => {
      const row = this.statFor(side, Math.floor(Math.random() * 3));
      if (row) row.goalsScored += 1;
    };
    const pA = pointWinProbabilityForRatings(this.stateA.team.overallRating, this.stateB.team.overallRating);
    while (this.stateA.score < 5 && this.stateB.score < 5) {
      if (Math.random() < pA) {
        this.stateA.score += 1;
        creditSkippedGoal("A");
      } else {
        this.stateB.score += 1;
        creditSkippedGoal("B");
      }
      if (this.stateA.score < 5 && this.stateB.score < 5) {
        applyPostPointSubstitution(this.stateA);
        applyPostPointSubstitution(this.stateB);
      }
    }
    this.refreshKeeperLabels();
    this.finished = true;
    this.winner = this.stateA.score >= 5 ? this.stateA.team : this.stateB.team;
    this.playByPlay = "Final score (skipped ahead): " + this.stateA.team.name + " " + this.stateA.score + "\u2013" + this.stateB.score + " " + this.stateB.team.name + ". " + this.winner.name + " wins!";
    this.emitCrowdEvent("win", 0, 0);
    this.emitHud();
  }

  stopMatch(): void {
    this.active = false;
    this.group.visible = false;
    this.clearKeepers();
  }

  /**
   * Per-frame nameplate visibility from the visitor camera's world position (GKH-214).
   * Called every frame, including after full time while the players are still on the pitch.
   */
  updateNameplateVisibility(camX: number, camZ: number): void {
    const l = this.outFrame.toLocal(camX, camZ);
    const op = gkWarsNameplateOpacity(l.x, l.z);
    const apply = (k: KeeperMesh) => {
      const sp = k.labelSprite;
      sp.visible = k.labelShown && op > 0.001;
      (sp.material as THREE.SpriteMaterial).opacity = op;
    };
    for (const k of this.keepersA) apply(k);
    for (const k of this.keepersB) apply(k);
    for (const b of this.benchFigs) apply(b.k);
  }

  private clearKeepers(): void {
    for (const k of [...this.keepersA, ...this.keepersB]) {
      this.pitchGroup.remove(k.root);
    }
    for (const b of this.benchFigs) this.pitchGroup.remove(b.k.root);
    this.benchFigs = [];
    this.keepersA = [];
    this.keepersB = [];
    this.clearPiles();
    this.chaseBall.visible = false;
    for (const xb of this.extraChaseBalls) xb.visible = false;
    this.spareBall.visible = false;
  }

  private refreshKeeperLabels(): void {
    for (let i = 0; i < 3; i++) {
      const sa = this.stateA.onField[i];
      drawRoleBadge(this.keepersA[i].labelCanvas, sa.role, lastNameOf(sa.player.name), this.stateA.team.cssColor);
      this.keepersA[i].labelTex.needsUpdate = true;

      const sb = this.stateB.onField[i];
      drawRoleBadge(this.keepersB[i].labelCanvas, sb.role, lastNameOf(sb.player.name), this.stateB.team.cssColor);
      this.keepersB[i].labelTex.needsUpdate = true;
    }
  }

  private after(t: number, fn: () => void): void {
    this.pending.push({ t, fn });
  }

  private list(side: Side): KeeperMesh[] {
    return side === "A" ? this.keepersA : this.keepersB;
  }
  private state(side: Side): TeamMatchState {
    return side === "A" ? this.stateA : this.stateB;
  }
  private other(side: Side): Side {
    return side === "A" ? "B" : "A";
  }
  /** +1 if the side attacks toward +x. */
  private dirOf(side: Side): number {
    return side === "A" ? 1 : -1;
  }
  private isOut(side: Side, idx: number): boolean {
    return this.list(side)[idx].outOfPlay;
  }
  /** Pick an on-field (not chasing) index for a side, preferring the requested one. */
  /** True while the opponents of `side` have at least one keeper off the pitch chasing a ball. */
  private opponentsShort(side: Side): boolean {
    const opp = this.other(side);
    return this.list(opp).some((k) => k.outOfPlay) || this.chases.some((c) => c.active && c.side === opp);
  }

  private emptyGoalShots = 0;

  private availableIdx(side: Side, prefer: number): number {
    const l = this.list(side);
    if (!l[prefer].outOfPlay) return prefer;
    for (let i = 0; i < 3; i++) if (!l[i].outOfPlay) return i;
    return prefer;
  }

  private scheduleNextPoint(forceStart?: Side): void {
    const pA = pointWinProbabilityForRatings(
      this.stateA.team.overallRating,
      this.stateB.team.overallRating,
    );
    this.pointWinnerPending = Math.random() < pA ? "A" : "B";

    let totalShots = 2 + Math.floor(Math.random() * 3);
    let startSide: Side =
      totalShots % 2 === 1
        ? this.pointWinnerPending
        : this.pointWinnerPending === "A"
          ? "B"
          : "A";
    if (forceStart) {
      // Post-goal restart (Billy t731u): the conceding team shoots first; keep the predetermined
      // winner by choosing a rally length whose alternation ends on that winner.
      startSide = forceStart;
      const wantOdd = this.pointWinnerPending === forceStart;
      if ((totalShots % 2 === 1) !== wantOdd) totalShots = wantOdd ? 3 : totalShots === 2 ? 4 : 2;
    }

    const actions: RallyAction[] = [];
    let side = startSide;
    for (let s = 0; s < totalShots; s++) {
      const isLast = s === totalShots - 1;
      const actorIdx = (Math.random() < 0.45 ? 2 : Math.random() < 0.7 ? 1 : 0) as 0 | 1 | 2;
      const kind: "HOLD_THROW" | "DRIBBLE_KICK" = Math.random() < 0.48 ? "HOLD_THROW" : "DRIBBLE_KICK";
      const saverIdx = (Math.random() < 0.65 ? 0 : 1) as 0 | 1 | 2;

      if (isLast) {
        actions.push({
          kind,
          side,
          actorIdx,
          outcome: "GOAL",
          saverIdx,
          targetY: M(0.3) + Math.random() * M(1.95),
          targetZ: (Math.random() - 0.5) * 2 * (GOAL_HALF_W - M(0.45)),
        });
      } else {
        const isMiss = Math.random() < 0.34;
        const a: RallyAction = {
          kind,
          side,
          actorIdx,
          outcome: isMiss ? "MISS_CHASE" : "SAVE",
          saverIdx,
          targetY: M(0.35) + Math.random() * M(1.6),
          targetZ: (Math.random() - 0.5) * 2 * (GOAL_HALF_W - M(0.3)),
        };
        if (isMiss) this.planMiss(a);
        actions.push(a);
      }
      side = this.other(side);
    }

    this.rallyQueue = actions;
    this.currentAction = null;
  }

  /** Choose an unmistakable wide or over miss and how far it travels (severity 1..3). */
  private planMiss(a: RallyAction): void {
    const sev = (1 + Math.floor(Math.random() * 3)) as 1 | 2 | 3;
    const dir = this.dirOf(a.side);
    const goalX = dir * GOAL_LINE;
    a.missSeverity = sev;
    if (Math.random() < 0.5) {
      // Wide: clearly outside the post.
      a.missKind = "WIDE";
      const outside = sev === 1 ? M(1.2 + Math.random() * 0.4) : sev === 2 ? M(2.0 + Math.random() * 0.5) : M(2.9 + Math.random() * 0.7);
      const sgn = Math.random() < 0.5 ? -1 : 1;
      a.targetZ = sgn * (GOAL_HALF_W + outside);
      a.targetY = M(0.3 + Math.random() * 1.2);
      const past = sev === 1 ? M(1.6) : sev === 2 ? M(3.0) : M(4.6);
      a.landX = goalX + dir * past;
      a.landZ = a.targetZ + sgn * M(0.4 + sev * 0.3);
    } else {
      // Over: clearly above the crossbar.
      a.missKind = "OVER";
      const above = sev === 1 ? M(0.9 + Math.random() * 0.25) : sev === 2 ? M(1.35 + Math.random() * 0.25) : M(1.8 + Math.random() * 0.4);
      a.targetY = CROSSBAR + above;
      a.targetZ = (Math.random() - 0.5) * 2 * (GOAL_HALF_W - M(0.6));
      const past = sev === 1 ? M(1.8) : sev === 2 ? M(3.2) : M(4.8);
      a.landX = goalX + dir * past;
      a.landZ = a.targetZ + (Math.random() - 0.5) * M(1.0);
    }
  }

  private beginNextAction(): void {
    const next = this.rallyQueue.shift() ?? null;
    this.currentAction = next;
    if (!next) return;
    next.actorIdx = this.availableIdx(next.side, next.actorIdx) as 0 | 1 | 2;
    {
      // The keeper who saved / caught the ball holds it in her hands: she takes the next
      // strike herself from her hands (a side volley, drop kick, low volley or throw) instead
      // of rolling it to a teammate's feet, where it could no longer be picked up.
      const hh = this.ballHolder;
      if (hh && hh.side === next.side && hh.mode === "HANDS" && !this.list(hh.side)[hh.idx].outOfPlay) {
        next.actorIdx = hh.idx as 0 | 1 | 2;
      }
    }
    next.saverIdx = this.availableIdx(this.other(next.side), next.saverIdx) as 0 | 1 | 2;
    {
      // Punishment window: if the opponents are short a keeper who is off chasing a shanked /
      // parried ball, whoever on this team has the ball takes the shot herself right away
      // instead of rolling it sideways to a teammate first.
      const hh = this.ballHolder;
      if (hh && hh.side === next.side && !this.list(hh.side)[hh.idx].outOfPlay && this.opponentsShort(next.side)) {
        next.actorIdx = hh.idx as 0 | 1 | 2;
      }
    }

    const actor = this.list(next.side)[next.actorIdx];
    this.seq++;
    // Rotate lanes organically between sequences.
    for (const sd of ["A", "B"] as const) {
      const l = this.lanes[sd];
      if (Math.random() < 0.7) this.lanes[sd] = Math.random() < 0.5 ? [l[1], l[2], l[0]] : [l[2], l[0], l[1]];
    }
    next.style = this.pickStyle(next.kind);
    if (next.style === "SIDE_VOLLEY" && next.outcome === "MISS_CHASE" && next.missKind === "OVER") next.style = "DROP_KICK";
    if (next.style === "SIDE_VOLLEY" && next.outcome !== "MISS_CHASE") next.targetY = Math.min(next.targetY, M(1.55));
    next.kind = isThrowStyle(next.style) ? "HOLD_THROW" : "DRIBBLE_KICK";
    next.channel = [-3.6, 0, 3.6][Math.floor(Math.random() * 3)];
    this.shotReleased = false;
    const startPrep = (viaPass = false) => {
      const atFeet = viaPass;
      this.ballHolder = { side: next.side, idx: next.actorIdx, mode: atFeet ? "FEET" : "HANDS", viaPass };
      this.prepT = 0;
      this.prepCarry = null;
      this.prepWantsAdvance = false;
      this.prepDribbleDone = false;
      this.shotFromFeet = false;
      this.prepPickupDone = false;
      this.phase = "PREP";
      const st = this.state(next.side);
      const actorName = st.onField[next.actorIdx].player.name;
      const dir = this.dirOf(next.side);
      const standOff = isThrowStyle(next.style!) ? 3.4 : 2.7;
      const advDist = Math.hypot(-dir * standOff - actor.curX, (next.channel ?? 0) - actor.curZ);
      this.prepWantsAdvance = advDist > 1.4 && Math.random() < 0.72;
      // A keeper holding the ball in her hands (just caught / saved it) usually strikes it
      // from her hands where she stands — often with a side volley — rather than putting it
      // down to dribble (after which she could no longer pick it up).
      const hh0 = this.ballHolder;
      const holdsHands = !atFeet && (!hh0 || hh0.mode === "HANDS");
      if (holdsHands && Math.random() < 0.9) this.prepWantsAdvance = false;
      const wants = this.prepWantsAdvance;
      this.playByPlay = atFeet
        ? actorName + (wants ? " dribbles the pass forward at her feet and sets up her shot." : " lines up her shot from the ground.")
        : wants
          ? actorName + " puts the ball down at her feet and dribbles forward."
          : next.kind === "HOLD_THROW"
            ? actorName + " holds the ball, plants her feet and winds up to throw!"
            : actorName + " holds the ball, plants her feet and sets up her kick.";
      this.emitHud();
    };

    // Deliver the ball to the actor without teleporting.
    const h = this.ballHolder;
    if (this.kickoffPending) {
      this.kickoffPending = false;
      // Kickoff: the centre ball rolls to the first attacker.
      this.phase = "PASS";
      const to = this.holdPoint(next.side, next.actorIdx, "HANDS");
      this.startFlight(this.ball.position.clone(), to, M(0.0), 0.9, undefined, startPrep, true);
    } else if (h && h.side === next.side && h.idx === next.actorIdx) {
      // Same keeper continues: a ball already at her feet (own dribble / drop, or a pass played to
      // her feet) stays on the turf, so she never picks it back up into her hands.
      startPrep(h.mode === "FEET" || !!h.viaPass);
    } else if (h && this.list(h.side)[h.idx].outOfPlay) {
      // The holder has gone off to retrieve a shanked ball: an on-pitch teammate takes the ball
      // (rolled over, no teleport) and distributes it.
      this.phase = "PASS";
      const from = this.ball.position.clone();
      const repIdx = this.availableIdx(h.side, (h.idx + 1) % 3);
      const teamSide = h.side;
      this.ballHolder = null;
      if (this.list(teamSide)[repIdx].outOfPlay) {
        // nobody on the pitch: roll it to the next actor's feet directly (never into the hands)
        const to = this.holdPoint(next.side, next.actorIdx, "FEET");
        this.rollLooseAlongTurf(from, to, 0.9, h.side, h.idx, next.side, next.actorIdx, () => startPrep(true)); // rolled to her feet
      } else {
        // rolled along the turf to the replacement teammate's feet
        const to = this.holdPoint(teamSide, repIdx, "FEET");
        this.rollLooseAlongTurf(from, to, 0.7, h.side, h.idx, teamSide, repIdx, () => {
          this.ballHolder = { side: teamSide, idx: repIdx, mode: "FEET", viaPass: true };
          // continue delivering the SAME action (do not consume the next one)
          if (this.currentAction) this.rallyQueue.unshift(this.currentAction);
          this.beginNextAction();
        });
      }
    } else if (h) {
      // Distribution from the current holder (teammate, or the opposing keeper after a save/goal):
      // a clearly animated kick or throw, released exactly at the contact frame.
      this.phase = "PASS";
      const passer = this.list(h.side)[h.idx];
      // No hand-to-hand passes: a keeper with the ball in her hands bowls a low roll-out along
      // the turf to the receiver's feet; a keeper with the ball at her feet passes along the turf.
      const passerAtFeet = h.mode === "FEET";
      const style: ReleaseStyle = passerAtFeet ? "GROUND_PASS" : "GROUND_ROLL";
      const side = h.side;
      const idx = h.idx;
      if (h.mode !== "FEET") this.debug.carries.stationaryHandPasses++;
      this.ballHolder = { side, idx, mode: h.mode === "FEET" ? "FEET" : "HANDS", viaPass: h.viaPass };
      this.dist = { side, idx, style, launch: () => {} };
      const beginRelease = () => {
        this.faceToward(passer, actor.curX, actor.curZ);
        this.startRelease(passer, style, () => {
          this.logRelease(passer, style, false);
          const from = this.ball.position.clone();
          from.y = BALL_R;
          this.ball.position.y = BALL_R;
          this.dist = null;
          const to = this.holdPoint(next.side, next.actorIdx, "FEET");
          const teammate = next.side === side;
          const pass = this.beginPassLog(side, idx, next.side, next.actorIdx, style, from.y);
          this.startFlight(from, to, 0, 0.95, { dir: new THREE.Vector3(), dist: 0, bounce: 0 }, () => {
            this.endPassLog(pass, "FEET");
            // Ground distribution arrives at the receiver's feet: a keeper may not pick up a ball
          // played to her feet, whether from a teammate or from the opponents (Laws of the Game).
          startPrep(true);
          void teammate;
          }, true);
        });
      };
      const begin = () => {
        const groundStyle = (style as string).startsWith("GROUND_");
        beginRelease();
      };
      // let a diving keeper get back up first
      if (passer.anim.dive || passer.outOfPlay) this.waitForPasser(side, idx, begin, 0);
      else begin();
      void actor;
    } else {
      startPrep(false);
    }
  }

  private activePass: { entry: GkWarsMatch3D["debug"]["passes"][number] } | null = null;
  private beginPassLog(fromSide: Side, fromIdx: number, toSide: Side, toIdx: number, style: ReleaseStyle | "ROLL", startY: number) {
    const entry = { t: this.simT, fromSide, fromIdx, toSide, toIdx, style, teammate: fromSide === toSide, receiverMode: "FEET" as "HANDS" | "FEET", startY, maxY: startY, endY: startY };
    this.debug.passes.push(entry);
    this.activePass = { entry };
    return entry;
  }
  private endPassLog(entry: GkWarsMatch3D["debug"]["passes"][number], mode: "HANDS" | "FEET"): void {
    entry.endY = this.ball.position.y;
    entry.receiverMode = mode;
    if (this.activePass?.entry === entry) this.activePass = null;
  }

  /** Loose ball left by a keeper who went off: set it down on the turf first if it is still at hand
   *  height, then roll it along the turf to the receiver's feet (never through the air, never into the hands). */
  private rollLooseAlongTurf(
    from: THREE.Vector3,
    to: THREE.Vector3,
    dur: number,
    fromSide: Side,
    fromIdx: number,
    toSide: Side,
    toIdx: number,
    done: () => void,
  ): void {
    const rollOn = () => {
      const start = this.ball.position.clone();
      start.y = BALL_R;
      this.ball.position.y = BALL_R;
      const pass = this.beginPassLog(fromSide, fromIdx, toSide, toIdx, "ROLL", start.y);
      this.startFlight(start, to, 0, dur, { dir: new THREE.Vector3(), dist: 0, bounce: 0 }, () => {
        this.endPassLog(pass, "FEET");
        done();
      }, true);
    };
    if (from.y > BALL_R + 0.01) {
      const down = from.clone();
      down.y = BALL_R;
      this.startFlight(from, down, 0, 0.3, undefined, rollOn);
    } else rollOn();
  }

  private phase: "IDLE" | "PREP" | "FLIGHT" | "POST" | "PASS" = "IDLE";
  private prepT = 0;

  /** Where the ball sits when held by a keeper (hands at chest height, or at feet). */
  private holdPoint(side: Side, idx: number, mode: "HANDS" | "FEET"): THREE.Vector3 {
    const k = this.list(side)[idx];
    const dir = this.dirOf(side);
    if (mode === "HANDS") return new THREE.Vector3(k.curX + dir * M(0.32), M(1.15), k.curZ);
    return new THREE.Vector3(k.curX + dir * M(0.45), BALL_R, k.curZ);
  }

  private startFlight(
    from: THREE.Vector3,
    to: THREE.Vector3,
    apex: number,
    dur: number,
    roll: Flight["roll"] | undefined,
    onDone: () => void,
    groundRoll = false,
  ): void {
    this.flight = { from: from.clone(), to: to.clone(), apex, dur, t: 0, roll, onDone, fresh: true };
    if (groundRoll && !roll) this.flight.roll = { dir: new THREE.Vector3(), dist: 0, bounce: 0 };
    this.ballHolder = null;
  }

  private emitHud(): void {
    if (!this.onHudUpdate) return;
    this.onHudUpdate({
      stateA: this.stateA,
      stateB: this.stateB,
      playByPlay: this.playByPlay,
      deficitSide: this.deficitSide,
      deficitPlayerName: this.deficitPlayerName,
      finished: this.finished,
      winner: this.winner,
      stats: this.getMatchStats(),
    });
  }

  private updateDeficitHud(): void {
    const c = this.chases.find((ch) => ch.active);
    this.deficitSide = c ? c.side : null;
    this.deficitPlayerName = c ? c.name : null;
  }

  update(dtRaw: number, t: number): void {
    if (!this.active) return;
    const dt = Math.min(0.05, dtRaw) * this.speed;
    this.simT += dt;
    this.frameNo++;
    this.lastDt = dt;

    this.updateChases(dt, t);
    this.checkEarlyMissChase();
    this.anchorHands();
    this.updateBench(dt, t);
    this.updatePiles(dt);
    this.updateFetch(dt);
    this.updateReboundCollect(dt);
    this.updateRetrieve(dt);
    this.updateGoalDrop(dt);
    this.moveKeepers(dt, t);
    this.anchorHands();

    for (const side of ["A", "B"] as const) {
      for (const k of this.list(side)) {
        if (!k.outOfPlay) this.updateLocomotion(k, side, dt, t);
        this.poseKeeper(k, side, dt, t);
      }
    }
    this.snapChaseCarryBall();
    this.anchorHands();
    this.snapHeldBallToGloves();

    // Ball flight
    if (this.overFlight) {
      this.updateOverMiss(dt);
    } else if (this.flight) {
      const f = this.flight;
      // the release frame shows the ball exactly at the boot / glove; flight advances from the next frame
      if (f.fresh) f.fresh = false;
      else f.t += dt;
      const u = Math.min(1, f.t / f.dur);
      this.ball.position.lerpVectors(f.from, f.to, u);
      if (f.apex > 0) this.ball.position.y += Math.sin(u * Math.PI) * f.apex;
      if (f.roll && f.roll.bounce > 0) this.ball.position.y = BALL_R + Math.abs(Math.sin(u * Math.PI * 3)) * f.roll.bounce * (1 - u);
      if (f.driven) {
        // side volley: crisp, nearly flat driven flight that rises only slightly
        this.ball.position.y = THREE.MathUtils.lerp(f.from.y, f.to.y, u) + Math.sin(u * Math.PI) * f.apex;
      }
      if (this.activePass) this.activePass.entry.maxY = Math.max(this.activePass.entry.maxY, this.ball.position.y);
      this.ball.rotation.x += dt * (f.driven ? 16 : 9);
      if (f.driven) this.ball.rotation.z += dt * 3;
      if (this.shotPlan && !this.shotPlan.resolved) this.shotPlan.clock += dt;
      if (u >= 1) {
        this.flight = null;
        f.onDone();
      }
    } else if (this.ballAnchor) {
      this.ball.position.lerp(this.ballAnchor, Math.min(1, dt * 18));
    } else if (this.ballHolder && !this.goalDrop) {
      const h = this.ballHolder;
      const k = this.list(h.side)[h.idx];
      const rel = k.anim.release;
      let hp: THREE.Vector3;
      if (rel && !rel.released) hp = this.releaseBallPos(k, rel);
      else if (k.anim.pickup && !k.anim.pickup.grabbed) hp = this.ball.position.clone();
      else if (rel && rel.released) hp = this.ball.position.clone(); // follow-through: ball already gone
      else if (this.prepCarry && this.prepCarry.stage === "drop" && h.mode === "HANDS") hp = this.dropPoint(h.side, h.idx, this.prepCarry.t / this.prepCarry.dur);
      else if (this.retrieve && this.retrieve.stage === "drop" && h.side === this.retrieve.side && h.idx === this.retrieve.idx)
        hp = this.dropPoint(h.side, h.idx, this.retrieve.dropT / 0.45);
      else if (h.mode === "FEET") hp = this.feetPoint(h.side, h.idx, true);
      else hp = this.heldPoint(h.side, h.idx);
      if (rel && !rel.released) this.ball.position.copy(hp);
      else if (h.mode === "HANDS" && !(this.prepCarry && this.prepCarry.stage === "drop") && !(this.retrieve && this.retrieve.stage === "drop"))
        this.ball.position.copy(hp); // caught / held ball sits exactly between her two gloves
      else if (h.mode === "FEET" && this.retrieve && !this.retrieve.background && this.retrieve.side === h.side && this.retrieve.idx === h.idx)
        this.ball.position.lerp(hp, Math.min(1, dt * 7)); // Billy (t731u): scored ball eases to her feet as she gathers it (no snap)
      else this.ball.position.lerp(hp, Math.min(1, dt * 22));
    }
    // Carried pile ball during a fetch
    if (this.fetch && this.fetch.ball && this.fetch.stage !== "toPile" && this.fetch.stage !== "drop") {
      const k = this.list(this.fetch.side)[this.fetch.idx];
      const hp = this.fetch.stage === "back" ? this.feetPoint(this.fetch.side, this.fetch.idx, true) : this.heldPoint(this.fetch.side, this.fetch.idx);
      if (k.anim.pickup && !k.anim.pickup.grabbed) {
        // stays on the pile until grabbed
      } else this.fetch.ball.position.lerp(hp, Math.min(1, dt * 18));
    }
    this.ball.visible = this.ballVisibleMain;

    // Timed callbacks
    if (this.pending.length) {
      const due: (() => void)[] = [];
      for (const p of this.pending) p.t -= dt;
      for (const p of this.pending) if (p.t <= 0) due.push(p.fn);
      this.pending = this.pending.filter((p) => p.t > 0);
      for (const fn of due) fn();
    }
    this.anchorHands();

    this.enforceNoCarry();
    this.snapHeldBallToGloves();

    // Re-check after the ball has moved this frame, so the shooter starts sprinting on the very
    // frame her miss clears the frame (0-frame reaction).
    this.checkEarlyMissChase();
    this.checkSanity();
    if (this.finished) return;
    const act = this.currentAction;
    if (!act || this.phase !== "PREP") return;

    const actor = this.list(act.side)[act.actorIdx];
    this.prepT += dt;
    const style = act.style!;
    const h = this.ballHolder;
    const inHands = !!h && h.side === act.side && h.idx === act.actorIdx && h.mode === "HANDS";
    // Approach: a keeper with the ball in her hands never runs with it. If she wants to
    // advance or reposition she first puts the ball down at her feet and dribbles; otherwise
    // she winds up and releases from where she stands.
    if (!actor.anim.release && !this.shotReleased) {
      const c = this.prepCarry;
      if (c) {
        c.t += dt;
        if (c.stage === "drop") {
          if (c.t >= c.dur) {
            c.stage = "move";
            if (inHands) h!.mode = "FEET";
            this.debug.carries.drops++;
          }
          return;
        }
        if (c.stage === "move") {
          const d = this.stepToward(actor, c.tx, c.tz, c.pace ?? JOG_MPS, dt);
          c.moveT += dt;
          if (d < 0.14 || c.moveT > 7) {
            this.debug.carries.dribbles++;
            this.prepCarry = null;
          }
          return;
        }
        if (c.stage === "pickup") {
          if (!actor.anim.pickup) this.prepCarry = null;
          return;
        }
      }
      const quick = this.opponentsShort(act.side);
      const hFeet0 = !!h && h.side === act.side && h.idx === act.actorIdx && h.mode === "FEET";
      // Ground strikes: short settle, then she goes (hand-held strikes incl. the side volley keep their pacing).
      const approach = quick ? 0.12 : hFeet0 ? GROUND_SETTLE : isThrowStyle(style) ? 0.42 : 0.62;
      if (this.prepT < approach) return;
      const holderFeet = !!h && h.mode === "FEET";
      if (this.prepWantsAdvance && !this.prepDribbleDone && (inHands || holderFeet) && !this.opponentsShort(act.side)) {
        this.prepDribbleDone = true;
        const dir = this.dirOf(act.side);
        const standOff = isThrowStyle(style) ? 3.4 : 2.7;
        let tx = this.clampHalf(act.side, -dir * standOff);
        let tz = act.channel ?? 0;
        {
          // Ground strike: a short, purposeful dribble toward the shooting spot (at most
          // GROUND_DRIBBLE_MAX) instead of a long jog all the way across her half.
          const dx = tx - actor.curX;
          const dz = tz - actor.curZ;
          const dd = Math.hypot(dx, dz);
          if (dd > GROUND_DRIBBLE_MAX) {
            tx = actor.curX + (dx / dd) * GROUND_DRIBBLE_MAX;
            tz = actor.curZ + (dz / dd) * GROUND_DRIBBLE_MAX;
          }
        }
        // After dribbling, a keeper who wants to throw / volley from her hands picks the ball
        // back up while standing still; a keeper with the ball at her feet from a pass shoots off the turf.
        // Volleys / drop kicks are struck from the hands: unless the ball came from a teammate's
        // pass (then she shoots off the turf), she picks it back up while standing still.
        const fromPass = !!h && h.viaPass === true;
        // Laws of the Game: once the ball is at her feet she keeps it on the turf and plays it
        // with her feet; she never picks it back up into her hands.
        const then: Carry["then"] = "FEET";
        void fromPass;
        this.prepCarry = { stage: inHands ? "drop" : "move", t: 0, dur: holderFeet ? 0.5 : 0.3, tx, tz, moveT: 0, then, pace: GROUND_DRIBBLE_MPS };
        return;
      }
      if (actor.anim.pickup) return;
      {
        // Billy (t723u): after fetching a fresh ball from the pile behind her own net (and in
        // general before any shot) she must be facing the goal she is shooting at BEFORE the
        // wind-up / striking motion begins. Hold the wind-up while she turns (smooth,
        // rate-limited turn in updateLocomotion) until she is within 15 deg of the target goal.
        const gx = this.dirOf(act.side) * GOAL_LINE;
        const gz = act.targetZ * 0.5;
        const want = yaw2(gx - actor.curX, gz - actor.curZ);
        let err = want - actor.root.rotation.y;
        while (err > Math.PI) err -= Math.PI * 2;
        while (err < -Math.PI) err += Math.PI * 2;
        if (Math.abs(err) > (15 * Math.PI) / 180) {
          this.faceToward(actor, gx, gz);
          return;
        }
      }
      this.faceToward(actor, this.dirOf(act.side) * GOAL_LINE, act.targetZ * 0.5);
      // A keeper with the ball at her feet (own dribble / drop, or a pass played to her feet)
      // strikes it off the turf with a driven ground kick: no throws, volleys or pick-ups.
      this.shotFromFeet = holderFeet;
      let relStyle: ReleaseStyle = holderFeet ? (isGroundStyle(style) ? style : "GROUND_KICK") : style;
      const overMiss = act.outcome === "MISS_CHASE" && act.missKind === "OVER";
      if (!holderFeet && inHands) {
        // Ball in her hands (caught / saved): most hand-held strikes are side volleys.
        this.debug.volley.eligibleHandShots++;
        if (!overMiss && Math.random() < SIDE_VOLLEY_HAND_SHARE) relStyle = "SIDE_VOLLEY";
        else if (relStyle === "SIDE_VOLLEY" || isGroundStyle(relStyle)) relStyle = Math.random() < 0.5 ? "DROP_KICK" : Math.random() < 0.5 ? "LOW_VOLLEY" : "OVERHEAD_THROW";
        if (relStyle === "SIDE_VOLLEY") {
          this.debug.volley.sideVolleys++;
          if (act.outcome !== "MISS_CHASE") act.targetY = Math.min(act.targetY, M(1.55));
        }
      } else if (holderFeet) {
        this.debug.volley.feetShots++;
      }
      this.startRelease(actor, relStyle, () => {
        this.shotReleased = true;
        this.logRelease(actor, relStyle, true);
        act.style = relStyle;
        this.launchShot(act);
      });
      if (inHands) this.debug.carries.stationaryHandShots++;
    }
  }

  private prepWantsAdvance = false;
  private prepDribbleDone = false;
  private shotFromFeet = false;
  private prepPickupDone = false;
  private shotReleased = false;

  private clampHalf(side: Side, x: number): number {
    return side === "A" ? Math.min(x, -HALF_MARGIN) : Math.max(x, HALF_MARGIN);
  }

  /** Ball on the turf just in front of a keeper's feet (dribbling / ground possession). */
  private feetPoint(side: Side, idx: number, useFacing = false): THREE.Vector3 {
    const k = this.list(side)[idx];
    if (useFacing) {
      const f = this.fwd(k);
      return new THREE.Vector3(k.curX + f.fx * M(0.42), BALL_R, k.curZ + f.fz * M(0.42));
    }
    const dir = this.dirOf(side);
    return new THREE.Vector3(k.curX + dir * M(0.45), BALL_R, k.curZ);
  }

  /** Ball being lowered from the hands onto the turf at the feet (u: 0 = hands, 1 = turf). */
  private dropPoint(side: Side, idx: number, u: number): THREE.Vector3 {
    const a = this.heldPoint(side, idx);
    const b = this.feetPoint(side, idx, true);
    const e = smooth(u);
    return new THREE.Vector3(THREE.MathUtils.lerp(a.x, b.x, e), THREE.MathUtils.lerp(a.y, b.y, e), THREE.MathUtils.lerp(a.z, b.z, e));
  }

  /** Ball position in the gloves during specialized clean-catch save poses. */
  private saveBallPoint(k: KeeperMesh): THREE.Vector3 {
    const d = k.anim.dive;
    const f = this.fwd(k);
    if (!d) return new THREE.Vector3(k.curX + f.fx * M(0.34), M(1.08), k.curZ + f.fz * M(0.34));
    if (d.kind === "HIGH_CATCH") {
      let high = 0;
      if (d.t < d.flight) high = smooth(d.t / Math.max(0.05, d.flight));
      else if (d.t < d.flight + d.hold) high = 1;
      else high = 1 - smooth((d.t - d.flight - d.hold) / Math.max(0.05, d.getup));
      const y = THREE.MathUtils.lerp(M(1.1), M(1.95) + k.root.position.y, high);
      return new THREE.Vector3(k.curX + f.fx * M(0.3), y, k.curZ + f.fz * M(0.3));
    }
    // KNEE_DROP_SCOOP or LEGS_OUT_LOW: low smother/scoop rising cleanly to chest
    const start = d.kind === "KNEE_DROP_SCOOP" ? (d.shuffleDur ?? 0.2) : 0.06;
    let down = 0;
    if (d.t < start) down = 0;
    else if (d.t < d.flight) down = (d.t - start) / Math.max(0.05, d.flight - start);
    else if (d.t < d.flight + d.hold) down = 1;
    else down = 1 - Math.min(1, (d.t - d.flight - d.hold) / Math.max(0.05, d.getup));
    down = smooth(down);
    const fwd = THREE.MathUtils.lerp(M(0.34), M(0.48), down);
    const y = THREE.MathUtils.lerp(M(1.08), BALL_R + M(0.05), down);
    return new THREE.Vector3(k.curX + f.fx * fwd, y, k.curZ + f.fz * fwd);
  }

  /** Throwing glove centre in pitch-local coordinates. */
  private glovePoint(k: KeeperMesh): THREE.Vector3 {
    k.root.updateMatrixWorld(true);
    const v = new THREE.Vector3(0, -0.27, 0.02);
    k.elbowR.localToWorld(v);
    this.pitchGroup.worldToLocal(v);
    return v;
  }

  private heldPoint(side: Side, idx: number): THREE.Vector3 {
    // The held ball is locked to the midpoint of the keeper's two gloved hands, in whatever
    // pose she is in (standing, crouched, collapsing, diving, getting up), so a caught ball
    // never hovers in front of outstretched empty hands.
    return this.gloveMidpoint(this.list(side)[idx]);
  }

  /** Midpoint of the two glove centres, in pitch-local coordinates. */
  /** After posing, lock a held ball to this frame's glove midpoint (poses are updated after the ball). */
  private snapHeldBallToGloves(): void {
    const h = this.ballHolder;
    if (!h || h.mode !== "HANDS" || this.goalDrop || this.flight || this.overFlight || this.ballAnchor) return;
    const k = this.list(h.side)[h.idx];
    const rel = k.anim.release;
    if (rel) return;
    if (k.anim.pickup && !k.anim.pickup.grabbed) return;
    if (this.prepCarry && this.prepCarry.stage === "drop") return;
    if (this.retrieve && this.retrieve.stage === "drop" && h.side === this.retrieve.side && h.idx === this.retrieve.idx) return;
    this.ball.position.copy(this.gloveMidpoint(k));
    const f = this.fetch;
    void f;
  }

  private gloveMidpoint(k: KeeperMesh): THREE.Vector3 {
    k.root.updateMatrixWorld(true);
    const a = new THREE.Vector3(0, -0.27, 0.012);
    const b = new THREE.Vector3(0, -0.27, 0.012);
    k.elbowL.localToWorld(a);
    k.elbowR.localToWorld(b);
    a.add(b).multiplyScalar(0.5);
    this.pitchGroup.worldToLocal(a);
    return a;
  }

  /**
   * No-carry rule (hard guarantee): a keeper holding the live ball in her hands never
   * translates across the pitch. She may pivot, wind up, recover or bend, but her ground
   * position stays where she took the ball into her hands. A dive happens before the
   * catch, so it is never clamped.
   * Remember where a keeper stands at the moment the ball comes into her hands (checked
   * between every movement stage), so enforceNoCarry can put her back there.
   */
  private anchorHands(): void {
    const k = this.handsHolderNow();
    for (const key of [...this.handsAnchor.keys()]) if (key !== k) this.handsAnchor.delete(key);
    if (k && !this.handsAnchor.has(k)) {
      this.handsAnchor.set(k, { x: k.curX, z: k.curZ });
      this.debug.handTravel.episodes++;
    }
  }

  /** The keeper currently holding a ball in her hands (live ball, or a fetched pile ball), if any. */
  private handsHolderNow(): KeeperMesh | null {
    const h = this.ballHolder;
    if (h && h.mode === "HANDS") {
      const k = this.list(h.side)[h.idx];
      const rel = k.anim.release;
      // During a kick wind-up the ball leaves the hands at dropAt (dropped / tossed to the foot).
      const releasedFromHands = !!rel && !isThrowStyle(rel.style) && rel.t >= rel.dropAt;
      const pickingUp = !!k.anim.pickup && !k.anim.pickup.grabbed;
      // (A saver who caught the ball may still be finishing her landing slide; she stops there.)
      if (!releasedFromHands && !pickingUp) return k;
    }
    const f = this.fetch;
    if (f && f.ball && (f.stage === "pickup" || f.stage === "drop")) {
      const k = this.list(f.side)[f.idx];
      if (!(k.anim.pickup && !k.anim.pickup.grabbed)) return k;
    }
    return null;
  }

  private enforceNoCarry(): void {
    this.anchorHands();
    const holder = this.handsHolderNow();
    if (!holder) return;
    const a = this.handsAnchor.get(holder);
    if (!a) return;
    const d = Math.hypot(holder.curX - a.x, holder.curZ - a.z) * PS;
    if (d > 1e-9) {
      // How far the simulation tried to move her while holding the ball (corrected below).
      this.debug.handTravel.totalM += d;
      this.debug.handTravel.maxEpisodeM = Math.max(this.debug.handTravel.maxEpisodeM, d);
      this.debug.handTravel.violations++;
      holder.curX = a.x;
      holder.curZ = a.z;
      holder.root.position.x = a.x;
      holder.root.position.z = a.z;
    }
  }

  private checkSanity(): void {
    this.debug.frames++;
    const v = new THREE.Vector3();
    for (const side of ["A", "B"] as const) {
      let divingCount = 0;
      for (const k of this.list(side)) {
        if (k.anim.dive) divingCount++;
        const nums = [k.curX, k.curZ, k.root.position.y, k.root.rotation.y, k.body.rotation.x, k.body.rotation.z, k.armL.rotation.x, k.legR.rotation.x];
        if (nums.some((n) => !Number.isFinite(n))) this.debug.nan++;
        this.debug.minRootY = Math.min(this.debug.minRootY, k.root.position.y);
        k.root.updateMatrixWorld(true);
        for (const j of [k.body, k.kneeL, k.kneeR, k.elbowL, k.elbowR, k.armL, k.armR]) {
          j.getWorldPosition(v);
          // joint origins; limbs have ~0.05 radius, so a small tolerance is allowed
          this.debug.minJointWorldY = Math.min(this.debug.minJointWorldY, v.y);
        }
      }
      if (divingCount > 1) this.debug.simultaneousTeamDives++;
    }
    if (![this.ball.position.x, this.ball.position.y, this.ball.position.z].every(Number.isFinite)) this.debug.nan++;
  }

  private launchShot(act: RallyAction): void {
    this.phase = "FLIGHT";
    const dir = this.dirOf(act.side);
    const goalX = dir * (GOAL_LINE + 0.1);
    const from = this.ball.position.clone();
    this.ballHolder = null;
    this.looseBall = null;
    const style = act.style ?? "DROP_KICK";
    const thr = isThrowStyle(style);
    // Empty goal: if every defending keeper is off chasing a ball, nobody can save it.
    if (act.outcome === "SAVE" && this.list(this.other(act.side)).every((d) => d.outOfPlay)) {
      act.outcome = "GOAL";
      this.emptyGoalShots++;
    }
    const apexScale = style === "OVERHEAD_THROW" ? 1.0 : style === "SIDEARM_THROW" ? 0.7 : style === "LOW_VOLLEY" ? 0.45 : style === "GROUND_KICK" ? 0.18 : 0.8;
    const sv = style === "SIDE_VOLLEY";
    void thr;

    // Ground shots are always driven on target: a keeper striking the ball off the turf never
    // rolls a weak shot wide of the goal (that looked like a pass to the other team). If the
    // rally planned a wide miss for a ground shot, it becomes a driven, on-target shot that the
    // defending keeper saves. Over-the-bar misses of aerial strikes are unchanged.
    if (act.outcome === "MISS_CHASE" && act.missKind === "WIDE" && (style === "GROUND_KICK" || this.shotFromFeet)) {
      act.outcome = "SAVE";
      act.missKind = undefined;
      const corner = Math.sign(act.targetZ) || (Math.random() < 0.5 ? -1 : 1);
      act.targetZ = corner * (GOAL_HALF_W - M(0.45 + Math.random() * 0.9));
      act.targetY = M(0.12 + Math.random() * 0.5);
    }

    if (act.outcome === "SAVE" || act.outcome === "GOAL") {
      const arrive = 0.95;
      let to: THREE.Vector3;
      if (act.outcome === "SAVE") {
        // The saving keeper meets the ball in front of her goal.
        to = new THREE.Vector3(dir * (GOAL_LINE - 1.25), Math.max(BALL_R, Math.min(act.targetY, CROSSBAR - M(0.2))), THREE.MathUtils.clamp(act.targetZ, -GOAL_HALF_W + 0.2, GOAL_HALF_W - 0.2));
      } else {
        // Through the goal mouth into the back net.
        to = new THREE.Vector3(dir * (GOAL_LINE + M(1.75)), Math.min(act.targetY, CROSSBAR - M(0.25)), act.targetZ);
      }
      this.planDives(act, to, sv ? 0.8 : arrive);
      if (sv) {
        // crisp, low-to-mid driven side volley: nearly flat, slight rise, fast
        this.startFlight(from, to, M(0.22), 0.8, undefined, () => this.resolveShot(act));
        this.flight!.driven = true;
      } else if (style === "GROUND_KICK") {
        this.startFlight(from, to, M(1.1) * apexScale, arrive, undefined, () => this.resolveShot(act));
        this.flight!.driven = true;
      } else {
        this.startFlight(from, to, M(1.1) * apexScale, arrive, undefined, () => this.resolveShot(act));
      }
    } else if (act.missKind === "OVER") {
      // Natural ballistic arc: the ball soars over the crossbar and carries on past the goal
      // line on the same parabola (gentle air drag), landing a short way behind the goal.
      this.startOverMiss(act, from);
        } else {
      const beside = new THREE.Vector3(goalX, Math.max(BALL_R, act.targetY), act.targetZ);
      this.startFlight(from, beside, sv ? M(0.18) : M(0.5) * apexScale, sv ? 0.62 : 0.72, undefined, () => {
        const land = new THREE.Vector3(act.landX!, BALL_R, act.landZ!);
        this.startFlight(beside, land, 0, 0.6, { dir: new THREE.Vector3(), dist: 0, bounce: M(0.25) }, () => this.resolveShot(act));
      });
    }
  }

  private overFlight: {
    act: RallyAction;
    dir: number;
    vx: number;
    vy: number;
    vz: number;
    bounces: number;
    grounded: boolean;
    rollT: number;
    log: { samples: { x: number; y: number; z: number; t: number }[]; dir: number; landDistM: number; minHorizRatio: number; maxDropJump: number };
  } | null = null;

  /** Launch an over-the-bar miss as one continuous ballistic trajectory. */
  private startOverMiss(act: RallyAction, from: THREE.Vector3): void {
    const dir = this.dirOf(act.side);
    const sev = act.missSeverity ?? 2;
    const behindM = sev === 1 ? 3.2 + Math.random() * 0.8 : sev === 2 ? 4.6 + Math.random() * 0.9 : 6.0 + Math.random() * 1.4;
    const landX = dir * (GOAL_LINE + M(behindM));
    const landZ = act.landZ ?? act.targetZ;
    const G = M(9.81);
    const drag = 0.06;
    const clearY = Math.max(act.targetY, CROSSBAR + M(0.45)) + BALL_R;
    let best: { T: number; vx: number; vy: number; vz: number; clear: number } | null = null;
    for (let T = 0.8; T <= 2.8; T += 0.02) {
      const f = (1 - Math.exp(-drag * T)) / drag;
      const vx = (landX - from.x) / f;
      const vz = (landZ - from.z) / f;
      const simY = (v0: number) => {
        let yy = from.y;
        let vv = v0;
        const n = 120;
        const h = T / n;
        for (let i = 0; i < n; i++) {
          vv += (-G - drag * vv) * h;
          yy += vv * h;
        }
        return yy;
      };
      const y0 = simY(0);
      const y1 = simY(1);
      const vy = (BALL_R - y0) / (y1 - y0);
      let xx = from.x;
      let yy = from.y;
      let vv = vy;
      let hvx = vx;
      const n = 240;
      const h = T / n;
      let yAtGoal = -Infinity;
      for (let i = 0; i < n; i++) {
        const px = xx;
        xx += hvx * h;
        hvx -= drag * hvx * h;
        vv += (-G - drag * vv) * h;
        yy += vv * h;
        if ((px - dir * GOAL_LINE) * (xx - dir * GOAL_LINE) <= 0) yAtGoal = yy;
      }
      if (!best || yAtGoal > best.clear) best = { T, vx, vy, vz, clear: yAtGoal };
      if (yAtGoal >= clearY) break;
    }
    const bsel = best!;
    this.flight = null;
    this.overFlight = {
      act,
      dir,
      vx: bsel.vx,
      vy: bsel.vy,
      vz: bsel.vz,
      bounces: 0,
      grounded: false,
      rollT: 0,
      log: { samples: [], dir, landDistM: 0, minHorizRatio: 1, maxDropJump: 0 },
    };
    this.debug.overMisses.push(this.overFlight.log);
  }

  private updateOverMiss(dt: number): void {
    const o = this.overFlight!;
    const G = M(9.81);
    const drag = 0.06;
    const p = this.ball.position;
    if (!o.grounded) {
      o.vx -= drag * o.vx * dt;
      o.vz -= drag * o.vz * dt;
      o.vy += (-G - drag * o.vy) * dt;
      p.x += o.vx * dt;
      p.z += o.vz * dt;
      p.y += o.vy * dt;
      if (p.y <= BALL_R && o.vy < 0) {
        p.y = BALL_R;
        if (o.bounces === 0 && !o.grounded && o.log.landDistM === 0) o.log.landDistM = (Math.abs(p.x) - GOAL_LINE) * PS;
        if (o.bounces < 2 && Math.abs(o.vy) > M(1.4)) {
          o.vy = -o.vy * 0.42;
          o.vx *= 0.7;
          o.vz *= 0.7;
          o.bounces++;
        } else {
          o.vy = 0;
          o.grounded = true;
        }
      }
    } else {
      const decay = Math.exp(-3.0 * dt);
      o.vx *= decay;
      o.vz *= decay;
      p.x += o.vx * dt;
      p.z += o.vz * dt;
      p.y = BALL_R;
      o.rollT += dt;
    }
    this.ball.rotation.x += dt * 10;
    o.log.samples.push({ x: p.x, y: p.y, z: p.z, t: this.simT });
    if (this.shotPlan && !this.shotPlan.resolved) this.shotPlan.clock += dt;
    if (o.grounded && o.rollT > 0.45) {
      const act = o.act;
      this.overFlight = null;
      this.resolveShot(act);
    }
  }

  private rollOut(act: RallyAction, land: THREE.Vector3): void {
    const dir = this.dirOf(act.side);
    const end = new THREE.Vector3(land.x + dir * M(0.6 + (act.missSeverity ?? 1) * 0.3), BALL_R, land.z);
    this.startFlight(land, end, 0, 0.4, { dir: new THREE.Vector3(), dist: 0, bounce: M(0.3) }, () => this.resolveShot(act));
  }

  private resolveShot(act: RallyAction): void {
    this.phase = "POST";
    const defSide = this.other(act.side);
    const atkState = this.state(act.side);
    const defState = this.state(defSide);
    const actorName = atkState.onField[act.actorIdx].player.name;
    const saver = this.list(defSide)[act.saverIdx];
    const saverName = defState.onField[act.saverIdx].player.name;
    const dir = this.dirOf(act.side);

    // Any shot by the opponent at a chasing keeper's goal counts as one attack.
    this.countAttack(defSide);
    if (this.shotPlan) this.shotPlan.resolved = true;
    if (this.pendingShotLog && (act.outcome === "SAVE" || act.outcome === "GOAL")) {
      this.debug.shots.push({ t: this.simT, outcome: act.outcome, ...this.pendingShotLog });
    }
    this.pendingShotLog = null;
    this.shotPlan = null;

    if (act.outcome === "SAVE") {
      // Clean catch or parry / deflection: a save for the keeper who made it.
      const saveRow = this.statFor(defSide, act.saverIdx);
      if (saveRow) saveRow.saves += 1;
      this.emitCrowdEvent("save", this.ball.position.x, this.ball.position.z);
      const saveKind: DiveKind = this.currentSaveKind ?? "STRETCH_DIVE";
      this.debug.saveKinds[saveKind]++;
      for (const k of this.list(defSide)) if (!k.outOfPlay) k.anim.react = null;

      const reboundP = this.reboundChanceFor(saveKind);
      if (Math.random() < reboundP) {
        this.launchRebound(act, defSide, saverName, actorName, saveKind);
      } else {
        this.debug.rebounds.cleanCatches++;
        this.ballHolder = { side: defSide, idx: act.saverIdx, mode: "HANDS" };
        this.after(0.75, () => {
          for (const k of this.list(defSide)) if (!k.outOfPlay && !k.anim.dive) k.anim.react = { kind: "CLAP", t: 0, dur: 0.8 };
          if (!saver.anim.dive) saver.anim.react = { kind: "CLAP", t: 0, dur: 0.8 };
        });
        this.playByPlay = this.savePlayByPlay(saveKind, saverName, actorName, false);
        this.emitHud();
        this.after(1.35, () => this.beginNextAction());
      }
    } else if (act.outcome === "MISS_CHASE") {
      const sev = act.missSeverity ?? 2;
      this.startChase(act.side, act.actorIdx, this.ball.position.clone(), sev, actorName);
      const chaseRow = this.statFor(act.side, act.actorIdx);
      if (chaseRow) chaseRow.shotsChased += 1;
      const how = act.missKind === "OVER" ? "sails over the crossbar" : "flies wide of the post";
      this.playByPlay =
        (sev === 3 ? "WAY OFF! " : "WIDE! ") + actorName + "'s shot " + how +
        " and rolls out of play — she has to go around the sideline to retrieve it (" + sev + (sev === 1 ? " opposing attack" : " opposing attacks") + " out, 2v3)!";
      this.emitHud();
      // The defending team grabs a fresh ball from its own pile beside its goal and puts it in play.
      this.phase = "PASS";
      this.startFetch(defSide, true); // punishment window: the fresh ball comes in quickly
    } else {
      atkState.score += 1;
      const goalRow = this.statFor(act.side, act.actorIdx);
      if (goalRow) goalRow.goalsScored += 1;
      // Celebration: the scoring team pumps fists / raises arms.
      for (const k of this.list(act.side)) if (!k.outOfPlay) k.anim.react = { kind: "CELEBRATE", t: 0, dur: 1.6 };
      this.startGoalDrop(dir);
      const isMatchOver = atkState.score >= 5;
      this.emitCrowdEvent(isMatchOver ? "win" : "goal", this.ball.position.x, this.ball.position.z);
      if (isMatchOver) {
        this.finished = true;
        this.winner = atkState.team;
        this.playByPlay = "GOAL! " + actorName + " scores! " + atkState.team.name + " wins " + this.stateA.score + "–" + this.stateB.score + "!";
        this.emitHud();
        this.retrieveThenRestart = null;
      } else {
        const subA = applyPostPointSubstitution(this.stateA);
        const subB = applyPostPointSubstitution(this.stateB);
        this.refreshKeeperLabels();
        this.playByPlay = "GOAL by " + actorName + "! (" + this.stateA.score + "–" + this.stateB.score + ") · Subs: " + lastNameOf(subA.in.name) + " in for " + lastNameOf(subA.out.name) + "; " + lastNameOf(subB.in.name) + " in for " + lastNameOf(subB.out.name) + ".";
        this.emitHud();
        // Billy (t731u): no fresh ball appears. Play waits while the conceding team collects
        // THIS scored ball from her net, dribbles it out through the goal mouth to her attack
        // spot, and strikes it from the ground to restart.
        this.retrieveThenRestart = { defSide };
        this.goalRestartRetriever = null;
        this.phase = "POST";
      }
    }
  }

  private retrieveThenRestart: { defSide: Side } | null = null;

  private quickRestartAfterGoal(): void {
    const q = this.goalQuickRestart;
    if (!q || this.finished || !this.active) return;
    this.goalQuickRestart = null;
    // Hand the scored ball (still in the net / being collected) over to the spare-ball mesh so it
    // stays exactly where it is, and free the live ball for the fresh restart ball.
    if (this.goalDrop || this.retrieve || this.retrieveStarted) {
      if (this.spareBall.visible && !this.scoredBallOnSpare) this.tossOntoPile(q.defSide, this.spareBall.position.clone());
      if (!this.scoredBallOnSpare) {
        this.spareBall.position.copy(this.ball.position);
        this.spareBall.rotation.copy(this.ball.rotation);
        this.spareBall.visible = true;
        this.scoredBallOnSpare = true;
      }
    }
    if (this.retrieve) this.retrieve.background = true;
    this.ballHolder = null;
    this.scheduleNextPoint();
    this.freshGoalRestart = true;
    this.beginNextAction();
  }

  /** Background: the conceding keeper has collected the scored ball; dribble it to her pile. */
  private finishBackgroundRetrieve(r: Retrieve): void {
    const p = this.piles ? this.piles[r.side] : null;
    r.stage = "out";
    if (p) r.deposit = this.pileStand(r.side);
  }

  private spareRoll: { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; done: () => void } | null = null;
  private startSpareRoll(to: THREE.Vector3, done: () => void): void {
    this.spareRoll = { from: this.spareBall.position.clone(), to, t: 0, dur: 0.8, done };
  }

  /** After a goal the conceding keeper collects the ball from her net and it is passed on. */
  private restartAfterGoal(defSide: Side, shotDir: number): void {
    void shotDir;
    this.scheduleNextPoint(defSide);
    const rr = this.goalRestartRetriever;
    if (rr && rr.side === defSide && this.rallyQueue.length) this.rallyQueue[0].actorIdx = rr.idx as 0 | 1 | 2;
    this.goalRestartRetriever = null;
    this.beginNextAction();
  }

  /** Keeper who brought the scored ball out of the net; she takes the restart strike. */
  private goalRestartRetriever: { side: Side; idx: number } | null = null;

  private countAttack(defendingSide: Side): void {
    for (const c of this.chases) {
      if (c.active && c.side === defendingSide && c.attacksLeft > 0) {
        // Only count attacks that happen after the shank (the miss itself is not an attack on them).
        c.attacksLeft -= 1;
      }
    }
  }

  private reboundChanceFor(kind: DiveKind): number {
    switch (kind) {
      case "KICK_SAVE":
        return 0.92;
      case "LEGS_OUT_LOW":
        return 0.58;
      case "STRETCH_DIVE":
        return 0.55;
      case "HIGH_CATCH":
        return 0.28;
      case "KNEE_DROP_SCOOP":
        return 0.12;
      case "COLLAPSE_SAVE":
        return 0.14;
      case "BASKET_CATCH":
        return 0.08;
    }
  }

  private oobChanceFor(kind: DiveKind): number {
    switch (kind) {
      case "HIGH_CATCH":
        return 0.52;
      case "STRETCH_DIVE":
        return 0.46;
      case "KICK_SAVE":
        return 0.4;
      case "LEGS_OUT_LOW":
        return 0.34;
      case "KNEE_DROP_SCOOP":
        return 0.25;
      case "COLLAPSE_SAVE":
        return 0.25;
      case "BASKET_CATCH":
        return 0.25;
    }
  }

  private savePlayByPlay(kind: DiveKind, saverName: string, actorName: string, isRebound: boolean): string {
    if (isRebound) {
      switch (kind) {
        case "KICK_SAVE":
          return "KICK SAVE! " + saverName + " sticks out a boot and deflects " + actorName + "'s drive away!";
        case "LEGS_OUT_LOW":
          return "PARRY! " + saverName + " kicks her legs out, snaps her hands down low and rebounds " + actorName + "'s shot!";
        case "HIGH_CATCH":
          return "TIP! " + saverName + " springs up and parries " + actorName + "'s high strike away!";
        case "STRETCH_DIVE":
          return "PARRY! " + saverName + " stretches out and palms " + actorName + "'s shot away!";
        default:
          return "REBOUND! " + saverName + " blocks " + actorName + "'s shot back out!";
      }
    }
    switch (kind) {
      case "COLLAPSE_SAVE":
        return "SAVE! " + saverName + " collapses onto one leg and scoops " + actorName + "'s shot cleanly into her chest!";
      case "KNEE_DROP_SCOOP":
        return "SAVE! " + saverName + " shuffles across, drops a knee and scoops " + actorName + "'s shot cleanly!";
      case "LEGS_OUT_LOW":
        return "SAVE! " + saverName + " kicks her legs out and smothers " + actorName + "'s low drive!";
      case "KICK_SAVE":
        return "KICK SAVE! " + saverName + " blocks " + actorName + "'s low strike with her boot!";
      case "BASKET_CATCH":
        return "SAVE! " + saverName + " steps behind it and takes a clean basket catch against " + actorName + "!";
      case "HIGH_CATCH":
        return "SAVE! " + saverName + " hops up and plucks " + actorName + "'s high shot out of the air!";
      case "STRETCH_DIVE":
        return "SAVE! " + saverName + " flies across at full stretch to deny " + actorName + "!";
    }
  }

  /** Deflect a parried/rebounded shot either into the defending box or out of bounds. */
  private launchRebound(
    act: RallyAction,
    defSide: Side,
    saverName: string,
    actorName: string,
    kind: DiveKind,
  ): void {
    const dir = this.dirOf(act.side); // shot direction; defending goal line is at dir * GOAL_LINE
    const impact = this.ball.position.clone();
    impact.y = Math.max(BALL_R, impact.y);
    this.ballHolder = null;
    const isOob = Math.random() < this.oobChanceFor(kind);
    const sgn = Math.sign(impact.z) || (Math.random() < 0.5 ? -1 : 1);

    if (isOob) {
      this.debug.rebounds.outOfBounds++;
      const pastEndline = kind === "HIGH_CATCH" || Math.random() < 0.62;
      let bounceSpot: THREE.Vector3;
      let restPos: THREE.Vector3;
      let apex: number;
      if (pastEndline) {
        const past = M(1.4 + Math.random() * 2.4);
        const wideZ = THREE.MathUtils.clamp(impact.z + sgn * M(1.3 + Math.random() * 2.4), -SIDE_Z + 0.5, SIDE_Z - 0.5);
        bounceSpot = new THREE.Vector3(dir * (GOAL_LINE + past * 0.65), BALL_R, THREE.MathUtils.lerp(impact.z, wideZ, 0.7));
        restPos = new THREE.Vector3(dir * (GOAL_LINE + past), BALL_R, wideZ);
        apex = kind === "HIGH_CATCH" ? M(1.25) : kind === "STRETCH_DIVE" ? M(0.75) : M(0.42);
      } else {
        // Deflected wide past the touchline in the defending half
        const outZ = sgn * (TOUCH_Z + M(1.0 + Math.random() * 1.5));
        const backX = dir * (GOAL_LINE - M(1.4 + Math.random() * 3.8));
        bounceSpot = new THREE.Vector3(THREE.MathUtils.lerp(impact.x, backX, 0.65), BALL_R, THREE.MathUtils.lerp(impact.z, outZ, 0.72));
        restPos = new THREE.Vector3(backX, BALL_R, outZ);
        apex = kind === "KICK_SAVE" ? M(0.55) : M(0.38);
      }
      this.phase = "FLIGHT";
      this.playByPlay = this.savePlayByPlay(kind, saverName, actorName, true);
      this.emitHud();
      this.startFlight(impact, bounceSpot, apex, 0.42, undefined, () => {
        if (this.finished) return;
        this.startFlight(
          bounceSpot,
          restPos,
          0,
          0.34,
          { dir: new THREE.Vector3(), dist: 0, bounce: M(0.24) },
          () => this.onReboundOutOfBounds(act, defSide, act.saverIdx, saverName, restPos),
        );
      });
    } else {
      this.debug.rebounds.inBounds++;
      // Deflected back out into the defending half (in bounds)
      const backX = this.clampHalf(defSide, dir * (GOAL_LINE - M(2.4 + Math.random() * 4.0)));
      const deflZ = THREE.MathUtils.clamp(impact.z + sgn * M(1.1 + Math.random() * 2.5), -6.2, 6.2);
      const bounceSpot = new THREE.Vector3(THREE.MathUtils.lerp(impact.x, backX, 0.62), BALL_R, THREE.MathUtils.lerp(impact.z, deflZ, 0.68));
      const restPos = new THREE.Vector3(backX, BALL_R, deflZ);
      const apex = kind === "KICK_SAVE" ? M(0.62) : kind === "STRETCH_DIVE" ? M(0.55) : M(0.3);
      this.looseBall = { x: restPos.x, z: restPos.z };
      this.phase = "FLIGHT";
      this.playByPlay = this.savePlayByPlay(kind, saverName, actorName, true);
      this.emitHud();
      this.startFlight(impact, bounceSpot, apex, 0.4, undefined, () => {
        if (this.finished) return;
        this.startFlight(
          bounceSpot,
          restPos,
          0,
          0.36,
          { dir: new THREE.Vector3(), dist: 0, bounce: M(0.22) },
          () => {
            if (this.finished) return;
            this.phase = "POST";
            this.startReboundCollect(defSide, act.saverIdx, restPos);
          },
        );
      });
    }
  }

  /** Out-of-bounds rebound: deflecting keeper chases like a shank; attacking team gets a fresh ball ASAP. */
  private onReboundOutOfBounds(
    act: RallyAction,
    defSide: Side,
    saverIdx: 0 | 1 | 2,
    saverName: string,
    restPos: THREE.Vector3,
  ): void {
    if (this.finished) return;
    this.debug.rebounds.oobChases++;
    const saver = this.list(defSide)[saverIdx];
    saver.anim.dive = null;
    saver.anim.support = null;
    saver.divePhase = 0;

    const overDist = Math.max(Math.abs(restPos.x) - GOAL_LINE, Math.abs(restPos.z) - TOUCH_Z);
    const sev: 1 | 2 | 3 = overDist > M(2.9) ? 3 : overDist > M(1.8) ? 2 : 1;
    this.startChase(defSide, saverIdx, restPos.clone(), sev, saverName);
    const oobRow = this.statFor(defSide, saverIdx);
    if (oobRow) oobRow.shotsChased += 1;

    // Prepend an immediate attacking action for the team that forced the OOB rebound!
    const atkSide = act.side;
    const atkIdx = this.availableIdx(atkSide, (act.actorIdx + 1) % 3) as 0 | 1 | 2;
    const defAvail = this.availableIdx(defSide, (saverIdx + 1) % 3) as 0 | 1 | 2;
    const bonusOutcome: "SAVE" | "GOAL" = Math.random() < 0.34 ? "GOAL" : "SAVE";
    const bonusKind: "HOLD_THROW" | "DRIBBLE_KICK" = Math.random() < 0.45 ? "HOLD_THROW" : "DRIBBLE_KICK";
    this.rallyQueue.unshift({
      kind: bonusKind,
      side: atkSide,
      actorIdx: atkIdx,
      outcome: bonusOutcome,
      saverIdx: defAvail,
      targetY: M(0.35) + Math.random() * M(1.6),
      targetZ: (Math.random() - 0.5) * 2 * (GOAL_HALF_W - M(0.35)),
    });
    this.debug.rebounds.oobImmediateRestarts++;

    const atkTeamName = this.state(atkSide).team.name;
    this.playByPlay =
      "REBOUND OUT! " +
      saverName +
      " parries it out of bounds and must chase it (" +
      sev +
      (sev === 1 ? " opposing attack" : " opposing attacks") +
      " out, 2v3) — " +
      atkTeamName +
      " grabs a fresh ball to attack again ASAP!";
    this.emitHud();
    this.phase = "PASS";
    this.startFetch(atkSide, true);
  }

  private startReboundCollect(defSide: Side, saverIdx: 0 | 1 | 2, pos: THREE.Vector3): void {
    const list = this.list(defSide);
    let bestIdx = saverIdx;
    let bestScore = Infinity;
    for (let i = 0; i < 3; i++) {
      if (list[i].outOfPlay) continue;
      const d = Math.hypot(list[i].curX - pos.x, list[i].curZ - pos.z);
      // Slight preference for an upright covering teammate over a recovering diver
      const penalty = list[i].anim.dive ? 1.8 : 0;
      if (d + penalty < bestScore) {
        bestScore = d + penalty;
        bestIdx = i as 0 | 1 | 2;
      }
    }
    this.reboundCollect = { side: defSide, idx: bestIdx, x: pos.x, z: pos.z, t: 0 };
  }

  private updateReboundCollect(dt: number): void {
    const rc = this.reboundCollect;
    if (!rc) return;
    const k = this.list(rc.side)[rc.idx];
    if (k.outOfPlay) {
      rc.idx = this.availableIdx(rc.side, rc.idx);
      return;
    }
    if (k.anim.dive) return; // let the saver finish getting up before running to the loose ball
    rc.t += dt;
    const d = this.stepToward(k, rc.x, rc.z, 5.6, dt);
    if (d < 0.22 || rc.t > 5) {
      this.reboundCollect = null;
      this.looseBall = null;
      this.ballHolder = { side: rc.side, idx: rc.idx, mode: "FEET" };
      this.after(0.25, () => this.beginNextAction());
    }
  }

  /**
   * Route from `from` to `to` that goes straight, detouring around the outside of the given
   * goal (posts / side netting / back of the net) only when the straight line would pass
   * through the goal.
   */
  private routeAroundGoal(side: Side, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] {
    type P = { x: number; z: number };
    const o = -this.dirOf(side); // +1 if own goal is at +x
    const px = (p: P) => p.x * o; // distance along the outward axis (goal line at GOAL_LINE)
    const GL = GOAL_LINE;
    const BACK = GOAL_LINE + M(2.0);
    const HW = GOAL_HALF_W;
    const PAD = M(0.7);
    const cross = (a: P, b: P, c: P, d: P) => {
      const s1 = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
      const s2 = (b.x - a.x) * (d.z - a.z) - (b.z - a.z) * (d.x - a.x);
      const s3 = (d.x - c.x) * (a.z - c.z) - (d.z - c.z) * (a.x - c.x);
      const s4 = (d.x - c.x) * (b.z - c.z) - (d.z - c.z) * (b.x - c.x);
      return s1 * s2 < 0 && s3 * s4 < 0;
    };
    // Netting / frame segments (in outward coordinates, converted back to pitch x)
    const Q = (u: number, z: number): P => ({ x: u * o, z });
    const nets: [P, P][] = [
      [Q(GL - M(0.05), HW), Q(BACK + M(0.05), HW)],
      [Q(GL - M(0.05), -HW), Q(BACK + M(0.05), -HW)],
      [Q(BACK, -HW), Q(BACK, HW)],
    ];
    const clear = (a: P, b: P) => !nets.some(([c, d]) => cross(a, b, c, d));
    if (clear(from, to)) return [{ x: to.x, z: to.z }];
    const fu = GL - M(0.9);
    const ru = BACK + M(0.8);
    const zo = HW + PAD;
    const nodes: P[] = [
      { x: from.x, z: from.z },
      Q(fu, zo),
      Q(fu, -zo),
      Q(ru, zo),
      Q(ru, -zo),
      { x: to.x, z: to.z },
    ];
    const end = nodes.length - 1;
    const dist = nodes.map(() => Infinity);
    const prev = nodes.map(() => -1);
    const done = nodes.map(() => false);
    dist[0] = 0;
    for (let it = 0; it < nodes.length; it++) {
      let u = -1;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || dist[u] === Infinity) break;
      done[u] = true;
      for (let v = 0; v < nodes.length; v++) {
        if (v === u || done[v] || !clear(nodes[u], nodes[v])) continue;
        const w = Math.hypot(nodes[u].x - nodes[v].x, nodes[u].z - nodes[v].z);
        if (dist[u] + w < dist[v]) {
          dist[v] = dist[u] + w;
          prev[v] = u;
        }
      }
    }
    if (dist[end] === Infinity) return [{ x: to.x, z: to.z }];
    const out: P[] = [];
    for (let c = end; c !== 0; c = prev[c]) out.push(nodes[c]);
    out.reverse();
    return out;
  }

  /** Chase path for `k` to `ballPos` and back to her own pile. */
  private buildChasePath(side: Side, k: KeeperMesh, ballPos: THREE.Vector3): { path: { x: number; z: number }[]; ballSeg: number; behindGoal: boolean } {
    const lane = ballPos.z >= 0 ? 1 : -1;
    const sz = lane * SIDE_Z;
    const ownGoalX = -this.dirOf(side) * (GOAL_LINE - 1.2);
    // GKH-213: her pile is behind her own goal; the last leg routes around the outside of the
    // goal (never through the net) to the stand spot beside the stack.
    const pilePt = this.pileStand(side);
    const o = -this.dirOf(side);
    const onOwnHalf = ballPos.x * -this.dirOf(side) > 0;
    const behindOwnGoal = ballPos.x * -this.dirOf(side) > GOAL_LINE - 0.05;
    const ballPt = { x: ballPos.x, z: ballPos.z + (ballPos.z >= 0 ? M(0.3) : -M(0.3)) };
    if (behindOwnGoal) {
      // Parried / shanked ball out behind her own goal: run straight to it, skirting round
      // the goal only if it is in the way (never a detour out to the sideline), then carry it
      // straight back to her pile. She stays on her own half throughout.
      const out = this.routeAroundGoal(side, { x: k.curX, z: k.curZ }, ballPt);
      const back = this.routeAroundGoal(side, ballPt, pilePt);
      const path = [...out, ...back];
      for (const p of path) p.x = side === "A" ? Math.min(p.x, -HALF_MARGIN) : Math.max(p.x, HALF_MARGIN);
      return { path, ballSeg: out.length, behindGoal: true };
    }
    // Approach point on the sideline level with her own goal line, then round the post to the pile.
    const corner = { x: o * (GOAL_LINE - 0.2), z: lane * SIDE_Z };
    const pre = onOwnHalf
      ? [{ x: k.curX, z: sz }, { x: ballPos.x, z: sz }, ballPt, { x: ballPos.x, z: sz }]
      : [
          { x: k.curX, z: sz },
          { x: ballPos.x - this.dirOf(side) * M(0.6), z: sz },
          ballPt,
          { x: ballPos.x - this.dirOf(side) * M(0.6), z: sz },
          { x: ownGoalX, z: lane * SIDE_Z },
        ];
    pre.push(corner);
    const back = this.routeAroundGoal(side, corner, pilePt);
    return { path: [...pre, ...back], ballSeg: 3, behindGoal: false };
  }

  /** GKH-231: give a loose-ball chase its own ball mesh. The shared retrieval mesh is used when
   *  no other active chase holds it; otherwise a spare mesh, so two simultaneous chases (one per
   *  team) never fight over one ball. */
  private acquireChaseMesh(): THREE.Mesh {
    const used = (mesh: THREE.Mesh) => this.chases.some((o) => o.active && o.mesh === mesh);
    if (!used(this.chaseBall)) return this.chaseBall;
    let m = this.extraChaseBalls.find((x) => !used(x));
    if (!m) {
      m = createSoccerBall(BALL_R, "gkWarsChaseBallExtra");
      this.pitchGroup.add(m);
      this.extraChaseBalls.push(m);
    }
    return m;
  }

  private startChase(side: Side, idx: number, ballPos: THREE.Vector3, sev: 1 | 2 | 3, name: string, early = false): void {
    const existing = this.chases.find((c) => c.active && c.side === side && c.idx === idx && c.awaitingBall);
    if (existing && !early) {
      // She already sprinted off when the miss cleared the frame: just hand the settled ball
      // over to the retrieval mesh (no restart, no jump).
      existing.awaitingBall = false;
      existing.attacksLeft = sev;
      existing.ballPos = ballPos.clone();
      const cb = existing.mesh;
      cb.visible = true;
      cb.position.copy(ballPos);
      this.ballVisibleMain = false;
      this.ballHolder = null;
      this.updateDeficitHud();
      return;
    }
    const k = this.list(side)[idx];
    k.outOfPlay = true;
    k.anim.dive = null;
    k.anim.support = null;
    k.divePhase = 0;
    const built = this.buildChasePath(side, k, ballPos);
    const cb = this.acquireChaseMesh();
    cb.visible = false;
    if (!early) {
      // Move the loose out-of-bounds ball to the retrieval mesh so the live ball can be replaced by a fresh one.
      cb.visible = true;
      cb.position.copy(ballPos);
    }
    this.chases.push({
      mesh: cb,
      active: true,
      side,
      idx,
      path: built.path,
      seg: 0,
      segStart: { x: k.curX, z: k.curZ },
      segT: 0,
      pickedUp: false,
      ballPos: ballPos.clone(),
      attacksLeft: sev,
      arrivedHome: false,
      name,
      deposited: false,
      depositIdx: built.path.length,
      ballSeg: built.ballSeg,
      awaitingBall: early,
      behindGoal: built.behindGoal,
      scoop: "none",
      scoopT: 0,
      setFrom: null,
      setTo: null,
      released: false,
      dribbleOnly: false,
      extended: false,
    });
    if (!early) {
      this.ballVisibleMain = false; // live ball is now the fresh pile ball; loose OOB ball shown by chaseBall
      this.ballHolder = null;
    }
    this.updateDeficitHud();
  }

  /** Predicted landing spot of a missed shot (before it gets there). */
  private predictMissLanding(act: RallyAction): THREE.Vector3 {
    const dir = this.dirOf(act.side);
    if (act.missKind === "OVER" && this.overFlight) {
      const sev = act.missSeverity ?? 2;
      void sev;
    }
    return new THREE.Vector3(act.landX ?? dir * (GOAL_LINE + M(3)), BALL_R, act.landZ ?? act.targetZ);
  }

  /** As soon as a missed shot clears the goal frame (wide of a post or over the bar), the
   *  shooter immediately starts sprinting after it. */
  private checkEarlyMissChase(): void {
    const act = this.currentAction;
    if (!act || act.outcome !== "MISS_CHASE" || !this.shotReleased || this.phase !== "FLIGHT") return;
    if (this.chases.some((c) => c.active && c.side === act.side && c.idx === act.actorIdx && c.awaitingBall)) return;
    const dir = this.dirOf(act.side);
    const p = this.ball.position;
    const past = p.x * dir;
    let off = false;
    if (act.missKind === "OVER") off = past >= GOAL_LINE - 0.05 && p.y > CROSSBAR;
    else off = past >= GOAL_LINE - 0.05 && Math.abs(p.z) > GOAL_HALF_W;
    if (!off) return;
    const k = this.list(act.side)[act.actorIdx];
    const name = this.state(act.side).onField[act.actorIdx].player.name;
    this.startChase(act.side, act.actorIdx, this.predictMissLanding(act), act.missSeverity ?? 2, name, true);
    void k;
  }

  /** True if `q` is inside the net of the goal the chased ball lies behind. */
  private chaseSpotInsideNet(c: Chase, q: { x: number; z: number }): boolean {
    const gs: Side = c.ballPos.x * -this.dirOf(c.side) > 0 ? c.side : this.other(c.side);
    const go = -this.dirOf(gs);
    return q.x * go > GOAL_LINE - M(0.1) && q.x * go < GOAL_LINE + M(2.0) + M(0.1) && Math.abs(q.z) < GOAL_HALF_W + M(0.1);
  }

  /** GKH-231: stoop / hand-carry / set-down state machine for a loose-ball chaser. */
  private updateChaseScoop(c: Chase, k: KeeperMesh, dt: number): void {
    if (!c.active) return;
    const cb = c.mesh;
    if (
      c.scoop === "none" && !c.pickedUp && !c.deposited && !c.awaitingBall && !c.extended && !k.anim.dive &&
      c.seg === c.ballSeg - 1 && c.seg < c.path.length && this.chaseSpotInsideNet(c, c.path[c.seg])
    ) {
      // The nominal pick-up waypoint sits inside the attacked goal's net (reached through the side
      // netting) while the ball lies further out behind it: divert from here, still outside, straight
      // round the outside of the goal to the ball instead of entering the net.
      c.extended = true;
      const here = { x: k.curX, z: k.curZ };
      const inside = c.path[c.seg];
      const gs: Side = c.ballPos.x * -this.dirOf(c.side) > 0 ? c.side : this.other(c.side);
      const dx = here.x - c.ballPos.x;
      const dz = here.z - c.ballPos.z;
      const dl = Math.hypot(dx, dz) || 1;
      const stand = { x: c.ballPos.x + (dx / dl) * M(0.32), z: c.ballPos.z + (dz / dl) * M(0.32) };
      const out = this.routeAroundGoal(gs, here, stand);
      let j = c.seg + 1;
      while (j < c.path.length - 1 && this.chaseSpotInsideNet(c, c.path[j])) j++;
      const back = this.routeAroundGoal(gs, stand, c.path[j] ?? inside);
      const skip = j - (c.seg + 1);
      c.path = [...c.path.slice(0, c.seg), ...out, ...back, ...c.path.slice(j)];
      c.ballSeg = c.seg + out.length;
      c.depositIdx += out.length + back.length - 1 - skip;
      c.segT = 0;
      c.segStart = here;
      return;
    }
    if (c.scoop === "none" && !c.pickedUp && !c.deposited && !c.awaitingBall && c.seg >= c.ballSeg && !k.anim.dive) {
      const ballD = Math.hypot(c.ballPos.x - k.curX, c.ballPos.z - k.curZ);
      if (ballD > M(1.1) && !c.extended) {
        // The chase route stops short of where the loose ball actually lies (e.g. a shank that
        // carried well past the goal line): keep running out to the ball, then come back to this
        // spot and follow the usual route home. Previously the ball jumped to her feet from here.
        c.extended = true;
        const here = { x: k.curX, z: k.curZ };
        const dx = here.x - c.ballPos.x;
        const dz = here.z - c.ballPos.z;
        const dl = Math.hypot(dx, dz) || 1;
        const stand = { x: c.ballPos.x + (dx / dl) * M(0.32), z: c.ballPos.z + (dz / dl) * M(0.32) };
        // Route around whichever goal the ball lies behind (the attacked goal for a shank), and if
        // the nominal pick-up spot is inside that goal's net, step out through the open mouth first
        // so she never crosses the side or back netting.
        const gs: Side = c.ballPos.x * -this.dirOf(c.side) > 0 ? c.side : this.other(c.side);
        const go = -this.dirOf(gs);
        const insideNet = (q: { x: number; z: number }) => q.x * go > GOAL_LINE - M(0.1) && q.x * go < GOAL_LINE + M(2.0) + M(0.1) && Math.abs(q.z) < GOAL_HALF_W + M(0.1);
        const mouth = (q: { x: number; z: number }) => ({ x: go * (GOAL_LINE - M(0.9)), z: THREE.MathUtils.clamp(q.z, -(GOAL_HALF_W - M(0.6)), GOAL_HALF_W - M(0.6)) });
        const out: { x: number; z: number }[] = [];
        let from = here;
        if (insideNet(here)) {
          from = mouth(here);
          out.push(from);
        }
        out.push(...this.routeAroundGoal(gs, from, stand));
        const back: { x: number; z: number }[] = [];
        const idx0 = Math.min(c.seg, c.path.length);
        let skip = 0;
        if (insideNet(here)) {
          // Don't go back into the net: carry on from the ball to the next return waypoint that is
          // outside the netting, routed around the outside of the goal.
          let j = idx0;
          while (j < c.path.length - 1 && insideNet(c.path[j])) j++;
          skip = j - idx0;
          back.push(...this.routeAroundGoal(gs, stand, c.path[j] ?? here));
        } else back.push(...this.routeAroundGoal(gs, stand, here));
        const idx = idx0;
        c.path = [...c.path.slice(0, idx), ...out, ...back, ...c.path.slice(idx + skip)];
        c.ballSeg = idx + out.length;
        c.depositIdx += out.length + back.length - skip;
        c.seg = idx;
        c.segT = 0;
        c.segStart = here;
        return;
      }
      // reached the loose ball: bend down and pick it up with both hands
      if (cb.visible && Math.hypot(cb.position.x - c.ballPos.x, cb.position.z - c.ballPos.z) < M(0.5)) {
        c.ballPos = new THREE.Vector3(cb.position.x, BALL_R, cb.position.z);
      }
      c.scoop = "pickup";
      c.scoopT = 0;
      cb.visible = true;
      k.anim.pickup = {
        t: 0,
        dur: CHASE_PICKUP_DUR,
        grabbed: false,
        onGrab: () => {
          c.pickedUp = true;
        },
      };
      return;
    }
    if (c.scoop === "pickup") {
      c.scoopT += dt;
      const p = k.anim.pickup;
      if (c.pickedUp) {
        // ball rises from the turf into her hands as she straightens up
        const hp = this.gloveMidpoint(k);
        const u = p ? smooth((p.t / p.dur - 0.5) / 0.42) : 1;
        cb.position.lerpVectors(c.ballPos, hp, u);
        cb.position.y = Math.max(BALL_R, cb.position.y);
      }
      if (!p || c.scoopT >= CHASE_PICKUP_DUR + 0.05) {
        c.pickedUp = true;
        c.scoop = "carry";
        k.anim.pickup = null;
      }
      return;
    }
    if (c.scoop === "carry") {
      cb.position.copy(this.gloveMidpoint(k));
      if (c.seg >= c.depositIdx) {
        // at her pile: bend down and set the ball onto the stack
        c.scoop = "setdown";
        c.scoopT = 0;
        c.released = false;
        c.setFrom = cb.position.clone();
        const p = this.piles ? this.piles[c.side] : null;
        c.setTo = p ? this.pileTop(p, Math.min(PILE_SLOTS.length - 1, p.count)) : cb.position.clone();
      }
      return;
    }
    if (c.scoop === "setdown") {
      c.scoopT += dt;
      const u = Math.min(1, c.scoopT / CHASE_SETDOWN_DUR);
      if (!c.released) {
        // lower the ball from her hands onto the pile while she bends down (deepest ~u 0.5)
        const e = smooth(u / 0.5);
        const from = c.setFrom ?? cb.position;
        const to = c.setTo ?? from;
        cb.position.lerpVectors(from, to, e);
        if (u >= 0.5) {
          c.released = true;
          cb.position.copy(to);
          if (this.piles) {
            const p = this.piles[c.side];
            p.count = Math.min(PILE_SLOTS.length, p.count + 1);
            this.syncPile(p);
            this.debug.piles.push({ t: this.simT, side: c.side, count: p.count, why: "deposit" });
          }
          cb.visible = false;
          c.pickedUp = false;
        }
      }
      if (u >= 1) {
        c.scoop = "none";
        c.deposited = true;
        const o = -this.dirOf(c.side);
        if (k.curX * o > GOAL_LINE + M(2.0) - M(0.05) && Math.abs(k.curZ) < GOAL_HALF_W + M(0.3)) {
          // GKH-231: she is standing behind the back of her net at the pile; walk out sideways past
          // the side netting before rejoining, so she never leaves through the back net.
          const zs = (k.curZ >= 0 ? 1 : -1) * (GOAL_HALF_W + M(0.9));
          c.path = [...c.path.slice(0, c.seg), { x: k.curX, z: zs }];
          c.segStart = { x: k.curX, z: k.curZ };
          c.segT = 0;
          c.arrivedHome = false;
        } else c.arrivedHome = true;
      }
    }
  }

  private updateChases(dt: number, t: number): void {
    // Spare-ball roll-in
    if (this.spareRoll) {
      const r = this.spareRoll;
      r.t += dt;
      const u = Math.min(1, r.t / r.dur);
      this.spareBall.position.lerpVectors(r.from, r.to, u);
      this.spareBall.position.y = BALL_R;
      this.spareBall.rotation.x += dt * 8;
      if (u >= 1) {
        this.spareRoll = null;
        r.done();
      }
    }
    // When the shanked ball has been swapped out, the main ball is shown again once the spare is picked up.
    if (!this.ballVisibleMain && this.ballHolder) this.ballVisibleMain = true;

    const speed = M(SPRINT_MPS); // brisk, realistic sprint pace in local units/s
    for (const c of this.chases) {
      if (!c.active) continue;
      const k = this.list(c.side)[c.idx];
      const cb = c.mesh;
      const stooping = c.scoop === "pickup" || c.scoop === "setdown";
      if (stooping) {
        // GKH-231: stand still while she bends down to the ball / sets it onto the pile
        k.runAmt = damp(k.runAmt, 0, 9, dt);
        k.jogAmt = damp(k.jogAmt, 0, 9, dt);
        const face = c.scoop === "pickup" ? c.ballPos : this.piles ? this.piles[c.side] : null;
        if (face && Math.hypot(face.x - k.curX, face.z - k.curZ) > 0.05) {
          // turn promptly (but continuously) so she faces the ball before her hands reach it
          const want = Math.atan2(face.x - k.curX, face.z - k.curZ);
          let dy = want - k.root.rotation.y;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          const maxStep = 10 * dt;
          k.root.rotation.y += Math.max(-maxStep, Math.min(maxStep, dy * Math.min(1, dt * 14)));
          k.anim.yawVel = 0;
        }
      } else if ((c.awaitingBall && c.seg >= c.ballSeg) || (c.seg >= c.ballSeg && !c.pickedUp && !c.deposited)) {
        // reached the landing spot before the ball settled: wait there for it
        k.runAmt = damp(k.runAmt, 0, 8, dt);
      } else if (c.seg < c.path.length) {
        const a = c.segStart;
        const b = c.path[c.seg];
        const len = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6;
        // Ease down over the last stretch of the final leg back to her pile, so she arrives
        // at a jog rather than stopping dead from a sprint if she re-enters straight away.
        let spd = c.scoop === "carry" ? M(CHASE_CARRY_MPS) : speed;
        if (c.seg === c.path.length - 1) {
          const remain = len * (1 - Math.min(1, c.segT));
          const ease = smooth(remain / 2.2);
          spd = M(2.0) + (speed - M(2.0)) * ease;
        }
        c.segT += (dt * spd) / len;
        const u = Math.min(1, c.segT);
        k.curX = THREE.MathUtils.lerp(a.x, b.x, u);
        k.curZ = THREE.MathUtils.lerp(a.z, b.z, u);
        this.smoothTurn(k, Math.atan2(b.x - a.x, b.z - a.z), dt);
        if (c.scoop === "carry") {
          // GKH-231: jog back with the ball cradled in her hands.
          k.runAmt = damp(k.runAmt, 0, 8, dt);
          k.jogAmt = Math.min(1, k.jogAmt + dt * 6);
          k.gait += (dt * spd * Math.PI * 2) / M(2.6);
          applyGait(k, 0, k.jogAmt);
        } else {
          k.runAmt = Math.min(1, k.runAmt + dt * 7);
          k.jogAmt = 0;
          // Stride phase locked to distance covered: ~3.3 m per full stride cycle.
          k.gait += (dt * spd * Math.PI * 2) / M(3.3);
          applyGait(k, k.runAmt, 0);
        }
        if (c.pickedUp && !c.deposited && !c.awaitingBall && c.scoop !== "carry" && c.scoop !== "setdown") {
          // Fallback only (loose-ball mesh shared with a teammate): dribbled back at her feet.
          const fx = Math.sin(k.root.rotation.y);
          const fz = Math.cos(k.root.rotation.y);
          cb.position.set(k.curX + fx * M(0.42), BALL_R, k.curZ + fz * M(0.42));
          cb.rotation.x += dt * 8;
        }
        if (u >= 1) {
          c.seg++;
          c.segT = 0;
          c.segStart = { x: k.curX, z: k.curZ };
          if (c.seg === c.ballSeg && !c.pickedUp) {
            this.debug.carries.chaseDribbles++;
          }
          if (c.seg === c.depositIdx && !c.deposited && c.scoop !== "carry") {
            // fallback dribble: puts the retrieved ball onto her own team's pile beside the goal she defends
            c.deposited = true;
            c.pickedUp = false;
            this.tossOntoPile(c.side, cb.position.clone());
            cb.visible = false;
          }
          if (c.seg >= c.path.length) c.arrivedHome = true;
        }
      } else {
        if (c.pickedUp && !c.deposited && c.scoop !== "carry") cb.position.set(k.curX, BALL_R, k.curZ + M(0.42));
        // Back on her own side, waiting for the opposing attacks to finish: stand relaxed.
        k.runAmt = damp(k.runAmt, 0, 8, dt);
        if (k.runAmt < 0.05) resetPose(k);
        else applyGait(k, k.runAmt, 0);
      }

      this.updateChaseScoop(c, k, dt);

      // Re-enter only once the required opposing attacks have happened and the ball is back on her pile.
      // Once she has brought the ball back to her pile she rejoins play straight away
      // (she no longer stands off on the side waiting for the opposing attacks to finish).
      if (c.arrivedHome && c.deposited) {
        c.active = false;
        k.outOfPlay = false;
        if (Math.abs(k.curX) > GOAL_LINE - 0.3) this.reentryOutside.add(k);
        // hand back to off-ball steering with her current velocity and facing (no snap);
        // the gait / pose blends decay smoothly in updateLocomotion / poseKeeper.
        // carry on with whatever velocity she had on the last chase frame (rest if she was waiting)
        const cv = this.chaseVel.get(k) ?? { x: 0, z: 0 };
        k.anim.vx = cv.x;
        k.anim.vz = cv.z;
        k.anim.prevX = k.curX;
        k.anim.prevZ = k.curZ;
        cb.visible = false;
        this.updateDeficitHud();
        this.emitHud();
      }
      k.root.position.set(k.curX, 0, k.curZ);
      if (c.active) {
        const pvx = k.anim.prevX === k.anim.prevX ? (k.curX - k.anim.prevX) / Math.max(1e-4, this.lastDt) : 0;
        const pvz = k.anim.prevZ === k.anim.prevZ ? (k.curZ - k.anim.prevZ) / Math.max(1e-4, this.lastDt) : 0;
        this.chaseVel.set(k, Math.hypot(pvx, pvz) < M(8) ? { x: pvx, z: pvz } : { x: 0, z: 0 });
        k.anim.prevX = k.curX;
        k.anim.prevZ = k.curZ;
      }
    }
    this.chases = this.chases.filter((c) => c.active);
  }

  // =========================================================================
  // GKH-144: ball piles, substitutes behind the goals, full-half movement,
  // kick / throw releases, multi-keeper dives, goal drops and retrievals.
  // =========================================================================

  private pileSpot(side: Side): { x: number; z: number } {
    // GKH-213 (Billy, t712u): each team's stack of extra balls sits behind its own goal,
    // outside the endline and just behind the back of the net, slightly off-centre.
    // Fetch / chase targets derive from this spot.
    return side === "A" ? { x: -PILE_BACK_X, z: PILE_BACK_Z } : { x: PILE_BACK_X, z: -PILE_BACK_Z };
  }

  /** Where a keeper stands to take a ball from / put a ball onto her pile: on the post side
   *  of the stack, outside the goal's side netting line extended, behind the back of the net. */
  private pileStand(side: Side): { x: number; z: number } {
    const p = this.pileSpot(side);
    const o = -this.dirOf(side); // outward axis of own goal
    return { x: p.x + o * 0.05, z: p.z + Math.sign(p.z) * 0.62 };
  }

  /** True while `k` is the fresh-ball fetcher (allowed behind her own goal line). */
  private isFetcher(k: KeeperMesh): boolean {
    return !!this.fetch && this.list(this.fetch.side)[this.fetch.idx] === k;
  }

  private buildPiles(): void {
    this.piles = {} as Record<Side, Pile>;
    for (const side of ["A", "B"] as const) {
      const sp = this.pileSpot(side);
      const balls: THREE.Mesh[] = [];
      for (let i = 0; i < PILE_SLOTS.length; i++) {
        const b = createSoccerBall(BALL_R, "gkWarsPileBall");
        const o = PILE_SLOTS[i];
        b.position.set(sp.x + o[0], o[1], sp.z + o[2]);
        b.rotation.set(i * 1.3, i * 2.1, i * 0.7);
        b.visible = i < PILE_START;
        this.pitchGroup.add(b);
        balls.push(b);
      }
      this.piles[side] = { side, x: sp.x, z: sp.z, balls, count: PILE_START, replenishT: 0 };
    }
  }

  private clearPiles(): void {
    if (!this.piles) return;
    for (const side of ["A", "B"] as const) for (const b of this.piles[side].balls) this.pitchGroup.remove(b);
    for (const a of this.pileAnims) this.pitchGroup.remove(a.mesh);
    this.pileAnims = [];
    this.piles = null;
  }

  private syncPile(p: Pile): void {
    p.balls.forEach((b, i) => (b.visible = i < p.count));
  }

  private pileTop(p: Pile, index: number): THREE.Vector3 {
    const i = Math.max(0, Math.min(PILE_SLOTS.length - 1, index));
    const o = PILE_SLOTS[i];
    return new THREE.Vector3(p.x + o[0], o[1], p.z + o[2]);
  }

  /** A ball arcs from `from` onto the top of the pile (returned shank). */
  private tossOntoPile(side: Side, from: THREE.Vector3): void {
    if (!this.piles) return;
    const p = this.piles[side];
    const m = createSoccerBall(BALL_R, "gkWarsPileToss");
    m.position.copy(from);
    this.pitchGroup.add(m);
    p.count = Math.min(PILE_SLOTS.length, p.count + 1);
    this.pileAnims.push({ mesh: m, from: from.clone(), to: this.pileTop(p, p.count - 1), t: 0, dur: 0.55, hide: true });
    this.debug.piles.push({ t: this.simT, side, count: p.count, why: "deposit" });
    const pile = p;
    this.after(0.55, () => this.syncPile(pile));
  }

  private updatePiles(dt: number): void {
    if (!this.piles) return;
    for (const side of ["A", "B"] as const) {
      const p = this.piles[side];
      if (p.count <= 0) {
        p.replenishT += dt;
        if (p.replenishT > 1.2) {
          p.count = 4;
          p.replenishT = 0;
          this.syncPile(p);
          this.debug.piles.push({ t: this.simT, side, count: p.count, why: "replenish" });
        }
      } else p.replenishT = 0;
    }
    for (const a of this.pileAnims) {
      a.t += dt;
      const u = Math.min(1, a.t / a.dur);
      a.mesh.position.lerpVectors(a.from, a.to, u);
      a.mesh.position.y += Math.sin(u * Math.PI) * M(0.5);
      if (u >= 1) a.mesh.visible = false;
    }
    this.pileAnims = this.pileAnims.filter((a) => {
      if (a.t >= a.dur) {
        this.pitchGroup.remove(a.mesh);
        return false;
      }
      return true;
    });
  }

  // ---------------------------------------------------------------- duties
  private duty(k: KeeperMesh, tx: number, tz: number, pace: number, shuffle = false): void {
    this.duties.set(k, { tx, tz, pace, shuffle, frozen: false });
  }

  private laneZ(side: Side, idx: number): number {
    return (this.lanes[side][idx] - 1) * 3.3;
  }

  /** Keepers controlled by a scripted routine. */
  private isBusy(k: KeeperMesh): boolean {
    const a = k.anim;
    if (a.dive || a.support) return true;
    if (a.release || a.pickup) return true;
    if (this.fetch && this.list(this.fetch.side)[this.fetch.idx] === k) return true;
    if (this.reboundCollect && this.list(this.reboundCollect.side)[this.reboundCollect.idx] === k) return true;
    if (this.retrieve && this.list(this.retrieve.side)[this.retrieve.idx] === k) return true;
    if (this.dist && this.list(this.dist.side)[this.dist.idx] === k) return true;
    return false;
  }

  private fetch: Fetch | null = null;
  private retrieve: Retrieve | null = null;
  private dist: Dist | null = null;

  private planDuties(t: number): void {
    this.duties.clear();
    const act = this.currentAction;
    const ph = this.phase;
    const wob = (k: KeeperMesh, f: number, amp: number) => Math.sin(t * f + k.homeX * 1.7 + k.homeZ) * amp;
    for (const side of ["A", "B"] as const) {
      const dir = this.dirOf(side);
      const list = this.list(side);
      const own = -dir;
      const attacking = !!act && act.side === side && (ph === "PREP" || ph === "PASS");
      const defending = !!act && act.side !== side && (ph === "PREP" || ph === "PASS");
      list.forEach((k, idx) => {
        if (k.outOfPlay || this.isBusy(k)) return;
        const lane = this.laneZ(side, idx);
        if (attacking && act) {
          const ch = act.channel ?? 0;
          if (idx === act.actorIdx && ph === "PREP") {
            // No-carry rule: the shooter is moved only by her own scripted dribble (ball at
            // her feet); with the ball in her hands she stays planted where she received it.
            this.duty(k, k.curX, k.curZ, 2.0);
          } else if (idx === act.actorIdx) {
            this.duty(k, k.curX, k.curZ, 2.0);
          } else {
            const others = [0, 1, 2].filter((j) => j !== idx && j !== act.actorIdx && !list[j].outOfPlay);
            const isCover = others.length === 0 ? idx !== act.actorIdx && this.lanes[side][idx] === 0 || others.every((j) => idx < j) : idx < others[0];
            if (isCover) this.duty(k, own * 9.8 + wob(k, 0.7, 0.5), wob(k, 1.1, 2.4), 5.2);
            else {
              const flank = ch > 0.5 ? -4.0 : ch < -0.5 ? 4.0 : (lane || 3.8);
              this.duty(k, -dir * (4.6 + wob(k, 0.6, 1.2)), flank + wob(k, 1.3, 0.7), 4.8);
            }
          }
        } else if (defending && act) {
          const shooter = this.list(act.side)[act.actorIdx];
          const track = THREE.MathUtils.clamp(shooter.curZ * 0.45, -3.2, 3.2);
          const stepUp = 1.0 + 0.9 * Math.sin(t * 1.3 + idx * 1.7);
          const depth = idx === 0 ? 11.2 - stepUp * 0.4 : idx === 1 ? 9.3 - stepUp : 7.4 - stepUp * 1.3;
          const spread = (this.lanes[side][idx] - 1) * 2.6;
          const sweep = Math.sin(t * (0.9 + idx * 0.2) + idx * 2.1 + this.seq) * 1.4;
          this.duty(k, own * depth, THREE.MathUtils.clamp(spread + track * 0.6 + sweep, -6.2, 6.2), 4.4, true);
          // Get set for the shot: the defender nearest the planned shot line moves into it at a
          // realistic running pace while the shooter prepares, so the save itself only needs a
          // short, believable dive / collapse rather than a 6-8 yard zip across the goal.
          if ((ph === "PREP" || ph === "PASS") && (act.outcome === "SAVE" || act.outcome === "GOAL")) {
            const tz = THREE.MathUtils.clamp(act.targetZ, -GOAL_HALF_W + 0.3, GOAL_HALF_W - 0.3);
            let best = -1;
            let bd = Infinity;
            list.forEach((kk, jj) => {
              if (kk.outOfPlay) return;
              const dz = Math.abs(kk.curZ - tz);
              if (dz < bd) {
                bd = dz;
                best = jj;
              }
            });
            if (best === idx) this.duty(k, own * (GOAL_LINE - 1.35), tz, 5.6, true);
          }
        } else {
          const roamX = own * (4.2 + idx * 2.5) + wob(k, 0.5 + idx * 0.12, 1.7);
          const roamZ = lane * 1.15 + Math.sin(t * (0.75 + idx * 0.2) + idx * 1.9 + this.seq * 0.7) * 2.4;
          this.duty(k, roamX, roamZ, 4.2);
        }
      });
    }
    if (this.looseBall && (ph === "POST" || ph === "PASS" || ph === "IDLE")) {
      const lb = this.looseBall;
      const side: Side = lb.x < 0 ? "A" : "B";
      let best: KeeperMesh | null = null;
      let bd = Infinity;
      for (const k of this.list(side)) {
        if (k.outOfPlay || this.isBusy(k)) continue;
        const dd = Math.hypot(k.curX - lb.x, k.curZ - lb.z);
        if (dd < bd) {
          bd = dd;
          best = k;
        }
      }
      if (best && bd > 0.9) this.duty(best, this.clampHalf(side, lb.x), lb.z, 6.2);
    }
  }

  private moveKeepers(dt: number, t: number): void {
    this.planDuties(t);
    const steered = new Set<KeeperMesh>();
    for (const side of ["A", "B"] as const) {
      for (const k of this.list(side)) {
        if (this.steppedFrame.get(k) === this.frameNo) {
          // already moved by a scripted step this frame (e.g. the fetch ended this frame)
          steered.add(k);
          continue;
        }
        if (k.outOfPlay || this.isBusy(k)) continue;
        if (k === this.handsHolderNow()) continue; // no-carry rule: planted while holding the ball
        const d = this.duties.get(k);
        if (!d) continue;
        const bh = this.ballHolder;
        if (bh && bh.mode === "HANDS" && this.list(bh.side)[bh.idx] === k) continue; // no moving with the ball in hand
        steered.add(k);
        this.steerToward(k, d.tx, d.tz, M(d.pace), dt);
      }
    }
    // Keepers moved by scripted routines: remember their real velocity so that when the
    // routine hands them back to off-ball steering they carry on without a speed jump.
    for (const side of ["A", "B"] as const) {
      for (const k of this.list(side)) {
        const a = k.anim;
        if (steered.has(k) || dt <= 0) continue;
        if (!Number.isNaN(a.prevX)) {
          const mvx = (k.curX - a.prevX) / dt;
          const mvz = (k.curZ - a.prevZ) / dt;
          if (Math.hypot(mvx, mvz) < M(9)) {
            a.vx = mvx;
            a.vz = mvz;
          }
        }
      }
    }
    this.separateAndClamp(dt);
  }

  /**
   * Smooth off-ball steering: critically-damped velocity tracking toward a desired
   * velocity that points at the duty target and eases down on arrival, with bounded
   * acceleration / braking and a bounded turn rate of the velocity direction, so an
   * off-ball keeper never snaps speed or heading when her duty target changes.
   */
  private steerToward(k: KeeperMesh, tx: number, tz: number, pace: number, dt: number): void {
    const a = k.anim;
    if (dt <= 0) return;
    const dx = tx - k.curX;
    const dz = tz - k.curZ;
    const dist = Math.hypot(dx, dz);
    // Arrival: full pace far away, easing smoothly to a stop at the target.
    const arrive = smooth((dist - 0.05) / 1.5);
    const want = pace * arrive;
    let dvx = 0;
    let dvz = 0;
    if (dist > 1e-5) {
      dvx = (dx / dist) * want;
      dvz = (dz / dist) * want;
    }
    // Critically damped approach of the velocity to the desired velocity (omega ~ 7 / s).
    const omega = 7;
    let ax = (dvx - a.vx) * (1 - Math.exp(-omega * dt)) / dt;
    let az = (dvz - a.vz) * (1 - Math.exp(-omega * dt)) / dt;
    const speeding = Math.hypot(dvx, dvz) > Math.hypot(a.vx, a.vz);
    const aMax = M(speeding ? 7.5 : 9.5); // gentle acceleration, slightly firmer braking
    const am = Math.hypot(ax, az);
    if (am > aMax) {
      ax *= aMax / am;
      az *= aMax / am;
    }
    let nvx = a.vx + ax * dt;
    let nvz = a.vz + az * dt;
    // Bounded turn rate of the velocity heading (no instant direction reversals).
    const sp0 = Math.hypot(a.vx, a.vz);
    const sp1 = Math.hypot(nvx, nvz);
    if (sp0 > M(0.35) && sp1 > M(0.05)) {
      const h0 = Math.atan2(a.vx, a.vz);
      const h1 = Math.atan2(nvx, nvz);
      let dh = h1 - h0;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      const maxTurn = 5.5 * dt;
      if (Math.abs(dh) > maxTurn) {
        const h = h0 + Math.sign(dh) * maxTurn;
        nvx = Math.sin(h) * sp1;
        nvz = Math.cos(h) * sp1;
      }
    }
    a.vx = nvx;
    a.vz = nvz;
    if (dist < 0.05 && Math.hypot(a.vx, a.vz) < M(0.08)) {
      a.vx = 0;
      a.vz = 0;
    }
    k.curX += a.vx * dt;
    k.curZ += a.vz * dt;
  }

  /** Soft separation offsets (kept apart from the steering position so pushes ease in/out). */
  private sepOff = new Map<KeeperMesh, { x: number; z: number }>();
  private sepVel = new Map<KeeperMesh, { x: number; z: number }>();
  private reentryOutside = new Set<KeeperMesh>();
  private chaseVel = new Map<KeeperMesh, { x: number; z: number }>();
  private lastDt = 1 / 60;
  private steppedFrame = new Map<KeeperMesh, number>();
  private frameNo = 0;
  private sepShown = new Map<KeeperMesh, { x: number; z: number }>();

  private separateAndClamp(dt = 1 / 60): void {
    const all: { k: KeeperMesh; side: Side }[] = [];
    for (const side of ["A", "B"] as const) for (const k of this.list(side)) if (!k.outOfPlay) all.push({ k, side });
    // Base position = displayed position minus last frame's soft offset, plus whatever the
    // simulation moved her this frame.
    const base = new Map<KeeperMesh, { x: number; z: number }>();
    for (const { k } of all) {
      const off = this.sepOff.get(k) ?? { x: 0, z: 0 };
      // If something external (e.g. the no-carry anchor) moved her since we last wrote her
      // displayed position, drop the stored offset so it is never re-applied as drift.
      const last = this.sepShown.get(k);
      if (last && (Math.abs(last.x - k.curX) > 1e-9 || Math.abs(last.z - k.curZ) > 1e-9)) {
        off.x = 0;
        off.z = 0;
      }
      base.set(k, { x: k.curX - off.x, z: k.curZ - off.z });
    }
    // Desired separation offset from overlaps of the displayed positions.
    const want = new Map<KeeperMesh, { x: number; z: number }>();
    for (const { k } of all) want.set(k, { x: 0, z: 0 });
    const planted = this.handsHolderNow();
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i].k;
        const b = all[j].k;
        const dx = b.curX - a.curX;
        const dz = b.curZ - a.curZ;
        const d = Math.hypot(dx, dz);
        if (d < 0.62 && d > 1e-4) {
          const aFixed = a === planted;
          const bFixed = b === planted;
          const push = (0.62 - d) / (aFixed || bFixed ? 1 : 2);
          if (!aFixed) {
            const w = want.get(a)!;
            w.x -= (dx / d) * push;
            w.z -= (dz / d) * push;
          }
          if (!bFixed) {
            const w = want.get(b)!;
            w.x += (dx / d) * push;
            w.z += (dz / d) * push;
          }
        }
      }
    }
    for (const { k } of all) {
      const off = this.sepOff.get(k) ?? { x: 0, z: 0 };
      const vel = this.sepVel.get(k) ?? { x: 0, z: 0 };
      const w = want.get(k)!;
      // target offset = current offset + needed push, limited in size
      let tx = off.x + w.x;
      let tz = off.z + w.z;
      const tl = Math.hypot(tx, tz);
      if (tl > 0.45) {
        tx *= 0.45 / tl;
        tz *= 0.45 / tl;
      }
      if (k.anim.dive || k === planted) {
        // a keeper holding the ball in her hands stays exactly planted (no-carry rule)
        tx = 0;
        tz = 0;
        if (k === planted) {
          off.x = 0;
          off.z = 0;
          vel.x = 0;
          vel.z = 0;
        }
      }
      // critically damped spring toward the target offset (smooth push in and release)
      // critically damped, with bounded offset acceleration and speed so a push never jerks
      const omega = 6;
      let ax = omega * omega * (tx - off.x) - 2 * omega * vel.x;
      let az = omega * omega * (tz - off.z) - 2 * omega * vel.z;
      const aMax = M(7);
      const am = Math.hypot(ax, az);
      if (am > aMax) {
        ax *= aMax / am;
        az *= aMax / am;
      }
      vel.x += ax * dt;
      vel.z += az * dt;
      const vMax = M(1.6);
      const vm = Math.hypot(vel.x, vel.z);
      if (vm > vMax) {
        vel.x *= vMax / vm;
        vel.z *= vMax / vm;
      }
      off.x += vel.x * dt;
      off.z += vel.z * dt;
      if (Math.hypot(off.x, off.z) < 1e-4 && Math.hypot(tx, tz) < 1e-4) {
        off.x = 0;
        off.z = 0;
        vel.x = 0;
        vel.z = 0;
      }
      this.sepOff.set(k, off);
      this.sepVel.set(k, vel);
      const bpos = base.get(k)!;
      k.curX = bpos.x + off.x;
      k.curZ = bpos.z + off.z;
    }
    for (const { k, side } of all) {
      const diving = !!k.anim.dive;
      if (!diving) k.curX = this.clampHalf(side, k.curX);
      // A keeper fetching a fresh ball from her team's pile on the grass apron outside the
      // touchline may step over the sideline to reach it (otherwise she stops at |z| 7.6 and
      // never gets to the pile, stalling the match).
      const fetching = !!this.fetch && this.list(this.fetch.side)[this.fetch.idx] === k;
      const bgRetrieve = !!this.retrieve && !!this.retrieve.background && this.list(this.retrieve.side)[this.retrieve.idx] === k;
      if (!fetching && !bgRetrieve) {
        const over = Math.abs(k.curZ) - 7.6;
        // back inside already, or easing back in from the apron at a jog (never snapped back)
        if (over <= 0) k.curZ = THREE.MathUtils.clamp(k.curZ, -7.6, 7.6);
        else k.curZ -= Math.sign(k.curZ) * Math.min(over, M(JOG_MPS) * dt);
      }
      if (!diving && Math.abs(k.curX) > GOAL_LINE - 0.3 && !(this.retrieve && this.list(this.retrieve.side)[this.retrieve.idx] === k) && !this.isFetcher(k)) {
        if (k.anim.dive && Math.abs(k.curX) > GOAL_LINE - 0.3) this.reentryOutside.add(k);
        if (this.reentryOutside.has(k)) {
          // returning from a sideline chase behind the goal line: let her jog back in
          if (Math.abs(k.curX) <= GOAL_LINE - 0.3 + 1e-6) this.reentryOutside.delete(k);
        } else {
          k.curX = Math.sign(k.curX) * (GOAL_LINE - 0.3);
        }
      } else if (this.reentryOutside.has(k) && Math.abs(k.curX) <= GOAL_LINE - 0.3) {
        this.reentryOutside.delete(k);
      }
    }
    // keep offsets consistent with any clamp correction
    for (const { k } of all) {
      const off = this.sepOff.get(k)!;
      const bpos = base.get(k)!;
      off.x = k.curX - bpos.x;
      off.z = k.curZ - bpos.z;
    }
    for (const { k } of all) this.sepShown.set(k, { x: k.curX, z: k.curZ });
  }


  private updateLocomotion(k: KeeperMesh, side: Side, dt: number, t: number): void {
    const a = k.anim;
    if (Number.isNaN(a.prevX)) {
      a.prevX = k.curX;
      a.prevZ = k.curZ;
    }
    const dx = k.curX - a.prevX;
    const dz = k.curZ - a.prevZ;
    a.prevX = k.curX;
    a.prevZ = k.curZ;
    const moved = Math.hypot(dx, dz);
    if (moved < 1.5) {
      a.travel += moved;
      a.minX = Math.min(a.minX, k.curX);
      a.maxX = Math.max(a.maxX, k.curX);
      a.minZ = Math.min(a.minZ, k.curZ);
      a.maxZ = Math.max(a.maxZ, k.curZ);
    }
    a.speed = dt > 0 ? moved / dt : 0;
    const busy = this.isBusy(k);
    const d = this.duties.get(k);
    const b = this.ball.position;
    const act = this.currentAction;
    // Facing hysteresis: start facing the way she runs once clearly moving, go back to
    // watching the ball only once nearly stopped, so facing never flickers at the threshold.
    if (a.faceMode === "look" && a.speed > M(0.75)) a.faceMode = "move";
    else if (a.faceMode === "move" && a.speed < M(0.3)) a.faceMode = "look";
    const moving = a.faceMode === "move" && !busy;
    let wantYaw = k.root.rotation.y;
    const faceBall = () => yaw2(b.x - k.curX, b.z - k.curZ);
    const travelYaw = () => (Math.hypot(dx, dz) > 1e-6 ? yaw2(dx, dz) : k.root.rotation.y);
    const faceTarget = this.faceTargets.get(k);
    if (faceTarget !== undefined && !a.release) this.faceTargets.delete(k);
    if (a.dive || a.pickup) {
      // scripted facing
      this.faceTargets.delete(k);
    } else if (faceTarget !== undefined) {
      wantYaw = faceTarget;
    } else if (a.release) {
      // scripted facing
    } else if (this.fetch && this.list(this.fetch.side)[this.fetch.idx] === k) {
      if (moving) wantYaw = travelYaw();
    } else if (d?.shuffle) {
      wantYaw = faceBall();
    } else if (moving) {
      wantYaw = travelYaw();
    } else if (act && act.side !== side) {
      wantYaw = faceBall();
    } else if (this.ballHolder && this.list(this.ballHolder.side)[this.ballHolder.idx] !== k && Math.hypot(b.x - k.curX, b.z - k.curZ) > 0.5) {
      wantYaw = faceBall();
    } else {
      wantYaw = side === "A" ? Math.PI / 2 : -Math.PI / 2;
    }
    if (!(a.dive || a.pickup || (a.release && faceTarget === undefined))) {
      // Critically damped shortest-angle turn with bounded turn rate and turn acceleration.
      let dyaw = wantYaw - k.root.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      const w = 6.5;
      let targetRate = dyaw * w;
      const maxRate = 4.2;
      targetRate = THREE.MathUtils.clamp(targetRate, -maxRate, maxRate);
      const maxAcc = 26 * dt;
      a.yawVel += THREE.MathUtils.clamp(targetRate - a.yawVel, -maxAcc, maxAcc);
      let step = a.yawVel * dt;
      if (Math.abs(step) > Math.abs(dyaw) && Math.sign(step) === Math.sign(dyaw) && Math.abs(a.yawVel) < 1.0) {
        step = dyaw;
        a.yawVel = 0;
      }
      k.root.rotation.y += step;
    } else {
      a.yawVel = 0;
    }

    const fx = Math.sin(k.root.rotation.y);
    const fz = Math.cos(k.root.rotation.y);
    const fwd = moved > 1e-6 ? (dx * fx + dz * fz) / moved : 1;
    const lateral = moving && (Math.abs(fwd) < 0.55 || (!!d?.shuffle && Math.abs(fwd) < 0.8));
    a.shuffle = damp(a.shuffle, lateral ? Math.min(1, a.speed / M(2.0)) : 0, 6, dt);
    if (a.shuffle > 0.01) a.shufflePh += dt * 9.5 * Math.min(1, 0.35 + a.speed / M(2.0));
    // Continuous idle -> jog -> sprint blend driven by smoothed speed (no hard cuts).
    const loco = busy ? 0 : smooth((a.speed - M(0.2)) / M(0.9));
    const sprint = lateral ? 0 : loco * THREE.MathUtils.clamp((a.speed - M(1.2)) / M(3.4), 0, 1);
    const jog = lateral ? 0 : loco * Math.min(1, a.speed / M(2.2)) * (1 - sprint);
    const stride = M(THREE.MathUtils.lerp(2.6, 3.3, THREE.MathUtils.clamp((a.speed - M(2.0)) / M(3.0), 0, 1)));
    if (!lateral && moved > 1e-6 && moved < 1.5) k.gait += (moved * Math.PI * 2) / stride;
    k.runAmt = damp(k.runAmt, sprint, 7, dt);
    k.jogAmt = damp(k.jogAmt, jog, 7, dt);
    // split-step just before the shot is struck
    const defendingSet =
      !!act && act.side !== side && this.phase === "PREP" && !!this.list(act.side)[act.actorIdx].anim.release &&
      this.list(act.side)[act.actorIdx].anim.release!.t > this.list(act.side)[act.actorIdx].anim.release!.contact - 0.32;
    a.setPos = damp(a.setPos, defendingSet && !moving ? 1 : 0, 8, dt);
    const holder = this.ballHolder && this.list(this.ballHolder.side)[this.ballHolder.idx] === k ? 1 : 0;
    a.holdHands = damp(a.holdHands, holder && this.ballHolder!.mode === "HANDS" ? 1 : 0, 8, dt);
    void t;
  }

  /** Hold a distribution until the passer is back on the pitch and on her feet. */
  private waitForPasser(side: Side, idx: number, begin: () => void, waited: number): void {
    const passer = this.list(side)[idx];
    if ((!passer.anim.dive && !passer.outOfPlay) || waited > 30) {
      begin();
      return;
    }
    this.after(0.15, () => this.waitForPasser(side, idx, begin, waited + 0.15));
  }

  /** After posing: the carried loose ball sits exactly between the chaser's gloves this frame. */
  private snapChaseCarryBall(): void {
    for (const c of this.chases) {
      const cb = c.mesh;
      if (!c.active || !cb.visible) continue;
      const k = this.list(c.side)[c.idx];
      if (c.scoop === "carry") cb.position.copy(this.gloveMidpoint(k));
      else if (c.scoop === "pickup" && c.pickedUp) {
        const p = k.anim.pickup;
        const hp = this.gloveMidpoint(k);
        const u = p ? smooth((p.t / p.dur - 0.5) / 0.42) : 1;
        cb.position.lerpVectors(c.ballPos, hp, u);
        cb.position.y = Math.max(BALL_R, cb.position.y);
      } else if (c.scoop === "setdown" && !c.released) {
        const u = Math.min(1, (c.scoopT + 0) / CHASE_SETDOWN_DUR);
        const e = smooth(u / 0.5);
        const hp = this.gloveMidpoint(k);
        const to = c.setTo ?? hp;
        cb.position.lerpVectors(hp, to, e);
      }
    }
  }

  // ---------------------------------------------------------------- poses
  private poseKeeper(k: KeeperMesh, side: Side, dt: number, t: number): void {
    const a = k.anim;
    neutralPose(k);
    if (k.outOfPlay && !a.pickup && !a.release && !a.dive) {
      const ch = this.chases.find((c) => c.active && c.side === side && this.list(side)[c.idx] === k);
      if (ch && ch.scoop === "setdown") {
        applyChaseSetDown(k, ch.scoopT / CHASE_SETDOWN_DUR);
      } else if (ch && ch.scoop === "carry") {
        if (k.jogAmt > 0.05) applyGait(k, 0, k.jogAmt);
        else applyIdle(k, t);
        applyChaseCarryArms(k, Math.max(k.jogAmt, 0.0));
      } else if (k.runAmt > 0.05) applyGait(k, k.runAmt, 0);
      else applyIdle(k, t);
      k.root.position.set(k.curX, 0, k.curZ);
      this.clampToGround(k);
      return;
    }
    if (a.dive) {
      const d = a.dive;
      d.t += dt;
      // Set step: while the shot is on its way and she has not launched yet, a saver who is
      // further from the ball than a realistic dive runs / shuffles toward it on her feet at a
      // sprint pace, so the dive itself stays short and she never has to zip across.
      if (d.saver && d.aimX !== undefined && d.aimZ !== undefined && d.t < 0 && this.handsHolderNow() !== k) {
        const reach = M(d.kind === "STRETCH_DIVE" ? 3.0 : 2.8);
        const ax = d.aimX - k.curX;
        const az = d.aimZ - k.curZ;
        const ad = Math.hypot(ax, az);
        if (ad > reach) {
          const sx = d.aimX - (ax / ad) * reach;
          const sz = d.aimZ - (az / ad) * reach;
          this.stepToward(k, sx, sz, SPRINT_MPS, dt);
          d.setStepped = true;
          k.runAmt = Math.min(1, k.runAmt + dt * 6);
        }
      }
      if (d.saver && d.setStepped && d.t >= 0 && d.aimX !== undefined && d.aimZ !== undefined && d.launched === false) {
        // Launch from wherever the set step brought her; re-cap the dive from there.
        d.setStepped = false;
        d.startX = k.curX;
        d.startZ = k.curZ;
        let ex = d.aimX;
        let ez = d.aimZ;
        const maxReach = M(d.kind === "STRETCH_DIVE" ? 3.4 : 3.2);
        const dx = ex - d.startX;
        const dz = ez - d.startZ;
        const dd = Math.hypot(dx, dz);
        if (dd > maxReach) {
          ex = d.startX + (dx / dd) * maxReach;
          ez = d.startZ + (dz / dd) * maxReach;
        }
        d.endX = ex;
        d.endZ = ez;
      }
      applyDive(k, d);
      // travel (a saver who has caught the ball stays where she landed: no-carry rule)
      const moveStart = d.kind === "KNEE_DROP_SCOOP" ? 0 : 0.07;
      if (d.t >= moveStart && this.handsHolderNow() !== k) {
        const denom = Math.max(0.05, d.flight - moveStart);
        const u = Math.min(1, (d.t - moveStart) / denom);
        const e = 1 - (1 - u) * (1 - u);
        k.curX = THREE.MathUtils.lerp(d.startX, d.endX, e);
        k.curZ = THREE.MathUtils.lerp(d.startZ, d.endZ, e);
      }
      if (d.t >= d.flight + d.hold + d.getup) {
        a.dive = null;
        k.divePhase = 0;
        a.prevX = k.curX;
        a.prevZ = k.curZ;
      }
    } else if (a.pickup) {
      const p = a.pickup;
      p.t += dt;
      applyPickup(k, p);
      if (!p.grabbed && p.t >= p.dur * 0.5) {
        p.grabbed = true;
        p.onGrab?.();
      }
      if (p.t >= p.dur) a.pickup = null;
    } else if (a.release) {
      const r = a.release;
      r.t += dt * (this.currentAction && this.currentAction.side !== undefined && this.phase === "PREP" && this.list(this.currentAction.side)[this.currentAction.actorIdx] === k && this.opponentsShort(this.currentAction.side) ? 1.75 : 1);
      applyRelease(k, r);
      // run-up strides early in a kick
      if (!isThrowStyle(r.style) && r.t < r.dropAt - 0.05 && a.speed > M(0.6)) {
        applyGait(k, 0, 0.8);
      }
      if (!r.released && r.t >= r.contact) {
        // settle the figure on the turf first so the release point matches the final boot / glove position
        k.root.position.x = k.curX;
        k.root.position.z = k.curZ;
        this.clampToGround(k);
        r.released = true;
        const launch = r.launch;
        r.launch = null;
        launch?.();
      }
      if (r.t >= r.dur) a.release = null;
    } else if (a.support) {
      const sp = a.support;
      sp.t += dt;
      applySupportReact(k, sp);
      if (sp.t >= 0 && this.handsHolderNow() !== k) {
        if (!sp.started) {
          // Separation may have nudged her during the reaction delay: start the run from where
          // she actually is, so there is no snap back to the planned start point.
          sp.started = true;
          sp.startX = k.curX;
          sp.startZ = k.curZ;
          const maxSup = M(3.0);
          const ex = sp.endX - sp.startX;
          const ez = sp.endZ - sp.startZ;
          const ed = Math.hypot(ex, ez);
          if (ed > maxSup) {
            sp.endX = sp.startX + (ex / ed) * maxSup;
            sp.endZ = sp.startZ + (ez / ed) * maxSup;
          }
        }
        const u = Math.min(1, sp.t / Math.max(0.1, sp.dur * 0.72));
        const e = 1 - (1 - u) * (1 - u);
        k.curX = THREE.MathUtils.lerp(sp.startX, sp.endX, e);
        k.curZ = THREE.MathUtils.lerp(sp.startZ, sp.endZ, e);
      }
      if (sp.t >= sp.dur) {
        a.support = null;
        a.prevX = k.curX;
        a.prevZ = k.curZ;
      }
    } else if (a.react) {
      a.react.t += dt;
      applyReact(k, a.react);
      if (a.react.t >= a.react.dur) a.react = null;
    } else {
      applyIdle(k, t);
      if (k.runAmt > 0.02 || k.jogAmt > 0.02) applyGait(k, k.runAmt, k.jogAmt);
      if (a.shuffle > 0.02) applyShuffle(k, a.shuffle);
      if (a.setPos > 0.02 && a.shuffle < 0.5) applySetPosition(k, a.setPos, t);
    }
    k.root.position.x = k.curX;
    k.root.position.z = k.curZ;
    this.clampToGround(k);
    void side;
  }

  private groundBox = new THREE.Box3();
  /** Lift the figure just enough that no limb sinks through the turf. */
  private clampToGround(k: KeeperMesh): void {
    k.root.updateMatrixWorld(true);
    this.groundBox.setFromObject(k.body);
    const minY = this.groundBox.min.y / PS; // world -> pitch local
    if (minY < 0) k.root.position.y += -minY + 0.002;
  }

  // ---------------------------------------------------------------- releases
  private pickStyle(kind: "HOLD_THROW" | "DRIBBLE_KICK"): ReleaseStyle {
    if (kind === "HOLD_THROW") return Math.random() < 0.55 ? "OVERHEAD_THROW" : "SIDEARM_THROW";
    const r = Math.random();
    return r < 0.3 ? "DROP_KICK" : r < 0.74 ? "SIDE_VOLLEY" : "LOW_VOLLEY";
  }

  private startRelease(k: KeeperMesh, style: ReleaseStyle, launch: () => void): void {
    const tm = RELEASE_TIMING[style];
    k.anim.release = { style, t: 0, contact: tm.contact, dur: tm.dur, released: false, launch, dropAt: tm.dropAt };
    k.anim.support = null;
    k.anim.react = null;
  }

  private fwd(k: KeeperMesh): { fx: number; fz: number; rx: number; rz: number } {
    const y = k.root.rotation.y;
    return { fx: Math.sin(y), fz: Math.cos(y), rx: Math.cos(y), rz: -Math.sin(y) };
  }

  /** Ball position while a keeper winds up a kick / throw (before release). */
  private releaseBallPos(k: KeeperMesh, r: { style: ReleaseStyle; t: number; contact: number; dropAt: number }): THREE.Vector3 {
    const f = this.fwd(k);
    const t = Math.min(r.t, r.contact);
    const c = r.contact;
    const P = (forward: number, y: number, right: number) =>
      new THREE.Vector3(k.curX + f.fx * forward + f.rx * right, y, k.curZ + f.fz * forward + f.rz * right);
    if (this.shotFromFeet && !isThrowStyle(r.style)) {
      // Shot off the turf: the ball stays on the ground at the feet through the wind-up.
      return P(M(0.45), BALL_R, 0);
    }
    if (isGroundStyle(r.style) && r.style !== "GROUND_ROLL") {
      return P(M(0.45), BALL_R, 0);
    }
    if (isThrowStyle(r.style)) {
      // Throws: the ball is locked to the throwing glove for the whole wind-up and whip,
      // blended in from the two-hand carry over the first moments so there is no jump.
      const g = this.glovePoint(k);
      const blend = THREE.MathUtils.clamp(t / 0.14, 0, 1);
      const bs = blend * blend * (3 - 2 * blend);
      if (r.style === "GROUND_ROLL") {
        // carried in both hands at the chest, lowered with the bowling hand toward the turf
        const start = P(M(0.34), M(1.08), 0);
        const low = smooth(t / Math.max(0.05, c * 0.6));
        const carry = start.lerp(P(M(0.3), THREE.MathUtils.lerp(M(1.08), M(0.45), low), M(0.16)), low);
        const out = carry.lerp(g, bs);
        out.y = Math.max(BALL_R, out.y);
        return out;
      }
      const start = P(M(0.34), M(1.08), 0);
      return start.lerp(g, bs);
    }
    // Kicks: ball at the feet (dribbled in), picked up / lifted into the hands, dropped / tossed,
    // then met by the foot.
    if (t < r.dropAt) {
      const lift = smooth(t / Math.max(0.05, r.dropAt * 0.7));
      return P(M(THREE.MathUtils.lerp(0.45, 0.34, lift)), THREE.MathUtils.lerp(BALL_R, M(1.05), lift), 0);
    }
    const u = THREE.MathUtils.clamp((t - r.dropAt) / (c - r.dropAt), 0, 1);
    if (r.style === "DROP_KICK") {
      // dropped from the hands, falls to just above the foot at contact
      const y = THREE.MathUtils.lerp(M(1.05), M(0.42), u * u);
      return P(M(THREE.MathUtils.lerp(0.34, 0.5, u)), y, M(0.08));
    }
    if (r.style === "SIDE_VOLLEY") {
      // dropped cleanly out to the kicking side by the opposite hand, falling to knee/hip
      // height where the instep sweeps horizontally through it
      const y = THREE.MathUtils.lerp(M(1.05), M(0.98), u * u * (3 - 2 * u) * 0.6 + u * 0.4);
      const out = THREE.MathUtils.lerp(-0.12, 0.5, u * u * (3 - 2 * u));
      return P(M(THREE.MathUtils.lerp(0.34, 0.3, u)), y, M(out));
    }
    // low volley: dropped, bounces once, struck low off the bounce
    const y = BALL_R + M(0.95) * Math.abs(Math.cos(u * Math.PI * 1.0)) * (1 - u) + M(0.08) * u;
    return P(M(THREE.MathUtils.lerp(0.36, 0.55, u)), Math.max(BALL_R, y), M(0.08));
  }

  /** Contact point used to measure release sync (foot or throwing hand). */
  private contactPoint(k: KeeperMesh, style: ReleaseStyle): THREE.Vector3 {
    k.root.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    if (isThrowStyle(style)) {
      k.elbowR.updateMatrixWorld(true);
      v.set(0, -0.27, 0.02);
      k.elbowR.localToWorld(v);
    } else {
      k.kneeR.updateMatrixWorld(true);
      v.set(0, -0.28, 0.1);
      k.kneeR.localToWorld(v);
    }
    this.pitchGroup.worldToLocal(v);
    return v;
  }

  private logRelease(k: KeeperMesh, style: ReleaseStyle, shot: boolean): void {
    // The ball leaves exactly from the boot / throwing glove on the contact frame.
    const cp = this.contactPoint(k, style);
    cp.y = Math.max(BALL_R, cp.y);
    if (shot && this.shotFromFeet) {
      const f = this.fwd(k);
      cp.set(k.curX + f.fx * M(0.5), BALL_R, k.curZ + f.fz * M(0.5));
    }
    if (isGroundStyle(style)) {
      // ground pass / roll-out / ground shot: leaves at turf height
      const f = this.fwd(k);
      if (style === "GROUND_ROLL") cp.y = Math.max(BALL_R, Math.min(cp.y, BALL_R + M(0.04)));
      else cp.set(k.curX + f.fx * M(0.5), BALL_R, k.curZ + f.fz * M(0.5));
    }
    this.ball.position.copy(cp);
    this.debug.releases.push({ t: this.simT, style, shot, gap: cp.distanceTo(this.ball.position), ballY: this.ball.position.y });
  }

  /** Turn a keeper to face a world point (instantly, for scripted actions). */
  private faceToward(k: KeeperMesh, x: number, z: number): void {
    // Remember the desired facing; updateLocomotion turns her there smoothly (and finishes
    // the turn before the release contact frame, so the ball still leaves from the boot / glove).
    this.faceTargets.set(k, yaw2(x - k.curX, z - k.curZ));
  }
  private faceTargets = new Map<KeeperMesh, number>();

  // ---------------------------------------------------------------- saves & off-ball support
  private startDive(
    k: KeeperMesh,
    kind: DiveKind,
    delay: number,
    endX: number,
    endZ: number,
    saver: boolean,
    targetY: number,
  ): void {
    const dz = endZ - k.curZ;
    const lat = Math.sign(dz) || (Math.random() < 0.5 ? 1 : -1);
    const localXz = -Math.sin(k.root.rotation.y);
    const dot = localXz * lat;
    const localSide = dot >= 0 ? 1 : -1;
    // positive body.rotation.z moves the head toward local -X
    const bodySide = -localSide;

    let peak = 0;
    let ground = 0;
    let roll = 0;
    let flight = 0.35;
    let hold = 0.24;
    let getup = 0.48;
    let shuffleDur: number | undefined;
    let reachVar: number | undefined;
    let legSplit: number | undefined;
    let pitchBias: number | undefined;

    if (kind === "COLLAPSE_SAVE") {
      flight = 0.3;
      hold = 0.3;
      getup = 0.42;
    } else if (kind === "KNEE_DROP_SCOOP") {
      shuffleDur = 0.18 + Math.random() * 0.07;
      flight = shuffleDur + 0.22;
      hold = 0.26;
      getup = 0.4;
    } else if (kind === "LEGS_OUT_LOW") {
      flight = 0.3;
      hold = 0.24;
      getup = 0.5;
    } else if (kind === "KICK_SAVE") {
      flight = 0.28;
      hold = 0.2;
      getup = 0.36;
    } else if (kind === "BASKET_CATCH") {
      flight = 0.28;
      hold = 0.22;
      getup = 0.24;
    } else if (kind === "HIGH_CATCH") {
      peak = M(0.28 + Math.random() * 0.18);
      flight = 0.34;
      hold = 0.18;
      getup = 0.3;
    } else {
      // STRETCH_DIVE: varied power dive scaled to shot height
      const high = targetY > M(1.45);
      const low = targetY < M(0.75);
      peak = low ? M(0.36 + Math.random() * 0.14) : high ? M(1.15 + Math.random() * 0.32) : M(0.78 + Math.random() * 0.26);
      ground = M(0.3 + Math.random() * 0.06);
      roll = high ? 1.18 + Math.random() * 0.18 : 1.38 + Math.random() * 0.2;
      flight = 0.34 + Math.random() * 0.06;
      hold = 0.22 + Math.random() * 0.06;
      getup = 0.48 + Math.random() * 0.08;
      reachVar = 0.9 + Math.random() * 0.2;
      legSplit = (Math.random() - 0.5) * 0.42;
      pitchBias = high ? -0.22 + Math.random() * 0.08 : 0.04 + Math.random() * 0.12;
    }

    k.anim.dive = {
      kind,
      delay,
      t: -delay,
      side: bodySide,
      startX: k.curX,
      startZ: k.curZ,
      endX,
      endZ,
      saver,
      peak,
      ground,
      roll,
      flight,
      hold,
      getup,
      launched: false,
      landed: false,
      reachVar,
      legSplit,
      pitchBias,
      shuffleDur,
    };
    k.anim.support = null;
    k.anim.react = null;
    k.anim.release = null;
  }

  /**
   * Context-aware save technique selection with anti-repeat memory so consecutive saves
   * showcase realistic goalkeeper variety instead of repetitive identical dives.
   */
  private chooseSaveKind(
    targetY: number,
    lateral: number,
    style: ReleaseStyle | undefined,
    outcome: RallyAction["outcome"],
  ): DiveKind {
    if (outcome === "GOAL") {
      if (targetY < M(0.75) && lateral < 1.5 && Math.random() < 0.35) return "KICK_SAVE";
      if (targetY > M(1.65) && lateral < 1.4 && Math.random() < 0.3) return "HIGH_CATCH";
      return "STRETCH_DIVE";
    }

    const fast = style === "SIDE_VOLLEY" || style === "LOW_VOLLEY" || style === "GROUND_KICK";
    const candidates: { kind: DiveKind; weight: number }[] = [];
    // Shots just to the side of the keeper (about 0.45-1.35 m off centre), low to mid height:
    // usually a one-leg collapse so her chest and hands get behind the ball upright.
    const latM = lateral * PS;
    if (latM >= 0.45 && latM <= 1.35 && targetY < M(1.5)) {
      candidates.push({ kind: "COLLAPSE_SAVE", weight: this.lastSaveKind === "COLLAPSE_SAVE" ? 3.0 : 7.0 });
    }

    if (targetY < M(0.92)) {
      if (lateral < 1.6) {
        candidates.push({ kind: "KNEE_DROP_SCOOP", weight: fast ? 3.0 : 4.0 });
        candidates.push({ kind: "LEGS_OUT_LOW", weight: fast ? 3.0 : 2.4 });
        candidates.push({ kind: "KICK_SAVE", weight: fast ? 2.8 : 2.2 });
      } else if (lateral < 2.5) {
        candidates.push({ kind: "KNEE_DROP_SCOOP", weight: 2.8 });
        candidates.push({ kind: "LEGS_OUT_LOW", weight: 2.6 });
        candidates.push({ kind: "KICK_SAVE", weight: 2.4 });
        candidates.push({ kind: "STRETCH_DIVE", weight: 1.8 });
      } else {
        candidates.push({ kind: "STRETCH_DIVE", weight: 3.0 });
        candidates.push({ kind: "LEGS_OUT_LOW", weight: 1.4 });
        candidates.push({ kind: "KICK_SAVE", weight: 1.2 });
      }
    } else if (targetY < M(1.52)) {
      if (lateral < 1.85) {
        candidates.push({ kind: "BASKET_CATCH", weight: 3.4 });
        if (targetY < M(1.22)) candidates.push({ kind: "KNEE_DROP_SCOOP", weight: 1.8 });
        if (targetY < M(1.12) && fast) candidates.push({ kind: "LEGS_OUT_LOW", weight: 1.4 });
        if (targetY > M(1.32)) candidates.push({ kind: "HIGH_CATCH", weight: 1.5 });
      } else {
        candidates.push({ kind: "STRETCH_DIVE", weight: 2.8 });
        candidates.push({ kind: "BASKET_CATCH", weight: 1.3 });
        if (targetY > M(1.3)) candidates.push({ kind: "HIGH_CATCH", weight: 1.4 });
      }
    } else {
      if (lateral < 2.15) {
        candidates.push({ kind: "HIGH_CATCH", weight: 3.4 });
        candidates.push({ kind: "STRETCH_DIVE", weight: 1.4 });
      } else {
        candidates.push({ kind: "STRETCH_DIVE", weight: 3.0 });
        candidates.push({ kind: "HIGH_CATCH", weight: 1.5 });
      }
    }

    const weighted = candidates.map((c) => {
      let w = c.weight;
      if (c.kind === this.lastSaveKind) w *= 0.12;
      else if (this.recentSaveKinds.includes(c.kind)) w *= 0.55;
      return { kind: c.kind, weight: w };
    });
    const total = weighted.reduce((s, c) => s + c.weight, 0);
    let r = Math.random() * total;
    for (const c of weighted) {
      r -= c.weight;
      if (r <= 0) return c.kind;
    }
    return weighted[0].kind;
  }

  /**
   * Plan the primary shot-stopper's save technique AND distinct, staggered off-ball support
   * reactions for non-saving defending teammates (zero synchronized or mirrored dives).
   */
  private planDives(act: RallyAction, target: THREE.Vector3, arrive: number): void {
    const defSide = this.other(act.side);
    const dir = this.dirOf(act.side);
    const own = -this.dirOf(defSide);
    const list = this.list(defSide);
    const avail = [0, 1, 2].filter((i) => !list[i].outOfPlay);
    let saver = act.saverIdx as number;
    if (!avail.includes(saver)) {
      saver = avail.slice().sort((a, b) => Math.abs(list[a].curZ - target.z) - Math.abs(list[b].curZ - target.z))[0] ?? saver;
    }
    // Whoever is actually in reach makes the save: if the planned saver is too far from the
    // ball to get there with a realistic dive / lunge, the nearest on-pitch teammate takes it
    // instead of the planned saver zipping across the goal.
    if (avail.includes(saver) && act.outcome === "SAVE") {
      const distTo = (i: number) => Math.hypot(target.x - list[i].curX, target.z - list[i].curZ);
      const nearest = avail.slice().sort((a, b) => distTo(a) - distTo(b))[0];
      if (nearest !== undefined && distTo(saver) > M(2.6) && distTo(nearest) < distTo(saver) - M(0.5)) saver = nearest;
    }
    act.saverIdx = saver as 0 | 1 | 2;

    const sv = list[saver];
    sv.root.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    const saverLat = Math.abs(target.z - sv.curZ);
    let kind = this.chooseSaveKind(target.y, saverLat, act.style, act.outcome);
    {
      // Slightly off-centre, low-to-mid shots (~0.45-1.35 m from her centre): usually the
      // upright one-leg collapse, so viewers clearly see it alongside full stretch dives.
      const latM = saverLat * PS;
      if (latM >= 0.45 && latM <= 1.35 && target.y < M(1.5) && Math.random() < 0.72) kind = "COLLAPSE_SAVE";
    }
    this.currentSaveKind = kind;
    if (act.outcome === "SAVE") {
      this.lastSaveKind = kind;
      this.recentSaveKinds.push(kind);
      if (this.recentSaveKinds.length > 2) this.recentSaveKinds.shift();
    }

    let endX: number;
    let endZ: number;
    if (act.outcome === "SAVE") {
      endX = target.x - dir * M(0.15);
      endZ = kind === "KICK_SAVE" ? THREE.MathUtils.lerp(sv.curZ, target.z, 0.72) : target.z;
    } else {
      endX = sv.curX + dir * (0.2 + Math.random() * 0.35);
      endZ = THREE.MathUtils.lerp(sv.curZ, target.z, 0.65);
    }

    const estFlight =
      kind === "KNEE_DROP_SCOOP" ? 0.44 : kind === "COLLAPSE_SAVE" ? 0.3 : kind === "LEGS_OUT_LOW" ? 0.3 : kind === "KICK_SAVE" ? 0.28 : kind === "BASKET_CATCH" ? 0.28 : kind === "HIGH_CATCH" ? 0.34 : 0.36;
    const delay = Math.max(0.02, arrive - estFlight);
    const aimX = endX;
    const aimZ = endZ;
    // Realistic reach: a save / dive covers at most ~3.2 m (stretch dive ~3.4 m). If the ball
    // is further away than that from where she stands, she does not zip across the field.
    {
      const maxReach = M(kind === "STRETCH_DIVE" ? 3.4 : 3.2);
      const ddx = endX - sv.curX;
      const ddz = endZ - sv.curZ;
      const dd = Math.hypot(ddx, ddz);
      if (dd > maxReach) {
        endX = sv.curX + (ddx / dd) * maxReach;
        endZ = sv.curZ + (ddz / dd) * maxReach;
      }
    }
    this.startDive(sv, kind, delay, endX, endZ, true, target.y);
    if (sv.anim.dive) {
      sv.anim.dive.aimX = aimX;
      sv.anim.dive.aimZ = aimZ;
    }
    if (kind === "KNEE_DROP_SCOOP" || kind === "LEGS_OUT_LOW") {
      this.debug.collapses.push({ t: this.simT, outcome: act.outcome, targetY: target.y, lateral: saverLat, saver: true });
    }

    const others = avail.filter((i) => i !== saver);
    const pool: SupportReactKind[] = ["BACK_POST_COVER", "REBOUND_LANE_DROP", "TRACK_STANCE"];
    const shift = Math.floor(Math.random() * pool.length);
    others.forEach((idx, order) => {
      const k = list[idx];
      k.anim.dive = null;
      k.anim.react = null;
      const roleKind = pool[(shift + order) % pool.length];
      this.debug.supportReacts[roleKind]++;
      const reactDelay = 0.08 + order * 0.14 + Math.random() * 0.1;
      let dur = 0.72 + Math.random() * 0.28;
      const supStartX = k.curX;
      const supStartZ = k.curZ;
      let tx = k.curX;
      let tz = k.curZ;
      const oppPost = -(Math.sign(target.z) || (idx % 2 === 0 ? 1 : -1));
      if (roleKind === "BACK_POST_COVER") {
        tx = this.clampHalf(defSide, own * (GOAL_LINE - M(1.6 + Math.random() * 1.2)));
        tz = THREE.MathUtils.clamp(oppPost * (GOAL_HALF_W * 0.55) + (Math.random() - 0.5) * 0.8, -5.8, 5.8);
      } else if (roleKind === "REBOUND_LANE_DROP") {
        tx = this.clampHalf(defSide, own * (GOAL_LINE - M(3.4 + Math.random() * 1.8)));
        tz = THREE.MathUtils.clamp(target.z * 0.38 + (idx === 1 ? -0.9 : 0.9), -5.5, 5.5);
      } else {
        tx = this.clampHalf(defSide, k.curX + (Math.random() - 0.5) * 0.5);
        tz = THREE.MathUtils.clamp(k.curZ + Math.sign(target.z - k.curZ || 1) * (0.35 + Math.random() * 0.35), -5.8, 5.8);
      }
      {
        const maxSup = M(3.0);
        const sx = tx - k.curX;
        const sz2 = tz - k.curZ;
        const sd = Math.hypot(sx, sz2);
        if (sd > maxSup) {
          tx = k.curX + (sx / sd) * maxSup;
          tz = k.curZ + (sz2 / sd) * maxSup;
        }
      }
      // On-feet support runs: keep the peak pace within a realistic sprint (~7 m/s). The
      // ease-out lerp peaks at 2 * distance / travel time, so stretch the duration if needed.
      {
        const supDistM = Math.hypot(tx - supStartX, tz - supStartZ) * PS;
        const travel = Math.max(0.1, dur * 0.72);
        const peak = (2 * supDistM) / travel;
        if (peak > 6.2) dur *= peak / 6.2;
      }
      k.anim.support = {
        kind: roleKind,
        delay: reactDelay,
        t: -reactDelay,
        dur,
        leanSide: Math.sign(target.z - k.curZ) || (order === 0 ? 1 : -1),
        startX: k.curX,
        startZ: k.curZ,
        endX: tx,
        endZ: tz,
        stepPhase: idx * 2.1 + Math.random() * 2.0,
      };
    });

    const divers = [saver];
    this.shotPlan = { act, defSide, arrive, clock: 0, divers, resolved: false };
    this.pendingShotLog = { defenders: avail.length, divers: 1, kinds: [kind], saverDived: true };
  }

  private pendingShotLog: { defenders: number; divers: number; kinds: string[]; saverDived: boolean } | null = null;

  // ---------------------------------------------------------------- pile fetch after a shank
  private startFetch(side: Side, fast = false): void {
    const list = this.list(side);
    const p = this.piles![side];
    let idx = -1;
    let bd = Infinity;
    for (let i = 0; i < 3; i++) {
      if (list[i].outOfPlay) continue;
      if (this.retrieve && this.retrieve.background && this.retrieve.side === side && this.retrieve.idx === i) continue;
      const d = Math.hypot(list[i].curX - p.x, list[i].curZ - p.z);
      if (d < bd) {
        bd = d;
        idx = i;
      }
    }
    if (idx < 0) {
      // Nobody from this team is on the pitch right now: wait for a chaser to return.
      this.after(0.3, () => {
        if (!this.fetch && this.phase === "PASS") this.startFetch(side, fast);
      });
      return;
    }
    // stand beside the pile behind her own net, reached by ducking round the near post
    const k = list[idx];
    const spot = this.pileStand(side);
    const path = this.routeAroundGoal(side, { x: k.curX, z: k.curZ }, spot);
    const dir = this.dirOf(side);
    // Bring the fresh ball back just inside her own goal area (clear of the goal line) and attack from there.
    const home = { x: -dir * (GOAL_LINE - 2.4), z: THREE.MathUtils.clamp(spot.z * 0.4, -3, 3) };
    const backPath = this.routeAroundGoal(side, spot, home);
    this.fetch = { side, idx, stage: "toPile", dropT: 0, spot, ball: null, fast, path, wp: 0, backPath, backWp: 0, home };
    this.ballHolder = null;
  }

  /** Follow a waypoint route with stepToward; returns distance to the final point. */
  private followRoute(
    k: KeeperMesh,
    route: { x: number; z: number }[],
    st: { wp: number },
    pace: number,
    dt: number,
  ): number {
    while (st.wp < route.length - 1 && Math.hypot(route[st.wp].x - k.curX, route[st.wp].z - k.curZ) < 0.3) st.wp++;
    const tgt = route[Math.min(st.wp, route.length - 1)];
    this.stepToward(k, tgt.x, tgt.z, pace, dt);
    const last = route[route.length - 1];
    return st.wp >= route.length - 1 ? Math.hypot(last.x - k.curX, last.z - k.curZ) : Infinity;
  }

  private stepToward(k: KeeperMesh, tx: number, tz: number, paceMps: number, dt: number): number {
    const a = k.anim;
    const dx = tx - k.curX;
    const dz = tz - k.curZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-4 && dt > 0) {
      this.steppedFrame.set(k, this.frameNo);
      // Smooth accel / arrival damping toward the scripted pace (no instant speed jumps).
      const want = Math.min(M(paceMps), Math.max(M(0.6), dist * 3.2)) * smooth(dist / 0.35) + (dist < 0.02 ? 0 : 0);
      const dvx = (dx / dist) * Math.min(want, dist / dt);
      const dvz = (dz / dist) * Math.min(want, dist / dt);
      const blend = 1 - Math.exp(-8 * dt);
      let ax = ((dvx - a.vx) * blend) / dt;
      let az = ((dvz - a.vz) * blend) / dt;
      const aMax = M(9);
      const am = Math.hypot(ax, az);
      if (am > aMax) {
        ax *= aMax / am;
        az *= aMax / am;
      }
      a.vx += ax * dt;
      a.vz += az * dt;
      let sx = a.vx * dt;
      let sz = a.vz * dt;
      if (Math.hypot(sx, sz) > dist && (sx * dx + sz * dz) > 0) {
        sx = dx;
        sz = dz;
        a.vx = 0;
        a.vz = 0;
      }
      k.curX += sx;
      k.curZ += sz;
      // facing is handled once per frame by updateLocomotion (smooth shortest-angle turn)
    } else if (dist <= 1e-4) {
      a.vx = 0;
      a.vz = 0;
    }
    return dist;
  }

  /** Critically damped, rate- and acceleration-limited shortest-angle turn. */
  private smoothTurn(k: KeeperMesh, wantYaw: number, dt: number): void {
    const a = k.anim;
    let dyaw = wantYaw - k.root.rotation.y;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    const targetRate = THREE.MathUtils.clamp(dyaw * 6.5, -4.2, 4.2);
    const maxAcc = 26 * dt;
    a.yawVel += THREE.MathUtils.clamp(targetRate - a.yawVel, -maxAcc, maxAcc);
    let step = a.yawVel * dt;
    if (Math.abs(step) > Math.abs(dyaw) && Math.sign(step) === Math.sign(dyaw) && Math.abs(a.yawVel) < 1.0) {
      step = dyaw;
      a.yawVel = 0;
    }
    k.root.rotation.y += step;
  }


  private updateFetch(dt: number): void {
    const f = this.fetch;
    if (!f || !this.piles) return;
    const k = this.list(f.side)[f.idx];
    const p = this.piles[f.side];
    if (f.stage === "toPile") {
      const d = this.followRoute(k, f.path, f, f.fast ? SPRINT_MPS : 6.0, dt);
      if (d < 0.12) {
        f.stage = "pickup";
        this.faceToward(k, p.x, p.z);
        k.anim.pickup = {
          t: 0,
          dur: f.fast ? 0.55 : 0.85,
          grabbed: false,
          onGrab: () => {
            // take the top ball off the pile
            const top = this.pileTop(p, p.count - 1);
            p.count = Math.max(0, p.count - 1);
            this.syncPile(p);
            this.debug.piles.push({ t: this.simT, side: f.side, count: p.count, why: "fetch" });
            const b = createSoccerBall(BALL_R, "gkWarsFetchedBall");
            b.position.copy(top);
            this.pitchGroup.add(b);
            f.ball = b;
          },
        };
      }
    } else if (f.stage === "pickup") {
      if (!k.anim.pickup) {
        // No-carry rule: she puts the fresh ball down on the turf at her feet before moving.
        f.stage = "drop";
        f.dropT = 0;
      }
    } else if (f.stage === "drop") {
      f.dropT += dt;
      if (f.ball) f.ball.position.lerp(this.feetPoint(f.side, f.idx, true), Math.min(1, dt * 8));
      if (f.dropT >= (f.fast ? 0.28 : 0.45)) {
        this.debug.carries.drops++;
        // GKH-213: the pile is behind her own net, so the fresh ball goes down at her feet beside
        // the pile and she dribbles it back round the post into her attacking half, where she
        // turns to face the goal she is attacking before launching the shot.
        f.stage = "back";
      }
    } else if (f.stage === "back") {
      const bw = { get wp() { return f.backWp; }, set wp(v: number) { f.backWp = v; } };
      const d = this.followRoute(k, f.backPath, bw, f.fast ? SPRINT_MPS : 4.2, dt);
      if (d < 0.15) {
        // put the fresh ball into play
        if (f.ball) {
          this.ball.position.copy(f.ball.position);
          this.pitchGroup.remove(f.ball);
        }
        this.ballVisibleMain = true;
        this.ballHolder = { side: f.side, idx: f.idx, mode: "FEET" };
        this.debug.carries.fetchDribbles++;
        const fastRestart = !!f.fast;
        this.fetch = null;
        this.after(fastRestart ? 0.08 : 0.2, () => this.beginNextAction());
      }
    }
  }

  // ---------------------------------------------------------------- scored ball drops into the goal
  private startGoalDrop(dir: number): void {
    if (this.scoredBallOnSpare) {
      // previous scored ball still out: it goes back onto the conceding pile
      const prevR = this.retrieve;
      if (prevR && prevR.background) {
        this.tossOntoPile(prevR.side, this.spareBall.position.clone());
        const pk = this.list(prevR.side)[prevR.idx];
        pk.anim.pickup = null;
        // she may be standing inside her goal: let her jog back in rather than being clamped back
        if (Math.abs(pk.curX) > GOAL_LINE - 0.3) this.reentryOutside.add(pk);
      }
      this.retrieve = null;
      this.spareBall.visible = false;
      this.scoredBallOnSpare = false;
    }
    const b = this.ball.position;
    this.goalDrop = {
      t: 0,
      dir,
      x: b.x,
      z: b.z,
      y0: b.y,
      vy: 0,
      settled: false,
      rollVz: (Math.random() - 0.5) * M(1.2),
      bounced: false,
    };
    this.ballHolder = null;
    this.currentGoalLog = { t: this.simT, minYAfterNet: Infinity, settledY: 0, retrieverDist: 0, pickedUp: false, maxBend: 0, fell: false };
  }

  private currentGoalLog: GoalLog | null = null;

  private updateGoalDrop(dt: number): void {
    const g = this.goalDrop;
    if (!g) return;
    g.t += dt;
    const G = M(9.81);
    if (g.t < 0.16) {
      // net ripple / damping: the ball is checked by the net and rebounds slightly.
      const u = g.t / 0.16;
      this.scoredBall().position.x = g.x - g.dir * M(0.12) * Math.sin(u * Math.PI);
      this.scoredBall().position.y = g.y0;
      return;
    }
    if (!g.settled) {
      g.vy -= G * dt;
      let y = this.scoredBall().position.y + g.vy * dt;
      // drift back off the net a touch
      const backX = g.dir * (GOAL_LINE + M(1.35));
      this.scoredBall().position.x += (backX - this.scoredBall().position.x) * Math.min(1, dt * 3);
      if (y <= BALL_R) {
        y = BALL_R;
        if (Math.abs(g.vy) > M(1.2)) {
          g.vy = -g.vy * 0.42; // small realistic bounce
          g.bounced = true;
        } else {
          g.vy = 0;
          g.settled = true;
          g.settleT = 0;
        }
      }
      this.scoredBall().position.y = y;
      this.scoredBall().rotation.x += dt * 4;
      if (this.currentGoalLog) {
        this.currentGoalLog.minYAfterNet = Math.min(this.currentGoalLog.minYAfterNet, y);
        if (y < g.y0 - M(0.15)) this.currentGoalLog.fell = true;
      }
    } else {
      // short roll inside the goal mouth, then settle
      g.settleT = (g.settleT ?? 0) + dt;
      const decay = Math.exp(-g.settleT * 3.2);
      this.scoredBall().position.z += g.rollVz * decay * dt;
      this.scoredBall().position.z = THREE.MathUtils.clamp(this.scoredBall().position.z, -GOAL_HALF_W + 0.2, GOAL_HALF_W - 0.2);
      this.scoredBall().position.y = BALL_R;
      this.scoredBall().rotation.z -= g.rollVz * decay * dt * 3;
      if (g.settleT > 0.7 && !this.retrieve && !this.retrieveStarted && !this.finished) {
        this.retrieveStarted = true;
        if (this.currentGoalLog) this.currentGoalLog.settledY = this.scoredBall().position.y;
        this.startRetrieve(g.dir > 0 ? "B" : "A");
        const rr = this.retrieve as Retrieve | null;
        if (rr && this.scoredBallOnSpare) rr.background = true;
      }
    }
  }

  private retrieveStarted = false;
  /** After a post-goal quick restart the scored ball stays visible on the spare-ball mesh while
   *  the conceding keeper collects it in the background and the fresh live ball is already in play. */
  private scoredBallOnSpare = false;
  private scoredBall(): THREE.Mesh {
    return this.scoredBallOnSpare ? this.spareBall : this.ball;
  }
  /** Fresh-ball restart after a goal is pending (set at the goal, cleared when the restart begins). */
  private goalQuickRestart: { defSide: Side } | null = null;
  private freshGoalRestart = false;

  private startRetrieve(defSide: Side): void {
    const list = this.list(defSide);
    const bp = this.scoredBall().position;
    // Don't pull away the keeper who is taking (or receiving) the fresh-ball restart.
    const busy = new Set<number>();
    if (this.scoredBallOnSpare) {
      const ca = this.currentAction;
      if (ca && ca.side === defSide) busy.add(ca.actorIdx);
      const hh = this.ballHolder;
      if (hh && hh.side === defSide) busy.add(hh.idx);
    }
    let idx = -1;
    let bd = Infinity;
    for (let pass = 0; pass < 2 && idx < 0; pass++) for (let i = 0; i < 3; i++) {
      if (list[i].outOfPlay) continue;
      if (pass === 0 && busy.has(i)) continue;
      const d = Math.hypot(list[i].curX - bp.x, list[i].curZ - bp.z);
      if (d < bd) {
        bd = d;
        idx = i;
      }
    }
    if (idx < 0) {
      // Whole defending team is off chasing: wait until someone is back before retrieving.
      this.retrieveStarted = false;
      return;
    }
    const log = this.currentGoalLog ?? { t: this.simT, minYAfterNet: 0, settledY: 0, retrieverDist: 0, pickedUp: false, maxBend: 0, fell: false };
    log.retrieverDist = bd;
    this.debug.goals.push(log);
    this.retrieve = { side: defSide, idx, stage: "go", dropT: 0, log };
  }

  private updateRetrieve(dt: number): void {
    const r = this.retrieve;
    if (!r) return;
    const k = this.list(r.side)[r.idx];
    const sb = this.scoredBall();
    const bp = sb.position;
    if (k.anim.dive) return; // wait until she is back on her feet
    if (r.stage === "go" && k.outOfPlay) {
      // she went off chasing a ball: a teammate collects the scored ball instead
      const list = this.list(r.side);
      let alt = -1;
      for (let i = 0; i < 3; i++) if (!list[i].outOfPlay && !list[i].anim.dive) alt = alt < 0 ? i : alt;
      if (alt >= 0) r.idx = alt;
      return;
    }
    if (r.stage === "go") {
      // stand just on the field side of the ball, facing it
      const dir = this.dirOf(r.side); // defending side attacks toward dir; ball is behind in own goal at -dir
      let tx = bp.x + dir * 0.42;
      let tz = bp.z;
      if (!r.background) {
        // Billy (t731u): she always enters her goal through the open front of the goal mouth,
        // never across the side netting or past a post from behind the goal line.
        if (r.mouth === undefined) {
          const behindLine = k.curX * -dir > GOAL_LINE - 0.3;
          const outsidePosts = Math.abs(k.curZ) > GOAL_HALF_W - 0.35;
          r.mouth = behindLine && outsidePosts ? { x: -dir * (GOAL_LINE - 0.9), z: THREE.MathUtils.clamp(k.curZ, -(GOAL_HALF_W - 0.8), GOAL_HALF_W - 0.8) } : null;
          if (k.curX * -dir > GOAL_LINE + M(2.0) - M(0.05) && Math.abs(k.curZ) < GOAL_HALF_W + M(0.3)) {
            r.mouth = null;
            // GKH-231: a keeper who has just put a chased ball on her pile behind the back of the net
            // and is then sent to collect a scored ball goes round the outside of the side netting
            // and in through the mouth, never straight through the back net.
            const zs = (k.curZ >= 0 ? 1 : -1) * (GOAL_HALF_W + M(0.9));
            r.via = { x: k.curX, z: zs };
            r.mouth = { x: -dir * (GOAL_LINE - 0.9), z: zs };
          }
          if (!behindLine && Math.abs(k.curZ) > GOAL_HALF_W - 0.3 && Math.abs(bp.z) > GOAL_HALF_W - 1.2) {
            r.mouth = { x: -dir * (GOAL_LINE - 0.9), z: THREE.MathUtils.clamp(bp.z, -(GOAL_HALF_W - 0.9), GOAL_HALF_W - 0.9) };
          }
        }
        if (r.via) {
          if (Math.hypot(r.via.x - k.curX, r.via.z - k.curZ) < 0.3) r.via = undefined;
          else {
            tx = r.via.x;
            tz = r.via.z;
          }
        }
        if (!r.via && r.mouth) {
          if (Math.hypot(r.mouth.x - k.curX, r.mouth.z - k.curZ) < 0.3) r.mouth = null;
          else {
            tx = r.mouth.x;
            tz = r.mouth.z;
          }
        }
      }
      // Billy (t731u): brisk jog into her own goal to collect the scored ball for the restart.
      const d = this.stepToward(k, tx, tz, r.background ? 3.4 : 5.0, dt);
      if (d < 0.1) {
        r.stage = "pickup";
        this.faceToward(k, bp.x, bp.z);
        k.anim.pickup = {
          t: 0,
          dur: r.background ? 1.0 : 0.7,
          grabbed: false,
          onGrab: () => {
            this.goalDrop = null;
            this.retrieveStarted = false;
            r.log.pickedUp = true;
            // Billy (t731u): she gathers the scored ball at her feet (no lift into the hands, no
            // snap) and dribbles it out of the goal on the turf.
            if (!r.background) this.ballHolder = { side: r.side, idx: r.idx, mode: "FEET" };
          },
        };
      }
    } else if (r.stage === "pickup") {
      r.log.maxBend = Math.max(r.log.maxBend, k.body.rotation.x);
      if (r.background && r.log.pickedUp) sb.position.lerp(this.heldPoint(r.side, r.idx), Math.min(1, dt * 18));
      if (!k.anim.pickup && !r.background && this.ballHolder && this.ballHolder.mode === "FEET") {
        // Billy (t731u): the scored ball was gathered at her feet and is already on the turf.
        r.log.pickedUp = true;
        r.stage = "out";
      } else if (!k.anim.pickup) {
        // No-carry rule: she puts the ball down at her feet before walking out of the goal.
        r.stage = "drop";
        r.dropT = 0;
      }
    } else if (r.stage === "drop") {
      r.dropT += dt;
      if (r.background) sb.position.lerp(this.dropPoint(r.side, r.idx, r.dropT / 0.45), Math.min(1, dt * 18));
      else if (this.ballHolder && this.ballHolder.mode === "HANDS") {
        this.ball.position.lerp(this.dropPoint(r.side, r.idx, r.dropT / 0.45), Math.min(1, dt * 18));
      }
      if (r.dropT >= 0.45) {
        if (!r.background && this.ballHolder) this.ballHolder.mode = "FEET";
        this.debug.carries.drops++;
        if (r.background) this.finishBackgroundRetrieve(r);
        else r.stage = "out";
      }
    } else if (r.stage === "out") {
      const dir = this.dirOf(r.side);
      if (r.background) {
        const dep = r.deposit ?? { x: -dir * 9.2, z: k.curZ * 0.5 };
        const d = this.stepToward(k, dep.x, dep.z, 3.6, dt);
        const f = this.fwd(k);
        sb.position.lerp(new THREE.Vector3(k.curX + f.fx * M(0.42), BALL_R, k.curZ + f.fz * M(0.42)), Math.min(1, dt * 14));
        if (d < 0.25) {
          this.debug.carries.retrieveDribbles++;
          this.retrieve = null;
          // GKH-213: she deposited the scored ball on her pile behind her own net; jog back in (no snap).
          if (Math.abs(k.curX) > GOAL_LINE - 0.3) this.reentryOutside.add(k);
          this.tossOntoPile(r.side, sb.position.clone());
          sb.visible = false;
          this.scoredBallOnSpare = false;
        }
        return;
      }
      if (this.ballHolder && this.ballHolder.side === r.side && this.ballHolder.idx === r.idx) this.ballHolder.mode = "FEET";
      const d = this.stepToward(k, -dir * 9.2, k.curZ * 0.5, 4.6, dt);
      if (d < 0.12) {
        this.debug.carries.retrieveDribbles++;
        this.retrieve = null;
        this.goalRestartRetriever = { side: r.side, idx: r.idx };
        const rr = this.retrieveThenRestart;
        this.retrieveThenRestart = null;
        if (rr && !this.finished) this.restartAfterGoal(rr.defSide, 0);
      }
    }
  }
}
