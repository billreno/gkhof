import * as THREE from "three";

/**
 * Small limestone viewing stands on the Goalkeeper Wars apron.
 * Each one is three steps up to a deck so a visitor can walk up off the
 * crowded touchline and look over the spectators. Outdoor-local metres.
 * dir +1 climbs toward +z (near sideline, facing the pitch); dir -1 climbs
 * toward -z (far sideline).
 */
export type ViewingStand = {
  id: string;
  cx: number;
  /** Outer edge of the lowest step — the side you walk in from. */
  zApproach: number;
  dir: 1 | -1;
  width: number;
};

const RISE = 0.34;
const TREAD = 0.44;
const DECK = 0.78;
const STEPS = 3;
const CHEEK = 0.12;
/** Tallest single step a walker may take. Matches the 0.34 m rise with a little slack. */
export const STAND_STEP_MAX = 0.4;

export const VIEWING_STANDS: ViewingStand[] = [
  // Near sideline, west of the door-path arrival and clear of the referee's walk.
  { id: "near-west", cx: -26.6, zApproach: 21.78, dir: 1, width: 3.7 },
  // Near sideline, east end, clear of the old corner and the referee.
  { id: "near-east", cx: -4.8, zApproach: 21.78, dir: 1, width: 3.7 },
  // Far sideline, west of midfield, just outside the touchline.
  { id: "far-west", cx: -21.2, zApproach: 44.22, dir: -1, width: 3.4 },
];

type Tread = { x0: number; x1: number; z0: number; z1: number; y: number };

function treadsOf(s: ViewingStand): Tread[] {
  const x0 = s.cx - s.width / 2;
  const x1 = s.cx + s.width / 2;
  const out: Tread[] = [];
  let z = s.zApproach;
  for (let i = 0; i < STEPS; i++) {
    const depth = i === STEPS - 1 ? DECK : TREAD;
    const z1 = z + s.dir * depth;
    out.push({
      x0,
      x1,
      z0: Math.min(z, z1),
      z1: Math.max(z, z1),
      y: RISE * (i + 1),
    });
    z = z1;
  }
  return out;
}

function contains(t: Tread, x: number, z: number, inset = 0): boolean {
  return x >= t.x0 + inset && x <= t.x1 - inset && z >= t.z0 + inset && z <= t.z1 - inset;
}

/** Walking-surface height in metres. 0 on open ground. */
export function standSurfaceY(lx: number, lz: number): number {
  let y = 0;
  for (const s of VIEWING_STANDS) {
    for (const t of treadsOf(s)) {
      if (contains(t, lx, lz) && t.y > y) y = t.y;
    }
  }
  return y;
}

/** Side cheek walls: solid, so a visitor walks up the steps instead of through the flank. */
export function inStandCheek(lx: number, lz: number): boolean {
  for (const s of VIEWING_STANDS) {
    const ts = treadsOf(s);
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const t of ts) {
      z0 = Math.min(z0, t.z0);
      z1 = Math.max(z1, t.z1);
    }
    const inner = s.width / 2;
    const outer = inner + CHEEK;
    const left = lx >= s.cx - outer && lx <= s.cx - inner + 0.02;
    const right = lx >= s.cx + inner - 0.02 && lx <= s.cx + outer;
    if ((left || right) && lz >= z0 - 0.02 && lz <= z1 + 0.02) return true;
  }
  return false;
}

/** Footprints spectators should stay off of (stand body plus a body-width margin). */
export function standKeepOuts(): { cx: number; cz: number; hx: number; hz: number }[] {
  return VIEWING_STANDS.map((s) => {
    const ts = treadsOf(s);
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const t of ts) {
      x0 = Math.min(x0, t.x0);
      x1 = Math.max(x1, t.x1);
      z0 = Math.min(z0, t.z0);
      z1 = Math.max(z1, t.z1);
    }
    const m = 0.42;
    return {
      cx: (x0 + x1) / 2,
      cz: (z0 + z1) / 2,
      hx: (x1 - x0) / 2 + CHEEK + m,
      hz: (z1 - z0) / 2 + m,
    };
  });
}

export function addViewingStands(parent: THREE.Object3D): void {
  const limestone = new THREE.MeshBasicMaterial({ color: 0xd4c4ae });
  const treadTop = new THREE.MeshBasicMaterial({ color: 0xe4d7c4 });
  const riserMat = new THREE.MeshBasicMaterial({ color: 0x8d7356 });
  const noseMat = new THREE.MeshBasicMaterial({ color: 0x5c4a38 });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xc4b49a });

  for (const s of VIEWING_STANDS) {
    const g = new THREE.Group();
    g.name = "viewing-stand-" + s.id;
    const ts = treadsOf(s);
    ts.forEach((t, i) => {
      const w = t.x1 - t.x0;
      const d = t.z1 - t.z0;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, RISE, d), i === ts.length - 1 ? treadTop : limestone);
      deck.position.set((t.x0 + t.x1) / 2, t.y - RISE / 2, (t.z0 + t.z1) / 2);
      g.add(deck);
      // Darker riser on the approach face of this step.
      const faceZ = s.dir > 0 ? t.z0 : t.z1;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(w, RISE, 0.045), riserMat);
      riser.position.set((t.x0 + t.x1) / 2, t.y - RISE / 2, faceZ + s.dir * 0.02);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.035, 0.06), noseMat);
      nose.position.set((t.x0 + t.x1) / 2, t.y - 0.012, faceZ + s.dir * 0.015);
      g.add(riser, nose);
    });
    let z0 = Infinity;
    let z1 = -Infinity;
    let top = 0;
    for (const t of ts) {
      z0 = Math.min(z0, t.z0);
      z1 = Math.max(z1, t.z1);
      top = Math.max(top, t.y);
    }
    const depth = z1 - z0;
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(CHEEK, top + 0.28, depth + 0.04), cheekMat);
      cheek.position.set(s.cx + side * (s.width / 2 + CHEEK / 2 - 0.01), (top + 0.28) / 2, (z0 + z1) / 2);
      g.add(cheek);
      // Low rail along the cheek top so the flank reads as a stand without blocking the pitch.
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, depth), noseMat);
      rail.position.set(s.cx + side * (s.width / 2 + CHEEK / 2 - 0.01), top + 0.26, (z0 + z1) / 2);
      g.add(rail);
    }
    parent.add(g);
  }
}
