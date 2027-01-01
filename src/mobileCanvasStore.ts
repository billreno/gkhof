
import { IS_MOBILE_TIER } from "./mobileTier";

/**
 * Lossless CPU-side storage for mobile canvas textures. Unlike the first mobile
 * release, every released backing store has a recoverable copy. Drawing, reading,
 * packing and WebGL uploads restore that copy synchronously before using it.
 */
type Entry = {
  w: number; h: number; data: Uint8Array;
  state: Array<[string, unknown]>;
  transform: number[];
  dash: number[];
};
const stored = new Map<HTMLCanvasElement, Entry>();
const activity = new WeakMap<HTMLCanvasElement, { time: number; changes: number }>();
const depths = new WeakMap<CanvasRenderingContext2D, number>();
let installed = false;
let busy = false;
let widthDesc: PropertyDescriptor;
let heightDesc: PropertyDescriptor;
const originals = new Map<string, (...args: any[]) => any>();
const index = new Uint32Array(64);

const stateProps = [
  "fillStyle", "strokeStyle", "font", "textAlign", "textBaseline", "direction",
  "lineWidth", "lineCap", "lineJoin", "miterLimit", "lineDashOffset",
  "globalAlpha", "globalCompositeOperation", "shadowBlur", "shadowColor",
  "shadowOffsetX", "shadowOffsetY", "filter", "imageSmoothingEnabled",
  "imageSmoothingQuality", "fontKerning", "fontStretch", "fontVariantCaps",
  "letterSpacing", "textRendering", "wordSpacing",
];

function encode(data: Uint8ClampedArray): Uint8Array {
  const n = data.length;
  let out = new Uint8Array(Math.max(64, Math.floor(n / 2)));
  let p = 0;
  index.fill(0);
  const px = new Uint32Array(data.buffer, data.byteOffset, n >>> 2);
  let prev = 0xff000000;
  let pr = 0, pg = 0, pb = 0, pa = 255;
  let run = 0;
  const ensure = (k: number) => {
    if (p + k > out.length) {
      const a = new Uint8Array(Math.max(out.length * 2, p + k));
      a.set(out);
      out = a;
    }
  };
  for (let i = 0; i < px.length; i++) {
    const v = px[i];
    if (v === prev) {
      run++;
      if (run === 62 || i === px.length - 1) {
        ensure(1); out[p++] = 0xc0 | (run - 1); run = 0;
      }
      continue;
    }
    ensure(6);
    if (run > 0) { out[p++] = 0xc0 | (run - 1); run = 0; }
    const j = i * 4, r = data[j], g = data[j + 1], b = data[j + 2], a = data[j + 3];
    const h = (r * 3 + g * 5 + b * 7 + a * 11) & 63;
    if (index[h] === v) out[p++] = h;
    else {
      index[h] = v;
      if (a === pa) {
        const vr = ((r - pr) << 24) >> 24, vg = ((g - pg) << 24) >> 24, vb = ((b - pb) << 24) >> 24;
        const vgr = vr - vg, vgb = vb - vg;
        if (vr >= -2 && vr <= 1 && vg >= -2 && vg <= 1 && vb >= -2 && vb <= 1) {
          out[p++] = 0x40 | ((vr + 2) << 4) | ((vg + 2) << 2) | (vb + 2);
        } else if (vg >= -32 && vg <= 31 && vgr >= -8 && vgr <= 7 && vgb >= -8 && vgb <= 7) {
          out[p++] = 0x80 | (vg + 32); out[p++] = ((vgr + 8) << 4) | (vgb + 8);
        } else {
          out[p++] = 254; out[p++] = r; out[p++] = g; out[p++] = b;
        }
      } else {
        out[p++] = 255; out[p++] = r; out[p++] = g; out[p++] = b; out[p++] = a;
      }
    }
    prev = v; pr = r; pg = g; pb = b; pa = a;
  }
  return out.slice(0, p);
}

function decode(enc: Uint8Array, w: number, h: number): ImageData {
  const im = new ImageData(w, h);
  const px = new Uint32Array(im.data.buffer);
  index.fill(0);
  let r = 0, g = 0, b = 0, a = 255, v = 0xff000000, p = 0, i = 0;
  while (i < px.length) {
    const op = enc[p++];
    if (op <= 63) {
      v = index[op]; r = v & 255; g = (v >>> 8) & 255; b = (v >>> 16) & 255; a = (v >>> 24) & 255;
    } else if (op <= 127) {
      r = (r + ((op >>> 4) & 3) - 2) & 255;
      g = (g + ((op >>> 2) & 3) - 2) & 255;
      b = (b + (op & 3) - 2) & 255;
    } else if (op <= 191) {
      const s = enc[p++], vg = (op & 63) - 32;
      r = (r + vg + (s >>> 4) - 8) & 255;
      g = (g + vg) & 255;
      b = (b + vg + (s & 15) - 8) & 255;
    } else if (op <= 253) {
      let run = (op & 63) + 1;
      while (run-- > 0 && i < px.length) px[i++] = v;
      continue;
    } else if (op === 254) {
      r = enc[p++]; g = enc[p++]; b = enc[p++];
    } else {
      r = enc[p++]; g = enc[p++]; b = enc[p++]; a = enc[p++];
    }
    if (op > 63) v = (r | (g << 8) | (b << 16) | (a << 24)) >>> 0;
    index[(r * 3 + g * 5 + b * 7 + a * 11) & 63] = v;
    px[i++] = v;
  }
  return im;
}

