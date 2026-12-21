import * as THREE from "three";

/**
 * Map-cove floor: the covered vestibule between the main hallway and the Research Library
 * glass entrance.
 *
 * Before: the cove floor was only the bare shell slab, one flat untextured ochre (0xd2ae72)
 * patch, noticeably darker and duller than the textured honed-limestone hallway floor at the
 * cove mouth and the Research Library floor beyond the glass, with a raised dark-bronze bar
 * across the doorway.
 *
 * Now: a honed warm travertine inlay (same warm limestone tone as the hallway floor, large-format
 * running-bond slabs aligned with the library glass wall) framed by a subtle dark-walnut border
 * with a fine brass hairline, laid as one flat textured polygon at y = 0.0046 (above the shell
 * slab at 0 / 0.0008 and its 0.004 jamb corner wedges, never coplanar with them). The polygon
 * follows the cove mouth line, the map-side cove wall and the cove back wall exactly, and stops
 * on the glass-wall line (v = 0) where the Research Library floor (y = 0.003) begins, so the
 * library floor's 6 cm lip into the cove is covered and the two floors meet on one straight line.
 */

type LP = { u: number; v: number };

export const COVE_FLOOR_Y = 0.0046;
const BORDER = 0.2;

export function buildCoveFloor(opts: {
  coveRings: { left: { x: number; z: number }; right: { x: number; z: number } }[];
  toLocal: (x: number, z: number) => LP;
  toWorld: (u: number, v: number) => { x: number; z: number };
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  garbage: { maps: Set<THREE.Texture> };
}): THREE.Mesh {
  const { coveRings, toLocal, toWorld, trackGeo, trackMat, garbage } = opts;
  const last = coveRings[coveRings.length - 1];
  // Outline: library-side jamb -> cove mouth line is NOT included; the mouth runs from the
  // library-side jamb to the map-side jamb, then along the map-side cove wall to the back corner,
  // across the back wall to the library-side back corner, and back along the glass wall (v = 0).
  const poly: LP[] = [];
  const j0 = toLocal(coveRings[1].right.x, coveRings[1].right.z);
  poly.push({ u: j0.u, v: 0 });
  for (let i = 1; i < coveRings.length; i++) poly.push(toLocal(coveRings[i].left.x, coveRings[i].left.z));
  const b1 = toLocal(last.right.x, last.right.z);
  poly.push({ u: b1.u, v: 0 });
  // The cove mouth line is the straight chord between the jambs, but the hallway floor follows the
  // curved hall wall, which bows up to ~6 cm to the hall side of that chord: a crescent of bare
  // shell slab showed between the hallway limestone and the chord. Carry the inlay 0.12 m back
  // past the chord (under the hallway floor's edge) to close it.
  const MOUTH_EXT = 0.12;
  const mA = poly[0];
  const mB = poly[1];
  let mdu = mB.u - mA.u;
  let mdv = mB.v - mA.v;
  const ml = Math.hypot(mdu, mdv) || 1;
  mdu /= ml;
  mdv /= ml;
  let onu = -mdv;
  let onv = mdu;
  const cen = poly.reduce((a, p) => ({ u: a.u + p.u / poly.length, v: a.v + p.v / poly.length }), { u: 0, v: 0 });
  if (onu * (cen.u - mA.u) + onv * (cen.v - mA.v) > 0) {
    onu = -onu;
    onv = -onv;
  }
  // Only offset outward; do not run past the jambs (that would poke into the library / jamb corners).
  const extA = { u: mA.u + onu * MOUTH_EXT, v: mA.v + onv * MOUTH_EXT };
  const extB = { u: mB.u + onu * MOUTH_EXT, v: mB.v + onv * MOUTH_EXT };
  // Order: extA, extB, map-side jamb, map-side wall ..., back corner, library-side jamb.
  poly.splice(0, 1, extA, extB);
  poly.push({ u: mA.u, v: 0 });

  const uMin = Math.min(...poly.map((p) => p.u)) - 0.05;
  const uMax = Math.max(...poly.map((p) => p.u)) + 0.05;
  const vMin = Math.min(...poly.map((p) => p.v)) - 0.05;
  const vMax = 0.05;
  const PPM = 200;
  const TW = Math.ceil((uMax - uMin) * PPM);
  const TH = Math.ceil((vMax - vMin) * PPM);

  const canvas = document.createElement("canvas");
  canvas.width = TW;
  canvas.height = TH;
  const g = canvas.getContext("2d")!;
  const PX = (u: number) => (u - uMin) * PPM;
  const PY = (v: number) => (vMax - v) * PPM;
  const trace = (pts: LP[]) => {
    pts.forEach((p, i) => (i ? g.lineTo(PX(p.u), PY(p.v)) : g.moveTo(PX(p.u), PY(p.v))));
    g.closePath();
  };
  let seed = 180;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Honed warm travertine.
  g.fillStyle = "#dcc096";
  g.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 160; i++) {
    const x = rnd() * TW;
    const y = rnd() * TH;
    const r = 40 + rnd() * 150;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, rnd() > 0.5 ? "rgba(242,227,198,0.17)" : "rgba(176,142,98,0.13)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 30000; i++) {
    const x = rnd() * TW;
    const y = rnd() * TH;
    const k = rnd();
    g.fillStyle = k > 0.55 ? "rgba(255,246,226,0.11)" : k > 0.12 ? "rgba(140,108,70,0.10)" : "rgba(120,92,60,0.16)";
    g.fillRect(x, y, k > 0.12 ? 1 + rnd() * 1.6 : 2 + rnd() * 4, 1 + rnd() * 1.4);
  }
  // Slab joints: 1.2 m x 0.6 m running bond, courses parallel to the glass wall.
  const joint = (u0: number, v0: number, u1: number, v1: number) => {
    g.strokeStyle = "rgba(150,116,76,0.20)";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(PX(u0), PY(v0));
    g.lineTo(PX(u1), PY(v1));
    g.stroke();
    g.strokeStyle = "rgba(255,246,226,0.14)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(PX(u0), PY(v0) + 1.8);
    g.lineTo(PX(u1), PY(v1) + 1.8);
    g.stroke();
  };
  let row = 0;
  for (let v = -0.6; v > vMin - 0.5; v -= 0.6, row++) {
    joint(uMin - 1, v, uMax + 1, v);
    for (let u = uMin - 1 + (row % 2) * 0.6; u < uMax + 1; u += 1.2) joint(u, v, u, v + 0.6);
  }

  // Inward offset polygon for the walnut border.
  const area = poly.reduce((s, p, i) => {
    const q = poly[(i + 1) % poly.length];
    return s + (p.u * q.v - q.u * p.v);
  }, 0);
  const orient = area > 0 ? 1 : -1;
  const borderPoly = [mA, mB, ...poly.slice(3)];
  const bArea = borderPoly.reduce((s, p, i) => {
    const q = borderPoly[(i + 1) % borderPoly.length];
    return s + (p.u * q.v - q.u * p.v);
  }, 0);
  const bOrient = bArea > 0 ? 1 : -1;
  const lines = borderPoly.map((a, i) => {
    const b = borderPoly[(i + 1) % borderPoly.length];
    let du = b.u - a.u;
    let dv = b.v - a.v;
    const l = Math.hypot(du, dv) || 1;
    du /= l;
    dv /= l;
    return { p: { u: a.u - dv * bOrient * BORDER, v: a.v + du * bOrient * BORDER }, d: { u: du, v: dv } };
  });
  const inner: LP[] = lines.map((ln, i) => {
    const prev = lines[(i + lines.length - 1) % lines.length];
    const den = prev.d.u * ln.d.v - prev.d.v * ln.d.u;
    if (Math.abs(den) < 1e-6) return ln.p;
    const t = ((ln.p.u - prev.p.u) * ln.d.v - (ln.p.v - prev.p.v) * ln.d.u) / den;
    return { u: prev.p.u + prev.d.u * t, v: prev.p.v + prev.d.v * t };
  });

  // Walnut border = polygon minus inner polygon (even-odd).
  g.save();
  g.beginPath();
  trace(poly);
  trace(inner);
  g.clip("evenodd");
  g.fillStyle = "#46301f";
  g.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * TW;
    const y = rnd() * TH;
    g.strokeStyle = rnd() > 0.5 ? "rgba(96,64,40,0.32)" : "rgba(28,17,9,0.30)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 14 + rnd() * 50, y + (rnd() - 0.5) * 3);
    g.stroke();
  }
  g.restore();
  // Fine brass hairline along the inner edge of the walnut border.
  g.beginPath();
  trace(inner);
  g.strokeStyle = "rgba(184,146,84,0.8)";
  g.lineWidth = 0.014 * PPM;
  g.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);

  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.u, p.v)));
  const geo = trackGeo(new THREE.ShapeGeometry(shape));
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    const w = toWorld(u, v);
    pos.setXYZ(i, w.x, COVE_FLOOR_Y, w.z);
    uv.setXY(i, (u - uMin) / (uMax - uMin), (v - vMin) / (vMax - vMin));
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  // Face up (+Y): fix each triangle's winding (ShapeGeometry earcut output is not uniform here).
  {
    const idx = geo.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i);
        const b = idx.getX(i + 1);
        const c = idx.getX(i + 2);
        const ny =
          (pos.getX(b) - pos.getX(a)) * (pos.getZ(c) - pos.getZ(a)) -
          (pos.getZ(b) - pos.getZ(a)) * (pos.getX(c) - pos.getX(a));
        if (ny < 0) {
          idx.setX(i + 1, c);
          idx.setX(i + 2, b);
        }
      }
      idx.needsUpdate = true;
    }
    geo.computeVertexNormals();
  }
  const mesh = new THREE.Mesh(geo, trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
  mesh.name = "CoveThresholdFloor";
  mesh.raycast = () => {};
  return mesh;
}
