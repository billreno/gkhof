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

export interface MatchHudSnapshot {
  stateA: TeamMatchState;
  stateB: TeamMatchState;
  playByPlay: string;
  deficitSide: "A" | "B" | null;
  deficitPlayerName: string | null;
  finished: boolean;
  winner: GkTeam | null;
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
/** Uniform warm ivory / limestone mannequin finish (no skin tones, no hair). */
const MANNEQUIN = 0xe9e1d2;

type Chase = {
  active: boolean;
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
};

type KeeperMesh = {
  root: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group; // hip pivot
  legR: THREE.Group; // hip pivot
  shirtMat: THREE.MeshBasicMaterial;
  shortsMat: THREE.MeshBasicMaterial;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  homeX: number;
  homeZ: number;
  curX: number;
  curZ: number;
  divePhase: number;
  diveDir: number;
  outOfPlay: boolean;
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
};

type Flight = {
  from: THREE.Vector3;
  to: THREE.Vector3;
  apex: number; // extra height at mid-flight (parabola)
  dur: number;
  t: number;
  roll?: { dir: THREE.Vector3; dist: number; bounce: number };
  onDone: () => void;
};

function makeBallTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 64;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#faf8f0";
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = "#222";
  for (const [x, y] of [
    [16, 20],
    [48, 42],
    [82, 18],
    [110, 44],
    [32, 54],
    [96, 54],
  ]) {
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawRoleBadge(cv: HTMLCanvasElement, role: Role111, lastName: string, bgHex: string) {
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
  g.fillText(role + " · " + short, cv.width / 2, cv.height / 2 + 1);
}

function lastNameOf(fullName: string): string {
  const cleaned = fullName.replace(/\s*\([^)]*\)/g, "").trim();
  const parts = cleaned.split(/\s+/);
  return parts[parts.length - 1] || cleaned;
}

function buildKeeperMesh(kitPrimary: number, kitSecondary: number, number: number): KeeperMesh {
  const root = new THREE.Group();
  root.scale.setScalar(KEEPER_SCALE);

  // Ambiguous sculptural mannequin: uniform ivory stone for head, neck, arms & legs.
  const stoneMat = new THREE.MeshBasicMaterial({ color: MANNEQUIN });
  const shirtMat = new THREE.MeshBasicMaterial({ color: kitPrimary });
  const shortsMat = new THREE.MeshBasicMaterial({ color: kitSecondary });
  const sockMat = new THREE.MeshBasicMaterial({ color: kitSecondary });
  const gloveMat = new THREE.MeshBasicMaterial({ color: 0xf7f5ee });
  const shoeMat = new THREE.MeshBasicMaterial({ color: 0x1a1816 });

  const body = new THREE.Group();
  root.add(body);

  // Each leg hangs straight DOWN from its own hip pivot (top of the thigh locked to
  // the hip/shorts), so the stride swings forward/back around the hip joint.
  const HIP_Y = 0.56;
  const mkLeg = (sx: number) => {
    const hip = new THREE.Group();
    hip.position.set(sx, HIP_Y, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.26, 8), stoneMat);
    thigh.position.y = -0.13;
    hip.add(thigh);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.28, 8), sockMat);
    sock.position.y = -0.39;
    hip.add(sock);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.18), shoeMat);
    shoe.position.set(0, -0.53, 0.03);
    hip.add(shoe);
    return hip;
  };
  const legL = mkLeg(-0.085);
  const legR = mkLeg(0.085);

  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.24, 10), shortsMat);
  shorts.position.y = 0.62;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.48, 10), shirtMat);
  torso.position.y = 0.96;
  torso.scale.set(1.05, 1, 0.72);

  // Jersey number plate on the chest.
  const numCv = document.createElement("canvas");
  numCv.width = 64;
  numCv.height = 64;
  const ng = numCv.getContext("2d")!;
  ng.fillStyle = "#" + kitSecondary.toString(16).padStart(6, "0");
  ng.font = "700 52px Montserrat, sans-serif";
  ng.textAlign = "center";
  ng.textBaseline = "middle";
  ng.fillText(String(number), 32, 35);
  const numTex = new THREE.CanvasTexture(numCv);
  numTex.colorSpace = THREE.SRGBColorSpace;
  const numPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.17, 0.17),
    new THREE.MeshBasicMaterial({ map: numTex, transparent: true, depthWrite: false }),
  );
  numPlate.position.set(0, 1.0, 0.104);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8), stoneMat);
  neck.position.y = 1.225;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), stoneMat);
  head.position.y = 1.32;
  head.scale.set(0.95, 1.08, 0.98);

  const makeArm = (sx: -1 | 1) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.2, 1.14, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.13, 8), shirtMat);
    sleeve.position.y = -0.06;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.32, 8), stoneMat);
    arm.position.y = -0.28;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), gloveMat);
    glove.position.y = -0.44;
    glove.scale.set(1, 1.2, 0.8);
    piv.add(sleeve, arm, glove);
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  body.add(legL, legR, shorts, torso, numPlate, neck, head, armL, armR);

  // Floating role + surname sprite above keeper
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 256;
  labelCanvas.height = 56;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
  );
  sprite.position.set(0, 1.72, 0);
  sprite.scale.set(1.5, 0.34, 1);
  sprite.renderOrder = 10;
  root.add(sprite);

  return {
    root,
    body,
    armL,
    armR,
    legL,
    legR,
    shirtMat,
    shortsMat,
    labelCanvas,
    labelTex,
    homeX: 0,
    homeZ: 0,
    curX: 0,
    curZ: 0,
    divePhase: 0,
    diveDir: 1,
    outOfPlay: false,
  };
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
 */
