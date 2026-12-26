import * as THREE from "three";
/**
 * Main Archive corridor palette (approved Option C2, Billy t1008u): warm taupe walls with a subtle
 * limewash, a soft muted warm plaster ceiling with no beams, a stone-taupe floor and runner, and
 * dark walnut trim.
 * Only the MAIN Archive corridor changes: side-room faces, side-room trim, exterior faces,
 * monoliths, cases and benches are left alone. Meshes shared with the side rooms (divider trim,
 * perimeter linings, the shared floor and ceiling) are split exactly at the divider line so the
 * side-room part keeps its original material.
 */
const ARCHIVE_CORRIDOR_PALETTE = {
  wall: "#c4ae90",
  ceiling: "#e6dac6",
  floor: "#8d7c67",
  floorFlecks: ["rgba(146,134,118,0.30)", "rgba(166,152,132,0.26)", "rgba(190,176,154,0.26)", "rgba(84,74,64,0.26)", "rgba(150,134,112,0.24)"],
  runner: "#d4c7b3",
  runnerBorder: "#5a4634",
  trim: "#3a2a1e",
};

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function finish(c: HTMLCanvasElement, like?: THREE.Texture | null): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (like) {
    t.colorSpace = like.colorSpace;
    t.wrapS = like.wrapS;
    t.wrapT = like.wrapT;
    t.repeat.copy(like.repeat);
    t.offset.copy(like.offset);
    t.anisotropy = like.anisotropy;
  } else {
    t.colorSpace = THREE.SRGBColorSpace;
  }
  return t;
}

function floorTexture(p: typeof ARCHIVE_CORRIDOR_PALETTE, like: THREE.Texture | null): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = p.floor;
  g.fillRect(0, 0, S, S);
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * S, y = rnd() * S;
    const w = 1.2 + rnd() * 2.6, h = 1.0 + rnd() * 2.2;
    g.fillStyle = p.floorFlecks[Math.floor(rnd() * p.floorFlecks.length)];
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) g.fillRect(x + dx, y + dy, w, h);
  }
  const t = finish(c, like);
  if (!like) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function runnerTexture(p: typeof ARCHIVE_CORRIDOR_PALETTE, like: THREE.Texture | null): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = p.runner;
  g.fillRect(0, 0, S, S);
  let seed = 77;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() > 0.5 ? "rgba(255,246,226,0.10)" : "rgba(70,52,34,0.10)";
    g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  g.strokeStyle = "rgba(70,52,34,0.06)";
  g.lineWidth = 1;
  for (let y = 0; y < S; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  return finish(c, like);
}

const DIV_U = 43.65; // hall face of the side-room divider wall

/**
 * Clip a mesh's triangles at the side-room divider line u = DIV_U (group-local x = -u) and return the
 * hall part (u <= DIV_U) and the side-room part (u >= DIV_U). Works in group-local space, so rotated
 * meshes are handled; the returned geometries are in the mesh's own local space.
 * (Splitting by triangle centroid failed on the long south-wall trim prisms, whose face triangles run
 * the full wall length, so whole faces landed on one side.)
 */
