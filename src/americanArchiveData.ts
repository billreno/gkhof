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

/** Expanded Archive footprint (outer faces), archive-local (u, v). */
export const ARCHIVE_OUTER_POLY: readonly (readonly [number, number])[] = [[9.4, -2.0], [39.4, -2.0], [39.4, -37.0], [24.0, -37.0], [9.4, -27.5]];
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
export const ARCHIVE_LOOP_CONTROLS: readonly (readonly [number, number])[] = [[11.15,-3.3],[11.9,-5.3],[12.3,-9],[12.6,-14],[13,-19.5],[13.8,-24.2],[15,-28.4],[18.5,-31.2],[23,-32.8],[27.5,-32.9],[31,-31],[31.6,-27.5],[31.9,-22.5],[31.9,-17],[31.7,-11.5],[31,-7.4],[28.8,-5.6],[25,-5.3],[20,-5.2],[15.8,-5]];
export const ARCHIVE_RUNNER_HALF_W = 0.95;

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
    "uMin": 34.27,
    "uMax": 39.15,
    "vMin": -11.01,
    "vMax": -2.25,
    "doorCenterV": -6.63,
    "doorWidth": 2.6
  },
  {
    "id": "room-2",
    "label": "ARCHIVE ROOM 2",
    "uMin": 34.27,
    "uMax": 39.15,
    "vMin": -19.61,
    "vMax": -10.79,
    "doorCenterV": -15.2,
    "doorWidth": 2.6
  },
  {
    "id": "room-3",
    "label": "ARCHIVE ROOM 3",
    "uMin": 34.27,
    "uMax": 39.15,
    "vMin": -28.21,
    "vMax": -19.39,
    "doorCenterV": -23.8,
    "doorWidth": 2.6
  },
  {
    "id": "room-4",
    "label": "ARCHIVE ROOM 4",
    "uMin": 34.27,
    "uMax": 39.15,
    "vMin": -36.75,
    "vMax": -27.99,
    "doorCenterV": -32.37,
    "doorWidth": 2.6
  }
];
export const ARCHIVE_DIVIDER_WALL_SEGMENTS: readonly ArchiveWallRect[] = [
  {
    "u0": 34.05,
    "u1": 34.27,
    "v0": -36.75,
    "v1": -33.67
  },
  {
    "u0": 34.05,
    "u1": 34.27,
    "v0": -31.07,
    "v1": -25.1
  },
  {
    "u0": 34.05,
    "u1": 34.27,
    "v0": -22.5,
    "v1": -16.5
  },
  {
    "u0": 34.05,
    "u1": 34.27,
    "v0": -13.9,
    "v1": -7.93
  },
  {
    "u0": 34.05,
    "u1": 34.27,
    "v0": -5.33,
    "v1": -2.25
  }
];
export const ARCHIVE_PARTITION_WALLS: readonly ArchiveWallRect[] = [
  {
    "u0": 34.27,
    "u1": 39.15,
    "v0": -11.01,
    "v1": -10.79
  },
  {
    "u0": 34.27,
    "u1": 39.15,
    "v0": -19.61,
    "v1": -19.39
  },
  {
    "u0": 34.27,
    "u1": 39.15,
    "v0": -28.21,
    "v1": -27.99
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
    "u": 13.6746,
    "v": -7.9995,
    "widthM": 1.045,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.08088,
    "dv": -0.99672,
    "nu": -0.99672,
    "nv": -0.08088,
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
    "u": 10.8552,
    "v": -9.8115,
    "widthM": 1.284,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.06624,
    "dv": -0.9978,
    "nu": 0.9978,
    "nv": 0.06624,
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
    "u": 14.0316,
    "v": -13.6701,
    "widthM": 1.045,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.06439,
    "dv": -0.99793,
    "nu": -0.99793,
    "nv": -0.06439,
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
    "u": 11.1863,
    "v": -15.4485,
    "widthM": 1.315,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.05873,
    "dv": -0.99827,
    "nu": 0.99827,
    "nv": 0.05873,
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
    "u": 14.4297,
    "v": -19.2407,
    "widthM": 1.045,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.11432,
    "dv": -0.99344,
    "nu": -0.99344,
    "nv": -0.11432,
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
    "u": 11.716,
    "v": -21.2165,
    "widthM": 1.315,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.14934,
    "dv": -0.98879,
    "nu": 0.98879,
    "nv": 0.14934,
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
    "u": 15.3819,
    "v": -24.7134,
    "widthM": 1.077,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.18282,
    "dv": -0.98315,
    "nu": -0.98315,
    "nv": -0.18282,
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
    "u": 12.802,
    "v": -26.8967,
    "widthM": 1.37,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.23179,
    "dv": -0.97277,
    "nu": 0.97277,
    "nv": 0.23179,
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
    "u": 17.3185,
    "v": -28.729,
    "widthM": 1.5,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.78652,
    "dv": -0.61757,
    "nu": -0.61757,
    "nv": -0.78652,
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
    "u": 17.3853,
    "v": -31.3673,
    "widthM": 1.5,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.85691,
    "dv": -0.51546,
    "nu": 0.51546,
    "nv": 0.85691,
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
    "u": 21.8602,
    "v": -31.0274,
    "widthM": 0.982,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.95747,
    "dv": -0.28852,
    "nu": -0.28852,
    "nv": -0.95747,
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
    "u": 22.7093,
    "v": -34.2716,
    "widthM": 1.392,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.98175,
    "dv": -0.19017,
    "nu": 0.19017,
    "nv": 0.98175,
    "badge": "PAIRING 05 · ERA B",
    "title": "Era B — Pairing 05",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 05 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-12",
    "index": 12,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 6,
    "companionId": "mono-13",
    "svgX": 898,
    "svgY": 498,
    "svgRotDeg": 90,
    "u": 26.8161,
    "v": -31.5526,
    "widthM": 1.045,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.98901,
    "dv": 0.14783,
    "nu": 0.14783,
    "nv": -0.98901,
    "badge": "PAIRING 06 · ERA A",
    "title": "Era A — Pairing 06",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 06 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-13",
    "index": 13,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 6,
    "companionId": "mono-12",
    "svgX": 868,
    "svgY": 560,
    "svgRotDeg": -24,
    "u": 29.0938,
    "v": -33.9878,
    "widthM": 1.381,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.93831,
    "dv": 0.34581,
    "nu": -0.34581,
    "nv": 0.93831,
    "badge": "PAIRING 06 · ERA B",
    "title": "Era B — Pairing 06",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 06 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-14",
    "index": 14,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 7,
    "companionId": "mono-15",
    "svgX": 898,
    "svgY": 782,
    "svgRotDeg": 90,
    "u": 30.0103,
    "v": -29.69,
    "widthM": 1.045,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.19278,
    "dv": 0.98124,
    "nu": 0.98124,
    "nv": -0.19278,
    "badge": "PAIRING 07 · ERA A",
    "title": "Era A — Pairing 07",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 07 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-15",
    "index": 15,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 7,
    "companionId": "mono-14",
    "svgX": 868,
    "svgY": 846,
    "svgRotDeg": -24,
    "u": 33.0428,
    "v": -28.4279,
    "widthM": 1.381,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.03525,
    "dv": 0.99938,
    "nu": -0.99938,
    "nv": 0.03525,
    "badge": "PAIRING 07 · ERA B",
    "title": "Era B — Pairing 07",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 07 in the American Goalkeeping Archive.",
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
    "u": 30.3817,
    "v": -24.2584,
    "widthM": 1.013,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.04783,
    "dv": 0.99886,
    "nu": 0.99886,
    "nv": -0.04783,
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
    "u": 33.3925,
    "v": -22.7749,
    "widthM": 1.381,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.03061,
    "dv": 0.99953,
    "nu": -0.99953,
    "nv": 0.03061,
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
    "u": 30.4743,
    "v": -18.6853,
    "widthM": 0.95,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.00968,
    "dv": 0.99995,
    "nu": 0.99995,
    "nv": 0.00968,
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
    "u": 33.401,
    "v": -17.0448,
    "widthM": 1.127,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.01775,
    "dv": 0.99984,
    "nu": -0.99984,
    "nv": -0.01775,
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
    "u": 30.3531,
    "v": -13.0834,
    "widthM": 0.95,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.04735,
    "dv": 0.99888,
    "nu": 0.99888,
    "nv": 0.04735,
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
    "u": 33.1862,
    "v": -11.282,
    "widthM": 1.127,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.09107,
    "dv": 0.99584,
    "nu": -0.99584,
    "nv": -0.09107,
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
    "u": 29.7066,
    "v": -8.0567,
    "widthM": 0.95,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.42779,
    "dv": 0.90388,
    "nu": 0.90388,
    "nv": 0.42779,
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
    "u": 30.9013,
    "v": -4.9933,
    "widthM": 1.127,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.80914,
    "dv": 0.58761,
    "nu": -0.58761,
    "nv": -0.80914,
    "badge": "PAIRING 11 · ERA B",
    "title": "Era B — Pairing 11",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 11 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, comparing a second era of the position against its Era A counterpart."
    ]
  },
  {
    "id": "mono-24",
    "index": 24,
    "series": "red",
    "role": "pairing",
    "pairingNumber": 12,
    "companionId": "mono-25",
    "svgX": 664,
    "svgY": 364,
    "svgRotDeg": 90,
    "u": 26.1189,
    "v": -6.7764,
    "widthM": 0.95,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99994,
    "dv": 0.01122,
    "nu": 0.01122,
    "nv": 0.99994,
    "badge": "PAIRING 12 · ERA A",
    "title": "Era A — Pairing 12",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This crimson monolith is reserved for the Era A entry of Pairing 12 in the American Goalkeeping Archive.",
      "Final archival pairings and verified historical notes will be installed here, placed in conversation with the companion Era B monolith beside it."
    ]
  },
  {
    "id": "mono-25",
    "index": 25,
    "series": "green",
    "role": "pairing",
    "pairingNumber": 12,
    "companionId": "mono-24",
    "svgX": 706,
    "svgY": 424,
    "svgRotDeg": 22,
    "u": 24.5834,
    "v": -3.7828,
    "widthM": 1.252,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.9995,
    "dv": 0.03169,
    "nu": -0.03169,
    "nv": -0.9995,
    "badge": "PAIRING 12 · ERA B",
    "title": "Era B — Pairing 12",
    "subtitle": "Archive Entry Forthcoming",
    "paragraphs": [
      "This forest-green monolith is reserved for the Era B entry of Pairing 12 in the American Goalkeeping Archive.",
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
    "u": 20.4454,
    "v": -6.6629,
    "widthM": 0.95,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99974,
    "dv": 0.02274,
    "nu": 0.02274,
    "nv": 0.99974,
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
    "u": 18.8624,
    "v": -3.6926,
    "widthM": 1.252,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99994,
    "dv": -0.01087,
    "nu": 0.01087,
    "nv": -0.99994,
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
    "u": 16.2235,
    "v": -6.5451,
    "widthM": 0.95,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.99034,
    "dv": 0.13867,
    "nu": 0.13867,
    "nv": 0.99034,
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
    "u": 15.2187,
    "v": -3.7805,
    "widthM": 1.252,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": -0.9396,
    "dv": 0.34228,
    "nu": -0.34228,
    "nv": -0.9396,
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
    "u": 13.3467,
    "v": -4.8975,
    "widthM": 1.499,
    "depthM": 0.28,
    "heightM": 2.7,
    "du": 0.22774,
    "dv": -0.97372,
    "nu": -0.97372,
    "nv": -0.22774,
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
