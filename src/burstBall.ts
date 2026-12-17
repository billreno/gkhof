import * as THREE from "three";

/**
 * Entrance burst-ball: a scaled-down 3D version of the Oneonta National Soccer
 * Hall of Fame black-and-white ball bursting half out of the wall, mounted on
 * the entrance wall on the glass (right lobby wall) side of the glass doors,
 * with a commemorative opening plaque directly underneath.
 *
 * Self-contained: positions itself in world space, so hall.ts only needs
 *   import { buildEntranceBurstBall } from "./burstBall";
 *   scene.add(buildEntranceBurstBall());
 *
 * Local frame of the returned group:
 *   origin  = point on the entrance wall plane (s = 0) at floor level,
 *   local +z = into the hall (wall's inward normal),
 *   local +x = along the wall, toward the right-hand (glass wall) corner as
 *              seen by a visitor looking back at the doors,
 *   local +y = up.
 */

// ---- Hall constants mirrored from hall.ts (read-only) ----
const HALF_W = 4.55; // lobby half width at s = 0
const DOOR_W = 3.3; // doorway opening
const DOOR_JAMB = 0.07; // outer frame jamb, centred on the opening edge
const WALL_COLOR = 0xe3d5be; // lobby sandstone (hall.ts WALL_TONES.lobby)

// ---- Design parameters ----
export const BALL_RADIUS = 0.24; // 0.48 m diameter
/** Fraction of the ball's diameter that protrudes into the hall. */
const PROTRUDE = 0.575;
/**
 * Distance from the door centre, along the wall. Positive is toward the left
 * (Museum Shop) corner, negative toward the right (glass wall) corner. Moved to
 * the glass-wall side of the main doors at Billy's request.
 */
export const WALL_OFFSET = -3.1;
export const BALL_CENTER_Y = 2.02;

const PLAQUE_W = 0.8;
const PLAQUE_H = 0.4;
const PLAQUE_TOP_Y = 1.5;

/** Entrance frame at s = 0, same formulas as hall.ts frameAt(0). */
function entranceFrame() {
  const dx = 8.4 / 15.5 + 2.6 / 7.4;
  const dz = -1;
  const len = Math.hypot(dx, dz);
  const tx = dx / len;
  const tz = dz / len;
  return { tx, tz, lx: tz, lz: -tx };
}

/** World-space placement info (handy for hall.ts / debugging). */
export function entranceBurstBallPlacement() {
  const f = entranceFrame();
  const wall = { x: f.lx * WALL_OFFSET, z: f.lz * WALL_OFFSET };
  const doorEdge = DOOR_W / 2 + DOOR_JAMB / 2;
  return {
    wall,
    normal: { x: f.tx, z: f.tz },
    yaw: Math.atan2(f.tx, f.tz),
    ballCenter: { x: wall.x + f.tx * BALL_RADIUS * (2 * PROTRUDE - 1), y: BALL_CENTER_Y, z: wall.z + f.tz * BALL_RADIUS * (2 * PROTRUDE - 1) },
    doorFrameOuterOffset: doorEdge,
    cornerOffset: HALF_W,
  };
}

// ---------------------------------------------------------------- soccer ball

type V3 = THREE.Vector3;