export function decodeCompressedCanvas(c: unknown): ImageData | null {
  if (!(c instanceof HTMLCanvasElement)) return null;
  const e = stored.get(c);
  return e ? decode(e.data, e.w, e.h) : null;
}

export function isCompressedCanvas(c: unknown): boolean {
  return c instanceof HTMLCanvasElement && stored.has(c);
}

export function restoreMobileCanvas(c: unknown): void {
  if (!stored.size || !(c instanceof HTMLCanvasElement)) return;
  const e = stored.get(c);
  if (!e) return;
  busy = true;
  try {
    const pixels = decode(e.data, e.w, e.h);
    widthDesc.set!.call(c, e.w);
    heightDesc.set!.call(c, e.h);
    const g = c.getContext("2d") as any;
    if (g) {
      originals.get("putImageData")!.call(g, pixels, 0, 0);
      originals.get("setTransform")!.call(g, e.transform[0], e.transform[1], e.transform[2], e.transform[3], e.transform[4], e.transform[5]);
      for (const [k, value] of e.state) {
        const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, k);
        try {
          if (d?.set) d.set.call(g, value);
          else g[k] = value;
        } catch { /* unsupported state */ }
      }
      originals.get("setLineDash")!.call(g, e.dash);
    }
    stored.delete(c);
  } finally {
    busy = false;
  }
}

function touch(c: HTMLCanvasElement): void {
  const a = activity.get(c);
  if (a) { a.time = performance.now(); a.changes++; }
  else activity.set(c, { time: performance.now(), changes: 1 });
}

const drawing = [
  "clearRect", "fillRect", "strokeRect", "fill", "stroke", "fillText", "strokeText",
  "drawImage", "putImageData", "clip", "beginPath", "closePath", "moveTo", "lineTo",
  "bezierCurveTo", "quadraticCurveTo", "arc", "arcTo", "ellipse", "rect", "roundRect",
  "setTransform", "transform", "resetTransform", "translate", "scale", "rotate",
  "save", "restore", "reset", "setLineDash", "drawFocusIfNeeded",
];

function install(): void {
  if (installed || !IS_MOBILE_TIER) return;
  installed = true;
  widthDesc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "width")!;
  heightDesc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "height")!;

  for (const [name, desc] of [["width", widthDesc], ["height", heightDesc]] as const) {
    Object.defineProperty(HTMLCanvasElement.prototype, name, {
      ...desc,
      configurable: true,
      get(this: HTMLCanvasElement) {
        const e = stored.get(this);
        if (e) return name === "width" ? e.w : e.h;
        return desc.get!.call(this);
      },
      set(this: HTMLCanvasElement, value: number) {
        const e = stored.get(this);
        if (e && !busy) {
          // Explicitly assigning dimensions resets a canvas. Keep the other
          // dimension so the resulting size matches normal canvas behavior.
          stored.delete(this);
          if (name === "width") heightDesc.set!.call(this, e.h);
          else widthDesc.set!.call(this, e.w);
        }
        desc.set!.call(this, value);
      },
    });
  }

  const proto = CanvasRenderingContext2D.prototype as any;
  for (const name of [...drawing, "getImageData", "createPattern"]) {
    const original = proto[name];
    if (typeof original !== "function") continue;
    originals.set(name, original);
    proto[name] = function (this: CanvasRenderingContext2D, ...args: any[]) {
      if (!busy) {
        if (stored.size) {
          restoreMobileCanvas(this.canvas);
          if (name === "drawImage" || name === "createPattern") restoreMobileCanvas(args[0]);
        }
        if (name === "save") depths.set(this, (depths.get(this) || 0) + 1);
        else if (name === "restore") depths.set(this, Math.max(0, (depths.get(this) || 0) - 1));
        else if (name === "reset") depths.set(this, 0);
        if (drawing.includes(name)) touch(this.canvas);
      }
      return original.apply(this, args);
    };
  }
  for (const name of stateProps) {
    const d = Object.getOwnPropertyDescriptor(proto, name);
    if (!d?.set || !d.configurable) continue;
    Object.defineProperty(proto, name, {
      ...d,
      set(this: CanvasRenderingContext2D, value: unknown) {
        if (!busy && stored.size) restoreMobileCanvas(this.canvas);
        d.set!.call(this, value);
      },
    });
  }

  const canvasProto = HTMLCanvasElement.prototype as any;
  for (const name of ["toDataURL", "toBlob", "captureStream"]) {
    const original = canvasProto[name];
    if (typeof original !== "function") continue;
    canvasProto[name] = function (this: HTMLCanvasElement, ...args: any[]) {
      restoreMobileCanvas(this);
      return original.apply(this, args);
    };
  }

  const win = window as any;
  if (typeof win.createImageBitmap === "function") {
    const original = win.createImageBitmap;
    win.createImageBitmap = function (...args: any[]) {
      restoreMobileCanvas(args[0]);
      return original.apply(this, args);
    };
  }
  const glProto = typeof WebGL2RenderingContext !== "undefined" ? WebGL2RenderingContext.prototype as any : null;
  if (glProto) {
    for (const name of ["texImage2D", "texSubImage2D"]) {
      const original = glProto[name];
      glProto[name] = function (...args: any[]) {
        if (stored.size) restoreMobileCanvas(args[args.length - 1]);
        return original.apply(this, args);
      };
    }
  }

  win.__gkhofCanvasStore = () => {
    let bytes = 0, original = 0;
    for (const e of stored.values()) { bytes += e.data.byteLength; original += e.w * e.h * 4; }
    return { count: stored.size, compressedMB: +(bytes / 1e6).toFixed(2), originalMB: +(original / 1e6).toFixed(2) };
  };
}

