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

type KeeperMesh = {
  root: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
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
  chasing: boolean;
  chaseT: number;
  chaseTargetX: number;
  chaseTargetZ: number;
  holdingChaseBall: boolean;
};

type RallyAction =
  | {
      kind: "HOLD_THROW" | "DRIBBLE_KICK";
      side: "A" | "B";
      actorIdx: 0 | 1 | 2;
      outcome: "SAVE" | "GOAL" | "MISS_CHASE";
      saverIdx: 0 | 1 | 2;
      targetY: number;
      targetZ: number;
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
  g.fillText(`${role} · ${short}`, cv.width / 2, cv.height / 2 + 1);
}

function lastNameOf(fullName: string): string {
  const cleaned = fullName.replace(/\s*\([^)]*\)/g, "").trim();
  const parts = cleaned.split(/\s+/);
  return parts[parts.length - 1] || cleaned;
}

function buildKeeperMesh(kitPrimary: number, kitSecondary: number, seed: number): KeeperMesh {
  const root = new THREE.Group();
  // Match the visual scale of the outdoor pitch (pitch is scaled 1.15, goals are 2x)
  root.scale.setScalar(1.9);

  const skinTones = [0xf1c9a5, 0xc68c62, 0x8d5a3b, 0xe8b48c, 0xa8714e];
  const hairTones = [0x3a2a22, 0x1f1a17, 0x6b4a2e, 0x2a2420, 0x4a3328];
  const skinMat = new THREE.MeshBasicMaterial({ color: skinTones[seed % skinTones.length] });
  const hairMat = new THREE.MeshBasicMaterial({ color: hairTones[seed % hairTones.length] });
  const shirtMat = new THREE.MeshBasicMaterial({ color: kitPrimary });
  const shortsMat = new THREE.MeshBasicMaterial({ color: kitSecondary });
  const gloveMat = new THREE.MeshBasicMaterial({ color: 0xf7f5ee });
  const shoeMat = new THREE.MeshBasicMaterial({ color: 0x1a1816 });

  const body = new THREE.Group();
  root.add(body);

  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.56, 8), skinMat);
  legL.position.set(-0.085, 0.28, 0);
  const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.56, 8), skinMat);
  legR.position.set(0.085, 0.28, 0);
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.18), shoeMat);
  shoeL.position.set(0, -0.27, 0.03);
  legL.add(shoeL);
  const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.18), shoeMat);
  shoeR.position.set(0, -0.27, 0.03);
  legR.add(shoeR);

  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.24, 10), shortsMat);
  shorts.position.y = 0.62;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.48, 10), shirtMat);
  torso.position.y = 0.96;
  torso.scale.set(1.05, 1, 0.72);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), skinMat);
  head.position.y = 1.32;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hair.position.set(0, 1.34, -0.01);

  const makeArm = (sx: -1 | 1) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.2, 1.14, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.44, 8), shirtMat);
    arm.position.y = -0.2;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), gloveMat);
    glove.position.y = -0.44;
    piv.add(arm, glove);
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  body.add(legL, legR, shorts, torso, head, hair, armL, armR);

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
    chasing: false,
    chaseT: 0,
    chaseTargetX: 0,
    chaseTargetZ: 0,
    holdingChaseBall: false,
  };
}

/**
 * Live 3D 3v3 Goalkeeper Wars spectator match mounted on the main outdoor field.
 * Pitch local coordinates (matching hall.ts):
 *   outLocal center = (-15, 33), scale = 1.15
 *   x in [-12.5, +12.5] (goals at x = -12.5 for Team A and x = +12.5 for Team B)
 *   z in [-7.5, +7.5]
 */
export class GkWarsMatch3D {
  readonly group: THREE.Group;
  private readonly pitchGroup: THREE.Group;
  private readonly outFrame: OutdoorFrame;
  private readonly ball: THREE.Mesh;
  private readonly chaseBall: THREE.Mesh;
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

  // Rally state machine
  private rallyQueue: RallyAction[] = [];
  private currentAction: RallyAction | null = null;
  private actionPhase: "PREP" | "FLIGHT" | "POST" = "PREP";
  private phaseTimer = 0;
  private pointWinnerPending: "A" | "B" = "A";
  private ballStart = new THREE.Vector3();
  private ballEnd = new THREE.Vector3();
  private ballArcH = 1.8;
  private deficitSide: "A" | "B" | null = null;
  private deficitPlayerName: string | null = null;
  private pauseBetweenPoints = 0;

