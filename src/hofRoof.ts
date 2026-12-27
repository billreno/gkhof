import * as THREE from "three";
import { Mask, chaikin, simplifyCollinear, signedArea, pointInPoly, type P2 } from "./outdoorUnion";

/**
 * Continuous architectural exterior roof over the ENTIRE Hall of Fame building:
 * expanded entrance foyer, curved main gallery, Museum Gift Shop wing, the
 * statue alcove, the map cove, the Research Library wing and the Rotunda.
 *
 * The building footprint is rasterised from the same hall path / wall offsets
 * hall.ts uses, the union outline is traced and smoothed, and a contemporary
 * museum roof assembly is raised above the tallest existing parapets
 * (cove + library parapets top out near CEILING + 0.63):
 *   - warm sandstone frieze band rising from the wall top to the soffit,
 *   - cantilevered travertine eave slab with a dark-bronze soffit beneath,
 *   - low sandstone parapet with slim bronze coping,
 *   - shallow warm-slate standing-seam roof rising gently inside the parapet,
 *   - stepped travertine drum / clerestory cap over the Rotunda.
 */

type Pt = P2;
export type RoofRing = { s: number; left: Pt; right: Pt };

const CEILING = 3.68;
// Front entrance-door wall plane. The foyer (and the Museum Shop's entrance-end wall)
// was pushed back to s = -5.88; the roof footprint must start on that same plane so the
// wavy roof covers the whole building, including the extended entrance foyer.
const ENTRANCE_S = -5.88;
/** Museum Shop runs from the entrance-wall plane to s = -0.42 (SHOP_S1 in hall.ts). */
const SHOP_S1 = -0.42;
const ROT_S = 57.6;
const ROT_R = 8.4;

// Vertical layout — Option 3 flat flush honed-sandstone parapet (no wavy cantilevered overhang)
const FRIEZE_BOT = CEILING + 0.02; // 3.70, strictly above the 3.68 m interior ceiling plane
const SOFFIT_Y = CEILING + 0.72; // 4.40, clears cove/library parapet tops (~4.30)
const EAVE_TOP = SOFFIT_Y + 0.24;
const PARAPET_TOP = EAVE_TOP + 0.36;
const COPING_TOP = PARAPET_TOP + 0.05;
const RIDGE_RISE = 0.56;

const BAND_OFF = 0.14; // flush parapet frieze just outside exterior walls
const OVERHANG = 0.18; // crisp 4 cm flush sandstone lip (replaces old 0.76 m wavy cantilevered overhang)
const PARAPET_IN = 0.0;
const PARAPET_T = 0.26;

const SANDSTONE = 0xe2d6bf; // unified Option 3 warm honed sandstone
const FRIEZE = SANDSTONE;
const FRIEZE_SHADE = SANDSTONE;
const SOFFIT = SANDSTONE;
const FASCIA = SANDSTONE;
const FASCIA_LINE = SANDSTONE;
const PARAPET = SANDSTONE;
const COPING = SANDSTONE;
const SLATE = 0x8d8578;
const SLATE_SEAM = 0x6f685c;
const DRUM = SANDSTONE;

// ---- Hall path, copied from hall.ts ----
function centerPath(s: number): Pt {
  return { x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4), z: -s };
}
function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}
function baseHalf(s: number): number {
  if (s <= 4.5) return 5.35;
  if (s >= 9.2) return 2.38;
  return 5.35 + (2.38 - 5.35) * smoothstep((s - 4.5) / (9.2 - 4.5));
}
function halfFor(s: number, side: 1 | -1): number {
  let h = baseHalf(s);
  if (side === 1 && s > 5.46 && s < 9.5) {
    const mid = (5.46 + 9.5) / 2;
    const w = (9.5 - 5.46) / 2;
    const c = Math.cos((((s - mid) / w) * Math.PI) / 2);
    h += 2.55 * c * c;
  }
  if (side === 1 && s > 27.4 && s < 36.2) {
    const mid = (27.4 + 36.2) / 2;
    const w = (36.2 - 27.4) / 2;
    const d = (s - mid) / w;
    if (Math.abs(d) < 1) {
      const c = Math.cos((d * Math.PI) / 2);
      h += 2.85 * c * c;
    }
  }
  return h;
}
function frameAt(s: number) {
  const p = centerPath(s);
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, 1) || 1;
  const tx = dx / len;
  const tz = -1 / len;
  const lx = tz;
  const lz = -tx;
  const hL = halfFor(s, 1);
  const hR = halfFor(s, -1);
  return {
    x: p.x, z: p.z, tx, tz, lx, lz,
    left: { x: p.x + lx * hL, z: p.z + lz * hL },
    right: { x: p.x - lx * hR, z: p.z - lz * hR },
  };
}
function rotundaCenter(): Pt {
  const f = frameAt(ROT_S);
  return { x: f.x + f.tx * ROT_R, z: f.z + f.tz * ROT_R };
}

function pip(x: number, z: number, poly: Pt[]): boolean {
  return pointInPoly(x, z, poly);
}

