import * as THREE from "three";
import { Geo, buildFigure, mulberry, type Look, type Rig } from "./visitors";
import { GK_WARS_BLEACHER, GK_WARS_SCOREBOARD, type OutdoorFrame } from "./gkWarsOutdoor";

export type TournamentRound = 0 | 1 | 2 | 3; // 0=R16, 1=QF, 2=SF, 3=Final
export type CrowdSide = "near" | "far" | "west" | "east";
export type CrowdCheerKind = "save" | "goal" | "win";

export interface CrowdThreat {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export interface CrowdFieldState {
  balls: CrowdThreat[];
  keepers: CrowdThreat[];
  focus: { x: number; z: number } | null;
}

export interface CrowdEvent {
  kind: CrowdCheerKind;
  pos: { x: number; z: number };
}

export interface SpectatorSlot {
  id: number;
  minRound: TournamentRound;
  side: CrowdSide;
  row: 1 | 2;
  /** Home standing spot in outdoor-local metres. */
  x: number;
  z: number;
  /** Unit vector pointing outward away from the pitch (evasion direction). */
  outX: number;
  outZ: number;
  /** Facing yaw in outdoor-local frame (toward the pitch). */
  homeYaw: number;
}

export interface GkWarsCrowdDeps {
  outFrame: OutdoorFrame;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  shadowMat: THREE.Material;
}

// Match the warm museum visitor palette from extraVisitors.ts / visitors.ts.
const SKIN = [0xf1c9a3, 0xe0ac82, 0xc68a5e, 0xa06a45, 0x7a4d33, 0x5a3826];
const HAIRC = [0x2b211c, 0x3b2a20, 0x5a3a26, 0x7a4a2c, 0xa86a3a, 0xc9a46a, 0x9a918a, 0xd8d2c8, 0x1f1a18];
const OUTFIT = [0xc0674a, 0xd4a03c, 0x8f9c7a, 0x6f7442, 0x3e3028, 0xefe4cf, 0x3f5273, 0x5d6872, 0xc98f8a, 0x7a3040, 0xb5654a, 0x4f6a62];
const BOTTOM = [0x3f5273, 0x3b342e, 0x6b5a45, 0x4a4f55, 0x7a6a52, 0x2f3a4a, 0x5a4a3a];
const SHOE = [0xf0e6d2, 0x3a2c22, 0x5a3d2a, 0x2a2420, 0xd8c7a8];

// Pitch & static obstacle bounds in outdoor-local metres (shared with gkWarsOutdoor / gkWarsMatch3d).
export const PITCH_BOUNDS = {
  minX: -29.375,
  maxX: -0.625,
  minZ: 23.57,
  maxZ: 42.43,
  centerX: -15,
  centerZ: 33,
};

// Static keep-out boxes/circles around the field so neither home spots nor evasion retreats overlap props.
const BENCH_BOXES = [
  { cx: -22, cz: 19.05, hx: 1.15, hz: 0.30 },
  { cx: -8, cz: 19.05, hx: 1.15, hz: 0.30 },
];

const SCOREBOARD_BOX = {
  cx: GK_WARS_SCOREBOARD.lx,
  cz: GK_WARS_SCOREBOARD.lz,
  hx: GK_WARS_SCOREBOARD.cabinetW / 2 + 0.35,
  hz: 0.55,
};

// Billy (t732u): once Goalkeeper Wars starts, spectators also fill the 5-row far-side bleacher,
// more each round, packed in the Final, while the perimeter fans stay around the field.
export const BLEACHER_SEATS_PER_ROW_PER_WING = 11;
export const BLEACHER_CAPACITY = BLEACHER_SEATS_PER_ROW_PER_WING * 2 * GK_WARS_BLEACHER.rows; // 110
export const BLEACHER_ROUND_TARGETS: Record<TournamentRound, number> = {
  0: 18, // Round of 16: a light scattering
  1: 44, // Quarterfinal
  2: 76, // Semifinal
  3: BLEACHER_CAPACITY, // Final: bleachers packed
};

export interface BleacherSeat {
  id: number;
  minRound: TournamentRound;
  wing: "left" | "right";
  /** Row index 0..4 (front lowest row .. back top row). */
  row: number;
  /** Outdoor-local seat position; y is the row tread surface height. */
  x: number;
  y: number;
  z: number;
  /** Facing yaw (outdoor-local), toward the pitch. */
  yaw: number;
}

/**
 * Deterministic standing-spectator seats on the two 5-row bleacher wings either side of the
 * scoreboard centre channel (never in the channel, on the end stairs or on the rear deck).
 */
export function buildBleacherSeats(): BleacherSeat[] {
  const B = GK_WARS_BLEACHER;
  const rnd = mulberry(20261226);
  const gL = B.cx - B.gapHalf;
  const gR = B.cx + B.gapHalf;
  // Keep bodies clear of the wing ends / end stairs and of the centre-channel rails.
  const wings: { wing: "left" | "right"; x0: number; x1: number }[] = [
    { wing: "left", x0: B.xMin + 0.5, x1: gL - 0.5 },
    { wing: "right", x0: gR + 0.5, x1: B.xMax - 0.5 },
  ];
  type Raw = Omit<BleacherSeat, "id" | "minRound"> & { key: number };
  const raw: Raw[] = [];
  for (let row = 0; row < B.rows; row++) {
    const y = (row + 1) * B.rise;
    const zc = B.zFront + (row + 0.5) * B.tread;
    for (const w of wings) {
      const n = BLEACHER_SEATS_PER_ROW_PER_WING;
      const span = w.x1 - w.x0;
      for (let i = 0; i < n; i++) {
        const x = w.x0 + ((i + 0.5) / n) * span + (rnd() - 0.5) * 0.08;
        const z = zc + (rnd() - 0.5) * 0.08;
        // Fill order: lower rows first, spread over both wings, with a little organic shuffle.
        const key = row * 10 + (i % 3) * 0.9 + rnd() * 1.6;
        const yaw = Math.atan2(PITCH_BOUNDS.centerX - x, PITCH_BOUNDS.centerZ - z);
        raw.push({ wing: w.wing, row, x, y, z, yaw, key });
      }
    }
  }
  raw.sort((a, b) => a.key - b.key);
  return raw.map((r, idx) => {
    let minRound: TournamentRound = 3;
    if (idx < BLEACHER_ROUND_TARGETS[0]) minRound = 0;
    else if (idx < BLEACHER_ROUND_TARGETS[1]) minRound = 1;
    else if (idx < BLEACHER_ROUND_TARGETS[2]) minRound = 2;
    const { key: _k, ...rest } = r;
    return { id: idx, minRound, ...rest };
  });
}

const ROUND_TARGETS: Record<TournamentRound, number> = {
  0: 10, // Round of 16: small casual cluster
  1: 26, // Quarterfinal: growing presence along sidelines + behind goals
  2: 54, // Semifinal: full 1st row all around + early 2nd row
  3: 98, // Final: 1-2 staggered rows circling all four sides of the field
};

// Evasion tuning (hard invariant: never impede a ball or chasing goalkeeper).
const BALL_TRIGGER_R = 2.95;
const KEEPER_TRIGGER_R = 3.1;
const LOOKAHEAD_S = 0.55;
const MIN_RETREAT_M = 1.55;
const MAX_RETREAT_M = 2.45;
const EVADE_SPEED = 10.5; // crisp hop/slide out of the way
const RETURN_SPEED = 2.1; // casual step back once clear
const SETTLE_DELAY_S = 0.45;

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { d2: number; cx: number; cz: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  let t = 0;
  if (len2 > 1e-6) {
    t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  }
  const cx = ax + abx * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return { d2: dx * dx + dz * dz, cx, cz };
}

/**
 * Push a candidate outdoor-local position out of the two near benches, the scoreboard footprint,
 * and strictly outside the pitch lines.
 */
function clampClearOfProps(x: number, z: number, outX: number, outZ: number): { x: number; z: number } {
  let rx = x;
  let rz = z;

  // Never step onto the pitch interior + chalk margin.
  const pad = 0.9;
  if (
    rx > PITCH_BOUNDS.minX - pad &&
    rx < PITCH_BOUNDS.maxX + pad &&
    rz > PITCH_BOUNDS.minZ - pad &&
    rz < PITCH_BOUNDS.maxZ + pad
  ) {
    if (outZ < -0.5) rz = Math.min(rz, PITCH_BOUNDS.minZ - pad);
    else if (outZ > 0.5) rz = Math.max(rz, PITCH_BOUNDS.maxZ + pad);
    else if (outX < -0.5) rx = Math.min(rx, PITCH_BOUNDS.minX - pad);
    else if (outX > 0.5) rx = Math.max(rx, PITCH_BOUNDS.maxX + pad);
  }

  // Keep clear of the two near-sideline viewing benches (0.48 m body clearance margin).
  for (const b of BENCH_BOXES) {
    const dx = rx - b.cx;
    const dz = rz - b.cz;
    const hx = b.hx + 0.48;
    const hz = b.hz + 0.48;
    if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
      // Prefer sliding laterally around the bench ends so spectators never pass through the seat.
      const penX = hx - Math.abs(dx);
      const penZ = hz - Math.abs(dz);
      if (penX <= penZ + 0.45) {
        rx = dx >= 0 ? b.cx + hx : b.cx - hx;
      } else {
        rz = dz >= 0 ? b.cz + hz : b.cz - hz;
      }
    }
  }

