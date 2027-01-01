import * as THREE from "three";
import { IS_MOBILE_TIER } from "./mobileTier";

/**
 * Mobile proximity room streaming.
 *
 * On mobile only: heavy side rooms (Archive Rooms 1-4) are not built at startup.
 * Each frame the visitor position is checked; a room is built when the visitor is
 * within LOAD_DIST of it, and a built room that is farther than UNLOAD_DIST is
 * packed: its GPU geometry/textures are disposed and its canvas backing stores are
 * compressed to WebP and released. Coming back within LOAD_DIST restores it
 * (decoding the WebP back into the canvases) before it is shown again.
 * The gap between LOAD_DIST and UNLOAD_DIST is the hysteresis that stops thrashing.
 *
 * Desktop never calls into this module's behaviour (IS_MOBILE_TIER guard).
 */

export const LOAD_DIST = 17;
export const UNLOAD_DIST = 25;

type Packed = { url: string; w: number; h: number };

interface RoomRec {
  id: string;
  center: { x: number; z: number };
  built: boolean;
  packed: boolean;
  restoring: boolean;
  group: THREE.Object3D | null;
  build: () => THREE.Object3D | null;
  packedTex: Map<THREE.Texture, Packed>;
}

const rooms: RoomRec[] = [];
let fadeEl: HTMLDivElement | null = null;
let fadeCount = 0;

function showFade(): void {
  fadeCount++;
  if (!fadeEl) {
    fadeEl = document.createElement("div");
    fadeEl.className = "room-fade";
    fadeEl.setAttribute("aria-hidden", "true");
    fadeEl.style.cssText =
      "position:fixed;inset:0;z-index:140;pointer-events:none;background:#1e1b18;opacity:0;transition:opacity .18s ease;";
    document.body.appendChild(fadeEl);
  }
  fadeEl.style.opacity = "0.55";
}
function hideFade(): void {
  fadeCount = Math.max(0, fadeCount - 1);
  if (fadeEl && fadeCount === 0) fadeEl.style.opacity = "0";
}

export function registerDeferredRoom(
  id: string,
  center: { x: number; z: number },
  build: () => THREE.Object3D | null,
): void {
  if (!IS_MOBILE_TIER) return;
  rooms.push({ id, center, built: false, packed: false, restoring: false, group: null, build, packedTex: new Map() });
}

function eachMaterialTexture(root: THREE.Object3D, fn: (t: THREE.Texture) => void): void {
  const seen = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (!m) continue;
      const anyM = m as unknown as Record<string, unknown>;
      for (const key of Object.keys(anyM)) {
        const t = anyM[key] as THREE.Texture | undefined;
        if (t && (t as THREE.Texture).isTexture && !seen.has(t)) {
          seen.add(t);
          fn(t);
        }
      }
      // Uniform textures (shader materials)
      const uniforms = (m as unknown as { uniforms?: Record<string, { value: unknown }> }).uniforms;
      if (uniforms) {
        for (const u of Object.values(uniforms)) {
          const t = u?.value as THREE.Texture | undefined;
          if (t && (t as THREE.Texture).isTexture && !seen.has(t)) {
            seen.add(t);
            fn(t);
          }
        }
      }
    }
  });
}

function packRoom(rec: RoomRec): void {
  const g = rec.group;
  if (!g || rec.packed) return;
  g.visible = false;
  g.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });
  eachMaterialTexture(g, (t) => {
    const img = t.image as HTMLCanvasElement | undefined;
    if (img && typeof HTMLCanvasElement !== "undefined" && img instanceof HTMLCanvasElement && img.width > 0 && img.height > 0) {
      try {
        const url = img.toDataURL("image/webp", 0.86);
        rec.packedTex.set(t, { url, w: img.width, h: img.height });
        img.width = 0;
        img.height = 0;
      } catch {
        /* keep canvas if encoding fails */
      }
    }
    t.dispose();
  });
  rec.packed = true;
}

function restoreRoom(rec: RoomRec, done: () => void): void {
  const g = rec.group;
  if (!g) {
    done();
    return;
  }
  const entries = [...rec.packedTex.entries()];
  rec.packedTex.clear();
  if (!entries.length) {
    g.visible = true;
    rec.packed = false;
    done();
    return;
  }
  let left = entries.length;
  const finish = () => {
    left--;
    if (left <= 0) {
      g.visible = true;
      rec.packed = false;
      done();
    }
  };
  for (const [t, p] of entries) {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = p.w;
      c.height = p.h;
      c.getContext("2d")?.drawImage(im, 0, 0);
      t.image = c;
      t.needsUpdate = true;
      finish();
    };
    im.onerror = () => finish();
    im.src = p.url;
  }
}

function buildRoom(rec: RoomRec): void {
  if (rec.built) return;
  rec.built = true;
  try {
    rec.group = rec.build();
  } catch (e) {
    console.error("room build failed", rec.id, e);
  }
}

/** Distance from point to room center. */
function dist(rec: RoomRec, x: number, z: number): number {
  return Math.hypot(rec.center.x - x, rec.center.z - z);
}

/**
 * Call every frame (mobile). Builds/restores rooms near the visitor and packs far ones.
 * Builds synchronously so a teleport into a room never shows it unbuilt.
 */
export function updateMobileRooms(x: number, z: number): void {
  lastPos = { x, z };
  if (!IS_MOBILE_TIER || !rooms.length) return;
  for (const rec of rooms) {
    const d = dist(rec, x, z);
    if (d <= LOAD_DIST) {
      if (!rec.built) buildRoom(rec);
      else if (rec.packed && !rec.restoring) {
        rec.restoring = true;
        showFade();
        restoreRoom(rec, () => {
          rec.restoring = false;
          hideFade();
        });
      }
    } else if (d >= UNLOAD_DIST && rec.built && !rec.packed && !rec.restoring) {
      packRoom(rec);
    }
  }
}

/** Build every deferred room immediately (used only for debugging). */
export function buildAllMobileRooms(): void {
  for (const rec of rooms) if (!rec.built) buildRoom(rec);
}

export let lastPos = { x: 0, z: 0 };
export function mobileRoomState(): any {
  return { pos: lastPos, rooms: rooms.map((r) => ({ id: r.id, built: r.built, packed: r.packed, center: r.center, d: Math.round(dist(r, lastPos.x, lastPos.z)) })) };
}

if (typeof window !== "undefined") {
  (window as unknown as { __gkhofRooms?: () => unknown }).__gkhofRooms = () => mobileRoomState();
}

/**
 * Mobile: pack (dispose GPU + compress canvases) named groups that are far from the visitor,
 * e.g. the Research Library and Museum Shop, which are built at startup because other code
 * reads their spots. They are restored when approached.
 */
export function registerPackableGroup(id: string, group: THREE.Object3D | null | undefined): void {
  if (!IS_MOBILE_TIER || !group) return;
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3());
  rooms.push({
    id,
    center: { x: c.x, z: c.z },
    built: true,
    packed: false,
    restoring: false,
    group,
    build: () => group,
    packedTex: new Map(),
  });
}
