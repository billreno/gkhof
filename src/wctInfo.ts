import { data } from "./data";

/**
 * WCT info popup (Billy t1095u): every "WCT" listing in the Women's GKHOF player portrait
 * viewer gets a small clickable "?" that opens a brief infobox explaining WCT.
 * The explanation is the Hall's own definition from inductees.json ("wct").
 */

const WCT_RE = /\bWCT\b/g;

let pop: HTMLElement | null = null;
let anchor: HTMLElement | null = null;
let swallowNextClick = false;

function explanation(): { title: string; body: string } {
  const text = data.wct.trim();
  const m = /^(Weighted Cap Total)\s+([\s\S]+)$/.exec(text);
  if (m) return { title: "WCT · " + m[1], body: "WCT " + m[2] };
  return { title: "WCT", body: text };
}

function ensurePop(): HTMLElement {
  if (pop) return pop;
  pop = document.createElement("div");
  pop.className = "wct-pop";
  pop.hidden = true;
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", "What WCT means");
  const close = document.createElement("button");
  close.type = "button";
  close.className = "wct-pop-close";
  close.setAttribute("aria-label", "Close WCT explanation");
  close.setAttribute("data-wct-close", "");
  close.textContent = "×";
  close.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeWctInfo(true);
  });
  const h = document.createElement("p");
  h.className = "wct-pop-title";
  const b = document.createElement("div");
  b.className = "wct-pop-body";
  const ex = explanation();
  h.textContent = ex.title;
  for (const paragraph of ex.body.split(/\n\s*\n/)) {
    const p = document.createElement("p");
    p.textContent = paragraph;
    b.append(p);
  }
  pop.append(close, h, b);
  pop.addEventListener("click", (e) => e.stopPropagation());
  pop.addEventListener("pointerdown", (e) => e.stopPropagation());
  document.body.append(pop);
  return pop;
}

export function isWctInfoOpen(): boolean {
  return !!pop && !pop.hidden;
}

export function closeWctInfo(refocus = false): void {
  if (!pop || pop.hidden) return;
  pop.hidden = true;
  const a = anchor;
  anchor = null;
  if (a) a.setAttribute("aria-expanded", "false");
  if (refocus && a && a.isConnected) a.focus({ preventScroll: true });
}

function place(btn: HTMLElement): void {
  const p = ensurePop();
  const r = btn.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;
  const w = p.offsetWidth;
  const h = p.offsetHeight;
  let left = r.left + r.width / 2 - w / 2;
  left = Math.max(pad, Math.min(left, vw - w - pad));
  let top = r.bottom + 8;
  if (top + h > vh - pad) {
    const above = r.top - 8 - h;
    top = above >= pad ? above : Math.max(pad, vh - h - pad);
  }
  p.style.left = `${Math.round(left)}px`;
  p.style.top = `${Math.round(top)}px`;
}

function openWctInfo(btn: HTMLElement): void {
  const p = ensurePop();
  if (anchor && anchor !== btn) anchor.setAttribute("aria-expanded", "false");
  anchor = btn;
  p.hidden = false;
  btn.setAttribute("aria-expanded", "true");
  place(btn);
}

/** "WCT" plus its "?" kept together so the button never wraps onto its own line. */
function nowrapWct(): HTMLElement {
  const w = document.createElement("span");
  w.className = "wct-nowrap";
  w.append(document.createTextNode("WCT"), wctHelpButton());
  return w;
}

/** A small museum-styled "?" button placed right after a "WCT" listing. */
export function wctHelpButton(): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "wct-help";
  b.textContent = "?";
  b.setAttribute("aria-label", "What does WCT mean?");
  b.setAttribute("aria-haspopup", "dialog");
  b.setAttribute("aria-expanded", "false");
  const stop = (e: Event) => e.stopPropagation();
  b.addEventListener("pointerdown", stop);
  b.addEventListener("mousedown", stop);
  b.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isWctInfoOpen() && anchor === b) closeWctInfo();
    else openWctInfo(b);
  });
  return b;
}

/** Put a "?" right after the element's "WCT" label text (e.g. a stats label). */
export function addWctHelpAfter(label: HTMLElement): void {
  if (label.querySelector(".wct-help")) return;
  label.append(wctHelpButton());
}

/**
 * Reusable formatter: renders text into `el`, inserting a "?" button right after every
 * whole-word "WCT" so no occurrence in a portrait bio is missed.
 */
export function renderTextWithWctHelp(el: HTMLElement, text: string): void {
  el.textContent = "";
  let last = 0;
  for (const m of text.matchAll(WCT_RE)) {
    const i = m.index ?? 0;
    if (i > last) el.append(document.createTextNode(text.slice(last, i)));
    el.append(nowrapWct());
    last = i + 3;
  }
  if (last < text.length) el.append(document.createTextNode(text.slice(last)));
}

/**
 * Annotate every whole-word "WCT" inside already-rendered markup (e.g. GKHOF Book card pages)
 * with a "?" button. Safe to call repeatedly.
 */
export function annotateWctIn(scope: ParentNode): void {
  const walker = document.createTreeWalker(scope as Node, NodeFilter.SHOW_TEXT);
  const targets: Text[] = [];
  let n: Node | null;
  while ((n = walker.nextNode())) {
    const t = n as Text;
    const parent = t.parentElement;
    if (!parent || parent.closest(".wct-help, .wct-pop, script, style, option")) continue;
    if (/\bWCT\b/.test(t.data)) targets.push(t);
  }
  for (const t of targets) {
    const frag = document.createDocumentFragment();
    const text = t.data;
    let last = 0;
    for (const m of text.matchAll(WCT_RE)) {
      const i = m.index ?? 0;
      if (i > last) frag.append(document.createTextNode(text.slice(last, i)));
      frag.append(nowrapWct());
      last = i + 3;
    }
    if (last < text.length) frag.append(document.createTextNode(text.slice(last)));
    t.replaceWith(frag);
  }
}

// Dismiss on outside click / tap. The dismissing click is swallowed so it never flips the
// card or closes the portrait underneath.
document.addEventListener(
  "pointerdown",
  (e) => {
    swallowNextClick = false;
    if (!isWctInfoOpen()) return;
    const t = e.target as Node | null;
    if (t && pop && pop.contains(t)) return;
    if (t instanceof Element && t.closest(".wct-help")) return;
    closeWctInfo();
    swallowNextClick = true;
    e.stopPropagation();
  },
  true,
);
document.addEventListener(
  "click",
  (e) => {
    if (!swallowNextClick) return;
    swallowNextClick = false;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);
// Close if the portrait scrolls or the window resizes (the anchor would move).
window.addEventListener("resize", () => closeWctInfo());
document.addEventListener(
  "scroll",
  (e) => {
    if (isWctInfoOpen() && !(e.target instanceof Node && pop && pop.contains(e.target))) closeWctInfo();
  },
  true,
);
// When the portrait viewer closes or flips away, drop the popup too.
const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(() => {
  if (!isWctInfoOpen()) return;
  if (!anchor || !anchor.isConnected || anchor.getClientRects().length === 0) closeWctInfo();
  const ov = document.querySelector<HTMLElement>(".overlay:not(.map-overlay)");
  if (ov && ov.hidden) closeWctInfo();
}) : null;
if (mo && typeof document !== "undefined") {
  const start = () => mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden", "class", "aria-hidden"] });
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
}
