import * as THREE from "three";

/**
 * Standalone museum posters for two foundational American milestones that were
 * promoted out of Foundations into their own framed wall exhibits inside the
 * Research Library:
 *   1. Title IX (1972)
 *   2. Dallas Sting Women's Youth Teams (1973–1984)
 */

export type MilestonePosterId = "titleIx" | "dallasSting";

type Pt = { x: number; z: number };

export interface MilestoneSpec {
  id: MilestonePosterId;
  kicker: string;
  title: string;
  subtitle: string;
  years: string;
  stats: { value: string; label: string }[];
  body: string[];
  calloutTitle?: string;
  calloutText?: string;
}

export const MILESTONE_SPECS: Record<MilestonePosterId, MilestoneSpec> = {
  titleIx: {
    id: "titleIx",
    kicker: "Federal Landmark · United States",
    title: "Title IX",
    subtitle: "The 37-word federal statute that opened American schools, colleges, and playing fields to generations of girls and women.",
    years: "United States · Enacted June 23, 1972",
    stats: [
      { value: "1972", label: "Signed into U.S. federal law" },
      { value: "37 Words", label: "Core anti-discrimination mandate" },
      { value: "NCAA & Schools", label: "Transformed youth & collegiate pathways" },
    ],
    body: [
      "Title IX is a United States federal civil rights law passed as part of the Education Amendments of 1972. Its core mandate is just thirty-seven words long: no person in the United States shall, on the basis of sex, be excluded from participation in, be denied the benefits of, or be subjected to discrimination under any education program or activity receiving federal financial assistance.",
      "Though written to cover all federally funded education programs, Title IX reshaped women's athletics on a scale never seen before. High schools and universities across the country were required to expand athletic opportunities, scholarships, coaching, and facilities for girls and women.",
      "In soccer, that structural shift created a nationwide developmental pipeline almost overnight. Collegiate programs proliferated through the late 1970s and 1980s, giving young players regular high-level competition, dedicated goalkeeper training, and a clear route to the national team.",
      "Many of the American goalkeepers honored in this Hall of Fame came directly through the high school and college programs that Title IX made possible — turning the United States into a lasting powerhouse in women's football.",
    ],
    calloutTitle: "The Statutory Text (1972)",
    calloutText:
      "“No person in the United States shall, on the basis of sex, be excluded from participation in, be denied the benefits of, or be subjected to discrimination under any education program or activity receiving Federal financial assistance.”",
  },
  dallasSting: {
    id: "dallasSting",
    kicker: "American Trailblazers · Dallas, Texas",
    title: "Dallas Sting Women's Youth Teams",
    subtitle: "America's first all-girls soccer club — and the teenagers who carried the United States onto the international stage before the USWNT existed.",
    years: "Dallas, Texas · Founded 1973",
    stats: [
      { value: "1973", label: "Founded by coach Bill Kinder" },
      { value: "1980", label: "1st U.S. girls' youth national champions" },
      { value: "1984", label: "Won Xi'an International Tournament in China" },
    ],
    body: [
      "The Dallas Sting was founded in 1973 by coach Bill Kinder in the Dallas area. Growing out of a new High School Girls Soccer League, it became the first all-girls soccer club in the United States, expanding to field teams across every youth age group from under-11 through under-19.",
      "Years before the first official U.S. Women's National Team was formed in 1985, the Sting under-19 side served as America's primary international representative in women's soccer. In 1976 they became the first girls' or women's team to travel outside the United States, facing Mexico's national champion in Mexico City; in 1977 they became the first American girls' team to compete in Europe, reaching the final of Sweden's prestigious Gothia Cup.",
      "In 1980, the Sting under-19s captured the first-ever U.S. girls' youth national championship. Four years later, in October 1984, they represented the United States at the Xi'an International Women's Football Tournament in China — defeating Italy 3–2 in the semifinal before beating Australia 1–0 in the final on a second-half goal by captain Toni Catchings, becoming the first American team, male or female, to win a major international soccer tournament.",
      "Two Sting players, Carla Werden Overbeck and Tracey Bates-Leone, went on to represent the United States at the inaugural FIFA Women's World Cup in 1991.",
    ],
    calloutTitle: "In Goal: Kasey Jones Parker",
    calloutText:
      "At the 1984 Xi'an International Women's Football Tournament in China, Dallas Sting goalkeeper Kasey Jones Parker anchored the team's run past Italy and Australia and was named the tournament's Most Valuable Player.",
  },
};

