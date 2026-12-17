// Reception-desk host, rebuilt as a warm matte stylized 3D figure that matches
// the articulated museum visitors in ./visitors.ts. Self-contained: it creates
// its own geometries, materials, contact shadow and (if needed) soft fill
// lights, and never touches the hall's objects.
//
// Placement model (from src/hall.ts):
//   - The host standing point is frameAt(4.3) offset by -2.0 laterally.
//   - The reception desk centre is 0.78 m in front of that point, along the yaw
//     atan2(spawn - host). The desk is 0.66 m deep, so its back edge is 0.45 m
//     in front of the host point. The desk top surface is at y = 1.013.
//   deskPos may therefore be either the desk centre (default) or the host
//   standing point; deskForwardYaw is the yaw whose local +z points toward the
//   visitor side of the desk (the desk root's rotation.y).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface Host3DOptions {
  /** What deskPos refers to. Default "deskCenter". */
  anchor?: "deskCenter" | "hostPoint";
  /** Distance from the desk centre back to the host's feet. Default 0.78 (hall.ts). */
  standBack?: number;
  /** Desk top surface height, used for the far "looking at papers" pose. Default 1.013. */
  deskTop?: number;
  /** Near/far threshold in metres. Default 5.5. */
  nearDistance?: number;
}

export interface Host3D {
  /** Root group, already positioned and oriented. Add it to the scene. */
  group: THREE.Group;
  /** Invisible click cylinder with userData.host = true. Child of group. */
  hitMesh: THREE.Mesh;
  /** World position of the host's feet. */
  position: THREE.Vector3;
  update: (dt: number, playerPos: THREE.Vector3, elapsed: number) => void;
  /** Warm brief nod + friendly wave, e.g. after a visitor signs the guest book. */
  triggerThankYou: () => void;
}

// ---------------------------------------------------------------- palette (visitors.ts tones)
const SKIN = 0xe0ac82;
const BLAZER = 0xb5563a; // burnt terracotta / warm rust
const BLAZER_DARK = 0x9c4630;
const BLOUSE = 0xf1e7d3; // cream
const TROUSERS = 0x33261f; // dark espresso
const SHOE = 0x241b16;
const HAIR = 0x2b211c; // dark
const INK = 0x2a1e16;
const LANYARD = 0x3f5273;
const BADGE = 0xfbf7ee;
const BADGE_BAND = 0xb5563a;
// Goofy-host extras.
const SCLERA = 0xfbf8f2;
const IRIS = 0x4a6b8a;
const MOUTH = 0x6e2a2a;
const TONGUE = 0xe8757f;
const TOOTH = 0xfffdf6;
const CHEEK = 0xe07a6a;
const GLASSES = 0x2e2622;
const BOWTIE = 0xd9a326; // mustard, loudly mismatched with the rust blazer
const BOWTIE_DOT = 0x3f5273;

const H = 1.7; // host height, matching the adult visitors (1.68-1.80)

// ---------------------------------------------------------------- geometry helpers
const cache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}
const sphere = () => cached("sphere", () => new THREE.SphereGeometry(1, 20, 14));

/** Tapered limb with clean rounded ends, hanging down from the pivot at the origin.
 *  (The old profile folded back on itself at the lower end, pinching each limb into a
 *  bulbous ball.) `up` raises the rounded top above the pivot so it stays tucked inside
 *  the torso / the segment above. Profile runs bottom -> top so the lathe faces outward. */
