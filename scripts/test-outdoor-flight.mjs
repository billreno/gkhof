// GKH-358: Node unit check for the outdoor flight state machine (src/outdoorFlight.ts).
import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(process.cwd());
const build = createRequire(root + "/package.json")("esbuild").build;
const out = join(mkdtempSync(join(tmpdir(), "gkh358-")), "flight.mjs");
await build({ entryPoints: [join(root, "src/outdoorFlight.ts")], bundle: true, format: "esm", outfile: out, logLevel: "error" });
const F = await import(pathToFileURL(out).href);

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log("FAIL", msg); } };
const run = (s, seconds, groundY, over, canFly = true) => { for (let t = 0; t < seconds; t += 1 / 60) F.stepFlight(s, 1 / 60, groundY, over, canFly); };
const G = 1.62;

// hold F climbs ~5 m/s
let s = F.createFlightState();
F.flightPressF(s); run(s, 2, G, false);
ok(Math.abs(s.alt - 10) < 0.2, "climb ~10m in 2s, got " + s.alt);
// release holds altitude
F.flightReleaseF(s); const held = s.alt; run(s, 3, G, false);
ok(s.alt === held, "hover holds altitude");
// max ceiling
F.flightPressF(s); run(s, 20, G, false);
ok(s.alt === F.FLIGHT_MAX_ALT, "max altitude cap " + s.alt);
F.flightReleaseF(s);
// V tap descends all the way to ground, never below
F.flightPressV(s); run(s, 1, G, false);
ok(s.alt < F.FLIGHT_MAX_ALT && s.alt > 0, "descending");
// F mid-descent cancels and climbs
const mid = s.alt; F.flightPressF(s); run(s, 1, G, false);
ok(s.alt > mid && !s.descending, "F cancels descent");
F.flightReleaseF(s);
F.flightPressV(s); run(s, 30, G, false);
ok(s.alt === 0 && !s.descending, "lands exactly at ground");
// V on ground does nothing
F.flightPressV(s); run(s, 1, G, false);
ok(s.alt === 0, "V on ground no-op");
// indoors cannot climb
s = F.createFlightState(); F.flightPressF(s); run(s, 2, G, true, false);
ok(s.alt === 0, "no flight when not allowed");
// descend over building stops at roof clearance
s = F.createFlightState(); F.flightPressF(s); run(s, 4, G, false); F.flightReleaseF(s);
F.flightPressV(s); run(s, 30, G, true);
ok(Math.abs(G + s.alt - F.FLIGHT_ROOF_CLEAR_Y) < 1e-6 && s.descending, "rests at roof clearance over building, got " + (G + s.alt));
// fly off the building: continues down to ground
run(s, 30, G, false);
ok(s.alt === 0, "continues to ground after leaving building");
// low airborne drift over building lifts to clearance
s = F.createFlightState(); F.flightPressF(s); run(s, 0.4, G, false); F.flightReleaseF(s);
ok(G + s.alt < F.FLIGHT_ROOF_CLEAR_Y, "low hover");
run(s, 3, G, true);
ok(G + s.alt >= F.FLIGHT_ROOF_CLEAR_Y - 1e-6, "lifted to roof clearance");

// ---- GKH-360: horizontal flight against the actual outdoor grounds ----
{
const out2 = join(mkdtempSync(join(tmpdir(), "gkh360-")), "outdoor.mjs");
await build({
  stdin: { contents: 'export * from "./src/gkWarsOutdoor"; export * from "./src/landscape"; export * from "./src/sprintMove";', resolveDir: root, loader: "ts" },
  bundle: true, format: "esm", outfile: out2, logLevel: "error",
  loader: { ".png": "dataurl", ".jpg": "dataurl", ".css": "empty", ".svg": "dataurl" },
  define: { "import.meta.env": "{}" },
});
function ctx(){const t={}; return new Proxy(t,{get(o,k){if(k in o)return o[k]; if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}}); if(k==='createImageData')return(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}); if(k==='getImageData')return(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}); if(k==='measureText')return()=>({width:10}); return ()=>{};},set(o,k,v){o[k]=v;return true;}});}
globalThis.document={createElement(){return {width:1,height:1,style:{},getContext(){return ctx();},addEventListener(){}};}};
globalThis.Image=class {addEventListener(){} removeEventListener(){} set src(v){}};

