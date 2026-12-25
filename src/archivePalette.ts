import * as THREE from "three";

/**
 * GKH-315 preview: darker main-Archive corridor palettes, selected with ?archPal=1|2|3.
 * Default (0 / absent) leaves the live bright baseline untouched.
 * Only the MAIN Archive corridor changes: side-room faces, side-room trim, exterior faces,
 * monoliths, cases and benches are left alone.
 */
export interface ArchivePalette {
  name: string;
  wall: string;
  ceiling: string;
  floor: string;
  floorFlecks: string[];
  runner: string;
  runnerBorder: string;
  trim: string;
}

export const ARCHIVE_PALETTES: Record<number, ArchivePalette> = {
  1: {
    name: "Warm Pewter Stone",
    wall: "#746e66",
    ceiling: "#4a453f",
    floor: "#5e5952",
    floorFlecks: ["rgba(132,126,116,0.34)", "rgba(120,112,100,0.30)", "rgba(168,160,148,0.40)", "rgba(60,57,52,0.30)", "rgba(140,126,104,0.28)"],
    runner: "#bdac91",
    runnerBorder: "#7d6a53",
    trim: "#2f241c",
  },
  2: {
    name: "Deep Warm Slate",
    wall: "#4c4e51",
    ceiling: "#303337",
    floor: "#3e4144",
    floorFlecks: ["rgba(96,92,84,0.36)", "rgba(120,110,94,0.30)", "rgba(140,136,128,0.34)", "rgba(34,35,37,0.34)", "rgba(110,100,86,0.28)"],
    runner: "#afa289",
    runnerBorder: "#5a4d3d",
    trim: "#231f1c",
  },
  3: {
    name: "Smoked Umber Gallery",
    wall: "#5a4c40",
    ceiling: "#372d25",
    floor: "#483e35",
    floorFlecks: ["rgba(112,98,82,0.36)", "rgba(150,132,108,0.30)", "rgba(184,166,138,0.34)", "rgba(40,33,27,0.34)", "rgba(124,104,82,0.28)"],
    runner: "#b9aa92",
    runnerBorder: "#6e563f",
    trim: "#261c15",
  },
};

export function readArchivePaletteParam(): number {
  try {
    const fromSearch = new URLSearchParams(window.location.search).get("archPal");
    const hash = window.location.hash;
    const qi = hash.indexOf("?");
    const fromHash = qi >= 0 ? new URLSearchParams(hash.slice(qi + 1)).get("archPal") : null;
    const n = Number(fromSearch ?? fromHash ?? "0");
    return n === 1 || n === 2 || n === 3 ? n : 0;
  } catch {
    return 0;
  }
}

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

function floorTexture(p: ArchivePalette, like: THREE.Texture | null): THREE.CanvasTexture {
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

function runnerTexture(p: ArchivePalette, like: THREE.Texture | null): THREE.CanvasTexture {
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

/** Split a trim prism into hall (u < DIV_U) and side-room (u >= DIV_U) parts by triangle centroid. */
function splitByDivider(mesh: THREE.Mesh): { hall: THREE.BufferGeometry; room: THREE.BufferGeometry } {
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const pos = src.attributes.position as THREE.BufferAttribute;
  const hallIdx: number[] = [], roomIdx: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const cu = -(pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3; // local x = -u
    (cu < DIV_U ? hallIdx : roomIdx).push(i, i + 1, i + 2);
  }
  const pick = (ids: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const name of Object.keys(src.attributes)) {
      const a = src.attributes[name] as THREE.BufferAttribute;
      const arr = new Float32Array(ids.length * a.itemSize);
      ids.forEach((id, k) => { for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.getComponent(id, c); });
      g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    return g;
  };
  return { hall: pick(hallIdx), room: pick(roomIdx) };
}

export function applyArchivePalette(group: THREE.Group, option: number): void {
  const p = ARCHIVE_PALETTES[option];
  if (!p) return;
  group.updateMatrixWorld(true);
  const wallMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.wall) });
  const ceilMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.ceiling), side: THREE.DoubleSide });
  const trimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.trim) });

  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });

  const centerUV = (m: THREE.Mesh) => {
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    // group-local coordinates: local x = -u, local z = v (the group itself is rotated into the world)
    const c = bb.getCenter(new THREE.Vector3()).applyMatrix4(m.matrix).applyMatrix4(new THREE.Matrix4().copy(group.matrixWorld).invert());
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
      const { hall, room } = splitByDivider(m);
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
      // perimeter interior linings: the east lining (u ~ 53.6) faces the side rooms -> keep
      if (c.u > 53.0) continue;
      m.material = wallMat;
      continue;
    }
  }

  // Side-room floors/ceilings sit over the shared archive floor/ceiling; the shared floor is one mesh
  // across the whole footprint, so mask the side-room area back to the original pale terrazzo.
  maskSideRooms(group, meshes);
}

function recolorDividerHallFace(m: THREE.Mesh, wallMat: THREE.Material): void {
  const geo = m.geometry as THREE.BoxGeometry;
  const base = m.material as THREE.Material;
  // BoxGeometry groups: 0:+x, 1:-x, 2:+y, 3:-y, 4:+z, 5:-z. Local x = -u, so the hall face (smaller u) is +x.
  void geo;
  m.material = [wallMat, base, base, base, base, base];
}

function maskSideRooms(group: THREE.Group, meshes: THREE.Mesh[]): void {
  const floor = meshes.find((m) => m.name === "archive-main-floor");
  const ceil = meshes.find((m) => m.name === "archive-ceiling");
  // Restore original pale surfaces over the side-room footprint (u >= divider room face) with thin overlays.
  const U0 = 43.87, U1 = 53.63, V0 = -43.75, V1 = -2.25;
  if (floor) {
    const src = floor.material as THREE.MeshBasicMaterial;
    // original map was replaced; rebuild the original pale texture
    const pale = originalPale();
    const g = new THREE.PlaneGeometry(U1 - U0, V1 - V0);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) - (U0 + U1) / 2, wz = pos.getZ(i) + (V0 + V1) / 2;
      uv[i * 2] = wx / 2.4; uv[i * 2 + 1] = wz / 2.4;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: pale }));
    o.position.set(-(U0 + U1) / 2, 0.0016, (V0 + V1) / 2);
    o.name = "archive-pal-sideroom-floor-restore";
    group.add(o);
    void src;
  }
  if (ceil) {
    const g = new THREE.PlaneGeometry(53.88 - 43.65, 44 - 2);
    g.rotateX(Math.PI / 2);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf0eee8, side: THREE.DoubleSide }));
    o.position.set(-(43.65 + 53.88) / 2, 4.6385, -23);
    o.name = "archive-pal-sideroom-ceiling-restore";
    group.add(o);
  }
}

function originalPale(): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = "#e6e1d6";
  g.fillRect(0, 0, S, S);
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const flecks = ["rgba(176,168,154,0.34)", "rgba(196,186,170,0.30)", "rgba(250,248,242,0.55)", "rgba(160,156,146,0.22)", "rgba(186,172,150,0.26)"];
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * S, y = rnd() * S;
    const w = 1.2 + rnd() * 2.6, h = 1.0 + rnd() * 2.2;
    g.fillStyle = flecks[Math.floor(rnd() * flecks.length)];
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) g.fillRect(x + dx, y + dy, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
