import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { byEra, cardFile, data, eraRange, findKeeper, inductees, type Era } from "./data";
import { isOverlayOpen, openKeeper } from "./overlay";

const EYE = 1.62;
const RADIUS = 0.32;
const WALK = 4.15;
const TURN = 1.7;
const CARD_H = 2.05;
const CARD_W = CARD_H * (700 / 954);
/** Open wall between neighboring frames on one wall. Keep this at or under one card width. */
const FRAME_GAP = 0.7;
const CEILING = 3.68;
const BASE = 0.16;

/**
 * Reserved empty places for later exhibit rooms. Nothing is signed inside them.
 * The left bay is a widened stretch of the main hall. The branch is a short
 * corridor leaving the right wall at a shallow angle. Cards are not hung there.
 */
const ALCOVE_BAYS: { side: 1 | -1; s0: number; s1: number; extra: number }[] = [
  { side: 1, s0: 17.2, s1: 26.0, extra: 2.85 },
];
const FUTURE_BRANCHES: { side: 1 | -1; s: number; turn: number; length: number; mouth: number }[] = [
  { side: -1, s: 40.5, turn: -1.08, length: 7.6, mouth: 2.55 },
];

const ERAS: { era: Era; year: number }[] = [
  { era: "1990s", year: 1990 },
  { era: "2000s", year: 2000 },
  { era: "2010s", year: 2010 },
  { era: "2020s", year: 2020 },
];

type Pt = { x: number; z: number };
type Frame = Pt & {
  s: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
  hL: number;
  hR: number;
  left: Pt;
  right: Pt;
};
type Ring = Frame & { openL: boolean; openR: boolean };
type ColPt = { x: number; z: number; tx: number; tz: number; lx: number; lz: number; hL: number; hR: number };
type Obstacle = { x: number; z: number; hx: number; hz: number; yaw: number };
type Hold = "f" | "b" | "l" | "r" | "tl" | "tr";

export function mountHall(root: HTMLElement): () => void {
  const holder = { alive: true, raf: 0, destroy: () => {} };
  const coarse = window.matchMedia("(pointer: coarse)").matches;

  const hall = document.createElement("div");
  hall.className = "hall";
  const canvas = document.createElement("canvas");
  const prompt = document.createElement("div");
  prompt.className = "prompt";
  const enter = document.createElement("div");
  enter.className = "enter";
  const keysEl = document.createElement("div");
  keysEl.className = "keys";
  keysEl.innerHTML = `
    <div class="key-row">
      <div class="key"><kbd>Q</kbd><span>Turn left</span></div>
      <div class="key"><kbd>W</kbd><span>Forward</span></div>
      <div class="key"><kbd>E</kbd><span>Turn right</span></div>
    </div>
    <div class="key-row home">
      <div class="key"><kbd>A</kbd><span>Left</span></div>
      <div class="key"><kbd>S</kbd><span>Back</span></div>
      <div class="key"><kbd>D</kbd><span>Right</span></div>
    </div>`;
  const pad = document.createElement("div");
  pad.className = "pad";
  pad.innerHTML = `
    <button type="button" data-hold="tl" aria-label="Turn left">${arc("left")}</button>
    <button type="button" data-hold="f" aria-label="Walk forward">${chevron("up")}</button>
    <button type="button" data-hold="tr" aria-label="Turn right">${arc("right")}</button>
    <button type="button" data-hold="l" aria-label="Step left">${chevron("left")}</button>
    <button type="button" data-hold="b" aria-label="Walk back">${chevron("down")}</button>
    <button type="button" data-hold="r" aria-label="Step right">${chevron("right")}</button>`;
  const list = document.createElement("div");
  list.className = "keeper-list";
  list.hidden = true;
  hall.append(canvas, prompt, enter, keysEl, pad, list);
  root.append(hall);
  buildList(list, () => {
    list.hidden = true;
  });

  if (coarse) keysEl.hidden = true;
  else pad.hidden = true;
  enter.innerHTML = coarse
    ? `<p class="enter-title">Hall</p><p>Drag to look. Hold the arrows to walk and turn. Tap a card to open it.</p><button type="button" class="btn" data-list>Inductees</button>`
    : `<p class="enter-title">Hall</p><p>Click to look around. Use the keys below to walk and turn. Click a card to open it.</p><button type="button" class="btn" data-list>Inductees</button>`;

  enter.querySelector("[data-list]")!.addEventListener("click", (event) => {
    event.stopPropagation();
    list.hidden = !list.hidden;
  });

  void boot(canvas, hall, enter, prompt, keysEl, pad, list, coarse, holder);

  return () => {
    holder.alive = false;
    cancelAnimationFrame(holder.raf);
    holder.destroy();
    document.exitPointerLock();
  };
}

