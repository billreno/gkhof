import * as THREE from "three";

/**
 * Map-cove floor: the covered vestibule between the main hallway and the Research Library
 * glass entrance.
 *
 * Billy: "i don't like how the cove flooring is different from the hallway flooring".
 *
 * The separate honed-travertine inlay with its dark-walnut border and brass hairline is gone.
 * The cove floor is now the main hallway floor continued: the very same warm honed-limestone
 * painting (same clouds, grain and 1.2 m staggered slab joints, same pixel density), mapped in
 * the hallway's own (s, lateral) coordinates, so the joints and tone run straight across the
 * cove mouth with no seam, border or texture jump.
 *
 * Geometry (unchanged outline): one flat polygon at y = 0.0046 (above the shell slab at
 * 0 / 0.0008 and its 0.004 jamb corner wedges, never coplanar with them), following the cove
 * mouth, the map-side cove wall and the cove back wall, carried 0.12 m back under the hallway
 * floor edge to close the bare crescent along the curved cove mouth, and stopping on the
 * glass-wall line (v = 0) where it covers the Research Library floor's 6 cm lip.
 *
 * The hallway floor painting only spans lateral [-7, 7] m and the cove reaches lateral ~-9.96 m,
 * so the cove uses a copy of the painting continued 7 m further to the negative-lateral side
 * (hall.ts hallwayFloorTexture(..., COVE_FLOOR_TEX_EXTEND)); over the hallway's own area that
 * copy is pixel-identical.
 *
 * The polygon is subdivided on a grid so the (s, lateral) -> world mapping is followed closely
 * inside the cove too (a plain earcut fan would interpolate UVs linearly across ~8 m triangles).
 */

type LP = { u: number; v: number };
type WP = { x: number; z: number };
type FrameLike = { s: number; x: number; z: number; tx: number; tz: number; lx: number; lz: number };

export const COVE_FLOOR_Y = 0.0046;
/** Hallway floor mapping constants (hall.ts placeFloorPath / hallwayFloorTexture). */
export const HALL_FLOOR_U0 = 7;
export const HALL_FLOOR_TEX_EXTEND = 7; // = COVE_FLOOR_TEX_EXTEND in hall.ts
export const HALL_ENTRANCE_S = -5.88;
export const HALL_FLOOR_S_SPAN = 60 - HALL_ENTRANCE_S;
const GRID = 0.25;

/** World (x, z) -> hallway (s, lateral). Lateral is + toward the left wall, - toward the right wall. */
export function hallCoords(
  frameAt: (s: number) => FrameLike,
  x: number,
  z: number,
): { s: number; lat: number } {
  const g = (s: number) => {
    const f = frameAt(s);
    return (x - f.x) * f.tx + (z - f.z) * f.tz;
  };
  let lo = -8;
  let hi = 62;
  // g decreases with s along the path near the cove.
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (g(mid) > 0) lo = mid;
    else hi = mid;
  }
  const s = (lo + hi) / 2;
  const f = frameAt(s);
  return { s, lat: (x - f.x) * f.lx + (z - f.z) * f.lz };
}

/** Hallway (s, lateral) -> cove-texture UV (flipY = false, as on the hallway floor). */
export function coveFloorUV(s: number, lat: number): { u: number; v: number } {
  const latLo = -HALL_FLOOR_U0 - HALL_FLOOR_TEX_EXTEND;
  return { u: (lat - latLo) / (HALL_FLOOR_U0 - latLo), v: (s - HALL_ENTRANCE_S) / HALL_FLOOR_S_SPAN };
}

