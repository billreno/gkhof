// Starting lobby / foyer ceiling: an architectural contemporary museum ceiling.
// - Stepped travertine/plaster crown molding all round the foyer perimeter (entrance wall, glass
//   wall head rail, left foyer wall, Museum Shop header, host-alcove mouth and the inside of the
//   host alcove, and the Dick, Kerr Ladies drum with its fillet returns), so every wall-to-ceiling
//   joint reads as a finished step.
// - A soft warm cove-glow band just inside the crown.
// - A central composition of three shallow recessed warm-plaster coffers framed by pale
//   travertine beams, each coffer lined with slim warm-walnut timber slats, plus subtle
//   warm-brass recessed downlights.
// Everything hangs within ~12 cm of the 3.68 m ceiling plane. Wired from hall.ts with one call.
import * as THREE from "three";
import type { CeilingFrame } from "./hallCeiling";

const CEILING = 3.68;
const S_ENTRANCE = -5.88;
const S_END = 9.6; // main-hall ceiling treatment starts here

// Palette (warm, understated).
const TRAV_FACE = new THREE.Color(0xe9dfcc); // travertine crown / beam face
const TRAV_UNDER = new THREE.Color(0xe1d5bf); // travertine underside
const PLASTER_STEP = new THREE.Color(0xf2ece1); // upper plaster step of the crown
const PLASTER_UNDER = new THREE.Color(0xece4d6);
const SHADOW = new THREE.Color(0xd8cdba); // soft shadow reveal
const LIT = new THREE.Color(0xf4efe5);
const GLOW = new THREE.Color(0xfbe9c6); // warm cove glow
const GLOW_SOFT = new THREE.Color(0xf8e6c4);
const WALNUT = new THREE.Color(0x7a5538); // warm walnut slat underside
const WALNUT_SIDE = new THREE.Color(0x6a4830);
const COFFER = new THREE.Color(0xfaf6ee); // recessed coffer face
const BRASS = new THREE.Color(0xb8914f);
const LENS = new THREE.Color(0xfff4dc);

type V3 = { x: number; y: number; z: number };
type SU = [number, number];

