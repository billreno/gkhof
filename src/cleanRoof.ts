import * as THREE from "three";
import { ARCHIVE_OUTER_POLY } from "./americanArchiveData";

/**
 * Finished exterior roof (Billy t1154u). Runs after the Option 3 roofline has
 * derived its exterior fascia. Replaces the rasterised, independently offset
 * roof decks and coping with continuous flat decks and mitred parapet rings.
 * Only exterior surfaces above the interior ceilings are changed.
 */
type P = [number, number];
type V = [number, number, number]; // archive-local u, y, v
type Plane = (p: V) => number;

const TOP = 4.9;
const DECK = 4.8;
const SLATE = 0x8d8578;
const BRONZE = 0x3b332c;
const BRONZE_TOP = 0x46403a;

const area = (p: P[]) => p.reduce((s, a, i) => {
  const b = p[(i + 1) % p.length];
  return s + a[0] * b[1] - b[0] * a[1];
}, 0) / 2;

function ccw(p: P[]): P[] {
  return area(p) < 0 ? p.slice().reverse() : p.slice();
}

function simplify(input: P[], tol: number): P[] {
  const p = ccw(input);
  if (p.length < 4) return p;
  let far = 1, fd = -1;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]);
    if (d > fd) { fd = d; far = i; }
  }
  const keep = new Set<number>([0, far]);
  const run = (a: number, b: number) => {
    const A = p[a], B = p[b % p.length];
    const dx = B[0] - A[0], dz = B[1] - A[1];
    const l = Math.hypot(dx, dz);
    let worst = -1, wd = tol;
    for (let i = a + 1; i < b; i++) {
      const q = p[i];
      const d = l < 1e-9 ? Math.hypot(q[0] - A[0], q[1] - A[1]) :
        Math.abs((q[0] - A[0]) * dz - (q[1] - A[1]) * dx) / l;
      if (d > wd) { wd = d; worst = i; }
    }
    if (worst >= 0) {
      keep.add(worst);
      run(a, worst);
      run(worst, b);
    }
  };
  run(0, far);
  run(far, p.length);
  return p.filter((_, i) => keep.has(i));
}