  constructor(outFrame: OutdoorFrame) {
    this.outFrame = outFrame;
    this.group = new THREE.Group();
    this.group.name = "gk-wars-live-match";
    this.group.position.set(outFrame.origin.x, 0, outFrame.origin.z);
    this.group.rotation.y = outFrame.yaw;
    this.group.visible = false;

    this.pitchGroup = new THREE.Group();
    this.pitchGroup.position.set(-15, 0, 33);
    this.pitchGroup.scale.setScalar(1.15);
    this.group.add(this.pitchGroup);

    const ballGeo = new THREE.SphereGeometry(0.32, 16, 12);
    const ballMat = new THREE.MeshBasicMaterial({ map: makeBallTexture() });
    this.ball = new THREE.Mesh(ballGeo, ballMat);
    this.ball.position.set(0, 0.35, 0);
    this.pitchGroup.add(this.ball);

    // Secondary retrieval ball carried back by a keeper who missed the frame
    this.chaseBall = new THREE.Mesh(ballGeo, ballMat);
    this.chaseBall.visible = false;
    this.pitchGroup.add(this.chaseBall);
  }

  isActive(): boolean {
    return this.active;
  }

  setSpeed(mult: 1 | 2): void {
    this.speed = mult;
  }

  /** Elevated sideline spectator camera position & lookAt target in world space. */
  getSpectatorCameraPose(): { pos: THREE.Vector3; lookAt: THREE.Vector3 } {
    // Sit on the near sideline (z = 16.5 in outLocal, elevated y = 9.8) looking cleanly across the entire field (-15, 1.2, 33)
    const camW = this.outFrame.toWorld(-15, 15.8);
    const lookW = this.outFrame.toWorld(-15, 33.4);
    return {
      pos: new THREE.Vector3(camW.x, 9.4, camW.z),
      lookAt: new THREE.Vector3(lookW.x, 1.1, lookW.z),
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
    this.pauseBetweenPoints = 0.8;
    this.group.visible = true;

    // 1-1-1 formations:
    // Team A defends x = -12.5, attacks +x: GK(-10.8, 0), SW(-6.4, -2.0), ST(-2.5, +1.8)
    // Team B defends x = +12.5, attacks -x: GK(+10.8, 0), SW(+6.4, +2.0), ST(+2.5, -1.8)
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
      ka.root.rotation.y = Math.PI / 2; // face +x
      this.pitchGroup.add(ka.root);
      this.keepersA.push(ka);

      const kb = buildKeeperMesh(teamB.kitPrimary, teamB.kitSecondary, i + 4);
      kb.homeX = kb.curX = posB[i][0];
      kb.homeZ = kb.curZ = posB[i][1];
      kb.root.position.set(kb.curX, 0, kb.curZ);
      kb.root.rotation.y = -Math.PI / 2; // face -x
      this.pitchGroup.add(kb.root);
      this.keepersB.push(kb);
    }

    this.refreshKeeperLabels();
    this.playByPlay = `Kickoff! ${teamA.name} vs ${teamB.name} — First to 5 points (1-1-1 Goalkeeper Wars).`;
    this.scheduleNextPoint();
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

  /**
   * Plan the next point's rally sequence.
   * Uses the exact calibrated per-point probability so +10 rating diff = 90% match win rate.
   */
  private scheduleNextPoint(): void {
    const pA = pointWinProbabilityForRatings(
      this.stateA.team.overallRating,
      this.stateB.team.overallRating,
    );
    this.pointWinnerPending = Math.random() < pA ? "A" : "B";

    // Build 2-4 exciting possessions ending in a goal for pointWinnerPending
    const totalShots = 2 + Math.floor(Math.random() * 3); // 2, 3, or 4 shots
    // Ensure the final shot belongs to pointWinnerPending
    const startSide: "A" | "B" =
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
          targetY: 0.9 + Math.random() * 2.2,
          targetZ: (Math.random() - 0.5) * 8.2,
        });
      } else {
        // ~32% chance of missing the frame and triggering the sprint-to-chase 2v3 deficit!
        const isMiss = Math.random() < 0.34;
        actions.push({
          kind,
          side,
          actorIdx,
          outcome: isMiss ? "MISS_CHASE" : "SAVE",
          saverIdx,
          targetY: isMiss ? 1.2 + Math.random() * 3.8 : 0.8 + Math.random() * 1.9,
          targetZ: isMiss ? (Math.random() < 0.5 ? -8.6 : 8.6) : (Math.random() - 0.5) * 6.8,
        });
      }
      side = side === "A" ? "B" : "A";
    }

    this.rallyQueue = actions;
    this.currentAction = null;
    this.deficitSide = null;
    this.deficitPlayerName = null;
  }

  private beginNextAction(): void {
    const next = this.rallyQueue.shift() ?? null;
    this.currentAction = next;
    if (!next) return;
    this.actionPhase = "PREP";
    this.phaseTimer = 0;

    const actorState = next.side === "A" ? this.stateA : this.stateB;
    const actorName = actorState.onField[next.actorIdx].player.name;
    const role = actorState.onField[next.actorIdx].role;

    if (next.kind === "HOLD_THROW") {
      this.playByPlay = `${actorName} (${role}) holds the ball planted — winds up to throw!`;
    } else {
      this.playByPlay = `${actorName} (${role}) drops the ball to her feet and dribbles into space...`;
    }
    this.emitHud();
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

  update(dtRaw: number, t: number): void {
    if (!this.active) return;
    const dt = Math.min(0.05, dtRaw) * this.speed;

    // Animate any off-field ball-chasing keeper (can run with ball in hand on return!)
    this.updateChasingKeepers(dt, t);

    // Animate keeper dive recoveries & idle stances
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
      if (!k.chasing) {
        k.curX += (k.homeX - k.curX) * Math.min(1, dt * 4.5);
        k.curZ += (k.homeZ - k.curZ) * Math.min(1, dt * 4.5);
        k.root.position.set(k.curX, 0, k.curZ);
      }
    }

    if (this.finished) return;

    if (this.pauseBetweenPoints > 0) {
      this.pauseBetweenPoints -= dt;
      if (this.pauseBetweenPoints <= 0) {
        this.beginNextAction();
      }
      return;
    }

    if (!this.currentAction) {
      this.beginNextAction();
      return;
    }

    const act = this.currentAction;
    const atkKeepers = act.side === "A" ? this.keepersA : this.keepersB;
    const defKeepers = act.side === "A" ? this.keepersB : this.keepersA;
    const atkState = act.side === "A" ? this.stateA : this.stateB;
    const defState = act.side === "A" ? this.stateB : this.stateA;
    const actor = atkKeepers[act.actorIdx];
    const saver = defKeepers[act.saverIdx];
    const dir = act.side === "A" ? 1 : -1;

    this.phaseTimer += dt;

    if (this.actionPhase === "PREP") {
      const prepDur = act.kind === "HOLD_THROW" ? 0.72 : 1.05;
      const u = Math.min(1, this.phaseTimer / prepDur);

      if (act.kind === "HOLD_THROW") {
        // Ball in hand: keeper stands PLANTED (cannot move!), raises arm to throw
        actor.armR.rotation.x = -u * 2.1;
        this.ball.position.set(actor.curX + dir * 0.45, 1.85 + u * 0.65, actor.curZ);
      } else {
        // Dribbles freely with ball at feet, then winds up a kick
        const stepX = actor.homeX + dir * Math.sin(u * Math.PI * 0.85) * 2.4;
        const stepZ = actor.homeZ + Math.sin(u * Math.PI * 1.5) * 1.15;
        actor.curX = stepX;
        actor.curZ = stepZ;
        actor.root.position.set(actor.curX, 0, actor.curZ);
        actor.legL.rotation.x = Math.sin(t * 14) * 0.55;
        actor.legR.rotation.x = -Math.sin(t * 14) * 0.55;
        this.ball.position.set(actor.curX + dir * 0.75, 0.34, actor.curZ);
      }

      if (this.phaseTimer >= prepDur) {
        actor.armR.rotation.x = 0;
        actor.legL.rotation.x = 0;
        actor.legR.rotation.x = 0;
        this.actionPhase = "FLIGHT";
        this.phaseTimer = 0;
        this.ballStart.copy(this.ball.position);

        const goalX = act.side === "A" ? 12.6 : -12.6;
        if (act.outcome === "SAVE") {
          this.ballEnd.set(saver.homeX, act.targetY, act.targetZ);
          this.ballArcH = act.kind === "HOLD_THROW" ? 2.8 : 1.9;
        } else if (act.outcome === "GOAL") {
          this.ballEnd.set(goalX + dir * 1.1, act.targetY, act.targetZ);
          this.ballArcH = act.kind === "HOLD_THROW" ? 2.5 : 1.7;
        } else {
          // Miss wide/over off the frame!
          this.ballEnd.set(goalX + dir * 3.8, 0.4, act.targetZ);
          this.ballArcH = 3.6;
        }
      }
    } else if (this.actionPhase === "FLIGHT") {
      const flightDur = 0.72;
      const u = Math.min(1, this.phaseTimer / flightDur);

      this.ball.position.lerpVectors(this.ballStart, this.ballEnd, u);
      this.ball.position.y += Math.sin(u * Math.PI) * this.ballArcH;
      this.ball.rotation.x += dt * 10;
      this.ball.rotation.z += dt * 8;

      // Trigger opposing GK dive midway through flight
      if (u > 0.55 && saver.divePhase === 0) {
        saver.divePhase = 1;
        saver.diveDir = act.targetZ >= saver.curZ ? 1 : -1;
      }

      if (this.phaseTimer >= flightDur) {
        this.actionPhase = "POST";
        this.phaseTimer = 0;

        const actorName = atkState.onField[act.actorIdx].player.name;
        const saverName = defState.onField[act.saverIdx].player.name;

        if (act.outcome === "SAVE") {
          this.playByPlay = `SAVE! ${saverName} dives and denies ${actorName}!`;
          this.emitHud();
        } else if (act.outcome === "MISS_CHASE") {
          // Shooter must sprint off-field to chase & retrieve the ball, leaving team 2v3!
          actor.chasing = true;
          actor.chaseT = 0;
          actor.chaseTargetX = this.ballEnd.x;
          actor.chaseTargetZ = this.ballEnd.z;
          actor.holdingChaseBall = false;
          this.deficitSide = act.side;
          this.deficitPlayerName = actorName;
          this.playByPlay = `WIDE! ${actorName} misses the frame and must sprint off-field to retrieve the ball — 2v3 deficit!`;
          this.emitHud();
        } else {
          // GOAL! Point scored!
          atkState.score += 1;
          const isMatchOver = atkState.score >= 5;
          if (isMatchOver) {
            this.finished = true;
            this.winner = atkState.team;
            this.playByPlay = `GOAL! ${actorName} scores! ${atkState.team.name} wins ${this.stateA.score}–${this.stateB.score}!`;
          } else {
            const subA = applyPostPointSubstitution(this.stateA);
            const subB = applyPostPointSubstitution(this.stateB);
            this.refreshKeeperLabels();
            this.playByPlay = `GOAL by ${actorName}! (${this.stateA.score}–${this.stateB.score}) · Subs: ${lastNameOf(subA.in.name)} in for ${lastNameOf(subA.out.name)}; ${lastNameOf(subB.in.name)} in for ${lastNameOf(subB.out.name)}.`;
          }
          this.emitHud();
        }
      }
    } else if (this.actionPhase === "POST") {
      const postDur = act.outcome === "GOAL" ? 1.25 : 0.42;
      if (this.phaseTimer >= postDur) {
        if (act.outcome === "GOAL" && !this.finished) {
          this.scheduleNextPoint();
          this.pauseBetweenPoints = 0.55;
          this.currentAction = null;
        } else if (!this.finished) {
          this.beginNextAction();
        }
      }
    }
  }

  private updateChasingKeepers(dt: number, t: number): void {
    let anyChasing = false;
    for (const side of ["A", "B"] as const) {
      const list = side === "A" ? this.keepersA : this.keepersB;
      for (const k of list) {
        if (!k.chasing) continue;
        anyChasing = true;
        k.chaseT += dt * 0.42; // ~2.4s sprint out & back (team is 2v3 during this!)
        if (k.chaseT < 0.5) {
          const u = k.chaseT / 0.5;
          k.curX = THREE.MathUtils.lerp(k.homeX, k.chaseTargetX, u);
          k.curZ = THREE.MathUtils.lerp(k.homeZ, k.chaseTargetZ, u);
          k.root.rotation.y = Math.atan2(k.chaseTargetX - k.homeX, k.chaseTargetZ - k.homeZ);
          this.chaseBall.visible = true;
          this.chaseBall.position.set(k.chaseTargetX, 0.34, k.chaseTargetZ);
        } else if (k.chaseT < 1.0) {
          const u = (k.chaseT - 0.5) / 0.5;
          k.holdingChaseBall = true;
          k.curX = THREE.MathUtils.lerp(k.chaseTargetX, k.homeX, u);
          k.curZ = THREE.MathUtils.lerp(k.chaseTargetZ, k.homeZ, u);
          k.root.rotation.y = Math.atan2(k.homeX - k.chaseTargetX, k.homeZ - k.chaseTargetZ);
          // Running back with the ball in hand (explicitly permitted on retrieval!)
          this.chaseBall.visible = true;
          this.chaseBall.position.set(k.curX, 1.75, k.curZ);
        } else {
          k.chasing = false;
          k.holdingChaseBall = false;
          k.curX = k.homeX;
          k.curZ = k.homeZ;
          k.root.rotation.y = side === "A" ? Math.PI / 2 : -Math.PI / 2;
          this.chaseBall.visible = false;
          if (this.deficitSide === side) {
            this.deficitSide = null;
            this.deficitPlayerName = null;
            this.emitHud();
          }
        }
        k.root.position.set(k.curX, 0, k.curZ);
        k.legL.rotation.x = Math.sin(t * 18) * 0.7;
        k.legR.rotation.x = -Math.sin(t * 18) * 0.7;
      }
    }
    if (!anyChasing) this.chaseBall.visible = false;
  }
}
