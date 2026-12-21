import * as THREE from "three";

/**
 * Crisp true-3D 32-panel (truncated icosahedron) soccer match ball.
 *
 * Every panel is real spherical geometry derived from the icosahedron (12 black
 * pentagons centred on its 12 vertices, 20 white hexagons centred on its 20 face
 * centres), tessellated and projected onto the sphere, so there is no texture and
 * therefore no equirectangular polar pinching.
 *
 * Cross-section from a panel centre out to a seam:
 *   - the panel interior is pillowed up to the ball radius R,
 *   - toward the panel edge it curves down to R * PANEL_EDGE,
 *   - a short wall drops into the recessed seam channel at R * SEAM_FLOOR,
 *   - the channel floor runs to the shared panel boundary.
 * Neighbouring panels meet exactly on the shared boundary, so the sphere is
 * covered with no holes and no overlapping (z-fighting) surfaces.
 */

type V3 = THREE.Vector3;
type Panel = { pts: V3[]; pent: boolean };

export const SOCCER_BALL_PANELS = { pentagons: 12, hexagons: 20 } as const;

const SEAM_HALF = 0.05; // seam half-width as a fraction of the centre->corner distance
const PANEL_EDGE = 0.9915; // panel surface radius at the seam lip (fraction of R)
const SEAM_FLOOR = 0.978; // seam channel floor radius (fraction of R)
const EDGE_STEPS = 4; // subdivisions along each panel edge
const RADIAL_STEPS = 4; // subdivisions from panel centre to panel edge

function icosahedron(): { verts: V3[]; faces: [number, number, number][] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: [number, number, number][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const verts = raw.map((p) => new THREE.Vector3(...p).normalize());
  let minD = Infinity;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) minD = Math.min(minD, verts[i].distanceTo(verts[j]));
  const adj = (i: number, j: number) => Math.abs(verts[i].distanceTo(verts[j]) - minD) < 1e-4;
  const faces: [number, number, number][] = [];
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 12; k++) if (adj(i, j) && adj(j, k) && adj(i, k)) faces.push([i, j, k]);
  return { verts, faces };
}

function neighbors(v: number, faces: [number, number, number][]): number[] {
  const s = new Set<number>();
  for (const f of faces) if (f.includes(v)) for (const u of f) if (u !== v) s.add(u);
  return [...s];
}

function orderAround(pts: V3[], n: V3): V3[] {
  const u = new THREE.Vector3().copy(pts[0]).addScaledVector(n, -pts[0].dot(n)).normalize();
  const w = new THREE.Vector3().crossVectors(n, u);
  return pts
    .map((p) => ({ p, a: Math.atan2(p.dot(w), p.dot(u)) }))
    .sort((a, b) => a.a - b.a)
    .map((o) => o.p);
}

/** 12 pentagons + 20 hexagons of the truncated icosahedron, corners on the unit sphere. */
export function soccerBallPanels(): Panel[] {
  const { verts, faces } = icosahedron();
  const cut = new Map<string, V3>();
  const key = (a: number, b: number) => a + ":" + b;
  for (let i = 0; i < 12; i++)
    for (const j of neighbors(i, faces)) cut.set(key(i, j), new THREE.Vector3().copy(verts[i]).lerp(verts[j], 1 / 3).normalize());

  const panels: Panel[] = [];
  for (let i = 0; i < 12; i++) {
    const pts = neighbors(i, faces).map((j) => cut.get(key(i, j))!.clone());
    panels.push({ pts: orderAround(pts, verts[i]), pent: true });
  }
  for (const [a, b, c] of faces) {
    const n = new THREE.Vector3().add(verts[a]).add(verts[b]).add(verts[c]).normalize();
    const triIdx = [a, b, c];
    const e1 = new THREE.Vector3().subVectors(verts[b], verts[a]);
    const e2 = new THREE.Vector3().subVectors(verts[c], verts[a]);
    if (new THREE.Vector3().crossVectors(e1, e2).dot(n) < 0) triIdx.reverse();
    const pts: V3[] = [];
    for (let k = 0; k < 3; k++) {
      const p = triIdx[k];
      const q = triIdx[(k + 1) % 3];
      pts.push(cut.get(key(p, q))!.clone(), cut.get(key(q, p))!.clone());
    }
    panels.push({ pts, pent: false });
  }
  return panels;
}

