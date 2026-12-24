// GKH-265: hidden Shift sprint (hold Shift to move fast). Deliberately not shown on the on-screen key guide.

/** Normal walking speed (m/s); hall.ts WALK must match. */
export const WALK_SPEED = 4.15;
/** Hidden sprint multiplier while Shift is held. */
export const SPRINT_MULTIPLIER = 3.25;
/** Longest distance (m) resolved by one collision check, so fast steps cannot skip over thin walls/obstacles. */
export const MOVE_MAX_SUBSTEP = 0.06;

export const sprintSpeed = (crouchSpeedScale = 1, sprinting = true) =>
  WALK_SPEED * crouchSpeedScale * (sprinting ? SPRINT_MULTIPLIER : 1);

export type SprintState = { codes: Set<string>; suppressed: boolean };

export const createSprintState = (): SprintState => ({ codes: new Set(), suppressed: false });

export const isSprintKey = (e: { code?: string; key?: string }) =>
  e.code === "ShiftLeft" || e.code === "ShiftRight" || e.key === "Shift";

/** Call on keydown. Returns true when the press was taken as sprint (caller may ignore otherwise). */
export function sprintKeyDown(
  st: SprintState,
  e: { code?: string; key?: string; repeat?: boolean; metaKey?: boolean; altKey?: boolean },
  opts: { blocked: boolean; typing: boolean },
): boolean {
  if (!isSprintKey(e)) return false;
  if (opts.typing || e.metaKey || e.altKey) return false;
  if (opts.blocked) return false;
  st.codes.add(e.code || "Shift");
  return true;
}

export function sprintKeyUp(st: SprintState, e: { code?: string; key?: string; shiftKey?: boolean }): void {
  if (!isSprintKey(e)) return;
  st.codes.delete(e.code || "Shift");
  // If Shift is no longer down at all, clear everything (covers mismatched/generic codes).
  if (!e.shiftKey) st.codes.clear();
  if (st.codes.size === 0) st.suppressed = false;
}

export function releaseSprint(st: SprintState): void {
  st.codes.clear();
  st.suppressed = false;
}

/** Per-frame: true while sprint should apply. If an overlay/exhibit is open mid-hold, sprint stops until Shift is released and pressed again. */
export function sprintActive(st: SprintState, blocked: boolean): boolean {
  if (st.codes.size > 0 && blocked) {
    st.codes.clear();
    st.suppressed = true;
  }
  return st.codes.size > 0 && !st.suppressed;
}

export type WalkQuery = {
  canWalk: (x: number, z: number) => boolean;
  slide: (ox: number, oz: number, tx: number, tz: number) => { x: number; z: number } | null;
};

/**
 * Resolve one movement step from (ox, oz) by displacement (dx, dz), where (fdx, fdz) is the
 * forward-only part and (sdx, sdz) the strafe-only part (for the axis fallbacks). Long steps are
 * split into sub-steps of at most MOVE_MAX_SUBSTEP so collision is checked along the whole path.
 * Same rules per sub-step as the original single-step move: full move if free, else slide, else
 * forward-only, else strafe-only, else stay. Returns the final position and whether anything moved.
 */
export function resolveWalkStep(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  fdx: number,
  fdz: number,
  sdx: number,
  sdz: number,
  q: WalkQuery,
): { x: number; z: number; moved: boolean } {
  const len = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(len / MOVE_MAX_SUBSTEP - 1e-9));
  let cx = ox;
  let cz = oz;
  let moved = false;
  for (let i = 0; i < n; i++) {
    const tx = cx + dx / n;
    const tz = cz + dz / n;
    if (q.canWalk(tx, tz)) {
      cx = tx;
      cz = tz;
      moved = true;
      continue;
    }
    const slid = q.slide(cx, cz, tx, tz);
    if (slid) {
      cx = slid.x;
      cz = slid.z;
      moved = true;
      continue;
    }
    const fx = cx + fdx / n;
    const fz = cz + fdz / n;
    if ((fdx !== 0 || fdz !== 0) && q.canWalk(fx, fz)) {
      cx = fx;
      cz = fz;
      moved = true;
      continue;
    }
    const sx = cx + sdx / n;
    const sz = cz + sdz / n;
    if ((sdx !== 0 || sdz !== 0) && q.canWalk(sx, sz)) {
      cx = sx;
      cz = sz;
      moved = true;
      continue;
    }
    // Fully blocked this sub-step: stop here.
    break;
  }
  return { x: cx, z: cz, moved };
}
