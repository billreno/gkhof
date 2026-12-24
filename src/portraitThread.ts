import * as THREE from "three";

/**
 * Portrait thread: one continuous, sleek, flat charcoal / espresso-black architectural
 * museum band running along the gallery wall BEHIND every inductee portrait, from just
 * before the first Pioneer (1990) on the left wall, stopping with a square-cut end just
 * before the Golden Gloves alcove (after the last 1990s portrait) and resuming with a
 * square-cut end just after the alcove (before the first 2000s portrait), so the alcove
 * and its sunburst arch stay clear; then along the 2000s portraits, and on around the rotunda wall behind the 2010s/2020s
 * portraits to the empty 2026 frame, ending just behind that frame's trailing edge. A razor-thin brushed-brass hairline is inset just
 * below its top edge. The wave is a noticeable, flowing ribbon wave (raised amplitude, still easing flat into the Golden Gloves painted band).
 *
 * Layering (distance in front of the wall surface):
 *   gloves alcove mural 0.012 (plus polygon offset)  <  band front 0.019  <  brass hairline 0.0194
 *   <  plaque wall drop shadow 0.029  <  walnut plaque back / portrait cards 0.06.
 * The band follows the wall as actually built (straight segments between the
 * shell rings every 0.42 m) with mitred offsets, so the flat wall never pokes
 * through it on the curved stretches.
 * Self-contained; wired from hall.ts with one call.
 */

type Pt = { x: number; z: number };
/** A point on the thread path: wall point, inward unit normal, arc length, base height. */
type PathPt = { p: Pt; n: Pt; u: number; base: number; s: number; ease: number };

const RING_STEP = 0.42;
const ROT_S = 57.6;
/**
 * True end of the corridor's left wall: the final shell ring at endS = ROT_S + 0.6 = 58.2.
 * (This used to be the last regular 0.42 m ring, 57.96, but the wall carries on past that ring to
 * 58.2, a stub that reaches ~0.28 m into the rotunda. Stopping the band at 57.96 left that stub
 * bare, which read as a gap in the band between the 2000s and the 2010s at the corner.)
 */
// GKH-272: the corridor side walls now stop on the rotunda doorway chord (s = ROT_S = 57.6), so the
// band ends there too and returns straight across the jamb to the rotunda's left doorway edge.
const WALL_END_S = ROT_S;
/** How far (m) the band is carried past the corridor-wall stub's free end before wrapping around it. */
const END_WRAP = 0.03;
const ROT_R = 8.4;
const CARD_Y_HALL = 1.7;
const CARD_Y_ROTUNDA = 1.8;
/** Distance (m along the wall) either side of the corridor/rotunda corner over which the band's base height eases between the two portrait heights. */
const BASE_EASE = 3.0;
/** How far (m, along the wall) the band's end sits inside the empty 2026 plaque's trailing edge. */
const END_TUCK = 0.06;


/**
 * Start tucked behind Annie Hastie's frame (1990 card at s = 8.0; her walnut plaque spans s ~7.25 .. 8.75),
 * so the wall to her left, including the vertical PIONEERS letters, stays clean plaster.
 */
const START_S = 9.5;
/**
 * Gap across the Golden Gloves alcove: the band ends just past the right edge of the
 * 1999 plaque (s 26.9 + 0.75) at the mural's left edge, and resumes just past the
 * mural's right edge, before the "2000" letters (s ~35.7) and the 2000 plaque.
 */
/** The Golden Gloves mural (and its painted black band) spans s 27.75 .. 35.38; the portrait band now runs right up to both mural edges so the two bands join. */
const ALCOVE_STOP_S = 27.75;
const ALCOVE_RESUME_S = 35.38;

/**
 * Golden Gloves painted band, measured from art/gloves-backdrop.jpg (4096x1409 mapped to y 0.16..3.68):
 * black body from image row 876 (y 1.4916) to row 1034 (y 1.0968), with brass trim just outside each edge.
 */
const GG_TOP = 1.4916;
const GG_BOTTOM = 1.0968;
const GG_CENTER = (GG_TOP + GG_BOTTOM) / 2;
const GG_H = GG_TOP - GG_BOTTOM;
/** Brass trim thickness on the mural band (~6 px). */
const GG_BRASS = 0.015;
/** Distance (in s) over which the portrait band eases from its own wave/height into the Golden Gloves band. */
const EASE_LEN = 3.2;