type Bucket = { pos: number[]; nrm: number[] };

function pushTri(b: Bucket, a: V3, c: V3, d: V3, outward: V3, na?: V3, nc?: V3, nd?: V3) {
  let p1 = c;
  let p2 = d;
  let n1 = nc;
  let n2 = nd;
  const fn = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(c, a), new THREE.Vector3().subVectors(d, a));
  if (fn.lengthSq() < 1e-24) return;
  if (fn.dot(outward) < 0) {
    p1 = d;
    p2 = c;
    n1 = nd;
    n2 = nc;
  }
  const face = fn.clone().normalize();
  if (face.dot(outward) < 0) face.negate();
  const vs = [a, p1, p2];
  const ns = [na, n1, n2];
  for (let i = 0; i < 3; i++) {
    b.pos.push(vs[i].x, vs[i].y, vs[i].z);
    const n = ns[i] ?? face;
    b.nrm.push(n.x, n.y, n.z);
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function buildGeometry(radius: number): THREE.BufferGeometry {
  const panels = soccerBallPanels();
  const hex: Bucket = { pos: [], nrm: [] };
  const pent: Bucket = { pos: [], nrm: [] };
  const seam: Bucket = { pos: [], nrm: [] };
  const R = radius;
  const N = EDGE_STEPS;
  const K = RADIAL_STEPS;

  for (const p of panels) {
    const S = p.pts.length;
    const c = new THREE.Vector3();
    p.pts.forEach((q) => c.add(q));
    c.normalize();
    const B: V3[] = [];
    for (let e = 0; e < S; e++) {
      const a = p.pts[e];
      const b = p.pts[(e + 1) % S];
      for (let s = 0; s < N; s++) B.push(new THREE.Vector3().copy(a).lerp(b, s / N).normalize());
    }
    const M = B.length;
    const inner = B.map((q) => new THREE.Vector3().copy(q).lerp(c, SEAM_HALF).normalize());

    // Panel pillow profile as a function of the "panel parameter" u: u = 0 at the
    // centre, u = 1 on the seam lip. u is the fraction along the straight chord
    // from the centre toward the lip point in that direction.
    const lipAt = (dir: V3): number => {
      // distance (in tangent-plane units) from c to the lip polygon along dir
      const tang = dir.clone().addScaledVector(c, -dir.dot(c));
      const len = tang.length();
      if (len < 1e-9) return 1;
      tang.divideScalar(len);
      let best = Infinity;
      for (let i = 0; i < M; i++) {
        const a = inner[i];
        const b = inner[(i + 1) % M];
        const nrmE = new THREE.Vector3().crossVectors(a, b);
        const denom = nrmE.dot(tang);
        if (Math.abs(denom) < 1e-12) continue;
        const lam = -nrmE.dot(c) / denom;
        if (lam <= 0) continue;
        const hit = c.clone().addScaledVector(tang, lam).normalize();
        if (new THREE.Vector3().crossVectors(a, hit).dot(nrmE) < -1e-9) continue;
        if (new THREE.Vector3().crossVectors(hit, b).dot(nrmE) < -1e-9) continue;
        best = Math.min(best, lam);
      }
      return best;
    };
    const param = (dir: V3) => {
      const tang = dir.clone().addScaledVector(c, -dir.dot(c));
      const l = lipAt(dir);
      return l === Infinity || l <= 0 ? 0 : Math.min(1, tang.length() / l);
    };
    const surf = (dir: V3, u: number) => dir.clone().multiplyScalar(R * (1 - (1 - PANEL_EDGE) * smooth(u)));

    const rings: V3[][] = [[surf(c, 0)]];
    for (let k = 1; k <= K; k++) {
      const t = k / K;
      rings.push(inner.map((q) => {
        const dir = new THREE.Vector3().copy(c).lerp(q, t).normalize();
        return surf(dir, param(dir));
      }));
    }

    const normalCache = new Map<V3, V3>();
    const normalAt = (pt: V3) => {
      const hit = normalCache.get(pt);
      if (hit) return hit;
      const dir = pt.clone().normalize();
      const tx = new THREE.Vector3(1, 0, 0);
      if (Math.abs(dir.x) > 0.9) tx.set(0, 1, 0);
      tx.addScaledVector(dir, -tx.dot(dir)).normalize();
      const ty = new THREE.Vector3().crossVectors(dir, tx);
      const h = 2e-3;
      const sample = (off: V3) => {
        const d2 = dir.clone().addScaledVector(off, h).normalize();
        return surf(d2, param(d2));
      };
      const dx = sample(tx).sub(sample(tx.clone().negate()));
      const dy = sample(ty).sub(sample(ty.clone().negate()));
      const n = new THREE.Vector3().crossVectors(dx, dy).normalize();
      if (n.dot(dir) < 0) n.negate();
      normalCache.set(pt, n);
      return n;
    };

    const target = p.pent ? pent : hex;
    for (let i = 0; i < M; i++) {
      const j = (i + 1) % M;
      pushTri(target, rings[0][0], rings[1][i], rings[1][j], c, normalAt(rings[0][0]), normalAt(rings[1][i]), normalAt(rings[1][j]));
    }
    for (let k = 1; k < K; k++) {
      for (let i = 0; i < M; i++) {
        const j = (i + 1) % M;
        const a = rings[k][i];
        const b = rings[k][j];
        const cc = rings[k + 1][j];
        const d = rings[k + 1][i];
        pushTri(target, a, b, cc, c, normalAt(a), normalAt(b), normalAt(cc));
        pushTri(target, a, cc, d, c, normalAt(a), normalAt(cc), normalAt(d));
      }
    }
    const lipLow = inner.map((q) => q.clone().multiplyScalar(R * SEAM_FLOOR));
    const floorOuter = B.map((q) => q.clone().multiplyScalar(R * SEAM_FLOOR));
    for (let i = 0; i < M; i++) {
      const j = (i + 1) % M;
      const mid = inner[i].clone().add(inner[j]).normalize();
      const wallOut = mid.clone().sub(c).normalize(); // faces away from the panel centre, into the seam
      pushTri(seam, rings[K][i], rings[K][j], lipLow[j], wallOut);
      pushTri(seam, rings[K][i], lipLow[j], lipLow[i], wallOut);
      pushTri(seam, lipLow[i], lipLow[j], floorOuter[j], c);
      pushTri(seam, lipLow[i], floorOuter[j], floorOuter[i], c);
    }
  }

  const pos = [...hex.pos, ...pent.pos, ...seam.pos];
  const nrm = [...hex.nrm, ...pent.nrm, ...seam.nrm];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.addGroup(0, hex.pos.length / 3, 0);
  g.addGroup(hex.pos.length / 3, pent.pos.length / 3, 1);
  g.addGroup((hex.pos.length + pent.pos.length) / 3, seam.pos.length / 3, 2);
  g.computeBoundingSphere();
  g.userData.soccerBall = {
    radius,
    triangles: pos.length / 9,
    hexTriangles: hex.pos.length / 9,
    pentTriangles: pent.pos.length / 9,
    seamTriangles: seam.pos.length / 9,
  };
  return g;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
let matCache: THREE.Material[] | null = null;

/** Shared materials: [white hexagons, black pentagons, seam channels]. */
export function soccerBallMaterials(): THREE.Material[] {
  if (matCache) return matCache;
  const hex = new THREE.MeshPhysicalMaterial({
    color: 0xf4f2ec,
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.18,
    clearcoatRoughness: 0.45,
    sheen: 0.25,
    sheenRoughness: 0.6,
  });
  const pent = new THREE.MeshPhysicalMaterial({ color: 0x181a1e, roughness: 0.42, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x242424, roughness: 0.7, metalness: 0 });
  matCache = [hex, pent, seam];
  return matCache;
}

/** Shared 32-panel ball geometry whose outermost (panel-centre) radius is exactly `radius`. */
export function soccerBallGeometry(radius: number): THREE.BufferGeometry {
  const k = radius.toFixed(6);
  let g = geoCache.get(k);
  if (!g) {
    g = buildGeometry(radius);
    geoCache.set(k, g);
  }
  return g;
}

/**
 * A crisp 32-panel match ball. The mesh origin is the ball centre; its outer
 * radius is `radius`, so placing it at y = radius rests it on the turf.
 */
export function createSoccerBall(radius: number, name = "soccerBall"): THREE.Mesh {
  const mesh = new THREE.Mesh(soccerBallGeometry(radius), soccerBallMaterials());
  mesh.name = name;
  return mesh;
}
