// Outdoor guest clothing (GKH-299, approved Option 2: woven texture, muted museum palette).
// Restyles OUTDOOR guest figures built by the shared buildFigure(), without touching
// indoor / Library / GK Wars crowd figures. The standing guests keep their wood tone.
import * as THREE from "three";
import type { Geo, Look, Rig } from "./visitors";

// ---------------------------------------------------------------- helpers
function lathe(geo: Geo, key: string, pts: [number, number][], seg = 28): THREE.BufferGeometry {
  return geo.get("gcm:" + key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg));
}

/** Smooth tapered sleeve / leg with rounded ends (profile bottom -> top). */
function tube(geo: Geo, r0: number, r1: number, len: number, up: number, seg = 20): THREE.BufferGeometry {
  const key = "tube:" + [r0, r1, len, up, seg].map((v) => v.toFixed(4)).join(":");
  return geo.get("gcm:" + key, () => {
    const pts: THREE.Vector2[] = [];
    const N = 8;
    for (let i = N; i >= 0; i--) {
      const a = (i / N) * Math.PI * 0.5;
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r1), -len - Math.sin(a) * r1));
    }
    const M = 8;
    for (let i = 1; i <= M; i++) {
      const t = i / M;
      // gentle ease so the taper is not a dead-straight cone
      const e = t * t * (3 - 2 * t);
      pts.push(new THREE.Vector2(r1 + (r0 - r1) * e, -len + (len + up) * t));
    }
    for (let i = 1; i <= N; i++) {
      const a = (i / N) * Math.PI * 0.5;
      pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r0), up + Math.sin(a) * r0));
    }
    return new THREE.LatheGeometry(pts, seg);
  });
}

let weave: THREE.CanvasTexture | null = null;
function weaveTexture(): THREE.CanvasTexture {
  if (weave) return weave;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i += 4) {
    g.fillStyle = "rgba(0,0,0,0.07)";
    g.fillRect(i, 0, 1, 64);
    g.fillRect(0, i, 64, 1);
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(i + 2, 0, 1, 64);
  }
  weave = new THREE.CanvasTexture(c);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(6, 6);
  weave.colorSpace = THREE.SRGBColorSpace;
  return weave;
}

const clothCache = new Map<string, THREE.Material>();
function cloth(color: number, kind: "plain" | "weave" = "weave"): THREE.Material {
  const k = kind + ":" + color.toString(16);
  let m = clothCache.get(k);
  if (!m) {
    if (kind === "weave") m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, map: weaveTexture() });
    else m = new THREE.MeshLambertMaterial({ color });
    clothCache.set(k, m);
  }
  return m;
}

function hashLook(l: Look): number {
  return Math.abs(Math.round(l.height * 1000) * 31 + l.topColor * 7 + l.bottomColor * 3 + l.shoe) >>> 0;
}

// Palettes (sRGB hex)
const P2_TOP = [0x3f4d63, 0x52604a, 0xa35c44, 0xe9dfcb, 0x6a7886, 0xad8a66, 0x6e4048, 0x8c8f7c];
const P2_BOT = [0xb39d7c, 0x4a5566, 0x5d5347, 0x3d4148, 0x8a7a62, 0x6b6a55];

function pickPal(p: number[], h: number, salt: number) {
  return p[(h >>> salt) % p.length];
}

