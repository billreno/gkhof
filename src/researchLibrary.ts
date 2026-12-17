// Walk-in Research Library wing: entered through a dark-bronze glass wall with
// permanently open sliding glass doors on the cove's right wall, extending behind
// it for the full length of the Champions Wall. Houses three interactive stations:
//   1. Shelves of Yearbooks        -> Women's College Goalkeeper Yearbook
//   2. Archival Filing Cabinets    -> International Matches / Records
//   3. Computer Workstations       -> Today's Stars interactive action-shot viewer
import * as THREE from "three";

type Pt = { x: number; z: number };
type RingLike = { s: number; x: number; z: number; tx: number; tz: number; lx: number; lz: number; left: Pt; right: Pt };
type FrameLike = { s: number; x: number; z: number; tx: number; tz: number; lx: number; lz: number; left: Pt; right: Pt };
type Obstacle = { x: number; z: number; hx: number; hz: number; yaw: number; visitorKeepOut?: boolean };
type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;

const CEILING = 3.68;
const BASE = 0.16;
const RADIUS = 0.32;
const CHAMP_S0 = 27.75;
const JAMB_S = 37.95;

// Warm contemporary museum palette (matches GKHOF hall, walnut, brushed bronze, sandstone).
const WALL_COLOR = 0xdcd0be; // warm sandstone-parchment library plaster
const CEIL_COLOR = 0xf6f1e7; // warm alabaster ceiling
const COFFER_COLOR = 0xfaf7f0;
const REVEAL_COLOR = 0xe5dccb;
const BRONZE = 0x2d241e; // architectural dark bronze / espresso
const BRASS = 0xb89254; // brushed antique brass pulls & accents
const WALNUT = 0x5c3c24; // rich warm walnut joinery
const WALNUT_DARK = 0x3e2718;
const WALNUT_LIGHT = 0x765033;
const STONE_TOP = 0xeae0cf; // honed limestone counter top
const LEATHER = 0x7a482d; // warm cognac leather library chairs
const EXT_WALL = 0xdccfb8; // exterior sandstone stucco
const EXT_DECK = 0xcfc3ae;
const EXT_COPING = 0x3a332e;

export interface ResearchLibraryResult {
  walkable: (x: number, z: number) => boolean;
  spots: {
    entrance: Pt;
    shelves: Pt;
    cabinets: Pt;
    computers: Pt;
  };
  /** Debug helper: converts library-local (u, v) to world (x, z). */
  toWorld: (u: number, v: number) => Pt;
  /** Library local frame vectors for camera placement / tests. */
  frame: { origin: Pt; ux: number; uz: number; vx: number; vz: number; width: number; depth: number };
}

export interface ResearchLibraryDeps {
  scene: THREE.Scene;
  coveRings: RingLike[];
  frameAt: (s: number) => FrameLike;
  pickables: THREE.Object3D[];
  obstacles: Obstacle[];
  garbage: { maps: Set<THREE.Texture> };
  trackGeo: TrackGeo;
  trackMat: TrackMat;
  applyWallPlaster: <M extends THREE.Material>(mat: M) => M;
}

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  garbage: { maps: Set<THREE.Texture> },
  srgb = true,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);
  return tex;
}

function libraryFloorTexture(garbage: { maps: Set<THREE.Texture> }): THREE.CanvasTexture {
  const tex = makeCanvasTexture(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#b8905c";
      g.fillRect(0, 0, w, h);
      const planks = 8;
      const pw = w / planks;
      const tones = ["#b9915d", "#af8753", "#c09864", "#a9804d", "#b58d58", "#be9662", "#ad8551", "#b8905c"];
      for (let i = 0; i < planks; i++) {
        g.fillStyle = tones[i % tones.length];
        g.fillRect(i * pw, 0, pw, h);
        // Subtle wood grain lines
        g.strokeStyle = "rgba(62, 39, 24, 0.09)";
        g.lineWidth = 1;
        for (let k = 0; k < 10; k++) {
          const x = i * pw + ((k + 0.5) / 10) * pw;
          g.beginPath();
          g.moveTo(x, 0);
          g.bezierCurveTo(x + 2, h * 0.33, x - 2, h * 0.66, x, h);
          g.stroke();
        }
        // Plank seam
        g.strokeStyle = "rgba(52, 34, 20, 0.24)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(i * pw, 0);
        g.lineTo(i * pw, h);
        g.stroke();
        // Cross butt-joint staggered
        const jy = ((i * 157 + 64) % (h - 40)) + 20;
        g.beginPath();
        g.moveTo(i * pw, jy);
        g.lineTo((i + 1) * pw, jy);
        g.stroke();
      }
    },
    garbage,
  );
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function makeSignTexture(
  title: string,
  subtitle: string | null,
  garbage: { maps: Set<THREE.Texture> },
  variant: "entrance" | "plaque" = "entrance",
): THREE.CanvasTexture {
  const W = variant === "entrance" ? 1280 : 960;
  const H = variant === "entrance" ? 260 : 180;
  return makeCanvasTexture(
    W,
    H,
    (g, w, h) => {
      if (variant === "entrance") {
        // Refined warm sandstone architectural sign plate with dark bronze trim & Barlow Condensed type
        g.fillStyle = "#e8dfd0";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "#2d241e";
        g.lineWidth = 6;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.strokeStyle = "#b89254";
        g.lineWidth = 2;
        g.strokeRect(20, 20, w - 40, h - 40);

        g.fillStyle = "#231912";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = '600 108px "Barlow Condensed", Teko, sans-serif';
        const spaced = title.toUpperCase().split("").join(" ");
        g.fillText(spaced, w / 2, subtitle ? h * 0.44 : h * 0.53);

        if (subtitle) {
          g.fillStyle = "#6e5642";
          g.font = '500 30px "Barlow Condensed", sans-serif';
          g.fillText(subtitle.toUpperCase(), w / 2, h * 0.77);
        }
      } else {
        // Brushed dark-bronze / walnut gallery station plaque
        g.fillStyle = "#2b211a";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "#b89254";
        g.lineWidth = 4;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = "#f4ebdc";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = '600 66px "Barlow Condensed", Teko, sans-serif';
        g.fillText(title.toUpperCase(), w / 2, subtitle ? h * 0.42 : h * 0.52);
        if (subtitle) {
          g.fillStyle = "#d1b78a";
          g.font = '500 28px "Barlow Condensed", sans-serif';
          g.fillText(subtitle.toUpperCase(), w / 2, h * 0.76);
        }
      }
    },
    garbage,
  );
}