function splitByDivider(mesh: THREE.Mesh, group: THREE.Group): { hall: THREE.BufferGeometry; room: THREE.BufferGeometry } {
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const toGroup = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(group.matrixWorld).invert(), mesh.matrixWorld);
  const fromGroup = new THREE.Matrix4().copy(toGroup).invert();
  const attrs = Object.keys(src.attributes);
  const pos = src.attributes.position as THREE.BufferAttribute;
  type V = { a: Record<string, number[]>; x: number };
  const vert = (i: number): V => {
    const a: Record<string, number[]> = {};
    for (const n of attrs) {
      const at = src.attributes[n] as THREE.BufferAttribute;
      a[n] = [];
      for (let c = 0; c < at.itemSize; c++) a[n].push(at.getComponent(i, c));
    }
    const p = new THREE.Vector3(a.position[0], a.position[1], a.position[2]).applyMatrix4(toGroup);
    a.position = [p.x, p.y, p.z];
    return { a, x: p.x };
  };
  const lerp = (p: V, q: V, t: number): V => {
    const a: Record<string, number[]> = {};
    for (const n of attrs) a[n] = p.a[n].map((x, i) => x + (q.a[n][i] - x) * t);
    return { a, x: a.position[0] };
  };
  const X = -DIV_U;
  const hall: V[] = [], room: V[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const tri = [vert(i), vert(i + 1), vert(i + 2)];
    const clip = (keepHall: boolean) => {
      // hall: x >= X (u <= DIV_U); room: x <= X
      const inside = (v: V) => (keepHall ? v.x >= X - 1e-9 : v.x <= X + 1e-9);
      const out: V[] = [];
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3];
        const ia = inside(a), ib = inside(b);
        if (ia) out.push(a);
        if (ia !== ib) {
          const t = (X - a.x) / (b.x - a.x);
          const q = lerp(a, b, t);
          q.a.position[0] = X; q.x = X;
          out.push(q);
        }
      }
      const dst = keepHall ? hall : room;
      for (let k = 1; k + 1 < out.length; k++) dst.push(out[0], out[k], out[k + 1]);
    };
    clip(true); clip(false);
  }
  const build = (vs: V[]) => {
    const g = new THREE.BufferGeometry();
    for (const n of attrs) {
      const size = (src.attributes[n] as THREE.BufferAttribute).itemSize;
      const arr = new Float32Array(vs.length * size);
      vs.forEach((v, k) => {
        let vals = v.a[n];
        if (n === "position") {
          const p = new THREE.Vector3(vals[0], vals[1], vals[2]).applyMatrix4(fromGroup);
          vals = [p.x, p.y, p.z];
        }
        for (let c = 0; c < size; c++) arr[k * size + c] = vals[c];
      });
      g.setAttribute(n, new THREE.BufferAttribute(arr, size));
    }
    return g;
  };
  return { hall: build(hall), room: build(room) };
}

/** Perimeter lining shared by the corridor and a side room: corridor part gets the palette wall, room part stays ivory. */
function splitLiningAtDivider(m: THREE.Mesh, wallMat: THREE.Material, group: THREE.Group): void {
  const { hall, room } = splitByDivider(m, group);
  const hallMesh = new THREE.Mesh(hall, wallMat);
  const roomMesh = new THREE.Mesh(room, m.material);
  for (const nm of [hallMesh, roomMesh]) {
    nm.position.copy(m.position);
    nm.rotation.copy(m.rotation);
    nm.scale.copy(m.scale);
  }
  hallMesh.name = m.name;
  roomMesh.name = "archive-pal-sideroom-lining-original";
  m.parent!.add(hallMesh, roomMesh);
  m.visible = false;
}

