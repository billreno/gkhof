// Interactive Research Library Bookcase Browser:
// - Triggered when the visitor presses Enter (or clicks) at the bookcase.
// - Smoothly frames the bookcase, extends a 3D right hand pointing at the focused spine,
//   slides the selected volume forward, and lets the visitor browse with WASD (or Arrows),
//   press Enter to open the exact volume, press Tab to jump straight into Search, or Esc to exit.
import * as THREE from "three";
import type { BookcaseInfo, BookSlot } from "./researchLibrary";
import type { BookVolume } from "./bookcaseCatalog";
import { openCollegeBook, isCollegeBookOpen, loadCollegeBookData } from "./collegeBook";
import { TOURNAMENTS, openChampions, isChampionsOpen } from "./champions";
import { openIntlSoccer, isIntlSoccerOpen } from "./intlSoccer";
import { isLibrarySearchOpen } from "./librarySearch";

export interface BookcaseBrowserDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  container: HTMLElement;
  bookcase: BookcaseInfo;
  onExit: (saved: { pos: THREE.Vector3; yaw: number; pitch: number }) => void;
  getPose: () => { pos: THREE.Vector3; yaw: number; pitch: number };
  exitPointerLock: () => void;
  isOtherOverlayOpen: () => boolean;
}

export interface BookcaseBrowserController {
  enter: () => void;
  exit: () => void;
  isActive: () => boolean;
  isModalOpen: () => boolean;
  update: (dt: number, tSec: number) => void;
  selectByIndex: (idx: number) => void;
  getSelected: () => BookSlot | null;
  openSearch: () => void;
  openSelected: () => void;
  destroy: () => void;
}

const CSS = `
.bk-hud{position:fixed;left:50%;bottom:20px;transform:translateX(-50%) translateY(18px);z-index:95;width:min(760px,calc(100vw - 28px));background:rgba(28,20,15,.92);color:#f6efe2;border:1px solid rgba(184,146,84,.55);border-radius:10px;box-shadow:0 16px 40px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,244,224,.08);backdrop-filter:blur(10px);padding:13px 18px 12px;font-family:Montserrat,system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .22s ease,transform .22s ease}
.bk-hud.is-on{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto}
.bk-hud-top{display:flex;align-items:baseline;justify-content:space-between;gap:14px;flex-wrap:wrap}
.bk-hud-title-wrap{min-width:0;flex:1 1 auto}
.bk-hud-cat{display:inline-block;font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#d9b36c;margin-bottom:2px}
.bk-hud-title{font-family:"Barlow Condensed",Teko,sans-serif;font-size:28px;font-weight:600;letter-spacing:.03em;line-height:1.05;color:#faf3e6;white-space:normal;overflow:visible;overflow-wrap:anywhere}
.bk-hud-sub{font-size:12px;color:#cbbba3;margin-top:2px;white-space:normal;overflow:visible;overflow-wrap:anywhere}
.bk-hud-pos{font-family:"Barlow Condensed",Teko,sans-serif;font-size:15px;letter-spacing:.1em;text-transform:uppercase;color:#c3ae8e;white-space:nowrap}
.bk-hud-keys{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;padding-top:9px;border-top:1px solid rgba(246,239,226,.12)}
.bk-key-btn{appearance:none;border:1px solid rgba(246,239,226,.16);background:rgba(255,248,236,.06);color:#efe4d2;border-radius:6px;padding:4px 9px;font-family:Montserrat,system-ui,sans-serif;font-size:11.5px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.bk-key-btn:hover{background:rgba(184,146,84,.22);border-color:rgba(184,146,84,.65)}
.bk-key-btn kbd{font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;font-weight:600;letter-spacing:.08em;background:rgba(184,146,84,.24);color:#f7e4bc;border:1px solid rgba(184,146,84,.5);border-radius:4px;padding:1px 6px;line-height:1.2}
.bk-key-nav{margin-right:auto;display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:#d6c7b0}
.bk-key-nav kbd{font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;font-weight:600;letter-spacing:.08em;background:rgba(255,248,236,.1);color:#f6efe2;border:1px solid rgba(246,239,226,.25);border-radius:4px;padding:1px 6px;line-height:1.2}

.bk-card-backdrop{position:fixed;inset:0;z-index:115;background:rgba(18,12,9,.72);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:20px}
.bk-card-backdrop[hidden]{display:none}
.bk-card{width:min(620px,100%);max-height:min(82vh,680px);display:flex;flex-direction:column;background:#f7f1e6;color:#231912;border:2px solid #b89254;border-radius:10px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;font-family:Montserrat,system-ui,sans-serif}
.bk-card-head{background:#231912;color:#f6efe2;padding:16px 20px;border-bottom:3px solid #b89254;display:flex;align-items:flex-start;justify-content:space-between;gap:14px}
.bk-card-kicker{font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:#d9b36c}
.bk-card-head h2{margin:2px 0 0;font-family:"Barlow Condensed",Teko,sans-serif;font-size:30px;font-weight:600;letter-spacing:.03em;line-height:1.05}
.bk-card-close{appearance:none;border:1px solid rgba(246,239,226,.35);background:transparent;color:#f6efe2;border-radius:6px;padding:5px 11px;font-family:"Barlow Condensed",Teko,sans-serif;font-size:15px;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
.bk-card-close:hover{background:rgba(246,239,226,.14)}
.bk-card-body{padding:18px 20px;overflow:auto;line-height:1.55;font-size:13.5px}
.bk-card-note{margin:0 0 14px;color:#4a3b2e}
.bk-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px;margin-top:10px}
.bk-card-chip{appearance:none;text-align:left;border:1px solid rgba(45,36,30,.2);background:#efe6d6;color:#231912;border-radius:6px;padding:8px 10px;font-family:Montserrat,system-ui,sans-serif;font-size:12.5px;font-weight:600;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.bk-card-chip:hover{background:#e3d2b5;border-color:#9e7438}
.bk-sel-pill{position:absolute;left:0;top:0;z-index:94;pointer-events:none;opacity:0;transition:opacity .18s ease;background:linear-gradient(#3a2a1c,#261b12);color:#ffe3a3;border:1.5px solid #d9b36c;border-radius:999px;padding:4px 12px 3px;font-family:"Barlow Condensed",Teko,sans-serif;font-size:17px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.45),0 0 0 1px rgba(255,226,160,.18)}
.bk-sel-pill.is-on{opacity:1}
.bk-card-chip small{display:block;font-weight:400;font-size:11px;color:#6b5542;margin-top:2px}
.bk-card-sec{margin-top:14px}
.bk-card-sec h3{margin:0 0 6px;font-family:"Barlow Condensed",Teko,sans-serif;font-size:18px;letter-spacing:.08em;text-transform:uppercase;color:#6b4623;border-bottom:1px solid rgba(107,70,35,.22);padding-bottom:3px}
.bk-card-list{margin:0;padding-left:18px}
.bk-card-list li{margin:3px 0}
.bk-card-fact{background:#efe6d6;border-left:4px solid #b89254;border-radius:0 6px 6px 0;padding:12px 14px;margin:10px 0}
.bk-card-fact strong{color:#231912}
.bk-card-foot{padding:12px 20px;background:#ece2d0;border-top:1px solid rgba(45,36,30,.14);display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap}
.bk-card-cta{appearance:none;border:1px solid #8a642e;background:#2b211a;color:#f6efe2;border-radius:6px;padding:8px 14px;font-family:"Barlow Condensed",Teko,sans-serif;font-size:16px;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
.bk-card-cta:hover{background:#423125}
`;

