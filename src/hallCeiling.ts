// Main hallway / gallery ceiling (continued back through the starting lobby to the entrance wall): a quiet, minimal contemporary museum ceiling.
// Shallow tone-on-tone warm-plaster coffers along a gently recessed centre bay, divided by
// slim plaster cross reveals, with discreet flush pinhole downlights. Follows the curved
// hall spline. No dark beams, no brass, no glowing strips. Wired from hall.ts with one call.
import * as THREE from "three";

export type CeilingFrame = {
  s: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
  hL: number;
  hR: number;
};

const CEILING = 3.68;
/** Gallery stretch: after the lobby narrows (s 9.2) up to just before the rotunda doorway. */
const S0 = -5.88; // entrance wall: the gallery ceiling now runs back through the starting lobby
const S_GALLERY = 9.6; // where the gallery bays were originally stationed (bay rhythm is kept from here)
const S1 = 56.9;
/** Small inset of the entrance-end caps from the entrance wall plane, so they never sit coplanar with it. */
const END_INSET = 0.003;
/** Extra s the lobby coffer ends run toward their dividers (see below). */
const LOBBY_TUCK = 0.016;
const BAY = 3.0; // coffer length along the hall

// Tone-on-tone warm plaster palette, all within a few percent of the ceiling (0xf6f1e7).
const PANEL = new THREE.Color(0xfaf7f0); // recessed coffer face, a touch lighter
const SOFFIT = new THREE.Color(0xf1ebdf); // shallow surround band
const REVEAL_SHADOW = new THREE.Color(0xe3dac9); // soft shadow side of a reveal
const REVEAL_LIGHT = new THREE.Color(0xf3eee3); // lit side of a reveal
const TRIM_FACE = new THREE.Color(0xeee7da); // slim plaster divider underside
const PIN_RIM = new THREE.Color(0xd9d0c0); // thin warm rim of a flush downlight
const PIN_CORE = new THREE.Color(0xfffaf0); // soft warm-white lens

type V3 = { x: number; y: number; z: number };

class Builder {
  pos: number[] = [];
  col: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3, color: THREE.Color): void {
    for (const p of [a, b, c, a, c, d]) {
      this.pos.push(p.x, p.y, p.z);
      this.col.push(color.r, color.g, color.b);
    }
  }
  disc(f: CeilingFrame, u: number, y: number, r: number, color: THREE.Color, n = 20): void {
    const c = P(f, u, 0, y);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const p0 = P(f, u + Math.cos(a0) * r, Math.sin(a0) * r, y);
      const p1 = P(f, u + Math.cos(a1) * r, Math.sin(a1) * r, y);
      for (const p of [c, p0, p1]) {
        this.pos.push(p.x, p.y, p.z);
        this.col.push(color.r, color.g, color.b);
      }
    }
  }
  mesh(name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.name = name;
    return mesh;
  }
}

/** u = lateral offset along the left vector from the path centre, v = offset along the tangent. */
function P(f: CeilingFrame, u: number, v: number, y: number): V3 {
  return { x: f.x + f.lx * u + f.tx * v, y, z: f.z + f.lz * u + f.tz * v };
}

const centre = (f: CeilingFrame) => (f.hL - f.hR) / 2;

/** Flat strip swept along the spline, lateral offsets a0..a1 in metres from the room centre. */
function sweep(b: Builder, frameAt: (s: number) => CeilingFrame, s0: number, s1: number, a0: number, a1: number, y: number, color: THREE.Color, step = 0.3): void {
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  for (let i = 0; i < n; i++) {
    const fa = frameAt(s0 + ((s1 - s0) * i) / n);
    const fb = frameAt(s0 + ((s1 - s0) * (i + 1)) / n);
    b.quad(P(fa, centre(fa) + a0, 0, y), P(fb, centre(fb) + a0, 0, y), P(fb, centre(fb) + a1, 0, y), P(fa, centre(fa) + a1, 0, y), color);
  }
}