class Builder {
  pos: number[] = [];
  col: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3, color: THREE.Color): void {
    for (const p of [a, b, c, a, c, d]) {
      this.pos.push(p.x, p.y, p.z);
      this.col.push(color.r, color.g, color.b);
    }
  }
  tri(a: V3, b: V3, c: V3, color: THREE.Color): void {
    for (const p of [a, b, c]) {
      this.pos.push(p.x, p.y, p.z);
      this.col.push(color.r, color.g, color.b);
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

type FrameAt = (s: number) => CeilingFrame;

function P(frameAt: FrameAt, s: number, u: number, y: number): V3 {
  const f = frameAt(s);
  return { x: f.x + f.lx * u, y, z: f.z + f.lz * u };
}

/** Left lobby wall: base half width plus the Pioneers-side widening (mirrors hall.ts). */
function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}
function baseHalf(s: number): number {
  if (s <= 4.5) return 5.35;
  if (s >= 9.2) return 2.38;
  return 5.35 + (2.38 - 5.35) * smoothstep((s - 4.5) / 4.7);
}
function lobbyWiden(s: number): number {
  const bump = (q: number) => {
    if (!(q > 5.46 && q < 9.5)) return 0;
    const mid = (5.46 + 9.5) / 2;
    const w = (9.5 - 5.46) / 2;
    const c = Math.cos((((q - mid) / w) * Math.PI) / 2);
    return 2.55 * c * c;
  };
  if (s <= 8.6) return bump(s);
  if (s >= 10.5) return 0;
  const e0 = bump(8.6);
  const lin = e0 * (1 - (s - 8.6) / 1.9);
  const w = smoothstep((s - 8.6) / 0.3);
  return bump(s) * (1 - w) + lin * w;
}
const leftWall = (s: number) => baseHalf(s) + lobbyWiden(s);
const rightWall = (s: number) => baseHalf(s);

/** Dick, Kerr Ladies drum + fillet returns, foyer-facing outline sampled from the built geometry, (s, u). */
const DRUM: SU[] = [[2.576,5.35],[2.5984,5.3493],[2.6208,5.3473],[2.643,5.344],[2.6651,5.3394],[2.6872,5.3334],[2.7089,5.3262],[2.7303,5.3177],[2.7514,5.3079],[2.7722,5.2969],[2.7925,5.2848],[2.8123,5.2714],[2.8316,5.2569],[2.8503,5.2413],[2.8685,5.2246],[2.8861,5.2068],[2.9028,5.1881],[2.9189,5.1684],[2.9342,5.1477],[2.9488,5.1262],[2.9625,5.1039],[2.9754,5.0807],[2.9874,5.0569],[2.9984,5.0324],[3.0085,5.0072],[3.0177,4.9816],[3.0259,4.9554],[3.0331,4.9287],[3.0392,4.9016],[3.056,4.8264],[3.0728,4.7606],[3.0914,4.6956],[3.1116,4.6314],[3.1335,4.5681],[3.1572,4.5056],[3.1825,4.4443],[3.2094,4.3839],[3.2379,4.3248],[3.2681,4.2668],[3.2997,4.2101],[3.3329,4.1548],[3.3674,4.1007],[3.4035,4.0482],[3.441,3.9973],[3.4797,3.9478],[3.5198,3.8999],[3.5612,3.8538],[3.6038,3.8094],[3.6477,3.7667],[3.6926,3.7257],[3.7387,3.6867],[3.7858,3.6495],[3.8339,3.6143],[3.883,3.581],[3.9331,3.5497],[3.9839,3.5204],[4.0356,3.4933],[4.088,3.4681],[4.1411,3.4451],[4.195,3.4241],[4.2493,3.4054],[4.3043,3.3888],[4.3597,3.3744],[4.4157,3.3621],[4.472,3.3522],[4.5286,3.3443],[4.5856,3.3388],[4.6427,3.3354],[4.7,3.3343],[4.7575,3.3354],[4.815,3.3388],[4.8724,3.3443],[4.9299,3.3521],[4.9871,3.3621],[5.0443,3.3742],[5.1013,3.3885],[5.1579,3.4052],[5.2143,3.4238],[5.2702,3.4446],[5.3256,3.4674],[5.3806,3.4925],[5.435,3.5194],[5.4888,3.5485],[5.5419,3.5795],[5.5942,3.6126],[5.6458,3.6476],[5.6965,3.6844],[5.7463,3.7231],[5.7951,3.7636],[5.843,3.8059],[5.8897,3.8499],[5.9354,3.8956],[5.9798,3.943],[6.023,3.992],[6.0649,4.0425],[6.1055,4.0945],[6.1447,4.1479],[6.1824,4.2028],[6.2186,4.2588],[6.2533,4.3163],[6.2863,4.375],[6.3177,4.4348],[6.3474,4.4957],[6.3753,4.5576],[6.4015,4.6204],[6.4258,4.6842],[6.4482,4.7488],[6.4687,4.8142],[6.4873,4.8803],[6.5038,4.9469],[6.5183,5.0142],[6.5308,5.0819],[6.5411,5.1499],[6.5494,5.2184],[6.5555,5.2871],[6.5593,5.356],[6.5635,5.4018],[6.5719,5.4525],[6.5847,5.5022],[6.6015,5.5507],[6.6223,5.5975],[6.6471,5.6422],[6.6755,5.6845],[6.7075,5.724],[6.7429,5.7606],[6.7814,5.794],[6.8227,5.8237],[6.8665,5.8496],[6.9126,5.8716],[6.9606,5.8894],[7.0101,5.903],[7.0608,5.912],[7.1123,5.9167],[7.1642,5.9168],[7.2161,5.9124],[7.2674,5.9035],[7.3181,5.8902],[7.3674,5.8726],[7.4151,5.8509],[7.4608,5.825],[7.5041,5.7954],[7.5445,5.7622],[7.5819,5.7258],[7.616,5.6862]];

// Foyer features (s along the hall, u lateral, + = left).
const SHOP_S1 = -0.42;
const ALC_S0 = -0.42;
const ALC_S1 = 1.68;
const ALC_BACK = 6.82;
const SHOP_FACE = 5.325; // foyer face of the Museum Shop header (u 5.33)

type XZ = { x: number; z: number };

/** Offset a polyline (world XZ) by d along its left normal. */
function offsetLeft(pts: XZ[], d: number | ((i: number) => number)): XZ[] {
  const n = pts.length;
  const segN: XZ[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dz = pts[i + 1].z - pts[i].z;
    const l = Math.hypot(dx, dz) || 1;
    segN.push({ x: -dz / l, z: dx / l });
  }
  const out: XZ[] = [];
  for (let i = 0; i < n; i++) {
    const di = typeof d === "number" ? d : d(i);
    let nx: number, nz: number, scale = 1;
    if (i === 0) ({ x: nx, z: nz } = segN[0]);
    else if (i === n - 1) ({ x: nx, z: nz } = segN[n - 2]);
    else {
      const a = segN[i - 1];
      const b = segN[i];
      nx = a.x + b.x;
      nz = a.z + b.z;
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      const cosHalf = nx * b.x + nz * b.z;
      scale = 1 / Math.max(0.5, cosHalf);
    }
    out.push({ x: pts[i].x + nx * di * scale, z: pts[i].z + nz * di * scale });
  }
  return out;
}

function toWorld(frameAt: FrameAt, pts: SU[]): XZ[] {
  return pts.map(([s, u]) => {
    const p = P(frameAt, s, u, 0);
    return { x: p.x, z: p.z };
  });
}

/** Crown profile distances from the wall line (negative = tucked 12 mm into the wall). */
const CROWN = {
  embed: -0.012,
  a: 0.11, // travertine lower step projection
  b: 0.2, // plaster upper step projection
  yLow: CEILING - 0.115, // bottom of the travertine fascia
  yMid: CEILING - 0.062, // underside of the plaster step / top of travertine step
  top: CEILING - 0.0015,
};

function strip(b: Builder, A: XZ[], B: XZ[], y: number, color: THREE.Color, i0 = 0, i1 = -1): void {
  const end = i1 < 0 ? A.length - 1 : i1;
  for (let i = i0; i < end; i++) {
    b.quad({ ...A[i], y }, { ...A[i + 1], y }, { ...B[i + 1], y }, { ...B[i], y }, color);
  }
}
function riser(b: Builder, A: XZ[], y0: number, y1: number, color: THREE.Color, i0 = 0, i1 = -1): void {
  const end = i1 < 0 ? A.length - 1 : i1;
  for (let i = i0; i < end; i++) {
    b.quad({ ...A[i], y: y0 }, { ...A[i + 1], y: y0 }, { ...A[i + 1], y: y1 }, { ...A[i], y: y1 }, color);
  }
}

/**
 * Stepped crown along a wall polyline. The polyline must run so that the room is on its LEFT.
 * Optional per-point flags let the glow be skipped where the ceiling is not continuous.
 */
function crownAlong(b: Builder, line: XZ[], glow = true): { inner: XZ[] } {
  const E = offsetLeft(line, CROWN.embed);
  const A = offsetLeft(line, CROWN.a);
  const B = offsetLeft(line, CROWN.b);
  const { yLow, yMid, top } = CROWN;
  // Lower travertine step.
  strip(b, E, A, yLow, TRAV_UNDER);
  riser(b, A, yLow, yMid, TRAV_FACE);
  // Upper plaster step.
  strip(b, A, B, yMid, PLASTER_UNDER);
  riser(b, B, yMid, top, LIT);
  if (glow) {
    const G0 = offsetLeft(line, CROWN.b + 0.015);
    const G1 = offsetLeft(line, CROWN.b + 0.11);
    strip(b, G0, G1, CEILING - 0.0025, GLOW);
  }
  return { inner: B };
}

/** Close the end of a crown run with a small vertical cap. */
function crownCap(b: Builder, line: XZ[], atStart: boolean): void {
  const i = atStart ? 0 : line.length - 1;
  const E = offsetLeft(line, CROWN.embed)[i];
  const A = offsetLeft(line, CROWN.a)[i];
  const B = offsetLeft(line, CROWN.b)[i];
  b.quad({ ...E, y: CROWN.yLow }, { ...A, y: CROWN.yLow }, { ...A, y: CROWN.top }, { ...E, y: CROWN.top }, SHADOW);
  b.quad({ ...A, y: CROWN.yMid }, { ...B, y: CROWN.yMid }, { ...B, y: CROWN.top }, { ...A, y: CROWN.top }, SHADOW);
}

function sampleS(s0: number, s1: number, step: number): number[] {
  const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / step));
  const out: number[] = [];
  for (let i = 0; i <= n; i++) out.push(s0 + ((s1 - s0) * i) / n);
  return out;
}

