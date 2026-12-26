// Full screen + back-out keys.
//
// Browsers leave native full screen when Escape is pressed, so pressing Escape to close a
// reading overlay also dropped the visitor out of full screen. Chromium browsers support the
// Keyboard Lock API: while full screen, locking "Escape" turns a tap of Escape into an ordinary
// key the page receives (holding Escape still leaves full screen natively). This module:
//   - locks Escape whenever the document enters native full screen and unlocks when it leaves;
//   - on Escape, when something readable is open, lets that overlay's own Escape handler close it
//     (and swallows the key so nothing underneath reacts); when nothing is open and the pointer is
//     locked, lets the browser release pointer lock; when nothing is open and the pointer is free,
//     a tap of Escape leaves full screen;
//   - adds Q and Backspace as back-out keys (never touching full screen) for every browser,
//     including Safari and Firefox, ignored while typing in a field. The Archive Room interactive
//     screens (Rooms 1-4 modals and the Room 4 playable moment) are not closed by Q.

type KbNav = Navigator & { keyboard?: { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void } };
type FsDoc = Document & { webkitFullscreenElement?: Element | null };

function fsElement(): Element | null {
  return document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement ?? null;
}

function lockEscape(): void {
  try {
    const p = (navigator as KbNav).keyboard?.lock?.(["Escape"]);
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch {
    /* Keyboard Lock unsupported. */
  }
}

/**
 * Re-assert the Escape lock while native full screen is active. Called when a reading overlay such
 * as the World Map ("The World in Goal") opens or closes, so a tap of Escape reaches the page and
 * closes the overlay instead of the browser leaving full screen (holding Escape still exits).
 */
export function relockEscapeInFullscreen(): void {
  if (fsElement()) lockEscape();
}

function unlockEscape(): void {
  try {
    (navigator as KbNav).keyboard?.unlock?.();
  } catch {
    /* ignore */
  }
}

function syncKeyboardLock(): void {
  if (fsElement()) lockEscape();
  else unlockEscape();
}
document.addEventListener("fullscreenchange", syncKeyboardLock);
document.addEventListener("webkitfullscreenchange", syncKeyboardLock);
if (fsElement()) lockEscape();

function shown(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.hidden) return false;
  const cs = getComputedStyle(el);
  return cs.display !== "none" && cs.visibility !== "hidden";
}

function visibleAll(selector: string): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(shown);
}

function clickIn(scope: ParentNode, selector: string): boolean {
  const btn = scope.querySelector<HTMLElement>(selector);
  if (!btn) return false;
  btn.click();
  return true;
}

interface Layer {
  el: HTMLElement;
  /** Close this layer the same way its own Close button does. */
  close: () => void;
  /** Escape is handled by the layer's own key handler; the manager only shields it. */
  escapeHandledBySelf?: boolean;
  /** The manager closes this layer itself on Escape (it has no Escape handler of its own). */
  closeOnEscape?: boolean;
  /** Not closed by Q / Backspace (e.g. the host speech bubble, while Q turns the visitor). */
  noBackKey?: boolean;
  /**
   * Q is left alone for this layer (not closed, key not swallowed) while Backspace still backs out.
   * Archive Room interactive screens: Q must never kick the visitor out (Billy t1025u); in the
   * Room 4 playable moment Q is also the top-left dive key.
   */
  keepQ?: boolean;
}

/**
 * Exhibit boards / reading sheets built as .map-overlay where Q must not kick the visitor out
 * (same "keep Q" rule as the Archive Room screens, Billy t1025u / t1086u). The Research Library
 * search panel (.hof-search-overlay) is excluded: its hint says "Esc or Q to close".
 */
function keepsQExhibitBoard(el: HTMLElement): boolean {
  return !el.classList.contains("hof-search-overlay");
}

function zOf(el: HTMLElement): number {
  const z = Number.parseInt(getComputedStyle(el).zIndex, 10);
  return Number.isFinite(z) ? z : 0;
}

