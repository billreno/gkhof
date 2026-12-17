// Main hallway / gallery ceiling upgrade: rhythmic dark-walnut cross-beams, recessed
// warm luminous skylight panels along the centre spine, and antique-brass longitudinal
// rails, all following the curved hall spline. Self-contained; wired from hall.ts with one call.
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
const S0 = 9.6;
const S1 = 56.9;
const SPACING = 2.4;

const WALNUT = new THREE.Color(0x4a3223);
const WALNUT_SIDE = new THREE.Color(0x5a3e2b);
const ESPRESSO = new THREE.Color(0x33221a);
const TRIM = new THREE.Color(0x6a4a30);
const REVEAL = new THREE.Color(0x7a5a3c);
const BRASS = new THREE.Color(0xb08d4e);
const BRASS_DARK = new THREE.Color(0x8c6c38);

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
  mesh(): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.name = "HallCeilingUpgrade";
    return mesh;
  }
}

/** Local frame: u = lateral offset along left vector from the path centre, v = along tangent. */
function P(f: CeilingFrame, u: number, v: number, y: number): V3 {
  return { x: f.x + f.lx * u + f.tx * v, y, z: f.z + f.lz * u + f.tz * v };
}

/** Axis-aligned box in the local (u, v) frame of f, optionally with a brass inlay strip on its underside edges. */
function beam(b: Builder, f: CeilingFrame, u0: number, u1: number, v0: number, v1: number, yTop: number, yBot: number, bottom: THREE.Color, side: THREE.Color): void {
  const T = yTop;
  const B = yBot;
  // underside
  b.quad(P(f, u0, v0, B), P(f, u1, v0, B), P(f, u1, v1, B), P(f, u0, v1, B), bottom);
  // long sides (facing -v and +v)
  b.quad(P(f, u0, v0, B), P(f, u0, v0, T), P(f, u1, v0, T), P(f, u1, v0, B), side);
  b.quad(P(f, u1, v1, B), P(f, u1, v1, T), P(f, u0, v1, T), P(f, u0, v1, B), side);
  // ends
  b.quad(P(f, u0, v1, B), P(f, u0, v1, T), P(f, u0, v0, T), P(f, u0, v0, B), side);
  b.quad(P(f, u1, v0, B), P(f, u1, v0, T), P(f, u1, v1, T), P(f, u1, v1, B), side);
}

/** Flat strip swept along the spline between two s values, lateral offsets a0..a1 measured in metres from the room centre. */
function sweep(
  bld: Builder,
  frameAt: (s: number) => CeilingFrame,
  s0: number,
  s1: number,
  a0: number,
  a1: number,
  y: number,
  color: THREE.Color,
  step = 0.3,
): void {
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  const c = (f: CeilingFrame) => (f.hL - f.hR) / 2;
  for (let i = 0; i < n; i++) {
    const fa = frameAt(s0 + ((s1 - s0) * i) / n);
    const fb = frameAt(s0 + ((s1 - s0) * (i + 1)) / n);
    bld.quad(P(fa, c(fa) + a0, 0, y), P(fb, c(fb) + a0, 0, y), P(fb, c(fb) + a1, 0, y), P(fa, c(fa) + a1, 0, y), color);
  }
}

/** Vertical face swept along the spline at lateral offset a (metres from room centre), between y0 and y1. */
function sweepWall(bld: Builder, frameAt: (s: number) => CeilingFrame, s0: number, s1: number, a: number, y0: number, y1: number, color: THREE.Color, step = 0.3): void {
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  const c = (f: CeilingFrame) => (f.hL - f.hR) / 2 + a;
  for (let i = 0; i < n; i++) {
    const fa = frameAt(s0 + ((s1 - s0) * i) / n);
    const fb = frameAt(s0 + ((s1 - s0) * (i + 1)) / n);
    bld.quad(P(fa, c(fa), 0, y0), P(fb, c(fb), 0, y0), P(fb, c(fb), 0, y1), P(fa, c(fa), 0, y1), color);
  }
}

