// Interactive Research Library Bookcase Browser:
// - Triggered when the visitor presses Enter (or clicks) at the bookcase.
// - Smoothly frames the bookcase, extends a 3D right hand pointing at the focused spine,
//   slides the selected volume forward, and lets the visitor browse with WASD (or Arrows),
//   press Enter to open the exact volume, press Tab to jump straight into Search, or Esc to exit.
import * as THREE from "three";
import type { BookcaseInfo, BookSlot } from "./researchLibrary";
import type { BookVolume } from "./bookcaseCatalog";
import { openCollegeBook, isCollegeBookOpen, loadCollegeBookData } from "./collegeBook";
import { TOURNAMENTS, openChampions, isChampionsOpen } from "./champions";
import { openIntlSoccer, isIntlSoccerOpen } from "./intlSoccer";

export interface BookcaseBrowserDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  container: HTMLElement;
  bookcase: BookcaseInfo;
  onExit: (saved: { pos: THREE.Vector3; yaw: number; pitch: number }) => void;
  getPose: () => { pos: THREE.Vector3; yaw: number; pitch: number };
  exitPointerLock: () => void;
  isOtherOverlayOpen: () => boolean;
}

export interface BookcaseBrowserController {
  enter: () => void;
  exit: () => void;
  isActive: () => boolean;
  isModalOpen: () => boolean;
  update: (dt: number, tSec: number) => void;
  selectByIndex: (idx: number) => void;
  getSelected: () => BookSlot | null;
  openSearch: () => void;
  openSelected: () => void;
  destroy: () => void;
}

const CSS = `
.bk-hud{position:fixed;left:50%;bottom:20px;transform:translateX(-50%) translateY(18px);z-index:95;width:min(760px,calc(100vw - 28px));background:rgba(28,20,15,.92);color:#f6efe2;border:1px solid rgba(184,146,84,.55);border-radius:10px;box-shadow:0 16px 40px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,244,224,.08);backdrop-filter:blur(10px);padding:13px 18px 12px;font-family:Montserrat,system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .22s ease,transform .22s ease}
.bk-hud.is-on{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto}
.bk-hud-top{display:flex;align-items:baseline;justify-content:space-between;gap:14px;flex-wrap:wrap}
.bk-hud-title-wrap{min-width:0;flex:1 1 auto}
.bk-hud-cat{display:inline-block;font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#d9b36c;margin-bottom:2px}
.bk-hud-title{font-family:"Barlow Condensed",Teko,sans-serif;font-size:28px;font-weight:600;letter-spacing:.03em;line-height:1.05;color:#faf3e6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bk-hud-sub{font-size:12px;color:#cbbba3;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bk-hud-pos{font-family:"Barlow Condensed",Teko,sans-serif;font-size:15px;letter-spacing:.1em;text-transform:uppercase;color:#c3ae8e;white-space:nowrap}
.bk-hud-keys{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;padding-top:9px;border-top:1px solid rgba(246,239,226,.12)}
.bk-key-btn{appearance:none;border:1px solid rgba(246,239,226,.16);background:rgba(255,248,236,.06);color:#efe4d2;border-radius:6px;padding:4px 9px;font-family:Montserrat,system-ui,sans-serif;font-size:11.5px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.bk-key-btn:hover{background:rgba(184,146,84,.22);border-color:rgba(184,146,84,.65)}
.bk-key-btn kbd{font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;font-weight:600;letter-spacing:.08em;background:rgba(184,146,84,.24);color:#f7e4bc;border:1px solid rgba(184,146,84,.5);border-radius:4px;padding:1px 6px;line-height:1.2}
.bk-key-nav{margin-right:auto;display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:#d6c7b0}
.bk-key-nav kbd{font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;font-weight:600;letter-spacing:.08em;background:rgba(255,248,236,.1);color:#f6efe2;border:1px solid rgba(246,239,226,.25);border-radius:4px;padding:1px 6px;line-height:1.2}

.bk-card-backdrop{position:fixed;inset:0;z-index:115;background:rgba(18,12,9,.72);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:20px}
.bk-card-backdrop[hidden]{display:none}
.bk-card{width:min(620px,100%);max-height:min(82vh,680px);display:flex;flex-direction:column;background:#f7f1e6;color:#231912;border:2px solid #b89254;border-radius:10px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;font-family:Montserrat,system-ui,sans-serif}
.bk-card-head{background:#231912;color:#f6efe2;padding:16px 20px;border-bottom:3px solid #b89254;display:flex;align-items:flex-start;justify-content:space-between;gap:14px}
.bk-card-kicker{font-family:"Barlow Condensed",Teko,sans-serif;font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:#d9b36c}
.bk-card-head h2{margin:2px 0 0;font-family:"Barlow Condensed",Teko,sans-serif;font-size:30px;font-weight:600;letter-spacing:.03em;line-height:1.05}
.bk-card-close{appearance:none;border:1px solid rgba(246,239,226,.35);background:transparent;color:#f6efe2;border-radius:6px;padding:5px 11px;font-family:"Barlow Condensed",Teko,sans-serif;font-size:15px;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
.bk-card-close:hover{background:rgba(246,239,226,.14)}
.bk-card-body{padding:18px 20px;overflow:auto;line-height:1.55;font-size:13.5px}
.bk-card-note{margin:0 0 14px;color:#4a3b2e}
.bk-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px;margin-top:10px}
.bk-card-chip{appearance:none;text-align:left;border:1px solid rgba(45,36,30,.2);background:#efe6d6;color:#231912;border-radius:6px;padding:8px 10px;font-family:Montserrat,system-ui,sans-serif;font-size:12.5px;font-weight:600;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.bk-card-chip:hover{background:#e3d2b5;border-color:#9e7438}
.bk-card-chip small{display:block;font-weight:400;font-size:11px;color:#6b5542;margin-top:2px}
.bk-card-sec{margin-top:14px}
.bk-card-sec h3{margin:0 0 6px;font-family:"Barlow Condensed",Teko,sans-serif;font-size:18px;letter-spacing:.08em;text-transform:uppercase;color:#6b4623;border-bottom:1px solid rgba(107,70,35,.22);padding-bottom:3px}
.bk-card-list{margin:0;padding-left:18px}
.bk-card-list li{margin:3px 0}
.bk-card-fact{background:#efe6d6;border-left:4px solid #b89254;border-radius:0 6px 6px 0;padding:12px 14px;margin:10px 0}
.bk-card-fact strong{color:#231912}
.bk-card-foot{padding:12px 20px;background:#ece2d0;border-top:1px solid rgba(45,36,30,.14);display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap}
.bk-card-cta{appearance:none;border:1px solid #8a642e;background:#2b211a;color:#f6efe2;border-radius:6px;padding:8px 14px;font-family:"Barlow Condensed",Teko,sans-serif;font-size:16px;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
.bk-card-cta:hover{background:#423125}
`;

