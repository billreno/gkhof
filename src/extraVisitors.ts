// Research Library and outdoor-grounds visitors (Billy: "there should also be visitors
// going in the library and outside as well" / "keep the same density of people/square
// foot as it was before").
//
// The new visitors reuse the indoor visitors' turned-wood figures, outfits and walk /
// pause / look animation. Their counts are sized so that the Research Library and the
// outdoor walkable grounds carry the same people-per-area density as the existing
// indoor museum visitors. They follow fixed routes built from the library's own local
// frame and the outdoor local frame, and every step is checked against the same
// walkability rules the player uses (library bounds + furniture keep-outs, the outdoor
// walkable region that excludes the live pitch, fountain basin and bench-planters).
import * as THREE from "three";
import { BOOKLET_ELBOW_X, BOOKLET_ELBOW_Y, BOOKLET_ELBOW_Z, BOOKLET_SHOULDER_X, Geo, buildFigure, mulberry, type Look, type Rig } from "./visitors";
import { clearField2Guests, registerField2Guest } from "./field2ShankBridge";
import { restyleOutdoorGuest } from "./guestClothesMock";

type Pt = { x: number; z: number };
type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;

export interface LibFrame {
  origin: Pt;
  ux: number;
  uz: number;
  vx: number;
  vz: number;
  width: number;
  depth: number;
}

export interface OutFrame {
  toWorld: (lx: number, lz: number) => Pt;
  toLocal: (wx: number, wz: number) => Pt;
}

export interface ExtraVisitorDeps {
  scene: THREE.Scene;
  trackGeo: TrackGeo;
  trackMat: TrackMat;
  garbage: { maps: Set<THREE.Texture> };
  contactShadow: () => THREE.CanvasTexture;
  library: {
    frame: LibFrame;
    walkable: (x: number, z: number) => boolean;
    bookcase: { centerWorld: THREE.Vector3 };
  };
  coveRings: { x: number; z: number }[];
  outFrame: OutFrame;
  outdoorWalkable: (x: number, z: number) => boolean;
  indoorWalkable: (x: number, z: number) => boolean;
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number; visitorKeepOut?: boolean }[];
  existingIndoorCount: number;
}

const SQFT_PER_M2 = 10.7639104;
const BODY_R = 0.34;
const LANE = 0.36; // right-hand lane offset from the route centre line
const MAX_TURN_RATE = 3.2; // rad/s, smooth natural turns

const SKIN = [0xf1c9a3, 0xe0ac82, 0xc68a5e, 0xa06a45, 0x7a4d33, 0x5a3826];
const HAIRC = [0x2b211c, 0x3b2a20, 0x5a3a26, 0x7a4a2c, 0xa86a3a, 0xc9a46a, 0x9a918a, 0xd8d2c8, 0x1f1a18];
const OUTFIT = [0xc0674a, 0xd4a03c, 0x8f9c7a, 0x6f7442, 0x3e3028, 0xefe4cf, 0x3f5273, 0x5d6872, 0xc98f8a, 0x7a3040, 0xb5654a, 0x4f6a62];
const BOTTOM = [0x3f5273, 0x3b342e, 0x6b5a45, 0x4a4f55, 0x7a6a52, 0x2f3a4a, 0x5a4a3a];
const SHOE = [0xf0e6d2, 0x3a2c22, 0x5a3d2a, 0x2a2420, 0xd8c7a8];
type Hair = Look["hair"];
type Top = Look["top"];
type Acc = Look["acc"];

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------------------------------------------------------------- density

export interface DensityReport {
  indoorAreaM2: number;
  indoorAreaSqFt: number;
  indoorCount: number;
  indoorPerM2: number;
  indoorPer1000SqFt: number;
  libraryAreaM2: number;
  libraryAreaSqFt: number;
  libraryTarget: number;
  libraryCount: number;
  libraryPer1000SqFt: number;
  outdoorAreaM2: number;
  outdoorAreaSqFt: number;
  outdoorTarget: number;
  outdoorCount: number;
  outdoorPer1000SqFt: number;
}

/**
 * Rasterises the walkable floor areas (1.0 m grid) with the same region tests the
 * player collision uses, and derives the library / outdoor visitor counts that match
 * the existing indoor density.
 * GKH-234: sampled on a 0.25 m grid (was 0.1 m, ~3.4M walkability tests, ~80 s of CPU under the
 * Node hall harness) - same areas within ~0.2% and the same visitor counts; formula unchanged.
 * GKH-237: sampled on a 1.0 m grid (~0.8 s under the Node hall harness vs ~12.8 s at 0.25 m);
 * indoor 648 m2 vs 652 m2, library count stays 3.
 */
