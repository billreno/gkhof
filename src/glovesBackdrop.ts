import * as THREE from "three";

/**
 * Option D — "Sunburst Arch & Inductee Ribbon": a curved mural on the left-wall
 * alcove behind the twin Golden Gloves plinth (between the Pioneers and 2000s).
 *
 * The alcove wall is NOT a circular rotunda: it is the main hall's left wall,
 * bowed out by ALCOVE_BAYS (side 1, s 27.4–36.2, +2.85 m). So the mural is a
 * strip that follows that wall, sampled exactly like hall.ts frameAt().
 *
 * Span (path parameter s): 27.75 → 35.38, i.e. ~0.12 m after the right edge of
 * the 1999 portrait and ~0.23 m before the left edge of the "2000" letters.
 * Wall arc length ≈ 10.235 m; height BASE (0.16) → CEILING (3.68) = 3.52 m.
 * Texture: art/gloves-backdrop.jpg, 4096×1409 (matches 10.235 : 3.52).
 */

const S0 = 27.75;
const S1 = 35.38;
const BASE = 0.16;
const CEILING = 3.68;
/** Distance in front of the wall (same as the entrance mural), avoids z-fighting. */
const OFFSET = 0.012;
const ART_URL = import.meta.env.BASE_URL + "art/gloves-backdrop.jpg";

type Pt = { x: number; z: number };

function centerPath(s: number): Pt {
  return { x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4), z: -s };
}

function leftDir(s: number): Pt {
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const len = Math.hypot(dx, -1) || 1;
  // lx = tz, lz = -tx with tz = -1/len, tx = dx/len
  return { x: -1 / len, z: -dx / len };
}

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function leftHalf(s: number): number {
  let h: number;
  if (s <= 4.5) h = 4.55;
  else if (s >= 9.2) h = 2.38;
  else h = 4.55 + (2.38 - 4.55) * smoothstep((s - 4.5) / 4.7);
  const d = (s - 31.8) / 4.4;
  if (Math.abs(d) < 1) {
    const c = Math.cos((d * Math.PI) / 2);
    h += 2.85 * c * c;
  }
  return h;
}

/** Point on the left alcove wall at s, moved `off` metres into the hall. */
function wallPoint(s: number, off: number): Pt {
  const p = centerPath(s);
  const l = leftDir(s);
  const h = leftHalf(s) - off;
  return { x: p.x + l.x * h, z: p.z + l.z * h };
}

export function buildGlovesBackdrop(): THREE.Group {
  const group = new THREE.Group();
  group.name = "glovesBackdrop";

  const N = Math.max(8, Math.ceil((S1 - S0) / 0.1));
  const pts: Pt[] = [];
  for (let i = 0; i <= N; i++) pts.push(wallPoint(S0 + ((S1 - S0) * i) / N, OFFSET));
  const arcs = [0];
  for (let i = 1; i < pts.length; i++) {
    arcs.push(arcs[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  }
  const L = arcs[arcs.length - 1];

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    // Facing the left wall, increasing s runs left → right for the visitor.
    const u = arcs[i] / L;
    pos.push(p.x, BASE, p.z, p.x, CEILING, p.z);
    uv.push(u, 0, u, 1);
    if (i > 0) {
      const n = i * 2;
      idx.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  // Starts as the wall colour so nothing flashes before the texture arrives.
  const mat = new THREE.MeshBasicMaterial({
    color: 0xcfd6c8,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "glovesBackdropMural";
  group.add(mesh);

  new THREE.TextureLoader().load(ART_URL, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    mat.map = tex;
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
  });

  group.userData.length = L;
  return group;
}