/** Thin slab depths (front faces), metres proud of the wall. */
const BAND_BACK = 0.0166;
const BAND_FRONT = 0.019;
// Brass hairlines stand 5 mm in front of the band face (was 0.4 mm, under one depth-buffer
// step from far down the hallway, which made the hairlines shimmer against the band).
const HAIRLINE_FRONT = 0.024;
/** Band heights. */
const BAND_H = 0.34;
const HAIRLINE_H = 0.0045;
/** Hairline centre, inset below the band's top edge. */
const HAIRLINE_INSET = 0.017;
/** Wave: gentle, low-amplitude swell plus a very subtle second harmonic. */
const WAVE_LEN = 5.6;
const WAVE_AMP = 0.17;
const HARM_AMP = 0.035;

const CHARCOAL = 0x1e1c1a;
const CHARCOAL_EDGE = 0x151311;
const BRASS_HAIRLINE = 0xc2a064;

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}
function centerPath(s: number): Pt {
  return { x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4), z: -s };
}
function leftDir(s: number): Pt {
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, -1) || 1;
  const tx = dx / len;
  const tz = -1 / len;
  return { x: tz, z: -tx };
}
function tangent(s: number): Pt {
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, -1) || 1;
  return { x: dx / len, z: -1 / len };
}
function baseHalf(s: number): number {
  if (s <= 4.5) return 4.55;
  if (s >= 9.2) return 2.38;
  return 4.55 + (2.38 - 4.55) * smoothstep((s - 4.5) / (9.2 - 4.5));
}
/** Left-wall half width, including the Golden Gloves alcove bay (side 1, s 27.4-36.2, +2.85). */
/** Mirrors hall.ts lobbyWiden: the widened left lobby wall now tapers back to the corridor by s = 10.5. */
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
  const lin = e0 * (1 - (s - 8.6) / (10.5 - 8.6));
  const w1 = smoothstep((s - 8.6) / 0.3);
  return bump(s) * (1 - w1) + lin * w1;
}
function halfLeft(s: number): number {
  let h = baseHalf(s) + lobbyWiden(s);
  const mid = (27.4 + 36.2) / 2;
  const w = (36.2 - 27.4) / 2;
  const d = (s - mid) / w;
  if (Math.abs(d) < 1) {
    const c = Math.cos((d * Math.PI) / 2);
    h += 2.85 * c * c;
  }
  return h;
}
function leftWall(s: number): Pt {
  const p = centerPath(s);
  const l = leftDir(s);
  const h = halfLeft(s);
  return { x: p.x + l.x * h, z: p.z + l.z * h };
}

/** Shell ring positions: s = 0, 0.42, ... and the final endS = ROT_S + 0.6. */
function ringList(): number[] {
  const endS = ROT_S + 0.6;
  const rings: number[] = [];
  for (let s = 0; s <= endS + 1e-6; s += RING_STEP) rings.push(Math.min(s, endS));
  if (rings[rings.length - 1] < endS - 1e-6) rings.push(endS);
  return rings;
}

function norm(v: Pt): Pt {
  const l = Math.hypot(v.x, v.z) || 1;
  return { x: v.x / l, z: v.z / l };
}

/** Inward normal of the built left-wall segment between ring index k and k+1. */
function segNormal(rings: number[], k: number): Pt {
  const kk = Math.max(0, Math.min(rings.length - 2, k));
  const a = leftWall(rings[kk]);
  const b = leftWall(rings[kk + 1]);
  let n = norm({ x: -(b.z - a.z), z: b.x - a.x });
  const c = centerPath((rings[kk] + rings[kk + 1]) / 2);
  if ((c.x - a.x) * n.x + (c.z - a.z) * n.z < 0) n = { x: -n.x, z: -n.z };
  return n;
}

