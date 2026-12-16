import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { byEra, cardFile, eraLabel, eraRange, findKeeper, inductees, type Era } from "./data";
import { isOverlayOpen, openKeeper } from "./overlay";
import { isMapOpen, mapTextureCanvas, openMap } from "./map";

const EYE = 1.62;
const RADIUS = 0.32;
const ENTRANCE_MARGIN = 0.5;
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
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    garbage.mats.add(mat);
    const mapped = mat as THREE.Material & { map?: THREE.Texture | null };
    if (mapped.map) garbage.maps.add(mapped.map);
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
  placeDoors(scene, trackGeo, trackMat, garbage);
  const mapSpot = placeMapExhibit(scene, layout.branches[0], pickables, garbage, trackGeo, trackMat);
  {
    // Invisible barrier just inside the entrance doors, so the visitor stops before the glass.
    const fb = frameAt(0.45);
    obstacles.push({ x: fb.x, z: fb.z, hx: 12, hz: 0.1, yaw: Math.atan2(-fb.lz, fb.lx) });
  }
  const host = placeHost(scene, obstacles, trackGeo, trackMat);
  pickables.push(host.hit);

  const bubble = document.createElement("div");
  bubble.className = "host-bubble";
  bubble.hidden = true;
  bubble.setAttribute("role", "status");
  bubble.innerHTML = coarse
    ? `<p>Welcome to the Women's Goalkeeper Hall of Fame! Walk up to any card to read her story, and visit the map to see where our keepers come from.</p><p class="host-hint">Drag to look around, use the arrows to walk and turn, and tap a card to open it.</p>`
    : `<p>Welcome to the Women's Goalkeeper Hall of Fame! Walk up to any card to read her story, and visit the map to see where our keepers come from.</p><p class="host-hint">Click to look around, use W A S D to walk, Q and E to turn, and click a card to open it.</p>`;
  hall.append(bubble);
  const bubblePos = new THREE.Vector3();
  let hostPinned = false;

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
      if (isOverlayOpen() || isMapOpen() || !list.hidden) return;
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
    if (!isOverlayOpen() && !isMapOpen() && !coarse) enter.classList.remove("is-hidden");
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
    if (!hit) return;
    if (hit.object.userData.host) {
      hostPinned = true;
      return;
    }
    if (hit.object.userData.exhibit === "map") {
      openMap();
      return;
    }
    const year = hit.object.userData.year as number | undefined;
    if (year) openKeeper(year);
  };
  const endLook = (event: PointerEvent) => {
    if (event.pointerId !== lookId) return;
    lookId = -1;
    if (dragged || isOverlayOpen() || isMapOpen()) return;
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
    const hostD = Math.hypot(host.x - camera.position.x, host.z - camera.position.z);
    if (hostD > 6.5) hostPinned = false;
    const hostNear = hostD < 5.6;
    host.update(now / 1000, hostNear || hostPinned, dt);
    const showBubble = (hostNear || hostPinned) && !isOverlayOpen() && !isMapOpen() && list.hidden;
    if (showBubble) {
      bubblePos.set(host.x, 2.05, host.z).project(camera);
      const inFront = bubblePos.z < 1 && Math.abs(bubblePos.x) < 1.3;
      bubble.hidden = !inFront;
      if (inFront) {
        const bw = hall.clientWidth;
        const bh = hall.clientHeight;
        const half = bubble.offsetWidth / 2 + 12;
        const px = Math.max(half, Math.min(bw - half, ((bubblePos.x + 1) / 2) * bw));
        bubble.style.left = `${px}px`;
        bubble.style.setProperty("--tail", `${Math.max(-bubble.offsetWidth / 2 + 22, Math.min(bubble.offsetWidth / 2 - 22, ((bubblePos.x + 1) / 2) * bw - px))}px`);
        bubble.style.top = `${((1 - bubblePos.y) / 2) * bh}px`;
      }
    } else bubble.hidden = true;
    if (!isOverlayOpen() && !isMapOpen() && list.hidden) move(dt);
    const year = nearest(camera, spots);
    const keeper = year ? findKeeper(year) : undefined;
    if (keeper) prompt.textContent = keeper.name;
    else if (Math.hypot(mapSpot.x - camera.position.x, mapSpot.z - camera.position.z) < 4.6) prompt.textContent = "Map";
    else prompt.textContent = "";
    renderer.render(scene, camera);
    holder.raf = requestAnimationFrame(loop);
  };
  holder.raf = requestAnimationFrame(loop);
  if (import.meta.env.DEV) {
    (window as unknown as { __hall: unknown }).__hall = {
      frameAt,
      set: (x: number, z: number, yaw: number) => {
        camera.position.set(x, EYE, z);
        mobileYaw = yaw;
        applyLook(yaw, 0);
      },
      pos: () => [camera.position.x, camera.position.z],
    };
  }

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
  trackMat: TrackMat,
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
  if (capEnds) entranceWall(wall, wallIdx, base, baseIdx, first.left, first.right);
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
  trackMat: TrackMat,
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
  trackMat: TrackMat,
): void {
  const cardGeo = trackGeo(new THREE.PlaneGeometry(CARD_W, CARD_H));
  const eraGeo = trackGeo(new THREE.PlaneGeometry(1.7, 0.42));
  for (const card of cards) {
    const frame = frameAt(card.s);
    const outward = wallOutward(frame, card.side);
    const h = card.side === 1 ? frame.hL : frame.hR;
    const x = frame.x + outward.x * (h - 0.06);
    const z = frame.z + outward.z * (h - 0.06);
    const yaw = Math.atan2(-outward.x, -outward.z);
    const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf69b48, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.position.set(x, 1.7, z);
    mesh.rotation.y = yaw;
    mesh.userData.year = card.year;
    scene.add(mesh);
    pickables.push(mesh);
    spots.push({ year: card.year, x, z });

    if (card.era) {
      const era = ERAS.find((item) => item.year === card.year);
      if (!era) continue;
      const map = eraTexture(eraLabel(era.era), eraRange(era.era));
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
  trackMat: TrackMat,
): void {
  placeTitle(scene, trackGeo, trackMat);
}

/**
 * Title on the back wall of the lobby, above the entrance doors, facing the way
 * the visitor walks. Flat lettering on the wall in the card faces, with a thin
 * dark rule and one short orange rule. No panel, no border box.
 */
function placeTitle(
  scene: THREE.Scene,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: <T extends THREE.Material>(mat: T) => T,
): void {
  const f = frameAt(0);
  const w = 3.7;
  const h = w * (TITLE_TEX_H / TITLE_TEX_W);
  const mesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(w, h)),
    trackMat(new THREE.MeshBasicMaterial({ map: titleTexture(), transparent: true, side: THREE.DoubleSide })),
  );
  // Sits just in front of the back wall (which is at s = 0), centered between the side walls.
  const inset = 0.035;
  mesh.position.set(f.x + f.tx * inset, TITLE_Y, f.z + f.tz * inset);
  mesh.rotation.y = Math.atan2(f.tx, f.tz);
  scene.add(mesh);
}