  // Keep clear of the far midfield scoreboard footprint.
  {
    const dx = rx - SCOREBOARD_BOX.cx;
    const dz = rz - SCOREBOARD_BOX.cz;
    const hx = SCOREBOARD_BOX.hx + 0.42;
    const hz = SCOREBOARD_BOX.hz + 0.42;
    if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
      rz = Math.min(rz, SCOREBOARD_BOX.cz - hz);
    }
  }

  return { x: rx, z: rz };
}

/**
 * Deterministic 96-slot perimeter layout circling all four sides of the Goalkeeper Wars pitch
 * in 1-2 staggered rows, leaving clean gaps for the referee, ball piles, benches, substitutes,
 * behind-goal nets, and midfield scoreboard.
 */
export function buildSpectatorSlots(): SpectatorSlot[] {
  const rnd = mulberry(20261224);
  const jitter = (amp: number) => (rnd() - 0.5) * 2 * amp;

  type RawSlot = Omit<SpectatorSlot, "id" | "minRound" | "homeYaw"> & { priority: number };
  const raw: RawSlot[] = [];

  // 1. NEAR SIDELINE (south, z < 23.57, out = (0, -1))
  // Row 1 at z ~ 21.55 (2.0 m off touchline, clear of referee midfield (-15, 22.5) and idle (-22.8, 22.55)
  // (the Team B ball pile used to sit here; both stacks now sit behind the goals)).
  const nearR1Xs = [
    -28.4, -26.8, -25.2, -23.6, -21.9, -20.3, -18.7, -17.1,
    // gap around x in [-16.3, -13.7] for referee & default spectator camera sightline
    -13.0, -11.4, -9.8, -8.2, -6.6, -5.0, -3.5, -2.1,
  ];
  for (let i = 0; i < nearR1Xs.length; i++) {
    const x = nearR1Xs[i] + jitter(0.14);
    const z = 21.52 + jitter(0.08);
    // Prioritize central near-sideline spots for early rounds.
    const distMid = Math.abs(x - PITCH_BOUNDS.centerX);
    raw.push({ side: "near", row: 1, x, z, outX: 0, outZ: -1, priority: distMid * 0.4 });
  }

  // Row 2 at z ~ 20.30 (staggered between Row 1, >= 1.0 m north of near benches at z = 19.05).
  const nearR2Xs = [
    -29.3, -27.6, -26.0, -24.4, -22.7, -21.1, -19.5, -17.9,
    -16.2, -13.8, -12.2, -10.6, -9.0, -7.4, -5.8, -4.2, -2.7,
  ];
  for (let i = 0; i < nearR2Xs.length; i++) {
    const x = nearR2Xs[i] + jitter(0.14);
    const z = 20.32 + jitter(0.08);
    const distMid = Math.abs(x - PITCH_BOUNDS.centerX);
    raw.push({ side: "near", row: 2, x, z, outX: 0, outZ: -1, priority: 40 + distMid * 0.5 });
  }

  // 2. FAR SIDELINE (north, z > 42.43, out = (0, +1))
  // Row 1 at z ~ 44.35 (1.92 m off far touchline; the Team A ball pile now sits behind its goal).
  const farR1Xs = [
    -27.5, -25.9, -24.3, -22.7, -21.1, -19.5, -17.9, -16.3, -14.7,
    -13.1, -11.5, -9.9, -8.3, -6.7, -5.1, -3.5, -1.9,
  ];
  for (let i = 0; i < farR1Xs.length; i++) {
    const x = farR1Xs[i] + jitter(0.14);
    const z = 44.35 + jitter(0.08);
    const distMid = Math.abs(x - PITCH_BOUNDS.centerX);
    raw.push({ side: "far", row: 1, x, z, outX: 0, outZ: 1, priority: 2.2 + distMid * 0.55 });
  }

  // Row 2 at z ~ 45.65 (staggered between Row 1, >3.0 m in front of scoreboard at z = 48.75).
  const farR2Xs = [
    -28.4, -26.7, -25.1, -23.5, -21.9, -20.3, -18.7, -17.1, -15.5,
    -13.9, -12.3, -10.7, -9.1, -7.5, -5.9, -4.3, -2.7, -1.1,
  ];
  for (let i = 0; i < farR2Xs.length; i++) {
    const x = farR2Xs[i] + jitter(0.14);
    const z = 45.65 + jitter(0.08);
    const distMid = Math.abs(x - PITCH_BOUNDS.centerX);
    raw.push({ side: "far", row: 2, x, z, outX: 0, outZ: 1, priority: 44 + distMid * 0.5 });
  }

  // 3. WEST ENDLINE (behind Team A goal, x < -29.375, goal back -31.375, subs at -32.25, out = (-1, 0))
  // Row 1 at x ~ -34.0 (1.75 m behind subs, 2.6 m behind goal net).
  const endR1Zs = [24.6, 26.7, 28.8, 30.9, 33.0, 35.1, 37.2, 39.3, 41.4];
  for (let i = 0; i < endR1Zs.length; i++) {
    const x = -34.05 + jitter(0.10);
    const z = endR1Zs[i] + jitter(0.14);
    const distMid = Math.abs(z - PITCH_BOUNDS.centerZ);
    raw.push({ side: "west", row: 1, x, z, outX: -1, outZ: 0, priority: 6.2 + distMid * 1.1 });
  }
  // Row 2 at x ~ -35.40 (staggered between Row 1, inside west walkway at -38.4).
  const endR2Zs = [25.6, 28.6, 31.6, 34.4, 37.4, 40.4];
  for (let i = 0; i < endR2Zs.length; i++) {
    const x = -35.42 + jitter(0.10);
    const z = endR2Zs[i] + jitter(0.14);
    const distMid = Math.abs(z - PITCH_BOUNDS.centerZ);
    raw.push({ side: "west", row: 2, x, z, outX: -1, outZ: 0, priority: 52 + distMid * 0.6 });
  }

  // 4. EAST ENDLINE (behind Team B goal, x > -0.625, goal back +1.375, subs at +2.25, out = (+1, 0))
  // Row 1 at x ~ +4.05 (1.8 m behind subs, 2.67 m behind goal net).
  for (let i = 0; i < endR1Zs.length; i++) {
    const x = 4.05 + jitter(0.10);
    const z = endR1Zs[i] + jitter(0.14);
    const distMid = Math.abs(z - PITCH_BOUNDS.centerZ);
    raw.push({ side: "east", row: 1, x, z, outX: 1, outZ: 0, priority: 6.3 + distMid * 1.1 });
  }
  // Row 2 at x ~ +5.42 (staggered between Row 1, inside east walkway at +8.4).
  for (let i = 0; i < endR2Zs.length; i++) {
    const x = 5.42 + jitter(0.10);
    const z = endR2Zs[i] + jitter(0.14);
    const distMid = Math.abs(z - PITCH_BOUNDS.centerZ);
    raw.push({ side: "east", row: 2, x, z, outX: 1, outZ: 0, priority: 53 + distMid * 0.6 });
  }

  // Verify we have at least 96 slots and trim/select deterministically to exactly 96.
  // Sort by priority (with slight deterministic tie-break so rounds feel organic, not robotic).
  const scored = raw.map((s, idx) => ({
    ...s,
    sortKey: s.priority + (idx % 3) * 0.15,
  }));
  scored.sort((a, b) => a.sortKey - b.sortKey);
  const selected = scored.slice(0, ROUND_TARGETS[3]);

  return selected.map((s, idx) => {
    let minRound: TournamentRound = 3;
    if (idx < ROUND_TARGETS[0]) minRound = 0;
    else if (idx < ROUND_TARGETS[1]) minRound = 1;
    else if (idx < ROUND_TARGETS[2]) minRound = 2;

    // Face directly inward toward the pitch (perpendicular to their sideline/endline,
    // biased slightly toward pitch center).
    const toCx = PITCH_BOUNDS.centerX - s.x;
    const toCz = PITCH_BOUNDS.centerZ - s.z;
    const len = Math.hypot(toCx, toCz) || 1;
    const faceX = -s.outX * 0.72 + (toCx / len) * 0.28;
    const faceZ = -s.outZ * 0.72 + (toCz / len) * 0.28;
    const homeYaw = Math.atan2(faceX, faceZ);

    return {
      id: idx,
      minRound,
      side: s.side,
      row: s.row,
      x: s.x,
      z: s.z,
      outX: s.outX,
      outZ: s.outZ,
      homeYaw,
    };
  });
}