/** Build the full thread path (corridor left wall -> jamb -> rotunda wall). */
function buildPath(): PathPt[][] {
  const rings = ringList();
  const out: { p: Pt; n: Pt; base: number; s: number }[] = [];
  /** Index in `out` of the corridor left wall's last ring, where the corner return into the rotunda begins. */
  let cornerIdx = -1;

  // --- Corridor left wall, on the built polyline. ---
  // Ring index range covering START_S .. WALL_END_S.
  let k0 = 0;
  while (k0 < rings.length - 2 && rings[k0 + 1] <= START_S) k0++;
  const pushCorridor = (k: number, t: number) => {
    const a = leftWall(rings[k]);
    const b = leftWall(rings[k + 1]);
    let n = segNormal(rings, k);
    if (t < 1e-6 && k > 0) {
      const m = segNormal(rings, k - 1);
      const sum = { x: m.x + n.x, z: m.z + n.z };
      const ml = Math.hypot(sum.x, sum.z) || 1;
      const cos = (sum.x / ml) * n.x + (sum.z / ml) * n.z || 1;
      n = { x: sum.x / ml / cos, z: sum.z / ml / cos };
    }
    out.push({ p: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, n, base: CARD_Y_HALL, s: rings[k] + (rings[k + 1] - rings[k]) * t });
  };
  const pushAt = (s: number) => {
    let k = 0;
    while (k < rings.length - 2 && rings[k + 1] < s) k++;
    pushCorridor(k, (s - rings[k]) / (rings[k + 1] - rings[k]));
  };
  // dense samples inside each segment (the wave needs smooth vertical resolution)
  const SUB = 6;
  let gapDone = false;
  let resumeIdx = -1;
  for (let k = k0; k < rings.length - 1; k++) {
    for (let j = 0; j < SUB; j++) {
      const t = j / SUB;
      const s = rings[k] + (rings[k + 1] - rings[k]) * t;
      if (s < START_S - 1e-9) continue;
      if (s > WALL_END_S + 1e-9) break;
      if (s > ALCOVE_STOP_S + 1e-9 && s < ALCOVE_RESUME_S - 1e-9) {
        if (!gapDone) {
          // square-cut end just before the alcove, then restart just after it
          pushAt(ALCOVE_STOP_S);
          resumeIdx = out.length;
          pushAt(ALCOVE_RESUME_S);
          gapDone = true;
        }
        continue;
      }
      pushCorridor(k, t);
    }
    if (rings[k + 1] > WALL_END_S) break;
  }
  // exact end at the corridor left wall's true end (ring s = 58.2)
  pushAt(WALL_END_S);
  cornerIdx = out.length - 1;

  // --- Rotunda frame ---
  const f = centerPath(ROT_S);
  const t = tangent(ROT_S);
  const C = { x: f.x + t.x * ROT_R, z: f.z + t.z * ROT_R };
  const bx = -t.x;
  const bz = -t.z;
  const at = (th: number, r: number): Pt => ({
    x: C.x + (bx * Math.cos(th) + bz * Math.sin(th)) * r,
    z: C.z + (bz * Math.cos(th) - bx * Math.sin(th)) * r,
  });
  const halfW = halfLeft(ROT_S);
  const door = Math.asin(Math.min(0.9, (halfW + 0.02) / ROT_R)) + 0.012;
  const start = door + 0.2;
  const span = Math.PI * 2 - 2 * door - 0.4;
  const nSlots = 17; // 2010..2025 plus the reserved 2026 frame
  const step = span / nSlots;
  const emptyTh = -(start + step * (nSlots - 0.5));
  // End tucked just behind the trailing (right-hand) edge of the empty 2026 plaque, so the band's
  // square-cut end is hidden by the frame and never protrudes past it onto the wall beyond.
  const CARD_W = 2.05 * (700 / 954);
  const plaqueW = CARD_W * (598 / 700) * (1120 / 960);
  const endTh = emptyTh - (plaqueW / 2 - END_TUCK) / ROT_R;

  // --- Return between the corridor's left wall end (ring s = 58.2) and the rotunda's left doorway edge,
  // so the band stays on the corridor wall right up to the corner and carries on into the 2010s. ---
  const jambA = leftWall(WALL_END_S);
  const jambB = at(-door, ROT_R);
  {
    const dir = norm({ x: jambB.x - jambA.x, z: jambB.z - jambA.z });
    let n = { x: -dir.z, z: dir.x };
    if ((C.x - jambA.x) * n.x + (C.z - jambA.z) * n.z < 0) n = { x: -n.x, z: -n.z };
    // Wrap the band around the free end edge of the corridor-wall stub. Going straight from the
    // stub end (band on the corridor side) to the return (band on the stub's other side) cut the
    // corner ~1.5 cm short of the end, leaving the wall's end edge showing as a hairline seam.
    // Carry the band ~3 cm past the end on the corridor side, cross over beyond the edge, then
    // come back onto the return, so the band fully caps the end and the corner reads continuous.
    {
      const endN = out[cornerIdx].n;
      const prevW = leftWall(WALL_END_S - RING_STEP);
      const wdir = norm({ x: jambA.x - prevW.x, z: jambA.z - prevW.z });
      const tip = { x: jambA.x + wdir.x * END_WRAP, z: jambA.z + wdir.z * END_WRAP };
      out.push({ p: { ...tip }, n: { ...endN }, base: CARD_Y_HALL, s: WALL_END_S });
      out.push({ p: { ...tip }, n: { ...n }, base: CARD_Y_HALL, s: ROT_S + 1 });
    }
    const L = Math.hypot(jambB.x - jambA.x, jambB.z - jambA.z);
    const m = Math.max(2, Math.ceil(L / 0.08));
    for (let j = 1; j <= m; j++) {
      const q = j / m;
      out.push({
        p: { x: jambA.x + (jambB.x - jambA.x) * q, z: jambA.z + (jambB.z - jambA.z) * q },
        n,
        base: CARD_Y_HALL + (CARD_Y_ROTUNDA - CARD_Y_HALL) * q,
        s: ROT_S + 1,
      });
    }
  }

  // --- Rotunda wall, clockwise (decreasing theta) from the left doorway edge ---
  {
    const arcLen = ROT_R * (-door - endTh);
    const m = Math.ceil(arcLen / 0.07);
    for (let j = 1; j <= m; j++) {
      const th = -door + (endTh + door) * (j / m);
      const p = at(th, ROT_R);
      const n = norm({ x: C.x - p.x, z: C.z - p.z });
      out.push({ p, n, base: CARD_Y_ROTUNDA, s: ROT_S + 1 });
    }
  }

  // Base height: the corridor portraits hang centred at CARD_Y_HALL and the rotunda portraits at
  // CARD_Y_ROTUNDA. The base used to step from one to the other linearly across the short corner
  // return (a steep ramp that read as a jump where the 2000s band meets the 2010s). It now eases
  // smoothly (zero slope at both ends) over BASE_EASE metres of wall either side of the corner.
  {
    const cum: number[] = [0];
    for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i].p.x - out[i - 1].p.x, out[i].p.z - out[i - 1].p.z));
    const c0 = cum[Math.max(0, cornerIdx)];
    for (let i = 0; i < out.length; i++) {
      const t = smoothstep((cum[i] - (c0 - BASE_EASE)) / (2 * BASE_EASE));
      out[i].base = CARD_Y_HALL + (CARD_Y_ROTUNDA - CARD_Y_HALL) * t;
    }
  }

  // arc length, split into the two runs either side of the Golden Gloves alcove
  const paths: PathPt[][] = [];
  for (const [a, b] of [[0, resumeIdx], [resumeIdx, out.length]] as const) {
    const path: PathPt[] = [];
    let u = 0;
    for (let i = a; i < b; i++) {
      if (i > a) u += Math.hypot(out[i].p.x - out[i - 1].p.x, out[i].p.z - out[i - 1].p.z);
      path.push({ ...out[i], u, ease: junctionEase(out[i].s) });
    }
    paths.push(path);
  }
  return paths;
}