/** Entrance wall at s = 0, with a doorway left open for the glass doors. */
const DOOR_W = 3.3;
const DOOR_H = 2.5;
const TITLE_TEX_W = 2048;
const TITLE_TEX_H = 560;
const TITLE_Y = 3.1;

function entranceWall(
  wall: number[],
  wallIdx: number[],
  base: number[],
  baseIdx: number[],
  a: Pt,
  b: Pt,
): void {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const ux = (b.x - a.x) / len;
  const uz = (b.z - a.z) / len;
  const mid = len / 2;
  const l = mid - DOOR_W / 2;
  const r = mid + DOOR_W / 2;
  const at_ = (d: number): Pt => ({ x: a.x + ux * d, z: a.z + uz * d });
  const pL = at_(l);
  const pR = at_(r);
  // Side pieces, full height, with baseboard.
  band(wall, wallIdx, base, baseIdx, a, pL);
  band(wall, wallIdx, base, baseIdx, pR, b);
  // Header above the doors.
  pushQuad(wall, wallIdx, at(pL, DOOR_H), at(pR, DOOR_H), at(pR, CEILING), at(pL, CEILING));
}

type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;

function placeDoors(
  scene: THREE.Scene,
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  garbage: { maps: Set<THREE.Texture> },
): void {
  const f = frameAt(0);
  const group = new THREE.Group();
  // Local +z points out of the hall through the doorway; local +x runs along the wall.
  group.position.set(f.x, 0, f.z);
  group.rotation.y = Math.atan2(-f.tx, -f.tz);
  scene.add(group);

  const metal = trackMat(new THREE.MeshBasicMaterial({ color: 0x2c2825 }));
  const metalLight = trackMat(new THREE.MeshBasicMaterial({ color: 0x4a4440 }));
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = metal) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  const W = DOOR_W;
  const H = DOOR_H;
  const side = 0.6; // fixed sidelight on each side
  const jamb = 0.07;
  const leafW = (W - side * 2) / 2;

  // Daylight outside: a bright, soft gradient a little beyond the glass.
  const sky = canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#f4f8fb");
    grad.addColorStop(0.45, "#ffffff");
    grad.addColorStop(0.72, "#f3f1ea");
    grad.addColorStop(1, "#dfe3df");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, w * 0.55);
    glow.addColorStop(0, "rgba(255,255,255,0.95)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  }, 256, 256);
  garbage.maps.add(sky);
  const outside = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W + 1.6, H + 1.2)), trackMat(new THREE.MeshBasicMaterial({ map: sky })));
  outside.position.set(0, H / 2 + 0.2, 0.55);
  outside.rotation.y = Math.PI;
  group.add(outside);

  // Glass: slightly tinted, a little transparent so the daylight shows through, with a soft reflection streak.
  const glassTex = canvasTexture((g, w, h) => {
    g.fillStyle = "#c9d9df";
    g.fillRect(0, 0, w, h);
    const streak = g.createLinearGradient(0, h, w, 0);
    streak.addColorStop(0.0, "rgba(255,255,255,0)");
    streak.addColorStop(0.36, "rgba(255,255,255,0)");
    streak.addColorStop(0.46, "rgba(255,255,255,0.55)");
    streak.addColorStop(0.52, "rgba(255,255,255,0.18)");
    streak.addColorStop(0.62, "rgba(255,255,255,0)");
    streak.addColorStop(1.0, "rgba(255,255,255,0)");
    g.fillStyle = streak;
    g.fillRect(0, 0, w, h);
    const top = g.createLinearGradient(0, 0, 0, h);
    top.addColorStop(0, "rgba(255,255,255,0.35)");
    top.addColorStop(0.5, "rgba(255,255,255,0)");
    g.fillStyle = top;
    g.fillRect(0, 0, w, h);
  }, 256, 256);
  garbage.maps.add(glassTex);
  const glass = trackMat(
    new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide }),
  );
  const pane = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), glass);
    m.position.set(x, y, 0.0);
    group.add(m);
  };
  pane(W, H, 0, H / 2);

  const fz = 0.0;
  const fd = 0.09;
  // Outer frame.
  box(jamb, H + jamb, fd, -W / 2, H / 2, fz);
  box(jamb, H + jamb, fd, W / 2, H / 2, fz);
  box(W + jamb * 2, jamb, fd, 0, H + jamb / 2, fz);
  // Threshold.
  box(W + jamb * 2, 0.035, 0.16, 0, 0.0175, fz, metalLight);
  // Mullions between sidelights and doors.
  const mullX = W / 2 - side;
  box(0.06, H, fd, -mullX, H / 2, fz);
  box(0.06, H, fd, mullX, H / 2, fz);
  // Meeting stile between the two leaves.
  box(0.05, H, fd, 0, H / 2, fz);
  // Door leaf rails: bottom kick rail and top rail on each leaf.
  for (const sgn of [-1, 1]) {
    const cx = sgn * leafW / 2;
    box(leafW, 0.2, fd * 0.8, cx, 0.1, fz);
    box(leafW, 0.07, fd * 0.8, cx, H - 0.035, fz);
    // Push bar across each leaf.
    const barY = 1.05;
    box(leafW - 0.22, 0.045, 0.035, cx, barY, -0.075, metalLight);
    for (const e of [-1, 1]) {
      box(0.03, 0.03, 0.07, cx + e * (leafW - 0.22) / 2, barY, -0.04, metalLight);
    }
  }
}