// ---------------------------------------------------------------- restyle
export function restyleOutdoorGuest(rig: Rig, geo: Geo): void {
  const look = rig.look;
  const H = look.height;
  const child = look.child;
  const h = hashLook(look);
  const hipY = H * (child ? 0.47 : 0.505);
  const ankleY = H * 0.045;
  const legLen = hipY - ankleY;
  const thigh = legLen * 0.52;
  const shin = legLen - thigh;
  const shoulderY = H * (child ? 0.76 : 0.795);
  const torsoTop = shoulderY + H * 0.01;
  const th = torsoTop - hipY;
  const hipW = H * 0.082;

  const torso = rig.torso;
  const body = rig.body;
  const skinM = (() => {
    let s: THREE.Material | null = null;
    torso.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!s && m.isMesh && m.geometry.type === "CylinderGeometry") s = m.material as THREE.Material; // neck
    });
    return s!;
  })();

  // ---- identify & hide original clothing
  const origTop = new THREE.Color(look.topColor).getHex();
  let oldTorso: THREE.Mesh | null = null;
  let oldSkirt: THREE.Mesh | null = null;
  const hidden: THREE.Object3D[] = [];
  for (const c of [...torso.children]) {
    const m = c as THREE.Mesh;
    if (!m.isMesh) continue;
    const t = m.geometry.type;
    if (t === "LatheGeometry") {
      m.geometry.computeBoundingBox();
      const minY = m.geometry.boundingBox!.min.y;
      if (minY < -H * 0.15) oldSkirt = m;
      else oldTorso = m;
      continue;
    }
    if (t === "SphereGeometry") {
      // pelvis (bottom colour, low), collar/inner strip/lapels, hood, scarf tail, backpack, tote bag
      hidden.push(m);
    }
    if (t === "TorusGeometry") hidden.push(m); // scarf ring
    if (t === "BoxGeometry") hidden.push(m); // tote straps
  }
  void origTop;
  const skirt = look.bottom === "skirt";
  const oldLegs: THREE.Mesh[] = [];
  for (const hp of rig.hips) {
    for (const c of hp.children) {
      const m = c as THREE.Mesh;
      if (!m.isMesh) continue;
      if (m.geometry.type === "LatheGeometry" || m.geometry.type === "CylinderGeometry" || m.geometry.type === "SphereGeometry") {
        oldLegs.push(m);
      }
    }
  }
  const oldSleeves: THREE.Mesh[] = [];
  rig.shoulders.forEach((sh) => {
    sh.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === "LatheGeometry") oldSleeves.push(m);
    });
  });
  for (const m of hidden) m.visible = false;
  for (const m of oldLegs) m.visible = false;
  for (const m of oldSleeves) m.visible = false;
  if (oldTorso) (oldTorso as THREE.Mesh).visible = false;
  if (oldSkirt) (oldSkirt as THREE.Mesh).visible = false;

  // ---- palette / materials
  const topC = pickPal(P2_TOP, h, 2);
  const botC = pickPal(P2_BOT, h, 5);
  const topM = cloth(topC);
  const botM = cloth(botC);
  const trimM = cloth((() => {
    const c = new THREE.Color(topC);
    c.multiplyScalar(0.8);
    return c.getHex();
  })());
  const innerM = cloth(0xf1e9da);

  // bottoms variety: trousers / shorts / skirt
  let bottomKind: "trousers" | "shorts" | "skirt" = skirt ? "skirt" : "trousers";
  if (!skirt && !child && (h >>> 9) % 3 === 0) bottomKind = "shorts";
  if (!skirt && child && (h >>> 9) % 2 === 0) bottomKind = "shorts";

  // ---- torso profiles
  const zFlat = 0.72;
  let waist: number, chest: number, hem: number;
  {
    waist = H * 0.084;
    chest = H * 0.1;
    // Trousers / shorts: carry the hem down over the seat and hips (like the original
    // long tops) so the back does not show a narrow hanging panel with trouser gaps
    // on either side. Skirts keep the waist-length hem.
    hem = bottomKind === "skirt" ? -H * 0.008 : -H * 0.1;
  }
  const prof: [number, number][] = [
    [0, hem],
    [waist * 1.0, hem],
    [waist * 1.015, hem + H * 0.012],
    [waist * 0.985, th * 0.22],
    [waist, th * 0.34],
    [(waist + chest) * 0.5, th * 0.5],
    [chest * 0.995, th * 0.66],
    [chest, th * 0.78],
    [chest * 0.985, th * 0.86],
    [chest * 0.93, th * 0.925],
    [chest * 0.8, th * 0.965],
    [chest * 0.58, th * 0.995],
    [H * 0.036, th * 1.012],
    [H * 0.03, th * 1.02],
    [0, th * 1.022],
  ];
  if (bottomKind !== "skirt") {
    // Widen the lower body so it covers the hips and the outer trouser legs from behind.
    for (const q of prof) if (q[1] < th * 0.5) q[0] = Math.max(q[0], H * 0.112);
  }
  const torsoMesh = new THREE.Mesh(lathe(geo, `t:${H.toFixed(2)}:${look.top}:${child ? 1 : 0}:${bottomKind}`, prof, 32), topM);
  torsoMesh.scale.z = zFlat;
  torso.add(torsoMesh);

  // neckline details
  const neckR = H * 0.031;
  {
  const polo = look.top === "cardigan" || look.top === "sweater";
  const jacket = look.top === "jacket" || look.top === "coat";
  if (jacket) {
    // tee underneath, visible in a narrow opening
    const tee = new THREE.Mesh(geo.get("gcm:tee", () => new THREE.SphereGeometry(1, 16, 12)), innerM);
    tee.scale.set(H * 0.03, th * 0.3, H * 0.01);
    tee.position.set(0, th * 0.72, chest * zFlat * 0.93);
    torso.add(tee);
    // collar of the tee
    const tc = new THREE.Mesh(geo.get("gcm:neckring", () => new THREE.TorusGeometry(1, 0.16, 8, 28)), innerM);
    tc.scale.set(neckR * 1.1, neckR * 1.1, neckR * 0.7);
    tc.rotation.x = Math.PI / 2;
    tc.position.y = th * 1.0;
    torso.add(tc);
    // open jacket front edges
    for (const sx of [-1, 1]) {
      const edge = new THREE.Mesh(geo.get("gcm:edge", () => new THREE.BoxGeometry(1, 1, 1)), trimM);
      edge.scale.set(H * 0.012, th * 0.62, H * 0.008);
      edge.position.set(sx * H * 0.034, th * 0.66, chest * zFlat * 0.95);
      edge.rotation.z = sx * 0.04;
      torso.add(edge);
    }
    // hem band on bomber / coach jacket
    const band = new THREE.Mesh(
      lathe(geo, `band2:${H.toFixed(2)}:${hem.toFixed(3)}`, [
        [0, hem - H * 0.002],
        [waist * 1.03, hem - H * 0.002],
        [waist * 1.035, hem + H * 0.022],
        [0, hem + H * 0.022],
      ], 32),
      trimM,
    );
    band.scale.z = zFlat;
    torso.add(band);
  } else if (polo) {
    // polo collar: two small flat leaves + placket
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(geo.get("gcm:leaf", () => new THREE.SphereGeometry(1, 12, 8)), trimM);
      leaf.scale.set(H * 0.024, H * 0.008, H * 0.02);
      leaf.position.set(sx * H * 0.024, th * 0.975, chest * zFlat * 0.55);
      leaf.rotation.z = sx * 0.35;
      leaf.rotation.x = -0.35;
      torso.add(leaf);
    }
    const placket = new THREE.Mesh(geo.get("gcm:edge", () => new THREE.BoxGeometry(1, 1, 1)), trimM);
    placket.scale.set(H * 0.014, th * 0.16, H * 0.006);
    placket.position.set(0, th * 0.88, chest * zFlat * 0.9);
    torso.add(placket);
  } else {
    // crewneck rib
    const ring = new THREE.Mesh(geo.get("gcm:neckring", () => new THREE.TorusGeometry(1, 0.2, 8, 28)), trimM);
    ring.scale.set(neckR * 1.08, neckR * 1.08, neckR * 0.75);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = th * 0.995;
    torso.add(ring);
  }
  }

  // Neck: the original hood / collar hid the lower neck; without them the neck reads long.
  // Raise a soft garment collar up around the neck.
  {
    const ncol = new THREE.Mesh(geo.get("gcm:ncol", () => new THREE.CylinderGeometry(1, 1.12, 1, 28)), look.top === "jacket" || look.top === "coat" ? innerM : topM);
    const nh = H * 0.03;
    ncol.scale.set(H * 0.033, nh, H * 0.031);
    ncol.position.y = th * 1.0 + nh * 0.35;
    torso.add(ncol);
  }

  // waist belt line
  {
    const belt = new THREE.Mesh(geo.get("gcm:waist", () => new THREE.CylinderGeometry(1, 1, 1, 32)), cloth(0x4a382a));
    // skirt: keep the belt tucked under the sweater hem / skirt top instead of sticking out at the sides
    const r = bottomKind === "skirt" ? Math.min(waist, hipW) * 0.93 : waist * 1.012;
    belt.scale.set(r, H * 0.014, r * zFlat);
    belt.position.y = H * 0.004;
    torso.add(belt);
  }

  // ---- skirt / bottoms at the waist
  if (bottomKind === "skirt") {
    // softer pleated midi skirt
    const sk = new THREE.Mesh(
      lathe(geo, `sk2:${H.toFixed(2)}`, [
        [0, -H * 0.27],
        [H * 0.118, -H * 0.27],
        [H * 0.12, -H * 0.262],
        [H * 0.112, -H * 0.19],
        [H * 0.1, -H * 0.11],
        [H * 0.09, -H * 0.04],
        [hipW * 0.9, H * 0.0],
        [hipW * 0.88, H * 0.014],
        [0, H * 0.014],
      ], 64), // smooth rim: 24 facets poked through the sweater hem as scalloped dots
      botM,
    );
    sk.scale.z = 0.8;
    torso.add(sk);
  }

  // ---- legs
  const legR = H * 0.046;
  rig.hips.forEach((hp) => {
    if (bottomKind === "skirt") {
      // bare walnut leg, slim
      const leg = new THREE.Mesh(tube(geo, legR * 0.8, legR * 0.56, legLen - H * 0.012, H * 0.05), skinM);
      hp.add(leg);
      {
        // thin ankle sock
        const sockC = 0xece5d8;
        const sock = new THREE.Mesh(geo.get("gcm:sock", () => new THREE.CylinderGeometry(1, 0.96, 1, 24)), cloth(sockC, "plain"));
        const sr = legR * 0.56 * 1.12;
        const sockH = H * 0.035;
        sock.scale.set(sr, sockH, sr);
        sock.position.y = -legLen + H * 0.02 + sockH / 2;
        hp.add(sock);
      }
    } else if (bottomKind === "shorts") {
      // walnut leg + short short
      const leg = new THREE.Mesh(tube(geo, legR * 0.86, legR * 0.6, legLen - H * 0.012, H * 0.05), skinM);
      hp.add(leg);
      const shortLen = thigh * 0.78;
      const sh = new THREE.Mesh(tube(geo, legR * 1.2, legR * 1.12, shortLen, H * 0.05), botM);
      hp.add(sh);
      {
        const sock = new THREE.Mesh(geo.get("gcm:sock", () => new THREE.CylinderGeometry(1, 0.96, 1, 24)), cloth(0xe9e1d2, "plain"));
        const sr = legR * 0.6 * 1.12;
        const sockH = H * 0.04;
        sock.scale.set(sr, sockH, sr);
        sock.position.y = -legLen + H * 0.02 + sockH / 2;
        hp.add(sock);
      }
    } else {
      // tapered trousers / chinos, slight break at the shoe
      const r0 = legR * 1.08;
      const r1 = legR * 0.7;
      const leg = new THREE.Mesh(tube(geo, r0, r1, legLen - H * 0.02, H * 0.05), botM);
      hp.add(leg);
    }
    addShoe(hp, H, legR, bottomKind, geo, skinM, h, legLen);
  });

  // ---- arms
  const upperArm = H * 0.16;
  const foreArm = H * 0.145;
  const armR = H * 0.03;
  const armLen = upperArm + foreArm * 0.8;
  rig.shoulders.forEach((sh, i) => {
    const sx = i === 0 ? -1 : 1;
    const holdsBooklet = look.acc === "booklet" && sx === -1;
    const el = rig.elbows[i];
    // bring arms slightly closer to the body; skirt is narrower now
    sh.rotation.z = sx * 0.1;
    const sR = armR * 1.02;
    // rounded shoulder cap blending sleeve into torso
    const capM = new THREE.Mesh(geo.get("gcm:scap", () => new THREE.SphereGeometry(1, 20, 14)), topM);
    capM.scale.set(sR * 1.0, sR * 0.95, sR * 0.92);
    capM.position.y = armR * 0.3;
    sh.add(capM);
    if (!holdsBooklet) {
      const sleeveLen = (look.top === "sweater" || look.top === "cardigan") ? armLen + H * 0.02 : armLen + H * 0.012;
      const sl = new THREE.Mesh(tube(geo, sR * 1.02, sR * 0.74, sleeveLen, armR * 0.6), topM);
      sh.add(sl);
      {
        const cuff = new THREE.Mesh(geo.get("gcm:cuff", () => new THREE.CylinderGeometry(1, 0.98, 1, 20)), trimM);
        const cr = sR * 0.78;
        cuff.scale.set(cr, H * 0.016, cr);
        cuff.position.y = -sleeveLen + H * 0.004;
        sh.add(cuff);
      }
    } else {
      const foreLen = armLen - upperArm;
      const up = new THREE.Mesh(tube(geo, sR * 1.02, sR * 0.86, upperArm, armR * 0.6), topM);
      sh.add(up);
      const fo = new THREE.Mesh(tube(geo, sR * 0.9, sR * 0.74, foreLen + H * 0.012, armR * 0.95), topM);
      el.add(fo);
      // elbow ball in sleeve colour so the bend reads as a soft cloth fold, not a gap
      const eb = new THREE.Mesh(geo.get("gcm:scap", () => new THREE.SphereGeometry(1, 20, 14)), topM);
      eb.scale.set(sR * 0.9, sR * 0.9, sR * 0.9);
      el.add(eb);
      {
        const cuff = new THREE.Mesh(geo.get("gcm:cuff", () => new THREE.CylinderGeometry(1, 0.98, 1, 20)), trimM);
        const cr = sR * 0.78;
        cuff.scale.set(cr, H * 0.016, cr);
        cuff.position.y = -(foreLen + H * 0.012) + H * 0.004;
        el.add(cuff);
      }
    }
  });

  // keep accessories that were hidden? backpack / tote / glasses: restore bags for variety
  for (const m of hidden) {
    const mesh = m as THREE.Mesh;
    const col = ((mesh.material as THREE.MeshLambertMaterial).color || new THREE.Color()).getHex();
    if (look.acc === "backpack" && col === look.accColor) mesh.visible = true;
    if (look.acc === "tote" && col === look.accColor) mesh.visible = true;
    if (look.acc === "scarf" && col === look.accColor) mesh.visible = true;
  }
}