/** 0 away from the Golden Gloves alcove, 1 exactly at either mural edge. */
function junctionEase(sv: number): number {
  if (sv > ROT_S + 0.5) return 0;
  const d = sv <= (ALCOVE_STOP_S + ALCOVE_RESUME_S) / 2 ? ALCOVE_STOP_S - sv : sv - ALCOVE_RESUME_S;
  if (d >= EASE_LEN) return 0;
  return smoothstep(1 - Math.max(0, d) / EASE_LEN);
}

function wave(u: number): number {
  const k = (2 * Math.PI) / WAVE_LEN;
  return WAVE_AMP * Math.sin(k * u + 0.4) + HARM_AMP * Math.sin(2 * k * u + 1.9);
}


/**
 * Thin flat slab swept along the path: flat front face, plus crisp top and bottom
 * edge faces running back to `back` (depth from the wall). `shift` moves the slab
 * vertically relative to the wave centre (fraction of the band half-height is not
 * used; metres).
 */
function slab(
  path: PathPt[],
  back: number,
  front: number,
  profile: (q: PathPt) => { c: number; h: number },
  face: THREE.Color,
  edge: THREE.Color,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  // per station: 0 front-top, 1 front-bottom, 2 back-top, 3 back-bottom
  path.forEach((q) => {
    const { c, h } = profile(q);
    const fx = q.p.x + q.n.x * front;
    const fz = q.p.z + q.n.z * front;
    const bx = q.p.x + q.n.x * back;
    const bz = q.p.z + q.n.z * back;
    const pts: [number, number, number, THREE.Color][] = [
      [fx, c + h, fz, face],
      [fx, c - h, fz, face],
      [bx, c + h, bz, edge],
      [bx, c - h, bz, edge],
    ];
    for (const [x, y, z, cc] of pts) {
      pos.push(x, y, z);
      col.push(cc.r, cc.g, cc.b);
    }
  });
  for (let i = 1; i < path.length; i++) {
    const a = (i - 1) * 4;
    const b = i * 4;
    // front face
    idx.push(a, b, b + 1, a, b + 1, a + 1);
    // top edge
    idx.push(a + 2, b + 2, b, a + 2, b, a);
    // bottom edge
    idx.push(a + 1, b + 1, b + 3, a + 1, b + 3, a + 3);
  }
  // Square-cut end caps at both ends of the run.
  for (const st of [0, path.length - 1]) {
    const a = st * 4;
    idx.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (const g of geos) {
    const off = pos.length / 3;
    pos.push(...Array.from(g.getAttribute("position").array as ArrayLike<number>));
    col.push(...Array.from(g.getAttribute("color").array as ArrayLike<number>));
    for (const v of Array.from(g.getIndex()!.array as ArrayLike<number>)) idx.push(v + off);
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function placePortraitThread(scene: THREE.Scene): THREE.Group {
  const group = new THREE.Group();
  group.name = "portraitThread";
  const paths = buildPath();
  const mat = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  // Band centre and half-height: own gentle wave at BAND_H, easing into the Golden Gloves band at both mural edges.
  const bandProfile = (q: PathPt) => {
    const own = q.base + wave(q.u);
    const c = lerp(own, GG_CENTER, q.ease);
    const h = lerp(BAND_H, GG_H, q.ease) / 2;
    return { c, h };
  };
  const bandTop = (q: PathPt) => {
    const { c, h } = bandProfile(q);
    return c + h;
  };
  const bandBottom = (q: PathPt) => {
    const { c, h } = bandProfile(q);
    return c - h;
  };

  // Main flat charcoal / espresso-black band.
  const band = new THREE.Mesh(
    mergeGeometries(paths.map((path) => slab(path, BAND_BACK, BAND_FRONT, bandProfile, new THREE.Color(CHARCOAL), new THREE.Color(CHARCOAL_EDGE)))),
    mat(),
  );
  band.name = "portraitThreadBand";
  // Razor-thin brushed-brass hairline inset below the top edge; near the alcove it slides up onto the
  // top edge and thickens to match the Golden Gloves band's top brass trim.
  const brass = new THREE.Color(BRASS_HAIRLINE);
  const topHair = (q: PathPt) => {
    const top = bandTop(q);
    const inset = lerp(HAIRLINE_INSET, 0, q.ease);
    const hh = lerp(HAIRLINE_H, GG_BRASS, q.ease) / 2;
    // at the junction the trim sits just above the black top edge, like the mural's brass
    const c = lerp(top - inset, top + hh, q.ease);
    return { c, h: hh };
  };
  const hairline = new THREE.Mesh(
    mergeGeometries(paths.map((path) => slab(path, BAND_FRONT - 0.0002, HAIRLINE_FRONT, topHair, brass, brass))),
    mat(),
  );
  hairline.name = "portraitThreadHairline";
  // Bottom brass trim that fades in toward the alcove, matching the Golden Gloves band's lower brass edge.
  const botHair = (q: PathPt) => {
    const hh = (GG_BRASS / 2) * q.ease;
    return { c: bandBottom(q) - hh, h: Math.max(hh, 1e-4) };
  };
  const hairlineBottom = new THREE.Mesh(
    mergeGeometries(paths.map((path) => slab(path, BAND_FRONT - 0.0002, HAIRLINE_FRONT, botHair, brass, brass))),
    mat(),
  );
  hairlineBottom.name = "portraitThreadHairlineBottom";
  group.add(band, hairline, hairlineBottom);

  scene.add(group);
  return group;
}