function limbGeo(r0: number, r1: number, len: number, up = 0): THREE.BufferGeometry {
  return cached("limb2:" + [r0, r1, len, up].map((v) => v.toFixed(3)).join(":"), () => {
    const pts: THREE.Vector2[] = [];
    const N = 8;
    for (let i = N; i >= 0; i--) {
      const a = (i / N) * Math.PI * 0.5;
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r1), -len - Math.sin(a) * r1));
    }
    const M = 6;
    for (let i = 1; i <= M; i++) {
      const t = i / M;
      pts.push(new THREE.Vector2(r1 + (r0 - r1) * t, -len + (len + up) * t));
    }
    for (let i = 1; i <= N; i++) {
      const a = (i / N) * Math.PI * 0.5;
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r0), up + Math.sin(a) * r0));
    }
    return new THREE.LatheGeometry(pts, 16);
  });
}
function latheGeo(key: string, pts: [number, number][], seg = 22): THREE.BufferGeometry {
  return cached(key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg));
}
const cyl = () => cached("cyl", () => new THREE.CylinderGeometry(1, 1, 1, 12));
const torus = (r: number, t: number) =>
  cached(`torus:${r.toFixed(3)}:${t.toFixed(3)}`, () => new THREE.TorusGeometry(r, t, 8, 24));
const box = () => cached("box", () => new THREE.BoxGeometry(1, 1, 1));

