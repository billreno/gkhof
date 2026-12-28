import * as THREE from "three";
import { ARCHIVE_OUTER_POLY } from "./americanArchiveData";

/**
 * The passage between the American Goalkeeping Archive
 * and the Women's Hall holds the stone 1992 Backpass Law memorial (GKH-378).
 * The glove drying line stands separately along the exterior left side of the complex.
 */


function buildGloveShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Wrist bottom-left
  s.moveTo(-0.036, 0.000);
  // Wrist left edge up to the heel of the palm
  s.quadraticCurveTo(-0.041, 0.026, -0.047, 0.052);
  // Thumb root sweeping out to the thumb
  s.bezierCurveTo(-0.062, 0.062, -0.080, 0.074, -0.092, 0.096);
  // Thumb outer edge to rounded thumb tip
  s.bezierCurveTo(-0.102, 0.114, -0.104, 0.132, -0.092, 0.142);
  s.quadraticCurveTo(-0.082, 0.148, -0.073, 0.138);
  // Inner thumb edge back down to the thumb-index web
  s.bezierCurveTo(-0.064, 0.126, -0.056, 0.116, -0.049, 0.118);
  // Index outer edge
  s.bezierCurveTo(-0.050, 0.140, -0.050, 0.166, -0.048, 0.184);
  // Index tip (rounded, slightly tapered)
  s.bezierCurveTo(-0.047, 0.202, -0.036, 0.208, -0.027, 0.203);
  s.bezierCurveTo(-0.020, 0.199, -0.019, 0.190, -0.019, 0.180);
  // Down to the index-middle gusset
  s.lineTo(-0.0185, 0.140);
  s.quadraticCurveTo(-0.0165, 0.133, -0.0145, 0.140);
  // Middle finger left edge
  s.lineTo(-0.0145, 0.196);
  s.bezierCurveTo(-0.0145, 0.216, -0.004, 0.224, 0.004, 0.219);
  s.bezierCurveTo(0.011, 0.215, 0.012, 0.206, 0.012, 0.196);
  // Middle-ring gusset
  s.lineTo(0.0125, 0.142);
  s.quadraticCurveTo(0.0145, 0.135, 0.0165, 0.142);
  // Ring finger
  s.lineTo(0.017, 0.184);
  s.bezierCurveTo(0.017, 0.202, 0.027, 0.209, 0.035, 0.204);
  s.bezierCurveTo(0.041, 0.200, 0.042, 0.192, 0.042, 0.182);
  // Ring-pinky gusset
  s.lineTo(0.0425, 0.136);
  s.quadraticCurveTo(0.0445, 0.130, 0.0465, 0.136);
  // Pinky (shorter, lower)
  s.lineTo(0.0475, 0.156);
  s.bezierCurveTo(0.048, 0.172, 0.057, 0.177, 0.063, 0.171);
  s.bezierCurveTo(0.068, 0.166, 0.068, 0.158, 0.067, 0.150);
  // Outer palm edge down to wrist
  s.bezierCurveTo(0.065, 0.124, 0.060, 0.096, 0.054, 0.072);
  s.quadraticCurveTo(0.048, 0.040, 0.040, 0.000);
  // Wrist bottom
  s.quadraticCurveTo(0.002, -0.004, -0.036, 0.000);
  s.closePath();
  return s;
}




