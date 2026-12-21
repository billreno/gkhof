// Glass-case focus view for the little glass vitrine in the middle of the Rotunda
// ("From the Vault" curiosities case, rotundaCase.ts).
//
// Clicking the case (or pressing Enter on the nearby action prompt) eases the visitor to the
// nearest side of the case, centred on that side, and tilts the view down into the case so the
// curiosities inside are framed cleanly. Walking and looking are paused while focused. A small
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
  '@media (pointer:coarse){.gc-focus-hint .gc-esc{display:none}}',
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
    '<span class="gc-focus-hint"><span class="gc-esc">Esc &middot; </span>Q to return</span>';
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
    hud.classList.remove("is-on");
    hud.hidden = true;
  }

  hud.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("[data-gc-close]")) exit();
  });

  function update(dt: number): void {
    if (!active || !from || !to) return;
    if (phase === "hold") {
      applyPose(to.pos.clone(), to.yaw, to.pitch);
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