const center=s=>({x:8.4*Math.sin(s/15.5)+2.6*Math.sin(s/7.4),z:-s});
function frameAt(s){const p=center(s);const dx=8.4/15.5*Math.cos(s/15.5)+2.6/7.4*Math.cos(s/7.4),dz=-1,len=Math.hypot(dx,dz);const tx=dx/len,tz=dz/len,lx=tz,lz=-tx;let h=2.38;if(s<=4.5)h=4.55;else if(s<9.2)h=4.55+(2.38-4.55)*(s-4.5)/4.7;return {...p,tx,tz,lx,lz,right:{x:p.x-lx*h,z:p.z-lz*h}};}
const mid=frameAt((.02+26.9)/2), yaw=Math.atan2(-mid.lx,-mid.lz),c=Math.cos(yaw),sn=Math.sin(yaw),o=mid.right;
const frame={origin:o,yaw,toWorld:(x,z)=>({x:o.x+x*c+z*sn,z:o.z-x*sn+z*c}),toLocal:(x,z)=>({x:(x-o.x)*c-(z-o.z)*sn,z:(x-o.x)*sn+(z-o.z)*c})};


const M = await import(pathToFileURL(out2).href);
const quiet = console.log;
console.log = () => {};
let out;
try { out = M.buildGkWarsOutdoor(frameAt, 3.68, frame); } finally { console.log = quiet; }

const W = (x, z) => frame.toWorld(x, z);
const safe = (x, z) => out.flightBounds(x, z) && !out.overComplex(x, z) && out.walkable(x, z);
const moveBetween = (st, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z;
  return M.resolveWalkStep(a.x, a.z, dx, dz, dx, dz, 0, 0, {
    canWalk: (x, z) => F.canMoveAt(st, x, z, out.walkable, out.flightBounds),
    slide: () => null,
  });
};
const takeoff = (seconds) => {
  const st = F.createFlightState();
  F.flightPressF(st); run(st, seconds, G, false); F.flightReleaseF(st);
  return st;
};

// Find a point over the museum complex.
let museum = null;
for (let x = -40; x <= 40 && !museum; x += 1) for (let z = -40; z <= 5 && !museum; z += 1) {
  const p = W(x, z);
  if (out.overComplex(p.x, p.z) && out.flightBounds(p.x, p.z)) museum = p;
}
ok(museum !== null, "found museum complex footprint");

const targets = [
  ["museum complex", museum],
  ["main pitch", W(-15, 33)],
  ["Field 2", W(39, 13.5)],
  ["main goal", W(-31.375, 33)],
  ["Field 2 goal", W(52, 13.5)],
  ["scoreboard", W(-13.5, 48.75)],
  ["fountain", W(1.5, 12.5)],
  ["memorial tree", W(11.59, 50.07)],
  ["bleachers", W(-24, 50)],
  ["open lawn", W(10, 30)],
];
const start = W(10, 30);
ok(safe(start.x, start.z), "test start is safe lawn");

for (const seconds of [0.1, 0.4, 2, 14]) {
  const st = takeoff(seconds);
  for (const [name, target] of targets) {
    const res = moveBetween(st, start, target);
    ok(Math.hypot(res.x - target.x, res.z - target.z) < 1e-6, `airborne at ${st.alt.toFixed(2)} m reaches ${name}`);
  }
}

// Every direction: fly to the hillside and stop there, never before it.
for (let deg = -180; deg < 180; deg += 15) {
  const a = deg * Math.PI / 180;
  const toe = M.scenicHillToeRadius(a);
  const limit = toe - M.HILL_WALK_BUFFER;
  const inside = W(Math.sin(a) * (limit - 0.2), Math.cos(a) * (limit - 0.2));
  const beyond = W(Math.sin(a) * 130, Math.cos(a) * 130);
  const st = takeoff(3);
  const toEdge = moveBetween(st, W(0, 10), inside);
  ok(Math.hypot(toEdge.x - inside.x, toEdge.z - inside.z) < 1e-6, `reaches hillside at ${deg} deg`);
  const blocked = moveBetween(st, inside, beyond);
  const l = frame.toLocal(blocked.x, blocked.z);
  const r = Math.hypot(l.x, l.z);
  ok(out.flightBounds(blocked.x, blocked.z) && r > limit - 0.3 && r < limit + 0.01, `stopped by hillside at ${deg} deg (r=${r.toFixed(2)}, limit=${limit.toFixed(2)})`);
  const back = moveBetween(st, blocked, W(0, 10));
  ok(back.moved, `can fly back from hillside at ${deg} deg`);
}

