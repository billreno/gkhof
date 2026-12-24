/**
 * Small 2D helpers: rasterise a union of shapes on a grid and trace its outline
 * as closed loops (cell-edge tracing), then smooth them. Used to build the
 * continuous outdoor stone walkway and the continuous exterior roof footprint
 * without overlapping pieces or crossing borders.
 */
export type P2 = { x: number; z: number };

export class Mask {
  readonly nx: number;
  readonly nz: number;
  readonly cell: number;
  readonly x0: number;
  readonly z0: number;
  readonly data: Uint8Array;
  constructor(x0: number, z0: number, x1: number, z1: number, cell: number) {
    this.x0 = x0;
    this.z0 = z0;
    this.cell = cell;
    this.nx = Math.ceil((x1 - x0) / cell);
    this.nz = Math.ceil((z1 - z0) / cell);
    this.data = new Uint8Array(this.nx * this.nz);
  }
  get(i: number, j: number): number {
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 0;
    return this.data[j * this.nx + i];
  }
  /** Fill all cells whose centre satisfies inside(). */
  fill(inside: (x: number, z: number) => boolean): void {
    for (let j = 0; j < this.nz; j++) {
      const z = this.z0 + (j + 0.5) * this.cell;
      for (let i = 0; i < this.nx; i++) {
        const x = this.x0 + (i + 0.5) * this.cell;
        if (!this.data[j * this.nx + i] && inside(x, z)) this.data[j * this.nx + i] = 1;
      }
    }
  }
  /** Morphological dilation by r (metres). */
  dilate(r: number): Mask {
    const out = new Mask(this.x0, this.z0, this.x0 + this.nx * this.cell, this.z0 + this.nz * this.cell, this.cell);
    const k = Math.ceil(r / this.cell);
    const offs: [number, number][] = [];
    for (let dj = -k; dj <= k; dj++) for (let di = -k; di <= k; di++) if (Math.hypot(di, dj) * this.cell <= r + this.cell * 0.5) offs.push([di, dj]);
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) {
        if (!this.data[j * this.nx + i]) continue;
        for (const [di, dj] of offs) {
          const ii = i + di;
          const jj = j + dj;
          if (ii >= 0 && jj >= 0 && ii < this.nx && jj < this.nz) out.data[jj * this.nx + ii] = 1;
        }
      }
    return out;
  }
  erode(r: number): Mask {
    const inv = new Mask(this.x0, this.z0, this.x0 + this.nx * this.cell, this.z0 + this.nz * this.cell, this.cell);
    for (let n = 0; n < inv.data.length; n++) inv.data[n] = this.data[n] ? 0 : 1;
    // treat outside as empty -> erode boundary too
    const d = inv.dilate(r);
    const out = new Mask(this.x0, this.z0, this.x0 + this.nx * this.cell, this.z0 + this.nz * this.cell, this.cell);
    for (let n = 0; n < out.data.length; n++) out.data[n] = d.data[n] ? 0 : 1;
    return out;
  }

  /**
   * Trace boundary loops. Returns loops of points in world units. Outer loops are
   * counter-clockwise in (x, z)?? we just return them and let callers test.
   */
  loops(): P2[][] {
    const nx = this.nx;
    // directed edges along cell boundaries, keeping filled region on the left
    const edges = new Map<string, { a: [number, number]; b: [number, number] }[]>();
    const key = (p: [number, number]) => p[0] + "," + p[1];
    const addEdge = (a: [number, number], b: [number, number]) => {
      const k = key(a);
      if (!edges.has(k)) edges.set(k, []);
      edges.get(k)!.push({ a, b });
    };
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < nx; i++) {
        if (!this.get(i, j)) continue;
        if (!this.get(i, j - 1)) addEdge([i, j], [i + 1, j]);
        if (!this.get(i + 1, j)) addEdge([i + 1, j], [i + 1, j + 1]);
        if (!this.get(i, j + 1)) addEdge([i + 1, j + 1], [i, j + 1]);
        if (!this.get(i - 1, j)) addEdge([i, j + 1], [i, j]);
      }
    const loops: P2[][] = [];
    for (const list of edges.values()) {
      while (list.length) {
        const start = list.pop()!;
        const pts: [number, number][] = [start.a];
        let cur = start.b;
        let guard = 0;
        while (!(cur[0] === start.a[0] && cur[1] === start.a[1]) && guard++ < 1e6) {
          pts.push(cur);
          const nexts = edges.get(key(cur));
          if (!nexts || !nexts.length) break;
          // prefer the sharpest left turn to keep loops separate at pinch points
          let pick = nexts.length - 1;
          if (nexts.length > 1) {
            const prev = pts[pts.length - 2];
            const dx = cur[0] - prev[0];
            const dz = cur[1] - prev[1];
            let best = -Infinity;
            nexts.forEach((e, idx) => {
              const ex = e.b[0] - cur[0];
              const ez = e.b[1] - cur[1];
              const cross = dx * ez - dz * ex;
              const dot = dx * ex + dz * ez;
              const ang = Math.atan2(cross, dot); // left positive
              if (ang > best) {
                best = ang;
                pick = idx;
              }
            });
          }
          const e = nexts.splice(pick, 1)[0];
          cur = e.b;
        }
        if (pts.length >= 4) loops.push(pts.map(([i, j]) => ({ x: this.x0 + i * this.cell, z: this.z0 + j * this.cell })));
      }
    }
    return loops;
  }
}