function icosahedron(): { verts: V3[]; faces: [number, number, number][] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: [number, number, number][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const verts = raw.map((p) => new THREE.Vector3(...p).normalize());
  const faces: [number, number, number][] = [];
  // Edge length on the unit icosahedron.
  let minD = Infinity;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) minD = Math.min(minD, verts[i].distanceTo(verts[j]));
  const adj = (i: number, j: number) => Math.abs(verts[i].distanceTo(verts[j]) - minD) < 1e-4;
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

/** Order points around their centroid, viewed from outside (normal n). */
function orderAround(pts: V3[], n: V3): V3[] {
  const c = new THREE.Vector3();
  pts.forEach((p) => c.add(p));
  c.divideScalar(pts.length);
  const u = new THREE.Vector3().subVectors(pts[0], c).normalize();
  const w = new THREE.Vector3().crossVectors(n, u);
  return pts
    .map((p) => ({ p, a: Math.atan2(new THREE.Vector3().subVectors(p, c).dot(w), new THREE.Vector3().subVectors(p, c).dot(u)) }))
    .sort((a, b) => a.a - b.a)
    .map((o) => o.p);
}

type Panel = { pts: V3[]; pent: boolean };

function soccerPanels(): Panel[] {
  const { verts, faces } = icosahedron();
  // Truncation points: 1/3 along each directed edge.
  const cut = new Map<string, V3>();
  const key = (a: number, b: number) => a + ":" + b;
  for (let i = 0; i < 12; i++)
    for (const j of neighbors(i, faces)) cut.set(key(i, j), new THREE.Vector3().copy(verts[i]).lerp(verts[j], 1 / 3).normalize());

  const panels: Panel[] = [];
  // Pentagons: around each original vertex.
  for (let i = 0; i < 12; i++) {
    const pts = neighbors(i, faces).map((j) => cut.get(key(i, j))!.clone());
    panels.push({ pts: orderAround(pts, verts[i]), pent: true });
  }
  // Hexagons: on each original face, alternating the two cut points per edge.
  for (const [a, b, c] of faces) {
    const n = new THREE.Vector3().add(verts[a]).add(verts[b]).add(verts[c]).normalize();
    // Keep consistent winding.
    const tri = [a, b, c];
    const e1 = new THREE.Vector3().subVectors(verts[b], verts[a]);
    const e2 = new THREE.Vector3().subVectors(verts[c], verts[a]);
    if (new THREE.Vector3().crossVectors(e1, e2).dot(n) < 0) tri.reverse();
    const pts: V3[] = [];
    for (let k = 0; k < 3; k++) {
      const p = tri[k];
      const q = tri[(k + 1) % 3];
      pts.push(cut.get(key(p, q))!.clone(), cut.get(key(q, p))!.clone());
    }
    panels.push({ pts, pent: false });
  }
  return panels;
}

/** Push a flat triangle with a flat normal. */
function tri(pos: number[], a: V3, b: V3, c: V3) {
  pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

function fan(pos: number[], pts: V3[], flip = false) {
  for (let i = 1; i < pts.length - 1; i++) {
    if (flip) tri(pos, pts[0], pts[i + 1], pts[i]);
    else tri(pos, pts[0], pts[i], pts[i + 1]);
  }
}

function geoFrom(pos: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function buildBall(radius: number): { hex: THREE.BufferGeometry; pent: THREE.BufferGeometry; seams: THREE.BufferGeometry } {
  const panels = soccerPanels();
  const hexPos: number[] = [];
  const pentPos: number[] = [];
  const seamPos: number[] = [];
  const INSET = 0.055; // seam width as a fraction toward the panel centre
  for (const p of panels) {
    const c = new THREE.Vector3();
    p.pts.forEach((q) => c.add(q));
    c.divideScalar(p.pts.length).normalize();
    // Ensure outward winding.
    let pts = p.pts;
    const nrm = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(pts[1], pts[0]), new THREE.Vector3().subVectors(pts[2], pts[0]));
    if (nrm.dot(c) < 0) pts = pts.slice().reverse();
    const outer = pts.map((q) => q.clone().multiplyScalar(radius));
    const inner = pts.map((q) => new THREE.Vector3().copy(q).lerp(c, INSET).normalize().multiplyScalar(radius * 1.0015));
    // Seam border: dark band between outer edge and inset panel.
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      tri(seamPos, outer[i], outer[j], inner[j]);
      tri(seamPos, outer[i], inner[j], inner[i]);
    }
    // Panel face: slightly domed toward its centre for a leather look.
    const mid = c.clone().multiplyScalar(radius * 1.012);
    const target = p.pent ? pentPos : hexPos;
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      tri(target, inner[i], inner[j], mid);
    }
  }
  return { hex: geoFrom(hexPos), pent: geoFrom(pentPos), seams: geoFrom(seamPos) };
}

// ------------------------------------------------------------- burst ring

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Cracked plaster ring: jagged shards flaring out of the wall around the hole,
 * like the broken cinder-block ring of the Oneonta original. Built in the
 * local XY plane around the ball axis; z measured from the wall plane.
 */