/** Building footprint polygon(s) in world XZ. */
function footprintPolys(cove: RoofRing[]): { main: Pt[]; extras: Pt[][]; rotC: Pt } {
  const left: Pt[] = [];
  const right: Pt[] = [];
  // main hall, up to where the corridor opens into the rotunda
  for (let s = ENTRANCE_S; s <= ROT_S + 1e-6; s += 0.21) {
    const f = frameAt(Math.min(s, ROT_S));
    left.push(f.left);
    right.push(f.right);
  }
  const main = [...left, ...right.reverse()];

  const extras: Pt[][] = [];
  // Museum Gift Shop: recessed DEPTH 3.4 behind the left foyer wall, from the
  // entrance-wall plane (s = ENTRANCE_S) to the shop's far end wall (s = SHOP_S1).
  {
    const shop: Pt[] = [];
    const back: Pt[] = [];
    for (let s = ENTRANCE_S; s <= SHOP_S1 + 1e-6; s += 0.21) {
      const f = frameAt(Math.min(s, SHOP_S1));
      shop.push(f.left);
      back.push({ x: f.left.x + f.lx * 3.6, z: f.left.z + f.lz * 3.6 });
    }
    extras.push([...shop, ...back.reverse()]);
  }
  // Ask the Host recessed alcove (s = SHOP_S1..2.52, recessed ~1.9 m behind left foyer wall).
  {
    const alc: Pt[] = [];
    const back: Pt[] = [];
    for (let s = SHOP_S1; s <= 2.52 + 1e-6; s += 0.21) {
      const f = frameAt(Math.min(s, 2.52));
      alc.push(f.left);
      back.push({ x: f.left.x + f.lx * 1.9, z: f.left.z + f.lz * 1.9 });
    }
    extras.push([...alc, ...back.reverse()]);
  }
  // Map cove + Research Library: cove side chains, library beyond the cove's right wall.
  if (cove.length >= 3) {
    const L: Pt[] = [];
    const R: Pt[] = [];
    for (let i = 1; i < cove.length; i++) {
      L.push(cove[i].left);
      R.push(cove[i].right);
    }
    extras.push([...L, ...R.slice().reverse()]);
    // library frame: along cove right wall R0 -> R1
    const R0 = R[0];
    const R1 = R[R.length - 1];
    let ux = R1.x - R0.x;
    let uz = R1.z - R0.z;
    const width = Math.hypot(ux, uz) || 1;
    ux /= width;
    uz /= width;
    let vx = -uz;
    let vz = ux;
    const c1 = cove[1] as RoofRing & { lx?: number; lz?: number };
    if (c1.lx !== undefined && c1.lz !== undefined && vx * c1.lx + vz * c1.lz > 0) {
      vx = -vx;
      vz = -vz;
    }
    const TW = (u: number, v: number): Pt => ({ x: R0.x + ux * u + vx * v, z: R0.z + uz * u + vz * v });
    // library back chain depth
    let depth = 0;
    let uBL = 0;
    for (let i = 0; i <= 22; i++) {
      const s = 37.95 + ((27.75 - 37.95) * i) / 22;
      const f = frameAt(s);
      const wx = f.right.x - f.lx * 0.2;
      const wz = f.right.z - f.lz * 0.2;
      const v = (wx - R0.x) * vx + (wz - R0.z) * vz;
      if (i === 22) {
        depth = v;
        uBL = (wx - R0.x) * ux + (wz - R0.z) * uz;
      }
    }
    extras.push([TW(-0.3, -0.3), TW(width + 0.3, -0.3), TW(width + 0.3, depth + 0.3), TW(uBL - 0.3, depth + 0.3)]);
    // the library's left side follows the hall's right wall; fill the wedge between
    const wedge: Pt[] = [];
    for (let s = 27.6; s <= 38.2; s += 0.2) {
      const f = frameAt(s);
      wedge.push({ x: f.right.x - f.lx * 0.3, z: f.right.z - f.lz * 0.3 });
    }
    extras.push(wedge.concat([TW(uBL - 0.3, depth + 0.3), TW(-0.3, -0.3)]));
  }
  return { main, extras, rotC: rotundaCenter() };
}

class Builder {
  pos: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  tmp = new THREE.Color();
  tri(a: number[], b: number[], c: number[], hex: number, shade = 1) {
    this.tmp.setHex(hex).multiplyScalar(shade);
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.col.push(this.tmp.r, this.tmp.g, this.tmp.b);
      this.uv.push(p[0] * 0.25, p[2] * 0.25);
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[], hex: number, shade = 1) {
    this.tri(a, b, c, hex, shade);
    this.tri(a, c, d, hex, shade);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

const P3 = (p: Pt, y: number) => [p.x, y, p.z];

/** Outward normals per vertex of a loop (average of adjacent edge normals), oriented away from the filled side. */
function loopNormals(loop: Pt[], mask: Mask): Pt[] {
  const n = loop.length;
  // smooth tangents over a window so offset curves stay smooth
  const W = Math.max(1, Math.round(0.9 / 0.3));
  return loop.map((p, i) => {
    const a = loop[(i + n - W) % n];
    const b = loop[(i + W) % n];
    let nx = b.z - a.z;
    let nz = -(b.x - a.x);
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    const e = mask.cell * 1.5;
    const inA = maskAt(mask, p.x + nx * e, p.z + nz * e);
    const inB = maskAt(mask, p.x - nx * e, p.z - nz * e);
    if (inA && !inB) {
      nx = -nx;
      nz = -nz;
    } else if (inA === inB) {
      // fallback: probe farther
      if (maskAt(mask, p.x + nx * e * 3, p.z + nz * e * 3)) {
        nx = -nx;
        nz = -nz;
      }
    }
    return { x: nx, z: nz };
  });
}
function resample(loop: Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  const n = loop.length;
  for (let i = 0; i < n; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % n];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) out.push({ x: a.x + ((b.x - a.x) * j) / k, z: a.z + ((b.z - a.z) * j) / k });
  }
  return out;
}
function maskAt(m: Mask, x: number, z: number): boolean {
  const i = Math.floor((x - m.x0) / m.cell);
  const j = Math.floor((z - m.z0) / m.cell);
  return m.get(i, j) === 1;
}
function offsetLoop(loop: Pt[], nrm: Pt[], d: number): Pt[] {
  return loop.map((p, i) => ({ x: p.x + nrm[i].x * d, z: p.z + nrm[i].z * d }));
}

