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
console.log(`outdoor flight: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