function buildBurst(holeR: number, ballR: number, ballZ: number) {
  const rnd = mulberry(2026);
  const plaster: number[] = []; // cream front faces
  const broken: number[] = []; // shaded broken edges, slightly darker plaster
  const N = 16;
  const baseAng = rnd() * Math.PI * 2;
  const P = (r: number, a: number, z: number) => new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);

  type Blk = { a0: number; a1: number; rIn0: number; rIn1: number; rOut0: number; rOut1: number; hIn: number; hOut: number; tilt: number };
  const blocks: Blk[] = [];
  // Two staggered courses of broken masonry, like the block ring around the Oneonta ball.
  const courses = [
    { n: 11, in0: 0.9, out0: 1.2, out1: 1.36, hIn: 0.05, gap: 0.1 },
    { n: 13, in0: 1.24, out0: 1.42, out1: 1.62, hIn: 0.026, gap: 0.16 },
  ];
  for (const c of courses) {
    const span = (Math.PI * 2) / c.n;
    const off = rnd() * span;
    for (let i = 0; i < c.n; i++) {
      if (c.gap > 0.12 && rnd() < 0.18) continue; // missing block: irregular outer edge
      const a0 = baseAng + off + i * span + span * c.gap * 0.5;
      const a1 = baseAng + off + (i + 1) * span - span * c.gap * 0.5;
      blocks.push({
        a0,
        a1,
        rIn0: holeR * (c.in0 + rnd() * 0.04),
        rIn1: holeR * (c.in0 + rnd() * 0.04),
        rOut0: holeR * (c.out0 + rnd() * (c.out1 - c.out0)),
        rOut1: holeR * (c.out0 + rnd() * (c.out1 - c.out0)),
        hIn: c.hIn + rnd() * 0.025,
        hOut: c.hIn * 0.45 + rnd() * 0.012,
        tilt: (rnd() - 0.5) * 0.012,
      });
    }
  }

  const addTri = (arr: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, outHint: THREE.Vector3) => {
    const n = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(b, a), new THREE.Vector3().subVectors(c, a));
    if (n.dot(outHint) < 0) tri(arr, a, c, b);
    else tri(arr, a, b, c);
  };

  for (const b of blocks) {
    // Front face corners: inner edge lifted (pushed out by the ball), outer edge near the wall.
    const i0 = P(b.rIn0, b.a0, b.hIn);
    const i1 = P(b.rIn1, b.a1, b.hIn + b.tilt);
    const o1 = P(b.rOut1, b.a1, b.hOut);
    const o0 = P(b.rOut0, b.a0, b.hOut + b.tilt * 0.5);
    // Crack notch on the outer edge.
    const am = (b.a0 + b.a1) / 2 + (rnd() - 0.5) * 0.08;
    const om = P(((b.rOut0 + b.rOut1) / 2) * (0.985 + rnd() * 0.03), am, b.hOut * 0.9);
    const im = P(((b.rIn0 + b.rIn1) / 2) * (0.97 + rnd() * 0.05), am + (rnd() - 0.5) * 0.05, b.hIn * 1.02);
    const front = [i0, o0, om, o1, i1, im];
    const cen = new THREE.Vector3();
    front.forEach((p) => cen.add(p));
    cen.divideScalar(front.length);
    for (let k = 0; k < front.length; k++) addTri(plaster, cen, front[k], front[(k + 1) % front.length], new THREE.Vector3(0, 0, 1));

    // Back corners on / just behind the wall plane.
    const back = (p: THREE.Vector3, r: number) => {
      const a = Math.atan2(p.y, p.x);
      return P(r, a, -0.006);
    };
    const bi0 = back(i0, b.rIn0 * 0.98);
    const bi1 = back(i1, b.rIn1 * 0.98);
    // Inner broken face: drops into the cavity toward the ball.
    addTri(broken, i0, i1, bi1, P(1, am, 0).negate());
    addTri(broken, i0, bi1, bi0, P(1, am, 0).negate());
    // Outer and side broken edges.
    const bo0 = back(o0, b.rOut0);
    const bo1 = back(o1, b.rOut1);
    const bom = back(om, Math.hypot(om.x, om.y));
    const outDir = P(1, am, 0);
    addTri(broken, o0, om, bom, outDir);
    addTri(broken, o0, bom, bo0, outDir);
    addTri(broken, om, o1, bo1, outDir);
    addTri(broken, om, bo1, bom, outDir);
    const side0 = new THREE.Vector3(-Math.sin(b.a0), Math.cos(b.a0), 0).negate();
    addTri(broken, i0, o0, bo0, side0);
    addTri(broken, i0, bo0, bi0, side0);
    const side1 = new THREE.Vector3(-Math.sin(b.a1), Math.cos(b.a1), 0);
    addTri(broken, i1, o1, bo1, side1);
    addTri(broken, i1, bo1, bi1, side1);
  }

  // A few loose plaster chips and hairline crack bits scattered on the wall.
  for (let k = 0; k < 6; k++) {
    const a = rnd() * Math.PI * 2;
    const r = holeR * (1.6 + rnd() * 0.32);
    const sz = 0.014 + rnd() * 0.016;
    const cx = Math.cos(a) * r;
    const cy = Math.sin(a) * r;
    const pts: THREE.Vector3[] = [];
    const m = 5;
    const rot = rnd() * 6;
    for (let i = 0; i < m; i++) {
      const aa = rot + (i / m) * Math.PI * 2;
      const rr = sz * (0.7 + rnd() * 0.5);
      pts.push(new THREE.Vector3(cx + Math.cos(aa) * rr * 1.3, cy + Math.sin(aa) * rr, 0.007));
    }
    const top = new THREE.Vector3(cx, cy, 0.016);
    for (let i = 0; i < m; i++) tri(plaster, top, pts[i], pts[(i + 1) % m]);
  }

  // Dark interior cavity: shadowed gap between the ball and the broken rim.
  const cav: number[] = [];
  const SEG = 48;
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2;
    const a1 = ((i + 1) / SEG) * Math.PI * 2;
    const ri = holeR * 0.55;
    const zi = -0.03;
    tri(cav, P(ri, a0, zi), P(holeR * 1.0, a0, -0.004), P(holeR * 1.0, a1, -0.004));
    tri(cav, P(ri, a0, zi), P(holeR * 1.0, a1, -0.004), P(ri, a1, zi));
  }
  return { plaster: geoFrom(plaster), broken: geoFrom(broken), cavity: geoFrom(cav) };
}