type Part = {
  geo: THREE.BufferGeometry;
  color: number;
  p?: [number, number, number];
  s?: [number, number, number];
  r?: [number, number, number];
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();

/** Bake a list of coloured parts into one vertex-coloured geometry (one draw call). */
function bake(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map((pt) => {
    const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo.clone();
    _e.set(pt.r?.[0] ?? 0, pt.r?.[1] ?? 0, pt.r?.[2] ?? 0);
    _q.setFromEuler(_e);
    _m.compose(
      new THREE.Vector3(...(pt.p ?? [0, 0, 0])),
      _q,
      new THREE.Vector3(...(pt.s ?? [1, 1, 1])),
    );
    g.applyMatrix4(_m);
    g.deleteAttribute("uv");
    _c.setHex(pt.color); // converts sRGB hex to the linear working space, like material.color
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = _c.r;
      col[i * 3 + 1] = _c.g;
      col[i * 3 + 2] = _c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) throw new Error("host3d: merge failed");
  return merged;
}

function contactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(70, 48, 22, 0.5)");
    grad.addColorStop(0.55, "rgba(70, 48, 22, 0.24)");
    grad.addColorStop(1, "rgba(70, 48, 22, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const smooth = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const ease = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

// ---------------------------------------------------------------- build
export function buildHost3D(deskPos: THREE.Vector3, deskForwardYaw: number, opts: Host3DOptions = {}): Host3D {
  const anchor = opts.anchor ?? "deskCenter";
  const standBack = opts.standBack ?? 0.78;
  const nearD = opts.nearDistance ?? 5.5;
  void opts.deskTop;

  const group = new THREE.Group();
  group.name = "host3d";
  const fx = Math.sin(deskForwardYaw);
  const fz = Math.cos(deskForwardYaw);
  const back = anchor === "deskCenter" ? standBack : 0;
  group.position.set(deskPos.x - fx * back, 0, deskPos.z - fz * back);
  group.rotation.y = deskForwardYaw;
  const baseYaw = deskForwardYaw;

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

  // Vertical landmarks, same fractions of height as the visitors.
  const hipY = H * 0.505;
  const ankleY = H * 0.045;
  const legLen = hipY - ankleY;
  const thigh = legLen * 0.52;
  const shin = legLen - thigh;
  const shoulderY = H * 0.795;
  const torsoTop = shoulderY + H * 0.01;
  const neckTop = H * 0.835;
  const headR = H * 0.072;
  const headC = neckTop + headR * 0.92;
  const wide = 0.97;
  // Androgynous build: straight torso (waist close to chest), narrow hips, square shoulders.
  const hipW = H * 0.077 * wide;
  const th = torsoTop - hipY;
  const waist = H * 0.093 * wide;
  const chest = H * 0.1 * wide;

  const body = new THREE.Group();
  group.add(body);

  // Legs and shoes (static; she stands).
  {
    const parts: Part[] = [];
    const legR = H * 0.044 * wide;
    for (const sx of [-1, 1]) {
      const x = sx * hipW * 0.52;
      // One continuous tapered trouser leg, top tucked up inside the pelvis.
      parts.push({ geo: limbGeo(legR * 1.04, legR * 0.68, legLen - H * 0.012), color: TROUSERS, p: [x, hipY - H * 0.01, 0], });
      void thigh;
      void shin;
      parts.push({ geo: sphere(), color: SHOE, p: [x, ankleY - H * 0.045 + H * 0.026, H * 0.02], s: [legR * 0.95, H * 0.026, H * 0.062] });
    }
    // Pelvis, in trouser colour, rounding the hips under the blazer hem.
    parts.push({ geo: sphere(), color: TROUSERS, p: [0, hipY + H * 0.005, 0], s: [hipW, H * 0.06, hipW * 0.72] });
    body.add(new THREE.Mesh(bake(parts), mat));
  }

  const torso = new THREE.Group();
  torso.position.y = hipY;
  body.add(torso);

  // Torso: blazer with a slightly longer hem, cream blouse V, lapels, neck, lanyard and badge.
  {
    const hem = -H * 0.055;
    const prof: [number, number][] = [
      [0.0, hem],
      [waist * 1.03, hem],
      [waist * 1.04, hem + H * 0.02],
      [waist * 1.02, th * 0.3],
      [chest * 0.99, th * 0.62],
      [chest, th * 0.82],
      [chest * 0.98, th * 0.94],
      [chest * 0.7, th * 1.0],
      [H * 0.034, th * 1.025],
      [0, th * 1.03],
    ];
    const parts: Part[] = [];
    parts.push({ geo: latheGeo("blazer", prof), color: BLAZER, s: [1, 1, 0.72] });
    // Hem band, a touch darker, reads as the blazer edge.
    parts.push({ geo: latheGeo("blazerHem", [[0, hem], [waist * 1.04, hem], [waist * 1.05, hem + H * 0.012], [0, hem + H * 0.012]]), color: BLAZER_DARK, s: [1, 1, 0.72] });
    // Cream blouse front in a narrow V.
    parts.push({ geo: sphere(), color: BLOUSE, p: [0, th * 0.74, chest * 0.66], s: [H * 0.026, th * 0.32, H * 0.012] });
    parts.push({ geo: sphere(), color: BLOUSE, p: [0, th * 0.975, H * 0.012], s: [H * 0.036, H * 0.02, H * 0.03] });
    for (const sx of [-1, 1]) {
      parts.push({ geo: sphere(), color: BLAZER, p: [sx * H * 0.03, th * 0.75, chest * 0.69], s: [H * 0.018, th * 0.27, H * 0.01], r: [0, 0, sx * 0.25] });
    }
    // Neck.
    parts.push({
      geo: cached("neck", () => new THREE.CylinderGeometry(1, 1.08, 1, 12)),
      color: SKIN,
      p: [0, (torsoTop + neckTop) / 2 - hipY - H * 0.005, 0],
      s: [H * 0.026, neckTop - torsoTop + H * 0.02, H * 0.026],
    });
    // Lanyard: two flat straps from the neck down to the badge on the chest.
    const strapTop = new THREE.Vector3(0, th * 1.0, 0);
    for (const sx of [-1, 1]) {
      const a = new THREE.Vector3(sx * H * 0.03, strapTop.y, chest * 0.42);
      const b = new THREE.Vector3(sx * H * 0.008, th * 0.5, chest * 0.71);
      const dir = b.clone().sub(a);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      const e = new THREE.Euler().setFromQuaternion(q);
      parts.push({
        geo: cached("strap", () => new THREE.BoxGeometry(1, 1, 1)),
        color: LANYARD,
        p: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2],
        s: [H * 0.011, dir.length(), H * 0.004],
        r: [e.x, e.y, e.z],
      });
    }
    // Badge: cream card with a terracotta header band.
    parts.push({ geo: cached("badge", () => new THREE.BoxGeometry(1, 1, 1)), color: BADGE, p: [H * 0.006, th * 0.42, chest * 0.72], s: [H * 0.09, H * 0.06, H * 0.004], r: [0, 0, 0.22] });
    parts.push({ geo: cached("badge", () => new THREE.BoxGeometry(1, 1, 1)), color: BADGE_BAND, p: [H * 0.003, th * 0.42 + H * 0.02, chest * 0.72 + H * 0.0025], s: [H * 0.09, H * 0.014, H * 0.002], r: [0, 0, 0.22] });
    // Comically tiny crooked bow tie at the collar.
    const btY = th * 0.965;
    const btZ = chest * 0.8; // in front of the necktie knot
    parts.push({ geo: sphere(), color: BOWTIE, p: [-H * 0.013, btY + H * 0.002, btZ], s: [H * 0.013, H * 0.008, H * 0.005], r: [0, 0, 0.35] });
    parts.push({ geo: sphere(), color: BOWTIE, p: [H * 0.012, btY - H * 0.003, btZ], s: [H * 0.011, H * 0.007, H * 0.005], r: [0, 0, -0.1] });
    parts.push({ geo: sphere(), color: BOWTIE_DOT, p: [0, btY, btZ + H * 0.003], s: [H * 0.0045, H * 0.0045, H * 0.004] });
    torso.add(new THREE.Mesh(bake(parts), mat));
    // Lopsided shoulders: one padded up high, the other slumped.
    const shParts: Part[] = [
      { geo: sphere(), color: BLAZER, p: [-chest * 0.78, shoulderY - hipY - H * 0.035, 0], s: [H * 0.05, H * 0.05, H * 0.05] },
      { geo: sphere(), color: BLAZER, p: [chest * 0.8, shoulderY - hipY - H * 0.075, -H * 0.004], s: [H * 0.036, H * 0.03, H * 0.04] },
    ];
    torso.add(new THREE.Mesh(bake(shParts), mat));
  }

  // Head: goofy, weird, deadpan-stupid host. Mismatched googly eyes, lopsided grin with a
  // buck tooth and a tongue poking out, crooked glasses slipping down a big nose, rosy
  // cheeks, and wild hair with one comically tall cowlick.
  const head = new THREE.Group();
  head.position.y = headC - hipY;
  torso.add(head);
  {
    const parts: Part[] = [];
    const S = sphere();
    const cone = cached("cone8", () => new THREE.ConeGeometry(1, 1, 8));
    parts.push({ geo: S, color: SKIN, s: [headR * 0.96, headR * 1.08, headR * 0.96] });
    // Ears: one sticks out more than the other.
    parts.push({ geo: S, color: SKIN, p: [-headR * 0.98, -headR * 0.08, -headR * 0.02], s: [headR * 0.22, headR * 0.3, headR * 0.15], r: [0, 0, 0.35] });
    parts.push({ geo: S, color: SKIN, p: [headR * 0.9, -headR * 0.02, -headR * 0.02], s: [headR * 0.15, headR * 0.24, headR * 0.13] });
    // Hair: lopsided cap sitting askew.
    parts.push({ geo: S, color: HAIR, p: [-headR * 0.04, headR * 0.3, -headR * 0.1], s: [headR * 1.0, headR * 0.9, headR * 1.0], r: [0, 0, -0.12] });
    parts.push({ geo: S, color: HAIR, p: [-headR * 0.86, headR * 0.02, -headR * 0.12], s: [headR * 0.18, headR * 0.5, headR * 0.56] });
    parts.push({ geo: S, color: HAIR, p: [headR * 0.84, headR * 0.16, -headR * 0.12], s: [headR * 0.17, headR * 0.36, headR * 0.52] });
    parts.push({ geo: S, color: HAIR, p: [0, -headR * 0.2, -headR * 0.62], s: [headR * 0.82, headR * 0.6, headR * 0.4] });
    // Wild tufts sticking out at weird angles: [x, y, z, radius, length, tiltX, tiltZ]
    const tufts: [number, number, number, number, number, number, number][] = [
      [-0.25, 1.0, -0.05, 0.26, 1.55, -0.1, 0.22], // the comically tall cowlick, leaning
      [0.55, 0.95, -0.1, 0.2, 0.75, -0.2, -0.9],
      [0.92, 0.55, 0.05, 0.18, 0.7, 0.1, -1.45], // sideways spike
      [-0.9, 0.6, 0.0, 0.2, 0.8, 0.0, 1.25],
      [-0.62, 0.95, 0.25, 0.2, 0.7, 0.55, 0.6],
      [0.1, 0.95, -0.6, 0.2, 0.7, -1.0, 0.1],
      [0.45, 0.7, 0.62, 0.17, 0.55, 1.0, -0.35], // fringe flopping forward
      [-0.5, 0.45, -0.75, 0.18, 0.6, -1.35, 0.4],
      [0.75, 0.25, -0.62, 0.16, 0.55, -0.6, -1.1],
    ];
    for (const [x, y, z, r, len, tx, tz] of tufts) {
      // Cone base sits at the tuft root; offset the centre half a length along its axis.
      const dir = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(tx, 0, tz));
      parts.push({
        geo: cone,
        color: HAIR,
        p: [x * headR + dir.x * len * headR * 0.5, y * headR + dir.y * len * headR * 0.5, z * headR + dir.z * len * headR * 0.5],
        s: [r * headR, len * headR, r * headR],
        r: [tx, 0, tz],
      });
      parts.push({ geo: S, color: HAIR, p: [x * headR, y * headR, z * headR], s: [r * 1.3 * headR, r * 1.3 * headR, r * 1.3 * headR] });
    }

    // ---- Big googly eye (host's right, -x): huge, wide open, pupil drifting up-outward.
    const bx = -headR * 0.36;
    const by = headR * 0.08;
    parts.push({ geo: S, color: SCLERA, p: [bx, by, headR * 0.8], s: [headR * 0.34, headR * 0.36, headR * 0.2] });
    parts.push({ geo: S, color: IRIS, p: [bx - headR * 0.08, by + headR * 0.08, headR * 0.955], s: [headR * 0.17, headR * 0.18, headR * 0.06] });
    parts.push({ geo: S, color: INK, p: [bx - headR * 0.1, by + headR * 0.1, headR * 0.99], s: [headR * 0.09, headR * 0.1, headR * 0.04] });
    parts.push({ geo: S, color: SCLERA, p: [bx - headR * 0.05, by + headR * 0.16, headR * 1.01], s: [headR * 0.035, headR * 0.035, headR * 0.02] });
    // Raised surprised brow over the big eye.
    parts.push({ geo: S, color: HAIR, p: [bx - headR * 0.02, by + headR * 0.5, headR * 0.82], s: [headR * 0.3, headR * 0.06, headR * 0.06], r: [0, 0, 0.18] });

    // ---- Smaller squinted eye (host's left, +x): half-lidded, pupil looking down-inward.
    const sx2 = headR * 0.38;
    const sy = headR * 0.02;
    parts.push({ geo: S, color: SCLERA, p: [sx2, sy, headR * 0.82], s: [headR * 0.22, headR * 0.13, headR * 0.14] });
    parts.push({ geo: S, color: IRIS, p: [sx2 - headR * 0.05, sy - headR * 0.03, headR * 0.94], s: [headR * 0.1, headR * 0.08, headR * 0.05] });
    parts.push({ geo: S, color: INK, p: [sx2 - headR * 0.06, sy - headR * 0.04, headR * 0.975], s: [headR * 0.055, headR * 0.05, headR * 0.03] });
    // Droopy lid: a skin-coloured cap over the top half of the eye.
    parts.push({ geo: S, color: SKIN, p: [sx2, sy + headR * 0.11, headR * 0.86], s: [headR * 0.25, headR * 0.09, headR * 0.12], r: [0, 0, -0.08] });
    parts.push({ geo: S, color: HAIR, p: [sx2, sy + headR * 0.24, headR * 0.84], s: [headR * 0.24, headR * 0.05, headR * 0.06], r: [0, 0, -0.22] });

    // ---- Goofy nose: big, round, slightly off-centre and crooked.
    parts.push({ geo: S, color: SKIN, p: [headR * 0.04, -headR * 0.14, headR * 1.0], s: [headR * 0.2, headR * 0.22, headR * 0.26], r: [0, 0, 0.2] });
    parts.push({ geo: S, color: CHEEK, p: [headR * 0.06, -headR * 0.2, headR * 1.22], s: [headR * 0.1, headR * 0.08, headR * 0.06] });

    // ---- Rosy goofy cheeks, one bigger.
    parts.push({ geo: S, color: CHEEK, p: [-headR * 0.6, -headR * 0.3, headR * 0.72], s: [headR * 0.2, headR * 0.14, headR * 0.06] });
    parts.push({ geo: S, color: CHEEK, p: [headR * 0.6, -headR * 0.34, headR * 0.72], s: [headR * 0.16, headR * 0.11, headR * 0.06] });

    // ---- Lopsided open-mouthed grin, tilted.
    const mx = headR * 0.02;
    const my = -headR * 0.55;
    parts.push({ geo: S, color: MOUTH, p: [mx, my, headR * 0.84], s: [headR * 0.42, headR * 0.24, headR * 0.1], r: [0, 0, -0.28] });
    // Single prominent buck tooth hanging from the top lip, off to one side.
    parts.push({ geo: box(), color: TOOTH, p: [mx - headR * 0.1, my + headR * 0.06, headR * 0.93], s: [headR * 0.13, headR * 0.2, headR * 0.04], r: [0, 0, -0.12] });
    // Little pink tongue poking out the side of the grin.
    parts.push({ geo: S, color: TONGUE, p: [mx + headR * 0.3, my - headR * 0.27, headR * 0.9], s: [headR * 0.11, headR * 0.19, headR * 0.06], r: [0.3, 0, -0.4] });

    // ---- Oversized crooked round glasses, slipping down the nose. Left lens sits lower.
    const gz = headR * 1.02;
    const lensR = headR * 0.36;
    const tube = headR * 0.045;
    parts.push({ geo: torus(lensR, tube), color: GLASSES, p: [bx - headR * 0.02, by - headR * 0.1, gz], r: [0, 0, 0.1] });
    parts.push({ geo: torus(lensR * 0.86, tube), color: GLASSES, p: [sx2 + headR * 0.02, sy - headR * 0.2, gz], r: [0, 0.1, -0.16] });
    // Bridge, crooked.
    parts.push({ geo: box(), color: GLASSES, p: [headR * 0.0, headR * 0.0, gz], s: [headR * 0.2, headR * 0.04, headR * 0.04], r: [0, 0, -0.3] });
    // Arms back to the ears.
    parts.push({ geo: box(), color: GLASSES, p: [-headR * 0.86, by - headR * 0.04, headR * 0.5], s: [headR * 0.035, headR * 0.035, headR * 1.0] });
    parts.push({ geo: box(), color: GLASSES, p: [headR * 0.84, sy - headR * 0.1, headR * 0.5], s: [headR * 0.035, headR * 0.035, headR * 1.0], r: [0.08, 0, 0] });
    head.add(new THREE.Mesh(bake(parts), mat));
  }

  // Arms: shoulder + elbow pivots with flush rounded joints, sleeves to the wrist, soft oval hands.
  const shoulders: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  const upperArm = H * 0.16;
  const foreArm = H * 0.145;
  const armR = H * 0.026 * wide;
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(sx * chest * 0.6, shoulderY - hipY - H * 0.04, 0);
    torso.add(sh);
    // Sleeve top rises above the shoulder pivot and stays inside the blazer shoulder.
    sh.add(new THREE.Mesh(bake([{ geo: limbGeo(armR * 1.08, armR * 0.96, upperArm + H * 0.028, armR * 0.6), color: BLAZER }]), mat));
    const el = new THREE.Group();
    el.position.y = -(upperArm + H * 0.028);
    sh.add(el);
    el.add(
      new THREE.Mesh(
        bake([
          // Forearm top is a rounded cap centred on the elbow pivot, same radius as the
          // upper sleeve end, so the elbow bend stays closed and smooth while waving.
          { geo: limbGeo(armR * 0.96, armR * 0.8, foreArm * 0.86 - H * 0.028), color: BLAZER },
          { geo: cyl(), color: SKIN, p: [0, -foreArm * 0.9 + H * 0.03, 0], s: [armR * 0.66, foreArm * 0.14, armR * 0.66] },
          { geo: sphere(), color: SKIN, p: [0, -foreArm - armR * 0.7 + H * 0.03, 0], s: [armR * 0.82, armR * 1.25, armR * 0.62] },
        ]),
        mat,
      ),
    );
    sh.rotation.z = sx * 0.08;
    shoulders.push(sh);
    elbows.push(el);
  }

  // Soft contact shadow.
  {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    shadow.scale.set(H * 0.42, H * 0.3, 1);
    group.add(shadow);
  }

  // Click target, same size and marker as the existing host hit cylinder.
  const hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.95, 10), new THREE.MeshBasicMaterial({ visible: false }));
  hitMesh.position.y = 0.97;
  hitMesh.userData.host = true;
  group.add(hitMesh);

  group.traverse((o) => {
    if (o !== hitMesh) o.raycast = () => {};
  });

  // Lambert figures need the visitors' soft fill lights. Reuse them if the
  // visitors already added them; otherwise add the same pair once.
  let lightsChecked = false;
  const ensureLights = () => {
    if (lightsChecked) return;
    const scene = group.parent;
    if (!scene) return;
    lightsChecked = true;
    let hasHemi = false;
    let hasDir = false;
    scene.traverse((o) => {
      if ((o as THREE.HemisphereLight).isHemisphereLight) hasHemi = true;
      if ((o as THREE.DirectionalLight).isDirectionalLight) hasDir = true;
    });
    if (!hasHemi) scene.add(new THREE.HemisphereLight(0xfff4e2, 0x9c8462, 1.35));
    if (!hasDir) {
      const key = new THREE.DirectionalLight(0xfff1dc, 1.25);
      key.position.set(6, 10, 4);
      scene.add(key);
    }
  };

  // ---------------------------------------------------------------- animation state
  let nearAmt = 0; // 0 far .. 1 near, smoothed
  let greetT = -1; // seconds since the visitor came near
  let thanksT = -1; // seconds since triggerThankYou
  let wasNear = false;
  let torsoYaw = 0;
  let headYaw = 0;
  let headPitch = 0;
  let waveAmt = 0;
  const position = new THREE.Vector3();

  const triggerThankYou = () => {
    thanksT = 0;
  };

  const update = (dt: number, playerPos: THREE.Vector3, elapsed: number) => {
    ensureLights();
    dt = clamp(dt, 0, 0.1);
    group.getWorldPosition(position);

    const dx = playerPos.x - position.x;
    const dz = playerPos.z - position.z;
    const dist = Math.hypot(dx, dz);
    // Hysteresis so she doesn't flicker at the boundary.
    const near = wasNear ? dist < nearD + 0.4 : dist < nearD;
    if (near && !wasNear) greetT = 0;
    if (!near) greetT = -1;
    wasNear = near;
    nearAmt += ((near ? 1 : 0) - nearAmt) * smooth(3.0, dt);

    if (greetT >= 0) greetT += dt;
    if (thanksT >= 0) {
      thanksT += dt;
      if (thanksT > 3.2) thanksT = -1;
    }

    // Where the visitor is, relative to her forward direction.
    const toPlayer = clamp(angDiff(Math.atan2(dx, dz), baseYaw), -1.25, 1.25);

    // Greeting wave envelope: raise (0-0.55 s), wave (~2.6 s), settle.
    let greet = 0;
    let greetWave = 0;
    if (greetT >= 0) {
      greet = ease(greetT / 0.55) * (1 - ease((greetT - 3.1) / 0.9));
      greetWave = greet;
    }
    // Thank-you: brief wave plus a nod.
    let thanks = 0;
    let nod = 0;
    if (thanksT >= 0) {
      thanks = ease(thanksT / 0.45) * (1 - ease((thanksT - 2.1) / 0.8));
      nod = Math.sin(clamp(thanksT / 1.1, 0, 1) * Math.PI * 2) * 0.5 + Math.sin(clamp(thanksT / 1.1, 0, 1) * Math.PI) * 0.5;
      nod *= ease(thanksT / 0.15) * (1 - ease((thanksT - 1.1) / 0.3));
    }
    const raise = Math.max(greet, thanks) * nearAmt;
    const waving = Math.max(greetWave, thanks);

    // Body facing: she turns her whole body a little toward the visitor when near.

    // Upper body: toward visitor when near; slight turn toward the papers (desk, a bit left) when far.
    const farTurn = -0.12 + Math.sin(elapsed * 0.35) * 0.05;
    const wantTorso = nearAmt * toPlayer * 0.38 + (1 - nearAmt) * farTurn;
    torsoYaw += (wantTorso - torsoYaw) * smooth(2.6, dt);
    torso.rotation.y = torsoYaw;
    torso.rotation.x = (1 - nearAmt) * 0.07; // slight lean toward the desk when reading

    // Head.
    const farHeadYaw = -0.1 + Math.sin(elapsed * 0.6) * 0.1;
    const wantHeadYaw = nearAmt * clamp(toPlayer - torsoYaw, -0.8, 0.8) * 0.9 + (1 - nearAmt) * farHeadYaw;
    const wantHeadPitch = (1 - nearAmt) * 0.4 + nearAmt * -0.02 + nod * 0.22;
    headYaw += (wantHeadYaw - headYaw) * smooth(4.0, dt);
    headPitch += (wantHeadPitch - headPitch) * smooth(3.2, dt);
    head.rotation.y = headYaw;
    head.rotation.x = headPitch;
    // Goofy lopsided head wobble: a slow lean to one side plus an eager little bobble.
    head.rotation.z =
      0.1 +
      Math.sin(elapsed * 1.3) * 0.11 +
      Math.sin(elapsed * 2.9 + 0.7) * 0.035 +
      nearAmt * Math.sin(elapsed * 3.4) * 0.05 +
      thanks * Math.sin(elapsed * 3.0) * 0.08;
    head.rotation.x = headPitch + Math.sin(elapsed * 2.2) * 0.035 * (0.5 + 0.5 * nearAmt);

    // Breathing and idle sway.
    const breath = Math.sin(elapsed * 1.6);
    body.position.y = breath * 0.004 + 0.002;
    body.rotation.z = Math.sin(elapsed * 0.7) * 0.012;
    torso.scale.y = 1 + breath * 0.006;

    // Arms. Index 0 = her right? In visitors, sx=-1 is index 0. The figure faces +z,
    // so her right hand is on -x: index 0.
    const R = 0;
    const L = 1;
    waveAmt += (waving - waveAmt) * smooth(6, dt);
    const osc = Math.sin(elapsed * 10.5); // over-eager, faster flapping

    // Far: forearms reach forward onto the desk toward the papers, small shifts.
    const farShX = -0.62;
    const farElX = -0.62;
    // Near relaxed welcome: arms down at the sides, slightly open.
    const nearShX = -0.08;
    const nearElX = -0.22;

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    // Right arm (her right is -x).
    const restRX = lerp(farShX, nearShX, nearAmt) + (1 - nearAmt) * 0.05 * Math.sin(elapsed * 1.3);
    shoulders[R].rotation.x = lerp(restRX, -0.3, raise);
    shoulders[R].rotation.z = lerp(-0.08 - 0.02 * (1 - nearAmt), -2.3, raise);
    const restREl = lerp(farElX, nearElX, nearAmt);
    elbows[R].rotation.x = lerp(restREl, -0.15, raise);
    elbows[R].rotation.z = -(1.2 + 0.6 * osc * waveAmt) * raise;
    shoulders[R].rotation.x += 0.12 * osc * waveAmt * raise; // flails a little forward and back too
    // Left arm.
    shoulders[L].rotation.x = lerp(farShX - 0.04, nearShX, nearAmt) + (1 - nearAmt) * 0.06 * Math.sin(elapsed * 1.1 + 1.7);
    shoulders[L].rotation.z = 0.08 + 0.02 * (1 - nearAmt);
    elbows[L].rotation.x = lerp(farElX + 0.05, nearElX, nearAmt);
  };

  return { group, hitMesh, position: group.position, update, triggerThankYou };
}