function makeMonitorScreenTexture(
  featuredIndex: number,
  garbage: { maps: Set<THREE.Texture> },
): THREE.CanvasTexture {
  const BASE_URL = import.meta.env.BASE_URL;
  const slugs = [
    ["kailen-sheridan", "KAILEN SHERIDAN", "CANADA"],
    ["ann-katrin-berger", "ANN-KATRIN BERGER", "GERMANY"],
    ["hannah-hampton", "HANNAH HAMPTON", "ENGLAND"],
    ["christiane-endler", "CHRISTIANE ENDLER", "CHILE"],
    ["cata-coll", "CATA COLL", "SPAIN"],
    ["ayaka-yamashita", "AYAKA YAMASHITA", "JAPAN"],
  ];

  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 640;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);

  const loaded: (HTMLImageElement | null)[] = slugs.map(() => null);

  const paint = () => {
    // Warm museum terminal interface
    g.fillStyle = "#f7f1e6";
    g.fillRect(0, 0, 1024, 640);

    // Top bar
    g.fillStyle = "#231912";
    g.fillRect(0, 0, 1024, 86);
    g.fillStyle = "#e07a28";
    g.fillRect(0, 86, 1024, 6);

    g.fillStyle = "#f7f1e6";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.font = '600 44px "Barlow Condensed", Teko, sans-serif';
    g.fillText("TODAY'S STARS  ·  ACTIVE GOALKEEPERS", 34, 46);

    g.fillStyle = "#d9c5a5";
    g.textAlign = "right";
    g.font = '500 24px "Barlow Condensed", sans-serif';
    g.fillText("CLICK TO BROWSE ALL 12 KEEPERS", 990, 46);

    // Featured keeper card on left
    const feat = slugs[featuredIndex % slugs.length];
    const fx = 34, fy = 118, fw = 320, fh = 426;
    g.fillStyle = "#2a1e16";
    g.fillRect(fx - 6, fy - 6, fw + 12, fh + 12);
    g.fillStyle = "#efe5d3";
    g.fillRect(fx, fy, fw, fh);
    const featImg = loaded[featuredIndex % slugs.length];
    if (featImg) {
      g.drawImage(featImg, fx, fy, fw, fh);
    }

    // Featured caption bar
    g.fillStyle = "#231912";
    g.fillRect(fx - 6, fy + fh + 14, fw + 12, 54);
    g.fillStyle = "#f7f1e6";
    g.textAlign = "left";
    g.font = '600 30px "Barlow Condensed", Teko, sans-serif';
    g.fillText(feat[1], fx + 10, fy + fh + 42);
    g.fillStyle = "#e8902f";
    g.textAlign = "right";
    g.font = '600 22px "Barlow Condensed", sans-serif';
    g.fillText(feat[2], fx + fw - 8, fy + fh + 42);

    // 3x2 gallery grid on right
    const gx0 = 392, gy0 = 118, cw = 186, ch = 228, gapX = 18, gapY = 20;
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = gx0 + col * (cw + gapX);
      const y = gy0 + row * (ch + gapY);
      const active = i === featuredIndex % slugs.length;
      g.fillStyle = active ? "#e07a28" : "#2a1e16";
      g.fillRect(x - 4, y - 4, cw + 8, ch + 8);
      g.fillStyle = "#efe5d3";
      g.fillRect(x, y, cw, ch);
      const im = loaded[i];
      if (im) g.drawImage(im, x, y, cw, ch - 34);
      g.fillStyle = "#f7f1e6";
      g.fillRect(x, y + ch - 34, cw, 34);
      g.fillStyle = "#231912";
      g.textAlign = "center";
      g.font = '600 20px "Barlow Condensed", Teko, sans-serif';
      g.fillText(slugs[i][1].split(" ").slice(-1)[0], x + cw / 2, y + ch - 16);
    }

    tex.needsUpdate = true;
  };

  paint();
  slugs.forEach(([slug], idx) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => {
      loaded[idx] = im;
      paint();
    };
    im.src = `${BASE_URL}art/stars/${slug}.jpg`;
  });

  return tex;
}