async function boot(
  canvas: HTMLCanvasElement,
  hall: HTMLElement,
  enter: HTMLElement,
  prompt: HTMLElement,
  keysEl: HTMLElement,
  pad: HTMLElement,
  list: HTMLElement,
  coarse: boolean,
  holder: { alive: boolean; raf: number; destroy: () => void },
): Promise<void> {
  await Promise.all([
    document.fonts.load("600 64px Teko"),
    document.fonts.load("700 64px Teko"),
    document.fonts.load("500 22px Montserrat"),
  ]);
  if (!holder.alive) return;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    list.hidden = false;
    enter.hidden = true;
    return;
  }
  if (!renderer.getContext()) {
    list.hidden = false;
    enter.hidden = true;
    renderer.dispose();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xf3ecdf, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(64, 1, 0.08, 90);
  scene.add(camera);

  const garbage = {
    geos: new Set<THREE.BufferGeometry>(),
    mats: new Set<THREE.Material>(),
    maps: new Set<THREE.Texture>(),
  };
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    garbage.geos.add(geo);
    return geo;
  };
  const trackMat = (mat: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial => {
    garbage.mats.add(mat);
    if (mat.map) garbage.maps.add(mat.map);
    return mat;
  };

  const layout = buildLayout();
  const obstacles: Obstacle[] = [];
  const corridors = [layout.mainCol, ...layout.branchCols];
  buildShell(scene, layout.main, layout.branches, trackGeo, trackMat);
  const pickables: THREE.Object3D[] = [];
  const spots: { year: number; x: number; z: number }[] = [];
  placeCards(scene, layout.cards, pickables, spots, garbage, trackGeo, trackMat);
  placeSigns(scene, obstacles, trackGeo, trackMat);

  const controls = new PointerLockControls(camera, canvas);
  controls.minPolarAngle = 0.85;
  controls.maxPolarAngle = 2.25;
  const spawn = frameAt(1.05);
  // Camera forward after a Y rotation is (-sin yaw, -cos yaw), so yaw faces the path tangent.
  const spawnYaw = Math.atan2(-spawn.tx, -spawn.tz);
  let mobileYaw = spawnYaw;
  let mobilePitch = 0;
  camera.position.set(spawn.x, EYE, spawn.z);
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const applyLook = (yaw: number, pitch: number) => {
    euler.set(pitch, yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
  };
  const addYaw = (delta: number) => {
    euler.setFromQuaternion(camera.quaternion, "YXZ");
    euler.y += delta;
    camera.quaternion.setFromEuler(euler);
  };
  applyLook(spawnYaw, 0);

  const keys = new Set<string>();
  const held: Record<Hold, boolean> = { f: false, b: false, l: false, r: false, tl: false, tr: false };
  const ac = new AbortController();
  const opt = { signal: ac.signal };
  let hintDone = false;
  const dismissHint = () => {
    if (hintDone || coarse) return;
    hintDone = true;
    keysEl.classList.add("is-fading");
    window.setTimeout(() => {
      keysEl.hidden = true;
    }, 720);
  };

  const resize = () => {
    const w = hall.clientWidth || 1;
    const h = hall.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  window.addEventListener("resize", resize, opt);

  const moveKeys = new Set(["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
  window.addEventListener(
    "keydown",
    (event) => {
      if (isOverlayOpen() || !list.hidden) return;
      const key = event.key.toLowerCase();
      if (!moveKeys.has(key)) return;
      keys.add(key);
      event.preventDefault();
      if (key === "q" || key === "e") dismissHint();
      if (key === "w" || key === "a" || key === "s" || key === "d") enter.classList.add("is-hidden");
    },
    opt,
  );
  window.addEventListener(
    "keyup",
    (event) => {
      keys.delete(event.key.toLowerCase());
    },
    opt,
  );

  enter.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("button")) return;
    if (!coarse) controls.lock();
  });
  controls.addEventListener("lock", () => enter.classList.add("is-hidden"));
  controls.addEventListener("unlock", () => {
    if (!isOverlayOpen() && !coarse) enter.classList.remove("is-hidden");
  });

  let lookId = -1;
  let lastX = 0;
  let lastY = 0;
  let dragged = false;
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      lookId = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      dragged = false;
      if (coarse) enter.classList.add("is-hidden");
    },
    opt,
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerId !== lookId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 4) dragged = true;
      lastX = event.clientX;
      lastY = event.clientY;
      if (!coarse || controls.isLocked) return;
      mobileYaw -= dx * 0.0052;
      mobilePitch = Math.max(-0.95, Math.min(0.95, mobilePitch - dy * 0.0046));
      applyLook(mobileYaw, mobilePitch);
    },
    opt,
  );
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const openAt = (nx: number, ny: number) => {
    pointer.set(nx, ny);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    const year = hit?.object.userData.year as number | undefined;
    if (year) openKeeper(year);
  };
  const endLook = (event: PointerEvent) => {
    if (event.pointerId !== lookId) return;
    lookId = -1;
    if (dragged || isOverlayOpen()) return;
    if (!coarse) {
      if (!controls.isLocked) {
        controls.lock();
        return;
      }
      openAt(0, 0);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    openAt(nx, ny);
  };
  canvas.addEventListener("pointerup", endLook, opt);
  canvas.addEventListener("pointercancel", endLook, opt);
  canvas.addEventListener("contextmenu", (event) => event.preventDefault(), opt);

  const setHold = (event: PointerEvent, on: boolean) => {
    const btn = (event.target as HTMLElement).closest("button");
    if (!(btn instanceof HTMLButtonElement)) return;
    const name = btn.dataset.hold as Hold | undefined;
    if (!name) return;
    held[name] = on;
    btn.classList.toggle("is-held", on);
    if (on) enter.classList.add("is-hidden");
  };
  pad.addEventListener(
    "pointerdown",
    (event) => {
      const btn = (event.target as HTMLElement).closest("button");
      if (!(btn instanceof HTMLButtonElement)) return;
      event.preventDefault();
      event.stopPropagation();
      btn.setPointerCapture(event.pointerId);
      setHold(event, true);
    },
    opt,
  );
  const endHold = (event: PointerEvent) => setHold(event, false);
  pad.addEventListener("pointerup", endHold, opt);
  pad.addEventListener("pointercancel", endHold, opt);

  const canWalk = (x: number, z: number) => insideAny(corridors, x, z) && !hitObstacle(obstacles, x, z);

  const move = (dt: number) => {
    let turn = 0;
    if (keys.has("q") || held.tl) turn += 1;
    if (keys.has("e") || held.tr) turn -= 1;
    if (turn) {
      if (coarse) {
        mobileYaw += turn * TURN * dt;
        applyLook(mobileYaw, mobilePitch);
      } else {
        addYaw(turn * TURN * dt);
      }
    }
    let ix = 0;
    let iz = 0;
    if (keys.has("w") || keys.has("arrowup") || held.f) iz -= 1;
    if (keys.has("s") || keys.has("arrowdown") || held.b) iz += 1;
    if (keys.has("a") || keys.has("arrowleft") || held.l) ix -= 1;
    if (keys.has("d") || keys.has("arrowright") || held.r) ix += 1;
    const mag = Math.hypot(ix, iz);
    if (mag === 0) return;
    const step = (WALK * dt * Math.min(1, mag)) / mag;
    const ox = camera.position.x;
    const oz = camera.position.z;
    const attempt = (forward: boolean, strafe: boolean) => {
      camera.position.set(ox, EYE, oz);
      camera.updateMatrixWorld();
      if (forward) controls.moveForward(-iz * step);
      if (strafe) controls.moveRight(ix * step);
      camera.position.y = EYE;
      return canWalk(camera.position.x, camera.position.z);
    };
    if (attempt(true, true)) return;
    if (attempt(true, false)) return;
    if (attempt(false, true)) return;
    camera.position.set(ox, EYE, oz);
  };

  let last = performance.now();
  const loop = (now: number) => {
    if (!holder.alive) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!isOverlayOpen() && list.hidden) move(dt);
    const year = nearest(camera, spots);
    const keeper = year ? findKeeper(year) : undefined;
    prompt.textContent = keeper ? keeper.name : "";
    renderer.render(scene, camera);
    holder.raf = requestAnimationFrame(loop);
  };
  holder.raf = requestAnimationFrame(loop);

  let disposed = false;
  holder.destroy = () => {
    disposed = true;
    ac.abort();
    controls.dispose();
    garbage.geos.forEach((geo) => geo.dispose());
    garbage.mats.forEach((mat) => mat.dispose());
    garbage.maps.forEach((map) => map.dispose());
    renderer.dispose();
  };

  const loader = new THREE.TextureLoader();
  for (const spot of spots) {
    const mesh = pickables.find((obj) => obj.userData.year === spot.year) as THREE.Mesh | undefined;
    const mat = mesh?.material as THREE.MeshBasicMaterial | undefined;
    if (!mat) continue;
    loader.load(cardFile(spot.year), (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mat.map = tex;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
      garbage.maps.add(tex);
    });
  }
}

