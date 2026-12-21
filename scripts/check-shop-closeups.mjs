// Geometry / camera-framing check for the Museum Shop close-up view (no browser).
// Bundles giftShop.ts + shopItemFocus.ts with esbuild, builds the shop in Node with a stubbed DOM,
// and checks every shop click target.
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';

const out = mkdtempSync(join(tmpdir(), 'shopclose-'));
await build({ entryPoints: ['src/giftShop.ts', 'src/shopItemFocus.ts'], bundle: true, format: 'esm', platform: 'neutral', outdir: out,
  loader: { '.svg': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl' }, define: { 'import.meta.env': '{"BASE_URL":"./"}' }, logLevel: 'error' });

// ---- minimal DOM stub for canvas textures ----
const grad = { addColorStop() {} };
const ctx = new Proxy({}, { get(t, k) {
  if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => grad;
  if (k === 'measureText') return (s) => ({ width: String(s).length * 10 });
  if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) });
  return () => undefined; }, set() { return true; } });
const mkEl = (tag) => ({ tagName: String(tag).toUpperCase(), style: {}, dataset: {}, children: [], width: 300, height: 150, hidden: false,
  classList: { add() {}, remove() {}, contains() { return false; } }, getContext: () => ctx, appendChild(c) { return c; }, append() {}, setAttribute() {},
  addEventListener() {}, removeEventListener() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [] });
globalThis.document = { createElement: mkEl, createElementNS: (n, t) => mkEl(t), querySelector: () => null, getElementById: () => null, head: mkEl('head'), body: mkEl('body'), addEventListener() {} };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.requestAnimationFrame = () => 0;
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} arc() {} arcTo() {} bezierCurveTo() {} quadraticCurveTo() {} rect() {} ellipse() {} addPath() {} };
globalThis.Image = class { addEventListener() {} };

const THREE = await import('three');
const G = await import(join(out, 'giftShop.js'));
const S = await import(join(out, 'shopItemFocus.js'));

let fails = 0;
const fail = (m) => { fails++; console.log('FAIL ' + m); };

// Real placement is rotated/translated; use an off-axis placement to exercise world<->local conversion.
const ang = 0.37;
const n = { x: Math.sin(ang), z: Math.cos(ang) };
const shop = G.buildEntranceGiftShop({ a: { x: 2, z: -1 }, b: { x: 2 + 6.3 * Math.cos(ang), z: -1 - 6.3 * Math.sin(ang) }, inward: n, ceiling: 3.0,
  frontWall: { point: { x: 2, z: -1 }, normal: { x: Math.cos(ang), z: -Math.sin(ang) } } });
const scene = new THREE.Scene(); scene.add(shop.group); shop.group.updateMatrixWorld(true);
const sp = shop.focusSpace;
const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);
const f = S.createShopItemFocus({ camera: cam, container: mkEl('div'), space: sp, eye: 1.62, getPose: () => ({ pos: new THREE.Vector3(), yaw: 0, pitch: 0 }), applyPose() {}, exitPointerLock() {} });

const M = 0.2;
function inside(lx, y, lz, fr) {
  if (lx < sp.endX + M - 1e-6 || lx > sp.L - M + 1e-6) return 'outside side walls';
  if (lz < M - 1e-6 || lz > sp.inD - M + 1e-6) return 'outside back/facade walls';
  if (y < 0.35 || y > sp.ceiling - 0.25) return 'bad height';
  const [nx, nz] = fr.normal; const [x0, x1, , , z0, z1] = fr.box;
  const front = nx > 0.5 ? x1 : nx < -0.5 ? x0 : nz > 0.5 ? z1 : z0;
  const along = nx > 0.5 ? lx : nx < -0.5 ? -lx : nz > 0.5 ? lz : -lz;
  const fa = nx > 0.5 ? front : nx < -0.5 ? -front : nz > 0.5 ? front : -front;
  if (along < fa + 0.22 - 1e-6) return 'behind item front / in wall';
  for (const s of sp.solids) if (lx > s.x0 - 0.08 && lx < s.x1 + 0.08 && lz > s.z0 - 0.08 && lz < s.z1 + 0.08 && y < s.top + 0.1) return 'inside a shelf/fixture';
  return null;
}