export function buildAlleyEasterEggs(scene: THREE.Scene): THREE.Group {
  const root = new THREE.Group();
  root.name = "alley-easter-eggs";
  scene.updateMatrixWorld(true);

  const arch = scene.getObjectByName("american-goalkeeping-archive");
  const wallPoint = (u: number, v: number) => {
    const p = new THREE.Vector3(-u, 0, v);
    return arch ? arch.localToWorld(p) : p.set(-0.3, 0, -21);
  };
  // Straight diagonal Archive wall facing the Women's Hall.
  const start = wallPoint(9.4, -22);
  const end = wallPoint(33, -44);
  const along = end.clone().sub(start).setY(0).normalize();
  const normal = new THREE.Vector3(-along.z, 0, along.x).normalize();
  if (normal.x < 0) normal.negate();

  // Prefer the wider northern part of the passage.
  const t = THREE.MathUtils.clamp((-21 - start.z) / (end.z - start.z), 0.05, 0.95);
  const anchor = start.clone().lerp(end, t);
  anchor.y = 0;

  const region = new THREE.Box3(
    new THREE.Vector3(anchor.x - 7, -2, anchor.z - 7),
    new THREE.Vector3(anchor.x + 9, 6, anchor.z + 7),
  );
  const nearby: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    if (!m.geometry.boundingBox) return;
    const bb = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if ((m as THREE.InstancedMesh).isInstancedMesh) {
      const im = m as THREE.InstancedMesh;
      if (!im.boundingBox) im.computeBoundingBox();
      if (im.boundingBox) bb.copy(im.boundingBox).applyMatrix4(im.matrixWorld);
    }
    if (bb.intersectsBox(region)) nearby.push(m);
  });

  const ray = new THREE.Raycaster();
  const cast = (origin: THREE.Vector3, dir: THREE.Vector3, far: number): THREE.Intersection | null => {
    ray.set(origin, dir);
    ray.near = 0;
    ray.far = far;
    const saved: [THREE.Material, THREE.Side][] = [];
    for (const m of nearby) {
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (mat && mat.side !== THREE.DoubleSide) {
          saved.push([mat, mat.side]);
          mat.side = THREE.DoubleSide;
        }
      }
    }
    let hits: THREE.Intersection[] = [];
    try {
      hits = ray.intersectObjects(nearby, false);
    } finally {
      // Restore in reverse order in case a material is shared.
      for (let i = saved.length - 1; i >= 0; i--) saved[i][0].side = saved[i][1];
    }
    return hits.find((h) => {
      const mm = (h.object as THREE.Mesh).material;
      const mat = Array.isArray(mm) ? mm[h.face?.materialIndex ?? 0] : mm;
      return !mat || (mat.visible && !(mat.transparent && mat.opacity < 0.5));
    }) ?? null;
  };

  let wallOffset = 0.06;
  const wallHits: unknown[] = [];
  for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) {
    for (const y of [0.3, 1.2, 2.2, 3.0]) {
      const p = anchor.clone().addScaledVector(along, x);
      p.y = y;
      const hit = cast(p.clone().addScaledVector(normal, 1.5), normal.clone().negate(), 2.5);
      if (hit) {
        const off = hit.point.clone().sub(anchor).dot(normal);
        wallHits.push({ x, y, off: +off.toFixed(3), name: hit.object.name });
        if (off < 0.6) wallOffset = Math.max(wallOffset, off);
      }
    }
  }

  let ground = -Infinity;
  const groundHits: unknown[] = [];
  for (const x of [-1.7, 0, 1.7]) {
    for (const z of [0.2, 0.65, 1.2]) {
      const p = anchor.clone().addScaledVector(along, x).addScaledVector(normal, wallOffset + z);
      p.y = 1.0;
      const hit = cast(p, new THREE.Vector3(0, -1, 0), 2);
      if (hit) {
        groundHits.push({ x, z, y: +hit.point.y.toFixed(3), name: hit.object.name });
        ground = Math.max(ground, hit.point.y);
      }
    }
  }
  if (!Number.isFinite(ground)) ground = 0;
  root.position.copy(anchor).addScaledVector(normal, wallOffset);
  root.position.y = ground;
  root.rotation.y = Math.atan2(normal.x, normal.z);

  const oppositeOrigin = root.position.clone().addScaledVector(normal, 0.1);
  oppositeOrigin.y = ground + 1.5;
  const opposite = cast(oppositeOrigin, normal, 15);
  const width = opposite ? opposite.distance + 0.1 : 6;

  const materials = new Map<number, THREE.MeshBasicMaterial>();
  const solid = (color: number): THREE.MeshBasicMaterial => {
    let m = materials.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color, vertexColors: true });
      materials.set(color, m);
    }
    return m;
  };
  const WALNUT = 0x79502f, DARKWOOD = 0x51351f, LIGHTWOOD = 0xb58a58;
  const BRASS = 0xc9a45c, CREAM = 0xf1e6cd, GREEN = 0x315b50;
  const STONE = 0xc9c0ad, STONEDARK = 0x9d9483;

  const light = new THREE.Vector3(-0.35, 0.85, 0.5).normalize();
  function mesh(parentObj: THREE.Object3D, geo: THREE.BufferGeometry, color: number,
    x: number, y: number, z: number, name = ""): THREE.Mesh {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const n = geo.attributes.normal;
    const colors = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) {
      const d = n.getX(i) * light.x + n.getY(i) * light.y + n.getZ(i) * light.z;
      const s = 0.76 + 0.24 * Math.max(-0.5, d);
      colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = Math.min(1, s);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const m = new THREE.Mesh(geo, solid(color));
    m.position.set(x, y, z);
    m.name = name;
    parentObj.add(m);
    return m;
  }
  const box = (p: THREE.Object3D, w: number, h: number, d: number, color: number,
    x: number, y: number, z: number, name = "") =>
    mesh(p, new THREE.BoxGeometry(w, h, d), color, x, y, z, name);

  function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, color: number, segments = 12): THREE.Mesh {
    const dir = b.clone().sub(a);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const m = mesh(p, new THREE.CylinderGeometry(r, r, dir.length(), segments), color, mid.x, mid.y, mid.z);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  }
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  type Line = { text: string; size: number; color?: string; font?: string; y: number };
  function sign(p: THREE.Object3D, w: number, h: number, x: number, y: number, z: number,
    bg: string, fg: string, lines: Line[], border = BRASS): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    p.add(g);
    // Backing, separate frame rails, and a recessed-from-frame printed face.
    box(g, w, h, 0.045, DARKWOOD, 0, 0, 0, "sign-backing");
    const cv = document.createElement("canvas");
    cv.width = 1600;
    cv.height = Math.round(1600 * h / w);
    const c = cv.getContext("2d")!;
    c.fillStyle = bg;
    c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = fg;
    c.globalAlpha = 0.45;
    c.lineWidth = 5;
    c.strokeRect(24, 24, cv.width - 48, cv.height - 48);
    c.globalAlpha = 1;
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const l of lines) {
      let size = l.size;
      const family = l.font ?? "Georgia, 'Times New Roman', serif";
      do {
        c.font = `700 ${size}px ${family}`;
        if (c.measureText(l.text).width <= cv.width - 120) break;
        size -= 2;
      } while (size > 12);
      c.fillStyle = l.color ?? fg;
      c.fillText(l.text, cv.width / 2, l.y * cv.height);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.025, h - 0.025), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.z = 0.0345;
    face.name = "sign-lettering";
    g.add(face);
    const f = 0.045;
    box(g, w + 2 * f, f, 0.085, border, 0, h / 2 + f / 2, 0.005);
    box(g, w + 2 * f, f, 0.085, border, 0, -h / 2 - f / 2, 0.005);
    box(g, f, h, 0.085, border, -w / 2 - f / 2, 0, 0.005);
    box(g, f, h, 0.085, border, w / 2 + f / 2, 0, 0.005);
    return g;
  }

  const gloveShape = buildGloveShape();
  function glove(p: THREE.Object3D, x: number, top: number, z: number, color: number,
    accent: number, mirror: boolean, scale = 2.15, tilt = 0): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, top, z);
    g.rotation.z = tilt;
    p.add(g);
    const inner = new THREE.Group();
    inner.rotation.z = Math.PI; // cuff at the top, fingers hanging down
    inner.scale.setScalar(scale);
    g.add(inner);
    const geo = new THREE.ExtrudeGeometry(gloveShape, {
      depth: 0.014, bevelEnabled: true, bevelThickness: 0.006,
      bevelSize: 0.0035, bevelSegments: 3, curveSegments: 12, steps: 1,
    });
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const dome = Math.max(0, 1 - ((px + 0.005) / 0.075) ** 2 - ((py - 0.1) / 0.13) ** 2);
      pos.setXYZ(i, mirror ? -px : px, py, pz + (pz > 0.007 ? 0.005 * dome : 0));
    }
    if (mirror) {
      // Reverse triangle winding for the mirrored glove.
      for (let i = 0; i < pos.count; i += 3) {
        const a = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
        const b = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
        pos.setXYZ(i + 1, b.x, b.y, b.z);
        pos.setXYZ(i + 2, a.x, a.y, a.z);
      }
    }
    geo.computeVertexNormals();
    mesh(inner, geo, color, 0, 0, 0, "drying-goalkeeper-glove");

    // Wrist strap wraps around the cuff.
    const strap = new THREE.Shape();
    strap.moveTo(-0.039, 0.012);
    strap.lineTo(0.043, 0.012);
    strap.lineTo(0.046, 0.039);
    strap.lineTo(-0.043, 0.039);
    strap.closePath();
    const sg = new THREE.ExtrudeGeometry(strap, { depth: 0.047, bevelEnabled: false });
    if (mirror) {
      sg.scale(-1, 1, 1);
      // Keep the mirrored strap visible from both sides.
    }
    mesh(inner, sg, accent, 0, 0, -0.013, "glove-wrist-strap");
    if (mirror) {
      // Reverse winding after mirroring.
      const sp = sg.attributes.position;
      for (let i = 0; i < sp.count; i += 3) {
        const a = new THREE.Vector3().fromBufferAttribute(sp, i + 1);
        const b = new THREE.Vector3().fromBufferAttribute(sp, i + 2);
        sp.setXYZ(i + 1, b.x, b.y, b.z);
        sp.setXYZ(i + 2, a.x, a.y, a.z);
      }
      sg.computeVertexNormals();
    }

    // Raised backhand padding, kept clear of the glove surface.
    const pad = new THREE.Shape();
    pad.moveTo(-0.031, 0.061);
    pad.quadraticCurveTo(0.004, 0.052, 0.041, 0.064);
    pad.lineTo(0.046, 0.112);
    pad.quadraticCurveTo(0.005, 0.127, -0.036, 0.111);
    pad.closePath();
    const pg = new THREE.ExtrudeGeometry(pad, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 });
    const padMesh = mesh(inner, pg, accent, 0, 0, 0.027, "glove-backhand-padding");
    if (mirror) padMesh.position.x = -0.010;
    return g;
  }

  const palette: [number, number][] = [
    [0xe8b83f, 0x294f4a],
    [0x4f9c91, 0xf0e5c8],
    [0xd87552, 0x493b36],
    [0x6d8fbd, 0xf0e5c8],
  ];

  function basket(p: THREE.Object3D, x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    p.add(g);
    mesh(g, new THREE.CylinderGeometry(0.29, 0.23, 0.34, 32, 1, true), LIGHTWOOD, 0, 0.17, 0);
    // Open-ended cylinder: add an inner wall and bottom.
    const inside = mesh(g, new THREE.CylinderGeometry(0.265, 0.21, 0.31, 32, 1, true), DARKWOOD, 0, 0.18, 0);
    inside.geometry.scale(-1, 1, 1);
    const idx = inside.geometry.index;
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i + 1), b = idx.getX(i + 2);
        idx.setX(i + 1, b); idx.setX(i + 2, a);
      }
    }
    inside.geometry.computeVertexNormals();
    mesh(g, new THREE.CylinderGeometry(0.23, 0.23, 0.035, 32), DARKWOOD, 0, 0.018, 0);
    for (let i = 0; i < 5; i++) {
      const y = 0.045 + i * 0.069;
      const r = 0.236 + (y / 0.34) * 0.06;
      const ring = mesh(g, new THREE.TorusGeometry(r, i === 4 ? 0.022 : 0.012, 8, 40), i === 4 ? WALNUT : 0xc9a374, 0, y, 0);
      ring.rotation.x = Math.PI / 2;
    }
    // Folded towels resting inside.
    for (let i = 0; i < 2; i++) {
      const towel = box(g, 0.34 - i * 0.04, 0.065, 0.25, i ? CREAM : GREEN, 0, 0.29 + i * 0.07, 0);
      towel.rotation.y = i ? 0.25 : -0.15;
    }
  }

  function flowers(p: THREE.Object3D, x: number, z: number, count = 5): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    p.add(g);
    mesh(g, new THREE.CylinderGeometry(0.13, 0.10, 0.25, 24), 0x6f8c7c, 0, 0.125, 0);
    const rim = mesh(g, new THREE.TorusGeometry(0.13, 0.018, 8, 24), 0x86a18f, 0, 0.25, 0);
    rim.rotation.x = Math.PI / 2;
    for (let i = 0; i < count; i++) {
      const a = i * 2.399;
      const spread = i === 0 ? 0 : 0.15;
      const fx = Math.cos(a) * spread, fz = Math.sin(a) * spread * 0.65;
      const fy = 0.57 + (i % 3) * 0.09;
      rod(g, V(0, 0.22, 0), V(fx, fy, fz), 0.009, 0x527447, 6);
      const leaf = mesh(g, new THREE.SphereGeometry(1, 10, 8), 0x64894e, fx * 0.6 + (i % 2 ? 0.045 : -0.045), 0.39 + i * 0.018, fz * 0.6);
      leaf.scale.set(0.075, 0.022, 0.035);
      leaf.rotation.z = i % 2 ? 0.5 : -0.5;
      for (let k = 0; k < 7; k++) {
        const pa = k * Math.PI * 2 / 7;
        const petal = mesh(g, new THREE.SphereGeometry(1, 10, 8), i % 2 ? 0xf4ead2 : 0xf0d58b, fx + Math.cos(pa) * 0.043, fy + Math.sin(pa) * 0.043, fz);
        petal.scale.set(0.039, 0.023, 0.014);
        petal.rotation.z = pa;
      }
      const center = mesh(g, new THREE.SphereGeometry(0.025, 12, 10), 0xc58b32, fx, fy, fz + 0.018);
      center.scale.z = 0.55;
    }
  }

  const options = {} as Record<"a" | "c", THREE.Group>;
  for (const key of ["a", "c"] as const) {
    const g = new THREE.Group();
    g.name = "alley-" + (key === "a" ? "glove-drying-line" : "backpass-memorial");
    options[key] = g;
    root.add(g);
  }
  // The memorial stands alone, centered in the original alley display area.
  options.c.position.x = 0;

  // A — freestanding clothesline with pegged goalkeeper gloves.
  {
    const g = options.a;
    const z = 0.55;
    for (const x of [-1.65, 1.65]) {
      box(g, 0.30, 0.09, 0.48, DARKWOOD, x, 0.035, z);
      box(g, 0.10, 2.55, 0.10, WALNUT, x, 1.335, z);
      mesh(g, new THREE.SphereGeometry(0.078, 16, 12), BRASS, x, 2.64, z);
      // Wall ties stabilize each post.
      rod(g, V(x, 2.30, 0.015), V(x, 2.30, z), 0.025, DARKWOOD);
      box(g, 0.16, 0.22, 0.035, DARKWOOD, x, 2.30, 0.025);
    }
    const curve = new THREE.CatmullRomCurve3([
      V(-1.65, 2.43, z), V(-0.85, 2.34, z), V(0, 2.30, z), V(0.85, 2.34, z), V(1.65, 2.43, z),
    ]);
    mesh(g, new THREE.TubeGeometry(curve, 64, 0.014, 8, false), 0x6b5138, 0, 0, 0, "glove-drying-line");
    const xs = [-1.25, -0.82, -0.23, 0.23, 0.82, 1.25];
    xs.forEach((x, i) => {
      const u = (x + 1.65) / 3.3;
      const y = 2.30 + 0.13 * Math.pow(Math.abs(x) / 1.65, 1.7);
      const pair = palette[Math.floor(i / 2)];
      glove(g, x, y - 0.015, z + 0.015, pair[0], pair[1], i % 2 === 1, 2.25, (u - 0.5) * -0.10);
      box(g, 0.045, 0.15, 0.035, LIGHTWOOD, x, y - 0.025, z + 0.105, "wooden-clothespin");
      box(g, 0.045, 0.15, 0.035, LIGHTWOOD, x, y - 0.025, z - 0.065, "wooden-clothespin");
    });
    basket(g, 1.05, 0.48);
  }

  // C — playful stone memorial to the hand-gathered backpass.
  {
    const g = options.c;
    box(g, 2.65, 0.12, 0.95, STONEDARK, 0, 0.05, 0.53, "memorial-base");
    box(g, 2.35, 0.12, 0.73, STONE, 0, 0.17, 0.46, "memorial-step");
    const s = new THREE.Shape();
    s.moveTo(-0.72, 0);
    s.lineTo(0.72, 0);
    s.lineTo(0.72, 1.48);
    s.bezierCurveTo(0.72, 2.02, 0.39, 2.20, 0, 2.20);
    s.bezierCurveTo(-0.39, 2.20, -0.72, 2.02, -0.72, 1.48);
    s.closePath();
    mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 24 }), 0xb8ae9a, 0, 0.23, 0.20, "backpass-memorial-stone");

    // Option D's exact wording, laid out on the stone's inscription panel.
    sign(g, 1.30, 1.50, 0, 1.22, 0.515, "#294d45", "#fff3d6", [
      { text: "1992", size: 250, y: 0.15, color: "#f0cf83" },
      { text: "BACKPASS LAW", size: 128, y: 0.315, font: "Montserrat, Arial, sans-serif" },
      { text: "MEMORIAL", size: 128, y: 0.405, font: "Montserrat, Arial, sans-serif" },
      { text: "From 1992, goalkeepers could", size: 66, y: 0.535 },
      { text: "no longer handle a ball", size: 66, y: 0.605 },
      { text: "deliberately kicked to them", size: 66, y: 0.675 },
      { text: "by a teammate.", size: 66, y: 0.745 },
      { text: "Introduced to discourage", size: 60, y: 0.83 },
      { text: "time-wasting.", size: 60, y: 0.895 },
      { text: "“Use your feet.”", size: 92, y: 0.955, color: "#f0cf83" },
    ], BRASS);

    // Small arched-top medallion above the inscription.
    const med = mesh(g, new THREE.CylinderGeometry(0.15, 0.15, 0.035, 40), BRASS, 0, 2.22, 0.505);
    med.rotation.x = Math.PI / 2;
    const medInner = mesh(g, new THREE.CylinderGeometry(0.115, 0.115, 0.025, 40), GREEN, 0, 2.22, 0.535);
    medInner.rotation.x = Math.PI / 2;
    // A simple embossed glove on the medallion.
    const mini = glove(g, 0, 2.32, 0.555, CREAM, BRASS, false, 0.85);

    mini.name = "memorial-glove-emblem";
    for (const x of [-0.98, 0.98]) {
      const fg = new THREE.Group();
      fg.position.set(x, 0.23, 0.60);
      g.add(fg);
      flowers(fg, 0, 0);
    }
  }

  // Left side when facing the museum's front entrance: the Archive's outer +u wall.
  // Keep the drying line near the front corner, where visitors can discover it.
  {
    const leftU = Math.max(...ARCHIVE_OUTER_POLY.map((point) => point[0]));
    const leftV = -10;
    const leftAnchor = wallPoint(leftU, leftV);
    leftAnchor.y = 0;
    const leftNormal = wallPoint(leftU + 1, leftV).sub(wallPoint(leftU, leftV)).setY(0).normalize();
    const leftYaw = Math.atan2(leftNormal.x, leftNormal.z);
    const leftAlong = V(Math.cos(leftYaw), 0, -Math.sin(leftYaw));
    const leftRegion = new THREE.Box3(
      new THREE.Vector3(leftAnchor.x - 5, -2, leftAnchor.z - 5),
      new THREE.Vector3(leftAnchor.x + 5, 6, leftAnchor.z + 5),
    );
    nearby.length = 0;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.geometry || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
      for (let q: THREE.Object3D | null = m; q; q = q.parent) if (!q.visible) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (!m.geometry.boundingBox) return;
      const bb = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
      const im = m as THREE.InstancedMesh;
      if (im.isInstancedMesh) {
        if (!im.boundingBox) im.computeBoundingBox();
        if (im.boundingBox) bb.copy(im.boundingBox).applyMatrix4(m.matrixWorld);
      }
      if (bb.intersectsBox(leftRegion)) nearby.push(m);
    });

    // Test only meshes whose bounds intersect this particular ray.
    const leftBounds = nearby.map((m) => {
      const im = m as THREE.InstancedMesh;
      const bounds = im.isInstancedMesh && im.boundingBox ? im.boundingBox : m.geometry.boundingBox!;
      return { m, box: bounds.clone().applyMatrix4(m.matrixWorld) };
    });
    const leftCast = (origin: THREE.Vector3, dir: THREE.Vector3, far: number): THREE.Intersection | null => {
      ray.set(origin, dir);
      ray.near = 0;
      ray.far = far;
      const candidates = leftBounds.filter(({ box }) => {
        const point = ray.ray.intersectBox(box, new THREE.Vector3());
        return point !== null && point.distanceTo(origin) <= far;
      }).map(({ m }) => m);
      const saved: [THREE.Material, THREE.Side][] = [];
      for (const m of candidates) {
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          if (mat && mat.side !== THREE.DoubleSide) {
            saved.push([mat, mat.side]);
            mat.side = THREE.DoubleSide;
          }
        }
      }
      try {
        return ray.intersectObjects(candidates, false).find((h) => {
          const mm = (h.object as THREE.Mesh).material;
          const mat = Array.isArray(mm) ? mm[h.face?.materialIndex ?? 0] : mm;
          return !mat || (mat.visible && !(mat.transparent && mat.opacity < 0.5));
        }) ?? null;
      } finally {
        for (let i = saved.length - 1; i >= 0; i--) saved[i][0].side = saved[i][1];
      }
    };

    // The Archive's left exterior face is the outer polygon at u = 58.76.
    // Its rendered cladding can be batched, so use that structural plane directly.
    const leftWall = 0;
    const leftWallHits: unknown[] = [{ x: -1.65, off: leftWall }, { x: 1.65, off: leftWall }];
    // Embed the backs of the wall-tie plates 3 mm into the wall so they sit flush.
    const leftOffset = leftWall - 0.0105;
    let leftGround = -Infinity;
    const leftGroundHits: unknown[] = [];
    for (const x of [-1.65, 0, 1.65]) {
      for (const z of [0.31, 0.55, 0.79]) {
        const q = leftAnchor.clone().addScaledVector(leftAlong, x).addScaledVector(leftNormal, leftOffset + z);
        q.y = 1;
        const hit = leftCast(q, V(0, -1, 0), 2);
        if (hit) {
          leftGround = Math.max(leftGround, hit.point.y);
          leftGroundHits.push({ x, z, y: +hit.point.y.toFixed(3), name: hit.object.name });
        }
      }
    }
    if (!Number.isFinite(leftGround)) leftGround = -0.02;
    const mount = new THREE.Group();
    mount.name = "left-exterior-glove-drying-line";
    mount.position.copy(leftAnchor).addScaledVector(leftNormal, leftOffset);
    mount.position.y = leftGround;
    mount.rotation.y = leftYaw;
    options.a.position.set(0, 0, 0);
    mount.add(options.a);
    mount.userData.placement = {
      archiveU: leftU, archiveV: leftV,
      anchor: mount.position.toArray(), normal: leftNormal.toArray(),
      wallHits: leftWallHits, groundHits: leftGroundHits,
    };
    root.updateMatrixWorld(true);
    mount.updateMatrixWorld(true);
    root.attach(mount);
  }

  scene.add(root);
  root.updateMatrixWorld(true);

  root.userData = {
    ...root.userData,
    placement: { anchor: root.position.toArray(), normal: normal.toArray(), width, wallOffset, wallHits, groundHits },
  };
  return root;
}
