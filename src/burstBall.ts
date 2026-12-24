import * as THREE from "three";

/**
 * Monumental exterior crashing soccer ball + stylized "Goalkeeper Hall of Fame"
 * facade lettering, inspired by the iconic Oneonta National Soccer Hall of Fame
 * exterior wall. Mounted on the Research Library wing's exterior sandstone wall
 * facing the curved hall's glass curtain wall and outdoor soccer field.
 *
 * Local frame of the returned group:
 *   origin   = centre of the exterior wall's outer face at ground level (y = 0)
 *   local +Z = outward normal pointing toward the glass wall & soccer lawn
 *   local +X = viewer-right when facing the exterior wall (toward the soccer field)
 *   local +Y = up (0 to wall.height)
 *
 * All ball and masonry geometry is strictly clipped to z >= -0.04 m so nothing
 * can ever bleed through into the Research Library interior behind the wall.
 */

export interface ExteriorWallMount {
  center: { x: number; z: number };
  width: number;
  height: number;
  normal: { x: number; z: number };
  yaw: number;
  wallColor: number;
}

// ---- Design parameters (floor-to-ceiling scale on the ~12 m x 4.24 m wall) ----
export const BALL_RADIUS = 1.56; // 3.12 m diameter soccer ball
/** Fraction of the ball's diameter protruding outward from the exterior wall. */
const PROTRUDE = 0.56;
/** Horizontal offset of the ball centre along the wall (+X is right, toward the soccer field). */
export const BALL_OFFSET_X = 2.75;
/** Vertical centre of the ball (mid-height of the 4.24 m exterior wall). */
export const BALL_CENTER_Y = 2.12;
/** Back-clip plane inside the 0.24 m exterior shell so nothing enters the library interior. */
const BACK_CLIP_Z = -0.04;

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
  const cut = new Map<string, V3>();
  const key = (a: number, b: number) => a + ":" + b;
  for (let i = 0; i < 12; i++)
    for (const j of neighbors(i, faces)) cut.set(key(i, j), new THREE.Vector3().copy(verts[i]).lerp(verts[j], 1 / 3).normalize());

  const panels: Panel[] = [];
  for (let i = 0; i < 12; i++) {
    const pts = neighbors(i, faces).map((j) => cut.get(key(i, j))!.clone());
    panels.push({ pts: orderAround(pts, verts[i]), pent: true });
  }
  for (const [a, b, c] of faces) {
    const n = new THREE.Vector3().add(verts[a]).add(verts[b]).add(verts[c]).normalize();
    const triIdx = [a, b, c];
    const e1 = new THREE.Vector3().subVectors(verts[b], verts[a]);
    const e2 = new THREE.Vector3().subVectors(verts[c], verts[a]);
    if (new THREE.Vector3().crossVectors(e1, e2).dot(n) < 0) triIdx.reverse();
    const pts: V3[] = [];
    for (let k = 0; k < 3; k++) {
      const p = triIdx[k];
      const q = triIdx[(k + 1) % 3];
      pts.push(cut.get(key(p, q))!.clone(), cut.get(key(q, p))!.clone());
    }
    panels.push({ pts, pent: false });
  }
  return panels;
}

function tri(pos: number[], a: V3, b: V3, c: V3) {
  pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

/** Clip triangle (a, b, c) to keep only the half-space z >= minZ. */
function triClipZ(pos: number[], a: V3, b: V3, c: V3, minZ: number) {
  const poly = [a, b, c];
  const out: V3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i];
    const nxt = poly[(i + 1) % poly.length];
    const curIn = cur.z >= minZ;
    const nxtIn = nxt.z >= minZ;
    if (curIn) out.push(cur);
    if (curIn !== nxtIn) {
      const t = (minZ - cur.z) / (nxt.z - cur.z);
      out.push(new THREE.Vector3().lerpVectors(cur, nxt, t));
    }
  }
  for (let i = 1; i < out.length - 1; i++) {
    tri(pos, out[0], out[i], out[i + 1]);
  }
}