/** Vertical reveal face swept along the spline at lateral offset a from the room centre. */
function sweepWall(b: Builder, frameAt: (s: number) => CeilingFrame, s0: number, s1: number, a: number, y0: number, y1: number, color: THREE.Color, step = 0.3): void {
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  for (let i = 0; i < n; i++) {
    const fa = frameAt(s0 + ((s1 - s0) * i) / n);
    const fb = frameAt(s0 + ((s1 - s0) * (i + 1)) / n);
    b.quad(P(fa, centre(fa) + a, 0, y0), P(fb, centre(fb) + a, 0, y0), P(fb, centre(fb) + a, 0, y1), P(fa, centre(fa) + a, 0, y1), color);
  }
}

export function placeHallCeiling(scene: THREE.Scene, frameAt: (s: number) => CeilingFrame): void {
  const b = new Builder();

  // Heights: ceiling plane at 3.68. Everything stays within ~3 cm of it.
  const PANEL_Y = CEILING - 0.006; // recessed coffer face, just under the ceiling plane
  const SURROUND_Y = CEILING - 0.03; // shallow dropped surround (reads as the coffer recess edge)
  const TOP = CEILING - 0.003;

  const INNER = 0.92; // half width of the recessed centre coffers
  const BAND = 0.34; // width of the shallow surround band outside the coffers

  // Bay stations.
  // Same bay length as the established gallery (stationed from S_GALLERY), carried backward through the
  // lobby so the coffer / divider rhythm crosses s = 9.6 without a jump. The lobby stretch before the first
  // full bay station is a shorter end bay closed by the entrance-end caps.
  const count = Math.max(1, Math.round((S1 - S_GALLERY) / BAY));
  const bay = (S1 - S_GALLERY) / count;
  const stations: number[] = [S0];
  let first = S_GALLERY;
  while (first - bay > S0 + 0.5) first -= bay;
  for (let s = first; s <= S1 + 1e-6; s += bay) stations.push(s);
  stations[stations.length - 1] = S1;

  // Shallow surround bands flanking the centre coffers, running the full gallery length.
  // Longitudinal runs are split at S_GALLERY so the established gallery keeps its exact tessellation.
  const runs: [number, number][] = [[S0, S_GALLERY], [S_GALLERY, S1]];
  for (const sg of [-1, 1]) {
    const a0 = sg < 0 ? -(INNER + BAND) : INNER;
    const a1 = sg < 0 ? -INNER : INNER + BAND;
    for (const [r0, r1] of runs) {
      sweep(b, frameAt, r0, r1, a0, a1, SURROUND_Y, SOFFIT);
      // Outer edge reveal up to the ceiling.
      sweepWall(b, frameAt, r0, r1, sg * (INNER + BAND), SURROUND_Y, TOP, REVEAL_LIGHT);
      // Inner edge reveal: the shadow line where the surround meets the recessed coffer.
      sweepWall(b, frameAt, r0, r1, sg * INNER, SURROUND_Y, PANEL_Y, REVEAL_SHADOW);
    }
  }

  const DIV_HALF = 0.045; // slim plaster cross divider half thickness
  for (let i = 0; i < stations.length - 1; i++) {
    // The bay boundary at S_GALLERY now carries a divider like every other interior station.
    let p0 = i === 0 ? stations[i] : stations[i] + DIV_HALF;
    let p1 = i === stations.length - 2 ? stations[i + 1] : stations[i + 1] - DIV_HALF;
    // In the lobby the hall spline runs diagonally to the s axis, so a divider offset of DIV_HALF along the
    // tangent spans less than DIV_HALF in s, while the coffer ends are cut DIV_HALF in s from the station.
    // That left ~6-11 mm open slits between the coffer ends and the divider faces. Run the lobby coffer ends
    // (and their cross reveals) LOBBY_TUCK past the station offset so they tuck inside the divider; the
    // gallery bays after S_GALLERY keep their established cuts.
    if (i > 0 && stations[i] < S_GALLERY - 1e-6) p0 -= LOBBY_TUCK;
    if (i < stations.length - 2 && stations[i + 1] <= S_GALLERY + 1e-6) p1 += LOBBY_TUCK;
    // Gallery side of the divider at S_GALLERY: the established first gallery coffer began on the station
    // itself (no divider there before); start it ~6 mm earlier so it tucks under the new divider face.
    if (i > 0 && Math.abs(stations[i] - S_GALLERY) < 1e-6) p0 -= 0.006;
    // Recessed coffer face.
    sweep(b, frameAt, p0, p1, -INNER, INNER, PANEL_Y, PANEL);
    // Cross-reveal shadows at the coffer ends (where it meets a divider).
    for (const [sEnd, dir] of [[p0, 1], [p1, -1]] as const) {
      if ((sEnd === stations[0] && dir === 1) || (sEnd === stations[stations.length - 1] && dir === -1)) continue;
      const f = frameAt(sEnd);
      const c = centre(f);
      b.quad(P(f, c - INNER, 0, SURROUND_Y), P(f, c + INNER, 0, SURROUND_Y), P(f, c + INNER, 0, PANEL_Y), P(f, c - INNER, 0, PANEL_Y), REVEAL_SHADOW);
    }
  }

  // Slim plaster cross dividers between coffers, spanning the coffers plus the surround bands.
  for (let i = 1; i < stations.length - 1; i++) {
    const f = frameAt(stations[i]);
    const c = centre(f);
    const u0 = c - INNER - BAND;
    const u1 = c + INNER + BAND;
    const yb = SURROUND_Y - 0.012;
    b.quad(P(f, u0, -DIV_HALF, yb), P(f, u1, -DIV_HALF, yb), P(f, u1, DIV_HALF, yb), P(f, u0, DIV_HALF, yb), TRIM_FACE);
    for (const sg of [-1, 1]) {
      const v = sg * DIV_HALF;
      b.quad(P(f, u0, v, yb), P(f, u1, v, yb), P(f, u1, v, TOP), P(f, u0, v, TOP), sg < 0 ? REVEAL_SHADOW : REVEAL_LIGHT);
    }
  }

  // End caps of the surround bands at the gallery ends.
  for (const sEnd of [S0 + END_INSET, S1]) {
    const f = frameAt(sEnd);
    const c = centre(f);
    for (const sg of [-1, 1]) {
      const x0 = c + sg * INNER;
      const x1 = c + sg * (INNER + BAND);
      b.quad(P(f, x0, 0, SURROUND_Y), P(f, x1, 0, SURROUND_Y), P(f, x1, 0, TOP), P(f, x0, 0, TOP), REVEAL_SHADOW);
    }
    b.quad(P(f, c - INNER, 0, PANEL_Y), P(f, c + INNER, 0, PANEL_Y), P(f, c + INNER, 0, TOP), P(f, c - INNER, 0, TOP), REVEAL_LIGHT);
  }

  // Discreet flush pinhole downlights: one centred in each coffer, plus a pair on the
  // side ceiling strips angled toward the portrait walls, in the middle of each bay.
  for (let i = 0; i < stations.length - 1; i++) {
    const sm = (stations[i] + stations[i + 1]) / 2;
    const f = frameAt(sm);
    const c = centre(f);
    b.disc(f, c, PANEL_Y - 0.002, 0.052, PIN_RIM);
    b.disc(f, c, PANEL_Y - 0.0035, 0.036, PIN_CORE);
    const leftRoom = f.hL - c; // distance from room centre to left wall
    const rightRoom = f.hR + c;
    const sideY = CEILING - 0.004;
    for (const [sg, room] of [[1, leftRoom], [-1, rightRoom]] as const) {
      const a = sg * (INNER + BAND + Math.max(0.3, (room - INNER - BAND) * 0.5));
      if (Math.abs(a) > room - 0.25) continue;
      b.disc(f, c + a, sideY - 0.001, 0.05, PIN_RIM);
      b.disc(f, c + a, sideY - 0.002, 0.034, PIN_CORE);
    }
  }

  scene.add(b.mesh("HallCeilingUpgrade"));
}
