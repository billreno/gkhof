// Glass-case focus view for the little glass vitrine in the middle of the Rotunda
// ("From the Vault" curiosities case, rotundaCase.ts).
//
// Clicking the case (or pressing Enter on the nearby action prompt) eases the visitor to the
// nearest side of the case, centred on that side, and tilts the view down into the case so the
// curiosities inside are framed cleanly. Walking is paused while focused, but W/A/S/D (and the
// arrow keys) are used only to look closer: W/S lean in toward the curiosities / pull back out,
// A/D orbit left / right around the case. The camera always stays outside the vitrine glass and
// above its lid, and leaving the view glides back to where the visitor stood. A small
// museum-styled "x" button in the top-right corner, Escape (via the back-out manager in
// backOut.ts) or Q / Backspace leaves the view: the camera glides back to where the visitor
// stood and the pitch is set back to level (0) so nobody is left looking at the floor.
import * as THREE from "three";

export interface GlassCaseInfo {
  /** Case centre on the floor (world). */
  center: THREE.Vector3;
  /** Rotation of the case about Y: local +z / -z are its long sides. */
  yaw: number;
  halfW: number;
  halfD: number;
}

interface Pose {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
}

export interface GlassCaseFocusDeps {
  camera: THREE.PerspectiveCamera;
  container: HTMLElement;
  caseInfo: GlassCaseInfo;
  /** Standing eye height. */
  eye: number;
  getPose: () => Pose;
  applyPose: (pos: THREE.Vector3, yaw: number, pitch: number) => void;
  exitPointerLock: () => void;
  /** True while the visitor may not stand here (obstacle or outside the walkable floor). */
  blocked: (x: number, z: number) => boolean;
}

export interface GlassCaseFocusController {
  isActive: () => boolean;
  enter: () => void;
  exit: () => void;
  update: (dt: number) => void;
  destroy: () => void;
  /** Debug: the computed viewing pose. */
  viewPose: () => { pos: [number, number, number]; yaw: number; pitch: number } | null;
}

const CSS = [
  '.gc-focus{position:absolute;top:16px;right:16px;z-index:45;display:flex;flex-direction:column;align-items:flex-end;gap:7px;pointer-events:none;opacity:0;transition:opacity .35s ease}',
  '.gc-focus[hidden]{display:none}',
  '.gc-focus.is-on{opacity:1}',
  '.gc-focus-close{pointer-events:auto;width:40px;height:40px;border-radius:50%;border:1px solid rgba(214,178,104,.85);background:rgba(36,26,20,.72);color:#f3e6cf;font:300 26px/1 Montserrat,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:0 0 3px}',
  '.gc-focus-close:hover,.gc-focus-close:focus-visible{background:rgba(58,42,31,.9);outline:none}',
  '.gc-focus-hint{font:500 11.5px/1.3 Montserrat,system-ui,sans-serif;letter-spacing:.08em;color:rgba(243,230,207,.88);background:rgba(36,26,20,.55);border-radius:4px;padding:3px 8px;white-space:nowrap}',
  '@media (pointer:coarse){.gc-focus-hint .gc-esc,.gc-focus-hint .gc-look{display:none}}',
].join("");