let books = 0, others = 0;
const rows = [];
for (const h of shop.itemHits) {
  const it = h.userData.shopItem;
  if (S.isShopBook(it)) { books++; continue; }
  others++;
  // Click points: centre, and for the pennant strip several points along it.
  const pts = [];
  const c = new THREE.Vector3(); h.getWorldPosition(c); pts.push(c);
  if (it.wide) for (const lx of [0.6, 1.8, 3.1, 4.4, 5.7]) { const w = sp.toWorld(lx, 0.05); pts.push(new THREE.Vector3(w.x, 2.4, w.z)); }
  for (const pt of pts) {
    const fr = f.frameFor(h, pt);
    const bad = inside(fr.pos[0], fr.pos[1], fr.pos[2], fr);
    if (bad) fail(`${it.title}: framed camera ${bad} at ${fr.pos.map((v) => v.toFixed(2))}`);
    // Looks at the target: the camera forward from yaw/pitch must point at the world target.
    const tw = sp.toWorld(fr.target[0], fr.target[2]);
    const pw = sp.toWorld(fr.pos[0], fr.pos[2]);
    const fwd = new THREE.Vector3(-Math.sin(fr.yaw) * Math.cos(fr.pitch), Math.sin(fr.pitch), -Math.cos(fr.yaw) * Math.cos(fr.pitch));
    const to = new THREE.Vector3(tw.x - pw.x, fr.target[1] - fr.pos[1], tw.z - pw.z).normalize();
    if (fwd.dot(to) < 0.9999) fail(`${it.title}: camera not aimed at item centre (${fwd.dot(to).toFixed(4)})`);
    const d = Math.hypot(fr.pos[0] - fr.target[0], fr.pos[1] - fr.target[1], fr.pos[2] - fr.target[2]);
    if (d < 0.45 || d > 3.0) fail(`${it.title}: framing distance ${d.toFixed(2)} uncomfortable`);
    // Camera on the interior side of the item.
    const side = (fr.pos[0] - fr.target[0]) * fr.normal[0] + (fr.pos[2] - fr.target[2]) * fr.normal[1];
    if (side < 0.3) fail(`${it.title}: camera not on the shop side of the item`);
    if (it.wide) {
      const lp = sp.toLocal(pt.x, pt.z);
      if (Math.abs(fr.target[0] - Math.max(0.62, Math.min(sp.L - 0.62, lp.x))) > 0.01) fail(`pennants: not framed on clicked pennant`);
    }
    // Zoom / orbit sweep.
    for (const z of [-1, -0.5, 0, 0.5, 1]) for (let o = -Math.PI / 4; o <= Math.PI / 4 + 1e-9; o += Math.PI / 36) {
      const r = f.inspectAt(h, z, o, pt);
      const b2 = inside(r.pos[0], r.pos[1], r.pos[2], fr);
      if (b2) fail(`${it.title}: zoom ${z} orbit ${(o * 57.3).toFixed(0)} -> ${b2} at ${r.pos.map((v) => v.toFixed(2))}`);
    }
    rows.push(`${it.title.padEnd(44)} n=[${fr.normal}] ${fr.shelf ? 'shelf ' : 'wall  '} target=(${fr.target.map((v) => v.toFixed(2))}) cam=(${fr.pos.map((v) => v.toFixed(2))}) d=${d.toFixed(2)}`);
  }
}
console.log(rows.join('\n'));

// Routing: books keep their popups; nothing else opens a toast / tee card / mascot modal.
const hall = readFileSync('src/hall.ts', 'utf8');
const route = hall.slice(hall.indexOf('if (hit.object.userData.giftShop) {'), hall.indexOf('if (hit.object.userData.giftShop) {') + 1400);
if (!/item\?\.action === "college"\) \{\s*openCollegeBook\(\)/.test(route)) fail('college book no longer opens its popup');
if (!/item\?\.action === "gkhof"\) \{\s*openGkhofBook\(\)/.test(route)) fail('gkhof book no longer opens its popup');
for (const bad of ['showGiftShopToast', 'showHofTeePreview', 'openMascotPin(item.mascot)']) if (route.includes(bad)) fail(`shop click still calls ${bad}`);
if (!route.includes('shopItemFocus.enter')) fail('shop click does not open the close-up');
if (/shopMascotPin[\s\S]{0,400}openMascotPin/.test(hall)) fail('mascot prompt still opens the mascot modal');
if (books !== 6) fail(`expected 6 book click targets, found ${books}`);
console.log(`\nbook targets keeping popups: ${books}; non-book targets checked (close-up): ${others}`);
console.log(fails ? `${fails} FAILURES` : 'ALL CHECKS PASSED');
process.exit(fails ? 1 : 0);
