/**
 * Phase 2 American Goalkeeping Archive layout data.
 * Original winding plan: /workspace/gkhof/archive-winding-plan-v2.svg. Redesigned (Billy t840u/t841u): wing expanded away from the main door,
 * counter-clockwise loop with a Women's Hall-style floor runner, 2.70 m monoliths, frameless side-room openings.
 * Pure data module (no DOM/Three.js imports) so Node geometry & BFS audits
 * verify the exact same coordinates rendered in 3D.
 */

export interface ArchiveMonolithQuote {
  text: string;
  cite: string;
  url?: string;
}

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
  /** Signed arc bend angle in degrees around vertical Y: + concave toward reader (+localZ), - convex toward reader. */
  bendDeg: number;
  du: number;
  dv: number;
  nu: number;
  nv: number;
  dualSided?: boolean;
  pairLabel: string;
  badge: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
  quotes?: ArchiveMonolithQuote[];
  featured?: string[];
  wallFootnote?: string;
  reviewStatus?: "ready" | "quote" | "decision";
  quoteNote?: string;
  editorialNotes?: string[];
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

/** Expanded Archive footprint (outer faces), archive-local (u, v). GKH-351: left outer wall moved
 *  +4.88 m (u 53.88 -> 58.76) so the four side rooms expand +50% in depth, 9.76 m -> 14.64 m. */
export const ARCHIVE_OUTER_POLY: readonly (readonly [number, number])[] = [[9.4,-2],[58.76,-2],[58.76,-44],[33,-44],[9.4,-22]];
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
// GKH-383: Billy V's floor-plan edit (t1249u) pathway waypoints, so visitors follow the gray pathway between the repositioned monoliths.
export const ARCHIVE_LOOP_CONTROLS: readonly (readonly [number, number])[] = [[11.15,-3.5],[11.72,-8.19],[13.29,-13.29],[17.28,-17.02],[14.6,-22.2],[17.54,-25.77],[25.03,-25.86],[26.29,-30.71],[30.08,-32.36],[32.37,-35.65],[36.06,-34.74],[37.84,-29.01],[39.37,-21.9],[41.77,-16.55],[40.2,-11],[37.14,-9.31],[35.5,-5.8],[29.58,-8.31],[19.51,-6.47],[17.4,-3.26]];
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

/** GKH-327 (Billy t1047u: "i don't like these little twisty do's in the pathway. i want it to be smoother
 *  with no pointy spots"): the v3 centre-line bends tighter than the runner half-width plus border
 *  (0.995 m) in several places, so the inner offset border folded back on itself into pointy cusps.
 *  Relax the sampled centre-line (uniform 0.12 m resampling, then curvature-weighted Laplacian
 *  smoothing, displacement capped at 0.9 m, both ends pinned) until every bend has a radius of
 *  curvature above ~1.4 m, so the cream band and both bronze borders stay smooth with no cusps. */
