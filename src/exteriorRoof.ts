import * as THREE from "three";

/**
 * Exterior museum roof over the map cove.
 *
 * The cove is a short wing that leaves the right (courtyard) wall of the main hall,
 * so its exterior walls face the garden and are seen through the curved glass wall
 * of the entrance hallway. Its walls stop exactly at the interior ceiling plane, so
 * from outside the wing read as an open-topped box. This adds a quiet, flat museum
 * roof sitting just above the ceiling line: a warm limestone deck with a low
 * sandstone parapet and a slim dark-bronze coping, on the three exterior sides only
 * (the mouth side is buried in the main hall).
 */

type Pt = { x: number; z: number };
export type RoofRing = { s: number; left: Pt; right: Pt };

const CEILING = 3.68;
const DECK_Y = CEILING + 0.1; // top of the roof deck / base of the parapet
const PARAPET_TOP = DECK_Y + 0.42;
const COPING_TOP = PARAPET_TOP + 0.07;
const OVERHANG = 0.16; // deck projects slightly past the exterior wall faces
const PARAPET_T = 0.22;

const DECK = 0xcfc3ae; // warm limestone roof deck
const PARAPET = 0xdccfb8; // warm sandstone parapet
const FASCIA = 0xb9ab93; // shaded band under the projecting deck edge
const COPING = 0x3a332e; // dark-bronze / charcoal coping

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, z: a.z - b.z });
const add = (a: Pt, b: Pt, k = 1): Pt => ({ x: a.x + b.x * k, z: a.z + b.z * k });
const norm = (a: Pt): Pt => {
  const l = Math.hypot(a.x, a.z) || 1;
  return { x: a.x / l, z: a.z / l };
};
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);

