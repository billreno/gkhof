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

type Packed = { url: string; w: number; h: number; canvas: HTMLCanvasElement };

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
      const plaster = m.userData?.mobilePlaster as THREE.Texture | undefined;
      if (plaster?.isTexture && !seen.has(plaster)) {
        seen.add(plaster);
        fn(plaster);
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

  // Never release a resource that is also used by another part of the museum.
  let top: THREE.Object3D = g;
  while (top.parent) top = top.parent;
  const outsideTextures = new Set<THREE.Texture>();
  const outsideSources = new Set<THREE.Source>();
  const outsideImages = new Set<unknown>();
  const outsideGeometry = new Set<THREE.BufferGeometry>();
    const walk = (o: THREE.Object3D): void => {
    if (o === g) return;
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) outsideGeometry.add(mesh.geometry);
    const mat = mesh.material;
    if (mat) {
      for (const m of Array.isArray(mat) ? mat : [mat]) {
        if (!m) continue;
        const anyM = m as unknown as Record<string, unknown>;
        for (const v of Object.values(anyM)) {
          const t = v as THREE.Texture | undefined;
          if (t && t.isTexture) outsideTextures.add(t);
        }
        const plaster = m.userData?.mobilePlaster as THREE.Texture | undefined;
        if (plaster?.isTexture) outsideTextures.add(plaster);
        const uniforms = (m as THREE.ShaderMaterial).uniforms;
        if (uniforms) {
          for (const u of Object.values(uniforms)) {
            const t = u?.value as THREE.Texture | undefined;
            if (t && t.isTexture) outsideTextures.add(t);
          }
        }
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(top);
  for (const t of outsideTextures) {
    outsideSources.add(t.source);
    if (t.image) outsideImages.add(t.image);
  }

  g.visible = false;
  g.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !outsideGeometry.has(mesh.geometry)) mesh.geometry.dispose();
  });

  const encoded = new Map<HTMLCanvasElement, Packed>();
  eachMaterialTexture(g, (t) => {
    const img = t.image as HTMLCanvasElement | undefined;
    if (outsideTextures.has(t) || outsideSources.has(t.source) || (img && outsideImages.has(img))) return;
    if (img && typeof HTMLCanvasElement !== "undefined" && img instanceof HTMLCanvasElement) {
      const existing = encoded.get(img);
      if (existing) {
        rec.packedTex.set(t, existing);
      } else if (img.width > 0 && img.height > 0) {
        try {
          const url = img.toDataURL("image/webp", 0.86);
          const p = { url, w: img.width, h: img.height, canvas: img };
          encoded.set(img, p);
          rec.packedTex.set(t, p);
          img.width = 0;
          img.height = 0;
        } catch {
          /* keep canvas if encoding fails */
        }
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
  const groups = new Map<Packed, THREE.Texture[]>();
  for (const [t, p] of rec.packedTex) {
    const list = groups.get(p);
    if (list) list.push(t);
    else groups.set(p, [t]);
  }
  rec.packedTex.clear();
  if (!groups.size) {
    g.visible = true;
    rec.packed = false;
    done();
    return;
  }
  let left = groups.size;
  const finish = () => {
    left--;
    if (left <= 0) {
      g.visible = true;
      rec.packed = false;
      done();
    }
  };
  for (const [p, textures] of groups) {
    const im = new Image();
    const restore = (ok: boolean) => {
      const c = document.createElement("canvas");
      c.width = p.w;
      c.height = p.h;
      const g2 = c.getContext("2d");
      if (g2) {
        if (ok) g2.drawImage(im, 0, 0, p.w, p.h);
        else {
          g2.fillStyle = "#e6e1d6";
          g2.fillRect(0, 0, p.w, p.h);
        }
      }
      for (const t of textures) {
        t.image = c;
        t.needsUpdate = true;
      }
      finish();
    };
    im.onload = () => restore(true);
    im.onerror = () => restore(false);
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