export function smoothArchiveRunnerPoints(src: { u: number; v: number }[]): { u: number; v: number }[] {
  type P2 = { u: number; v: number };
  const step = 0.12;
  const pts: P2[] = [{ ...src[0] }];
  let acc = 0;
  for (let i = 1; i < src.length; i++) {
    let a = { ...src[i - 1] };
    const b = src[i];
    let seg = Math.hypot(b.u - a.u, b.v - a.v);
    while (acc + seg >= step) {
      const t = (step - acc) / seg;
      const p = { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t };
      pts.push(p);
      a = p;
      seg = Math.hypot(b.u - a.u, b.v - a.v);
      acc = 0;
    }
    acc += seg;
  }
  const last = src[src.length - 1];
  if (Math.hypot(pts[pts.length - 1].u - last.u, pts[pts.length - 1].v - last.v) > step * 0.3) pts.push({ ...last });
  else pts[pts.length - 1] = { ...last };
  const orig = pts.map((p) => ({ ...p }));
  const radius = (P: P2[], i: number) => {
    const a = P[i - 1], b = P[i], c = P[i + 1];
    const ab = Math.hypot(b.u - a.u, b.v - a.v), bc = Math.hypot(c.u - b.u, c.v - b.v), ca = Math.hypot(a.u - c.u, a.v - c.v);
    const cross = (b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u);
    const k = (2 * cross) / (ab * bc * ca || 1);
    return Math.abs(k) < 1e-9 ? 1e9 : 1 / Math.abs(k);
  };
  const Rmin = 1.7, iters = 600, lam = 0.5, maxMove = 0.9;
  let cur = pts;
  for (let it = 0; it < iters; it++) {
    const n = cur.length;
    const R: number[] = [];
    for (let i = 1; i < n - 1; i++) R.push(radius(cur, i));
    const next = cur.map((p) => ({ ...p }));
    for (let i = 2; i < n - 2; i++) {
      let tight = 0;
      for (let j = Math.max(1, i - 6); j <= Math.min(n - 2, i + 6); j++) tight = Math.max(tight, Math.max(0, 1 - R[j - 1] / Rmin));
      if (tight <= 0) continue;
      const a = cur[i - 1], b = cur[i], c = cur[i + 1];
      const w = lam * tight;
      let q = { u: b.u + w * ((a.u + c.u) / 2 - b.u), v: b.v + w * ((a.v + c.v) / 2 - b.v) };
      const mv = Math.hypot(q.u - orig[i].u, q.v - orig[i].v);
      if (mv > maxMove) {
        const s = maxMove / mv;
        q = { u: orig[i].u + (q.u - orig[i].u) * s, v: orig[i].v + (q.v - orig[i].v) * s };
      }
      next[i] = q;
    }
    cur = next;
  }
  return cur;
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
    "uMax": 58.51,
    "vMin": -12.46,
    "vMax": -2.25,
    "doorCenterV": -7.36,
    "doorWidth": 2.6
  },
  {
    "id": "room-2",
    "label": "ARCHIVE ROOM 2",
    "uMin": 43.87,
    "uMax": 58.51,
    "vMin": -22.89,
    "vMax": -12.68,
    "doorCenterV": -17.79,
    "doorWidth": 2.6
  },
  {
    "id": "room-3",
    "label": "ARCHIVE ROOM 3",
    "uMin": 43.87,
    "uMax": 58.51,
    "vMin": -33.32,
    "vMax": -23.11,
    "doorCenterV": -28.21,
    "doorWidth": 2.6
  },
  {
    "id": "room-4",
    "label": "ARCHIVE ROOM 4",
    "uMin": 43.87,
    "uMax": 58.51,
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
    "u1": 58.51,
    "v0": -12.68,
    "v1": -12.46
  },
  {
    "u0": 43.87,
    "u1": 58.51,
    "v0": -23.11,
    "v1": -22.89
  },
  {
    "u0": 43.87,
    "u1": 58.51,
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
    "widthM": 1.86,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.09142,
    "dv": -0.99581,
    "nu": -0.99581,
    "nv": -0.09142,
    "pairLabel": "1/2",
    "badge": "MULTI-SPORT THEME",
    "title": "What Do We Do Well?",
    "subtitle": "Multi-Sport · The Opening Question",
    "paragraphs": [
      "Long before soccer was a mainstream American sport, the goalkeeper was already a place where Americans belonged. Steve Holroyd traced that opening to the 1920s, when foreign-born players filled much of the American game and native-born players were rarely welcomed in the field. The goal stood apart. It asked for hands, reactions, nerve, and a willingness to be judged on every shot, qualities American athletes were already building in baseball, basketball, and football. This opening pair asks why the position became an American strength, and introduces the keepers who carried other sports into the goal."
    ],
    "quotes": [
      {
        "text": "As early as the 1920s, goalkeeper was the one position that Americans were welcomed to play. And the thought was, ‘What do we do well that the rest of the world doesn't?’",
        "cite": "Steve Holroyd, storied soccer historian",
        "url": "https://everybodysoccer.com/even-the-goalkeepers-like-to/2026/1/26/americas-100-greatest-goalkeepers"
      }
    ],
    "featured": [
      "Steve Holroyd quote panel (the series is dedicated to him; the post notes he passed away on April 5, 2025)",
      "Theme 1, Multi-Sport & Second Acts: 10 primary + 17 cross-tagged keepers"
    ],
    "reviewStatus": "decision",
    "editorialNotes": [
      "Quote checked word for word against the live post on Dec 25, 2026.",
      "The line tying the goal to baseball, basketball, and football is exhibit interpretation of Billy V's brief, not a Holroyd statement. Keep it as narration, not as part of the quote.",
      "The built monolith currently carries placeholder opening text (“The Ethos of Goalkeeping”). Billy V should decide whether this multi-sport copy replaces it or sits beside it."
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
    "widthM": 2.16,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 22,
    "du": 0.07822,
    "dv": -0.99694,
    "nu": 0.99694,
    "nv": 0.07822,
    "pairLabel": "1/2",
    "badge": "MULTI-SPORT THEME",
    "title": "Hands From Other Games",
    "subtitle": "Multi-Sport · Crossover Athletes",
    "paragraphs": [
      "The Top 100 is full of keepers who arrived from somewhere else on the field. Frank Borghi began as a professional baseball player and, with a baseball arm, threw the ball instead of kicking it. Tony Meola was an All-State baseball player drafted by the New York Yankees. Jen Mead was the Boston Globe's Massachusetts State Basketball Player of the Year. Matt Turner took up soccer at 14 to stay in shape for basketball and baseball. Briana Scurry played basketball, track, and softball. The pattern crosses eras and both the men's and women's games: hand-eye sports trained reactions that served them in goal."
    ],
    "featured": [
      "#11 Frank Borghi (baseball)",
      "#8 Tony Meola (baseball, basketball)",
      "#41 Jen Mead (basketball)",
      "#58 Matt Turner (basketball, baseball)",
      "#4 Briana Scurry (basketball, track, softball)",
      "Also cross-tagged to Multi-Sport: #1 Friedel, #2 Stevens (née Solo), #3 Howard, #10 Naeher, #12 Barnhart"
    ],
    "reviewStatus": "ready",
    "quoteNote": "No quote proposed. Optional: a short keeper recollection about another sport, if Billy V has one he trusts.",
    "editorialNotes": [
      "Every sport listed comes from the placement evidence in americanArchive.json (Wikipedia, MSHSL).",
      "Johnny Reder (#88) is a multi-sport cross-tag but his primary theme is now Born Elsewhere, Kept for the U.S. He is better used on 5/6."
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
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.05256,
    "dv": -0.99862,
    "nu": -0.99862,
    "nv": -0.05256,
    "pairLabel": "3/4",
    "badge": "PRE-NASL · INTERNATIONAL GAME",
    "title": "A Game Built by Newcomers",
    "subtitle": "Pre-NASL · The International Game Arrives",
    "paragraphs": [
      "Before the NASL began in 1968, American soccer grew in industrial towns of the Northeast and Midwest, where mill and mine jobs drew immigrants and companies fielded teams. The Washington Post later described clubs such as Ben Millers and the Brooklyn Wanderers holding their own with anybody, and American Soccer League teams touring Europe. Immigrant communities built leagues, clubs, and crowds in places like Fall River, St. Louis, Chicago, and the New York area. The sport Americans were joining was international from the start, played alongside and against players who had learned it abroad."
    ],
    "featured": [
      "Ethnic and company clubs named in the Top 100 bios: Fall River Rovers, Chicago Slovaks, Sparta Garden City, St. Louis Simpkins-Ford, Ponta Delgada (Fall River)",
      "Immigrant-born keepers of the era appear on 5/6: #54 Hjulian, #44 Kerr, #88 Reder, #90 Gardassanich"
    ],
    "reviewStatus": "ready",
    "quoteNote": "No verbatim quote proposed. Optional source for a period quote: Alex Johnson, “‘U.S. Favored To Win World's Soccer Title’,” Washingtonpost.com, June 3, 1998 (archived copy).",
    "editorialNotes": [
      "NASL span 1968–1984 checked on Wikipedia.",
      "The industrial-town background is paraphrased from the 1998 Washington Post retrospective, read through its Wayback Machine copy.",
      "Billy V asked for a focus on internationals infusing the sport in various areas. If he wants specific regions named with club examples, those club histories should be checked before adding names."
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
    "widthM": 2.12,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.13997,
    "dv": -0.99016,
    "nu": 0.99016,
    "nv": 0.13997,
    "pairLabel": "3/4",
    "badge": "PRE-NASL · INTERNATIONAL GAME",
    "title": "The Position America Could Challenge",
    "subtitle": "Pre-NASL · Americans in Goal",
    "paragraphs": [
      "Inside that international game, the goal was where Americans kept pace. In August 1949, Bill Graham wrote in the Brooklyn Eagle that goalkeeper was \"the one position that America could formerly challenge the world to produce a better.\" The record backs the reputation: Jimmy Douglas kept clean sheets at the 1924 Olympics and the 1930 World Cup, and Frank Borghi held England scoreless in 1950. Even as imported players shaped clubs across the country, American goalkeepers were measured against the world's best, and often stood up to the comparison."
    ],
    "quotes": [
      {
        "text": "This is the one position that America could formerly challenge the world to produce a better.",
        "cite": "Bill Graham, Brooklyn Eagle, August 1949, as quoted in the Top 100 bio of Walter Romanowicz (#87)"
      }
    ],
    "featured": [
      "#7 Jimmy Douglas (1924 Olympics, 1930 World Cup)",
      "#11 Frank Borghi (1950 World Cup)",
      "#87 Walter Romanowicz (the keeper Graham's column was discussing)"
    ],
    "reviewStatus": "quote",
    "quoteNote": "Quoted from the local Top 100 bio (Local Top 100 bio in /workspace/gkhof-data/americanArchive.json). The original Brooklyn Eagle page was not opened; confirm the wording and exact day against the newspaper if it will be printed as a facsimile.",
    "editorialNotes": [
      "Graham's sentence says “formerly,” so it describes a reputation the writer felt had slipped by 1949. Worth keeping that nuance if the full sentence is used.",
      "Douglas clean sheets: 1924 Estonia 1-0 (SASH) and 1930 Belgium and Paraguay 3-0 (Washington Post retrospective, Room 4 spec)."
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
    "widthM": 1.96,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 18,
    "du": 0.28171237692046275,
    "dv": -0.959495996442832,
    "nu": -0.959495996442832,
    "nv": -0.28171237692046275,
    "pairLabel": "5/6",
    "badge": "BORN ELSEWHERE, KEPT FOR THE U.S.",
    "title": "Goalkeepers Who Crossed Oceans",
    "subtitle": "Born Elsewhere, Kept for the U.S. · Born Abroad",
    "paragraphs": [
      "Many of the keepers who guarded American goals were born somewhere else. Julius Hjulian was born in Eskilstuna, Sweden, emigrated in 1922, settled in Chicago, and kept goal for the United States at the 1934 World Cup. Johnny Reder was born in Lublin, in what is now Poland, and settled as a youth in Fall River, Massachusetts. Gino Gardassanich came from Fiume, joined the Chicago Slovaks in 1949, and was named to the 1950 World Cup roster. Mike Ivanow was born in Shanghai. Each arrived by a different road, and each became part of the American goalkeeping story."
    ],
    "featured": [
      "#54 Julius Hjulian (Eskilstuna, Sweden)",
      "#88 Johnny Reder (Lublin / Fall River, Massachusetts)",
      "#90 Gino Gardassanich (Fiume / Chicago)",
      "#68 Mike Ivanow (Shanghai / San Francisco)",
      "#44 Findlay Kerr (Millport, Scotland)"
    ],
    "reviewStatus": "decision",
    "editorialNotes": [
      "Reder flag (birthplace_vs_hometown): born in Lublin, Poland; the stored hometown is Fall River, Massachusetts, where he settled as a youth. Label him with both.",
      "Theme 2 title is marked provisional, with alternates: “Roots Elsewhere, Kept for the U.S.,” “First-Gen & Foreign-Born,” “From Elsewhere, Kept for the U.S.”"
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
    "widthM": 2.18,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 24,
    "du": 0.74238,
    "dv": -0.66998,
    "nu": 0.66998,
    "nv": 0.74238,
    "pairLabel": "5/6",
    "badge": "BORN ELSEWHERE, KEPT FOR THE U.S.",
    "title": "Roots Abroad, Gloves for the U.S.",
    "subtitle": "Born Elsewhere, Kept for the U.S. · First Generation",
    "paragraphs": [
      "The theme also includes Americans born here to parents who came from abroad. Tim Howard, born in North Brunswick, New Jersey, is the son of a Hungarian mother whose family sought asylum in the United States. Tony Meola's parents came from Avellino, Italy. Bill Hamid's parents emigrated from Sierra Leone. Marcus Hahnemann's German parents emigrated from near Hamburg in the 1960s. Later arrivals kept coming: Stefan Frei from Widnau, Switzerland, and William Yarbrough from Aguascalientes, Mexico. Born elsewhere, or raised by parents born elsewhere, they kept goal for the U.S."
    ],
    "featured": [
      "#3 Tim Howard",
      "#8 Tony Meola (cross-tag)",
      "#60 Bill Hamid",
      "#16 Marcus Hahnemann (cross-tag)",
      "#46 Stefan Frei",
      "#91 William Yarbrough",
      "#94 Dragan Radovich (Šibenik, Yugoslavia / Jamaica, New York)"
    ],
    "reviewStatus": "decision",
    "editorialNotes": [
      "No verified women's case (theme2_womens_gap / no_verified_womens_case): no women's keeper with verified foreign birth or foreign-born parents was confirmed. The pair is all men unless Billy V supplies a verified women's case.",
      "Dragan Radovich (#94) birth-year discrepancy: stored as 1957, some sources give 1956. Leave the year off the wall or flag it.",
      "Provisional opposing suggestion in the data: Gardassanich and Yarbrough, with Ivanow and Frei as runners-up."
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
    "u": 23.7815,
    "v": -23.0475,
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.73339,
    "dv": -0.67981,
    "nu": -0.67981,
    "nv": -0.73339,
    "pairLabel": "7/8",
    "badge": "FOR LOVE OF THE GAME",
    "title": "When the League Wasn't There",
    "subtitle": "For Love of the Game · Men's Gaps",
    "paragraphs": [
      "Some of the best American goalkeepers played when there was little to play for beyond the game itself. Gil Schuerholz kept going past 40, his bio says, simply from his love of playing, winning league titles with the Baltimore Americans and the Philadelphia Nationals without ever earning a senior cap. Don Malinowski kept his amateur status his whole career with his hometown Harmarville Hurricanes. After the NASL folded, Mark Dougherty navigated what his bio calls the wild wild west of the post-NASL, pre-MLS years, reaching three straight league finals with the San Francisco Bay Blackhawks."
    ],
    "featured": [
      "#78 Gil Schuerholz (cross-tag; primary Uncapped Standouts)",
      "#85 Don Malinowski (cross-tag; primary Hometown Heroes)",
      "#98 Mark Dougherty",
      "#23 Mark Dodd, #45 David Vanole, #64 Jeff Duback (Theme 3 primary)"
    ],
    "reviewStatus": "decision",
    "editorialNotes": [
      "“For Love of the Game” is a working title. Alternates in the data: “Holding the Net Open,” “When the Game Didn't Pay,” “Nothing Promised.”",
      "Theme 3 scope: men's 1950s and 1970s–95 post-NASL gap; women's 1977–91 pre-pro and 2001–12 WUSA/WPS foldings."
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
    "u": 21.5203,
    "v": -25.3457,
    "widthM": 2.2,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.73446,
    "dv": -0.67865,
    "nu": 0.67865,
    "nv": 0.73446,
    "pairLabel": "7/8",
    "badge": "FOR LOVE OF THE GAME",
    "title": "No Blueprint, No League",
    "subtitle": "For Love of the Game · Women's Gaps",
    "paragraphs": [
      "Women's soccer had its own long stretches without a professional league. Marianne Rogers kept goal for Texas Sting from 1977, when, her bio notes, there were no female goalkeeper coaches and no blueprint for the position. She helped North Carolina win its first two national championships, in 1981 and 1982, before any women's national team had played a match. Later, when the WUSA folded, keepers such as Kristin Luckenbill and Jenni Branam kept playing through the gap. They stayed because of the game, not the paycheck."
    ],
    "quotes": [
      {
        "text": "I venture to say she's the best goalkeeper in America.",
        "cite": "Anson Dorrance on Marianne Rogers, as quoted in her Top 100 bio"
      }
    ],
    "featured": [
      "#96 Marianne Rogers (née Johnson)",
      "#25 Kristin Luckenbill",
      "#35 Jenni Branam",
      "#14 Mary Harvey, #18 Kim Wyant, #31 Amy Griffin (née Allman) (Theme 3 primary)"
    ],
    "reviewStatus": "decision",
    "quoteNote": "Quoted from the local Top 100 bio. The original publication of Dorrance's remark is not named there.",
    "editorialNotes": [
      "“Before any women's national team had played a match” rests on the first USWNT match date, August 18, 1985 (Wikipedia).",
      "Luckenbill and Branam are the data's suggested women's counterpoint for the WUSA fold era; neither has a full bio in the data, so the copy names them without career claims."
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
    "widthM": 2.3,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.73057,
    "dv": -0.68284,
    "nu": -0.68284,
    "nv": -0.73057,
    "pairLabel": "9/10",
    "badge": "NASL & TITLE IX BOOM",
    "title": "Stars Arrived, Americans Waited",
    "subtitle": "NASL · 1968–1984",
    "paragraphs": [
      "The NASL, which ran from 1968 to 1984, brought the world's stars to American stadiums, and American goalkeepers often watched from behind them. David Brcic spent seven seasons with the New York Cosmos but made just 21 starts, sitting behind Yasin Özdenak and Hubert Birkenmeier. Mike Ivanow was an established NASL keeper, yet his bio notes that playing time was always a fierce competition across the league. Still, the standard in front of them was high, and American keepers such as Arnie Mausser, Alan Mayer, and Bob Rigby built NASL careers of their own."
    ],
    "featured": [
      "#69 David Brcic (St. Louis → New York Cosmos)",
      "#68 Mike Ivanow (San Jose Earthquakes, Seattle Sounders)",
      "#13 Arnie Mausser (35 caps, Hall of Fame)",
      "#26 Alan Mayer",
      "#34 Bob Rigby (Philadelphia Atoms, New York Cosmos)",
      "#51 Shep Messing (New York Cosmos)"
    ],
    "reviewStatus": "quote",
    "quoteNote": "No quote proposed. Needs archive quote pull if Billy V wants a period voice: recommended search target, NASL-era coverage of American goalkeepers in Soccer America or local papers, 1975–1980.",
    "editorialNotes": [
      "Billy V's brief says there was very little American representation in the NASL goalkeeping department. No count of American vs. foreign NASL starting keepers was verified, so the copy uses individual cases instead of a statistic.",
      "NASL dates checked on Wikipedia."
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
    "widthM": 2.3,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 22,
    "du": 0.72464,
    "dv": -0.68913,
    "nu": 0.68913,
    "nv": 0.72464,
    "pairLabel": "9/10",
    "badge": "NASL & TITLE IX BOOM",
    "title": "A Late Start, a Fast Rise",
    "subtitle": "Title IX · 1972 and the First USWNT, 1985",
    "paragraphs": [
      "Title IX, signed on June 23, 1972, opened school doors for girls and women, but the women's national team started small. It played its first match on August 18, 1985, losing 1-0 to Italy in Jesolo, with players sewing the USA decal on their shirts the night before they flew. The goalkeepers on that first roster were Kim Wyant and Ruth Harker. Within a few years Mary Harvey was in goal for the 1991 World Cup champions, and American women keepers went on to set a world standard. As on the men's side, a high bar and a natural feel for the position sped the catch-up."
    ],
    "featured": [
      "#18 Kim Wyant (1985 roster goalkeeper, 12 caps 1985–1993)",
      "Ruth Harker (1985 roster goalkeeper; not in the Top 100)",
      "#14 Mary Harvey (1991 World Cup champion, Hall of Fame)",
      "#73 Joan Schockow (Cortland State, 1980 collegiate champion)"
    ],
    "reviewStatus": "ready",
    "editorialNotes": [
      "Title IX date checked on Wikipedia; first USWNT match and roster checked on Wikipedia's 1985 season page.",
      "“Went on to set a world standard” is interpretive. Billy V may prefer a concrete follow-up, such as the 1991 title.",
      "The brief says the USWNT was behind when it first started. The copy shows the modest start without claiming a ranking."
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
    "u": 33.4423,
    "v": -35.079,
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.9060747439316691,
    "dv": -0.42311799608284245,
    "nu": -0.42311799608284245,
    "nv": -0.9060747439316691,
    "pairLabel": "11/12",
    "badge": "WORLD CUP & OLYMPICS · PRE-NASL",
    "title": "They Could Not Beat Douglas",
    "subtitle": "World Cup & Olympics · Pre-NASL · 1924 and 1930",
    "paragraphs": [
      "The early American national teams traveled far and often lost heavily, but their goalkeepers kept earning praise. At the 1924 Olympics in Paris, Jimmy Douglas of the Newark Skeeters shut out Estonia 1-0. The team manager, George Collins, wrote that Estonia \"could not beat Douglas, who was playing a wonderful game.\" Douglas went on to the 1930 World Cup, where he recorded back-to-back shutouts against Belgium and Paraguay before a 6-1 semifinal loss to Argentina, in which he was hurt early and no substitutes were allowed."
    ],
    "quotes": [
      {
        "text": "It was nip and tuck all the way and Esthonia had the better of the game when it came to the fine points, but they could not beat Douglas, who was playing a wonderful game",
        "cite": "George Collins, U.S. team manager and Boston Daily Globe soccer editor, in his report on the May 25, 1924 match, as quoted by Michael Lewis, “A century ago: The untold story of the 1924 U.S. Olympic team,” Society for American Soccer History, September 25, 2024",
        "url": "https://www.ussoccerhistory.org/a-century-ago-the-untold-story-of-the-1924-u-s-olympic-team/"
      }
    ],
    "featured": [
      "#7 Jimmy Douglas (East Newark, New Jersey; 9 caps 1924–1930; Hall of Fame)"
    ],
    "reviewStatus": "quote",
    "quoteNote": "Collins was both manager and a reporter, so this is a first-hand report rather than an independent press verdict. For a 1930 newspaper quote, see the note.",
    "editorialNotes": [
      "Needs archive quote pull for 1930: no contemporary 1930 newspaper line praising Douglas was readable online in this pass. Recommended search target: New York Times and Boston Globe, July 14 and July 18, 1930 (after Belgium and Paraguay), and July 27, 1930 (after Argentina), via Newspapers.com or the Times archive.",
      "The Library of Congress Chronicling America search returned a 503 during this pass.",
      "Humble background: Douglas stayed an amateur early in his career, refusing payment (Wikipedia). His family tie: SASH says he was the grandson of a member of the ONT team that won the first American Cup in 1885."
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
    "u": 33.7614,
    "v": -38.884,
    "widthM": 2.2,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 24,
    "du": 0.905885212107831,
    "dv": -0.42353112764512346,
    "nu": 0.42353112764512346,
    "nv": 0.905885212107831,
    "pairLabel": "11/12",
    "badge": "WORLD CUP & OLYMPICS · PRE-NASL",
    "title": "Kept the Score as Low as It Was",
    "subtitle": "World Cup & Olympics · Pre-NASL · 1934",
    "paragraphs": [
      "Many early keepers came from ordinary working lives. Frank Borghi, raised in The Hill neighborhood of St. Louis, drove a funeral car, and later said, \"We all had jobs.\" Julius Hjulian, born in Eskilstuna, Sweden, worked for Pullman in Chicago and kept goal for the United States at the 1934 World Cup. In a 7-1 loss to host Italy, the New York Times reported that \"only the fine goal-tending of Julius Hjulian of Chicago kept the score as low as it was.\" In defeat, the goalkeeper was often the American singled out for praise."
    ],
    "quotes": [
      {
        "text": "only the fine goal-tending of Julius Hjulian of Chicago kept the score as low as it was.",
        "cite": "The New York Times, reporting the May 27, 1934 match, as quoted in Per Nguyen-Johansson, “Julius' journey,” July 10, 2017 (adapted from his book När bollen rullade vår väg)",
        "url": "https://nguyenjohansson.com/julius-journey/"
      },
      {
        "text": "We all had jobs. I drove a funeral car. We had a mailman on the team.",
        "cite": "Frank Borghi, quoted from STLToday.com (2011) in “Frank Borghi, U.S. Goalkeeper in a 1950 World Cup Stunner, Dies at 89,” The New York Times, February 2015",
        "url": "https://web.archive.org/web/20150216222552/http://www.nytimes.com/2015/02/05/sports/soccer/frank-borghi-us-goalkeeper-in-a-1950-world-cup-stunner-dies-at-89.html"
      }
    ],
    "featured": [
      "#54 Julius Hjulian (Eskilstuna, Sweden / Chicago; 2 caps in 1934)",
      "#11 Frank Borghi"
    ],
    "reviewStatus": "quote",
    "quoteNote": "The Hjulian line is secondhand: the original Times page was not opened. Recommended check: New York Times, May 28, 1934.",
    "editorialNotes": [
      "Hjulian is also a Born Elsewhere keeper (Theme 2 primary).",
      "The 1934 U.S. team first beat Mexico 4-2 in a qualifier in Rome, then lost 7-1 to Italy (Wikipedia, Julius Hjulian)."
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
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.00591,
    "dv": 0.99998,
    "nu": 0.99998,
    "nv": -0.00591,
    "pairLabel": "17/18",
    "badge": "WORLD CUP & OLYMPICS · 1950–1956",
    "title": "Borghi Holds England",
    "subtitle": "World Cup & Olympics · Pre-NASL · 1950",
    "paragraphs": [
      "At the 1950 World Cup in Brazil, the United States beat England 1-0 in Belo Horizonte, one of the great upsets in World Cup history. Frank Borghi was in goal. Within ninety seconds he pushed aside a Roy Bentley shot, and late in the game he lunged to his right to palm away a downward header. Brazilian spectators carried him off the field. Borghi had started in baseball, served as a medic in World War II, and played for St. Louis Simpkins-Ford. Teammate Walter Bahr later called him \"an outstanding goalkeeper.\""
    ],
    "quotes": [
      {
        "text": "Frank was one of the nicest people you'd want to meet, and he was an outstanding goalkeeper.",
        "cite": "Walter Bahr, quoted by Grant Wahl, “Walter Bahr's memories of late 1950 World Cup teammate Frank Borghi,” Sports Illustrated, February 3, 2015",
        "url": "https://www.si.com/soccer/2015/02/03/frank-borghi-walter-bahr-1950-usa-world-cup"
      }
    ],
    "featured": [
      "#11 Frank Borghi (St. Louis; 9 caps 1949–1954; Hall of Fame)",
      "#90 Gino Gardassanich (1950 roster replacement for Joe Silovsky; never capped)",
      "Room 4 lists Borghi vs England as its No. 5 greatest game"
    ],
    "reviewStatus": "quote",
    "quoteNote": "This is a 2015 recollection, not a 1950 newspaper report. Needs archive quote pull for a contemporary 1950 line: recommended search target, St. Louis Post-Dispatch and New York Times, June 30, 1950.",
    "editorialNotes": [
      "Match details from Wikipedia's match article and the NYT obituary (archived copy).",
      "Borghi is Theme 8 primary (Hotbed Cities & States) and cross-tagged to World Cup & Olympic Moments."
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
    "widthM": 2.2,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": -0.00342,
    "dv": 0.99999,
    "nu": -0.99999,
    "nv": -0.00342,
    "pairLabel": "17/18",
    "badge": "WORLD CUP & OLYMPICS · 1950–1956",
    "title": "Hard Scores, Lasting Respect",
    "subtitle": "World Cup & Olympics · Pre-NASL · 1952–1956",
    "paragraphs": [
      "The postwar years brought hard scorelines. The United States lost 8-0 to Italy at the 1952 Olympics, with St. Louis keeper Bob Burkard in goal, and Don Malinowski was named a backup on that squad. In 1954 World Cup qualifying, Malinowski started the second match against Mexico and, his bio says, earned much praise in the 3-1 loss. In August 1949, Bill Graham had written in the Brooklyn Eagle that goalkeeper was \"the one position that America could formerly challenge the world to produce a better.\" The results were harsh; the respect for the position endured."
    ],
    "quotes": [
      {
        "text": "For the first time in many years there is doubt about the goalie who will cop the place on the team. Walter Romanowicz of Ponta Delgada F.C. of Fall River is the first selection but can't get away from business. This is the one position that America could formerly challenge the world to produce a better.",
        "cite": "Bill Graham, Brooklyn Eagle, August 1949, as quoted in the Top 100 bio of Walter Romanowicz (#87)"
      }
    ],
    "featured": [
      "#47 Bob Burkard (St. Louis; 1952 Olympics)",
      "#85 Don Malinowski (Harmarville; 4 caps 1954–1955)",
      "#87 Walter Romanowicz (Fall River; 1947 caps)"
    ],
    "reviewStatus": "quote",
    "quoteNote": "Local bio source only. Needs archive quote pull for praise of the 1952 or 1956 Olympic keepers: recommended search target, St. Louis newspapers for Burkard after July 16, 1952, and 1956 Olympic reports naming the U.S. goalkeeper.",
    "editorialNotes": [
      "Burkard as the 1952 Olympic goalkeeper and the 8-0 score: Wikipedia (Bob Burkard) and his Top 100 bio.",
      "The 1956 Olympic goalkeeper was not verified in this pass, so none is named.",
      "Graham quote repeats the one on #4. If both stay, consider using the full passage here and the short line on #4."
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
    "widthM": 1.82,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": -20,
    "du": 0.0023,
    "dv": 1,
    "nu": 1,
    "nv": -0.0023,
    "pairLabel": "19/20",
    "badge": "WORLD CUP & OLYMPICS · MODERN ERA",
    "title": "Finals Won in Goal",
    "subtitle": "World Cup & Olympics · Women · 1991–2024",
    "paragraphs": [
      "The women's game gave American goalkeepers a world stage. Mary Harvey was in goal when the United States beat Norway 2-1 in the 1991 Women's World Cup final. In the 1999 final at the Rose Bowl, Briana Scurry saved Liu Ying's penalty as the Americans beat China 5-4 on penalties after a 0-0 draw. Hope Solo made a late save to deny Mana Iwabuchi as the United States beat Japan 2-1 in the 2012 Olympic final. Alyssa Naeher started the 1-0 win over Brazil in the 2024 Olympic final. Four finals, four keepers, one standard."
    ],
    "featured": [
      "#14 Mary Harvey (1991)",
      "#4 Briana Scurry (1999; also 2004 Olympic final)",
      "#2 Hope Stevens (née Solo) (2012 Olympic final; 2011 and 2015 World Cups)",
      "#10 Alyssa Naeher (2019 World Cup semifinal; 2024 Olympic final)"
    ],
    "reviewStatus": "ready",
    "quoteNote": "No quote proposed. Room 4 research records Tony DiCicco after the 1999 semifinal vs Brazil: “Briana just took over.” Consider it if a quote is wanted.",
    "editorialNotes": [
      "1999 direction note, confirmed by Billy V on Dec 24, 2026: Scurry dives to her left, and Liu Ying's shot goes to the shooter's right (the same side of the goal). Liu Ying is female, so use “her” if the kick is described.",
      "1991 and 2024 lineups checked on Wikipedia; 2012 final from BBC Sport, August 9, 2012."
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
    "widthM": 2.12,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 22,
    "du": 0.00173,
    "dv": 1,
    "nu": -1,
    "nv": 0.00173,
    "pairLabel": "19/20",
    "badge": "WORLD CUP & OLYMPICS · MODERN ERA",
    "title": "Back on the World's Stage",
    "subtitle": "World Cup & Olympics · Men · 1990–2014",
    "paragraphs": [
      "The men's return to the World Cup began in 1990, with Tony Meola in goal, and in 1994 Meola was in net for the 2-1 win over Colombia, the first U.S. World Cup win since 1950. In 2002, Brad Friedel saved a penalty against South Korea. In 2010, Tim Howard won Man of the Match in the 1-1 draw with England. In 2014, Howard made 15 saves against Belgium in a 2-1 extra-time loss, a World Cup record performance. Kasey Keller and Brad Guzan carried the position between and beyond them."
    ],
    "featured": [
      "#8 Tony Meola (1990, 1994)",
      "#1 Brad Friedel (2002)",
      "#3 Tim Howard (2010, 2014)",
      "#5 Kasey Keller (1998 Gold Cup semifinal vs Brazil, 10 saves; 2006 World Cup)",
      "#9 Brad Guzan"
    ],
    "reviewStatus": "decision",
    "editorialNotes": [
      "Meola is listed as a goalkeeper on the 1990 World Cup squad (Wikipedia squads page); the copy says “with Tony Meola in goal,” so confirm he started if that wording is kept.",
      "Howard save count: 15 saves vs. Belgium (2014), per Billy V's explicit decision.",
      "Billy V said there is a lot here he doesn't want condensed. If so, split women across 17/18 and 19/20 instead, or give 19/20 a second panel per face."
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
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": 0.0028,
    "dv": 1,
    "nu": 1,
    "nv": -0.0028,
    "pairLabel": "21/22",
    "badge": "THE GOLDEN ERA · CAMPS & FEDERATION",
    "title": "Camps Built for Keepers",
    "subtitle": "Golden Era · Goalkeeper Camps",
    "paragraphs": [
      "By the late 1970s, American goalkeepers finally had places built just for them. In 1977, Joe Machnik started the No. 1 Goalkeeper's Camp, described as the first camp in the nation dedicated exclusively to goalkeepers, with 39 goalkeepers from thirteen states in its first week. In 1982, Tony DiCicco founded SoccerPlus Goalkeeper School, starting with a weekend clinic in Uncasville, Connecticut. The No. 1 alumni list includes Dave Vanole, Mark Dodd, Tony Meola, Brad Friedel, Briana Scurry, and MLS keepers Kevin Hartman, Joe Cannon, Nick Rimando, Matt Reis, and Jon Busch."
    ],
    "featured": [
      "Joe Machnik and the No. 1 Goalkeeper's Camp (1977)",
      "Tony DiCicco and SoccerPlus Goalkeeper School (1982)",
      "Alumni named by No. 1: Vanole, Dodd, Meola, Friedel, Scurry, Hartman, Cannon, Rimando, Reis, Busch"
    ],
    "reviewStatus": "ready",
    "editorialNotes": [
      "Camp dates: No. 1 camp site and University of Utah Health (Dec 10, 2025) for 1977; Soccer Parenting Association bio for SoccerPlus in 1982.",
      "The camp site spells it “Brianna Scurry”; the archive uses Briana Scurry."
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
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": -0.00626,
    "dv": 0.99998,
    "nu": -0.99998,
    "nv": -0.00626,
    "pairLabel": "21/22",
    "badge": "THE GOLDEN ERA · CAMPS & FEDERATION",
    "title": "A Director for Goalkeepers",
    "subtitle": "Golden Era · 1988–2013 · Federation Investment",
    "paragraphs": [
      "The federation's own investment followed. Peter Mellor worked with U.S. Soccer on a per diem basis from 1990, then in 1997 became its full-time goalkeeping director, the only one in the federation's history. He built a goalkeeping license for coaches and worked to put the right goalkeepers in the right places. The Golden Era in this archive runs from 1988 to 2013, from Tony Meola's first senior caps through Nicole Barnhart's last. Mellor stepped down in 2005, and the full-time director's role was not replaced."
    ],
    "quotes": [
      {
        "text": "We had it going, it was boiling. We were getting coaching education out and that's the key.",
        "cite": "Peter Mellor",
        "url": "https://www.topdrawersoccer.com/club-soccer-articles/ussf-struggles-to-maintain-gk-dominance_aid47628"
      }
    ],
    "featured": [
      "#8 Tony Meola (bookend, 1988)",
      "#12 Nicole Barnhart (bookend, 2013)",
      "#5 Kasey Keller, #1 Brad Friedel, #3 Tim Howard, #4 Briana Scurry, #2 Hope Stevens (née Solo)"
    ],
    "reviewStatus": "ready",
    "editorialNotes": [
      "Golden Era span 1988–2013 is from americanArchive.json.",
      "Mellor facts from Billy V's TopDrawerSoccer article.",
      "Machnik was goalkeeper coach for the 1990 U.S. World Cup team (University of Utah Health), a possible bridge between camps and the national team."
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
    "u": 37.01,
    "v": -7.5916,
    "widthM": 1.98,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 22,
    "du": -0.08523,
    "dv": 0.99636,
    "nu": 0.99636,
    "nv": 0.08523,
    "pairLabel": "23/24",
    "badge": "UNCAPPED STANDOUTS",
    "title": "Great Without a Cap",
    "subtitle": "Uncapped Standouts · Early Eras",
    "paragraphs": [
      "A cap is not the only measure of a goalkeeper. 28 of the Top 100 have zero senior national-team caps. Peter Renzulli, ranked sixth all-time and a National Soccer Hall of Fame inductee, kept goal for New York clubs from St. George's to the New York Giants without a senior cap. Dennis Shay kept goal for the Fall River Rovers in the late 1880s and early 1890s. Stanley Chesney, another Hall of Fame inductee, played for the New York Americans from 1931 to 1944. Gil Schuerholz won league titles into his late thirties, still uncapped."
    ],
    "featured": [
      "#6 Peter Renzulli",
      "#43 Dennis Shay",
      "#40 Stanley Chesney",
      "#78 Gil Schuerholz"
    ],
    "reviewStatus": "ready",
    "editorialNotes": [
      "28 uncapped is the count in americanArchive.json (12 primary + 16 cross-tagged in Theme 6).",
      "Shep Messing is cross-tagged here but his caps field reads 0 with years 1972-1972, so he is not described as uncapped."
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
    "u": 39.6081,
    "v": -4.7031,
    "widthM": 2,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 32,
    "du": -0.54342,
    "dv": 0.83946,
    "nu": -0.83946,
    "nv": -0.54342,
    "pairLabel": "23/24",
    "badge": "UNCAPPED STANDOUTS",
    "title": "Stars Beyond the National Team",
    "subtitle": "Uncapped Standouts · Modern Era",
    "paragraphs": [
      "The uncapped story continues in the modern game. Shelley Finger won four national championships at North Carolina and later played in Germany and in WUSA. Michelle Betos scored a 95th-minute equalizer for the Portland Thorns in 2015, the first goal ever scored by a goalkeeper in the NWSL, and was named NWSL Goalkeeper of the Year that season. Tim Melia played for Sporting Kansas City from 2014 to 2024, and Steve Clark played for Columbus, D.C. United, Portland, and Houston. None of them earned a senior cap, and all of them belong in the Top 100."
    ],
    "quotes": [
      {
        "text": "That save (by Finger) was the best I've ever seen.",
        "cite": "Frank Mateus, Rockford coach, as quoted in the Top 100 bio of Shelley Finger (#79)"
      }
    ],
    "featured": [
      "#79 Shelley Finger",
      "#71 Michelle Betos",
      "#62 Tim Melia",
      "#63 Steve Clark",
      "#74 Jen Grissinger (née Renola), #76 Valerie Henderson, #77 Katie Fraine, #80 Dan Kennedy"
    ],
    "reviewStatus": "ready",
    "quoteNote": "Local bio source only; original publication not named.",
    "editorialNotes": [
      "Betos facts from her Top 100 bio.",
      "Finger's bio says her senior class at UNC went 97-1-1 over four years and that she won four national championships."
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
    "u": 30.9507,
    "v": -10.1557,
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": -0.99986,
    "dv": 0.01666,
    "nu": 0.01666,
    "nv": 0.99986,
    "pairLabel": "27/28",
    "badge": "HOMETOWN HEROES",
    "title": "Playing Where They Grew Up",
    "subtitle": "Hometown Heroes · Club & College · Earlier Eras",
    "paragraphs": [
      "Some keepers stayed close to home. Don Malinowski spent nearly all of 1950 to 1962 with his hometown Harmarville Hurricanes, winning the National Challenge Cup in 1952 and 1956, and his bio calls him a real hometown hero. Walter Romanowicz played for Ponta Delgada in Fall River and won the National Challenge Cup in 1947. Winston DuBose, born in Orlando, played college soccer at Florida Technological University, now UCF, in Orlando. Marcus Hahnemann grew up in the Seattle area, played at Seattle Pacific, and later returned to Seattle Sounders FC."
    ],
    "featured": [
      "#85 Don Malinowski (Harmarville)",
      "#87 Walter Romanowicz (Fall River)",
      "#15 Winston DuBose (Orlando)",
      "#16 Marcus Hahnemann (Seattle area)",
      "#56 Hank Noga (Fall River Ponta Delgada)"
    ],
    "reviewStatus": "ready",
    "editorialNotes": [
      "Romanowicz's bio says that ahead of the 1950 match against England he, not Borghi, was first requested for the national team but could not get away from business.",
      "Theme 7 has 9 primary and 20 cross-tagged keepers."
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
    "u": 29.106,
    "v": -6.8245,
    "widthM": 2.12,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": -0.99986,
    "dv": 0.01666,
    "nu": -0.01666,
    "nv": -0.99986,
    "pairLabel": "27/28",
    "badge": "HOMETOWN HEROES",
    "title": "Home Is Where the Gloves Are",
    "subtitle": "Hometown Heroes · Club & College · Modern Era",
    "paragraphs": [
      "The hometown thread runs into the present. Casey Murphy was raised in Bridgewater, New Jersey, and played college soccer at Rutgers, in her home state. Bob Rigby went from Ridley Park, Pennsylvania, to East Stroudsburg and then the Philadelphia Atoms. Matt Freese, from Wayne, Pennsylvania, came up through the Philadelphia Union before moving to New York City FC. Bill Hamid went from Annandale, Virginia, to D.C. United. Claudia Dickey, from Charlotte, played at North Carolina. Club or college, each kept a tie to the place that raised them."
    ],
    "featured": [
      "#57 Casey Murphy",
      "#34 Bob Rigby",
      "#99 Matt Freese",
      "#60 Bill Hamid (cross-tag; primary Born Elsewhere)",
      "#65 Claudia Dickey"
    ],
    "reviewStatus": "decision",
    "editorialNotes": [
      "Rigby's hometown tie is the data's provisional suggestion (Ridley Park → East Stroudsburg → Philadelphia Atoms); his placement evidence field is empty, so confirm the college and club locations.",
      "Dickey's hometown tie is the data's suggestion (Charlotte → UNC); confirm.",
      "Hamid moved to Theme 2 in v2 but stays cross-tagged here."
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
    "widthM": 2.08,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 20,
    "du": -0.99936,
    "dv": -0.0358,
    "nu": -0.0358,
    "nv": 0.99936,
    "pairLabel": "29/30",
    "badge": "HOTBED CITIES & STATES",
    "title": "St. Louis and Fall River",
    "subtitle": "Hotbed Cities & States · Cities",
    "paragraphs": [
      "Some places produced goalkeepers again and again. All six Missouri keepers in the Top 100 are from St. Louis: Frank Borghi, Bob Burkard, David Brcic, Joe Willis, Charley La Barge, and Johnny Hamm. Five of the seven Massachusetts keepers are tied to Fall River: Jack Albin, Dennis Shay, Johnny Reder, Walter Romanowicz, and Hank Noga. Chicago adds Joe Silovsky, who spent 15 seasons with Sparta Garden City, and Gino Gardassanich of the Chicago Slovaks. These cities built clubs, cups, and crowds that kept producing keepers across decades."
    ],
    "featured": [
      "St. Louis: #11 Borghi, #47 Burkard, #69 Brcic, #83 Willis, #86 La Barge, #100 Hamm",
      "Fall River: #92 Albin, #43 Shay, #88 Reder, #87 Romanowicz, #56 Noga",
      "Chicago: #72 Silovsky, #90 Gardassanich"
    ],
    "reviewStatus": "ready",
    "quoteNote": "No quote proposed. Local bios carry period praise for Fall River's Jack Albin (The Evening Herald, 1917) and St. Louis's Johnny Hamm (St. Louis Globe-Democrat, 1928 and 1931).",
    "editorialNotes": [
      "Counts computed from the hometown and state fields in americanArchive.json and match the Theme 8 note: St. Louis (6/6 in MO) and Fall River (5/7 in MA).",
      "Joe Willis (#83) flag: the v2 fact hook says “knocking on the door,” while the original bio says “banging on the door.” Use the bio wording if he is quoted.",
      "Reder (#88) was born in Lublin, Poland, and settled in Fall River."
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
    "widthM": 2.12,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 22,
    "du": -0.99978,
    "dv": 0.02094,
    "nu": -0.02094,
    "nv": -0.99978,
    "pairLabel": "29/30",
    "badge": "HOTBED CITIES & STATES",
    "title": "Four States, 45 Keepers",
    "subtitle": "Hotbed Cities & States · States",
    "paragraphs": [
      "Across the Top 100, 45 of the 100 keepers come from four states: New York with 12, and New Jersey, Pennsylvania, and California with 11 each. New Jersey gave the game Jimmy Douglas of East Newark, Tony Meola of Kearny, and Tim Howard of North Brunswick. Pennsylvania includes Philadelphia keepers Ray Voltz and Bob Denton. New York includes Peter Renzulli. California's 11 include Mary Harvey of Palo Alto and Jeff Duback of La Jolla. The hotbeds shifted over time, but the pattern held: strong local soccer kept producing strong goalkeepers."
    ],
    "featured": [
      "New York (12), New Jersey (11), Pennsylvania (11), California (11)",
      "#7 Douglas, #8 Meola, #3 Howard (New Jersey)",
      "#82 Voltz, #95 Denton (Philadelphia)",
      "#6 Renzulli (New York)"
    ],
    "reviewStatus": "ready",
    "editorialNotes": [
      "State counts computed from stateOrCountry in americanArchive.json; the Theme 8 opposing note gives the same 45.",
      "Room 2 maps the wider encyclopedia (525 keepers, 284 mapped hometowns). Its state leaders differ because it counts a larger set: California 57, New Jersey 25, New York 21, Illinois 19. Don't mix the two counts on one panel.",
      "California keepers named in the copy: #14 Mary Harvey (Palo Alto) and #64 Jeff Duback (La Jolla)."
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
    "u": 17.0614,
    "v": -6.6964,
    "widthM": 2.2,
    "depthM": 0.26,
    "heightM": 2.976,
    "bendDeg": 16,
    "du": -0.95111,
    "dv": 0.30885,
    "nu": 0.30885,
    "nv": 0.95111,
    "dualSided": true,
    "pairLabel": "31",
    "badge": "EXIT · CLOSING BEAT",
    "title": "The Next Pair of Gloves",
    "subtitle": "Exit · Thank You for Walking the Archive",
    "paragraphs": [
      "From mill towns and immigrant clubs to World Cup finals, American goalkeepers kept finding a way to belong in goal. The story keeps going, and so does this archive. Step into the rooms beside the path to explore the Big Tournament, the hometown map, the Top 100 and Top 15 by year, and the games that made these keepers famous. Then carry the question Steve Holroyd left us, what do we do well that the rest of the world doesn't, into the rest of the Hall."
    ],
    "reviewStatus": "decision",
    "editorialNotes": [
      "Proposed closing beat for #31 (lone red exit monolith at the faded runner tail). Billy V decides the final closing line and room names.",
      "Archive side rooms: Room 1 (The Big Tournament), Room 2 (Where They're From), Room 3 (The Top 100 & Top 15 / Year), Room 4 (The Games That Made Them)."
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

/** Flush-wall glass cases: the six empty J1-J6 national-team jersey shadow boxes were removed
 *  (Billy approved, t1011s4327) once Room 4 became the US NT goalkeeper jersey gallery. Remaining:
 *  Joe Machnik educational binder vitrines. Alternates J7 / J8 are intentionally not placed.
 *  Every case is an empty forthcoming display: no jersey, binder, name, year or quote is shown. */
export const ARCHIVE_GLASS_CASES: readonly ArchiveGlassCaseSpec[] = [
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