export function buildCoveFloor(opts: {
  coveRings: { left: { x: number; z: number }; right: { x: number; z: number } }[];
  toLocal: (x: number, z: number) => LP;
  toWorld: (u: number, v: number) => WP;
  frameAt: (s: number) => FrameLike;
  floorTexture: THREE.Texture;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
}): THREE.Mesh {
  const { coveRings, toLocal, toWorld, frameAt, floorTexture, trackGeo, trackMat } = opts;
  const last = coveRings[coveRings.length - 1];
  let poly: LP[] = [];
  const j0 = toLocal(coveRings[1].right.x, coveRings[1].right.z);
  poly.push({ u: j0.u, v: 0 });
  for (let i = 1; i < coveRings.length; i++) poly.push(toLocal(coveRings[i].left.x, coveRings[i].left.z));
  const b1 = toLocal(last.right.x, last.right.z);
  poly.push({ u: b1.u, v: 0 });
  // The cove mouth line is the straight chord between the jambs, but the hallway floor follows the
  // curved hall wall, which bows up to ~6 cm to the hall side of that chord. Carry the floor
  // 0.12 m back past the chord (under the hallway floor's edge) to close the bare crescent.
  const MOUTH_EXT = 0.12;
  const mA = poly[0];
  const mB = poly[1];
  let mdu = mB.u - mA.u;
  let mdv = mB.v - mA.v;
  const ml = Math.hypot(mdu, mdv) || 1;
  mdu /= ml;
  mdv /= ml;
  let onu = -mdv;
  let onv = mdu;
  const cen = poly.reduce((a, p) => ({ u: a.u + p.u / poly.length, v: a.v + p.v / poly.length }), { u: 0, v: 0 });
  if (onu * (cen.u - mA.u) + onv * (cen.v - mA.v) > 0) {
    onu = -onu;
    onv = -onv;
  }
  const extA = { u: mA.u + onu * MOUTH_EXT, v: mA.v + onv * MOUTH_EXT };
  const extB = { u: mB.u + onu * MOUTH_EXT, v: mB.v + onv * MOUTH_EXT };
  poly.splice(0, 1, extA, extB);
  poly.push({ u: mA.u, v: 0 });
  // The outward offset is perpendicular to the mouth chord, so each offset end
  // slides past its jamb and leaves a stray floor tab outside the corner: one
  // past the library jamb (u < 0) and one past the map-side jamb (outside the
  // cove back-wall line). Clip those tabs off so the extension stays between
  // the jambs and the floor meets both corners flush.
  const clipPoly = (pts: LP[], inside: (p: LP) => boolean, hit: (p: LP, q: LP) => LP): LP[] => {
    const out: LP[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      const pin = inside(p);
      const qin = inside(q);
      if (pin) out.push(p);
      if (pin !== qin) out.push(hit(p, q));
    }
    return out;
  };
  poly = clipPoly(
    poly,
    (p) => p.u >= -1e-6,
    (p, q) => {
      const t = (0 - p.u) / (q.u - p.u);
      return { u: 0, v: p.v + (q.v - p.v) * t };
    },
  );
  const backA = toLocal(coveRings[1].left.x, coveRings[1].left.z);
  const backB = toLocal(last.left.x, last.left.z);
  const bdx = backB.u - backA.u;
  const bdv = backB.v - backA.v;
  const sideOf = (p: LP) => bdx * (p.v - backA.v) - bdv * (p.u - backA.u);
  const insideSign = sideOf(cen) >= 0 ? 1 : -1;
  poly = clipPoly(
    poly,
    (p) => sideOf(p) * insideSign >= -1e-6,
    (p, q) => {
      const sp = sideOf(p);
      const sq = sideOf(q);
      const t = sp / (sp - sq);
      return { u: p.u + (q.u - p.u) * t, v: p.v + (q.v - p.v) * t };
    },
  );

  const worldPoly: WP[] = poly.map((p) => toWorld(p.u, p.v));

  // Orthonormal basis aligned with the hallway frame at the cove, so grid lines follow s / lateral.
  const hc = worldPoly.map((p) => hallCoords(frameAt, p.x, p.z));
  const sMid = hc.reduce((a, c) => a + c.s, 0) / hc.length;
  const fm = frameAt(sMid);
  // Grid axes: hall tangent (s direction) and hall lateral.
  const ax = { x: fm.tx, z: fm.tz };
  const ay = { x: fm.lx, z: fm.lz };
  const toGrid = (p: WP) => ({ a: p.x * ax.x + p.z * ax.z, b: p.x * ay.x + p.z * ay.z });
  const fromGrid = (a: number, b: number): WP => ({ x: ax.x * a + ay.x * b, z: ax.z * a + ay.z * b });
  const gp = worldPoly.map(toGrid);
  const aMin = Math.min(...gp.map((p) => p.a));
  const aMax = Math.max(...gp.map((p) => p.a));
  const bMin = Math.min(...gp.map((p) => p.b));
  const bMax = Math.max(...gp.map((p) => p.b));

  // Sutherland-Hodgman clip of a polygon against one axis-aligned half-plane.
  const clipHalf = (pts: { a: number; b: number }[], inside: (p: { a: number; b: number }) => boolean, cut: (p: { a: number; b: number }, q: { a: number; b: number }) => { a: number; b: number }) => {
    const out: { a: number; b: number }[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      const pin = inside(p);
      const qin = inside(q);
      if (pin) out.push(p);
      if (pin !== qin) out.push(cut(p, q));
    }
    return out;
  };
  const clipRect = (pts: { a: number; b: number }[], a0: number, a1: number, b0: number, b1: number) => {
    const lerpA = (v: number) => (p: { a: number; b: number }, q: { a: number; b: number }) => {
      const t = (v - p.a) / (q.a - p.a);
      return { a: v, b: p.b + (q.b - p.b) * t };
    };
    const lerpB = (v: number) => (p: { a: number; b: number }, q: { a: number; b: number }) => {
      const t = (v - p.b) / (q.b - p.b);
      return { a: p.a + (q.a - p.a) * t, b: v };
    };
    let r = clipHalf(pts, (p) => p.a >= a0, lerpA(a0));
    if (r.length) r = clipHalf(r, (p) => p.a <= a1, lerpA(a1));
    if (r.length) r = clipHalf(r, (p) => p.b >= b0, lerpB(b0));
    if (r.length) r = clipHalf(r, (p) => p.b <= b1, lerpB(b1));
    return r;
  };

  const pos: number[] = [];
  const uv: number[] = [];
  const pushTri = (p: WP, q: WP, r: WP) => {
    // Face up (+Y).
    const ny = (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
    if (Math.abs(ny) < 1e-10) return;
    const tri = ny < 0 ? [p, r, q] : [p, q, r];
    for (const w of tri) {
      pos.push(w.x, COVE_FLOOR_Y, w.z);
      const c = hallCoords(frameAt, w.x, w.z);
      const t = coveFloorUV(c.s, c.lat);
      uv.push(t.u, t.v);
    }
  };
  // Triangulate the outline first (it is slightly concave at the map-side mouth corner), then
  // clip each convex triangle against the grid cells, so pieces never overlap or leave holes.
  const tris2 = THREE.ShapeUtils.triangulateShape(gp.map((p) => new THREE.Vector2(p.a, p.b)), []);
  const na = Math.ceil((aMax - aMin) / GRID);
  const nb = Math.ceil((bMax - bMin) / GRID);
  for (const tri of tris2) {
    const tp = tri.map((k) => gp[k]);
    const ta0 = Math.min(...tp.map((p) => p.a));
    const ta1 = Math.max(...tp.map((p) => p.a));
    const tb0 = Math.min(...tp.map((p) => p.b));
    const tb1 = Math.max(...tp.map((p) => p.b));
    for (let i = Math.max(0, Math.floor((ta0 - aMin) / GRID)); i < na; i++) {
      const a0 = aMin + i * GRID;
      if (a0 > ta1) break;
      const a1 = i === na - 1 ? aMax + 1e-6 : a0 + GRID;
      for (let j = Math.max(0, Math.floor((tb0 - bMin) / GRID)); j < nb; j++) {
        const b0 = bMin + j * GRID;
        if (b0 > tb1) break;
        const b1 = j === nb - 1 ? bMax + 1e-6 : b0 + GRID;
        const cell = clipRect(tp, a0 - (i === 0 ? 1e-6 : 0), a1, b0 - (j === 0 ? 1e-6 : 0), b1);
        if (cell.length < 3) continue;
        const cw = cell.map((p) => fromGrid(p.a, p.b));
        for (let k = 1; k < cw.length - 1; k++) pushTri(cw[0], cw[k], cw[k + 1]);
      }
    }
  }

  const geo = trackGeo(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, trackMat(new THREE.MeshBasicMaterial({ map: floorTexture, side: THREE.DoubleSide })));
  mesh.name = "CoveHallwayFloor";
  mesh.raycast = () => {};
  return mesh;
}
