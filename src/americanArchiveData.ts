/**
 * Phase 2 American Goalkeeping Archive layout data.
 * Derived strictly from /workspace/gkhof/archive-winding-plan-v2.svg.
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

export const ARCHIVE_SVG_INTERIOR = {
  xMin: 128,
  xMax: 954,
  yMin: 126,
  yMax: 1334,
  uMin: 9.65,
  uMax: 33.15,
  vMin: -24.75,
  vMax: -2.25,
} as const;

export function svgToArchiveUV(x: number, y: number): { u: number; v: number } {
  const b = ARCHIVE_SVG_INTERIOR;
  const scaleX = (b.uMax - b.uMin) / (b.xMax - b.xMin);
  const scaleY = (b.vMax - b.vMin) / (b.yMax - b.yMin);
  return {
    u: b.uMin + (b.xMax - x) * scaleX,
    v: b.vMin + (y - b.yMin) * scaleY,
  };
}

export const ARCHIVE_PATH_START = {"x":612,"y":1280} as const;
export const ARCHIVE_PATH_BEZIERS: readonly ArchiveBezierSeg[] = [
  {
    "x1": 589.77,
    "y1": 1293.8,
    "x2": 524.13,
    "y2": 1289.97,
    "x": 495,
    "y": 1282
  },
  {
    "x1": 465.87,
    "y1": 1274.03,
    "x2": 431.97,
    "y2": 1248.55,
    "x": 422,
    "y": 1228
  },
  {
    "x1": 412.03,
    "y1": 1207.45,
    "x2": 414.36,
    "y2": 1170.08,
    "x": 430,
    "y": 1148
  },
  {
    "x1": 445.64,
    "y1": 1125.92,
    "x2": 507.75,
    "y2": 1103.63,
    "x": 524,
    "y": 1084
  },
  {
    "x1": 540.25,
    "y1": 1064.37,
    "x2": 550.11,
    "y2": 1039.63,
    "x": 536,
    "y": 1020
  },
  {
    "x1": 521.89,
    "y1": 1000.37,
    "x2": 448.87,
    "y2": 977.77,
    "x": 432,
    "y": 956
  },
  {
    "x1": 415.13,
    "y1": 934.23,
    "x2": 408.21,
    "y2": 901.31,
    "x": 426,
    "y": 878
  },
  {
    "x1": 443.79,
    "y1": 854.69,
    "x2": 527.45,
    "y2": 826.69,
    "x": 548,
    "y": 804
  },
  {
    "x1": 568.55,
    "y1": 781.31,
    "x2": 577.17,
    "y2": 752.69,
    "x": 560,
    "y": 730
  },
  {
    "x1": 542.83,
    "y1": 707.31,
    "x2": 455.93,
    "y2": 679.31,
    "x": 436,
    "y": 656
  },
  {
    "x1": 416.07,
    "y1": 632.69,
    "x2": 412.52,
    "y2": 603.15,
    "x": 430,
    "y": 578
  },
  {
    "x1": 447.48,
    "y1": 552.85,
    "x2": 532.83,
    "y2": 517.45,
    "x": 550,
    "y": 492
  },
  {
    "x1": 567.17,
    "y1": 466.55,
    "x2": 561.01,
    "y2": 436.53,
    "x": 542,
    "y": 412
  },
  {
    "x1": 522.99,
    "y1": 387.47,
    "x2": 444.71,
    "y2": 358.37,
    "x": 426,
    "y": 332
  },
  {
    "x1": 407.29,
    "y1": 305.63,
    "x2": 408.65,
    "y2": 263.31,
    "x": 420,
    "y": 240
  },
  {
    "x1": 431.35,
    "y1": 216.69,
    "x2": 465.5,
    "y2": 191.35,
    "x": 500,
    "y": 180
  },
  {
    "x1": 534.5,
    "y1": 168.65,
    "x2": 600.53,
    "y2": 166,
    "x": 645,
    "y": 166
  },
  {
    "x1": 689.47,
    "y1": 166,
    "x2": 754.27,
    "y2": 171.11,
    "x": 790,
    "y": 180
  },
  {
    "x1": 825.73,
    "y1": 188.89,
    "x2": 865.12,
    "y2": 207.75,
    "x": 878,
    "y": 224
  },
  {
    "x1": 890.88,
    "y1": 240.25,
    "x2": 901.91,
    "y2": 267.6,
    "x": 874,
    "y": 286
  },
  {
    "x1": 846.09,
    "y1": 304.4,
    "x2": 725.13,
    "y2": 325.29,
    "x": 696,
    "y": 344
  },
  {
    "x1": 666.87,
    "y1": 362.71,
    "x2": 658.24,
    "y2": 389.29,
    "x": 684,
    "y": 408
  },
  {
    "x1": 709.76,
    "y1": 426.71,
    "x2": 835.79,
    "y2": 446.68,
    "x": 864,
    "y": 466
  },
  {
    "x1": 892.21,
    "y1": 485.32,
    "x2": 892.23,
    "y2": 512.23,
    "x": 868,
    "y": 534
  },
  {
    "x1": 843.77,
    "y1": 555.77,
    "x2": 732.68,
    "y2": 586.23,
    "x": 706,
    "y": 608
  },
  {
    "x1": 679.32,
    "y1": 629.77,
    "x2": 669.47,
    "y2": 654.23,
    "x": 694,
    "y": 676
  },
  {
    "x1": 718.53,
    "y1": 697.77,
    "x2": 839.32,
    "y2": 727.61,
    "x": 866,
    "y": 750
  },
  {
    "x1": 892.68,
    "y1": 772.39,
    "x2": 890.69,
    "y2": 800.23,
    "x": 868,
    "y": 822
  },
  {
    "x1": 845.31,
    "y1": 843.77,
    "x2": 742.23,
    "y2": 871.45,
    "x": 718,
    "y": 892
  },
  {
    "x1": 693.77,
    "y1": 912.55,
    "x2": 687,
    "y2": 936.68,
    "x": 710,
    "y": 956
  },
  {
    "x1": 733,
    "y1": 975.32,
    "x2": 845.31,
    "y2": 999.6,
    "x": 868,
    "y": 1018
  },
  {
    "x1": 890.69,
    "y1": 1036.4,
    "x2": 876.71,
    "y2": 1066.49,
    "x": 858,
    "y": 1076
  },
  {
    "x1": 839.29,
    "y1": 1085.51,
    "x2": 777.59,
    "y2": 1072.33,
    "x": 746,
    "y": 1080
  },
  {
    "x1": 714.41,
    "y1": 1087.67,
    "x2": 668.25,
    "y2": 1108.83,
    "x": 652,
    "y": 1126
  },
  {
    "x1": 635.75,
    "y1": 1143.17,
    "x2": 646.13,
    "y2": 1168.39,
    "x": 640,
    "y": 1192
  },
  {
    "x1": 633.87,
    "y1": 1215.61,
    "x2": 634.23,
    "y2": 1266.2,
    "x": 612,
    "y": 1280
  }
];

export const ARCHIVE_SIDE_ROOMS: readonly ArchiveSideRoomSpec[] = [
  {
    "id": "room-1",
    "label": "ARCHIVE ROOM 1",
    "uMin": 27.85,
    "uMax": 33.15,
    "vMin": -7.61,
    "vMax": -2.25,
    "doorCenterV": -4.84,
    "doorWidth": 1.8
  },
  {
    "id": "room-2",
    "label": "ARCHIVE ROOM 2",
    "uMin": 27.85,
    "uMax": 33.15,
    "vMin": -13.39,
    "vMax": -7.83,
    "doorCenterV": -10.61,
    "doorWidth": 1.8
  },
  {
    "id": "room-3",
    "label": "ARCHIVE ROOM 3",
    "uMin": 27.85,
    "uMax": 33.15,
    "vMin": -19.16,
    "vMax": -13.61,
    "doorCenterV": -16.39,
    "doorWidth": 1.8
  },
  {
    "id": "room-4",
    "label": "ARCHIVE ROOM 4",
    "uMin": 27.85,
    "uMax": 33.15,
    "vMin": -24.75,
    "vMax": -19.38,
    "doorCenterV": -22.16,
    "doorWidth": 1.8
  }
];
export const ARCHIVE_DIVIDER_WALL_SEGMENTS: readonly ArchiveWallRect[] = [
  {
    "u0": 27.63,
    "u1": 27.85,
    "v0": -24.75,
    "v1": -23.06
  },
  {
    "u0": 27.63,
    "u1": 27.85,
    "v0": -21.26,
    "v1": -17.29
  },
  {
    "u0": 27.63,
    "u1": 27.85,
    "v0": -15.49,
    "v1": -11.51
  },
  {
    "u0": 27.63,
    "u1": 27.85,
    "v0": -9.71,
    "v1": -5.74
  },
  {
    "u0": 27.63,
    "u1": 27.85,
    "v0": -3.94,
    "v1": -2.25
  }
];
export const ARCHIVE_PARTITION_WALLS: readonly ArchiveWallRect[] = [
  {
    "u0": 27.85,
    "u1": 33.15,
    "v0": -7.83,
    "v1": -7.61
  },
  {
    "u0": 27.85,
    "u1": 33.15,
    "v0": -13.61,
    "v1": -13.39
  },
  {
    "u0": 27.85,
    "u1": 33.15,
    "v0": -19.38,
    "v1": -19.16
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
    "u": 25.6391,
    "v": -4.6341,
    "widthM": 1.045,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": -1,
    "nv": 0,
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
    "u": 24.9563,
    "v": -6.2732,
    "widthM": 1.284,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.8903,
    "dv": -0.45538,
    "nu": -0.45538,
    "nv": 0.8903,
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
    "u": 25.4684,
    "v": -9.9238,
    "widthM": 1.045,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": -1,
    "nv": 0,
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
    "u": 24.7856,
    "v": -11.4139,
    "widthM": 1.315,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.91478,
    "dv": -0.40395,
    "nu": -0.40395,
    "nv": 0.91478,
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
    "u": 25.3546,
    "v": -15.5116,
    "widthM": 1.045,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": -1,
    "nv": 0,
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
    "u": 24.6149,
    "v": -17.0389,
    "widthM": 1.315,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.91478,
    "dv": -0.40395,
    "nu": -0.40395,
    "nv": 0.91478,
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
    "u": 25.696,
    "v": -21.6954,
    "widthM": 1.077,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": -1,
    "nv": 0,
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
    "u": 24.6718,
    "v": -23.4089,
    "widthM": 1.37,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.8903,
    "dv": -0.45538,
    "nu": -0.45538,
    "nv": 0.8903,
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
    "u": 19.8352,
    "v": -24.28,
    "widthM": 1.5,
    "depthM": 0.24,
    "heightM": 2,
    "du": -1,
    "dv": 0,
    "nu": 0,
    "nv": 1,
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
    "u": 16.7057,
    "v": -24.28,
    "widthM": 1.5,
    "depthM": 0.24,
    "heightM": 2,
    "du": -1,
    "dv": 0,
    "nu": 0,
    "nv": 1,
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
    "u": 11.0725,
    "v": -22.4776,
    "widthM": 0.982,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": 1,
    "nv": 0,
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
    "u": 11.6984,
    "v": -21.4346,
    "widthM": 1.392,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.96675,
    "dv": -0.25571,
    "nu": 0.25571,
    "nv": -0.96675,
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
    "u": 11.2432,
    "v": -17.8212,
    "widthM": 1.045,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": 1,
    "nv": 0,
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
    "u": 12.0967,
    "v": -16.6664,
    "widthM": 1.381,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.96005,
    "dv": -0.27984,
    "nu": 0.27984,
    "nv": -0.96005,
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
    "u": 11.2432,
    "v": -12.5315,
    "widthM": 1.045,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": 1,
    "nv": 0,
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
    "u": 12.0967,
    "v": -11.3394,
    "widthM": 1.381,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.96005,
    "dv": -0.27984,
    "nu": 0.27984,
    "nv": -0.96005,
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
    "u": 11.2432,
    "v": -7.6515,
    "widthM": 1.013,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": 1,
    "nv": 0,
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
    "u": 11.8691,
    "v": -6.7202,
    "widthM": 1.381,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.96005,
    "dv": -0.27984,
    "nu": 0.27984,
    "nv": -0.96005,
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
    "u": 21.2008,
    "v": -7.428,
    "widthM": 0.95,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": -1,
    "nv": 0,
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
    "u": 22.1682,
    "v": -8.5455,
    "widthM": 1.127,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.90305,
    "dv": 0.42954,
    "nu": -0.42954,
    "nv": -0.90305,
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
    "u": 20.518,
    "v": -12.8295,
    "widthM": 0.95,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": -1,
    "nv": 0,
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
    "u": 21.4854,
    "v": -13.9843,
    "widthM": 1.127,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.90305,
    "dv": 0.42954,
    "nu": -0.42954,
    "nv": -0.90305,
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
    "u": 20.4611,
    "v": -18.4545,
    "widthM": 0.95,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": -1,
    "nv": 0,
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
    "u": 21.4854,
    "v": -19.572,
    "widthM": 1.127,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.90305,
    "dv": 0.42954,
    "nu": -0.42954,
    "nv": -0.90305,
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
    "u": 17.9006,
    "v": -20.3171,
    "widthM": 0.95,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": 1,
    "nv": 0,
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
    "u": 16.7057,
    "v": -19.1995,
    "widthM": 1.252,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.96675,
    "dv": 0.25571,
    "nu": 0.25571,
    "nv": 0.96675,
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
    "u": 17.5592,
    "v": -15.2508,
    "widthM": 0.95,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": 1,
    "nv": 0,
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
    "u": 16.3643,
    "v": -14.1333,
    "widthM": 1.252,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.96675,
    "dv": 0.25571,
    "nu": 0.25571,
    "nv": 0.96675,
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
    "u": 17.2747,
    "v": -10.0356,
    "widthM": 0.95,
    "depthM": 0.24,
    "heightM": 2,
    "du": 0,
    "dv": 1,
    "nu": 1,
    "nv": 0,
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
    "u": 16.0798,
    "v": -8.918,
    "widthM": 1.252,
    "depthM": 0.24,
    "heightM": 2,
    "du": -0.96675,
    "dv": 0.25571,
    "nu": 0.25571,
    "nv": 0.96675,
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
    "u": 15.5677,
    "v": -6.5712,
    "widthM": 1.499,
    "depthM": 0.24,
    "heightM": 2,
    "du": -1,
    "dv": 0,
    "nu": 0,
    "nv": -1,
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
