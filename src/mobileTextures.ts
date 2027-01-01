
import * as THREE from "three";
import { IS_MOBILE_TIER } from "./mobileTier";
import { compressMobileCanvases, decodeCompressedCanvas, isCompressedCanvas, restoreMobileCanvas, storeMobileCanvasPixels } from "./mobileCanvasStore";

type AnyMaterial = THREE.Material & {
  color?: THREE.Color;
  map?: THREE.Texture | null;
  uniforms?: Record<string, { value: unknown }>;
};

const pot = (n: number) => n > 0 && (n & (n - 1)) === 0;
function nearestPot(n: number): number {
  if (pot(n)) return n;
  const lo = 2 ** Math.floor(Math.log2(Math.max(1, n)));
  const hi = lo * 2;
  const chosen = n / lo < hi / n ? lo : hi;
  return Math.max(1, Math.min(512, chosen));
}

const textureKeys = ["map", "alphaMap", "aoMap", "lightMap", "bumpMap", "normalMap", "displacementMap", "roughnessMap", "metalnessMap", "emissiveMap", "specularMap", "gradientMap"];

export function materialTextures(m: THREE.Material): THREE.Texture[] {
  const out: THREE.Texture[] = [];
  const a = m as unknown as Record<string, unknown>;
  for (const k of textureKeys) {
    const t = a[k] as THREE.Texture | undefined;
    if (t && t.isTexture) out.push(t);
  }
  const plaster = (m.userData as { mobilePlaster?: THREE.Texture }).mobilePlaster;
  if (plaster?.isTexture) out.push(plaster);
  const uniforms = (m as AnyMaterial).uniforms;
  if (uniforms) {
    for (const u of Object.values(uniforms)) {
      const t = u?.value as THREE.Texture | undefined;
      if (t && t.isTexture) out.push(t);
    }
  }
  return out;
}

type Info = { image: unknown; version: number; color: THREE.Color | null; opaque: boolean };
const infoMap = new WeakMap<THREE.Texture, Info>();

let scratch: HTMLCanvasElement | null = null;
function sampleColor(t: THREE.Texture): { color: THREE.Color | null; opaque: boolean } {
  const im = t.image as any;
  if (!im || !im.width || !im.height) return { color: null, opaque: false };
  try {
    if (!scratch) {
      scratch = document.createElement("canvas");
      scratch.width = 8;
      scratch.height = 8;
    }
    const g = scratch.getContext("2d", { willReadFrequently: true });
    if (!g) return { color: null, opaque: false };
    g.clearRect(0, 0, 8, 8);
    if (im.data && ArrayBuffer.isView(im.data)) {
      if (!(im.data instanceof Uint8Array || im.data instanceof Uint8ClampedArray) || t.format !== THREE.RGBAFormat) {
        return { color: null, opaque: false };
      }
      const data = im.data as Uint8Array;
      let r = 0, gg = 0, b = 0, a = 0, n = 0;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const px = Math.min(im.width - 1, Math.floor((x + 0.5) * im.width / 8));
        const py = Math.min(im.height - 1, Math.floor((y + 0.5) * im.height / 8));
        const i = (py * im.width + px) * 4;
        r += data[i]; gg += data[i + 1]; b += data[i + 2]; a += data[i + 3]; n++;
      }
      return {
        color: new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace),
        opaque: a / n > 245,
      };
    }
    if (im instanceof HTMLImageElement && !im.complete) return { color: null, opaque: false };
    if (!(im instanceof HTMLCanvasElement || im instanceof HTMLImageElement)) return { color: null, opaque: false };
    g.drawImage(im, 0, 0, 8, 8);
    const d = g.getImageData(0, 0, 8, 8).data;
    let r = 0, gg = 0, b = 0, a = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i] * d[i + 3] / 255;
      gg += d[i + 1] * d[i + 3] / 255;
      b += d[i + 2] * d[i + 3] / 255;
      a += d[i + 3];
    }
    if (a === 0) return { color: null, opaque: false };
    return {
      color: new THREE.Color().setRGB(r / a, gg / a, b / a, THREE.SRGBColorSpace),
      opaque: a / 64 > 245,
    };
  } catch {
    return { color: null, opaque: false };
  }
}