function chevron(dir: "up" | "down" | "left" | "right"): string {
  const d = {
    up: "M8 21 L16 11 L24 21",
    down: "M8 11 L16 21 L24 11",
    left: "M21 8 L11 16 L21 24",
    right: "M11 8 L21 16 L11 24",
  }[dir];
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function arc(dir: "left" | "right"): string {
  const path = dir === "left" ? "M23 23c-7 3-13-1-13-8 0-5 4-8 9-8" : "M9 23c7 3 13-1 13-8 0-5-4-8-9-8";
  const head = dir === "left" ? "M16 5 L21 9 L14 10" : "M16 5 L11 9 L18 10";
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="${head}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function centerPath(s: number): Pt {
  return {
    x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4),
    z: -s,
  };
}

function derivPath(s: number): { tx: number; tz: number; lx: number; lz: number } {
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const dz = -1;
  const len = Math.hypot(dx, dz) || 1;
  const tx = dx / len;
  const tz = dz / len;
  return { tx, tz, lx: tz, lz: -tx };
}

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function baseHalf(s: number): number {
  if (s <= 4.5) return 4.55;
  if (s >= 9.2) return 2.38;
  return 4.55 + (2.38 - 4.55) * smoothstep((s - 4.5) / (9.2 - 4.5));
}

