/**
 * GKH-358 (Billy t1149u): outdoor flight.
 *   Hold F  -> climb smoothly.   Release F -> hover at that exact altitude.
 *   Tap V   -> smooth automatic descent all the way back to ground eye height (never below ground).
 *   F during a descent cancels it and climbs again.
 * Pure state machine (no DOM / three.js) so it can be unit-tested in Node.
 */

/** Climb speed while F is held (m/s). */
export const FLIGHT_CLIMB_SPEED = 5;
/** Descent speed after V (m/s). */
export const FLIGHT_DESCEND_SPEED = 6;
/** Highest altitude above normal ground eye height (m). Stays below the sky cap at 89.8 m. */
export const FLIGHT_MAX_ALT = 70;
/**
 * Lowest camera height (world Y) allowed while flying over the museum complex footprint.
 * The tallest roof element is the rotunda oculus surround (~6.4 m); 7.6 m clears everything.
 */
export const FLIGHT_ROOF_CLEAR_Y = 7.6;

export type FlightState = {
  /** Metres above the normal standing eye height at this spot (0 = on the ground). */
  alt: number;
  fHeld: boolean;
  /** Latched by a V tap: keeps descending until ground (or the roof clearance) is reached. */
  descending: boolean;
  /** Safe outdoor spot chosen when V is pressed over a building or obstacle. */
  landing?: { x: number; z: number } | null;
};

export function createFlightState(): FlightState {
  return { alt: 0, fHeld: false, descending: false };
}

export const isAirborne = (s: FlightState) => s.alt > 1e-4;

/** Every airborne moment is free flight, at any altitude. Only the hillsides stop the visitor. */
export const canMoveAt = (
  s: FlightState,
  x: number,
  z: number,
  ground: (x: number, z: number) => boolean,
  hills: (x: number, z: number) => boolean,
): boolean => (isAirborne(s) ? hills(x, z) : ground(x, z));

export function flightPressF(s: FlightState): void {
  s.fHeld = true;
  s.descending = false;
  s.landing = null;
}

export function flightReleaseF(s: FlightState): void {
  s.fHeld = false;
}

export function flightPressV(s: FlightState): void {
  if (isAirborne(s)) s.descending = true;
}

/** Drop any held keys (window blur, overlay opened, pointer lock lost). Altitude is kept. */
export function flightReleaseAll(s: FlightState): void {
  s.fHeld = false;
}

/**
 * Advance the flight by dt seconds.
 * @param groundY  camera Y when standing on the ground at this spot (eye height + bleacher floor).
 * @param overComplex true when the visitor is horizontally over the museum building footprint.
 * @param canFly   true when flight input is allowed right now (outdoors, no overlay, etc.).
 */
export function stepFlight(
  s: FlightState,
  dt: number,
  groundY: number,
  overComplex: boolean,
  canFly: boolean,
  unsafeLanding = false,
): void {
  if (!canFly) s.fHeld = false;
  // Lowest allowed altitude here: ground, or the roof clearance while over the building.
  const roofAlt = overComplex ? Math.max(0, FLIGHT_ROOF_CLEAR_Y - groundY) : 0;
  // Over fields / props, hover briefly above the obstacle until the automatic landing glide reaches safe ground.
  const floorAlt = overComplex ? roofAlt : unsafeLanding && s.descending ? Math.min(s.alt, 1.5) : 0;
  if (s.fHeld && canFly) {
    s.descending = false;
    s.alt = Math.min(FLIGHT_MAX_ALT, s.alt + FLIGHT_CLIMB_SPEED * dt);
  } else if (s.descending) {
    // Descend faster from very high up, slowing to the normal gentle speed near the ground.
    const speed = FLIGHT_DESCEND_SPEED + Math.max(0, s.alt - 30) * 0.15;
    if (s.alt > floorAlt) s.alt -= speed * dt;
    if (s.alt <= floorAlt + 1e-6) {
      s.alt = floorAlt;
      // Landed on the ground: done. Resting on the roof clearance: keep the descent latched so
      // it continues to the ground as soon as the visitor flies off the building.
      if (floorAlt <= 0) s.descending = false;
    }
  }
  // Flew horizontally over the building below the roof clearance? Lift smoothly onto it.
  if (s.alt > 1e-4 && s.alt < roofAlt) {
    s.alt = Math.min(roofAlt, s.alt + FLIGHT_CLIMB_SPEED * dt);
  }
  if (s.alt > FLIGHT_MAX_ALT) s.alt = FLIGHT_MAX_ALT;
  if (s.alt < 0) s.alt = 0;
  if (!isAirborne(s)) {
    s.alt = 0;
    s.descending = false;
  }
  if (!s.descending) s.landing = null;
}

type Point = { x: number; z: number };

/** Nearest safe outdoor standing spot, preferring a little room around the visitor. */
export function findSafeLanding(
  x: number,
  z: number,
  safe: (x: number, z: number) => boolean,
): Point | null {
  if (safe(x, z)) return { x, z };
  let fallback: Point | null = null;
  let fallbackR = 0;
  for (let r = 0.75; r <= 200; r += 0.75) {
    const n = Math.max(24, Math.min(96, Math.ceil((2 * Math.PI * r) / 1.5)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (!safe(px, pz)) continue;
      if (!fallback) {
        fallback = { x: px, z: pz };
        fallbackR = r;
      }
      const m = 0.45;
      if (safe(px + m, pz) && safe(px - m, pz) && safe(px, pz + m) && safe(px, pz - m)) return { x: px, z: pz };
    }
    if (fallback && r >= fallbackR + 2) return fallback;
  }
  return fallback;
}

/** Automatic horizontal glide during V descent when the spot below is not safe to stand on. */
export function glideToLanding(
  s: FlightState,
  dt: number,
  x: number,
  z: number,
  safe: (x: number, z: number) => boolean,
  withinHills: (x: number, z: number) => boolean,
): Point {
  if (!isAirborne(s) || !s.descending || s.fHeld) {
    s.landing = null;
    return { x, z };
  }
  if (safe(x, z)) {
    s.landing = null;
    return { x, z };
  }
  if (!s.landing || !safe(s.landing.x, s.landing.z)) s.landing = findSafeLanding(x, z, safe);
  if (!s.landing) return { x, z };
  const dx = s.landing.x - x;
  const dz = s.landing.z - z;
  const d = Math.hypot(dx, dz);
  // Reach the landing spot before touching down where possible.
  const speed = Math.max(8, d / Math.max(0.5, s.alt / FLIGHT_DESCEND_SPEED));
  const step = Math.min(d, speed * dt);
  if (d < 1e-9) return { x, z };
  const nx = x + (dx / d) * step;
  const nz = z + (dz / d) * step;
  return withinHills(nx, nz) ? { x: nx, z: nz } : { x, z };
}