function namedFallback(o: THREE.Object3D): THREE.Color | null {
  let name = "";
  for (let p: THREE.Object3D | null = o, i = 0; p && i < 3; p = p.parent, i++) name += " " + p.name;
  name = name.toLowerCase();
  if (name.includes("walnut")) return new THREE.Color(0x7a5538);
  if (name.includes("lawn") || name.includes("grass") || name.includes("turf")) return new THREE.Color(0x77a450);
  if (name.includes("pav") || name.includes("walkway") || name.includes("parking")) return new THREE.Color(0xd6ae7d);
  if (name.includes("floor") || name.includes("terrazzo")) return new THREE.Color(0xe6e1d6);
  if (name.includes("wall")) return new THREE.Color(0xefe8da);
  return null;
}

type UploadState = { texture: THREE.Texture | null; w: number; h: number };
const uploadState: UploadState = { texture: null, w: 0, h: 0 };

function dimensions(t: THREE.Texture): [number, number] {
  const im = t.image as any;
  if (!im) return [0, 0];
  if (im instanceof HTMLImageElement) return [im.naturalWidth || im.width, im.naturalHeight || im.height];
  return [im.width || 0, im.height || 0];
}

function isDrawable(im: unknown): im is HTMLCanvasElement | HTMLImageElement {
  return im instanceof HTMLCanvasElement || im instanceof HTMLImageElement;
}

let uploadCanvas: HTMLCanvasElement | null = null;
let decodedCanvas: HTMLCanvasElement | null = null;
let capturedUpload: { canvas: HTMLCanvasElement; pixels: ImageData } | null = null;

function imageDataFrom(src: HTMLCanvasElement | HTMLImageElement, w: number, h: number): ImageData | null {
  try {
    const decoded = decodeCompressedCanvas(src);
    if (decoded && decoded.width === w && decoded.height === h) return decoded;
    if (!uploadCanvas) uploadCanvas = document.createElement("canvas");
    if (uploadCanvas.width !== w || uploadCanvas.height !== h) {
      uploadCanvas.width = w;
      uploadCanvas.height = h;
    }
    const g = uploadCanvas.getContext("2d", { willReadFrequently: true });
    if (!g) return null;
    g.clearRect(0, 0, w, h);
    if (decoded) {
      if (!decodedCanvas) decodedCanvas = document.createElement("canvas");
      decodedCanvas.width = decoded.width;
      decodedCanvas.height = decoded.height;
      decodedCanvas.getContext("2d", { willReadFrequently: true })!.putImageData(decoded, 0, 0);
      g.drawImage(decodedCanvas, 0, 0, w, h);
      decodedCanvas.width = decodedCanvas.height = 0;
    } else {
      g.drawImage(src, 0, 0, w, h);
    }
    return g.getImageData(0, 0, w, h);
  } catch {
    restoreMobileCanvas(src);
    return null;
  }
}