export function signedArea(p: P2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.z - q.x * p[i].z;
  }
  return a / 2;
}

/** Remove collinear points. */
export function simplifyCollinear(p: P2[]): P2[] {
  const out: P2[] = [];
  const n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n];
    const b = p[i];
    const c = p[(i + 1) % n];
    const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
    if (Math.abs(cross) > 1e-9) out.push(b);
  }
  return out;
}

/** Chaikin corner cutting on a closed loop. */
export function chaikin(p: P2[], iters = 2): P2[] {
  let cur = p;
  for (let k = 0; k < iters; k++) {
    const out: P2[] = [];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i];
      const b = cur[(i + 1) % cur.length];
      out.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
      out.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    cur = out;
  }
  return cur;
}

export function pointInPoly(x: number, z: number, poly: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export function pointInLoops(x: number, z: number, loops: P2[][]): boolean {
  let c = 0;
  for (const l of loops) if (pointInPoly(x, z, l)) c++;
  return c % 2 === 1;
}

export function distToLoops(x: number, z: number, loops: P2[][]): number {
  let best = Infinity;
  for (const l of loops) {
    for (let i = 0; i < l.length; i++) {
      const a = l[i];
      const b = l[(i + 1) % l.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const L2 = dx * dx + dz * dz || 1e-12;
      let t = ((x - a.x) * dx + (z - a.z) * dz) / L2;
      t = Math.max(0, Math.min(1, t));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
  }
  return best;
}

export function pointInConvexOrPoly(x: number, z: number, poly: P2[]): boolean {
  return pointInPoly(x, z, poly);
}

export function distToSeg2(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const L2 = dx * dx + dz * dz || 1e-12;
  let t = ((px - ax) * dx + (pz - az) * dz) / L2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/**
 * GKH-238 (Billy t777u): the traced outline is a 0.1 m grid staircase. Two Chaikin passes only
 * round each stair corner, leaving a regular scalloped (wavy) edge on every diagonal run, so the
 * cream curb read as scallops with grass in each notch. Instead: Douglas-Peucker (eps) collapses
 * each staircase run to its straight chord while keeping real corners, long chords are resampled
 * at `step`, and two Chaikin passes round only the genuine corners. Straight runs stay straight.
 */
function dpOpenIdx(pts: number[], l: P2[], eps: number): number[] {
  const keep = new Set<number>([0, pts.length - 1]);
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    if (e - s < 2) continue;
    const a = l[pts[s]];
    const b = l[pts[e]];
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const L = Math.hypot(ex, ez);
    let best = 0;
    let bi = -1;
    for (let k = s + 1; k < e; k++) {
      const p = l[pts[k]];
      const d = L < 1e-12 ? Math.hypot(p.x - a.x, p.z - a.z) : Math.abs((p.x - a.x) * ez - (p.z - a.z) * ex) / L;
      if (d > best) {
        best = d;
        bi = k;
      }
    }
    if (bi >= 0 && best > eps) {
      keep.add(bi);
      stack.push([s, bi], [bi, e]);
    }
  }
  return [...keep].sort((a, b) => a - b).map((k) => pts[k]);
}

export function smoothOutline(l: P2[], eps = 0.12, step = 0.15, keepLen = 0.5): P2[] {
  const n = l.length;
  if (n < 4) return l;
  let i1 = 0;
  let far = -1;
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(l[i].x - l[0].x, l[i].z - l[0].z);
    if (d > far) {
      far = d;
      i1 = i;
    }
  }
  const A = dpOpenIdx(Array.from({ length: i1 + 1 }, (_, i) => i), l, eps);
  const B = dpOpenIdx(Array.from({ length: n + 1 - i1 }, (_, i) => (i1 + i) % n), l, eps);
  const keep = [...A.slice(0, -1), ...B.slice(0, -1)];
  const m = keep.length;
  if (m < 3) return l;
  const out: P2[] = [];
  for (let k = 0; k < m; k++) {
    const i = keep[k];
    const j = keep[(k + 1) % m];
    const p = l[i];
    const q = l[j];
    const span = (j - i + n) % n;
    let cl = 0;
    for (let t = 0; t < span; t++) {
      const a = l[(i + t) % n];
      const b = l[(i + t + 1) % n];
      cl += Math.hypot(b.x - a.x, b.z - a.z);
    }
    const L = Math.hypot(q.x - p.x, q.z - p.z);
    const zigzag = cl > L * 1.08 && L > 0;
    const cnt = zigzag || L <= keepLen ? Math.max(1, Math.ceil(L / step)) : 1;
    // GKH-242 (Billy t790u): on long straight runs kept as a single chord, two Chaikin passes
    // cut each end corner by ~1/4 and ~3/16 of the chord length, so the inner corners of the
    // field loops ballooned into big rounded lobes that reached to within ~0.13 m of the
    // Field 2 south pitch corners. Insert points ~0.5 m and ~1.0 m from each end so the
    // corner rounding stays local (~1 m) and the loop corners stay square-ish.
    const CORNER_LIM = 1.0;
    if (cnt === 1 && L > 2 * CORNER_LIM) {
      for (const d of [0, CORNER_LIM / 2, CORNER_LIM, L - CORNER_LIM, L - CORNER_LIM / 2]) {
        const f = d / L;
        out.push({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f });
      }
      continue;
    }
    for (let t = 0; t < cnt; t++) {
      const f = t / cnt;
      out.push({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f });
    }
  }
  return chaikin(out, 2);
}
