
function detect(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const q = new URLSearchParams(window.location.search).get("mobile");
    if (q === "1" || q === "true") return true;
    if (q === "0" || q === "false") return false;
  } catch { /* ignore */ }
  const ua = navigator.userAgent || "";
  if (/iP(hone|ad|od)/i.test(ua) || (navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1)) return true;
  if (/Android|Mobile|Silk|Kindle|BlackBerry|Opera Mini|IEMobile/i.test(ua)) return true;
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (coarse && typeof mem === "number" && mem <= 4) return true;
  return coarse && Math.min(window.screen?.width || 9999, window.screen?.height || 9999) <= 900;
}

export const MOBILE_LANDSCAPE = detect();

function framed(): boolean {
  try { return window.self !== window.top; }
  catch { return true; }
}

export function isMobilePortraitBlocked(): boolean {
  if (!MOBILE_LANDSCAPE) return false;
  if (framed()) {
    // The Squarespace embed has a fixed height, so use the device orientation there.
    const type = window.screen?.orientation?.type || "";
    if (type.startsWith("portrait")) return true;
    if (type.startsWith("landscape")) return false;
    const sw = window.screen?.width || 0;
    const sh = window.screen?.height || 0;
    if (sw && sh && sw !== sh) return sh > sw;
  }
  return window.innerHeight > window.innerWidth;
}

export function mountLandscapeOverlay(fullscreen: { label: string; visible: boolean }): void {
  if (!MOBILE_LANDSCAPE || document.querySelector(".rotate-required")) return;
  const overlay = document.createElement("div");
  overlay.className = "rotate-required";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "rotate-required-title");
  overlay.innerHTML =
    '<div class="rotate-required-card">' +
    '<svg class="rotate-required-icon" viewBox="0 0 64 64" aria-hidden="true">' +
    '<rect x="21" y="8" width="22" height="38" rx="4" fill="none" stroke="currentColor" stroke-width="3"/>' +
    '<path d="M29 40h6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M49 30c5 13-3 25-18 25H19m0 0 7-7m-7 7 7 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>' +
    '<p class="rotate-required-kicker">Goalkeeper Hall of Fame</p>' +
    '<h2 id="rotate-required-title">Turn your phone sideways</h2>' +
    '<div class="rotate-required-rule"></div>' +
    '<p class="rotate-required-copy">The Hall of Fame is viewed in landscape. Rotate your phone to continue.</p>' +
    (fullscreen.visible ? '<button type="button" class="gate-fs" data-hall-fullscreen>' + fullscreen.label + '</button>' : '') +
    '</div>';
  document.body.append(overlay);
  document.documentElement.classList.add("mobile-landscape-only");

  const sync = () => {
    const blocked = isMobilePortraitBlocked();
    overlay.hidden = !blocked;
    document.documentElement.classList.toggle("mobile-portrait-blocked", blocked);
    const active = document.activeElement as HTMLElement | null;
    if (blocked && active && !overlay.contains(active)) active.blur();
    const button = overlay.querySelector("[data-hall-fullscreen]") as HTMLElement | null;
    if (button) {
      const d = document as Document & { webkitFullscreenElement?: Element | null };
      const fs = document.fullscreenElement || d.webkitFullscreenElement;
      // Keep the separate-tab button available in the embedded museum.
      button.hidden = !!fs && !framed();
    }
  };

  window.addEventListener("resize", sync);
  window.addEventListener("orientationchange", () => {
    sync();
    window.setTimeout(() => {
      sync();
      window.dispatchEvent(new Event("resize"));
    }, 250);
    window.setTimeout(sync, 60);
  });
  window.screen?.orientation?.addEventListener?.("change", () => {
    sync();
    window.dispatchEvent(new Event("resize"));
  });
  window.visualViewport?.addEventListener("resize", sync);
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  window.addEventListener("pageshow", sync);

  const block = (event: Event) => {
    if (!isMobilePortraitBlocked()) return;
    const target = event.target;
    if (target instanceof Node && overlay.contains(target)) return;
    if (event.cancelable) event.preventDefault();
    event.stopImmediatePropagation();
  };
  for (const type of ["pointerdown", "pointermove", "pointerup", "mousedown", "mousemove", "mouseup", "click", "dblclick", "touchstart", "touchmove", "touchend", "wheel", "keydown", "contextmenu"]) {
    window.addEventListener(type, block, { capture: true, passive: false });
  }
  sync();
}