interface BleacherAgent {
  seat: BleacherSeat;
  rig: Rig;
  cheerKind: CrowdCheerKind | null;
  cheerT: number;
  cheerDur: number;
  cheerDelay: number;
  phase: number;
  idlePose: number;
  cheerCount: number;
}

interface SpectatorAgent {
  slot: SpectatorSlot;
  rig: Rig;
  /** Current outdoor-local position. */
  x: number;
  z: number;
  yaw: number;
  /** Target position (home or temporary evasion retreat). */
  targetX: number;
  targetZ: number;
  /** Active evasion state. */
  evading: boolean;
  clearTimer: number;
  hopT: number; // 0..1 when hopping out of the way, -1 when idle
  hopPeak: number;
  stepPhase: number;
  /** Active cheer state. */
  cheerKind: CrowdCheerKind | null;
  cheerT: number;
  cheerDur: number;
  cheerDelay: number;
  /** Per-person personality variation. */
  phase: number;
  idlePose: number; // 0 = relaxed, 1 = slight lean / hands ready, 2 = casual sway
  height: number;
  evasionCount: number;
  cheerCount: number;
}

export class GkWarsCrowd {
  readonly group: THREE.Group;
  readonly slots: SpectatorSlot[];
  private readonly agents: SpectatorAgent[] = [];
  readonly bleacherSeats: BleacherSeat[];
  private readonly bleacherAgents: BleacherAgent[] = [];
  private currentRound: TournamentRound | null = null;

