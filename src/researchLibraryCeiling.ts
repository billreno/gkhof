// Research Library ceiling: coffered walnut beam ceiling (approved Option 1, Billy t966u).
// 7 cm mitered walnut crown, 0.66 m warm plaster perimeter band, 3x3 walnut beam grid with
// warm-ivory coffers and centered bronze-rim downlights. Also adds visible bronze wall brackets
// to the chalkboard picture lights and brass mounts to the Int'l Match Archives screen light.
import * as THREE from "three";

type P = { u: number; v: number };
type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;

export interface LibCeilDeps {
  group: THREE.Group;
  width: number;
  depth: number;
  leftChainLocal: P[];
  leftWallU: (v: number) => number;
  toWorld: (u: number, v: number) => { x: number; z: number };
  roomYaw: number;
  trackGeo: TrackGeo;
  trackMat: TrackMat;
}

const CEIL = 3.68;
const HEADER_FACE_V = 0.09; // interior face of the entrance header beam (header is 0.18 thick, centred on v = 0)

// Palette
const WALNUT = 0x5a3c24;
const WALNUT_DARK = 0x43301f;
const BRONZE = 0x3b332c;
const BRONZE_RIM = 0x4a4038;
const BRASS = 0xb89254;
const PLASTER_BAND = 0xe9dfcd;
const IVORY_COFFER = 0xf3ebdd;
const SHADOW = 0xbfae95;
const LENS = 0xffe3b3;

