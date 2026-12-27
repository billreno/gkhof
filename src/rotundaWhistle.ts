// Rebuilt 2012 Olympic semifinal referee whistle: a Fox 40 Classic-style pealess whistle,
// steel split ring and swivel clip, with a woven lanyard resting on an ivory cushion.
// All modelling below is in millimetres.
import * as THREE from "three";

type P3 = [number, number, number];

function texture(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number, color = true): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Smooth across shallow angles while keeping deliberate chamfers crisp. */
function smoothNormals(source: THREE.BufferGeometry, angle = 0.85): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const faces: THREE.Vector3[] = [];
  const map = new Map<string, number[]>();
  const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1000)).join(",");
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const n = b.sub(a).cross(c.sub(a)).normalize();
    faces.push(n);
    for (let j = 0; j < 3; j++) {
      const k = key(i + j);
      const list = map.get(k);
      if (list) list.push(i / 3);
      else map.set(k, [i / 3]);
    }
  }
  const out = new Float32Array(p.count * 3);
  const threshold = Math.cos(angle);
  const sum = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const n = faces[Math.floor(i / 3)];
    sum.set(0, 0, 0);
    for (const f of map.get(key(i))!) {
      if (faces[f].dot(n) >= threshold) sum.add(faces[f]);
    }
    if (sum.lengthSq() < 1e-10) sum.copy(n);
    sum.normalize();
    out[i * 3] = sum.x;
    out[i * 3 + 1] = sum.y;
    out[i * 3 + 2] = sum.z;
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return geo;
}

/** Closed outline with individually rounded corners: [x, y, corner radius]. */
function rounded(points: [number, number, number][], path: THREE.Path = new THREE.Shape()): THREE.Path {
  const n = points.length;
  const corners = points.map((pt, i) => {
    const p = new THREE.Vector2(pt[0], pt[1]);
    const prev = points[(i + n - 1) % n], next = points[(i + 1) % n];
    const a = new THREE.Vector2(prev[0], prev[1]).sub(p);
    const b = new THREE.Vector2(next[0], next[1]).sub(p);
    const r = Math.min(pt[2], a.length() * 0.45, b.length() * 0.45);
    return { p, a: p.clone().add(a.normalize().multiplyScalar(r)), b: p.clone().add(b.normalize().multiplyScalar(r)) };
  });
  path.moveTo(corners[0].b.x, corners[0].b.y);
  for (let j = 1; j <= n; j++) {
    const c = corners[j % n];
    path.lineTo(c.a.x, c.a.y);
    path.quadraticCurveTo(c.p.x, c.p.y, c.b.x, c.b.y);
  }
  path.closePath();
  return path;
}

function shape(points: [number, number, number][]): THREE.Shape {
  return rounded(points, new THREE.Shape()) as THREE.Shape;
}

function roundedRect(w: number, h: number, r: number, cx = 0, cy = 0): THREE.Shape {
  return shape([
    [cx - w / 2, cy - h / 2, r],
    [cx + w / 2, cy - h / 2, r],
    [cx + w / 2, cy + h / 2, r],
    [cx - w / 2, cy + h / 2, r],
  ]);
}

/** Extrusion centred on z; width is the total width including bevels. */
function extrude(s: THREE.Shape, width: number, bevel: number): THREE.BufferGeometry {
  const depth = Math.max(0.1, width - 2 * bevel);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    steps: 1,
    curveSegments: 10,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Horizontal slab whose bottom is at y = 0. */
function slab(w: number, d: number, h: number, r: number, bevel: number): THREE.BufferGeometry {
  const geo = extrude(roundedRect(w, d, r), h, bevel);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, h / 2, 0);
  return smoothNormals(geo);
}

/** Cross-section in (z, y), extruded along x from x0 to x1. */
function alongX(s: THREE.Shape, x0: number, x1: number, bevel: number): THREE.BufferGeometry {
  const geo = extrude(s, x1 - x0, bevel);
  const m = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(1, 0, 0),
  );
  m.setPosition((x0 + x1) / 2, 0, 0);
  geo.applyMatrix4(m);
  return geo;
}