// ---------------------------------------------------------------- composition
type Rect = { s0: number; s1: number; a0: number; a1: number };

/** Axis-aligned (in s,u) rectangle face. */
function face(b: Builder, frameAt: FrameAt, r: Rect, y: number, c: THREE.Color): void {
  b.quad(P(frameAt, r.s0, r.a0, y), P(frameAt, r.s1, r.a0, y), P(frameAt, r.s1, r.a1, y), P(frameAt, r.s0, r.a1, y), c);
}

/** Rectangular dropped beam: underside at yb, sides up to yt. */
function beam(b: Builder, frameAt: FrameAt, r: Rect, yb: number, yt: number, under: THREE.Color, side: THREE.Color): void {
  face(b, frameAt, r, yb, under);
  const q = (p0: V3, p1: V3, c: THREE.Color) => b.quad(p0, p1, { ...p1, y: yt }, { ...p0, y: yt }, c);
  q(P(frameAt, r.s0, r.a0, yb), P(frameAt, r.s1, r.a0, yb), side);
  q(P(frameAt, r.s1, r.a1, yb), P(frameAt, r.s0, r.a1, yb), side);
  q(P(frameAt, r.s0, r.a1, yb), P(frameAt, r.s0, r.a0, yb), side);
  q(P(frameAt, r.s1, r.a0, yb), P(frameAt, r.s1, r.a1, yb), side);
}