export function measureDensity(d: ExtraVisitorDeps, step = 1.0): DensityReport {
  const f = d.library.frame;
  const libLocal = (x: number, z: number) => {
    const dx = x - f.origin.x;
    const dz = z - f.origin.z;
    return { u: dx * f.ux + dz * f.uz, v: dx * f.vx + dz * f.vz };
  };
  const inLibraryRoom = (x: number, z: number) => libLocal(x, z).v >= 0 && d.library.walkable(x, z);
  // Solid furniture / walls the player cannot stand in (bookcase, workstation desk, glass sidelights...).
  const inSolid = (x: number, z: number) => {
    for (const box of d.obstacles) {
      const dx = x - box.x;
      const dz = z - box.z;
      const cos = Math.cos(box.yaw);
      const sin = Math.sin(box.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < box.hx && Math.abs(lz) < box.hz) return true;
    }
    return false;
  };
  const cell = step * step;
  let indoor = 0;
  let library = 0;
  let outdoor = 0;
  for (let x = -90; x <= 90; x += step) {
    for (let z = -120; z <= 70; z += step) {
      if (d.indoorWalkable(x, z)) indoor += cell;
      if (inLibraryRoom(x, z) && !inSolid(x, z)) library += cell;
      if (d.outdoorWalkable(x, z) && !d.indoorWalkable(x, z) && !inLibraryRoom(x, z)) outdoor += cell;
    }
  }
  const perM2 = d.existingIndoorCount / indoor;
  const libTarget = library * perM2;
  const outTarget = outdoor * perM2;
  const libCount = Math.max(1, Math.round(libTarget));
  // GKH-237: free-roam expanded outdoorWalkable to ~31,800 m2, inflating the area-scaled outdoor
  // count from 38 to ~976 (a wall of visitors on the walkways). Cap it back to the pre-free-roam 38.
  const OUTDOOR_VISITOR_CAP = 38;
  const outCount = Math.min(OUTDOOR_VISITOR_CAP, Math.max(1, Math.round(outTarget)));
  const per1000 = (n: number, a: number) => (n / (a * SQFT_PER_M2)) * 1000;
  return {
    indoorAreaM2: indoor,
    indoorAreaSqFt: indoor * SQFT_PER_M2,
    indoorCount: d.existingIndoorCount,
    indoorPerM2: perM2,
    indoorPer1000SqFt: per1000(d.existingIndoorCount, indoor),
    libraryAreaM2: library,
    libraryAreaSqFt: library * SQFT_PER_M2,
    libraryTarget: libTarget,
    libraryCount: libCount,
    libraryPer1000SqFt: per1000(libCount, library),
    outdoorAreaM2: outdoor,
    outdoorAreaSqFt: outdoor * SQFT_PER_M2,
    outdoorTarget: outTarget,
    outdoorCount: outCount,
    outdoorPer1000SqFt: per1000(outCount, outdoor),
  };
}

// ---------------------------------------------------------------- routes

type Stop = { p: Pt; look?: Pt; dwell: number };

interface Agent {
  rig: Rig;
  zone: "library" | "outdoor";
  nodes: Stop[];
  cum: number[];
  total: number;
  s: number;
  dir: 1 | -1;
  state: "walk" | "pause";
  timer: number;
  pauseLen: number;
  speed: number;
  cruise: number;
  phase: number;
  yaw: number;
  walkAmt: number;
  x: number;
  z: number;
  y: number;
  idle: number;
  lookTarget: Pt | null;
  pauseAt: number | null; // arc-length of the stop currently being paused at
  visited: Set<number>;
  sepX: number;
  sepZ: number;
  lane: number; // signed lateral lane offset actually applied
  follow: number;
  isField2Loop: boolean;
  shank: {
    phase: "none" | "incoming" | "fall" | "down" | "getup" | "angry" | "walkoff";
    t: number;
    strikerX: number;
    strikerZ: number;
    walkoffDist: number;
  };
}

export interface ExtraVisitorInfo {
  x: number;
  y: number;
  z: number;
  zone: "library" | "outdoor";
  state: "walk" | "pause";
  inLibrary: boolean;
}