function halfFor(s: number, side: 1 | -1): number {
  let h = baseHalf(s);
  for (const bay of ALCOVE_BAYS) {
    if (bay.side !== side) continue;
    const mid = (bay.s0 + bay.s1) / 2;
    const w = (bay.s1 - bay.s0) / 2;
    const d = (s - mid) / w;
    if (Math.abs(d) >= 1) continue;
    const c = Math.cos((d * Math.PI) / 2);
    h += bay.extra * c * c;
  }
  return h;
}

function frameAt(s: number): Frame {
  const p = centerPath(s);
  const d = derivPath(s);
  const hL = halfFor(s, 1);
  const hR = halfFor(s, -1);
  return {
    s,
    x: p.x,
    z: p.z,
    ...d,
    hL,
    hR,
    left: { x: p.x + d.lx * hL, z: p.z + d.lz * hL },
    right: { x: p.x - d.lx * hR, z: p.z - d.lz * hR },
  };
}

function mouthOpen(side: 1 | -1, s: number): boolean {
  return FUTURE_BRANCHES.some((br) => br.side === side && Math.abs(s - br.s) < br.mouth);
}

function cardBlocked(side: 1 | -1, s: number): boolean {
  for (const bay of ALCOVE_BAYS) {
    if (bay.side === side && s >= bay.s0 - 0.45 && s <= bay.s1 + 0.7) return true;
  }
  for (const br of FUTURE_BRANCHES) {
    if (br.side === side && Math.abs(s - br.s) <= br.mouth + 0.85) return true;
  }
  return false;
}

function blockEnd(side: 1 | -1, s: number): number {
  let end = s;
  for (const bay of ALCOVE_BAYS) {
    if (bay.side === side && s >= bay.s0 - 0.45 && s <= bay.s1 + 0.7) end = Math.max(end, bay.s1 + 0.7);
  }
  for (const br of FUTURE_BRANCHES) {
    if (br.side === side && Math.abs(s - br.s) <= br.mouth + 0.85) end = Math.max(end, br.s + br.mouth + 0.85);
  }
  return end;
}

type ArcRow = { s: number; arc: number };