/** Douglas-Peucker on a closed loop: removes raster staircase jitter while keeping crisp corners. */
function straightenLoop(loop: Pt[], tol = 0.45): Pt[] {
  const n = loop.length;
  if (n < 4) return loop;
  let cx = 0, cz = 0;
  for (const p of loop) { cx += p.x; cz += p.z; }
  cx /= n; cz /= n;
  let s0 = 0, bd = -1;
  loop.forEach((p, i) => { const d = (p.x - cx) ** 2 + (p.z - cz) ** 2; if (d > bd) { bd = d; s0 = i; } });
  const rot = loop.slice(s0).concat(loop.slice(0, s0));
  rot.push(rot[0]);
  const keep = new Uint8Array(rot.length);
  keep[0] = 1; keep[rot.length - 1] = 1;
  const stack: [number, number][] = [[0, rot.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const A = rot[a], B = rot[b];
    const dx = B.x - A.x, dz = B.z - A.z;
    const L = Math.hypot(dx, dz);
    let worst = -1, wd = tol;
    for (let i = a + 1; i < b; i++) {
      const P = rot[i];
      const d = L < 1e-9 ? Math.hypot(P.x - A.x, P.z - A.z) : Math.abs((P.x - A.x) * dz - (P.z - A.z) * dx) / L;
      if (d > wd) { wd = d; worst = i; }
    }
    if (worst >= 0) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
  }
  const out: Pt[] = [];
  for (let i = 0; i < rot.length - 1; i++) if (keep[i]) out.push(rot[i]);
  return out.length >= 3 ? out : loop;
}
void chaikin;

function slateTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 512;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#8f877a";
  g.fillRect(0, 0, 512, 512);
  // subtle panel tone variation
  for (let i = 0; i < 8; i++) {
    const v = 0.94 + ((i * 37) % 11) / 100;
    g.fillStyle = `rgba(${Math.round(143 * v)},${Math.round(135 * v)},${Math.round(122 * v)},0.55)`;
    g.fillRect(i * 64, 0, 64, 512);
  }
  // standing seams every 64px
  for (let i = 0; i <= 8; i++) {
    g.fillStyle = "rgba(70,64,56,0.55)";
    g.fillRect(i * 64 - 1, 0, 3, 512);
    g.fillStyle = "rgba(210,202,186,0.35)";
    g.fillRect(i * 64 + 2, 0, 2, 512);
  }
  // fine grain
  for (let k = 0; k < 3000; k++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    g.fillStyle = Math.random() < 0.5 ? "rgba(255,250,240,0.05)" : "rgba(40,35,30,0.05)";
    g.fillRect(x, y, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function buildHofRoof(cove: RoofRing[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "hof-exterior-roof";
  const { main, extras, rotC } = footprintPolys(cove);

  const cell = 0.35;
  const base = new Mask(-40, -90, 50, 20, cell);
  const ROT_OUT = ROT_R + 0.3;
  base.fill((x, z) => {
    if (pip(x, z, main)) return true;
    for (const e of extras) if (e.length >= 3 && pip(x, z, e)) return true;
    if (Math.hypot(x - rotC.x, z - rotC.z) <= ROT_OUT) return true;
    return false;
  });
  // close small notches
  const closed = base.dilate(0.3).erode(0.3);

  const loopsRaw = closed.loops().map(simplifyCollinear).filter((l) => Math.abs(signedArea(l)) > 4);
  const loops = loopsRaw.map((l) => resample(straightenLoop(l, 0.45), 0.3));
  if (!loops.length) return group;

  const b = new Builder();
  const sb = new Builder(); // slate roof surfaces (textured)

  type LoopInfo = { loop: Pt[]; nrm: Pt[]; mask: Mask };
  const infos: LoopInfo[] = loops.map((loop) => ({ loop, nrm: loopNormals(loop, closed), mask: closed }));

  // offset masks for roof deck triangulation regions
  const offLoops = (d: number): Pt[][] =>
    closed
      .dilate(d)
      .loops()
      .map(simplifyCollinear)
      .filter((l) => Math.abs(signedArea(l)) > 4)
      .map((l) => resample(straightenLoop(l, 0.45), 0.25));
  const bandLoop = offLoops(BAND_OFF);
  const eaveLoop = offLoops(OVERHANG);
  const parOutLoop = offLoops(OVERHANG - PARAPET_IN);
  const parInLoop = offLoops(OVERHANG - PARAPET_IN - PARAPET_T);
  const copOutLoop = offLoops(OVERHANG - PARAPET_IN + 0.035);
  const copInLoop = offLoops(OVERHANG - PARAPET_IN - PARAPET_T - 0.035);
  if ([bandLoop, eaveLoop, parOutLoop, parInLoop].some((l) => l.length !== loops.length)) {
    console.warn("hof roof: offset loop count mismatch");
  }

  const wallStrip = (A: Pt[], B: Pt[], y0: number, y1: number, hex: number, shade = 1) => {
    for (let i = 0; i < A.length; i++) {
      const k = (i + 1) % A.length;
      b.quad(P3(A[i], y0), P3(A[k], y0), P3(A[k], y1), P3(A[i], y1), hex, shade);
    }
  };
  // Horizontal strip between two closed offset loops. The loops are traced
  // independently and generally have different vertex counts / start points /
  // winding, so align B to A (winding + start) and resample B at A's normalised
  // arc-length positions, then join them one-to-one like the original quads.
  const ring = (A: Pt[], B0: Pt[], y: number, hex: number, shade = 1) => {
    if (A.length < 3 || B0.length < 3) return;
    let B = B0;
    if (Math.sign(signedArea(A)) !== Math.sign(signedArea(B))) B = B.slice().reverse();
    let best = 0;
    let bd = Infinity;
    B.forEach((p, i) => {
      const d = (p.x - A[0].x) ** 2 + (p.z - A[0].z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    B = B.slice(best).concat(B.slice(0, best));
    const cum = (L: Pt[]) => {
      const c = [0];
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        const bq = L[(i + 1) % L.length];
        c.push(c[i] + Math.hypot(bq.x - a.x, bq.z - a.z));
      }
      return c;
    };
    const ca = cum(A);
    const cb = cum(B);
    const totalA = ca[A.length] || 1;
    const totalB = cb[B.length] || 1;
    const at = (t: number): Pt => {
      // t in [0,1) along B
      const target = t * totalB;
      let lo = 0;
      let hi = B.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cb[mid + 1] < target) lo = mid + 1;
        else hi = mid;
      }
      const k = Math.min(lo, B.length - 1);
      const seg = cb[k + 1] - cb[k] || 1;
      const u = Math.max(0, Math.min(1, (target - cb[k]) / seg));
      const a = B[k];
      const bq = B[(k + 1) % B.length];
      return { x: a.x + (bq.x - a.x) * u, z: a.z + (bq.z - a.z) * u };
    };
    const BR = A.map((_, i) => at(ca[i] / totalA));
    for (let i = 0; i < A.length; i++) {
      const k = (i + 1) % A.length;
      b.quad(P3(A[i], y), P3(A[k], y), P3(BR[k], y), P3(BR[i], y), hex, shade);
    }
  };

  infos.forEach((I, idx) => {
    const L0 = I.loop;
    const LB = bandLoop[idx] ?? offsetLoop(I.loop, I.nrm, BAND_OFF);
    const LE = eaveLoop[idx] ?? offsetLoop(I.loop, I.nrm, OVERHANG);
    // frieze band just proud of the exterior walls, wall top -> soffit
    wallStrip(LB, LB, FRIEZE_BOT, SOFFIT_Y, FRIEZE, 1.0);
    ring(L0, LB, SOFFIT_Y, SOFFIT); // (hidden) top of band meets soffit
    // dark soffit under the cantilevered eave
    ring(LB, LE, SOFFIT_Y, SOFFIT);
    // eave edge: travertine fascia with a slim brass reveal at its foot
    wallStrip(LE, LE, SOFFIT_Y, SOFFIT_Y + 0.05, FASCIA_LINE);
    wallStrip(LE, LE, SOFFIT_Y + 0.05, EAVE_TOP, FASCIA);
  });

  // Roof deck top: triangulate eave outline (outer loop minus holes), minus nothing else.
  const deckMask = new Mask(base.x0 - 2, base.z0 - 2, base.x0 + base.nx * cell + 2, base.z0 + base.nz * cell + 2, cell);
  deckMask.fill((x, z) => {
    // inside eave outline == within OVERHANG of closed footprint, ignoring rotunda
    return nearMask(closed, x, z, OVERHANG);
  });
  void deckMask;

  // Build deck by grid triangulation over the eave region, with a raised slate roof inside the parapet.
  const parapetOuterD = OVERHANG - PARAPET_IN;
  const parapetInnerD = parapetOuterD - PARAPET_T;
  const roofMaskOuter = closed;
  const grid = cell;
  const dist = makeDist(closed);
  const insideFoot = (x: number, z: number) => maskAt(closed, x, z);
  const inRegion = (x: number, z: number, d: number) => insideFoot(x, z) || dist(x, z) <= d;

  const addGridSurface = (
    region: (x: number, z: number) => boolean,
    yAt: (x: number, z: number) => number,
    target: Builder,
    hex: number,
    flip = false,
    containAll = false,
  ) => {
    // containAll: cells straddling the region edge are subdivided (7x7) and only sub-cells whose
    // centre AND four corners lie inside the region are kept, so the stair-stepped grid never
    // pokes past the parapet faces as dark sawtooth triangles (Billy t885u).
    const SUB = 7;
    const emit = (x: number, z: number, g: number) => {
      const p = [
        [x, yAt(x, z), z],
        [x + g, yAt(x + g, z), z],
        [x + g, yAt(x + g, z + g), z + g],
        [x, yAt(x, z + g), z + g],
      ];
      if (!flip) {
        target.tri(p[0], p[2], p[1], hex);
        target.tri(p[0], p[3], p[2], hex);
      } else {
        target.tri(p[0], p[1], p[2], hex);
        target.tri(p[0], p[2], p[3], hex);
      }
    };
    const cornersIn = (x: number, z: number, g: number) =>
      region(x, z) && region(x + g, z) && region(x + g, z + g) && region(x, z + g);
    for (let z = base.z0 - 2; z < base.z0 + base.nz * cell + 2; z += grid) {
      for (let x = base.x0 - 2; x < base.x0 + base.nx * cell + 2; x += grid) {
        const cx = x + grid / 2;
        const cz = z + grid / 2;
        const cin = region(cx, cz);
        if (!containAll) {
          if (!cin) continue;
          emit(x, z, grid);
          continue;
        }
        if (cin && cornersIn(x, z, grid)) {
          emit(x, z, grid);
          continue;
        }
        const sg = grid / SUB;
        let anySub = false;
        for (let j = 0; j < SUB; j++)
          for (let i = 0; i < SUB; i++) {
            const sx = x + i * sg;
            const sz = z + j * sg;
            if (region(sx + sg / 2, sz + sg / 2) && cornersIn(sx, sz, sg)) anySub = true;
          }
        if (!cin && !anySub) continue;
        for (let j = 0; j < SUB; j++)
          for (let i = 0; i < SUB; i++) {
            const sx = x + i * sg;
            const sz = z + j * sg;
            if (region(sx + sg / 2, sz + sg / 2) && cornersIn(sx, sz, sg)) emit(sx, sz, sg);
          }
      }
    }
  };

  const inRotunda = (x: number, z: number, r: number) => Math.hypot(x - rotC.x, z - rotC.z) < r;

  // Eave top lip between eave edge and parapet outer face
  addGridSurface(
    (x, z) => inRegion(x, z, OVERHANG) && !(inRegion(x, z, parapetOuterD) ) && !inRotunda(x, z, ROT_OUT - 0.2),
    () => EAVE_TOP,
    b,
    FASCIA,
  );
  // also cover lip over rotunda? rotunda drum covers centre; lip around rotunda ok to leave eave top.
  addGridSurface(
    (x, z) => inRegion(x, z, OVERHANG) && !inRegion(x, z, parapetOuterD) && inRotunda(x, z, ROT_OUT - 0.2),
    () => EAVE_TOP,
    b,
    FASCIA,
  );

  // Parapet walls from distance contours: use offset loops
  infos.forEach((I, idx) => {
    const PO = parOutLoop[idx] ?? offsetLoop(I.loop, I.nrm, parapetOuterD);
    const PI = parInLoop[idx] ?? offsetLoop(I.loop, I.nrm, parapetInnerD);
    wallStrip(PO, PO, EAVE_TOP, PARAPET_TOP, PARAPET);
    wallStrip(PI, PI, EAVE_TOP, PARAPET_TOP, PARAPET, 0.94);
    ring(PO, PI, PARAPET_TOP, PARAPET);
    const CO = copOutLoop[idx] ?? PO;
    const CI = copInLoop[idx] ?? PI;
    ring(CO, CI, COPING_TOP, COPING);
    wallStrip(CO, CO, PARAPET_TOP - 0.01, COPING_TOP, COPING);
    wallStrip(CI, CI, PARAPET_TOP - 0.01, COPING_TOP, COPING);
  });

  // Flat roof gutter strip between parapet inner face and the slate slope foot.
  // Keep it inside the footprint (parapetInnerD is negative and was ignored inside the
  // footprint, so the dark gutter reached the boundary and its grid cells poked past the
  // outer parapet faces as dark triangles, Billy t885u).
  addGridSurface(
    (x, z) => insideFoot(x, z) && distOut(closed, x, z) >= 0.5 && !inRotunda(x, z, ROT_OUT + 0.1),
    () => EAVE_TOP + 0.01,
    b,
    SLATE,
    false,
    true,
  );
  // shallow standing-seam roof: rises from 1.2 m inside the parapet toward the interior
  const slopeStart = parapetInnerD - 0.9;
  const slopeLen = 3.2;
  const roofY = (x: number, z: number) => {
    const d = insideFoot(x, z) ? -distOut(closed, x, z) : dist(x, z);
    // d = signed distance outside footprint (negative inside)
    const inward = -d; // metres inside footprint boundary
    const t = Math.max(0, Math.min(1, (inward + slopeStart) / slopeLen));
    return EAVE_TOP + 0.03 + RIDGE_RISE * t * t * (3 - 2 * t);
  };
  addGridSurface(
    (x, z) => insideFoot(x, z) && distOut(closed, x, z) >= 0.5 && !inRotunda(x, z, ROT_OUT + 0.1),
    roofY,
    sb,
    0xffffff,
    false,
    true,
  );

  const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = "hof-roof-assembly";
  mesh.raycast = () => {};
  group.add(mesh);
  const slate = new THREE.Mesh(sb.geometry(), new THREE.MeshBasicMaterial({ map: slateTexture(), side: THREE.DoubleSide }));
  slate.name = "hof-roof-slate";
  slate.raycast = () => {};
  group.add(slate);
  console.debug("hof roof verts", b.pos.length / 3, sb.pos.length / 3, loops.length);

  // Billy t890u: the Central Lobby (in front of the entrance-wall plane s = ENTRANCE_S) gets a
  // 4.62 m ceiling. The main roof's front eave / soffit lip projects ~0.14-0.24 m past that plane
  // over the lobby, at y 4.40 and above, which would hang below the raised ceiling. Remove only the
  // part of that lip inside the lobby interior (v > 0.10 past the plane, within the lobby side
  // walls); it is hidden behind the lobby's raised back-wall lining (v 0.02..0.12). Everything
  // outside the lobby footprint is untouched.
  trimRoofLipOverCentralLobby(mesh);
  // GKH-327: the Archive entrance vestibule is widened to u 5.6..14.05, so the main roof's
  // eave lip (which ends at u ~9.04, beside the old 9.35 doorway) now hangs inside the vestibule
  // and showed from the Archive as a stepped notch over the olive header. Remove the lip inside
  // the widened vestibule (between the new side walls, from the annex closer to the lobby lip cut).
  trimRoofLipOverArchiveVestibule(mesh);


  // ---- Rotunda: stepped drum / clerestory cap ----
  const drum = new THREE.Group();
  drum.name = "hof-rotunda-drum";
  const ROT_H = 5.7;
  const addCyl = (r0: number, r1: number, y0: number, y1: number, hex: number, open = true) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 96, 1, open), new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide }));
    m.position.set(rotC.x, (y0 + y1) / 2, rotC.z);
    m.raycast = () => {};
    drum.add(m);
    return m;
  };
  const addDisc = (r: number, y: number, hex: number, map?: THREE.Texture) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 96), new THREE.MeshBasicMaterial({ color: hex, map, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(rotC.x, y, rotC.z);
    m.raycast = () => {};
    drum.add(m);
  };
  // lower drum wall rising from the main roof to above the rotunda oculus
  const drumR = ROT_R + 0.34;
  addCyl(drumR, drumR, EAVE_TOP - 0.02, ROT_H + 1.05, DRUM);
  // clerestory band: was a pale blue-gray 0xb9c6c4 ring that read as a sky/roof stripe wrapped
  // around the sandstone drum (Billy t885u); now warm honed sandstone like the drum.
  addCyl(drumR + 0.02, drumR + 0.02, ROT_H + 0.35, ROT_H + 0.85, DRUM);
  // bronze string courses
  addCyl(drumR + 0.05, drumR + 0.05, ROT_H + 0.3, ROT_H + 0.36, COPING);
  addCyl(drumR + 0.05, drumR + 0.05, ROT_H + 0.85, ROT_H + 0.91, COPING);
  // cornice ring projecting over the drum
  addCyl(drumR + 0.42, drumR + 0.42, ROT_H + 1.05, ROT_H + 1.27, FASCIA);
  addDisc(drumR + 0.42, ROT_H + 1.05, SOFFIT);
  addDisc(drumR + 0.42, ROT_H + 1.27, FASCIA);
  // upper stepped cap with shallow slate cone
  const capR = drumR - 0.9;
  addCyl(capR, capR, ROT_H + 1.27, ROT_H + 1.62, DRUM);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.6, capR, 0.55, 96, 1, true), new THREE.MeshBasicMaterial({ map: slateTexture(), side: THREE.DoubleSide }));
  cone.position.set(rotC.x, ROT_H + 1.62 + 0.275, rotC.z);
  cone.raycast = () => {};
  drum.add(cone);
  // Rotunda frieze infill: over the exposed rotunda arc (~26..36 deg) the roof frieze band is
  // missing/inset and the cladding (r 8.48) stood proud as a jagged rectangular step (Billy t885u).
  {
    const fb = new Builder();
    const R = ROT_R + 0.08 + 0.012;
    const a0 = (23 * Math.PI) / 180;
    const a1 = (39 * Math.PI) / 180;
    const N = 32;
    for (let i = 0; i < N; i++) {
      const t0 = a0 + ((a1 - a0) * i) / N;
      const t1 = a0 + ((a1 - a0) * (i + 1)) / N;
      const p = (t: number, y: number) => [rotC.x + Math.cos(t) * R, y, rotC.z + Math.sin(t) * R];
      fb.quad(p(t0, FRIEZE_BOT), p(t1, FRIEZE_BOT), p(t1, EAVE_TOP - 0.02), p(t0, EAVE_TOP - 0.02), FASCIA, 0.97);
    }
    const m = new THREE.Mesh(fb.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.name = "rotunda-frieze-infill";
    m.raycast = () => {};
    drum.add(m);
  }
  addDisc(0.62, ROT_H + 2.17, COPING);
  group.add(drum);
  group.userData.roofOutline = { outer: copOutLoop, rotC };
  return group;
}

