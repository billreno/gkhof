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

export const MOBILE_PIXEL_RATIO_CAP = 1.25;
export const MOBILE_MAX_CANVAS_DIM = 512;
export const MOBILE_MAX_IMG_DIM = 512;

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
  if (u.includes("/cards/") || u.includes("/college-portraits/")) return 256;
  if (u.includes("gloves-backdrop")) return 768;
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
export function releaseCanvasAfterUpload(tex: THREE.Texture): void {
  if (!IS_MOBILE_TIER) return;
  const prev = tex.onUpdate as ((t: THREE.Texture) => void) | null | undefined;
  tex.onUpdate = () => {
    if (prev) prev(tex);
    const img = tex.image as HTMLCanvasElement | undefined;
    if (img && img instanceof HTMLCanvasElement && img.width > 0) {
      img.width = 0;
      img.height = 0;
    }
    (tex as unknown as { onUpdate: (() => void) | null }).onUpdate = null;
  };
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
    const tex = origTexLoad.call(
      this,
      url,
      (loaded) => {
        if (loaded.anisotropy > 1) loaded.anisotropy = 1;
        releaseCanvasAfterUpload(loaded);
        if (onLoad) onLoad(loaded);
      },
      onProgress,
      onError,
    );
    if (tex.anisotropy > 1) tex.anisotropy = 1;
    releaseCanvasAfterUpload(tex);
    return tex;
  };
}

const shrunkenTextures = new WeakSet<THREE.Texture>();

/**
 * Walk a Three.js Object3D (typically the scene) on mobile and downscale any
 * remaining CanvasTexture whose backing canvas exceeds maxDim, releasing the
 * original oversized 2D canvas immediately. Also caps texture anisotropy to 1.
 * Strict no-op on desktop.
 */
export function shrinkSceneCanvasTextures(root: THREE.Object3D, maxDim: number = MOBILE_MAX_CANVAS_DIM): void {
  if (!IS_MOBILE_TIER) return;
  const visitTex = (tex: THREE.Texture | null | undefined) => {
    if (!tex || shrunkenTextures.has(tex)) return;
    shrunkenTextures.add(tex);
    if (tex.anisotropy > 1) tex.anisotropy = 1;
    const img = tex.image as HTMLCanvasElement | undefined;
    if (!img || !(img instanceof HTMLCanvasElement)) return;
    const w = img.width;
    const h = img.height;
    if (w <= 0 || h <= 0) return;
    const ud = tex.userData as { __keepCanvas?: boolean; redraw?: () => void } | undefined;
    // Skip dynamic canvases that explicitly opt out (e.g. live scoreboard) or expose a redraw hook
    if (ud?.__keepCanvas || typeof ud?.redraw === "function") return;
    const maxSide = Math.max(w, h);
    if (maxSide <= maxDim) {
      // Static canvas already within budget: release its 2D backing store after WebGL uploads it.
      releaseCanvasAfterUpload(tex);
      return;
    }
    const scale = maxDim / maxSide;
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));
    const small = document.createElement("canvas");
    small.width = dw;
    small.height = dh;
    const g = small.getContext("2d");
    if (!g) return;
    g.drawImage(img, 0, 0, dw, dh);
    tex.image = small;
    tex.needsUpdate = true;
    releaseCanvasAfterUpload(tex);
    // Release the original oversized 2D canvas backing store immediately.
    img.width = 0;
    img.height = 0;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (!m) continue;
      const anyM = m as unknown as Record<string, unknown>;
      for (const key of ["map", "alphaMap", "roughnessMap", "metalnessMap", "normalMap", "bumpMap", "emissiveMap"]) {
        const t = anyM[key];
        if (t && (t as THREE.Texture).isTexture) visitTex(t as THREE.Texture);
      }
    }
  });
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
