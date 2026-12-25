import * as THREE from "three";

/**
 * Exterior roofline "Option 3: Lower dark-bronze fascia with recessed walnut strip" (Billy t896u).
 *
 *  - The tall blank sandstone parapet / coping above the roof frieze is lowered to a slim
 *    dark-bronze / charcoal coping (top O3_TOP) that still clears the roof decks and the
 *    raised Central Lobby (4.62 m) and Archive (4.64 m) ceilings.
 *  - The sandstone band between the clerestory ribbon (front) / wall top (elsewhere) and the
 *    new coping becomes a dark-bronze fascia, with a slim smoked-walnut strip along its foot.
 *  - Exterior perimeter loops are trimmed of overlapping box edges, chained into continuous
 *    polylines, and extruded with true mitered corner joins (with bevel fallback on acute
 *    corners) plus a full soffit return to the exterior wall face so corners and receding
 *    eaves never open into beige slits or floating gaps (Billy t906u).
 *  - The upper rotunda drum (hof-rotunda-drum) receives a matching Option 3 dark-bronze
 *    cornice/coping cap and recessed smoked-walnut collar.
 *  - The front "GOALKEEPER HALL OF FAME" sandstone tablet is raised so it stands proud above
 *    the new roofline, and gets a thin dark-bronze cap.
 * Runs at the end of applyExteriorOption2, after every roof piece is in the scene.
 */

export const O3_TOP = 4.9; // new coping top (was 5.02..5.08 lobby/archive, 5.00..5.05 main roof)
const O3_SLATE_TOP = 4.84; // roof decks / slate kept below the coping top
const PARAPET_FOOT = 4.655; // parapet walls start at the eave top (4.64 / 4.66)
const FASCIA_TOP = 4.8; // dark-bronze fascia face up to here; coping lip above
const WALNUT_H = 0.12;
const FRONT_WALNUT_BOT = 3.465; // clerestory head 3.46
const SIDE_WALNUT_BOT = 3.7; // wall top 3.68

const BRONZE = 0x3b332c; // clerestory mullions / entrance frames
const BRONZE_TOP = 0x46403a;
const WALNUT = 0x5a3c24; // smoked walnut, ties to the canopy
const WALNUT_DARK = 0x4d301a;

const BRONZE_OUT = 0.15; // proud of the frieze band (lobby frieze projects to v 6.08)
const WALNUT_OUT = 0.125; // proud of the frieze, recessed 25 mm behind the bronze fascia
const COPING_OUT = 0.18;
const SOFFIT_IN = -0.34; // returns underside soffit cleanly back to the exterior wall face
const MITER_LIMIT = 2.6; // bevel corners sharper than ~45 deg

type P2 = [number, number];
type P3 = [number, number, number];
type Tri2 = { p: [P2, P2, P2]; minX: number; maxX: number; minZ: number; maxZ: number };

function makeTri2(a: P2, b: P2, c: P2): Tri2 {
  return {
    p: [a, b, c],
    minX: Math.min(a[0], b[0], c[0]) - 1e-6,
    maxX: Math.max(a[0], b[0], c[0]) + 1e-6,
    minZ: Math.min(a[1], b[1], c[1]) - 1e-6,
    maxZ: Math.max(a[1], b[1], c[1]) + 1e-6,
  };
}

function inTriList(tris: Tri2[], x: number, z: number): boolean {
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
    const [ax, az] = t.p[0];
    const [bx, bz] = t.p[1];
    const [cx, cz] = t.p[2];
    const d1 = (x - bx) * (az - bz) - (ax - bx) * (z - bz);
    const d2 = (x - cx) * (bz - cz) - (bx - cx) * (z - cz);
    const d3 = (x - ax) * (cz - az) - (cx - ax) * (z - az);
    const neg = d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9;
    const posv = d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9;
    if (!(neg && posv)) return true;
  }
  return false;
}

function segIntersectT(a0: P2, a1: P2, b0: P2, b1: P2): number | null {
  const rx = a1[0] - a0[0], rz = a1[1] - a0[1];
  const sx = b1[0] - b0[0], sz = b1[1] - b0[1];
  const denom = rx * sz - rz * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = b0[0] - a0[0], qpz = b0[1] - a0[1];
  const t = (qpx * sz - qpz * sx) / denom;
  const u = (qpx * rz - qpz * rx) / denom;
  if (t > 1e-4 && t < 1 - 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) return t;
  return null;
}

function pathOf(o: THREE.Object3D): string {
  const parts: string[] = [];
  let p: THREE.Object3D | null = o;
  while (p) {
    if (p.name) parts.push(p.name);
    p = p.parent;
  }
  return parts.join("/");
}

function isRoofMesh(m: THREE.Mesh): boolean {
  const p = pathOf(m);
  if (/hof-rotunda-drum|burst|ball/i.test(p)) return false;
  if (/hof-roof-assembly|hof-roof-slate|archive-roof|archive-parapet|archive-coping|archive-portal-(parapet|coping|roof)/.test(p)) return true;
  if (m.name) return false;
  if (!/^american-goalkeeping-archive$/.test(p)) return false;
  const wb = new THREE.Box3().setFromObject(m);
  const mat = m.material as THREE.MeshBasicMaterial;
  const hex = mat.color?.getHex();
  if (hex !== 0xe2d6bf && hex !== 0x8d8578) return false;
  return wb.max.y > 4.3 && wb.max.y < 5.12 && wb.min.y > 3.6;
}