/**
 * Chamfer distance transforms (metres): distOut = distance from an empty cell to the
 * nearest filled cell; distIn = distance from a filled cell to the nearest empty cell.
 */
const dtCache = new WeakMap<Mask, { out: Float32Array; inn: Float32Array }>();
function chamfer(m: Mask, seedFilled: boolean): Float32Array {
  const nx = m.nx;
  const nz = m.nz;
  const INF = 1e9;
  const d = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const f = m.get(i, j) === 1;
      // outside the grid counts as empty
      d[j * nx + i] = f === seedFilled ? 0 : INF;
    }
  const c = m.cell;
  const D = c * Math.SQRT2;
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? (seedFilled ? INF : 0) : d[j * nx + i]);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      d[k] = Math.min(d[k], at(i - 1, j) + c, at(i, j - 1) + c, at(i - 1, j - 1) + D, at(i + 1, j - 1) + D);
    }
  for (let j = nz - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i;
      d[k] = Math.min(d[k], at(i + 1, j) + c, at(i, j + 1) + c, at(i + 1, j + 1) + D, at(i - 1, j + 1) + D);
    }
  return d;
}
function dts(m: Mask) {
  let v = dtCache.get(m);
  if (!v) {
    v = { out: chamfer(m, true), inn: chamfer(m, false) };
    dtCache.set(m, v);
  }
  return v;
}
function sample(m: Mask, arr: Float32Array, x: number, z: number): number {
  const i = Math.floor((x - m.x0) / m.cell);
  const j = Math.floor((z - m.z0) / m.cell);
  if (i < 0 || j < 0 || i >= m.nx || j >= m.nz) return 99;
  return arr[j * m.nx + i];
}
function makeDist(m: Mask): (x: number, z: number) => number {
  const { out } = dts(m);
  return (x, z) => (maskAt(m, x, z) ? 0 : sample(m, out, x, z));
}
function distOut(m: Mask, x: number, z: number): number {
  return sample(m, dts(m).inn, x, z);
}
function nearMask(m: Mask, x: number, z: number, d: number): boolean {
  if (maskAt(m, x, z)) return true;
  return makeDist(m)(x, z) <= d;
}