function geoFrom(pos: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Build the classic 32-panel black-and-white soccer ball already rotated into
 * wall-local space and clipped at z >= minZ so the rear hemisphere never enters
 * the Research Library interior.
 */
function buildClippedBall(
  radius: number,
  ballZ: number,
  rotEuler: THREE.Euler,
  minZ: number,
): { hex: THREE.BufferGeometry; pent: THREE.BufferGeometry; seams: THREE.BufferGeometry } {
  const panels = soccerPanels();
  const hexPos: number[] = [];
  const pentPos: number[] = [];
  const seamPos: number[] = [];
  const INSET = 0.055;
  const qRot = new THREE.Quaternion().setFromEuler(rotEuler);
  const xf = (v: V3) => {
    const out = v.clone().applyQuaternion(qRot);
    out.z += ballZ;
    return out;
  };

  for (const p of panels) {
    const c = new THREE.Vector3();
    p.pts.forEach((q) => c.add(q));
    c.divideScalar(p.pts.length).normalize();
    let pts = p.pts;
    const nrm = new THREE.Vector3().crossVectors(
      new THREE.Vector3().subVectors(pts[1], pts[0]),
      new THREE.Vector3().subVectors(pts[2], pts[0]),
    );
    if (nrm.dot(c) < 0) pts = pts.slice().reverse();

    const outer = pts.map((q) => xf(q.clone().multiplyScalar(radius)));
    const inner = pts.map((q) => xf(new THREE.Vector3().copy(q).lerp(c, INSET).normalize().multiplyScalar(radius * 1.0015)));
    const mid = xf(c.clone().multiplyScalar(radius * 1.015));

    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      triClipZ(seamPos, outer[i], outer[j], inner[j], minZ);
      triClipZ(seamPos, outer[i], inner[j], inner[i], minZ);
    }
    const target = p.pent ? pentPos : hexPos;
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      triClipZ(target, inner[i], inner[j], mid, minZ);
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
 * Monumental cracked sandstone/plaster ring bursting outward around the giant
 * soccer ball. Clamped strictly inside [minY, maxY] and [minX, maxX] relative
 * to the ball centre so nothing clips through the ground, parapet roof, or
 * exterior wall edges.
 */
function buildBurst(
  holeR: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
) {
  const rnd = mulberry(2026);
  const plaster: number[] = [];
  const broken: number[] = [];
  const baseAng = rnd() * Math.PI * 2;
  const clampPt = (x: number, y: number, z: number) =>
    new THREE.Vector3(
      Math.max(bounds.minX, Math.min(bounds.maxX, x)),
      Math.max(bounds.minY, Math.min(bounds.maxY, y)),
      Math.max(BACK_CLIP_Z, z),
    );
  const P = (r: number, a: number, z: number) => clampPt(Math.cos(a) * r, Math.sin(a) * r, z);

  type Blk = { a0: number; a1: number; rIn0: number; rIn1: number; rOut0: number; rOut1: number; hIn: number; hOut: number; tilt: number };
  const blocks: Blk[] = [];

  // Two staggered courses of fractured sandstone masonry scaled to holeR.
  const courses = [
    // Inner course overlaps slightly at the root (gap: -0.04) so oblique sightlines never see
    // a bright sliver between adjacent shards and the ball edge (Billy t906u).
    { n: 14, in0: 0.91, out0: 1.13, out1: 1.25, hIn: holeR * 0.16, gap: -0.04 },
    { n: 16, in0: 1.15, out0: 1.24, out1: 1.34, hIn: holeR * 0.08, gap: 0.15 },
  ];
  for (const c of courses) {
    const span = (Math.PI * 2) / c.n;
    const off = rnd() * span;
    for (let i = 0; i < c.n; i++) {
      if (c.gap > 0.12 && rnd() < 0.2) continue;
      const a0 = baseAng + off + i * span + span * c.gap * 0.5;
      const a1 = baseAng + off + (i + 1) * span - span * c.gap * 0.5;
      blocks.push({
        a0,
        a1,
        rIn0: holeR * (c.in0 + rnd() * 0.035),
        rIn1: holeR * (c.in0 + rnd() * 0.035),
        rOut0: holeR * (c.out0 + rnd() * (c.out1 - c.out0)),
        rOut1: holeR * (c.out0 + rnd() * (c.out1 - c.out0)),
        hIn: c.hIn + rnd() * (holeR * 0.07),
        hOut: c.hIn * 0.36 + rnd() * (holeR * 0.025),
        tilt: (rnd() - 0.5) * (holeR * 0.045),
      });
    }
  }

  const addTri = (arr: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, outHint: THREE.Vector3) => {
    const n = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(b, a), new THREE.Vector3().subVectors(c, a));
    if (n.dot(outHint) < 0) tri(arr, a, c, b);
    else tri(arr, a, b, c);
  };

  for (const b of blocks) {
    const i0 = P(b.rIn0, b.a0, b.hIn);
    const i1 = P(b.rIn1, b.a1, b.hIn + b.tilt);
    const o1 = P(b.rOut1, b.a1, b.hOut);
    const o0 = P(b.rOut0, b.a0, b.hOut + b.tilt * 0.5);
    const am = (b.a0 + b.a1) / 2 + (rnd() - 0.5) * 0.07;
    const om = P(((b.rOut0 + b.rOut1) / 2) * (0.985 + rnd() * 0.03), am, b.hOut * 0.9);
    const im = P(((b.rIn0 + b.rIn1) / 2) * (0.97 + rnd() * 0.045), am + (rnd() - 0.5) * 0.04, b.hIn * 1.03);
    const front = [i0, o0, om, o1, i1, im];
    const cen = new THREE.Vector3();
    front.forEach((p) => cen.add(p));
    cen.divideScalar(front.length);
    for (let k = 0; k < front.length; k++) addTri(plaster, cen, front[k], front[(k + 1) % front.length], new THREE.Vector3(0, 0, 1));

    const back = (p: THREE.Vector3) => clampPt(p.x, p.y, -0.015);
    const bi0 = back(i0);
    const bi1 = back(i1);
    addTri(broken, i0, i1, bi1, new THREE.Vector3(-Math.cos(am), -Math.sin(am), 0));
    addTri(broken, i0, bi1, bi0, new THREE.Vector3(-Math.cos(am), -Math.sin(am), 0));

    const bo0 = back(o0);
    const bo1 = back(o1);
    const bom = back(om);
    const outDir = new THREE.Vector3(Math.cos(am), Math.sin(am), 0);
    addTri(broken, o0, om, bom, outDir);
    addTri(broken, o0, bom, bo0, outDir);
    addTri(broken, om, o1, bo1, outDir);
    addTri(broken, om, bo1, bom, outDir);

    const side0 = new THREE.Vector3(Math.sin(b.a0), -Math.cos(b.a0), 0);
    addTri(broken, i0, o0, bo0, side0);
    addTri(broken, i0, bo0, bi0, side0);
    const side1 = new THREE.Vector3(-Math.sin(b.a1), Math.cos(b.a1), 0);
    addTri(broken, i1, o1, bo1, side1);
    addTri(broken, i1, bo1, bi1, side1);
  }

  // Scattered loose sandstone chips around the fracture perimeter.
  for (let k = 0; k < 10; k++) {
    const a = rnd() * Math.PI * 2;
    const r = holeR * (1.32 + rnd() * 0.14);
    const cx = Math.cos(a) * r;
    const cy = Math.sin(a) * r;
    if (cx < bounds.minX + 0.15 || cx > bounds.maxX - 0.15 || cy < bounds.minY + 0.15 || cy > bounds.maxY - 0.15) continue;
    const sz = 0.055 + rnd() * 0.065;
    const pts: THREE.Vector3[] = [];
    const m = 5;
    const rot = rnd() * 6;
    for (let i = 0; i < m; i++) {
      const aa = rot + (i / m) * Math.PI * 2;
      const rr = sz * (0.7 + rnd() * 0.5);
      pts.push(clampPt(cx + Math.cos(aa) * rr * 1.25, cy + Math.sin(aa) * rr, 0.015));
    }
    const top = clampPt(cx, cy, 0.055 + rnd() * 0.03);
    for (let i = 0; i < m; i++) tri(plaster, top, pts[i], pts[(i + 1) % m]);
  }

  // Dark interior cavity shadow ring tucked immediately behind the ball/rim.
  const cav: number[] = [];
  const SEG = 56;
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * Math.PI * 2;
    const a1 = ((i + 1) / SEG) * Math.PI * 2;
    const ri = holeR * 0.62;
    const zi = -0.025;
    // Recessed dark shadow collar tucked behind the ball rim and inner plaster blocks
    tri(cav, P(ri, a0, zi), P(holeR * 1.08, a0, 0.012), P(holeR * 1.08, a1, 0.012));
    tri(cav, P(ri, a0, zi), P(holeR * 1.08, a1, 0.012), P(ri, a1, zi));
    tri(cav, P(holeR * 0.88, a0, 0.12), P(holeR * 1.05, a0, 0.012), P(holeR * 1.05, a1, 0.012));
    tri(cav, P(holeR * 0.88, a0, 0.12), P(holeR * 1.05, a1, 0.012), P(holeR * 0.88, a1, 0.12));
  }

  return { plaster: geoFrom(plaster), broken: geoFrom(broken), cavity: geoFrom(cav) };
}

