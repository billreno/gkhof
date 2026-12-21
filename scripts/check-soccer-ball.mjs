// Node verification for the shared 32-panel Goalkeeper Wars soccer ball.
// Run: node scripts/check-soccer-ball.mjs
import * as THREE from "three";
import { soccerBallGeometry, soccerBallMaterials, createSoccerBall, soccerBallPanels } from "../src/soccerBall.ts";

let failures = 0;
const check = (ok, msg) => {
  console.log((ok ? "PASS " : "FAIL ") + msg);
  if (!ok) failures++;
};

const panels = soccerBallPanels();
const pents = panels.filter((p) => p.pent);
const hexes = panels.filter((p) => !p.pent);
check(pents.length === 12 && hexes.length === 20, "32 panels: " + pents.length + " pentagons + " + hexes.length + " hexagons");
check(pents.every((p) => p.pts.length === 5) && hexes.every((p) => p.pts.length === 6), "pentagons have 5 corners, hexagons have 6");

// Regularity: all panel edges equal length (truncated icosahedron).
const lens = [];
for (const p of panels) for (let i = 0; i < p.pts.length; i++) lens.push(p.pts[i].distanceTo(p.pts[(i + 1) % p.pts.length]));
check(Math.max(...lens) - Math.min(...lens) < 1e-6, "all panel edges equal (chord " + lens[0].toFixed(5) + ")");

// Each pentagon is surrounded by hexagons only, each hexagon alternates pent/hex neighbours.
const centre = (p) => p.pts.reduce((a, q) => a.add(q), new THREE.Vector3()).normalize();
const pc = panels.map(centre);
let adjacencyOk = true;
for (let i = 0; i < panels.length; i++) {
  const shared = [];
  for (let j = 0; j < panels.length; j++) {
    if (i === j) continue;
    const n = panels[i].pts.filter((a) => panels[j].pts.some((b) => a.distanceTo(b) < 1e-6)).length;
    if (n >= 2) shared.push(panels[j].pent);
  }
  if (shared.length !== panels[i].pts.length) adjacencyOk = false;
  if (panels[i].pent && shared.some(Boolean)) adjacencyOk = false;
  if (!panels[i].pent && shared.filter(Boolean).length !== 3) adjacencyOk = false;
}
check(adjacencyOk, "panel adjacency is true truncated-icosahedron symmetry (pentagons touch only hexagons)");
void pc;

// Engine radii: match pitch local = 0.11 / 1.15, side-volley = 0.11, training pitch local = 0.11 / 1.15.
for (const R of [0.11 / 1.15, 0.11]) {
  const g = soccerBallGeometry(R);
  const pos = g.getAttribute("position");
  const nrm = g.getAttribute("normal");
  let maxR = 0;
  let minR = Infinity;
  let badNormals = 0;
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    const r = v.length();
    maxR = Math.max(maxR, r);
    minR = Math.min(minR, r);
    const n = new THREE.Vector3().fromBufferAttribute(nrm, i);
    const vi = Math.floor(i / 3) * 3;
    const isSeam = g.groups.find((gr) => vi >= gr.start && vi < gr.start + gr.count).materialIndex === 2;
    // Seam-channel walls are radial (their normals are tangent to the sphere), so allow ~0 there.
    if (!Number.isFinite(n.length()) || Math.abs(n.length() - 1) > 1e-3 || n.dot(v.clone().normalize()) < (isSeam ? -1e-4 : 0.5)) badNormals++;
  }
  const tag = "R=" + R.toFixed(5);
  check(Math.abs(maxR - R) < 1e-6, tag + ": outer radius equals engine ball radius (max " + maxR.toFixed(6) + ")");
  check(minR / R > 0.97, tag + ": seam grooves recessed only " + ((1 - minR / R) * 100).toFixed(2) + "% (no visible sink)");
  check(Math.abs(g.boundingSphere.radius - R) < 1e-6, tag + ": bounding sphere radius " + g.boundingSphere.radius.toFixed(6));
  check(badNormals === 0, tag + ": all normals unit length; panel normals outward, seam-wall normals tangent or outward");

  const tris = pos.count / 3;
  const covered = g.groups.reduce((a, gr) => a + gr.count, 0);
  check(covered === pos.count && g.groups.length === 3, tag + ": 3 material groups cover all " + tris + " triangles");

  // Coverage / overlap: rays from the centre must hit exactly one surface.
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.updateMatrixWorld();
  const rc = new THREE.Raycaster();
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let miss = 0;
  let multi = 0;
  const N = 20000;
  const hitMat = [0, 0, 0];
  for (let s = 0; s < N; s++) {
    const z = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const q = Math.sqrt(1 - z * z);
    rc.set(new THREE.Vector3(), new THREE.Vector3(q * Math.cos(a), q * Math.sin(a), z));
    const hits = rc.intersectObject(mesh, false);
    const ds = new Set(hits.map((h) => h.distance.toFixed(6)));
    if (ds.size === 0) miss++;
    else if (ds.size > 1) multi++;
    if (hits[0]) {
      const vi = hits[0].faceIndex * 3;
      hitMat[g.groups.find((gr) => vi >= gr.start && vi < gr.start + gr.count).materialIndex]++;
    }
  }
  check(miss === 0, tag + ": no holes (" + miss + " of " + N + " rays missed)");
  check(multi === 0, tag + ": no overlapping/z-fighting surfaces (" + multi + " of " + N + " rays hit multiple surfaces)");
  check(hitMat[0] > hitMat[1] && hitMat[1] > 0 && hitMat[2] > 0, tag + ": hits by material hex/pent/seam = " + hitMat.join("/"));

  // Front-face winding: from outside, only front faces should be hit.
  const front = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.FrontSide }));
  front.updateMatrixWorld();
  let frontMiss = 0;
  for (let s = 0; s < 4000; s++) {
    const z = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const q = Math.sqrt(1 - z * z);
    const d = new THREE.Vector3(q * Math.cos(a), q * Math.sin(a), z);
    rc.set(d.clone().multiplyScalar(R * 3), d.clone().negate());
    if (rc.intersectObject(front, false).length === 0) frontMiss++;
  }
  check(frontMiss === 0, tag + ": outward winding, visible from outside (" + frontMiss + " misses)");
  console.log(tag + ": triangles " + tris + " " + JSON.stringify(g.userData.soccerBall));
}

check(soccerBallGeometry(0.11) === soccerBallGeometry(0.11), "geometry shared across instances of the same radius");
check(soccerBallMaterials() === soccerBallMaterials(), "materials shared across instances");
const a = createSoccerBall(0.11);
const b = createSoccerBall(0.11);
check(a.geometry === b.geometry && a.material === b.material, "createSoccerBall instances share geometry and materials");
const mats = soccerBallMaterials();
check(mats[0].color.getHexString() === "f4f2ec" && mats[1].color.getHexString() === "181a1e" && mats[2].color.getHexString() === "242424", "materials: off-white hex #f4f2ec, charcoal pent #181a1e, seam #242424");

console.log(failures ? failures + " FAILURE(S)" : "ALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