export function placeExtraVisitors(d: ExtraVisitorDeps) {
  clearField2Guests();
  const density = measureDensity(d);
  const geo = new Geo(d.trackGeo);
  const mats = new Map<number, THREE.Material>();
  const mat = (c: number) => {
    let m = mats.get(c);
    if (!m) {
      m = d.trackMat(new THREE.MeshLambertMaterial({ color: c }));
      mats.set(c, m);
    }
    return m;
  };
  const shadowTex = d.contactShadow();
  d.garbage.maps.add(shadowTex);
  const shadowMat = d.trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const group = new THREE.Group();
  group.name = "extra-visitors";
  group.frustumCulled = false;
  d.scene.add(group);

  // ---- frames ----
  const f = d.library.frame;
  const L = (u: number, v: number): Pt => ({ x: f.origin.x + f.ux * u + f.vx * v, z: f.origin.z + f.uz * u + f.vz * v });
  const Lloc = (x: number, z: number) => {
    const dx = x - f.origin.x;
    const dz = z - f.origin.z;
    return { u: dx * f.ux + dz * f.uz, v: dx * f.vx + dz * f.vz };
  };
  const O = (lx: number, lz: number): Pt => d.outFrame.toWorld(lx, lz);
  const shelfC = Lloc(d.library.bookcase.centerWorld.x, d.library.bookcase.centerWorld.z);

  // Furniture keep-outs that walking visitors respect (same boxes the indoor visitors avoid).
  const keepOuts = d.obstacles.filter((o) => o.visitorKeepOut);
  const insideKeepOut = (x: number, z: number, r: number) => {
    for (const box of keepOuts) {
      const dx = x - box.x;
      const dz = z - box.z;
      const cos = Math.cos(box.yaw);
      const sin = Math.sin(box.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < box.hx + r && Math.abs(lz) < box.hz + r) return true;
    }
    return false;
  };
  const inLibraryRoom = (x: number, z: number) => Lloc(x, z).v >= 0 && d.library.walkable(x, z);
  const libraryOk = (x: number, z: number) =>
    (d.library.walkable(x, z) || d.indoorWalkable(x, z)) && !insideKeepOut(x, z, BODY_R) && !(d.outdoorWalkable(x, z) && !d.indoorWalkable(x, z) && Lloc(x, z).v < -0.2);
  const outdoorOk = (x: number, z: number) => d.outdoorWalkable(x, z) && !d.indoorWalkable(x, z);

  // ---- library routes (library-local u, v; v < 0 is the cove) ----
  const doorC = 4.2;
  const libRoutes: { pts: [number, number, number?, number?, number?][]; }[] = [];
  void libRoutes;
  type LStop = [u: number, v: number, dwell?: number, lookU?: number, lookV?: number];
  const shelfV = shelfC.v;
  const libA: LStop[] = [
    [3.3, -3.4],
    [doorC, -1.1],
    [doorC, 1.3],
    [6.25, 1.9, 6, 8.4, 1.8], // wall-mounted Int'l Matches screen (left of the shelves)
    [6.35, shelfV - 0.9, 7, 8.1, shelfV - 0.9], // browsing the bookcase
    [6.35, shelfV + 1.0, 6, 8.1, shelfV + 1.0],
    [3.9, 8.35, 6, 2.6, 10.1], // back-wall chalkboards
    [1.0, 5.2, 6, -1.6, 5.0], // computer workstations / left wall
    [2.6, 2.0],
    [doorC, 0.9],
    [doorC, -1.3],
    [5.2, -3.6],
  ];
  const libB: LStop[] = [
    [4.6, -3.0],
    [4.5, -1.4],
    [3.9, 1.2],
    [1.3, 3.6, 5, -1.6, 3.4],
    [2.2, 7.6, 6, 1.4, 10.1],
    [5.6, 8.6, 5, 6.4, 10.1],
    [6.3, shelfV, 8, 8.1, shelfV],
    [6.1, 2.4, 5, 8.4, 1.8],
    [4.4, 1.0],
    [4.0, -1.6],
    [3.4, -3.2],
  ];
  const libC: LStop[] = [
    [4.6, -2.4],
    [4.6, 2.2],
    [5.9, 4.2, 6, 8.1, shelfV - 1.4],
    [3.4, 6.2, 5, 0.6, 8.6],
    [6.2, shelfV + 0.4, 6, 8.1, shelfV + 0.4],
    [5.2, 3.0],
    [3.8, -0.6],
    [3.6, -4.2],
  ];
  const libDefs = [libA, libB, libC];

  // ---- outdoor routes (outdoor-local lx, lz) ----
  type OStop = [x: number, z: number, dwell?: number, lookX?: number, lookZ?: number];
  const PC: [number, number] = [-15, 33]; // pitch centre
  const FC: [number, number] = [1.5, 12.5]; // fountain centre
  const outDefs: OStop[][] = [
    // 1. Fountain courtyard loop, pausing to look at the fountain and the bench-planters.
    [
      [1.5, 7.6, 6, FC[0], FC[1]],
      [6.2, 11.2, 5, FC[0], FC[1]],
      [4.6, 16.6],
      [1.5, 17.5, 6, FC[0], FC[1]],
      [-2.6, 15.8],
      [-3.5, 12.3, 5, FC[0], FC[1]],
      [-2.2, 8.8],
    ],
    // 2. Doors -> door walkway -> fountain plaza -> field connector -> near sideline.
    [
      [0.6, 4.9],
      [-0.4, 6.6],
      [-3.2, 9.0],
      [-3.0, 14.6, 5, FC[0], FC[1]],
      [1.5, 17.6],
      [5.6, 18.6],
      [8.9, 18.8], // stay on the paved east connector (Billy t879u: no cutting across the lawn)
      [8.9, 22.2],
      [6.6, 22.2, 7, -2, 26], // near sideline, watching the match
      [1.0, 22.1, 6, -4, 26],
    ],
    // 3. Near sideline stroll (between the near walkway and the touchline).
    [
      [6.6, 21.8, 6, -2, 26],
      [2.0, 22.1],
      [-4.0, 22.1, 7, -8, 28],
      [-10.0, 22.0, 6, -12, 28],
      [-16.0, 22.0, 7, -15, 29],
      [-22.6, 21.2, 5, -20, 28],
      [-27.5, 22.1],
      [-31.0, 21.8, 5, -26, 26],
    ],
    // 4. West end: near corner -> west endline -> far corner.
    [
      // Moved off the pitch turf onto the west endline strip just outside the goal line (Billy t879u).
      [-36.4, 22.0],
      [-36.4, 25.5, 6, -27, 28],
      [-36.4, 33.0, 7, -27, 33],
      [-36.4, 40.5, 6, -27, 38],
      [-36.4, 44.0],
    ],
    // 5. Far side: far walkway past the scoreboard toward the Katie Meyer memorial pocket.
    [
      [-31.5, 44.2],
      [-26.0, 44.4, 6, -24, 38],
      [-20.0, 44.3, 5, -19, 38],
      [-15.0, 44.3, 5, -15, 47.5], // scoreboard
      [-9.0, 44.4, 6, -10, 38],
      [-3.0, 44.3],
      [2.5, 44.3],
      [6.0, 44.4, 8, 10.8, 49.0], // looking toward the Katie Meyer memorial pocket
    ],
    // 6. East side by the fountain connector: east endline.
    [
      [6.6, 21.8],
      [6.9, 26.0, 6, 0, 28],
      [7.0, 33.0, 7, 0, 33],
      [6.9, 40.0, 6, 0, 38],
      [6.6, 44.4, 6, 10.8, 49.0],
    ],
    // 7. West side of the near walkway -> fountain courtyard (the old spine path is gone).
    [
      [-13.6, 16.4, 5, FC[0], FC[1]],
      [-9.0, 16.4],
      [-6.0, 15.6, 5, FC[0], FC[1]],
      [-3.3, 11.0],
      [-1.8, 7.9, 6, FC[0], FC[1]],
      [1.5, 7.5],
    ],
    // 8. Side-volley field loop: connector from the main field's east walkway, then all the way
    // around Field 2 on the stone loop.
    [
      [8.4, 24.0],
      [12.5, 24.0, 5, 30, 14],
      [16.6, 24.0],
      [16.6, 28.9],
      [30.0, 29.0, 6, 36, 14],
      [46.0, 29.0, 5, 40, 14],
      [60.0, 28.6],
      [60.0, 14.0, 6, 50, 14],
      [60.0, 2.1],
      [44.0, 2.05, 5, 40, 12],
      [30.0, 2.05],
      [16.6, 2.2],
      [16.6, 14.0, 5, 28, 14],
    ],
  ];

  const toStops = (defs: (LStop | OStop)[], map: (a: number, b: number) => Pt): Stop[] =>
    defs.map((s) => ({
      p: map(s[0], s[1]),
      dwell: s[2] ?? 0,
      look: s[3] !== undefined && s[4] !== undefined ? map(s[3], s[4]) : undefined,
    }));

  // ---- agents ----
  const rnd = mulberry(20261221);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const adultLook = (): Look => ({
    height: 1.62 + rnd() * 0.2,
    child: false,
    skin: pick(SKIN),
    hair: pick<Hair>(["short", "bob", "bun", "afro", "pony", "crop", "curls", "cap", "beanie"]),
    hairColor: pick(HAIRC),
    top: pick<Top>(["jacket", "sweater", "coat", "cardigan", "hoodie"]),
    topColor: pick(OUTFIT),
    inner: pick([0xefe4cf, 0xf6efe2, 0xd9c7a8, 0x3f5273]),
    bottom: rnd() < 0.22 ? "skirt" : "trousers",
    bottomColor: pick(BOTTOM),
    shoe: pick(SHOE),
    acc: pick<Acc>(["none", "tote", "booklet", "glasses", "scarf", "none", "backpack"]),
    accColor: pick(OUTFIT),
    build: 0.94 + rnd() * 0.14,
  });
  const childLook = (): Look => ({
    ...adultLook(),
    height: 1.1 + rnd() * 0.16,
    child: true,
    top: pick<Top>(["hoodie", "sweater"]),
    bottom: "trousers",
    acc: pick<Acc>(["backpack", "backpack", "none"]),
  });

  const agents: Agent[] = [];
  const buildAgent = (zone: "library" | "outdoor", stops: Stop[], startS: number, dir: 1 | -1, speed: number, child: boolean): Agent => {
    const rig = buildFigure(child ? childLook() : adultLook(), geo, mat, shadowMat);
    if (zone === "outdoor") restyleOutdoorGuest(rig, geo);
    // Never let frustum culling pop a visitor out of view (same guard as the Archive visitors).
    rig.root.traverse((o) => {
      o.frustumCulled = false;
    });
    group.add(rig.root);
    const cum = [0];
    for (let i = 1; i < stops.length; i++) cum.push(cum[i - 1] + Math.hypot(stops[i].p.x - stops[i - 1].p.x, stops[i].p.z - stops[i - 1].p.z));
    const a: Agent = {
      rig,
      zone,
      nodes: stops,
      cum,
      total: cum[cum.length - 1],
      s: startS,
      dir,
      state: "walk",
      timer: 0,
      pauseLen: 0,
      speed,
      cruise: speed,
      phase: rnd() * 6,
      yaw: 0,
      walkAmt: 1,
      x: 0,
      z: 0,
      y: 0,
      idle: rnd() * 6,
      lookTarget: null,
      pauseAt: null,
      visited: new Set(),
      sepX: 0,
      sepZ: 0,
      lane: 0,
      follow: 1,
      isField2Loop: false,
      shank: { phase: "none", t: 0, strikerX: 0, strikerZ: 0, walkoffDist: 0 },
    };
    agents.push(a);
    return a;
  };

  const libCount = density.libraryCount;
  for (let i = 0; i < libCount; i++) {
    const stops = toStops(libDefs[i % libDefs.length], L);
    const a = buildAgent("library", stops, 0, 1, 0.82 + rnd() * 0.26, i === libCount - 1 && libCount >= 3);
    a.s = (a.total * ((i * 0.37 + 0.15) % 1));
  }
  const outCount = density.outdoorCount;
  const outRoutes = outDefs.map((r) => toStops(r, O));
  // Distribute outdoor visitors across routes proportionally to route length.
  const lens = outRoutes.map((r) => {
    let t = 0;
    for (let i = 1; i < r.length; i++) t += Math.hypot(r[i].p.x - r[i - 1].p.x, r[i].p.z - r[i - 1].p.z);
    return t;
  });
  const lenSum = lens.reduce((a, b) => a + b, 0);
  const perRoute = lens.map((l) => Math.floor((outCount * l) / lenSum));
  let assigned = perRoute.reduce((a, b) => a + b, 0);
  for (let k = 0; assigned < outCount; k++, assigned++) perRoute[k % perRoute.length]++;
  let oi = 0;
  let f2GuestId = 0;
  outRoutes.forEach((stops, ri) => {
    const n = perRoute[ri];
    for (let k = 0; k < n; k++) {
      const child = oi % 7 === 3;
      const a = buildAgent("outdoor", stops, 0, k % 2 === 0 ? 1 : -1, (child ? 0.78 : 0.85) + rnd() * 0.3, child);
      a.s = Math.min(a.total, (a.total * (k + 0.5)) / n + (rnd() - 0.5) * 0.6);
      if (ri === 7) {
        a.isField2Loop = true;
        const gid = f2GuestId++;
        const tmpW = new THREE.Vector3();
        registerField2Guest({
          id: gid,
          isAvailable: () => {
            if (a.shank.phase !== "none") return false;
            const loc = d.outFrame.toLocal(a.x, a.z);
            return loc.x >= 14.5 && loc.x <= 62.0 && loc.z >= 0.5 && loc.z <= 31.0;
          },
          getHeadLocalPos: (out) => {
            a.rig.root.updateMatrixWorld(true);
            a.rig.head.getWorldPosition(tmpW);
            const loc = d.outFrame.toLocal(tmpW.x, tmpW.z);
            return out.set(loc.x, tmpW.y, loc.z);
          },
          getFootLocalPos: (out) => {
            const loc = d.outFrame.toLocal(a.x, a.z);
            return out.set(loc.x, a.y, loc.z);
          },
          onShankIncoming: (fromLocal) => {
            const w = d.outFrame.toWorld(fromLocal.x, fromLocal.z);
            a.shank.phase = "incoming";
            a.shank.t = 0;
            a.shank.strikerX = w.x;
            a.shank.strikerZ = w.z;
          },
          onHeadHit: (strikerLocal) => {
            const w = d.outFrame.toWorld(strikerLocal.x, strikerLocal.z);
            a.shank.phase = "fall";
            a.shank.t = 0;
            a.shank.strikerX = w.x;
            a.shank.strikerZ = w.z;
            a.shank.walkoffDist = 0;
            a.state = "pause";
            a.walkAmt = 0;
            // Face roughly toward the incoming ball so pitching backward falls away from the strike
            a.yaw = Math.atan2(w.x - a.x, w.z - a.z);
          },
        });
      }
      oi++;
    }
  });

  // ---- arc-length sampling ----
  const sample = (a: Agent, s: number): { p: Pt; seg: number } => {
    s = Math.max(0, Math.min(a.total, s));
    let i = 0;
    while (i < a.cum.length - 2 && a.cum[i + 1] < s) i++;
    const len = a.cum[i + 1] - a.cum[i] || 1e-6;
    const t = (s - a.cum[i]) / len;
    const n = a.nodes[i];
    const m = a.nodes[i + 1];
    return { p: { x: n.p.x + (m.p.x - n.p.x) * t, z: n.p.z + (m.p.z - n.p.z) * t }, seg: i };
  };
  const tangent = (a: Agent, s: number): Pt => {
    const e = 0.35;
    const p0 = sample(a, s - e).p;
    const p1 = sample(a, s + e).p;
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  };

  for (const a of agents) {
    const p = sample(a, a.s).p;
    a.x = p.x;
    a.z = p.z;
    const t = tangent(a, a.s);
    a.yaw = Math.atan2(t.x * a.dir, t.z * a.dir);
  }

  const okFor = (a: Agent, x: number, z: number) => (a.zone === "library" ? libraryOk(x, z) : outdoorOk(x, z));

  // Stats for audits.
  const stats = {
    blockedSteps: 0,
    maxStep: 0,
    libraryEntries: 0,
    libraryInsideFrames: 0,
    outdoorPauseFrames: 0,
  };
  const wasInside = agents.map((a) => inLibraryRoom(a.x, a.z));

  const update = (time: number, dt: number) => {
    dt = Math.min(dt, 0.1);
    // Following: ease off when another visitor is close ahead in the same direction,
    // so walkers queue rather than overlap.
    for (const a of agents) {
      let factor = 1;
      if (a.state === "walk") {
        const t = tangent(a, a.s);
        const fx = t.x * a.dir;
        const fz = t.z * a.dir;
        for (const b of agents) {
          if (b === a) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const ahead = dx * fx + dz * fz;
          const lat = Math.abs(-dx * fz + dz * fx);
          const dist = Math.hypot(dx, dz);
          if (ahead > 0.05 && lat < 0.62 && dist < 1.25) {
            factor = Math.min(factor, Math.max(0, (dist - 0.62) / 0.6));
          }
        }
      }
      a.follow = factor;
    }
    // 1. Advance along routes.
    for (const a of agents) {
      let moved = 0;
      const sh = a.shank;
      if (sh.phase !== "none") {
        sh.t += dt;
        if (sh.phase === "incoming" && sh.t > 4.0) {
          sh.phase = "none";
          sh.t = 0;
        } else if (sh.phase === "fall") {
          if (sh.t >= 0.65) { sh.phase = "down"; sh.t = 0; }
          continue;
        } else if (sh.phase === "down") {
          if (sh.t >= 1.40) { sh.phase = "getup"; sh.t = 0; }
          continue;
        } else if (sh.phase === "getup") {
          if (sh.t >= 1.20) { sh.phase = "angry"; sh.t = 0; }
          continue;
        } else if (sh.phase === "angry") {
          // Turn to glare at the striking goalkeeper
          const targetYaw = Math.atan2(sh.strikerX - a.x, sh.strikerZ - a.z);
          const dy = angDiff(targetYaw, a.yaw) * Math.min(1, dt * 6.0);
          a.yaw += dy;
          if (sh.t >= 2.40) {
            sh.phase = "walkoff";
            sh.t = 0;
            sh.walkoffDist = 0;
            a.state = "walk";
            a.pauseAt = null;
            a.lookTarget = null;
            // Choose the pathway direction that leads away from the striker
            const tg = tangent(a, a.s);
            const awayX = a.x - sh.strikerX;
            const awayZ = a.z - sh.strikerZ;
            a.dir = tg.x * awayX + tg.z * awayZ >= 0 ? 1 : -1;
          }
          continue;
        }
      }
      if (a.state === "pause") {
        a.walkAmt += (0 - a.walkAmt) * Math.min(1, dt * 4);
        a.timer += dt;
        if (a.timer > a.pauseLen) {
          a.state = "walk";
          a.lookTarget = null;
        }
      } else {
        a.walkAmt += (1 - a.walkAmt) * Math.min(1, dt * 3);
      }
      // Along-route speed eases with walkAmt; separation offset decays back to the route.
      const brisk = a.shank.phase === "walkoff" ? 1.55 : 1.0;
      const v = a.speed * brisk * a.walkAmt * a.follow;
      let step = v * dt;
      // Find next stop with dwell in travel direction (skip dwell pauses during angry walkoff).
      if (step > 0) {
        let nextStopS: number | null = null;
        let nextIdx = -1;
        if (a.dir === 1) {
          for (let i = 0; i < a.nodes.length; i++) {
            if (a.shank.phase !== "walkoff" && a.cum[i] > a.s + 1e-6 && a.nodes[i].dwell > 0 && a.pauseAt !== a.cum[i]) {
              nextStopS = a.cum[i];
              nextIdx = i;
              break;
            }
          }
        } else {
          for (let i = a.nodes.length - 1; i >= 0; i--) {
            if (a.shank.phase !== "walkoff" && a.cum[i] < a.s - 1e-6 && a.nodes[i].dwell > 0 && a.pauseAt !== a.cum[i]) {
              nextStopS = a.cum[i];
              nextIdx = i;
              break;
            }
          }
        }
        const endS = a.dir === 1 ? a.total : 0;
        const limit = nextStopS ?? endS;
        const distToLimit = Math.abs(limit - a.s);
        let turn = false;
        if (step >= distToLimit) {
          moved += distToLimit;
          a.s = limit;
          if (nextStopS !== null) {
            a.state = "pause";
            a.timer = 0;
            a.pauseLen = a.nodes[nextIdx].dwell * (0.8 + rnd() * 0.4);
            a.lookTarget = a.nodes[nextIdx].look ?? null;
            a.pauseAt = nextStopS;
            a.visited.add(nextIdx);
          } else {
            turn = true;
          }
        } else {
          a.s += a.dir * step;
          moved += step;
          if (a.pauseAt !== null && Math.abs(a.s - a.pauseAt) > 0.6) a.pauseAt = null;
        }
        if (turn) {
          a.dir = a.dir === 1 ? -1 : 1;
          a.pauseAt = null;
        }
      }
      // Desired position = route point + decaying separation offset.
      const decay = Math.exp(-dt * 1.2);
      a.sepX *= decay;
      a.sepZ *= decay;
      const rp = sample(a, a.s).p;
      // Two lanes: walkers keep to their right, so opposing streams pass instead of overlapping.
      const tg = tangent(a, a.s);
      const laneWant = a.dir * LANE;
      const rx = -tg.z;
      const rz = tg.x;
      let laneUse = laneWant;
      const laneOk = (ln: number) => okFor(a, rp.x + rx * ln, rp.z + rz * ln);
      if (!laneOk(laneUse)) {
        if (laneOk(a.lane)) laneUse = a.lane;
        else if (laneOk(0)) laneUse = 0;
        else if (laneOk(-laneWant)) laneUse = -laneWant;
        else laneUse = 0;
      }
      a.lane += (laneUse - a.lane) * Math.min(1, dt * 1.5);
      if (!laneOk(a.lane)) a.lane = laneOk(0) ? 0 : a.lane;
      let tx = rp.x + rx * a.lane + a.sepX;
      let tz = rp.z + rz * a.lane + a.sepZ;
      if (!okFor(a, tx, tz)) {
        a.sepX = 0;
        a.sepZ = 0;
        tx = rp.x + rx * a.lane;
        tz = rp.z + rz * a.lane;
        if (!okFor(a, tx, tz)) {
          tx = rp.x;
          tz = rp.z;
        }
      }
      // Never jump: limit lateral correction speed.
      const ddx = tx - a.x;
      const ddz = tz - a.z;
      const dd = Math.hypot(ddx, ddz);
      const maxMove = moved + dt * 0.9 + 1e-6;
      if (dd > maxMove) {
        tx = a.x + (ddx / dd) * maxMove;
        tz = a.z + (ddz / dd) * maxMove;
      }
      if (okFor(a, tx, tz)) {
        const st = Math.hypot(tx - a.x, tz - a.z);
        stats.maxStep = Math.max(stats.maxStep, st);
        a.x = tx;
        a.z = tz;
      } else {
        stats.blockedSteps++;
      }
      // Heading.
      let targetYaw: number;
      if (a.state === "pause" && a.lookTarget) {
        targetYaw = Math.atan2(a.lookTarget.x - a.x, a.lookTarget.z - a.z);
      } else {
        const t = tangent(a, a.s);
        targetYaw = Math.atan2(t.x * a.dir, t.z * a.dir);
      }
      {
        const dy = angDiff(targetYaw, a.yaw) * Math.min(1, dt * 3.0);
        const lim = MAX_TURN_RATE * dt;
        a.yaw += Math.max(-lim, Math.min(lim, dy));
      }
      const stride = a.rig.legLen * 1.35;
      a.phase += (moved / stride) * Math.PI * 2;
      if (a.shank.phase === "walkoff") {
        a.shank.walkoffDist += moved;
        if (a.shank.walkoffDist >= 14.0 || a.shank.t >= 9.5) {
          a.shank.phase = "none";
          a.shank.t = 0;
        }
      }
    }

    // 2. Gentle separation (validated against walkability).
    for (let i = 0; i < agents.length; i++) {
      for (let j = i + 1; j < agents.length; j++) {
        const a = agents[i];
        const b = agents[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minD = 0.72;
        if (dist >= minD || dist < 1e-6) continue;
        const push = Math.min(0.05, (minD - dist) * 0.4);
        const nx = dx / dist;
        const nz = dz / dist;
        const ax = a.x - nx * push;
        const az = a.z - nz * push;
        const bx = b.x + nx * push;
        const bz = b.z + nz * push;
        if (okFor(a, ax, az)) {
          a.sepX += ax - a.x;
          a.sepZ += az - a.z;
          a.x = ax;
          a.z = az;
        }
        if (okFor(b, bx, bz)) {
          b.sepX += bx - b.x;
          b.sepZ += bz - b.z;
          b.x = bx;
          b.z = bz;
        }
      }
    }

    // 3. Pose (same walk / idle animation as the indoor visitors).
    const sm = (v: number) => {
      const t = Math.max(0, Math.min(1, v));
      return t * t * (3 - 2 * t);
    };
    agents.forEach((a, idx) => {
      const r = a.rig;
      r.root.position.set(a.x, a.y, a.z);
      r.root.rotation.y = a.yaw;
      r.body.rotation.x = 0;
      r.shoulders[0].rotation.z = 0;
      r.shoulders[1].rotation.z = 0;
      const sh = a.shank;
      if (sh.phase === "fall" || sh.phase === "down" || sh.phase === "getup" || sh.phase === "angry") {
        r.torso.rotation.y = 0;
        r.body.rotation.z = 0;
        if (sh.phase === "fall") {
          const p = sm(sh.t / 0.65);
          r.body.rotation.x = -p * (Math.PI * 0.5 - 0.08);
          r.body.position.y = p * 0.16;
          r.hips[0].rotation.x = -0.25 * p;
          r.hips[1].rotation.x = 0.15 * p;
          r.knees[0].rotation.x = 0.35 * p;
          r.knees[1].rotation.x = 0.18 * p;
          r.shoulders[0].rotation.x = -1.6 * p;
          r.shoulders[1].rotation.x = -1.3 * p;
          r.shoulders[0].rotation.z = -0.55 * p;
          r.shoulders[1].rotation.z = 0.55 * p;
          r.elbows[0].rotation.x = -0.4 * p;
          r.elbows[1].rotation.x = -0.3 * p;
          r.head.rotation.set(0.35 * p, 0.2 * p, 0);
        } else if (sh.phase === "down") {
          const wince = Math.sin(sh.t * 4.5) * 0.08;
          r.body.rotation.x = -(Math.PI * 0.5 - 0.08);
          r.body.position.y = 0.16;
          r.hips[0].rotation.x = -0.22;
          r.hips[1].rotation.x = 0.12;
          r.knees[0].rotation.x = 0.42;
          r.knees[1].rotation.x = 0.22;
          // One hand clutching head, other on ground
          r.shoulders[0].rotation.x = -2.35;
          r.shoulders[0].rotation.z = 0.25;
          r.elbows[0].rotation.x = -1.1;
          r.shoulders[1].rotation.x = -0.8;
          r.shoulders[1].rotation.z = 0.65;
          r.elbows[1].rotation.x = -0.2;
          r.head.rotation.set(0.25, wince, 0);
        } else if (sh.phase === "getup") {
          const p = sm(sh.t / 1.2);
          const inv = 1 - p;
          r.body.rotation.x = -inv * (Math.PI * 0.5 - 0.08) + Math.sin(p * Math.PI) * 0.22;
          r.body.position.y = inv * 0.16;
          const kneeBend = Math.sin(p * Math.PI) * 0.65;
          r.hips[0].rotation.x = -kneeBend * 0.6;
          r.hips[1].rotation.x = -kneeBend * 0.5;
          r.knees[0].rotation.x = kneeBend;
          r.knees[1].rotation.x = kneeBend * 0.85;
          r.shoulders[0].rotation.x = -0.8 * Math.sin(p * Math.PI);
          r.shoulders[1].rotation.x = -0.8 * Math.sin(p * Math.PI);
          r.elbows[0].rotation.x = -0.3 * Math.sin(p * Math.PI);
          r.elbows[1].rotation.x = -0.3 * Math.sin(p * Math.PI);
          r.head.rotation.set(0, 0, 0);
        } else {
          // Angry phase: throw arms up, then point/wave sharply at the striker while shaking head + angry stomp
          const u = sh.t / 2.4;
          const stomp = u < 0.35 ? Math.abs(Math.sin(sh.t * 10)) * 0.045 : 0;
          r.body.position.y = stomp;
          r.body.rotation.x = 0.10;
          r.hips[0].rotation.x = 0;
          r.hips[1].rotation.x = 0;
          r.knees[0].rotation.x = 0.06;
          r.knees[1].rotation.x = 0.06;
          if (u < 0.42) {
            // Both arms thrown up wide in exasperation
            const wave = Math.sin(sh.t * 16) * 0.18;
            r.shoulders[0].rotation.x = -2.35 + wave;
            r.shoulders[1].rotation.x = -2.35 - wave;
            r.shoulders[0].rotation.z = -0.55;
            r.shoulders[1].rotation.z = 0.55;
            r.elbows[0].rotation.x = -0.25;
            r.elbows[1].rotation.x = -0.25;
          } else {
            // Left hand on hip, right arm pointing/shaking toward the goalkeeper
            const jab = Math.sin(sh.t * 18) * 0.25;
            r.shoulders[0].rotation.x = -0.45;
            r.shoulders[0].rotation.z = -0.55;
            r.elbows[0].rotation.x = -1.25;
            r.shoulders[1].rotation.x = -1.55 + jab;
            r.shoulders[1].rotation.z = 0.12;
            r.elbows[1].rotation.x = -0.15;
          }
          r.head.rotation.set(-0.06, Math.sin(sh.t * 15) * 0.42, 0);
        }
        return;
      }
      const w = Math.max(0, Math.min(1, a.walkAmt));
      const ph = a.phase;
      const swing = 0.4 * w;
      const s0 = Math.sin(ph);
      const s1 = Math.sin(ph + Math.PI);
      r.hips[0].rotation.x = -s0 * swing;
      r.hips[1].rotation.x = -s1 * swing;
      const k0 = Math.max(0, Math.sin(ph - 2.2)) * 0.95 * w + 0.06 * w;
      const k1 = Math.max(0, Math.sin(ph + Math.PI - 2.2)) * 0.95 * w + 0.06 * w;
      r.knees[0].rotation.x = k0 * 0.18;
      r.knees[1].rotation.x = k1 * 0.18;
      r.shoulders[0].rotation.x = -s1 * 0.32 * w;
      r.shoulders[1].rotation.x = -s0 * 0.32 * w;
      r.elbows[0].rotation.x = 0;
      r.elbows[1].rotation.x = 0;
      if (r.look.acc === "booklet") {
        r.shoulders[0].rotation.x = BOOKLET_SHOULDER_X;
        r.elbows[0].rotation.x = BOOKLET_ELBOW_X;
        r.elbows[0].rotation.y = BOOKLET_ELBOW_Y;
        r.elbows[0].rotation.z = BOOKLET_ELBOW_Z;
      }
      const bob = (1 - Math.cos(ph * 2)) * 0.012 * w * (r.look.height / 1.75);
      const breathe = Math.sin(time * 1.6 + a.idle) * 0.004 * (1 - w);
      r.body.position.y = bob + breathe;
      r.torso.rotation.y = s0 * 0.08 * w;
      const idleShift = Math.sin(time * 0.8 + a.idle) * 0.025 * (1 - w);
      r.body.rotation.z = idleShift;
      const headLook = Math.sin(time * 0.45 + a.idle) * 0.22 * (1 - w);
      r.head.rotation.y = headLook + s0 * 0.03 * w;
      r.head.rotation.x = (a.state === "pause" ? -0.06 : 0) + Math.sin(time * 0.6 + a.idle) * 0.03 * (1 - w);
      if (sh.phase === "walkoff") {
        r.body.rotation.x = 0.09;
        r.shoulders[0].rotation.x *= 1.35;
        r.shoulders[1].rotation.x *= 1.35;
        r.head.rotation.y = Math.sin(time * 8 + a.idle) * 0.18;
      }
      const inside = inLibraryRoom(a.x, a.z);
      if (a.zone === "library") {
        if (inside) stats.libraryInsideFrames++;
        if (inside && !wasInside[idx]) stats.libraryEntries++;
      }
      wasInside[idx] = inside;
      if (a.zone === "outdoor" && a.state === "pause") stats.outdoorPauseFrames++;
    });
  };

  return {
    update,
    density,
    count: agents.length,
    stats,
    info: (): ExtraVisitorInfo[] =>
      agents.map((a) => ({ x: a.x, y: a.rig.root.position.y, z: a.z, zone: a.zone, state: a.state, inLibrary: inLibraryRoom(a.x, a.z) })),
    routes: () => agents.map((a) => ({ zone: a.zone, pts: a.nodes.map((n) => ({ ...n.p, dwell: n.dwell })) })),
    checks: { libraryOk, outdoorOk, inLibraryRoom },
  };
}