export function applyArchivePalette(group: THREE.Group): void {
  const p = ARCHIVE_CORRIDOR_PALETTE;
  group.updateMatrixWorld(true);
  const wallMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.wall) });
  wallMat.map = limewashTexture();
  wallMat.color.multiplyScalar(1.035); // compensate the texture's slightly sub-white average
  const ceilMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.ceiling), side: THREE.DoubleSide });
  const trimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.trim) });

  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const origFloorMesh = meshes.find((m) => m.name === "archive-main-floor");
  const origCeilMesh = meshes.find((m) => m.name === "archive-ceiling");
  const origFloorMat = origFloorMesh ? (origFloorMesh.material as THREE.Material).clone() : null;
  const origCeilMat = origCeilMesh ? (origCeilMesh.material as THREE.Material).clone() : null;

  const centerUV = (m: THREE.Mesh) => {
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    // group-local coordinates: local x = -u, local z = v (the group itself is rotated into the world)
    const c = bb.getCenter(new THREE.Vector3()).applyMatrix4(m.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(group.matrixWorld).invert());
    const s = bb.getSize(new THREE.Vector3());
    return { u: -c.x, v: c.z, y: c.y, sx: s.x, sy: s.y, sz: s.z };
  };

  const SPLIT_TRIM = new Set([
    "archive-header-crown-south", "archive-header-bead-south",
    "archive-header-crown-lobby-side", "archive-header-bead-lobby-side",
    "archive-footer-south", "archive-footer-lobby-side",
  ]);

  for (const m of meshes) {
    const mat = m.material as THREE.MeshBasicMaterial;
    if (Array.isArray(m.material)) continue;
    const name = m.name || "";
    const hex = mat.color ? mat.color.getHex() : -1;

    // ---- floor
    if (name === "archive-main-floor" || name === "archive-portal-floor-terrazzo" || name === "archive-threshold-underlay-terrazzo") {
      const nm = mat.clone();
      nm.map = floorTexture(p, mat.map);
      nm.needsUpdate = true;
      m.material = nm;
      continue;
    }
    // ---- ceiling (+ portal ceiling)
    if (name === "archive-ceiling" || name === "archive-portal-ceiling") {
      m.material = ceilMat;
      continue;
    }
    // ---- runner
    if (name.startsWith("archive-loop-runner") || name.startsWith("archive-entry-runner")) {
      if (mat.map && hex === 0xffffff) {
        const nm = mat.clone();
        nm.map = runnerTexture(p, mat.map);
        nm.needsUpdate = true;
        m.material = nm;
      } else if (name.includes("-edge") || name.includes("-centre")) {
        const nm = mat.clone();
        nm.color = new THREE.Color(p.runnerBorder);
        nm.opacity = name.includes("-centre") ? 0.35 : 0.9;
        m.material = nm;
      } else if (name.includes("-lip")) {
        const nm = mat.clone();
        nm.color = new THREE.Color(p.runner);
        m.material = nm;
      }
      continue;
    }
    // ---- trim split across the divider (south wall + lobby-side north wall run into the side rooms)
    if (SPLIT_TRIM.has(name)) {
      const { hall, room } = splitByDivider(m, group);
      const hallMesh = new THREE.Mesh(hall, name.includes("bead") ? mat : trimMat);
      hallMesh.position.copy(m.position);
      hallMesh.rotation.copy(m.rotation);
      hallMesh.name = name + "-pal-hall";
      const roomMesh = new THREE.Mesh(room, mat);
      roomMesh.position.copy(m.position);
      roomMesh.rotation.copy(m.rotation);
      roomMesh.name = name + "-pal-room";
      m.parent!.add(hallMesh, roomMesh);
      m.visible = false;
      continue;
    }
    // ---- walnut trim
    if (hex === 0x4a3424 && mat.type === "MeshBasicMaterial" && !mat.map) {
      if (name.startsWith("archive-header-crown-divider-") && name.endsWith("-room")) continue;
      if (name.startsWith("archive-header-crown-partition-") || name.startsWith("archive-header-bead-partition-")) continue;
      if (name === "archive-header-crown-east" || name === "archive-header-bead-east" || name === "archive-footer-east") continue;
      if (name.startsWith("archive-footer-partition-")) continue;
      if (name.startsWith("archive-footer-divider-")) {
        const c = centerUV(m);
        if (c.u > 43.87) continue; // room-face baseboard
        m.material = trimMat;
        continue;
      }
      if (name.includes("-cap-divider-")) continue; // opening end caps are seen from inside the side rooms
      if (name.startsWith("archive-header-") || name.startsWith("archive-footer-") || name.startsWith("archive-portal-")) {
        m.material = trimMat;
        continue;
      }
      continue;
    }
    // ---- ivory walls
    if (hex === 0xefe8da && mat.type === "MeshBasicMaterial" && !mat.map) {
      if (name.startsWith("archive-room-partition-")) continue;
      const c = centerUV(m);
      // skylight well walls: use the ceiling tone so the well reads as part of the dark ceiling
      if (!name && Math.abs(c.y - (4.64 + 5.35) / 2) < 0.05 && c.sy > 0.6 && c.sy < 0.8) {
        m.material = ceilMat;
        continue;
      }
      if (name.startsWith("archive-room-divider-")) {
        // divider box: recolor only the hall-facing (-X local? check) side; handled below via material array
        recolorDividerHallFace(m, wallMat);
        continue;
      }
      // perimeter interior linings: the east lining (u ~ 58.5) faces the side rooms -> keep
      if (c.u > 53.0) continue;
      // south + north (lobby-side) linings run on past the divider into side rooms 4 / 1:
      // recolor only the corridor part (u < divider) and keep the side-room part original ivory.
      m.geometry.computeBoundingBox();
      const lb = m.geometry.boundingBox!;
      const lu: number[] = [];
      for (const x of [lb.min.x, lb.max.x]) for (const z of [lb.min.z, lb.max.z]) {
        const q = new THREE.Vector3(x, lb.min.y, z).applyMatrix4(m.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(group.matrixWorld).invert());
        lu.push(-q.x);
      }
      if (Math.min(...lu) < DIV_U && Math.max(...lu) > 43.87) {
        splitLiningAtDivider(m, wallMat, group);
        continue;
      }
      m.material = wallMat;
      continue;
    }
  }

  // Side-room floors/ceilings sit over the shared archive floor/ceiling; the shared floor is one mesh
  // across the whole footprint, so mask the side-room area back to the original pale terrazzo.
  splitSideRooms(group, meshes, origFloorMat, origCeilMat);
  const groupInv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const seen = new Set<THREE.Mesh>();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || seen.has(m)) return;
    const mm = m.material;
    if (mm === wallMat || (Array.isArray(mm) && mm.includes(wallMat))) { applyWallUV(m, groupInv); seen.add(m); }
  });
  closeWallSeams(meshes, groupInv);

}