/** Map exhibit on the end wall of the right-hand corridor. Returns the panel position. */
function placeMapExhibit(
  scene: THREE.Scene,
  rings: Ring[],
  pickables: THREE.Object3D[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: TrackGeo,
  trackMat: TrackMat,
): Pt {
  const br = FUTURE_BRANCHES[0];
  const atSide = (s: number): Pt => {
    const fr = frameAt(s);
    return br.side === 1 ? fr.left : fr.right;
  };
  const jambA = atSide(br.s - br.mouth);
  const jambB = atSide(br.s + br.mouth);
  const door = frameAt(br.s);
  const dirx = door.tx * Math.cos(br.turn) + door.lx * Math.sin(br.turn);
  const dirz = door.tz * Math.cos(br.turn) + door.lz * Math.sin(br.turn);
  const len = Math.hypot(dirx, dirz) || 1;
  const tx = dirx / len;
  const tz = dirz / len;
  const mid = { x: (jambA.x + jambB.x) / 2, z: (jambA.z + jambB.z) / 2 };
  // The branch rings stop at the last step before br.length, so use the built end wall.
  const lastRing = rings[rings.length - 1];
  const end = { x: lastRing.x, z: lastRing.z };
  // Inward normal of the end wall points back down the corridor.
  const nx = -tx;
  const nz = -tz;
  const yaw = Math.atan2(nx, nz);

  const mapW = 3.7;
  const mapH = mapW * (520 / 960);
  const frame = 0.07;
  const cy = 1.92;

  const canvas = mapTextureCanvas();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  garbage.maps.add(tex);

  const panel = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(mapW, mapH)),
    trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })),
  );
  panel.position.set(end.x + nx * 0.05, cy, end.z + nz * 0.05);
  panel.rotation.y = yaw;
  panel.userData.exhibit = "map";
  scene.add(panel);
  pickables.push(panel);

  // Thin dark frame: a slightly larger dark plane behind the map, plus a narrow cream mat.
  const dark = trackMat(new THREE.MeshBasicMaterial({ color: 0x2a1e16, side: THREE.DoubleSide }));
  const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf7f1e6, side: THREE.DoubleSide }));
  const backing = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mapW + frame * 2 + 0.16, mapH + frame * 2 + 0.16)), dark);
  backing.position.set(end.x + nx * 0.025, cy, end.z + nz * 0.025);
  backing.rotation.y = yaw;
  scene.add(backing);
  const matBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mapW + 0.16, mapH + 0.16)), mat);
  matBoard.position.set(end.x + nx * 0.038, cy, end.z + nz * 0.038);
  matBoard.rotation.y = yaw;
  scene.add(matBoard);

  // Small museum wall label below the frame.
  const labelTex = canvasTexture((g, w, h) => {
    g.fillStyle = "#f7f1e6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a1e16";
    g.lineWidth = 6;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = "#2a1e16";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.font = "600 92px Teko, sans-serif";
    g.fillText("MAP", 44, 92);
    g.fillStyle = "#e07a28";
    g.fillRect(44, 140, 70, 7);
    g.fillStyle = "#2a1e16";
    g.font = "500 34px Montserrat, sans-serif";
    g.fillText("Where the inductees come from.", 44, 196);
    g.fillText("Walk up and select the map", 44, 244);
    g.fillText("to choose a country.", 44, 288);
  }, 640, 330);
  garbage.maps.add(labelTex);
  const label = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.78, 0.4)),
    trackMat(new THREE.MeshBasicMaterial({ map: labelTex, side: THREE.DoubleSide })),
  );
  label.position.set(end.x + nx * 0.03, cy - mapH / 2 - 0.36, end.z + nz * 0.03);
  label.rotation.y = yaw;
  scene.add(label);

  return { x: panel.position.x, z: panel.position.z };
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
  trackMat: TrackMat,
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
    // Keep the visitor a little back from the entrance doors so the glass never clips the camera.
    if ((x - a.x) * a.tx + (z - a.z) * a.tz < ENTRANCE_MARGIN) return false;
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
    g.clearRect(0, 0, w, h);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ink = "#2a1e16";
    const setFont = (weight: number, size: number, spacing: number) => {
      g.font = String(weight) + " " + String(size) + "px Teko, sans-serif";
      g.letterSpacing = String(spacing) + "px";
    };
    g.fillStyle = ink;
    setFont(600, 112, 18);
    g.fillText("WOMEN'S GOALKEEPER", w / 2, 100);
    setFont(700, 270, 24);
    g.fillText("HALL OF FAME", w / 2, 290);
    g.letterSpacing = "0px";
    // Thin dark rule, broken by one short orange rule.
    const y = 432;
    g.fillStyle = ink;
    g.fillRect(w / 2 - 560, y, 470, 4);
    g.fillRect(w / 2 + 90, y, 470, 4);
    g.fillStyle = "#e07a28";
    g.fillRect(w / 2 - 62, y - 2, 124, 8);
    g.fillStyle = ink;
    g.font = "500 48px Montserrat, sans-serif";
    g.letterSpacing = "14px";
    g.fillText("1990 \u2013 2025", w / 2 + 7, 500);
    g.letterSpacing = "0px";
  }, TITLE_TEX_W, TITLE_TEX_H);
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
    title.textContent = `${eraLabel(item.era)}  ${eraRange(item.era)}`;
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