/** Every open reading overlay / viewer / panel, topmost first. */
function openLayers(): Layer[] {
  const layers: { layer: Layer; z: number; boost: number }[] = [];
  const add = (el: HTMLElement, close: () => void, boost = 0, flags: Partial<Layer> = {}) =>
    layers.push({ layer: { el, close, ...flags }, z: zOf(el), boost });

  // WCT "?" infobox on a player portrait: Escape closes only the infobox (Billy t1095u).
  for (const el of visibleAll(".wct-pop")) add(el, () => clickIn(el, "[data-wct-close]"), 5000);

  // College encyclopedia photo lightbox sits inside the book.
  for (const lb of visibleAll(".cb-lightbox-back")) add(lb, () => clickIn(lb, "[data-lightbox-close]"), 1000);
  // Archive monolith #1 enlarged archival photograph sits above the monolith reading view.
  for (const lb of visibleAll(".archive-monolith-lightbox")) add(lb, () => clickIn(lb, "[data-archive-photo-close]"), 1000);
  // Bookcase browser volume card sits above the shelves.
  for (const card of visibleAll(".bk-card-backdrop")) add(card, () => clickIn(card, "[data-card-close]"), 1000);

  for (const el of visibleAll(".overlay")) {
    if (el.classList.contains("map-overlay")) {
      // Map, Honor Roll, Foundations, milestone posters, and every shared makeModal() sheet.
      // Exhibit boards keep Q (Billy t1086u: the Q issue on the Pathway to the 1991 World Cup):
      // Q never closes them; Escape, Backspace, Close and a backdrop click still do.
      add(el, () => clickIn(el, "button.close"), 0, keepsQExhibitBoard(el) ? { keepQ: true } : {});
    } else {
      // Hall of Fame card reader: can open above the map, so it always wins over map-style sheets.
      add(el, () => clickIn(el, "[data-close]"), 500);
    }
  }
  for (const el of visibleAll(".cb-overlay")) add(el, () => clickIn(el, "[data-close]"));
  for (const el of visibleAll(".gb-overlay")) add(el, () => clickIn(el, "[data-gb-close]"));
  for (const el of visibleAll(".gkb-overlay")) add(el, () => clickIn(el, "[data-close]"));
  for (const el of visibleAll(".intl-overlay")) add(el, () => clickIn(el, "[data-close]"));
  for (const el of visibleAll(".mv-root")) add(el, () => clickIn(el, ".mv-close"));
  for (const el of visibleAll(".hd-overlay")) add(el, () => clickIn(el, "[data-hd-close]"));
  for (const el of visibleAll(".rotunda-modal")) add(el, () => clickIn(el, ".rotunda-modal-close"));
  for (const el of visibleAll(".gkw-overlay")) add(el, () => clickIn(el, "[data-close]"));
  for (const el of visibleAll(".r1-modal-overlay")) add(el, () => clickIn(el, "[data-close]"), 0, { keepQ: true });
  for (const el of visibleAll(".r1b-overlay")) add(el, () => clickIn(el, "[data-close]"), 0, { keepQ: true });
  for (const el of visibleAll(".r2-modal-overlay")) add(el, () => clickIn(el, "[data-close]"), 0, { keepQ: true });
  for (const el of visibleAll(".r3-overlay")) add(el, () => clickIn(el, "[data-r3-close]"), 0, { keepQ: true });
  for (const el of visibleAll(".r4-modal-overlay")) add(el, () => clickIn(el, "[data-close]"), 0, { keepQ: true });
  for (const el of visibleAll(".r4-game-overlay")) add(el, () => clickIn(el, "[data-close]"), 0, { keepQ: true });
  // Museum Shop tee preview (closed by its own x; not previously counted, so Escape could leave full screen).
  for (const el of visibleAll(".hof-tee-modal")) add(el, () => clickIn(el, ".hof-tee-close"), 800);
  // Goalkeeper Wars post-match stats card.
  for (const el of visibleAll(".gkw-stats-layer")) add(el, () => clickIn(el, "[data-stats-dismiss]"), 50);

  // Goalkeeper Wars live match (HUD only): no key opens the bracket (Q keeps turning the
  // visitor's head, like the host speech bubble); the bracket is opened by clicking the
  // clipboard organizer or the HUD's Open Bracket button. Escape is left alone.
  const gkwOverlay = document.querySelector<HTMLElement>(".gkw-overlay");
  for (const hud of visibleAll(".gkw-hud")) {
    if (gkwOverlay && shown(gkwOverlay)) continue;
    add(hud, () => {}, 0, { escapeHandledBySelf: true, noBackKey: true });
  }

  // Research Library "Can't find what you're looking for?" search panel (closes itself on Escape;
  // counted, and ranked above the bookcase browser, so Escape never leaves full screen instead).
  for (const el of visibleAll(".hof-search-overlay")) add(el, () => clickIn(el, "button.close"), 900, { escapeHandledBySelf: true });

  // Research Library bookcase browser.
  for (const hud of visibleAll(".bk-hud.is-on")) add(hud, () => clickIn(hud, "[data-bk-exit]"), 0, { escapeHandledBySelf: true });

  // Rotunda glass-case focus view (small top-right x button; closing returns the view to level).
  for (const el of visibleAll(".gc-focus.is-on")) add(el, () => clickIn(el, "[data-gc-close]"), 0, { closeOnEscape: true });

  // Museum Shop close-up inspection view (small top-right x button, no text card).
  for (const el of visibleAll(".shop-focus.is-on")) add(el, () => clickIn(el, "[data-shop-close]"), 0, { closeOnEscape: true });

  // Inductees list panel.
  for (const el of visibleAll(".keeper-list")) add(el, () => clickIn(el, ".list-head .text-btn"), 0, { closeOnEscape: true });

  // Host speech bubble (Escape already dismisses it; count it so Escape never leaves full screen instead).
  for (const el of visibleAll(".host-bubble")) add(el, () => {}, -1000, { escapeHandledBySelf: true, noBackKey: true });

  layers.sort((a, b) => b.boost - a.boost || b.z - a.z);
  // Stable: later DOM order wins ties (elements appended later paint on top).
  return layers.map((l) => l.layer);
}