function wrapLines(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
): number {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, cy);
      line = w;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) {
    g.fillText(line, x, cy);
    cy += lineH;
  }
  return cy;
}

function drawTitleIxPosterTexture(garbage: { maps: Set<THREE.Texture> }): THREE.CanvasTexture {
  const W = 1024;
  const H = 1430;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const SER = '"EB Garamond", Georgia, serif';

  // Warm archival cream-parchment ground with deep forest-green header band
  g.fillStyle = "#f2ead9";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#263c30";
  g.fillRect(36, 36, W - 72, 410);

  // Double brass border
  g.strokeStyle = "#b89254";
  g.lineWidth = 4;
  g.strokeRect(36, 36, W - 72, H - 72);
  g.strokeStyle = "rgba(184, 146, 84, 0.45)";
  g.lineWidth = 2;
  g.strokeRect(50, 50, W - 100, H - 100);

  const L = 92;
  const maxW = W - 184;
  g.textAlign = "left";

  // Header content
  g.fillStyle = "#e6c37d";
  g.font = "700 38px " + F;
  g.fillText("UNITED STATES  ·  JUNE 23, 1972", L, 128);
  g.fillStyle = "#d97a2b";
  g.fillRect(L, 148, 110, 7);

  g.fillStyle = "#faf4e8";
  g.font = "700 164px " + SER;
  g.fillText("Title IX", L, 316);
  g.fillStyle = "#d7e2d8";
  g.font = "500 42px " + F;
  g.fillText("EDUCATION AMENDMENTS OF 1972", L, 392);

  // Quoted 37-word statutory text
  g.fillStyle = "#e8dcc4";
  g.fillRect(L, 500, maxW, 332);
  g.fillStyle = "#263c30";
  g.fillRect(L, 500, 10, 332);

  g.fillStyle = "#261b14";
  g.font = "italic 38px " + SER;
  wrapLines(
    g,
    "“No person in the United States shall, on the basis of sex, be excluded from participation in, be denied the benefits of, or be subjected to discrimination under any education program or activity receiving Federal financial assistance.”",
    L + 36,
    562,
    maxW - 60,
    50,
  );

  // Summary paragraph
  g.fillStyle = "#36281e";
  g.font = "400 38px " + SER;
  wrapLines(
    g,
    "By opening high school and collegiate athletics to girls and women nationwide, Title IX built the college soccer pipeline that developed generations of American players and Hall of Fame goalkeepers.",
    L,
    914,
    maxW,
    54,
  );

  // Footer
  g.strokeStyle = "rgba(38, 60, 48, 0.28)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(L, H - 170);
  g.lineTo(W - L, H - 170);
  g.stroke();

  g.fillStyle = "#263c30";
  g.font = "700 40px " + F;
  g.fillText("CLICK OR PRESS ENTER TO READ", L, H - 102);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);
  return tex;
}

// Shape of Texas (Census 10m boundary, Lambert conformal conic projection, simplified),
// normalized to its bounding box: [x, y] with y down. Dallas marked at its true position.
const TEXAS_OUTLINE: ReadonlyArray<readonly [number, number]> = [[0.2844,0.0],[0.504,0.0033],[0.504,0.1853],[0.5254,0.2015],[0.5485,0.2023],[0.5495,0.1949],[0.5637,0.2174],[0.6041,0.2218],[0.6162,0.2312],[0.644,0.2221],[0.6548,0.2475],[0.6778,0.2369],[0.6938,0.2521],[0.7109,0.243],[0.7178,0.2615],[0.7321,0.2383],[0.7439,0.2504],[0.7573,0.2436],[0.7744,0.262],[0.79,0.2479],[0.8304,0.2372],[0.8533,0.2418],[0.8577,0.2335],[0.9216,0.2688],[0.9475,0.2674],[0.9553,0.4132],[0.9729,0.4325],[0.9724,0.4491],[1.0,0.5013],[0.9854,0.5476],[0.9909,0.5918],[0.9745,0.6179],[0.9823,0.6286],[0.9593,0.6329],[0.8653,0.7108],[0.7917,0.7557],[0.741,0.8051],[0.7133,0.8767],[0.733,0.9768],[0.7177,0.992],[0.7162,1.0],[0.6935,0.9835],[0.6492,0.9811],[0.6006,0.9532],[0.5778,0.9501],[0.5481,0.8914],[0.5427,0.8406],[0.5136,0.8187],[0.5093,0.8016],[0.4808,0.7732],[0.4512,0.6966],[0.4062,0.6568],[0.3942,0.6345],[0.3218,0.6233],[0.3188,0.6322],[0.2967,0.634],[0.2785,0.6835],[0.2603,0.7039],[0.236,0.6978],[0.1538,0.6388],[0.1254,0.547],[0.0901,0.5217],[0.0006,0.4219],[0.0027,0.4094],[0.2717,0.4218],[0.2844,0.0]];
const TEXAS_DALLAS: readonly [number, number] = [0.7446, 0.3488];
const TEXAS_ASPECT = 1.04786; // width / height