// ------------------------------------------------------------------ plaque

function plaqueTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const draw = () => {
    // Warm cream / brushed brass face.
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#f3ead6");
    bg.addColorStop(0.5, "#e9dcbf");
    bg.addColorStop(1, "#dfcfae");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // Brushed horizontal grain.
    g.globalAlpha = 0.06;
    for (let y = 0; y < H; y += 3) {
      g.fillStyle = y % 6 === 0 ? "#6b4f2a" : "#fffaf0";
      g.fillRect(0, y, W, 1);
    }
    g.globalAlpha = 1;
    // Inset engraved border lines.
    g.strokeStyle = "#5a3b22";
    g.lineWidth = 5;
    g.strokeRect(26, 26, W - 52, H - 52);
    g.strokeStyle = "#a8763d";
    g.lineWidth = 2;
    g.strokeRect(38, 38, W - 76, H - 76);
    // Corner screws.
    for (const [x, y] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]]) {
      g.fillStyle = "#6b4a2c";
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    const font = (w: number, px: number, sp: number) => {
      g.font = w + " " + px + 'px "Barlow Condensed", Teko, "Arial Narrow", sans-serif';
      try {
        (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = sp + "px";
      } catch {
        /* older canvas */
      }
    };
    g.fillStyle = "#2a1e16";
    font(700, 92, 6);
    g.fillText("WOMEN'S GOALKEEPER", W / 2, 118);
    font(700, 112, 10);
    g.fillText("HALL OF FAME", W / 2, 214);
    // Orange rule, matching the Hall's signage accent.
    g.fillStyle = "#d96b27";
    g.fillRect(W / 2 - 150, 282, 300, 7);
    g.fillStyle = "#3a2a1e";
    font(600, 50, 7);
    g.fillText("INAUGURAL EXHIBITION  ·  EST. 2026", W / 2, 330);
    font(500, 38, 4);
    // Fit the long dedication line inside the engraved border.
    const line = "HONORING THE PIONEERS, CHAMPIONS & GUARDIANS OF THE GAME";
    let px = 38;
    font(500, px, 4);
    while (g.measureText(line).width > W - 150 && px > 20) {
      px -= 1;
      font(500, px, 3);
    }
    g.fillText(line, W / 2, 388);
    g.fillStyle = "#7a4a24";
    font(600, 36, 9);
    g.fillText("CURATED BY EVERYBODY SOCCER", W / 2, 444);
  };
  draw();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // Barlow Condensed may still be loading; redraw once it is available.
  if (typeof document !== "undefined" && document.fonts) {
    Promise.all([
      document.fonts.load('700 92px "Barlow Condensed"'),
      document.fonts.load('600 50px "Barlow Condensed"'),
      document.fonts.load('500 38px "Barlow Condensed"'),
    ])
      .then(() => {
        draw();
        tex.needsUpdate = true;
      })
      .catch(() => undefined);
    if (!document.fonts.check('700 92px "Barlow Condensed"')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&display=swap";
      link.onload = () => {
        document.fonts.load('700 92px "Barlow Condensed"').then(() => {
          draw();
          tex.needsUpdate = true;
        });
      };
      document.head.appendChild(link);
    }
  }
  return tex;
}