  constructor(deps: GkWarsCrowdDeps) {
    this.group = new THREE.Group();
    this.group.name = "gk-wars-tournament-crowd";
    this.group.position.set(deps.outFrame.origin.x, 0, deps.outFrame.origin.z);
    this.group.rotation.y = deps.outFrame.yaw;
    this.group.visible = false;

    this.slots = buildSpectatorSlots();

    const geo = new Geo(deps.trackGeo);
    const mats = new Map<number, THREE.Material>();
    const mat = (c: number) => {
      let m = mats.get(c);
      if (!m) {
        m = deps.trackMat(new THREE.MeshLambertMaterial({ color: c }));
        mats.set(c, m);
      }
      return m;
    };

    const rnd = mulberry(20261225);
    const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
    type Hair = Look["hair"];
    type Top = Look["top"];
    type Acc = Look["acc"];

    const makeLook = (child: boolean): Look => {
      const base: Look = {
        height: 1.62 + rnd() * 0.2,
        child: false,
        skin: pick(SKIN),
        hair: pick<Hair>(["short", "bob", "bun", "afro", "pony", "crop", "curls", "cap", "beanie"]),
        hairColor: pick(HAIRC),
        top: pick<Top>(["jacket", "sweater", "coat", "cardigan", "hoodie"]),
        topColor: pick(OUTFIT),
        inner: pick([0xefe4cf, 0xf6efe2, 0xd9c7a8, 0x3f5273]),
        bottom: rnd() < 0.22 ? "skirt" : "trousers",
        bottomColor: pick(BOTTOM),
        shoe: pick(SHOE),
        acc: pick<Acc>(["none", "none", "tote", "glasses", "scarf", "backpack"]),
        accColor: pick(OUTFIT),
        build: 0.94 + rnd() * 0.14,
      };
      if (!child) return base;
      return {
        ...base,
        height: 1.12 + rnd() * 0.16,
        child: true,
        top: pick<Top>(["hoodie", "sweater"]),
        bottom: "trousers",
        acc: pick<Acc>(["backpack", "none"]),
      };
    };

    // Bleacher spectators (Billy t732u): standing on the row treads, facing the pitch.
    this.bleacherSeats = buildBleacherSeats();
    for (const seat of this.bleacherSeats) {
      const look = makeLook(seat.row <= 1 && rnd() < 0.12);
      const rig = buildFigure(look, geo, mat, deps.shadowMat);
      rig.root.position.set(seat.x, seat.y, seat.z);
      rig.root.rotation.y = seat.yaw;
      rig.root.visible = false;
      this.group.add(rig.root);
      this.bleacherAgents.push({
        seat,
        rig,
        cheerKind: null,
        cheerT: 0,
        cheerDur: 0,
        cheerDelay: 0,
        phase: rnd() * Math.PI * 2,
        idlePose: Math.floor(rnd() * 3),
        cheerCount: 0,
      });
    }

    for (const slot of this.slots) {
      // Roughly 1 in 9 spectators is a kid (placed mostly in Row 1 so they can see the match!).
      const isChild = slot.row === 1 && rnd() < 0.14;
      const look = makeLook(isChild);
      const rig = buildFigure(look, geo, mat, deps.shadowMat);
      rig.root.position.set(slot.x, 0, slot.z);
      rig.root.rotation.y = slot.homeYaw;
      rig.root.visible = false;
      this.group.add(rig.root);

      this.agents.push({
        slot,
        rig,
        x: slot.x,
        z: slot.z,
        yaw: slot.homeYaw,
        targetX: slot.x,
        targetZ: slot.z,
        evading: false,
        clearTimer: 0,
        hopT: -1,
        hopPeak: 0.22,
        stepPhase: rnd() * Math.PI * 2,
        cheerKind: null,
        cheerT: 0,
        cheerDur: 0,
        cheerDelay: 0,
        phase: rnd() * Math.PI * 2,
        idlePose: Math.floor(rnd() * 3),
        height: look.height,
        evasionCount: 0,
        cheerCount: 0,
      });
    }
  }

