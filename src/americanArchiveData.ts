/**
 * Phase 2 American Goalkeeping Archive layout data.
 * Original winding plan: /workspace/gkhof/archive-winding-plan-v2.svg. Redesigned (Billy t840u/t841u): wing expanded away from the main door,
 * counter-clockwise loop with a Women's Hall-style floor runner, 2.70 m monoliths, frameless side-room openings.
 * Pure data module (no DOM/Three.js imports) so Node geometry & BFS audits
 * verify the exact same coordinates rendered in 3D.
 */

export interface ArchiveMonolithSpec {
  id: string;
  index: number;
  series: "red" | "green";
  role: "intro" | "opening" | "pairing";
  pairingNumber: number | null;
  companionId: string | null;
  svgX: number;
  svgY: number;
  svgRotDeg: number;
  u: number;
  v: number;
  widthM: number;
  depthM: number;
  heightM: number;
  du: number;
  dv: number;
  nu: number;
  nv: number;
  dualSided?: boolean;
  badge: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
}

export interface ArchiveSideRoomSpec {
  id: string;
  label: string;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  doorCenterV: number;
  doorWidth: number;
}

export interface ArchiveWallRect {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

export interface ArchiveBezierSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x: number;
  y: number;
}

/** Expanded Archive footprint (outer faces), archive-local (u, v). GKH-290: left outer wall moved
 *  +4.88 m (u 49.00 -> 53.88) so the four side rooms double in depth, 4.88 m -> 9.76 m. */
export const ARCHIVE_OUTER_POLY: readonly (readonly [number, number])[] = [[9.4,-2],[53.88,-2],[53.88,-44],[33,-44],[9.4,-22]];
export const ARCHIVE_WALL_T = 0.25;
/** Interior floor polygon: outer footprint offset inward by the wall thickness. */
export const ARCHIVE_INNER_POLY: readonly (readonly [number, number])[] = (() => {
  const P = ARCHIVE_OUTER_POLY; const n = P.length; const T = ARCHIVE_WALL_T;
  // Ensure CCW orientation in (u, v) for inward offsets.
  let area = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const poly = area < 0 ? [...P].reverse() : [...P];
  const lines = poly.map((a, i) => { const b = poly[(i + 1) % n]; const dx = b[0] - a[0], dv = b[1] - a[1]; const l = Math.hypot(dx, dv); const nx = -dv / l, nv = dx / l; return { px: a[0] + nx * T, pv: a[1] + nv * T, dx, dv }; });
  const res: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const l1 = lines[(i + n - 1) % n], l2 = lines[i];
    const det = l1.dx * l2.dv - l1.dv * l2.dx;
    const t = ((l2.px - l1.px) * l2.dv - (l2.pv - l1.pv) * l2.dx) / det;
    res.push([+(l1.px + l1.dx * t).toFixed(4), +(l1.pv + l1.dv * t).toFixed(4)]);
  }
  return res;
})();

/** Counter-clockwise walking loop centre-line control points (closed Catmull-Rom), starting at the lobby portal. */
export const ARCHIVE_LOOP_CONTROLS: readonly (readonly [number, number])[] = [[11.15,-3.5],[12.4,-6.2],[13,-11.5],[13.3,-17.5],[14.6,-22.2],[19.2,-26.5],[24.5,-31.4],[29.8,-36.3],[34.2,-39.5],[38.5,-39.6],[40.1,-36.5],[40.3,-30.5],[40.3,-24],[40.3,-17.5],[40.2,-11],[39.4,-6.8],[35.5,-5.8],[29.5,-5.7],[23.5,-5.6],[17.5,-5.5]];
export const ARCHIVE_RUNNER_HALF_W = 0.95;

/** Approved v3 Archive floor-runner centre-line (GKH-296): open centripetal Catmull-Rom control points,
 *  from the lobby-portal spur join (u 11.15, v -3.5) through the serpentine that threads between #5 and #6,
 *  ending at the exit tail toward #31 (17.97, -6.30). The exit fade itself is a separate change. */
