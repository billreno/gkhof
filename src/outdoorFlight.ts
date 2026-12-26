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
/** Highest altitude above normal ground eye height (m). */
export const FLIGHT_MAX_ALT = 40;
/**
 * Lowest camera height (world Y) allowed while flying over the museum complex footprint.
 * The tallest roof element is the rotunda oculus surround (~6.4 m); 7.6 m clears everything.
 */
export const FLIGHT_ROOF_CLEAR_Y = 7.6;
/** Camera heights at/above this may fly freely across the complex footprint. */
export const FLIGHT_OVERFLY_Y = FLIGHT_ROOF_CLEAR_Y;

export type FlightState = {
  /** Metres above the normal standing eye height at this spot (0 = on the ground). */
  alt: number;
  fHeld: boolean;
  /** Latched by a V tap: keeps descending until ground (or the roof clearance) is reached. */
  descending: boolean;
};

export function createFlightState(): FlightState {
  return { alt: 0, fHeld: false, descending: false };
}

export const isAirborne = (s: FlightState) => s.alt > 1e-4;

export function flightPressF(s: FlightState): void {
  s.fHeld = true;
  s.descending = false;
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
): void {
  if (!canFly) s.fHeld = false;
  // Lowest allowed altitude here: ground, or the roof clearance while over the building.
  const floorAlt = overComplex ? Math.max(0, FLIGHT_ROOF_CLEAR_Y - groundY) : 0;
  if (s.fHeld && canFly) {
    s.descending = false;
    s.alt = Math.min(FLIGHT_MAX_ALT, s.alt + FLIGHT_CLIMB_SPEED * dt);
  } else if (s.descending) {
    s.alt -= FLIGHT_DESCEND_SPEED * dt;
    if (s.alt <= floorAlt + 1e-6) {
      s.alt = floorAlt;
      // Landed on the ground: done. Resting on the roof clearance: keep the descent latched so
      // it continues to the ground as soon as the visitor flies off the building.
      if (floorAlt <= 0) s.descending = false;
    }
  }
  // Flew horizontally over the building below the roof clearance? Lift smoothly onto it.
  if (s.alt > 1e-4 && s.alt < floorAlt) {
    s.alt = Math.min(floorAlt, s.alt + FLIGHT_CLIMB_SPEED * dt);
  }
  if (s.alt > FLIGHT_MAX_ALT) s.alt = FLIGHT_MAX_ALT;
  if (s.alt < 0) s.alt = 0;
  if (!isAirborne(s)) {
    s.alt = 0;
    s.descending = false;
  }
}