  /** Set the active tournament round (0..3), or null to disperse/hide the tournament crowd. */
  setRound(round: TournamentRound | null): void {
    this.currentRound = round;
    if (round === null) {
      this.group.visible = false;
      for (const a of this.agents) {
        a.rig.root.visible = false;
        a.cheerKind = null;
        a.evading = false;
        a.hopT = -1;
      }
      for (const b of this.bleacherAgents) {
        b.rig.root.visible = false;
        b.cheerKind = null;
      }
      return;
    }

    this.group.visible = true;
    for (const a of this.agents) {
      const show = a.slot.minRound <= round;
      a.rig.root.visible = show;
      if (show) {
        a.x = a.slot.x;
        a.z = a.slot.z;
        a.targetX = a.slot.x;
        a.targetZ = a.slot.z;
        a.yaw = a.slot.homeYaw;
        a.evading = false;
        a.clearTimer = 0;
        a.hopT = -1;
        a.cheerKind = null;
        a.rig.root.position.set(a.x, 0, a.z);
        a.rig.root.rotation.y = a.yaw;
        a.rig.body.position.y = 0;
        a.rig.shadow.scale.setScalar(1);
      }
    }
    for (const b of this.bleacherAgents) {
      const show = b.seat.minRound <= round;
      b.rig.root.visible = show;
      b.cheerKind = null;
      if (show) {
        b.rig.root.position.set(b.seat.x, b.seat.y, b.seat.z);
        b.rig.root.rotation.y = b.seat.yaw;
        b.rig.body.position.y = 0;
        b.rig.shadow.scale.setScalar(1);
      }
    }
  }

  getRound(): TournamentRound | null {
    return this.currentRound;
  }

  isActive(): boolean {
    return this.currentRound !== null;
  }

  activeCount(): number {
    if (this.currentRound === null) return 0;
    let n = 0;
    for (const a of this.agents) if (a.slot.minRound <= this.currentRound) n++;
    for (const b of this.bleacherAgents) if (b.seat.minRound <= this.currentRound) n++;
    return n;
  }

  /** Visible spectators standing on the bleacher rows for the current round. */
  bleacherCount(): number {
    if (this.currentRound === null) return 0;
    let n = 0;
    for (const b of this.bleacherAgents) if (b.seat.minRound <= this.currentRound) n++;
    return n;
  }

  /** Visible spectators standing around the field perimeter for the current round. */
  perimeterCount(): number {
    if (this.currentRound === null) return 0;
    let n = 0;
    for (const a of this.agents) if (a.slot.minRound <= this.currentRound) n++;
    return n;
  }

