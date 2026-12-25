// Main hallway / gallery ceiling (continued back through the starting lobby to the entrance wall): a quiet, minimal contemporary museum ceiling.
// Shallow tone-on-tone warm-plaster coffers along a gently recessed centre bay, divided by
// slim plaster cross reveals, with discreet flush pinhole downlights. Follows the curved
// hall spline. No dark beams, no brass, no glowing strips. Wired from hall.ts with one call.
import * as THREE from "three";
import { foundationsWaveSamples } from "./foundationsGallery";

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
const S0 = -5.88; // entrance wall
/** Billy t857u (Option 4) + t868u: the smoked-walnut wood ceiling below now runs the whole Women's Hall
 *  from the entrance wall to the rotunda doorway, so the warm-plaster coffers are no longer built. */
const PLASTER_S0 = 56.9; // = S1: no plaster coffers remain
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
  const runs: [number, number][] = [[PLASTER_S0, S1]];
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
    if (stations[i + 1] <= PLASTER_S0 + 1e-6) continue; // starting hallway: wood ceiling instead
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
    if (stations[i] < PLASTER_S0 - 1e-6) continue; // starting hallway: wood ceiling instead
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
  for (const sEnd of [S1]) { // lobby entrance-end caps removed with the lobby plaster coffers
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
    if (stations[i + 1] <= PLASTER_S0 + 1e-6) continue; // starting hallway: wood ceiling instead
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

  if (PLASTER_S0 < S1 - 1e-6) scene.add(b.mesh("HallCeilingUpgrade"));
  placeStartingHallWoodCeiling(scene, frameAt);
}

// ---------------------------------------------------------------------------------------------
// Starting hallway (Women's GKHOF lobby) ceiling: Billy t857u, Round 3 Option 4.
// Full edge-to-edge smoked-walnut wide planks from the entrance wall (s = -5.88) to the gallery
// transition at s = 9.6, across the whole lobby including the recessed Ask the Host alcove and
// following the wavy Foundations wall. A shallow dropped wood-toned perimeter soffit (~0.42 m wide,
// 7.5 cm drop) frames the ceiling along the entrance wall, the glass wall, the left foyer wall,
// the alcove and the wavy wall, open toward the gallery. Discreet warm pinhole downlights.
// ---------------------------------------------------------------------------------------------
const WOOD_S0 = -5.88;
// Billy t868u ("keep the brown roof going in the hallway"): carried on past the old s = 9.6 gallery
// transition, down the whole hallway, ending on the rotunda doorway arc (circle R 8.4 about ROT_S + 8.4).
const ROT_DOOR_S = 57.6;
const ROT_DOOR_R = 8.4;
const WOOD_S1 = 58.2; // clamp bound past the doorway arc (the side walls meet the arc near s 57.9)
const WOOD_MAIN_Y = CEILING - 0.012; // 3.668: under the shell ceiling (3.68) and the alcove ceiling (3.676)
const WOOD_SOFFIT_Y = CEILING - 0.088; // 3.592: dropped perimeter soffit underside
const SOFFIT_W = 0.42; // soffit width in from the walls
const WALL_TUCK = 0.025; // run the wood a little into the walls so no slit opens at the edges
const ALC_S0 = -0.42;
const ALC_S1 = 2.52;
const ALC_BACK_LAT = 6.84; // alcove recess ceiling reaches lat ~6.82; tuck past it
const WOOD_TILE_M = 3.2; // texture tile size in metres

type OP = { x: number; z: number; s: number; lat: number };