function drawTexasShape(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  fill: string,
  stroke: string,
  lineW: number,
  star: string,
) {
  const h = w / TEXAS_ASPECT;
  g.save();
  g.beginPath();
  TEXAS_OUTLINE.forEach(([px, py], i) => {
    const X = x + px * w;
    const Y = y + py * h;
    if (i === 0) g.moveTo(X, Y);
    else g.lineTo(X, Y);
  });
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineJoin = "round";
  g.strokeStyle = stroke;
  g.lineWidth = lineW;
  g.stroke();
  // Five-point star marking Dallas
  const cx = x + TEXAS_DALLAS[0] * w;
  const cy = y + TEXAS_DALLAS[1] * h;
  const R = w * 0.062;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? R : R * 0.42;
    const X = cx + Math.cos(a) * rr;
    const Y = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(X, Y);
    else g.lineTo(X, Y);
  }
  g.closePath();
  g.fillStyle = star;
  g.fill();
  g.restore();
}

function drawDallasStingPosterTexture(garbage: { maps: Set<THREE.Texture> }): THREE.CanvasTexture {
  const W = 1024;
  const H = 1430;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const SER = '"EB Garamond", Georgia, serif';

  // Warm parchment ground with rich navy-and-terracotta vintage tournament header
  g.fillStyle = "#f2ead9";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#233044";
  g.fillRect(36, 36, W - 72, 430);
  g.fillStyle = "#b84c27";
  g.fillRect(36, 446, W - 72, 22);

  g.strokeStyle = "#b89254";
  g.lineWidth = 4;
  g.strokeRect(36, 36, W - 72, H - 72);
  g.strokeStyle = "rgba(184, 146, 84, 0.45)";
  g.lineWidth = 2;
  g.strokeRect(50, 50, W - 100, H - 100);

  const L = 92;
  const maxW = W - 184;
  g.textAlign = "left";

  g.fillStyle = "#f0c27b";
  g.font = "700 38px " + F;
  g.fillText("DALLAS, TEXAS  ·  FOUNDED 1973", L, 124);

  g.fillStyle = "#faf4e8";
  g.font = "700 128px " + SER;
  g.fillText("Dallas Sting", L, 260);
  g.fillStyle = "#d9e1eb";
  // Fit the subtitle inside the header with a right margin matching the left margin (L),
  // whatever font actually renders (Barlow Condensed may not be loaded yet).
  const subText = "WOMEN’S YOUTH TEAMS  ·  1973–1984";
  const subMaxW = W - 2 * L;
  let subSize = 48;
  g.font = "600 " + subSize + "px " + F;
  while (subSize > 20 && g.measureText(subText).width > subMaxW) {
    subSize -= 0.5;
    g.font = "600 " + subSize + "px " + F;
  }
  g.fillText(subText, L, 344);
  g.fillStyle = "#f0c27b";
  g.font = "500 36px " + F;
  g.fillText("AMERICA’S FIRST ALL-GIRLS SOCCER CLUB", L, 404);

  drawTexasShape(g, 778, 96, 172, "#b84c27", "#f0c27b", 3.5, "#faf4e8");

  // Milestone timeline list
  const items: [string, string][] = [
    ["1976", "First U.S. girls’ team to tour abroad (Mexico City)"],
    ["1977", "First U.S. girls’ team in Europe — Gothia Cup final"],
    ["1980", "Won first-ever U.S. girls’ youth national title"],
    ["1984", "Won Xi’an Int’l Tournament in China (1–0 vs. Australia)"],
  ];
  let y = 548;
  for (const [yr, desc] of items) {
    g.fillStyle = "#b84c27";
    g.fillRect(L, y - 38, 108, 48);
    g.fillStyle = "#faf4e8";
    g.font = "700 38px " + F;
    g.textAlign = "center";
    g.fillText(yr, L + 54, y - 2);
    g.textAlign = "left";
    g.fillStyle = "#261b14";
    g.font = "500 35px " + SER;
    wrapLines(g, desc, L + 130, y - 4, maxW - 130, 44);
    y += 116;
  }

  // Goalkeeper MVP callout strip
  g.fillStyle = "#e8dcc4";
  g.fillRect(L, 1028, maxW, 178);
  g.fillStyle = "#233044";
  g.fillRect(L, 1028, 10, 178);
  g.fillStyle = "#9c4020";
  g.font = "700 34px " + F;
  g.fillText("1984 XI’AN TOURNAMENT MVP IN GOAL", L + 34, 1082);
  g.fillStyle = "#261b14";
  g.font = "400 34px " + SER;
  wrapLines(g, "Goalkeeper Kasey Jones Parker earned MVP honors as Sting became the first U.S. team to win a major international tournament.", L + 34, 1134, maxW - 56, 44);

  // Footer
  g.strokeStyle = "rgba(35, 48, 68, 0.28)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(L, H - 170);
  g.lineTo(W - L, H - 170);
  g.stroke();

  g.fillStyle = "#233044";
  g.font = "700 40px " + F;
  g.fillText("CLICK OR PRESS ENTER TO READ", L, H - 102);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);
  return tex;
}