// --------------------------------------------------- radiating wall cracks

function fractureDecalTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, S, S);
  const cx = S / 2;
  const cy = S / 2;
  const rnd = mulberry(90210);

  // Subtle ambient shadow halo around the burst opening
  const halo = g.createRadialGradient(cx, cy, S * 0.25, cx, cy, S * 0.44);
  halo.addColorStop(0, "rgba(38, 28, 20, 0.38)");
  halo.addColorStop(0.55, "rgba(52, 39, 28, 0.14)");
  halo.addColorStop(1, "rgba(52, 39, 28, 0)");
  g.fillStyle = halo;
  g.beginPath();
  g.arc(cx, cy, S * 0.44, 0, Math.PI * 2);
  g.fill();

  // Radiating architectural fracture cracks shooting outward from the burst ring
  const numCracks = 18;
  for (let i = 0; i < numCracks; i++) {
    const baseA = (i / numCracks) * Math.PI * 2 + (rnd() - 0.5) * 0.18;
    const len = S * (0.14 + rnd() * 0.15);
    let r = S * 0.28;
    let a = baseA;
    let x = cx + Math.cos(a) * r;
    let y = cy + Math.sin(a) * r;

    g.beginPath();
    g.moveTo(x, y);
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      r += len / steps;
      a += (rnd() - 0.5) * 0.13;
      x = cx + Math.cos(a) * r;
      y = cy + Math.sin(a) * r;
      g.lineTo(x, y);

      // Occasional fine branch crack
      if (s === 2 && rnd() > 0.45) {
        const ba = a + (rnd() > 0.5 ? 0.45 : -0.45);
        const bx = x + Math.cos(ba) * (S * 0.045);
        const by = y + Math.sin(ba) * (S * 0.045);
        g.save();
        g.strokeStyle = "rgba(44, 33, 24, 0.42)";
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(bx, by);
        g.stroke();
        g.restore();
      }
    }
    g.strokeStyle = "rgba(38, 28, 20, 0.58)";
    g.lineWidth = 3.2 - (i % 3) * 0.5;
    g.lineCap = "round";
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ----------------------------------------- stylized "Goalkeeper Hall of Fame"

function exteriorSignTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;

  const setFont = (weight: number, px: number, sp: number, family = '"Barlow Condensed", Teko, "Arial Narrow", sans-serif') => {
    g.font = `${weight} ${px}px ${family}`;
    try {
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${sp}px`;
    } catch {
      /* older canvas */
    }
  };

  const draw = () => {
    g.clearRect(0, 0, W, H);

    // Minimal contemporary museum facade title: one clean, understated line.
    g.textAlign = "center";
    g.textBaseline = "middle";
    setFont(600, 150, 26);
    g.fillStyle = "#2a1f18";
    g.fillText("GOALKEEPER HALL OF FAME", W / 2, H / 2);
  };

  draw();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  if (typeof document !== "undefined" && document.fonts) {
    Promise.all([
      document.fonts.load('700 292px "Barlow Condensed"'),
      document.fonts.load('700 236px "Barlow Condensed"'),
      document.fonts.load('600 56px "Barlow Condensed"'),
    ])
      .then(() => {
        draw();
        tex.needsUpdate = true;
      })
      .catch(() => undefined);
    if (!document.fonts.check('700 292px "Barlow Condensed"')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&display=swap";
      link.onload = () => {
        document.fonts.load('700 292px "Barlow Condensed"').then(() => {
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

export function buildExteriorBurstBall(wall: ExteriorWallMount): THREE.Group {
  const root = new THREE.Group();
  root.name = "exteriorBurstBall";
  root.position.set(wall.center.x, 0, wall.center.z);
  root.rotation.y = wall.yaw;

  const R = BALL_RADIUS;
  const ballZ = R * (2 * PROTRUDE - 1);
  const holeR = Math.sqrt(Math.max(0.0001, R * R - ballZ * ballZ));

  const matte = (color: number, roughness = 0.88) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.0, flatShading: true });

  // 1. Giant floor-to-ceiling crashing soccer ball (clipped at z >= BACK_CLIP_Z)
  const ball = new THREE.Group();
  ball.name = "burstBall";
  ball.position.set(BALL_OFFSET_X, BALL_CENTER_Y, 0);
  const bg = buildClippedBall(R, ballZ, new THREE.Euler(0.32, -0.28, 0.14), BACK_CLIP_Z);
  const seams = new THREE.Mesh(
    bg.seams,
    new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.95 }),
  );
  const hex = new THREE.Mesh(bg.hex, matte(0xf4efe4, 0.82));
  const pent = new THREE.Mesh(bg.pent, matte(0x261e1a, 0.88));
  ball.add(seams, hex, pent);
  root.add(ball);

  // 2. Jagged broken sandstone burst ring around the ball, clamped to wall bounds
  const halfW = wall.width / 2;
  const burstBounds = {
    minX: -halfW + 0.12 - BALL_OFFSET_X,
    maxX: halfW - 0.12 - BALL_OFFSET_X,
    minY: 0.03 - BALL_CENTER_Y,
    maxY: wall.height - 0.04 - BALL_CENTER_Y,
  };
  const burst = new THREE.Group();
  burst.name = "burstRing";
  burst.position.set(BALL_OFFSET_X, BALL_CENTER_Y, 0);
  const br = buildBurst(holeR, burstBounds);
  const cavity = new THREE.Mesh(
    br.cavity,
    new THREE.MeshBasicMaterial({ color: 0x1a1410 }),
  );
  // Match exterior sandstone tone while keeping crisp 3D faceted shading.
  // The exterior sandstone walls are unlit MeshBasicMaterial; lit MeshStandard shards were blown
  // out to pure white by the sun/hemisphere lights (Billy t885u). Use unlit sandstone with a
  // baked per-facet shade so the burst ring reads as the same warm honed sandstone.
  const facetMat = (geo: THREE.BufferGeometry, color: number) => {
    const pos = geo.getAttribute("position");
    const nrm = geo.getAttribute("normal");
    const base = new THREE.Color(color);
    const L = new THREE.Vector3(-0.35, 0.6, 0.72).normalize();
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const d = nrm.getX(i) * L.x + nrm.getY(i) * L.y + nrm.getZ(i) * L.z;
      const shade = 0.8 + 0.18 * Math.max(0, Math.min(1, d));
      cols[i * 3] = base.r * shade;
      cols[i * 3 + 1] = base.g * shade;
      cols[i * 3 + 2] = base.b * shade;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    return new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  };
  const plaster = new THREE.Mesh(br.plaster, facetMat(br.plaster, wall.wallColor));
  const broken = new THREE.Mesh(br.broken, facetMat(br.broken, wall.wallColor));
  plaster.name = "burstPlaster";
  broken.name = "burstBroken";
  cavity.name = "burstCavity";
  burst.add(cavity, plaster, broken);
  root.add(burst);

  // 3. Radiating fracture crack decal flush on the sandstone facade behind the burst shards
  const decalSize = Math.min(wall.height - 0.08, holeR * 2.85);
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(decalSize, decalSize),
    new THREE.MeshBasicMaterial({
      map: fractureDecalTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  decal.name = "burstCracks";
  decal.position.set(BALL_OFFSET_X, BALL_CENTER_Y, 0.012);
  root.add(decal);

  // 4. Stylized "Goalkeeper Hall of Fame" architectural lettering on the left side of the wall
  // Compact single-line title centred over the back-wall window bay, in the solid header band.
  const signW = 5.4;
  const signH = 2.7; // same 2:1 aspect as the 2048x1024 texture
  // Centred on the left half of the exterior wall at a comfortable mid-wall height, balancing the ball on the right.
  const signX = -2.55;
  const signY = 2.18;
  const signTex = exteriorSignTexture();
  const signPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshBasicMaterial({
      map: signTex,
      transparent: true,
      depthWrite: false,
    }),
  );
  signPlane.name = "exteriorHallTitle";
  signPlane.position.set(signX, signY, 0.025);
  root.add(signPlane);

  root.traverse((o) => {
    o.raycast = () => {};
  });
  return root;
}