function recolorDividerHallFace(m: THREE.Mesh, wallMat: THREE.Material): void {
  const geo = m.geometry as THREE.BoxGeometry;
  const base = m.material as THREE.Material;
  // BoxGeometry groups: 0:+x, 1:-x, 2:+y, 3:-y, 4:+z, 5:-z. Local x = -u, so the hall face (smaller u) is +x.
  void geo;
  m.material = [wallMat, base, base, base, base, base];
}

/**
 * Side-room floors/ceilings: the shared archive floor/ceiling is one mesh across the whole footprint.
 * Instead of overlay planes (which can z-fight), split the triangles at the side-room line and give the
 * side-room part the original pale material. Side rooms are built after this and cover most of it.
 */
function splitSideRooms(group: THREE.Group, meshes: THREE.Mesh[], floorMat: THREE.Material | null, ceilMatOrig: THREE.Material | null): void {
  const U_SPLIT = 43.87;
  const X_SPLIT = -U_SPLIT; // local x = -u; side rooms are x <= X_SPLIT
  const split = (m: THREE.Mesh | undefined, roomMat: THREE.Material | null, label: string) => {
    if (!m || !roomMat) return;
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const pos = src.attributes.position as THREE.BufferAttribute;
    type V = number[];
    const attrs = Object.keys(src.attributes);
    const vert = (i: number): V => { const o: V = []; for (const n of attrs) { const a = src.attributes[n] as THREE.BufferAttribute; for (let c = 0; c < a.itemSize; c++) o.push(a.getComponent(i, c)); } return o; };
    const lerp = (a: V, b: V, t: number) => a.map((x, i) => x + (b[i] - x) * t);
    const hall: V[] = [], room: V[] = [];
    for (let i = 0; i < pos.count; i += 3) {
      const tri = [vert(i), vert(i + 1), vert(i + 2)];
      // clip against x >= X_SPLIT (hall) and x <= X_SPLIT (room)
      const clip = (keepHall: boolean) => {
        const inside = (v: V) => (keepHall ? v[0] >= X_SPLIT - 1e-9 : v[0] <= X_SPLIT + 1e-9);
        const out: V[] = [];
        for (let k = 0; k < 3; k++) {
          const a = tri[k], b = tri[(k + 1) % 3];
          const ia = inside(a), ib = inside(b);
          if (ia) out.push(a);
          if (ia !== ib) { const t = (X_SPLIT - a[0]) / (b[0] - a[0]); const q = lerp(a, b, t); q[0] = X_SPLIT; out.push(q); }
        }
        const dst = keepHall ? hall : room;
        for (let k = 1; k + 1 < out.length; k++) dst.push(out[0], out[k], out[k + 1]);
      };
      clip(true); clip(false);
    }
    const build = (vs: V[]) => {
      const g = new THREE.BufferGeometry();
      let off = 0;
      for (const n of attrs) {
        const a = src.attributes[n] as THREE.BufferAttribute;
        const arr = new Float32Array(vs.length * a.itemSize);
        vs.forEach((v, k) => { for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = v[off + c]; });
        g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
        off += a.itemSize;
      }
      return g;
    };
    const hallMesh = new THREE.Mesh(build(hall), m.material);
    hallMesh.name = m.name;
    const roomMesh = new THREE.Mesh(build(room), roomMat);
    roomMesh.name = "archive-pal-sideroom-" + label + "-original";
    for (const nm of [hallMesh, roomMesh]) { nm.position.copy(m.position); nm.rotation.copy(m.rotation); nm.scale.copy(m.scale); }
    // The side-room floors (Room 1 limestone 3 mm, Room 2 travertine 2 mm, Room 3 stone 4.5 mm / oak 6 mm,
    // Room 4 slate 3 mm) sit only 1-5 mm above this shared pale terrazzo at y = 0.001. The headless depth
    // buffer cannot separate them reliably, so the terrazzo won along one of its triangle diagonals and
    // bled pale across the far half of the Room 3 oak floor. Cut the terrazzo away underneath each room's
    // own floor slab (inset 4 mm so the cut edge stays hidden under the slab). In Room 3 only the oak inset
    // (plus its ochre inlay) is cut: the stone border there does not hide the lawn reliably, so the terrazzo
    // stays underneath the stone border. The pale terrazzo margin
    // between each room floor and its baseboards stays at y = 0.001 and keeps hiding the lawn below, and
    // no visible room floor moves, so the doorway thresholds stay flush.
    if (label === "floor") roomMesh.geometry = cutOutRoomFloors(roomMesh.geometry);
    m.parent!.add(hallMesh, roomMesh);
    m.visible = false;
  };
  split(meshes.find((m) => m.name === "archive-main-floor"), floorMat, "floor");
  split(meshes.find((m) => m.name === "archive-ceiling"), ceilMatOrig, "ceiling");
  void group;
}