  /** Trigger a crowd cheer reaction on a save, goal, or full-time win. */
  triggerCheer(kind: CrowdCheerKind, pos: { x: number; z: number }): void {
    if (this.currentRound === null) return;
    const isFinal = this.currentRound === 3;
    for (const a of this.agents) {
      if (a.slot.minRound > this.currentRound) continue;
      const d = Math.hypot(a.x - pos.x, a.z - pos.z);
      if (kind === "save") {
        // Spectators near the saving goal + ~50% of the rest cheer a big save.
        if (d > 19 && ((a.slot.id * 7) % 10) >= 5) continue;
      }
      // Don't downgrade an active win cheer into a shorter save cheer.
      if (a.cheerKind === "win" && kind !== "win") continue;

      const waveDelay = Math.min(0.28, d * 0.008) + ((a.slot.id * 13) % 7) * 0.025;
      a.cheerKind = kind;
      a.cheerDelay = waveDelay;
      a.cheerT = 0;
      if (kind === "save") {
        a.cheerDur = 1.15 + ((a.slot.id * 5) % 4) * 0.12;
      } else if (kind === "goal") {
        a.cheerDur = (isFinal ? 2.6 : 2.1) + ((a.slot.id * 5) % 5) * 0.15;
      } else {
        a.cheerDur = (isFinal ? 5.2 : 3.8) + ((a.slot.id * 5) % 5) * 0.25;
      }
      a.cheerCount++;
    }
    for (const b of this.bleacherAgents) {
      if (b.seat.minRound > this.currentRound) continue;
      const d = Math.hypot(b.seat.x - pos.x, b.seat.z - pos.z);
      if (kind === "save") {
        if (d > 19 && ((b.seat.id * 7) % 10) >= 5) continue;
      }
      if (b.cheerKind === "win" && kind !== "win") continue;
      b.cheerDelay = Math.min(0.28, d * 0.008) + ((b.seat.id * 13) % 7) * 0.025;
      b.cheerKind = kind;
      b.cheerT = 0;
      if (kind === "save") b.cheerDur = 1.15 + ((b.seat.id * 5) % 4) * 0.12;
      else if (kind === "goal") b.cheerDur = (isFinal ? 2.6 : 2.1) + ((b.seat.id * 5) % 5) * 0.15;
      else b.cheerDur = (isFinal ? 5.2 : 3.8) + ((b.seat.id * 5) % 5) * 0.25;
      b.cheerCount++;
    }
  }