function typingInField(target: EventTarget | null): boolean {
  const el = target instanceof HTMLElement ? target : (document.activeElement as HTMLElement | null);
  if (!el) return false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  return el.isContentEditable;
}

function swallow(event: KeyboardEvent): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

let escapeClaimedByLayer = false;

window.addEventListener(
  "keydown",
  (event) => {
    if (event.key === "Escape") escapeClaimedByLayer = false;
    if (event.defaultPrevented && event.key !== "Escape") return;
    const key = event.key;
    const isEsc = key === "Escape";
    const isQ = key === "q" || key === "Q";
    const isBack = key === "Backspace" || isQ;
    if (!isEsc && !isBack) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector(".gate")) return;

    const layers = openLayers();

    if (isBack) {
      // Archive Room screens keep Q: if the topmost layer keeps Q, leave the key alone and never
      // close anything with it.
      if (isQ && layers.length && layers[0].keepQ) return;
      const closable = layers.filter((l) => !l.noBackKey);
      if (!closable.length || typingInField(event.target)) return;
      if (event.repeat) {
        swallow(event);
        return;
      }
      swallow(event);
      closable[0].close();
      return;
    }

    // Escape
    if (layers.length) {
      const top = layers[0];
      const liveHudOnly =
        layers.length === 1 && top.escapeHandledBySelf === true && top.noBackKey === true && top.el.classList.contains("gkw-hud");
      if (liveHudOnly) {
        // Live match HUD is not a reading overlay: leave Escape alone.
        return;
      }
      escapeClaimedByLayer = true;
      if (top.escapeHandledBySelf) {
        // Bookcase browser / search panel / host bubble: their own capture handlers run next.
        // The bubble-phase guard below swallows the key if they close without stopping it.
        return;
      }
      // Close the top layer here and swallow Escape so it cannot reach the immersive
      // full-screen exit handler (or any overlay handler that closes without stopping the key).
      swallow(event);
      if (!event.repeat) top.close();
      return;
    }

    if (event.repeat) return;
    if (document.pointerLockElement) {
      // Escape releases pointer lock and stays in full screen. With Escape locked, Chromium no
      // longer releases pointer lock by itself, so do it here.
      try {
        document.exitPointerLock();
      } catch {
        /* ignore */
      }
      return;
    }
    if (!fsElement()) return;
    // Nothing open, pointer free, in full screen: a tap of Escape leaves full screen.
    const d = document as Document & { webkitExitFullscreen?: () => void };
    try {
      if (document.exitFullscreen) {
        const p = document.exitFullscreen() as Promise<void> | undefined;
        if (p && typeof p.catch === "function") p.catch(() => {});
      } else d.webkitExitFullscreen?.();
    } catch {
      /* ignore */
    }
  },
  true,
);

export {};

// Bubble-phase guard, registered at startup before main.ts's immersive-exit listener.
// If a layer was open when Escape was pressed but its own handler closed it without stopping
// the key, swallow it here so the same press never leaves full-screen mode.
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !escapeClaimedByLayer) return;
  escapeClaimedByLayer = false;
  event.preventDefault();
  event.stopImmediatePropagation();
});

/** True when a reading overlay / board / panel is open and should take Escape first. */
export function escapeLayerOpen(): boolean {
  return openLayers().some(
    (l) => !(l.escapeHandledBySelf && l.noBackKey && l.el.classList.contains("gkw-hud")),
  );
}
