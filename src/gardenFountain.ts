import * as THREE from "three";

/**
 * Courtyard fountain centrepiece, seen through the glass wall and walked around
 * from the outdoor fountain plaza.
 *
 * Built in the outdoor local frame used by placeGlassWall() in hall.ts, where the
 * fountain stands at local (FX, FZ) = (1.5, 12.5). Footprint is unchanged from the
 * original basin: outer base radius 2.45, with a low stepped plinth reaching 2.60,
 * so visitors (walkable from r 2.85) keep at least the same clearance.
 *
 * Architecture: stepped travertine plinth, bevelled sitting-edge coping with a
 * brushed-brass inlay ring, recessed deep-teal slate basin floor, fluted travertine
 * pedestal, two nested infinity-edge overflow bowls with brass rim lips, and a
 * patinated-bronze / brushed-brass sculpture of twin soaring arcs cradling a
 * faceted brass sphere.
 *
 * Water: layered animated pool surfaces, ten laminar jets arcing inward from brass
 * nozzles on the coping, a central crown plume, cascading spill sheets between the
 * bowls, splash foam rings and droplet / mist particles (single Points system).
 * Warm amber underwater uplights are emissive (no extra dynamic lights).
 */

export const FOUNTAIN_FX = 1.5;
export const FOUNTAIN_FZ = 12.5;
const FX = FOUNTAIN_FX;
const FZ = FOUNTAIN_FZ;

// ---------------------------------------------------------------- levels
const POOL_Y = 0.45; // main basin water surface
const FLOOR_Y = 0.07; // slate basin floor
const MID_RIM_Y = 1.36;
const MID_WATER_Y = 1.372;
const UP_RIM_Y = 2.02;
const UP_WATER_Y = 2.03;
const MID_R = 1.0; // middle bowl outer rim radius
const UP_R = 0.6; // upper bowl outer rim radius

type Track<T> = (x: T) => T;

// ---------------------------------------------------------------- textures
function travertineTexture(base: string, dark: string, light: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 70; i++) {
    const y = rnd() * 512;
    const h = 1 + rnd() * 5;
    g.fillStyle = rnd() < 0.5 ? dark : light;
    g.globalAlpha = 0.05 + rnd() * 0.12;
    g.fillRect(0, y, 512, h);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = dark;
    g.globalAlpha = 0.08 + rnd() * 0.2;
    const w = 1 + rnd() * 6;
    g.fillRect(rnd() * 512, rnd() * 512, w, 0.6 + rnd() * 1.4);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function brushedTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#b9b9b9";
  g.fillRect(0, 0, 256, 64);
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 600; i++) {
    const v = Math.floor(120 + rnd() * 135);
    g.strokeStyle = "rgb(" + v + "," + v + "," + v + ")";
    g.globalAlpha = 0.35;
    const y = rnd() * 64;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y + (rnd() - 0.5) * 1.5);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ---------------------------------------------------------------- shaders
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
    a *= smoothstep(0.0, 0.04, along) * (1.0 - 0.3 * smoothstep(0.9, 1.0, along));
    vec3 body = vec3(0.74, 0.88, 0.92);
    vec3 hi = vec3(1.0, 0.99, 0.95);
    vec3 warm = vec3(1.0, 0.86, 0.62);
    vec3 col = mix(body, hi, clamp(rim * 0.7 + glint * 0.6 + streak * 0.18, 0.0, 1.0));
    col = mix(col, warm, 0.18 * (1.0 - rim));
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.9));
    #include <colorspace_fragment>
  }
`;

const SHEET_VERT = /* glsl */ `
  varying vec2 vUvC;
  varying vec3 vNC;
  varying vec3 vVC;
  void main() {
    vUvC = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vVC = -mv.xyz;
    vNC = normalMatrix * normal;
    gl_Position = projectionMatrix * mv;
  }