// Landing from every target ends on safe ground, at or above ground eye height.
for (const [name, target] of targets) {
  for (const seconds of [0.1, 3, 14]) {
    const st = takeoff(seconds);
    let p = { ...target };
    F.flightPressV(st);
    let minY = Infinity, maxStep = 0, t = 0;
    for (; t < 40 && F.isAirborne(st); t += 1 / 60) {
      const n = F.glideToLanding(st, 1 / 60, p.x, p.z, safe, out.flightBounds);
      maxStep = Math.max(maxStep, Math.hypot(n.x - p.x, n.z - p.z));
      p = n;
      const ground = G + out.floorHeight(p.x, p.z);
      F.stepFlight(st, 1 / 60, ground, out.overComplex(p.x, p.z), true, !safe(p.x, p.z));
      minY = Math.min(minY, ground + st.alt - ground);
    }
    ok(st.alt === 0 && !st.descending, `V lands completely from ${name} (takeoff ${seconds}s)`);
    ok(safe(p.x, p.z), `V lands on safe walkable ground from ${name} (takeoff ${seconds}s)`);
    ok(minY >= 0, `V never sinks below ground from ${name}`);
    ok(maxStep < 2, `landing glide is gradual from ${name}, max step ${maxStep.toFixed(2)}`);
    if (safe(target.x, target.z)) ok(Math.hypot(p.x - target.x, p.z - target.z) < 1e-9, `lands straight down on safe ${name}`);
  }
}

// F cancels an automatic landing glide.
{
  const st = takeoff(3);
  F.flightPressV(st);
  const p = F.glideToLanding(st, 1 / 60, museum.x, museum.z, safe, out.flightBounds);
  F.flightPressF(st);
  const q = F.glideToLanding(st, 1 / 60, p.x, p.z, safe, out.flightBounds);
  ok(!st.descending && q.x === p.x && q.z === p.z, "F cancels automatic landing glide");
}

// Ground walking still collides with buildings, fields, props and hills.
{
  const st = F.createFlightState();
  for (const [name, target] of targets) {
    if (name === "open lawn" || name === "bleachers") continue;
    ok(!F.canMoveAt(st, target.x, target.z, out.walkable, out.flightBounds), `walking blocked at ${name}`);
  }
  const intoPitch = moveBetween(st, W(-15, 21), W(-15, 33));
  const lp = frame.toLocal(intoPitch.x, intoPitch.z);
  ok(lp.z <= 23.57 + 1e-6, "walking cannot enter the main pitch");
  const intoMuseum = moveBetween(st, start, museum);
  ok(!out.overComplex(intoMuseum.x, intoMuseum.z), "walking cannot enter museum through exterior walls");
  const walk = moveBetween(st, start, W(12, 30));
  ok(walk.moved && Math.hypot(walk.x - W(12, 30).x, walk.z - W(12, 30).z) < 1e-6, "walking on open lawn still works");
  const hill = moveBetween(st, W(0, 55), W(0, 130));
  const lh = frame.toLocal(hill.x, hill.z);
  ok(!M.scenicHillBlocksLocal(lh.x, lh.z), "walking still stops at hillside");
}

// The game loop uses the shared flight collision and landing rules.
{
  const { readFileSync } = await import("node:fs");
  const hall = readFileSync(join(root, "src/hall.ts"), "utf8");
  ok(hall.includes("const freeFlight = isAirborne(flight);"), "hall enables free flight at every airborne altitude");
  ok(hall.includes("canMoveAt(flight, x, z, canWalk, gkOutdoor.flightBounds)"), "hall uses hillside-only flight collision");
  ok(hall.includes("glideToLanding(flight, dt,"), "hall uses automatic safe landing");
  ok(hall.includes(": resolveWalkStep(ox, oz, full.x, full.z, fwd.x, fwd.z, str.x, str.z, { canWalk, slide: slideMove });"), "hall preserves ground walking collision");
}
ok(F.FLIGHT_MAX_ALT + G + 1.5 < 89.8, "maximum flight altitude stays below the sky cap");

}
console.log(`outdoor flight: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
