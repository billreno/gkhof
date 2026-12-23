import * as THREE from "three";

export interface Field2GuestHandle {
  id: number;
  /** True when the guest is walking/pausing normally on the Field 2 rock pathway loop. */
  isAvailable(): boolean;
  /** Exact head position in outdoor-local coordinates. */
  getHeadLocalPos(out: THREE.Vector3): THREE.Vector3;
  /** Ground position in outdoor-local coordinates. */
  getFootLocalPos(out: THREE.Vector3): THREE.Vector3;
  /** Reserve this guest while a shanked ball is flying toward them. */
  onShankIncoming(fromLocal: { x: number; z: number }): void;
  /** Trigger fall -> get up -> angry -> walk off sequence when the ball hits their head. */
  onHeadHit(strikerLocal: { x: number; z: number }): void;
}

const guests: Field2GuestHandle[] = [];

export function clearField2Guests(): void {
  guests.length = 0;
}

export function registerField2Guest(handle: Field2GuestHandle): void {
  guests.push(handle);
}

export function getField2Guests(): readonly Field2GuestHandle[] {
  return guests;
}

/** Pick the closest available Field 2 loop guest within maxDist (outdoor-local). */
export function pickField2ShankTarget(
  fromX: number,
  fromZ: number,
  maxDist = 40,
): Field2GuestHandle | null {
  const tmp = new THREE.Vector3();
  let best: Field2GuestHandle | null = null;
  let bestDist = maxDist;
  for (const g of guests) {
    if (!g.isAvailable()) continue;
    g.getFootLocalPos(tmp);
    const d = Math.hypot(tmp.x - fromX, tmp.z - fromZ);
    if (d < bestDist && d > 3.0) {
      bestDist = d;
      best = g;
    }
  }
  return best;
}
