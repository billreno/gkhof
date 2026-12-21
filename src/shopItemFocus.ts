// Museum Shop close-up inspection view.
//
// Billy: no info boxes in the Gift Shop (books excepted) — selecting an item should let the visitor
// look at it more closely. Clicking any non-book shop display eases the camera up close to that
// item, framed from its click-target bounds and the wall it faces: wall-mounted jerseys, tees and
// pennants straight on from the shop interior; shelf items from the front, slightly above.
// Walking is paused; W/S (or up/down) zoom in/out a little and A/D (or left/right) orbit around the
// item. The camera always stays inside the shop, in front of the item's wall and clear of the
// shelves. A small top-right "x", Escape, Q, Backspace or a click on the view glides back to where
// the visitor stood. No title, description or specs are shown — only the x and a tiny key hint.
import * as THREE from "three";
import type { ShopFocusSpace, ShopItemData } from "./giftShop";

interface Pose {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
}

export interface ShopItemFocusDeps {
  camera: THREE.PerspectiveCamera;
  container: HTMLElement;
  space: ShopFocusSpace;
  eye: number;
  getPose: () => Pose;
  applyPose: (pos: THREE.Vector3, yaw: number, pitch: number) => void;
  exitPointerLock: () => void;
}

export interface ShopItemFocusController {
  isActive: () => boolean;
  /** Frame the clicked shop item (hit = its click-target mesh, point = world hit point). */
  enter: (hit: THREE.Object3D, point?: THREE.Vector3) => void;
  exit: () => void;
  update: (dt: number) => void;
  destroy: () => void;
  /** Debug: framed view for an item, without moving the camera. */
  frameFor: (hit: THREE.Object3D, point?: THREE.Vector3) => ShopFrame;
  /** Debug: camera position (local) for an item at a given zoom / orbit. */
  inspectAt: (hit: THREE.Object3D, zoom: number, orbit: number, point?: THREE.Vector3) => { pos: [number, number, number]; frame: ShopFrame };
}

export interface ShopFrame {
  title: string;
  /** Local framed box [x0,x1,y0,y1,z0,z1]. */
  box: number[];
  /** Local outward facing normal (toward the shop interior). */
  normal: [number, number];
  shelf: boolean;
  target: [number, number, number];
  pos: [number, number, number];
  yaw: number;
  pitch: number;
  dist: number;
}

const CSS = [
  '.shop-focus{position:absolute;top:16px;right:16px;z-index:45;display:flex;flex-direction:column;align-items:flex-end;gap:7px;pointer-events:none;opacity:0;transition:opacity .35s ease}',
  '.shop-focus[hidden]{display:none}',
  '.shop-focus.is-on{opacity:1}',
  '.shop-focus-close{pointer-events:auto;width:40px;height:40px;border-radius:50%;border:1px solid rgba(214,178,104,.85);background:rgba(36,26,20,.72);color:#f3e6cf;font:300 26px/1 Montserrat,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:0 0 3px}',
  '.shop-focus-close:hover,.shop-focus-close:focus-visible{background:rgba(58,42,31,.9);outline:none}',
  '.shop-focus-hint{font:500 11.5px/1.3 Montserrat,system-ui,sans-serif;letter-spacing:.08em;color:rgba(243,230,207,.88);background:rgba(36,26,20,.55);border-radius:4px;padding:3px 8px;white-space:nowrap}',
  '@media (pointer:coarse){.shop-focus-hint .shop-esc,.shop-focus-hint .shop-look{display:none}}',
].join("");