export const ARCHIVE_RUNNER_CONTROLS: readonly (readonly [number, number])[] = [[11.15,-3.5],[12.4,-6.2],[12.879150855,-9.9489819575],[13.055984257728511,-11.287350347622635],[16.616314684682767,-14.052061897368079],[16.64826049424191,-14.870132727028428],[17.12162444351477,-18.24076097691252],[13.701520584229053,-20.853560425823236],[16.567943637693315,-24.363590116003028],[17.291988081148233,-24.394236485998153],[20.677092858236335,-22.840878439471865],[23.32082451583112,-24.965538386062224],[23.77118565790021,-25.466888675306087],[23.900960457371113,-31.22681177449656],[25.541935625,-32.37271187499999],[26.42114552220161,-33.39715804570041],[32.21976763003318,-36.38919256211607],[33.462639943732555,-36.91622995342675],[34.70551225743193,-37.44326734473743],[37.35788029696745,-31.90572159512923],[37.072968209260864,-30.250221786931007],[36.9450430098624,-28.67620049753976],[40.44074636796102,-24.996040749698068],[40.3043380175,-23.652950000000004],[40.16792966703898,-22.30985925030194],[37.44358584402703,-16.149322067389225],[37.302243915000005,-14.806741545],[37.160901985972984,-13.464161022610776],[39.05592261989268,-7.385853342372082],[38.483404055126904,-6.1632649026269055],[37.91088549036113,-4.940676462881729],[31.48930322362511,-8.413106345073148],[30.141611269746193,-8.492013869746192],[28.793919315867274,-8.570921394419235],[23.367755235269044,-5.568148727089715],[22.02242471,-5.68033508],[17.973507,-6.301713]];

/** GKH-295 exit-tail fade. Arc length s (m) is measured along the v3 runner centre-line from the
 *  lobby-portal spur join. Measured on the rendered sampling (28 per segment, total 110.908 m):
 *  #29 footprint spans s 104.34-106.89, #30 footprint spans s 106.66-108.56, and the tail tip
 *  (s 110.908) is the runner point nearest the welcome monolith #31 (1.38 m from its footprint).
 *  The runner stays solid until just past #30's downstream end, then fades to 0 at the tip. */
export const ARCHIVE_RUNNER_EXIT_FADE_START = 108.6;

/** Opacity multiplier of the exit tail at centre-line arc length s: 1 up to the fade start, then a
 *  smootherstep (6t^5 - 15t^4 + 10t^3) fall to 0 at the tail tip (zero slope at both ends). */
export function archiveRunnerExitFade(s: number, total: number): number {
  if (s <= ARCHIVE_RUNNER_EXIT_FADE_START) return 1;
  if (s >= total) return 0;
  const t = (s - ARCHIVE_RUNNER_EXIT_FADE_START) / (total - ARCHIVE_RUNNER_EXIT_FADE_START);
  return 1 - t * t * t * (t * (t * 6 - 15) + 10);
}

/** Sample the open v3 runner centre-line (centripetal Catmull-Rom, alpha 0.5, reflected end tangents). */
export function archiveRunnerPoints(perSeg = 24): { u: number; v: number }[] {
  const P = ARCHIVE_RUNNER_CONTROLS;
  const ext: (readonly [number, number])[] = [
    [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]],
    ...P,
    [2 * P[P.length - 1][0] - P[P.length - 2][0], 2 * P[P.length - 1][1] - P[P.length - 2][1]],
  ];
  const out: { u: number; v: number }[] = [];
  const tj = (ti: number, a: readonly [number, number], b: readonly [number, number]) =>
    ti + Math.sqrt(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), 1e-6));
  const lp = (a: readonly [number, number], b: readonly [number, number], ta: number, tb: number, t: number): [number, number] => {
    if (tb === ta) return [a[0], a[1]];
    const w = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
  };
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = ext[i], p1 = ext[i + 1], p2 = ext[i + 2], p3 = ext[i + 3];
    const t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
    for (let sN = 0; sN < perSeg; sN++) {
      const t = t1 + ((t2 - t1) * sN) / perSeg;
      const a1 = lp(p0, p1, t0, t1, t), a2 = lp(p1, p2, t1, t2, t), a3 = lp(p2, p3, t2, t3, t);
      const b1 = lp(a1, a2, t0, t2, t), b2 = lp(a2, a3, t1, t3, t);
      const c = lp(b1, b2, t1, t2, t);
      out.push({ u: c[0], v: c[1] });
    }
  }
  out.push({ u: P[P.length - 1][0], v: P[P.length - 1][1] });
  return out;
}