/** Install compatibility handling on this mobile renderer only. */
export function installMobileTextureUploads(renderer: THREE.WebGLRenderer): void {
  if (!IS_MOBILE_TIER) return;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (typeof gl.texStorage2D !== "function") return;

  const direct = renderer.renderBufferDirect.bind(renderer);
  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (material) {
      const now = performance.now();
      for (const t of materialTextures(material)) {
        lastSeen.set(t, now);
        const p = uploaded.get(t);
        if (!p || p.version !== t.version || p.image !== t.image) {
          // Restore evicted or newly encountered textures before the actual draw.
          if (!uploadState.texture) prepareTexture(renderer, t);
        }
      }
    }
    direct(camera, scene, geometry, material, object, group);
  };

  const storage = gl.texStorage2D.bind(gl);
  const sub = gl.texSubImage2D.bind(gl) as (...args: any[]) => void;
  const corrected = new WeakMap<WebGLTexture, { w: number; h: number; ow: number; oh: number }>();

  gl.texStorage2D = function (target: GLenum, levels: number, internalformat: GLenum, width: number, height: number): void {
    const t = uploadState.texture;
    if (target === gl.TEXTURE_2D && t && isDrawable(t.image) && !t.mipmaps?.length && width > 0 && height > 0 && (!pot(width) || !pot(height))) {
      const portrait = !!(t.userData as any).__mobilePortrait;
      const repeating = t.wrapS !== THREE.ClampToEdgeWrapping || t.wrapT !== THREE.ClampToEdgeWrapping;
      if (!portrait || repeating) {
        const w = nearestPot(width);
        const h = nearestPot(height);
        const newLevels = levels > 1 ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
        const bound = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
        if (bound) corrected.set(bound, { w, h, ow: width, oh: height });
        storage(target, newLevels, internalformat, w, h);
        return;
      }
    }
    storage(target, levels, internalformat, width, height);
  };

  (gl as any).texSubImage2D = function (...args: any[]) {
    const src = args[args.length - 1];
    if (uploadState.texture && args[0] === gl.TEXTURE_2D && isDrawable(src) && (args.length === 7 || args.length === 9)) {
      const bound = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
      const fix = bound ? corrected.get(bound) : undefined;
      const sw = src instanceof HTMLImageElement ? (src.naturalWidth || src.width) : src.width;
      const sh = src instanceof HTMLImageElement ? (src.naturalHeight || src.height) : src.height;
      if (sw > 0 && sh > 0 && (fix || args.length === 7)) {
        // Upload plain RGBA pixels to avoid Safari-specific differences between canvas uploads.
        const pixels = imageDataFrom(src, fix ? fix.w : sw, fix ? fix.h : sh);
        if (pixels) {
          const next = args.slice();
          next[next.length - 1] = pixels;
          if (args.length === 9 && fix) {
            next[5] = fix.w;
            next[6] = fix.h;
          }
          try {
            sub(...next);
            if (src instanceof HTMLCanvasElement && !isCompressedCanvas(src) && sw === pixels.width && sh === pixels.height) {
              capturedUpload = { canvas: src, pixels };
            }
            return;
          } catch {
            restoreMobileCanvas(src);
            /* Retry the original upload below. */
          }
        }
      }
    }
    restoreMobileCanvas(src);
    sub(...args);
  };
}

const uploaded = new WeakMap<THREE.Texture, { version: number; image: unknown }>();

type Fallback = { value: THREE.Vector4; source: THREE.Texture | null };
const fallbacks = new WeakMap<THREE.Material, Fallback>();

function attachFallback(o: THREE.Object3D, m: AnyMaterial): void {
  if ((m as any).isShaderMaterial || (m as any).isRawShaderMaterial) return;
  const t = m.map;
  if (!t) return;
  let info = infoMap.get(t);
  if (!info || info.image !== t.image || info.version !== t.version) {
    const sampled = sampleColor(t);
    info = { image: t.image, version: t.version, ...sampled };
    infoMap.set(t, info);
  }
  const missing = !t.image || dimensions(t)[0] <= 0 || dimensions(t)[1] <= 0;
  const base = info.color ?? namedFallback(o) ?? new THREE.Color(0xe6e1d6);
  if (missing) {
    // Keep a usable surface even when the texture source has been lost.
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = "#" + base.getHexString(THREE.SRGBColorSpace);
      g.fillRect(0, 0, 1, 1);
      t.image = c;
      t.needsUpdate = true;
      infoMap.delete(t);
    }
    return;
  }

  const enabled = info.opaque && !m.transparent && (base.r + base.g + base.b) > 0.035;
  let fb = fallbacks.get(m);
  if (!fb) {
    fb = { value: new THREE.Vector4(), source: t };
    fallbacks.set(m, fb);
    const holder = fb;
    const previous = m.onBeforeCompile;
    const previousKey = m.customProgramCacheKey();
    m.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      if (shader.fragmentShader.includes("uniform vec4 gkhofFallback;")) {
        shader.uniforms.gkhofFallback = { value: holder.value };
        return;
      }
      shader.uniforms.gkhofFallback = { value: holder.value };
      shader.fragmentShader = "uniform vec4 gkhofFallback;\n" + shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n#ifdef USE_MAP\n" +
        "if (gkhofFallback.a > 0.5 && max(sampledDiffuseColor.r, max(sampledDiffuseColor.g, sampledDiffuseColor.b)) < 0.0001) {\n" +
        "  diffuseColor = vec4(gkhofFallback.rgb, 1.0);\n}\n#endif\n",
      );
    };
    m.customProgramCacheKey = () => previousKey + "|mobile-texture-fallback";
  }
  const mc = m.color ?? new THREE.Color(1, 1, 1);
  fb.value.set(base.r * mc.r, base.g * mc.g, base.b * mc.b, enabled ? 1 : 0);
  fb.source = t;
}