function ensureStyle(): void {
  if (document.getElementById("shop-focus-css")) return;
  const st = document.createElement("style");
  st.id = "shop-focus-css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Books keep their reading popups; everything else in the shop gets the close-up. */
export function isShopBook(item: ShopItemData | undefined): boolean {
  return item?.action === "college" || item?.action === "gkhof";
}

export function createShopItemFocus(deps: ShopItemFocusDeps): ShopItemFocusController {
  const { camera, container, space, eye, getPose, applyPose, exitPointerLock } = deps;
  ensureStyle();

  const hud = document.createElement("div");
  hud.className = "shop-focus";
  hud.hidden = true;
  hud.innerHTML =
    '<button type="button" class="shop-focus-close" data-shop-close aria-label="Leave the close-up view" title="Leave (Esc)">&times;</button>' +
    '<span class="shop-focus-hint"><span class="shop-look">W/S zoom &middot; A/D orbit &middot; </span><span class="shop-esc">Esc &middot; </span>Q to return</span>';
  container.appendChild(hud);

  let active = false;
  let phase: "in" | "hold" | "out" | "idle" = "idle";
  let saved: Pose | null = null;
  let from: Pose | null = null;
  let to: Pose | null = null;
  let frame: ShopFrame | null = null;
  let t = 0;
  const DUR_IN = 0.95;
  const DUR_OUT = 0.85;

  const lookKeys = new Set<string>();
  const LOOK_KEYS: Record<string, "w" | "a" | "s" | "d"> = {
    w: "w", arrowup: "w", s: "s", arrowdown: "s", a: "a", arrowleft: "a", d: "d", arrowright: "d",
  };
  let zoom = 0; // -1 = pulled back a little, +1 = closer
  let orbit = 0; // radians around the item
  const ZOOM_RATE = 1.1;
  const ORBIT_RATE = 0.7;
  const ORBIT_MAX = THREE.MathUtils.degToRad(45);
  const typing = (t: EventTarget | null) =>
    t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  const onKeyDown = (event: KeyboardEvent) => {
    if (!active || phase === "out") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const k = LOOK_KEYS[event.key.toLowerCase()];
    if (!k || typing(event.target)) return;
    lookKeys.add(k);
    event.preventDefault();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    const k = LOOK_KEYS[event.key.toLowerCase()];
    if (k) lookKeys.delete(k);
  };
  const clearLookKeys = () => lookKeys.clear();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearLookKeys);

  const MARGIN = 0.2;
  /** Camera position allowed: inside the shop shell, in front of the item's wall, clear of fixtures. */
  function allowed(lx: number, y: number, lz: number, f: { normal: [number, number]; box: number[] }): boolean {
    if (lx < space.endX + MARGIN || lx > space.L - MARGIN) return false;
    if (lz < MARGIN || lz > space.inD - MARGIN) return false;
    if (y < 0.35 || y > space.ceiling - 0.25) return false;
    // Keep in front of the face the item is mounted on / displayed from.
    const [nx, nz] = f.normal;
    const [x0, x1, , , z0, z1] = f.box;
    const front = nx > 0.5 ? x1 : nx < -0.5 ? x0 : nz > 0.5 ? z1 : z0;
    const along = nx > 0.5 ? lx : nx < -0.5 ? -lx : nz > 0.5 ? lz : -lz;
    const frontAlong = nx > 0.5 ? front : nx < -0.5 ? -front : nz > 0.5 ? front : -front;
    if (along < frontAlong + 0.22) return false;
    for (const s of space.solids) {
      if (lx > s.x0 - 0.08 && lx < s.x1 + 0.08 && lz > s.z0 - 0.08 && lz < s.z1 + 0.08 && y < s.top + 0.1) return false;
    }
    return true;
  }

  function frameFor(hit: THREE.Object3D, point?: THREE.Vector3): ShopFrame {
    const item = hit.userData.shopItem as ShopItemData | undefined;
    let box = (item?.box ?? [-1, 1, 0, 2, -1, 1]).slice() as [number, number, number, number, number, number];
    if (item?.wide && point) {
      // Pennant strip along the back wall: frame the pennant nearest the click.
      const lp = space.toLocal(point.x, point.z);
      const half = 0.62;
      const cx = clamp(lp.x, box[0] + half, box[1] - half);
      box = [cx - half, cx + half, box[2], box[3], box[4], box[5]];
    }
    const [x0, x1, y0, y1, z0, z1] = box;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const cz = (z0 + z1) / 2;
    // Facing: the interior wall the item sits against (nearest wall to the box).
    const walls: { n: [number, number]; d: number }[] = [
      { n: [0, 1], d: z0 - 0 },
      { n: [0, -1], d: space.inD - z1 },
      { n: [1, 0], d: x0 - space.endX },
      { n: [-1, 0], d: space.L - x1 },
    ];
    walls.sort((a, b) => a.d - b.d);
    // The clickable pennant strip is the back-wall run, even when the framed pennant is near a corner.
    const normal: [number, number] = item?.wide ? [0, 1] : walls[0].n;
    // Shelf / counter items sit low; wall-hung items (jerseys, tees, pennants) are framed straight on.
    // Shelf / counter displays sit on the back-wall bookcase (normal +z) or on the low side unit
    // (normal -x, below the hanging tees). Jerseys on the entrance-end wall, the tees and the pennants
    // hang on walls and are framed straight on.
    const shelf = (normal[1] > 0.5 && cy < 1.9) || (normal[0] < -0.5 && cy < 1.3);

    const aspect = camera.aspect || 1.6;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const tanH = tanV * aspect;
    const across = normal[0] !== 0 ? z1 - z0 : x1 - x0;
    const depth = normal[0] !== 0 ? x1 - x0 : z1 - z0;
    const tall = y1 - y0;
    const needAcross = (across / 2 + 0.08) / Math.max(0.2, tanH * 0.8);
    const needTall = (tall / 2 + 0.08) / Math.max(0.2, tanV * 0.78);
    let dist = clamp(Math.max(needAcross, needTall) + depth / 2, 0.6, 3.2);

    const target = new THREE.Vector3(cx, cy, cz);
    const elev = shelf ? THREE.MathUtils.degToRad(24) : 0;
    const guard = { normal, box };
    let pos = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      pos = new THREE.Vector3(
        cx + normal[0] * dist * Math.cos(elev),
        cy + dist * Math.sin(elev) + (shelf ? 0.05 : 0),
        cz + normal[1] * dist * Math.cos(elev),
      );
      if (allowed(pos.x, pos.y, pos.z, guard)) break;
      // Too close to a fixture or wall ahead: back off a little.
      dist += 0.06;
    }
    const w = space.toWorld(pos.x, pos.z);
    const tw = space.toWorld(target.x, target.z);
    const worldPos = new THREE.Vector3(w.x, pos.y, w.z);
    const worldTarget = new THREE.Vector3(tw.x, target.y, tw.z);
    const dx = worldTarget.x - worldPos.x;
    const dz = worldTarget.z - worldPos.z;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(worldTarget.y - worldPos.y, Math.hypot(dx, dz));
    return {
      title: item?.title ?? "",
      box,
      normal,
      shelf,
      target: [target.x, target.y, target.z],
      pos: [pos.x, pos.y, pos.z],
      yaw,
      pitch,
      dist,
    };
  }

  /** Inspect pose for the current zoom / orbit, derived from the framed pose (local space). */
  function inspectPose(f: ShopFrame): Pose {
    const [tx, ty, tz] = f.target;
    let ox = f.pos[0] - tx;
    let oy = f.pos[1] - ty;
    let oz = f.pos[2] - tz;
    const horiz = Math.hypot(ox, oz) || 1;
    const baseR = Math.hypot(horiz, oy);
    // Orbit around the vertical through the target.
    const ca = Math.cos(orbit);
    const sa = Math.sin(orbit);
    const rx = ox * ca + oz * sa;
    const rz = -ox * sa + oz * ca;
    ox = rx;
    oz = rz;
    // Zoom: closer by up to 32 %, back by up to 25 %.
    const scale = zoom >= 0 ? 1 - 0.32 * zoom : 1 - 0.25 * zoom;
    let lx = tx + ox * scale;
    let ly = ty + oy * scale;
    let lz = tz + oz * scale;
    const guard = { normal: f.normal, box: f.box };
    if (!allowed(lx, ly, lz, guard)) {
      // Back off toward the framed pose until allowed.
      for (let k = 1; k <= 10; k++) {
        const s = scale + (1 - scale) * (k / 10) + 0.02 * k;
        lx = tx + ox * s;
        ly = ty + oy * s;
        lz = tz + oz * s;
        if (allowed(lx, ly, lz, guard)) break;
      }
      if (!allowed(lx, ly, lz, guard)) {
        lx = f.pos[0];
        ly = f.pos[1];
        lz = f.pos[2];
      }
    }
    void baseR;
    const w = space.toWorld(lx, lz);
    const tw = space.toWorld(tx, tz);
    const dx = tw.x - w.x;
    const dz = tw.z - w.z;
    return {
      pos: new THREE.Vector3(w.x, ly, w.z),
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.atan2(ty - ly, Math.hypot(dx, dz)),
    };
  }

  function stepLook(dt: number): void {
    const zi = (lookKeys.has("w") ? 1 : 0) - (lookKeys.has("s") ? 1 : 0);
    const oi = (lookKeys.has("d") ? 1 : 0) - (lookKeys.has("a") ? 1 : 0);
    zoom = clamp(zoom + zi * ZOOM_RATE * dt, -1, 1);
    orbit = clamp(orbit + oi * ORBIT_RATE * dt, -ORBIT_MAX, ORBIT_MAX);
  }

  function showHud(on: boolean): void {
    if (on) {
      hud.hidden = false;
      requestAnimationFrame(() => hud.classList.add("is-on"));
    } else {
      hud.classList.remove("is-on");
      window.setTimeout(() => {
        if (!active) hud.hidden = true;
      }, 360);
    }
  }

  function enter(hit: THREE.Object3D, point?: THREE.Vector3): void {
    if (active) return;
    active = true;
    exitPointerLock();
    const pose = getPose();
    saved = { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch };
    frame = frameFor(hit, point);
    const wp = space.toWorld(frame.pos[0], frame.pos[2]);
    to = { pos: new THREE.Vector3(wp.x, frame.pos[1], wp.z), yaw: frame.yaw, pitch: frame.pitch };
    from = { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch };
    t = 0;
    phase = "in";
    zoom = 0;
    orbit = 0;
    lookKeys.clear();
    showHud(true);
  }

  function exit(): void {
    if (!active || phase === "out") return;
    const cur = getPose();
    from = { pos: cur.pos.clone(), yaw: cur.yaw, pitch: cur.pitch };
    const back = saved ?? cur;
    to = { pos: new THREE.Vector3(back.pos.x, back.pos.y, back.pos.z), yaw: back.yaw, pitch: back.pitch };
    t = 0;
    phase = "out";
    showHud(false);
  }

  function finishExit(): void {
    if (to) applyPose(to.pos.clone(), to.yaw, to.pitch);
    active = false;
    phase = "idle";
    saved = null;
    from = null;
    to = null;
    frame = null;
    zoom = 0;
    orbit = 0;
    lookKeys.clear();
    hud.classList.remove("is-on");
    hud.hidden = true;
  }

  hud.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("[data-shop-close]")) exit();
  });

  function update(dt: number): void {
    if (!active || !from || !to) return;
    if (phase === "hold") {
      if (frame) {
        stepLook(dt);
        const p = inspectPose(frame);
        applyPose(p.pos, p.yaw, p.pitch);
      }
      return;
    }
    const dur = phase === "in" ? DUR_IN : DUR_OUT;
    t = Math.min(1, t + dt / dur);
    const k = easeInOut(t);
    const pos = from.pos.clone().lerp(to.pos, k);
    applyPose(pos, lerpAngle(from.yaw, to.yaw, k), from.pitch + (to.pitch - from.pitch) * k);
    if (t >= 1) {
      if (phase === "in") {
        phase = "hold";
        applyPose(to.pos.clone(), to.yaw, to.pitch);
      } else finishExit();
    }
  }

  function destroy(): void {
    hud.remove();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", clearLookKeys);
  }

  const inspectAt = (hit: THREE.Object3D, z: number, o: number, point?: THREE.Vector3) => {
    const fr = frameFor(hit, point);
    zoom = z;
    orbit = o;
    const p = inspectPose(fr);
    zoom = 0;
    orbit = 0;
    const l = space.toLocal(p.pos.x, p.pos.z);
    return { pos: [l.x, p.pos.y, l.z] as [number, number, number], frame: fr };
  };

  return { isActive: () => active, enter, exit, update, destroy, frameFor, inspectAt };
}