export function buildResearchLibraryCeiling(d: LibCeilDeps): void {
  const { group, width, depth } = d;
  const root = new THREE.Group();
  root.name = "library-coffered-ceiling";
  group.add(root);

  const M = (color: number) => d.trackMat(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  const walnut = M(WALNUT);
  const walnutDark = M(WALNUT_DARK);
  const bronze = M(BRONZE);
  const lens = M(LENS);

  const W = (p: P) => d.toWorld(p.u, p.v);

  // ---- Boundary polygon (CCW in (u, v)): entrance-left -> entrance-right -> back-right -> back-left -> left chain back
  const eps = 0.001;
  const chain = d.leftChainLocal.filter((p) => p.v >= HEADER_FACE_V + 0.05);
  const boundary: P[] = [
    { u: d.leftWallU(HEADER_FACE_V) + eps, v: HEADER_FACE_V },
    { u: width - eps, v: HEADER_FACE_V },
    { u: width - eps, v: depth - eps },
    ...[...chain].reverse().map((p) => ({ u: p.u + eps, v: p.v })),
  ];
  // drop consecutive duplicates
  const poly: P[] = [];
  for (const p of boundary) {
    const q = poly[poly.length - 1];
    if (!q || Math.hypot(q.u - p.u, q.v - p.v) > 1e-4) poly.push(p);
  }
  if (poly.length > 2 && Math.hypot(poly[0].u - poly[poly.length - 1].u, poly[0].v - poly[poly.length - 1].v) < 1e-4) poly.pop();

  // Inward offset of a CCW polygon by distance dd (mitred joins).
  const offset = (src: P[], dd: number): P[] => {
    const n = src.length;
    const lines: { p: P; dx: number; dv: number }[] = [];
    for (let i = 0; i < n; i++) {
      const a = src[i], b = src[(i + 1) % n];
      let dx = b.u - a.u, dv = b.v - a.v;
      const L = Math.hypot(dx, dv) || 1;
      dx /= L; dv /= L;
      const nx = -dv, nv = dx; // left normal = inward for CCW
      lines.push({ p: { u: a.u + nx * dd, v: a.v + nv * dd }, dx, dv });
    }
    const out: P[] = [];
    for (let i = 0; i < n; i++) {
      const l1 = lines[(i - 1 + n) % n], l2 = lines[i];
      const den = l1.dx * l2.dv - l1.dv * l2.dx;
      if (Math.abs(den) < 1e-6) {
        out.push({ u: l2.p.u, v: l2.p.v });
        continue;
      }
      const t = ((l2.p.u - l1.p.u) * l2.dv - (l2.p.v - l1.p.v) * l2.dx) / den;
      out.push({ u: l1.p.u + l1.dx * t, v: l1.p.v + l1.dv * t });
    }
    return out;
  };

  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, name?: string) => {
    const m = new THREE.Mesh(d.trackGeo(geo), mat);
    m.raycast = () => {};
    if (name) m.name = name;
    root.add(m);
    return m;
  };

  // Horizontal ring between outer polygon O and inner polygon I at height y (triangles).
  const ring = (O: P[], I: P[], y: number, mat: THREE.Material, name?: string) => {
    const pos: number[] = [];
    const n = O.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = W(O[i]), b = W(O[j]), c = W(I[j]), e = W(I[i]);
      pos.push(a.x, y, a.z, b.x, y, b.z, c.x, y, c.z, a.x, y, a.z, c.x, y, c.z, e.x, y, e.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return addMesh(g, mat, name);
  };
  // Vertical band around polygon P from y0 to y1.
  const band = (Pp: P[], y0: number, y1: number, mat: THREE.Material, name?: string) => {
    const pos: number[] = [];
    const n = Pp.length;
    for (let i = 0; i < n; i++) {
      const a = W(Pp[i]), b = W(Pp[(i + 1) % n]);
      pos.push(a.x, y0, a.z, b.x, y0, b.z, b.x, y1, b.z, a.x, y0, a.z, b.x, y1, b.z, a.x, y1, a.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return addMesh(g, mat, name);
  };
  // Filled polygon at height y
  const fill = (Pp: P[], y: number, mat: THREE.Material, name?: string) => {
    const shape = Pp.map((p) => { const w = W(p); return new THREE.Vector2(w.x, w.z); });
    const tris = THREE.ShapeUtils.triangulateShape(shape, []);
    const pos: number[] = [];
    for (const t of tris) for (const k of t) pos.push(shape[k].x, y, shape[k].y);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return addMesh(g, mat, name);
  };

  // Box in library-local axes: centre (u, v), size (su along u, sv along v), y0..y1
  const lbox = (u: number, v: number, su: number, sv: number, y0: number, y1: number, mat: THREE.Material, name?: string, sideMat?: THREE.Material) => {
    const m = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(su, y1 - y0, sv)), mat);
    if (sideMat) m.material = [sideMat, sideMat, sideMat, mat, sideMat, sideMat] as unknown as THREE.Material;
    const w = d.toWorld(u, v);
    m.position.set(w.x, (y0 + y1) / 2, w.z);
    m.rotation.y = d.roomYaw;
    m.raycast = () => {};
    if (name) m.name = name;
    root.add(m);
    return m;
  };

  const disc = (u: number, v: number, r: number, y: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(d.trackGeo(new THREE.CircleGeometry(r, 28)), mat);
    m.rotation.order = "YXZ";
    m.rotation.x = Math.PI / 2;
    const w = d.toWorld(u, v);
    m.position.set(w.x, y, w.z);
    m.rotation.y = d.roomYaw;
    m.raycast = () => {};
    root.add(m);
    return m;
  };

  // Recessed downlight: dark-bronze trim ring + warm lens, flush under face yFace.
  const downlight = (u: number, v: number, yFace: number, r = 0.062, rimMat: THREE.Material = bronze) => {
    disc(u, v, r, yFace - 0.0015, rimMat);
    disc(u, v, r * 0.66, yFace - 0.003, lens);
  };

  // Walnut crown: fascia band from wall to projection dp, bottom yb, with a darker lower lip line.
  const crown = (dp: number, yb: number, lip = true) => {
    const inner = offset(poly, dp);
    ring(poly, inner, yb, walnut, "libceil-crown-bottom");
    band(inner, yb, CEIL - 0.002, walnut, "libceil-crown-face");
    if (lip) {
      const lipIn = offset(poly, dp + 0.012);
      ring(inner, lipIn, yb + 0.018, walnutDark, "libceil-crown-lip-bottom");
      band(lipIn, yb + 0.018, CEIL - 0.002, walnutDark, "libceil-crown-lip-face");
      return lipIn;
    }
    return inner;
  };

  // left/right limits of the interior at v, inset by dd (approx: left wall normal offset)
  const leftAt = (v: number, inset: number) => d.leftWallU(Math.min(Math.max(v, 0), depth)) + inset * 1.06;
  const rightAt = (inset: number) => width - inset;

  // ---- Option 1: Coffered Walnut Beam Ceiling ----
  const crownIn = crown(0.07, 3.586);
  // dropped warm plaster perimeter band (18 mm below the ceiling plane)
  const BAND = 0.66;
  const bandIn = offset(poly, BAND);
  ring(crownIn, bandIn, 3.662, M(PLASTER_BAND), "libceil-band");
  band(bandIn, 3.662, CEIL - 0.002, M(SHADOW), "libceil-band-step");
  fill(bandIn, CEIL - 0.003, M(IVORY_COFFER), "libceil-coffer-field");

  // Beam grid: 3 x 3 coffers. Beams 13 cm wide, bottoms at 3.648 (above the chalkboard picture lights, top 3.639).
  const BW = 0.13;
  const yBeamBot = 3.596;
  const v0 = HEADER_FACE_V + BAND, v1 = depth - BAND;
  const coffV = (v1 - v0 - 2 * BW) / 3;
  const vb = [v0 + coffV + BW / 2, v0 + 2 * coffV + 1.5 * BW];
  // u beams: centre the grid on the room centre at mid depth
  const vMid = (v0 + v1) / 2;
  const uMid = (d.leftWallU(vMid) + width) / 2;
  const spanU = width - d.leftWallU(vMid) - 2 * BAND;
  const coffU = (spanU - 2 * BW) / 3;
  const ub = [uMid - coffU / 2 - BW / 2, uMid + coffU / 2 + BW / 2];

  // beams running along v (constant u), from band to band
  for (const u of ub) lbox(u, (v0 + v1) / 2, BW, v1 - v0 + 0.004, yBeamBot, CEIL - 0.002, walnut, "libceil-beam-v", walnutDark);
  // beams running along u (constant v), split between the v-beams so faces never overlap
  const segs: [number, number][] = [
    [leftAt(vb[0], BAND) - 0.004, ub[0] - BW / 2 + 0.001],
    [ub[0] + BW / 2 - 0.001, ub[1] - BW / 2 + 0.001],
    [ub[1] + BW / 2 - 0.001, rightAt(BAND) + 0.004],
  ];
  for (const v of vb) for (const [a, b] of segs) lbox((a + b) / 2, v, b - a, BW, yBeamBot + 0.0008, CEIL - 0.002, walnut, "libceil-beam-u", walnutDark);
  // thin dark-walnut shadow line at beam bottoms' edges: skip (clean faces)

  // downlights centred in each coffer
  const vC = [v0 + coffV / 2, v0 + coffV + BW + coffV / 2, v1 - coffV / 2];
  const uC = [uMid - coffU - BW, uMid, uMid + coffU + BW];
  for (const v of vC) for (const u of uC) downlight(u, v, CEIL - 0.003, 0.066, M(BRONZE_RIM));
  // Visible wall brackets for the picture lights
  addPictureLightMounts(d);
}

function addPictureLightMounts(d: LibCeilDeps) {
  const bronze = d.trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.38, metalness: 0.55 }));
  const brass = d.trackMat(new THREE.MeshStandardMaterial({ color: BRASS, roughness: 0.34, metalness: 0.65 }));

  // Chalkboards: existing arms are 14 mm rods hidden behind the bar when viewed steeply upward.
  // Add a bronze wall plate behind each arm and a deeper arm body so the mount reads from below.
  d.group.traverse((o) => {
    if (!/^library-chalkboard-[12]$/.test(o.name)) return;
    const bg = o as THREE.Group;
    const arms: THREE.Mesh[] = [];
    let bar: THREE.Mesh | null = null;
    for (const c of bg.children) {
      const m = c as THREE.Mesh;
      if (!m.isMesh) continue;
      const p = m.geometry as THREE.BoxGeometry;
      const pr = p.parameters;
      if (!pr) continue;
      if (Math.abs(pr.width - 0.014) < 1e-4 && Math.abs(pr.height - 0.014) < 1e-4) arms.push(m);
      if (Math.abs(pr.height - 0.028) < 1e-4 && Math.abs(pr.depth - 0.035) < 1e-4) bar = m;
    }
    if (!bar || arms.length === 0) return;
    const ly = (bar as THREE.Mesh).position.y;
    const barZ = (bar as THREE.Mesh).position.z;
    for (const arm of arms) {
      const ax = arm.position.x;
      // thicker arm sleeve (22 mm) around the existing rod
      const sleeve = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.022, 0.022, 0.2)), bronze);
      sleeve.position.set(ax, ly, 0.1);
      sleeve.name = "libceil-chalk-arm-sleeve";
      bg.add(sleeve); sleeve.raycast = () => {};
      // wall plate: 5 cm x 7 cm bronze escutcheon on the wall behind the arm
      const plate = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.05, 0.07, 0.012)), bronze);
      plate.position.set(ax, ly, 0.004);
      plate.name = "libceil-chalk-arm-plate";
      bg.add(plate); plate.raycast = () => {};
      // short diagonal stay from the plate down to the arm underside, reads as a bracket from below
      const stay = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.016, 0.012, 0.13)), bronze);
      stay.position.set(ax, ly - 0.035, 0.055);
      stay.rotation.x = -0.5;
      stay.name = "libceil-chalk-arm-stay";
      bg.add(stay); stay.raycast = () => {};
    }
    void barZ;
  });

  // Int'l Match Archives screen: brass picture light with 12 mm arms tucked behind the bar.
  const scr = d.group.getObjectByName("library-wall-screen");
  if (scr) {
    for (const sx of [-0.24, 0.24]) {
      const plate = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.04, 0.05, 0.01)), brass);
      plate.position.set(sx, SCREEN_LIGHT_Y, 0.006);
      plate.name = "libceil-screen-light-plate";
      scr.add(plate); plate.raycast = () => {};
      const arm = new THREE.Mesh(d.trackGeo(new THREE.BoxGeometry(0.016, 0.016, 0.05)), brass);
      arm.position.set(sx, SCREEN_LIGHT_Y, 0.03);
      arm.name = "libceil-screen-light-arm";
      scr.add(arm); arm.raycast = () => {};
    }
  }
}
const SCREEN_LIGHT_Y = 1.08 / 2 + 0.11;