let styleInjected = false;
function ensureStyle(): void {
  if (styleInjected) return;
  styleInjected = true;
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}


/** Wrist centre of the sculpted hand, in hand-local coordinates (fingertip at origin, +Z toward the wrist). */
const WRIST_C = new THREE.Vector3(0.0225, -0.014, 0.2);

/**
 * Lighting-independent soft studio shading for the sculpted hand and sleeve. Key light from the upper left,
 * gentle fill, soft rim, all in view space, so the carving of fingers, knuckles and sleeve reads the same
 * wherever the hall's many scene lights happen to be.
 */
function sculptShadeMaterial(color: THREE.Color, _unused: number): THREE.ShaderMaterial {
  void _unused;
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color } },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vV);
        vec3 key = normalize(vec3(-0.45, 0.75, 0.55));
        vec3 fill = normalize(vec3(0.7, -0.2, 0.5));
        float kd = max(dot(n, key), 0.0);
        float fd = max(dot(n, fill), 0.0);
        float hemi = 0.5 + 0.5 * n.y;
        float shade = 0.40 + 0.46 * kd + 0.10 * fd + 0.08 * hemi;
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 col = uColor * shade + vec3(0.06, 0.05, 0.04) * rim * (1.0 - shade * 0.5);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const _armA = new THREE.Vector3();
const _armB = new THREE.Vector3();
const _armD = new THREE.Vector3();
const _armP = new THREE.Vector3();
const _armQ = new THREE.Quaternion();
const _armUp = new THREE.Vector3(0, 1, 0);
const _invHand = new THREE.Matrix4();

/** Place a unit cylinder (along +Y) between two points given in the parent's local space, with radius r. */
function placeLimb(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number): void {
  _armD.subVectors(b, a);
  const len = Math.max(_armD.length(), 1e-4);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  _armD.divideScalar(len);
  _armQ.setFromUnitVectors(_armUp, _armD);
  mesh.quaternion.copy(_armQ);
  // CylinderGeometry: radiusTop at +Y (b end), radiusBottom at -Y (a end)
  mesh.scale.set((r0 + r1) / 2, len, (r0 + r1) / 2 * 0.86);
  void r1;
}

/**
 * Lay out forearm, elbow and upper arm as a proper chain.
 *  - wrist stays attached to the hand (fixed local point)
 *  - elbow bends only the natural way: it drops below and swings outside (viewer's right) of the
 *    shoulder->wrist line, never upward or inward across the body
 *  - upper arm continues from the elbow down/right past the shoulder and leaves the frame at the
 *    lower-right edge, like the viewer's own arm
 * All in world space, then converted into the hand group's local space.
 */
function layoutArm(
  handGroup: THREE.Group,
  camera: THREE.PerspectiveCamera,
  shoulder: THREE.Vector3,
  camRight: THREE.Vector3,
  camUp: THREE.Vector3,
): void {
  const forearm = handGroup.getObjectByName("bookcase-arm-forearm");
  const upper = handGroup.getObjectByName("bookcase-arm-upper");
  const elbow = handGroup.getObjectByName("bookcase-arm-elbow");
  if (!forearm || !upper || !elbow) return;
  handGroup.updateMatrixWorld(true);
  const wristW = WRIST_C.clone().applyMatrix4(handGroup.matrixWorld);

  // Shoulder of the viewer: lower right, close to the camera, below the bottom edge.
  const S = shoulder;
  const W = wristW;
  const L1 = 0.3; // upper arm
  const L2 = 0.27; // forearm (elbow -> wrist)
  const axis = _armA.subVectors(S, W);
  let d = axis.length();
  if (d < 1e-4) return;
  axis.divideScalar(d);
  // Pole: down and to the viewer's right, perpendicular to the shoulder-wrist axis
  const pole = _armP.copy(camUp).multiplyScalar(-0.8).addScaledVector(camRight, 0.85);
  pole.addScaledVector(axis, -pole.dot(axis));
  if (pole.lengthSq() < 1e-6) pole.copy(camUp).multiplyScalar(-1);
  pole.normalize();

  let l1 = L1, l2 = L2;
  const reach = l1 + l2;
  if (d > reach * 0.985) {
    const k = (d / 0.985) / reach;
    l1 *= k;
    l2 *= k;
  }
  d = Math.max(d, Math.abs(l1 - l2) + 1e-3);
  const x = (l2 * l2 - l1 * l1 + d * d) / (2 * d); // from wrist toward shoulder
  const h = Math.sqrt(Math.max(0, l2 * l2 - x * x));
  const E = W.clone().addScaledVector(axis, x).addScaledVector(pole, h);

  // Upper arm continues past the shoulder, down and to the right, out of frame.
  const dirUpper = _armB.subVectors(S, E);
  if (dirUpper.lengthSq() < 1e-8) dirUpper.copy(camUp).multiplyScalar(-1);
  dirUpper.normalize();
  const end = S.clone().addScaledVector(dirUpper, 0.42).addScaledVector(camUp, -0.12).addScaledVector(camRight, 0.08);

  _invHand.copy(handGroup.matrixWorld).invert();
  const wL = W.clone().applyMatrix4(_invHand);
  const eL = E.clone().applyMatrix4(_invHand);
  const endL = end.applyMatrix4(_invHand);
  placeLimb(forearm, eL, wL, 0.036, 0.0265);
  placeLimb(upper, endL, eL, 0.05, 0.038);
  elbow.position.copy(eL);
  elbow.scale.set(0.037, 0.035, 0.034);
}