export function archiveLoopPoints(perSeg = 24): { u: number; v: number }[] {
  const P = ARCHIVE_LOOP_CONTROLS; const n = P.length; const out: { u: number; v: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let s = 0; s < perSeg; s++) {
      const t = s / perSeg, t2 = t * t, t3 = t2 * t;
      const f = (k: number) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push({ u: f(0), v: f(1) });
    }
  }
  return out;
}

export function archivePointInPoly(u: number, v: number, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ui, vi] = poly[i], [uj, vj] = poly[j];
    if ((vi > v) !== (vj > v) && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui) inside = !inside;
  }
  return inside;
}

export const ARCHIVE_SIDE_ROOMS: readonly ArchiveSideRoomSpec[] = [
  {
    "id": "room-1",
    "label": "ARCHIVE ROOM 1",
    "uMin": 43.87,
    "uMax": 53.63,
    "vMin": -12.46,
    "vMax": -2.25,
    "doorCenterV": -7.36,
    "doorWidth": 2.6
  },
  {
    "id": "room-2",
    "label": "ARCHIVE ROOM 2",
    "uMin": 43.87,
    "uMax": 53.63,
    "vMin": -22.89,
    "vMax": -12.68,
    "doorCenterV": -17.79,
    "doorWidth": 2.6
  },
  {
    "id": "room-3",
    "label": "ARCHIVE ROOM 3",
    "uMin": 43.87,
    "uMax": 53.63,
    "vMin": -33.32,
    "vMax": -23.11,
    "doorCenterV": -28.21,
    "doorWidth": 2.6
  },
  {
    "id": "room-4",
    "label": "ARCHIVE ROOM 4",
    "uMin": 43.87,
    "uMax": 53.63,
    "vMin": -43.75,
    "vMax": -33.54,
    "doorCenterV": -38.64,
    "doorWidth": 2.6
  }
];
export const ARCHIVE_DIVIDER_WALL_SEGMENTS: readonly ArchiveWallRect[] = [
  {
    "u0": 43.65,
    "u1": 43.87,
    "v0": -43.75,
    "v1": -39.94
  },
  {
    "u0": 43.65,
    "u1": 43.87,
    "v0": -37.34,
    "v1": -29.51
  },
  {
    "u0": 43.65,
    "u1": 43.87,
    "v0": -26.91,
    "v1": -19.09
  },
  {
    "u0": 43.65,
    "u1": 43.87,
    "v0": -16.49,
    "v1": -8.66
  },
  {
    "u0": 43.65,
    "u1": 43.87,
    "v0": -6.06,
    "v1": -2.25
  }
];
export const ARCHIVE_PARTITION_WALLS: readonly ArchiveWallRect[] = [
  {
    "u0": 43.87,
    "u1": 53.63,
    "v0": -12.68,
    "v1": -12.46
  },
  {
    "u0": 43.87,
    "u1": 53.63,
    "v0": -23.11,
    "v1": -22.89
  },
  {
    "u0": 43.87,
    "u1": 53.63,
    "v0": -33.54,
    "v1": -33.32
  }
];
export const ARCHIVE_MONOLITHS: readonly ArchiveMonolithSpec[] = [
  {
    "id": "mono-00",
    "index": 0,
    "series": "red",
    "role": "opening",
    "pairingNumber": null,
    "companionId": "mono-01",
    "svgX": 392,
    "svgY": 1206,
    "svgRotDeg": 90,
    "u": 14.4466,
    "v": -8.9522,
    "widthM": 1.567,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.09142,
    "dv": -0.99581,
    "nu": -0.99581,
    "nv": -0.09142,
    "badge": "OPENING STATEMENT · ERA A",
    "title": "The Ethos of Goalkeeping",
    "subtitle": "Unchanged From Day One",
    "paragraphs": [
      "The ethos of goalkeeping has not changed from day one. Across every generation of American soccer, the gloves, fields, laws, and tactics have evolved—yet the core demands of the position remain the same.",
      "Composure under pressure, reading danger before it arrives, organizing the line in front of you, and standing accountable in the defining moments of a match connect the earliest keepers to today's."
    ]
  },
  {
    "id": "mono-01",
    "index": 1,
    "series": "green",
    "role": "opening",
    "pairingNumber": null,
    "companionId": "mono-00",
    "svgX": 416,
    "svgY": 1118,
    "svgRotDeg": -38,
    "u": 11.3154,
    "v": -11.1256,
    "widthM": 1.926,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.07822,
    "dv": -0.99694,
    "nu": 0.99694,
    "nv": 0.07822,
    "badge": "OPENING STATEMENT · ERA B",
    "title": "Two Eras, One Position",
    "subtitle": "Comparing Keepers Across Decades",
    "paragraphs": [
      "As you continue along the serpentine path, each crimson and forest-green pair places two eras of American goalkeeping in direct conversation.",
      "Walk at your own pace—read the facing monoliths together at each bend to trace the shared craft, habits, and mindset passed from one generation of goalkeepers to the next."
    ]
  },
  {
    "id": "mono-02",
    "index": 2,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 1,
    "companionId": "mono-03",
    "svgX": 398,
    "svgY": 922,
    "svgRotDeg": 90,
    "u": 18.3015,
    "v": -14.8443,
    "widthM": 1.567,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.05256,
    "dv": -0.99862,
    "nu": -0.99862,
    "nv": -0.05256,
    "badge": "PAIRING 01 · ERA A",
    "title": "Era A — Pairing 01",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 01 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-03",
    "index": 3,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 1,
    "companionId": "mono-02",
    "svgX": 422,
    "svgY": 842,
    "svgRotDeg": -34,
    "u": 15.2126,
    "v": -17.0513,
    "widthM": 1.972,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.13997,
    "dv": -0.99016,
    "nu": 0.99016,
    "nv": 0.13997,
    "badge": "PAIRING 01 · ERA B",
    "title": "Era B — Pairing 01",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 01 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-04",
    "index": 4,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 2,
    "companionId": "mono-05",
    "svgX": 402,
    "svgY": 622,
    "svgRotDeg": 90,
    "u": 16.1227,
    "v": -21.4982,
    "widthM": 1.567,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.28171237692046275,
    "dv": -0.959495996442832,
    "nu": -0.959495996442832,
    "nv": -0.28171237692046275,
    "badge": "PAIRING 02 · ERA A",
    "title": "Era A — Pairing 02",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 02 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-05",
    "index": 5,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 2,
    "companionId": "mono-04",
    "svgX": 428,
    "svgY": 540,
    "svgRotDeg": -34,
    "u": 14.9913,
    "v": -25.0803,
    "widthM": 1.972,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.74238,
    "dv": -0.66998,
    "nu": 0.66998,
    "nv": 0.74238,
    "badge": "PAIRING 02 · ERA B",
    "title": "Era B — Pairing 02",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 02 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-06",
    "index": 6,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 3,
    "companionId": "mono-07",
    "svgX": 390,
    "svgY": 290,
    "svgRotDeg": 90,
    "u": 23.78152712474619,
    "v": -23.04747287525381,
    "widthM": 1.615,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.73339,
    "dv": -0.67981,
    "nu": -0.67981,
    "nv": -0.73339,
    "badge": "PAIRING 03 · ERA A",
    "title": "Era A — Pairing 03",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 03 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-07",
    "index": 7,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 3,
    "companionId": "mono-06",
    "svgX": 426,
    "svgY": 198,
    "svgRotDeg": -38,
    "u": 21.520313562373097,
    "v": -25.345659312880713,
    "widthM": 2.055,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.73446,
    "dv": -0.67865,
    "nu": 0.67865,
    "nv": 0.73446,
    "badge": "PAIRING 03 · ERA B",
    "title": "Era B — Pairing 03",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 03 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-08",
    "index": 8,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 4,
    "companionId": "mono-09",
    "svgX": 596,
    "svgY": 146,
    "svgRotDeg": 0,
    "u": 25.9801,
    "v": -30.5231,
    "widthM": 2.25,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.73057,
    "dv": -0.68284,
    "nu": -0.68284,
    "nv": -0.73057,
    "badge": "PAIRING 04 · ERA A",
    "title": "Era A — Pairing 04",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 04 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-09",
    "index": 9,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 4,
    "companionId": "mono-08",
    "svgX": 706,
    "svgY": 146,
    "svgRotDeg": 0,
    "u": 25.0971,
    "v": -34.2294,
    "widthM": 2.25,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.72464,
    "dv": -0.68913,
    "nu": 0.68913,
    "nv": 0.72464,
    "badge": "PAIRING 04 · ERA B",
    "title": "Era B — Pairing 04",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 04 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-10",
    "index": 10,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 5,
    "companionId": "mono-11",
    "svgX": 904,
    "svgY": 248,
    "svgRotDeg": 90,
    "u": 33.44225342499464,
    "v": -35.07897983039691,
    "widthM": 1.473,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.9060747439316691,
    "dv": -0.42311799608284245,
    "nu": -0.42311799608284245,
    "nv": -0.9060747439316691,
    "badge": "PAIRING 05 · ERA A",
    "title": "Era A — Pairing 05",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 05 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-11",
    "index": 11,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 5,
    "companionId": "mono-10",
    "svgX": 882,
    "svgY": 304,
    "svgRotDeg": -22,
    "u": 33.76144657500536,
    "v": -38.88402016960309,
    "widthM": 2.088,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.905885212107831,
    "dv": -0.42353112764512346,
    "nu": 0.42353112764512346,
    "nv": 0.905885212107831,
    "badge": "PAIRING 05 · ERA B",
    "title": "Era B — Pairing 05",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 05 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-16",
    "index": 16,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 8,
    "companionId": "mono-17",
    "svgX": 898,
    "svgY": 1044,
    "svgRotDeg": 90,
    "u": 35.662,
    "v": -31.3663,
    "widthM": 1.519,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.00591,
    "dv": 0.99998,
    "nu": 0.99998,
    "nv": -0.00591,
    "badge": "PAIRING 08 · ERA A",
    "title": "Era A — Pairing 08",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 08 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-17",
    "index": 17,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 8,
    "companionId": "mono-16",
    "svgX": 876,
    "svgY": 1094,
    "svgRotDeg": -24,
    "u": 38.9632,
    "v": -29.4704,
    "widthM": 2.071,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.00342,
    "dv": 0.99999,
    "nu": -0.99999,
    "nv": -0.00342,
    "badge": "PAIRING 08 · ERA B",
    "title": "Era B — Pairing 08",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 08 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-18",
    "index": 18,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 9,
    "companionId": "mono-19",
    "svgX": 548,
    "svgY": 1056,
    "svgRotDeg": 90,
    "u": 38.652,
    "v": -24.5331,
    "widthM": 1.425,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.0023,
    "dv": 1,
    "nu": 1,
    "nv": -0.0023,
    "badge": "PAIRING 09 · ERA A",
    "title": "Era A — Pairing 09",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 09 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-19",
    "index": 19,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 9,
    "companionId": "mono-18",
    "svgX": 514,
    "svgY": 996,
    "svgRotDeg": 36,
    "u": 41.9565,
    "v": -22.6398,
    "widthM": 1.691,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.00173,
    "dv": 1,
    "nu": -1,
    "nv": 0.00173,
    "badge": "PAIRING 09 · ERA B",
    "title": "Era B — Pairing 09",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 09 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-20",
    "index": 20,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 10,
    "companionId": "mono-21",
    "svgX": 572,
    "svgY": 766,
    "svgRotDeg": 90,
    "u": 35.6488,
    "v": -15.6931,
    "widthM": 1.425,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.0028,
    "dv": 1,
    "nu": 1,
    "nv": -0.0028,
    "badge": "PAIRING 10 · ERA A",
    "title": "Era A — Pairing 10",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 10 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-21",
    "index": 21,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 10,
    "companionId": "mono-20",
    "svgX": 538,
    "svgY": 704,
    "svgRotDeg": 36,
    "u": 38.9484,
    "v": -13.7874,
    "widthM": 1.691,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.00626,
    "dv": 0.99998,
    "nu": -0.99998,
    "nv": -0.00626,
    "badge": "PAIRING 10 · ERA B",
    "title": "Era B — Pairing 10",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 10 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-22",
    "index": 22,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 11,
    "companionId": "mono-23",
    "svgX": 574,
    "svgY": 464,
    "svgRotDeg": 90,
    "u": 37.00998643762691,
    "v": -7.591586437626906,
    "widthM": 1.425,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.08523,
    "dv": 0.99636,
    "nu": 0.99636,
    "nv": 0.08523,
    "badge": "PAIRING 11 · ERA A",
    "title": "Era A — Pairing 11",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 11 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-23",
    "index": 23,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 11,
    "companionId": "mono-22",
    "svgX": 538,
    "svgY": 404,
    "svgRotDeg": 36,
    "u": 39.558086437626905,
    "v": -4.735086437626905,
    "widthM": 1.691,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.54342,
    "dv": 0.83946,
    "nu": -0.83946,
    "nv": -0.54342,
    "badge": "PAIRING 11 · ERA B",
    "title": "Era B — Pairing 11",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 11 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-26",
    "index": 26,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 13,
    "companionId": "mono-27",
    "svgX": 676,
    "svgY": 636,
    "svgRotDeg": 90,
    "u": 30.95072712474619,
    "v": -10.15572712474619,
    "widthM": 1.425,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99986,
    "dv": 0.01666,
    "nu": 0.01666,
    "nv": 0.99986,
    "badge": "PAIRING 13 · ERA A",
    "title": "Era A — Pairing 13",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 13 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-27",
    "index": 27,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 13,
    "companionId": "mono-26",
    "svgX": 718,
    "svgY": 696,
    "svgRotDeg": 22,
    "u": 29.10602712474619,
    "v": -6.82452712474619,
    "widthM": 1.878,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99986,
    "dv": 0.01666,
    "nu": -0.01666,
    "nv": -0.99986,
    "badge": "PAIRING 13 · ERA B",
    "title": "Era B — Pairing 13",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 13 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-28",
    "index": 28,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 14,
    "companionId": "mono-29",
    "svgX": 686,
    "svgY": 916,
    "svgRotDeg": 90,
    "u": 22.8711,
    "v": -7.2933,
    "widthM": 1.425,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99936,
    "dv": -0.0358,
    "nu": -0.0358,
    "nv": 0.99936,
    "badge": "PAIRING 14 · ERA A",
    "title": "Era A — Pairing 14",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 14 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-29",
    "index": 29,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 14,
    "companionId": "mono-28",
    "svgX": 728,
    "svgY": 976,
    "svgRotDeg": 22,
    "u": 20.947,
    "v": -4.0222,
    "widthM": 1.878,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99978,
    "dv": 0.02094,
    "nu": -0.02094,
    "nv": -0.99978,
    "badge": "PAIRING 14 · ERA B",
    "title": "Era B — Pairing 14",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 14 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-30",
    "index": 30,
    "series": "red",
    "role": "intro",
    "pairingNumber": null,
    "companionId": "mono-00",
    "svgX": 746,
    "svgY": 1102,
    "svgRotDeg": 0,
    "u": 15.5614,
    "v": -6.6964,
    "widthM": 2.248,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.95111,
    "dv": 0.30885,
    "nu": 0.30885,
    "nv": 0.95111,
    "dualSided": true,
    "badge": "WELCOME · HOW TO WALK THE ARCHIVE",
    "title": "American Goalkeeping Archive",
    "subtitle": "Introduction to the Winding Gallery",
    "paragraphs": [
      "Welcome to the American Goalkeeping Archive. Follow the winding path ahead to move through paired crimson and forest-green monoliths comparing two eras of the position side by side.",
      "Each color represents an era placed in conversation—inviting you to see how the game around the penalty box has evolved while the heart of goalkeeping remains unchanged.",
      "Along the left wall, four open rooms are reserved for future archival exhibits."
    ]
  }
];