function arcTable(endS: number): ArcRow[] {
  const rows: ArcRow[] = [];
  let arc = 0;
  let prev = centerPath(0);
  for (let s = 0; s <= endS + 1e-6; s += 0.15) {
    const clamped = Math.min(s, endS);
    const p = centerPath(clamped);
    if (rows.length) arc += Math.hypot(p.x - prev.x, p.z - prev.z);
    rows.push({ s: clamped, arc });
    prev = p;
    if (clamped >= endS) break;
  }
  return rows;
}

function sAtArc(rows: ArcRow[], target: number): number {
  if (target <= 0) return rows[0].s;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].arc >= target) {
      const span = rows[i].arc - rows[i - 1].arc || 1;
      const t = (target - rows[i - 1].arc) / span;
      return rows[i - 1].s + (rows[i].s - rows[i - 1].s) * t;
    }
  }
  return rows[rows.length - 1].s;
}

function arcAtS(rows: ArcRow[], s: number): number {
  if (s <= rows[0].s) return rows[0].arc;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].s >= s) {
      const span = rows[i].s - rows[i - 1].s || 1;
      const t = (s - rows[i - 1].s) / span;
      return rows[i - 1].arc + (rows[i].arc - rows[i - 1].arc) * t;
    }
  }
  return rows[rows.length - 1].arc;
}

type CardSpot = { year: number; era: boolean; s: number; side: 1 | -1 };

function buildLayout(): { main: Ring[]; branches: Ring[][]; mainCol: ColPt[]; branchCols: ColPt[][]; cards: CardSpot[]; endS: number } {
  const rows = arcTable(72);
  const pitch = CARD_W + FRAME_GAP;
  let nextL = arcAtS(rows, 9.05);
  let nextR = nextL + pitch / 2;
  const keepers = [...inductees].sort((a, b) => a.year - b.year);
  const cards: CardSpot[] = [];
  let side: 1 | -1 = 1;
  for (const keeper of keepers) {
    let arc = side === 1 ? nextL : nextR;
    let s = sAtArc(rows, arc);
    if (cardBlocked(side, s)) {
      s = blockEnd(side, s);
      arc = arcAtS(rows, s);
    }
    cards.push({ year: keeper.year, era: ERAS.some((item) => item.year === keeper.year), s, side });
    if (side === 1) nextL = arc + pitch;
    else nextR = arc + pitch;
    side = side === 1 ? -1 : 1;
  }
  const endS = Math.max(...cards.map((card) => card.s)) + 3.15;
  const main = sampleMain(endS);
  const branches = FUTURE_BRANCHES.map((br) => sampleBranch(br));
  return {
    main,
    branches,
    mainCol: main.map(toCol),
    branchCols: branches.map((rings) => rings.map(toCol)),
    cards,
    endS,
  };
}

function toCol(ring: Ring): ColPt {
  return {
    x: ring.x,
    z: ring.z,
    tx: ring.tx,
    tz: ring.tz,
    lx: ring.lx,
    lz: ring.lz,
    hL: ring.hL,
    hR: ring.hR,
  };
}

function sampleMain(endS: number): Ring[] {
  const rings: Ring[] = [];
  for (let s = 0; s <= endS + 1e-6; s += 0.42) {
    const frame = frameAt(Math.min(s, endS));
    rings.push({ ...frame, openL: mouthOpen(1, frame.s), openR: mouthOpen(-1, frame.s) });
  }
  return rings;
}

function sampleBranch(br: (typeof FUTURE_BRANCHES)[number]): Ring[] {
  const at = (s: number, side: 1 | -1): Pt => {
    const frame = frameAt(s);
    return side === 1 ? frame.left : frame.right;
  };
  const jambA = at(br.s - br.mouth, br.side);
  const jambB = at(br.s + br.mouth, br.side);
  const door = frameAt(br.s);
  const dirx = door.tx * Math.cos(br.turn) + door.lx * Math.sin(br.turn);
  const dirz = door.tz * Math.cos(br.turn) + door.lz * Math.sin(br.turn);
  const len = Math.hypot(dirx, dirz) || 1;
  const tx = dirx / len;
  const tz = dirz / len;
  const lx = tz;
  const lz = -tx;
  const mid = { x: (jambA.x + jambB.x) / 2, z: (jambA.z + jambB.z) / 2 };
  const score = (p: Pt) => (p.x - mid.x) * lx + (p.z - mid.z) * lz;
  const left0 = score(jambA) >= score(jambB) ? jambA : jambB;
  const right0 = left0 === jambA ? jambB : jambA;
  const half = Math.hypot(left0.x - right0.x, left0.z - right0.z) / 2;
  const rings: Ring[] = [];
  const push = (dist: number, left: Pt, right: Pt, cx: number, cz: number) => {
    rings.push({
      s: dist,
      x: cx,
      z: cz,
      tx,
      tz,
      lx,
      lz,
      hL: half,
      hR: half,
      left,
      right,
      openL: false,
      openR: false,
    });
  };
  const back = 1.25;
  push(-back, { x: left0.x - tx * back, z: left0.z - tz * back }, { x: right0.x - tx * back, z: right0.z - tz * back }, mid.x - tx * back, mid.z - tz * back);
  push(0, left0, right0, mid.x, mid.z);
  for (let d = 0.48; d <= br.length + 1e-6; d += 0.48) {
    const dist = Math.min(d, br.length);
    const cx = mid.x + tx * dist;
    const cz = mid.z + tz * dist;
    push(dist, { x: cx + lx * half, z: cz + lz * half }, { x: cx - lx * half, z: cz - lz * half }, cx, cz);
    if (dist >= br.length) break;
  }
  return rings;
}