export class GkWarsMatch3D {
  readonly group: THREE.Group;
  private readonly pitchGroup: THREE.Group;
  private readonly outFrame: OutdoorFrame;
  private readonly ball: THREE.Mesh;
  private readonly chaseBall: THREE.Mesh;
  private readonly spareBall: THREE.Mesh;
  private keepersA: KeeperMesh[] = [];
  private keepersB: KeeperMesh[] = [];

  private stateA!: TeamMatchState;
  private stateB!: TeamMatchState;
  private speed = 1;
  private active = false;
  private finished = false;
  private winner: GkTeam | null = null;
  private playByPlay = "Teams taking the pitch in 1-1-1 formation...";
  private onHudUpdate: ((snap: MatchHudSnapshot) => void) | null = null;

  private rallyQueue: RallyAction[] = [];
  private currentAction: RallyAction | null = null;
  private pointWinnerPending: Side = "A";
  private deficitSide: Side | null = null;
  private deficitPlayerName: string | null = null;

  // Sequencing
  private pending: { t: number; fn: () => void }[] = [];
  private flight: Flight | null = null;
  private ballHolder: { side: Side; idx: number; mode: "HANDS" | "FEET" } | null = null;
  private ballVisibleMain = true;
  private kickoffPending = false;
  private chases: Chase[] = [];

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

    const ballGeo = new THREE.SphereGeometry(BALL_R, 18, 14);
    const ballMat = new THREE.MeshBasicMaterial({ map: makeBallTexture() });
    this.ball = new THREE.Mesh(ballGeo, ballMat);
    this.ball.position.set(0, BALL_R, 0);
    this.pitchGroup.add(this.ball);

    // The shanked ball, left lying where it went out while its shooter retrieves it.
    this.chaseBall = new THREE.Mesh(ballGeo, ballMat);
    this.chaseBall.visible = false;
    this.pitchGroup.add(this.chaseBall);