export function findArchiveMonolith(id: string): ArchiveMonolithSpec | undefined {
  return ARCHIVE_MONOLITHS.find((m) => m.id === id);
}

export interface ArchiveGlassCaseSpec {
  id: string;
  kind: "jersey" | "binder";
  /** Which wall the case backs onto. */
  wall: "back" | "diagonal" | "west" | "entry" | "divider";
  /** Centre of the case footprint on the approved plan (measured from the structural inner wall face). */
  planU: number;
  planV: number;
  widthM: number;
  depthM: number;
  /** Unit tangent along the wall. */
  tu: number;
  tv: number;
  /** Unit inward normal (from the wall into the Archive hall). */
  nu: number;
  nv: number;
  /** How far the visible finished wall face (ivory lining) sits in front of the structural inner face. */
  liningProudM: number;
  label: string;
  sublabel: string;
}

const DIAG_N = (() => { const L = Math.hypot(23.6, 22); return { nu: 22 / L, nv: 23.6 / L }; })();
const DIAG_T = (() => { const L = Math.hypot(23.6, 22); return { tu: 23.6 / L, tv: -22 / L }; })();

/** Approved flush-wall glass cases (GKH-306 spots): six national-team jersey shadow boxes and two
 *  Joe Machnik educational binder vitrines. Alternates J7 / J8 are intentionally not placed.
 *  Every case is an empty forthcoming display: no jersey, binder, name, year or quote is shown. */