// ------------------------------------------------------------------- build

export function buildEntranceBurstBall(): THREE.Group {
  const place = entranceBurstBallPlacement();
  const root = new THREE.Group();
  root.name = "entranceBurstBall";
  root.position.set(place.wall.x, 0, place.wall.z);
  root.rotation.y = place.yaw;

  const R = BALL_RADIUS;
  const ballZ = R * (2 * PROTRUDE - 1); // centre offset in front of the wall plane
  const holeR = Math.sqrt(Math.max(0.0001, R * R - ballZ * ballZ)); // ball/wall intersection radius

  const matte = (color: number, roughness = 0.92) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.0, flatShading: true });

  // Ball, slightly turned so a pentagon faces the visitor.
  const ball = new THREE.Group();
  ball.name = "burstBall";
  ball.position.set(0, BALL_CENTER_Y, ballZ);
  ball.rotation.set(0.35, 0.2, 0.15);
  const bg = buildBall(R);
  const seams = new THREE.Mesh(bg.seams, new THREE.MeshStandardMaterial({ color: 0x1c1613, roughness: 0.95, side: THREE.DoubleSide }));
  const hex = new THREE.Mesh(bg.hex, matte(0xf1ece1));
  const pent = new THREE.Mesh(bg.pent, matte(0x2b211c));
  ball.add(seams, hex, pent);
  root.add(ball);

  // Burst ring.
  const burst = new THREE.Group();
  burst.name = "burstRing";
  burst.position.set(0, BALL_CENTER_Y, 0);
  const br = buildBurst(holeR, R, ballZ);
  const cavity = new THREE.Mesh(br.cavity, new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1, side: THREE.DoubleSide }));
  const plaster = new THREE.Mesh(br.plaster, matte(WALL_COLOR));
  const broken = new THREE.Mesh(br.broken, matte(0xd9cfbd));
  burst.add(cavity, plaster, broken);
  root.add(burst);

  // Plaque directly underneath.
  const plaque = new THREE.Group();
  plaque.name = "openingPlaque";
  const cy = PLAQUE_TOP_Y - PLAQUE_H / 2;
  plaque.position.set(0, cy, 0);
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.55, metalness: 0.35 });
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(PLAQUE_W, PLAQUE_H, 0.03), bezelMat);
  bezel.position.z = 0.015;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(PLAQUE_W - 0.05, PLAQUE_H - 0.05),
    new THREE.MeshStandardMaterial({ map: plaqueTexture(), roughness: 0.6, metalness: 0.15 }),
  );
  face.position.z = 0.0305;
  plaque.add(bezel, face);
  root.add(plaque);

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  return root;
}