`;

// Cascading spill curtain: vertical flow streaks, glassy fresnel edges, foam
// brightening at the lip and where it lands.
const SHEET_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uAlpha;
  uniform float uCols;
  varying vec2 vUvC;
  varying vec3 vNC;
  varying vec3 vVC;
  void main() {
    float u = vUvC.x;
    float v = vUvC.y; // 1 at top, 0 at bottom
    float fall = (1.0 - v);
    float s1 = sin(u * uCols * 6.2831853 + sin(v * 9.0 + uTime * 1.3) * 0.35);
    float s2 = sin(u * uCols * 2.7 * 6.2831853 + 1.7);
    float cols = smoothstep(-0.3, 0.9, s1) * 0.6 + smoothstep(0.3, 1.0, s2) * 0.4;
    float flow = sin((fall * 5.0 - uTime * uSpeed) * 6.2831853 + s1 * 1.2);
    float streak = smoothstep(-0.1, 0.95, flow);
    float ripple = sin((fall * 11.0 - uTime * uSpeed * 1.6) * 6.2831853 + u * 40.0) * 0.5 + 0.5;
    vec3 n = normalize(vNC);
    vec3 vw = normalize(vVC);
    float fres = pow(1.0 - abs(dot(n, vw)), 1.6);
    float foamTop = smoothstep(0.9, 1.0, v) * 0.5;
    float foamBot = smoothstep(0.18, 0.0, v) * (0.45 + 0.25 * sin(uTime * 7.0 + u * 60.0));
    float a = uAlpha * (0.36 + 0.34 * cols + 0.2 * streak + 0.08 * ripple + 0.4 * fres + foamTop + foamBot);
    vec3 body = vec3(0.70, 0.87, 0.91);
    vec3 hi = vec3(1.0, 0.99, 0.96);
    vec3 col = mix(body, hi, clamp(fres * 0.7 + streak * 0.25 + cols * 0.2 + foamBot + foamTop, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.88));
    #include <colorspace_fragment>
  }
`;

const SURF_VERT = /* glsl */ `
  varying vec2 vP;
  varying vec3 vVW;
  void main() {
    vP = position.xy;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vVW = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

// Layered pool surface: deep teal-slate body, drifting caustic web, concentric
// ripple rings travelling outward, specular sparkle and a Fresnel sheen.
const SURF_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uRadius;
  uniform float uAlpha;
  uniform float uRingSpeed;
  varying vec2 vP;
  varying vec3 vVW;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    float r = length(vP);
    float rn = r / uRadius;
    float ang = atan(vP.y, vP.x);
    vec2 q = vP * 2.6;
    float c1 = noise(q + vec2(uTime * 0.18, uTime * 0.11));
    float c2 = noise(q * 1.7 - vec2(uTime * 0.13, -uTime * 0.21) + 4.0);
    float caustic = pow(clamp(1.0 - abs(c1 - c2) * 2.0, 0.0, 1.0), 6.0);
    float rings = sin(r * 14.0 - uTime * uRingSpeed * 6.2831853 + sin(ang * 5.0 + uTime * 0.6) * 0.6);
    float ringLine = smoothstep(0.55, 1.0, rings) * (0.35 + 0.65 * (1.0 - rn));
    float fine = sin(r * 31.0 + uTime * 1.9 + ang * 3.0) * 0.5 + 0.5;
    vec3 deep = vec3(0.035, 0.15, 0.18);
    vec3 mid = vec3(0.08, 0.30, 0.33);
    vec3 col = mix(mid, deep, smoothstep(0.2, 1.0, 1.0 - rn * 0.6));
    col += vec3(0.35, 0.62, 0.60) * caustic * 0.55;
    col += vec3(0.55, 0.75, 0.74) * ringLine * 0.28;
    col += vec3(0.9, 0.78, 0.55) * caustic * 0.12;
    float sp = noise(vP * 22.0 + vec2(uTime * 0.7, -uTime * 0.5));
    float sparkle = pow(sp, 14.0) * 3.0 * (0.5 + 0.5 * fine);
    col += vec3(1.0, 0.98, 0.92) * sparkle;
    float ndv = clamp(abs(normalize(vVW).z), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.5);
    col = mix(col, vec3(0.78, 0.86, 0.86), fres * 0.55);
    float a = uAlpha + fres * 0.18 + ringLine * 0.05;
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.97));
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
    float foam = exp(-pow(r / 0.16, 2.0)) * (0.6 + 0.18 * sin(uTime * 9.0 + uPhase * 6.0));
    a = (a * 0.55 + foam * 0.65) * uStrength;
    a *= 1.0 - smoothstep(0.85, 1.0, r);
    gl_FragColor = vec4(vec3(0.97, 0.99, 1.0), clamp(a, 0.0, 0.85));
    #include <colorspace_fragment>
  }
`;

