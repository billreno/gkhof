import * as THREE from "three";

/**
 * Animated flowing water for the garden fountain seen through the glass wall.
 *
 * Built in the outdoor local frame used by placeGlassWall() in hall.ts, where the
 * fountain stands at local (fx, fz) = (1.5, 12.5):
 *  - lower basin: wall top y 0.55, pool surface y 0.50, inner radius ~2.2
 *  - upper bowl: top y 1.87, water surface y 1.88, radius ~1.0
 *  - finial sphere: centre y 2.6, radius 0.2
 *
 * Adds a central plume rising from the finial, six parabolic streams arcing from
 * the upper bowl lip down into the lower pool, overflow threads from the upper
 * bowl rim, expanding splash rings where water lands, drifting surface ripples
 * and fine spray droplets. The six static jet cylinders are hidden.
 */

const FX = 1.5;
const FZ = 12.5;

const STREAM_VERT = /* glsl */ `
  varying vec2 vUvS;
  varying vec3 vNS;
  varying vec3 vVS;
  void main() {
    vUvS = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vVS = -mv.xyz;
    vNS = normalMatrix * normal;
    gl_Position = projectionMatrix * mv;
  }
`;

const STREAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uAlpha;
  uniform float uRepeat;
  varying vec2 vUvS;
  varying vec3 vNS;
  varying vec3 vVS;
  void main() {
    float along = vUvS.x;
    float around = vUvS.y;
    float f1 = sin((along * uRepeat - uTime * uSpeed) * 6.2831853 + sin(around * 6.2831853) * 0.9);
    float f2 = sin((along * uRepeat * 2.3 - uTime * uSpeed * 1.37) * 6.2831853 + around * 12.56637);
    float streak = smoothstep(-0.2, 0.9, f1) * 0.65 + smoothstep(0.2, 1.0, f2) * 0.35;
    vec3 n = normalize(vNS);
    vec3 v = normalize(vVS);
    float ndv = abs(dot(n, v));
    float rim = pow(1.0 - ndv, 1.5);
    float glint = pow(max(0.0, sin(around * 6.2831853 + 0.8)), 6.0) * (0.55 + 0.45 * streak);
    float a = uAlpha * (0.34 + 0.46 * rim + 0.22 * streak);
    a *= smoothstep(0.0, 0.05, along) * (1.0 - 0.35 * smoothstep(0.9, 1.0, along));
    vec3 body = vec3(0.80, 0.90, 0.93);
    vec3 hi = vec3(1.0, 1.0, 0.99);
    vec3 col = mix(body, hi, clamp(rim * 0.7 + glint * 0.6 + streak * 0.18, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.9));
    #include <colorspace_fragment>
  }
`;

const RING_VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uStrength;
  varying vec2 vP;
  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    float a = 0.0;
    for (int i = 0; i < 3; i++) {
      float ph = fract(uTime * 0.55 + uPhase + float(i) / 3.0);
      float rr = 0.08 + ph * 0.88;
      float w = 0.035 + ph * 0.03;
      float ring = exp(-pow((r - rr) / w, 2.0));
      a += ring * (1.0 - ph) * (1.0 - ph);
    }
    float foam = exp(-pow(r / 0.13, 2.0)) * (0.55 + 0.15 * sin(uTime * 9.0 + uPhase * 6.0));
    a = (a * 0.55 + foam * 0.6) * uStrength;
    a *= 1.0 - smoothstep(0.85, 1.0, r);
    gl_FragColor = vec4(vec3(0.97, 0.99, 1.0), clamp(a, 0.0, 0.8));
    #include <colorspace_fragment>
  }
`;

const POOL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  varying vec2 vP;
  void main() {
    float r = length(vP);
    float ang = atan(vP.y, vP.x);
    float w1 = sin(r * uScale * 9.0 - uTime * 1.6 + sin(ang * 3.0 + uTime * 0.4) * 0.8);
    float w2 = sin(r * uScale * 15.0 + uTime * 1.1 + ang * 2.0);
    float w3 = sin((vP.x * 0.8 + vP.y * 0.6) * uScale * 7.0 - uTime * 0.9);
    float ripple = smoothstep(0.55, 1.0, w1) * 0.5 + smoothstep(0.7, 1.0, w2) * 0.3 + smoothstep(0.75, 1.0, w3) * 0.25;
    float a = ripple * 0.22;
    gl_FragColor = vec4(vec3(0.96, 0.99, 1.0), a);
    #include <colorspace_fragment>
  }