export interface MilestonePosters3DDeps {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  garbage: { maps: Set<THREE.Texture> };
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  toWorld: (u: number, v: number) => Pt;
  roomYaw: number;
  leftWallU: (v: number) => number;
  /** Wall positions (library-local v) of the two poster centres. */
  titleIxV: number;
  dallasStingV: number;
}

/**
 * Mount Title IX (1972) and Dallas Sting (1973–1984) as standalone walnut-and-brass
 * framed posters on the Research Library's Champions-back wall: the Dallas Sting poster on the
 * glass-entrance side of the computer workstation desk and the Title IX poster on its back-wall
 * side (Billy: move the Title IX poster to the left of the computers), evenly spaced.
 */
export function mountMilestonePosters3D(deps: MilestonePosters3DDeps): {
  titleIxSpot: Pt;
  dallasStingSpot: Pt;
} {
  const { group, pickables, garbage, trackGeo, trackMat, toWorld, roomYaw, leftWallU, titleIxV, dallasStingV } = deps;

  const PW = 1.04;
  const PH = 1.45;
  const PY = 1.76;

  const walnutMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x4c301c }));
  const walnutDarkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x331f12 }));
  const brassMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xb89254 }));

  const mountOne = (vCenter: number, tex: THREE.CanvasTexture, exhibit: MilestonePosterId): Pt => {
    const v0 = vCenter - PW / 2;
    const v1 = vCenter + PW / 2;
    const u0 = leftWallU(v0);
    const uMid = leftWallU(vCenter);
    const u1 = leftWallU(v1);
    const wallAngle = Math.atan2(u1 - u0, v1 - v0);
    const posterYaw = Math.PI / 2 + wallAngle;
    const chordMid = (u0 + u1) / 2;
    const bulge = Math.max(0, uMid - chordMid);
    const mountU = chordMid + bulge + 0.022;

    const frame = new THREE.Group();
    const ft = 0.044;
    const fd = 0.038;

    const back = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(PW + ft * 2, PH + ft * 2, 0.014)),
      walnutDarkMat,
    );
    back.position.set(0, 0, 0.007);
    frame.add(back);

    const hGeo = trackGeo(new THREE.BoxGeometry(PW + ft * 2, ft, fd));
    const vGeo = trackGeo(new THREE.BoxGeometry(ft, PH, fd));
    for (const sy of [-1, 1]) {
      const bar = new THREE.Mesh(hGeo, walnutMat);
      bar.position.set(0, sy * (PH / 2 + ft / 2), fd / 2);
      frame.add(bar);
    }
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(vGeo, walnutMat);
      bar.position.set(sx * (PW / 2 + ft / 2), 0, fd / 2);
      frame.add(bar);
    }

    // Slim brass inner liner
    const bw = 0.008;
    for (const sy of [-1, 1]) {
      const b = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(PW + bw * 2, bw, 0.008)), brassMat);
      b.position.set(0, sy * (PH / 2 + bw / 2), 0.025);
      frame.add(b);
    }
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, PH, 0.008)), brassMat);
      b.position.set(sx * (PW / 2 + bw / 2), 0, 0.025);
      frame.add(b);
    }

    const posterMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(PW, PH)),
      trackMat(new THREE.MeshBasicMaterial({ map: tex })),
    );
    posterMesh.position.set(0, 0, 0.024);
    posterMesh.userData.exhibit = exhibit;
    frame.add(posterMesh);
    pickables.push(posterMesh);

    const wp = toWorld(mountU, vCenter);
    frame.position.set(wp.x, PY, wp.z);
    frame.rotation.y = roomYaw + posterYaw;
    group.add(frame);

    return toWorld(mountU + 0.12, vCenter);
  };

  const titleIxSpot = mountOne(titleIxV, drawTitleIxPosterTexture(garbage), "titleIx");
  const dallasStingSpot = mountOne(dallasStingV, drawDallasStingPosterTexture(garbage), "dallasSting");

  return { titleIxSpot, dallasStingSpot };
}