/** Room floor slabs (u0, u1, v0, v1) that cover the shared side-room terrazzo. Geometry local: x = -u, z = v. */
const SIDE_ROOM_FLOOR_SLABS: readonly (readonly [number, number, number, number])[] = [
  [43.872, 58.498, -12.458, -2.262], // Room 1 limestone
  [43.872, 58.475, -22.865, -12.705], // Room 2 travertine + doorway threshold fill
  [44.390, 57.980, -32.800, -23.630], // Room 3 oak inset + ochre inlay only (hole = 44.394..57.976 x -32.796..-23.634 after the 4 mm inset); the pale terrazzo stays under the stone border so the lawn below cannot show through it
  [43.87, 58.5, -43.74, -33.54], // Room 4 slate border
];

/** Remove the parts of the side-room terrazzo that lie under the room floor slabs (inset by 4 mm). */
function cutOutRoomFloors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const INSET = 0.004;
  const attrs = Object.keys(geo.attributes);
  let posOff = 0;
  for (const n of attrs) { if (n === "position") break; posOff += (geo.attributes[n] as THREE.BufferAttribute).itemSize; }
  type V = number[];
  const read = (i: number): V => { const o: V = []; for (const n of attrs) { const a = geo.attributes[n] as THREE.BufferAttribute; for (let c = 0; c < a.itemSize; c++) o.push(a.getComponent(i, c)); } return o; };
  let polys: V[][] = [];
  for (let i = 0; i < geo.attributes.position.count; i += 3) polys.push([read(i), read(i + 1), read(i + 2)]);
  const clipHalf = (poly: V[], axis: 0 | 2, value: number, keepLess: boolean): V[] => {
    const out: V[] = [];
    const inside = (v: V) => (keepLess ? v[posOff + axis] <= value + 1e-9 : v[posOff + axis] >= value - 1e-9);
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length];
      const ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) {
        const t = (value - a[posOff + axis]) / (b[posOff + axis] - a[posOff + axis]);
        const q = a.map((x, c) => x + (b[c] - x) * t);
        q[posOff + axis] = value;
        out.push(q);
      }
    }
    return out;
  };
  for (const [u0, u1, v0, v1] of SIDE_ROOM_FLOOR_SLABS) {
    // geometry x = -u, so x range is [-u1, -u0]; z = v.
    const xa = -u1 + INSET, xb = -u0 - INSET, za = v0 + INSET, zb = v1 - INSET;
    const next: V[][] = [];
    for (const poly of polys) {
      const band = clipHalf(clipHalf(poly, 0, xa, false), 0, xb, true);
      const pieces = [
        clipHalf(poly, 0, xa, true),
        clipHalf(poly, 0, xb, false),
        clipHalf(band, 2, za, true),
        clipHalf(band, 2, zb, false),
      ];
      for (const pc of pieces) if (pc.length >= 3) next.push(pc);
    }
    polys = next;
  }
  const out: V[] = [];
  for (const poly of polys) for (let k = 1; k + 1 < poly.length; k++) out.push(poly[0], poly[k], poly[k + 1]);
  const g = new THREE.BufferGeometry();
  let off = 0;
  for (const n of attrs) {
    const a = geo.attributes[n] as THREE.BufferAttribute;
    const arr = new Float32Array(out.length * a.itemSize);
    out.forEach((v, k) => { for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = v[off + c]; });
    g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
    off += a.itemSize;
  }
  geo.dispose();
  return g;
}