/**
 * Sculptural museum-style right hand, relaxed pointing pose, seen from the back.
 * Built as ONE smooth mesh via implicit surfaces (smooth-union of tapered capsules and ellipsoids)
 * polygonised with marching cubes, so palm, fingers, thumb and wrist flow together with no seams,
 * no stacked cylinders and no ball joints.
 * Origin (0, 0, 0) is the tip of the extended index finger; +Z runs back toward the wrist,
 * +Y is the back of the hand, +X is the pinky side.
 */
function buildReachingHand(): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  group.name = "bookcase-reaching-hand";
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  type V3 = [number, number, number];
  type Prim =
    | { kind: "cap"; a: V3; b: V3; ra: number; rb: number; flat: number; k: number }
    | { kind: "ell"; c: V3; r: V3; k: number };
  const prims: Prim[] = [];
  const cap = (a: V3, b: V3, ra: number, rb: number, flat = 1, k = 0.006) => prims.push({ kind: "cap", a, b, ra, rb, flat, k });
  const ell = (c: V3, r: V3, k = 0.006) => prims.push({ kind: "ell", c, r, k });

  // Index finger, extended toward the spine with a very slight natural bend (a touch fuller than before)
  cap([0, 0.0, 0.004], [0.0005, 0.001, 0.04], 0.0072, 0.0082, 0.9, 0.004);
  cap([0.0005, 0.001, 0.04], [0.001, 0.0, 0.086], 0.0082, 0.0094, 0.9, 0.005);

  // Middle, ring, pinky: relaxed and curled down into the palm (fingertips tuck under, toward the wrist),
  // so from the back of the hand you see three knuckles and the rounded backs of the curled fingers.
  const curled = [
    { x: 0.0205, r: 0.0082, L: 1.0 },
    { x: 0.0375, r: 0.0077, L: 0.93 },
    { x: 0.0525, r: 0.0067, L: 0.82 },
  ];
  for (const f of curled) {
    const z0 = 0.088;
    cap([f.x, -0.001, z0], [f.x, -0.004, z0 - 0.026 * f.L], f.r, f.r * 0.95, 0.95, 0.0045);
    cap([f.x, -0.004, z0 - 0.026 * f.L], [f.x, -0.024, z0 - 0.036 * f.L], f.r * 0.95, f.r * 0.88, 0.95, 0.004);
    cap([f.x, -0.024, z0 - 0.036 * f.L], [f.x, -0.036, z0 - 0.012 * f.L], f.r * 0.88, f.r * 0.78, 0.95, 0.004);
  }

  // Knuckle ridge
  ell([0.026, -0.004, 0.091], [0.036, 0.0115, 0.014], 0.006);
  // Palm: broad, softly rounded, slightly thicker at the heel
  ell([0.023, -0.011, 0.132], [0.04, 0.0155, 0.05], 0.008);
  // Thenar eminence at the thumb base
  ell([-0.004, -0.014, 0.146], [0.017, 0.0135, 0.03], 0.007);
  // Thumb: relaxed, lying along the curled middle finger on the palm side (not sticking out forward
  // beside the index finger, which read as a second pointing finger / claw)
  cap([-0.011, -0.014, 0.15], [-0.03, -0.021, 0.122], 0.011, 0.0094, 0.92, 0.006);
  cap([-0.03, -0.021, 0.122], [-0.02, -0.033, 0.094], 0.0094, 0.0078, 0.92, 0.0045);
  // Wrist
  cap([0.022, -0.013, 0.165], [0.023, -0.015, 0.222], 0.024, 0.0215, 0.76, 0.008);

  const smin = (a: number, b: number, k: number) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };
  const sdPrim = (p: Prim, x: number, y: number, z: number): number => {
    if (p.kind === "ell") {
      const dx = (x - p.c[0]) / p.r[0], dy = (y - p.c[1]) / p.r[1], dz = (z - p.c[2]) / p.r[2];
      const k0 = Math.hypot(dx, dy, dz);
      const k1 = Math.hypot(dx / p.r[0], dy / p.r[1], dz / p.r[2]);
      return k1 === 0 ? -Math.min(...p.r) : (k0 * (k0 - 1)) / k1;
    }
    // tapered capsule, flattened along Y
    const yy = y / p.flat;
    const pax = p.a[0], pay = p.a[1] / p.flat, paz = p.a[2];
    const bax = p.b[0] - pax, bay = p.b[1] / p.flat - pay, baz = p.b[2] - paz;
    const pax2 = x - pax, pay2 = yy - pay, paz2 = z - paz;
    let h = (pax2 * bax + pay2 * bay + paz2 * baz) / (bax * bax + bay * bay + baz * baz);
    h = Math.max(0, Math.min(1, h));
    const dx = pax2 - bax * h, dy = pay2 - bay * h, dz = paz2 - baz * h;
    return Math.hypot(dx, dy, dz) - (p.ra + (p.rb - p.ra) * h);
  };
  const field = (x: number, y: number, z: number) => {
    let d = 1e9;
    for (const p of prims) d = smin(d, sdPrim(p, x, y, z), p.k);
    return d;
  };

  // Marching cubes over a padded bounding box
  const min: V3 = [-0.06, -0.075, -0.02];
  const max: V3 = [0.085, 0.035, 0.235];
  const cell = 0.0022;
  const nx = Math.ceil((max[0] - min[0]) / cell), ny = Math.ceil((max[1] - min[1]) / cell), nz = Math.ceil((max[2] - min[2]) / cell);
  const sx = nx + 1, sy = ny + 1;
  const vals = new Float32Array(sx * sy * (nz + 1));
  const vid = (i: number, j: number, k: number) => (k * sy + j) * sx + i;
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    vals[vid(i, j, k)] = field(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  }
  const positions: number[] = [];
  const indices: number[] = [];
  function indicesPush(poly: number[], flip: boolean) {
    if (!flip) indices.push(poly[0], poly[1], poly[2]);
    else indices.push(poly[0], poly[2], poly[1]);
  }
  const edgeVerts = new Map<string, number>();
  const corner = (i: number, j: number, k: number, c: number): V3 => [
    min[0] + (i + (c & 1 ? 1 : 0)) * cell,
    min[1] + (j + ((c >> 1) & 1 ? 1 : 0)) * cell,
    min[2] + (k + ((c >> 2) & 1 ? 1 : 0)) * cell,
  ];
  const cornerVal = (i: number, j: number, k: number, c: number) => vals[vid(i + (c & 1 ? 1 : 0), j + ((c >> 1) & 1 ? 1 : 0), k + ((c >> 2) & 1 ? 1 : 0))];
  const vertOnEdge = (i: number, j: number, k: number, c0: number, c1: number) => {
    // canonical edge key by global coordinates (works for all cube & tetrahedral diagonal edges)
    const p0 = corner(i, j, k, c0), p1 = corner(i, j, k, c1);
    const gk = [p0, p1].map((p) => p.map((v) => Math.round(v * 1e5)).join("_")).sort().join("|");
    const got = edgeVerts.get(gk);
    if (got !== undefined) return got;
    const v0 = cornerVal(i, j, k, c0), v1 = cornerVal(i, j, k, c1);
    const t = Math.abs(v1 - v0) < 1e-12 ? 0.5 : v0 / (v0 - v1);
    const idx = positions.length / 3;
    positions.push(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t);
    edgeVerts.set(gk, idx);
    return idx;
  };
  // Tetrahedral decomposition (6 tets) keeps the surface manifold and simple
  const tets: number[][] = [
    [0, 1, 3, 7], [0, 3, 2, 7], [0, 2, 6, 7], [0, 6, 4, 7], [0, 4, 5, 7], [0, 5, 1, 7],
  ];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    for (const tet of tets) {
      const inside = tet.filter((c) => cornerVal(i, j, k, c) < 0);
      const outside = tet.filter((c) => cornerVal(i, j, k, c) >= 0);
      if (inside.length === 0 || inside.length === 4) continue;
      const tri = (a: number, b: number, c: number) => { positions.push(); positions.pop(); void a; void b; void c; };
      void tri;
      const polys: number[][] = [];
      if (inside.length === 1 || outside.length === 1) {
        const single = inside.length === 1 ? inside[0] : outside[0];
        const others = inside.length === 1 ? outside : inside;
        polys.push(others.map((o) => vertOnEdge(i, j, k, single, o)));
      } else {
        const [a, b] = inside, [c, d] = outside;
        const ac = vertOnEdge(i, j, k, a, c);
        const ad = vertOnEdge(i, j, k, a, d);
        const bc = vertOnEdge(i, j, k, b, c);
        const bd = vertOnEdge(i, j, k, b, d);
        polys.push([ac, ad, bd], [ac, bd, bc]);
      }
      for (const poly of polys) {
        // orient using gradient
        const P = (n: number): V3 => [positions[n * 3], positions[n * 3 + 1], positions[n * 3 + 2]];
        const [p0, p1, p2] = [P(poly[0]), P(poly[1]), P(poly[2])];
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        const nrm: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const cx = (p0[0] + p1[0] + p2[0]) / 3, cy = (p0[1] + p1[1] + p2[1]) / 3, cz = (p0[2] + p1[2] + p2[2]) / 3;
        const e = 0.0008;
        const gx = field(cx + e, cy, cz) - field(cx - e, cy, cz);
        const gy = field(cx, cy + e, cz) - field(cx, cy - e, cz);
        const gz = field(cx, cy, cz + e) - field(cx, cy, cz - e);
        const flip = nrm[0] * gx + nrm[1] * gy + nrm[2] * gz < 0;
        indicesPush(poly, flip);
      }
    }
  }
  const handGeo = new THREE.BufferGeometry();
  handGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  handGeo.setIndex(indices);
  handGeo.computeVertexNormals();
  geos.push(handGeo);
  // Self-shaded sculpted stone: the hall scene carries several strong hemisphere/directional/spot lights plus a
  // bright environment map (added for the bronze, wooden figures and host), which clipped this lit standard
  // material to flat white (pixel values ~254) and erased every finger and knuckle. Shade it ourselves instead.
  const skinMat = sculptShadeMaterial(new THREE.Color(0xd9c3a6), 0.0);
  const cuffMat = sculptShadeMaterial(new THREE.Color(0xe6dccb), 0.0);
  const sleeveMat = sculptShadeMaterial(new THREE.Color(0x2e2823), 0.0);
  mats.push(skinMat);
  group.add(new THREE.Mesh(handGeo, skinMat));

  // Tailored dark sleeve with a slim ivory shirt cuff. The arm is no longer one rigid straight tube aimed at an
  // invisible shoulder: it is a real chain wrist -> forearm -> elbow -> upper arm -> shoulder, laid out every
  // frame by layoutArm() with a natural, always-forward elbow bend, and the upper arm runs off the lower-right
  // edge of the view toward the viewer's own shoulder.
  mats.push(cuffMat, sleeveMat);
  const cuffGeo = new THREE.CylinderGeometry(0.0252, 0.0242, 0.03, 28, 1, false);
  geos.push(cuffGeo);
  const cuff = new THREE.Mesh(cuffGeo, cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.scale.z = 0.82;
  cuff.position.set(WRIST_C.x, WRIST_C.y, 0.216);
  group.add(cuff);

  // Limb segments are unit cylinders (radius 1, length 1, along +Y) scaled/oriented per frame.
  const limbGeo = new THREE.CylinderGeometry(1, 1, 1, 28, 1, false);
  const jointGeo = new THREE.SphereGeometry(1, 24, 16);
  geos.push(limbGeo, jointGeo);
  const mkLimb = (name: string) => {
    const m = new THREE.Mesh(limbGeo, sleeveMat);
    m.name = name;
    m.matrixAutoUpdate = true;
    group.add(m);
    return m;
  };
  const forearm = mkLimb("bookcase-arm-forearm");
  const upperArm = mkLimb("bookcase-arm-upper");
  const elbow = new THREE.Mesh(jointGeo, sleeveMat);
  elbow.name = "bookcase-arm-elbow";
  group.add(elbow);

  group.traverse((o) => { o.raycast = () => {}; });
  group.visible = false;
  return {
    group,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function createBookcaseBrowser(deps: BookcaseBrowserDeps): BookcaseBrowserController {
  ensureStyle();
  const { scene, camera, container, bookcase, onExit, getPose, exitPointerLock, isOtherOverlayOpen } = deps;

  // Index slots by row, sorted left-to-right (localX ascending)
  const rowsMap = new Map<number, BookSlot[]>();
  for (const s of bookcase.slots) {
    let arr = rowsMap.get(s.row);
    if (!arr) {
      arr = [];
      rowsMap.set(s.row, arr);
    }
    arr.push(s);
  }
  const rowKeys = [...rowsMap.keys()].sort((a, b) => a - b);
  for (const k of rowKeys) rowsMap.get(k)!.sort((a, b) => a.localX - b.localX);

  // 3D reaching hand
  const hand = buildReachingHand();
  scene.add(hand.group);

  // Crisp warm-gold / satin-brass highlight frame around the selected spine (solid bars, clearly visible)
  const selMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, depthTest: true });
  const selFrame = new THREE.Group();
  {
    const t = 0.0075;
    const bar = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.006), selMat);
      m.position.set(x, y, 0);
      m.raycast = () => {};
      selFrame.add(m);
    };
    bar(1 + t, t, 0, 0.5);
    bar(1 + t, t, 0, -0.5);
    bar(t, 1 + t, -0.5, 0);
    bar(t, 1 + t, 0.5, 0);
  }
  selFrame.visible = false;
  selFrame.raycast = () => {};
  bookcase.shelfGroup.add(selFrame);

  // HUD bar
  const hud = document.createElement("div");
  const selPill = document.createElement("div");
  selPill.className = "bk-sel-pill";
  container.appendChild(selPill);
  const pillVec = new THREE.Vector3();
  function updateSelPill(slot: BookSlot): void {
    if (!active || isChildModalOpen()) {
      selPill.classList.remove("is-on");
      return;
    }
    pillVec.set(slot.localX, slot.mesh.position.y + slot.height / 2 + 0.045, slot.mesh.position.z + slot.depth / 2);
    bookcase.shelfGroup.localToWorld(pillVec);
    pillVec.project(camera);
    const rect = container.getBoundingClientRect();
    const x = ((pillVec.x + 1) / 2) * rect.width;
    const y = ((1 - pillVec.y) / 2) * rect.height;
    selPill.textContent = slot.volume.spineTitle;
    selPill.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    selPill.classList.add("is-on");
  }

  hud.className = "bk-hud";
  hud.setAttribute("role", "region");
  hud.setAttribute("aria-label", "Bookcase browser");
  hud.innerHTML = `
    <div class="bk-hud-top">
      <div class="bk-hud-title-wrap">
        <div class="bk-hud-cat" data-bk-cat></div>
        <div class="bk-hud-title" data-bk-title></div>
        <div class="bk-hud-sub" data-bk-sub></div>
      </div>
      <div class="bk-hud-pos" data-bk-pos></div>
    </div>
    <div class="bk-hud-keys">
      <span class="bk-key-nav"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Navigate Shelves</span>
      <button type="button" class="bk-key-btn" data-bk-open><kbd>ENTER</kbd> Open Book</button>
      <button type="button" class="bk-key-btn" data-bk-search><kbd>TAB</kbd> Search Bar</button>
      <button type="button" class="bk-key-btn" data-bk-exit><kbd>ESC</kbd> / <kbd>Q</kbd> Exit</button>
    </div>
  `;
  container.appendChild(hud);

  const hudCat = hud.querySelector<HTMLElement>("[data-bk-cat]")!;
  const hudTitle = hud.querySelector<HTMLElement>("[data-bk-title]")!;
  const hudSub = hud.querySelector<HTMLElement>("[data-bk-sub]")!;
  const hudPos = hud.querySelector<HTMLElement>("[data-bk-pos]")!;

  // Archival volume card modal (for Conference, College Season, Tournament, and Record Series volumes)
  const cardBackdrop = document.createElement("div");
  cardBackdrop.className = "bk-card-backdrop";
  cardBackdrop.hidden = true;
  cardBackdrop.innerHTML = `
    <div class="bk-card" role="dialog" aria-modal="true" aria-labelledby="bk-card-title">
      <div class="bk-card-head">
        <div>
          <div class="bk-card-kicker" data-card-kicker></div>
          <h2 id="bk-card-title" data-card-title></h2>
        </div>
        <button type="button" class="bk-card-close" data-card-close>Close</button>
      </div>
      <div class="bk-card-body" data-card-body></div>
      <div class="bk-card-foot" data-card-foot></div>
    </div>
  `;
  container.appendChild(cardBackdrop);

  const cardKicker = cardBackdrop.querySelector<HTMLElement>("[data-card-kicker]")!;
  const cardTitle = cardBackdrop.querySelector<HTMLElement>("[data-card-title]")!;
  const cardBody = cardBackdrop.querySelector<HTMLElement>("[data-card-body]")!;
  const cardFoot = cardBackdrop.querySelector<HTMLElement>("[data-card-foot]")!;

  let active = false;
  let cardOpen = false;
  let selectedIndex = 0;
  let savedPose: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  let handExtend = 0; // 0 = retracted, 1 = extended
  const animatedSlots = new Set<number>();

  const camTargetPos = new THREE.Vector3();
  const camTargetLook = new THREE.Vector3();
  const camCurLook = new THREE.Vector3();
  const handCurTip = new THREE.Vector3();
  const handTargetTip = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const tmpShoulder = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();

  const isChildModalOpen = () => cardOpen || isCollegeBookOpen() || isChampionsOpen() || isIntlSoccerOpen() || isLibrarySearchOpen();

  function updateHud(): void {
    const slot = bookcase.slots[selectedIndex];
    if (!slot) return;
    const v = slot.volume;
    hudCat.textContent = v.category;
    hudTitle.textContent = v.title;
    hudSub.textContent = v.subtitle ?? "";
    hudPos.textContent = `Shelf ${slot.row + 1} · Vol ${selectedIndex + 1} / ${bookcase.slots.length}`;
  }

  function selectByIndex(idx: number): void {
    if (!bookcase.slots.length) return;
    const clamped = Math.max(0, Math.min(bookcase.slots.length - 1, idx));
    animatedSlots.add(selectedIndex);
    selectedIndex = clamped;
    animatedSlots.add(selectedIndex);
    updateHud();
  }

  function pickInitialSlot(): number {
    // Pick the eye-level slot (prefer row 3 or 2) closest to where the visitor is currently standing/looking
    const localCam = camera.position.clone();
    bookcase.shelfGroup.worldToLocal(localCam);
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < bookcase.slots.length; i++) {
      const s = bookcase.slots[i];
      const dx = s.localX - localCam.x;
      const dy = (s.localY - 1.56) * 1.4;
      const score = dx * dx + dy * dy;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function moveSelection(dir: "up" | "down" | "left" | "right"): void {
    const cur = bookcase.slots[selectedIndex];
    if (!cur) return;
    const rowArr = rowsMap.get(cur.row) ?? [];
    const posInRow = rowArr.indexOf(cur);

    if (dir === "left") {
      if (posInRow > 0) selectByIndex(rowArr[posInRow - 1].index);
      return;
    }
    if (dir === "right") {
      if (posInRow >= 0 && posInRow < rowArr.length - 1) selectByIndex(rowArr[posInRow + 1].index);
      return;
    }

    const curRowPos = rowKeys.indexOf(cur.row);
    const step = dir === "up" ? 1 : -1;
    for (let ri = curRowPos + step; ri >= 0 && ri < rowKeys.length; ri += step) {
      const targetRow = rowsMap.get(rowKeys[ri]);
      if (!targetRow || !targetRow.length) continue;
      let best = targetRow[0];
      let bestDx = Math.abs(best.localX - cur.localX);
      for (const cand of targetRow) {
        const dx = Math.abs(cand.localX - cur.localX);
        if (dx < bestDx) {
          bestDx = dx;
          best = cand;
        }
      }
      selectByIndex(best.index);
      return;
    }
  }

  function closeVolumeCard(): void {
    if (!cardOpen) return;
    cardOpen = false;
    cardBackdrop.hidden = true;
  }

  function openVolumeCard(vol: BookVolume): void {
    cardOpen = true;
    cardBackdrop.hidden = false;
    cardKicker.textContent = vol.category;
    cardTitle.textContent = vol.title;
    cardBody.innerHTML = '<p class="bk-card-note">Opening archival record…</p>';
    cardFoot.innerHTML = '<button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>';

    if (vol.kind === "tournament" && vol.tournamentId !== undefined && vol.tournamentEntryIndex !== undefined) {
      const tourn = TOURNAMENTS.find((t) => t.id === vol.tournamentId);
      const entry = tourn?.entries[vol.tournamentEntryIndex];
      if (tourn && entry) {
        cardBody.innerHTML = `
          <p class="bk-card-note">${esc(tourn.name)}</p>
          <div class="bk-card-fact">
            <div><strong>Edition:</strong> ${esc(entry.season ?? String(entry.year))}${entry.league ? " (" + esc(entry.league) + ")" : ""}</div>
            <div><strong>Champion:</strong> ${esc(entry.winner)}</div>
            <div><strong>Championship Goalkeeper:</strong> ${esc(entry.goalkeeper)}</div>
            ${entry.finalNote ? `<div><strong>Final Note:</strong> ${esc(entry.finalNote)}</div>` : ""}
          </div>
        `;
        cardFoot.innerHTML = `
          <button type="button" class="bk-card-cta" data-open-champions="${esc(tourn.id)}">Open Full ${esc(vol.category)}</button>
          <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
        `;
      }
      return;
    }

    if (vol.kind === "conference" && vol.conference) {
      const confName = vol.conference;
      loadCollegeBookData()
        .then((d) => {
          if (!cardOpen) return;
          const matches = d.schools.filter((s) => s.conference === confName);
          cardBody.innerHTML = `
            <p class="bk-card-note">Real programs listed under <strong>${esc(confName)}</strong> in the Women's College Goalkeepers Yearbook (${matches.length} ${matches.length === 1 ? "school" : "schools"}). Select any school to open its yearbook pages:</p>
            <div class="bk-card-grid">
              ${matches
                .map(
                  (s) =>
                    `<button type="button" class="bk-card-chip" data-open-school="${esc(s.name)}">${esc(s.name)}</button>`,
                )
                .join("")}
            </div>
          `;
          cardFoot.innerHTML = `
            <button type="button" class="bk-card-cta" data-open-search>Search All Schools</button>
            <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
          `;
        })
        .catch(() => {
          if (cardOpen) cardBody.innerHTML = '<p class="bk-card-note">Could not load conference records right now.</p>';
        });
      return;
    }

    if (vol.kind === "college-season" && vol.seasonYear) {
      const yr = vol.seasonYear;
      loadCollegeBookData()
        .then((d) => {
          if (!cardOpen) return;
          const sectionsHtml: string[] = [];
          for (const sec of d.archives.sections) {
            const row = sec.years.find((y) => y.year === yr);
            if (!row) continue;
            const items: string[] = [];
            for (const col of sec.columns) {
              const entries = row[col.key] as Array<{ name: string; school?: string }> | undefined;
              if (!entries?.length) continue;
              const formatted = entries.map((e) => (e.school ? `${e.name} (${e.school})` : e.name)).join(", ");
              items.push(`<li><strong>${esc(col.label)}:</strong> ${esc(formatted)}</li>`);
            }
            if (items.length) {
              sectionsHtml.push(`<div class="bk-card-sec"><h3>${esc(sec.title)}</h3><ul class="bk-card-list">${items.join("")}</ul></div>`);
            }
          }
          cardBody.innerHTML = sectionsHtml.length
            ? `<p class="bk-card-note">Recorded goalkeeper honors from the <strong>${yr}</strong> Women's College Goalkeepers Archive:</p>${sectionsHtml.join("")}`
            : `<p class="bk-card-note">No archive honors are currently cataloged for ${yr} in the Women's College Goalkeepers Yearbook.</p>`;
          cardFoot.innerHTML = `
            <button type="button" class="bk-card-cta" data-open-archive="allAmerica">Open College Archives</button>
            <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
          `;
        })
        .catch(() => {
          if (cardOpen) cardBody.innerHTML = '<p class="bk-card-note">Could not load season archive right now.</p>';
        });
      return;
    }

    // Verified historical record series (NAIA, WSL, NCAA D-II, NCAA D-III)
    const seriesNotes: Record<string, string> = {
      naia: "NAIA Women's Soccer National Championship archival volume (championship era established 1984). Individual goalkeeper logs for this series are part of the ongoing Everybody Soccer research index.",
      wsl: "FA Women's Super League seasonal reference volume (England's top-flight women's division, established 2011). Explore club & international records in the Research Library archives.",
      "ncaa-d2": "NCAA Division II Women's Soccer seasonal reference volume (championship established 1988). Use the College Yearbook Search to look up individual programs and goalkeepers.",
      "ncaa-d3": "NCAA Division III Women's Soccer seasonal reference volume (championship established 1986). Use the College Yearbook Search to look up individual programs and goalkeepers.",
      bundesliga: "Frauen-Bundesliga seasonal reference volume (Germany's top-flight women's division, established 1990).",
      d1f: "Division 1 Féminine / Première Ligue seasonal reference volume (France's top-flight women's division, established 1974).",
      damallsvenskan: "Damallsvenskan seasonal reference volume (Sweden's top-flight women's division, established 1988).",
      nadeshiko: "Japan top-flight women's league seasonal reference volume (Nadeshiko League / WE League, established 1989).",
      alw: "A-League Women / W-League seasonal reference volume (Australia's top-flight women's division, established 2008).",
      ligaf: "Liga F / Primera División Femenina seasonal reference volume (Spain's top-flight women's division, established 1988).",
      seriea: "Serie A Femminile seasonal reference volume (Italy's top-flight women's division, established 1968).",
      algarve: "Algarve Cup international invitational tournament archival volume (1994–2022).",
      shebelieves: "SheBelieves Cup international invitational tournament archival volume (established 2016).",
    };
    cardBody.innerHTML = `
      <div class="bk-card-fact">
        <div><strong>Volume:</strong> ${esc(vol.title)}</div>
        <div><strong>Series:</strong> ${esc(vol.subtitle ?? vol.category)}</div>
      </div>
      <p class="bk-card-note">${esc(seriesNotes[vol.series ?? ""] ?? "Archival reference volume in the Research Library collection.")}</p>
    `;
    cardFoot.innerHTML = `
      <button type="button" class="bk-card-cta" data-open-search>Search College Yearbook</button>
      <button type="button" class="bk-card-cta" data-open-intl>International Archives</button>
      <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
    `;
  }

  function openSelected(): void {
    if (!active || isChildModalOpen()) return;
    const slot = bookcase.slots[selectedIndex];
    if (!slot) return;
    const v = slot.volume;
    if (v.kind === "nation" && v.nation) {
      // Research Library nation volume: open the Int'l Matches screen straight on the Teams tab for this nation.
      openIntlSoccer({ team: v.nation });
    } else if (v.kind === "school" && v.schoolName) {
      openCollegeBook({ school: v.schoolName });
    } else if (v.kind === "award" && v.archiveSectionId) {
      openCollegeBook({ archiveSection: v.archiveSectionId });
    } else {
      openVolumeCard(v);
    }
  }

  function openSearch(): void {
    if (!active) return;
    closeVolumeCard();
    openCollegeBook({ focusSearch: true });
  }

  function enter(): void {
    if (active) return;
    active = true;
    exitPointerLock();
    const pose = getPose();
    savedPose = { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch };
    selectedIndex = pickInitialSlot();
    animatedSlots.add(selectedIndex);
    updateHud();

    // Seed camera look and hand position cleanly on enter
    const slot = bookcase.slots[selectedIndex];
    if (slot) {
      camCurLook.copy(slot.worldPos);
      handCurTip.copy(slot.worldPos).addScaledVector(bookcase.normalWorld, 0.25);
      handCurTip.y -= 0.25;
    }
    hud.classList.add("is-on");
  }

  function exit(): void {
    if (!active) return;
    closeVolumeCard();
    active = false;
    hud.classList.remove("is-on");
    selFrame.visible = false;
    selPill.classList.remove("is-on");
    animatedSlots.add(selectedIndex);
    if (savedPose) {
      onExit(savedPose);
      savedPose = null;
    }
  }

  // HUD button clicks
  hud.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-bk-open]")) openSelected();
    else if (t.closest("[data-bk-search]")) openSearch();
    else if (t.closest("[data-bk-exit]")) exit();
  });

  // Archival volume card clicks
  cardBackdrop.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === cardBackdrop || t.closest("[data-card-close]") || t.closest("[data-card-close-btn]")) {
      closeVolumeCard();
      return;
    }
    const schoolBtn = t.closest<HTMLElement>("[data-open-school]");
    if (schoolBtn?.dataset.openSchool) {
      closeVolumeCard();
      openCollegeBook({ school: schoolBtn.dataset.openSchool });
      return;
    }
    const archBtn = t.closest<HTMLElement>("[data-open-archive]");
    if (archBtn?.dataset.openArchive) {
      closeVolumeCard();
      openCollegeBook({ archiveSection: archBtn.dataset.openArchive });
      return;
    }
    const champBtn = t.closest<HTMLElement>("[data-open-champions]");
    if (champBtn?.dataset.openChampions) {
      closeVolumeCard();
      openChampions(champBtn.dataset.openChampions);
      return;
    }
    if (t.closest("[data-open-search]")) {
      openSearch();
      return;
    }
    if (t.closest("[data-open-intl]")) {
      closeVolumeCard();
      openIntlSoccer();
      return;
    }
  });

  // Keyboard navigation in capture phase so WASD / Tab / Enter / Esc never leak to hall movement
  const onKeyDown = (event: KeyboardEvent) => {
    if (!active) return;
    if (cardOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeVolumeCard();
      }
      return;
    }
    if (isChildModalOpen() || isOtherOverlayOpen()) return;

    const key = event.key.toLowerCase();
    if (event.key === "Tab") {
      event.preventDefault();
      event.stopImmediatePropagation();
      openSearch();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      exit();
      return;
    }
    if (event.key === "Enter") {
      if (event.repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openSelected();
      return;
    }
    if (key === "w" || event.key === "ArrowUp") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("up");
      return;
    }
    if (key === "s" || event.key === "ArrowDown") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("down");
      return;
    }
    if (key === "a" || event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("left");
      return;
    }
    if (key === "d" || event.key === "ArrowRight") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("right");
      return;
    }
  };
  window.addEventListener("keydown", onKeyDown, true);

  function update(dt: number, tSec: number): void {
    const smooth = 1 - Math.exp(-dt * 11);
    const camSmooth = 1 - Math.exp(-dt * 7.5);

    // 1. Animate pulled-out book(s)
    for (const idx of [...animatedSlots]) {
      const s = bookcase.slots[idx];
      if (!s) {
        animatedSlots.delete(idx);
        continue;
      }
      const isSel = active && idx === selectedIndex;
      const targetZ = s.baseZ + (isSel ? 0.125 : 0);
      // Slight forward tip from the top edge, like a book being eased out of the shelf
      const targetTilt = isSel ? 0.11 : 0;
      s.mesh.position.z += (targetZ - s.mesh.position.z) * smooth;
      s.mesh.rotation.x += (targetTilt - s.mesh.rotation.x) * smooth;
      if (Math.abs(targetZ - s.mesh.position.z) < 0.0005 && Math.abs(targetTilt - s.mesh.rotation.x) < 0.0008) {
        s.mesh.position.z = targetZ;
        s.mesh.rotation.x = targetTilt;
        if (!isSel) animatedSlots.delete(idx);
      }
    }

    // 1b. Brighten the selected spine and gently dim the other spines while browsing
    {
      const k = 1 - Math.exp(-dt * 8);
      for (const sl of bookcase.slots) {
        const m = sl.mesh.material as THREE.MeshStandardMaterial;
        const target = !active ? 1 : sl.index === selectedIndex ? 1.0 : 0.62;
        const cur = m.color.r;
        const next = Math.abs(target - cur) < 0.003 ? target : cur + (target - cur) * k;
        if (next !== cur) m.color.setScalar(next);
        if (active && sl.index === selectedIndex) {
          m.emissive.setHex(0xc99a4a);
          m.emissiveIntensity = 0.22;
        } else if (m.emissiveIntensity !== 0) {
          m.emissiveIntensity = 0;
        }
      }
    }

    // 2. Hand extension / retraction
    const targetExt = active && !isChildModalOpen() ? 1 : 0;
    handExtend += (targetExt - handExtend) * (1 - Math.exp(-dt * 9));
    if (Math.abs(targetExt - handExtend) < 0.002) handExtend = targetExt;

    const slot = bookcase.slots[selectedIndex];
    if (!active || !slot) {
      hand.group.visible = handExtend > 0.02;
      selFrame.visible = false;
      if (hand.group.visible) {
        camera.updateMatrixWorld();
        tmpRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        tmpUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
        layoutArm(hand.group, camera, tmpShoulder, tmpRight, tmpUp);
      }
      return;
    }

    // 3. Smoothly frame camera on selected book at comfortable reading distance
    const halfW = bookcase.totalW / 2;
    const clampedLocalX = Math.max(-halfW + 0.72, Math.min(halfW - 0.72, slot.localX));
    const clampedLocalY = Math.max(0.78, Math.min(2.24, slot.localY + 0.03));
    const readDist = 1.24;

    camTargetPos.set(clampedLocalX, clampedLocalY, readDist);
    bookcase.shelfGroup.localToWorld(camTargetPos);

    camTargetLook.set(slot.localX + 0.03, slot.localY - 0.02, slot.baseZ + slot.depth / 2 + 0.055);
    bookcase.shelfGroup.localToWorld(camTargetLook);

    camera.position.lerp(camTargetPos, camSmooth);
    camCurLook.lerp(camTargetLook, camSmooth);
    camera.lookAt(camCurLook);

    // 4. Update subtle brass selection frame around the pulled-out spine
    selFrame.visible = !isChildModalOpen();
    selFrame.scale.set(slot.width + 0.012, slot.height + 0.012, 1);
    selFrame.position.set(slot.localX, slot.mesh.position.y, slot.mesh.position.z + slot.depth / 2 + 0.006);
    selFrame.rotation.x = slot.mesh.rotation.x;
    selMat.opacity = 0.86 + 0.14 * Math.sin(tSec * 4.2);
    updateSelPill(slot);

    // 5. Position & orient 3D reaching hand from lower-right foreground pointing at the spine
    hand.group.visible = handExtend > 0.01;
    if (hand.group.visible) {
      // Target point right in front of the selected book's spine (slightly below center so title stays legible!)
      handTargetTip.set(
        slot.localX + slot.width * 0.15,
        slot.localY - slot.height * 0.22 + Math.sin(tSec * 2.4) * 0.004,
        slot.mesh.position.z + slot.depth / 2 + 0.06,
      );
      bookcase.shelfGroup.localToWorld(handTargetTip);

      // Compute retracted start position in lower-right foreground of camera
      camera.updateMatrixWorld();
      tmpRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      tmpUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
      const camForward = tmpVec.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

      tmpShoulder
        .copy(camera.position)
        .addScaledVector(tmpRight, 0.28)
        .addScaledVector(tmpUp, -0.34)
        .addScaledVector(camForward, 0.22);

      // Smoothly interpolate tip toward target book, blended with extension factor
      handCurTip.lerp(handTargetTip, smooth);
      const extendedPos = tmpShoulder.clone().lerp(handCurTip, handExtend);
      hand.group.position.copy(extendedPos);

      // Orient hand so local -Z points toward the spine tip and +Z points back toward lower-right shoulder
      const backDir = tmpShoulder.clone().sub(extendedPos).normalize();
      const rightAxis = new THREE.Vector3().crossVectors(tmpUp, backDir).normalize();
      const upAxis = new THREE.Vector3().crossVectors(backDir, rightAxis).normalize();
      tmpMat.makeBasis(rightAxis, upAxis, backDir);
      hand.group.quaternion.setFromRotationMatrix(tmpMat);
      // Slight natural pronation tilt of a right hand reaching forward
      hand.group.rotateZ(0.18);
      layoutArm(hand.group, camera, tmpShoulder, tmpRight, tmpUp);
    }
  }

  function destroy(): void {
    window.removeEventListener("keydown", onKeyDown, true);
    hand.dispose();
    scene.remove(hand.group);
    bookcase.shelfGroup.remove(selFrame);
    selPill.remove();
    selMat.dispose();
    hud.remove();
    cardBackdrop.remove();
  }

  return {
    enter,
    exit,
    isActive: () => active,
    isModalOpen: () => cardOpen,
    update,
    selectByIndex,
    getSelected: () => bookcase.slots[selectedIndex] ?? null,
    openSearch,
    openSelected,
    destroy,
  };
}