function buildShell(
  scene: THREE.Scene,
  main: Ring[],
  branches: Ring[][],
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: (mat: THREE.MeshBasicMaterial) => THREE.MeshBasicMaterial,
): void {
  const floor: number[] = [];
  const floorIdx: number[] = [];
  const ceil: number[] = [];
  const ceilIdx: number[] = [];
  const wall: number[] = [];
  const wallIdx: number[] = [];
  const base: number[] = [];
  const baseIdx: number[] = [];
  addRibbon(main, floor, floorIdx, ceil, ceilIdx, wall, wallIdx, base, baseIdx, true);
  for (const branch of branches) {
    addRibbon(branch, floor, floorIdx, ceil, ceilIdx, wall, wallIdx, base, baseIdx, false);
  }
  addMesh(scene, floor, floorIdx, 0xd2ae72, trackGeo, trackMat);
  addMesh(scene, ceil, ceilIdx, 0xefe6d4, trackGeo, trackMat);
  addMesh(scene, wall, wallIdx, 0xf6f1e6, trackGeo, trackMat);
  addMesh(scene, base, baseIdx, 0xc4965a, trackGeo, trackMat);
}

function addRibbon(
  rings: Ring[],
  floor: number[],
  floorIdx: number[],
  ceil: number[],
  ceilIdx: number[],
  wall: number[],
  wallIdx: number[],
  base: number[],
  baseIdx: number[],
  capEnds: boolean,
): void {
  const visualFrom = capEnds ? 0 : 1;
  for (let i = visualFrom; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    pushQuad(floor, floorIdx, at(a.left, 0), at(a.right, 0), at(b.right, 0), at(b.left, 0));
    pushQuad(ceil, ceilIdx, at(a.left, CEILING), at(b.left, CEILING), at(b.right, CEILING), at(a.right, CEILING));
    const mid = (a.s + b.s) / 2;
    const openL = capEnds && mouthOpen(1, mid);
    const openR = capEnds && mouthOpen(-1, mid);
    if (!openL) band(wall, wallIdx, base, baseIdx, a.left, b.left);
    if (!openR) band(wall, wallIdx, base, baseIdx, a.right, b.right);
  }
  const first = rings[0];
  const last = rings[rings.length - 1];
  if (capEnds) band(wall, wallIdx, base, baseIdx, first.left, first.right);
  band(wall, wallIdx, base, baseIdx, last.left, last.right);
}

function band(wall: number[], wallIdx: number[], base: number[], baseIdx: number[], a: Pt, b: Pt): void {
  pushQuad(base, baseIdx, at(a, 0), at(b, 0), at(b, BASE), at(a, BASE));
  pushQuad(wall, wallIdx, at(a, BASE), at(b, BASE), at(b, CEILING), at(a, CEILING));
}

function at(p: Pt, y: number): { x: number; y: number; z: number } {
  return { x: p.x, y, z: p.z };
}

function pushQuad(
  pos: number[],
  idx: number[],
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  c: { x: number; y: number; z: number },
  d: { x: number; y: number; z: number },
): void {
  const n = pos.length / 3;
  pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
  idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
}