function addShoe(
  hp: THREE.Group,
  H: number,
  legR: number,
  bottomKind: string,
  geo: Geo,
  skinM: THREE.Material,
  h: number,
  legLen: number,
) {
  // Original shoe: sphere scale y H*0.026 at local y = -legLen + H*0.004 -> bottom at -legLen - H*0.022.
  const bottom = -legLen - H * 0.022;
  const lr = bottomKind === "skirt" ? legR * 0.82 : legR;
  const uppers = [0xece6da, 0x3b3a3a, 0x8a4f3a, 0x4d5a6b];
  const upper = cloth(uppers[(h >>> 11) % uppers.length], "plain");
  const sole = cloth(0x2e2a27, "plain");
  const L = H * 0.066;
  const W = lr * 0.98;
  const soleH = H * 0.0085;
  const mk = (key: string, prof: [number, number][]) =>
    geo.get("gcm:" + key, () => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), 28));
  const soleMesh = new THREE.Mesh(mk("sole2", [[0, 0], [0.93, 0], [1.0, 0.25], [1.0, 0.75], [0.93, 1], [0, 1]]), sole);
  soleMesh.scale.set(W, soleH, L);
  soleMesh.position.set(0, bottom, H * 0.022);
  hp.add(soleMesh);
  const upH = H * 0.024;
  const upMesh = new THREE.Mesh(mk("upper2", [[0, 0], [0.97, 0], [1.0, 0.3], [0.95, 0.62], [0.8, 0.86], [0.5, 0.98], [0, 1]]), upper);
  upMesh.scale.set(W * 0.93, upH, L * 0.95);
  upMesh.position.set(0, bottom + soleH * 0.8, H * 0.022);
  hp.add(upMesh);
}
