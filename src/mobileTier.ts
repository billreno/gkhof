import * as THREE from "three";

/**
 * Mobile / low-memory tier detection and texture/canvas memory guards.
 *
 * On desktop (IS_MOBILE_TIER === false), every helper here is a strict no-op
 * so desktop visuals and memory behavior remain byte-for-byte identical.
 *
 * On iOS Safari / Android / low-memory mobile devices, startup previously
 * allocated ~1.8 GB of 2D canvas backing stores + hundreds of MB of WebGL
 * textures before the first frame, causing iOS WebContent Jetsam kills
 * ("A problem repeatedly occurred").
 */

function detectMobileTier(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  try {
    const q = new URLSearchParams(window.location.search).get("mobile");
    if (q === "1" || q === "true") return true;
    if (q === "0" || q === "false") return false;
  } catch {
    /* ignore */
  }
  const ua = navigator.userAgent || "";
  const isIOS =
    /iP(hone|ad|od)/i.test(ua) ||
    (navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1);
  if (isIOS) return true;
  if (/Android|Mobile|Silk|Kindle|BlackBerry|Opera Mini|IEMobile/i.test(ua)) return true;
  const coarse =
    typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const devMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (coarse && typeof devMem === "number" && devMem <= 4) return true;
  const minScreen = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
  if (coarse && minScreen <= 900) return true;
  return false;
}

export const IS_MOBILE_TIER: boolean = detectMobileTier();

if (typeof window !== "undefined") {
  (window as unknown as { __gkhofMobileTier?: boolean }).__gkhofMobileTier = IS_MOBILE_TIER;
}

export const MOBILE_PIXEL_RATIO_CAP = 1.5;
export const MOBILE_MAX_CANVAS_DIM = 512;
export const MOBILE_MAX_IMG_DIM = 512;
export const MOBILE_MAX_PORTRAIT_DIM = 384;

/**
 * Create a 2D canvas that draws in logical [0..w, 0..h] coordinates.
 * On desktop: allocates exact w x h with zero wrappers.
 * On mobile: caps max(w, h) to maxDim so oversized 2D backing stores are never allocated.
 */
export function createScaledCanvas(
  w: number,
  h: number,
  maxDim: number = MOBILE_MAX_CANVAS_DIM,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  if (!IS_MOBILE_TIER) {
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")!];
  }
  const maxSide = Math.max(w, h);
  const scale = maxSide > maxDim ? maxDim / maxSide : 1;
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext("2d")!;
  if (scale !== 1) {
    g.scale(scale, scale);
    const origSetTransform = g.setTransform.bind(g);
    g.setTransform = ((...args: unknown[]) => {
      if (args.length === 6) {
        const [a, b, c0, d, e, f] = args as number[];
        return origSetTransform(a * scale, b * scale, c0 * scale, d * scale, e * scale, f * scale);
      }
      if (args.length === 0) {
        return origSetTransform(scale, 0, 0, scale, 0, 0);
      }
      return (origSetTransform as (...x: unknown[]) => void)(...args);
    }) as typeof g.setTransform;

    const origIsPointInPath = g.isPointInPath.bind(g);
    g.isPointInPath = ((...args: unknown[]) => {
      if (args.length >= 3 && typeof args[0] === "object" && args[0] !== null) {
        // isPointInPath(path, x, y, fillRule?)
        const [path, x, y, ...rest] = args as [Path2D, number, number, ...unknown[]];
        return (origIsPointInPath as (...x: unknown[]) => boolean)(path, x * scale, y * scale, ...rest);
      }
      if (args.length >= 2 && typeof args[0] === "number" && typeof args[1] === "number") {
        const [x, y, ...rest] = args as [number, number, ...unknown[]];
        return (origIsPointInPath as (...x: unknown[]) => boolean)(x * scale, y * scale, ...rest);
      }
      return (origIsPointInPath as (...x: unknown[]) => boolean)(...args);
    }) as typeof g.isPointInPath;
  }
  return [c, g];
}

function mobileMaxDimForUrl(url: string): number {
  const u = url.toLowerCase();
  if (u.includes("/cards/") || u.includes("/college-portraits/")) return MOBILE_MAX_PORTRAIT_DIM;
  if (u.includes("gloves-backdrop")) return 512;
  return MOBILE_MAX_IMG_DIM;
}