/** Subtle warm limewash mottling, near-white so it multiplies the wall colour. */
function limewashTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = "#f6f3ee";
  g.fillRect(0, 0, S, S);
  let seed = 1234;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    const x = rnd() * S, y = rnd() * S, r = 18 + rnd() * 70;
    const light = rnd() > 0.45;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      grd.addColorStop(0, light ? "rgba(255,252,246,0.10)" : "rgba(120,100,80,0.055)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  // fine plaster grain
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(90,72,56,0.035)";
    g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** World-scaled UVs on a wall box so the limewash has a consistent plaster scale. */
function applyWallUV(m: THREE.Mesh, groupInv: THREE.Matrix4): void {
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const mtx = new THREE.Matrix4().multiplyMatrices(groupInv, m.matrixWorld);
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i).applyMatrix4(mtx);
    b.fromBufferAttribute(pos, i + 1).applyMatrix4(mtx);
    c.fromBufferAttribute(pos, i + 2).applyMatrix4(mtx);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    const flat = Math.abs(n.y) > 0.5;
    // horizontal coordinate along the wall face (group local x = -u, z = v)
    const useZ = Math.abs(n.x) >= Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? a : k === 1 ? b : c;
      if (flat) { uv[(i + k) * 2] = v.x / 3.2; uv[(i + k) * 2 + 1] = v.z / 3.2; }
      else { uv[(i + k) * 2] = (useZ ? v.z : v.x) / 3.2; uv[(i + k) * 2 + 1] = v.y / 3.2; }
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  m.geometry = g;
}

/**
 * Close the hairline joint between the lower wall skin (top at 3.68 m) and the raised skin above it,
 * which shows as a faint dotted line on darker palettes. The raised skin is dropped 3 cm to overlap
 * the lower one and nudged 1.5 mm toward the corridor so the overlap is never coplanar.
 * Divider walls are nudged on the hall face only, so the side-room faces do not move.
 */
function closeWallSeams(meshes: THREE.Mesh[], groupInv: THREE.Matrix4): void {
  for (const m of meshes) {
    const name = m.name || "";
    const isRaised = name === "archive-lining-raised" || name.startsWith("archive-room-divider-raised-") || name === "archive-portal-lining-raised";
    if (!isRaised || !m.visible) continue;
    const g = m.geometry.clone();
    const pos = g.attributes.position as THREE.BufferAttribute;
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const size = bb.getSize(new THREE.Vector3());
    const thinX = size.x < size.z; // thin axis in geometry space
    const divider = name.startsWith("archive-room-divider-raised-");
    // corridor direction in geometry space: find which side of the thin axis faces smaller u
    const mtx = new THREE.Matrix4().multiplyMatrices(groupInv, m.matrixWorld);
    const c0 = bb.getCenter(new THREE.Vector3());
    const probe = c0.clone(); if (thinX) probe.x += 1; else probe.z += 1;
    const u0 = -c0.clone().applyMatrix4(mtx).x, u1 = -probe.applyMatrix4(mtx).x;
    const plusIsHall = divider ? true : (u1 < u0); // divider hall face is +x local
    const yMin = bb.min.y;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i);
      if (y < yMin + size.y / 2) y -= 0.03;
      pos.setY(i, y);
      const t = thinX ? pos.getX(i) : pos.getZ(i);
      const mid = thinX ? (bb.min.x + bb.max.x) / 2 : (bb.min.z + bb.max.z) / 2;
      const isPlus = t > mid;
      let nt = t;
      if (divider) { if (isPlus) nt = t + 0.0015; }
      else nt = t + (isPlus ? 0.0015 : -0.0015);
      if (thinX) pos.setX(i, nt); else pos.setZ(i, nt);
    }
    void plusIsHall;
    pos.needsUpdate = true;
    m.geometry = g;
  }
}