export function applyOption3Roofline(scene: THREE.Scene): void {
  scene.updateMatrixWorld(true);
  // Remove legacy Map Cove parapet/coping roof (y = 3.68..4.27): hof-roof-assembly + option3-roofline
  // cover the Map Cove completely, and the old overhang protruded +49 mm past the bronze fascia.
  scene.getObjectByName("exterior-roof-cove")?.removeFromParent();
  // Lift Archive/Lobby/Portal cream frieze bottoms (y = 3.67) flush to SIDE_WALNUT_BOT (3.70)
  // so no 30 mm cream lip shows underneath the walnut soffit band.
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !/^(lobby-roof-frieze-ring|archive-portal-roof-frieze|archive-roof-frieze)$/.test(m.name)) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    if (g !== m.geometry) m.geometry = g;
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const mw = m.matrixWorld;
    const inv = mw.clone().invert();
    const v = new THREE.Vector3();
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mw);
      if (v.y > 3.6 && v.y < SIDE_WALNUT_BOT + 0.005) {
        v.y = SIDE_WALNUT_BOT + 0.005;
        v.applyMatrix4(inv);
        pos.setXYZ(i, v.x, v.y, v.z);
        changed = true;
      }
    }
    if (changed) {
      pos.needsUpdate = true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
  });
  const roofs: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && isRoofMesh(m)) roofs.push(m);
  });

  // ---- 1. Lower parapet / coping / decks ----
  for (const m of roofs) {
    const slate = /slate/.test(m.name) || ((m.material as THREE.MeshBasicMaterial).color?.getHex() === 0x8d8578);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    if (g !== m.geometry) m.geometry = g;
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const mw = m.matrixWorld;
    const inv = mw.clone().invert();
    const v = new THREE.Vector3();
    const mapY = (wy: number): number => {
      if (slate) return wy > O3_SLATE_TOP ? O3_SLATE_TOP : wy;
      if (wy <= PARAPET_FOOT + 0.001) return wy;
      return PARAPET_FOOT + ((wy - PARAPET_FOOT) * (O3_TOP - PARAPET_FOOT)) / (5.08 - PARAPET_FOOT);
    };
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mw);
      const ny = mapY(v.y);
      if (ny !== v.y) {
        v.y = ny;
        v.applyMatrix4(inv);
        pos.setXYZ(i, v.x, v.y, v.z);
        changed = true;
      }
    }
    if (changed) {
      pos.needsUpdate = true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
  }

  // ---- 2. Outline = upward-facing top faces of the (lowered) roof parapet / coping ----
  const key = (x: number, z: number) => `${Math.round(x * 500)},${Math.round(z * 500)}`;
  const edgeCount = new Map<string, { n: number; a: P2; b: P2 }>();
  const topTris: Tri2[] = [];
  const deckTris: Tri2[] = [];
  const wingDeckTris: Tri2[] = [];
  const topCoverPos: number[] = [];

  for (const m of roofs) {
    const isSlateOrDeck = /slate|deck/.test(m.name) || ((m.material as THREE.MeshBasicMaterial).color?.getHex() === 0x8d8578);
    const g = m.geometry;
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const P: THREE.Vector3[] = [];
      for (let k = 0; k < 3; k++) P.push(new THREE.Vector3().fromBufferAttribute(pos, i + k).applyMatrix4(m.matrixWorld));
      const n = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0]));
      const len = n.length();
      if (len < 1e-9) continue;
      n.divideScalar(len);
      if (isSlateOrDeck) {
        if (Math.abs(n.y) > 0.5) {
          const t2 = makeTri2([P[0].x, P[0].z], [P[1].x, P[1].z], [P[2].x, P[2].z]);
          deckTris.push(t2);
          if (!/hof-roof-slate/.test(m.name)) wingDeckTris.push(t2);
        }
        continue;
      }
      const ys = P.map((p) => p.y);
      if (Math.max(...ys) - Math.min(...ys) > 0.01) continue;
      if (Math.abs(n.y) < 0.9) continue;
      if (Math.min(...ys) < O3_TOP - 0.03 || Math.min(...ys) > O3_TOP + 0.01) continue;
      topTris.push(makeTri2([P[0].x, P[0].z], [P[1].x, P[1].z], [P[2].x, P[2].z]));
      // Bronze-top cover over the full coping top surface (+2 mm to prevent z-fighting with lowered sandstone coping)
      topCoverPos.push(P[0].x, O3_TOP + 0.002, P[0].z, P[1].x, O3_TOP + 0.002, P[1].z, P[2].x, O3_TOP + 0.002, P[2].z);
      for (let k = 0; k < 3; k++) {
        const a = P[k], b = P[(k + 1) % 3];
        const ka = key(a.x, a.z), kb = key(b.x, b.z);
        if (ka === kb) continue;
        const ek = ka < kb ? ka + "|" + kb : kb + "|" + ka;
        const e = edgeCount.get(ek);
        if (e) e.n++;
        else edgeCount.set(ek, { n: 1, a: [a.x, a.z], b: [b.x, b.z] });
      }
    }
  }

  type RawEdge = { a: P2; b: P2; minX: number; maxX: number; minZ: number; maxZ: number };
  const rawEdges: RawEdge[] = [];
  for (const e of edgeCount.values()) {
    if (e.n !== 1) continue;
    rawEdges.push({
      a: e.a,
      b: e.b,
      minX: Math.min(e.a[0], e.b[0]) - 0.01,
      maxX: Math.max(e.a[0], e.b[0]) + 0.01,
      minZ: Math.min(e.a[1], e.b[1]) - 0.01,
      maxZ: Math.max(e.a[1], e.b[1]) + 0.01,
    });
  }

  // Split overlapping coping box edges at their exact 2D intersections so Archive/Lobby
  // corner crosses trim cleanly to the true outer corner vertex.
  type DirSeg = { a: P2; b: P2; ox: number; oz: number; front: boolean };
  const arch = scene.getObjectByName("american-goalkeeping-archive");
  const invA = (() => {
    if (!arch) return null;
    arch.updateWorldMatrix(true, false);
    return arch.matrixWorld.clone().invert();
  })();
  const isFront = (x: number, z: number) => {
    if (!invA) return false;
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(invA);
    const u = -p.x, vv = p.z;
    return vv > 5.6 && vv < 6.6 && u > -3.6 && u < 14.8;
  };

  const extSegs: DirSeg[] = [];
  for (let i = 0; i < rawEdges.length; i++) {
    const ei = rawEdges[i];
    const ts: number[] = [0, 1];
    // Only need intersection splits against overlapping segments (bboxes overlap)
    for (let j = 0; j < rawEdges.length; j++) {
      if (i === j) continue;
      const ej = rawEdges[j];
      if (ei.maxX < ej.minX || ei.minX > ej.maxX || ei.maxZ < ej.minZ || ei.minZ > ej.maxZ) continue;
      const t = segIntersectT(ei.a, ei.b, ej.a, ej.b);
      if (t !== null) ts.push(t);
    }
    ts.sort((u, v) => u - v);
    const dxFull = ei.b[0] - ei.a[0], dzFull = ei.b[1] - ei.a[1];
    for (let k = 0; k + 1 < ts.length; k++) {
      const t0 = ts[k], t1 = ts[k + 1];
      if (t1 - t0 < 1e-4) continue;
      let a: P2 = [ei.a[0] + dxFull * t0, ei.a[1] + dzFull * t0];
      let b: P2 = [ei.a[0] + dxFull * t1, ei.a[1] + dzFull * t1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const L = Math.hypot(dx, dz);
      if (L < 0.008) continue;
      let ox = dz / L, oz = -dx / L;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const inPlus = inTriList(topTris, mx + ox * 0.04, mz + oz * 0.04);
      const inMinus = inTriList(topTris, mx - ox * 0.04, mz - oz * 0.04);
      if (inPlus && !inMinus) {
        [a, b] = [b, a];
        ox = -ox;
        oz = -oz;
      } else if (inPlus && inMinus) {
        continue; // interior overlap edge
      } else if (!inPlus && !inMinus) {
        continue; // thin sliver
      }
      // Exclude inner parapet edges facing any roof slate/deck or lying inside an adjacent wing's roof deck
      if (
        inTriList(deckTris, mx + ox * 0.16, mz + oz * 0.16) ||
        inTriList(wingDeckTris, mx, mz) ||
        inTriList(wingDeckTris, mx + ox * 0.65, mz + oz * 0.65) ||
        inTriList(wingDeckTris, mx - ox * 0.25, mz - oz * 0.25)
      ) continue;
      // Exclude edges along the interior Lobby/Main-Hall junction (v ~ 0) whose outward side enters
      // the Central Lobby, or whose inward soffit enters the Lobby across the interior Main Hall / Portal
      // span (-3.0 < u < 13.2). Keep the exterior Lobby back wall (u >= 13.2, v <= 0.02) intact!
      if (invA) {
        const lpOut = new THREE.Vector3(mx + ox * 0.25, 0, mz + oz * 0.25).applyMatrix4(invA);
        const lpIn = new THREE.Vector3(mx - ox * 0.22, 0, mz - oz * 0.22).applyMatrix4(invA);
        const inLobby = (p: THREE.Vector3) => -p.x > -3.0 && -p.x < 14.0 && p.z > 0.05 && p.z < 5.5;
        const outInHallOrPortal = -lpOut.x > -3.0 && -lpOut.x < 13.2 && lpOut.z < 0.05;
        if (inLobby(lpOut) || (inLobby(lpIn) && outInHallOrPortal)) continue;
      }
      const front = isFront(mx, mz) || isFront(mx + ox * 0.3, mz + oz * 0.3);
      extSegs.push({ a, b, ox, oz, front });
    }
  }

  // Chain directed exterior segments into continuous loops / polylines
  const used = new Array<boolean>(extSegs.length).fill(false);
  const rawChains: { segs: DirSeg[]; closed: boolean }[] = [];
  const SNAP = 0.03;

  for (let i = 0; i < extSegs.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const chain: DirSeg[] = [extSegs[i]];
    // Extend forward
    while (true) {
      const tail = chain[chain.length - 1].b;
      let best = -1, bestD = SNAP;
      for (let j = 0; j < extSegs.length; j++) {
        if (used[j]) continue;
        const d = Math.hypot(extSegs[j].a[0] - tail[0], extSegs[j].a[1] - tail[1]);
        if (d < bestD) { bestD = d; best = j; }
      }
      if (best === -1) break;
      used[best] = true;
      chain.push(extSegs[best]);
    }
    // Extend backward
    while (true) {
      const head = chain[0].a;
      let best = -1, bestD = SNAP;
      for (let j = 0; j < extSegs.length; j++) {
        if (used[j]) continue;
        const d = Math.hypot(extSegs[j].b[0] - head[0], extSegs[j].b[1] - head[1]);
        if (d < bestD) { bestD = d; best = j; }
      }
      if (best === -1) break;
      used[best] = true;
      chain.unshift(extSegs[best]);
    }
    const closed =
      chain.length >= 3 &&
      Math.hypot(chain[0].a[0] - chain[chain.length - 1].b[0], chain[0].a[1] - chain[chain.length - 1].b[1]) < SNAP;
    rawChains.push({ segs: chain, closed });
  }

  // Merge collinear consecutive segments with matching front flag so straight walls are crisp
  const simplifyChain = (segs: DirSeg[], closed: boolean): DirSeg[] => {
    if (segs.length < 2) return segs;
    const out: DirSeg[] = [{ ...segs[0] }];
    for (let i = 1; i < segs.length; i++) {
      const prev = out[out.length - 1];
      const cur = segs[i];
      const dot = prev.ox * cur.ox + prev.oz * cur.oz;
      if (prev.front === cur.front && dot > 0.9995) {
        const dx = cur.b[0] - prev.a[0], dz = cur.b[1] - prev.a[1];
        const L = Math.hypot(dx, dz);
        if (L > 1e-5) {
          prev.b = cur.b;
          prev.ox = dz / L;
          prev.oz = -dx / L;
          continue;
        }
      }
      out.push({ ...cur });
    }
    if (closed && out.length > 2) {
      const first = out[0], last = out[out.length - 1];
      if (first.front === last.front && first.ox * last.ox + first.oz * last.oz > 0.9995) {
        const dx = first.b[0] - last.a[0], dz = first.b[1] - last.a[1];
        const L = Math.hypot(dx, dz);
        if (L > 1e-5) {
          first.a = last.a;
          first.ox = dz / L;
          first.oz = -dx / L;
          out.pop();
        }
      }
    }
    return out;
  };

  // ---- 3. Mitered polyline extrusion ----
  const group = new THREE.Group();
  group.name = "option3-roofline";
  const bronzeMat = new THREE.MeshBasicMaterial({ color: BRONZE, side: THREE.DoubleSide });
  const bronzeTopMat = new THREE.MeshBasicMaterial({ color: BRONZE_TOP, side: THREE.DoubleSide });
  const walnutMat = new THREE.MeshBasicMaterial({ color: WALNUT, side: THREE.DoubleSide });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: WALNUT_DARK, side: THREE.DoubleSide });
  const positions: Record<string, number[]> = {
    bronze: [],
    top: [...topCoverPos],
    walnut: [],
    walnutDark: [],
  };
  const quad = (arr: number[], a: P3, b: P3, c: P3, d: P3) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  const tri3 = (arr: number[], a: P3, b: P3, c: P3) => arr.push(...a, ...b, ...c);
  const pt3 = (p: P2, y: number): P3 => [p[0], y, p[1]];

  type Join = {
    miter: boolean;
    v: P2;
    mx: number;
    mz: number;
    n1: P2;
    n2: P2;
  };

  const computeJoin = (v: P2, n1: P2, n2: P2): Join => {
    const dot = n1[0] * n2[0] + n1[1] * n2[1];
    const denom = 1 + dot;
    if (denom > 0.08) {
      const mx = (n1[0] + n2[0]) / denom;
      const mz = (n1[1] + n2[1]) / denom;
      if (Math.hypot(mx, mz) <= MITER_LIMIT) {
        return { miter: true, v, mx, mz, n1, n2 };
      }
    }
    return { miter: false, v, mx: 0, mz: 0, n1, n2 };
  };

  const offsetAtJoin = (j: Join, o: number, isEndOfPrev: boolean): P2 => {
    if (j.miter) {
      // Clamp inward soffit miter length slightly so concave interior corners never poke into rooms
      let mx = j.mx, mz = j.mz;
      if (o < 0) {
        const ml = Math.hypot(mx, mz);
        if (ml > 1.45) {
          mx = (mx / ml) * 1.45;
          mz = (mz / ml) * 1.45;
        }
      }
      return [j.v[0] + mx * o, j.v[1] + mz * o];
    }
    const n = isEndOfPrev ? j.n1 : j.n2;
    return [j.v[0] + n[0] * o, j.v[1] + n[1] * o];
  };

  let totalEmittedSegs = 0;
  let miteredCorners = 0;
  let beveledCorners = 0;

  for (const rc of rawChains) {
    const segs = simplifyChain(rc.segs, rc.closed);
    const n = segs.length;
    if (n === 0) continue;
    const closed = rc.closed && n >= 3;

    // Precompute joins at each vertex
    const joins: (Join | null)[] = new Array(n + 1).fill(null);
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        const prev = segs[i - 1], cur = segs[i];
        const v: P2 = [(prev.b[0] + cur.a[0]) / 2, (prev.b[1] + cur.a[1]) / 2];
        joins[i] = computeJoin(v, [prev.ox, prev.oz], [cur.ox, cur.oz]);
      }
    }
    if (closed) {
      const prev = segs[n - 1], cur = segs[0];
      const v: P2 = [(prev.b[0] + cur.a[0]) / 2, (prev.b[1] + cur.a[1]) / 2];
      const j = computeJoin(v, [prev.ox, prev.oz], [cur.ox, cur.oz]);
      joins[0] = j;
      joins[n] = j;
    }

    const ptFor = (segIdx: number, end: "a" | "b", o: number): P2 => {
      const s = segs[segIdx];
      const j = end === "a" ? joins[segIdx] : joins[segIdx + 1];
      if (j) return offsetAtJoin(j, o, end === "b");
      const base = end === "a" ? s.a : s.b;
      return [base[0] + s.ox * o, base[1] + s.oz * o];
    };

    for (let i = 0; i < n; i++) {
      const s = segs[i];
      totalEmittedSegs++;
      const wBot = s.front ? FRONT_WALNUT_BOT : SIDE_WALNUT_BOT;
      const wTop = wBot + WALNUT_H;

      const A = (o: number, y: number): P3 => pt3(ptFor(i, "a", o), y);
      const B = (o: number, y: number): P3 => pt3(ptFor(i, "b", o), y);

      // Walnut strip (recessed)
      quad(positions.walnut, A(WALNUT_OUT, wBot), B(WALNUT_OUT, wBot), B(WALNUT_OUT, wTop), A(WALNUT_OUT, wTop));
      // Full underside soffit return from walnut outer face back to exterior wall face
      quad(positions.walnutDark, A(SOFFIT_IN, wBot), B(SOFFIT_IN, wBot), B(WALNUT_OUT, wBot), A(WALNUT_OUT, wBot));
      // Dark-bronze fascia
      quad(positions.bronze, A(BRONZE_OUT, wTop), B(BRONZE_OUT, wTop), B(BRONZE_OUT, FASCIA_TOP), A(BRONZE_OUT, FASCIA_TOP));
      // Bronze underside where it projects past walnut
      quad(positions.bronze, A(WALNUT_OUT, wTop), B(WALNUT_OUT, wTop), B(BRONZE_OUT, wTop), A(BRONZE_OUT, wTop));
      // Coping lip
      quad(positions.bronze, A(COPING_OUT, FASCIA_TOP), B(COPING_OUT, FASCIA_TOP), B(COPING_OUT, O3_TOP), A(COPING_OUT, O3_TOP));
      quad(positions.bronze, A(BRONZE_OUT, FASCIA_TOP), B(BRONZE_OUT, FASCIA_TOP), B(COPING_OUT, FASCIA_TOP), A(COPING_OUT, FASCIA_TOP));
      // Coping top cap from roof edge out to coping lip
      quad(positions.top, A(-0.02, O3_TOP), B(-0.02, O3_TOP), B(COPING_OUT, O3_TOP), A(COPING_OUT, O3_TOP));

      // Corner join bookkeeping + bevel / front-to-side step caps at vertex after segment i
      const nextIdx = i + 1 < n ? i + 1 : closed ? 0 : -1;
      if (nextIdx !== -1) {
        const j = joins[i + 1]!;
        const sNext = segs[nextIdx];
        const wBotNext = sNext.front ? FRONT_WALNUT_BOT : SIDE_WALNUT_BOT;
        const wTopNext = wBotNext + WALNUT_H;

        if (j.miter) {
          miteredCorners++;
        } else {
          beveledCorners++;
          // Solid bevel cap connecting prev end to next start
          const wBotMin = Math.min(wBot, wBotNext);
          const wTopMin = wBotMin + WALNUT_H;
          const pW1 = pt3(offsetAtJoin(j, WALNUT_OUT, true), wBotMin);
          const pW2 = pt3(offsetAtJoin(j, WALNUT_OUT, false), wBotMin);
          const pWT1 = pt3(offsetAtJoin(j, WALNUT_OUT, true), wTopMin);
          const pWT2 = pt3(offsetAtJoin(j, WALNUT_OUT, false), wTopMin);
          quad(positions.walnut, pW1, pW2, pWT2, pWT1);
          tri3(positions.walnutDark, pt3(j.v, wBotMin), pW1, pW2);

          const pB1 = pt3(offsetAtJoin(j, BRONZE_OUT, true), wTopMin);
          const pB2 = pt3(offsetAtJoin(j, BRONZE_OUT, false), wTopMin);
          const pBT1 = pt3(offsetAtJoin(j, BRONZE_OUT, true), FASCIA_TOP);
          const pBT2 = pt3(offsetAtJoin(j, BRONZE_OUT, false), FASCIA_TOP);
          quad(positions.bronze, pB1, pB2, pBT2, pBT1);
          tri3(positions.bronze, pt3(j.v, wTopMin), pB1, pB2);

          const pC1 = pt3(offsetAtJoin(j, COPING_OUT, true), FASCIA_TOP);
          const pC2 = pt3(offsetAtJoin(j, COPING_OUT, false), FASCIA_TOP);
          const pCT1 = pt3(offsetAtJoin(j, COPING_OUT, true), O3_TOP);
          const pCT2 = pt3(offsetAtJoin(j, COPING_OUT, false), O3_TOP);
          quad(positions.bronze, pC1, pC2, pCT2, pCT1);
          tri3(positions.bronze, pt3(j.v, FASCIA_TOP), pC1, pC2);
          tri3(positions.top, pt3(j.v, O3_TOP), pCT1, pCT2);
        }

        // Solid vertical step cap where front (3.465) meets side (3.70)
        if (Math.abs(wBot - wBotNext) > 0.01) {
          const yLo = Math.min(wBot, wBotNext);
          const yHi = Math.max(wBot, wBotNext);
          const pIn = ptFor(i, "b", SOFFIT_IN);
          const pW = ptFor(i, "b", WALNUT_OUT);
          const pB = ptFor(i, "b", BRONZE_OUT);
          quad(positions.walnutDark, pt3(pIn, yLo), pt3(pW, yLo), pt3(pW, yHi), pt3(pIn, yHi));
          quad(positions.bronze, pt3(pW, yLo + WALNUT_H), pt3(pB, yLo + WALNUT_H), pt3(pB, yHi + WALNUT_H), pt3(pW, yHi + WALNUT_H));
        }
      }
    }

    // Solid end-caps for open chains so ends are never hollow
    if (!closed) {
      const capEnd = (segIdx: number, end: "a" | "b") => {
        const s = segs[segIdx];
        const wBot = s.front ? FRONT_WALNUT_BOT : SIDE_WALNUT_BOT;
        const wTop = wBot + WALNUT_H;
        const P = (o: number, y: number): P3 => pt3(ptFor(segIdx, end, o), y);
        quad(positions.walnutDark, P(SOFFIT_IN, wBot), P(WALNUT_OUT, wBot), P(WALNUT_OUT, wTop), P(SOFFIT_IN, wTop));
        quad(positions.bronze, P(SOFFIT_IN, wTop), P(BRONZE_OUT, wTop), P(BRONZE_OUT, FASCIA_TOP), P(SOFFIT_IN, FASCIA_TOP));
        quad(positions.bronze, P(SOFFIT_IN, FASCIA_TOP), P(COPING_OUT, FASCIA_TOP), P(COPING_OUT, O3_TOP), P(SOFFIT_IN, O3_TOP));
      };
      capEnd(0, "a");
      capEnd(n - 1, "b");
    }
  }

  // Central Lobby ceiling trim (Billy t906u, screenshot 4): GKH-284's soffit return (SOFFIT_IN = -0.34)
  // runs from the exterior roof edge back through the lobby walls, and the lobby-side corner end caps /
  // fascia returns reach the same inner planes, so the smoked-walnut underside (y 3.465 / 3.70) and a few
  // bronze / walnut end faces poked ~0.1 m past the lobby wall linings into the Central Lobby, below the
  // 4.62 m ceiling. Cut every Option 3 triangle against the lobby interior volume (inside the raised wall
  // linings, below the ceiling) and drop the part inside it; everything outside that volume, i.e. the whole
  // exterior roofline, miters and soffit returns, is untouched.
  if (invA) {
    type LP = [number, number, number]; // archive-local (x, y, z); u = -x, v = z
    const planesOf: ((p: LP) => number)[][] = [
      [(p) => -p[0] + 2.996, (p) => 14.146 + p[0], (p) => p[2] - 0.114, (p) => 5.746 - p[2], (p) => 4.618 - p[1]],
      [(p) => -p[0] - 9.356, (p) => 12.944 + p[0], (p) => p[2] + 2.004, (p) => 0.114 - p[2], (p) => 4.638 - p[1]],
    ];
    const tmp = new THREE.Vector3();
    let clippedTris = 0;
    for (let volIdx = 0; volIdx < planesOf.length; volIdx++) for (const keyName of Object.keys(positions)) {
      const src = positions[keyName];
      const dst: number[] = [];
      for (let i = 0; i + 8 < src.length; i += 9) {
        const world: LP[] = [];
        const loc: LP[] = [];
        for (let k = 0; k < 3; k++) {
          world.push([src[i + 3 * k], src[i + 3 * k + 1], src[i + 3 * k + 2]]);
          tmp.set(src[i + 3 * k], src[i + 3 * k + 1], src[i + 3 * k + 2]).applyMatrix4(invA);
          loc.push([tmp.x, tmp.y, tmp.z]);
        }
        if (!planesOf[volIdx].every((f) => loc.some((p) => f(p) > 1e-6))) {
          dst.push(...src.slice(i, i + 9));
          continue;
        }
        clippedTris++;
        // Keep the pieces outside the lobby volume; carry world coords alongside local ones.
        type PP = { l: LP; w: LP };
        let rest: PP[] = loc.map((l, k) => ({ l, w: world[k] }));
        const kept: PP[][] = [];
        for (const f of planesOf[volIdx]) {
          if (rest.length < 3) break;
          const inside: PP[] = [], outside: PP[] = [];
          for (let k = 0; k < rest.length; k++) {
            const a = rest[k], b = rest[(k + 1) % rest.length];
            const fa = f(a.l), fb = f(b.l);
            (fa >= 0 ? inside : outside).push(a);
            if ((fa >= 0) !== (fb >= 0)) {
              const t = fa / (fa - fb);
              const m: PP = {
                l: [0, 1, 2].map((q) => a.l[q] + (b.l[q] - a.l[q]) * t) as LP,
                w: [0, 1, 2].map((q) => a.w[q] + (b.w[q] - a.w[q]) * t) as LP,
              };
              inside.push(m);
              outside.push(m);
            }
          }
          if (outside.length >= 3) kept.push(outside);
          rest = inside;
        }
        for (const poly of kept) for (let k = 1; k + 1 < poly.length; k++) dst.push(...poly[0].w, ...poly[k].w, ...poly[k + 1].w);
      }
      positions[keyName] = dst;
    }
    group.userData.lobbyClippedTris = clippedTris;
  }

  // GKH-304: straight exterior roofline chords (bronze fascia, walnut strip, walnut reveal,
  // soffit returns) run beside the curved 2010 rotunda and dip inside its curved interior wall
  // (r < 8.4), showing as dark charcoal / walnut slabs and bars high on the terracotta drum.
  // Cut every Option 3 triangle against the rotunda interior cylinder and drop the part inside;
  // the cut sits a few cm outside the inner wall face, hidden inside the drum wall thickness.
  {
    const drum0 = scene.getObjectByName("hof-rotunda-drum");
    let rcx = NaN, rcz = NaN;
    drum0?.children.forEach((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh || m.geometry.type !== "CylinderGeometry") return;
      const bb = new THREE.Box3().setFromObject(m);
      if (bb.min.y < 5.0 && bb.max.y > 6.5) {
        rcx = (bb.min.x + bb.max.x) / 2;
        rcz = (bb.min.z + bb.max.z) / 2;
      }
    });
    if (Number.isFinite(rcx)) {
      const RCLIP = 8.44; // inner wall face 8.40, exterior cladding outer face ~8.48
      const NSEG = 128;
      const Rp = RCLIP / Math.cos(Math.PI / NSEG); // circumscribed polygon contains the disk r < RCLIP
      type P3 = [number, number, number];
      const poly: [number, number][] = [];
      for (let i = 0; i < NSEG; i++) {
        const a = (2 * Math.PI * i) / NSEG;
        poly.push([rcx + Rp * Math.cos(a), rcz + Rp * Math.sin(a)]);
      }
      // half-planes: f(p) >= 0 means inside that edge's half-plane
      const hp = poly.map((a, i) => {
        const b = poly[(i + 1) % NSEG];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        const s = Math.sign(ex * (rcz - a[1]) - ez * (rcx - a[0])) || 1;
        return (p: P3) => s * (ex * (p[2] - a[1]) - ez * (p[0] - a[0]));
      });
      let clipped = 0;
      for (const keyName of Object.keys(positions)) {
        const src = positions[keyName];
        const dst: number[] = [];
        for (let i = 0; i + 8 < src.length; i += 9) {
          const tri: P3[] = [0, 1, 2].map((k) => [src[i + 3 * k], src[i + 3 * k + 1], src[i + 3 * k + 2]] as P3);
          const near = tri.some((p) => Math.hypot(p[0] - rcx, p[2] - rcz) < Rp + 3);
          if (!near || !hp.every((f) => tri.some((p) => f(p) > 1e-7))) {
            dst.push(...src.slice(i, i + 9));
            continue;
          }
          clipped++;
          let rest: P3[] = tri;
          const kept: P3[][] = [];
          for (const f of hp) {
            if (rest.length < 3) break;
            const inside: P3[] = [], outside: P3[] = [];
            for (let k = 0; k < rest.length; k++) {
              const a = rest[k], b = rest[(k + 1) % rest.length];
              const fa = f(a), fb = f(b);
              (fa >= 0 ? inside : outside).push(a);
              if ((fa >= 0) !== (fb >= 0)) {
                const t = fa / (fa - fb);
                const m: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
                inside.push(m);
                outside.push(m);
              }
            }
            if (outside.length >= 3) kept.push(outside);
            rest = inside;
          }
          for (const pg of kept) for (let k = 1; k + 1 < pg.length; k++) dst.push(...pg[0], ...pg[k], ...pg[k + 1]);
        }
        positions[keyName] = dst;
      }
      group.userData.rotundaClippedTris = clipped;
    }
  }

  const mk = (arr: number[], mat: THREE.Material, name: string) => {
    if (!arr.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.raycast = () => {};
    group.add(m);
  };
  mk(positions.bronze, bronzeMat, "option3-bronze-fascia");
  mk(positions.top, bronzeTopMat, "option3-bronze-coping-top");
  mk(positions.walnut, walnutMat, "option3-walnut-strip");
  mk(positions.walnutDark, walnutDarkMat, "option3-walnut-reveal");
  group.userData.outlineSegments = totalEmittedSegs;
  group.userData.chainCount = rawChains.length;
  group.userData.miteredCorners = miteredCorners;
  group.userData.beveledCorners = beveledCorners;
  group.userData.edgeTotal = edgeCount.size;
  group.userData.roofMeshes = roofs.map((m) => m.name || "unnamed");
  scene.add(group);

  // ---- 4. Far rotunda drum: matching Option 3 dark-bronze cornice/coping & walnut collar ----
  const drum = scene.getObjectByName("hof-rotunda-drum");
  if (drum) {
    let rotX = 0, rotZ = 0, drumR = 0, corniceBot = 0, capR = 0, capTop = 0;
    drum.children.forEach((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const bb = new THREE.Box3().setFromObject(m);
      const r = (bb.max.x - bb.min.x) / 2;
      const cx = (bb.min.x + bb.max.x) / 2;
      const cz = (bb.min.z + bb.max.z) / 2;
      if (m.geometry.type === "CylinderGeometry") {
        // Lower drum wall (y ~ 4.62..6.75)
        if (bb.min.y < 5.0 && bb.max.y > 6.5) {
          rotX = cx;
          rotZ = cz;
          drumR = r;
        }
        // Cornice ring (y ~ 6.75..6.97, widest cylinder)
        if (bb.min.y > 6.65 && bb.max.y < 7.05 && r > 8.9) {
          m.material = bronzeMat;
          corniceBot = bb.min.y;
        }
        // Upper stepped cap beneath slate cone (y ~ 6.97..7.32)
        if (bb.min.y > 6.9 && bb.max.y > 7.2 && bb.max.y < 7.45 && r > 7.0 && r < 8.5) {
          capR = r;
          capTop = bb.max.y;
        }
      } else if (m.geometry.type === "CircleGeometry") {
        // Cornice soffit disc (y ~ 6.75)
        if (Math.abs(bb.min.y - 6.75) < 0.08 && r > 8.9) {
          m.material = walnutDarkMat;
        }
        // Cornice top disc (y ~ 6.97)
        if (Math.abs(bb.min.y - 6.97) < 0.08 && r > 8.9) {
          m.material = bronzeTopMat;
        }
      }
    });
    if (drumR > 0 && corniceBot > 0) {
      // Recessed smoked-walnut collar tucked directly under the bronze cornice
      const walnutCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(drumR + 0.09, drumR + 0.09, WALNUT_H, 96, 1, true),
        walnutMat,
      );
      walnutCollar.name = "option3-rotunda-walnut-collar";
      walnutCollar.position.set(rotX, corniceBot - WALNUT_H / 2, rotZ);
      walnutCollar.raycast = () => {};
      drum.add(walnutCollar);

      const collarSoffit = new THREE.Mesh(
        new THREE.RingGeometry(drumR - 0.02, drumR + 0.09, 96),
        walnutDarkMat,
      );
      collarSoffit.name = "option3-rotunda-walnut-soffit";
      collarSoffit.rotation.x = -Math.PI / 2;
      collarSoffit.position.set(rotX, corniceBot - WALNUT_H, rotZ);
      collarSoffit.raycast = () => {};
      drum.add(collarSoffit);
    }
    if (capR > 0 && capTop > 0) {
      // Slim dark-bronze coping rim on the upper stepped cap beneath the slate cone
      const upperCoping = new THREE.Mesh(
        new THREE.CylinderGeometry(capR + 0.07, capR + 0.07, 0.09, 96, 1, true),
        bronzeMat,
      );
      upperCoping.name = "option3-rotunda-upper-coping";
      upperCoping.position.set(rotX, capTop - 0.035, rotZ);
      upperCoping.raycast = () => {};
      drum.add(upperCoping);

      const upperCapRing = new THREE.Mesh(
        new THREE.RingGeometry(capR - 0.05, capR + 0.07, 96),
        bronzeTopMat,
      );
      upperCapRing.name = "option3-rotunda-upper-coping-top";
      upperCapRing.rotation.x = -Math.PI / 2;
      upperCapRing.position.set(rotX, capTop + 0.01, rotZ);
      upperCapRing.raycast = () => {};
      drum.add(upperCapRing);
    }
  }

  // ---- 5. Front sign tablet: raise it proud above the new roofline, bronze cap ----
  const fascia = scene.getObjectByName("b2-raised-parapet-fascia") as THREE.Mesh | undefined;
  const coping = scene.getObjectByName("b2-raised-parapet-coping") as THREE.Mesh | undefined;
  const letters = scene.getObjectByName("b2-bronze-lettering") as THREE.Mesh | undefined;
  if (fascia && coping && letters && arch) {
    const OLD_BOT = 3.0, OLD_TOP = 4.34;
    const NEW_BOT = 3.95, NEW_TOP = 5.5;
    const s = (NEW_TOP - NEW_BOT) / (OLD_TOP - OLD_BOT);
    const mapY = (y: number) => NEW_BOT + (y - OLD_BOT) * s;
    const stretch = (m: THREE.Mesh, y0: number, y1: number, o0: number, o1: number) => {
      const p = m.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const ly = p.getY(i) + m.position.y;
        const t = (ly - o0) / (o1 - o0);
        p.setY(i, y0 + t * (y1 - y0) - m.position.y);
      }
      p.needsUpdate = true;
      m.geometry.computeBoundingBox();
      m.geometry.computeBoundingSphere();
    };
    stretch(fascia, NEW_BOT, NEW_TOP, OLD_BOT, OLD_TOP);
    coping.material = bronzeMat;
    const cp = coping.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const ly = cp.getY(i) + coping.position.y;
      const t = (ly - OLD_TOP) / 0.06;
      cp.setY(i, NEW_TOP + t * 0.07 - coping.position.y);
    }
    cp.needsUpdate = true;
    coping.geometry.computeBoundingBox();
    letters.position.y = mapY(letters.position.y);
    letters.scale.y *= Math.min(s, 1.12);
    letters.updateMatrixWorld(true);
  }
}