function downscaleImageToCanvas(img: HTMLImageElement, maxDim: number): HTMLCanvasElement | HTMLImageElement {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  const maxSide = Math.max(w, h);
  if (maxSide <= maxDim || w <= 0 || h <= 0) return img;
  const scale = maxDim / maxSide;
  const dw = Math.max(1, Math.round(w * scale));
  const dh = Math.max(1, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = dw;
  c.height = dh;
  const g = c.getContext("2d");
  if (!g) return img;
  g.drawImage(img, 0, 0, dw, dh);
  return c;
}

/**
 * On mobile, release a static HTMLCanvasElement's 2D backing store immediately
 * after Three.js uploads it to WebGL (via tex.onUpdate). Strict no-op on desktop.
 */
export function releaseCanvasAfterUpload(_tex: THREE.Texture): void {
  // Round 2: do NOT zero canvas backing stores after upload. iOS can evict a GPU texture
  // under memory pressure and re-upload it from its source; a 0x0 source re-uploads as
  // solid black (Billy's black lobby floor on iPhone). Canvases are kept, but small
  // (mobile caps <= 256 px), and far rooms are packed by mobileRooms.ts instead.
  void _tex;
}

let guardsInstalled = false;

/**
 * Install mobile-only Three.js ImageLoader & TextureLoader downscaling so oversized
 * public/art/ and public/cards/ images are shrunk before WebGL upload and their
 * temporary 2D canvas backing stores are freed right after GPU upload.
 * Strict no-op on desktop.
 */
export function installMobileTextureGuards(): void {
  if (!IS_MOBILE_TIER || guardsInstalled) return;
  guardsInstalled = true;
  // CPU-backed mobile canvases make the readback needed for lossless compression fast.
  const canvasPrototype = HTMLCanvasElement.prototype as unknown as {
    getContext: (this: HTMLCanvasElement, type: string, options?: unknown) => RenderingContext | null;
  };
  const originalGetContext = canvasPrototype.getContext;
  canvasPrototype.getContext = function (this: HTMLCanvasElement, type: string, options?: unknown) {
    if (type === "2d" && !this.isConnected) {
      return originalGetContext.call(this, type, { willReadFrequently: true, ...((options as object) || {}) });
    }
    return originalGetContext.call(this, type, options);
  };

  const imgProto = THREE.ImageLoader.prototype;
  const origImgLoad = imgProto.load;
  imgProto.load = function patchedImageLoad(
    url: string,
    onLoad?: (image: HTMLImageElement) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (err: unknown) => void,
  ): HTMLImageElement {
    const maxDim = mobileMaxDimForUrl(url || "");
    const wrappedOnLoad = onLoad
      ? (img: HTMLImageElement) => {
          const resized = downscaleImageToCanvas(img, maxDim);
          onLoad(resized as unknown as HTMLImageElement);
        }
      : undefined;
    return origImgLoad.call(this, url, wrappedOnLoad, onProgress, onError);
  };

  const texProto = THREE.TextureLoader.prototype;
  const origTexLoad = texProto.load;
  texProto.load = function patchedTexLoad(
    url: string,
    onLoad?: (data: THREE.Texture) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (err: unknown) => void,
  ): THREE.Texture {
    const portrait = mobileMaxDimForUrl(url || "") === MOBILE_MAX_PORTRAIT_DIM;
    const tex = origTexLoad.call(
      this,
      url,
      (loaded) => {
        if (portrait) loaded.userData.__mobilePortrait = true;
        if (loaded.anisotropy > 1) loaded.anisotropy = 1;
        releaseCanvasAfterUpload(loaded);
        if (onLoad) onLoad(loaded);
      },
      onProgress,
      onError,
    );
    if (portrait) tex.userData.__mobilePortrait = true;
    if (tex.anisotropy > 1) tex.anisotropy = 1;
    releaseCanvasAfterUpload(tex);
    return tex;
  };
}

const shrunkenTextures = new WeakMap<THREE.Texture, unknown>();

/**
 * Downscale oversized mobile canvas textures. Every texture that shares a canvas
 * (including cloned Three.js textures) is switched to the replacement before the
 * original canvas is released.
 */
export function shrinkSceneCanvasTextures(root: THREE.Object3D, maxDim: number = MOBILE_MAX_CANVAS_DIM): void {
  if (!IS_MOBILE_TIER) return;
  let top: THREE.Object3D = root;
  while (top.parent) top = top.parent;

  const textures = new Set<THREE.Texture>();
  top.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (!m) continue;
      const anyM = m as unknown as Record<string, unknown>;
      for (const key of ["map", "alphaMap", "aoMap", "lightMap", "roughnessMap", "metalnessMap", "normalMap", "bumpMap", "emissiveMap"]) {
        const t = anyM[key] as THREE.Texture | undefined;
        if (t && t.isTexture) textures.add(t);
      }
      const plaster = m.userData?.mobilePlaster as THREE.Texture | undefined;
      if (plaster?.isTexture) textures.add(plaster);
      const uniforms = (m as THREE.ShaderMaterial).uniforms;
      if (uniforms) {
        for (const u of Object.values(uniforms)) {
          const t = u?.value as THREE.Texture | undefined;
          if (t && t.isTexture) textures.add(t);
        }
      }
    }
  });

  const byImage = new Map<unknown, THREE.Texture[]>();
  for (const t of textures) {
    const list = byImage.get(t.image);
    if (list) list.push(t);
    else byImage.set(t.image, [t]);
  }

  for (const tex of textures) {
    if (shrunkenTextures.get(tex) === tex.image) continue;
    if (tex.anisotropy > 1) tex.anisotropy = 2;
    const img = tex.image as HTMLCanvasElement | undefined;
    shrunkenTextures.set(tex, img);
    if (!img || !(img instanceof HTMLCanvasElement)) continue;
    const w = img.width;
    const h = img.height;
    if (w <= 0 || h <= 0) continue;
    const shared = (byImage.get(img) ?? [tex]).filter((t) => t.image === img);
    const keep = shared.some((t) => {
      const ud = t.userData as { __keepCanvas?: boolean; redraw?: () => void };
      return ud.__keepCanvas || typeof ud.redraw === "function";
    });
    if (keep) continue;
    const portrait = shared.some((t) => (t.userData as { __mobilePortrait?: boolean }).__mobilePortrait);
    const limit = portrait ? Math.min(maxDim, MOBILE_MAX_PORTRAIT_DIM) : maxDim;
    const maxSide = Math.max(w, h);
    if (maxSide <= limit) continue;

    const scale = limit / maxSide;
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));
    const small = document.createElement("canvas");
    small.width = dw;
    small.height = dh;
    const g = small.getContext("2d");
    if (!g) continue;
    g.drawImage(img, 0, 0, dw, dh);
    for (const t of textures) {
      if (t.image !== img) continue;
      t.dispose();
      t.image = small;
      t.needsUpdate = true;
      shrunkenTextures.set(t, small);
    }
    img.width = 0;
    img.height = 0;
  }
}