/** Smoked-walnut wide-plank texture: planks run across the hall (constant-s joints), ~0.2 m wide. */
function smokedWalnutTexture(): THREE.CanvasTexture {
  const N = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = N;
  canvas.height = N;
  const g = canvas.getContext("2d")!;
  let seed = 4177;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  // Canvas y = along the hall (s); planks are horizontal bands stacked along y.
  const planks = 16; // 3.2 m / 16 = 0.20 m planks
  const ph = N / planks;
  const base = [116, 80, 52];
  for (let i = 0; i < planks; i++) {
    const tone = 0.9 + rnd() * 0.2;
    const warm = (rnd() - 0.5) * 8;
    g.fillStyle = `rgb(${Math.round(base[0] * tone + warm)}, ${Math.round(base[1] * tone + warm * 0.5)}, ${Math.round(base[2] * tone)})`;
    g.fillRect(0, i * ph, N, ph + 1);
    // Long grain streaks along the plank (canvas x), wrapped seamlessly in x.
    for (let k = 0; k < 46; k++) {
      const y = i * ph + 2 + rnd() * (ph - 4);
      const dark = rnd() < 0.62;
      g.strokeStyle = dark ? `rgba(62, 40, 24, ${0.08 + rnd() * 0.16})` : `rgba(168, 124, 84, ${0.06 + rnd() * 0.12})`;
      g.lineWidth = 0.6 + rnd() * 1.4;
      const amp = 0.6 + rnd() * 1.8;
      const freq = 1 + Math.floor(rnd() * 3);
      const phase = rnd() * Math.PI * 2;
      g.beginPath();
      for (let x = 0; x <= N; x += 8) {
        const yy = y + Math.sin((x / N) * Math.PI * 2 * freq + phase) * amp;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
    // Plank joint (dark hairline) at the top of each plank.
    g.fillStyle = "rgba(48, 30, 18, 0.55)";
    g.fillRect(0, i * ph, N, 1.6);
    // Occasional staggered butt joint across the plank.
    if (rnd() < 0.55) {
      const bx = rnd() * N;
      g.fillStyle = "rgba(48, 30, 18, 0.4)";
      g.fillRect(bx, i * ph, 1.6, ph);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Left boundary of the lobby ceiling at s: the alcove back inside the recess, the wavy wall, else the left wall. */
function lobbyLeftLat(wave: { s: number; x: number; z: number }[], frameAt: (s: number) => CeilingFrame, s: number, hL: number): number {
  if (s > ALC_S0 && s < ALC_S1) return ALC_BACK_LAT;
  if (s >= 2.52 && s <= 8.2) {
    let best = Infinity;
    let lat = hL;
    for (const q of wave) {
      if (Math.abs(q.s - s) < best) {
        best = Math.abs(q.s - s);
        const f = frameAt(q.s);
        lat = (q.x - f.x) * f.lx + (q.z - f.z) * f.lz;
      }
    }
    return lat;
  }
  return hL;
}

/**
 * Foundations curve samples with their TRUE hall coordinates (s, lat). Since 8a658b8 the sample
 * field `s` is only a curve parameter, so project each point onto the hall spline instead.
 */
function waveBoundary(frameAt: (s: number) => CeilingFrame): { s: number; lat: number; x: number; z: number }[] {
  const coarse: CeilingFrame[] = [];
  for (let s = 2.0; s <= 8.85; s += 0.1) coarse.push(frameAt(s));
  return foundationsWaveSamples(frameAt, 240).map((q) => {
    let best = 2.52;
    let bd = Infinity;
    for (const f of coarse) {
      const d = Math.abs((q.x - f.x) * f.tx + (q.z - f.z) * f.tz);
      if (d < bd) {
        bd = d;
        best = f.s;
      }
    }
    for (const [half, step] of [
      [0.12, 0.01],
      [0.012, 0.001],
    ] as const) {
      const lo = Math.max(2.0, best - half);
      const hi = Math.min(8.8, best + half);
      for (let s = lo; s <= hi; s += step) {
        const f = frameAt(s);
        const d = Math.abs((q.x - f.x) * f.tx + (q.z - f.z) * f.tz);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
    }
    const f = frameAt(best);
    return { s: best, lat: (q.x - f.x) * f.lx + (q.z - f.z) * f.lz, x: q.x, z: q.z };
  });
}

function placeStartingHallWoodCeiling(scene: THREE.Scene, frameAt: (s: number) => CeilingFrame): void {
  const at = (s: number, lat: number): OP => {
    const f = frameAt(s);
    return { x: f.x + f.lx * lat, z: f.z + f.lz * lat, s, lat };
  };
  // Boundary polyline of the lobby along its walls, from the gallery-end right corner, back along
  // the glass wall, across the entrance wall, and forward along the left side (alcove recess and
  // wavy Foundations wall), ending at the gallery-end left corner. Not closed across s = WOOD_S1.
  const wall: OP[] = [];
  const ds = 0.1;
  // Rotunda doorway arc: centre ROT_DOOR_R past the frame at ROT_DOOR_S along its tangent.
  const fr = frameAt(ROT_DOOR_S);
  const RC = { x: fr.x + fr.tx * ROT_DOOR_R, z: fr.z + fr.tz * ROT_DOOR_R };
  const distC = (p: { x: number; z: number }) => Math.hypot(p.x - RC.x, p.z - RC.z);
  /** Largest s <= WOOD_S1 where the wall point at lateral offset `lat` is still outside the rotunda circle. */
  const arcHitS = (lat: number): number => {
    let lo = 54;
    let hi = WOOD_S1;
    if (distC(at(hi, lat)) > ROT_DOOR_R) return hi;
    for (let k = 0; k < 40; k++) {
      const m = (lo + hi) / 2;
      if (distC(at(m, lat)) > ROT_DOOR_R) lo = m;
      else hi = m;
    }
    return lo;
  };
  const rightLatEnd = -frameAt(WOOD_S1).hR - WALL_TUCK;
  const leftLatEnd = frameAt(WOOD_S1).hL + WALL_TUCK;
  // Billy t892u ("the brown ceiling pattern is unfinished. it should finish out to the end of the hallway"):
  // the corridor side walls and the shell ceiling carry on past the rotunda doorway arc to the hallway end
  // s = 58.2 (ROT_S + 0.6). Stopping the wood on the arc left a bare white shell-ceiling strip between the
  // arc and s = 58.2, with the square soffit band ends (~57.91 / ~57.94) jutting out beside it. Run both
  // side edges on to the hallway end instead (the arc helpers above are kept only for reference).
  void arcHitS;
  void rightLatEnd;
  void leftLatEnd;
  // GKH-272: the corridor side walls now stop on the rotunda doorway chord (s = ROT_DOOR_S = 57.6), so
  // the walnut ceiling ends on that chord too; carried on to 58.2 its corners jutted past the wall ends
  // into the rotunda as pointed overhangs.
  const sEndR = ROT_DOOR_S;
  const sEndL = ROT_DOOR_S;
  const sPush = (arr: number[], a: number, b: number) => {
    const n = Math.max(1, Math.ceil(Math.abs(b - a) / ds));
    for (let i = 0; i <= n; i++) arr.push(a + ((b - a) * i) / n);
  };
  // Right (glass) wall, s from WOOD_S1 down to WOOD_S0.
  const rs: number[] = [];
  sPush(rs, sEndR, WOOD_S0);
  // GKH-300: across the map cove mouth (right wall, s 37.95-43.05) there is no wall to tuck into, so the
  // 25 mm outward tuck carried the walnut ceiling edge and the soffit's outer edge ~25 mm into the cove.
  // At each cove jamb the cove side wall leaves the hall wall line, and that tucked edge crossed the cove
  // wall plane a few cm inside the cove, so the ceiling edge and the soffit edge poked past the cream
  // corner as small tabs. Run the boundary on the hall wall line across the mouth, landing exactly on
  // both jambs; the short diagonals from the tucked line to each jamb lie inside the solid hall wall.
  const MOUTH_S0 = 40.5 - 2.55;
  const MOUTH_S1 = 40.5 + 2.55;
  const rsAdj: number[] = [];
  for (const s of rs) {
    rsAdj.push(s);
    for (const m of [MOUTH_S1, MOUTH_S0]) {
      if (s > m + 1e-6 && !rs.includes(m) && !rsAdj.includes(m)) {
        const next = rs[rs.indexOf(s) + 1];
        if (next !== undefined && next < m - 1e-6) rsAdj.push(m);
      }
    }
  }
  for (const s of rsAdj) {
    const inMouth = s >= MOUTH_S0 - 1e-6 && s <= MOUTH_S1 + 1e-6;
    // GKH-300 (RL side): past the Research Library jamb (s < 37.95) the boundary follows the angled
    // cove side wall, and the 25 mm outward tuck there starts right at the jamb: the edge jumped 25 mm
    // off the wall line immediately past the jamb point, so the ceiling edge and the soffit edge stuck
    // out past the cream corner as two small stepped tabs. Keep the boundary on the wall line for the
    // first stretch past that jamb, then ease the tuck back in over the next stretch (both transitions
    // lie inside the solid cove side wall), so the edge leaves the jamb flush with the corner.
    const RL_FLUSH = 0.45;
    const RL_EASE = 0.6;
    let tuck = inMouth ? 0 : WALL_TUCK;
    if (!inMouth && s < MOUTH_S0) {
      const d = MOUTH_S0 - s;
      if (d <= RL_FLUSH) tuck = 0;
      else if (d < RL_FLUSH + RL_EASE) tuck = WALL_TUCK * (d - RL_FLUSH) / RL_EASE;
    }
    // GKH-300 (RL header end): the mouth-side boundary runs on the hall wall line and lands on the
    // jamb (u = 0), but the Research Library header beam extends 30 mm past that jamb to u = -0.03,
    // and the wall line itself is already ~39 mm to the +u side of the header end where it crosses
    // the header's front face. From the cove the walnut edge therefore runs ~20 px left of the
    // header end and reads as a stepped tab. Shift the boundary toward the header end (negative
    // tuck) for a short stretch on the mouth side of the RL jamb, then ease back to the wall line
    // well before the world-map jamb.
    if (inMouth && s >= MOUTH_S0 - 1e-6) {
      const d = s - MOUTH_S0;
      const RL_END_SHIFT = 0.066;
      const RL_END_HOLD = 0.18;
      const RL_END_EASE = 0.55;
      if (d <= RL_END_HOLD) tuck = -RL_END_SHIFT;
      else if (d < RL_END_HOLD + RL_END_EASE) tuck = -RL_END_SHIFT * (1 - (d - RL_END_HOLD) / RL_END_EASE);
    }
    wall.push(at(s, -frameAt(s).hR - tuck));
  }
  // Entrance wall, right corner to left corner.
  {
    const f = frameAt(WOOD_S0);
    const a = -f.hR - WALL_TUCK;
    const b = f.hL + WALL_TUCK;
    const n = Math.ceil((b - a) / ds);
    for (let i = 1; i <= n; i++) wall.push(at(WOOD_S0, a + ((b - a) * i) / n));
  }
  // Left side forward: wall, alcove recess, wavy wall, wall.
  const ls: number[] = [];
  sPush(ls, WOOD_S0, ALC_S0);
  for (const s of ls.slice(1)) wall.push(at(s, frameAt(s).hL + WALL_TUCK));
  // Into the alcove.
  {
    const a = frameAt(ALC_S0).hL + WALL_TUCK;
    const n = Math.ceil((ALC_BACK_LAT - a) / ds);
    for (let i = 1; i <= n; i++) wall.push(at(ALC_S0, a + ((ALC_BACK_LAT - a) * i) / n));
    const ss: number[] = [];
    sPush(ss, ALC_S0, ALC_S1);
    for (const s of ss.slice(1)) wall.push(at(s, ALC_BACK_LAT));
    // Billy t884u: end the drum-side cheek on the same tucked line (hL + WALL_TUCK) as the wave samples that
    // follow, so the polyline turns the corner cleanly instead of stepping 25 mm back out; that tiny reverse
    // jog gave the corner a sideways normal and the mitred soffit edge shot out into a jagged spike.
    const b = frameAt(ALC_S1).hL + WALL_TUCK;
    const m = Math.ceil((ALC_BACK_LAT - b) / ds);
    for (let i = 1; i <= m; i++) wall.push(at(ALC_S1, ALC_BACK_LAT - ((ALC_BACK_LAT - b) * i) / m));
  }
  // Wavy Foundations wall.
  const wave = waveBoundary(frameAt);
  for (const q of wave.slice(1)) {
    const f = frameAt(q.s);
    // Move WALL_TUCK behind the wave face (away from the foyer).
    wall.push({ x: q.x + f.lx * WALL_TUCK, z: q.z + f.lz * WALL_TUCK, s: q.s, lat: q.lat + WALL_TUCK });
  }
  const ts: number[] = [];
  sPush(ts, 8.2, sEndL);
  for (const s of ts.slice(1)) wall.push(at(s, frameAt(s).hL + WALL_TUCK));

  // Perimeter soffit follows the wall polyline only (open across the rotunda doorway).
  // GKH-272: the corridor side walls now stop on the rotunda doorway chord (s = ROT_DOOR_S = 57.6)
  // instead of carrying on to s = 58.2, so the perimeter soffit ends on that chord too; carried on to
  // 58.2 its square ends jutted into the rotunda past the wall ends as an overhang with an open lip.
  const soffitWall = (() => {
    const w = wall.slice();
    const lerp = (a: OP, b: OP): OP => {
      const t = (ROT_DOOR_S - a.s) / (b.s - a.s);
      return at(ROT_DOOR_S, a.lat + (b.lat - a.lat) * t);
    };
    // Polyline starts at the right-wall end (s = 58.2) and finishes at the left-wall end (s = 58.2).
    while (w.length > 2 && w[0].s > ROT_DOOR_S + 1e-6 && w[1].s > ROT_DOOR_S + 1e-6) w.shift();
    if (w[0].s > ROT_DOOR_S + 1e-6) w[0] = lerp(w[1], w[0]);
    while (w.length > 2 && w[w.length - 1].s > ROT_DOOR_S + 1e-6 && w[w.length - 2].s > ROT_DOOR_S + 1e-6) w.pop();
    if (w[w.length - 1].s > ROT_DOOR_S + 1e-6) w[w.length - 1] = lerp(w[w.length - 2], w[w.length - 1]);
    return w;
  })();
  // Close the ceiling from the left wall end to the right wall end along the rotunda doorway arc
  // (GKH-272; it used to close straight across the hallway end s = WOOD_S1 = 58.2).
  {
    const a = wall[wall.length - 1];
    const b = wall[0];
    const n = 32;
    // ...then follow each jamb return out to the rotunda doorway arc, and from each arc end carry the
    // walnut straight on (radially, in line with the jamb) to the hallway end s = WOOD_S1, closing
    // straight across there. The crescent and the strip past the arc stay walnut (Billy t892u), while
    // the old side edges that ran on past the chord outside the jambs (pointed corner overhangs) are gone.
    const Ra = ROT_DOOR_R + 0.05;
    const endL = at(WOOD_S1, a.lat);
    const endR = at(WOOD_S1, b.lat);
    const radial = (e: OP): OP => {
      const dx = e.x - RC.x;
      const dz = e.z - RC.z;
      const l = Math.hypot(dx, dz);
      const x = RC.x + (dx / l) * Ra;
      const z = RC.z + (dz / l) * Ra;
      return { x, z, s: ROT_DOOR_S, lat: (x - fr.x) * fr.lx + (z - fr.z) * fr.lz };
    };
    const arcL = radial(endL);
    const arcR = radial(endR);
    wall.push(arcL, endL);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = endL.x + (endR.x - endL.x) * t;
      const z = endL.z + (endR.z - endL.z) * t;
      wall.push({ x, z, s: WOOD_S1, lat: endL.lat + (endR.lat - endL.lat) * t });
    }
    wall.push(endR, arcR);
  }
  // Closed outline of the whole ceiling footprint = wall polyline + the straight hallway-end closure.
  const outline = wall;
  const v2 = (p: OP) => new THREE.Vector2(p.x, p.z);
  const contour = outline.map(v2);

  const tex = smokedWalnutTexture();
  const woodMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const soffitMat = new THREE.MeshBasicMaterial({ map: tex, color: 0xd9cfc4, side: THREE.DoubleSide });
  const riserMat = new THREE.MeshBasicMaterial({ map: tex, color: 0xb8a898, side: THREE.DoubleSide });

  const uvOf = (p: OP): [number, number] => {
    // u across the hall (lat), v along the hall (s): planks run across the hall.
    void p;
    return [0, 0];
  };
  void uvOf;
  // UV from world position projected on the local frame is curved; use lat/s stored per vertex, and for
  // triangulated interior vertices recover (s, lat) from the nearest stored point? Triangulation keeps
  // only input vertices, so keep a lookup from (x,z) to (s,lat).
  const key = (x: number, z: number) => `${x.toFixed(4)},${z.toFixed(4)}`;
  const lookup = new Map<string, OP>();
  const buildMesh = (verts: OP[], tris: number[][], y: number, mat: THREE.Material, name: string) => {
    void verts;
    const pos: number[] = [];
    const uv: number[] = [];
    for (const t of tris) {
      for (const i of t) {
        const p = verts[i];
        pos.push(p.x, y, p.z);
        uv.push(p.lat / WOOD_TILE_M, p.s / WOOD_TILE_M);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    scene.add(m);
    return m;
  };
  void lookup;
  void key;

  // Main wood plane over the whole footprint.
  const mainTris = THREE.ShapeUtils.triangulateShape(contour, []);
  buildMesh(outline, mainTris, WOOD_MAIN_Y, woodMat, "StartingHallWoodCeiling");

  // Dropped perimeter soffit: wall polyline offset inward by SOFFIT_W, built per-station in (s, lat)
  // so the band follows the alcove and wave exactly. Built as a closed loop: offset line forward, then
  // back along the wall polyline... use strips between consecutive wall points and their offsets.
  const soffit = buildSoffitBand(soffitWall, frameAt);
  buildMesh(soffit.verts, soffit.tris, WOOD_SOFFIT_Y, soffitMat, "StartingHallWoodSoffit");
  // Vertical step face along the inner edge of the soffit.
  {
    const pos: number[] = [];
    const uv: number[] = [];
    const inner = soffit.inner;
    for (let i = 0; i < inner.length - 1; i++) {
      const a = inner[i];
      const b = inner[i + 1];
      const quad: [OP, number][] = [
        [a, WOOD_SOFFIT_Y],
        [b, WOOD_SOFFIT_Y],
        [b, WOOD_MAIN_Y],
        [a, WOOD_SOFFIT_Y],
        [b, WOOD_MAIN_Y],
        [a, WOOD_MAIN_Y],
      ];
      for (const [p, y] of quad) {
        pos.push(p.x, y, p.z);
        uv.push(p.lat / WOOD_TILE_M, p.s / WOOD_TILE_M);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, riserMat);
    m.name = "StartingHallWoodSoffitStep";
    scene.add(m);
  }

  // Discreet warm pinhole downlights.
  {
    const pos: number[] = [];
    const col: number[] = [];
    const rim = new THREE.Color(0x6a4a30);
    const core = new THREE.Color(0xfff1dc);
    const disc = (s: number, lat: number, y: number, r: number, c: THREE.Color) => {
      const cpt = at(s, lat);
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        const p0 = at(s + Math.sin(a0) * r, lat + Math.cos(a0) * r);
        const p1 = at(s + Math.sin(a1) * r, lat + Math.cos(a1) * r);
        for (const p of [cpt, p0, p1]) {
          pos.push(p.x, y, p.z);
          col.push(c.r, c.g, c.b);
        }
      }
    };
    for (let s = -4.6; s < WOOD_S1 - 0.8; s += 2.4) {
      const f = frameAt(s);
      const c = centre(f);
      disc(s, c, WOOD_MAIN_Y - 0.0015, 0.05, rim);
      disc(s, c, WOOD_MAIN_Y - 0.0025, 0.034, core);
      const sSide = s + 1.2 < WOOD_S1 - 0.6 ? s + 1.2 : s;
      const fs = frameAt(sSide);
      const cs = centre(fs);
      const leftLimit = lobbyLeftLat(wave, frameAt, sSide, fs.hL);
      for (const lat of [cs - (fs.hR + cs) * 0.55, cs + (leftLimit - cs) * 0.55]) {
        disc(sSide, lat, WOOD_MAIN_Y - 0.0015, 0.046, rim);
        disc(sSide, lat, WOOD_MAIN_Y - 0.0025, 0.031, core);
      }
    }
    // One light inside the alcove.
    disc(1.05, 6.1, WOOD_MAIN_Y - 0.0015, 0.046, rim);
    disc(1.05, 6.1, WOOD_MAIN_Y - 0.0025, 0.031, core);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.name = "StartingHallWoodDownlights";
    scene.add(m);
  }
}

/**
 * Perimeter soffit band. The inner edge is the wall polyline moved SOFFIT_W toward the room interior.
 * Offset is done in the (s, lat) frame with mitred corners, then converted to world space.
 */
function buildSoffitBand(
  wall: OP[],
  frameAt: (s: number) => CeilingFrame,
): { verts: OP[]; tris: number[][]; inner: OP[] } {
  // Work in a locally flat metric (s, lat): the hall curvature over the lobby is mild.
  const P2 = wall.map((p) => ({ s: p.s, lat: p.lat }));
  const n = P2.length;
  // Interior side: the polyline runs right wall backward, across entrance, left side forward, so the
  // interior is on the left of travel direction in (s, lat)? Determine per segment by testing toward
  // the room centre at that s.
  const normals: { s: number; lat: number }[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = P2[i];
    const b = P2[i + 1];
    let ds = b.s - a.s;
    let dl = b.lat - a.lat;
    const len = Math.hypot(ds, dl) || 1;
    ds /= len;
    dl /= len;
    let ns = -dl;
    let nl = ds;
    const ms = (a.s + b.s) / 2;
    const ml = (a.lat + b.lat) / 2;
    const f = frameAt(Math.min(WOOD_S1, Math.max(WOOD_S0, ms)));
    const cs = ms;
    let cl = centre(f);
    // Inside the alcove recess the interior is still toward the foyer (decreasing lat).
    if (ml > f.hL + 0.05) cl = f.hL - 1.0;
    let rs = cs;
    let rl = cl;
    if (Math.abs(ds) < 0.35 * Math.abs(dl)) {
      // Transverse wall (entrance wall, alcove cheeks): the interior lies along s.
      rl = ml;
      if (ms < WOOD_S0 + 0.05) rs = ms + 1; // entrance wall
      else if (Math.abs(ms - ALC_S0) < 0.05) rs = ms + 1; // alcove shop-side cheek: alcove is on +s
      else if (Math.abs(ms - ALC_S1) < 0.05) rs = ms - 1; // alcove drum-side cheek: alcove is on -s
      else rs = ms + 1;
    }
    if ((rs - ms) * ns + (rl - ml) * nl < 0) {
      ns = -ns;
      nl = -nl;
    }
    normals.push({ s: ns, lat: nl });
  }
  const innerSL: { s: number; lat: number }[] = [];
  for (let i = 0; i < n; i++) {
    const n0 = normals[Math.max(0, i - 1)];
    const n1 = normals[Math.min(n - 2, i)];
    let ms = n0.s + n1.s;
    let ml = n0.lat + n1.lat;
    const len = Math.hypot(ms, ml) || 1;
    ms /= len;
    ml /= len;
    const cosHalf = Math.max(0.45, ms * n1.s + ml * n1.lat);
    const d = SOFFIT_W / cosHalf;
    innerSL.push({ s: P2[i].s + ms * d, lat: P2[i].lat + ml * d });
  }
  // Keep the band ends at the gallery seam square: clamp inner end points to s <= WOOD_S1 - nothing.
  const toWorld = (q: { s: number; lat: number }): OP => {
    const f = frameAt(q.s);
    return { x: f.x + f.lx * q.lat, z: f.z + f.lz * q.lat, s: q.s, lat: q.lat };
  };
  const inner = innerSL.map(toWorld);
  const outer = wall;
  const verts = outer.concat(inner);
  const tris: number[][] = [];
  for (let i = 0; i < n - 1; i++) {
    const o0 = i;
    const o1 = i + 1;
    const i0 = n + i;
    const i1 = n + i + 1;
    tris.push([o0, o1, i1], [o0, i1, i0]);
  }
  return { verts, tris, inner };
}