export function buildExteriorRoof(rings: RoofRing[]): THREE.Group {
  const group = new THREE.Group();
  group.name = "exterior-roof-cove";
  if (rings.length < 3) return group;

  // Side chains from the mouth (ring 1) to the end wall; drop pinned duplicates.
  const chain = (key: "left" | "right"): Pt[] => {
    const out: Pt[] = [];
    for (let i = 1; i < rings.length; i++) {
      const p = rings[i][key];
      if (!out.length || dist(out[out.length - 1], p) > 0.01) out.push({ x: p.x, z: p.z });
    }
    return out;
  };
  const L = chain("left");
  const R = chain("right");
  if (L.length < 2 || R.length < 2) return group;

  const mouthMid = { x: (L[0].x + R[0].x) / 2, z: (L[0].z + R[0].z) / 2 };
  const endMid = { x: (L[L.length - 1].x + R[R.length - 1].x) / 2, z: (L[L.length - 1].z + R[R.length - 1].z) / 2 };
  const axis = norm(sub(endMid, mouthMid));

  // Outward offset of a side chain: perpendicular to the chain direction, pointing away from the cove centre.
  const offsetChain = (pts: Pt[], other: Pt[]): Pt[] => {
    const c = { x: (pts[Math.floor(pts.length / 2)].x + other[Math.floor(other.length / 2)].x) / 2, z: (pts[Math.floor(pts.length / 2)].z + other[Math.floor(other.length / 2)].z) / 2 };
    return pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const d = norm(sub(b, a));
      let n = { x: d.z, z: -d.x };
      if ((p.x - c.x) * n.x + (p.z - c.z) * n.z < 0) n = { x: -n.x, z: -n.z };
      return add(p, n, OVERHANG);
    });
  };
  const Lo = offsetChain(L, R);
  const Ro = offsetChain(R, L);
  // Start the roof a little back inside the main-hall wall line so it meets the hall cleanly.
  const back = 0.35;
  const startL = add(Lo[0], axis, -back);
  const startR = add(Ro[0], axis, -back);
  const endL = add(Lo[Lo.length - 1], axis, OVERHANG);
  const endR = add(Ro[Ro.length - 1], axis, OVERHANG);
  const leftEdge = [startL, ...Lo.slice(1, -1), endL];
  const rightEdge = [startR, ...Ro.slice(1, -1), endR];

  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const tri = (a: number[], b: number[], c: number[], hex: number) => {
    tmp.setHex(hex);
    for (const p of [a, b, c]) {
      pos.push(p[0], p[1], p[2]);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  };
  const quad = (a: number[], b: number[], c: number[], d: number[], hex: number) => {
    tri(a, b, c, hex);
    tri(a, c, d, hex);
  };
  const P = (p: Pt, y: number) => [p.x, y, p.z];

  // Roof deck (top) across the cove, strip by strip between the two offset edges.
  const n = Math.min(leftEdge.length, rightEdge.length);
  for (let i = 0; i < n - 1; i++) {
    quad(P(leftEdge[i], DECK_Y), P(rightEdge[i], DECK_Y), P(rightEdge[i + 1], DECK_Y), P(leftEdge[i + 1], DECK_Y), DECK);
  }
  // Close any mismatch at the far end.
  quad(P(leftEdge[n - 1], DECK_Y), P(rightEdge[n - 1], DECK_Y), P(endR, DECK_Y), P(endL, DECK_Y), DECK);
  // Underside / fascia of the projecting deck edge down to the wall top. The skirt used to
  // drop 2 cm below the ceiling plane; where the roof is carried back past the main-hall
  // wall line at the mouth corners, that lip crossed into the hall and hung below the
  // ceiling, reading from inside as short tan stubs poking out of the corners.
  const skirt = (edge: Pt[], hex: number) => {
    for (let i = 0; i < edge.length - 1; i++) {
      quad(P(edge[i], CEILING), P(edge[i + 1], CEILING), P(edge[i + 1], DECK_Y), P(edge[i], DECK_Y), hex);
    }
  };
  skirt(leftEdge, FASCIA);
  skirt(rightEdge, FASCIA);
  quad(P(endL, CEILING), P(endR, CEILING), P(endR, DECK_Y), P(endL, DECK_Y), FASCIA);

  // Parapet: a low band along the three exterior edges, inset so the deck shows as a slim lip.
  const parapet = (outer: Pt[], inner: Pt[]) => {
    for (let i = 0; i < outer.length - 1; i++) {
      // outer face
      quad(P(outer[i], DECK_Y), P(outer[i + 1], DECK_Y), P(outer[i + 1], PARAPET_TOP), P(outer[i], PARAPET_TOP), PARAPET);
      // inner face
      quad(P(inner[i], DECK_Y), P(inner[i + 1], DECK_Y), P(inner[i + 1], PARAPET_TOP), P(inner[i], PARAPET_TOP), PARAPET);
    }
  };
  const inset = (edge: Pt[], ref: Pt[]): Pt[] =>
    edge.map((p, i) => {
      const q = ref[Math.min(i, ref.length - 1)];
      const d = norm(sub(q, p));
      return add(p, d, PARAPET_T);
    });
  const leftIn = inset(leftEdge, rightEdge);
  const rightIn = inset(rightEdge, leftEdge);
  parapet(leftEdge, leftIn);
  parapet(rightEdge, rightIn);
  // End parapet, joining the two side parapets.
  const endOuter = [endL, endR];
  const endInner = [add(endL, axis, -PARAPET_T), add(endR, axis, -PARAPET_T)];
  parapet(endOuter, endInner);
  // Parapet end caps at the mouth (buried in the hall, but closed anyway).
  quad(P(leftEdge[0], DECK_Y), P(leftIn[0], DECK_Y), P(leftIn[0], PARAPET_TOP), P(leftEdge[0], PARAPET_TOP), PARAPET);
  quad(P(rightEdge[0], DECK_Y), P(rightIn[0], DECK_Y), P(rightIn[0], PARAPET_TOP), P(rightEdge[0], PARAPET_TOP), PARAPET);

  // Coping: slim dark band capping each parapet, slightly proud on both faces.
  const coping = (outer: Pt[], inner: Pt[]) => {
    const o2 = outer.map((p, i) => add(p, norm(sub(p, inner[i])), 0.035));
    const i2 = inner.map((p, i) => add(p, norm(sub(inner[i], outer[i])), 0.035));
    for (let i = 0; i < outer.length - 1; i++) {
      quad(P(o2[i], COPING_TOP), P(o2[i + 1], COPING_TOP), P(i2[i + 1], COPING_TOP), P(i2[i], COPING_TOP), COPING);
      quad(P(o2[i], PARAPET_TOP - 0.01), P(o2[i + 1], PARAPET_TOP - 0.01), P(o2[i + 1], COPING_TOP), P(o2[i], COPING_TOP), COPING);
      quad(P(i2[i], PARAPET_TOP - 0.01), P(i2[i + 1], PARAPET_TOP - 0.01), P(i2[i + 1], COPING_TOP), P(i2[i], COPING_TOP), COPING);
    }
  };
  coping(leftEdge, leftIn);
  coping(rightEdge, rightIn);
  coping(endOuter, endInner);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  group.add(mesh);
  return group;
}