function prepareTexture(renderer: THREE.WebGLRenderer, t: THREE.Texture): void {
  const anyT = t as any;
  if (anyT.isRenderTargetTexture || anyT.isCubeTexture || anyT.isVideoTexture || anyT.isCompressedTexture ||
      anyT.isData3DTexture || anyT.isDataArrayTexture || anyT.isCompressedArrayTexture || t.version === 0) return;
  const [w, h] = dimensions(t);
  if (w <= 0 || h <= 0) return;
  if (t.image instanceof HTMLImageElement && !t.image.complete) return;

  if (anyT.isDataTexture) {
    const data = (t.image as any).data;
    if (data instanceof Uint8ClampedArray) {
      (t.image as any).data = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }
    if (!pot(w) || !pot(h)) {
      const repeating = t.wrapS !== THREE.ClampToEdgeWrapping || t.wrapT !== THREE.ClampToEdgeWrapping;
      if (!repeating) {
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
      }
    }
  }

  if (isDrawable(t.image) && (!pot(w) || !pot(h))) {
    const portrait = !!(t.userData as any).__mobilePortrait;
    const repeating = t.wrapS !== THREE.ClampToEdgeWrapping || t.wrapT !== THREE.ClampToEdgeWrapping;
    if (portrait && !repeating) {
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
    }
  }

  const prev = uploaded.get(t);
  if (!prev || prev.version !== t.version || prev.image !== t.image) {
    uploadState.texture = t;
    capturedUpload = null;
    try {
      renderer.initTexture(t);
      uploaded.set(t, { version: t.version, image: t.image });
      resident.add(t);
      const captured = capturedUpload as { canvas: HTMLCanvasElement; pixels: ImageData } | null;
      if (captured && !(t.userData as { __keepCanvas?: boolean }).__keepCanvas) {
        storeMobileCanvasPixels(captured.canvas, captured.pixels);
      }
    } finally {
      capturedUpload = null;
      uploadState.texture = null;
    }
  }
}

/**
 * Prepare visible mobile textures before rendering. Hidden, packed rooms are skipped,
 * preserving the memory savings of proximity loading.
 */
const frustum = new THREE.Frustum();
const proj = new THREE.Matrix4();
const sphere = new THREE.Sphere();

export function prepareMobileScene(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera?: THREE.Camera): void {
  if (!IS_MOBILE_TIER) return;
  if (camera) {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(proj);
  }
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const walk = (o: THREE.Object3D): void => {
    if (!o.visible) return;
    const mesh = o as THREE.Mesh;
    let inView = true;
    if (camera && mesh.geometry && mesh.frustumCulled && !(o as any).isSprite) {
      const geometry = mesh.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (geometry.boundingSphere) {
        sphere.copy(geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
        inView = (o as any).isInstancedMesh || frustum.intersectsSphere(sphere);
      }
    }
    if (mesh.material && inView) {
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) {
        if (!m || materials.has(m)) continue;
        materials.add(m);
        attachFallback(o, m as AnyMaterial);
        for (const t of materialTextures(m)) textures.add(t);
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(scene);
  const now = performance.now();
  for (const t of textures) {
    lastSeen.set(t, now);
    prepareTexture(renderer, t);
  }
  activeScene = scene;
  if (!maintenance) {
    maintenance = window.setInterval(maintainMobileTextures, 700);
    window.setTimeout(maintainMobileTextures, 100);
  }
}


let activeScene: THREE.Scene | null = null;
let maintenance = 0;
const lastSeen = new WeakMap<THREE.Texture, number>();
const resident = new Set<THREE.Texture>();

function allSceneTextures(scene: THREE.Scene): Set<THREE.Texture> {
  const all = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.material) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!m || materials.has(m)) continue;
      materials.add(m);
      for (const t of materialTextures(m)) all.add(t);
    }
  });
  return all;
}