function ensureStyle(): void {
  if (document.getElementById("gc-focus-css")) return;
  const st = document.createElement("style");
  st.id = "gc-focus-css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t;

/** Top of the linen deck inside the vitrine, and the glass lid height (rotundaCase.ts). */
const DECK_Y = 0.811;
const LID_Y = 1.387;

export function createGlassCaseFocus(deps: GlassCaseFocusDeps): GlassCaseFocusController {
  const { camera, container, caseInfo, eye, getPose, applyPose, exitPointerLock, blocked } = deps;
  ensureStyle();

  const hud = document.createElement("div");
  hud.className = "gc-focus";
  hud.hidden = true;
  hud.innerHTML =
    '<button type="button" class="gc-focus-close" data-gc-close aria-label="Leave the glass case view" title="Leave (Esc)">&times;</button>' +
    '<span class="gc-focus-hint"><span class="gc-look">W/S zoom &middot; A/D orbit &middot; </span><span class="gc-esc">Esc &middot; </span>Q to return</span>';
  container.appendChild(hud);

  let active = false;
  let phase: "in" | "hold" | "out" | "idle" = "idle";
  let saved: Pose | null = null;
  let from: Pose | null = null;
  let to: Pose | null = null;
  let t = 0;
  const DUR_IN = 1.05;
  const DUR_OUT = 0.9;
  let lastView: Pose | null = null;

  // ---- Look closer with W/A/S/D (inspect only; the visitor never walks while focused) ----
  const lookKeys = new Set<string>();
  const LOOK_KEYS: Record<string, "w" | "a" | "s" | "d"> = {
    w: "w", arrowup: "w", s: "s", arrowdown: "s", a: "a", arrowleft: "a", d: "d", arrowright: "d",
  };
  let zoom = 0; // 0 = framed view, 1 = closest
  let orbit = 0; // radians around the case centre, + = camera moved to its right
  const ZOOM_RATE = 0.85; // per second
  const ORBIT_RATE = 0.75; // rad per second
  const ORBIT_MAX = THREE.MathUtils.degToRad(80);
  const LID_CLEAR = 0.2;
  const CLOSE_R = 0.3; // horizontal distance from the case centre at full zoom
  const typing = (t: EventTarget | null) =>
    t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  const onKeyDown = (event: KeyboardEvent) => {
    if (!active || phase === "out") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const k = LOOK_KEYS[event.key.toLowerCase()];
    if (!k || typing(event.target)) return;
    lookKeys.add(k);
    event.preventDefault();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    const k = LOOK_KEYS[event.key.toLowerCase()];
    if (k) lookKeys.delete(k);
  };
  const clearLookKeys = () => lookKeys.clear();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearLookKeys);

  /** Distance from the case centre to the outside of the table footprint along a local direction. */
  function tableEdge(lx: number, lz: number): number {
    const hx = caseInfo.halfW + 0.03;
    const hz = caseInfo.halfD + 0.03;
    return Math.min(Math.abs(lx) > 1e-6 ? hx / Math.abs(lx) : Infinity, Math.abs(lz) > 1e-6 ? hz / Math.abs(lz) : Infinity);
  }

  /** Inspect pose for the current orbit / zoom, derived from the framed viewing pose. */
  function inspectPose(base: Pose): Pose {
    const c = caseInfo.center;
    const cy = Math.cos(caseInfo.yaw);
    const sy = Math.sin(caseInfo.yaw);
    const bx = base.pos.x - c.x;
    const bz = base.pos.z - c.z;
    const baseR = Math.hypot(bx, bz) || 1;
    // Local direction from the centre to the base viewpoint, then orbit it.
    let lx = (bx * cy - bz * sy) / baseR;
    let lz = (bx * sy + bz * cy) / baseR;
    const ca = Math.cos(orbit);
    const sa = Math.sin(orbit);
    const rx = lx * ca + lz * sa;
    const rz = -lx * sa + lz * ca;
    lx = rx;
    lz = rz;
    const edge = tableEdge(lx, lz);
    const outer = Math.max(baseR, edge + 0.3);
    // Closest: leaning in over the glass lid toward the curiosities (kept above the lid below).
    const inner = Math.min(outer - 0.3, CLOSE_R);
    const z = zoom * zoom * (3 - 2 * zoom);
    const r = outer + (inner - outer) * z;
    // Stay above the glass lid with clearance.
    const y = Math.max(base.pos.y - 0.12 * z, LID_Y + LID_CLEAR);
    const pos = new THREE.Vector3(c.x + (lx * cy + lz * sy) * r, y, c.z + (-lx * sy + lz * cy) * r);
    const lookY = DECK_Y + 0.04;
    const yaw = Math.atan2(-(c.x - pos.x), -(c.z - pos.z));
    const pitch = Math.atan2(lookY - y, r);
    return { pos, yaw, pitch };
  }

  function stepLook(dt: number): void {
    const zi = (lookKeys.has("w") ? 1 : 0) - (lookKeys.has("s") ? 1 : 0);
    const oi = (lookKeys.has("d") ? 1 : 0) - (lookKeys.has("a") ? 1 : 0);
    zoom = Math.max(0, Math.min(1, zoom + zi * ZOOM_RATE * dt));
    orbit = Math.max(-ORBIT_MAX, Math.min(ORBIT_MAX, orbit + oi * ORBIT_RATE * dt));
  }

  /** Viewing pose: centred on the side of the case the visitor is on, looking down into it. */
  function computeView(visitor: THREE.Vector3): Pose {
    const c = caseInfo.center;
    const cy = Math.cos(caseInfo.yaw);
    const sy = Math.sin(caseInfo.yaw);
    // World -> case local (inverse of rotation.y).
    const dx = visitor.x - c.x;
    const dz = visitor.z - c.z;
    const lx = dx * cy - dz * sy;
    const lz = dx * sy + dz * cy;

    const aspect = camera.aspect || 1.6;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const tanH = tanV * aspect;
    // Half-extents of the case as seen from each side (across the view, and front-to-back).
    const sides = [
      { nx: 0, nz: 1, halfAcross: caseInfo.halfW, halfDepth: caseInfo.halfD },
      { nx: 0, nz: -1, halfAcross: caseInfo.halfW, halfDepth: caseInfo.halfD },
      { nx: 1, nz: 0, halfAcross: caseInfo.halfD, halfDepth: caseInfo.halfW },
      { nx: -1, nz: 0, halfAcross: caseInfo.halfD, halfDepth: caseInfo.halfW },
    ];
    // Side the visitor stands on: the one whose outward normal best matches their direction.
    let best = sides[0];
    let bestScore = -Infinity;
    const len = Math.hypot(lx, lz) || 1;
    for (const s of sides) {
      const score = (lx * s.nx + lz * s.nz) / len;
      if (score > bestScore + 1e-6) {
        bestScore = score;
        best = s;
      }
    }

    const toWorld = (px: number, pz: number) => ({ x: c.x + px * cy + pz * sy, z: c.z - px * sy + pz * cy });
    const standOff = 0.42; // clear of the table edge plus the visitor radius
    let dist = best.halfDepth + standOff;
    let chosen: { x: number; z: number } | null = null;
    for (let i = 0; i < 14; i++) {
      const p = toWorld(best.nx * dist, best.nz * dist);
      if (!blocked(p.x, p.z)) {
        chosen = p;
        break;
      }
      dist += 0.06;
    }
    if (!chosen) chosen = toWorld(best.nx * dist, best.nz * dist);

    // Frame the whole case: fit its width across the view and its front-to-back depth vertically.
    const needAcross = (best.halfAcross + 0.12) / Math.max(0.2, tanH * 0.9);
    const needDepth = (best.halfDepth + 0.1) / Math.max(0.2, tanV * 0.78);
    const horizToCentre = Math.max(dist, needAcross);
    if (horizToCentre > dist) {
      // Too narrow a view: step back along the same side if the floor allows.
      const p = toWorld(best.nx * horizToCentre, best.nz * horizToCentre);
      if (!blocked(p.x, p.z)) {
        chosen = p;
        dist = horizToCentre;
      }
    }
    const horiz = Math.hypot(chosen.x - c.x, chosen.z - c.z);

    // Eye height: standing, raised only if needed to see over the near glass rail into the far row.
    let y = eye;
    const lookY = DECK_Y + 0.04;
    for (let i = 0; i < 12; i++) {
      // Angle from the eye down to the far edge of the deck, and down to the near top rail.
      const farEdge = Math.atan2(y - lookY, horiz + best.halfDepth);
      const nearRail = Math.atan2(y - LID_Y, Math.max(0.05, horiz - best.halfDepth));
      const centre = Math.atan2(y - lookY, horiz);
      // Far edge must sit inside the lower part of the frame when looking at the deck centre.
      if (farEdge - centre < tanV * 0.82 && nearRail < centre + tanV * 0.9) break;
      if (needDepth <= horiz) break;
      y += 0.06;
      if (y > eye + 0.7) break;
    }

    const pos = new THREE.Vector3(chosen.x, y, chosen.z);
    const yaw = Math.atan2(-(c.x - pos.x), -(c.z - pos.z));
    const pitch = Math.atan2(lookY - y, horiz);
    return { pos, yaw, pitch };
  }

  function showHud(on: boolean): void {
    if (on) {
      hud.hidden = false;
      requestAnimationFrame(() => hud.classList.add("is-on"));
    } else {
      hud.classList.remove("is-on");
      window.setTimeout(() => {
        if (!active) hud.hidden = true;
      }, 360);
    }
  }

  function enter(): void {
    if (active) return;
    active = true;
    exitPointerLock();
    const pose = getPose();
    saved = { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch };
    const view = computeView(pose.pos);
    lastView = view;
    from = { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch };
    to = view;
    t = 0;
    phase = "in";
    zoom = 0;
    orbit = 0;
    lookKeys.clear();
    showHud(true);
  }

  function exit(): void {
    if (!active || phase === "out") return;
    const cur = getPose();
    from = { pos: cur.pos.clone(), yaw: cur.yaw, pitch: cur.pitch };
    const back = saved ?? cur;
    // Return to where the visitor stood, facing the same way, with the view level.
    to = { pos: new THREE.Vector3(back.pos.x, eye, back.pos.z), yaw: back.yaw, pitch: 0 };
    t = 0;
    phase = "out";
    showHud(false);
  }

  function finishExit(): void {
    if (to) applyPose(to.pos.clone(), to.yaw, 0);
    active = false;
    phase = "idle";
    saved = null;
    from = null;
    to = null;
    zoom = 0;
    orbit = 0;
    lookKeys.clear();
    hud.classList.remove("is-on");
    hud.hidden = true;
  }

  hud.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("[data-gc-close]")) exit();
  });

  function update(dt: number): void {
    if (!active || !from || !to) return;
    if (phase === "hold") {
      stepLook(dt);
      const p = inspectPose(to);
      applyPose(p.pos, p.yaw, p.pitch);
      return;
    }
    const dur = phase === "in" ? DUR_IN : DUR_OUT;
    t = Math.min(1, t + dt / dur);
    const k = easeInOut(t);
    const pos = from.pos.clone().lerp(to.pos, k);
    applyPose(pos, lerpAngle(from.yaw, to.yaw, k), from.pitch + (to.pitch - from.pitch) * k);
    if (t >= 1) {
      if (phase === "in") {
        phase = "hold";
        applyPose(to.pos.clone(), to.yaw, to.pitch);
      } else finishExit();
    }
  }

  function destroy(): void {
    hud.remove();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", clearLookKeys);
  }

  return {
    isActive: () => active,
    enter,
    exit,
    update,
    destroy,
    viewPose: () => (lastView ? { pos: [lastView.pos.x, lastView.pos.y, lastView.pos.z], yaw: lastView.yaw, pitch: lastView.pitch } : null),
  };
}
