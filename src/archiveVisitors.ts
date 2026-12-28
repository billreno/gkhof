// Wooden museum visitors circulating through the American Goalkeeping Archive
// (Billy t1070u: visitors "should also be circulating the archives section too").
//
// They reuse the indoor visitors' turned-wood figures (buildFigure), which share the
// players' carved walnut material, and the same walk / pause / look animation.
// Route: the Archive's closed counter-clockwise walking loop centre-line
// (archiveLoopPoints), walked continuously round and round so nobody ever turns back,
// jumps or leaves the Archive walking area. Visitors pause beside
// monoliths and turn to look at them, and pause where the runner passes the centre
// miniature stadium to look at it. Every position is kept on the walking-loop centre-line.
import * as THREE from "three";
import { BOOKLET_ELBOW_X, BOOKLET_ELBOW_Y, BOOKLET_ELBOW_Z, BOOKLET_SHOULDER_X, Geo, buildFigure, mulberry, type Look, type Rig } from "./visitors";
import { archiveLoopPoints, ARCHIVE_MONOLITHS } from "./americanArchiveData";
import type { ArchiveFrame } from "./americanArchive";

type Pt = { x: number; z: number };
type UV = { u: number; v: number };

export interface ArchiveVisitorDeps {
  scene: THREE.Scene;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
  garbage: { maps: Set<THREE.Texture> };
  contactShadow: () => THREE.CanvasTexture;
  frame: ArchiveFrame;
}

export interface ArchiveVisitorInfo {
  x: number;
  z: number;
  u: number;
  v: number;
  state: "walk" | "pause";
  s: number;
}