let styleInjected = false;
function ensureStyle(): void {
  if (styleInjected) return;
  styleInjected = true;
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

/**
 * Builds a warm, tasteful, museum-friendly 3D right hand & cuffed forearm.
 * Origin (0, 0, 0) is the tip of the extended index finger; +Z runs back through the hand to the wrist/forearm.
 */
function buildReachingHand(): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  group.name = "bookcase-reaching-hand";

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const mat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

  const skinMat = mat(new THREE.MeshStandardMaterial({ color: 0xdba986, roughness: 0.58, metalness: 0.02 }));
  const nailMat = mat(new THREE.MeshStandardMaterial({ color: 0xedd1bc, roughness: 0.34, metalness: 0.04 }));
  const cuffMat = mat(new THREE.MeshStandardMaterial({ color: 0xf0e8da, roughness: 0.78, metalness: 0.02 }));
  const sleeveMat = mat(new THREE.MeshStandardMaterial({ color: 0x2b231e, roughness: 0.84, metalness: 0.03 }));

  const addSeg = (
    p0: [number, number, number],
    p1: [number, number, number],
    r0: number,
    r1: number,
    material: THREE.Material,
    capStart = true,
    capEnd = true,
  ) => {
    const a = new THREE.Vector3(...p0);
    const b = new THREE.Vector3(...p1);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) return;
    const cyl = new THREE.Mesh(geo(new THREE.CylinderGeometry(r1, r0, len, 14)), material);
    cyl.position.copy(a).addScaledVector(dir, 0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(cyl);
    if (capStart) {
      const sp = new THREE.Mesh(geo(new THREE.SphereGeometry(r0, 12, 10)), material);
      sp.position.copy(a);
      group.add(sp);
    }
    if (capEnd) {
      const sp = new THREE.Mesh(geo(new THREE.SphereGeometry(r1, 12, 10)), material);
      sp.position.copy(b);
      group.add(sp);
    }
  };

  // Extended index finger (tip at z = 0.008 -> knuckle at z = 0.095)
  addSeg([0, 0, 0.008], [0, 0.001, 0.034], 0.0074, 0.0086, skinMat);
  addSeg([0, 0.001, 0.034], [0, 0.001, 0.062], 0.0086, 0.0094, skinMat, false, true);
  addSeg([0, 0.001, 0.062], [0.002, -0.002, 0.096], 0.0094, 0.0106, skinMat, false, true);

  // Subtle fingernail on top of index fingertip
  const nail = new THREE.Mesh(geo(new THREE.BoxGeometry(0.0105, 0.0024, 0.013)), nailMat);
  nail.position.set(0, 0.0074, 0.013);
  group.add(nail);

  // Gently curled middle, ring, and pinky fingers (to the +X side of a right hand)
  const curledFingers: Array<{ x: number; yOff: number; r: number; lenScale: number }> = [
    { x: 0.021, yOff: -0.002, r: 0.0096, lenScale: 1.0 },
    { x: 0.041, yOff: -0.006, r: 0.0088, lenScale: 0.92 },
    { x: 0.059, yOff: -0.012, r: 0.0076, lenScale: 0.78 },
  ];
  for (const f of curledFingers) {
    const k0: [number, number, number] = [f.x, f.yOff - 0.003, 0.102];
    const k1: [number, number, number] = [f.x, f.yOff - 0.014, 0.102 - 0.036 * f.lenScale];
    const k2: [number, number, number] = [f.x - 0.002, f.yOff - 0.036, 0.102 - 0.038 * f.lenScale];
    const k3: [number, number, number] = [f.x - 0.004, f.yOff - 0.042, 0.102 - 0.018 * f.lenScale];
    addSeg(k0, k1, f.r, f.r * 0.92, skinMat);
    addSeg(k1, k2, f.r * 0.92, f.r * 0.84, skinMat, false, true);
    addSeg(k2, k3, f.r * 0.84, f.r * 0.74, skinMat, false, true);
  }

  // Natural resting thumb on the inner (-X) side of the right hand
  addSeg([-0.014, -0.014, 0.142], [-0.030, -0.022, 0.108], 0.013, 0.0108, skinMat);
  addSeg([-0.030, -0.022, 0.108], [-0.026, -0.026, 0.076], 0.0105, 0.009, skinMat, false, true);

  // Palm (sculpted rounded block + dorsal contour)
  const palm = new THREE.Mesh(geo(new THREE.BoxGeometry(0.078, 0.027, 0.088)), skinMat);
  palm.position.set(0.026, -0.011, 0.142);
  group.add(palm);

  // Rounded palm edges
  addSeg([-0.011, -0.012, 0.106], [-0.010, -0.014, 0.178], 0.013, 0.0135, skinMat);
  addSeg([0.063, -0.014, 0.108], [0.058, -0.015, 0.178], 0.012, 0.013, skinMat);

  // Wrist
  addSeg([0.024, -0.014, 0.184], [0.026, -0.018, 0.228], 0.026, 0.028, skinMat);

  // Crisp museum shirt cuff
  addSeg([0.026, -0.018, 0.222], [0.028, -0.020, 0.252], 0.032, 0.034, cuffMat, false, false);

  // Dark walnut-charcoal jacket forearm extending back into lower-right foreground
  addSeg([0.028, -0.020, 0.248], [0.038, -0.032, 0.56], 0.038, 0.050, sleeveMat, true, false);

  group.traverse((o) => { o.raycast = () => {}; });
  group.visible = false;

  return {
    group,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function createBookcaseBrowser(deps: BookcaseBrowserDeps): BookcaseBrowserController {
  ensureStyle();
  const { scene, camera, container, bookcase, onExit, getPose, exitPointerLock, isOtherOverlayOpen } = deps;

  // Index slots by row, sorted left-to-right (localX ascending)
  const rowsMap = new Map<number, BookSlot[]>();
  for (const s of bookcase.slots) {
    let arr = rowsMap.get(s.row);
    if (!arr) {
      arr = [];
      rowsMap.set(s.row, arr);
    }
    arr.push(s);
  }
  const rowKeys = [...rowsMap.keys()].sort((a, b) => a - b);
  for (const k of rowKeys) rowsMap.get(k)!.sort((a, b) => a.localX - b.localX);

  // 3D reaching hand
  const hand = buildReachingHand();
  scene.add(hand.group);

  // Subtle brass highlight bracket around the selected spine
  const selGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const selMat = new THREE.LineBasicMaterial({ color: 0xe8c47a, transparent: true, opacity: 0.92 });
  const selFrame = new THREE.LineSegments(selGeo, selMat);
  selFrame.visible = false;
  selFrame.raycast = () => {};
  bookcase.shelfGroup.add(selFrame);

  // HUD bar
  const hud = document.createElement("div");
  hud.className = "bk-hud";
  hud.setAttribute("role", "region");
  hud.setAttribute("aria-label", "Bookcase browser");
  hud.innerHTML = `
    <div class="bk-hud-top">
      <div class="bk-hud-title-wrap">
        <div class="bk-hud-cat" data-bk-cat></div>
        <div class="bk-hud-title" data-bk-title></div>
        <div class="bk-hud-sub" data-bk-sub></div>
      </div>
      <div class="bk-hud-pos" data-bk-pos></div>
    </div>
    <div class="bk-hud-keys">
      <span class="bk-key-nav"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Navigate Shelves</span>
      <button type="button" class="bk-key-btn" data-bk-open><kbd>ENTER</kbd> Open Book</button>
      <button type="button" class="bk-key-btn" data-bk-search><kbd>TAB</kbd> Search Bar</button>
      <button type="button" class="bk-key-btn" data-bk-exit><kbd>ESC</kbd> Exit</button>
    </div>
  `;
  container.appendChild(hud);

  const hudCat = hud.querySelector<HTMLElement>("[data-bk-cat]")!;
  const hudTitle = hud.querySelector<HTMLElement>("[data-bk-title]")!;
  const hudSub = hud.querySelector<HTMLElement>("[data-bk-sub]")!;
  const hudPos = hud.querySelector<HTMLElement>("[data-bk-pos]")!;

  // Archival volume card modal (for Conference, College Season, Tournament, and Record Series volumes)
  const cardBackdrop = document.createElement("div");
  cardBackdrop.className = "bk-card-backdrop";
  cardBackdrop.hidden = true;
  cardBackdrop.innerHTML = `
    <div class="bk-card" role="dialog" aria-modal="true" aria-labelledby="bk-card-title">
      <div class="bk-card-head">
        <div>
          <div class="bk-card-kicker" data-card-kicker></div>
          <h2 id="bk-card-title" data-card-title></h2>
        </div>
        <button type="button" class="bk-card-close" data-card-close>Close</button>
      </div>
      <div class="bk-card-body" data-card-body></div>
      <div class="bk-card-foot" data-card-foot></div>
    </div>
  `;
  container.appendChild(cardBackdrop);

  const cardKicker = cardBackdrop.querySelector<HTMLElement>("[data-card-kicker]")!;
  const cardTitle = cardBackdrop.querySelector<HTMLElement>("[data-card-title]")!;
  const cardBody = cardBackdrop.querySelector<HTMLElement>("[data-card-body]")!;
  const cardFoot = cardBackdrop.querySelector<HTMLElement>("[data-card-foot]")!;

  let active = false;
  let cardOpen = false;
  let selectedIndex = 0;
  let savedPose: { pos: THREE.Vector3; yaw: number; pitch: number } | null = null;
  let handExtend = 0; // 0 = retracted, 1 = extended
  const animatedSlots = new Set<number>();

  const camTargetPos = new THREE.Vector3();
  const camTargetLook = new THREE.Vector3();
  const camCurLook = new THREE.Vector3();
  const handCurTip = new THREE.Vector3();
  const handTargetTip = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const tmpShoulder = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();

  const isChildModalOpen = () => cardOpen || isCollegeBookOpen() || isChampionsOpen() || isIntlSoccerOpen();

  function updateHud(): void {
    const slot = bookcase.slots[selectedIndex];
    if (!slot) return;
    const v = slot.volume;
    hudCat.textContent = v.category;
    hudTitle.textContent = v.title;
    hudSub.textContent = v.subtitle ?? "";
    hudPos.textContent = `Shelf ${slot.row + 1} · Vol ${selectedIndex + 1} / ${bookcase.slots.length}`;
  }

  function selectByIndex(idx: number): void {
    if (!bookcase.slots.length) return;
    const clamped = Math.max(0, Math.min(bookcase.slots.length - 1, idx));
    animatedSlots.add(selectedIndex);
    selectedIndex = clamped;
    animatedSlots.add(selectedIndex);
    updateHud();
  }

  function pickInitialSlot(): number {
    // Pick the eye-level slot (prefer row 3 or 2) closest to where the visitor is currently standing/looking
    const localCam = camera.position.clone();
    bookcase.shelfGroup.worldToLocal(localCam);
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < bookcase.slots.length; i++) {
      const s = bookcase.slots[i];
      const dx = s.localX - localCam.x;
      const dy = (s.localY - 1.56) * 1.4;
      const score = dx * dx + dy * dy;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function moveSelection(dir: "up" | "down" | "left" | "right"): void {
    const cur = bookcase.slots[selectedIndex];
    if (!cur) return;
    const rowArr = rowsMap.get(cur.row) ?? [];
    const posInRow = rowArr.indexOf(cur);

    if (dir === "left") {
      if (posInRow > 0) selectByIndex(rowArr[posInRow - 1].index);
      return;
    }
    if (dir === "right") {
      if (posInRow >= 0 && posInRow < rowArr.length - 1) selectByIndex(rowArr[posInRow + 1].index);
      return;
    }

    const curRowPos = rowKeys.indexOf(cur.row);
    const step = dir === "up" ? 1 : -1;
    for (let ri = curRowPos + step; ri >= 0 && ri < rowKeys.length; ri += step) {
      const targetRow = rowsMap.get(rowKeys[ri]);
      if (!targetRow || !targetRow.length) continue;
      let best = targetRow[0];
      let bestDx = Math.abs(best.localX - cur.localX);
      for (const cand of targetRow) {
        const dx = Math.abs(cand.localX - cur.localX);
        if (dx < bestDx) {
          bestDx = dx;
          best = cand;
        }
      }
      selectByIndex(best.index);
      return;
    }
  }

  function closeVolumeCard(): void {
    if (!cardOpen) return;
    cardOpen = false;
    cardBackdrop.hidden = true;
  }

  function openVolumeCard(vol: BookVolume): void {
    cardOpen = true;
    cardBackdrop.hidden = false;
    cardKicker.textContent = vol.category;
    cardTitle.textContent = vol.title;
    cardBody.innerHTML = '<p class="bk-card-note">Opening archival record…</p>';
    cardFoot.innerHTML = '<button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>';

    if (vol.kind === "tournament" && vol.tournamentId !== undefined && vol.tournamentEntryIndex !== undefined) {
      const tourn = TOURNAMENTS.find((t) => t.id === vol.tournamentId);
      const entry = tourn?.entries[vol.tournamentEntryIndex];
      if (tourn && entry) {
        cardBody.innerHTML = `
          <p class="bk-card-note">${esc(tourn.name)}</p>
          <div class="bk-card-fact">
            <div><strong>Edition:</strong> ${esc(entry.season ?? String(entry.year))}${entry.league ? " (" + esc(entry.league) + ")" : ""}</div>
            <div><strong>Champion:</strong> ${esc(entry.winner)}</div>
            <div><strong>Championship Goalkeeper:</strong> ${esc(entry.goalkeeper)}</div>
            ${entry.finalNote ? `<div><strong>Final Note:</strong> ${esc(entry.finalNote)}</div>` : ""}
          </div>
        `;
        cardFoot.innerHTML = `
          <button type="button" class="bk-card-cta" data-open-champions="${esc(tourn.id)}">Open Full ${esc(vol.category)}</button>
          <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
        `;
      }
      return;
    }

    if (vol.kind === "conference" && vol.conference) {
      const confName = vol.conference;
      loadCollegeBookData()
        .then((d) => {
          if (!cardOpen) return;
          const matches = d.schools.filter((s) => s.conference === confName);
          cardBody.innerHTML = `
            <p class="bk-card-note">Real programs listed under <strong>${esc(confName)}</strong> in the Women's College Goalkeepers Yearbook (${matches.length} ${matches.length === 1 ? "school" : "schools"}). Select any school to open its yearbook pages:</p>
            <div class="bk-card-grid">
              ${matches
                .map(
                  (s) =>
                    `<button type="button" class="bk-card-chip" data-open-school="${esc(s.name)}">${esc(s.name)}<small>${s.keepers.length} notable ${s.keepers.length === 1 ? "keeper" : "keepers"}</small></button>`,
                )
                .join("")}
            </div>
          `;
          cardFoot.innerHTML = `
            <button type="button" class="bk-card-cta" data-open-search>Search All Schools</button>
            <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
          `;
        })
        .catch(() => {
          if (cardOpen) cardBody.innerHTML = '<p class="bk-card-note">Could not load conference records right now.</p>';
        });
      return;
    }

    if (vol.kind === "college-season" && vol.seasonYear) {
      const yr = vol.seasonYear;
      loadCollegeBookData()
        .then((d) => {
          if (!cardOpen) return;
          const sectionsHtml: string[] = [];
          for (const sec of d.archives.sections) {
            const row = sec.years.find((y) => y.year === yr);
            if (!row) continue;
            const items: string[] = [];
            for (const col of sec.columns) {
              const entries = row[col.key] as Array<{ name: string; school?: string }> | undefined;
              if (!entries?.length) continue;
              const formatted = entries.map((e) => (e.school ? `${e.name} (${e.school})` : e.name)).join(", ");
              items.push(`<li><strong>${esc(col.label)}:</strong> ${esc(formatted)}</li>`);
            }
            if (items.length) {
              sectionsHtml.push(`<div class="bk-card-sec"><h3>${esc(sec.title)}</h3><ul class="bk-card-list">${items.join("")}</ul></div>`);
            }
          }
          cardBody.innerHTML = sectionsHtml.length
            ? `<p class="bk-card-note">Recorded goalkeeper honors from the <strong>${yr}</strong> Women's College Goalkeepers Archive:</p>${sectionsHtml.join("")}`
            : `<p class="bk-card-note">No archive honors are currently cataloged for ${yr} in the Women's College Goalkeepers Yearbook.</p>`;
          cardFoot.innerHTML = `
            <button type="button" class="bk-card-cta" data-open-archive="allAmerica">Open College Archives</button>
            <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
          `;
        })
        .catch(() => {
          if (cardOpen) cardBody.innerHTML = '<p class="bk-card-note">Could not load season archive right now.</p>';
        });
      return;
    }

    // Verified historical record series (NAIA, WSL, NCAA D-II, NCAA D-III)
    const seriesNotes: Record<string, string> = {
      naia: "NAIA Women's Soccer National Championship archival volume (championship era established 1984). Individual goalkeeper logs for this series are part of the ongoing Everybody Soccer research index.",
      wsl: "FA Women's Super League seasonal reference volume (England's top-flight women's division, established 2011). Explore club & international records in the Research Library archives.",
      "ncaa-d2": "NCAA Division II Women's Soccer seasonal reference volume (championship established 1988). Use the College Yearbook Search to look up individual programs and goalkeepers.",
      "ncaa-d3": "NCAA Division III Women's Soccer seasonal reference volume (championship established 1986). Use the College Yearbook Search to look up individual programs and goalkeepers.",
      bundesliga: "Frauen-Bundesliga seasonal reference volume (Germany's top-flight women's division, established 1990).",
      d1f: "Division 1 Féminine / Première Ligue seasonal reference volume (France's top-flight women's division, established 1974).",
      damallsvenskan: "Damallsvenskan seasonal reference volume (Sweden's top-flight women's division, established 1988).",
      nadeshiko: "Japan top-flight women's league seasonal reference volume (Nadeshiko League / WE League, established 1989).",
      alw: "A-League Women / W-League seasonal reference volume (Australia's top-flight women's division, established 2008).",
      ligaf: "Liga F / Primera División Femenina seasonal reference volume (Spain's top-flight women's division, established 1988).",
      seriea: "Serie A Femminile seasonal reference volume (Italy's top-flight women's division, established 1968).",
      algarve: "Algarve Cup international invitational tournament archival volume (1994–2022).",
      shebelieves: "SheBelieves Cup international invitational tournament archival volume (established 2016).",
    };
    cardBody.innerHTML = `
      <div class="bk-card-fact">
        <div><strong>Volume:</strong> ${esc(vol.title)}</div>
        <div><strong>Series:</strong> ${esc(vol.subtitle ?? vol.category)}</div>
      </div>
      <p class="bk-card-note">${esc(seriesNotes[vol.series ?? ""] ?? "Archival reference volume in the Research Library collection.")}</p>
    `;
    cardFoot.innerHTML = `
      <button type="button" class="bk-card-cta" data-open-search>Search College Yearbook</button>
      <button type="button" class="bk-card-cta" data-open-intl>International Archives</button>
      <button type="button" class="bk-card-cta" data-card-close-btn>Back to Shelves</button>
    `;
  }

  function openSelected(): void {
    if (!active || isChildModalOpen()) return;
    const slot = bookcase.slots[selectedIndex];
    if (!slot) return;
    const v = slot.volume;
    if (v.kind === "school" && v.schoolName) {
      openCollegeBook({ school: v.schoolName });
    } else if (v.kind === "award" && v.archiveSectionId) {
      openCollegeBook({ archiveSection: v.archiveSectionId });
    } else {
      openVolumeCard(v);
    }
  }

  function openSearch(): void {
    if (!active) return;
    closeVolumeCard();
    openCollegeBook({ focusSearch: true });
  }

  function enter(): void {
    if (active) return;
    active = true;
    exitPointerLock();
    const pose = getPose();
    savedPose = { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch };
    selectedIndex = pickInitialSlot();
    animatedSlots.add(selectedIndex);
    updateHud();

    // Seed camera look and hand position cleanly on enter
    const slot = bookcase.slots[selectedIndex];
    if (slot) {
      camCurLook.copy(slot.worldPos);
      handCurTip.copy(slot.worldPos).addScaledVector(bookcase.normalWorld, 0.25);
      handCurTip.y -= 0.25;
    }
    hud.classList.add("is-on");
  }

  function exit(): void {
    if (!active) return;
    closeVolumeCard();
    active = false;
    hud.classList.remove("is-on");
    selFrame.visible = false;
    animatedSlots.add(selectedIndex);
    if (savedPose) {
      onExit(savedPose);
      savedPose = null;
    }
  }

  // HUD button clicks
  hud.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-bk-open]")) openSelected();
    else if (t.closest("[data-bk-search]")) openSearch();
    else if (t.closest("[data-bk-exit]")) exit();
  });

  // Archival volume card clicks
  cardBackdrop.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === cardBackdrop || t.closest("[data-card-close]") || t.closest("[data-card-close-btn]")) {
      closeVolumeCard();
      return;
    }
    const schoolBtn = t.closest<HTMLElement>("[data-open-school]");
    if (schoolBtn?.dataset.openSchool) {
      closeVolumeCard();
      openCollegeBook({ school: schoolBtn.dataset.openSchool });
      return;
    }
    const archBtn = t.closest<HTMLElement>("[data-open-archive]");
    if (archBtn?.dataset.openArchive) {
      closeVolumeCard();
      openCollegeBook({ archiveSection: archBtn.dataset.openArchive });
      return;
    }
    const champBtn = t.closest<HTMLElement>("[data-open-champions]");
    if (champBtn?.dataset.openChampions) {
      closeVolumeCard();
      openChampions(champBtn.dataset.openChampions);
      return;
    }
    if (t.closest("[data-open-search]")) {
      openSearch();
      return;
    }
    if (t.closest("[data-open-intl]")) {
      closeVolumeCard();
      openIntlSoccer();
      return;
    }
  });

  // Keyboard navigation in capture phase so WASD / Tab / Enter / Esc never leak to hall movement
  const onKeyDown = (event: KeyboardEvent) => {
    if (!active) return;
    if (cardOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeVolumeCard();
      }
      return;
    }
    if (isChildModalOpen() || isOtherOverlayOpen()) return;

    const key = event.key.toLowerCase();
    if (event.key === "Tab") {
      event.preventDefault();
      event.stopImmediatePropagation();
      openSearch();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      exit();
      return;
    }
    if (event.key === "Enter") {
      if (event.repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openSelected();
      return;
    }
    if (key === "w" || event.key === "ArrowUp") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("up");
      return;
    }
    if (key === "s" || event.key === "ArrowDown") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("down");
      return;
    }
    if (key === "a" || event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("left");
      return;
    }
    if (key === "d" || event.key === "ArrowRight") {
      event.preventDefault();
      event.stopImmediatePropagation();
      moveSelection("right");
      return;
    }
  };
  window.addEventListener("keydown", onKeyDown, true);

  function update(dt: number, tSec: number): void {
    const smooth = 1 - Math.exp(-dt * 11);
    const camSmooth = 1 - Math.exp(-dt * 7.5);

    // 1. Animate pulled-out book(s)
    for (const idx of [...animatedSlots]) {
      const s = bookcase.slots[idx];
      if (!s) {
        animatedSlots.delete(idx);
        continue;
      }
      const targetZ = s.baseZ + (active && idx === selectedIndex ? 0.055 : 0);
      s.mesh.position.z += (targetZ - s.mesh.position.z) * smooth;
      if (Math.abs(targetZ - s.mesh.position.z) < 0.0005) {
        s.mesh.position.z = targetZ;
        if (!active || idx !== selectedIndex) animatedSlots.delete(idx);
      }
    }

    // 2. Hand extension / retraction
    const targetExt = active && !isChildModalOpen() ? 1 : 0;
    handExtend += (targetExt - handExtend) * (1 - Math.exp(-dt * 9));
    if (Math.abs(targetExt - handExtend) < 0.002) handExtend = targetExt;

    const slot = bookcase.slots[selectedIndex];
    if (!active || !slot) {
      hand.group.visible = handExtend > 0.02;
      selFrame.visible = false;
      return;
    }

    // 3. Smoothly frame camera on selected book at comfortable reading distance
    const halfW = bookcase.totalW / 2;
    const clampedLocalX = Math.max(-halfW + 0.72, Math.min(halfW - 0.72, slot.localX));
    const clampedLocalY = Math.max(0.78, Math.min(2.24, slot.localY + 0.03));
    const readDist = 1.24;

    camTargetPos.set(clampedLocalX, clampedLocalY, readDist);
    bookcase.shelfGroup.localToWorld(camTargetPos);

    camTargetLook.set(slot.localX + 0.03, slot.localY - 0.02, slot.baseZ + slot.depth / 2 + 0.055);
    bookcase.shelfGroup.localToWorld(camTargetLook);

    camera.position.lerp(camTargetPos, camSmooth);
    camCurLook.lerp(camTargetLook, camSmooth);
    camera.lookAt(camCurLook);

    // 4. Update subtle brass selection frame around the pulled-out spine
    selFrame.visible = !isChildModalOpen();
    selFrame.scale.set(slot.width + 0.007, slot.height + 0.007, 0.012);
    selFrame.position.set(slot.localX, slot.localY, slot.mesh.position.z + slot.depth / 2 + 0.004);
    selMat.opacity = 0.72 + 0.22 * Math.sin(tSec * 4.2);

    // 5. Position & orient 3D reaching hand from lower-right foreground pointing at the spine
    hand.group.visible = handExtend > 0.01;
    if (hand.group.visible) {
      // Target point right in front of the selected book's spine (slightly below center so title stays legible!)
      handTargetTip.set(
        slot.localX + slot.width * 0.15,
        slot.localY - slot.height * 0.22 + Math.sin(tSec * 2.4) * 0.004,
        slot.mesh.position.z + slot.depth / 2 + 0.06,
      );
      bookcase.shelfGroup.localToWorld(handTargetTip);

      // Compute retracted start position in lower-right foreground of camera
      camera.updateMatrixWorld();
      tmpRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      tmpUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
      const camForward = tmpVec.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

      tmpShoulder
        .copy(camera.position)
        .addScaledVector(tmpRight, 0.28)
        .addScaledVector(tmpUp, -0.34)
        .addScaledVector(camForward, 0.22);

      // Smoothly interpolate tip toward target book, blended with extension factor
      handCurTip.lerp(handTargetTip, smooth);
      const extendedPos = tmpShoulder.clone().lerp(handCurTip, handExtend);
      hand.group.position.copy(extendedPos);

      // Orient hand so local -Z points toward the spine tip and +Z points back toward lower-right shoulder
      const backDir = tmpShoulder.clone().sub(extendedPos).normalize();
      const rightAxis = new THREE.Vector3().crossVectors(tmpUp, backDir).normalize();
      const upAxis = new THREE.Vector3().crossVectors(backDir, rightAxis).normalize();
      tmpMat.makeBasis(rightAxis, upAxis, backDir);
      hand.group.quaternion.setFromRotationMatrix(tmpMat);
      // Slight natural pronation tilt of a right hand reaching forward
      hand.group.rotateZ(0.18);
    }
  }

  function destroy(): void {
    window.removeEventListener("keydown", onKeyDown, true);
    hand.dispose();
    scene.remove(hand.group);
    bookcase.shelfGroup.remove(selFrame);
    selGeo.dispose();
    selMat.dispose();
    hud.remove();
    cardBackdrop.remove();
  }

  return {
    enter,
    exit,
    isActive: () => active,
    isModalOpen: () => cardOpen,
    update,
    selectByIndex,
    getSelected: () => bookcase.slots[selectedIndex] ?? null,
    openSearch,
    openSelected,
    destroy,
  };
}