const DROP_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aMist;
  varying float vA;
  varying float vMist;
  uniform float uPix;
  void main() {
    vA = aAlpha;
    vMist = aMist;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPix / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const DROP_FRAG = /* glsl */ `
  varying float vA;
  varying float vMist;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float core = 1.0 - smoothstep(0.1, 0.5, d);
    float soft = 1.0 - smoothstep(0.0, 0.5, d);
    float hl = 1.0 - smoothstep(0.0, 0.22, length(c - vec2(-0.12, 0.12)));
    vec3 col = mix(vec3(0.86, 0.94, 0.96), vec3(1.0), hl);
    float a = mix(core * vA, soft * soft * vA * 0.55, vMist);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`;

// ---------------------------------------------------------------- geometry helpers
function lathe(profile: [number, number][], segments = 72): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

/** Fluted column: revolve with vertical rounded flutes cut into the radius. */
function flutedColumn(profile: [number, number][], flutes: number, depth: number, segments = 160): THREE.BufferGeometry {
  const rows = profile.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const f = 0.5 + 0.5 * Math.cos(th * flutes);
    const cut = depth * Math.pow(f, 1.6);
    for (let j = 0; j < rows; j++) {
      const [r, y] = profile[j];
      const rr = Math.max(0.01, r - cut);
      pos.push(Math.cos(th) * rr, y, Math.sin(th) * rr);
      uv.push((i / segments) * 6, j / (rows - 1));
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Curtain of revolution from the top lip (rTop, yTop) down to (rBot, yBot), uv.y = 1 at the top. */
function curtain(rTop: number, yTop: number, rBot: number, yBot: number, belly: number, rows = 12, segments = 80): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  // LatheGeometry v runs 0 at the first profile point to 1 at the last: list bottom first.
  for (let j = 0; j <= rows; j++) {
    const t = j / rows; // 0 bottom -> 1 top
    const r = rBot + (rTop - rBot) * t + Math.sin(t * Math.PI) * belly;
    profile.push(new THREE.Vector2(r, yBot + (yTop - yBot) * t));
  }
  return new THREE.LatheGeometry(profile, segments);
}

function taperTube(geo: THREE.BufferGeometry, curve: THREE.Curve<THREE.Vector3>, segs: number, radial: number, k0: number, k1: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPointAt(t);
    const k = k0 + (k1 - k0) * t * t;
    for (let j = 0; j <= radial; j++) {
      const id = i * (radial + 1) + j;
      pos.setXYZ(id, c.x + (pos.getX(id) - c.x) * k, c.y + (pos.getY(id) - c.y) * k, c.z + (pos.getZ(id) - c.z) * k);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export function buildGardenFountain(
  parent: THREE.Object3D,
  trackGeo: Track<THREE.BufferGeometry>,
  trackMat: Track<THREE.Material>,
): { update: (t: number) => void } {
  const group = new THREE.Group();
  group.name = "gardenFountain";
  group.position.set(FX, 0, FZ);
  parent.add(group);

  const G = <T extends THREE.BufferGeometry>(g: T): T => trackGeo(g) as T;
  const M = <T extends THREE.Material>(m: T): T => trackMat(m) as T;

  const travTex = travertineTexture("#e6dcc6", "#a8936f", "#fbf5e6");
  travTex.repeat.set(6, 2);
  const travShadeTex = travertineTexture("#d8cbb1", "#9c8766", "#efe5d0");
  travShadeTex.repeat.set(6, 1);
  const brush = brushedTexture();

  const travertine = M(new THREE.MeshStandardMaterial({ map: travTex, color: 0xffffff, roughness: 0.82, metalness: 0.0 }));
  const travertineShade = M(new THREE.MeshStandardMaterial({ map: travShadeTex, color: 0xffffff, roughness: 0.86, metalness: 0.0 }));
  const slate = M(new THREE.MeshStandardMaterial({ color: 0x143437, roughness: 0.35, metalness: 0.05 }));
  const brass = M(new THREE.MeshStandardMaterial({ color: 0xd2ab66, roughness: 0.3, metalness: 0.92, roughnessMap: brush, envMapIntensity: 1.25 }));
  const brassBright = M(new THREE.MeshStandardMaterial({ color: 0xe2bf7c, roughness: 0.22, metalness: 0.95, roughnessMap: brush, envMapIntensity: 1.4 }));
  const bronze = M(new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.42, metalness: 0.8, envMapIntensity: 1.0 }));
  const lampGlow = M(new THREE.MeshStandardMaterial({ color: 0xffc98a, emissive: 0xffb15a, emissiveIntensity: 2.2, roughness: 0.4 }));
  const lampRing = M(new THREE.MeshStandardMaterial({ color: 0xb08a4e, emissive: 0xffa64d, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.8 }));

  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, y = 0) => {
    const m = new THREE.Mesh(G(geo), mat);
    m.position.y = y;
    group.add(m);
    return m;
  };

  // ================================================================ BASIN
  const basinProfile: [number, number][] = [
    [0.0, FLOOR_Y],
    [1.95, FLOOR_Y],
    [2.12, FLOOR_Y + 0.015],
    [2.15, 0.2],
    [2.15, 0.5],
    [2.17, 0.535],
    [2.22, 0.55],
    [2.47, 0.565], // wide sitting-edge coping
    [2.53, 0.55],
    [2.56, 0.52], // outer bevel
    [2.56, 0.47],
    [2.5, 0.44], // shadow reveal
    [2.46, 0.4],
    [2.44, 0.14],
    [2.45, 0.1],
    [2.45, 0.0],
    [2.3, 0.0],
    [2.3, -0.03],
    [0.0, -0.03],
  ];
  const basin = put(lathe(basinProfile, 96), travertine);
  basin.name = "fountainBasin";

  const floor = put(new THREE.CircleGeometry(2.14, 96), slate, FLOOR_Y + 0.004);
  floor.rotation.x = -Math.PI / 2;

  const inlay = put(new THREE.RingGeometry(2.335, 2.365, 128), brassBright, 0.5635);
  inlay.rotation.x = -Math.PI / 2;
  const inlay2 = put(new THREE.RingGeometry(2.245, 2.255, 128), brass, 0.5535);
  inlay2.rotation.x = -Math.PI / 2;
  put(new THREE.CylinderGeometry(2.5625, 2.5625, 0.022, 128, 1, true), brass, 0.495);

  const plinth = put(
    lathe(
      [
        [2.44, 0.0],
        [2.6, 0.0],
        [2.6, 0.05],
        [2.575, 0.065],
        [2.45, 0.065],
        [2.44, 0.0],
      ],
      96,
    ),
    travertineShade,
  );
  plinth.name = "fountainPlinth";

  // Underwater uplights: brass-rimmed emissive lamp discs on the slate floor (instanced).
  {
    const spots: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
      spots.push([Math.cos(a) * 1.62, Math.sin(a) * 1.62]);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      spots.push([Math.cos(a) * 0.74, Math.sin(a) * 0.74]);
    }
    const discGeo = G(new THREE.CircleGeometry(0.075, 20).rotateX(-Math.PI / 2));
    const rimGeo = G(new THREE.TorusGeometry(0.085, 0.012, 8, 24).rotateX(Math.PI / 2));
    const discs = new THREE.InstancedMesh(discGeo, lampGlow, spots.length);
    const rims = new THREE.InstancedMesh(rimGeo, lampRing, spots.length);
    const d = new THREE.Object3D();
    spots.forEach(([x, z], i) => {
      d.position.set(x, FLOOR_Y + 0.008, z);
      d.updateMatrix();
      discs.setMatrixAt(i, d.matrix);
      d.position.y = FLOOR_Y + 0.01;
      d.updateMatrix();
      rims.setMatrixAt(i, d.matrix);
    });
    group.add(discs, rims);
  }

  // ================================================================ CENTREPIECE
  put(
    lathe(
      [
        [0.0, FLOOR_Y],
        [0.62, FLOOR_Y],
        [0.62, 0.14],
        [0.58, 0.16],
        [0.52, 0.16],
        [0.52, 0.22],
        [0.47, 0.24],
        [0.0, 0.24],
      ],
      72,
    ),
    travertineShade,
  );
  put(new THREE.TorusGeometry(0.525, 0.009, 6, 72).rotateX(Math.PI / 2), brass, 0.19);

  // Fluted travertine pedestal.
  put(
    flutedColumn(
      [
        [0.36, 0.24],
        [0.34, 0.27],
        [0.31, 0.32],
        [0.29, 0.6],
        [0.28, 0.9],
        [0.29, 1.02],
        [0.33, 1.06],
        [0.34, 1.09],
      ],
      20,
      0.022,
    ),
    travertine,
  );

  // Middle bowl: shallow infinity-edge dish with a thin brass rim lip.
  put(
    lathe(
      [
        [0.0, 1.08],
        [0.3, 1.08],
        [0.62, 1.12],
        [0.86, 1.2],
        [MID_R - 0.03, 1.31],
        [MID_R, MID_RIM_Y - 0.012],
        [MID_R + 0.004, MID_RIM_Y],
        [MID_R - 0.012, MID_RIM_Y + 0.004],
        [MID_R - 0.04, MID_RIM_Y - 0.012],
        [0.9, 1.27],
        [0.6, 1.25],
        [0.3, 1.24],
        [0.0, 1.24],
      ],
      80,
    ),
    travertine,
  );
  put(new THREE.TorusGeometry(MID_R - 0.004, 0.011, 8, 96).rotateX(Math.PI / 2), brassBright, MID_RIM_Y);

  // Stem between bowls, fluted, with brass collar.
  put(
    flutedColumn(
      [
        [0.2, 1.24],
        [0.17, 1.3],
        [0.15, 1.6],
        [0.15, 1.74],
        [0.18, 1.79],
      ],
      12,
      0.012,
      96,
    ),
    travertine,
  );
  put(new THREE.TorusGeometry(0.176, 0.012, 8, 48).rotateX(Math.PI / 2), brass, 1.31);

  // Upper bowl.
  put(
    lathe(
      [
        [0.0, 1.78],
        [0.18, 1.78],
        [0.36, 1.82],
        [0.5, 1.89],
        [UP_R - 0.025, 1.98],
        [UP_R, UP_RIM_Y - 0.01],
        [UP_R + 0.003, UP_RIM_Y],
        [UP_R - 0.01, UP_RIM_Y + 0.003],
        [UP_R - 0.03, UP_RIM_Y - 0.008],
        [0.52, 1.93],
        [0.3, 1.91],
        [0.0, 1.905],
      ],
      72,
    ),
    travertine,
  );
  put(new THREE.TorusGeometry(UP_R - 0.003, 0.009, 8, 80).rotateX(Math.PI / 2), brassBright, UP_RIM_Y);

  // Small bronze finial base for the sculpture.
  put(
    lathe(
      [
        [0.0, 1.905],
        [0.13, 1.905],
        [0.12, 2.0],
        [0.08, 2.05],
        [0.0, 2.05],
      ],
      32,
    ),
    bronze,
  );

  // Twin soaring arcs: patinated bronze, rising from the finial base, sweeping
  // outward and curling up to cradle a faceted brass sphere.
  const arcCurve = (side: number, twist: number) =>
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.03, 2.03, 0),
      new THREE.Vector3(side * 0.2, 2.2, twist * 0.05),
      new THREE.Vector3(side * 0.4, 2.5, twist * 0.1),
      new THREE.Vector3(side * 0.42, 2.82, twist * 0.08),
      new THREE.Vector3(side * 0.27, 3.02, twist * 0.03),
      new THREE.Vector3(side * 0.1, 3.06, 0),
    ]);
  for (const side of [1, -1]) {
    const c = arcCurve(side, side);
    const geo = G(new THREE.TubeGeometry(c, 64, 0.038, 10, false));
    taperTube(geo, c, 64, 10, 1.15, 0.4);
    group.add(new THREE.Mesh(geo, bronze));
  }
  const innerCurve = (side: number) =>
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.02, 2.05, 0.02),
      new THREE.Vector3(side * 0.12, 2.3, 0.06),
      new THREE.Vector3(side * 0.24, 2.56, 0.07),
      new THREE.Vector3(side * 0.22, 2.78, 0.04),
      new THREE.Vector3(side * 0.1, 2.86, 0.0),
    ]);
  for (const side of [1, -1]) {
    group.add(new THREE.Mesh(G(new THREE.TubeGeometry(innerCurve(side), 40, 0.016, 8, false)), brassBright));
  }

  const SPHERE_Y = 2.8;
  const sphere = new THREE.Mesh(G(new THREE.IcosahedronGeometry(0.17, 1)), brassBright);
  sphere.position.set(0, SPHERE_Y, 0);
  group.add(sphere);

  // ================================================================ WATER
  const timeUniforms: { value: number }[] = [];
  const trackT = (u: { value: number }) => {
    timeUniforms.push(u);
    return u;
  };

  const surface = (radius: number, y: number, alpha: number, ringSpeed: number) => {
    const mat = M(
      new THREE.ShaderMaterial({
        uniforms: { uTime: trackT({ value: 0 }), uRadius: { value: radius }, uAlpha: { value: alpha }, uRingSpeed: { value: ringSpeed } },
        vertexShader: SURF_VERT,
        fragmentShader: SURF_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const m = new THREE.Mesh(G(new THREE.CircleGeometry(radius, 96)), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = 2;
    group.add(m);
    return m;
  };
  surface(2.15, POOL_Y, 0.8, 0.35);
  surface(MID_R - 0.035, MID_WATER_Y, 0.78, 0.6);
  surface(UP_R - 0.028, UP_WATER_Y, 0.78, 0.8);

  const streamMat = (speed: number, alpha: number, repeat: number) =>
    M(
      new THREE.ShaderMaterial({
        uniforms: { uTime: trackT({ value: 0 }), uSpeed: { value: speed }, uAlpha: { value: alpha }, uRepeat: { value: repeat } },
        vertexShader: STREAM_VERT,
        fragmentShader: STREAM_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
  const sheetMat = (speed: number, alpha: number, cols: number) =>
    M(
      new THREE.ShaderMaterial({
        uniforms: { uTime: trackT({ value: 0 }), uSpeed: { value: speed }, uAlpha: { value: alpha }, uCols: { value: cols } },
        vertexShader: SHEET_VERT,
        fragmentShader: SHEET_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

  const addTube = (pts: THREE.Vector3[], radius: number, mat: THREE.Material, taper = 0, segs = 40, radial = 8) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, segs, radius, radial, false);
    if (taper !== 0) {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const c = curve.getPointAt(t);
        const k = 1 + taper * t;
        for (let j = 0; j <= radial; j++) {
          const id = i * (radial + 1) + j;
          pos.setXYZ(id, c.x + (pos.getX(id) - c.x) * k, c.y + (pos.getY(id) - c.y) * k, c.z + (pos.getZ(id) - c.z) * k);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    const mesh = new THREE.Mesh(G(geo), mat);
    mesh.renderOrder = 3;
    group.add(mesh);
    return mesh;
  };

  // ---- Ten laminar jets arcing inward from brass nozzles on the coping's inner lip. ----
  const JETS = 10;
  const NOZ_R = 2.1;
  const NOZ_Y = 0.535;
  const nozzleGeo = G(new THREE.CylinderGeometry(0.022, 0.03, 0.07, 12));
  const nozzles = new THREE.InstancedMesh(nozzleGeo, brassBright, JETS);
  const dummy = new THREE.Object3D();
  const LAND_R = 1.22;
  const impacts: { x: number; z: number }[] = [];
  const jetMat = streamMat(1.35, 0.92, 4.0);
  for (let i = 0; i < JETS; i++) {
    const a = (i / JETS) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts: THREE.Vector3[] = [];
    const y0 = NOZ_Y + 0.03;
    const H = 1.1;
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      const r = NOZ_R - (NOZ_R - LAND_R) * t;
      const y = y0 + (POOL_Y - y0) * t + H * 4 * t * (1 - t);
      pts.push(new THREE.Vector3(ca * r, y, sa * r));
    }
    addTube(pts, 0.02, jetMat, 0.55, 48, 8);
    impacts.push({ x: ca * LAND_R, z: sa * LAND_R });
    const dir = new THREE.Vector3().subVectors(pts[1], pts[0]).normalize();
    dummy.position.set(ca * NOZ_R, NOZ_Y + 0.005, sa * NOZ_R);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    dummy.updateMatrix();
    nozzles.setMatrixAt(i, dummy.matrix);
  }
  nozzles.instanceMatrix.needsUpdate = true;
  group.add(nozzles);

  // ---- Central crown plume rising above the sculpture and feathering at the top. ----
  const PLUME_BASE = 2.99;
  const PLUME_TOP = 3.64;
  {
    const up = [new THREE.Vector3(0, PLUME_BASE, 0), new THREE.Vector3(0, (PLUME_BASE + PLUME_TOP) / 2, 0), new THREE.Vector3(0, PLUME_TOP, 0)];
    addTube(up, 0.04, streamMat(-1.2, 0.95, 3.0), -0.4, 12);
    const crownMat = streamMat(1.4, 0.75, 2.0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const pts: THREE.Vector3[] = [];
      const spread = k % 2 ? 0.2 : 0.3;
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const r = 0.02 + spread * t * t + 0.04 * t;
        const y = PLUME_TOP - 0.02 + 0.05 * Math.sin(t * Math.PI) - 0.62 * t * t;
        pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      }
      addTube(pts, 0.011, crownMat, 0.3, 14, 6);
    }
  }

  // ---- Cascading spill sheets: upper bowl -> middle bowl, middle bowl -> main basin. ----
  const sheet1 = new THREE.Mesh(G(curtain(UP_R + 0.004, UP_RIM_Y - 0.004, UP_R + 0.05, MID_WATER_Y - 0.01, 0.012, 12, 80)), sheetMat(0.9, 0.8, 36));
  sheet1.renderOrder = 3;
  group.add(sheet1);
  const sheet2 = new THREE.Mesh(G(curtain(MID_R + 0.004, MID_RIM_Y - 0.004, MID_R + 0.07, POOL_Y - 0.01, 0.02, 14, 96)), sheetMat(0.8, 0.8, 56));
  sheet2.renderOrder = 3;
  group.add(sheet2);

  // ---- Splash / foam rings. ----
  const ringGeo = G(new THREE.CircleGeometry(1, 40));
  const splash = (x: number, y: number, z: number, scale: number, phase: number, strength: number) => {
    const mat = M(
      new THREE.ShaderMaterial({
        uniforms: { uTime: trackT({ value: 0 }), uPhase: { value: phase }, uStrength: { value: strength } },
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG,
        transparent: true,
        depthWrite: false,
      }),
    );
    const m = new THREE.Mesh(ringGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.004, z);
    m.scale.setScalar(scale);
    m.renderOrder = 3;
    group.add(m);
  };
  impacts.forEach((p, i) => splash(p.x, POOL_Y, p.z, 0.34, i / JETS, 1.0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    splash(Math.cos(a) * (MID_R + 0.07), POOL_Y, Math.sin(a) * (MID_R + 0.07), 0.2, i / 12, 0.55);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    splash(Math.cos(a) * (UP_R + 0.05), MID_WATER_Y, Math.sin(a) * (UP_R + 0.05), 0.14, i / 8, 0.5);
  }

  // ---- Droplets & mist (single Points system). ----
  type Drop = { ox: number; oy: number; oz: number; vx: number; vy: number; vz: number; life: number; phase: number; size: number; g: number; mist: number };
  const drops: Drop[] = [];
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2;
    const sp = 0.1 + rnd() * 0.25;
    drops.push({ ox: 0, oy: PLUME_TOP - 0.05, oz: 0, vx: Math.cos(a) * sp, vy: 0.25 + rnd() * 0.4, vz: Math.sin(a) * sp, life: 0.9 + rnd() * 0.4, phase: rnd(), size: 0.016 + rnd() * 0.016, g: 2.2, mist: 0 });
  }
  for (const p of impacts) {
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2;
      const sp = 0.15 + rnd() * 0.3;
      drops.push({ ox: p.x, oy: POOL_Y + 0.01, oz: p.z, vx: Math.cos(a) * sp, vy: 0.45 + rnd() * 0.5, vz: Math.sin(a) * sp, life: 0.55 + rnd() * 0.35, phase: rnd(), size: 0.014 + rnd() * 0.016, g: 3.2, mist: 0 });
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2;
    const r = MID_R + 0.05 + rnd() * 0.12;
    drops.push({ ox: Math.cos(a) * r, oy: POOL_Y + 0.02, oz: Math.sin(a) * r, vx: Math.cos(a) * 0.04, vy: 0.12 + rnd() * 0.14, vz: Math.sin(a) * 0.04, life: 1.8 + rnd() * 1.0, phase: rnd(), size: 0.12 + rnd() * 0.12, g: -0.02, mist: 1 });
  }
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.2 + rnd() * 0.25;
    drops.push({ ox: Math.cos(a) * r, oy: PLUME_TOP - 0.5 + rnd() * 0.4, oz: Math.sin(a) * r, vx: Math.cos(a) * 0.05, vy: 0.05 + rnd() * 0.08, vz: Math.sin(a) * 0.05, life: 2.0 + rnd() * 1.0, phase: rnd(), size: 0.14 + rnd() * 0.14, g: -0.01, mist: 1 });
  }

  const n = drops.length;
  const dPos = new Float32Array(n * 3);
  const dSize = new Float32Array(n);
  const dAlpha = new Float32Array(n);
  const dMist = new Float32Array(n);
  for (let i = 0; i < n; i++) dMist[i] = drops[i].mist;
  const dGeo = G(new THREE.BufferGeometry());
  dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute("aSize", new THREE.BufferAttribute(dSize, 1));
  dGeo.setAttribute("aAlpha", new THREE.BufferAttribute(dAlpha, 1));
  dGeo.setAttribute("aMist", new THREE.BufferAttribute(dMist, 1));
  const dropMat = M(
    new THREE.ShaderMaterial({
      uniforms: { uPix: { value: 600 } },
      vertexShader: DROP_VERT,
      fragmentShader: DROP_FRAG,
      transparent: true,
      depthWrite: false,
    }),
  );
  const dropPts = new THREE.Points(dGeo, dropMat);
  dropPts.renderOrder = 4;
  dropPts.frustumCulled = false;
  group.add(dropPts);

  const update = (t: number) => {
    for (const u of timeUniforms) u.value = t;
    sphere.rotation.y = t * 0.25;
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
