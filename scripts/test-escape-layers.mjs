// Node regression test for Escape routing (no browser). DOM stub + bundled src/backOut.ts + main.ts exit rule.
// Run from the repo root: node /workspace/gkh314/test-escape-layers.mjs [repoRoot]
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const build = createRequire(resolve(process.argv[2] ?? process.cwd()) + "/package.json")("esbuild").build;
const root = resolve(process.argv[2] ?? process.cwd());
const outDir = mkdtempSync(join(tmpdir(), "gkh314-"));

// ---------- minimal DOM ----------
class EvTarget {
  constructor() { this.listeners = []; }
  addEventListener(type, fn, opts) {
    const capture = opts === true || (opts && opts.capture) || false;
    this.listeners.push({ type, fn, capture });
  }
  removeEventListener(type, fn, opts) {
    const capture = opts === true || (opts && opts.capture) || false;
    this.listeners = this.listeners.filter((l) => !(l.type === type && l.fn === fn && l.capture === capture));
  }
}
class El {
  constructor(tag, cls, attrs = {}) {
    this.tagName = tag.toUpperCase();
    this.className = cls || "";
    this.attrs = { ...attrs };
    this.hidden = !!attrs.hidden;
    this.children = [];
    this.parent = null;
    this.styleDisplay = attrs.display ?? "";
    this.z = attrs.z ?? "auto";
    this.clicks = 0;
    this.onclick = [];
  }
  get classList() {
    const self = this;
    return {
      contains: (c) => self.className.split(/\s+/).includes(c),
    };
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } }
  matches(sel) {
    return sel.split(",").map((s) => s.trim()).some((s) => matchSimple(this, s));
  }
  querySelector(sel) {
    const parts = sel.trim().split(/\s+/);
    const last = parts[parts.length - 1];
    const walk = (n) => {
      for (const c of n.children) {
        if (matchSimple(c, last) && parts.slice(0, -1).every((p) => ancestorsMatch(c, p))) return c;
        const f = walk(c);
        if (f) return f;
      }
      return null;
    };
    return walk(this);
  }
  querySelectorAll(sel) {
    const out = [];
    const sels = sel.split(",").map((s) => s.trim());
    const walk = (n) => {
      for (const c of n.children) {
        if (sels.some((s) => {
          const parts = s.split(/\s+/);
          return matchSimple(c, parts[parts.length - 1]) && parts.slice(0, -1).every((p) => ancestorsMatch(c, p));
        })) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  click() { this.clicks++; for (const f of this.onclick) f(); }
}
function ancestorsMatch(el, sel) {
  let p = el.parent;
  while (p) { if (matchSimple(p, sel)) return true; p = p.parent; }
  return false;
}
function matchSimple(el, sel) {
  // supports tag, .class, [attr], [attr=v], combined
  const re = /([a-zA-Z][\w-]*)|\.([\w-]+)|\[([\w-]+)(?:=([^\]]+))?\]/g;
  let m;
  let any = false;
  while ((m = re.exec(sel))) {
    any = true;
    if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
    if (m[2] && !el.className.split(/\s+/).includes(m[2])) return false;
    if (m[3]) {
      const v = m[3] === "hidden" ? (el.hidden ? "" : undefined) : el.attrs[m[3]];
      if (v === undefined) return false;
      if (m[4] !== undefined && String(v) !== m[4].replace(/['"]/g, "")) return false;
    }
  }
  return any;
}

const win = new EvTarget();
const doc = new EvTarget();
const body = new El("body", "");
doc.body = body;
doc.documentElement = new El("html", "");
doc.fullscreenElement = null;
doc.pointerLockElement = null;
doc.exitPointerLock = () => { doc.pointerLockElement = null; };
let exitCalls = 0;
doc.exitFullscreen = () => { exitCalls++; doc.fullscreenElement = null; };
doc.querySelector = (s) => body.querySelector(s);
doc.querySelectorAll = (s) => body.querySelectorAll(s);
doc.activeElement = null;

globalThis.window = win;
globalThis.document = doc;
globalThis.HTMLElement = El;
globalThis.HTMLInputElement = class HTMLInputElement extends El {};
globalThis.HTMLTextAreaElement = class HTMLTextAreaElement extends El {};
globalThis.HTMLSelectElement = class HTMLSelectElement extends El {};
let lockCalls = [];
let unlockCalls = 0;
Object.defineProperty(globalThis, "navigator", { value: { keyboard: { lock: (k) => { lockCalls.push(k); return Promise.resolve(); }, unlock: () => { unlockCalls++; } } }, configurable: true });
globalThis.getComputedStyle = (el) => ({
  display: el.hidden ? "none" : (el.styleDisplay || "block"),
  visibility: "visible",
  zIndex: String(el.z),
});

class KE {
  constructor(key, opts = {}) {
    this.key = key;
    this.repeat = !!opts.repeat;
    this.ctrlKey = this.metaKey = this.altKey = false;
    this.defaultPrevented = false;
    this.target = opts.target ?? body;
    this._stop = false;
    this._imm = false;
  }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this._stop = true; }
  stopImmediatePropagation() { this._stop = true; this._imm = true; }
}

function fire(target, ev, phase) {
  for (const l of [...(target.listeners ?? [])]) {
    if (l.type !== "keydown") continue;
    if (phase === "capture" && !l.capture) continue;
    if (phase === "bubble" && l.capture) continue;
    l.fn(ev);
    if (ev._imm) return false;
  }
  return !ev._stop;
}

// Dispatch a keydown from window -> document -> body -> window bubble.
function dispatch(ev) {
  if (!fire(win, ev, "capture")) return ev;
  if (!fire(doc, ev, "capture")) return ev;
  if (!fire(body, ev, "bubble")) return ev;
  if (!fire(doc, ev, "bubble")) return ev;
  fire(win, ev, "bubble");
  return ev;
}

// ---------- bundle backOut ----------
const out = join(outDir, "backOut.mjs");
await build({ entryPoints: [join(root, "src/backOut.ts")], bundle: true, format: "esm", outfile: out, logLevel: "error" });
await import(out);

// main.ts immersive-exit listener (bubble). Mirrors src/main.ts.
const mainSrc = readFileSync(join(root, "src/main.ts"), "utf8");
const guardsLayer = /!escapeLayerOpen\(\)/.test(mainSrc);
let backOutMod = await import(out);
let gameExits = 0;
let gameOn = true;
win.addEventListener("keydown", (e) => {
  const layerOpen = guardsLayer && backOutMod.escapeLayerOpen ? backOutMod.escapeLayerOpen() : false;
  if (e.key === "Escape" && gameOn && !doc.fullscreenElement && !layerOpen) gameExits++;
});

let failures = 0;
let passes = 0;
function check(ok, msg) {
  if (ok) { passes++; console.log("PASS " + msg); }
  else { failures++; console.log("FAIL " + msg); }
}

function add(cls, opts = {}) {
  const el = new El("div", cls, opts);
  if (opts.hidden) el.hidden = true;
  body.append(el);
  return el;
}
function button(parent, attrs, onClick) {
  const b = new El("button", attrs.cls || "", attrs);
  if (onClick) b.onclick.push(onClick);
  parent.append(b);
  return b;
}

// Layer specs: class, how it is hidden, close button selector attrs, own Escape handler behavior.
const layers = [
  { name: "Room 1 D1 College Cup goalkeepers board", cls: "r1-modal-overlay", hide: "hidden", btn: { "data-close": "1" }, own: null },
  { name: "Room 1 overview / USOC (same modal)", cls: "r1-modal-overlay", hide: "hidden", btn: { "data-close": "1" }, own: null },
  { name: "Room 2 Hometown Map", cls: "r2-modal-overlay open", hide: "display", btn: { "data-close": "" }, own: null },
  { name: "Room 3 Top 100 / Top 15", cls: "r3-overlay", hide: "hidden", btn: { "data-r3-close": "1" }, own: "bubble-stop" },
  { name: "Room 4 Best Matches modal", cls: "r4-modal-overlay", hide: "hidden", btn: { "data-close": "1" }, own: null },
  { name: "Room 4 3-moment playable", cls: "r4-game-overlay", hide: "hidden", btn: { "data-close": "1" }, own: null },
  { name: "Archive monolith modal", cls: "overlay map-overlay foundations-overlay archive-monolith-overlay", hide: "hidden", btn: { cls: "close" }, own: "doc-capture-nostop" },
  { name: "Shared makeModal sheet (chalkboards / stars / mascot pins / champions / Katie / pre-1991)", cls: "overlay map-overlay foundations-overlay", hide: "hidden", btn: { cls: "close" }, own: "doc-capture-nostop" },
  { name: "Research Library search panel", cls: "overlay map-overlay foundations-overlay hof-search-overlay", hide: "hidden", btn: { cls: "close" }, own: "win-capture-swallow", self: true },
  { name: "HOF card reader", cls: "overlay", hide: "shown", btn: { "data-close": "" }, own: "doc-capture-stop" },
  { name: "Map", cls: "overlay map-overlay", hide: "hidden", btn: { cls: "close" }, own: "doc-capture-stop" },
  { name: "Honor Roll", cls: "overlay map-overlay honor-overlay", hide: "hidden", btn: { cls: "close" }, own: "doc-capture-nostop" },
  { name: "Foundations", cls: "overlay map-overlay foundations-overlay", hide: "hidden", btn: { cls: "close" }, own: "doc-bubble" },
  { name: "Milestone posters", cls: "overlay map-overlay foundations-overlay milestone-poster-overlay", hide: "hidden", btn: { cls: "close" }, own: "doc-bubble" },
  { name: "College encyclopedia", cls: "cb-overlay", hide: "hidden", btn: { "data-close": "" }, own: "doc-capture-stop" },
  { name: "College encyclopedia photo lightbox", cls: "cb-lightbox-back", hide: "shown", btn: { "data-lightbox-close": "" }, own: null },
  { name: "Guest book", cls: "gb-overlay", hide: "hidden", btn: { "data-gb-close": "" }, own: "doc-capture-stop" },
  { name: "GKHOF book", cls: "gkb-overlay", hide: "hidden", btn: { "data-close": "" }, own: "doc-capture-swallow" },
  { name: "International soccer viewer", cls: "intl-overlay", hide: "hidden", btn: { "data-close": "" }, own: "doc-capture-stop" },
  { name: "Ask the Host dialog", cls: "hd-overlay", hide: "hidden", btn: { "data-hd-close": "" }, own: "win-capture-swallow", self: true },
  { name: "Rotunda case modal", cls: "rotunda-modal is-on", hide: "hidden", btn: { cls: "rotunda-modal-close" }, own: "win-bubble" },
  { name: "Goalkeeper Wars bracket overlay", cls: "gkw-overlay", hide: "hidden", btn: { "data-close": "" }, own: "win-bubble" },
  { name: "Moments video viewer", cls: "mv-root", hide: "hidden", btn: { cls: "mv-close" }, own: "win-capture-stop" },
  { name: "Bookcase browser shelves", cls: "bk-hud is-on", hide: "shown", btn: { "data-bk-exit": "" }, own: "win-capture-swallow", self: true },
  { name: "Bookcase volume card", cls: "bk-card-backdrop", hide: "shown", btn: { "data-card-close": "" }, own: null },
  { name: "Rotunda glass-case focus", cls: "gc-focus is-on", hide: "shown", btn: { "data-gc-close": "" }, own: null },
  { name: "Museum Shop close-up", cls: "shop-focus is-on", hide: "shown", btn: { "data-shop-close": "" }, own: null },
  { name: "Inductees list", cls: "keeper-list", hide: "hidden", btn: { cls: "text-btn", wrap: "list-head" }, own: null },
  { name: "Museum Shop tee preview", cls: "hof-tee-modal is-on", hide: "shown", btn: { cls: "hof-tee-close" }, own: "win-capture-stop" },
  { name: "GK Wars post-match stats", cls: "gkw-stats-layer", hide: "hidden", btn: { "data-stats-dismiss": "" }, own: null },
];

function mount(spec) {
  const el = new El("div", spec.cls, { z: spec.z ?? 100 });
  if (spec.hide === "display") el.styleDisplay = "flex";
  body.append(el);
  let closed = false;
  const close = () => {
    closed = true;
    if (spec.hide === "hidden") el.hidden = true;
    else if (spec.hide === "display") el.styleDisplay = "none";
    else el.hidden = true;
  };
  let parent = el;
  if (spec.btn.wrap) {
    parent = new El("div", spec.btn.wrap);
    el.append(parent);
  }
  button(parent, spec.btn, close);
  // Own Escape handlers, matching the real modules' phase and stop behavior.
  const own = spec.own;
  const handler = (e) => {
    if (e.key !== "Escape" || closed) return;
    // Real bookcase browser leaves Esc to a child modal / the search panel when one is open.
    if (spec.name === "Bookcase browser shelves" && body.querySelectorAll(".hof-search-overlay, .bk-card-backdrop, .cb-overlay, .intl-overlay").some((x) => !x.hidden)) return;
    if (own === "bubble-stop" || own === "doc-capture-stop" || own === "win-capture-stop") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (own === "doc-capture-nostop" || own === "doc-bubble" || own === "win-bubble") { e.preventDefault(); close(); }
    else if (own === "doc-capture-swallow" || own === "win-capture-swallow") { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); close(); }
  };
  let target = null, capture = false;
  if (own === "bubble-stop" || own === "win-bubble") { target = win; capture = false; }
  else if (own === "win-capture-swallow" || own === "win-capture-stop") { target = win; capture = true; }
  else if (own && own.startsWith("doc-capture")) { target = doc; capture = true; }
  else if (own === "doc-bubble") { target = doc; capture = false; }
  if (target) target.addEventListener("keydown", handler, capture);
  return { el, isClosed: () => closed, close, handler, target, capture };
}
function unmount(m) {
  body.children = body.children.filter((c) => c !== m.el);
  if (m.target) m.target.removeEventListener("keydown", m.handler, m.capture);
}

for (const native of [true, false]) {
  const mode = native ? "native fullscreen (Chromium, Escape locked)" : "immersive full screen, no native fullscreen";
  console.log("\n== " + mode);
  for (const spec of layers) {
    doc.fullscreenElement = native ? doc.documentElement : null;
    exitCalls = 0;
    gameExits = 0;
    const m = mount(spec);
    dispatch(new KE("Escape"));
    const stayed = native ? exitCalls === 0 && doc.fullscreenElement : gameExits === 0;
    check(m.isClosed() && stayed, `${spec.name}: Esc closes it and stays in full screen (closed=${m.isClosed()}, exitCalls=${exitCalls}, gameExits=${gameExits})`);
    unmount(m);
  }

  // Nothing open: Esc still leaves full screen.
  doc.fullscreenElement = native ? doc.documentElement : null;
  exitCalls = 0;
  gameExits = 0;
  dispatch(new KE("Escape"));
  const left = native ? exitCalls === 1 : gameExits === 1;
  check(left, `nothing open: Esc leaves full screen (exitCalls=${exitCalls}, gameExits=${gameExits})`);
}

// Nested: lightbox above college book closes only the lightbox.
{
  doc.fullscreenElement = doc.documentElement;
  exitCalls = 0;
  const book = mount(layers.find((l) => l.name === "College encyclopedia"));
  const lb = mount(layers.find((l) => l.name === "College encyclopedia photo lightbox"));
  dispatch(new KE("Escape"));
  check(lb.isClosed() && !book.isClosed() && exitCalls === 0, `nested lightbox: first Esc closes only the lightbox (lb=${lb.isClosed()}, book=${book.isClosed()})`);
  dispatch(new KE("Escape"));
  check(book.isClosed() && exitCalls === 0, `nested lightbox: second Esc closes the book, still full screen`);
  unmount(lb); unmount(book);
}

// Nested: search panel above bookcase browser.
{
  doc.fullscreenElement = null;
  gameExits = 0;
  const bk = mount(layers.find((l) => l.name === "Bookcase browser shelves"));
  const sp = mount(layers.find((l) => l.name === "Research Library search panel"));
  dispatch(new KE("Escape"));
  check(sp.isClosed() && !bk.isClosed() && gameExits === 0, `nested search: Esc closes only the search panel (search=${sp.isClosed()}, shelves=${bk.isClosed()}, gameExits=${gameExits})`);
  unmount(sp); unmount(bk);
}

// Nested: Room 4 playable launched over Room 4 modal closes only the playable.
{
  doc.fullscreenElement = null;
  gameExits = 0;
  const modal = mount({ ...layers.find((l) => l.name === "Room 4 Best Matches modal"), z: 900 });
  const game = mount({ ...layers.find((l) => l.name === "Room 4 3-moment playable"), z: 960 });
  dispatch(new KE("Escape"));
  check(game.isClosed() && !modal.isClosed() && gameExits === 0, `nested Room 4: Esc closes only the playable (game=${game.isClosed()}, modal=${modal.isClosed()})`);
  unmount(game); unmount(modal);
}

// Tee preview above shop close-up.
{
  doc.fullscreenElement = doc.documentElement;
  exitCalls = 0;
  const shop = mount(layers.find((l) => l.name === "Museum Shop close-up"));
  const tee = mount(layers.find((l) => l.name === "Museum Shop tee preview"));
  dispatch(new KE("Escape"));
  check(tee.isClosed() && !shop.isClosed() && exitCalls === 0, `nested tee preview: Esc closes only the tee preview (tee=${tee.isClosed()}, shop=${shop.isClosed()}, exitCalls=${exitCalls})`);
  unmount(tee); unmount(shop);
}

// World Map ("The World in Goal"): opening / closing the map re-asserts the Escape keyboard lock
// while native full screen is active, and never locks or unlocks outside full screen.
{
  const before = lockCalls.length;
  const unlockBefore = unlockCalls;
  doc.fullscreenElement = doc.documentElement;
  backOutMod.relockEscapeInFullscreen?.();
  const locked = lockCalls.length === before + 1 && JSON.stringify(lockCalls[lockCalls.length - 1]) === JSON.stringify(["Escape"]);
  check(typeof backOutMod.relockEscapeInFullscreen === "function" && locked && unlockCalls === unlockBefore, "World Map: relockEscapeInFullscreen locks Escape while in native full screen (locked=" + locked + ")");
  doc.fullscreenElement = null;
  const mid = lockCalls.length;
  backOutMod.relockEscapeInFullscreen?.();
  check(lockCalls.length === mid && unlockCalls === unlockBefore, "World Map: relockEscapeInFullscreen does nothing outside native full screen");
  const mapSrc = readFileSync(join(root, "src/map.ts"), "utf8");
  const openBody = mapSrc.slice(mapSrc.indexOf("export function openMap"), mapSrc.indexOf("export function closeMap"));
  const closeBody = mapSrc.slice(mapSrc.indexOf("export function closeMap"));
  check(/relockEscapeInFullscreen\(\)/.test(openBody) && /relockEscapeInFullscreen\(\)/.test(closeBody), "World Map: openMap and closeMap re-assert the Escape lock");
  check(!/exitFullscreen/.test(mapSrc), "World Map: map.ts never calls exitFullscreen");
}

// Nested: WCT "?" infobox open on a WGKHOF player portrait (HOF card reader) or a GKHOF Book card
// page. Esc closes only the infobox; the portrait / book stays open and full screen stays on.
for (const native of [true, false]) {
  for (const under of ["HOF card reader", "GKHOF book"]) {
    doc.fullscreenElement = native ? doc.documentElement : null;
    exitCalls = 0;
    gameExits = 0;
    const base = mount(layers.find((l) => l.name === under));
    const pop = mount({ name: "WCT infobox", cls: "wct-pop", hide: "hidden", btn: { "data-wct-close": "" }, own: null, z: 100000 });
    dispatch(new KE("Escape"));
    const stayed1 = native ? exitCalls === 0 && doc.fullscreenElement : gameExits === 0;
    check(pop.isClosed() && !base.isClosed() && stayed1, `nested WCT infobox over ${under} (${native ? "native" : "immersive"}): first Esc closes only the infobox (pop=${pop.isClosed()}, under=${base.isClosed()}, exitCalls=${exitCalls}, gameExits=${gameExits})`);
    dispatch(new KE("Escape"));
    const stayed2 = native ? exitCalls === 0 && doc.fullscreenElement : gameExits === 0;
    check(base.isClosed() && stayed2, `nested WCT infobox over ${under} (${native ? "native" : "immersive"}): second Esc closes the ${under}, still full screen`);
    unmount(pop); unmount(base);
  }
}
{
  const backSrc = readFileSync(join(root, "src/backOut.ts"), "utf8");
  check(/visibleAll\("\.wct-pop"\)/.test(backSrc), "WCT infobox is registered as an Escape layer in backOut.ts");
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