function addMesh(
  scene: THREE.Scene,
  pos: number[],
  idx: number[],
  color: number,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: (mat: THREE.MeshBasicMaterial) => THREE.MeshBasicMaterial,
): void {
  if (!idx.length) return;
  const geo = trackGeo(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, trackMat(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
  scene.add(mesh);
}

function placeCards(
  scene: THREE.Scene,
  cards: CardSpot[],
  pickables: THREE.Object3D[],
  spots: { year: number; x: number; z: number }[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: (mat: THREE.MeshBasicMaterial) => THREE.MeshBasicMaterial,
): void {
  const cardGeo = trackGeo(new THREE.PlaneGeometry(CARD_W, CARD_H));
  const nameGeo = trackGeo(new THREE.PlaneGeometry(CARD_W * 0.98, 0.22));
  const eraGeo = trackGeo(new THREE.PlaneGeometry(1.7, 0.42));
  for (const card of cards) {
    const frame = frameAt(card.s);
    const outward = wallOutward(frame, card.side);
    const h = card.side === 1 ? frame.hL : frame.hR;
    const x = frame.x + outward.x * (h - 0.06);
    const z = frame.z + outward.z * (h - 0.06);
    const yaw = Math.atan2(-outward.x, -outward.z);
    const keeper = findKeeper(card.year);
    const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf69b48, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.position.set(x, 1.7, z);
    mesh.rotation.y = yaw;
    mesh.userData.year = card.year;
    scene.add(mesh);
    pickables.push(mesh);
    spots.push({ year: card.year, x, z });

    if (keeper) {
      const nameMap = canvasTexture((g, w, h) => {
        g.fillStyle = "#f69b48";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#2a1e16";
        g.textAlign = "center";
        g.textBaseline = "middle";
        const label = keeper.name.toUpperCase();
        let size = 150;
        do {
          g.font = `600 ${size}px Teko, sans-serif`;
          if (g.measureText(label).width <= w - 36) break;
          size -= 4;
        } while (size > 36);
        g.fillText(label, w / 2, h / 2 + 6);
      }, 1024, 180);
      garbage.maps.add(nameMap);
      const plate = new THREE.Mesh(nameGeo, trackMat(new THREE.MeshBasicMaterial({ map: nameMap, side: THREE.DoubleSide })));
      plate.position.set(x, 0.5, z);
      plate.rotation.y = yaw;
      scene.add(plate);
    }

    if (card.era) {
      const era = ERAS.find((item) => item.year === card.year);
      if (!era) continue;
      const map = eraTexture(era.era, eraRange(era.era));
      garbage.maps.add(map);
      const sign = new THREE.Mesh(eraGeo, trackMat(new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })));
      sign.position.set(x, 3.05, z);
      sign.rotation.y = yaw;
      scene.add(sign);
    }
  }
}

function wallOutward(frame: Frame, side: 1 | -1): Pt {
  return { x: frame.lx * side, z: frame.lz * side };
}

function placeSigns(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: (mat: THREE.MeshBasicMaterial) => THREE.MeshBasicMaterial,
): void {
  hangSign(scene, obstacles, frameAt(3.35), -1, 1.72, 3.15, 1.7, titleTexture(), trackGeo, trackMat);
  hangSign(scene, obstacles, frameAt(6.15), 1, 1.62, 2.7, 1.55, wctTexture(data.wct), trackGeo, trackMat);
}

function hangSign(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  frame: Frame,
  side: 1 | -1,
  y: number,
  w: number,
  h: number,
  map: THREE.CanvasTexture,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: (mat: THREE.MeshBasicMaterial) => THREE.MeshBasicMaterial,
): void {
  const outward = wallOutward(frame, side);
  const reach = side === 1 ? frame.hL : frame.hR;
  const x = frame.x + outward.x * (reach - 0.08);
  const z = frame.z + outward.z * (reach - 0.08);
  const yaw = Math.atan2(-outward.x, -outward.z);
  const mesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(w, h)),
    trackMat(new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  obstacles.push({ x, z, hx: w / 2, hz: 0.2, yaw });
}

function insideAny(corridors: ColPt[][], x: number, z: number): boolean {
  return corridors.some((pts) => insideCorridor(pts, x, z));
}

function insideCorridor(pts: ColPt[], x: number, z: number): boolean {
  let best = Infinity;
  let allow = 0;
  let bestI = 0;
  let bestT = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const len2 = abx * abx + abz * abz || 1;
    let t = ((x - a.x) * abx + (z - a.z) * abz) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + abx * t;
    const cz = a.z + abz * t;
    const d = Math.hypot(x - cx, z - cz);
    if (d < best) {
      best = d;
      bestI = i;
      bestT = t;
      const lx = a.lx + (b.lx - a.lx) * t;
      const lz = a.lz + (b.lz - a.lz) * t;
      const side = (x - cx) * lx + (z - cz) * lz;
      const hL = a.hL + (b.hL - a.hL) * t;
      const hR = a.hR + (b.hR - a.hR) * t;
      allow = (side >= 0 ? hL : hR) - RADIUS;
    }
  }
  if (bestI === 0 && bestT === 0) {
    const a = pts[0];
    if ((x - a.x) * a.tx + (z - a.z) * a.tz < -0.04) return false;
  }
  if (bestI === pts.length - 2 && bestT === 1) {
    const b = pts[pts.length - 1];
    if ((x - b.x) * b.tx + (z - b.z) * b.tz > 0.04) return false;
  }
  return best <= allow + 0.03;
}