const COUNT = 6;
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function placeArchiveVisitors(d: ArchiveVisitorDeps) {
  const ef = d.frame;
  const toWorld = (u: number, v: number): Pt => ({ x: ef.x + ef.lx * u - ef.tx * v, z: ef.z + ef.lz * u - ef.tz * v });
  const toUV = (x: number, z: number): UV => {
    const dx = x - ef.x;
    const dz = z - ef.z;
    // inverse of toWorld: [lx, -tx; lz, -tz]
    const det = -ef.lx * ef.tz + ef.tx * ef.lz;
    const u = (-ef.tz * dx + ef.tx * dz) / det;
    const v = (-ef.lz * dx + ef.lx * dz) / det;
    return { u, v };
  };

  // ---- route: closed walking loop (last node joins back to the first) ----
  const nodes: UV[] = archiveLoopPoints(24).map((p) => ({ u: p.u, v: p.v }));
  // The loop centre-line passes ~0.13 m from the back face of monolith #12 (mono-11) at the
  // back-left corner. Ease the route ~0.5 m away from it over a short stretch so visitors'
  // bodies never brush the display.
  {
    const m = ARCHIVE_MONOLITHS.find((x) => x.id === "mono-11");
    if (m) {
      let bi = 0;
      let bd = Infinity;
      nodes.forEach((p, i) => {
        const dd = Math.hypot(p.u - m.u, p.v - m.v);
        if (dd < bd) { bd = dd; bi = i; }
      });
      let au = nodes[bi].u - m.u;
      let av = nodes[bi].v - m.v;
      const al = Math.hypot(au, av) || 1;
      au /= al;
      av /= al;
      const n = nodes.length;
      const span = 14; // samples each side (~3-4 m)
      const shift = 0; // GKH-383 t1249u: loop now follows Billy's pathway; old mono-11 ease no longer applies
      for (let k = -span; k <= span; k++) {
        const i = (bi + k + n) % n;
        const w = 0.5 * (1 + Math.cos((Math.PI * k) / span));
        nodes[i] = { u: nodes[i].u + au * shift * w, v: nodes[i].v + av * shift * w };
      }
    }
  }
  // GKH-376: Billy V's adjusted monolith layout moved monoliths #2, #4 and #7 close beside the
  // walking loop (centre-line clearance 0.05 m, 0.09 m and 0.25 m). Ease the route away from each
  // of them over a short stretch so visitors' bodies never brush the displays.
  {
    const eases: { u: number; v: number; du: number; dv: number; shift: number }[] = [
      { u: 13.106, v: -14.537, du: 0.7576, dv: 0.6528, shift: 0 }, // monolith #2 (mono-02); disabled, pathway already clears it
      { u: 19.2, v: -26.5, du: 0.9998, dv: -0.0175, shift: 0 }, // monolith #4 (mono-06); disabled, pathway already clears it
      { u: 33.001, v: -39.435, du: -0.9477, dv: -0.3192, shift: 0 }, // monolith #7 (mono-16); disabled, pathway already clears it
    ];
    const n = nodes.length;
    const span = Math.round(n * 0.05); // ~8 of 160 samples, about 3-4 m each side
    for (const e of eases) {
      let bi = 0;
      let bd = Infinity;
      nodes.forEach((p, i) => {
        const dd = Math.hypot(p.u - e.u, p.v - e.v);
        if (dd < bd) { bd = dd; bi = i; }
      });
      const orig = nodes.map((p) => ({ ...p }));
      for (let k = -span; k <= span; k++) {
        const i = (bi + k + n) % n;
        const w = 0.5 * (1 + Math.cos((Math.PI * k) / span));
        nodes[i] = { u: orig[i].u + e.du * e.shift * w, v: orig[i].v + e.dv * e.shift * w };
      }
    }
  }
  const cum = [0];
  for (let i = 1; i <= nodes.length; i++) {
    const a = nodes[i - 1];
    const b = nodes[i % nodes.length];
    cum.push(cum[i - 1] + Math.hypot(b.u - a.u, b.v - a.v));
  }
  const total = cum[cum.length - 1];
  const wrap = (s: number) => ((s % total) + total) % total;

  const sampleUV = (sIn: number): UV => {
    const s = wrap(sIn);
    let i = 0;
    while (i < nodes.length - 1 && cum[i + 1] < s) i++;
    const len = cum[i + 1] - cum[i] || 1e-6;
    const t = (s - cum[i]) / len;
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t };
  };
  const nearestS = (u: number, v: number) => {
    let bi = 0;
    let bd = Infinity;
    nodes.forEach((p, i) => {
      const dd = Math.hypot(p.u - u, p.v - v);
      if (dd < bd) { bd = dd; bi = i; }
    });
    return cum[bi];
  };

  // ---- pause stops: beside monoliths (look at the monolith) ----
  // Keep only monoliths the loop actually passes close to, so nobody stops to look at a
  // display far across the room.
  type Stop = { s: number; look: UV; dwell: number };
  const stops: Stop[] = [];
  for (const m of ARCHIVE_MONOLITHS) {
    const s = nearestS(m.u, m.v);
    const np = sampleUV(s);
    if (Math.hypot(np.u - m.u, np.v - m.v) > 4.5) continue;
    if (stops.some((st) => Math.abs(st.s - s) < 3.0)) continue;
    stops.push({ s, look: { u: m.u, v: m.v }, dwell: 4.5 });
  }
  // ...and where the loop passes the centre miniature stadium (look at the stadium).
  {
    let bs = 0;
    let bd = Infinity;
    for (let s = 0; s <= total; s += 0.25) {
      const p = sampleUV(s);
      const dd = Math.hypot(p.u - 29.5, p.v + 17.7);
      if (dd < bd) { bd = dd; bs = s; }
    }
    for (const s of [bs - 4, bs + 4]) {
      if (s > 1.5 && s < total - 1 && !stops.some((st) => Math.abs(st.s - s) < 2.5)) stops.push({ s, look: { u: 29.5, v: -17.7 }, dwell: 5.5 });
    }
  }
  stops.sort((a, b) => a.s - b.s);

  // ---- figures ----
  const geo = new Geo(d.trackGeo);
  const mats = new Map<number, THREE.Material>();
  const mat = (c: number) => {
    let m = mats.get(c);
    if (!m) {
      m = d.trackMat(new THREE.MeshLambertMaterial({ color: c }));
      mats.set(c, m);
    }
    return m;
  };
  const shadowTex = d.contactShadow();
  d.garbage.maps.add(shadowTex);
  const shadowMat = d.trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const group = new THREE.Group();
  group.name = "archive-visitors";
  group.frustumCulled = false;
  d.scene.add(group);

  const rnd = mulberry(20261226);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
  const OUTFIT = [0xc0674a, 0xd4a03c, 0x8f9c7a, 0x6f7442, 0x3e3028, 0xefe4cf, 0x3f5273, 0x5d6872, 0xc98f8a, 0x7a3040, 0xb5654a, 0x4f6a62] as const;
  const BOTTOM = [0x3f5273, 0x3b342e, 0x6b5a45, 0x4a4f55, 0x7a6a52, 0x2f3a4a, 0x5a4a3a] as const;
  const adultLook = (): Look => ({
    height: 1.62 + rnd() * 0.2,
    child: false,
    skin: 0x8a6d4d,
    hair: pick<Look["hair"]>(["short", "bob", "bun", "crop", "curls", "cap", "beanie"]),
    hairColor: 0x2b211c,
    top: pick<Look["top"]>(["jacket", "sweater", "coat", "cardigan", "hoodie"]),
    topColor: pick(OUTFIT),
    inner: pick([0xefe4cf, 0xf6efe2, 0xd9c7a8, 0x3f5273]),
    bottom: rnd() < 0.22 ? "skirt" : "trousers",
    bottomColor: pick(BOTTOM),
    shoe: pick([0x3a2c22, 0x5a3d2a, 0x2a2420]),
    acc: pick<Look["acc"]>(["none", "tote", "booklet", "glasses", "scarf", "none"]),
    accColor: pick(OUTFIT),
    build: 0.94 + rnd() * 0.14,
  });
  const childLook = (): Look => ({ ...adultLook(), height: 1.1 + rnd() * 0.16, child: true, top: "hoodie", bottom: "trousers", acc: "backpack" });

  type Agent = {
    rig: Rig;
    s: number;
    dir: 1 | -1;
    state: "walk" | "pause";
    timer: number;
    pauseLen: number;
    speed: number;
    phase: number;
    yaw: number;
    walkAmt: number;
    idle: number;
    look: UV | null;
    pauseAt: number | null;
    lane: number;
    u: number;
    v: number;
  };
  const agents: Agent[] = [];
  for (let i = 0; i < COUNT; i++) {
    const child = i === 4;
    const rig = buildFigure(child ? childLook() : adultLook(), geo, mat, shadowMat);
    rig.root.name = "archive-visitor-" + i;
    // Never let frustum culling pop a visitor out of view (stale bounds on grouped figures).
    rig.root.traverse((o) => {
      o.frustumCulled = false;
    });
    group.add(rig.root);
    const a: Agent = {
      rig,
      s: total * ((i + 0.5) / COUNT),
      dir: 1, // everyone circulates the same way round the closed loop
      state: "walk",
      timer: 0,
      pauseLen: 0,
      speed: (child ? 0.62 : 0.68) + rnd() * 0.18,
      phase: rnd() * 6,
      yaw: 0,
      walkAmt: 1,
      idle: rnd() * 6,
      look: null,
      pauseAt: null,
      lane: 0,
      u: 0,
      v: 0,
    };
    agents.push(a);
  }

  const tangentUV = (s: number): UV => {
    const e = 0.35;
    const p0 = sampleUV(s - e);
    const p1 = sampleUV(s + e);
    const du = p1.u - p0.u;
    const dv = p1.v - p0.v;
    const l = Math.hypot(du, dv) || 1;
    return { u: du / l, v: dv / l };
  };

  const place = (a: Agent) => {
    const p = sampleUV(a.s);
    const t = tangentUV(a.s);
    // small lane offset (all walk the same way, so it only staggers neighbours slightly)
    const lu = -t.v * a.lane;
    const lv = t.u * a.lane;
    a.u = p.u + lu;
    a.v = p.v + lv;
    const w = toWorld(a.u, a.v);
    a.rig.root.position.set(w.x, 0, w.z);
  };
  for (const a of agents) {
    place(a);
    const t = tangentUV(a.s);
    const w0 = toWorld(a.u, a.v);
    const w1 = toWorld(a.u + t.u * a.dir, a.v + t.v * a.dir);
    a.yaw = Math.atan2(w1.x - w0.x, w1.z - w0.z);
  }

  const update = (time: number, dt: number) => {
    dt = Math.max(0, Math.min(dt, 0.1)); // clamp frame jumps (tab switches) so nobody teleports
    for (const a of agents) {
      // slow down behind someone close ahead
      let follow = 1;
      if (a.state === "walk") {
        for (const b of agents) {
          if (b === a) continue;
          const ds = wrap((b.s - a.s) * a.dir); // ahead-distance around the closed loop
          if (ds > 0.05 && ds < 1.3 && Math.abs(b.lane - a.lane) < 0.5) follow = Math.min(follow, Math.max(0, (ds - 0.65) / 0.65));
        }
      }
      let moved = 0;
      if (a.state === "pause") {
        a.walkAmt += (0 - a.walkAmt) * Math.min(1, dt * 4);
        a.timer += dt;
        if (a.timer > a.pauseLen) {
          a.state = "walk";
          a.look = null;
        }
      } else {
        a.walkAmt += (1 - a.walkAmt) * Math.min(1, dt * 3);
      }
      const step = a.speed * a.walkAmt * follow * dt;
      if (step > 0 && a.state === "walk") {
        // nearest stop ahead around the closed loop (wrapping past the seam)
        let next: Stop | null = null;
        let bestAhead = Infinity;
        for (const st of stops) {
          if (a.pauseAt !== null && Math.abs(st.s - a.pauseAt) < 1e-6) continue;
          const ahead = wrap(st.s - a.s);
          if (ahead > 1e-6 && ahead < bestAhead) {
            bestAhead = ahead;
            next = st;
          }
        }
        if (next && step >= bestAhead) {
          moved = bestAhead;
          a.s = wrap(next.s);
          a.state = "pause";
          a.timer = 0;
          a.pauseLen = next.dwell * (0.8 + rnd() * 0.4);
          a.look = next.look;
          a.pauseAt = next.s;
        } else {
          a.s = wrap(a.s + step);
          moved = step;
          if (a.pauseAt !== null && Math.min(wrap(a.s - a.pauseAt), wrap(a.pauseAt - a.s)) > 0.6) a.pauseAt = null;
        }
      }
      const laneWant = 0; // stay on the loop centre-line
      a.lane += (laneWant - a.lane) * Math.min(1, dt * 1.2);
      place(a);

      let targetYaw: number;
      const here = toWorld(a.u, a.v);
      if (a.state === "pause" && a.look) {
        const lw = toWorld(a.look.u, a.look.v);
        targetYaw = Math.atan2(lw.x - here.x, lw.z - here.z);
      } else {
        const t = tangentUV(a.s);
        const w1 = toWorld(a.u + t.u * a.dir, a.v + t.v * a.dir);
        targetYaw = Math.atan2(w1.x - here.x, w1.z - here.z);
      }
      const dy = angDiff(targetYaw, a.yaw) * Math.min(1, dt * 3.0);
      const lim = 3.2 * dt;
      a.yaw += Math.max(-lim, Math.min(lim, dy));
      a.phase += (moved / (a.rig.legLen * 1.35)) * Math.PI * 2;

      // Pose: same walk / idle animation as the indoor visitors.
      const r = a.rig;
      r.root.rotation.y = a.yaw;
      r.body.rotation.x = 0;
      r.shoulders[0].rotation.z = 0;
      r.shoulders[1].rotation.z = 0;
      const w = Math.max(0, Math.min(1, a.walkAmt));
      const ph = a.phase;
      const swing = 0.4 * w;
      const s0 = Math.sin(ph);
      const s1 = Math.sin(ph + Math.PI);
      r.hips[0].rotation.x = -s0 * swing;
      r.hips[1].rotation.x = -s1 * swing;
      r.knees[0].rotation.x = (Math.max(0, Math.sin(ph - 2.2)) * 0.95 * w + 0.06 * w) * 0.18;
      r.knees[1].rotation.x = (Math.max(0, Math.sin(ph + Math.PI - 2.2)) * 0.95 * w + 0.06 * w) * 0.18;
      r.shoulders[0].rotation.x = -s1 * 0.32 * w;
      r.shoulders[1].rotation.x = -s0 * 0.32 * w;
      r.elbows[0].rotation.x = 0;
      r.elbows[1].rotation.x = 0;
      if (r.look.acc === "booklet") {
        r.shoulders[0].rotation.x = BOOKLET_SHOULDER_X;
        r.elbows[0].rotation.x = BOOKLET_ELBOW_X;
        r.elbows[0].rotation.y = BOOKLET_ELBOW_Y;
        r.elbows[0].rotation.z = BOOKLET_ELBOW_Z;
      }
      const bob = (1 - Math.cos(ph * 2)) * 0.012 * w * (r.look.height / 1.75);
      const breathe = Math.sin(time * 1.6 + a.idle) * 0.004 * (1 - w);
      r.body.position.y = bob + breathe;
      r.torso.rotation.y = s0 * 0.08 * w;
      r.body.rotation.z = Math.sin(time * 0.8 + a.idle) * 0.025 * (1 - w);
      r.head.rotation.y = Math.sin(time * 0.45 + a.idle) * 0.22 * (1 - w) + s0 * 0.03 * w;
      r.head.rotation.x = (a.state === "pause" ? -0.06 : 0) + Math.sin(time * 0.6 + a.idle) * 0.03 * (1 - w);
    }
  };

  return {
    update,
    count: agents.length,
    stops: () => stops.map((st) => ({ ...st })),
    route: () => nodes.map((p) => ({ ...p })),
    info: (): ArchiveVisitorInfo[] =>
      agents.map((a) => {
        const uv = toUV(a.rig.root.position.x, a.rig.root.position.z);
        return { x: a.rig.root.position.x, z: a.rig.root.position.z, u: uv.u, v: uv.v, state: a.state, s: a.s };
      }),
  };
}