export function buildResearchLibrary(deps: ResearchLibraryDeps): ResearchLibraryResult {
  const { scene, coveRings, frameAt, pickables, obstacles, garbage, trackGeo, trackMat, applyWallPlaster } = deps;

  const group = new THREE.Group();
  group.name = "research-library";
  scene.add(group);

  // ---- 1. Coordinate system along the cove's right wall (R0 -> R1) ----
  const R0: Pt = { x: coveRings[1].right.x, z: coveRings[1].right.z };
  const R1: Pt = { x: coveRings[coveRings.length - 1].right.x, z: coveRings[coveRings.length - 1].right.z };

  let ux = R1.x - R0.x;
  let uz = R1.z - R0.z;
  const width = Math.hypot(ux, uz) || 1;
  ux /= width;
  uz /= width;

  // Outward normal pointing from cove into the Research Library (opposite coveRings[1].lx/lz)
  let vx = -uz;
  let vz = ux;
  if (vx * coveRings[1].lx + vz * coveRings[1].lz > 0) {
    vx = -vx;
    vz = -vz;
  }

  const toWorld = (u: number, v: number): Pt => ({
    x: R0.x + ux * u + vx * v,
    z: R0.z + uz * u + vz * v,
  });

  const toLocal = (x: number, z: number): { u: number; v: number } => {
    const dx = x - R0.x;
    const dz = z - R0.z;
    return { u: dx * ux + dz * uz, v: dx * vx + dz * vz };
  };

  // Yaw for a local object whose +X runs along +u and +Z runs along +v
  // Three.js rotation.y: local +X -> (cos y, -sin y), local +Z -> (sin y, cos y)
  const roomYaw = Math.atan2(vx, vz);

  // Helper to place a mesh or group in library-local (u, y, v) coordinates
  const placeLocal = <T extends THREE.Object3D>(obj: T, u: number, y: number, v: number, extraYaw = 0): T => {
    const w = toWorld(u, v);
    obj.position.set(w.x, y, w.z);
    obj.rotation.y = roomYaw + extraYaw;
    group.add(obj);
    return obj;
  };

  const addLocalObstacle = (u: number, v: number, hu: number, hv: number, extraYaw = 0, visitorKeepOut = false) => {
    const w = toWorld(u, v);
    obstacles.push({
      x: w.x,
      z: w.z,
      hx: hu,
      hz: hv,
      yaw: roomYaw + extraYaw,
      visitorKeepOut,
    });
  };

  // ---- 2. Sample the Champions-back left wall from jamb (s=37.95) to Champions start (s=27.75) ----
  const leftChainLocal: { u: number; v: number }[] = [{ u: 0, v: 0 }];
  const WALL_THICK = 0.2; // sits cleanly behind Champions Wall with zero z-fighting
  const steps = 22;
  for (let i = 1; i <= steps; i++) {
    const s = JAMB_S + ((CHAMP_S0 - JAMB_S) * i) / steps;
    const f = frameAt(s);
    // Outward from main hall right wall is (-f.lx, -f.lz)
    const wx = f.right.x - f.lx * WALL_THICK;
    const wz = f.right.z - f.lz * WALL_THICK;
    const loc = toLocal(wx, wz);
    leftChainLocal.push(loc);
  }
  const depth = leftChainLocal[leftChainLocal.length - 1].v;
  const uBackLeft = leftChainLocal[leftChainLocal.length - 1].u;

  // Interpolate left-wall u for any v in [0, depth]
  const leftWallU = (v: number): number => {
    if (v <= 0) return 0;
    if (v >= depth) return uBackLeft;
    for (let i = 0; i < leftChainLocal.length - 1; i++) {
      const a = leftChainLocal[i];
      const b = leftChainLocal[i + 1];
      if (v >= a.v && v <= b.v) {
        const t = (v - a.v) / (b.v - a.v || 1);
        return a.u + (b.u - a.u) * t;
      }
    }
    return uBackLeft;
  };

  // ---- 3. Architectural Enclosure: Floor, Ceiling, Walls, Baseboard, Exterior & Roof ----
  const wallMat = trackMat(applyWallPlaster(new THREE.MeshBasicMaterial({ color: WALL_COLOR, side: THREE.DoubleSide })));
  const baseMat = trackMat(new THREE.MeshBasicMaterial({ color: WALNUT_DARK, side: THREE.DoubleSide }));
  const ceilMat = trackMat(new THREE.MeshBasicMaterial({ color: CEIL_COLOR, side: THREE.DoubleSide }));
  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: BRONZE, roughness: 0.42, metalness: 0.45 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: BRASS, roughness: 0.34, metalness: 0.65 }));
  const walnutMat = trackMat(new THREE.MeshStandardMaterial({ color: WALNUT, roughness: 0.52, metalness: 0.06 }));
  const walnutDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: WALNUT_DARK, roughness: 0.55, metalness: 0.06 }));
  const walnutLightMat = trackMat(new THREE.MeshStandardMaterial({ color: WALNUT_LIGHT, roughness: 0.48, metalness: 0.05 }));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: STONE_TOP, roughness: 0.62, metalness: 0.04 }));
  const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: LEATHER, roughness: 0.65, metalness: 0.05 }));

  // Build exact room floor & ceiling polygon via strips between leftChainLocal and u = width
  {
    const floorPos: number[] = [];
    const floorUv: number[] = [];
    const ceilPos: number[] = [];
    const pushFloorTri = (a: { u: number; v: number }, b: { u: number; v: number }, c: { u: number; v: number }) => {
      for (const p of [a, b, c]) {
        const wp = toWorld(p.u, p.v);
        floorPos.push(wp.x, 0.003, wp.z);
        floorUv.push(p.u * 0.25, p.v * 0.25);
      }
      for (const p of [a, c, b]) {
        const wp = toWorld(p.u, p.v);
        ceilPos.push(wp.x, CEILING, wp.z);
      }
    };

    // Slight overlap (-0.06) into cove floor so there is zero floor seam
    const chainWithLip = [{ u: 0, v: -0.06 }, ...leftChainLocal];
    for (let i = 0; i < chainWithLip.length - 1; i++) {
      const aL = chainWithLip[i];
      const bL = chainWithLip[i + 1];
      const aR = { u: width, v: aL.v };
      const bR = { u: width, v: bL.v };
      pushFloorTri(aL, aR, bR);
      pushFloorTri(aL, bR, bL);
    }

    const fGeo = trackGeo(new THREE.BufferGeometry());
    fGeo.setAttribute("position", new THREE.Float32BufferAttribute(floorPos, 3));
    fGeo.setAttribute("uv", new THREE.Float32BufferAttribute(floorUv, 2));
    fGeo.computeVertexNormals();
    const fTex = libraryFloorTexture(garbage);
    const fMesh = new THREE.Mesh(fGeo, trackMat(new THREE.MeshBasicMaterial({ map: fTex, side: THREE.DoubleSide })));
    fMesh.raycast = () => {};
    group.add(fMesh);

    const cGeo = trackGeo(new THREE.BufferGeometry());
    cGeo.setAttribute("position", new THREE.Float32BufferAttribute(ceilPos, 3));
    cGeo.computeVertexNormals();
    const cMesh = new THREE.Mesh(cGeo, ceilMat);
    cMesh.raycast = () => {};
    group.add(cMesh);
  }

  // Subtle recessed contemporary ceiling coffers & flush pinhole downlights (matching hallCeiling.ts)
  {
    const cofferMat = trackMat(new THREE.MeshBasicMaterial({ color: COFFER_COLOR, side: THREE.DoubleSide }));
    const revMat = trackMat(new THREE.MeshBasicMaterial({ color: REVEAL_COLOR, side: THREE.DoubleSide }));
    const pinMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfffaf0, side: THREE.DoubleSide }));
    const rimMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xd9d0c0, side: THREE.DoubleSide }));

    // Two clean longitudinal coffer bays centered in the library
    for (const bayV of [2.6, 6.8]) {
      const bw = 6.2, bd = 3.2;
      const bu = width * 0.45;
      const panel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bw, bd)), cofferMat);
      panel.rotation.order = "YXZ";
      panel.rotation.x = Math.PI / 2;
      placeLocal(panel, bu, CEILING - 0.012, bayV);
      panel.raycast = () => {};

      // Thin surround shadow strips
      for (const side of [-1, 1]) {
        const s1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bw, 0.025)), revMat);
        placeLocal(s1, bu, CEILING - 0.014, bayV + side * (bd / 2));
        s1.raycast = () => {};
      }
    }
    // Flush pinhole downlights grid
    for (const lu of [1.5, 4.2, 6.8]) {
      for (const lv of [1.8, 4.8, 7.8]) {
        const rim = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.068, 18)), rimMat);
        rim.rotation.order = "YXZ";
        rim.rotation.x = Math.PI / 2;
        placeLocal(rim, lu, CEILING - 0.016, lv);
        rim.raycast = () => {};
        const core = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.044, 16)), pinMat);
        core.rotation.order = "YXZ";
        core.rotation.x = Math.PI / 2;
        placeLocal(core, lu, CEILING - 0.018, lv);
        core.raycast = () => {};
      }
    }
  }

  // Helper to build a solid wall strip + baseboard between two local (u, v) points
  const wallPos: number[] = [];
  const basePos: number[] = [];
  const pushWallSeg = (a: { u: number; v: number }, b: { u: number; v: number }) => {
    const wa = toWorld(a.u, a.v);
    const wb = toWorld(b.u, b.v);
    // Baseboard
    basePos.push(
      wa.x, 0, wa.z, wb.x, 0, wb.z, wb.x, BASE, wb.z,
      wa.x, 0, wa.z, wb.x, BASE, wb.z, wa.x, BASE, wa.z,
    );
    // Plaster wall
    wallPos.push(
      wa.x, BASE, wa.z, wb.x, BASE, wb.z, wb.x, CEILING, wb.z,
      wa.x, BASE, wa.z, wb.x, CEILING, wb.z, wa.x, CEILING, wa.z,
    );
  };

  // Left wall (backing Champions Wall)
  for (let i = 0; i < leftChainLocal.length - 1; i++) {
    pushWallSeg(leftChainLocal[i], leftChainLocal[i + 1]);
  }
  // Back wall (v = depth)
  pushWallSeg({ u: uBackLeft, v: depth }, { u: width, v: depth });
  // Right wall (u = width)
  pushWallSeg({ u: width, v: depth }, { u: width, v: 0 });

  {
    const wGeo = trackGeo(new THREE.BufferGeometry());
    wGeo.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
    wGeo.computeVertexNormals();
    const wMesh = new THREE.Mesh(wGeo, wallMat);
    wMesh.raycast = () => {};
    group.add(wMesh);

    const bGeo = trackGeo(new THREE.BufferGeometry());
    bGeo.setAttribute("position", new THREE.Float32BufferAttribute(basePos, 3));
    bGeo.computeVertexNormals();
    const bMesh = new THREE.Mesh(bGeo, baseMat);
    bMesh.raycast = () => {};
    group.add(bMesh);
  }

  // Exterior sandstone shell & flat museum parapet roof (seen from outdoor courtyard / curved glass wall)
  {
    const extMat = trackMat(new THREE.MeshBasicMaterial({ color: EXT_WALL, side: THREE.DoubleSide }));
    const deckMat = trackMat(new THREE.MeshBasicMaterial({ color: EXT_DECK, side: THREE.DoubleSide }));
    const copMat = trackMat(new THREE.MeshBasicMaterial({ color: EXT_COPING, side: THREE.DoubleSide }));

    const eBackW = width - uBackLeft + 0.4;
    const eBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(eBackW, CEILING + 0.56, 0.24)), extMat);
    placeLocal(eBack, (uBackLeft + width) / 2, (CEILING + 0.56) / 2, depth + 0.14);
    eBack.raycast = () => {};

    const eRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, CEILING + 0.56, depth + 0.4)), extMat);
    placeLocal(eRight, width + 0.14, (CEILING + 0.56) / 2, depth / 2);
    eRight.raycast = () => {};

    // Flat roof deck
    const roofW = width - uBackLeft + 0.5;
    const roofD = depth + 0.5;
    const roofDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roofW, 0.14, roofD)), deckMat);
    placeLocal(roofDeck, (uBackLeft + width) / 2, CEILING + 0.14, depth / 2);
    roofDeck.raycast = () => {};

    // Slim dark-bronze coping along back & right parapet tops
    const copBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(eBackW + 0.08, 0.07, 0.3)), copMat);
    placeLocal(copBack, (uBackLeft + width) / 2, CEILING + 0.59, depth + 0.14);
    copBack.raycast = () => {};

    const copRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.07, depth + 0.48)), copMat);
    placeLocal(copRight, width + 0.14, CEILING + 0.59, depth / 2);
    copRight.raycast = () => {};
  }

  // ---- 4. Glass Wall Entrance with Permanently Open Sliding Glass Doors & "Research Library" Sign ----
  const DOOR_U0 = 2.55;
  const DOOR_U1 = 5.85; // 3.30 m wide permanently open walkthrough!
  const TRANSOM_Y = 2.86;
  const HEADER_H = CEILING - TRANSOM_Y;

  {
    // Upper architectural plaster header beam across the full glass wall width
    const header = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.06, HEADER_H, 0.18)), wallMat);
    placeLocal(header, width / 2, TRANSOM_Y + HEADER_H / 2, 0);
    header.raycast = () => {};

    // Crisp dark-bronze bottom transom rail & ceiling shadow channel
    const transom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.04, 0.075, 0.14)), bronzeMat);
    placeLocal(transom, width / 2, TRANSOM_Y, 0);
    transom.raycast = () => {};

    // Understated refined museum wall sign: "RESEARCH LIBRARY" facing the cove (-v)
    const signW = 2.85;
    const signH = 0.56;
    const signTex = makeSignTexture("Research Library", null, garbage, "entrance");
    const signBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(signW + 0.04, signH + 0.04, 0.03)), bronzeMat);
    placeLocal(signBack, (DOOR_U0 + DOOR_U1) / 2, TRANSOM_Y + HEADER_H * 0.52, -0.105);
    signBack.raycast = () => {};

    const signFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(signW, signH)),
      trackMat(new THREE.MeshBasicMaterial({ map: signTex })),
    );
    placeLocal(signFace, (DOOR_U0 + DOOR_U1) / 2, TRANSOM_Y + HEADER_H * 0.52, -0.122, Math.PI);
    signFace.raycast = () => {};

    // Clear low-iron architectural museum glass material
    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf4f2,
        transparent: true,
        opacity: 0.18,
        roughness: 0.06,
        metalness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    const doorGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdfeeec,
        transparent: true,
        opacity: 0.24,
        roughness: 0.05,
        metalness: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    // Fixed sidelight panes: left [0 .. DOOR_U0] and right [DOOR_U1 .. width]
    const buildSidelight = (u0: number, u1: number) => {
      const span = u1 - u0;
      const midU = (u0 + u1) / 2;
      // Glass sheet
      const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(span - 0.06, TRANSOM_Y - 0.08)), glassMat);
      placeLocal(pane, midU, TRANSOM_Y / 2, 0);
      pane.raycast = () => {};

      // Low floor sill
      const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span, 0.06, 0.1)), bronzeMat);
      placeLocal(sill, midU, 0.03, 0);
      sill.raycast = () => {};

      // Vertical end jambs + center mullion
      for (const mu of [u0 + 0.035, midU, u1 - 0.035]) {
        const mull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, TRANSOM_Y, 0.1)), bronzeMat);
        placeLocal(mull, mu, TRANSOM_Y / 2, 0);
        mull.raycast = () => {};
      }
    };
    buildSidelight(0, DOOR_U0);
    buildSidelight(DOOR_U1, width);

    // Overhead dark-bronze sliding door track rail spanning across doorway + open pocket zones
    const trackLen = DOOR_U1 - DOOR_U0 + 3.6;
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(trackLen, 0.055, 0.06)), bronzeMat);
    placeLocal(rail, (DOOR_U0 + DOOR_U1) / 2, TRANSOM_Y - 0.05, 0.09);
    rail.raycast = () => {};

    // Flush subtle floor threshold strip across the open doorway
    const thresh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(DOOR_U1 - DOOR_U0, 0.008, 0.14)), bronzeMat);
    placeLocal(thresh, (DOOR_U0 + DOOR_U1) / 2, 0.005, 0);
    thresh.raycast = () => {};

    // Two permanently open sliding glass door panels slid back over the sidelights
    const panelW = 1.66;
    const panelH = TRANSOM_Y - 0.09;
    const buildOpenSlidingLeaf = (centerU: number, handleSide: 1 | -1) => {
      const leaf = new THREE.Group();
      // Glass pane
      const gp = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(panelW - 0.08, panelH - 0.1)), doorGlassMat);
      gp.position.y = panelH / 2 + 0.02;
      gp.raycast = () => {};
      leaf.add(gp);

      // Slim dark-bronze perimeter stiles & rails
      const topR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(panelW, 0.055, 0.045)), bronzeMat);
      topR.position.y = panelH;
      leaf.add(topR);
      const botR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(panelW, 0.09, 0.045)), bronzeMat);
      botR.position.y = 0.045;
      leaf.add(botR);
      for (const sx of [-1, 1]) {
        const stile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, panelH, 0.045)), bronzeMat);
        stile.position.set(sx * (panelW / 2 - 0.025), panelH / 2, 0);
        leaf.add(stile);
      }

      // Two brushed-brass overhead roller carriages
      for (const rx of [-panelW * 0.34, panelW * 0.34]) {
        const car = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.07, 0.065)), brassMat);
        car.position.set(rx, panelH + 0.03, 0);
        leaf.add(car);
      }

      // Tall brushed-brass tubular vertical pull handle on the leading doorway edge
      const hx = handleSide * (panelW / 2 - 0.11);
      for (const sz of [-0.055, 0.055]) {
        const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.92, 12)), brassMat);
        bar.position.set(hx, 1.24, sz);
        leaf.add(bar);
        for (const sy of [0.88, 1.6]) {
          const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.055, 8)), brassMat);
          stand.rotation.x = Math.PI / 2;
          stand.position.set(hx, sy, sz * 0.5);
          leaf.add(stand);
        }
      }

      leaf.traverse((o) => { o.raycast = () => {}; });
      placeLocal(leaf, centerU, 0, 0.09);
    };
    // Left door slid open to the left of DOOR_U0; right door slid open to the right of DOOR_U1
    buildOpenSlidingLeaf(DOOR_U0 - panelW / 2 + 0.04, 1);
    buildOpenSlidingLeaf(DOOR_U1 + panelW / 2 - 0.04, -1);

    // Collision barriers only on the fixed glass wings (center 3.30 m doorway stays completely open!)
    addLocalObstacle(DOOR_U0 / 2, 0, DOOR_U0 / 2 - 0.06, 0.09, 0, false);
    addLocalObstacle((DOOR_U1 + width) / 2, 0, (width - DOOR_U1) / 2 - 0.06, 0.09, 0, false);
  }

  // ---- 5. STATION 1: Shelves of Yearbooks (Right Wall, u = width - 0.28, v = 2.0 .. 7.6) ----
  const SHELVES_U = width - 0.26;
  const SHELVES_V = 4.8;
  {
    const shelfGroup = new THREE.Group();
    const totalW = 5.4;
    const totalH = 2.66;
    const shelfD = 0.44;
    const bays = 3;
    const bayW = totalW / bays;

    // Back panel
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW, totalH, 0.03)), walnutDarkMat);
    back.position.set(0, totalH / 2, -shelfD / 2 + 0.015);
    shelfGroup.add(back);

    // Base plinth & top cornice
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW + 0.06, 0.14, shelfD + 0.04)), walnutDarkMat);
    plinth.position.set(0, 0.07, 0.01);
    shelfGroup.add(plinth);
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW + 0.1, 0.08, shelfD + 0.08)), walnutMat);
    crown.position.set(0, totalH + 0.04, 0.02);
    shelfGroup.add(crown);

    // Vertical dividers
    for (let i = 0; i <= bays; i++) {
      const x = -totalW / 2 + i * bayW;
      const div = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, totalH, shelfD)), walnutMat);
      div.position.set(x, totalH / 2, 0);
      shelfGroup.add(div);
    }

    // Horizontal shelves + rows of clothbound archival yearbooks
    const shelfYs = [0.16, 0.56, 0.96, 1.42, 1.84, 2.26];
    const bookColors = [0x8b3a2b, 0x3b5240, 0x2a3b52, 0xd9cbb4, 0x6b4b32, 0xb8853e, 0x52463d, 0x7c4a38, 0x465a63, 0xc8b496];
    const bookMats = bookColors.map((hex) => trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72, metalness: 0.04 })));
    const pageMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf4ecdc }));

    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (const sy of shelfYs) {
      const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(totalW, 0.032, shelfD - 0.02)), walnutLightMat);
      board.position.set(0, sy, 0.01);
      shelfGroup.add(board);
    }

    // Populate shelves with clothbound yearbooks (leaving center niche bay=1, y=0.96 for open showcase yearbook!)
    for (let b = 0; b < bays; b++) {
      const bx0 = -totalW / 2 + b * bayW + 0.05;
      const bx1 = bx0 + bayW - 0.1;
      for (let si = 0; si < shelfYs.length; si++) {
        const sy = shelfYs[si] + 0.016;
        const maxH = (si < shelfYs.length - 1 ? shelfYs[si + 1] - shelfYs[si] : totalH - shelfYs[si]) - 0.06;
        if (b === 1 && si === 2) {
          // Center showcase niche: angled walnut book cradle + open hardcover College Yearbook!
          const cradle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.34)), walnutDarkMat);
          cradle.position.set((bx0 + bx1) / 2, sy + 0.08, 0.02);
          cradle.rotation.x = 0.28;
          shelfGroup.add(cradle);

          // Left & right open pages
          for (const side of [-1, 1]) {
            const pg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.026, 0.3)), pageMat);
            pg.position.set((bx0 + bx1) / 2 + side * 0.125, sy + 0.115, 0.025);
            pg.rotation.x = 0.28;
            pg.rotation.z = -side * 0.06;
            shelfGroup.add(pg);
          }
          // Burgundy ribbon marker
          const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.008, 0.32)), bookMats[0]);
          rib.position.set((bx0 + bx1) / 2, sy + 0.128, 0.04);
          rib.rotation.x = 0.28;
          shelfGroup.add(rib);
          continue;
        }
        let cursor = bx0 + 0.02;
        while (cursor < bx1 - 0.05) {
          const bw = 0.032 + rand() * 0.028;
          if (cursor + bw > bx1) break;
          const bh = Math.min(maxH, 0.22 + rand() * 0.12);
          const bd = 0.23 + rand() * 0.07;
          const mat = bookMats[Math.floor(rand() * bookMats.length)];
          const book = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw - 0.004, bh, bd)), mat);
          book.position.set(cursor + bw / 2, sy + bh / 2, -shelfD / 2 + 0.04 + bd / 2 + 0.05);
          shelfGroup.add(book);

          // Subtle gold/cream spine band on every third volume
          if (rand() > 0.62) {
            const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw - 0.002, 0.016, 0.008)), brassMat);
            band.position.set(cursor + bw / 2, sy + bh * 0.72, -shelfD / 2 + 0.04 + bd + 0.052);
            shelfGroup.add(band);
          }
          cursor += bw + (rand() > 0.9 ? 0.04 : 0.002);
        }
      }
    }

    // Refined bronze gallery plaque mounted above the center bookcase bay
    const plaqueTex = makeSignTexture("College Yearbooks", "Click shelves to open the yearbook", garbage, "plaque");
    const plaque = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.38, 0.26)),
      trackMat(new THREE.MeshBasicMaterial({ map: plaqueTex })),
    );
    plaque.position.set(0, totalH + 0.26, -shelfD / 2 + 0.05);
    shelfGroup.add(plaque);

    shelfGroup.traverse((o) => { o.raycast = () => {}; });
    // Face inward (-u): rotate +90deg around Y -> local +Z points along -u
    placeLocal(shelfGroup, SHELVES_U, 0, SHELVES_V, -Math.PI / 2);

    // Interactive clickable hitbox
    const hit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(totalW, totalH + 0.3, shelfD + 0.25)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.userData.exhibit = "collegeBook";
    placeLocal(hit, SHELVES_U - 0.05, (totalH + 0.3) / 2, SHELVES_V, -Math.PI / 2);
    pickables.push(hit);

    addLocalObstacle(SHELVES_U, SHELVES_V, shelfD / 2 + 0.08, totalW / 2 + 0.05, 0, true);
  }

  // ---- 6. STATION 2: Archival Filing Cabinets (Left / Champions-Back Wall) ----
  // Compute midpoint & tangent of leftChainLocal around v = 5.0 m so cabinets hug the wall cleanly!
  const CAB_V = 5.0;
  const cabU0 = leftWallU(CAB_V - 1.5);
  const cabU1 = leftWallU(CAB_V + 1.5);
  const cabWallAngle = Math.atan2(cabU1 - cabU0, 3.0); // slight slope of Champions-back wall in (u, v)
  const CAB_U = leftWallU(CAB_V) + 0.42;
  {
    const cabGroup = new THREE.Group();
    const cabW = 3.6;
    const cabH = 1.16;
    const cabD = 0.62;
    const cols = 3;
    const rows = 5;
    const colW = (cabW - 0.12) / cols;
    const rowH = (cabH - 0.18) / rows;

    // Main dark-walnut cabinet carcass
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cabW, cabH - 0.05, cabD)), walnutDarkMat);
    body.position.set(0, (cabH - 0.05) / 2, 0);
    cabGroup.add(body);

    // Honed warm limestone counter top
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cabW + 0.08, 0.055, cabD + 0.06)), stoneMat);
    top.position.set(0, cabH - 0.025, 0.01);
    cabGroup.add(top);

    // Flat-file drawer fronts, brass cup pulls, and brass archival label frames
    for (let c = 0; c < cols; c++) {
      const cx = -cabW / 2 + 0.06 + (c + 0.5) * colW;
      for (let r = 0; r < rows; r++) {
        const ry = 0.11 + (r + 0.5) * rowH;
        const face = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(colW - 0.035, rowH - 0.025, 0.025)), walnutMat);
        face.position.set(cx, ry, cabD / 2 + 0.008);
        cabGroup.add(face);

        // Two brushed-brass cup pulls per wide flat-file drawer
        for (const px of [-colW * 0.24, colW * 0.24]) {
          const pull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.028)), brassMat);
          pull.position.set(cx + px, ry - 0.01, cabD / 2 + 0.026);
          cabGroup.add(pull);
        }
        // Center brass archival label holder
        const lbl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.044, 0.015)), brassMat);
        lbl.position.set(cx, ry + 0.025, cabD / 2 + 0.024);
        cabGroup.add(lbl);
      }
    }

    // Archival match-record folios & leather ledger resting neatly on the limestone top
    const folioColors = [0x8b3a2b, 0x2a3b52, 0x5c4632, 0xd9cbb4];
    folioColors.forEach((hex, idx) => {
      const fMat = trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 }));
      const folio = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.028, 0.34)), fMat);
      folio.position.set(-0.95 + idx * 0.64, cabH + 0.016 + (idx % 2) * 0.014, (idx % 2 === 0 ? -0.04 : 0.05));
      folio.rotation.y = (idx - 1.5) * 0.07;
      cabGroup.add(folio);
    });

    // Wall-mounted bronze plaque above the filing cabinets
    const plaqueTex = makeSignTexture("International Match Archives", "Click cabinets to explore records", garbage, "plaque");
    const plaque = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.75, 0.33)),
      trackMat(new THREE.MeshBasicMaterial({ map: plaqueTex })),
    );
    plaque.position.set(0, 1.92, -cabD / 2 + 0.03);
    cabGroup.add(plaque);

    cabGroup.traverse((o) => { o.raycast = () => {}; });
    // Local +Z faces inward into the library (+u direction, aligned with Champions-back wall slope)
    const cabExtraYaw = Math.PI / 2 + cabWallAngle;
    placeLocal(cabGroup, CAB_U, 0, CAB_V, cabExtraYaw);

    // Clickable hitbox
    const hit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cabW + 0.15, 2.2, cabD + 0.35)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.userData.exhibit = "intlSoccer";
    placeLocal(hit, CAB_U + 0.05, 1.1, CAB_V, cabExtraYaw);
    pickables.push(hit);

    addLocalObstacle(CAB_U, CAB_V, cabW / 2 + 0.08, cabD / 2 + 0.1, cabExtraYaw, true);
  }

  // ---- 7. STATION 3: Computer Workstations (Center-Back Research Table -> Today's Stars) ----
  const COMP_U = 3.55;
  const COMP_V = 6.95;
  {
    const deskGroup = new THREE.Group();
    const deskW = 3.55;
    const deskD = 1.05;
    const deskH = 0.76;

    // Thick architectural walnut table top
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deskW, 0.055, deskD)), walnutMat);
    top.position.set(0, deskH, 0);
    deskGroup.add(top);

    // Dark-bronze architectural trestle legs & stretcher bar
    for (const sx of [-deskW / 2 + 0.18, deskW / 2 - 0.18]) {
      for (const sz of [-deskD / 2 + 0.12, deskD / 2 - 0.12]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, deskH - 0.02, 0.06)), bronzeMat);
        leg.position.set(sx, (deskH - 0.02) / 2, sz);
        deskGroup.add(leg);
      }
      const sideBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, deskD - 0.24)), bronzeMat);
      sideBar.position.set(sx, 0.24, 0);
      deskGroup.add(sideBar);
    }
    const longStretcher = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deskW - 0.36, 0.045, 0.05)), bronzeMat);
    longStretcher.position.set(0, 0.24, 0);
    deskGroup.add(longStretcher);

    // Three sleek museum computer monitors displaying live Today's Stars action-shot screens
    const monXs = [-1.12, 0, 1.12];
    monXs.forEach((mx, idx) => {
      const mon = new THREE.Group();
      mon.position.set(mx, deskH + 0.028, -0.1);
      mon.rotation.y = idx === 0 ? 0.14 : idx === 2 ? -0.14 : 0;

      // Slim bronze base & neck
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.014, 0.18)), bronzeMat);
      base.position.set(0, 0.007, 0);
      mon.add(base);
      const neck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.24, 0.03)), bronzeMat);
      neck.position.set(0, 0.13, -0.04);
      mon.add(neck);

      // Thin dark-bronze display chassis
      const sw = 0.68;
      const sh = 0.425;
      const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.028, sh + 0.028, 0.026)), bronzeMat);
      bezel.position.set(0, 0.34, 0);
      mon.add(bezel);

      // Glowing Today's Stars live canvas screen
      const scrTex = makeMonitorScreenTexture(idx, garbage);
      const scr = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(sw, sh)),
        trackMat(new THREE.MeshBasicMaterial({ map: scrTex })),
      );
      scr.position.set(0, 0.34, 0.015);
      mon.add(scr);

      // Slim wireless keyboard & mouse
      const kb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.012, 0.12)), bronzeMat);
      kb.position.set(-0.04, 0.008, 0.25);
      mon.add(kb);
      const mouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.016, 0.095)), bronzeMat);
      mouse.position.set(0.22, 0.009, 0.25);
      mon.add(mouse);

      deskGroup.add(mon);
    });

    // Two warm brushed-brass museum library reading lamps between monitors
    for (const lx of [-0.56, 0.56]) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, deskH + 0.028, -0.22);
      const lBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.022, 16)), brassMat);
      lBase.position.y = 0.011;
      lamp.add(lBase);
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.38, 10)), brassMat);
      stem.position.y = 0.2;
      lamp.add(stem);
      const shade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 0.11, 18)), brassMat);
      shade.position.set(0, 0.4, 0.04);
      lamp.add(shade);
      const glow = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.11, 16)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xfff5dc, side: THREE.DoubleSide })),
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.set(0, 0.348, 0.04);
      lamp.add(glow);
      deskGroup.add(lamp);
    }

    // Three sculpted walnut-and-cognac-leather museum library chairs tucked in front (+Z)
    for (const cx of monXs) {
      const chair = new THREE.Group();
      chair.position.set(cx, 0, 0.62);
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.055, 0.44)), leatherMat);
      seat.position.y = 0.46;
      chair.add(seat);
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.34, 0.05)), leatherMat);
      back.position.set(0, 0.69, 0.2);
      back.rotation.x = 0.1;
      chair.add(back);
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.18, 0.18]) {
          const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.014, 0.46, 8)), walnutDarkMat);
          leg.position.set(lx, 0.23, lz);
          chair.add(leg);
        }
      }
      deskGroup.add(chair);
    }

    // Refined tabletop brass placard: "TODAY'S STARS"
    const placardTex = makeSignTexture("Today's Stars", "Click any workstation to browse", garbage, "plaque");
    const placard = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.5, 0.28)),
      trackMat(new THREE.MeshBasicMaterial({ map: placardTex })),
    );
    // Mounted on the back wall right behind the computer workstation table!
    placeLocal(placard, COMP_U, 2.08, depth - 0.04, Math.PI);
    placard.raycast = () => {};

    deskGroup.traverse((o) => { o.raycast = () => {}; });
    // Rotate 180deg so screens & chairs face the library entrance (-v)!
    placeLocal(deskGroup, COMP_U, 0, COMP_V, Math.PI);

    // Interactive clickable hitbox covering all 3 monitors & workstation
    const hit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(deskW + 0.1, 1.45, deskD + 0.45)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.userData.exhibit = "stars";
    placeLocal(hit, COMP_U, 0.85, COMP_V, Math.PI);
    pickables.push(hit);

    addLocalObstacle(COMP_U, COMP_V - 0.12, deskW / 2 + 0.12, deskD / 2 + 0.45, 0, true);
  }

  // ---- 8. Walkable bounds check for player collision ----
  const walkable = (x: number, z: number): boolean => {
    const { u, v } = toLocal(x, z);
    if (v < -0.45 || v > depth - RADIUS) return false;
    if (u > width - RADIUS) return false;
    const minU = leftWallU(Math.max(0, v)) + RADIUS;
    if (u < minU) return false;
    return true;
  };

  return {
    walkable,
    spots: {
      entrance: toWorld((DOOR_U0 + DOOR_U1) / 2, 0),
      shelves: toWorld(SHELVES_U - 0.35, SHELVES_V),
      cabinets: toWorld(CAB_U + 0.45, CAB_V),
      computers: toWorld(COMP_U, COMP_V - 0.55),
    },
    toWorld,
    frame: { origin: R0, ux, uz, vx, vz, width, depth },
  };
}