    // Spare ball from the ball supply behind the defending goal, rolled in after a miss.
    this.spareBall = new THREE.Mesh(ballGeo, ballMat);
    this.spareBall.visible = false;
    this.pitchGroup.add(this.spareBall);
  }

  isActive(): boolean {
    return this.active;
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
    this.stateA = createTeamMatchState(teamA);
    this.stateB = createTeamMatchState(teamB);
    this.onHudUpdate = onHudUpdate;
    this.active = true;
    this.finished = false;
    this.winner = null;
    this.deficitSide = null;
    this.deficitPlayerName = null;
    this.pending = [];
    this.flight = null;
    this.chases = [];
    this.ballHolder = null;
    this.chaseBall.visible = false;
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

    this.refreshKeeperLabels();
    this.playByPlay = "Kickoff! " + teamA.name + " vs " + teamB.name + " — First to 5 points (1-1-1 Goalkeeper Wars).";
    this.ball.position.set(0, BALL_R, 0);
    this.scheduleNextPoint();
    this.kickoffPending = true;
    this.after(0.8, () => this.beginNextAction());
    this.emitHud();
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
    for (const c of this.chases) {
      const k = this.list(c.side)[c.idx];
      k.outOfPlay = false;
    }
    this.chases = [];
    this.chaseBall.visible = false;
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
      }
    }
    this.ball.position.set(0, BALL_R, 0);
    this.deficitSide = null;
    this.deficitPlayerName = null;

    const pA = pointWinProbabilityForRatings(this.stateA.team.overallRating, this.stateB.team.overallRating);
    while (this.stateA.score < 5 && this.stateB.score < 5) {
      if (Math.random() < pA) this.stateA.score += 1;
      else this.stateB.score += 1;
      if (this.stateA.score < 5 && this.stateB.score < 5) {
        applyPostPointSubstitution(this.stateA);
        applyPostPointSubstitution(this.stateB);
      }
    }
    this.refreshKeeperLabels();
    this.finished = true;
    this.winner = this.stateA.score >= 5 ? this.stateA.team : this.stateB.team;
    this.playByPlay = "Final score (skipped ahead): " + this.stateA.team.name + " " + this.stateA.score + "\u2013" + this.stateB.score + " " + this.stateB.team.name + ". " + this.winner.name + " wins!";
    this.emitHud();
  }

  stopMatch(): void {
    this.active = false;
    this.group.visible = false;
    this.clearKeepers();
  }

  private clearKeepers(): void {
    for (const k of [...this.keepersA, ...this.keepersB]) {
      this.pitchGroup.remove(k.root);
    }
    this.keepersA = [];
    this.keepersB = [];
    this.chaseBall.visible = false;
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
  private availableIdx(side: Side, prefer: number): number {
    const l = this.list(side);
    if (!l[prefer].outOfPlay) return prefer;
    for (let i = 0; i < 3; i++) if (!l[i].outOfPlay) return i;
    return prefer;
  }

  private scheduleNextPoint(): void {
    const pA = pointWinProbabilityForRatings(
      this.stateA.team.overallRating,
      this.stateB.team.overallRating,
    );
    this.pointWinnerPending = Math.random() < pA ? "A" : "B";

    const totalShots = 2 + Math.floor(Math.random() * 3);
    const startSide: Side =
      totalShots % 2 === 1
        ? this.pointWinnerPending
        : this.pointWinnerPending === "A"
          ? "B"
          : "A";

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
    next.saverIdx = this.availableIdx(this.other(next.side), next.saverIdx) as 0 | 1 | 2;

    const actor = this.list(next.side)[next.actorIdx];
    const startPrep = () => {
      this.ballHolder = { side: next.side, idx: next.actorIdx, mode: next.kind === "HOLD_THROW" ? "HANDS" : "FEET" };
      this.prepT = 0;
      this.phase = "PREP";
      const st = this.state(next.side);
      const actorName = st.onField[next.actorIdx].player.name;
      const role = st.onField[next.actorIdx].role;
      this.playByPlay =
        next.kind === "HOLD_THROW"
          ? actorName + " (" + role + ") holds the ball planted — winds up to throw!"
          : actorName + " (" + role + ") drops the ball to her feet and dribbles into space...";
      this.emitHud();
    };

    // Deliver the ball to the actor without teleporting.
    const h = this.ballHolder;
    if (this.kickoffPending) {
      this.kickoffPending = false;
      // Kickoff: the centre ball rolls to the first attacker.
      this.phase = "PASS";
      const to = this.holdPoint(next.side, next.actorIdx, next.kind === "HOLD_THROW" ? "HANDS" : "FEET");
      this.startFlight(this.ball.position.clone(), to, M(0.0), 0.9, undefined, startPrep, true);
    } else if (h && h.side === next.side && h.idx === next.actorIdx) {
      startPrep();
    } else if (h) {
      // Pass / roll from the current holder (teammate, or the opposing keeper after a save/goal) to the actor.
      this.phase = "PASS";
      const from = this.ball.position.clone();
      this.ballHolder = null;
      const mode = next.kind === "HOLD_THROW" ? "HANDS" : "FEET";
      const to = this.holdPoint(next.side, next.actorIdx, mode);
      const ground = mode === "FEET";
      this.startFlight(from, to, ground ? 0 : M(0.9), 0.85, ground ? { dir: new THREE.Vector3(), dist: 0, bounce: 0 } : undefined, startPrep, ground);
      void actor;
    } else {
      startPrep();
    }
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
    this.flight = { from: from.clone(), to: to.clone(), apex, dur, t: 0, roll, onDone };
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

    // Standing keepers: legs hang straight, feet flat. Runners re-apply their stride below.
    for (const k of [...this.keepersA, ...this.keepersB]) {
      k.legL.rotation.set(0, 0, 0);
      k.legR.rotation.set(0, 0, 0);
    }
    this.updateChases(dt, t);

    // Keeper dive recoveries & idle stances
    for (const k of [...this.keepersA, ...this.keepersB]) {
      if (k.divePhase > 0) {
        k.divePhase = Math.max(0, k.divePhase - dt * 1.9);
        const p = Math.sin(k.divePhase * Math.PI);
        k.body.rotation.x = k.diveDir * p * 1.05;
        k.body.position.y = p * 0.25;
        k.armL.rotation.z = -p * 1.4;
        k.armR.rotation.z = p * 1.4;
      } else {
        k.body.rotation.x *= 0.85;
        k.body.position.y *= 0.85;
        k.armL.rotation.z *= 0.85;
        k.armR.rotation.z *= 0.85;
      }
    }

    // Ball flight
    if (this.flight) {
      const f = this.flight;
      f.t += dt;
      const u = Math.min(1, f.t / f.dur);
      this.ball.position.lerpVectors(f.from, f.to, f.roll && f.apex === 0 ? u : u);
      if (f.apex > 0) this.ball.position.y += Math.sin(u * Math.PI) * f.apex;
      if (f.roll && f.roll.bounce > 0) this.ball.position.y = BALL_R + Math.abs(Math.sin(u * Math.PI * 3)) * f.roll.bounce * (1 - u);
      this.ball.rotation.x += dt * 9;
      if (u >= 1) {
        this.flight = null;
        f.onDone();
      }
    } else if (this.ballHolder) {
      const hp = this.holdPoint(this.ballHolder.side, this.ballHolder.idx, this.ballHolder.mode);
      // Follow smoothly (no snapping) if the holder moves.
      this.ball.position.lerp(hp, Math.min(1, dt * 14));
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

    if (this.finished) return;
    const act = this.currentAction;
    if (!act || this.phase !== "PREP") {
      this.returnHome(dt);
      return;
    }

    const actor = this.list(act.side)[act.actorIdx];
    const dir = this.dirOf(act.side);
    this.prepT += dt;
    const prepDur = act.kind === "HOLD_THROW" ? 0.72 : 1.05;
    const u = Math.min(1, this.prepT / prepDur);
    if (act.kind === "HOLD_THROW") {
      actor.armR.rotation.x = -u * 2.1;
      const hp = this.holdPoint(act.side, act.actorIdx, "HANDS");
      this.ball.position.set(hp.x, hp.y + u * M(0.45), hp.z);
    } else {
      const stepX = actor.homeX + dir * Math.sin(u * Math.PI * 0.85) * 2.0;
      const stepZ = actor.homeZ + Math.sin(u * Math.PI * 1.5) * 1.15;
      actor.curX = this.clampHalf(act.side, stepX);
      actor.curZ = stepZ;
      actor.root.position.set(actor.curX, 0, actor.curZ);
      actor.legL.rotation.x = Math.sin(t * 14) * 0.42;
      actor.legR.rotation.x = -Math.sin(t * 14) * 0.42;
      const fp = this.holdPoint(act.side, act.actorIdx, "FEET");
      this.ball.position.copy(fp);
    }
    this.returnHome(dt, actor);

    if (this.prepT >= prepDur) {
      actor.armR.rotation.x = 0;
      actor.legL.rotation.set(0, 0, 0);
      actor.legR.rotation.set(0, 0, 0);
      this.launchShot(act);
    }
  }

  private clampHalf(side: Side, x: number): number {
    return side === "A" ? Math.min(x, -HALF_MARGIN) : Math.max(x, HALF_MARGIN);
  }

  private returnHome(dt: number, except?: KeeperMesh): void {
    for (const side of ["A", "B"] as const) {
      for (const k of this.list(side)) {
        if (k === except || k.outOfPlay) continue;
        k.curX += (k.homeX - k.curX) * Math.min(1, dt * 4.5);
        k.curZ += (k.homeZ - k.curZ) * Math.min(1, dt * 4.5);
        k.curX = this.clampHalf(side, k.curX);
        k.root.position.set(k.curX, 0, k.curZ);
      }
    }
  }

  private launchShot(act: RallyAction): void {
    this.phase = "FLIGHT";
    const dir = this.dirOf(act.side);
    const goalX = dir * (GOAL_LINE + 0.1);
    const saver = this.list(this.other(act.side))[act.saverIdx];
    const from = this.ball.position.clone();
    this.ballHolder = null;
    this.shotClock = 0;
    this.shotDiveDone = false;

    if (act.outcome === "SAVE") {
      const to = new THREE.Vector3(saver.homeX + dir * M(0.3), Math.max(BALL_R, act.targetY * 0.8), THREE.MathUtils.clamp(act.targetZ, -GOAL_HALF_W, GOAL_HALF_W));
      this.startFlight(from, to, act.kind === "HOLD_THROW" ? M(1.2) : M(0.8), 0.72, undefined, () => this.resolveShot(act));
    } else if (act.outcome === "GOAL") {
      // Through the goal mouth into the net.
      const to = new THREE.Vector3(goalX + dir * M(1.1), Math.min(act.targetY, CROSSBAR - M(0.25)), act.targetZ);
      this.startFlight(from, to, act.kind === "HOLD_THROW" ? M(1.0) : M(0.6), 0.72, undefined, () => this.resolveShot(act));
    } else if (act.missKind === "OVER") {
      // Clearly over the crossbar, then drops and bounces out past the endline.
      const cross = new THREE.Vector3(goalX, act.targetY, act.targetZ);
      this.startFlight(from, cross, M(0.3), 0.62, undefined, () => {
        const land = new THREE.Vector3(act.landX!, BALL_R, act.landZ!);
        this.startFlight(cross, land, M(0.2), 0.55, undefined, () => this.rollOut(act, land));
      });
    } else {
      // Clearly wide of the post, then rolls on past the endline.
      const beside = new THREE.Vector3(goalX, Math.max(BALL_R, act.targetY), act.targetZ);
      this.startFlight(from, beside, act.kind === "HOLD_THROW" ? M(0.6) : M(0.3), 0.66, undefined, () => {
        const land = new THREE.Vector3(act.landX!, BALL_R, act.landZ!);
        this.startFlight(beside, land, 0, 0.6, { dir: new THREE.Vector3(), dist: 0, bounce: M(0.25) }, () => this.resolveShot(act));
      });
    }
  }

  private shotClock = 0;
  private shotDiveDone = false;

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

    if (act.outcome === "SAVE") {
      saver.divePhase = 1;
      saver.diveDir = act.targetZ >= saver.curZ ? 1 : -1;
      this.ballHolder = { side: defSide, idx: act.saverIdx, mode: "HANDS" };
      this.playByPlay = "SAVE! " + saverName + " dives and denies " + actorName + "!";
      this.emitHud();
      this.after(0.5, () => this.beginNextAction());
    } else if (act.outcome === "MISS_CHASE") {
      const sev = act.missSeverity ?? 2;
      this.startChase(act.side, act.actorIdx, this.ball.position.clone(), sev, actorName);
      const how = act.missKind === "OVER" ? "sails over the crossbar" : "flies wide of the post";
      this.playByPlay =
        (sev === 3 ? "WAY OFF! " : "WIDE! ") + actorName + "'s shot " + how +
        " and rolls out of play — she has to go around the sideline to retrieve it (" + sev + (sev === 1 ? " opposing attack" : " opposing attacks") + " out, 2v3)!";
      this.emitHud();
      // Spare ball from the supply behind the defending goal rolls out to the defending keeper.
      const gx = -dir * GOAL_LINE;
      this.spareBall.visible = true;
      this.spareBall.position.set(gx - dir * M(1.6), BALL_R, M(1.2));
      const gkIdx = this.availableIdx(defSide, 0);
      const gk = this.list(defSide)[gkIdx];
      this.phase = "PASS";
      this.after(0.35, () => {
        const target = new THREE.Vector3(gk.curX - dir * M(0.4), BALL_R, gk.curZ);
        this.startSpareRoll(target, () => {
          // Keeper picks up the spare: it becomes the live ball, held in her hands.
          this.spareBall.visible = false;
          this.ball.position.copy(this.spareBall.position);
          this.ballHolder = { side: defSide, idx: gkIdx, mode: "HANDS" };
          this.after(0.3, () => this.beginNextAction());
        });
      });
    } else {
      atkState.score += 1;
      const isMatchOver = atkState.score >= 5;
      if (isMatchOver) {
        this.finished = true;
        this.winner = atkState.team;
        this.playByPlay = "GOAL! " + actorName + " scores! " + atkState.team.name + " wins " + this.stateA.score + "–" + this.stateB.score + "!";
        this.emitHud();
      } else {
        const subA = applyPostPointSubstitution(this.stateA);
        const subB = applyPostPointSubstitution(this.stateB);
        this.refreshKeeperLabels();
        this.playByPlay = "GOAL by " + actorName + "! (" + this.stateA.score + "–" + this.stateB.score + ") · Subs: " + lastNameOf(subA.in.name) + " in for " + lastNameOf(subA.out.name) + "; " + lastNameOf(subB.in.name) + " in for " + lastNameOf(subB.out.name) + ".";
        this.emitHud();
        this.after(1.0, () => this.restartAfterGoal(defSide, dir));
      }
    }
  }

  private spareRoll: { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; done: () => void } | null = null;
  private startSpareRoll(to: THREE.Vector3, done: () => void): void {
    this.spareRoll = { from: this.spareBall.position.clone(), to, t: 0, dur: 0.8, done };
  }

  /** After a goal the conceding keeper collects the ball from her net and it is passed on. */
  private restartAfterGoal(defSide: Side, shotDir: number): void {
    this.scheduleNextPoint();
    const gkIdx = this.availableIdx(defSide, 0);
    const gk = this.list(defSide)[gkIdx];
    // Roll the ball from the net back to the conceding keeper's feet/hands.
    const to = new THREE.Vector3(gk.curX + shotDir * M(0.35), M(1.05), gk.curZ);
    this.phase = "PASS";
    this.startFlight(this.ball.position.clone(), to, 0, 0.9, { dir: new THREE.Vector3(), dist: 0, bounce: M(0.15) }, () => {
      this.ballHolder = { side: defSide, idx: gkIdx, mode: "HANDS" };
      this.after(0.35, () => this.beginNextAction());
    });
  }

  private countAttack(defendingSide: Side): void {
    for (const c of this.chases) {
      if (c.active && c.side === defendingSide && c.attacksLeft > 0) {
        // Only count attacks that happen after the shank (the miss itself is not an attack on them).
        c.attacksLeft -= 1;
      }
    }
  }

  private startChase(side: Side, idx: number, ballPos: THREE.Vector3, sev: 1 | 2 | 3, name: string): void {
    const k = this.list(side)[idx];
    k.outOfPlay = true;
    // Move the shanked ball to the retrieval mesh so the live ball can be replaced by the spare.
    this.chaseBall.visible = true;
    this.chaseBall.position.copy(ballPos);
    const lane = ballPos.z >= 0 ? 1 : -1;
    const sz = lane * SIDE_Z;
    const ownGoalX = -this.dirOf(side) * (GOAL_LINE - 1.2);
    const path = [
      { x: k.curX, z: sz }, // out to the sideline on own side
      { x: ballPos.x - this.dirOf(side) * M(0.6), z: sz }, // along the outside past halfway to the ball's end
      { x: ballPos.x, z: ballPos.z + (ballPos.z >= 0 ? M(0.3) : -M(0.3)) }, // to the ball
      { x: ballPos.x - this.dirOf(side) * M(0.6), z: sz }, // back out to the sideline
      { x: ownGoalX, z: sz }, // back along the outside to own half
    ];
    this.chases.push({
      active: true,
      side,
      idx,
      path,
      seg: 0,
      segStart: { x: k.curX, z: k.curZ },
      segT: 0,
      pickedUp: false,
      ballPos: ballPos.clone(),
      attacksLeft: sev,
      arrivedHome: false,
      name,
    });
    this.ballVisibleMain = false; // live ball is now the spare; shanked ball shown by chaseBall
    this.ballHolder = null;
    this.updateDeficitHud();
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

    const speed = M(4.6); // jogging pace in local units/s
    for (const c of this.chases) {
      if (!c.active) continue;
      const k = this.list(c.side)[c.idx];
      if (c.seg < c.path.length) {
        const a = c.segStart;
        const b = c.path[c.seg];
        const len = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6;
        c.segT += (dt * speed) / len;
        const u = Math.min(1, c.segT);
        k.curX = THREE.MathUtils.lerp(a.x, b.x, u);
        k.curZ = THREE.MathUtils.lerp(a.z, b.z, u);
        k.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        k.legL.rotation.x = Math.sin(t * 14) * 0.42;
        k.legR.rotation.x = -Math.sin(t * 14) * 0.42;
        if (c.pickedUp) {
          this.chaseBall.position.set(k.curX, M(1.05), k.curZ);
        }
        if (u >= 1) {
          c.seg++;
          c.segT = 0;
          c.segStart = { x: k.curX, z: k.curZ };
          if (c.seg === 3 && !c.pickedUp) {
            c.pickedUp = true; // reached the ball
          }
          if (c.seg >= c.path.length) c.arrivedHome = true;
        }
      } else if (c.pickedUp) {
        this.chaseBall.position.set(k.curX, M(1.05), k.curZ);
      }

      // Re-enter only once the required opposing attacks have happened and she is back on her own side.
      if (c.arrivedHome && c.attacksLeft <= 0) {
        c.active = false;
        k.outOfPlay = false;
        k.legL.rotation.set(0, 0, 0);
        k.legR.rotation.set(0, 0, 0);
        k.root.rotation.y = c.side === "A" ? Math.PI / 2 : -Math.PI / 2;
        this.chaseBall.visible = false;
        this.updateDeficitHud();
        this.emitHud();
      }
      k.root.position.set(k.curX, 0, k.curZ);
    }
    this.chases = this.chases.filter((c) => c.active);
  }
}