function downlight(b: Builder, frameAt: FrameAt, s: number, u: number, y: number, r = 0.062): void {
  const f = frameAt(s);
  const disc = (yy: number, rr: number, c: THREE.Color, n = 24) => {
    const cpt = P(frameAt, s, u, yy);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2;
      const t1 = ((i + 1) / n) * Math.PI * 2;
      b.tri(cpt, P(frameAt, s + Math.cos(t0) * rr, u + Math.sin(t0) * rr, yy), P(frameAt, s + Math.cos(t1) * rr, u + Math.sin(t1) * rr, yy), c);
    }
  };
  void f;
  disc(y - 0.001, r, BRASS);
  disc(y - 0.002, r * 0.7, LENS);
}

export function placeLobbyCeiling(scene: THREE.Scene, frameAt: FrameAt): void {
  const b = new Builder();
  const W = (pts: SU[]) => toWorld(frameAt, pts);

  // ---------------- Perimeter crown ----------------
  // Entrance wall, left part (from the left corner to the door head) and right part. Both run
  // toward -u so the room (+s) is on the left.
  // One continuous run across the whole entrance wall, over the door header.
  const entAll: SU[] = [[S_ENTRANCE, -rightWall(S_ENTRANCE)], [S_ENTRANCE, leftWall(S_ENTRANCE)]];
  crownAlong(b, W(entAll));

  // Right (glass) wall: runs toward -s so the room (+u... left) is on the left.
  const right: SU[] = sampleS(S_ENTRANCE, S_END, 0.25).reverse().map((s) => [s, -rightWall(s)] as SU);
  crownAlong(b, W(right));

  // Left side, from the entrance to the host alcove: Museum Shop header face.
  const leftA: SU[] = [[S_ENTRANCE, SHOP_FACE], [SHOP_S1, SHOP_FACE]];
  crownAlong(b, W(leftA));
  // Host alcove mouth: a shallow header band across the opening, on the foyer side.
  const mouth: SU[] = [[ALC_S0, 5.35], [ALC_S1, 5.35]];
  crownAlong(b, W(mouth), false);
  // Inside the host alcove: back wall (above the Ask the Host board) and both cheeks.
  const alcBack: SU[] = [[ALC_S0, ALC_BACK], [ALC_S1, ALC_BACK]];
  crownAlong(b, W(alcBack), false);
  const cheekShop: SU[] = [[ALC_S0 + 0.012, 5.35], [ALC_S0 + 0.012, ALC_BACK]];
  crownAlong(b, W(cheekShop), false);
  const cheekDrum: SU[] = [[ALC_S1 - 0.012, ALC_BACK], [ALC_S1 - 0.012, 5.35]];
  crownAlong(b, W(cheekDrum), false);
  // Left wall from the alcove to the drum, the drum outline, and the left wall beyond it.
  const leftB: SU[] = sampleS(ALC_S1, DRUM[0][0], 0.2).map((s) => [s, leftWall(s)] as SU);
  const leftC: SU[] = sampleS(DRUM[DRUM.length - 1][0], S_END, 0.2).map((s) => [s, leftWall(s)] as SU);
  const leftAll: SU[] = [...leftB, ...DRUM.slice(1), ...leftC.slice(1)];
  crownAlong(b, W(leftAll));

  // ---------------- Central coffer composition ----------------
  const C0 = -4.95;
  const C1 = 8.55;
  const A0 = -1.7;
  const A1 = 1.55;
  const BEAM = 0.2;
  const yBeam = CEILING - 0.07;
  const yTop = CEILING - 0.0015;
  // Travertine frame: two longitudinal beams and cross beams (ends + two dividers).
  const nBays = 3;
  const innerS0 = C0 + BEAM;
  const innerS1 = C1 - BEAM;
  const bayLen = (innerS1 - innerS0 - (nBays - 1) * 0.16) / nBays;
  const dividers: number[] = [];
  for (let i = 1; i < nBays; i++) dividers.push(innerS0 + i * bayLen + (i - 1) * 0.16);
  beam(b, frameAt, { s0: C0, s1: C1, a0: A0, a1: A0 + BEAM }, yBeam, yTop, TRAV_UNDER, TRAV_FACE);
  beam(b, frameAt, { s0: C0, s1: C1, a0: A1 - BEAM, a1: A1 }, yBeam, yTop, TRAV_UNDER, TRAV_FACE);
  beam(b, frameAt, { s0: C0, s1: C0 + BEAM, a0: A0 + BEAM, a1: A1 - BEAM }, yBeam, yTop, TRAV_UNDER, TRAV_FACE);
  beam(b, frameAt, { s0: C1 - BEAM, s1: C1, a0: A0 + BEAM, a1: A1 - BEAM }, yBeam, yTop, TRAV_UNDER, TRAV_FACE);
  for (const d of dividers) beam(b, frameAt, { s0: d, s1: d + 0.16, a0: A0 + BEAM, a1: A1 - BEAM }, yBeam + 0.012, yTop, TRAV_UNDER, TRAV_FACE);

  const bays: [number, number][] = [];
  {
    let s = innerS0;
    for (let i = 0; i < nBays; i++) {
      const e = i < nBays - 1 ? dividers[i] : innerS1;
      bays.push([s, e]);
      s = e + 0.16;
    }
  }
  const inA0 = A0 + BEAM;
  const inA1 = A1 - BEAM;
  for (const [s0, s1] of bays) {
    // Shadow reveal around the recessed coffer, then the coffer face just under the ceiling.
    face(b, frameAt, { s0, s1, a0: inA0, a1: inA1 }, CEILING - 0.004, COFFER);
    // Slim walnut timber slats running across the coffer (along u), evenly spaced.
    const pitch = 0.34;
    const sw = 0.07;
    const n = Math.floor((s1 - s0 - 0.3) / pitch);
    const start = (s0 + s1) / 2 - ((n - 1) * pitch) / 2;
    for (let i = 0; i < n; i++) {
      const c = start + i * pitch;
      beam(b, frameAt, { s0: c - sw / 2, s1: c + sw / 2, a0: inA0 + 0.06, a1: inA1 - 0.06 }, CEILING - 0.03, CEILING - 0.004, WALNUT, WALNUT_SIDE);
    }
  }

  // ---------------- Downlights ----------------
  // Brass-rimmed recessed downlights: in the cross beams between coffers, at the frame ends,
  // and in pairs along the side ceiling margins.
  for (const d of dividers) {
    downlight(b, frameAt, d + 0.08, (A0 + A1) / 2, yBeam + 0.012);
  }
  // Side margin lights.
  for (const s of [-4.2, -1.6, 1.0, 7.9]) {
    const ur = -rightWall(s) + 0.2 + 0.11 + 0.45;
    downlight(b, frameAt, s, ur, CEILING - 0.003, 0.055);
  }
  for (const s of [-4.2, -1.6, 0.6, 8.3]) {
    const ul = leftWall(s) - 0.2 - 0.11 - 0.5;
    downlight(b, frameAt, s, ul, CEILING - 0.003, 0.055);
  }
  // Host alcove: one discreet downlight over the desk.
  downlight(b, frameAt, (ALC_S0 + ALC_S1) / 2, 6.05, 3.676 - 0.003, 0.055);
  void crownCap;
  void GLOW_SOFT;
  void PLASTER_STEP;

  scene.add(b.mesh("LobbyCeilingUpgrade"));
}