// ---- Interactive Reading Modal for Title IX & Dallas Sting ----
let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
let kickerEl: HTMLElement | null = null;
let titleEl: HTMLElement | null = null;
let subEl: HTMLElement | null = null;
let bodyEl: HTMLElement | null = null;

export function isMilestonePosterOpen(): boolean {
  return open;
}

export function mountMilestonePosterOverlay(parent: HTMLElement): void {
  root = document.createElement("div");
  root.className = "overlay map-overlay foundations-overlay milestone-poster-overlay";
  root.hidden = true;

  const sheet = document.createElement("div");
  sheet.className = "map-sheet foundations-sheet foundations-dkl-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "milestone-poster-title");

  const head = document.createElement("div");
  head.className = "map-sheet-head foundations-dkl-head";
  const headText = document.createElement("div");
  kickerEl = document.createElement("p");
  kickerEl.className = "foundations-kicker";
  titleEl = document.createElement("h2");
  titleEl.id = "milestone-poster-title";
  subEl = document.createElement("p");
  subEl.className = "foundations-sub";
  headText.append(kickerEl, titleEl, subEl);

  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Close";
  close.addEventListener("click", () => closeMilestonePoster());
  head.append(headText, close);

  bodyEl = document.createElement("article");
  bodyEl.className = "foundations-essay";

  sheet.append(head, bodyEl);
  root.append(sheet);
  parent.append(root);

  root.addEventListener("click", (event) => {
    if (event.target === root) closeMilestonePoster();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMilestonePoster();
    }
  });
}

export function openMilestonePoster(id: MilestonePosterId): void {
  if (!root || !kickerEl || !titleEl || !subEl || !bodyEl) return;
  const spec = MILESTONE_SPECS[id];
  kickerEl.textContent = spec.kicker + " · " + spec.years;
  titleEl.textContent = spec.title;
  subEl.textContent = spec.subtitle;

  const statsHtml =
    '<div class="foundations-stats">' +
    spec.stats.map((s) => '<div class="foundations-stat"><strong>' + s.value + "</strong><span>" + s.label + "</span></div>").join("") +
    "</div>";
  const parasHtml = '<section class="foundations-section">' + spec.body.map((p) => "<p>" + p + "</p>").join("") + "</section>";
  const calloutHtml =
    spec.calloutTitle && spec.calloutText
      ? '<aside class="foundations-callout"><h4>' + spec.calloutTitle + "</h4><p>" + spec.calloutText + "</p></aside>"
      : "";

  bodyEl.innerHTML = statsHtml + parasHtml + calloutHtml;
  bodyEl.scrollTop = 0;

  if (!open) {
    open = true;
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.hidden = false;
    // Free the mouse so clicks land on the sheet instead of turning the 3D view (same fix as the Big Tournaments table).
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch { /* ignore */ }
    }
  }
  root.querySelector<HTMLElement>(".close")?.focus();
}

export function closeMilestonePoster(): void {
  if (!root || !open) return;
  open = false;
  root.hidden = true;
  lastFocus?.focus();
}
