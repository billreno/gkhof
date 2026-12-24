import * as THREE from "three";

/**
 * Exterior roofline "Option 3: Lower dark-bronze fascia with recessed walnut strip" (Billy t896u).
 *
 *  - The tall blank sandstone parapet / coping above the roof frieze is lowered to a slim
 *    dark-bronze / charcoal coping (top O3_TOP) that still clears the roof decks and the
 *    planned raised Central Lobby (4.62 m) and Archive (4.66 m) ceilings.
 *  - The sandstone band between the clerestory ribbon (front) / wall top (elsewhere) and the
 *    new coping becomes a dark-bronze fascia, with a slim smoked-walnut strip along its foot.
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

type P3 = [number, number, number];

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
    // world y -> local y for axis-aligned meshes (all roof modules are unrotated in y)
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

  // ---- 2. Outline = upward-facing top faces of the (lowered) roof parapet / coping.
  // Boundary edges of those faces form closed loops around the roof, including courtyard holes.
  type Seg = { a: [number, number]; b: [number, number] };
  const key = (x: number, z: number) => `${Math.round(x * 500)},${Math.round(z * 500)}`;
  const edgeCount = new Map<string, { n: number; a: [number, number]; b: [number, number] }>();
  const topTris: [number, number][][] = [];
  for (const m of roofs) {
    if (/slate/.test(m.name)) continue;
    const g = m.geometry;
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const P: THREE.Vector3[] = [];
      for (let k = 0; k < 3; k++) P.push(new THREE.Vector3().fromBufferAttribute(pos, i + k).applyMatrix4(m.matrixWorld));
      const n = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0]));
      const len = n.length();
      if (len < 1e-9) continue;
      n.divideScalar(len);
      const ys = P.map((p) => p.y);
      if (Math.max(...ys) - Math.min(...ys) > 0.01) continue;
      if (Math.abs(n.y) < 0.9) continue;
      if (Math.min(...ys) < O3_TOP - 0.03 || Math.min(...ys) > O3_TOP + 0.01) continue; // only the new top surface
      topTris.push(P.map((p) => [p.x, p.z] as [number, number]));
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
  const segs: Seg[] = [];
  for (const e of edgeCount.values()) if (e.n === 1) segs.push({ a: e.a, b: e.b });

  // Point-in-top-surface test (xz) to decide which side of each boundary edge is outside.
  const inTop = (x: number, z: number) => {
    for (const t of topTris) {
      const [ax, az] = t[0], [bx, bz] = t[1], [cx, cz] = t[2];
      const d1 = (x - bx) * (az - bz) - (ax - bx) * (z - bz);
      const d2 = (x - cx) * (bz - cz) - (bx - cx) * (z - cz);
      const d3 = (x - ax) * (cz - az) - (cx - ax) * (z - az);
      const neg = d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9;
      const posv = d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9;
      if (!(neg && posv)) return true;
    }
    return false;
  };

  const group = new THREE.Group();
  group.name = "option3-roofline";
  const bronzeMat = new THREE.MeshBasicMaterial({ color: BRONZE, side: THREE.DoubleSide });
  const bronzeTopMat = new THREE.MeshBasicMaterial({ color: BRONZE_TOP, side: THREE.DoubleSide });
  const walnutMat = new THREE.MeshBasicMaterial({ color: WALNUT, side: THREE.DoubleSide });
  const walnutDarkMat = new THREE.MeshBasicMaterial({ color: WALNUT_DARK, side: THREE.DoubleSide });
  const positions: Record<string, number[]> = { bronze: [], top: [], walnut: [], walnutDark: [] };
  const quad = (arr: number[], a: P3, b: P3, c: P3, d: P3) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);

  const arch = scene.getObjectByName("american-goalkeeping-archive");
  const frontInfo = (() => {
    if (!arch) return null;
    arch.updateWorldMatrix(true, false);
    return arch.matrixWorld.clone();
  })();
  const invA = frontInfo ? frontInfo.clone().invert() : null;
  const isFront = (x: number, z: number) => {
    if (!invA) return false;
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(invA);
    const u = -p.x, vv = p.z;
    return vv > 5.6 && vv < 6.6 && u > -3.6 && u < 14.8;
  };

  let kept = 0;
  for (const s of segs) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1];
    const L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    let ox = dz / L, oz = -dx / L;
    const mx = (s.a[0] + s.b[0]) / 2, mz = (s.a[1] + s.b[1]) / 2;
    // outward = side that is NOT inside the roof
    const inPlus = inTop(mx + ox * 0.06, mz + oz * 0.06);
    const inMinus = inTop(mx - ox * 0.06, mz - oz * 0.06);
    if (inPlus && !inMinus) { ox = -ox; oz = -oz; }
    else if (inPlus && inMinus) continue; // interior edge (soffit step), skip
    else if (!inPlus && !inMinus) {
      // thin feature; skip if both outside
      continue;
    }
    kept++;
    const front = isFront(mx, mz) || isFront(mx + ox * 0.3, mz + oz * 0.3);
    const wBot = front ? FRONT_WALNUT_BOT : SIDE_WALNUT_BOT;
    const wTop = wBot + WALNUT_H;
    const ext = 0.0;
    const A = (o: number, y: number, e: [number, number]): P3 => [e[0] + ox * o, y, e[1] + oz * o];
    const a = s.a, b = s.b;
    // walnut strip (recessed)
    quad(positions.walnut, A(WALNUT_OUT, wBot, a), A(WALNUT_OUT, wBot, b), A(WALNUT_OUT, wTop, b), A(WALNUT_OUT, wTop, a));
    // walnut underside lip + top lip (darker, gives the recess shadow line)
    quad(positions.walnutDark, A(0.002, wBot, a), A(0.002, wBot, b), A(WALNUT_OUT, wBot, b), A(WALNUT_OUT, wBot, a));
    // bronze fascia
    quad(positions.bronze, A(BRONZE_OUT, wTop, a), A(BRONZE_OUT, wTop, b), A(BRONZE_OUT, FASCIA_TOP, b), A(BRONZE_OUT, FASCIA_TOP, a));
    // bronze underside where it projects past walnut
    quad(positions.bronze, A(WALNUT_OUT, wTop, a), A(WALNUT_OUT, wTop, b), A(BRONZE_OUT, wTop, b), A(BRONZE_OUT, wTop, a));
    // coping lip: projects a little further, up to the new top
    quad(positions.bronze, A(COPING_OUT, FASCIA_TOP, a), A(COPING_OUT, FASCIA_TOP, b), A(COPING_OUT, O3_TOP, b), A(COPING_OUT, O3_TOP, a));
    quad(positions.bronze, A(BRONZE_OUT, FASCIA_TOP, a), A(BRONZE_OUT, FASCIA_TOP, b), A(COPING_OUT, FASCIA_TOP, b), A(COPING_OUT, FASCIA_TOP, a));
    // coping top cap, from the roof surface out to the coping lip
    quad(positions.top, A(-0.02, O3_TOP, a), A(-0.02, O3_TOP, b), A(COPING_OUT, O3_TOP, b), A(COPING_OUT, O3_TOP, a));
    void ext;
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
  group.userData.outlineSegments = kept;
  group.userData.edgeTotal = edgeCount.size;
  group.userData.roofMeshes = roofs.map((m) => m.name || "unnamed");
  scene.add(group);

  // ---- 3. Front sign tablet: raise it proud above the new roofline, bronze cap ----
  const fascia = scene.getObjectByName("b2-raised-parapet-fascia") as THREE.Mesh | undefined;
  const coping = scene.getObjectByName("b2-raised-parapet-coping") as THREE.Mesh | undefined;
  const letters = scene.getObjectByName("b2-bronze-lettering") as THREE.Mesh | undefined;
  if (fascia && coping && letters && arch) {
    const OLD_BOT = 3.0, OLD_TOP = 4.34;
    const NEW_BOT = 3.95, NEW_TOP = 5.5;
    const s = (NEW_TOP - NEW_BOT) / (OLD_TOP - OLD_BOT);
    const mapY = (y: number) => NEW_BOT + (y - OLD_BOT) * s;
    const shift = (m: THREE.Mesh, y0: number, y1: number) => {
      m.scale.y *= (y1 - y0) / (OLD_TOP - OLD_BOT);
      m.position.y = (y0 + y1) / 2;
      m.updateMatrixWorld(true);
    };
    void shift;
    // stretch tablet vertically about its own centre by adjusting geometry
    const stretch = (m: THREE.Mesh, y0: number, y1: number, o0: number, o1: number) => {
      const p = m.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const ly = p.getY(i) + m.position.y; // group space (mesh not rotated)
        const t = (ly - o0) / (o1 - o0);
        p.setY(i, y0 + t * (y1 - y0) - m.position.y);
      }
      p.needsUpdate = true;
      m.geometry.computeBoundingBox();
      m.geometry.computeBoundingSphere();
    };
    stretch(fascia, NEW_BOT, NEW_TOP, OLD_BOT, OLD_TOP);
    // cap: thin dark-bronze, slightly proud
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