`;

const DROP_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying float vA;
  uniform float uPix;
  void main() {
    vA = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPix / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const DROP_FRAG = /* glsl */ `
  varying float vA;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float core = 1.0 - smoothstep(0.1, 0.5, d);
    float hl = 1.0 - smoothstep(0.0, 0.22, length(c - vec2(-0.12, 0.12)));
    vec3 col = mix(vec3(0.84, 0.93, 0.96), vec3(1.0), hl);
    gl_FragColor = vec4(col, core * vA);
    #include <colorspace_fragment>
  }
`;

export function addFountainWater(parent: THREE.Object3D): { update: (t: number) => void } {
  const group = new THREE.Group();
  group.name = "fountainWater";
  parent.add(group);

  // Hide the six static translucent jet cylinders (length 1.25, radii 0.025/0.04).
  for (const o of parent.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh) continue;
    const p = (m.geometry as THREE.CylinderGeometry).parameters as
      | { radiusTop?: number; radiusBottom?: number; height?: number }
      | undefined;
    if (!p || p.height === undefined) continue;
    const near = Math.hypot(m.position.x - FX, m.position.z - FZ) < 1.2;
    if (near && Math.abs(p.height - 1.25) < 1e-6 && Math.abs((p.radiusTop ?? 0) - 0.025) < 1e-6 && Math.abs((p.radiusBottom ?? 0) - 0.04) < 1e-6) {
      m.visible = false;
    }
  }

  const timeUniforms: { value: number }[] = [];
  const streamMat = (speed: number, alpha: number, repeat: number) => {
    const uTime = { value: 0 };
    timeUniforms.push(uTime);
    return new THREE.ShaderMaterial({
      uniforms: { uTime, uSpeed: { value: speed }, uAlpha: { value: alpha }, uRepeat: { value: repeat } },
      vertexShader: STREAM_VERT,
      fragmentShader: STREAM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  };

  const addTube = (pts: THREE.Vector3[], radius: number, mat: THREE.Material, taper = 0, segs = 40) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, segs, radius, 8, false);
    if (taper !== 0) {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const radial = 8;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const c = curve.getPointAt(t);
        const k = 1 + taper * t;
        for (let j = 0; j <= radial; j++) {
          const idx = i * (radial + 1) + j;
          pos.setXYZ(idx, c.x + (pos.getX(idx) - c.x) * k, c.y + (pos.getY(idx) - c.y) * k, c.z + (pos.getZ(idx) - c.z) * k);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 1;
    group.add(mesh);
    return mesh;
  };

  // ---- Central plume from the finial: rises, rounds over, falls back in a narrow crown. ----
  const plumeBase = 2.78;
  const plumeTop = 3.42;
  {
    const up: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      up.push(new THREE.Vector3(FX, plumeBase + (plumeTop - plumeBase) * t, FZ));
    }
    addTube(up, 0.045, streamMat(-1.1, 0.95, 3.0), -0.45, 12);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const r = 0.02 + 0.13 * t * t;
        const y = plumeTop - 0.02 - 0.5 * t * t - 0.05 * t;
        pts.push(new THREE.Vector3(FX + Math.cos(a) * r, y, FZ + Math.sin(a) * r));
      }
      addTube(pts, 0.014, streamMat(1.3, 0.7, 2.0), 0.2, 12);
    }
  }

  // ---- Six parabolic streams from the upper bowl lip into the lower pool. ----
  const N = 6;
  const impacts: { x: number; z: number }[] = [];
  const lipR = 0.97;
  const lipY = 1.89;
  const landR = 1.62;
  const poolY = 0.505;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.PI / 6;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 20; s++) {
      const t = s / 20;
      const r = lipR + (landR - lipR) * t;
      const y = lipY + 0.22 * t - (lipY + 0.22 - poolY) * t * t;
      pts.push(new THREE.Vector3(FX + Math.cos(a) * r, y, FZ + Math.sin(a) * r));
    }
    addTube(pts, 0.034, streamMat(1.5, 0.9, 5.0), 0.35, 48);
    impacts.push({ x: FX + Math.cos(a) * landR, z: FZ + Math.sin(a) * landR });
  }

  // ---- Overflow threads slipping over the upper bowl rim. ----
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      const r = 0.9 + 0.16 * t + 0.03 * t * t;
      const y = 1.885 - 0.04 * t - 0.3 * t * t;
      pts.push(new THREE.Vector3(FX + Math.cos(a) * r, y, FZ + Math.sin(a) * r));
    }
    addTube(pts, 0.018, streamMat(1.8, 0.55, 2.0), 0.1, 12);
  }

  // ---- Splash rings at each landing point on the lower pool. ----
  const ringGeo = new THREE.CircleGeometry(1, 40);
  const splash = (x: number, y: number, z: number, scale: number, phase: number, strength: number) => {
    const uTime = { value: 0 };
    timeUniforms.push(uTime);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime, uPhase: { value: phase }, uStrength: { value: strength } },
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const m = new THREE.Mesh(ringGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    m.renderOrder = 1;
    group.add(m);
  };
  impacts.forEach((p, i) => splash(p.x, poolY + 0.004, p.z, 0.42, i / N, 1.0));
  splash(FX, 1.885, FZ, 0.3, 0.3, 0.7);

  // ---- Surface ripples on both pools. ----
  const pool = (radius: number, y: number, scale: number) => {
    const uTime = { value: 0 };
    timeUniforms.push(uTime);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime, uScale: { value: scale } },
      vertexShader: RING_VERT,
      fragmentShader: POOL_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(FX, y, FZ);
    m.renderOrder = 1;
    group.add(m);
  };
  pool(2.18, poolY + 0.002, 1.0);
  pool(0.9, 1.883, 2.2);

  // ---- Fine droplets: spray at plume crown and at each splash point. ----
  type Drop = { ox: number; oy: number; oz: number; vx: number; vy: number; vz: number; life: number; phase: number; size: number; g: number };
  const drops: Drop[] = [];
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const sp = 0.12 + rnd() * 0.22;
    drops.push({ ox: FX, oy: plumeTop - 0.05, oz: FZ, vx: Math.cos(a) * sp, vy: 0.25 + rnd() * 0.35, vz: Math.sin(a) * sp, life: 0.9 + rnd() * 0.4, phase: rnd(), size: 0.018 + rnd() * 0.016, g: 2.2 });
  }
  for (const p of impacts) {
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2;
      const sp = 0.15 + rnd() * 0.3;
      drops.push({ ox: p.x, oy: poolY + 0.01, oz: p.z, vx: Math.cos(a) * sp, vy: 0.45 + rnd() * 0.45, vz: Math.sin(a) * sp, life: 0.55 + rnd() * 0.35, phase: rnd(), size: 0.016 + rnd() * 0.016, g: 3.2 });
    }
  }

  const n = drops.length;
  const dPos = new Float32Array(n * 3);
  const dSize = new Float32Array(n);
  const dAlpha = new Float32Array(n);
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute("aSize", new THREE.BufferAttribute(dSize, 1));
  dGeo.setAttribute("aAlpha", new THREE.BufferAttribute(dAlpha, 1));
  const dropMat = new THREE.ShaderMaterial({
    uniforms: { uPix: { value: 600 } },
    vertexShader: DROP_VERT,
    fragmentShader: DROP_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const dropPts = new THREE.Points(dGeo, dropMat);
  dropPts.renderOrder = 1;
  dropPts.frustumCulled = false;
  group.add(dropPts);

  const update = (t: number) => {
    for (const u of timeUniforms) u.value = t;
    for (let i = 0; i < n; i++) {
      const d = drops[i];
      const u = (t / d.life + d.phase) % 1;
      const tau = u * d.life;
      dPos[i * 3] = d.ox + d.vx * tau;
      dPos[i * 3 + 1] = d.oy + d.vy * tau - 0.5 * d.g * tau * tau;
      dPos[i * 3 + 2] = d.oz + d.vz * tau;
      dSize[i] = d.size;
      dAlpha[i] = Math.sin(Math.PI * Math.min(1, u * 1.05)) * 0.8;
    }
    (dGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (dGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (dGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
  };
  update(0);
  return { update };
}
