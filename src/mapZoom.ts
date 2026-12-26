
/**
 * Pinch / wheel zoom and drag-to-pan for the map overlay. One controller serves both
 * the World and the U.S. 50 States views, since both SVGs live in the same zoom layer.
 * Inputs: Mac trackpad pinch (wheel + ctrlKey), plain wheel over the map, Safari
 * gesture events, and two-finger touch pinch. Zooms around the pointer / pinch midpoint.
 */
export type MapZoom = { reset: () => void };

export function attachMapZoom(stage: HTMLElement, layer: HTMLElement, controlsHost: HTMLElement): MapZoom {
  const MIN = 1;
  const MAX = 6;
  let scale = 1;
  let tx = 0;
  let ty = 0;

  const controls = document.createElement("div");
  controls.className = "map-zoom-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Map zoom");
  const mkBtn = (text: string, label: string, cls: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "map-zoom-btn " + cls;
    b.textContent = text;
    b.setAttribute("aria-label", label);
    b.title = label;
    controls.append(b);
    return b;
  };
  const bIn = mkBtn("+", "Zoom in", "map-zoom-in");
  const bOut = mkBtn("\u2212", "Zoom out", "map-zoom-out");
  const bReset = mkBtn("Reset", "Reset zoom", "map-zoom-reset");
  controlsHost.append(controls);

  function clampPan(): void {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    tx = Math.min(0, Math.max(w - w * scale, tx));
    ty = Math.min(0, Math.max(h - h * scale, ty));
  }

  function apply(): void {
    clampPan();
    layer.style.transform = scale === 1 && tx === 0 && ty === 0 ? "" : `translate(${tx}px, ${ty}px) scale(${scale})`;
    stage.classList.toggle("is-zoomed", scale > 1.01);
    bOut.disabled = scale <= MIN + 0.001;
    bReset.disabled = scale <= MIN + 0.001;
    bIn.disabled = scale >= MAX - 0.001;
    stage.dataset.zoom = scale.toFixed(3);
  }

  /** Zoom to `next`, keeping the content point under client (cx, cy) fixed. */
  function zoomAt(next: number, cx: number, cy: number): void {
    next = Math.min(MAX, Math.max(MIN, next));
    const rect = stage.getBoundingClientRect();
    const px = cx - rect.left - stage.clientLeft;
    const py = cy - rect.top - stage.clientTop;
    const k = next / scale;
    tx = px - k * (px - tx);
    ty = py - k * (py - ty);
    scale = next;
    if (scale <= MIN + 0.0001) {
      scale = 1;
      tx = 0;
      ty = 0;
    }
    apply();
  }

  function center(): [number, number] {
    const r = stage.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }

  function reset(): void {
    scale = 1;
    tx = 0;
    ty = 0;
    apply();
  }

  bIn.addEventListener("click", () => {
    const [x, y] = center();
    zoomAt(scale * 1.5, x, y);
  });
  bOut.addEventListener("click", () => {
    const [x, y] = center();
    zoomAt(scale / 1.5, x, y);
  });
  bReset.addEventListener("click", reset);

  // Trackpad pinch (ctrlKey + wheel) and ordinary wheel/scroll over the map.
  let lastGesture = 0;
  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      // Safari may send both gesture events and ctrl+wheel for one pinch; don't zoom twice.
      if (performance.now() - lastGesture < 250) return;
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= stage.clientHeight;
      // Gentle, damped exponential step; clamp each event so one big wheel tick can't jump.
      const step = Math.exp(-Math.max(-35, Math.min(35, dy)) * 0.004);
      zoomAt(scale * step, e.clientX, e.clientY);
    },
    { passive: false },
  );

  // Safari trackpad pinch gestures.
  let gestureScale = 1;
  type GestureLike = Event & { scale?: number; clientX?: number; clientY?: number };
  stage.addEventListener("gesturestart", (ev) => {
    ev.preventDefault();
    gestureScale = scale;
    lastGesture = performance.now();
  });
  stage.addEventListener("gesturechange", (ev) => {
    ev.preventDefault();
    const g = ev as GestureLike;
    const [mx, my] = center();
    lastGesture = performance.now();
    zoomAt(gestureScale * (g.scale ?? 1), g.clientX ?? mx, g.clientY ?? my);
  });
  stage.addEventListener("gestureend", (ev) => ev.preventDefault());

  // Pointer drag-to-pan (mouse or single finger) and two-pointer touch pinch.
  const pts = new Map<number, { x: number; y: number }>();
  let downAt: { x: number; y: number } | null = null;
  let moved = false;
  let suppressClick = false;
  let pinchDist = 0;
  let pinchScale = 1;
  const DRAG_PX = 6;

  const dist = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const mid = (): [number, number] => {
    const [a, b] = [...pts.values()];
    return [(a.x + b.x) / 2, (a.y + b.y) / 2];
  };

  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      downAt = { x: e.clientX, y: e.clientY };
      moved = false;
      suppressClick = false;
    } else if (pts.size === 2) {
      pinchDist = dist();
      pinchScale = scale;
      moved = true;
    }
  });

  stage.addEventListener("pointermove", (e) => {
    const prev = pts.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pts.set(e.pointerId, cur);
    if (pts.size >= 2) {
      if (pinchDist > 0) {
        const [mx, my] = mid();
        zoomAt(pinchScale * (dist() / pinchDist), mx, my);
      }
      moved = true;
      return;
    }
    if (!downAt) return;
    if (!moved && Math.hypot(cur.x - downAt.x, cur.y - downAt.y) > DRAG_PX) {
      moved = true;
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      stage.classList.add("is-panning");
    }
    if (moved && scale > 1.01) {
      tx += cur.x - prev.x;
      ty += cur.y - prev.y;
      apply();
    }
  });

  const endPointer = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (moved) suppressClick = true;
    stage.classList.remove("is-panning");
    if (pts.size === 1) {
      // One finger lifted after a pinch: continue as a pan from the remaining finger.
      const [p] = [...pts.values()];
      downAt = { x: p.x, y: p.y };
      pinchDist = 0;
    }
    if (pts.size === 0) downAt = null;
  };
  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);

  // A drag (pan or pinch) must not count as a click on a country/state.
  stage.addEventListener(
    "click",
    (e) => {
      if (suppressClick) {
        suppressClick = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  stage.addEventListener("dblclick", (e) => {
    e.preventDefault();
    reset();
  });

  apply();
  return { reset };
}