/**
 * Graceful WebGL context loss handler: prevents browser default blank dead page
 * and shows a clean reload card if iOS/mobile GPU reclaims the context.
 */
export function installContextLossRecovery(canvas: HTMLCanvasElement, host: HTMLElement): () => void {
  let banner: HTMLDivElement | null = null;

  const onLost = (ev: Event) => {
    ev.preventDefault();
    if (banner) return;
    banner = document.createElement("div");
    banner.setAttribute("role", "alert");
    banner.style.cssText =
      "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;" +
      "background:rgba(28,22,18,0.88);padding:24px;font-family:Montserrat,system-ui,sans-serif;";
    banner.innerHTML =
      '<div style="max-width:360px;background:#f7f1e6;color:#2a1e16;border-radius:12px;padding:24px;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,0.4);">' +
      '<h2 style="margin:0 0 10px;font-size:20px;font-weight:700;">Display Paused</h2>' +
      '<p style="margin:0 0 18px;font-size:14px;line-height:1.45;">Your device ran low on graphics memory while rendering the Hall of Fame.</p>' +
      '<button type="button" style="background:#b85a1a;color:#fff;border:0;border-radius:8px;padding:10px 20px;font-size:14px;font-weight:600;cursor:pointer;">Reload Hall of Fame</button>' +
      "</div>";
    const btn = banner.querySelector("button");
    btn?.addEventListener("click", () => window.location.reload());
    host.appendChild(banner);
  };

  const onRestored = () => {
    if (banner) {
      banner.remove();
      banner = null;
    }
  };

  canvas.addEventListener("webglcontextlost", onLost, false);
  canvas.addEventListener("webglcontextrestored", onRestored, false);

  return () => {
    canvas.removeEventListener("webglcontextlost", onLost, false);
    canvas.removeEventListener("webglcontextrestored", onRestored, false);
    if (banner) {
      banner.remove();
      banner = null;
    }
  };
}