/** GKH-327: clip away the main-roof eave lip that hangs inside the widened Archive entrance vestibule. */
function trimRoofLipOverArchiveVestibule(mesh: THREE.Mesh): void {
  const f = frameAt(ENTRANCE_S);
  const U_LO = 5.6 - 0.005;
  const U_HI = 9.2;
  const V_LO = -2.27;
  const V_HI = 0.1;
  const Y_LO = 3.6;
  const Y_HI = 4.9;
  const toUV = (x: number, z: number): [number, number] => {
    const px = x - f.x;
    const pz = z - f.z;
    return [px * f.lx + pz * f.lz, -(px * f.tx + pz * f.tz)];
  };
  const geo = mesh.geometry;
  const names = Object.keys(geo.attributes);
  const src = geo.index ? geo.toNonIndexed() : geo;
  const pos = src.getAttribute("position");
  type Vtx = { a: number[][]; u: number; v: number; y: number };
  const vert = (i: number): Vtx => {
    const a = names.map((n) => {
      const at = src.getAttribute(n);
      return Array.from({ length: at.itemSize }, (_, k) => (at.array as ArrayLike<number>)[i * at.itemSize + k]);
    });
    const [u, v] = toUV(pos.getX(i), pos.getZ(i));
    return { a, u, v, y: pos.getY(i) };
  };
  const lerp = (p: Vtx, q: Vtx, t: number): Vtx => ({
    a: p.a.map((arr, n) => arr.map((val, k) => val + (q.a[n][k] - val) * t)),
    u: p.u + (q.u - p.u) * t,
    v: p.v + (q.v - p.v) * t,
    y: p.y + (q.y - p.y) * t,
  });
  const split = (poly: Vtx[], d: (p: Vtx) => number): [Vtx[], Vtx[]] => {
    const ins: Vtx[] = [];
    const outs: Vtx[] = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const dp = d(p);
      const dq = d(q);
      (dp >= 0 ? ins : outs).push(p);
      if ((dp >= 0) !== (dq >= 0)) {
        const m = lerp(p, q, dp / (dp - dq));
        ins.push(m);
        outs.push(m);
      }
    }
    return [ins.length >= 3 ? ins : [], outs.length >= 3 ? outs : []];
  };
  const out: number[][][] = names.map(() => []);
  const emit = (poly: Vtx[]) => {
    for (let i = 1; i + 1 < poly.length; i++) {
      for (const vtx of [poly[0], poly[i], poly[i + 1]]) vtx.a.forEach((arr, n) => out[n].push(arr));
    }
  };
  // half-planes whose intersection is the removal box; "inside" (d >= 0) means outside that plane's cut
  const planes: ((p: Vtx) => number)[] = [
    (p) => U_LO - p.u,
    (p) => p.u - U_HI,
    (p) => V_LO - p.v,
    (p) => p.v - V_HI,
    (p) => Y_LO - p.y,
    (p) => p.y - Y_HI,
  ];
  let removed = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const tri = [vert(i), vert(i + 1), vert(i + 2)];
    const maybe =
      tri.some((p) => p.u > U_LO) && tri.some((p) => p.u < U_HI) &&
      tri.some((p) => p.v > V_LO) && tri.some((p) => p.v < V_HI) &&
      tri.some((p) => p.y > Y_LO) && tri.some((p) => p.y < Y_HI);
    if (!maybe) {
      emit(tri);
      continue;
    }
    let rest: Vtx[] = tri;
    for (const d of planes) {
      if (!rest.length) break;
      const [outside, inside] = split(rest, d);
      emit(outside);
      rest = inside;
    }
    removed++;
  }
  const ng = new THREE.BufferGeometry();
  names.forEach((n, k) => {
    const at = src.getAttribute(n);
    ng.setAttribute(n, new THREE.Float32BufferAttribute(out[k].flat(), at.itemSize));
  });
  mesh.geometry = ng;
  console.debug("hof roof vestibule lip triangles clipped", removed);
}