  /** Per-frame update: ball/keeper evasion hop-slide, ball tracking, and cheering animation. */
  update(dt: number, t: number, field: CrowdFieldState): void {
    if (this.currentRound === null) return;
    const stepDt = Math.min(0.05, Math.max(0.0001, dt));
    const round = this.currentRound;
    const focus = field.focus;

    for (const a of this.agents) {
      if (a.slot.minRound > round) continue;

      // 1. Check all balls and keepers (plus short velocity lookahead) for evasion.
      let threatX = 0;
      let threatZ = 0;
      let closestDist = Infinity;
      let closestTrigger = 0;

      const checkThreat = (th: CrowdThreat, triggerR: number) => {
        const bx = th.x + th.vx * LOOKAHEAD_S;
        const bz = th.z + th.vz * LOOKAHEAD_S;
        // Check against both the spectator's home spot and current spot so they stay out of the way
        // until the threat has fully passed.
        const segCur = distToSegmentSq(a.x, a.z, th.x, th.z, bx, bz);
        const segHome = distToSegmentSq(a.slot.x, a.slot.z, th.x, th.z, bx, bz);
        const dCur = Math.sqrt(segCur.d2);
        const dHome = Math.sqrt(segHome.d2);
        const dMin = Math.min(dCur, dHome);
        const thresh = a.evading ? triggerR + 0.55 : triggerR;
        if (dMin < thresh && dMin < closestDist) {
          closestDist = dMin;
          closestTrigger = triggerR;
          if (dCur <= dHome) {
            threatX = segCur.cx;
            threatZ = segCur.cz;
          } else {
            threatX = segHome.cx;
            threatZ = segHome.cz;
          }
        }
      };

      for (const b of field.balls) checkThreat(b, BALL_TRIGGER_R);
      for (const k of field.keepers) checkThreat(k, KEEPER_TRIGGER_R);

      if (closestDist < Infinity) {
        // Compute outward + away-from-threat retreat point.
        let awayX = a.slot.x - threatX;
        let awayZ = a.slot.z - threatZ;
        const awayLen = Math.hypot(awayX, awayZ);
        if (awayLen > 0.05) {
          awayX /= awayLen;
          awayZ /= awayLen;
        } else {
          awayX = a.slot.outX;
          awayZ = a.slot.outZ;
        }

        // Strongly bias away from the pitch so spectators never hop onto the field.
        let dirX = a.slot.outX * 0.78 + awayX * 0.45;
        let dirZ = a.slot.outZ * 0.78 + awayZ * 0.45;
        // Guarantee positive outward dot product.
        const outDot = dirX * a.slot.outX + dirZ * a.slot.outZ;
        if (outDot < 0.45) {
          dirX = a.slot.outX * 0.85 + awayX * 0.25;
          dirZ = a.slot.outZ * 0.85 + awayZ * 0.25;
        }
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        dirX /= dirLen;
        dirZ /= dirLen;

        const urgency = Math.max(0, Math.min(1, 1 - closestDist / Math.max(0.5, closestTrigger)));
        const retreatDist = MIN_RETREAT_M + urgency * (MAX_RETREAT_M - MIN_RETREAT_M);
        const clamped = clampClearOfProps(
          a.slot.x + dirX * retreatDist,
          a.slot.z + dirZ * retreatDist,
          a.slot.outX,
          a.slot.outZ,
        );

        a.targetX = clamped.x;
        a.targetZ = clamped.z;
        a.clearTimer = SETTLE_DELAY_S;

        if (!a.evading) {
          a.evading = true;
          a.hopT = 0;
          a.hopPeak = 0.18 + urgency * 0.10;
          a.evasionCount++;
        }
      } else if (a.evading) {
        a.clearTimer -= stepDt;
        if (a.clearTimer <= 0) {
          a.evading = false;
          a.targetX = a.slot.x;
          a.targetZ = a.slot.z;
        }
      }

      // 2. Move toward targetX/targetZ smoothly (fast crisp slide when evading, calm step when returning).
      const dx = a.targetX - a.x;
      const dz = a.targetZ - a.z;
      const dist = Math.hypot(dx, dz);
      const speed = a.evading ? EVADE_SPEED : RETURN_SPEED;
      let moveFrac = 0;
      if (dist > 0.01) {
        const step = Math.min(dist, speed * stepDt);
        const candX = a.x + (dx / dist) * step;
        const candZ = a.z + (dz / dist) * step;
        const next = clampClearOfProps(candX, candZ, a.slot.outX, a.slot.outZ);
        // Cap per-frame displacement so bench-sliding stays silky smooth with zero snaps.
        const mx = next.x - a.x;
        const mz = next.z - a.z;
        const mLen = Math.hypot(mx, mz);
        const maxM = EVADE_SPEED * stepDt * 1.15;
        if (mLen > maxM && mLen > 1e-6) {
          a.x += (mx / mLen) * maxM;
          a.z += (mz / mLen) * maxM;
        } else {
          a.x = next.x;
          a.z = next.z;
        }
        moveFrac = Math.min(1, step / (speed * stepDt));
        a.stepPhase += step * 5.2;
      }
      a.rig.root.position.set(a.x, 0, a.z);

      // 3. Facing & head tracking toward the live ball (clamped near home pitch-facing yaw).
      let desiredYaw = a.slot.homeYaw;
      let headYaw = 0;
      if (focus) {
        const toBallYaw = Math.atan2(focus.x - a.x, focus.z - a.z);
        const delta = angDiff(toBallYaw, a.slot.homeYaw);
        const clampedDelta = Math.max(-0.55, Math.min(0.55, delta));
        desiredYaw = a.slot.homeYaw + clampedDelta * 0.55;
        headYaw = Math.max(-0.42, Math.min(0.42, delta - clampedDelta * 0.55));
      }
      const turn = angDiff(desiredYaw, a.yaw);
      a.yaw += Math.max(-4.5 * stepDt, Math.min(4.5 * stepDt, turn));
      a.rig.root.rotation.y = a.yaw;
      a.rig.head.rotation.y = headYaw;

      // 4. Advance evasion hop & cheer timers.
      let hopY = 0;
      let hopActive = false;
      if (a.hopT >= 0) {
        a.hopT += stepDt / 0.34;
        if (a.hopT >= 1) {
          a.hopT = -1;
        } else {
          hopActive = true;
          hopY = Math.sin(Math.PI * a.hopT) * a.hopPeak;
        }
      }

      let cheering = false;
      let cheerEnv = 0;
      if (a.cheerKind !== null) {
        if (a.cheerDelay > 0) {
          a.cheerDelay -= stepDt;
        } else {
          a.cheerT += stepDt;
          if (a.cheerT >= a.cheerDur) {
            a.cheerKind = null;
          } else {
            cheering = true;
            const p = a.cheerT / a.cheerDur;
            const fadeIn = Math.min(1, a.cheerT / 0.14);
            const fadeOut = Math.min(1, (1 - p) / 0.22);
            cheerEnv = fadeIn * fadeOut;
          }
        }
      }

      // 5. Pose body, legs, arms, and contact shadow.
      const rig = a.rig;
      if (hopActive) {
        // Crisp evasion hop: lift off ground, tuck knees slightly, arms out for balance.
        rig.body.position.y = hopY;
        rig.torso.rotation.x = 0.08;
        rig.torso.rotation.z = Math.sin(a.hopT * Math.PI) * 0.07;
        rig.hips[0].rotation.x = -0.32 * Math.sin(Math.PI * a.hopT);
        rig.hips[1].rotation.x = -0.22 * Math.sin(Math.PI * a.hopT);
        rig.shoulders[0].rotation.x = -0.45;
        rig.shoulders[1].rotation.x = -0.45;
        rig.shoulders[0].rotation.z = -0.38;
        rig.shoulders[1].rotation.z = 0.38;
        rig.shadow.scale.setScalar(Math.max(0.68, 1 - hopY * 1.1));
      } else if (cheering && !a.evading) {
        // Celebratory cheer: arms raised in a V, lively bounce/hops on goals & wins!
        const intensity = a.cheerKind === "win" ? 1.0 : a.cheerKind === "goal" ? 0.88 : 0.52;
        const bounceFreq = a.cheerKind === "win" ? 11.5 : a.cheerKind === "goal" ? 10.0 : 7.5;
        const bounce = Math.max(0, Math.sin(a.cheerT * bounceFreq + a.phase));
        const jumpY =
          a.cheerKind === "save"
            ? bounce * 0.045 * cheerEnv
            : bounce * (a.cheerKind === "win" ? 0.16 : 0.13) * cheerEnv;

        rig.body.position.y = jumpY;
        rig.torso.rotation.x = -0.06 * intensity * cheerEnv;
        rig.torso.rotation.z = Math.sin(a.cheerT * 6.5 + a.phase) * 0.05 * intensity * cheerEnv;
        const armRaise = -(1.45 + 1.25 * intensity) * cheerEnv; // -2.7 rad = arms up high
        const pump = Math.sin(a.cheerT * bounceFreq + a.phase) * 0.22 * intensity * cheerEnv;
        rig.shoulders[0].rotation.x = armRaise + pump;
        rig.shoulders[1].rotation.x = armRaise - pump * 0.7;
        rig.shoulders[0].rotation.z = -0.07 - 0.32 * intensity * cheerEnv;
        rig.shoulders[1].rotation.z = 0.07 + 0.32 * intensity * cheerEnv;
        rig.hips[0].rotation.x = -bounce * 0.16 * intensity * cheerEnv;
        rig.hips[1].rotation.x = -bounce * 0.16 * intensity * cheerEnv;
        rig.shadow.scale.setScalar(Math.max(0.75, 1 - jumpY * 1.1));
      } else {
        // Calm watching / stepping-back posture.
        const walkSwing = dist > 0.03 ? Math.sin(a.stepPhase) * 0.36 * moveFrac : 0;
        const sway = Math.sin(t * 1.15 + a.phase);
        const breathe = Math.sin(t * 2.1 + a.phase) * 0.008;
        rig.body.position.y = Math.abs(walkSwing) * 0.025 + Math.max(0, breathe);
        rig.torso.rotation.x = a.idlePose === 1 ? 0.04 : 0.01;
        rig.torso.rotation.z = sway * 0.022;
        rig.hips[0].rotation.x = walkSwing;
        rig.hips[1].rotation.x = -walkSwing;
        rig.shoulders[0].rotation.x = -walkSwing * 0.6 - (a.idlePose === 1 ? 0.14 : 0.04);
        rig.shoulders[1].rotation.x = walkSwing * 0.6 - (a.idlePose === 2 ? 0.12 : 0.04);
        rig.shoulders[0].rotation.z = -0.07;
        rig.shoulders[1].rotation.z = 0.07;
        rig.shadow.scale.setScalar(1);
      }
    }

    // Bleacher spectators stay on their seats: sway / cheer in place only (never hop off the row
    // or jump, so feet stay flush on the tread and nobody clips a neighbour).
    for (const b of this.bleacherAgents) {
      if (b.seat.minRound > round) continue;
      const rig = b.rig;
      let cheering = false;
      let cheerEnv = 0;
      if (b.cheerKind !== null) {
        if (b.cheerDelay > 0) {
          b.cheerDelay -= stepDt;
        } else {
          b.cheerT += stepDt;
          if (b.cheerT >= b.cheerDur) b.cheerKind = null;
          else {
            cheering = true;
            const p = b.cheerT / b.cheerDur;
            cheerEnv = Math.min(1, b.cheerT / 0.14) * Math.min(1, (1 - p) / 0.22);
          }
        }
      }
      rig.root.position.set(b.seat.x, b.seat.y, b.seat.z);
      rig.body.position.y = 0;
      if (cheering) {
        const intensity = b.cheerKind === "win" ? 1.0 : b.cheerKind === "goal" ? 0.88 : 0.52;
        const pump = Math.sin(b.cheerT * 9.0 + b.phase) * 0.22 * intensity * cheerEnv;
        const armRaise = -(1.45 + 1.25 * intensity) * cheerEnv;
        rig.torso.rotation.x = -0.05 * intensity * cheerEnv;
        rig.torso.rotation.z = Math.sin(b.cheerT * 6.5 + b.phase) * 0.05 * intensity * cheerEnv;
        rig.shoulders[0].rotation.x = armRaise + pump;
        rig.shoulders[1].rotation.x = armRaise - pump * 0.7;
        rig.shoulders[0].rotation.z = -0.07 - 0.32 * intensity * cheerEnv;
        rig.shoulders[1].rotation.z = 0.07 + 0.32 * intensity * cheerEnv;
      } else {
        const sway = Math.sin(t * 1.15 + b.phase);
        rig.torso.rotation.x = b.idlePose === 1 ? 0.04 : 0.01;
        rig.torso.rotation.z = sway * 0.022;
        rig.shoulders[0].rotation.x = -(b.idlePose === 1 ? 0.14 : 0.04);
        rig.shoulders[1].rotation.x = -(b.idlePose === 2 ? 0.12 : 0.04);
        rig.shoulders[0].rotation.z = -0.07;
        rig.shoulders[1].rotation.z = 0.07;
      }
      rig.hips[0].rotation.x = 0;
      rig.hips[1].rotation.x = 0;
      rig.shadow.scale.setScalar(1);
      if (focus) {
        const delta = angDiff(Math.atan2(focus.x - b.seat.x, focus.z - b.seat.z), b.seat.yaw);
        rig.head.rotation.y = Math.max(-0.5, Math.min(0.5, delta));
      } else {
        rig.head.rotation.y = 0;
      }
    }
  }

  /** Inspection snapshot for headless simulation audits and debugging. */
  getAuditState(): {
    round: TournamentRound | null;
    activeCount: number;
    spectators: {
      id: number;
      side: CrowdSide;
      row: 1 | 2;
      x: number;
      z: number;
      homeX: number;
      homeZ: number;
      y: number;
      evading: boolean;
      evasionCount: number;
      cheerCount: number;
    }[];
  } {
    const r = this.currentRound;
    const spectators = [];
    if (r !== null) {
      for (const a of this.agents) {
        if (a.slot.minRound > r) continue;
        spectators.push({
          id: a.slot.id,
          side: a.slot.side,
          row: a.slot.row,
          x: a.x,
          z: a.z,
          homeX: a.slot.x,
          homeZ: a.slot.z,
          y: a.rig.body.position.y,
          evading: a.evading,
          evasionCount: a.evasionCount,
          cheerCount: a.cheerCount,
        });
      }
    }
    return {
      round: r,
      activeCount: spectators.length,
      spectators,
    };
  }
}