/** Release GPU copies of textures outside the current view; their sources remain recoverable. */
function maintainMobileTextures(): void {
  const scene = activeScene;
  if (!scene) return;
  const now = performance.now();
  const all = allSceneTextures(scene);
  const activeSources = new Set<THREE.Source>();
  for (const t of all) {
    if (now - (lastSeen.get(t) ?? -Infinity) < 1200) activeSources.add(t.source);
  }

  const estimate = (t: THREE.Texture): number => {
    let [w, h] = dimensions(t);
    if ((!pot(w) || !pot(h)) && (t.generateMipmaps || t.wrapS !== THREE.ClampToEdgeWrapping || t.wrapT !== THREE.ClampToEdgeWrapping)) {
      w = nearestPot(w);
      h = nearestPot(h);
    }
    return w * h * 4 * (t.generateMipmaps ? 4 / 3 : 1);
  };
  const seenSources = new Set<THREE.Source>();
  let gpu = 0;
  for (const t of resident) {
    if (!all.has(t)) {
      resident.delete(t);
      uploaded.delete(t);
      continue;
    }
    if (!seenSources.has(t.source)) {
      seenSources.add(t.source);
      gpu += estimate(t);
    }
  }

  const budget = 80 * 1024 * 1024;
  if (gpu > budget) {
    const candidates = [...resident]
      .filter((t) => !activeSources.has(t.source))
      .sort((a, b) => (lastSeen.get(a) ?? 0) - (lastSeen.get(b) ?? 0));
    const counted = new Set<THREE.Source>();
    for (const t of candidates) {
      if (gpu <= budget * 0.85) break;
      t.dispose();
      uploaded.delete(t);
      resident.delete(t);
      if (!counted.has(t.source)) {
        counted.add(t.source);
        gpu -= estimate(t);
      }
    }
  }

  if (!compressionPending) {
    const canvases = sceneCanvases(all);
    pendingIterator = canvases[Symbol.iterator]();
    compressionPending = window.setTimeout(runCompression, 0);
  }
}

function sceneCanvases(all: Set<THREE.Texture>): Set<HTMLCanvasElement> {
  const canvases = new Set<HTMLCanvasElement>();
  const dynamic = new Set<HTMLCanvasElement>();
  for (const t of all) {
    if (t.image instanceof HTMLCanvasElement) {
      const ud = t.userData as { __keepCanvas?: boolean };
      if (ud.__keepCanvas) dynamic.add(t.image);
      else canvases.add(t.image);
    }
  }
  for (const c of dynamic) canvases.delete(c);
  // Largest backing stores first gives the fastest reduction in memory.
  return new Set([...canvases].sort((a, b) => {
    const aw = isCompressedCanvas(a) ? 0 : a.width * a.height;
    const bw = isCompressedCanvas(b) ? 0 : b.width * b.height;
    return bw - aw;
  }));
}

let compressionPending = 0;
let pendingIterator: Iterator<HTMLCanvasElement> | null = null;
function runCompression(): void {
  compressionPending = 0;
  if (!pendingIterator) return;
  const iterator = pendingIterator;
  pendingIterator = compressMobileCanvases({ [Symbol.iterator]: () => iterator }, 25);
  if (pendingIterator) compressionPending = window.setTimeout(runCompression, 16);
}

/** Start reducing CPU canvas memory before the first rendered frame. */
export function beginMobileCanvasCompression(scene: THREE.Scene, budgetMs = 0): void {
  if (!IS_MOBILE_TIER) return;
  if (budgetMs > 0) compressMobileCanvases(sceneCanvases(allSceneTextures(scene)), budgetMs);
  else if (!compressionPending) {
    pendingIterator = sceneCanvases(allSceneTextures(scene))[Symbol.iterator]();
    compressionPending = window.setTimeout(runCompression, 0);
  }
}