/** Clip away the pieces of `mesh` that lie inside the Central Lobby above its back-wall lining. */
function trimRoofLipOverCentralLobby(mesh: THREE.Mesh): void {
  const f = frameAt(ENTRANCE_S);
  // Archive-local frame: u = (p - f) . l, v = -(p - f) . t (v > 0 = out into the lobby).
  const U_MIN = -3.25 + 0.01;
  const U_MAX = 14.4 - 0.01;
  const V_CUT = 0.1;
  const toUV = (x: number, z: number): [number, number] => {
    const px = x - f.x;
    const pz = z - f.z;
    return [px * f.lx + pz * f.lz, -(px * f.tx + pz * f.tz)];
  };
  const geo = mesh.geometry;
  const names = Object.keys(geo.attributes);
  const src = geo.index ? geo.toNonIndexed() : geo;
  const pos = src.getAttribute("position");
  type Vtx = { a: number[][]; u: number; v: number };
  const vert = (i: number): Vtx => {
    const a = names.map((n) => {
      const at = src.getAttribute(n);
      return Array.from({ length: at.itemSize }, (_, k) => (at.array as ArrayLike<number>)[i * at.itemSize + k]);
    });
    const [u, v] = toUV(pos.getX(i), pos.getZ(i));
    return { a, u, v };
  };
  const lerp = (p: Vtx, q: Vtx, t: number): Vtx => ({
    a: p.a.map((arr, n) => arr.map((val, k) => val + (q.a[n][k] - val) * t)),
    u: p.u + (q.u - p.u) * t,
    v: p.v + (q.v - p.v) * t,
  });
  // Split a convex polygon by a half-plane; returns [inside, outside] pieces.
  const split = (poly: Vtx[], d: (p: Vtx) => number): [Vtx[], Vtx[]] => {
    const ins: Vtx[] = [];
    const outs: Vtx[] = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const dp = d(p);
      const dq = d(q);
      (dp >= 0 ? ins : outs).push(p);
      if ((dp >= 0) !== (dq >= 0)) {
        const m = lerp(p, q, dp / (dp - dq));
        ins.push(m);
        outs.push(m);
      }
    }
    return [ins.length >= 3 ? ins : [], outs.length >= 3 ? outs : []];
  };
  const out: number[][][] = names.map(() => []);
  const emit = (poly: Vtx[]) => {
    for (let i = 1; i + 1 < poly.length; i++) {
      for (const vtx of [poly[0], poly[i], poly[i + 1]]) vtx.a.forEach((arr, n) => out[n].push(arr));
    }
  };
  let removed = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const tri = [vert(i), vert(i + 1), vert(i + 2)];
    const inside =
      tri.some((p) => p.v > V_CUT + 1e-6) &&
      tri.some((p) => p.u > U_MIN && p.u < U_MAX) &&
      tri.every((p) => p.v < 6.2) &&
      tri.some((p) => p.a[0][1] > 3.6);
    if (!inside) {
      emit(tri);
      continue;
    }
    // Keep = NOT (v > V_CUT && U_MIN < u < U_MAX): peel off the kept parts.
    let rest: Vtx[] = tri;
    const [vLow, vHigh] = split(rest, (p) => V_CUT - p.v); // inside = v <= V_CUT (kept)
    emit(vLow);
    rest = vHigh;
    if (rest.length) {
      const [uLow, uHigh] = split(rest, (p) => U_MIN - p.u); // u <= U_MIN kept
      emit(uLow);
      rest = uHigh;
    }
    if (rest.length) {
      const [uKeep] = split(rest, (p) => p.u - U_MAX); // u >= U_MAX kept
      emit(uKeep);
    }
    removed++;
  }
  const ng = new THREE.BufferGeometry();
  names.forEach((n, k) => {
    const at = src.getAttribute(n);
    ng.setAttribute(n, new THREE.Float32BufferAttribute(out[k].flat(), at.itemSize));
  });
  mesh.geometry = ng;
  console.debug("hof roof lobby lip triangles clipped", removed);
}