/**
 * Friendly cartoon host near the entrance lobby. Built from rounded primitives,
 * unlit flat colors to match the hall. Returns an update function for the idle
 * animation (bob, breathing, wave when the visitor is near).
 */
const HOST_S = 4.3;
const HOST_LAT = -2.0;

type Host = { x: number; z: number; hit: THREE.Object3D; update: (t: number, near: boolean, dt: number) => void };

function placeHost(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  trackGeo: TrackGeo,
  trackMat: TrackMat,
): Host {
  const f = frameAt(HOST_S);
  const x = f.x + f.lx * HOST_LAT;
  const z = f.z + f.lz * HOST_LAT;
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  // Face back toward the entrance / the visitor's start.
  const sp = frameAt(1.05);
  root.rotation.y = Math.atan2(sp.x - x, sp.z - z);
  scene.add(root);

  const body = new THREE.Group();
  root.add(body);

  const mat = (color: number) => trackMat(new THREE.MeshBasicMaterial({ color }));
  const SKIN = mat(0xf1c9a5);
  const JACKET = mat(0xd23b32);
  const JACKET_DARK = mat(0xb02c26);
  const SHIRT = mat(0xf6efe2);
  const PANTS = mat(0x3a3f4d);
  const SHOE = mat(0x2a2420);
  const HAIR = mat(0x4a3328);
  const INK = mat(0x2a1e16);
  const WHITE = mat(0xffffff);
  const BLUSH = trackMat(new THREE.MeshBasicMaterial({ color: 0xf09a86, transparent: true, opacity: 0.55 }));

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, px = 0, py = 0, pz = 0) => {
    const mesh = new THREE.Mesh(trackGeo(geo), m);
    mesh.position.set(px, py, pz);
    parent.add(mesh);
    return mesh;
  };

  // Soft shadow disc on the floor.
  const shadow = add(root, new THREE.CircleGeometry(0.42, 24), trackMat(new THREE.MeshBasicMaterial({ color: 0x8f7240, transparent: true, opacity: 0.45 })), 0, 0.006, 0);
  shadow.rotation.x = -Math.PI / 2;

  // Legs and shoes.
  for (const sx of [-1, 1]) {
    add(body, new THREE.CapsuleGeometry(0.085, 0.5, 4, 12), PANTS, sx * 0.115, 0.42, 0);
    const shoe = add(body, new THREE.SphereGeometry(0.11, 16, 12), SHOE, sx * 0.115, 0.075, 0.05);
    shoe.scale.set(1, 0.62, 1.45);
  }

  // Torso in the red jacket, slightly tapered and rounded.
  const torso = add(body, new THREE.CapsuleGeometry(0.25, 0.34, 6, 18), JACKET, 0, 1.02, 0);
  torso.scale.set(1.08, 1, 0.82);
  // Shirt collar / front panel.
  const shirt = add(body, new THREE.CylinderGeometry(0.1, 0.07, 0.3, 12), SHIRT, 0, 1.2, 0.165);
  shirt.scale.z = 0.35;
  // Jacket hem.
  const hem = add(body, new THREE.CylinderGeometry(0.265, 0.27, 0.06, 18), JACKET_DARK, 0, 0.77, 0);
  hem.scale.z = 0.8;

  // Arms: shoulder pivots so the right arm can wave.
  const arm = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.29, 1.24, 0);
    body.add(pivot);
    add(pivot, new THREE.SphereGeometry(0.1, 14, 10), JACKET, 0, 0, 0);
    const upper = add(pivot, new THREE.CapsuleGeometry(0.075, 0.4, 4, 12), JACKET, 0, -0.26, 0);
    void upper;
    add(pivot, new THREE.SphereGeometry(0.078, 14, 10), SKIN, 0, -0.55, 0.01);
    return pivot;
  };
  const armL = arm(-1);
  const armR = arm(1);
  armL.rotation.z = -0.16;
  armR.rotation.z = 0.16;

  // Neck and head.
  add(body, new THREE.CylinderGeometry(0.07, 0.08, 0.1, 12), SKIN, 0, 1.4, 0);
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  body.add(head);
  const skull = add(head, new THREE.SphereGeometry(0.225, 24, 18), SKIN);
  skull.scale.set(1, 1.04, 0.96);
  // Hair: a soft cap with a little fringe, short and neutral.
  const hair = add(head, new THREE.SphereGeometry(0.236, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), HAIR, 0, 0.012, -0.01);
  hair.scale.set(1, 1.02, 0.98);
  const fringe = add(head, new THREE.SphereGeometry(0.12, 16, 12), HAIR, -0.07, 0.15, 0.15);
  fringe.scale.set(1.3, 0.55, 0.6);
  fringe.rotation.z = 0.35;
  for (const sx of [-1, 1]) {
    const ear = add(head, new THREE.SphereGeometry(0.045, 10, 8), SKIN, sx * 0.215, -0.01, 0);
    ear.scale.x = 0.6;
  }

  // Face: big soft eyes with highlights, small nose, smile, blush.
  for (const sx of [-1, 1]) {
    const eye = add(head, new THREE.SphereGeometry(0.034, 12, 10), INK, sx * 0.08, 0.025, 0.2);
    eye.scale.z = 0.5;
    const hi = add(head, new THREE.SphereGeometry(0.011, 8, 6), WHITE, sx * 0.08 + 0.011, 0.037, 0.216);
    hi.scale.z = 0.5;
    const cheek = add(head, new THREE.SphereGeometry(0.038, 12, 8), BLUSH, sx * 0.135, -0.045, 0.172);
    cheek.scale.set(1.2, 0.7, 0.3);
  }
  const nose = add(head, new THREE.SphereGeometry(0.024, 10, 8), SKIN, 0, -0.02, 0.222);
  nose.scale.set(0.9, 0.8, 0.8);
  const smile = add(head, new THREE.TorusGeometry(0.055, 0.009, 6, 18, Math.PI), INK, 0, -0.075, 0.2);
  smile.rotation.z = Math.PI;

  // Invisible-to-eye? No: click target is the visible meshes.
  const hit = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.95, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hit.position.set(x, 0.97, z);
  hit.userData.host = true;
  scene.add(hit);

  obstacles.push({ x, z, hx: 0.42, hz: 0.42, yaw: 0 });

  let wave = 0;
  const update = (t: number, near: boolean, dt: number) => {
    const breath = Math.sin(t * 1.8);
    body.position.y = 0.012 * Math.sin(t * 1.8) + 0.004;
    torso.scale.y = 1 + 0.015 * breath;
    head.rotation.z = 0.04 * Math.sin(t * 0.9);
    head.rotation.y = 0.08 * Math.sin(t * 0.6);
    wave += ((near ? 1 : 0) - wave) * Math.min(1, dt * 4);
    // Rest: arm hangs slightly out. Wave: arm raised beside the head, swinging.
    const rest = 0.16;
    const raised = 2.45 + 0.28 * Math.sin(t * 7);
    armR.rotation.z = rest + (raised - rest) * wave;
    armL.rotation.z = -rest - 0.05 * Math.sin(t * 1.8);
  };
  return { x, z, hit, update };
}