export function compressMobileCanvases(canvases: Iterable<HTMLCanvasElement>, budgetMs = 12): Iterator<HTMLCanvasElement> | null {
  if (!IS_MOBILE_TIER) return null;
  install();
  const iterator = canvases[Symbol.iterator]();
  const start = performance.now();
  while (true) {
    if (performance.now() - start > budgetMs) return iterator;
    const next = iterator.next();
    if (next.done) return null;
    const c = next.value;
    if (stored.has(c) || c.isConnected) continue;
    const w = c.width, h = c.height;
    if (w <= 0 || h <= 0 || w * h < 4096) continue;
    const a = activity.get(c);
    if (a && (start - a.time < 300 || a.changes < 0)) continue;
    busy = true;
    try {
      const g = c.getContext("2d") as any;
      if (!g || (depths.get(g) || 0) > 0) continue;
      const pixels: ImageData = originals.get("getImageData")!.call(g, 0, 0, w, h);
      const data = encode(pixels.data);
      if (data.byteLength >= w * h * 4 * 0.9) {
        // Don't repeatedly read canvases that do not compress well.
        activity.set(c, { time: start, changes: -1 });
        continue;
      }
      const m: DOMMatrix = g.getTransform();
      const state: Array<[string, unknown]> = [];
      for (const k of stateProps) if (k in g) state.push([k, g[k]]);
      const entry: Entry = {
        w, h, data, state,
        transform: [m.a, m.b, m.c, m.d, m.e, m.f],
        dash: g.getLineDash(),
      };
      widthDesc.set!.call(c, 0);
      heightDesc.set!.call(c, 0);
      stored.set(c, entry);
    } catch {
      // Keep the original canvas if the browser cannot read or encode it.
    } finally {
      busy = false;
    }
  }
}



/** Actual backing-store size, used only to distinguish released storage. */
export function compressedCanvasStats(): { count: number; compressed: number; original: number } {
  let compressed = 0, original = 0;
  for (const e of stored.values()) {
    compressed += e.data.byteLength;
    original += e.w * e.h * 4;
  }
  return { count: stored.size, compressed, original };
}

export function storeMobileCanvasPixels(c: HTMLCanvasElement, pixels: ImageData): boolean {
  if (!IS_MOBILE_TIER) return false;
  install();
  if (stored.has(c)) return true;
  if (c.isConnected || c.width !== pixels.width || c.height !== pixels.height) return false;
  const w = c.width, h = c.height;
  if (w * h < 4096) return false;
  const a = activity.get(c);
  if (a && a.changes < 0) return false;
  busy = true;
  try {
    const g = c.getContext("2d") as any;
    if (!g || (depths.get(g) || 0) > 0) return false;
    const data = encode(pixels.data);
    if (data.byteLength >= w * h * 4 * 0.9) return false;
    const m: DOMMatrix = g.getTransform();
    const state: Array<[string, unknown]> = [];
    for (const k of stateProps) if (k in g) state.push([k, g[k]]);
    const entry: Entry = { w, h, data, state, transform: [m.a, m.b, m.c, m.d, m.e, m.f], dash: g.getLineDash() };
    widthDesc.set!.call(c, 0);
    heightDesc.set!.call(c, 0);
    stored.set(c, entry);
    return true;
  } catch {
    return false;
  } finally {
    busy = false;
  }
}