export const ARCHIVE_GLASS_CASES: readonly ArchiveGlassCaseSpec[] = [
  { id: "J1", kind: "jersey", wall: "back", planU: 38.40, planV: -43.59, widthM: 1.2, depthM: 0.32, tu: 1, tv: 0, nu: 0, nv: 1, liningProudM: 0.01, label: "National Team Jersey Display", sublabel: "Collection Forthcoming" },
  { id: "J2", kind: "jersey", wall: "diagonal", planU: 30.135432253394555, planV: -40.76908914440124, widthM: 1.2, depthM: 0.32, tu: DIAG_T.tu, tv: DIAG_T.tv, nu: DIAG_N.nu, nv: DIAG_N.nv, liningProudM: 0.01, label: "National Team Jersey Display", sublabel: "Collection Forthcoming" },
  { id: "J3", kind: "jersey", wall: "diagonal", planU: 19.82172613278697, planV: -31.154648648057123, widthM: 1.2, depthM: 0.32, tu: DIAG_T.tu, tv: DIAG_T.tv, nu: DIAG_N.nu, nv: DIAG_N.nv, liningProudM: 0.01, label: "National Team Jersey Display", sublabel: "Collection Forthcoming" },
  { id: "J4", kind: "jersey", wall: "west", planU: 9.81, planV: -18.6913, widthM: 1.2, depthM: 0.32, tu: 0, tv: 1, nu: 1, nv: 0, liningProudM: 0.01, label: "National Team Jersey Display", sublabel: "Collection Forthcoming" },
  { id: "J5", kind: "jersey", wall: "entry", planU: 28.60, planV: -2.41, widthM: 1.2, depthM: 0.32, tu: 1, tv: 0, nu: 0, nv: -1, liningProudM: 0.01, label: "National Team Jersey Display", sublabel: "Collection Forthcoming" },
  { id: "J6", kind: "jersey", wall: "divider", planU: 43.49, planV: -12.60, widthM: 1.2, depthM: 0.32, tu: 0, tv: 1, nu: -1, nv: 0, liningProudM: 0, label: "National Team Jersey Display", sublabel: "Collection Forthcoming" },
  { id: "B1", kind: "binder", wall: "entry", planU: 15.30, planV: -2.475, widthM: 0.85, depthM: 0.45, tu: 1, tv: 0, nu: 0, nv: -1, liningProudM: 0.01, label: "Joe Machnik's Educational Binder", sublabel: "Forthcoming" },
  { id: "B2", kind: "binder", wall: "divider", planU: 43.425, planV: -3.85, widthM: 0.85, depthM: 0.45, tu: 0, tv: 1, nu: -1, nv: 0, liningProudM: 0, label: "Joe Machnik's Educational Binder", sublabel: "Forthcoming" },
];

/** Back-centre of a case on the visible finished wall face, plus its footprint polygon (back edge on that face). */
export function archiveGlassCaseFootprint(c: ArchiveGlassCaseSpec): { back: [number, number]; poly: [number, number][]; center: [number, number] } {
  const back: [number, number] = [
    c.planU - c.nu * (c.depthM / 2 - c.liningProudM),
    c.planV - c.nv * (c.depthM / 2 - c.liningProudM),
  ];
  const hw = c.widthM / 2, D = c.depthM;
  const b0: [number, number] = [back[0] - c.tu * hw, back[1] - c.tv * hw];
  const b1: [number, number] = [back[0] + c.tu * hw, back[1] + c.tv * hw];
  const f1: [number, number] = [b1[0] + c.nu * D, b1[1] + c.nv * D];
  const f0: [number, number] = [b0[0] + c.nu * D, b0[1] + c.nv * D];
  return { back, poly: [b0, b1, f1, f0], center: [back[0] + c.nu * D / 2, back[1] + c.nv * D / 2] };
}