function hitObstacle(obstacles: Obstacle[], x: number, z: number): boolean {
  for (const box of obstacles) {
    const dx = x - box.x;
    const dz = z - box.z;
    const cos = Math.cos(box.yaw);
    const sin = Math.sin(box.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) < box.hx + RADIUS * 0.72 && Math.abs(lz) < box.hz + RADIUS) return true;
  }
  return false;
}

function nearest(camera: THREE.Camera, spots: { year: number; x: number; z: number }[]): number | null {
  let best: number | null = null;
  let bestD = 3.1;
  for (const spot of spots) {
    const d = Math.hypot(spot.x - camera.position.x, spot.z - camera.position.z);
    if (d < bestD) {
      bestD = d;
      best = spot.year;
    }
  }
  return best;
}

function canvasTexture(
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  w: number,
  h: number,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function eraTexture(title: string, sub: string): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.fillStyle = "#f7f1e6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a1e16";
    g.lineWidth = 10;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 150px Teko, sans-serif";
    g.fillText(title.toUpperCase(), w / 2, h * 0.4);
    g.fillStyle = "#e07a28";
    g.fillRect(w / 2 - 48, h * 0.62, 96, 8);
    g.fillStyle = "#2a1e16";
    g.font = "500 40px Montserrat, sans-serif";
    g.fillText(sub, w / 2, h * 0.8);
  }, 1024, 320);
}

function titleTexture(): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.fillStyle = "#f7f1e6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a1e16";
    g.lineWidth = 14;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 86px Teko, sans-serif";
    g.fillText("WOMEN'S GOALKEEPER", w / 2, h * 0.36);
    g.font = "700 112px Teko, sans-serif";
    g.fillText("HALL OF FAME", w / 2, h * 0.56);
    g.fillStyle = "#e07a28";
    g.fillRect(w / 2 - 64, h * 0.68, 128, 8);
    g.fillStyle = "#2a1e16";
    g.font = "500 36px Montserrat, sans-serif";
    g.fillText("1990  –  2025", w / 2, h * 0.82);
  }, 1280, 720);
}

function wctTexture(copy: string): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.fillStyle = "#f7f1e6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a1e16";
    g.lineWidth = 14;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 78px Teko, sans-serif";
    g.fillText("WEIGHTED CAP TOTAL", w / 2, 118);
    g.font = "500 32px Montserrat, sans-serif";
    wrap(g, copy, w - 150).forEach((line, i) => g.fillText(line, w / 2, 230 + i * 46));
  }, 1280, 720);
}

function wrap(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(" ")) {
    const next = cur ? `${cur} ${word}` : word;
    if (g.measureText(next).width > max && cur) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildList(list: HTMLElement, onPick: () => void): void {
  const head = document.createElement("div");
  head.className = "list-head";
  const h = document.createElement("h2");
  h.textContent = "Inductees";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "text-btn";
  close.textContent = "Close";
  close.addEventListener("click", () => {
    list.hidden = true;
  });
  head.append(h, close);
  list.append(head);
  for (const item of ERAS) {
    const block = document.createElement("section");
    const title = document.createElement("h3");
    title.textContent = `${item.era}  ${eraRange(item.era)}`;
    block.append(title);
    for (const keeper of byEra(item.era)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${keeper.year}  ${keeper.name}`;
      btn.addEventListener("click", () => {
        onPick();
        openKeeper(keeper.year);
      });
      block.append(btn);
    }
    list.append(block);
  }
}