export function createRotundaWhistle(walnut: THREE.Material, brass: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.name = "rotunda-2012-whistle";
  g.scale.setScalar(0.001);

  const add = (parent: THREE.Object3D, name: string, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const tube = (parent: THREE.Object3D, name: string, pts: P3[], radius: number, mat: THREE.Material, closed = false, segments = 96): THREE.Mesh => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, "centripetal");
    const m = add(parent, name, new THREE.TubeGeometry(curve, segments, radius, 12, closed), mat);
    if (!closed) {
      for (const end of [pts[0], pts[pts.length - 1]]) {
        const cap = add(parent, name + "-end", new THREE.SphereGeometry(radius, 12, 8), mat);
        cap.position.set(...end);
      }
    }
    return m;
  };

  // Studio-like reflections so the black lacquer and steel read clearly under the vitrine lighting.
  const env = texture((c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#f4f1e8");
    grad.addColorStop(0.35, "#b9b6ae");
    grad.addColorStop(0.5, "#4a4742");
    grad.addColorStop(0.62, "#77736b");
    grad.addColorStop(1, "#2c2925");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffffff";
    c.fillRect(w * 0.08, h * 0.12, w * 0.16, h * 0.30);
    c.fillRect(w * 0.55, h * 0.18, w * 0.22, h * 0.20);
    c.fillStyle = "#171717";
    c.fillRect(w * 0.32, h * 0.2, w * 0.08, h * 0.42);
    c.fillRect(w * 0.84, h * 0.15, w * 0.07, h * 0.45);
  }, 512, 256);
  env.wrapS = env.wrapT = THREE.ClampToEdgeWrapping;
  env.mapping = THREE.EquirectangularReflectionMapping;

  const brushed = texture((c, w, h) => {
    c.fillStyle = "#b8b8b8";
    c.fillRect(0, 0, w, h);
    let seed = 2012;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < h; y++) {
      const v = 145 + Math.floor(rnd() * 90);
      c.fillStyle = `rgb(${v},${v},${v})`;
      c.fillRect(0, y, w, 1);
    }
  }, 256, 256, false);
  brushed.repeat.set(0.08, 0.08);

  const weave = texture((c, w, h) => {
    c.fillStyle = "#171717";
    c.fillRect(0, 0, w, h);
    for (let y = -16; y < h + 16; y += 8) {
      for (let x = -16; x < w + 16; x += 8) {
        const alt = ((x + y) / 8) % 2 === 0;
        c.strokeStyle = alt ? "#3b3a38" : "#292826";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, y + (alt ? 0 : 8));
        c.lineTo(x + 8, y + (alt ? 8 : 0));
        c.stroke();
      }
    }
  }, 128, 128);
  weave.repeat.set(90, 2);

  const fabric = texture((c, w, h) => {
    c.fillStyle = "#d8cfbd";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 3) {
      c.fillStyle = "rgba(90,75,55,0.07)";
      c.fillRect(i, 0, 1, h);
      c.fillRect(0, i, w, 1);
    }
  }, 128, 128);
  fabric.repeat.set(0.06, 0.06);

  const black = new THREE.MeshPhysicalMaterial({
    color: 0x202226, roughness: 0.27, metalness: 0.12,
    clearcoat: 1, clearcoatRoughness: 0.16, envMap: env, envMapIntensity: 1.6,
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x343332, roughness: 0.88, metalness: 0 });
  const cavity = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.95 });
  const silver = new THREE.MeshStandardMaterial({
    color: 0xd4d6d8, roughness: 0.3, metalness: 1, roughnessMap: brushed,
    envMap: env, envMapIntensity: 1.15,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0xe6e8ea, roughness: 0.17, metalness: 1, envMap: env, envMapIntensity: 1.2,
  });
  const cord = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: weave, bumpMap: weave, bumpScale: 0.35, roughness: 0.92,
  });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: fabric, roughness: 0.96 });

  // Stacked, non-overlapping layers: brass foot, walnut plinth, ivory cushion.
  const layer = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const m = add(g, name, geo, mat);
    m.position.y = y;
    return m;
  };
  layer("whistle-brass-foot", slab(312, 216, 2.5, 12, 0.6), brass, 0);
  const plinthGeo = slab(308, 212, 8, 11, 1.5);
  {
    const uv = plinthGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 308 + 0.5, uv.getY(i) / 212 + 0.5);
    uv.needsUpdate = true;
  }
  layer("whistle-walnut-plinth", plinthGeo, walnut, 2.5);
  layer("whistle-cushion", slab(288, 192, 10, 22, 3), cushionMat, 10.5);
  const TOP = 20.5;

  // Fine stitched piping around the cushion's upper edge.
  {
    const outline = roundedRect(276, 180, 18).getSpacedPoints(160);
    const pts: P3[] = outline.slice(0, -1).map((p) => [p.x, TOP + 0.15, -p.y]);
    tube(g, "whistle-cushion-piping", pts, 0.65, new THREE.MeshStandardMaterial({ color: 0xb6a98f, roughness: 0.95 }), true, 240);
  }

  const display = new THREE.Group();
  display.position.y = TOP;
  g.add(display);

  // Whistle lies on its flat underside. Local +x points toward the mouthpiece.
  const w = new THREE.Group();
  w.name = "whistle-body-assembly";
  w.position.set(43, 0, -43);
  w.rotation.y = -0.16;
  display.add(w);

  // Side profile: rounded barrel chamber, deep acoustic notch, tapered mouthpiece.
  const profile = shape([
    [-40, 0, 9],
    [-10, 0, 10],
    [5, 9, 9],
    [22, 16, 8],
    [55, 17.5, 1.5],
    [55, 28.5, 1.5],
    [22, 32, 3],
    [17, 32.5, 1.2],
    [12, 18.5, 1.5],
    [1, 18.5, 1.5],
    [-4, 43.5, 1.5],
    [-17, 47, 8],
    [-34, 46, 10],
    [-46, 37, 10],
    [-50, 23, 12],
    [-47, 9, 10],
  ]);
  const bodyGeo = extrude(profile, 46, 3.2);
  // Taper the mouthpiece across its width as well as its height.
  const taper = (x: number) => {
    const t = THREE.MathUtils.clamp((x - 14) / 41, 0, 1);
    return 1 - 0.24 * t * t * (3 - 2 * t);
  };
  {
    const p = bodyGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * taper(p.getX(i)));
    p.needsUpdate = true;
  }
  add(w, "whistle-body", smoothNormals(bodyGeo, 0.8), black);

  // Dark acoustic floor and two internal dividers forming the three pealess chambers.
  add(w, "whistle-vent-floor", smoothNormals(alongX(roundedRect(39, 1.6, 0.5, 0, 19.1), 0.4, 13.2, 0.25)), cavity);
  for (const z of [-6.7, 6.7]) {
    const divider = shape([
      [-2.5, 18.2, 0.4],
      [14.5, 18.2, 0.4],
      [17.2, 29.5, 0.8],
      [-4.2, 36.5, 1.2],
    ]);
    const d = add(w, "whistle-vent-divider", smoothNormals(extrude(divider, 2.2, 0.45)), silver);
    d.position.z = z;
  }

  // Brushed-silver side plates, each standing proud of the black shell, with moulded grip ribs.
  const plate = shape([
    [-37, 7, 6],
    [-13, 6.5, 6],
    [-3, 13, 4],
    [-8, 35, 3],
    [-17, 40.5, 5],
    [-32, 39.5, 6],
    [-41, 31, 6],
    [-43.5, 20, 6],
  ]);
  for (const side of [-1, 1]) {
    const rim = add(w, "whistle-silver-side-trim", smoothNormals(extrude(plate, 1.6, 0.55)), silver);
    rim.position.z = side * 23.25;
    const inner = extrude(plate, 1.2, 0.4);
    inner.translate(23, -23, 0);
    inner.scale(0.84, 0.84, 1);
    inner.translate(-23, 23, 0);
    const inset = add(w, "whistle-side-inset", smoothNormals(inner), black);
    inset.position.z = side * 24.15;
    for (let i = 0; i < 4; i++) {
      const x = -34 + i * 6.2;
      const rib = add(w, "whistle-side-rib", new THREE.CapsuleGeometry(1.05, 13 - Math.abs(i - 1.5) * 1.6, 4, 10), silver);
      rib.position.set(x, 23, side * 24.85);
      rib.rotation.z = -0.16;
    }
  }

  // Rubberized lip-grip collar around the mouthpiece, with fine transverse grip ridges.
  const collarShape = (width: number, height: number, cy: number, r: number) => roundedRect(width, height, r, 0, cy);
  add(w, "whistle-lip-grip", smoothNormals(alongX(collarShape(39.5, 16.2, 23.2, 3.2), 36, 49, 1.1)), rubber);
  for (let i = 0; i < 4; i++) {
    const x = 37.5 + i * 3;
    add(w, "whistle-lip-grip-ridge", smoothNormals(alongX(collarShape(40.7, 17.2, 23.2, 3.5), x, x + 1.25, 0.4)), rubber);
  }
  // Flared mouthpiece tip with a dark, recessed-looking air passage.
  const tip = collarShape(36.5, 12.8, 23, 2.4);
  tip.holes.push(roundedRect(28, 5.2, 1.5, 0, 23));
  add(w, "whistle-mouthpiece-tip", smoothNormals(alongX(tip, 53.5, 57.2, 0.65)), black);
  add(w, "whistle-mouthpiece-opening", smoothNormals(alongX(roundedRect(29, 6, 1.5, 0, 23), 54.6, 55.8, 0)), cavity);

  // Rear attachment eyelet: a vertical tab with a real through-hole along z.
  const eyeX = -55.5, eyeY = 12;
  const eye = new THREE.Shape();
  eye.absarc(eyeX, eyeY, 8.2, 0, Math.PI * 2, false);
  const eyeHole = new THREE.Path();
  eyeHole.absarc(eyeX, eyeY, 3.8, 0, Math.PI * 2, true);
  eye.holes.push(eyeHole);
  add(w, "whistle-rear-eyelet", smoothNormals(extrude(eye, 7, 1.1)), black);
  // Bridge the eyelet into the rear of the chamber.
  const bridge = shape([[-53, 6, 1], [-43, 5, 1], [-43, 20, 1], [-53, 18, 1]]);
  add(w, "whistle-eyelet-bridge", smoothNormals(extrude(bridge, 6.4, 0.8)), black);

  // Double-turn polished split ring. Its right-hand side passes through the eyelet;
  // the opposite side slopes down toward the cushion.
  const R = 12;
  const ringWire = 0.85;
  const leftY = 2.3;
  const tilt = Math.asin((eyeY - leftY) / (2 * R));
  const ringPoint = (theta: number, offset = 0): THREE.Vector3 => {
    // theta = 0 at the eyelet, theta = PI at the far side.
    const back = R - R * Math.cos(theta);
    return new THREE.Vector3(
      eyeX - back * Math.cos(tilt) - offset * Math.sin(tilt),
      eyeY - back * Math.sin(tilt) + offset * Math.cos(tilt),
      R * Math.sin(theta),
    );
  };
  {
    const pts: THREE.Vector3[] = [];
    const turns = 2;
    for (let i = 0; i <= 160; i++) {
      const t = i / 160;
      pts.push(ringPoint(Math.PI / 2 + t * Math.PI * 2 * turns, (t - 0.5) * 1.9));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    add(w, "whistle-split-ring", new THREE.TubeGeometry(curve, 240, ringWire, 10, false), steel);
    for (const p of [pts[0], pts[pts.length - 1]]) {
      const cap = add(w, "whistle-split-ring-end", new THREE.SphereGeometry(ringWire, 10, 8), steel);
      cap.position.copy(p);
    }
  }

  // Swivel snap clip, built along local -x and linked to the far side of the split ring.
  const clip = new THREE.Group();
  clip.name = "whistle-lanyard-clip";
  const far = ringPoint(Math.PI);
  clip.position.set(far.x, 0, far.z);
  // Turn the clip toward the front of the display.
  clip.rotation.y = 0.95;
  w.add(clip);

  // Small vertical connecting loop through the split ring.
  {
    const link = add(clip, "whistle-clip-link", new THREE.TorusGeometry(4.1, 1.05, 10, 40), steel);
    link.position.set(-3.2, 4.9, 0);
    link.scale.set(1.15, 0.95, 1);
  }
  // Turned swivel barrel.
  {
    const lathe = new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(2.8, 1),
      new THREE.Vector2(2.8, 2), new THREE.Vector2(2.1, 2.7), new THREE.Vector2(2.1, 4.5),
      new THREE.Vector2(3.3, 5.2), new THREE.Vector2(3.5, 8.5), new THREE.Vector2(2.7, 9.5),
      new THREE.Vector2(0, 9.5),
    ], 32);
    lathe.rotateZ(Math.PI / 2); // local +y -> local -x
    const swivel = add(clip, "whistle-clip-swivel", lathe, silver);
    swivel.position.set(-6.5, 3.5, 0);
  }
  // Flat lobster-clasp body resting on the cushion.
  tube(clip, "whistle-snap-hook", [
    [-15, 2.2, 0], [-19, 2.2, -4.5], [-27, 2.2, -6.2], [-35, 2.2, -4.2],
    [-39, 2.2, 0], [-36, 2.2, 4.5], [-29, 2.2, 6.2], [-21, 2.2, 4.8],
  ], 1.65, steel, true, 96);
  tube(clip, "whistle-snap-gate", [[-20, 2.2, 4.7], [-27, 2.2, 5.8], [-34, 2.2, 4.5]], 1.05, silver, false, 24);

  // Crimped steel ferrule where the two lanyard ends meet.
  {
    add(clip, "whistle-lanyard-ferrule", smoothNormals(alongX(roundedRect(12, 5.2, 1.8, 0, 2.6), -47, -37.5, 0.8)), silver);
    for (const x of [-45.5, -40]) {
      add(clip, "whistle-ferrule-band", smoothNormals(alongX(roundedRect(12.8, 5.5, 2, 0, 3.05), x - 0.6, x + 0.6, 0.25)), steel);
    }
  }

  // Lanyard: one continuous closed loop, leaving the ferrule as two strands and
  // sweeping around the front of the whistle. Coordinates are in display space.
  g.updateMatrixWorld(true);
  const toDisplay = (obj: THREE.Object3D, p: P3): THREE.Vector3 => {
    const v = new THREE.Vector3(...p);
    obj.localToWorld(v);
    return display.worldToLocal(v);
  };
  const cr = 2.15;
  const startA = toDisplay(clip, [-45.5, cr, -3.1]);
  const startB = toDisplay(clip, [-45.5, cr, 3.1]);
  const outA = toDisplay(clip, [-54, cr, -4.2]);
  const outB = toDisplay(clip, [-54, cr, 4.2]);

  // Determine which strand is on the left so the cords leave the ferrule without crossing.
  const aIsLeft = startA.x < startB.x;
  const leftStart = aIsLeft ? startA : startB;
  const leftOut = aIsLeft ? outA : outB;
  const rightStart = aIsLeft ? startB : startA;
  const rightOut = aIsLeft ? outB : outA;
  const P = (x: number, z: number, lift = 0) => new THREE.Vector3(x, cr + lift, z);

  const loop: THREE.Vector3[] = [
    leftStart,
    leftOut,
    P(-103, -5),
    P(-124, 18),
    P(-126, 44),
    P(-108, 66),
    P(-76, 79),
    P(-30, 83),
    P(20, 81),
    P(68, 80),
    P(108, 70),
    P(130, 49),
    P(128, 25),
    P(113, 17),
    P(96, 25),
    P(88, 43),
    P(55, 56),
    P(10, 62),
    P(-34, 63),
    P(-73, 57),
    P(-96, 42),
    P(-99, 21),
    P(-87, 1),
    rightOut,
    rightStart,
  ];
  const lanyardCurve = new THREE.CatmullRomCurve3(loop, true, "centripetal");
  add(display, "whistle-woven-lanyard", new THREE.TubeGeometry(lanyardCurve, 480, cr, 12, true), cord);

  return g;
}