export function placeHallCeiling(scene: THREE.Scene, frameAt: (s: number) => CeilingFrame): void {
  const b = new Builder();
  const glow = new Builder();

  // Beam stations, evenly spaced.
  const count = Math.floor((S1 - S0) / SPACING);
  const span = count * SPACING;
  const start = S0 + (S1 - S0 - span) / 2;
  const stations: number[] = [];
  for (let i = 0; i <= count; i++) stations.push(start + i * SPACING);

  const BEAM_HALF = 0.11; // half thickness along the hall
  const BEAM_BOT = CEILING - 0.2;
  const BEAM_TOP = CEILING - 0.004;

  for (const s of stations) {
    const f = frameAt(s);
    const uL = f.hL - 0.012;
    const uR = -f.hR + 0.012;
    beam(b, f, uR, uL, -BEAM_HALF, BEAM_HALF, BEAM_TOP, BEAM_BOT, ESPRESSO, WALNUT_SIDE);
    // Thin antique-brass inlay line along the lower edges of each beam's underside.
    const yb = BEAM_BOT - 0.003;
    for (const sg of [-1, 1]) {
      const v0 = sg * (BEAM_HALF - 0.035);
      const v1 = sg * (BEAM_HALF - 0.018);
      b.quad(P(f, uR, Math.min(v0, v1), yb), P(f, uL, Math.min(v0, v1), yb), P(f, uL, Math.max(v0, v1), yb), P(f, uR, Math.max(v0, v1), yb), BRASS_DARK);
    }
    // Slightly lighter cap band on the beam sides near the ceiling (subtle moulding).
    for (const sg of [-1, 1]) {
      const v = sg * (BEAM_HALF + 0.002);
      b.quad(P(f, uR, v, CEILING - 0.05), P(f, uL, v, CEILING - 0.05), P(f, uL, v, CEILING - 0.03), P(f, uR, v, CEILING - 0.03), TRIM);
    }
  }

  // Bays between beams: recessed skylight panel along the centre spine + brass rails.
  const SKY_HALF = 0.82; // luminous panel half width
  const FRAME_W = 0.13; // walnut reveal frame width around the panel
  const RAIL_A = SKY_HALF + FRAME_W + 0.2; // brass rail centre offset from room centre
  const RAIL_HALF = 0.035;
  const PANEL_Y = CEILING - 0.012; // recessed glow, just under the ceiling plane
  const FRAME_BOT = CEILING - 0.075;

  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i] + BEAM_HALF;
    const e = stations[i + 1] - BEAM_HALF;
    const inset = 0.0;
    const p0 = a + inset;
    const p1 = e - inset;

    // Luminous panel (separate mesh with gradient texture).
    sweep(glow, frameAt, p0, p1, -SKY_HALF, SKY_HALF, PANEL_Y, new THREE.Color(0xffffff), 0.3);

    // Reveal: walnut frame soffit around the panel, lower than the panel so it reads as recessed.
    sweep(b, frameAt, p0, p1, -(SKY_HALF + FRAME_W), -SKY_HALF, FRAME_BOT, WALNUT);
    sweep(b, frameAt, p0, p1, SKY_HALF, SKY_HALF + FRAME_W, FRAME_BOT, WALNUT);
    // Inner vertical reveals from the frame down-edge up to the panel.
    sweepWall(b, frameAt, p0, p1, -SKY_HALF, FRAME_BOT, PANEL_Y, REVEAL);
    sweepWall(b, frameAt, p0, p1, SKY_HALF, FRAME_BOT, PANEL_Y, REVEAL);
    // Outer vertical faces of the frame.
    sweepWall(b, frameAt, p0, p1, -(SKY_HALF + FRAME_W), FRAME_BOT, CEILING - 0.004, WALNUT_SIDE);
    sweepWall(b, frameAt, p0, p1, SKY_HALF + FRAME_W, FRAME_BOT, CEILING - 0.004, WALNUT_SIDE);
    // Thin brass line on the frame soffit along the inner edge.
    sweep(b, frameAt, p0, p1, -(SKY_HALF + 0.035), -(SKY_HALF + 0.015), FRAME_BOT - 0.003, BRASS);
    sweep(b, frameAt, p0, p1, SKY_HALF + 0.015, SKY_HALF + 0.035, FRAME_BOT - 0.003, BRASS);
    // End caps of the frame against the beams.
    for (const [sEnd] of [[p0], [p1]] as const) {
      const f = frameAt(sEnd);
      const c = (f.hL - f.hR) / 2;
      for (const sg of [-1, 1]) {
        const x0 = c + sg * SKY_HALF;
        const x1 = c + sg * (SKY_HALF + FRAME_W);
        b.quad(P(f, x0, 0, FRAME_BOT), P(f, x1, 0, FRAME_BOT), P(f, x1, 0, CEILING - 0.004), P(f, x0, 0, CEILING - 0.004), WALNUT_SIDE);
      }
      b.quad(P(f, c - SKY_HALF, 0, PANEL_Y), P(f, c + SKY_HALF, 0, PANEL_Y), P(f, c + SKY_HALF, 0, CEILING - 0.004), P(f, c - SKY_HALF, 0, CEILING - 0.004), REVEAL);
    }

    // Antique-brass longitudinal rails, with a slim walnut backing so they read as ceiling rails.
    for (const sg of [-1, 1]) {
      const rc = sg * RAIL_A;
      sweep(b, frameAt, p0, p1, rc - RAIL_HALF - 0.025, rc + RAIL_HALF + 0.025, CEILING - 0.03, WALNUT);
      sweepWall(b, frameAt, p0, p1, rc - RAIL_HALF - 0.025, CEILING - 0.03, CEILING - 0.004, WALNUT_SIDE);
      sweepWall(b, frameAt, p0, p1, rc + RAIL_HALF + 0.025, CEILING - 0.03, CEILING - 0.004, WALNUT_SIDE);
      sweep(b, frameAt, p0, p1, rc - RAIL_HALF, rc + RAIL_HALF, CEILING - 0.034, BRASS);
      sweepWall(b, frameAt, p0, p1, rc - RAIL_HALF, CEILING - 0.034, CEILING - 0.03, BRASS_DARK);
      sweepWall(b, frameAt, p0, p1, rc + RAIL_HALF, CEILING - 0.034, CEILING - 0.03, BRASS_DARK);
    }
  }

  scene.add(b.mesh());

  // Skylight glow: warm daylight with a soft brighter core across the width.
  const cv = document.createElement("canvas");
  cv.width = 64;
  cv.height = 4;
  const g = cv.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, "#f3dfb8");
  grad.addColorStop(0.25, "#fdefd2");
  grad.addColorStop(0.5, "#fff8e8");
  grad.addColorStop(0.75, "#fdefd2");
  grad.addColorStop(1, "#f3dfb8");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 4);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const gm = glow.mesh();
  gm.name = "HallCeilingSkylight";
  // Planar UVs across the panel width: rebuild using lateral fraction.
  const uvs = skylightUVs(stations, BEAM_HALF, SKY_HALF);
  gm.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  (gm.material as THREE.MeshBasicMaterial).map = tex;
  (gm.material as THREE.MeshBasicMaterial).vertexColors = false;
  scene.add(gm);
}

function skylightUVs( stations: number[], beamHalf: number, skyHalf: number): number[] {
  const uv: number[] = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const p0 = stations[i] + beamHalf;
    const p1 = stations[i + 1] - beamHalf;
    const n = Math.max(1, Math.ceil((p1 - p0) / 0.3));
    for (let k = 0; k < n; k++) {
      const ta = (p0 + ((p1 - p0) * k) / n - p0) / (p1 - p0);
      const tb = (p0 + ((p1 - p0) * (k + 1)) / n - p0) / (p1 - p0);
      // matches sweep() vertex order: (a,a0) (b,b0) (b,b1) (a,a0) (b,b1) (a,a1); a0 = -SKY_HALF
      uv.push(0, ta, 0, tb, 1, tb, 0, ta, 1, tb, 1, ta);
    }
  }
  void skyHalf;
  return uv;
}