function offset(input: P[], d: number): P[] {
  const p = ccw(input);
  const n = p.length;
  const normals: P[] = p.map((a, i) => {
    const b = p[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  });
  return p.map((a, i) => {
    const n1 = normals[(i + n - 1) % n], n2 = normals[i];
    const den = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    let x: number, z: number;
    if (den < 0.15) {
      x = n2[0]; z = n2[1];
    } else {
      x = (n1[0] + n2[0]) / den;
      z = (n1[1] + n2[1]) / den;
      const l = Math.hypot(x, z);
      if (l > 2.6) { x *= 2.6 / l; z *= 2.6 / l; }
    }
    return [a[0] + x * d, a[1] + z * d];
  });
}

function inside(poly: P[], u: number, v: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > v) !== (b[1] > v) && u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

function split(poly: V[], f: Plane): [V[], V[]] {
  const a: V[] = [], b: V[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const fp = f(p), fq = f(q);
    (fp >= 0 ? a : b).push(p);
    if ((fp >= 0) !== (fq >= 0)) {
      const t = fp / (fp - fq);
      const m: V = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
      a.push(m); b.push(m);
    }
  }
  return [a.length >= 3 ? a : [], b.length >= 3 ? b : []];
}

type Cutter = { planes: Plane[]; minU: number; maxU: number; minV: number; maxV: number };
function cutter(input: P[]): Cutter {
  const p = ccw(input);
  return {
    planes: p.map((a, i) => {
      const b = p[(i + 1) % p.length];
      return (q: V) => (b[0] - a[0]) * (q[2] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    }),
    minU: Math.min(...p.map(q => q[0])), maxU: Math.max(...p.map(q => q[0])),
    minV: Math.min(...p.map(q => q[1])), maxV: Math.max(...p.map(q => q[1])),
  };
}

function subtract(poly: V[], c: Cutter): V[][] {
  if (
    poly.every(p => p[0] < c.minU - 1e-7) || poly.every(p => p[0] > c.maxU + 1e-7) ||
    poly.every(p => p[2] < c.minV - 1e-7) || poly.every(p => p[2] > c.maxV + 1e-7)
  ) return [poly];
  if (c.planes.some(f => poly.every(p => f(p) <= 1e-8))) return [poly];
  const out: V[][] = [];
  let rest = poly;
  for (const f of c.planes) {
    if (!rest.length) break;
    const [ins, outs] = split(rest, f);
    if (outs.length) out.push(outs);
    rest = ins;
  }
  return out;
}

const rect = (u0: number, u1: number, v0: number, v1: number): P[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

export function applyCleanRoof(scene: THREE.Scene): void {
  scene.updateMatrixWorld(true);
  const arch = scene.getObjectByName("american-goalkeeping-archive");
  const hof = scene.getObjectByName("hof-exterior-roof");
  const data = hof?.userData.roofOutline as { outer: { x: number; z: number }[][]; rotC: { x: number; z: number } } | undefined;
  if (!arch || !hof || !data) return;

  const inv = arch.matrixWorld.clone().invert();
  const tmp = new THREE.Vector3();
  const toLocal = (x: number, y: number, z: number): V => {
    tmp.set(x, y, z).applyMatrix4(inv);
    return [-tmp.x, tmp.y, tmp.z];
  };
  const world = (p: V): THREE.Vector3 => new THREE.Vector3(-p[0], p[1], p[2]).applyMatrix4(arch.matrixWorld);

  const rot = toLocal(data.rotC.x, 0, data.rotC.z);
  const circle = (r: number, n = 128): P[] => Array.from({ length: n }, (_, i) => {
    const a = i * 2 * Math.PI / n;
    return [rot[0] + Math.cos(a) * r, rot[2] + Math.sin(a) * r] as P;
  });

  // Outermost coping edges, matching the existing Option 3 bronze fascia.
  const main = offset(simplify(data.outer[0].map(p => {
    const q = toLocal(p.x, 0, p.z);
    return [q[0], q[2]] as P;
  }), 0.035), 0.18);
  const archive = offset(ARCHIVE_OUTER_POLY.map(p => [p[0], p[1]] as P), 0.27);
  const lobby = rect(-3.42, 14.57, -0.17, 6.17);
  const portal = rect(5.08, 14.57, -2.25, 0.27);
  const drum = circle(8.70);

  type Section = { name: string; outer: P[]; width: number };
  const sections: Section[] = [
    { name: "lobby", outer: lobby, width: 0.52 },
    { name: "archive", outer: archive, width: 0.57 },
    { name: "portal", outer: portal, width: 0.52 },
    // Close the narrow slit where the Archive and the curved hall run side by side.
    { name: "junction", outer: [[8.4, -8.0934], [9.65, -7.6767], [9.65, -4.8], [8.4, -4.8]], width: 0.52 },
    { name: "hall", outer: main, width: 0.51 },
  ];

  const deck: number[] = [], top: number[] = [], side: number[] = [];
  const emit = (arr: number[], poly: V[]) => {
    for (let i = 1; i + 1 < poly.length; i++) {
      const a = world(poly[0]), b = world(poly[i]), c = world(poly[i + 1]);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (n.lengthSq() < 1e-14) continue;
      // Horizontal roof faces point upward.
      if (Math.abs(poly[0][1] - poly[i][1]) < 1e-6 && Math.abs(poly[0][1] - poly[i + 1][1]) < 1e-6 && n.y < 0) {
        arr.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
      } else {
        arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      }
    }
  };
  const cutAll = (poly: V[], cuts: Cutter[]): V[][] => {
    let pieces = [poly];
    for (const c of cuts) pieces = pieces.flatMap(p => subtract(p, c));
    return pieces;
  };
  const flat = (p: P, y: number): V => [p[0], y, p[1]];

  // Skylight opening: stop the deck beneath the existing skylight curb.
  const glass = scene.getObjectByName("archive-skylight-glass") as THREE.Mesh | undefined;
  let sky: P[] | null = null;
  if (glass) {
    // Use the mesh's local geometry to recover the exact archive-aligned rectangle.
    glass.geometry.computeBoundingBox();
    const gb = glass.geometry.boundingBox!;
    const corners: V[] = [];
    for (const x of [gb.min.x, gb.max.x]) for (const y of [gb.min.y, gb.max.y]) for (const z of [gb.min.z, gb.max.z]) {
      const w = new THREE.Vector3(x, y, z).applyMatrix4(glass.matrixWorld);
      corners.push(toLocal(w.x, w.y, w.z));
    }
    sky = rect(
      Math.min(...corners.map(p => p[0])) + 0.02, Math.max(...corners.map(p => p[0])) - 0.02,
      Math.min(...corners.map(p => p[2])) + 0.02, Math.max(...corners.map(p => p[2])) - 0.02,
    );
  }

  const drumCut = cutter(drum);
  // Partition the union into non-overlapping flat decks. The concave hall is
  // last, so every subtraction polygon is convex.
  sections.forEach((s, si) => {
    const outer = ccw(s.outer);
    const contour = outer.map(p => new THREE.Vector2(p[0], p[1]));
    const holes: THREE.Vector2[][] = [];
    if (s.name === "archive" && sky) holes.push(sky.map(p => new THREE.Vector2(p[0], p[1])));
    const all = contour.concat(...holes);
    const cuts = [drumCut, ...sections.slice(0, si).map(o => cutter(o.outer))];
    if (s.name === "archive" && sky) cuts.push(cutter(sky));
    for (const f of THREE.ShapeUtils.triangulateShape(contour, holes)) {
      const tri = f.map(i => flat([all[i].x, all[i].y], DECK));
      for (const piece of cutAll(tri, cuts)) emit(deck, piece);
    }
  });

  // Trace one continuous perimeter around the union of all roof sections.
  type Seg = { a: P; b: P };
  const boundary: Seg[] = [];
  const lerpP = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const distance = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const unionInside = (u: number, v: number) => sections.some(s => inside(s.outer, u, v));

  sections.forEach((s, si) => {
    const p = ccw(s.outer);
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      const len = distance(a, b);
      if (len < 1e-6) continue;
      const rx = b[0] - a[0], rz = b[1] - a[1];
      const ts = [0, 1];
      sections.forEach((o, oi) => {
        if (oi === si) return;
        for (let k = 0; k < o.outer.length; k++) {
          const c = o.outer[k], d = o.outer[(k + 1) % o.outer.length];
          const sx = d[0] - c[0], sz = d[1] - c[1];
          const den = rx * sz - rz * sx;
          if (Math.abs(den) > 1e-10) {
            const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den;
            const q = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
            if (t > 0 && t < 1 && q >= -1e-7 && q <= 1 + 1e-7) ts.push(t);
          } else {
            // Collinear overlaps: split at the other edge's endpoints.
            for (const e of [c, d]) {
              const t = ((e[0] - a[0]) * rx + (e[1] - a[1]) * rz) / (len * len);
              const q = lerpP(a, b, t);
              if (t > 0 && t < 1 && distance(q, e) < 1e-5) ts.push(t);
            }
          }
        }
      });
      ts.sort((x, y) => x - y);
      const nx = rz / len, nz = -rx / len;
      for (let k = 0; k + 1 < ts.length; k++) {
        const t0 = ts[k], t1 = ts[k + 1];
        if ((t1 - t0) * len < 1e-4) continue;
        const m = lerpP(a, b, (t0 + t1) / 2);
        if (unionInside(m[0] + nx * 0.003, m[1] + nz * 0.003)) continue;
        if (!unionInside(m[0] - nx * 0.003, m[1] - nz * 0.003)) continue;
        const A = lerpP(a, b, t0), B = lerpP(a, b, t1);
        if (boundary.some(e => distance(e.a, A) < 0.002 && distance(e.b, B) < 0.002)) continue;
        boundary.push({ a: A, b: B });
      }
    }
  });

  const perimeter: P[][] = [];
  const used = new Set<number>();
  for (let i = 0; i < boundary.length; i++) {
    if (used.has(i)) continue;
    const loop: P[] = [boundary[i].a];
    let cur = i;
    let closed = false;
    while (!used.has(cur)) {
      used.add(cur);
      const e = boundary[cur];
      loop.push(e.b);
      if (distance(e.b, loop[0]) < 0.015) { closed = true; loop.pop(); break; }
      let best = -1, bestScore = -Infinity;
      for (let j = 0; j < boundary.length; j++) {
        if (used.has(j)) continue;
        const d = distance(e.b, boundary[j].a);
        if (d > 0.015) continue;
        const ax = e.b[0] - e.a[0], az = e.b[1] - e.a[1];
        const bx = boundary[j].b[0] - boundary[j].a[0], bz = boundary[j].b[1] - boundary[j].a[1];
        const angle = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
        const score = angle - d * 10;
        if (score > bestScore) { bestScore = score; best = j; }
      }
      if (best < 0) break;
      cur = best;
    }
    if (loop.length >= 3) {
      if (!closed) console.warn("clean roof: open perimeter", loop.length);
      perimeter.push(simplify(loop, 0.008));
    }
  }

  for (const raw of perimeter) {
    const outer = ccw(raw);
    const inner = offset(outer, -0.52);
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const A = outer[i], B = outer[j], IA = inner[i], IB = inner[j];
      // The rotunda drum forms its own circular parapet.
      const cuts = [cutter(circle(8.86))];
      const cap: V[] = [flat(A, TOP), flat(B, TOP), flat(IB, TOP), flat(IA, TOP)];
      for (const piece of cutAll(cap, cuts)) emit(top, piece);
      const innerWall: V[] = [flat(IA, DECK), flat(IB, DECK), flat(IB, TOP), flat(IA, TOP)];
      for (const piece of cutAll(innerWall, cuts)) emit(side, piece);
      const outerWall: V[] = [flat(A, 4.8), flat(B, 4.8), flat(B, TOP), flat(A, TOP)];
      for (const piece of cutAll(outerWall, cuts)) emit(side, piece);
    }
  }

  // A single straight divider between the Central Lobby and the curved hall,
  // ending where the lobby opens onto the Archive portal roof.
  {
    const u0 = lobby[0][0] + 0.52;
    // Find where the hall's left edge meets the back of the lobby.
    let u1 = portal[0][0];
    const hits: number[] = [];
    const vMid = -0.20;
    for (let i = 0; i < main.length; i++) {
      const a = main[i], b = main[(i + 1) % main.length];
      if ((a[1] > vMid) !== (b[1] > vMid)) {
        hits.push(a[0] + (vMid - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
    }
    hits.sort((a, b) => a - b);
    const rightHits = hits.filter(u => u > 0);
    if (rightHits.length) u1 = Math.min(rightHits[0], portal[0][0] + 0.52);
    const v0 = -0.26, v1 = 0.26;
    const A: P = [u0, v0], B: P = [u1, v0], C: P = [u1, v1], D: P = [u0, v1];
    emit(top, [flat(A, TOP), flat(B, TOP), flat(C, TOP), flat(D, TOP)]);
    for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]]) {
      emit(side, [flat(p, DECK), flat(q, DECK), flat(q, TOP), flat(p, TOP)]);
    }
  }

  // Close the exposed underside edge of the small junction infill.
  {
    const A: P = [8.4, -8.0934], B: P = [9.65, -7.6767];
    const cuts = [cutter(archive)];
    // Keep only the portion outside the existing hall and Archive.
    const pieces = cutAll([flat(A, 3.7), flat(B, 3.7), flat(B, 4.8), flat(A, 4.8)], cuts);
    for (const piece of pieces) emit(side, piece);
  }

  // Remove the superseded upper roof surfaces, preserving lower fascia, soffits
  // and every interior ceiling.
  const remove: THREE.Object3D[] = [];
  const filterMesh = (m: THREE.Mesh, mode: "above" | "upper") => {
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    const pos = src.getAttribute("position");
    const names = Object.keys(src.attributes);
    const out: Record<string, number[]> = {};
    for (const n of names) out[n] = [];
    type AV = { p: V; attrs: number[][] };
    const get = (i: number): AV => {
      const w = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      return {
        p: toLocal(w.x, w.y, w.z),
        attrs: names.map(n => {
          const at = src.getAttribute(n);
          return Array.from({ length: at.itemSize }, (_, k) => at.getComponent(i, k));
        }),
      };
    };
    const push = (v: AV) => names.forEach((n, k) => out[n].push(...v.attrs[k]));
    const limit = mode === "above" ? 4.645 : 4.8;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const tri = [get(i), get(i + 1), get(i + 2)];
      if (tri.every(v => v.p[1] >= limit - 1e-5)) continue;
      if (tri.every(v => v.p[1] <= limit + 1e-5)) {
        tri.forEach(push);
        continue;
      }
      // Clip triangles crossing the removal height.
      const kept: AV[] = [];
      for (let k = 0; k < 3; k++) {
        const p = tri[k], q = tri[(k + 1) % 3];
        const pi = p.p[1] <= limit, qi = q.p[1] <= limit;
        if (pi) kept.push(p);
        if (pi !== qi) {
          const t = (limit - p.p[1]) / (q.p[1] - p.p[1]);
          kept.push({
            p: p.p.map((x, n) => x + (q.p[n] - x) * t) as V,
            attrs: p.attrs.map((arr, n) => arr.map((x, c) => x + (q.attrs[n][c] - x) * t)),
          });
        }
      }
      for (let k = 1; k + 1 < kept.length; k++) {
        push(kept[0]); push(kept[k]); push(kept[k + 1]);
      }
    }
    const g = new THREE.BufferGeometry();
    for (const n of names) g.setAttribute(n, new THREE.Float32BufferAttribute(out[n], src.getAttribute(n).itemSize));
    g.computeBoundingBox(); g.computeBoundingSphere();
    m.geometry = g;
  };

  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.name === "hof-roof-slate" || m.name === "option3-bronze-coping-top") {
      remove.push(m);
    } else if (m.name === "hof-roof-assembly") {
      filterMesh(m, "above");
    } else if (m.name === "option3-bronze-fascia") {
      filterMesh(m, "upper");
    } else if (/^(archive-parapet|archive-coping|archive-portal-parapet|archive-portal-coping|archive-roof-deck|archive-roof-deck-portal-seam|archive-portal-roof-deck)$/.test(m.name)) {
      remove.push(m);
    } else if (!m.name && m.parent === arch && !Array.isArray(m.material)) {
      const mat = m.material as THREE.MeshBasicMaterial;
      const hex = mat.color?.getHex();
      if (hex === 0xe2d6bf || hex === SLATE) {
        const bb = new THREE.Box3().setFromObject(m);
        if (bb.min.y > 4.65 && bb.max.y > 4.7 && bb.max.y < 5.12) remove.push(m);
      }
    }
  });
  for (const o of remove) o.removeFromParent();

  const group = new THREE.Group();
  group.name = "clean-exterior-roof";
  const add = (arr: number[], color: number, name: string) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.name = name;
    m.raycast = () => {};
    group.add(m);
  };
  add(deck, SLATE, "clean-roof-deck");
  add(top, BRONZE_TOP, "clean-roof-coping");
  add(side, BRONZE, "clean-roof-parapet");
  scene.add(group);

  // Rotunda: retain the shallow conical cap and its silhouette, but replace
  // the streaked texture with the same uniform slate used on the other roofs.
  const drumGroup = scene.getObjectByName("hof-rotunda-drum");
  if (drumGroup) {
    const slate = new THREE.MeshBasicMaterial({ color: SLATE, side: THREE.DoubleSide });
    drumGroup.children.forEach(c => {
      const m = c as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (m.geometry.type === "CylinderGeometry" && mat.map) {
        m.material = slate;
        m.name = "clean-rotunda-cap";
      } else if (m.geometry.type === "CircleGeometry" && (m.geometry as THREE.CircleGeometry).parameters.radius < 1) {
        m.material = slate;
        m.name = "clean-rotunda-centre";
      }
    });
  }
}
