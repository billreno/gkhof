import { buildAlleyEasterEggs } from "./alleyEasterEggs";
import { reportBuildProgress } from "./loadingProgress";
import { IS_MOBILE_TIER, MOBILE_PIXEL_RATIO_CAP, createScaledCanvas, installContextLossRecovery, shrinkSceneCanvasTextures } from "./mobileTier";
import { registerPackableGroup, updateMobileRooms } from "./mobileRooms";
import { beginMobileCanvasCompression, installMobileTextureUploads, prepareMobileScene } from "./mobileTextures";
import { isMobilePortraitBlocked } from "./mobileLandscape";
import * as THREE from "three";
import { SPRINT_MULTIPLIER, createSprintState, releaseSprint, sprintActive, sprintKeyDown, sprintKeyUp, resolveWalkStep } from "./sprintMove";
import {
  FLIGHT_MAX_ALT,
  canMoveAt,
  glideToLanding,
  createFlightState,
  flightPressF,
  flightPressV,
  flightReleaseAll,
  flightReleaseF,
  isAirborne,
  stepFlight,
} from "./outdoorFlight";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import tekoFont from "./data/teko.typeface.json";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { byEra, cardFile, eraLabel, eraRange, findKeeper, inductees, type Era } from "./data";
import { isOverlayOpen, openKeeper } from "./overlay";
import { isMapOpen, mapTextureCanvas, openMap } from "./map";
import { isFoundationsOpen, openFoundations } from "./foundations";
import { buildFoundationsFeatureWall } from "./foundationsGallery";
import { isMilestonePosterOpen, openMilestonePoster } from "./milestonePosters";
import { isHonorOpen, openHonors } from "./honors";
import honorsJson from "./data/honors.json";
import { isChampionsOpen, openChampions, TOURNAMENTS } from "./champions";
import { isStarsOpen, openStars } from "./stars";
import { isChalkboardInspectOpen, mountChalkboardInspect, openChalkboardInspect } from "./chalkboardInspect";
import { isPre1991OverlayOpen, mountPre1991Overlay, nearestStopFromUV, openPre1991Overlay } from "./pre1991Tournaments";
import { buildResearchLibrary } from "./researchLibrary";
import { createBookcaseBrowser, type BookcaseBrowserController } from "./bookcaseBrowser";
import { isLibrarySearchOpen, mountLibrarySearch, openLibrarySearch } from "./librarySearch";
import { loadScriptFont } from "./librarySearchSign";
import { createGoldenGlovePair } from "./gloveTrophy";
import { placeVisitors } from "./visitors";
import { placeExtraVisitors } from "./extraVisitors";
import { placeArchiveVisitors } from "./archiveVisitors";
import { buildScenicLandscape } from "./landscape";
import { lawnMaterial, lawnWorldUVs, lawnWorldUVsScaled, pitchMaterial } from "./lawnTexture";
import { gkWarsWoodMaterial, walnutMaterial } from "./woodFigure";
import { buildSideVolleyField } from "./sideVolleyField";
import { buildHost3D, type Host3D } from "./host3d";
import { buildExteriorBurstBall } from "./burstBall";
import { buildCollegeBookPedestal } from "./collegeBookPedestal";
import { isCollegeBookOpen, openCollegeBook } from "./collegeBook";
import { isMascotPinsOpen, mountMascotPins, openMascotPin } from "./mascotPins";
import { buildGuestBookProp } from "./guestBookProp";
import { isGuestBookOpen, openGuestBook } from "./guestBook";
import { isIntlSoccerOpen, openIntlSoccer } from "./intlSoccer";
import { buildEntranceGiftShop, type ShopItemData } from "./giftShop";
import { createShopItemFocus, isShopBook, type ShopItemFocusController } from "./shopItemFocus";
import { isGkhofBookOpen, openGkhofBook } from "./gkhofBook";
import { buildGlovesBackdrop } from "./glovesBackdrop";
import { isMomentVideoOpen, openMomentVideo } from "./momentsVideo";
import { placeRotundaCase } from "./rotundaCase";
import { createGlassCaseFocus, type GlassCaseFocusController } from "./glassCaseFocus";
import { buildExteriorRoof } from "./exteriorRoof";
import { buildFrontParking } from "./frontParking";
import { buildParkingHillRoad, clearScenicTreesFromHillRoad, hillRoadBlocksWorld } from "./parkingHillRoad";
import { buildAmericanArchive, ARCHIVE_LAYOUT } from "./americanArchive";
import { isArchiveMonolithOpen, mountArchiveMonolithModal, openArchiveMonolith } from "./archiveMonolithModal";
import { isArchiveRoom1ModalOpen, mountArchiveRoom1Modal, openArchiveRoom1 } from "./archiveRoom1Modal";
import { isRoom1BookOpen, mountRoom1BookModal, openRoom1Book } from "./archiveRoom1BookModal";
import { isArchiveRoom2MapOpen, mountArchiveRoom2Modal, openArchiveRoom2Map } from "./archiveRoom2Modal";
import type { Room2AtlasPanelId, Room2RegionFilter } from "./archiveRoom2Data";
import { isArchiveRoom3Open, mountArchiveRoom3Modal, openArchiveRoom3Modal } from "./archiveRoom3Modal";
import type { Room3OpenTarget } from "./archiveRoom3";
import {
  isArchiveRoom4ModalOpen,
  mountArchiveRoom4Modal,
  openArchiveRoom4Game,
  openArchiveRoom4Ledger,
  openArchiveRoom4Jersey,
  openArchiveRoom4Glove,
  setRoom4PlayableLauncher,
} from "./archiveRoom4Modal";
import { isArchiveRoom4GameOpen, openArchiveRoom4GamePlayable } from "./archiveRoom4Game";
import { buildExteriorLandscaping } from "./exteriorLandscaping";
import { buildKatieMemorial, openKatieMeyerTribute } from "./katieMemorial";
import { buildRiisMemorial, openMarianneRiisTribute } from "./riisMemorial";
import { buildHofRoof } from "./hofRoof";
import { applyExteriorOption2 } from "./exteriorOption2";
import { applyOption3Roofline } from "./option3Roofline";
import { applyCleanRoof } from "./cleanRoof";
import { installRoofOcclusion } from "./roofOcclusion";
import { placeHallCeiling } from "./hallCeiling";
import { applyCutout, cutoutCardMaterial, cutoutSize, emptySlotMaterial, loadCutoutTexture, mountPlaque } from "./plaque3d";
import { placePortraitThread } from "./portraitThread";
import { buildGardenFountain } from "./gardenFountain";
import { buildGkWarsOutdoor, DOOR_S0, DOOR_S1, type OutdoorFrame } from "./gkWarsOutdoor";
import { GkWarsMatch3D } from "./gkWarsMatch3d";
import { GkWarsCrowd } from "./gkWarsCrowd";
import { createSoccerBall } from "./soccerBall";
import { isGkWarsBracketPeek, isGkWarsLiveMatch, isGkWarsOpen, mountGkWarsUi, openGkWars } from "./gkWarsUi";
import { buildOutdoorBenchRegistry, buildBenchHitTargets, type OutdoorBench } from "./outdoorBenches";
import { HOST_TOPIC_TITLES, HOST_TOPICS, isHostDialogOpen, openHostDialog, type HostDialogOptions } from "./hostDialog";

/** True while any full-screen exhibit (not the card reader) is open. */
let activeBookcaseBrowser: BookcaseBrowserController | null = null;
let activeGlassCaseFocus: GlassCaseFocusController | null = null;
let activeShopItemFocus: ShopItemFocusController | null = null;

function exhibitOpen(): boolean {
  return isMapOpen() || isHonorOpen() || isFoundationsOpen() || isMilestonePosterOpen() || isChampionsOpen() || isStarsOpen() || isCollegeBookOpen() ||
    (activeBookcaseBrowser?.isActive() ?? false) || isGuestBookOpen() || isIntlSoccerOpen() || isMomentVideoOpen() || isHostDialogOpen() || isChalkboardInspectOpen() || isPre1991OverlayOpen() || (isGkWarsOpen() && (!isGkWarsLiveMatch() || isGkWarsBracketPeek())) || isGkhofBookOpen() || isMascotPinsOpen() || isLibrarySearchOpen() || isArchiveMonolithOpen() || isArchiveRoom1ModalOpen() || isRoom1BookOpen() || isArchiveRoom2MapOpen() || isArchiveRoom3Open() || isArchiveRoom4ModalOpen() || isArchiveRoom4GameOpen() || (activeGlassCaseFocus?.isActive() ?? false) || (activeShopItemFocus?.isActive() ?? false);
}

const EYE = 1.62;
/** Hold Ctrl to crouch: eye height drops to CROUCH_EYE (0.60 m lower) and walk speed scales by CROUCH_SPEED. */
const CROUCH_EYE = 1.02;
const CROUCH_SPEED = 0.55;
const RADIUS = 0.32;
const ENTRANCE_MARGIN = 0.5;
const RING_STEP = 0.42;
/** Main entrance glass doors set back 7 ring steps (~4.0 m / 13.1 ft) behind s = 0 to open up the intro foyer. */
/** Pushed back another ~10 ft (7 ring steps, 2.94 m) behind the previous foyer entrance. */
const ENTRANCE_RING_K = -14;
const ENTRANCE_S = ENTRANCE_RING_K * RING_STEP; // -5.88
/** Visitor spawn inside the expanded foyer, with an uncrowded sightline toward the Shop, Goalkeeper Wars doors, Host desk, and Foundations wall. */
const SPAWN_S = -1.65 - 7 * RING_STEP; // -4.59, same distance inside the pushed-back doors
const WALK = 4.15;
const TURN = 1.7;
const CARD_H = 2.05;
const CARD_W = CARD_H * (700 / 954);
/** Open wall between neighboring frames on one wall. Keep this at or under one card width. */
const FRAME_GAP = 0.5;
const CEILING = 3.68;
/** First portrait center, leaving the left lobby wall free for the widened Foundations gallery & PIONEERS title. */
const FIRST_CARD_S = 9.6;
/** Right wall of the first section (entrance to the statue alcove) is glass. */
const GLASS_END_S = 26.9;
const BASE = 0.16;

/**
 * Reserved empty places for later exhibit rooms. Nothing is signed inside them.
 * The left bay is a widened stretch of the main hall. The branch is a short
 * corridor leaving the right wall at a shallow angle. Cards are not hung there.
 */
const ALCOVE_BAYS: { side: 1 | -1; s0: number; s1: number; extra: number }[] = [
  { side: 1, s0: 27.4, s1: 36.2, extra: 2.85 },
];
const FUTURE_BRANCHES: { side: 1 | -1; s: number; turn: number; length: number; mouth: number }[] = [
  { side: -1, s: 40.5, turn: -1.08, length: 7.6, mouth: 2.55 },
];

const ERAS: { era: Era; year: number }[] = [
  { era: "1990s", year: 1990 },
  { era: "2000s", year: 2000 },
  { era: "2010s", year: 2010 },
  { era: "2020s", year: 2020 },
];

type Pt = { x: number; z: number };
type Frame = Pt & {
  s: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
  hL: number;
  hR: number;
  left: Pt;
  right: Pt;
};
type Ring = Frame & { openL: boolean; openR: boolean };
type ColPt = { x: number; z: number; tx: number; tz: number; lx: number; lz: number; hL: number; hR: number };
type Obstacle = { x: number; z: number; hx: number; hz: number; yaw: number; ellipse?: boolean };
type Hold = "f" | "b" | "l" | "r" | "tl" | "tr";

export function mountHall(root: HTMLElement): () => void {
  const holder = { alive: true, raf: 0, destroy: () => {} };
  const coarse = window.matchMedia("(pointer: coarse)").matches;

  const hall = document.createElement("div");
  hall.className = "hall";
  const canvas = document.createElement("canvas");
  // Grounded bottom-center museum action prompt: keycap badge + explicit action text.
  // The whole bar is a real button, so clicking / tapping it runs the same action as Enter.
  const prompt = document.createElement("button");
  prompt.type = "button";
  prompt.className = "prompt";
  prompt.setAttribute("aria-live", "polite");
  const promptKey = document.createElement("kbd");
  promptKey.className = "prompt-key";
  promptKey.textContent = "Enter";
  const promptText = document.createElement("span");
  promptText.className = "prompt-text";
  prompt.append(promptKey, promptText);
  const enter = document.createElement("div");
  enter.className = "enter";
  const keysEl = document.createElement("div");
  keysEl.className = "keys";
  keysEl.innerHTML = `
    <div class="key-grid">
      <div class="key kg-q"><kbd>Q</kbd><span>Turn left</span></div>
      <div class="key kg-w"><kbd>W</kbd><span>Forward</span></div>
      <div class="key kg-e"><kbd>E</kbd><span>Turn right</span></div>
      <div class="key kg-ctrl"><kbd>Ctrl</kbd><span>Crouch</span></div>
      <div class="key kg-a"><kbd>A</kbd><span>Left</span></div>
      <div class="key kg-s"><kbd>S</kbd><span>Back</span></div>
      <div class="key kg-d"><kbd>D</kbd><span>Right</span></div>
    </div>`;
  const pad = document.createElement("div");
  pad.className = "pad";
  pad.innerHTML = `
    <button type="button" data-hold="tl" aria-label="Turn left">${arc("left")}</button>
    <button type="button" data-hold="f" aria-label="Walk forward">${chevron("up")}</button>
    <button type="button" data-hold="tr" aria-label="Turn right">${arc("right")}</button>
    <button type="button" data-hold="l" aria-label="Step left">${chevron("left")}</button>
    <button type="button" data-hold="b" aria-label="Walk back">${chevron("down")}</button>
    <button type="button" data-hold="r" aria-label="Step right">${chevron("right")}</button>`;
  const list = document.createElement("div");
  list.className = "keeper-list";
  list.hidden = true;
  hall.append(canvas, prompt, enter, keysEl, pad, list);
  root.append(hall);
  buildList(list, () => {
    list.hidden = true;
  });

  if (coarse) keysEl.hidden = true;
  else pad.hidden = true;
  enter.hidden = true;
  enter.innerHTML = coarse
    ? `<p class="enter-title">Hall</p><p>Drag to look. Hold the arrows to walk and turn. Tap a card to open it.</p><button type="button" class="btn" data-list>Inductees</button>`
    : `<p class="enter-title">Hall</p><p>Click to look around. Use the keys below to walk and turn. Click a card to open it.</p><button type="button" class="btn" data-list>Inductees</button>`;

  enter.querySelector("[data-list]")!.addEventListener("click", (event) => {
    event.stopPropagation();
    list.hidden = !list.hidden;
  });

  void boot(canvas, hall, enter, prompt, keysEl, pad, list, coarse, holder);

  return () => {
    holder.alive = false;
    cancelAnimationFrame(holder.raf);
    holder.destroy();
    document.exitPointerLock();
  };
}

async function boot(
  canvas: HTMLCanvasElement,
  hall: HTMLElement,
  enter: HTMLElement,
  prompt: HTMLElement,
  keysEl: HTMLElement,
  pad: HTMLElement,
  list: HTMLElement,
  coarse: boolean,
  holder: { alive: boolean; raf: number; destroy: () => void },
): Promise<void> {
  await Promise.race([
    Promise.all([
      document.fonts.load("600 64px Teko"),
      document.fonts.load("700 64px Teko"),
      document.fonts.load("500 22px Montserrat"),
    ]).catch(() => {}),
    new Promise<void>((r) => window.setTimeout(r, 2500)),
  ]);
  if (!holder.alive) return;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: IS_MOBILE_TIER ? "low-power" : "default",
    });
  } catch {
    list.hidden = false;
    enter.hidden = true;
    return;
  }
  if (!renderer.getContext()) {
    list.hidden = false;
    enter.hidden = true;
    renderer.dispose();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE_TIER ? MOBILE_PIXEL_RATIO_CAP : 2));
  installMobileTextureUploads(renderer);
  const removeContextLossRecovery = installContextLossRecovery(canvas, hall);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xf3ecdf, 1);

  const scene = new THREE.Scene();
  // near 0.16 (was 0.08): doubles depth-buffer precision at hallway distances. The visitor is
  // kept >= 0.32 m from every wall (RADIUS) and plaques stand <= 0.11 m off the wall, so the
  // closest a wall surface gets to the camera is ~0.21 m.
  const camera = new THREE.PerspectiveCamera(64, 1, 0.16, 220);
  scene.add(camera);

  const garbage = {
    geos: new Set<THREE.BufferGeometry>(),
    mats: new Set<THREE.Material>(),
    maps: new Set<THREE.Texture>(),
  };
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    garbage.geos.add(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    garbage.mats.add(mat);
    const mapped = mat as THREE.Material & { map?: THREE.Texture | null };
    if (mapped.map) garbage.maps.add(mapped.map);
    return mat;
  };
  let lastCanvasCompression = 0;
  const yieldBuild = async (): Promise<boolean> => {
    shrinkSceneCanvasTextures(scene);
    if (IS_MOBILE_TIER && performance.now() - lastCanvasCompression > 1500) {
      lastCanvasCompression = performance.now();
      beginMobileCanvasCompression(scene);
    }
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
    if (!holder.alive) {
      removeContextLossRecovery();
      garbage.geos.forEach((g) => g.dispose());
      garbage.mats.forEach((m) => m.dispose());
      garbage.maps.forEach((t) => t.dispose());
      renderer.dispose();
      return false;
    }
    return true;
  };
  reportBuildProgress(0.00);
  if (!(await yieldBuild())) return;

  const layout = buildLayout();
  const obstacles: Obstacle[] = [];
  const corridors = [layout.mainCol, ...layout.branchCols];
  mainColPts = layout.mainCol;
  buildShell(scene, layout.main, layout.branches, trackGeo, trackMat);
  const pickables: THREE.Object3D[] = [];
  const spots: PortraitSpot[] = [];
  placeCards(scene, layout.cards, pickables, spots, garbage, trackGeo, trackMat);
  reportBuildProgress(0.13);
  if (!(await yieldBuild())) return;
  placeRotunda(scene, pickables, spots, trackGeo, trackMat);
  const rotundaCaseInfo = placeRotundaCase({ scene, center: rotundaCenter(), frame: frameAt(ROT_S), obstacles, pickables, root: hall, camera });
  placeHallCeiling(scene, frameAt);
  trimWoodCeilingAtRotundaArc(scene);
  reportBuildProgress(0.17);
  if (!(await yieldBuild())) return;
  const archive = buildAmericanArchive(frameAt(ENTRANCE_S));
  scene.add(adopt(archive.group, garbage));
  obstacles.push(...archive.obstacles);
  pickables.push(...archive.pickables);
  mountArchiveMonolithModal(hall);
  mountArchiveRoom1Modal();
  mountRoom1BookModal();
  mountArchiveRoom2Modal();
  mountArchiveRoom3Modal(hall);
  mountArchiveRoom4Modal();
  setRoom4PlayableLauncher((momentId) => openArchiveRoom4GamePlayable(momentId));
  {
    // Front-door parking lot and paved approach walkway shifted cleanly outside the new Central Everybody Soccer Lobby doors.
    const ef = frameAt(ENTRANCE_S);
    scene.add(buildFrontParking({ x: archive.parkingOrigin.x, z: archive.parkingOrigin.z, lx: ef.lx, lz: ef.lz, ox: -ef.tx, oz: -ef.tz }));
  }
  const hallwayCoveFloorTex = placeFloorPath(scene, layout.endS, null, trackGeo, trackMat);
  const mapSpot = placeMapExhibit(scene, layout.branches[0], pickables, garbage, trackGeo, trackMat);
  const library = buildResearchLibrary({
    scene,
    coveRings: layout.branches[0],
    frameAt,
    pickables,
    obstacles,
    garbage,
    trackGeo,
    trackMat,
    applyWallPlaster,
    hallwayFloorTexture: hallwayCoveFloorTex,
  });
  mountChalkboardInspect(hall, library.chalkboardCanvases);
  mountMascotPins(hall);
  mountPre1991Overlay(hall);
  reportBuildProgress(0.27);
  if (!(await yieldBuild())) return;
  const lectern = library.spots.shelves;
  // Freestanding perpendicular "01 · Start Here — Foundations: Dick, Kerr Ladies" feature wall
  // behind the host desk, with the left wall widened outward and inlaid left-entry / right-exit flooring cues.
  const foundationsSpot = placeFoundationsFeatureWall(scene, obstacles, pickables, garbage);
  // Old entrance door barrier removed: s = ENTRANCE_S now opens into the Central Everybody Soccer Lobby.
  const outside = placeGlassWall(scene, trackGeo, trackMat, garbage);
  const outsideUpdate = outside.update;
  let outdoorPocketBenches: { x: number; z: number; yaw: number }[] = [];
  reportBuildProgress(0.36);
  if (!(await yieldBuild())) return;
  const gkOutdoor = buildGkWarsOutdoor(frameAt, CEILING, outside.outFrame, archive.blocksExterior, (wx, wz) => {
    const ef = frameAt(ENTRANCE_S);
    return hillRoadBlocksWorld({ x: archive.parkingOrigin.x, z: archive.parkingOrigin.z, lx: ef.lx, lz: ef.lz, ox: -ef.tx, oz: -ef.tz }, wx, wz);
  });
  {
    // Living exterior trees, walkway border plantings, bench pockets and planters.
    const of = outside.outFrame;
    const dm = frameAt((DOOR_S0 + DOOR_S1) / 2).right;
    const landscaping = buildExteriorLandscaping({
      doorLoc: of.toLocal(dm.x, dm.z),
      toLocal: of.toLocal,
      toWorld: of.toWorld,
      frameAt,
      frontShift: { u: ARCHIVE_LAYOUT.PARKING_SHIFT_U, v: ARCHIVE_LAYOUT.PARKING_SHIFT_V },
      extraBuildingPolys: archive.footprintPolysWorld,
    });
    landscaping.group.position.set(of.origin.x, 0, of.origin.z);
    landscaping.group.rotation.y = of.yaw;
    scene.add(adopt(landscaping.group, garbage));
    // Katie Meyer memorial: flowering tree in a sandstone curb beside the east bench pocket,
    // with a brass nameplate on the bench backrest.
    outdoorPocketBenches = landscaping.audit.benches.map((b) => ({ x: b.x, z: b.z, yaw: b.yaw }));
    const katie = buildKatieMemorial(landscaping.audit);
    landscaping.group.add(katie.group);
    pickables.push(katie.hit);
    // Marianne Riis memorial bench behind the east goal.
    const riis = buildRiisMemorial(landscaping.audit);
    landscaping.group.add(riis.group);
    pickables.push(riis.hit);
  }
    // Billy (t723u): the outside of the right wall past the map cove (Iconic Moments section,
    // beside the side-volley field) showed its interior muted slate-stone tone. Clad that
    // exterior face with the same warm travertine/limestone sandstone as the rotunda exterior.
    {
      const pos: number[] = [];
      const idx: number[] = [];
      // Billy (t733u): "the corner of the six saves and the map has a weird wall sticking
      // out of it." The cladding used to start at 40.5 + 2.55 / 2 + 0.02 = s 41.795, the cove's
      // mid-mouth, so 1.24 m of sandstone cladding ran along the open mouth inside the map cove
      // and ended at the Six Saves / map jamb. Start it just past the cove's far jamb (s 43.05).
      const s0 = 40.5 + 2.55 + 0.02;
      const s1 = ROT_S + 0.02;
      const N = 48;
      const off = 0.035;
      const yTop = CEILING + 0.72;
      const pt = (sv: number, y: number) => {
        const f = frameAt(sv);
        const dx = f.right.x - f.x;
        const dz = f.right.z - f.z;
        const l = Math.hypot(dx, dz) || 1;
        return { x: f.right.x + (dx / l) * off, y, z: f.right.z + (dz / l) * off };
      };
      for (let i = 0; i <= N; i++) {
        const sv = s0 + ((s1 - s0) * i) / N;
        const a = pt(sv, -0.05);
        const b = pt(sv, yTop);
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
        if (i < N) {
          const k = i * 2;
          idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
        }
      }
      const g = trackGeo(new THREE.BufferGeometry());
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, trackMat(new THREE.MeshBasicMaterial({ color: 0xdccfb8, side: THREE.DoubleSide })));
      m.name = "moments-wall-exterior-cladding";
      m.raycast = () => {};
      scene.add(m);
    }
  reportBuildProgress(0.52);
  if (!(await yieldBuild())) return;
  scene.add(adopt(gkOutdoor.group, garbage));
  pickables.push(gkOutdoor.organizerHit);
  const gkMatch = new GkWarsMatch3D(outside.outFrame);
  scene.add(gkMatch.group);
  const crowdShadowTex = contactShadowTexture();
  garbage.maps.add(crowdShadowTex);
  const gkCrowd = new GkWarsCrowd({
    outFrame: outside.outFrame,
    trackGeo,
    trackMat,
    shadowMat: trackMat(new THREE.MeshBasicMaterial({ map: crowdShadowTex, transparent: true, depthWrite: false })),
  });
  scene.add(gkCrowd.group);
  gkMatch.setCrowdEventListener((ev) => gkCrowd.triggerCheer(ev.kind, ev.pos));
  let savedCamBeforeMatch: { x: number; y: number; z: number; yaw: number } | null = null;
  mountGkWarsUi(hall, {
    onStartLiveMatch: (teamA, teamB, onHudUpdate, round) => {
      savedCamBeforeMatch = { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: mobileYaw };
      outside.setTrainingVisible(false);
      gkCrowd.setRound(round);
      gkMatch.startMatch(teamA, teamB, (snap) => {
        onHudUpdate(snap);
        // Live midfield scoreboard on the far sideline. Viewed from the near
        // (visitor) sideline looking +z, the viewer's left is +x = Team B's end
        // (goal at pitch x +12.5) and the right is -x = Team A's end.
        gkOutdoor.setScoreboard({
          leftLabel: snap.stateB.team.name,
          rightLabel: snap.stateA.team.name,
          leftScore: snap.stateB.score,
          rightScore: snap.stateA.score,
        });
      });
      // Stay in normal first-person mode. If the visitor launched from far away or
      // inside the hall, gently place them on the near sideline facing the pitch;
      // otherwise leave them exactly where they are.
      const of = outside.outFrame;
      const here = of.toLocal(camera.position.x, camera.position.z);
      const nearOutdoorComplex = here.x > -44 && here.x < 14 && here.z > 4 && here.z < 52;
      if (!nearOutdoorComplex) {
        const spot = of.toWorld(-15, 21.6);
        const look = of.toWorld(-15, 33);
        camera.position.set(spot.x, EYE, spot.z);
        mobileYaw = Math.atan2(-(look.x - spot.x), -(look.z - spot.z));
        mobilePitch = 0;
        applyLook(mobileYaw, 0);
      }
      savedCamBeforeMatch = null;
    },
    onStopLiveMatch: () => {
      gkMatch.stopMatch();
      gkCrowd.setRound(null);
      gkOutdoor.setScoreboard(null); // back to 0 - 0 between matches
      outside.setTrainingVisible(true);
      savedCamBeforeMatch = null;
    },
    onSetSpeed: (mult) => gkMatch.setSpeed(mult),
    onSkipToFinal: () => gkMatch.skipToFinalScore(),
  });
  {
    // GKH-247: parking-lot access road over the scenic hill; scenic trees in its corridor move to the shoulder.
    const scenic = buildScenicLandscape();
    const ef = frameAt(ENTRANCE_S);
    const roadFrame = { x: archive.parkingOrigin.x, z: archive.parkingOrigin.z, lx: ef.lx, lz: ef.lz, ox: -ef.tx, oz: -ef.tz };
    clearScenicTreesFromHillRoad(scenic, roadFrame);
    scene.add(adopt(scenic, garbage));
    scene.add(buildParkingHillRoad(roadFrame));
  }
  reportBuildProgress(0.66);
  if (!(await yieldBuild())) return;
  scene.add(buildSideVolleyField());
  scene.add(adopt(buildExteriorRoof(layout.branches[0]), garbage));
  scene.add(buildHofRoof(layout.branches[0]));
  reportBuildProgress(0.78);
  if (!(await yieldBuild())) return;
  scene.add(adopt(buildExteriorBurstBall(library.exteriorWall), garbage));
  placeGloveStatue(scene, renderer, obstacles, pickables, trackGeo, trackMat, garbage);
  scene.add(adopt(buildGlovesBackdrop(), garbage));
  placePortraitThread(scene);
  placeGiftShop(scene, obstacles, pickables, garbage);
  const desk = placeDesk(scene, obstacles, trackGeo, trackMat);
  const w2loader = new THREE.TextureLoader();
  const hostParam = new URLSearchParams(location.search).get("host");
  const hostVariant = Math.max(0, Math.min(4, Number(hostParam) || 0));
  // Default host is the 3D reception-desk host (./host3d); ?host=b4 keeps the B4 illustration,
  // ?host=classic the old 3D figure, ?host=1..4 the options.
  const host: Host = hostVariant
    ? placeHostVariant(hostVariant, scene, obstacles, trackGeo, trackMat, desk, camera)
    : hostParam === "classic"
      ? placeHost(scene, obstacles, trackGeo, trackMat, desk)
      : hostParam === "b4"
        ? placeB4Host(scene, obstacles, trackGeo, trackMat, w2loader, garbage, camera)
        : placeHost3D(scene, obstacles, camera, garbage);
  const guestBook = placeGuestBook(scene, pickables, garbage);
  const maxAniso = IS_MOBILE_TIER ? 1 : renderer.capabilities.getMaxAnisotropy();
  const champSpot = placeChampionsSpread(scene, pickables, garbage, trackGeo, trackMat, renderer.capabilities.maxTextureSize);
  const muralSpots = placeMurals(scene, pickables, garbage, trackGeo, trackMat, w2loader, maxAniso);
  const starsSpot = { x: mapSpot.x, z: mapSpot.z, nx: -layout.branches[0][1].lx, nz: -layout.branches[0][1].lz };
  const visitors = placeVisitors({
    scene,
    renderer,
    trackGeo,
    trackMat,
    garbage,
    frameAt,
    rotundaCenter,
    coveRings: layout.branches[0],
    spots: { stars: starsSpot, foundations: foundationsSpot, map: mapSpot, murals: muralSpots },
    obstacles,
    contactShadow: contactShadowTexture,
  });
  const extraVisitors = placeExtraVisitors({
    scene,
    trackGeo,
    trackMat,
    garbage,
    contactShadow: contactShadowTexture,
    library,
    coveRings: layout.branches[0],
    outFrame: outside.outFrame,
    outdoorWalkable: (x, z) => gkOutdoor.walkable(x, z),
    indoorWalkable: (x, z) => (insideAny(corridors, x, z) || shopWalkable(x, z)) && !hitObstacle(obstacles, x, z),
    obstacles,
    existingIndoorCount: visitors.count,
  });
  const archiveVisitors = placeArchiveVisitors({
    scene,
    trackGeo,
    trackMat,
    garbage,
    contactShadow: contactShadowTexture,
    frame: frameAt(ENTRANCE_S),
  });
  pickables.push(host.hit);
  reportBuildProgress(0.93);
  if (!(await yieldBuild())) return;

  // ---- Solid-wall occlusion for exhibit picking ----
  // Exhibits must not be clickable / hoverable / promptable through solid opaque walls
  // (hall walls, Research Library walls, Museum Shop walls, partitions). Transparent glass
  // panes (library glass entrance, curved hall glass) stay see-through and click-through.
  const occluders: THREE.Mesh[] = [];
  const pickSet = new Set<THREE.Object3D>(pickables);
  {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      if (pickSet.has(m)) return;
      for (let a: THREE.Object3D | null = m; a; a = a.parent) if (!a.visible) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (!mats.length || mats.some((mm) => !mm || mm.visible === false)) return;
      // Glass / translucent surfaces do not block.
      if (mats.some((mm) => mm.transparent && mm.opacity < 0.9)) return;
      const t = m.geometry.type;
      if (t === "SphereGeometry" || t === "CylinderGeometry") return; // trees, columns, sky dome
      let anc: THREE.Object3D | null = m;
      while (anc) {
        if (anc.name === "scenic-landscape" || anc.name === "exteriorRoof" || anc.name === "visitors") return;
        anc = anc.parent;
      }
      box.setFromObject(m);
      box.getSize(size);
      if (size.y < 2.0) return; // furniture, counters, desks
      const span = Math.max(size.x, size.z);
      if (span < 2.2 || span > 90) return; // small props / distant scenery
      // Flat horizontal slabs (floors, ceilings, roof decks) are not walls.
      if (size.y < 0.3) return;
      occluders.push(m);
    });
  }
  const occRay = new THREE.Raycaster();
  const promptPt = new THREE.Vector3();
  const occHits: THREE.Intersection[] = [];
  /** Distance from the ray origin to the nearest solid wall along the ray (Infinity if none). */
  const nearestOccluder = (ray: THREE.Raycaster): number => {
    occRay.ray.copy(ray.ray);
    occRay.near = ray.near;
    occRay.far = ray.far;
    let best = Infinity;
    for (const m of occluders) {
      occHits.length = 0;
      // Many wall meshes disable their own raycast; use the standard mesh test directly.
      THREE.Mesh.prototype.raycast.call(m, occRay, occHits);
      for (const h of occHits) if (h.distance < best) best = h.distance;
    }
    return best;
  };
  /** Nearest exhibit hit that is not hidden behind a solid wall. */
  const OCCLUSION_EPS = 0.04;
  /** Which shop book (if any) is under the centre of the view, within reach. */
  const shopBookAction = (): "college" | "gkhof" | "mascot" | null => {
    shopBookRay.setFromCamera(shopBookCentre, camera);
    const hit = pickExhibit(shopBookRay);
    const item = hit?.object.userData.shopItem as ShopItemData | undefined;
    if (!hit || !item?.action || hit.distance > 4.2) return null;
    return item.action;
  };
  /** Mascot pin under the centre of the view (for its prompt and Enter). */
  const shopMascotId = (): string | null => {
    shopBookRay.setFromCamera(shopBookCentre, camera);
    const hit = pickExhibit(shopBookRay);
    const item = hit?.object.userData.shopItem as ShopItemData | undefined;
    if (!hit || item?.action !== "mascot" || hit.distance > 4.2) return null;
    return item.mascot ?? null;
  };
  const shopBookRay = new THREE.Raycaster();
  const shopBookCentre = new THREE.Vector2(0, 0);
  const pickExhibit = (ray: THREE.Raycaster): THREE.Intersection | undefined => {
    const hits = ray.intersectObjects(pickables, false);
    if (!hits.length) return undefined;
    const wall = nearestOccluder(ray);
    let first: THREE.Intersection | undefined;
    for (const h of hits) if (h.distance <= wall + OCCLUSION_EPS) { first = h; break; }
    if (!first) return undefined;
    // The hanging search sign sits inside the invisible bookcase hitbox, so prefer it whenever the
    // ray goes on to strike the sign (the visitor is aiming at the sign, not the shelves).
    if (first.object.userData.exhibit === "collegeBook") {
      const sign = hits.find((h) => h.object.userData.exhibit === "librarySearch" && h.distance <= wall + OCCLUSION_EPS);
      if (sign) return sign;
    }
    return first;
  };
  /** True when a solid wall lies between the camera and a world point. */
  const occludedFrom = (from: THREE.Vector3, to: THREE.Vector3): boolean => {
    const dir = to.clone().sub(from);
    const dist = dir.length();
    if (dist < 1e-4) return false;
    occRay.set(from, dir.normalize());
    occRay.near = 0;
    occRay.far = dist;
    return nearestOccluder(occRay) < dist - OCCLUSION_EPS;
  };

  const bubble = document.createElement("div");
  bubble.className = "host-bubble";
  bubble.hidden = true;
  bubble.setAttribute("role", "status");
  const welcomeHtml = coarse
    ? `<button type="button" class="host-x" data-ok aria-label="Close the welcome message" title="Close (Esc)">&times;</button><p>Welcome to the Women's Goalkeeper Hall of Fame! Walk up to any card to read her story, and visit the map to see where our keepers come from.</p><p class="host-hint">Drag to look around, use the arrows to walk and turn, and tap a card to open it.</p><div class="host-actions"><button type="button" class="btn" data-ok>Okay</button><button type="button" class="btn btn-ghost" data-list>Inductees</button></div>`
    : `<button type="button" class="host-x" data-ok aria-label="Close the welcome message" title="Close (Esc)">&times;</button><p>Welcome to the Women's Goalkeeper Hall of Fame! Walk up to any card to read her story, and visit the map to see where our keepers come from.</p><p class="host-hint">Click to look around, use W A S D to walk, Q and E to turn, and click a card to open it.</p><div class="host-actions"><button type="button" class="btn" data-ok>Okay</button><button type="button" class="btn btn-ghost" data-list>Inductees</button><span class="host-enter"><kbd>Enter</kbd> / <kbd>Esc</kbd></span></div>`;
  bubble.innerHTML = welcomeHtml;
  hall.append(bubble);
  const bubblePos = new THREE.Vector3();
  let hostPinned = false;
  /** Okay, the x button, Enter or Esc closes the welcome. */
  let hostDismissed = false;
  /**
   * The welcome bubble never opens by itself: the visitor starts the conversation by pressing
   * Enter (or tapping the prompt pill) while the host prompt is showing. It closes again on
   * Okay / x / Enter / Esc, or when the visitor walks away from the desk.
   */
  let hostTalking = false;
  /** True while the "Press Enter to speak with the host" prompt is on screen. */
  let hostPromptOn = false;
  const startHostTalk = () => {
    // Enter / tapping the host prompt opens the host's welcome guide (same as clicking the host).
    openHostChat();
    hostTalking = false;
    hostDismissed = false;
    hostPromptOn = false;
    prompt.classList.remove("is-host-talk");
    promptAction = null;
    prompt.classList.remove("is-visible");
  };
  /** Brief thank-you bubble after signing the guest book (performance.now() deadline). */
  let thanksUntil = 0;
  const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const dismissBubble = () => {
    hostDismissed = true;
    hostTalking = false;
    hostPinned = false;
    thanksUntil = 0;
    bubble.hidden = true;
    bubble.classList.remove("is-thanks");
    bubble.innerHTML = welcomeHtml;
  };
  bubble.addEventListener("click", (event) => {
    const t = event.target as HTMLElement;
    if (t.closest("[data-ok]")) {
      event.stopPropagation();
      dismissBubble();
    } else if (t.closest("[data-list]")) {
      event.stopPropagation();
      list.hidden = !list.hidden;
    }
  });
  const showThanks = (name: string) => {
    const first = name.trim().split(/\s+/)[0] ?? "";
    bubble.classList.add("is-thanks");
    bubble.innerHTML = `<button type="button" class="host-x" data-ok aria-label="Close the welcome message" title="Close (Esc)">&times;</button><p>Thank you${first ? ", " + escapeHtml(first) : ""}! Your note is in the guest book. It will appear once our staff has read it. Enjoy the hall!</p><div class="host-actions"><button type="button" class="btn" data-ok>Okay</button></div>`;
    hostDismissed = false;
    hostTalking = true;
    hostPinned = true;
    thanksUntil = performance.now() + 6500;
  };

  const controls = new PointerLockControls(camera, canvas);
  controls.minPolarAngle = 0.85;
  controls.maxPolarAngle = 2.25;
  // Spawn outside on the front approach walkway, looking straight at the main sliding entrance
  // doors and the exterior "Goalkeeper Hall of Fame" sign (Billy t835u).
  const spawnYaw = archive.spawnWorld.yaw;
  let mobileYaw = spawnYaw;
  let mobilePitch = 0;
  camera.position.set(archive.spawnWorld.x, EYE, archive.spawnWorld.z);
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const applyLook = (yaw: number, pitch: number) => {
    euler.set(pitch, yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
  };
  const addYaw = (delta: number) => {
    euler.setFromQuaternion(camera.quaternion, "YXZ");
    euler.y += delta;
    camera.quaternion.setFromEuler(euler);
  };
  applyLook(spawnYaw, 0);

  const bookcaseBrowser = createBookcaseBrowser({
    scene,
    camera,
    container: hall,
    bookcase: library.bookcase,
    getPose: () => ({ pos: camera.position.clone(), yaw: mobileYaw, pitch: mobilePitch }),
    onExit: (saved) => {
      camera.position.copy(saved.pos);
      mobileYaw = saved.yaw;
      mobilePitch = saved.pitch;
      applyLook(mobileYaw, mobilePitch);
    },
    exitPointerLock: () => {
      if (document.pointerLockElement) document.exitPointerLock();
    },
    isOtherOverlayOpen: () => isOverlayOpen() || !list.hidden,
  });
  activeBookcaseBrowser = bookcaseBrowser;

  // Hanging cursive search sign in the Research Library bookcase: opens ONLY the search panel.
  void loadScriptFont();
  mountLibrarySearch(hall, {
    champions: (tab) => openChampions(tab),
    stars: (i) => openStars(i),
    honors: () => openHonors(),
    collegeBook: (opts) => openCollegeBook(opts),
    map: (view) => openMap(view),
    foundations: () => openFoundations(),
    milestone: (id) => openMilestonePoster(id),
    pre1991: (i) => openPre1991Overlay(i),
    mascot: (id) => openMascotPin(id),
    intlSoccer: () => openIntlSoccer(),
    guestBook: () => openGuestBook(),
    gkhofBook: () => openGkhofBook(),
    gkWars: () => openGkWars(),
    browseShelves: () => bookcaseBrowser.enter(),
    chalkboards: () => openChalkboardInspect(0),
    goTo: (place) => {
      if (place === "library") goToPath(40.5, "right");
      else goToPath((SHOP_S0 + SHOP_S1) / 2 + 0.6, "left");
    },
  });

  const shopItemFocus = createShopItemFocus({
    camera,
    container: hall,
    space: shopFocusSpace!,
    eye: EYE,
    getPose: () => {
      euler.setFromQuaternion(camera.quaternion, "YXZ");
      return { pos: camera.position.clone(), yaw: euler.y, pitch: euler.x };
    },
    applyPose: (pos, yaw, pitch) => {
      camera.position.copy(pos);
      mobileYaw = yaw;
      mobilePitch = pitch;
      applyLook(yaw, pitch);
    },
    exitPointerLock: () => {
      if (document.pointerLockElement) document.exitPointerLock();
    },
  });
  activeShopItemFocus = shopItemFocus;

  const glassCaseFocus = createGlassCaseFocus({
    camera,
    container: hall,
    caseInfo: rotundaCaseInfo,
    eye: EYE,
    getPose: () => {
      euler.setFromQuaternion(camera.quaternion, "YXZ");
      return { pos: camera.position.clone(), yaw: euler.y, pitch: euler.x };
    },
    applyPose: (pos, yaw, pitch) => {
      camera.position.copy(pos);
      mobileYaw = yaw;
      mobilePitch = pitch;
      applyLook(yaw, pitch);
    },
    exitPointerLock: () => {
      if (document.pointerLockElement) document.exitPointerLock();
    },
    blocked: (x, z) => !canWalk(x, z),
  });
  activeGlassCaseFocus = glassCaseFocus;

  const keys = new Set<string>();
  const held: Record<Hold, boolean> = { f: false, b: false, l: false, r: false, tl: false, tr: false };
  const ac = new AbortController();
  const opt = { signal: ac.signal };
  let hintDone = false;
  const dismissHint = () => {
    if (hintDone || coarse) return;
    hintDone = true;
    keysEl.classList.add("is-fading");
    window.setTimeout(() => {
      keysEl.hidden = true;
    }, 720);
  };

  const resize = () => {
    const w = hall.clientWidth || 1;
    const h = hall.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  window.addEventListener("resize", resize, opt);
  if (IS_MOBILE_TIER) {
    const orientResize = () => {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE_PIXEL_RATIO_CAP));
      resize();
      requestAnimationFrame(resize);
      window.setTimeout(() => { if (holder.alive) resize(); }, 250);
    };
    window.addEventListener("orientationchange", orientResize, opt);
    window.visualViewport?.addEventListener("resize", resize, opt);
    const observer = new ResizeObserver(() => { if (holder.alive) resize(); });
    observer.observe(hall);
    ac.signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  }

  // Enter or Esc dismisses the host's speech bubble. Capture phase + stopImmediatePropagation so
  // the same key press never also activates a focused button or another handler.
  window.addEventListener(
    "keydown",
    (event) => {
      if ((event.key !== "Enter" && event.key !== "Escape") || event.repeat) return;
      if (isOverlayOpen() || exhibitOpen() || !list.hidden) return;
      if (!bubble.hidden) {
        event.preventDefault();
        event.stopImmediatePropagation();
        dismissBubble();
        return;
      }
      // Enter while an action prompt is showing runs it (host conversation or opening the exhibit).
      if (event.key === "Enter" && promptAction && !coarse) {
        event.preventDefault();
        event.stopImmediatePropagation();
        activatePrompt();
      }
    },
    { signal: ac.signal, capture: true },
  );
  const moveKeys = new Set(["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
  window.addEventListener(
    "keydown",
    (event) => {
      if (isOverlayOpen() || exhibitOpen() || !list.hidden) return;
      const key = event.key.toLowerCase();
      if (!moveKeys.has(key)) return;
      keys.add(key);
      event.preventDefault();
      if (key === "q" || key === "e") dismissHint();
      if (key === "w" || key === "a" || key === "s" || key === "d") enter.classList.add("is-hidden");
    },
    opt,
  );
  window.addEventListener(
    "keyup",
    (event) => {
      keys.delete(event.key.toLowerCase());
    },
    opt,
  );

  enter.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("button")) return;
    if (!coarse) controls.lock();
  });
  controls.addEventListener("lock", () => enter.classList.add("is-hidden"));
  controls.addEventListener("unlock", () => {
    if (!isOverlayOpen() && !exhibitOpen() && !coarse) enter.classList.remove("is-hidden");
  });

  // ---- Two-finger pinch-to-zoom (touch) ----
  const touchPtrs = new Map<number, { x: number; y: number }>();
  let pinching = false;
  const DEFAULT_FOV = camera.fov;
  const MIN_FOV = 27;
  const MAX_FOV = 78;
  // Touches that began on the 3D canvas (touches that began on the pad, HUD or modals never count).
  const pinchTouches = new Map<number, { x: number; y: number }>();
  let pinchDist = 0;
  const pinchDistance = () => {
    const pts = [...pinchTouches.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };
  let fovTarget = DEFAULT_FOV;
  const setFov = (fov: number) => {
    const next = Math.max(MIN_FOV, Math.min(MAX_FOV, fov));
    fovTarget = next;
    if (Math.abs(next - camera.fov) < 1e-4) return;
    camera.fov = next;
    camera.updateProjectionMatrix();
  };
  // ---- Hold X to zoom in (desktop) ----
  // Holding X eases the camera toward X_ZOOM_FOV; releasing X (or losing window focus) eases back to the default FOV.
  const X_ZOOM_FOV = 28;
  let xZoomHeld = false;
  let xZoomEngaged = false;
  const isTypingTarget = (t: EventTarget | null) => {
    if (!(t instanceof HTMLElement)) return false;
    const tag = t.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable;
  };
  const releaseXZoom = () => {
    xZoomHeld = false;
  };
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.code !== "KeyX" && event.key.toLowerCase() !== "x") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.repeat) return;
      if (isOverlayOpen() || exhibitOpen() || !list.hidden) return;
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
      event.preventDefault();
      xZoomHeld = true;
    },
    opt,
  );
  window.addEventListener(
    "keyup",
    (event) => {
      if (event.code === "KeyX" || event.key.toLowerCase() === "x") releaseXZoom();
    },
    opt,
  );
  window.addEventListener("blur", releaseXZoom, opt);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseXZoom(); }, opt);
  // ---- Hold Ctrl to crouch (desktop) ----
  // Holding Ctrl eases the eye height down to CROUCH_EYE and slows walking; releasing Ctrl, losing window focus,
  // or opening any overlay/exhibit eases back up to standing height, so a visitor can never get stuck crouched.
  const crouchCodes = new Set<string>();
  let crouchSuppressed = false;
  let eyeY = EYE;
  const crouchBlocked = () => isOverlayOpen() || exhibitOpen() || !list.hidden;
  const releaseCrouch = () => {
    crouchCodes.clear();
    crouchSuppressed = false;
  };
  const isCrouchKey = (event: KeyboardEvent) =>
    event.code === "ControlLeft" || event.code === "ControlRight" || (!event.code && event.key === "Control");
  window.addEventListener(
    "keydown",
    (event) => {
      if (!isCrouchKey(event) || event.repeat) return;
      if (event.metaKey || event.altKey) return;
      if (crouchBlocked()) return;
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
      crouchCodes.add(event.code || "Control");
    },
    opt,
  );
  window.addEventListener(
    "keyup",
    (event) => {
      if (!isCrouchKey(event)) return;
      crouchCodes.delete(event.code || "Control");
      // Some layouts report a generic code; if Ctrl is no longer down, clear everything.
      if (!event.ctrlKey) crouchCodes.clear();
      if (crouchCodes.size === 0) crouchSuppressed = false;
    },
    opt,
  );
  window.addEventListener("blur", releaseCrouch, opt);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseCrouch(); }, opt);
  document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement) releaseCrouch(); }, opt);
  // ---- Hold Shift to sprint (desktop, hidden: intentionally not listed on the on-screen key guide) ----
  // Holding Shift multiplies walking speed by SPRINT_MULTIPLIER; releasing Shift, losing window focus, hiding the
  // tab, or opening any overlay/exhibit drops straight back to normal speed. Ignored while typing in a field.
  const sprint = createSprintState();
  const sprintBlocked = () => isOverlayOpen() || exhibitOpen() || !list.hidden;
  window.addEventListener(
    "keydown",
    (event) => {
      sprintKeyDown(sprint, event, {
        blocked: sprintBlocked(),
        typing: isTypingTarget(event.target) || isTypingTarget(document.activeElement),
      });
    },
    opt,
  );
  window.addEventListener("keyup", (event) => sprintKeyUp(sprint, event), opt);
  window.addEventListener("blur", () => releaseSprint(sprint), opt);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseSprint(sprint); }, opt);
  // ---- GKH-358 (Billy t1149u): outdoor flight ----
  // Hold F to climb, release F to hover at that altitude, tap V to glide back down to the ground.
  // Only starts outdoors (never inside the hall, lobby, wings, rotunda, Research Library or Archive).
  const flight = createFlightState();
  let lastFlightFloor: number | null = null;
  const indoorAt = (x: number, z: number) =>
    insideAny(corridors, x, z) || shopWalkable(x, z) || library.walkable(x, z) || archive.walkable(x, z);
  const overComplexAt = (x: number, z: number) => gkOutdoor.overComplex(x, z) || indoorAt(x, z);
  const outdoorsAt = (x: number, z: number) => !indoorAt(x, z) && !gkOutdoor.overComplex(x, z);
  const flightUiBlocked = () => isOverlayOpen() || exhibitOpen() || !list.hidden;
  const flightInputAllowed = () =>
    !flightUiBlocked() && (isAirborne(flight) || outdoorsAt(camera.position.x, camera.position.z));
  const isFlightKey = (event: KeyboardEvent, code: string, letter: string) =>
    event.code === code || (!event.code && event.key.toLowerCase() === letter);
  window.addEventListener(
    "keydown",
    (event) => {
      const isF = isFlightKey(event, "KeyF", "f");
      const isV = isFlightKey(event, "KeyV", "v");
      if (!isF && !isV) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
      if (event.repeat) {
        if (isF && flight.fHeld) event.preventDefault();
        return;
      }
      if (!flightInputAllowed()) return;
      event.preventDefault();
      if (isF) flightPressF(flight);
      else flightPressV(flight);
    },
    opt,
  );
  window.addEventListener(
    "keyup",
    (event) => {
      if (isFlightKey(event, "KeyF", "f")) flightReleaseF(flight);
    },
    opt,
  );
  window.addEventListener("blur", () => flightReleaseAll(flight), opt);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flightReleaseAll(flight); }, opt);
  // Subtle outdoor hint.
  const flightHint = document.createElement("div");
  flightHint.className = "flight-hint";
  flightHint.hidden = true;
  hall.append(flightHint);
  let flightHintText = "";
  const updateFlightHint = () => {
    const airborne = isAirborne(flight);
    const show = !coarse && !flightUiBlocked() && (airborne || outdoorsAt(camera.position.x, camera.position.z));
    flightHint.hidden = !show;
    if (!show) return;
    const text = airborne
      ? "<kbd>F</kbd> Fly up · <kbd>V</kbd> Land · <span class=\"flight-alt\">" + flight.alt.toFixed(1) + " m up</span>"
      : "<kbd>F</kbd> Fly up · <kbd>V</kbd> Land";
    if (text !== flightHintText) {
      flightHintText = text;
      flightHint.innerHTML = text;
    }
  };

  const updateCrouch = (dt: number) => {
    if (crouchCodes.size > 0 && crouchBlocked()) {
      // An overlay opened mid-hold: stand up and stay up until Ctrl is released and pressed again.
      crouchCodes.clear();
      crouchSuppressed = true;
    }
    const crouched = crouchCodes.size > 0 && !crouchSuppressed && !isAirborne(flight);
    const target = crouched ? CROUCH_EYE : EYE;
    if (eyeY !== target) {
      eyeY += (target - eyeY) * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - eyeY) < 0.002) eyeY = target;
    }
    if (camera.position.y !== eyeY) camera.position.y = eyeY;
    return crouched || eyeY < EYE - 0.05 ? CROUCH_SPEED : 1;
  };
  let crouchSpeedScale = 1;
  const updateXZoom = (dt: number) => {
    if (xZoomHeld && (isOverlayOpen() || exhibitOpen() || !list.hidden)) xZoomHeld = false;
    if (xZoomHeld) {
      xZoomEngaged = true;
      fovTarget = X_ZOOM_FOV;
    } else if (xZoomEngaged) {
      // Released: glide back to the default view, then hand control back to pinch zoom.
      fovTarget = DEFAULT_FOV;
    }
    if (!xZoomEngaged) return;
    const k = 1 - Math.exp(-dt * 7.5);
    let next = camera.fov + (fovTarget - camera.fov) * k;
    if (Math.abs(fovTarget - next) < 0.02) next = fovTarget;
    if (next !== camera.fov) {
      camera.fov = next;
      camera.updateProjectionMatrix();
    }
    if (!xZoomHeld && camera.fov === DEFAULT_FOV) xZoomEngaged = false;
  };
  const touchOpt = { signal: ac.signal, passive: false };
  canvas.addEventListener(
    "touchstart",
    (event) => {
      for (const t of Array.from(event.changedTouches)) pinchTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
      if (pinchTouches.size >= 2) {
        pinching = true;
        dragged = true;
        pinchDist = pinchDistance();
      }
    },
    touchOpt,
  );
  canvas.addEventListener(
    "touchmove",
    (event) => {
      for (const t of Array.from(event.changedTouches)) {
        if (pinchTouches.has(t.identifier)) pinchTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      if (pinchTouches.size < 2) return;
      if (event.cancelable) event.preventDefault();
      const dist = pinchDistance();
      if (pinchDist > 4 && dist > 4) {
        // Spread apart (dist grows) zooms in; pinch together zooms out. Scale the view tangent like native photo/map zoom.
        const half = Math.tan((camera.fov * Math.PI) / 360);
        setFov((Math.atan(half * (pinchDist / dist)) * 360) / Math.PI);
      }
      pinchDist = dist;
    },
    touchOpt,
  );
  const endPinchTouches = (event: TouchEvent) => {
    for (const t of Array.from(event.changedTouches)) pinchTouches.delete(t.identifier);
    if (pinchTouches.size >= 2) {
      pinchDist = pinchDistance();
      return;
    }
    pinchDist = 0;
    if (pinchTouches.size === 0 && touchPtrs.size < 2) pinching = false;
  };
  canvas.addEventListener("touchend", endPinchTouches, touchOpt);
  canvas.addEventListener("touchcancel", endPinchTouches, touchOpt);
  // iOS Safari proprietary pinch gestures: keep them from zooming the page/HUD.
  for (const name of ["gesturestart", "gesturechange", "gestureend"]) {
    canvas.addEventListener(name, (event) => event.preventDefault(), touchOpt);
  }

  let lookId = -1;
  let lastX = 0;
  let lastY = 0;
  let dragged = false;
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if ((event.pointerType === "touch" || event.pointerType === "pen") && touchPtrs.size >= 1 && lookId !== -1 && touchPtrs.has(lookId)) {
        // A second finger landed during a look drag: hand over to pinch, keep the first finger's look anchor.
        touchPtrs.set(event.pointerId, { x: event.clientX, y: event.clientY });
        dragged = true;
        pinching = true;
        return;
      }
      if (event.pointerType === "touch" || event.pointerType === "pen") touchPtrs.set(event.pointerId, { x: event.clientX, y: event.clientY });
      lookId = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      dragged = false;
      if (coarse) enter.classList.add("is-hidden");
    },
    opt,
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (touchPtrs.has(event.pointerId)) touchPtrs.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (event.pointerId !== lookId) return;
      if (pinching) {
        // Pinch in progress: follow the finger without turning the camera.
        lastX = event.clientX;
        lastY = event.clientY;
        return;
      }
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 4) dragged = true;
      lastX = event.clientX;
      lastY = event.clientY;
      if (!coarse || controls.isLocked) return;
      mobileYaw -= dx * 0.0052;
      mobilePitch = Math.max(-0.95, Math.min(0.95, mobilePitch - dy * 0.0046));
      applyLook(mobileYaw, mobilePitch);
    },
    opt,
  );
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const openAt = (nx: number, ny: number) => {
    pointer.set(nx, ny);
    raycaster.setFromCamera(pointer, camera);
    const hit = pickExhibit(raycaster);
    if (!hit) return;
    if (hit.object.userData.host) {
      openHostChat();
      return;
    }
    if (hit.object.userData.giftShop) {
      const item = hit.object.userData.shopItem as ShopItemData | undefined;
      // Shop books open what they represent: the College Yearbook opens the College Encyclopedia,
      // the Hall of Fame Inductee Bios book opens the flip-through GKHOF companion book.
      if (item?.action === "college") {
        openCollegeBook();
        return;
      }
      if (item?.action === "gkhof") {
        openGkhofBook();
        return;
      }
      // Every other shop display (mascot pins, tees, jerseys, shelves, pennants) opens a clean
      // close-up of the 3D item instead of any text card. The storefront itself (no item) does nothing.
      if (item && !isShopBook(item)) {
        enter.classList.add("is-hidden");
        shopItemFocus.enter(hit.object, hit.point);
      }
      return;
    }
    const moment = hit.object.userData.moment as number | undefined;
    if (moment) {
      openMomentVideo(moment);
      return;
    }
    if (hit.object.userData.guestBook) {
      openGuestBook({
        onSigned: (name: string) => {
          host.thankYou?.();
          showThanks(name);
        },
      });
      return;
    }
    if (hit.object.userData.exhibit === "librarySearch") {
      enter.classList.add("is-hidden");
      openLibrarySearch();
      return;
    }
    if (hit.object.userData.exhibit === "collegeBook") {
      enter.classList.add("is-hidden");
      bookcaseBrowser.enter();
      return;
    }
    if (hit.object.userData.exhibit === "glassCase") {
      enter.classList.add("is-hidden");
      glassCaseFocus.enter();
      return;
    }
    if (hit.object.userData.exhibit === "intlSoccer") {
      openIntlSoccer();
      return;
    }
    if (hit.object.userData.exhibit === "map") {
      openMap();
      return;
    }
    if (hit.object.userData.exhibit === "champions") {
      openChampions("wwc");
      return;
    }
    if (hit.object.userData.exhibit === "chalkboard") {
      openChalkboardInspect((hit.object.userData.board as number | undefined) ?? 0);
      return;
    }
    if (hit.object.userData.exhibit === "pre1991") {
      const idx = hit.uv ? nearestStopFromUV(hit.uv.x, hit.uv.y) : 0;
      openPre1991Overlay(idx);
      return;
    }
    if (hit.object.userData.exhibit === "stars") {
      openStars(0);
      return;
    }
    if (hit.object.userData.exhibit === "honors") {
      openHonors();
      return;
    }
    if (hit.object.userData.exhibit === "foundations") {
      openFoundations();
      return;
    }
    if (hit.object.userData.exhibit === "titleIx") {
      openMilestonePoster("titleIx");
      return;
    }
    if (hit.object.userData.exhibit === "dallasSting") {
      openMilestonePoster("dallasSting");
      return;
    }
    if (hit.object.userData.exhibit === "gkWars") {
      openGkWars();
      return;
    }
    if (hit.object.userData.exhibit === "katieMeyer") {
      openKatieMeyerTribute();
      return;
    }
    if (hit.object.userData.exhibit === "marianneRiis") {
      openMarianneRiisTribute();
      return;
    }
    if (hit.object.userData.exhibit === "archiveMonolith") {
      const mid = hit.object.userData.monolithId as string | undefined;
      if (mid) openArchiveMonolith(mid);
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom1College") {
      openArchiveRoom1("college");
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom1Usoc") {
      openArchiveRoom1("usoc");
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom1Overview") {
      openArchiveRoom1("overview");
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom1League") {
      openArchiveRoom1("leagues", hit.object.userData.league as string | undefined);
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom1Book") {
      openRoom1Book();
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom2Map") {
      const region = hit.object.userData.region as Room2RegionFilter | undefined;
      const placeKey = hit.object.userData.placeKey as string | undefined;
      let state = hit.object.userData.state as string | undefined;
      let pk = placeKey;
      let rg = region;
      // Combined regional / fractured world panels resolve the clicked state or country from the hit UV.
      const resolve = hit.object.userData.room2Resolve as ((uv: THREE.Vector2) => Record<string, unknown> | null) | undefined;
      if (resolve && hit.uv) {
        const sub = resolve(hit.uv);
        if (sub) {
          if (typeof sub.state === "string") state = sub.state;
          if (typeof sub.placeKey === "string") pk = sub.placeKey;
          if (typeof sub.region === "string") rg = sub.region as Room2RegionFilter;
        }
      }
      openArchiveRoom2Map({ region: rg, placeKey: pk, state });
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom2Atlas") {
      const panelId = hit.object.userData.panelId as Room2AtlasPanelId | undefined;
      openArchiveRoom2Map({ region: panelId ?? "all" });
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom3") {
      const target = hit.object.userData.room3Target as Room3OpenTarget | undefined;
      const themeId = hit.object.userData.room3ThemeId as number | undefined;
      const division = hit.object.userData.room3Division as "men" | "women" | undefined;
      openArchiveRoom3Modal({ target, themeId, division });
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom4Game") {
      const rank = hit.object.userData.rank as number | undefined;
      if (rank) openArchiveRoom4Game(rank);
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom4Ledger") {
      const idx = hit.object.userData.panelIndex as number | undefined;
      openArchiveRoom4Ledger(idx);
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom4Playable") {
      openArchiveRoom4GamePlayable();
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom4Jersey") {
      const jid = hit.object.userData.jerseyId as string | undefined;
      if (jid) openArchiveRoom4Jersey(jid);
      return;
    }
    if (hit.object.userData.exhibit === "archiveRoom4Glove") {
      const gid = hit.object.userData.gloveId as string | undefined;
      if (gid) openArchiveRoom4Glove(gid);
      return;
    }
    const year = hit.object.userData.year as number | undefined;
    if (year) openKeeper(year, cardScreenRect(hit.object, camera));
  };
  // Clicking the reception host: friendly wave + the interactive welcome card.
  const openHostChat = () => {
    host.thankYou?.();
    dismissBubble();
    canvas.style.cursor = "";
    openHostDialog({ actions: hostActions() });
  };
  /** What the visible action prompt does when activated (Enter, click or tap). */
  let promptAction: (() => void) | null = null;
  const activatePrompt = () => {
    const run = promptAction;
    if (!run || isOverlayOpen() || exhibitOpen() || !list.hidden) return;
    promptAction = null;
    prompt.classList.remove("is-visible");
    run();
  };
  // Touch screens have no Enter key: tapping the prompt bar runs its action (host conversation
  // or opening the exhibit). On desktop, clicking the bar does the same as pressing Enter.
  prompt.addEventListener(
    "click",
    (event) => {
      if (!promptAction || isOverlayOpen() || exhibitOpen() || !list.hidden) return;
      event.stopPropagation();
      activatePrompt();
    },
    opt,
  );
  prompt.addEventListener("pointerdown", (event) => event.stopPropagation(), opt);
  const hoverRay = new THREE.Raycaster();
  const hoverPt = new THREE.Vector2();
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (controls.isLocked || event.pointerType === "touch" || lookId !== -1 || isOverlayOpen() || exhibitOpen()) {
        if (!controls.isLocked) canvas.style.cursor = "";
        return;
      }
      const rect = canvas.getBoundingClientRect();
      hoverPt.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      hoverRay.setFromCamera(hoverPt, camera);
      const hit = pickExhibit(hoverRay);
      if (hit?.object.userData.host) {
        canvas.style.cursor = "pointer";
      } else if (hit?.object.userData.exhibit) {
        canvas.style.cursor = "pointer";
      } else {
        canvas.style.cursor = "";
      }
    },
    opt,
  );
  /** Stand on the hall centre line at path distance s, facing ahead / left / right / back. */
  const goToPath = (s: number, face: "ahead" | "left" | "right" | "back", lat = 0) => {
    const f = frameAt(s);
    camera.position.set(f.x + f.lx * lat, EYE, f.z + f.lz * lat);
    const [dx, dz] = face === "ahead" ? [f.tx, f.tz] : face === "back" ? [-f.tx, -f.tz] : face === "left" ? [f.lx, f.lz] : [-f.lx, -f.lz];
    mobileYaw = Math.atan2(-dx, -dz);
    applyLook(mobileYaw, 0);
  };
  const hostActions = (): HostDialogOptions["actions"] => ({
    foundations: [
      { label: "Open Foundations of the Game", run: () => openFoundations() },
      { label: "Take me there", run: () => goToPath(FOUNDATIONS_WALL_S, "left", 1.6) },
    ],
    galleries: [{ label: "Take me there", run: () => goToPath(9.0, "ahead") }],
    stars: [
      { label: "Open Today's Stars", run: () => openStars(0) },
      { label: "Take me to the Research Library", run: () => goToPath(40.5, "right") },
    ],
    library: [{ label: "Take me to the Research Library", run: () => goToPath(40.5, "right") }],
    champions: [
      { label: "Take me to the Champions Wall", run: () => goToPath(32.3, "right", 1.3) },
    ],
    shop: [
      { label: "Take me to the Shop", run: () => goToPath((SHOP_S0 + SHOP_S1) / 2 + 0.6, "left") },
      { label: "Sign the Guest Book", run: () => openGuestBook({ onSigned: (name: string) => { host.thankYou?.(); showThanks(name); } }) },
    ],
  });
  const endLook = (event: PointerEvent) => {
    touchPtrs.delete(event.pointerId);
    if (pinching) {
      dragged = true;
      if (touchPtrs.size >= 2) return;
      pinching = false;
      if (touchPtrs.size === 1) {
        // One finger stays down after the pinch: it becomes the look finger, anchored where it is now.
        const [id, pt] = [...touchPtrs.entries()][0];
        lookId = id;
        lastX = pt.x;
        lastY = pt.y;
      } else {
        lookId = -1;
      }
      return;
    }
    if (event.pointerId !== lookId) return;
    lookId = -1;
    if (shopItemFocus.isActive()) {
      if (!dragged) shopItemFocus.exit();
      return;
    }
    if (dragged || isOverlayOpen() || exhibitOpen()) return;
    if (!coarse) {
      if (!controls.isLocked) {
        const rect0 = canvas.getBoundingClientRect();
        const cx = ((event.clientX - rect0.left) / rect0.width) * 2 - 1;
        const cy = -((event.clientY - rect0.top) / rect0.height) * 2 + 1;
        if (benchClickAt(cx, cy)) return;
        controls.lock();
        return;
      }
      if (benchClickAt(0, 0)) return;
      openAt(0, 0);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    if (benchClickAt(nx, ny)) return;
    openAt(nx, ny);
  };
  canvas.addEventListener("pointerup", endLook, opt);
  canvas.addEventListener("pointercancel", endLook, opt);
  canvas.addEventListener("contextmenu", (event) => event.preventDefault(), opt);

  const setHold = (event: PointerEvent, on: boolean) => {
    const btn = (event.target as HTMLElement).closest("button");
    if (!(btn instanceof HTMLButtonElement)) return;
    const name = btn.dataset.hold as Hold | undefined;
    if (!name) return;
    held[name] = on;
    btn.classList.toggle("is-held", on);
    if (on) enter.classList.add("is-hidden");
  };
  pad.addEventListener(
    "pointerdown",
    (event) => {
      const btn = (event.target as HTMLElement).closest("button");
      if (!(btn instanceof HTMLButtonElement)) return;
      event.preventDefault();
      event.stopPropagation();
      btn.setPointerCapture(event.pointerId);
      setHold(event, true);
    },
    opt,
  );
  const endHold = (event: PointerEvent) => setHold(event, false);
  pad.addEventListener("pointerup", endHold, opt);
  pad.addEventListener("pointercancel", endHold, opt);

  const canWalk = (x: number, z: number) => (insideAny(corridors, x, z) || shopWalkable(x, z) || library.walkable(x, z) || archive.walkable(x, z) || gkOutdoor.walkable(x, z)) && !hitObstacle(obstacles, x, z);
  const inWalkRegion = (x: number, z: number) => insideAny(corridors, x, z) || shopWalkable(x, z) || library.walkable(x, z) || archive.walkable(x, z) || gkOutdoor.walkable(x, z);
  const slideMove = makeSlider(obstacles, inWalkRegion);

  const safeFlightLanding = (x: number, z: number) =>
    gkOutdoor.flightBounds(x, z) && outdoorsAt(x, z) && gkOutdoor.walkable(x, z) && canWalk(x, z);
  /** Glide tangentially along the hillside instead of stopping dead on an oblique approach. */
  const slideAlongHill = (ox: number, oz: number, tx: number, tz: number) => {
    const e = 0.25;
    const m = gkOutdoor.flightMargin;
    const gx = m(ox + e, oz) - m(ox - e, oz);
    const gz = m(ox, oz + e) - m(ox, oz - e);
    const gl = Math.hypot(gx, gz);
    if (gl < 1e-9) return null;
    const nx = gx / gl;
    const nz = gz / gl;
    const dx = tx - ox;
    const dz = tz - oz;
    const outward = dx * nx + dz * nz;
    const sx = ox + dx - outward * nx;
    const sz = oz + dz - outward * nz;
    if (gkOutdoor.flightBounds(sx, sz) && Math.hypot(sx - ox, sz - oz) > 1e-9) return { x: sx, z: sz };
    return null;
  };

  const move = (dt: number) => {
    let turn = 0;
    if (keys.has("q") || held.tl) turn += 1;
    if (keys.has("e") || held.tr) turn -= 1;
    if (turn) {
      if (coarse) {
        mobileYaw += turn * TURN * dt;
        applyLook(mobileYaw, mobilePitch);
      } else {
        addYaw(turn * TURN * dt);
      }
    }
    let ix = 0;
    let iz = 0;
    if (keys.has("w") || keys.has("arrowup") || held.f) iz -= 1;
    if (keys.has("s") || keys.has("arrowdown") || held.b) iz += 1;
    if (keys.has("a") || keys.has("arrowleft") || held.l) ix -= 1;
    if (keys.has("d") || keys.has("arrowright") || held.r) ix += 1;
    const mag = Math.hypot(ix, iz);
    if (mag === 0) return;
    const sprinting = sprintActive(sprint, sprintBlocked());
    const step = (WALK * crouchSpeedScale * (sprinting ? SPRINT_MULTIPLIER : 1) * dt * Math.min(1, mag)) / mag;
    const ox = camera.position.x;
    const oz = camera.position.z;
    // Intended displacement in world XZ for the full move, the forward-only part and the strafe-only part.
    const probe = (forward: boolean, strafe: boolean) => {
      camera.position.set(ox, EYE, oz);
      camera.updateMatrixWorld();
      if (forward) controls.moveForward(-iz * step);
      if (strafe) controls.moveRight(ix * step);
      camera.position.y = EYE;
      const d = { x: camera.position.x - ox, z: camera.position.z - oz };
      camera.position.set(ox, EYE, oz);
      return d;
    };
    const full = probe(true, true);
    const fwd = iz !== 0 ? probe(true, false) : { x: 0, z: 0 };
    const str = ix !== 0 ? probe(false, true) : { x: 0, z: 0 };
    // Collision is resolved in sub-steps of at most MOVE_MAX_SUBSTEP so sprinting can never skip through
    // walls, doors, monoliths, desks or the scenic hill toe.
    // GKH-360: at every airborne altitude, the only horizontal barrier is the surrounding hillside.
    // Ground walking keeps all of its normal collisions.
    const freeFlight = isAirborne(flight);
    // An automatic landing over a building or obstacle glides to safe ground; F cancels it.
    if (freeFlight && flight.descending && !flight.fHeld && !safeFlightLanding(ox, oz)) return;
    const res = freeFlight
      ? resolveWalkStep(ox, oz, full.x, full.z, fwd.x, fwd.z, str.x, str.z, {
          canWalk: (x, z) => canMoveAt(flight, x, z, canWalk, gkOutdoor.flightBounds),
          slide: slideAlongHill,
        })
      : resolveWalkStep(ox, oz, full.x, full.z, fwd.x, fwd.z, str.x, str.z, { canWalk, slide: slideMove });
    camera.position.set(res.x, EYE, res.z);
  };

  // ---------------------------------------------------------------------------
  // GKH-392 (Billy t1250u): sit on the outdoor benches.
  // ---------------------------------------------------------------------------
  const outdoorBenches = buildOutdoorBenchRegistry(outdoorPocketBenches);
  const benchHits = buildBenchHitTargets(outdoorBenches, outside.outFrame);
  for (const h of benchHits) scene.add(h);
  const benchRay = new THREE.Raycaster();
  const SIT_REACH = 4.2;
  const SIT_EYE = 1.18;
  const SIT_DUR = 0.35;
  const oframe = outside.outFrame;
  type SeatPose = { x: number; y: number; z: number; yaw: number };
  const seat = {
    phase: "none" as "none" | "sitting" | "seated" | "standing",
    bench: null as OutdoorBench | null,
    t: 0,
    from: { x: 0, y: 0, z: 0, yaw: 0 } as SeatPose,
    to: { x: 0, y: 0, z: 0, yaw: 0 } as SeatPose,
    standSpot: null as { x: number; z: number } | null,
    seatLocal: null as { x: number; z: number } | null,
    lastMs: 0,
    offset: 0,
  };
  const benchPill = document.createElement("button");
  benchPill.type = "button";
  benchPill.className = "prompt bench-pill";
  benchPill.hidden = false;
  const benchPillKey = document.createElement("kbd");
  benchPillKey.className = "prompt-key";
  benchPillKey.textContent = "E";
  const benchPillText = document.createElement("span");
  benchPillText.className = "prompt-text";
  benchPill.append(benchPillKey, benchPillText);
  hall.append(benchPill);
  let benchPillMode: "" | "sit" | "stand" = "";
  let benchPillTarget: OutdoorBench | null = null;
  const setBenchPill = (mode: "" | "sit" | "stand") => {
    if (mode === benchPillMode) return;
    benchPillMode = mode;
    if (!mode) {
      benchPill.classList.remove("is-visible");
      return;
    }
    if (mode === "sit") {
      benchPillKey.hidden = coarse;
      benchPillKey.textContent = "E";
      benchPillText.textContent = coarse ? "Tap to sit" : "/ Click to sit";
      benchPill.classList.remove("is-seated");
    } else {
      benchPillKey.hidden = true;
      benchPillText.textContent = coarse ? "Seated · tap here or move to stand" : "Seated · Move, Space, or E to stand";
      benchPill.classList.add("is-seated");
    }
    benchPill.setAttribute("aria-label", benchPillText.textContent);
    benchPill.classList.add("is-visible");
  };
  benchPill.addEventListener("pointerdown", (e) => e.stopPropagation(), opt);
  benchPill.addEventListener("click", (e) => {
    e.stopPropagation();
    if (benchPillMode === "sit" && benchPillTarget) sitOnBench(benchPillTarget);
    else if (benchPillMode === "stand") standFromBench();
  }, opt);

  const camYawPitch = () => {
    euler.setFromQuaternion(camera.quaternion, "YXZ");
    return { yaw: euler.y, pitch: euler.x };
  };
  const wrapAngle = (a: number) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  const benchUiBlocked = () => isOverlayOpen() || exhibitOpen() || !list.hidden;
  const visitorPoints = (): { x: number; z: number }[] => {
    const pts: { x: number; z: number }[] = [];
    try {
      for (const v of visitors.positions()) pts.push({ x: v[0], z: v[1] });
    } catch { /* ignore */ }
    try {
      for (const v of extraVisitors.info()) if (v.zone === "outdoor") pts.push({ x: v.x, z: v.z });
    } catch { /* ignore */ }
    return pts;
  };
  /** Nearest outdoor bench within reach of the camera (edge distance), or null. */
  const nearestBench = (): { bench: OutdoorBench; d: number } | null => {
    const l = oframe.toLocal(camera.position.x, camera.position.z);
    let best: { bench: OutdoorBench; d: number } | null = null;
    for (const b of outdoorBenches) {
      const d = b.distanceTo(l.x, l.z);
      if (d <= SIT_REACH && (!best || d < best.d)) best = { bench: b, d };
    }
    return best;
  };
  const canOfferSit = () =>
    seat.phase === "none" &&
    !benchUiBlocked() &&
    !isAirborne(flight) &&
    outdoorsAt(camera.position.x, camera.position.z);
  const safeStandSpot = (b: OutdoorBench, offset: number): { x: number; z: number } | null => {
    const s = b.seatAt(offset);
    const ax = -s.fz;
    const az = s.fx;
    const fronts = b.kind === "courtyard" ? [1.25, 1.55, 1.0, 1.9] : [1.2, 1.5, 1.0, 1.85, 2.2];
    const laterals = [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5];
    for (const f of fronts) {
      for (const la of laterals) {
        const lx = s.x + s.fx * f + ax * la;
        const lz = s.z + s.fz * f + az * la;
        if (b.distanceTo(lx, lz) < 0.45) continue;
        const w = oframe.toWorld(lx, lz);
        if (canWalk(w.x, w.z)) return w;
      }
    }
    // Fallback: behind / ends.
    for (const f of [-1.2, -1.6]) {
      for (const la of [0, 1.2, -1.2, 2.0, -2.0]) {
        const lx = s.x + s.fx * f + ax * la;
        const lz = s.z + s.fz * f + az * la;
        if (b.distanceTo(lx, lz) < 0.45) continue;
        const w = oframe.toWorld(lx, lz);
        if (canWalk(w.x, w.z)) return w;
      }
    }
    return null;
  };
  const pickSeatOffset = (b: OutdoorBench): number | null => {
    const ppl = visitorPoints();
    const l = oframe.toLocal(camera.position.x, camera.position.z);
    let best: { o: number; score: number } | null = null;
    for (const o of b.seatOffsets) {
      const s = b.seatAt(o);
      const w = oframe.toWorld(s.x, s.z);
      let nearestPerson = Infinity;
      for (const p of ppl) nearestPerson = Math.min(nearestPerson, Math.hypot(p.x - w.x, p.z - w.z));
      if (nearestPerson < 0.6) continue; // a wooden visitor is sitting / standing right there
      if (!safeStandSpot(b, o)) continue;
      const score = Math.hypot(s.x - l.x, s.z - l.z) + (o === 0 ? -0.3 : 0);
      if (!best || score < best.score) best = { o, score };
    }
    if (best) return best.o;
    // Every spot is taken by a visitor: fall back to the centre if it has a safe exit.
    return safeStandSpot(b, 0) ? 0 : null;
  };
  function sitOnBench(b: OutdoorBench): boolean {
    if (seat.phase !== "none" || benchUiBlocked() || isAirborne(flight)) return false;
    const o = pickSeatOffset(b);
    if (o === null) return false;
    const s = b.seatAt(o);
    // Sit slightly forward of the seat centre so a backrest never reaches the camera.
    const fwd = b.kind === "pocket" ? 0.1 : b.kind === "courtyard" ? 0.04 : 0.06;
    const w = oframe.toWorld(s.x + s.fx * fwd, s.z + s.fz * fwd);
    const fw = oframe.toWorld(s.x + s.fx * (fwd + 1), s.z + s.fz * (fwd + 1));
    const targetYaw = Math.atan2(-(fw.x - w.x), -(fw.z - w.z));
    const cp = camYawPitch();
    seat.phase = "sitting";
    seat.lastMs = performance.now();
    seat.bench = b;
    seat.offset = o;
    seat.t = 0;
    seat.from = { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: cp.yaw };
    seat.to = { x: w.x, y: SIT_EYE, z: w.z, yaw: cp.yaw + wrapAngle(targetYaw - cp.yaw) };
    seat.standSpot = safeStandSpot(b, o);
    seat.seatLocal = { x: s.x, z: s.z };
    keys.clear();
    setBenchPill("");
    return true;
  }
  function standFromBench(): boolean {
    if (seat.phase !== "seated" && seat.phase !== "sitting") return false;
    const b = seat.bench!;
    const spot = safeStandSpot(b, seat.offset) ?? seat.standSpot;
    const cp = camYawPitch();
    seat.phase = "standing";
    seat.lastMs = performance.now();
    seat.t = 0;
    seat.from = { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: cp.yaw };
    const fallback = spot ?? { x: seat.from.x, z: seat.from.z };
    seat.to = { x: fallback.x, y: EYE, z: fallback.z, yaw: cp.yaw };
    keys.delete("e");
    setBenchPill("");
    return true;
  }
  const seatActive = () => seat.phase !== "none";
  const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  /** Called at the end of the frame: drives the sit / stand easing and holds the seated pose. */
  const updateSeat = (dt: number) => {
    if (seat.phase === "sitting" || seat.phase === "standing") {
      // Wall-clock progress so the ~0.35 s ease keeps its timing even on slow frames.
      const nowMs = performance.now();
      // Uncapped wall-clock so the ease still finishes in ~0.35 s when frames are slow.
      seat.t += Math.max(dt, (nowMs - seat.lastMs) / 1000) / SIT_DUR;
      seat.lastMs = nowMs;
      const k = easeInOut(Math.min(1, seat.t));
      const f = seat.from;
      const t = seat.to;
      camera.position.set(f.x + (t.x - f.x) * k, f.y + (t.y - f.y) * k, f.z + (t.z - f.z) * k);
      if (seat.phase === "sitting") {
        const yaw = f.yaw + (t.yaw - f.yaw) * k;
        const cp = camYawPitch();
        applyLook(yaw, cp.pitch * (1 - 0.6 * k));
        mobileYaw = yaw;
        mobilePitch = cp.pitch * (1 - 0.6 * k);
      }
      if (seat.t >= 1) {
        if (seat.phase === "sitting") seat.phase = "seated";
        else {
          seat.phase = "none";
          seat.bench = null;
          eyeY = EYE;
        }
      }
    } else if (seat.phase === "seated") {
      camera.position.set(seat.to.x, SIT_EYE, seat.to.z);
    }
  };
  // Keyboard: E tap sits (E stays the turn-right key when held), and while seated
  // W/A/S/D, arrows, Space, E, Esc or F stand up.
  let eTapPending = false;
  let eTapTimer = 0;
  const STAND_KEYS = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "spacebar"]);
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return;
      const key = event.key.toLowerCase();
      if (seatActive()) {
        if (benchUiBlocked()) return;
        const isE = key === "e";
        const isF = event.code === "KeyF" || key === "f";
        const isEsc = key === "escape";
        if (STAND_KEYS.has(key) || isE || isF || isEsc) {
          if (event.repeat) {
            if (!isEsc) event.preventDefault();
            if (!isEsc) event.stopImmediatePropagation();
            return;
          }
          if (seat.phase === "seated" || seat.phase === "sitting") standFromBench();
          if (!isEsc) {
            event.preventDefault();
            event.stopImmediatePropagation();
          } else {
            // Keep pointer lock: this Escape only stands the visitor up.
            if (document.pointerLockElement) event.preventDefault();
            event.stopImmediatePropagation();
          }
        }
        return;
      }
      if (key === "e" && !event.repeat && canOfferSit() && !promptAction) {
        const nb = nearestBench();
        if (!nb) return;
        // Defer: a quick tap sits, a hold turns right as usual.
        eTapPending = true;
        event.stopImmediatePropagation();
        event.preventDefault();
        window.clearTimeout(eTapTimer);
        eTapTimer = window.setTimeout(() => {
          if (eTapPending) {
            eTapPending = false;
            keys.add("e");
          }
        }, 230);
      }
    },
    { signal: ac.signal, capture: true },
  );
  window.addEventListener(
    "keyup",
    (event) => {
      if (event.key.toLowerCase() !== "e" || !eTapPending) return;
      eTapPending = false;
      window.clearTimeout(eTapTimer);
      if (canOfferSit() && !promptAction) {
        const nb = nearestBench();
        if (nb) sitOnBench(nb.bench);
      }
    },
    { signal: ac.signal, capture: true },
  );
  /** Click / tap on a bench within reach sits down (unless the click lands on an exhibit such as a memorial plaque). */
  const benchClickAt = (nx: number, ny: number): boolean => {
    if (!canOfferSit()) return false;
    benchRay.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hits = benchRay.intersectObjects(benchHits, false);
    if (!hits.length) return false;
    const ex = pickExhibit(benchRay);
    if (ex && ex.distance < hits[0].distance - 0.02) return false;
    const id = hits[0].object.userData.benchId as string;
    const b = outdoorBenches.find((k) => k.id === id);
    if (!b) return false;
    const l = oframe.toLocal(camera.position.x, camera.position.z);
    if (b.distanceTo(l.x, l.z) > SIT_REACH + 0.6) return false;
    return sitOnBench(b);
  };
  const updateBenchPill = () => {
    if (seat.phase === "seated") {
      if (benchUiBlocked()) setBenchPill("");
      else setBenchPill("stand");
      return;
    }
    if (seat.phase !== "none") {
      setBenchPill("");
      return;
    }
    const nb = canOfferSit() && !promptAction ? nearestBench() : null;
    benchPillTarget = nb ? nb.bench : null;
    setBenchPill(nb ? "sit" : "");
  };

  let last = performance.now();
  let promptShownKey = "";
  const setPrompt = (spec: { key: string; text: string; run: () => void } | null) => {
    if (!spec) {
      promptAction = null;
      promptShownKey = "";
      prompt.classList.remove("is-visible");
      return;
    }
    promptAction = spec.run;
    if (spec.key !== promptShownKey) {
      promptShownKey = spec.key;
      const label = coarse ? `Tap to ${spec.text.charAt(0).toLowerCase()}${spec.text.slice(1)}` : spec.text;
      prompt.querySelector<HTMLElement>(".prompt-text")!.textContent = label;
      prompt.setAttribute("aria-label", label);
    }
    prompt.classList.add("is-visible");
  };
  let portraitPaused = false;
  const loop = (now: number) => {
    if (!holder.alive) return;
    if (isMobilePortraitBlocked()) {
      if (!portraitPaused) {
        portraitPaused = true;
        keys.clear();
        for (const k of Object.keys(held) as Hold[]) held[k] = false;
        pad.querySelectorAll(".is-held").forEach((el) => el.classList.remove("is-held"));
        touchPtrs.clear();
        pinchTouches.clear();
        pinching = false;
        lookId = -1;
        dragged = true;
        flightReleaseAll(flight);
        crouchCodes.clear();
      }
      last = now;
      holder.raf = requestAnimationFrame(loop);
      return;
    }
    if (portraitPaused) {
      portraitPaused = false;
      resize();
      last = now;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const hostD = Math.hypot(host.x - camera.position.x, host.z - camera.position.z);
    if (hostD > 6.5) hostPinned = false;
    const hostNear = hostD < 5.6;
    // Walking away from the desk ends the conversation; coming back asks for Enter again.
    if (!hostNear && !hostPinned) hostTalking = false;
    host.update(now / 1000, hostNear || hostPinned, dt);
    if (thanksUntil && now > thanksUntil && !exhibitOpen()) dismissBubble();
    const showBubble = hostTalking && (hostNear || hostPinned) && !hostDismissed && !isOverlayOpen() && !exhibitOpen() && list.hidden;
    if (showBubble) {
      bubblePos.set(host.x, 2.05, host.z).project(camera);
      const inFront = bubblePos.z < 1 && Math.abs(bubblePos.x) < 1.3;
      bubble.hidden = !inFront;
      if (inFront) {
        const bw = hall.clientWidth;
        const bh = hall.clientHeight;
        const half = bubble.offsetWidth / 2 + 12;
        const px = Math.max(half, Math.min(bw - half, ((bubblePos.x + 1) / 2) * bw));
        bubble.style.left = `${px}px`;
        bubble.style.setProperty("--tail", `${Math.max(-bubble.offsetWidth / 2 + 22, Math.min(bubble.offsetWidth / 2 - 22, ((bubblePos.x + 1) / 2) * bw - px))}px`);
        bubble.style.top = `${((1 - bubblePos.y) / 2) * bh}px`;
      }
    } else bubble.hidden = true;
    crouchSpeedScale = updateCrouch(dt);
    if (!isOverlayOpen() && !exhibitOpen() && list.hidden && !seatActive()) move(dt);
    // While seated, Q (and the mobile turn-left pad) still turns the view; E stands up instead.
    if (seat.phase === "seated" && !isOverlayOpen() && !exhibitOpen() && list.hidden && (keys.has("q") || held.tl)) {
      if (coarse) {
        mobileYaw += TURN * dt;
        applyLook(mobileYaw, mobilePitch);
      } else addYaw(TURN * dt);
    }
    // Mobile pad movement while seated stands up.
    if (seat.phase === "seated" && (held.f || held.b || held.l || held.r)) standFromBench();
    if (isAirborne(flight) && flight.descending && !flightUiBlocked()) {
      const landing = glideToLanding(flight, dt, camera.position.x, camera.position.z, safeFlightLanding, gkOutdoor.flightBounds);
      camera.position.x = landing.x;
      camera.position.z = landing.z;
    }
    // GKH-213: stand on the far-side GK Wars bleacher rows / stairs / rear deck.
    const standY = eyeY + gkOutdoor.floorHeight(camera.position.x, camera.position.z);
    {
      const px = camera.position.x;
      const pz = camera.position.z;
      // Keep a level flight path across raised bleachers instead of bobbing with the floor below.
      if (isAirborne(flight) && lastFlightFloor !== null) {
        const floor = gkOutdoor.floorHeight(px, pz);
        const delta = lastFlightFloor - floor;
        if (Math.abs(delta) > 1e-9) {
          const adjusted = flight.alt + delta;
          if (adjusted > 1e-4) flight.alt = Math.min(FLIGHT_MAX_ALT, adjusted);
          else if (flight.descending && safeFlightLanding(px, pz)) {
            flight.alt = 0;
            flight.descending = false;
            flight.landing = null;
          } else flight.alt = 0.01;
        }
      }
      if (flightUiBlocked()) flightReleaseAll(flight);
      const unsafe = isAirborne(flight) && !safeFlightLanding(px, pz);
      stepFlight(flight, dt, standY, overComplexAt(px, pz), !flightUiBlocked() && (isAirborne(flight) || outdoorsAt(px, pz)), unsafe);
      lastFlightFloor = gkOutdoor.floorHeight(px, pz);
      updateFlightHint();
    }
    const flyY = standY + flight.alt;
    if (camera.position.y !== flyY) camera.position.y = flyY;
    if (seatActive()) updateSeat(dt);
    const blocked = isOverlayOpen() || exhibitOpen();
    const year = blocked ? null : nearest(camera, spots);
    const keeperSpot = year ? spots.find((sp) => sp.year === year) : undefined;
    const keeper = year && !(keeperSpot && occludedFrom(camera.position, promptPt.set(keeperSpot.x, 1.7, keeperSpot.z))) ? findKeeper(year) : undefined;
    const seen = (p: Pt, y = 1.4) => !occludedFrom(camera.position, promptPt.set(p.x, y, p.z));
    const dMap = Math.hypot(mapSpot.x - camera.position.x, mapSpot.z - camera.position.z);
    const dChamp = Math.hypot(champSpot.x - camera.position.x, champSpot.z - camera.position.z);
    const nearMap = !blocked && dMap < 4.6 && facing(camera, mapSpot) && seen(mapSpot, 1.9);
    const blockedAll = blocked || !list.hidden;
    type PromptSpec = { key: string; text: string; run: () => void };
    let spec: PromptSpec | null = null;
    if (blockedAll) spec = null;
    else if (keeper) spec = { key: `keeper-${year}`, text: `View ${keeper.name}`, run: () => openKeeper(keeper.year) };
    else if (nearMap) spec = { key: "map", text: "Open the World Map", run: () => openMap() };
    else if (!blocked && dChamp < 5.2 && facing(camera, champSpot) && seen(champSpot, 1.9)) spec = { key: "champ", text: "Open Champions", run: () => openChampions("wwc") };
    else if (!blocked && shopBookSpots && shopWalkable(camera.position.x, camera.position.z) && shopBookAction()) {
      const act = shopBookAction();
      spec =
        act === "mascot"
          ? {
              key: "shopMascotPin-" + (shopMascotId() ?? ""),
              text: "View Mascot Pin",
              run: () => {
                shopBookRay.setFromCamera(shopBookCentre, camera);
                const h = pickExhibit(shopBookRay);
                if (h) {
                  enter.classList.add("is-hidden");
                  shopItemFocus.enter(h.object, h.point);
                }
              },
            }
          : act === "gkhof"
          ? { key: "shopGkhofBook", text: "Open the GKHOF Book", run: () => openGkhofBook() }
          : { key: "shopCollegeBook", text: "Open College Encyclopedia", run: () => openCollegeBook() };
    }
    else if (!blocked && !coarse && controls.isLocked && (() => {
      // Crosshair on the hanging cursive search sign in the library bookcase.
      shopBookRay.setFromCamera(shopBookCentre, camera);
      const h = pickExhibit(shopBookRay);
      return !!h && h.object.userData.exhibit === "librarySearch" && h.distance < 4.5;
    })()) spec = { key: "librarySearch", text: "Search the Hall of Fame", run: () => { enter.classList.add("is-hidden"); openLibrarySearch(); } };
    else if (!blocked && (() => {
      const bc = library.bookcase;
      const dx = camera.position.x - bc.centerWorld.x;
      const dz = camera.position.z - bc.centerWorld.z;
      const perp = dx * bc.normalWorld.x + dz * bc.normalWorld.z;
      const along = dx * bc.rightWorld.x + dz * bc.rightWorld.z;
      if (perp < 0.25 || perp > 3.2 || Math.abs(along) > bc.totalW / 2 + 0.45) return false;
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      return fwd.x * -bc.normalWorld.x + fwd.z * -bc.normalWorld.z > 0.42;
    })()) spec = { key: "shelves", text: "Browse Research Library", run: () => { enter.classList.add("is-hidden"); bookcaseBrowser.enter(); } };
    else if (!blocked && Math.hypot(rotundaCaseInfo.center.x - camera.position.x, rotundaCaseInfo.center.z - camera.position.z) < 3.3 && facing(camera, rotundaCaseInfo.center) && seen(rotundaCaseInfo.center, 1.1)) spec = { key: "glassCase", text: "Look into the Glass Case", run: () => { enter.classList.add("is-hidden"); glassCaseFocus.enter(); } };
    else if (!blocked && Math.hypot(library.spots.cabinets.x - camera.position.x, library.spots.cabinets.z - camera.position.z) < 3.4 && facing(camera, library.spots.cabinets) && seen(library.spots.cabinets)) spec = { key: "cabinets", text: "Open Match Archives", run: () => openIntlSoccer() };
    else if (!blocked && Math.hypot(library.chalkboardSpot.x - camera.position.x, library.chalkboardSpot.z - camera.position.z) < 4.2 && facing(camera, library.chalkboardSpot) && seen(library.chalkboardSpot, 2.2)) spec = { key: "chalkboards", text: "Study Chalkboards", run: () => openChalkboardInspect(0) };
    else if (!blocked && Math.hypot(foundationsSpot.x - camera.position.x, foundationsSpot.z - camera.position.z) < 4.2 && facing(camera, foundationsSpot) && seen(foundationsSpot, 1.74)) spec = { key: "foundations", text: "Read Dick, Kerr Ladies", run: () => openFoundations() };
    else if (!blocked && Math.hypot(library.titleIxSpot.x - camera.position.x, library.titleIxSpot.z - camera.position.z) < 3.2 && facing(camera, library.titleIxSpot) && seen(library.titleIxSpot, 1.76)) spec = { key: "titleIx", text: "Read Title IX", run: () => openMilestonePoster("titleIx") };
    else if (!blocked && Math.hypot(library.dallasStingSpot.x - camera.position.x, library.dallasStingSpot.z - camera.position.z) < 3.2 && facing(camera, library.dallasStingSpot) && seen(library.dallasStingSpot, 1.76)) spec = { key: "dallasSting", text: "Read Dallas Sting", run: () => openMilestonePoster("dallasSting") };
    else if (!blocked && Math.hypot(library.pre1991PosterSpot.x - camera.position.x, library.pre1991PosterSpot.z - camera.position.z) < 3.6 && facing(camera, library.pre1991PosterSpot) && seen(library.pre1991PosterSpot, 1.62)) spec = { key: "pre1991", text: "Open 1991 Pathway", run: () => openPre1991Overlay(0) };
    else if (!blocked && Math.hypot(library.spots.computers.x - camera.position.x, library.spots.computers.z - camera.position.z) < 3.4 && facing(camera, library.spots.computers) && seen(library.spots.computers)) spec = { key: "computers", text: "Open Today's Stars", run: () => openStars(0) };
    else if (!blocked && Math.hypot(gkOutdoor.organizerPos.x - camera.position.x, gkOutdoor.organizerPos.z - camera.position.z) < 4.8 && facing(camera, gkOutdoor.organizerPos, 0.35)) spec = { key: "gkWars", text: "Play Goalkeeper Wars", run: () => openGkWars() };
    else if (!blocked) {
      let bestMono: (typeof archive.monolithSpots)[number] | null = null;
      let bestMonoD = 4.2;
      for (const ms of archive.monolithSpots) {
        const d = Math.hypot(ms.x - camera.position.x, ms.z - camera.position.z);
        if (d < bestMonoD && facing(camera, ms, 0.55) && seen(ms, 1.45)) {
          bestMonoD = d;
          bestMono = ms;
        }
      }
      if (bestMono) spec = { key: "archiveMono-" + bestMono.id, text: "Read " + bestMono.title, run: () => openArchiveMonolith(bestMono!.id) };
      else {
        let bestR1: (typeof archive.room1Spots)[number] | null = null;
        let bestR1D = 3.4;
        for (const rs of archive.room1Spots) {
          const d = Math.hypot(rs.x - camera.position.x, rs.z - camera.position.z);
          if (d < bestR1D && facing(camera, rs, 0.45) && seen(rs, 1.35)) {
            bestR1D = d;
            bestR1 = rs;
          }
        }
        if (bestR1) spec = { key: "r1-" + bestR1.id, text: (bestR1.tab === "book" ? "Read " : "Explore ") + bestR1.title, run: () => { if (bestR1!.tab === "book") openRoom1Book(); else openArchiveRoom1(bestR1!.tab, bestR1!.league); } };
        else {
          let bestR2: (typeof archive.room2Spots)[number] | null = null;
          let bestR2D = 3.2;
          for (const rs of archive.room2Spots) {
            const d = Math.hypot(rs.x - camera.position.x, rs.z - camera.position.z);
            if (d < bestR2D && facing(camera, rs, 0.5) && seen(rs, 1.35)) {
              bestR2D = d;
              bestR2 = rs;
            }
          }
          if (bestR2) {
            const chosen = bestR2;
            spec = {
              key: "r2-" + chosen.id,
              text: "Explore " + chosen.title,
              run: () => openArchiveRoom2Map({ region: chosen.panelId ?? "all", state: chosen.state }),
            };
          } else {
            let bestR3: (typeof archive.room3Spots)[number] | null = null;
            let bestR3D = Infinity;
            for (const rs of archive.room3Spots) {
              const d = Math.hypot(rs.x - camera.position.x, rs.z - camera.position.z);
              if (d < rs.radius && d < bestR3D && facing(camera, rs, 0.45) && seen(rs, rs.y)) {
                bestR3D = d;
                bestR3 = rs;
              }
            }
            if (bestR3) spec = { key: "archiveR3-" + bestR3.id, text: bestR3.label, run: () => openArchiveRoom3Modal({ target: bestR3!.target, themeId: bestR3!.themeId, division: bestR3!.division }) };
            else {
              let bestR4: (typeof archive.room4Spots)[number] | null = null;
              let bestR4D = 3.2;
              for (const rs of archive.room4Spots) {
                const d = Math.hypot(rs.x - camera.position.x, rs.z - camera.position.z);
                if (d < bestR4D && facing(camera, rs, 0.5) && seen(rs, 1.35)) {
                  bestR4D = d;
                  bestR4 = rs;
                }
              }
              if (bestR4) {
                if (bestR4.kind === "playable") {
                  spec = { key: "r4-" + bestR4.id, text: "Play: " + bestR4.title, run: () => openArchiveRoom4GamePlayable() };
                } else if (bestR4.kind === "ledger") {
                  spec = { key: "r4-" + bestR4.id, text: "Explore " + bestR4.title, run: () => openArchiveRoom4Ledger(bestR4!.panelIndex) };
                } else if (bestR4.rank) {
                  const r = bestR4.rank;
                  spec = { key: "r4-" + bestR4.id, text: "Read " + bestR4.title, run: () => openArchiveRoom4Game(r) };
                }
              }
            }
          }
        }
      }
    }
    else if (
      !blocked &&
      !hostTalking &&
      bubble.hidden &&
      hostD < HOST_TALK_RANGE &&
      facing(camera, host, HOST_TALK_DOT) &&
      !occludedFrom(camera.position, promptPt.set(host.x, 1.3, host.z))
    )
      spec = { key: "host", text: "Speak with the host", run: () => startHostTalk() };
    setPrompt(spec);
    updateBenchPill();
    hostPromptOn = !!spec && spec.key === "host";
    prompt.classList.toggle("is-host-talk", hostPromptOn);
    updateXZoom(dt);
    outsideUpdate(now / 1000);
    // GKH-200: the pitch-side referee walks to midfield (off the touchline) while a match is in play.
    gkOutdoor.setMatch(gkMatch.isInPlay(), gkMatch.isInPlay() ? gkMatch.ballOutdoorLocal() : null);
    gkOutdoor.update(now / 1000, camera.position);
    // GKH-214: player nameplates only show outdoors near the pitch; hidden inside the HOF / far away.
    gkMatch.updateNameplateVisibility(camera.position.x, camera.position.z);
    const liveMatch = isGkWarsLiveMatch();
    const browsingBooks = bookcaseBrowser.isActive() || glassCaseFocus.isActive();
    glassCaseFocus.update(dt);
    shopItemFocus.update(dt);
    keysEl.style.visibility = liveMatch || browsingBooks ? "hidden" : "";
    pad.style.visibility = liveMatch || browsingBooks ? "hidden" : "";
    bookcaseBrowser.update(dt, now / 1000);
    if (liveMatch) {
      gkMatch.update(dt, now / 1000);
    }
    if (gkCrowd.isActive()) {
      gkCrowd.update(dt, now / 1000, gkMatch.getCrowdFieldState(dt));
    }
    visitors.update(now / 1000, dt);
    extraVisitors.update(now / 1000, dt);
    archiveVisitors.update(now / 1000, dt);
    archive.update(dt, camera.position);
    library.update(now / 1000, camera.position.x, camera.position.z);
    if (IS_MOBILE_TIER) updateMobileRooms(camera.position.x, camera.position.z);
    if (IS_MOBILE_TIER) prepareMobileScene(renderer, scene, camera);
    renderer.render(scene, camera);
    holder.raf = requestAnimationFrame(loop);
  };
  // Exterior walls clean-up + Option 2 brick & cream finishes (runs once, before the first frame).
  shrinkSceneCanvasTextures(scene);
  if (IS_MOBILE_TIER) {
    window.setTimeout(() => { if (holder.alive) shrinkSceneCanvasTextures(scene); }, 4000);
  }
  if (IS_MOBILE_TIER) {
    registerPackableGroup("research-library", scene.getObjectByName("research-library"));
    registerPackableGroup("entranceGiftShop", scene.getObjectByName("entranceGiftShop"));
    // Build/pack rooms for the spawn position before the first frame.
    updateMobileRooms(camera.position.x, camera.position.z);
    beginMobileCanvasCompression(scene, 250);
  }
  reportBuildProgress(1);
  applyExteriorOption2(scene);
  // Exterior roofline Option 3: lower dark-bronze fascia + walnut strip, raised sign tablet (Billy t896u).
  applyOption3Roofline(scene);
  applyCleanRoof(scene);
  installRoofOcclusion(renderer, scene);
  // Alleyway easter eggs: glove drying line and stone 1992 Backpass Law memorial (GKH-378, Billy t1213u).
  const alleyMockup = buildAlleyEasterEggs(scene);
  adopt(alleyMockup, garbage);
  holder.raf = requestAnimationFrame(loop);
  {
    (window as unknown as { __hall: unknown }).__hall = {
      alleyMockup,
      frameAt,
      set: (x: number, z: number, yaw: number) => {
        camera.position.set(x, EYE, z);
        mobileYaw = yaw;
        applyLook(yaw, 0);
      },
      pos: () => [camera.position.x, camera.position.z],
      pitch: (pt: number, y: number) => { applyLook(mobileYaw, pt); camera.position.y = y; },
      scene,
      cam: camera,
      fov: () => camera.fov,
      fovRange: () => [MIN_FOV, DEFAULT_FOV, MAX_FOV],
      xZoom: () => ({ held: xZoomHeld, target: fovTarget }),
      crouch: () => ({ held: crouchCodes.size > 0, eyeY, standing: EYE, crouched: CROUCH_EYE }),
      flight: () => ({ alt: flight.alt, airborne: isAirborne(flight), fHeld: flight.fHeld, descending: flight.descending, y: camera.position.y, outdoors: outdoorsAt(camera.position.x, camera.position.z), overComplex: overComplexAt(camera.position.x, camera.position.z) }),
      spots: { champSpot, starsSpot, foundationsSpot, mapSpot, muralSpots, titleIxSpot: library.titleIxSpot, dallasStingSpot: library.dallasStingSpot, gkOrganizer: gkOutdoor.organizerPos },
      gkWars: { open: openGkWars, outFrame: outside.outFrame, walkable: gkOutdoor.walkable, crowd: gkCrowd },
      click: () => openAt(0, 0),
      cove: layout.branches[0],
      library,
      bookcaseBrowser,
      glassCaseFocus,
      shopItemFocus,
      rotundaCase: rotundaCaseInfo,
      openStars,
      lectern,
      guestBook,
      visitors: () => visitors.positions(),
      extraVisitors,
      archiveVisitors,
      benches: {
        list: () =>
          outdoorBenches.map((b) => {
            const w = oframe.toWorld(b.lx, b.lz);
            const f = oframe.toWorld(b.lx + b.fx, b.lz + b.fz);
            const l = oframe.toLocal(camera.position.x, camera.position.z);
            return {
              id: b.id, kind: b.kind, label: b.label, local: [b.lx, b.lz], world: [w.x, w.z],
              facing: [f.x - w.x, f.z - w.z], seatTop: b.seatTop, collision: b.collision,
              distance: b.distanceTo(l.x, l.z), stand: safeStandSpot(b, 0),
            };
          }),
        sit: (id?: string) => {
          const b = id ? outdoorBenches.find((k) => k.id === id) : nearestBench()?.bench;
          return b ? sitOnBench(b) : false;
        },
        stand: () => standFromBench(),
        seated: () => seat.phase === "seated" || seat.phase === "sitting",
        state: () => ({ phase: seat.phase, bench: seat.bench?.id ?? null, offset: seat.offset, pill: benchPillMode, y: camera.position.y, yaw: camYawPitch().yaw, pitch: camYawPitch().pitch }),
        walkable: (x: number, z: number) => canWalk(x, z),
        outdoors: () => outdoorsAt(camera.position.x, camera.position.z),
      },
    };
  }

  let disposed = false;
  holder.destroy = () => {
    disposed = true;
    ac.abort();
    bookcaseBrowser.destroy();
    if (activeBookcaseBrowser === bookcaseBrowser) activeBookcaseBrowser = null;
    glassCaseFocus.destroy();
    if (activeGlassCaseFocus === glassCaseFocus) activeGlassCaseFocus = null;
    shopItemFocus.destroy();
    if (activeShopItemFocus === shopItemFocus) activeShopItemFocus = null;
    controls.dispose();
    garbage.geos.forEach((geo) => geo.dispose());
    garbage.mats.forEach((mat) => mat.dispose());
    garbage.maps.forEach((map) => map.dispose());
    renderer.dispose();
  };

  const loader = new THREE.TextureLoader();
  for (const spot of spots) {
    const mesh = pickables.find((obj) => obj.userData.year === spot.year) as THREE.Mesh | undefined;
    const mat = mesh?.material as THREE.MeshBasicMaterial | undefined;
    if (!mat) continue;
    void loadCutoutTexture(cardFile(spot.year), renderer.capabilities.getMaxAnisotropy()).then((tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      applyCutout(mat, tex);
      garbage.maps.add(tex);
    });
  }
}

function chevron(dir: "up" | "down" | "left" | "right"): string {
  const d = {
    up: "M8 21 L16 11 L24 21",
    down: "M8 11 L16 21 L24 11",
    left: "M21 8 L11 16 L21 24",
    right: "M11 8 L21 16 L11 24",
  }[dir];
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function arc(dir: "left" | "right"): string {
  const path = dir === "left" ? "M23 23c-7 3-13-1-13-8 0-5 4-8 9-8" : "M9 23c7 3 13-1 13-8 0-5-4-8-9-8";
  const head = dir === "left" ? "M16 5 L21 9 L14 10" : "M16 5 L11 9 L18 10";
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="${head}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function centerPath(s: number): Pt {
  return {
    x: 8.4 * Math.sin(s / 15.5) + 2.6 * Math.sin(s / 7.4),
    z: -s,
  };
}

function derivPath(s: number): { tx: number; tz: number; lx: number; lz: number } {
  const dx = (8.4 / 15.5) * Math.cos(s / 15.5) + (2.6 / 7.4) * Math.cos(s / 7.4);
  const dz = -1;
  const len = Math.hypot(dx, dz) || 1;
  const tx = dx / len;
  const tz = dz / len;
  return { tx, tz, lx: tz, lz: -tx };
}

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function baseHalf(s: number): number {
  if (s <= 4.5) return 5.35;
  if (s >= 9.2) return 2.38;
  return 5.35 + (2.38 - 5.35) * smoothstep((s - 4.5) / (9.2 - 4.5));
}

/**
 * Left lobby wall widening past the Museum Shop. The original cosine bump ran s 5.46..9.50 and
 * curved back into the corridor right behind Annie Hastie's plaque (1990, s = 9.6), so the
 * plaque's back sat up to ~0.32 m off the wall on its Golden Gloves side and the wall cut into
 * the plaque on the other. From s = 8.6 the bump now eases (over 0.3 m) onto a straight-in-s
 * taper that carries the widened Pioneers wall on to the s = 10.5 shell ring, past Hastie's plaque, and meets
 * the corridor width there, before the next (1991) plaque.
 */
const LOBBY_WIDEN_HOLD_S = 8.6;
const LOBBY_WIDEN_END_S = 10.5;
const LOBBY_WIDEN_BLEND = 0.3;
function lobbyWiden(s: number): number {
  const bump = (q: number) => {
    if (!(q > 5.46 && q < 9.5)) return 0;
    const mid = (5.46 + 9.5) / 2;
    const w = (9.5 - 5.46) / 2;
    const c = Math.cos((((q - mid) / w) * Math.PI) / 2);
    return 2.55 * c * c;
  };
  if (s <= LOBBY_WIDEN_HOLD_S) return bump(s);
  if (s >= LOBBY_WIDEN_END_S) return 0;
  const e0 = bump(LOBBY_WIDEN_HOLD_S);
  const lin = e0 * (1 - (s - LOBBY_WIDEN_HOLD_S) / (LOBBY_WIDEN_END_S - LOBBY_WIDEN_HOLD_S));
  const w1 = smoothstep((s - LOBBY_WIDEN_HOLD_S) / LOBBY_WIDEN_BLEND);
  return bump(s) * (1 - w1) + lin * w1;
}

function halfFor(s: number, side: 1 | -1): number {
  let h = baseHalf(s);
  // Widen the left corridor wall outward past the Museum Shop (s = 5.46..9.50) to create
  // a spacious gallery entry lane around the freestanding Foundations feature wall.
  if (side === 1) h += lobbyWiden(s);
  for (const bay of ALCOVE_BAYS) {
    if (bay.side !== side) continue;
    const mid = (bay.s0 + bay.s1) / 2;
    const w = (bay.s1 - bay.s0) / 2;
    const d = (s - mid) / w;
    if (Math.abs(d) >= 1) continue;
    const c = Math.cos((d * Math.PI) / 2);
    h += bay.extra * c * c;
  }
  return h;
}

function frameAt(s: number): Frame {
  const p = centerPath(s);
  const d = derivPath(s);
  const hL = halfFor(s, 1);
  const hR = halfFor(s, -1);
  return {
    s,
    x: p.x,
    z: p.z,
    ...d,
    hL,
    hR,
    left: { x: p.x + d.lx * hL, z: p.z + d.lz * hL },
    right: { x: p.x - d.lx * hR, z: p.z - d.lz * hR },
  };
}

function mouthOpen(side: 1 | -1, s: number): boolean {
  return FUTURE_BRANCHES.some((br) => br.side === side && Math.abs(s - br.s) < br.mouth);
}

function cardBlocked(side: 1 | -1, s: number): boolean {
  for (const bay of ALCOVE_BAYS) {
    if (bay.side === side && s >= bay.s0 - 0.45 && s <= bay.s1 + 0.7) return true;
  }
  for (const br of FUTURE_BRANCHES) {
    if (br.side === side && Math.abs(s - br.s) <= br.mouth + 0.85) return true;
  }
  return false;
}

function blockEnd(side: 1 | -1, s: number): number {
  let end = s;
  for (const bay of ALCOVE_BAYS) {
    if (bay.side === side && s >= bay.s0 - 0.45 && s <= bay.s1 + 0.7) end = Math.max(end, bay.s1 + 0.7);
  }
  for (const br of FUTURE_BRANCHES) {
    if (br.side === side && Math.abs(s - br.s) <= br.mouth + 0.85) end = Math.max(end, br.s + br.mouth + 0.85);
  }
  return end;
}

type ArcRow = { s: number; arc: number };

function arcTable(endS: number): ArcRow[] {
  const rows: ArcRow[] = [];
  let arc = 0;
  let prev = centerPath(0);
  for (let s = 0; s <= endS + 1e-6; s += 0.15) {
    const clamped = Math.min(s, endS);
    const p = centerPath(clamped);
    if (rows.length) arc += Math.hypot(p.x - prev.x, p.z - prev.z);
    rows.push({ s: clamped, arc });
    prev = p;
    if (clamped >= endS) break;
  }
  return rows;
}

function sAtArc(rows: ArcRow[], target: number): number {
  if (target <= 0) return rows[0].s;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].arc >= target) {
      const span = rows[i].arc - rows[i - 1].arc || 1;
      const t = (target - rows[i - 1].arc) / span;
      return rows[i - 1].s + (rows[i].s - rows[i - 1].s) * t;
    }
  }
  return rows[rows.length - 1].s;
}

function arcAtS(rows: ArcRow[], s: number): number {
  if (s <= rows[0].s) return rows[0].arc;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].s >= s) {
      const span = rows[i].s - rows[i - 1].s || 1;
      const t = (s - rows[i - 1].s) / span;
      return rows[i - 1].arc + (rows[i].arc - rows[i - 1].arc) * t;
    }
  }
  return rows[rows.length - 1].arc;
}

const rotundaCards: number[] = [];
type CardSpot = { year: number; era: boolean; s: number; side: 1 | -1 };

function buildLayout(): { main: Ring[]; branches: Ring[][]; mainCol: ColPt[]; branchCols: ColPt[][]; cards: CardSpot[]; endS: number } {
  const rows = arcTable(120);
  const pitch = CARD_W + FRAME_GAP;
  const keepers = [...inductees].sort((a, b) => a.year - b.year);
  const cards: CardSpot[] = [];
  rotundaCards.length = 0;
  // One wall, in chronological order: every portrait hangs on the left wall,
  // skipping the statue alcove. Nothing alternates between the two walls.
  const side: 1 | -1 = 1;
  let arc = arcAtS(rows, FIRST_CARD_S);
  for (const keeper of keepers) {
    let s = sAtArc(rows, arc);
    if (cardBlocked(side, s)) {
      s = blockEnd(side, s);
      arc = arcAtS(rows, s);
    }
    if (keeper.year >= 2010) {
      rotundaCards.push(keeper.year);
      continue;
    }
    cards.push({ year: keeper.year, era: ERAS.some((item) => item.year === keeper.year), s, side });
    arc += pitch;
  }
  // Card spacing steps evenly along the hall centre line, but the widened Pioneers wall
  // tapers back toward the corridor between Hastie (1990) and Seghetti (1991), so that
  // stretch of wall is longer than the centre line: Seghetti sat ~0.17 m closer to Kjems
  // (1992) than to Hastie. Centre Seghetti on the left wall between her two neighbours,
  // measuring along the wall itself. Only her position changes.
  {
    const hastie = cards.find((c) => c.year === 1990);
    const seghetti = cards.find((c) => c.year === 1991);
    const kjems = cards.find((c) => c.year === 1992);
    if (hastie && seghetti && kjems) {
      const wallAt = (q: number): Pt => frameAt(q).left;
      const wallLen = (a: number, b: number): number => {
        let len = 0;
        let prev = wallAt(a);
        const n = 200;
        for (let i = 1; i <= n; i++) {
          const p = wallAt(a + ((b - a) * i) / n);
          len += Math.hypot(p.x - prev.x, p.z - prev.z);
          prev = p;
        }
        return len;
      };
      let lo = hastie.s;
      let hi = kjems.s;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (wallLen(hastie.s, mid) < wallLen(mid, kjems.s)) lo = mid;
        else hi = mid;
      }
      seghetti.s = (lo + hi) / 2;
    }
  }
  // 2000s wall (left corridor wall from the Golden Gloves alcove's far edge to the rotunda
  // corner): the portraits were stepped at the fixed centre-line pitch, which left ~2.8 m of
  // bare wall between Silke Rottenberg (2009) and the corner. Keep Leslie King (2000) and the
  // "2000" letters where they are, and spread 2001-2009 evenly along the wall itself so the
  // wall distance from Rottenberg's centre to the corner equals the distance from the alcove
  // edge to King's centre, with equal gaps between neighbouring plaques. Only 2001-2009 move.
  {
    const decade = cards.filter((c) => c.year >= 2000 && c.year <= 2009).sort((a, b) => a.year - b.year);
    if (decade.length >= 3) {
      const wallAt = (q: number): Pt => frameAt(q).left;
      const wallLen = (a: number, b: number): number => {
        let len = 0;
        let prev = wallAt(a);
        const n = 400;
        for (let i = 1; i <= n; i++) {
          const p = wallAt(a + ((b - a) * i) / n);
          len += Math.hypot(p.x - prev.x, p.z - prev.z);
          prev = p;
        }
        return len;
      };
      const sectionStart = 35.38; // portrait band resumes just past the Golden Gloves mural
      const cornerS = Math.floor((ROT_S + 0.6) / RING_STEP + 1e-6) * RING_STEP; // last left-wall ring, 57.96
      const first = decade[0];
      const lead = wallLen(sectionStart, first.s);
      const pitch = (wallLen(first.s, cornerS) - lead) / (decade.length - 1);
      for (let i = 1; i < decade.length; i++) {
        const target = i * pitch;
        let lo = first.s;
        let hi = cornerS;
        for (let k = 0; k < 60; k++) {
          const mid = (lo + hi) / 2;
          if (wallLen(first.s, mid) < target) lo = mid;
          else hi = mid;
        }
        decade[i].s = (lo + hi) / 2;
      }
    }
  }
  const endS = ROT_S + 0.6;
  const main = sampleMain(endS);
  const branches = FUTURE_BRANCHES.map((br) => sampleBranch(br));
  return {
    main,
    branches,
    mainCol: main.map(toCol),
    branchCols: branches.map((rings) => rings.map(toCol)),
    cards,
    endS,
  };
}

function toCol(ring: Ring): ColPt {
  return {
    x: ring.x,
    z: ring.z,
    tx: ring.tx,
    tz: ring.tz,
    lx: ring.lx,
    lz: ring.lz,
    hL: ring.hL,
    hR: ring.hR,
  };
}

function sampleMain(endS: number): Ring[] {
  const rings: Ring[] = [];
  for (let k = ENTRANCE_RING_K; ; k++) {
    const rawS = k * RING_STEP;
    const s = Math.min(rawS, endS);
    const frame = frameAt(s);
    rings.push({ ...frame, openL: mouthOpen(1, frame.s), openR: mouthOpen(-1, frame.s) });
    if (rawS >= endS - 1e-6) break;
  }
  return rings;
}

function sampleBranch(br: (typeof FUTURE_BRANCHES)[number]): Ring[] {
  const at = (s: number, side: 1 | -1): Pt => {
    const frame = frameAt(s);
    return side === 1 ? frame.left : frame.right;
  };
  const jambA = at(br.s - br.mouth, br.side);
  const jambB = at(br.s + br.mouth, br.side);
  const door = frameAt(br.s);
  const dirx = door.tx * Math.cos(br.turn) + door.lx * Math.sin(br.turn);
  const dirz = door.tz * Math.cos(br.turn) + door.lz * Math.sin(br.turn);
  const len = Math.hypot(dirx, dirz) || 1;
  const tx = dirx / len;
  const tz = dirz / len;
  const lx = tz;
  const lz = -tx;
  const mid = { x: (jambA.x + jambB.x) / 2, z: (jambA.z + jambB.z) / 2 };
  const score = (p: Pt) => (p.x - mid.x) * lx + (p.z - mid.z) * lz;
  const left0 = score(jambA) >= score(jambB) ? jambA : jambB;
  const right0 = left0 === jambA ? jambB : jambA;
  // The cove leaves the main wall at a shallow angle, so the jamb-to-jamb line is
  // not perpendicular to the cove axis. Build the side walls by sliding each jamb
  // straight along the cove axis; using perpendicular cross-sections made the first
  // segment on one side run backwards into the hall and left a gap at the corner.
  const half = Math.hypot(left0.x - right0.x, left0.z - right0.z) / 2;
  const rings: Ring[] = [];
  const push = (dist: number, left: Pt, right: Pt, cx: number, cz: number) => {
    rings.push({
      s: dist,
      x: cx,
      z: cz,
      tx,
      tz,
      lx,
      lz,
      hL: half,
      hR: half,
      left,
      right,
      openL: false,
      openR: false,
    });
  };
  const back = 1.25;
  push(-back, { x: left0.x - tx * back, z: left0.z - tz * back }, { x: right0.x - tx * back, z: right0.z - tz * back }, mid.x - tx * back, mid.z - tz * back);
  push(0, left0, right0, mid.x, mid.z);
  for (let d = 0.48; d <= br.length + 1e-6; d += 0.48) {
    const dist = Math.min(d, br.length);
    const cx = mid.x + tx * dist;
    const cz = mid.z + tz * dist;
    push(dist, { x: cx + lx * half, z: cz + lz * half }, { x: cx - lx * half, z: cz - lz * half }, cx, cz);
    if (dist >= br.length) break;
  }
  // On the acute-corner side the first perpendicular cross-section lands behind the
  // jamb, so that side wall ran backwards into the hall and left a gap at the corner
  // by the map. Slide that side outward so it runs straight out from its jamb.
  for (const key of ["left", "right"] as const) {
    const jamb = rings[1][key];
    const first = rings[2][key];
    const along = (first.x - jamb.x) * tx + (first.z - jamb.z) * tz;
    if (along >= -0.01) continue;
    const latJ = jamb.x * lx + jamb.z * lz;
    const latF = first.x * lx + first.z * lz;
    const shift = latJ - latF;
    for (let k = 2; k < rings.length; k++) {
      rings[k][key] = { x: rings[k][key].x + lx * shift, z: rings[k][key].z + lz * shift };
    }
  }
  // Even after that slide, the first cross-section or two on the acute side can sit
  // behind the jamb along the cove axis, so the wall doubled back into the hall.
  // Pin those points to the jamb; the side wall then starts at the jamb and runs out.
  for (const key of ["left", "right"] as const) {
    const jamb = rings[1][key];
    for (let k = 2; k < rings.length; k++) {
      const p = rings[k][key];
      const along = (p.x - jamb.x) * tx + (p.z - jamb.z) * tz;
      if (along < 0.02) rings[k][key] = { x: jamb.x, z: jamb.z };
      else break;
    }
  }
  return rings;
}


/**
 * Faint seamless matte plaster / fine limestone grain for the gallery walls.
 * Periodic sine sums keep it tileable; values sit just under white so the
 * multiplier only dips the wall tone by a few percent. Linear (no colour decode).
 */
let plasterTex: THREE.Texture | null = null;
function wallPlasterTexture(): THREE.Texture {
  if (plasterTex) return plasterTex;
  const N = 512;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const g = cv.getContext("2d")!;
  const img = g.createImageData(N, N);
  const rand = rng(20261217);
  type Wave = { fx: number; fy: number; a: number; p: number };
  const waves: Wave[] = [];
  // Broad trowel clouds (low frequency), mid mottling, fine grain.
  const bands: [number, number, number][] = [
    [1, 4, 1.0],
    [5, 14, 0.45],
    [16, 48, 0.16],
  ];
  for (const [lo, hi, amp] of bands) {
    for (let k = 0; k < 26; k++) {
      const fx = Math.round((rand() * 2 - 1) * hi);
      const fy = Math.round((rand() * 2 - 1) * hi);
      if (Math.max(Math.abs(fx), Math.abs(fy)) < lo) continue;
      waves.push({ fx, fy, a: amp * (0.5 + rand()), p: rand() * Math.PI * 2 });
    }
  }
  const field = new Float32Array(N * N);
  let mn = Infinity;
  let mx = -Infinity;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let v = 0;
      for (const w of waves) v += w.a * Math.sin((2 * Math.PI * (w.fx * x + w.fy * y)) / N + w.p);
      field[y * N + x] = v;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
  }
  const span = mx - mn || 1;
  for (let i = 0; i < N * N; i++) {
    const t = (field[i] - mn) / span; // 0..1
    // Very fine speckle for limestone grain.
    const speck = (rand() - 0.5) * 0.25;
    const v = Math.round(255 * (1 - PLASTER_DEPTH * (1 - t) - 0.012 * Math.max(0, speck)));
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  plasterTex = tex;
  return tex;
}
/** Maximum darkening from the plaster texture (fraction of the wall tone). */
const PLASTER_DEPTH = 0.07;
/** Metres of wall per texture tile. */
const PLASTER_TILE = 2.6;

/**
 * Multiply a wall material by the faint plaster texture, projected from world
 * position (triplanar blend on the wall normal) so no UVs are needed and the
 * grain keeps a constant scale on straight, curved and round walls.
 */
function applyWallPlaster<M extends THREE.Material>(mat: M): M {
  const tex = wallPlasterTexture();
  if (IS_MOBILE_TIER) mat.userData.mobilePlaster = tex;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.plasterMap = { value: tex };
    shader.vertexShader =
      "varying vec3 vPlasterPos;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n  vPlasterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader =
      "uniform sampler2D plasterMap;\nvarying vec3 vPlasterPos;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  {
    vec3 pn = normalize(cross(dFdx(vPlasterPos), dFdy(vPlasterPos)));
    vec3 pw = abs(pn);
    pw /= max(pw.x + pw.y + pw.z, 1e-4);
    float inv = 1.0 / ${PLASTER_TILE.toFixed(2)};
    vec3 tx = texture2D(plasterMap, vPlasterPos.zy * inv).rgb;
    ${IS_MOBILE_TIER ? "if (max(tx.r, max(tx.g, tx.b)) < 0.001) tx = vec3(1.0);" : ""}
    vec3 ty = texture2D(plasterMap, vPlasterPos.xz * inv).rgb;
    ${IS_MOBILE_TIER ? "if (max(ty.r, max(ty.g, ty.b)) < 0.001) ty = vec3(1.0);" : ""}
    vec3 tz = texture2D(plasterMap, vPlasterPos.xy * inv).rgb;
    ${IS_MOBILE_TIER ? "if (max(tz.r, max(tz.g, tz.b)) < 0.001) tz = vec3(1.0);" : ""}
    diffuseColor.rgb *= tx * pw.x + ty * pw.y + tz * pw.z;
  }`,
      );
  };
  mat.customProgramCacheKey = () => "wall-plaster";
  return mat;
}

function buildShell(
  scene: THREE.Scene,
  main: Ring[],
  branches: Ring[][],
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: TrackMat,
): void {
  const floor: number[] = [];
  const floorIdx: number[] = [];
  const ceil: number[] = [];
  const ceilIdx: number[] = [];
  const wall: number[] = [];
  const wallIdx: number[] = [];
  const base: number[] = [];
  const baseIdx: number[] = [];
  // Per-vertex wall colours: each section of the hall gets its own matte tone.
  const cols: number[] = [];
  const tmp = new THREE.Color();
  const fill = (hex: number) => {
    tmp.setHex(hex);
    while (cols.length < wall.length) cols.push(tmp.r, tmp.g, tmp.b);
  };
  addRibbon(main, floor, floorIdx, ceil, ceilIdx, wall, wallIdx, base, baseIdx, true, (side, mid) => fill(mainWallColor(side, mid)));
  fill(WALL_TONES.lobby); // entrance (door) wall
  for (const branch of branches) {
    addRibbon(branch, floor, floorIdx, ceil, ceilIdx, wall, wallIdx, base, baseIdx, false);
    fill(WALL_TONES.cove);
  }
  // Seal the corners where each branch (map cove) meets the main hall: the main
  // wall opening is cut on ring boundaries, which do not fall exactly on the
  // branch jambs, leaving a slit in the wall and a notch in the floor.
  for (const branch of branches) sealBranchCorners(branch, main, floor, floorIdx, ceil, ceilIdx, wall, wallIdx, base, baseIdx);
  fill(WALL_TONES.cove);
  addMesh(scene, floor, floorIdx, 0xd2ae72, trackGeo, trackMat);
  addMesh(scene, ceil, ceilIdx, CEILING_COLOR, trackGeo, trackMat);
  addMesh(scene, wall, wallIdx, 0xffffff, trackGeo, trackMat, cols);
  addMesh(scene, base, baseIdx, 0xc4965a, trackGeo, trackMat);
}

/** Bright warm alabaster ceiling, kept lighter than every wall tone. */
const CEILING_COLOR = 0xf6f1e7;
/** Matte section wall tones (museum wayfinding): each wing reads as its own room. */
const WALL_TONES = {
  /** Entrance & Pioneers lobby: warm sandstone / toasted linen. */
  lobby: 0xefe8da, // warm-ivory gallery walls (Billy t821u; was 0xe3d5be)
  /** Golden Gloves alcove & 2000s hallway: light sun-washed linen / travertine-ochre. */
  gloves: 0xefe8da, // warm-ivory gallery walls (Billy t821u; was 0xd6c7b0)
  /** Rotunda (round room): its own lighter, sun-washed terracotta / warm sienna clay. */
  rotunda: 0xbe7c65,
  /** Iconic Moments / top saves wall: muted warm slate-stone. */
  moments: 0xefe8da, // warm-ivory gallery walls (Billy t821u; was 0x6c7a85)
  /** Map cove (map, Int'l Soccer, College book, Today's Stars): warm sun-washed sage-olive. */
  cove: 0xefe8da, // warm-ivory gallery walls (Billy t821u; was 0x8a937b)
  /** Champions wall: warm limestone-taupe. */
  champions: 0xefe8da, // warm-ivory gallery walls (Billy t821u; was 0xb3a492)
} as const;

/** Wall tone for a main-hall wall segment on one side at path position s. */
function mainWallColor(side: 1 | -1, s: number): number {
  if (side === 1) return s < 27.7 ? WALL_TONES.lobby : WALL_TONES.gloves;
  if (s < GLASS_END_S) return WALL_TONES.lobby;
  const cove = FUTURE_BRANCHES[0];
  if (s < cove.s) return WALL_TONES.champions;
  return WALL_TONES.moments;
}

function sealBranchCorners(
  branch: Ring[],
  main: Ring[],
  floor: number[],
  floorIdx: number[],
  ceil: number[],
  ceilIdx: number[],
  wall: number[],
  wallIdx: number[],
  base: number[],
  baseIdx: number[],
): void {
  const mouth = branch[1];
  for (const corner of [mouth.left, mouth.right]) {
    // Nearest endpoint of a built main-hall side wall.
    let best: Pt | null = null;
    let bestD = Infinity;
    let bestInside = false;
    for (let i = 0; i < main.length - 1; i++) {
      const a = main[i];
      const b = main[i + 1];
      const mid = (a.s + b.s) / 2;
      for (const side of [1, -1] as const) {
        if (mouthOpen(side, mid)) continue;
        for (const ring of [a, b]) {
          const p = side === 1 ? ring.left : ring.right;
          const d = Math.hypot(p.x - corner.x, p.z - corner.z);
          if (d < bestD) {
            bestD = d;
            best = p;
            bestInside = mouthOpen(side, ring.s);
          }
        }
      }
    }
    if (!best || bestD < 0.005 || bestD > 1.2) continue;
    // A straddling main-hall segment is trimmed exactly at the jamb (outsideMouth), so
    // the main wall already ends on this corner. Its ring endpoint inside the mouth is
    // not a wall end; sealing to it drew a ~0.2 m cove-coloured strip from the jamb back
    // into the opening along the hall wall. From the hallway that strip read as a green
    // fin jutting out beside the slate-blue wall, and its ceiling patch (0.8 mm below the
    // ceiling) showed as a stray line breaking the ceiling going into the cove.
    if (bestInside) continue;
    // Billy (t723u): "I don't like the corner of the library and the champions wall. That green vertical
    // strip shouldn't be there." The nearest outside ring endpoint belongs to the main-wall segment that
    // straddles this jamb, and that segment is already trimmed exactly at the jamb (outsideMouth), so the
    // main wall already runs from this endpoint to the corner. Sealing it again laid a second, coincident
    // cove sage-olive (0x8a937b) quad over the champions-taupe wall from the s 37.80 ring to the jamb
    // (s 37.95) - a ~0.15 m green vertical strip z-fighting at the corner (and the same duplicate on the
    // far jamb beside Today's Stars). Skip the duplicate band; the floor/ceiling wedges below stay.
    let coveredByTrim = false;
    for (let i = 0; i < main.length - 1 && !coveredByTrim; i++) {
      for (const side of [1, -1] as const) {
        const part = outsideMouth(side, main[i], main[i + 1]);
        if (!part) continue;
        const near = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 0.01;
        if ((near(part[0], best) && near(part[1], corner)) || (near(part[1], best) && near(part[0], corner))) coveredByTrim = true;
      }
    }
    if (!coveredByTrim) band(wall, wallIdx, base, baseIdx, best, corner);
    // Floor and ceiling wedges: the gap between the wall ends, closed back into
    // the hall and out into the cove so the patch overlaps both surfaces.
    const dx = corner.x - best.x;
    const dz = corner.z - best.z;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;
    const ext = 0.35;
    const quad = (pos: number[], idx: number[], y: number) => {
      pushQuad(
        pos,
        idx,
        { x: best!.x + px * ext, y, z: best!.z + pz * ext },
        { x: corner.x + px * ext, y, z: corner.z + pz * ext },
        { x: corner.x - px * ext, y, z: corner.z - pz * ext },
        { x: best!.x - px * ext, y, z: best!.z - pz * ext },
      );
    };
    quad(floor, floorIdx, 0.0008);
    quad(ceil, ceilIdx, CEILING - 0.0008);
  }
  // Floor seam across the mouth: extend the cove floor back into the hall.
  const back = branch[0];
  // Ceiling seam across the mouth. The main-hall ceiling ends on the curved hall wall,
  // while the cove ceiling starts on the straight chord between the two jambs. The wall
  // bows a few cm to the hall side of that chord, leaving a thin crescent slit along the
  // mouth through which the underside of the cove's exterior roof deck showed as a tan
  // line (a pale sky-blue line with the roof hidden): the "awkward break in the ceiling
  // going into the cove". Carry the cove ceiling back into the hall so it overlaps the
  // main ceiling and closes the slit.
  pushQuad(ceil, ceilIdx, at(back.left, CEILING), at(back.right, CEILING), at(mouth.right, CEILING), at(mouth.left, CEILING));
  pushQuad(floor, floorIdx, at(back.left, 0.0008), at(back.right, 0.0008), at(mouth.right, 0.0008), at(mouth.left, 0.0008));
}

/** If a main-hall segment on one side straddles a branch jamb, return the part of it
 *  outside the mouth (endpoints plus the midpoint s of that part); otherwise null. */
function outsideMouth(side: 1 | -1, a: Ring, b: Ring): [Pt, Pt, number] | null {
  for (const br of FUTURE_BRANCHES) {
    if (br.side !== side) continue;
    for (const edge of [br.s - br.mouth, br.s + br.mouth]) {
      const aIn = Math.abs(a.s - br.s) < br.mouth;
      const bIn = Math.abs(b.s - br.s) < br.mouth;
      if (aIn === bIn) continue;
      if (edge < Math.min(a.s, b.s) - 1e-6 || edge > Math.max(a.s, b.s) + 1e-6) continue;
      const t = (edge - a.s) / (b.s - a.s);
      const pa = side === 1 ? a.left : a.right;
      const pb = side === 1 ? b.left : b.right;
      const pj = { x: pa.x + (pb.x - pa.x) * t, z: pa.z + (pb.z - pa.z) * t };
      return aIn ? [pj, pb, (edge + b.s) / 2] : [pa, pj, (a.s + edge) / 2];
    }
  }
  return null;
}

/** Portion of a main-hall side-wall segment that lies before the rotunda doorway chord
 *  s = ROT_S: null = draw whole, "skip" = entirely past the chord, otherwise the cut point. */
function rotundaWallCut(a: Ring, b: Ring, side: "left" | "right"): Pt | "skip" | null {
  if (a.s >= ROT_S - 1e-6) return "skip";
  if (b.s <= ROT_S + 1e-6) return null;
  const t = (ROT_S - a.s) / (b.s - a.s);
  const pa = a[side];
  const pb = b[side];
  return { x: pa.x + (pb.x - pa.x) * t, z: pa.z + (pb.z - pa.z) * t };
}

function addRibbon(
  rings: Ring[],
  floor: number[],
  floorIdx: number[],
  ceil: number[],
  ceilIdx: number[],
  wall: number[],
  wallIdx: number[],
  base: number[],
  baseIdx: number[],
  capEnds: boolean,
  paint?: (side: 1 | -1, mid: number) => void,
): void {
  const visualFrom = capEnds ? 0 : 1;
  for (let i = visualFrom; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    pushQuad(floor, floorIdx, at(a.left, 0), at(a.right, 0), at(b.right, 0), at(b.left, 0));
    pushQuad(ceil, ceilIdx, at(a.left, CEILING), at(b.left, CEILING), at(b.right, CEILING), at(a.right, CEILING));
    const mid = (a.s + b.s) / 2;
    const openL = capEnds && (mouthOpen(1, mid) || shopOpen(1, mid));
    const openR = !capEnds || mouthOpen(-1, mid);
    if (!openL) {
      // GKH-272: the corridor side walls used to carry on past the rotunda doorway chord
      // (s = ROT_S) to the hallway end s = 58.2, leaving ~0.6 m stubs that poked into the
      // rotunda beside the terracotta jamb returns. Stop both side walls (and baseboards)
      // exactly where they meet the jamb returns.
      const cut = capEnds ? rotundaWallCut(a, b, "left") : null;
      if (cut !== "skip") {
        band(wall, wallIdx, base, baseIdx, a.left, cut ?? b.left);
        paint?.(1, mid);
      }
    }
    const straddle = capEnds && !openR ? outsideMouth(-1, a, b) : null;
    if (!openR && !(capEnds && mid < GLASS_END_S) && !straddle) {
      const cut = capEnds ? rotundaWallCut(a, b, "right") : null;
      if (cut !== "skip") {
        band(wall, wallIdx, base, baseIdx, a.right, cut ?? b.right);
        paint?.(-1, mid);
      }
    } else if (capEnds) {
      // (Also when the midpoint sits exactly on the jamb, so the segment counts as closed.)
      // The cove mouth is cut on ring boundaries, which do not fall on the jambs, so
      // the segment straddling a jamb used to be drawn whole and ran ~0.2 m past the
      // jamb into the opening. Seen from the cove that leftover read as a slate strip
      // jutting out at the corner beside Today's Stars. Draw only the part outside the jamb.
      const part = outsideMouth(-1, a, b);
      if (part) {
        band(wall, wallIdx, base, baseIdx, part[0], part[1]);
        paint?.(-1, part[2]);
      }
    }
  }
  const first = rings[0];
  const last = rings[rings.length - 1];
  if (capEnds) entranceWall(wall, wallIdx, base, baseIdx, first.left, first.right);
  if (!capEnds) band(wall, wallIdx, base, baseIdx, last.left, last.right);
}

function band(wall: number[], wallIdx: number[], base: number[], baseIdx: number[], a: Pt, b: Pt): void {
  pushQuad(base, baseIdx, at(a, 0), at(b, 0), at(b, BASE), at(a, BASE));
  pushQuad(wall, wallIdx, at(a, BASE), at(b, BASE), at(b, CEILING), at(a, CEILING));
}

function at(p: Pt, y: number): { x: number; y: number; z: number } {
  return { x: p.x, y, z: p.z };
}

function pushQuad(
  pos: number[],
  idx: number[],
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  c: { x: number; y: number; z: number },
  d: { x: number; y: number; z: number },
): void {
  const n = pos.length / 3;
  pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
  idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
}

function addMesh(
  scene: THREE.Scene,
  pos: number[],
  idx: number[],
  color: number,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: TrackMat,
  colors?: number[],
): void {
  if (!idx.length) return;
  const geo = trackGeo(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (colors && colors.length === pos.length) geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const vc = !!colors && colors.length === pos.length;
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, vertexColors: vc });
  if (colors) applyWallPlaster(mat);
  const mesh = new THREE.Mesh(geo, trackMat(mat));
  scene.add(mesh);
}

function placeCards(
  scene: THREE.Scene,
  cards: CardSpot[],
  pickables: THREE.Object3D[],
  spots: PortraitSpot[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: TrackMat,
): void {
  const cut = cutoutSize(CARD_W, CARD_H);
  const cardGeo = trackGeo(new THREE.PlaneGeometry(cut.w, cut.h));
  for (const card of cards) {
    const frame = frameAt(card.s);
    // Align the card with the wall itself (not the path): where the lobby narrows
    // (s ~ 4.5-9.2) the wall runs at an angle to the path, and a card set along the
    // path tangent cuts into the wall at one end.
    const wallAt = (q: number): Pt => {
      const f = frameAt(q);
      return card.side === 1 ? f.left : f.right;
    };
    const wa = wallAt(card.s - CARD_W / 2);
    const wb = wallAt(card.s + CARD_W / 2);
    let wx = wb.x - wa.x;
    let wz = wb.z - wa.z;
    const wl = Math.hypot(wx, wz) || 1;
    wx /= wl;
    wz /= wl;
    const wm = wallAt(card.s);
    let nx = -wz;
    let nz = wx;
    if (nx * (frame.x - wm.x) + nz * (frame.z - wm.z) < 0) {
      nx = -nx;
      nz = -nz;
    }
    const x = wm.x + nx * 0.06;
    const z = wm.z + nz * 0.06;
    const yaw = Math.atan2(nx, nz);
    const mat = trackMat(cutoutCardMaterial());
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.position.set(x, 1.7, z);
    mesh.rotation.y = yaw;
    mesh.userData.year = card.year;
    scene.add(mesh);
    mountPlaque(mesh, cut.w, cut.h, card.year, trackGeo, trackMat);
    pickables.push(mesh);
    spots.push({ year: card.year, x, z, nx, nz });

    if (card.era) {
      const era = ERAS.find((item) => item.year === card.year);
      if (!era) continue;
      // Dimensional vertical lettering on the wall just before the first card of the era.
      // PIONEERS stands well back from Annie Hastie's card (wider breathing room), still clear of the Museum Shop.
      const es = card.year === 1990 ? card.s - 1.08 : card.s - 1.2;
      // Sit flush on the wall itself: where the lobby narrows (PIONEERS) and around the
      // statue alcove (2000) the wall runs at an angle to the path, so use the wall's own
      // tangent / inward normal at this s instead of the path normal.
      const wf = wallSurfaceFrame(es, card.side);
      placeEraLetters(
        scene,
        era.era === "1990s" ? "PIONEERS" : eraLabel(era.era).toUpperCase().replace(/S$/, ""),
        { x: wf.p.x + wf.nx * ERA_LETTER_RELIEF, z: wf.p.z + wf.nz * ERA_LETTER_RELIEF },
        Math.atan2(wf.nx, wf.nz),
        // "2000" is only four digits, so hanging it from the same top as the tall
        // PIONEERS stack left it riding high near the ceiling. Drop it so the stack
        // centres on the portraits (about eye level).
        era.year === 2000 ? ERA_LOWER_TOP : CEILING - 0.42,
        trackGeo,
        trackMat,
        2.9,
        // "2000" uses the same warm-cream ("light") lettering as the rotunda's 2010 and 2020 markers.
        era.year === 2000 ? "light" : eraLetterTone(card.side, es),
      );
    }
  }
}

/**
 * Point on the wall surface at path position s on one side, plus the wall's inward unit
 * normal, derived from the wall line itself (neighbouring wall points) rather than the
 * path normal. On straight stretches the two agree; where the wall width changes
 * (lobby funnel, statue alcove) the wall is angled relative to the path.
 */
function wallSurfaceFrame(s: number, side: 1 | -1): { p: Pt; nx: number; nz: number } {
  const wallAt = (q: number): Pt => {
    const f = frameAt(q);
    return side === 1 ? f.left : f.right;
  };
  const a = wallAt(s - 0.06);
  const b = wallAt(s + 0.06);
  let tx = b.x - a.x;
  let tz = b.z - a.z;
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl;
  tz /= tl;
  let nx = -tz;
  let nz = tx;
  const p = wallAt(s);
  const c = frameAt(s);
  if (nx * (c.x - p.x) + nz * (c.z - p.z) < 0) {
    nx = -nx;
    nz = -nz;
  }
  return { p, nx, nz };
}
/** Gap between the wall surface and the era-letter group origin (letters sit 12 mm further out). */
const ERA_LETTER_RELIEF = 0.004;

function wallOutward(frame: Frame, side: 1 | -1): Pt {
  return { x: frame.lx * side, z: frame.lz * side };
}

/** Dick, Kerr wall protrusion: the runner keeps to the left foyer side and bows gently around the drum. */
const DK_LEFT_S0 = -4.6; // runner starts easing toward the left just inside the entrance
const DK_LEFT_S1 = 0.6;
const DK_LEFT_SHIFT = 2.0; // left offset (positive lat) held along the host desk
const DK_BOW_S0 = 1.6; // shifted back with the drum (was 0.6 / 6.6 at drum s = 3.55)
const DK_BOW_S1 = 8.4; // extended with the widened drum (Pioneers-side return now meets the wall near s = 7.6)
const DK_BOW_SHIFT = -1.0; // bow toward the centre to clear the widened drum and its cove returns (was -0.6)

function placeFloorPath(
  scene: THREE.Scene,
  endS: number,
  mapS: number | null,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: TrackMat,
): THREE.CanvasTexture {
  void mapS;
  const bump = (s: number, c: number, w: number) => Math.exp(-((s - c) * (s - c)) / (2 * w * w));
  // Runner / inlay-line layout (unchanged from the original path runner).
  const layout = (s: number) => {
    const f = frameAt(s);
    let center = Math.min(0.55, (f.hL + f.hR) * 0.14) * Math.min(1, Math.max(0, (s - 0.35) / 4));
    let half = 0.95 + 0.28 * bump(s, 5.55, 1.6) + 0.4 * bump(s, STATUE_S, 2.2);
    half = Math.min(half, (f.hL + f.hR) / 2 - 0.5);
    // Dick, Kerr wall protrusion: from the entrance the runner eases over to the LEFT side
    // (past the Gift Shop and host desk), bows gently right around the drum bulging from the
    // left wall, and returns to the left before rejoining the hall lines toward Pioneers.
    if (s > DK_LEFT_S0 && s < DK_BOW_S1 + 3.2) {
      let left = 0;
      if (s < DK_LEFT_S1) {
        left = smoothstep((s - DK_LEFT_S0) / (DK_LEFT_S1 - DK_LEFT_S0));
      } else {
        left = 1 - smoothstep((s - DK_BOW_S1) / 3.2);
      }
      center += DK_LEFT_SHIFT * left;
      const t = (s - DK_BOW_S0) / (DK_BOW_S1 - DK_BOW_S0);
      if (t > 0 && t < 1) {
        const b = Math.sin(Math.PI * t);
        center += DK_BOW_SHIFT * b * b;
      }
    }
    return { f, center, half };
  };
  const C = rotundaCenter();
  const distC = (p: Pt) => Math.hypot(p.x - C.x, p.z - C.z);
  const RC = ROT_R + 0.03; // tuck just under the rotunda disc edge

  // --- Hallway floor: warm honed limestone with a tonal runner and subliminal inlays.
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const NL = 14;
  const ds = 0.2;
  const U0 = 7; // lateral metres mapped across u in [0,1] over [-7, 7]
  let prevRow: { p: Pt; u: number; v: number }[] | null = null;
  const FLOOR_S_SPAN = 60 - ENTRANCE_S;
  const rows: number[] = [];
  for (let s = ENTRANCE_S; s <= endS + 1e-6; s += ds) rows.push(Math.min(s, endS));
  if (rows[rows.length - 1] < endS) rows.push(endS);
  for (const s of rows) {
    const f = frameAt(s);
    const row: { p: Pt; u: number; v: number }[] = [];
    for (let j = 0; j <= NL; j++) {
      const lat = f.hL + (-f.hR - f.hL) * (j / NL);
      let p = { x: f.x + f.lx * lat, z: f.z + f.lz * lat };
      const d = distC(p);
      if (d < RC) {
        // Pull inside points radially out to the rotunda disc edge (under its rim).
        p = { x: C.x + ((p.x - C.x) / d) * RC, z: C.z + ((p.z - C.z) / d) * RC };
      }
      row.push({ p, u: (lat + U0) / (2 * U0), v: (s - ENTRANCE_S) / FLOOR_S_SPAN });
    }
    if (prevRow) {
      for (let j = 0; j < NL; j++) {
        const n = pos.length / 3;
        for (const q of [prevRow[j], prevRow[j + 1], row[j + 1], row[j]]) {
          pos.push(q.p.x, 0.0022, q.p.z);
          uv.push(q.u, q.v);
        }
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
    }
    prevRow = row;
  }
  const tex = hallwayFloorTexture(layout, C, U0);
  tex.anisotropy = 8;
  tex.flipY = false;
  // Continuation of the same floor painting past the right wall (lat < -7), used by the
  // Research Library cove floor so it matches the hallway exactly.
  const coveTex = hallwayFloorTexture(layout, C, U0, COVE_FLOOR_TEX_EXTEND);
  coveTex.anisotropy = 8;
  coveTex.flipY = false;
  const g = trackGeo(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const floorMesh = new THREE.Mesh(g, trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
  floorMesh.name = "HallwayFloorUpgrade";
  scene.add(floorMesh);

  // GKH-272: the corridor side walls used to run on past the rotunda doorway chord to s = 58.2 and
  // their baseboards hid two small floor pockets beside the terracotta jamb returns. With the walls
  // stopped on the chord, those pockets (between the hallway floor edge, the jamb return and the
  // rotunda floor rim) showed the exterior lawn. Fill each with the same hallway floor painting.
  {
    const U0 = 7;
    const span = 60 - ENTRANCE_S;
    const sOf = (p: Pt): number => {
      let best = 0;
      let bd = Infinity;
      for (let s = 54; s <= 58.6; s += 0.005) {
        const f = frameAt(s);
        const d = (p.x - f.x) * f.tx + (p.z - f.z) * f.tz;
        if (Math.abs(d) < bd) {
          bd = Math.abs(d);
          best = s;
        }
      }
      return best;
    };
    const latOf = (p: Pt, s: number): number => {
      const f = frameAt(s);
      return (p.x - f.x) * f.lx + (p.z - f.z) * f.lz;
    };
    // Wound so consecutive corners walk along the hallway floor edge, then back along the jamb
    // return and the outside of the corner (tucked under the baseboards).
    const patches: Pt[][] = [
      // Right-hand jamb (the corner seen at the bottom right of the white corridor wall).
      [
        { x: 0.251, z: -58.4565 },
        { x: 0.1603, z: -58.6669 },
        { x: 0.1019, z: -58.8371 },
        { x: 0.1518, z: -58.879 },
        { x: 0.1723, z: -58.8963 },
        { x: 0.2, z: -59.0 },
        { x: 0.33, z: -58.97 },
        { x: 0.37, z: -58.5 },
      ],
      // Left-hand jamb.
      [
        { x: -4.125, z: -56.5835 },
        { x: -4.2067, z: -56.7731 },
        { x: -4.2875, z: -56.946 },
        { x: -4.3494, z: -56.9388 },
        { x: -4.3754, z: -56.936 },
        { x: -4.42, z: -57.04 },
        { x: -4.56, z: -57.0 },
        { x: -4.5, z: -56.62 },
        { x: -4.2, z: -56.5 },
      ],
    ];
    const pp: number[] = [];
    const pu: number[] = [];
    const pi: number[] = [];
    for (const poly of patches) {
      const base = pp.length / 3;
      for (const p of poly) {
        const s = sOf(p);
        pp.push(p.x, 0.0016, p.z);
        pu.push((latOf(p, s) + U0) / (2 * U0), (s - ENTRANCE_S) / span);
      }
      const tris = THREE.ShapeUtils.triangulateShape(
        poly.map((p) => new THREE.Vector2(p.x, p.z)),
        [],
      );
      for (const t of tris) pi.push(base + t[0], base + t[1], base + t[2]);
    }
    const pg = trackGeo(new THREE.BufferGeometry());
    pg.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3));
    pg.setAttribute("uv", new THREE.Float32BufferAttribute(pu, 2));
    pg.setIndex(pi);
    const pm = new THREE.Mesh(pg, trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
    pm.name = "RotundaDoorwayFloorCornerFill";
    scene.add(pm);
  }

  // Rotunda doorway: slim flush brass threshold strip across the opening (Billy t821u), separating
  // the pale terrazzo gallery floor from the rotunda's pale honey-oak floor. Sits 1 mm above the
  // hallway floor (0.0022) and above the rotunda disc edge (0.001); it replaces the old limestone
  // threshold bridge and the bronze inlay-line continuations.
  {
    const fE = frameAt(ROT_S);
    const aEnt = Math.atan2(fE.z - C.z, fE.x - C.x);
    const doorHalf = Math.asin(Math.min(0.9, (fE.hL + 0.02) / ROT_R)) + 0.012;
    const bp: number[] = [];
    const bi: number[] = [];
    const NA = 40;
    const r0 = ROT_R - 0.035;
    const r1 = ROT_R + 0.035;
    for (let i = 0; i <= NA; i++) {
      const a = aEnt + (-1 + (2 * i) / NA) * doorHalf;
      bp.push(C.x + Math.cos(a) * r0, 0.0034, C.z + Math.sin(a) * r0);
      bp.push(C.x + Math.cos(a) * r1, 0.0034, C.z + Math.sin(a) * r1);
    }
    for (let i = 0; i < NA; i++) {
      const n = i * 2;
      bi.push(n, n + 2, n + 3, n, n + 3, n + 1);
    }
    const bg = trackGeo(new THREE.BufferGeometry());
    bg.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3));
    bg.setIndex(bi);
    const bm = new THREE.Mesh(bg, trackMat(new THREE.MeshBasicMaterial({ color: 0xb5914f, side: THREE.DoubleSide })));
    bm.name = "RotundaBrassThreshold";
    scene.add(bm);
  }

  // (Billy t888u: the Central Lobby floor is now walnut across its whole width, so the
  // CentralLobbyPathwayContinuation strip that ran across it to the front wall was removed. The subtle
  // Women's Hall pathway now ends cleanly at the Women's Hall doorway plane, s = ENTRANCE_S.)
  return coveTex;
}

/**
 * Subtle Women's Hall pathway end (Billy t897u: "continue the subtle pathway through the whole hallway").
 * It used to stop at the gallery transition s = 9.6 (right at Annie Hastie's plaque). It now runs on along
 * the curved glass hallway to the rotunda doorway. The hallway floor mesh is clipped to the rotunda disc
 * edge (r = 8.43), just under the brass doorway threshold (r = 8.365 .. 8.435), and its rim triangles
 * interpolate UVs up to the next 0.2 m row (sampled UV s reaches ~57.72 at the rim), so the paint runs to
 * the last hallway floor row (s = ROT_S + 0.6 = 58.2). Everything past the brass hallway-side edge is
 * hidden under the brass / rotunda rim, so the pathway meets the threshold flush along the arc, with no
 * cut-off rectangle and nothing showing on the rotunda medallion floor.
 */
const PATH_END_S = 58.2;
/** Subtle starting-hallway pathway: constant half width (Billy t855u: one width, no widenings). */
const START_PATH_HALF_W = 0.55;

/** Metres of hallway floor painting continued past lat = -7 for the Research Library cove. */
export const COVE_FLOOR_TEX_EXTEND = 7;

/**
 * Main hallway floor texture: warm honed limestone (soft tonal clouds, fine grain,
 * faint large-format slab joints), a slightly lighter warm sandstone runner, and
 * subliminal muted-bronze inlay lines along the runner edges plus a hairline
 * centre line. Near the rotunda the limestone eases toward the rotunda's warm
 * sandstone so the threshold reads as one continuous floor. u spans lateral
 * [-U0, U0] m, v spans s in [0, 60] m.
 */
function hallwayFloorTexture(
  layout: (s: number) => { f: Frame; center: number; half: number },
  C: Pt,
  U0: number,
  extendLeft = 0,
): THREE.CanvasTexture {
  // extendLeft > 0: the same painting continued `extendLeft` metres further to the right-hand
  // (negative lat) side, at the identical pixel density, for the Research Library cove floor.
  // The original hallway area lands on exactly the same pixels (shifted by PAD), so the
  // limestone clouds, grain and slab joints carry on across the cove mouth without a change.
  const PAD = Math.round((extendLeft / (2 * U0)) * 1024);
  const W = 1024 + PAD;
  const H = 4096;
  const latLo = -U0 - (PAD / 1024) * 2 * U0;
  return canvasTexture((g) => {
    const rnd = rng(23);
    const FLOOR_S_SPAN = 60 - ENTRANCE_S;
    // Airy pale warm-ivory speckled terrazzo (Billy t821u): smooth museum finish, subtle
    // low-contrast warm stone flecks, no runner, no inlay lines, no slab joints.
    g.fillStyle = "#e6e1d6";
    g.fillRect(0, 0, W, H);
    const flecks = ["rgba(176,168,154,0.34)", "rgba(196,186,170,0.30)", "rgba(250,248,242,0.55)", "rgba(160,156,146,0.22)", "rgba(186,172,150,0.26)"];
    // ~2.4 m tile density: canvas covers 14 m across (plus extension) and ~65.9 m along.
    const pxPerM = 1024 / (2 * U0);
    const pyPerM = H / FLOOR_S_SPAN;
    const count = Math.round((W / pxPerM) * (H / pyPerM) / (2.4 * 2.4) * 1500);
    for (let i = 0; i < count; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      g.fillStyle = flecks[Math.floor(rnd() * flecks.length)];
      g.fillRect(x, y, 1.2 + rnd() * 2.6 * (pxPerM / 213), 1.0 + rnd() * 2.2 * (pyPerM / 213));
    }
    // Billy t857u / t858u: starting hallway, Round 3 Option 4; Billy t897u: continued from s 9.6 to the
    // rotunda doorway brass threshold (s -5.88 .. 58.2, clipped at the rotunda rim).
    // Pale ivory speckled terrazzo across the full width (both sides of the pathway, left exhibit
    // wall to the right glass wall). Plus one subtle tonal warm-taupe pathway of ONE constant width
    // (1.10 m, lat -0.55 .. 0.55) centred on the hallway centre line. Painted into this same texture,
    // so it is exactly flush with the floor (no extra geometry, no z-fighting).
    {
      const xOfLat = (lat: number) => ((lat - latLo) / (2 * U0)) * 1024;
      const yOfS = (sv: number) => ((sv - ENTRANCE_S) / FLOOR_S_SPAN) * H;
      const yA = yOfS(ENTRANCE_S);
      const yB = yOfS(PATH_END_S);
      // Billy t882u: the greige-sandstone wash on the right half (lat < -0.55, glass-wall side) was
      // almost exactly the pathway tone and erased the pathway's right edge. Removed: both sides of the
      // pathway are now the same bright cream speckled terrazzo, all the way to the glass wall.
      // Subtle pathway: low-contrast warm taupe, readable against the cream terrazzo on both sides.
      const xP0 = xOfLat(-START_PATH_HALF_W);
      const xP1 = xOfLat(START_PATH_HALF_W);
      // Billy t869u: "have the subtle walkway more subtle" - same warm-taupe hue at 0.22 opacity
      // (was 0.55): ~#d4cdbe, contrast ~1.22 against the ivory terrazzo (was ~1.68).
      // Billy t962u (GKH-297): approved Option 1 Warm Travertine - same 0.22 translucent wash over the
      // speckled terrazzo, warmer travertine hue: ~#dacbba (was warm taupe ~#d4cdbe).
      g.fillStyle = "rgba(175.45, 125, 86.73, 0.22)";
      g.fillRect(xP0, yA, xP1 - xP0, yB - yA);
    }
    if (PAD > 0) {
      // Extension strip for the cove: same fleck statistics from its own stream.
      const rndX = rng(1801);
      const countX = Math.round((PAD / pxPerM) * (H / pyPerM) / (2.4 * 2.4) * 1500);
      for (let i = 0; i < countX; i++) {
        g.fillStyle = flecks[Math.floor(rndX() * flecks.length)];
        g.fillRect(rndX() * PAD, rndX() * H, 1.2 + rndX() * 2.6 * (pxPerM / 213), 1.0 + rndX() * 2.2 * (pyPerM / 213));
      }
    }
  }, W, H);
}

/**
 * Rotunda: a large circular room after the 2000s section holding every 2010s and
 * later inductee, hung in chronological order clockwise from the entrance.
 */
const ROT_S = 57.6;
const ROT_R = 8.4;
const ROT_H = 5.7;

function rotundaCenter(): Pt {
  const f = frameAt(ROT_S);
  return { x: f.x + f.tx * ROT_R, z: f.z + f.tz * ROT_R };
}

/** GKH-304: the starting-hall walnut ceiling (src/hallCeiling.ts, owned elsewhere) carries its
 *  doorway closure past the rotunda doorway arc out to s = 58.2, so a flat walnut slab with
 *  straight corners stands proud of the curved terracotta drum inside the 2010 Rotunda.
 *  Trim only that rotunda-opening end at runtime: drop the part of StartingHallWoodCeiling
 *  inside the rotunda circle (r < ROT_R), so the walnut ends flush on the doorway arc. */
function trimWoodCeilingAtRotundaArc(scene: THREE.Scene): void {
  const mesh = scene.getObjectByName("StartingHallWoodCeiling") as THREE.Mesh | undefined;
  if (mesh && mesh.isMesh) trimMeshInsideRotunda(mesh);
  trimCreamShellCeilingAtRotundaArc(scene);
}

function trimCreamShellCeilingAtRotundaArc(scene: THREE.Scene): void {
  const C = rotundaCenter();
  const targets: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.name) return;
    const mat = m.material as THREE.MeshBasicMaterial;
    if (!mat || Array.isArray(m.material) || !mat.color || mat.color.getHex() !== 0xf6f1e7) return;
    const p = (m.geometry as THREE.BufferGeometry).getAttribute("position");
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getY(i) - 3.68) < 0.02 && Math.hypot(p.getX(i) - C.x, p.getZ(i) - C.z) < ROT_R - 0.01) {
        targets.push(m);
        break;
      }
    }
  });
  for (const m of targets) {
    const g = m.geometry as THREE.BufferGeometry;
    if (g.index) m.geometry = g.toNonIndexed();
    trimMeshInsideRotunda(m);
  }
}

function trimMeshInsideRotunda(mesh: THREE.Mesh): void {
  const g = mesh.geometry as THREE.BufferGeometry;
  if (g.index) mesh.geometry = g.toNonIndexed();
  const g2 = mesh.geometry as THREE.BufferGeometry;
  const pos = g2.getAttribute("position");
  const uv = g2.getAttribute("uv");
  const C = rotundaCenter();
  const RCLIP = ROT_R + 0.002;
  const NSEG = 192;
  const Rp = RCLIP / Math.cos(Math.PI / NSEG);
  type V = { x: number; y: number; z: number; u: number; v: number };
  const poly: [number, number][] = [];
  for (let i = 0; i < NSEG; i++) {
    const a = (2 * Math.PI * i) / NSEG;
    poly.push([C.x + Rp * Math.cos(a), C.z + Rp * Math.sin(a)]);
  }
  const hp = poly.map((a, i) => {
    const b = poly[(i + 1) % NSEG];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const s = Math.sign(ex * (C.z - a[1]) - ez * (C.x - a[0])) || 1;
    return (p: V) => s * (ex * (p.z - a[1]) - ez * (p.x - a[0]));
  });
  const outP: number[] = [];
  const outU: number[] = [];
  const emit = (p: V) => { outP.push(p.x, p.y, p.z); outU.push(p.u, p.v); };
  let clipped = 0;
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const tri: V[] = [0, 1, 2].map((k) => ({
      x: pos.getX(i + k), y: pos.getY(i + k), z: pos.getZ(i + k),
      u: uv ? uv.getX(i + k) : 0, v: uv ? uv.getY(i + k) : 0,
    }));
    const near = tri.some((p) => Math.hypot(p.x - C.x, p.z - C.z) < Rp + 2);
    if (!near || !hp.every((f) => tri.some((p) => f(p) > 1e-7))) {
      tri.forEach(emit);
      continue;
    }
    clipped++;
    let rest: V[] = tri;
    const kept: V[][] = [];
    for (const f of hp) {
      if (rest.length < 3) break;
      const inside: V[] = [], outside: V[] = [];
      for (let k = 0; k < rest.length; k++) {
        const a = rest[k], b = rest[(k + 1) % rest.length];
        const fa = f(a), fb = f(b);
        (fa >= 0 ? inside : outside).push(a);
        if ((fa >= 0) !== (fb >= 0)) {
          const t = fa / (fa - fb);
          const m: V = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t };
          inside.push(m);
          outside.push(m);
        }
      }
      if (outside.length >= 3) kept.push(outside);
      rest = inside;
    }
    for (const pg of kept) for (let k = 1; k + 1 < pg.length; k++) { emit(pg[0]); emit(pg[k]); emit(pg[k + 1]); }
  }
  if (!clipped) return;
  g2.setAttribute("position", new THREE.Float32BufferAttribute(outP, 3));
  if (uv) g2.setAttribute("uv", new THREE.Float32BufferAttribute(outU, 2));
  g2.computeVertexNormals();
  g2.computeBoundingSphere();
  mesh.userData.rotundaTrimmedTris = clipped;
}

function placeRotunda(
  scene: THREE.Scene,
  pickables: THREE.Object3D[],
  spots: PortraitSpot[],
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: TrackMat,
): void {
  const f = frameAt(ROT_S);
  const C = rotundaCenter();
  // Angle around the center; 0 points back toward the hall entrance.
  const bx = -f.tx;
  const bz = -f.tz;
  const at = (th: number, r: number, y: number) => ({
    x: C.x + (bx * Math.cos(th) + bz * Math.sin(th)) * r,
    y,
    z: C.z + (bz * Math.cos(th) - bx * Math.sin(th)) * r,
  });
  // Door half-angle: where the corridor side walls meet the circle.
  const halfW = f.hL;
  const door = Math.asin(Math.min(0.9, (halfW + 0.02) / ROT_R)) + 0.012;

  const wall: number[] = [];
  const wallIdx: number[] = [];
  const base: number[] = [];
  const baseIdx: number[] = [];
  const N = 160;
  for (let i = 0; i < N; i++) {
    const t0 = door + ((Math.PI * 2 - 2 * door) * i) / N;
    const t1 = door + ((Math.PI * 2 - 2 * door) * (i + 1)) / N;
    const a = at(t0, ROT_R, 0);
    const b = at(t1, ROT_R, 0);
    pushQuad(base, baseIdx, a, b, { ...b, y: BASE }, { ...a, y: BASE });
    pushQuad(wall, wallIdx, { ...a, y: BASE }, { ...b, y: BASE }, { ...b, y: ROT_H }, { ...a, y: ROT_H });
  }
  // Close the gaps beside and above the doorway: the corridor walls end on the
  // chord plane, while the circle's doorway edges sit slightly further in.
  {
    const jw: number[] = [];
    const jwIdx: number[] = [];
    const jb: number[] = [];
    const jbIdx: number[] = [];
    const ends = [f.left, f.right];
    for (const sg of [-1, 1]) {
      const e = at(sg * door, ROT_R, 0);
      let best = ends[0];
      for (const c of ends) if (Math.hypot(c.x - e.x, c.z - e.z) < Math.hypot(best.x - e.x, best.z - e.z)) best = c;
      const a = { x: best.x, y: 0, z: best.z };
      const b = { x: e.x, y: 0, z: e.z };
      pushQuad(jb, jbIdx, a, b, { ...b, y: BASE }, { ...a, y: BASE });
      pushQuad(jw, jwIdx, { ...a, y: BASE }, { ...b, y: BASE }, { ...b, y: ROT_H }, { ...a, y: ROT_H });
    }
    // Header above the corridor ceiling, following the doorway arc.
    const M = 24;
    for (let i = 0; i < M; i++) {
      const t0 = -door + (2 * door * i) / M;
      const t1 = -door + (2 * door * (i + 1)) / M;
      const a = at(t0, ROT_R, CEILING - 0.02);
      const b = at(t1, ROT_R, CEILING - 0.02);
      pushQuad(jw, jwIdx, a, b, { ...b, y: ROT_H }, { ...a, y: ROT_H });
    }
    // Seal the crescent ceiling wedge between the corridor end chord (f.left..f.right) and the circular rotunda doorway arc.
    {
      const cp: number[] = [];
      const ci: number[] = [];
      const yC = CEILING - 0.004;
      const midC = { x: (f.left.x + f.right.x) / 2, y: yC, z: (f.left.z + f.right.z) / 2 };
      const cEnds = [at(-door, ROT_R + 0.05, yC), at(door, ROT_R + 0.05, yC)];
      for (let i = 0; i < M; i++) {
        const t0 = -door + (2 * door * i) / M;
        const t1 = -door + (2 * door * (i + 1)) / M;
        const a = at(t0, ROT_R + 0.05, yC);
        const b = at(t1, ROT_R + 0.05, yC);
        const baseIdx = cp.length / 3;
        cp.push(midC.x, midC.y, midC.z, a.x, a.y, a.z, b.x, b.y, b.z);
        ci.push(baseIdx, baseIdx + 1, baseIdx + 2);
      }
      // Also fill the two corner triangles from f.left / f.right to the arc ends
      for (const ePt of cEnds) {
        let best = ends[0];
        for (const c of ends) if (Math.hypot(c.x - ePt.x, c.z - ePt.z) < Math.hypot(best.x - ePt.x, best.z - ePt.z)) best = c;
        const baseIdx = cp.length / 3;
        cp.push(midC.x, midC.y, midC.z, best.x, yC, best.z, ePt.x, yC, ePt.z);
        ci.push(baseIdx, baseIdx + 1, baseIdx + 2);
      }
      const cg = trackGeo(new THREE.BufferGeometry());
      cg.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3));
      cg.setIndex(ci);
      cg.computeVertexNormals();
      const cm = new THREE.Mesh(cg, trackMat(new THREE.MeshBasicMaterial({ color: 0xf6f1e7, side: THREE.DoubleSide })));
      cm.name = "rotunda-corridor-ceiling-seal";
      cm.raycast = () => {};
      scene.add(cm);
    }
    const hm = trackMat(applyWallPlaster(new THREE.MeshBasicMaterial({ color: WALL_TONES.rotunda, side: THREE.DoubleSide })));
    for (const [pos, idx, m] of [[jw, jwIdx, hm], [jb, jbIdx, trackMat(new THREE.MeshBasicMaterial({ color: 0xc4965a, side: THREE.DoubleSide }))]] as const) {
      const g = trackGeo(new THREE.BufferGeometry());
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      scene.add(new THREE.Mesh(g, m));
    }
  }
  addMesh(scene, wall, wallIdx, WALL_TONES.rotunda, trackGeo, trackMat, []);
  addMesh(scene, base, baseIdx, 0xc4965a, trackGeo, trackMat);

  // Back exterior of the Rotunda: the curved rotunda wall is double-sided, so its
  // outside face showed the interior terracotta tone. Clad the outer face with the
  // warm travertine/limestone sandstone used on the other exterior walls, from the
  // ground up to the roof soffit line (the drum cap covers everything above).
  {
    const ext: number[] = [];
    const extIdx: number[] = [];
    // Exterior clean-up: the interior portrait frames' outer edges reach ROT_R + 0.053 and poked
    // through the old ROT_R + 0.035 cladding as thin pale vertical slits. Keep >= 2 cm outside them.
    const R = ROT_R + 0.08;
    const yTop = CEILING + 0.72;
    for (let i = 0; i < N; i++) {
      const t0 = door + ((Math.PI * 2 - 2 * door) * i) / N;
      const t1 = door + ((Math.PI * 2 - 2 * door) * (i + 1)) / N;
      const a = at(t0, R, 0);
      const b = at(t1, R, 0);
      pushQuad(ext, extIdx, a, b, { ...b, y: yTop }, { ...a, y: yTop });
    }
    const g = trackGeo(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(ext, 3));
    g.setIndex(extIdx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, trackMat(new THREE.MeshBasicMaterial({ color: 0xdccfb8, side: THREE.DoubleSide })));
    m.name = "rotunda-exterior-cladding";
    m.raycast = () => {};
    scene.add(m);
  }

  // Floor: inlaid radial museum medallion (one textured disc, no stacked coplanar layers).
  const floorTex = rotundaFloorTexture(ROT_R + 0.05);
  floorTex.anisotropy = 8;
  const floor = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(ROT_R + 0.05, 128)),
    trackMat(new THREE.MeshBasicMaterial({ map: floorTex })),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(C.x, 0.001, C.z);
  scene.add(floor);

  // Ceiling: ring with a central oculus.
  const OC = 2.3;
  const ceilPos: number[] = [];
  const ceilIdx: number[] = [];
  for (let i = 0; i <= 96; i++) {
    const th = (i / 96) * Math.PI * 2;
    const o = at(th, OC, ROT_H);
    const e = at(th, ROT_R + 0.05, ROT_H);
    ceilPos.push(o.x, o.y, o.z, e.x, e.y, e.z);
  }
  for (let i = 0; i < 96; i++) {
    const n = i * 2;
    ceilIdx.push(n, n + 1, n + 3, n, n + 3, n + 2);
  }
  const RM = ROT_R + 0.05;
  const ceilUv: number[] = [];
  for (let i = 0; i < ceilPos.length; i += 3) ceilUv.push(0.5 + (ceilPos[i] - C.x) / (2 * RM), 0.5 + (ceilPos[i + 2] - C.z) / (2 * RM));
  const cg = trackGeo(new THREE.BufferGeometry());
  cg.setAttribute("position", new THREE.Float32BufferAttribute(ceilPos, 3));
  cg.setAttribute("uv", new THREE.Float32BufferAttribute(ceilUv, 2));
  cg.setIndex(ceilIdx);
  const ceilTex = rotundaCeilingTexture(RM, OC);
  ceilTex.anisotropy = 8;
  scene.add(new THREE.Mesh(cg, trackMat(new THREE.MeshBasicMaterial({ map: ceilTex, side: THREE.DoubleSide }))));
  // Radial coffer ribs (matte espresso) and recessed perimeter / oculus ring mouldings.
  {
    const RIBS = 16;
    const r0 = OC + 0.62;
    const r1 = ROT_R - 0.12;
    const ribGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.14, r1 - r0));
    const ribMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x5b4332 }));
    for (let i = 0; i < RIBS; i++) {
      // Ribs sit on the gaps between the coffers painted in rotundaCeilingTexture:
      // canvas angle a maps to world direction (cos a, -sin a) through the planar UVs.
      const a = (i / RIBS) * Math.PI * 2;
      const dx = Math.cos(a);
      const dz = -Math.sin(a);
      const rm = (r0 + r1) / 2;
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(C.x + dx * rm, ROT_H - 0.075, C.z + dz * rm);
      rib.rotation.y = Math.atan2(dx, dz);
      scene.add(rib);
    }
    const moulding = (r: number, tube: number, y: number, color: number) => {
      const t = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r, tube, 8, 128)), trackMat(new THREE.MeshBasicMaterial({ color })));
      t.rotation.x = Math.PI / 2;
      t.position.set(C.x, y, C.z);
      scene.add(t);
    };
    moulding(r0 - 0.02, 0.07, ROT_H - 0.08, 0x5b4332);
    moulding(r0 - 0.02, 0.03, ROT_H - 0.17, 0x9a7a48);
    moulding(ROT_R - 0.2, 0.09, ROT_H - 0.1, 0x5b4332);
    moulding(ROT_R - 0.2, 0.03, ROT_H - 0.21, 0x9a7a48);
  }
  // Oculus: bright sky disc above, with a slim dark rim and a soft light ring.
  const sky = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(OC + 0.9, 64)), trackMat(new THREE.MeshBasicMaterial({ map: oculusTexture() })));
  sky.rotation.x = Math.PI / 2;
  sky.position.set(C.x, ROT_H + 0.7, C.z);
  scene.add(sky);
  const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(OC + 0.06, OC + 0.06, 0.72, 64, 1, true)), trackMat(new THREE.MeshBasicMaterial({ color: 0xe6dcc8, side: THREE.BackSide })));
  rim.position.set(C.x, ROT_H + 0.36, C.z);
  scene.add(rim);
  const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(OC + 0.08, 0.05, 8, 64)), trackMat(new THREE.MeshBasicMaterial({ color: 0x8a6a3e })));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(C.x, ROT_H - 0.01, C.z);
  scene.add(ring);
  const glow = new THREE.Mesh(trackGeo(new THREE.RingGeometry(OC + 0.14, OC + 0.5, 64)), trackMat(new THREE.MeshBasicMaterial({ color: 0xfbf4e4, side: THREE.DoubleSide })));
  glow.rotation.x = Math.PI / 2;
  glow.position.set(C.x, ROT_H - 0.012, C.z);
  scene.add(glow);
  // Cornice line around the top of the wall.
  const cornice = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(ROT_R - 0.02, 0.045, 6, 128)), trackMat(new THREE.MeshBasicMaterial({ color: 0xdccfb4 })));
  cornice.rotation.x = Math.PI / 2;
  cornice.position.set(C.x, ROT_H - 0.12, C.z);
  scene.add(cornice);

  // (The old flat path disc + rings are replaced by the inlaid medallion floor above.)

  // Portraits around the curved wall, clockwise from the entrance.
  const years = [...rotundaCards].sort((a, b) => a - b);
  // One card-width slot after the newest inductee (Hedvig Lindahl, 2025) holds an
  // empty frame for the upcoming 2026 inductee (no portrait, no name).
  const RESERVED_SLOTS = 1;
  const n = years.length + RESERVED_SLOTS;
  const start = door + 0.2;
  const span = Math.PI * 2 - 2 * door - 0.4;
  const step = span / n;
  const cut = cutoutSize(CARD_W, CARD_H);
  const cardGeo = trackGeo(new THREE.PlaneGeometry(cut.w, cut.h));
  // Rotunda plaques hang ROTUNDA_CARD_STANDOFF further into the room than the corridor ones
  // (card 75 mm in front of the wall radius instead of 60 mm). On the curved wall the flat
  // plaque's outer chamfer edge swings back toward the wall by ~19 mm (sagitta), which put the
  // left/right chamfer feet of the outer walnut slab ~4-5 mm BEHIND the wall surface, so the
  // wall cut through the plaque's side edges (flicker / shimmer, worst from down the hallway).
  // The extra 15 mm keeps those edges ~10 mm in front of the wall; the plaque back is extended
  // by the same 15 mm (backExtend) so it stays buried in the wall and no gap opens behind it.
  // 45 mm (was 15 mm): the charcoal portrait band and its brass hairlines hug the curved wall
  // 17-24 mm in front of it, and at the plaque's left/right edges (|x| ~ 0.75 m) the curved band
  // swings ~34 mm toward the room, cutting through the outer walnut slab's side edges / chamfer
  // feet. 45 mm puts those edges >= 15 mm in front of the hairlines.
  const ROTUNDA_CARD_STANDOFF = 0.045;
  // Wall drop shadow follows the curved wall 33 mm in front of it (centre 72 mm behind the card
  // plane): far enough back that its edges, which swing forward with the wall, stay >= 10 mm
  // behind the plaque's chamfer feet, yet >= 9 mm in front of the brass hairlines everywhere.
  const rotundaCurve = { cardR: ROT_R - 0.06 - ROTUNDA_CARD_STANDOFF, wallR: ROT_R, shadowStandoff: 0.033 };
  years.forEach((year, i) => {
    // negative theta direction = clockwise as seen from above? checked visually.
    const th = -(start + step * (i + 0.5));
    const p = at(th, ROT_R - 0.06 - ROTUNDA_CARD_STANDOFF, 1.8);
    const mat = trackMat(cutoutCardMaterial());
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.position.set(p.x, p.y, p.z);
    mesh.rotation.y = Math.atan2(C.x - p.x, C.z - p.z);
    // Curve the card slightly? Flat is fine at this radius.
    mesh.userData.year = year;
    scene.add(mesh);
    mountPlaque(mesh, cut.w, cut.h, year, trackGeo, trackMat, { curvedWall: rotundaCurve, backExtend: ROTUNDA_CARD_STANDOFF });
    pickables.push(mesh);
    // Normal points from the curved wall toward the rotunda centre.
    const rl = Math.hypot(C.x - p.x, C.z - p.z) || 1;
    spots.push({ year, x: p.x, z: p.z, nx: (C.x - p.x) / rl, nz: (C.z - p.z) / rl });
  });
  {
    const th = -(start + step * (years.length + 0.5));
    const p = at(th, ROT_R - 0.06 - ROTUNDA_CARD_STANDOFF, 1.8);
    const yaw = Math.atan2(C.x - p.x, C.z - p.z);
    // The same 4A two-step walnut plaque as every inductee, with a blank recessed slot awaiting 2026 (no plate).
    const frame = new THREE.Mesh(cardGeo, emptySlotMaterial(trackMat));
    frame.position.set(p.x, p.y, p.z);
    frame.rotation.y = yaw;
    frame.name = "emptyInducteeFrame2026";
    scene.add(frame);
    mountPlaque(frame, cut.w, cut.h, 2026, trackGeo, trackMat, {
      cardShadow: false,
      curvedWall: rotundaCurve,
      backExtend: ROTUNDA_CARD_STANDOFF,
    });
  }

  // Vertical decade numerals on the curved wall above the first card of each decade.
  const marks: [string, number][] = [["2010S", -(start + step * 0.05)]];
  const i2020 = years.findIndex((y) => y >= 2020);
  if (i2020 > 0) marks.push(["2020S", -(start + step * i2020)]);
  for (const [text, th] of marks) {
    const p = at(th, ROT_R - 0.06, 0);
    // Same lowered top as the 2000 marker in the corridor, so 2010 and 2020 sit at portrait height.
    placeEraLetters(scene, text.replace(/S$/, ""), { x: p.x, z: p.z }, Math.atan2(C.x - p.x, C.z - p.z), ERA_LOWER_TOP, trackGeo, trackMat, 2.35, "light");
  }
  void marks;
}


/** Seeded PRNG so the terrazzo speckle is identical on every load. */
function rng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Rotunda floor: inlaid radial museum medallion (warm sandstone + terrazzo rings,
 * dark walnut inlay bands, antique-brass compass lines, 8-point compass star and
 * a walnut/brass centre medallion). Radius RM metres maps to the canvas edge.
 */
function rotundaFloorTexture(RM: number): THREE.CanvasTexture {
  const S = 2048;
  return canvasTexture((g) => {
    const k = S / (2 * RM); // px per metre
    const rnd = rng(57);
    // Warm pale honey-oak wide planks (Billy t821u): sunlit natural pale oak, smooth, understated.
    const plankW = 0.19; // m
    const tones = ["#d9b98c", "#d4b385", "#debf93", "#d1b082", "#dcc08f", "#d7b789"];
    const pw = plankW * k;
    let row = 0;
    for (let y = 0; y < S; y += pw, row++) {
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.fillRect(0, y, S, pw + 1);
      // Soft lengthwise grain.
      for (let i = 0; i < 9; i++) {
        const yy = y + 2 + rnd() * (pw - 4);
        g.strokeStyle = rnd() < 0.5 ? "rgba(150,112,66,0.07)" : "rgba(250,236,208,0.10)";
        g.lineWidth = 0.8 + rnd() * 1.4;
        g.beginPath();
        g.moveTo(0, yy);
        g.bezierCurveTo(S * 0.33, yy + (rnd() - 0.5) * 2.5, S * 0.66, yy + (rnd() - 0.5) * 2.5, S, yy);
        g.stroke();
      }
      // Staggered end joints (~2.2 m boards).
      const step = 2.2 * k;
      for (let x = ((row * 0.37) % 1) * step; x < S; x += step) {
        g.fillStyle = "rgba(140,104,60,0.22)";
        g.fillRect(x, y, 1.4, pw);
      }
      // Hairline seam between planks.
      g.fillStyle = "rgba(138,102,58,0.26)";
      g.fillRect(0, y, S, 1.3);
    }
  }, S, S);
}

/** Rotunda ceiling: radial coffers in matte cream with soft recess shading and brass rosettes. */
function rotundaCeilingTexture(RM: number, oc: number): THREE.CanvasTexture {
  const S = 2048;
  return canvasTexture((g) => {
    const c = S / 2;
    const k = c / RM;
    g.fillStyle = "#efe6d4";
    g.fillRect(0, 0, S, S);
    const SEG = 16;
    const tiers = [oc + 0.55, 4.35, 5.75, 7.15, RM - 0.25];
    const gapA = 0.1; // rib half-gap (m) around each coffer
    for (let t = 0; t < tiers.length - 1; t++) {
      const r0 = tiers[t] + 0.12;
      const r1 = tiers[t + 1] - 0.12;
      for (let i = 0; i < SEG; i++) {
        const mid = ((i + 0.5) / SEG) * Math.PI * 2;
        const half = Math.PI / SEG;
        const layer = (inset: number, col: string) => {
          const a0 = mid - half + (gapA + inset) / ((r0 + r1) / 2);
          const a1 = mid + half - (gapA + inset) / ((r0 + r1) / 2);
          g.fillStyle = col;
          g.beginPath();
          g.arc(c, c, (r1 - inset) * k, a0, a1);
          g.arc(c, c, (r0 + inset) * k, a1, a0, true);
          g.closePath();
          g.fill();
        };
        layer(0, "#cdbd9f"); // stepped frame (shadowed)
        layer(0.07, "#e3d6bd");
        layer(0.16, "#f7f0e2"); // lit recessed panel
        const rr = ((r0 + r1) / 2) * k;
        g.fillStyle = "#a8874f";
        g.beginPath();
        g.arc(c + Math.cos(mid) * rr, c + Math.sin(mid) * rr, 0.07 * k, 0, Math.PI * 2);
        g.fill();
      }
    }
  }, S, S);
}

/** Warm sky-lit oculus glass: soft warm white centre fading to a pale sky edge. */
function oculusTexture(): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, "#fffaf0");
    gr.addColorStop(0.55, "#f6eedd");
    gr.addColorStop(1, "#dfe9ec");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, 256, 256);
}

/** Empty frame for the next (2026) inductee: walnut molding, brass fillet, recessed matte backing. */
function emptyFrameTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = Math.round(W * (CARD_H / CARD_W));
  return canvasTexture((g) => {
    const m = Math.round(W * 0.075);
    g.fillStyle = "#4a3324";
    g.fillRect(0, 0, W, H);
    // Bevel: lit top/left, shadowed bottom/right.
    g.fillStyle = "#6b4c36";
    g.fillRect(0, 0, W, 6);
    g.fillRect(0, 0, 6, H);
    g.fillStyle = "#2e2018";
    g.fillRect(0, H - 6, W, 6);
    g.fillRect(W - 6, 0, 6, H);
    g.strokeStyle = "#5e4331";
    g.lineWidth = 3;
    g.strokeRect(m * 0.45, m * 0.45, W - m * 0.9, H - m * 0.9);
    // Antique-brass fillet.
    g.fillStyle = "#a8874f";
    g.fillRect(m - 5, m - 5, W - 2 * m + 10, H - 2 * m + 10);
    // Recessed matte backing with soft inner shadow.
    g.fillStyle = "#c6cdbd";
    g.fillRect(m, m, W - 2 * m, H - 2 * m);
    const sh = g.createLinearGradient(0, m, 0, m + 40);
    sh.addColorStop(0, "rgba(40,30,20,0.32)");
    sh.addColorStop(1, "rgba(40,30,20,0)");
    g.fillStyle = sh;
    g.fillRect(m, m, W - 2 * m, 40);
    const sl = g.createLinearGradient(m, 0, m + 28, 0);
    sl.addColorStop(0, "rgba(40,30,20,0.22)");
    sl.addColorStop(1, "rgba(40,30,20,0)");
    g.fillStyle = sl;
    g.fillRect(m, m, 28, H - 2 * m);
  }, W, H);
}

/** Tiny brass "2026" plate under the empty frame. */
function yearPlateTexture(text: string): THREE.CanvasTexture {
  const tex = canvasTexture((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#c2a266");
    gr.addColorStop(1, "#9c7c45");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#6e5430";
    g.lineWidth = 4;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 " + Math.round(h * 0.62) + "px Teko, sans-serif";
    g.fillText(text, w / 2, h / 2 + 4);
  }, 256, 72);
  return tex;
}

let teko: Font | null = null;

/**
 * Era marker: large dimensional letters stacked vertically (2 / 0 / 0 / 0, or
 * PIONEERS), in Teko, dark bronze-black, standing slightly off the wall with a
 * soft offset shadow and a small orange accent at the foot.
 * top is the top of the stack; the wall point faces into the room.
 */
/** Era lettering tone in the main hall: dark bronze on the light sandstone, linen, taupe and sage walls; warm cream on the muted slate. */
function eraLetterTone(side: 1 | -1, s: number): "dark" | "light" {
  const c = mainWallColor(side, s);
  void c;
  return "dark"; // moments wall is warm ivory now (Billy t821u); dark bronze reads on every light wall
}

/** Top of the 2000, 2010 and 2020 stacks: centres the four digits on the portrait centre line (about eye level). */
const ERA_LOWER_TOP = 2.84;

function placeEraLetters(
  scene: THREE.Scene,
  text: string,
  wall: Pt,
  yaw: number,
  top: number,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: TrackMat,
  maxHeight = 2.9,
  tone: "dark" | "light" = "dark",
): void {
  if (!teko) teko = new Font(tekoFont as unknown as ConstructorParameters<typeof Font>[0]);
  const chars = [...text];
  const n = chars.length;
  const size = Math.min(0.62, maxHeight / (n * 0.92 + 0.5));
  const step = size * 0.92;
  const group = new THREE.Group();
  group.position.set(wall.x, 0, wall.z);
  group.rotation.y = yaw;
  scene.add(group);
  // Dark bronze-black on the light sandstone walls; warm cream on the darker earth-tone walls.
  const face =
    tone === "light"
      ? trackMat(new THREE.MeshStandardMaterial({ color: 0xf1e6d2, metalness: 0.25, roughness: 0.5 }))
      : trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2c22, metalness: 0.55, roughness: 0.42 }));
  const shadow =
    tone === "light"
      ? trackMat(new THREE.MeshBasicMaterial({ color: 0x1c120c, transparent: true, opacity: 0.42 }))
      : trackMat(new THREE.MeshBasicMaterial({ color: 0x8d7a62, transparent: true, opacity: 0.38 }));
  chars.forEach((ch, i) => {
    const small = i === n - 1 && ch === "S" && n > 1 && /\d/.test(chars[i - 1]);
    const sz = small ? size * 0.62 : size;
    const geo = trackGeo(new TextGeometry(ch, { font: teko!, size: sz, depth: small ? 0.025 : 0.035, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.004, bevelSegments: 2 }));
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const cx = (bb.min.x + bb.max.x) / 2;
    const cy = (bb.min.y + bb.max.y) / 2;
    const y = top - step * (i + 0.5);
    const m = new THREE.Mesh(geo, face);
    m.position.set(-cx, y - cy, 0.012);
    group.add(m);
    const sh = new THREE.Mesh(geo, shadow);
    sh.position.set(-cx + 0.025, y - cy - 0.03, 0.004);
    sh.scale.z = 0.1;
    group.add(sh);
  });
}

/** Entrance wall at s = ENTRANCE_S, with a doorway left open for the glass doors. */
const DOOR_W = 3.8;
const DOOR_H = 2.55;
const TITLE_Y = 3.1;

function entranceWall(
  wall: number[],
  wallIdx: number[],
  base: number[],
  baseIdx: number[],
  a: Pt,
  b: Pt,
): void {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const ux = (b.x - a.x) / len;
  const uz = (b.z - a.z) / len;
  const mid = len / 2;
  const l = mid - DOOR_W / 2;
  const r = mid + DOOR_W / 2;
  const at_ = (d: number): Pt => ({ x: a.x + ux * d, z: a.z + uz * d });
  const pL = at_(l);
  const pR = at_(r);
  // Side pieces, full height, with baseboard.
  band(wall, wallIdx, base, baseIdx, a, pL);
  band(wall, wallIdx, base, baseIdx, pR, b);
  // Header above the doors.
  pushQuad(wall, wallIdx, at(pL, DOOR_H), at(pR, DOOR_H), at(pR, CEILING), at(pL, CEILING));
}

type TrackGeo = <T extends THREE.BufferGeometry>(geo: T) => T;
type TrackMat = <T extends THREE.Material>(mat: T) => T;

function _unusedPlaceDoors(
  scene: THREE.Scene,
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  garbage: { maps: Set<THREE.Texture> },
): void {
  const f = frameAt(ENTRANCE_S);
  const group = new THREE.Group();
  // Local +z points out of the hall through the doorway; local +x runs along the wall.
  group.position.set(f.x, 0, f.z);
  group.rotation.y = Math.atan2(-f.tx, -f.tz);
  scene.add(group);

  const metal = trackMat(new THREE.MeshBasicMaterial({ color: 0x2c2825 }));
  const metalLight = trackMat(new THREE.MeshBasicMaterial({ color: 0x4a4440 }));
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = metal) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  const W = DOOR_W;
  const H = DOOR_H;
  const side = 0.72; // fixed sidelight on each side
  const jamb = 0.07;
  const leafW = (W - side * 2) / 2;

  // The former opaque daylight backdrop 0.55 m outside the glass is removed so the
  // front parking lot and approach walkway are visible through the entrance doors.

  // Glass: slightly tinted, a little transparent so the daylight shows through, with a soft reflection streak.
  const glassTex = canvasTexture((g, w, h) => {
    g.fillStyle = "#c9d9df";
    g.fillRect(0, 0, w, h);
    const streak = g.createLinearGradient(0, h, w, 0);
    streak.addColorStop(0.0, "rgba(255,255,255,0)");
    streak.addColorStop(0.36, "rgba(255,255,255,0)");
    streak.addColorStop(0.46, "rgba(255,255,255,0.55)");
    streak.addColorStop(0.52, "rgba(255,255,255,0.18)");
    streak.addColorStop(0.62, "rgba(255,255,255,0)");
    streak.addColorStop(1.0, "rgba(255,255,255,0)");
    g.fillStyle = streak;
    g.fillRect(0, 0, w, h);
    const top = g.createLinearGradient(0, 0, 0, h);
    top.addColorStop(0, "rgba(255,255,255,0.35)");
    top.addColorStop(0.5, "rgba(255,255,255,0)");
    g.fillStyle = top;
    g.fillRect(0, 0, w, h);
  }, 256, 256);
  garbage.maps.add(glassTex);
  const glass = trackMat(
    new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide }),
  );
  const pane = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), glass);
    m.position.set(x, y, 0.0);
    group.add(m);
  };
  pane(W, H, 0, H / 2);

  const fz = 0.0;
  const fd = 0.09;
  // Outer frame.
  box(jamb, H + jamb, fd, -W / 2, H / 2, fz);
  box(jamb, H + jamb, fd, W / 2, H / 2, fz);
  box(W + jamb * 2, jamb, fd, 0, H + jamb / 2, fz);
  // Threshold.
  box(W + jamb * 2, 0.035, 0.16, 0, 0.0175, fz, metalLight);
  // Mullions between sidelights and doors.
  const mullX = W / 2 - side;
  box(0.06, H, fd, -mullX, H / 2, fz);
  box(0.06, H, fd, mullX, H / 2, fz);
  // Meeting stile between the two leaves.
  box(0.05, H, fd, 0, H / 2, fz);
  // Door leaf rails: bottom kick rail and top rail on each leaf.
  for (const sgn of [-1, 1]) {
    const cx = sgn * leafW / 2;
    box(leafW, 0.2, fd * 0.8, cx, 0.1, fz);
    box(leafW, 0.07, fd * 0.8, cx, H - 0.035, fz);
    // Push bar across each leaf.
    const barY = 1.05;
    box(leafW - 0.22, 0.045, 0.035, cx, barY, -0.075, metalLight);
    for (const e of [-1, 1]) {
      box(0.03, 0.03, 0.07, cx + e * (leafW - 0.22) / 2, barY, -0.04, metalLight);
    }
  }
}

/** Map exhibit on the end wall of the right-hand corridor. Returns the panel position. */
function placeMapExhibit(
  scene: THREE.Scene,
  rings: Ring[],
  pickables: THREE.Object3D[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: TrackGeo,
  trackMat: TrackMat,
): Pt {
  // Centred on the exact midpoint of the cove's left wall (jamb at the cove mouth to
  // the back corner by the Research Library sign) and enlarged: the framed map spans
  // about 75% of that wall, with balanced margins on both sides.
  const L0 = rings[1].left;
  const L1 = rings[rings.length - 1].left;
  const wallLen = Math.hypot(L1.x - L0.x, L1.z - L0.z) || 1;
  const end = { x: (L0.x + L1.x) / 2, z: (L0.z + L1.z) / 2 };
  const wMid = rings[Math.floor(rings.length / 2)];
  let nx = -(L1.z - L0.z) / wallLen;
  let nz = (L1.x - L0.x) / wallLen;
  if (nx * (wMid.x - end.x) + nz * (wMid.z - end.z) < 0) {
    nx = -nx;
    nz = -nz;
  }
  const yaw = Math.atan2(nx, nz);

  const frame = 0.08;
  const MAT = 0.2; // cream mat + dark frame beyond the map edge, total per side
  const framedW = wallLen * MAP_WALL_FRACTION;
  const mapW = framedW - 2 * MAT;
  const mapH = mapW * (520 / 960);
  const framedH = mapH + 2 * MAT;
  // No plaque under the map: centre the framed map vertically on the wall face
  // between the top of the baseboard (BASE) and the ceiling (CEILING).
  const cy = (BASE + CEILING) / 2;

  const canvas = mapTextureCanvas();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  garbage.maps.add(tex);

  const panel = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(mapW, mapH)),
    trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })),
  );
  panel.position.set(end.x + nx * 0.05, cy, end.z + nz * 0.05);
  panel.rotation.y = yaw;
  panel.userData.exhibit = "map";
  scene.add(panel);
  pickables.push(panel);

  // Thin dark frame: a slightly larger dark plane behind the map, plus a narrow cream mat.
  const dark = trackMat(new THREE.MeshBasicMaterial({ color: 0x2a1e16, side: THREE.DoubleSide }));
  const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf7f1e6, side: THREE.DoubleSide }));
  const backing = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(framedW, framedH)), dark);
  backing.position.set(end.x + nx * 0.025, cy, end.z + nz * 0.025);
  backing.rotation.y = yaw;
  scene.add(backing);
  const matBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(mapW + 0.16, mapH + 0.16)), mat);
  matBoard.position.set(end.x + nx * 0.038, cy, end.z + nz * 0.038);
  matBoard.rotation.y = yaw;
  scene.add(matBoard);

  return { x: panel.position.x, z: panel.position.z };
}


/** Framed World Map width as a fraction of the cove left wall's length. */
const MAP_WALL_FRACTION = 0.75;

/**
 * "Foundations of the Game": a wall-mounted interactive screen on one side wall of the
 * map cove, with a small museum plaque beneath it. Clicking the screen opens the
 * Foundations overlay with tabs for each topic.
 */
/** Wide Women's Int'l Soccer screen on the right cove wall (metres). */
const INTL_SCREEN_W = 3.4;
const INTL_SCREEN_H = 1.9;
/** Shift of the screen centre along the wall from the old pair midpoint, toward the cove mouth. */
const INTL_SCREEN_SHIFT = -0.25;

function placeFoundationsScreen(
  scene: THREE.Scene,
  rings: Ring[],
  pickables: THREE.Object3D[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  side: "left" | "right" = "right",
): Pt {
  const k = Math.max(2, Math.floor((rings.length - 1) * 0.55));
  const a = rings[k - 1];
  const b = rings[Math.min(k + 1, rings.length - 1)];
  const p0 = a[side];
  const p1 = b[side];
  const mid = { x: (p0.x + p1.x) / 2, z: (p0.z + p1.z) / 2 };
  const c = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  let nx = c.x - mid.x;
  let nz = c.z - mid.z;
  const nl = Math.hypot(nx, nz) || 1;
  nx /= nl;
  nz /= nl;
  const yaw = Math.atan2(nx, nz);
  // Along-wall unit vector (toward the map end of the cove).
  let ux = p1.x - p0.x;
  let uz = p1.z - p0.z;
  const ul = Math.hypot(ux, uz) || 1;
  ux /= ul;
  uz /= ul;

  // Two matching portrait screens side by side in museum framing: Women's Int'l Soccer
  // (1968-2004) nearer the cove mouth, Foundations of the Game beside it (deeper), so the
  // College Goalkeepers lectern can stand just past Foundations, clear of the visitors' routes.
  // Women's Int'l Soccer now has this cove wall to itself and is a wide landscape
  // screen, close to the World Map's 3.7 m width, centred on the wall with clear
  // margins to the cove mouth and to the corner where the College Yearbook stands.
  const sw = INTL_SCREEN_W;
  const sh = INTL_SCREEN_H;
  const cy = 1.72; // bottom edge ~0.77 m, top ~2.67 m (cove ceiling 3.68)
  const PAIR = 0.98; // centre offset of each screen from the wall midpoint (0.29 m gap)
  const CW = 1680;
  const CH = Math.round(CW * (sh / sw));
  const dark = trackMat(new THREE.MeshBasicMaterial({ color: 0x1f1a17 }));
  const trim = trackMat(new THREE.MeshBasicMaterial({ color: 0xb08a3e }));
  const shadowTex = softShadowTexture();
  garbage.maps.add(shadowTex);
  const shadowMat = trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));

  const decorate = (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = "#3a3129";
    g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * 0.5, h * 0.18, 10, w * 0.5, h * 0.18, w * 0.9);
    glow.addColorStop(0, "rgba(224, 122, 40, 0.16)");
    glow.addColorStop(1, "rgba(224, 122, 40, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(224, 122, 40, 0.55)";
    g.lineWidth = 5;
    for (const r of [230, 150]) {
      g.beginPath();
      g.arc(w * 0.9, h * 0.93, r, Math.PI, Math.PI * 1.5);
      g.stroke();
    }
    g.strokeStyle = "rgba(247, 241, 230, 0.18)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(70, h - 150);
    g.lineTo(w - 70, h - 150);
    g.stroke();
  };
  const fitFont = (g: CanvasRenderingContext2D, text: string, weight: string, size: number, family: string, maxW: number) => {
    let s = size;
    g.font = weight + " " + s + "px " + family;
    while (s > 18 && g.measureText(text).width > maxW) {
      s -= 2;
      g.font = weight + " " + s + "px " + family;
    }
    return s;
  };
  // Landscape layout for the wide Women's Int'l Soccer screen: title block on the
  // left, the three topics listed on the right, drawn at the screen's own aspect.
  const drawWideScreen = (title: string[], kicker: string, items: string[], foot: string) =>
    canvasTexture(
      (g, w, h) => {
        g.fillStyle = "#3a3129";
        g.fillRect(0, 0, w, h);
        const glow = g.createRadialGradient(w * 0.3, h * 0.2, 10, w * 0.3, h * 0.2, w * 0.6);
        glow.addColorStop(0, "rgba(224, 122, 40, 0.16)");
        glow.addColorStop(1, "rgba(224, 122, 40, 0)");
        g.fillStyle = glow;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(224, 122, 40, 0.55)";
        g.lineWidth = 5;
        for (const r of [250, 165]) {
          g.beginPath();
          g.arc(w * 0.97, h * 1.02, r, Math.PI, Math.PI * 1.5);
          g.stroke();
        }
        const L = 96;
        const split = Math.round(w * 0.55);
        g.strokeStyle = "rgba(247, 241, 230, 0.18)";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(split, 120);
        g.lineTo(split, h - 120);
        g.stroke();
        g.textAlign = "left";
        g.textBaseline = "alphabetic";
        const leftMax = split - L - 70;
        g.fillStyle = "#f0c08a";
        fitFont(g, kicker, "600", 38, "Montserrat, sans-serif", leftMax);
        g.fillText(kicker, L, 170);
        g.fillStyle = "#e07a28";
        g.fillRect(L, 200, 120, 10);
        g.fillStyle = "#f7f1e6";
        let y = 370;
        for (const line of title) {
          const fs = fitFont(g, line, "600", 176, "Teko, sans-serif", leftMax);
          g.fillText(line, L - 4, y);
          y += Math.round(fs * 0.9);
        }
        g.fillStyle = "#f0c08a";
        fitFont(g, foot, "500", 40, "Montserrat, sans-serif", leftMax);
        g.fillText(foot, L, h - 90);
        const R = split + 90;
        const rightMax = w - R - 80;
        let ry = h * 0.5 - (items.length - 1) * 62 + 18;
        for (const t of items) {
          fitFont(g, t, "500", 60, "Montserrat, sans-serif", rightMax - 60);
          g.fillStyle = "#e07a28";
          g.fillRect(R, ry - 36, 22, 22);
          g.fillStyle = "#e8dcc8";
          g.fillText(t, R + 52, ry);
          ry += 124;
        }
      },
      CW,
      CH,
    );

  const drawScreen = (title: string[], kicker: string, items: string[], foot: string) =>
    canvasTexture(
      (g, w, h) => {
        decorate(g, w, h);
        const L = 78;
        const maxW = w - L * 2;
        g.textAlign = "left";
        g.textBaseline = "alphabetic";
        g.fillStyle = "#f0c08a";
        fitFont(g, kicker, "600", 30, "Montserrat, sans-serif", maxW);
        g.fillText(kicker, L, 128);
        g.fillStyle = "#e07a28";
        g.fillRect(L, 156, 96, 9);
        g.fillStyle = "#f7f1e6";
        let y = 290;
        for (const line of title) {
          const fs = fitFont(g, line, "600", 132, "Teko, sans-serif", maxW);
          g.fillText(line, L - 4, y);
          y += Math.round(fs * 0.9);
        }
        y += 40;
        g.font = "500 40px Montserrat, sans-serif";
        for (const t of items) {
          fitFont(g, t, "500", 40, "Montserrat, sans-serif", maxW - 40);
          g.fillStyle = "#e07a28";
          g.fillRect(L + 2, y - 26, 16, 16);
          g.fillStyle = "#e8dcc8";
          g.fillText(t, L + 38, y);
          y += 70;
        }
        g.fillStyle = "#f0c08a";
        fitFont(g, foot, "500", 34, "Montserrat, sans-serif", maxW);
        g.fillText(foot, L, h - 82);
      },
      CW,
      CH,
    );

  const mount = (along: number, tex: THREE.CanvasTexture, exhibit: string) => {
    garbage.maps.add(tex);
    tex.anisotropy = 4;
    const cx = mid.x + ux * along;
    const cz = mid.z + uz * along;
    const put = (mesh: THREE.Mesh, off: number, y: number) => {
      mesh.position.set(cx + nx * off, y, cz + nz * off);
      mesh.rotation.y = yaw;
      scene.add(mesh);
      return mesh;
    };
    const sh0 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sw + 0.5, sh + 0.5)), shadowMat);
    put(sh0, 0.012, cy - 0.04);
    sh0.raycast = () => {};
    const frameBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.16, sh + 0.16, 0.05)), dark);
    put(frameBack, 0.03, cy);
    const brass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.04, sh + 0.04, 0.012)), trim);
    put(brass, 0.058, cy);
    brass.raycast = () => {};
    const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.012, sh + 0.012, 0.008)), dark);
    put(bezel, 0.064, cy);
    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sw, sh)), trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
    put(screen, 0.07, cy);
    for (const m of [screen, frameBack, bezel]) {
      m.userData.exhibit = exhibit;
      pickables.push(m);
    }
    return { x: cx + nx * 0.06, z: cz + nz * 0.06 };
  };

  // Foundations of the Game now opens the gallery: on the left lobby wall between the
  // Museum Shop front and the PIONEERS lettering (see placeFoundationsLobby).
  void PAIR;
  const foundations = placeFoundationsLobby(
    scene,
    pickables,
    garbage,
    trackGeo,
    trackMat,
    drawFoundationsPoster(),
    "foundations",
  );
  // Women's Int'l Soccer is centred on the cove wall spot the pair used to share.
  mount(
    INTL_SCREEN_SHIFT,
    drawWideScreen(["WOMEN'S", "INT'L SOCCER", "(1968\u20132004)"], "ALL-TIME ELO & MATCH ARCHIVE", ["All-Time Elo Ratings", "Every Known Match", "Teams & Tournaments"], "Touch the screen to explore"),
    "intlSoccer",
  );
  return foundations;
}

/**
 * "Foundations of the Game" at the very beginning of the gallery walk: a wall-mounted
 * interactive screen on the left lobby wall, between the end of the Museum Shop front
 * (s = SHOP_S1) and the PIONEERS lettering, so visitors meet it before Pioneers.
 * Sized to the same aspect as the cove screens and fitted to the wall stretch with
 * clear space on both sides; aligned to the wall's own tangent / normal.
 */
/**
 * Dedicated portrait artwork for the lobby "Foundations of the Game" screen.
 * The canvas is drawn at exactly the screen plane's aspect (sw : sh), so nothing
 * is stretched, with generous margins and an airy Barlow Condensed hierarchy.
 */
function drawFoundationsPoster(): THREE.CanvasTexture {
  const sw = FOUNDATIONS_LOBBY_W;
  const sh = FOUNDATIONS_LOBBY_H;
  const W = 1400;
  const H = Math.round((W * sh) / sw);
  const draw = (g: CanvasRenderingContext2D, w: number, h: number) => {
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    const ls = (v: string) => {
      (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = v;
    };
    g.fillStyle = "#3a3129";
    g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * 0.32, h * 0.2, 10, w * 0.32, h * 0.2, w * 0.95);
    glow.addColorStop(0, "rgba(224, 122, 40, 0.17)");
    glow.addColorStop(1, "rgba(224, 122, 40, 0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(196, 154, 82, 0.55)";
    g.lineWidth = 3;
    g.strokeRect(46, 46, w - 92, h - 92);
    g.strokeStyle = "rgba(224, 122, 40, 0.5)";
    g.lineWidth = 5;
    for (const r of [210, 135]) {
      g.beginPath();
      g.arc(w - 70, h - 70, r, Math.PI, Math.PI * 1.5);
      g.stroke();
    }

    const L = 128;
    const R = w - 128;
    const maxW = R - L;
    const fit = (text: string, weight: string, size: number, max: number) => {
      let s = size;
      g.font = weight + " " + s + "px " + F;
      while (s > 18 && g.measureText(text).width > max) {
        s -= 2;
        g.font = weight + " " + s + "px " + F;
      }
      return s;
    };
    g.textAlign = "left";
    g.textBaseline = "alphabetic";

    // Kicker
    g.fillStyle = "#f0c08a";
    ls("9px");
    g.font = "600 46px " + F;
    g.fillText("INTERACTIVE  \u00b7  HISTORY", L, 236);
    ls("0px");
    g.fillStyle = "#e07a28";
    g.fillRect(L, 276, 128, 11);

    // Title
    g.fillStyle = "#f7f1e6";
    ls("3px");
    fit("FOUNDATIONS", "700", 236, maxW);
    g.fillText("FOUNDATIONS", L - 4, 560);
    fit("OF THE GAME", "700", 236, maxW);
    g.fillText("OF THE GAME", L - 4, 790);
    ls("0px");

    // Topic list
    const items = ["Dick, Kerr Ladies", "Copa 71", "Title IX", "The Women's College Game", "Dallas Sting Women's Youth Teams"];
    let y = 975;
    for (const t of items) {
      g.fillStyle = "#e07a28";
      g.fillRect(L + 2, y - 40, 22, 22);
      g.fillStyle = "#ecdfcc";
      ls("1.5px");
      fit(t, "500", 76, maxW - 64);
      g.fillText(t, L + 58, y);
      ls("0px");
      y += 112;
    }

    // Footer rule and prompt
    const fy = h - 250;
    g.strokeStyle = "rgba(247, 241, 230, 0.22)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(L, fy);
    g.lineTo(R - 230, fy);
    g.stroke();
    g.fillStyle = "#f0c08a";
    ls("4px");
    g.font = "500 52px " + F;
    g.fillText("TOUCH THE SCREEN TO EXPLORE", L, fy + 92);
    ls("0px");
  };
  const tex = canvasTexture(draw, W, H);
  tex.anisotropy = 8;
  if (typeof document !== "undefined" && document.fonts) {
    if (!document.querySelector("link[data-foundations-font], link[data-shop-font], link[data-mv-font]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.dataset.foundationsFont = "1";
      link.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&display=swap";
      document.head.appendChild(link);
    }
    Promise.all([
      document.fonts.load('700 236px "Barlow Condensed"'),
      document.fonts.load('600 46px "Barlow Condensed"'),
      document.fonts.load('500 76px "Barlow Condensed"'),
      document.fonts.load('500 52px "Barlow Condensed"'),
    ])
      .then(() => document.fonts.ready)
      .then(() => {
        const c = tex.image as HTMLCanvasElement;
        const g = c.getContext("2d");
        if (g) {
          draw(g, W, H);
          tex.needsUpdate = true;
        }
      })
      .catch(() => undefined);
  }
  return tex;
}

const FOUNDATIONS_LOBBY_W = 1.36;
const FOUNDATIONS_LOBBY_H = 1.80;
const PIONEERS_S = FIRST_CARD_S - 1.08;
function placeFoundationsLobby(
  scene: THREE.Scene,
  pickables: THREE.Object3D[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  tex: THREE.CanvasTexture,
  exhibit: string,
): Pt {
  const sw = FOUNDATIONS_LOBBY_W;
  const sh = FOUNDATIONS_LOBBY_H;
  const cy = 1.66;
  const outer = sw + 0.16; // dark frame back width
  // Wall arc length along the left wall.
  const arcTo = (s: number) => {
    let a = 0;
    let prev = frameAt(0).left;
    for (let q = 0.02; q <= s + 1e-9; q += 0.02) {
      const p = frameAt(q).left;
      a += Math.hypot(p.x - prev.x, p.z - prev.z);
      prev = p;
    }
    return a;
  };
  const sAtArcLen = (target: number) => {
    let lo = 0;
    let hi = 12;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (arcTo(mid) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  // From just past the shop front's end jamb to just before the PIONEERS letters.
  const from = arcTo(SHOP_S1) + 0.1;
  const to = arcTo(PIONEERS_S) - 0.22;
  const centreArc = (from + to) / 2;
  void outer;
  const s = sAtArcLen(centreArc);
  const wf = wallSurfaceFrame(s, 1);
  const nx = wf.nx;
  const nz = wf.nz;
  const yaw = Math.atan2(nx, nz);

  const dark = trackMat(new THREE.MeshBasicMaterial({ color: 0x1f1a17 }));
  const trim = trackMat(new THREE.MeshBasicMaterial({ color: 0xb08a3e }));
  const shadowTex = softShadowTexture();
  garbage.maps.add(shadowTex);
  const shadowMat = trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  garbage.maps.add(tex);
  tex.anisotropy = 4;
  const put = (mesh: THREE.Mesh, off: number, y: number) => {
    mesh.position.set(wf.p.x + nx * off, y, wf.p.z + nz * off);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    return mesh;
  };
  const sh0 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sw + 0.5, sh + 0.5)), shadowMat);
  put(sh0, 0.012, cy - 0.04);
  sh0.raycast = () => {};
  const frameBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.16, sh + 0.16, 0.05)), dark);
  put(frameBack, 0.03, cy);
  const brass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.04, sh + 0.04, 0.012)), trim);
  put(brass, 0.058, cy);
  brass.raycast = () => {};
  const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 0.012, sh + 0.012, 0.008)), dark);
  put(bezel, 0.064, cy);
  const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sw, sh)), trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
  put(screen, 0.07, cy);
  for (const m of [screen, frameBack, bezel]) {
    m.userData.exhibit = exhibit;
    pickables.push(m);
  }
  return { x: wf.p.x + nx * 0.06, z: wf.p.z + nz * 0.06 };
}

function hangSign(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  frame: Frame,
  side: 1 | -1,
  y: number,
  w: number,
  h: number,
  map: THREE.CanvasTexture,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
  trackMat: TrackMat,
): void {
  const outward = wallOutward(frame, side);
  const reach = side === 1 ? frame.hL : frame.hR;
  const x = frame.x + outward.x * (reach - 0.08);
  const z = frame.z + outward.z * (reach - 0.08);
  const yaw = Math.atan2(-outward.x, -outward.z);
  const mesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(w, h)),
    trackMat(new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  obstacles.push({ x, z, hx: w / 2, hz: 0.2, yaw });
}

function insideAny(corridors: ColPt[][], x: number, z: number): boolean {
  return corridors.some((pts) => insideCorridor(pts, x, z));
}

let mainColPts: ColPt[] | null = null;

function insideCorridor(pts: ColPt[], x: number, z: number): boolean {
  let best = Infinity;
  let allow = 0;
  let bestI = 0;
  let bestT = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const len2 = abx * abx + abz * abz || 1;
    let t = ((x - a.x) * abx + (z - a.z) * abz) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + abx * t;
    const cz = a.z + abz * t;
    const d = Math.hypot(x - cx, z - cz);
    if (d < best) {
      best = d;
      bestI = i;
      bestT = t;
      const lx = a.lx + (b.lx - a.lx) * t;
      const lz = a.lz + (b.lz - a.lz) * t;
      const side = (x - cx) * lx + (z - cz) * lz;
      const hL = a.hL + (b.hL - a.hL) * t;
      const hR = a.hR + (b.hR - a.hR) * t;
      allow = (side >= 0 ? hL : hR) - RADIUS;
    }
  }
  if (bestI === 0 && bestT === 0) {
    const a = pts[0];
    // Keep the visitor a little back from the entrance doors so the glass never clips the camera.
    if ((x - a.x) * a.tx + (z - a.z) * a.tz < ENTRANCE_MARGIN) return false;
  }
  if (pts === mainColPts && bestI === pts.length - 2 && bestT === 1) {
    const b = pts[pts.length - 1];
    if ((x - b.x) * b.tx + (z - b.z) * b.tz > 0.04) {
      // Past the end of the hall: allowed inside the rotunda.
      const rc = rotundaCenter();
      return Math.hypot(x - rc.x, z - rc.z) < ROT_R - RADIUS;
    }
  }
  return best <= allow + 0.03;
}

/**
 * Slide a blocked step from (ox, oz) toward the blocked target (tx, tz).
 * Obstacles are oriented boxes; the player is tested as the same padded footprint hitObstacle
 * uses (RADIUS * 0.72 along the box local x, RADIUS along local z). Each sub-step moves toward
 * the target, then pushes the player out of any padded box along the face it came from (the
 * minimum-penetration face otherwise), which removes only the into-surface component and keeps
 * the tangential one. Room boundaries (walkable-region edges) are handled by backing up to the
 * last valid point and projecting the leftover motion onto the boundary tangent estimated from
 * the local walkable gradient. Returns null when no forward progress along the intended
 * direction is possible (head-on into a surface), so callers can fall back.
 */
function makeSlider(
  obstacles: Obstacle[],
  inRegion: (x: number, z: number) => boolean,
) {
  const PX = RADIUS * 0.72;
  const PZ = RADIUS;
  const EPS = 0.0015;
  const free = (x: number, z: number) => inRegion(x, z) && !hitObstacle(obstacles, x, z);

  const pushOut = (x: number, z: number, rx: number, rz: number): [number, number] => {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const box of obstacles) {
        const cos = Math.cos(box.yaw);
        const sin = Math.sin(box.yaw);
        const dx = x - box.x;
        const dz = z - box.z;
        let lx = dx * cos - dz * sin;
        let lz = dx * sin + dz * cos;
        const ex = box.hx + PX;
        const ez = box.hz + PZ;
        if (!(Math.abs(lx) < ex && Math.abs(lz) < ez)) continue;
        const rdx = rx - box.x;
        const rdz = rz - box.z;
        const rlx = rdx * cos - rdz * sin;
        const rlz = rdx * sin + rdz * cos;
        const refOutX = Math.abs(rlx) >= ex;
        const refOutZ = Math.abs(rlz) >= ez;
        let useX: boolean;
        if (refOutX && !refOutZ) useX = true;
        else if (refOutZ && !refOutX) useX = false;
        else useX = ex - Math.abs(lx) <= ez - Math.abs(lz);
        if (useX) {
          const sgn = Math.sign(refOutX ? rlx : lx) || 1;
          lx = sgn * (ex + EPS);
        } else {
          const sgn = Math.sign(refOutZ ? rlz : lz) || 1;
          lz = sgn * (ez + EPS);
        }
        x = box.x + lx * cos + lz * sin;
        z = box.z - lx * sin + lz * cos;
        moved = true;
      }
      if (!moved) break;
    }
    return [x, z];
  };

  // Inward normal of the walkable region near an outside point (points toward walkable space).
  const regionNormal = (x: number, z: number): [number, number] | null => {
    let gx = 0;
    let gz = 0;
    const R = 0.22;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const sx = Math.cos(a);
      const sz = Math.sin(a);
      if (inRegion(x + sx * R, z + sz * R)) {
        gx += sx;
        gz += sz;
      }
    }
    const m = Math.hypot(gx, gz);
    return m < 1e-4 ? null : [gx / m, gz / m];
  };

  return (ox: number, oz: number, tx: number, tz: number): { x: number; z: number } | null => {
    const total = Math.hypot(tx - ox, tz - oz);
    if (total < 1e-6) return null;
    const dirX = (tx - ox) / total;
    const dirZ = (tz - oz) / total;
    const n = Math.max(1, Math.ceil(total / 0.06));
    const sx = (tx - ox) / n;
    const sz = (tz - oz) / n;
    let cx = ox;
    let cz = oz;
    for (let i = 0; i < n; i++) {
      let nx = cx + sx;
      let nz = cz + sz;
      if (free(nx, nz)) {
        cx = nx;
        cz = nz;
        continue;
      }
      // Obstacle push-out (tangent slide).
      if (inRegion(nx, nz)) {
        [nx, nz] = pushOut(nx, nz, cx, cz);
        if (free(nx, nz)) {
          cx = nx;
          cz = nz;
          continue;
        }
      }
      // Boundary: back up to the last in-region point along this sub-step, then slide on the tangent.
      let ax = cx;
      let az = cz;
      let bx = nx;
      let bz = nz;
      if (!inRegion(cx, cz)) break;
      if (inRegion(nx, nz)) {
        // Still blocked by an obstacle after push-out.
      } else {
        for (let k = 0; k < 12; k++) {
          const mx = (ax + bx) / 2;
          const mz = (az + bz) / 2;
          if (inRegion(mx, mz)) {
            ax = mx;
            az = mz;
          } else {
            bx = mx;
            bz = mz;
          }
        }
        const nrm = regionNormal(bx, bz);
        if (nrm) {
          let rx = nx - ax;
          let rz = nz - az;
          // Remaining intended motion for this sub-step measured from the boundary point.
          rx = cx + sx - ax;
          rz = cz + sz - az;
          const into = rx * nrm[0] + rz * nrm[1];
          if (into < 0) {
            rx -= into * nrm[0];
            rz -= into * nrm[1];
          }
          const px = ax + rx;
          const pz = az + rz;
          if (free(px, pz)) {
            cx = px;
            cz = pz;
            continue;
          }
          const [qx, qz] = pushOut(px, pz, ax, az);
          if (free(qx, qz)) {
            cx = qx;
            cz = qz;
            continue;
          }
        }
      }
      // Could not advance this sub-step; keep last good position.
      if (free(ax, az) && hitObstacle(obstacles, ax, az) === false && (ax !== cx || az !== cz)) {
        cx = ax;
        cz = az;
      }
    }
    if (!free(cx, cz)) return null;
    const progress = (cx - ox) * dirX + (cz - oz) * dirZ;
    if (progress < 0.02 * total) return null;
    return { x: cx, z: cz };
  };
}

function hitObstacle(obstacles: Obstacle[], x: number, z: number): boolean {
  for (const box of obstacles) {
    const dx = x - box.x;
    const dz = z - box.z;
    const cos = Math.cos(box.yaw);
    const sin = Math.sin(box.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (box.ellipse) {
      // Elliptical footprint (Dick, Kerr oval wall): smooth boundary so visitors slide around the curves.
      const ax = box.hx + RADIUS * 0.86;
      const az = box.hz + RADIUS * 0.86;
      if ((lx * lx) / (ax * ax) + (lz * lz) / (az * az) < 1) return true;
      continue;
    }
    if (Math.abs(lx) < box.hx + RADIUS * 0.72 && Math.abs(lz) < box.hz + RADIUS) return true;
  }
  return false;
}

type PortraitSpot = { year: number; x: number; z: number; nx: number; nz: number };
const _fwd = new THREE.Vector3();
/**
 * True when the point is in front of the camera: the horizontal camera forward and
 * the direction to the point agree (dot > 0.45, about 63 degrees either side). Keeps
 * card labels from popping up when the visitor's back is turned to the wall.
 */
function facing(camera: THREE.Camera, p: Pt, minDot = 0.45): boolean {
  camera.getWorldDirection(_fwd);
  const fl = Math.hypot(_fwd.x, _fwd.z);
  const dx = p.x - camera.position.x;
  const dz = p.z - camera.position.z;
  const dl = Math.hypot(dx, dz);
  if (fl < 1e-4 || dl < 1e-4) return true;
  return (_fwd.x * dx + _fwd.z * dz) / (fl * dl) > minDot;
}

/** Host prompt: show "Press Enter to speak with the host" within this range while looking toward the desk. */
const HOST_TALK_RANGE = 5.6;
/** Camera forward vs. direction to the host: >= 0.45 is within ~63 degrees of the centre of view. */
const HOST_TALK_DOT = 0.45;

/** Name prompt for portraits: max distance (unchanged), and how directly the visitor must look. */
const PORTRAIT_PROMPT_RANGE = 3.1;
/** Camera forward vs. direction to the portrait: >= 0.92 is within ~23 degrees of the centre of view. */
const PORTRAIT_GAZE_DOT = 0.92;
/** Camera forward vs. the direction straight into the portrait's wall: >= 0.65 is within ~49 degrees,
 *  so walking along a wall past portraits never triggers one. */
const PORTRAIT_WALL_DOT = 0.65;

function nearest(camera: THREE.Camera, spots: PortraitSpot[]): number | null {
  camera.getWorldDirection(_fwd);
  const fl = Math.hypot(_fwd.x, _fwd.z);
  if (fl < 1e-4) return null;
  const fx = _fwd.x / fl;
  const fz = _fwd.z / fl;
  let best: number | null = null;
  let bestGaze = -1;
  for (const spot of spots) {
    const d = Math.hypot(spot.x - camera.position.x, spot.z - camera.position.z);
    if (d >= PORTRAIT_PROMPT_RANGE || d < 1e-4) continue;
    const dx = (spot.x - camera.position.x) / d;
    const dz = (spot.z - camera.position.z) / d;
    const gaze = fx * dx + fz * dz;
    if (gaze < PORTRAIT_GAZE_DOT) continue;
    // The portrait normal points into the room, so looking at it means looking against it.
    if (-(fx * spot.nx + fz * spot.nz) < PORTRAIT_WALL_DOT) continue;
    if (gaze > bestGaze) {
      bestGaze = gaze;
      best = spot.year;
    }
  }
  return best;
}

function canvasTexture(
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  w: number,
  h: number,
): THREE.CanvasTexture {
  const [canvas, g] = createScaledCanvas(w, h, 512);
  if (!g) throw new Error("no canvas");
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function eraTexture(title: string, sub: string): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.fillStyle = "#f7f1e6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a1e16";
    g.lineWidth = 10;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "600 150px Teko, sans-serif";
    g.fillText(title.toUpperCase(), w / 2, h * 0.4);
    g.fillStyle = "#e07a28";
    g.fillRect(w / 2 - 48, h * 0.62, 96, 8);
    g.fillStyle = "#2a1e16";
    g.font = "500 40px Montserrat, sans-serif";
    g.fillText(sub, w / 2, h * 0.8);
  }, 1024, 320);
}


function buildList(list: HTMLElement, onPick: () => void): void {
  const head = document.createElement("div");
  head.className = "list-head";
  const h = document.createElement("h2");
  h.textContent = "Inductees";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "text-btn";
  close.textContent = "Close";
  close.addEventListener("click", () => {
    list.hidden = true;
  });
  head.append(h, close);
  list.append(head);
  for (const item of ERAS) {
    const block = document.createElement("section");
    const title = document.createElement("h3");
    title.textContent = `${eraLabel(item.era)}  ${eraRange(item.era)}`;
    block.append(title);
    for (const keeper of byEra(item.era)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${keeper.year}  ${keeper.name}`;
      btn.addEventListener("click", () => {
        onPick();
        openKeeper(keeper.year);
      });
      block.append(btn);
    }
    list.append(block);
  }
}

/**
 * Friendly cartoon host near the entrance lobby. Built from rounded primitives,
 * unlit flat colors to match the hall. Returns an update function for the idle
 * animation (bob, breathing, wave when the visitor is near).
 */
/** Reception host on the left flank of the foyer, just past the Museum Shop, leaving the centre sightline to the Dick, Kerr wall open. */
const HOST_S = -0.42 + 2.5 * RING_STEP; // 0.63, centre of the recessed reception alcove beside the Museum Shop doorway
/** Host stands inside the recessed alcove, behind the built-in counter. */
const HOST_LAT = 6.12;

type Host = { x: number; z: number; hit: THREE.Object3D; update: (t: number, near: boolean, dt: number) => void; thankYou?: () => void };

function placeHost(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  desk: Desk,
): Host {
  const f = frameAt(HOST_S);
  const x = f.x + f.lx * HOST_LAT;
  const z = f.z + f.lz * HOST_LAT;
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  // Face back toward the entrance / the visitor's start.
  const sp = frameAt(SPAWN_S);
  root.rotation.y = Math.atan2(sp.x - x, sp.z - z);
  scene.add(root);

  const body = new THREE.Group();
  root.add(body);

  const mat = (color: number) => trackMat(new THREE.MeshBasicMaterial({ color }));
  const SKIN = mat(0xf1c9a5);
  const JACKET = mat(0xd23b32);
  const JACKET_DARK = mat(0xb02c26);
  const SHIRT = mat(0xf6efe2);
  const PANTS = mat(0x3a3f4d);
  const SHOE = mat(0x2a2420);
  const HAIR = mat(0x4a3328);
  const INK = mat(0x2a1e16);
  const WHITE = mat(0xffffff);
  const BLUSH = trackMat(new THREE.MeshBasicMaterial({ color: 0xf09a86, transparent: true, opacity: 0.55 }));

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, px = 0, py = 0, pz = 0) => {
    const mesh = new THREE.Mesh(trackGeo(geo), m);
    mesh.position.set(px, py, pz);
    parent.add(mesh);
    return mesh;
  };

  // Soft shadow disc on the floor.
  const shadow = add(root, new THREE.CircleGeometry(0.42, 24), trackMat(new THREE.MeshBasicMaterial({ color: 0x8f7240, transparent: true, opacity: 0.45 })), 0, 0.006, 0);
  shadow.rotation.x = -Math.PI / 2;

  // Legs and shoes.
  for (const sx of [-1, 1]) {
    add(body, new THREE.CapsuleGeometry(0.085, 0.5, 4, 12), PANTS, sx * 0.115, 0.42, 0);
    const shoe = add(body, new THREE.SphereGeometry(0.11, 16, 12), SHOE, sx * 0.115, 0.075, 0.05);
    shoe.scale.set(1, 0.62, 1.45);
  }

  // Torso in the red jacket, slightly tapered and rounded.
  const torso = add(body, new THREE.CapsuleGeometry(0.25, 0.34, 6, 18), JACKET, 0, 1.02, 0);
  torso.scale.set(1.08, 1, 0.82);
  // Shirt collar / front panel.
  const shirt = add(body, new THREE.CylinderGeometry(0.1, 0.07, 0.3, 12), SHIRT, 0, 1.2, 0.165);
  shirt.scale.z = 0.35;
  // Jacket hem.
  const hem = add(body, new THREE.CylinderGeometry(0.265, 0.27, 0.06, 18), JACKET_DARK, 0, 0.77, 0);
  hem.scale.z = 0.8;

  // Arms: shoulder pivots so the right arm can wave.
  const arm = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.29, 1.24, 0);
    body.add(pivot);
    add(pivot, new THREE.SphereGeometry(0.1, 14, 10), JACKET, 0, 0, 0);
    const upper = add(pivot, new THREE.CapsuleGeometry(0.075, 0.4, 4, 12), JACKET, 0, -0.26, 0);
    void upper;
    add(pivot, new THREE.SphereGeometry(0.078, 14, 10), SKIN, 0, -0.55, 0.01);
    return pivot;
  };
  const armL = arm(-1);
  const armR = arm(1);
  armL.rotation.z = -0.16;
  armR.rotation.z = 0.16;

  // Neck and head.
  add(body, new THREE.CylinderGeometry(0.07, 0.08, 0.1, 12), SKIN, 0, 1.4, 0);
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  body.add(head);
  const skull = add(head, new THREE.SphereGeometry(0.225, 24, 18), SKIN);
  skull.scale.set(1, 1.04, 0.96);
  // Hair: a soft cap with a little fringe, short and neutral.
  const hair = add(head, new THREE.SphereGeometry(0.236, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), HAIR, 0, 0.012, -0.01);
  hair.scale.set(1, 1.02, 0.98);
  const fringe = add(head, new THREE.SphereGeometry(0.12, 16, 12), HAIR, -0.07, 0.15, 0.15);
  fringe.scale.set(1.3, 0.55, 0.6);
  fringe.rotation.z = 0.35;
  for (const sx of [-1, 1]) {
    const ear = add(head, new THREE.SphereGeometry(0.045, 10, 8), SKIN, sx * 0.215, -0.01, 0);
    ear.scale.x = 0.6;
  }

  // Face: big soft eyes with highlights, small nose, smile, blush.
  for (const sx of [-1, 1]) {
    const eye = add(head, new THREE.SphereGeometry(0.034, 12, 10), INK, sx * 0.08, 0.025, 0.2);
    eye.scale.z = 0.5;
    const hi = add(head, new THREE.SphereGeometry(0.011, 8, 6), WHITE, sx * 0.08 + 0.011, 0.037, 0.216);
    hi.scale.z = 0.5;
    const cheek = add(head, new THREE.SphereGeometry(0.038, 12, 8), BLUSH, sx * 0.135, -0.045, 0.172);
    cheek.scale.set(1.2, 0.7, 0.3);
  }
  const nose = add(head, new THREE.SphereGeometry(0.024, 10, 8), SKIN, 0, -0.02, 0.222);
  nose.scale.set(0.9, 0.8, 0.8);
  const smile = add(head, new THREE.TorusGeometry(0.055, 0.009, 6, 18, Math.PI), INK, 0, -0.075, 0.2);
  smile.rotation.z = Math.PI;

  // Invisible-to-eye? No: click target is the visible meshes.
  const hit = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.95, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hit.position.set(x, 0.97, z);
  hit.userData.host = true;
  scene.add(hit);

  obstacles.push({ x, z, hx: 0.42, hz: 0.42, yaw: 0 });

  let wave = 0;
  let busy = 0;
  const baseYaw = root.rotation.y;
  const update = (t: number, near: boolean, dt: number) => {
    const breath = Math.sin(t * 1.8);
    body.position.y = 0.012 * Math.sin(t * 1.8) + 0.004;
    torso.scale.y = 1 + 0.015 * breath;
    // Away from the desk: the host turns slightly toward the papers and looks down.
    busy += ((near ? 0 : 1) - busy) * Math.min(1, dt * 2.2);
    root.rotation.y = baseYaw + 0.22 * busy;
    const scan = Math.sin(t * 0.7) * 0.12;
    head.rotation.z = 0.04 * Math.sin(t * 0.9) * (1 - busy) + 0.06 * busy;
    head.rotation.y = 0.08 * Math.sin(t * 0.6) * (1 - busy) + scan * busy;
    head.rotation.x = 0.42 * busy;
    body.rotation.x = 0.1 * busy;
    wave += ((near ? 1 : 0) - wave) * Math.min(1, dt * 4);
    const rest = 0.16;
    const raised = 2.45 + 0.28 * Math.sin(t * 7);
    // Reading pose: arms reach forward onto the desk, hands shifting over the pages.
    const reachR = -1.05 + 0.08 * Math.sin(t * 1.3);
    const reachL = -1.0 + 0.1 * Math.sin(t * 1.1 + 1.7);
    armR.rotation.z = (rest + (raised - rest) * wave) * (1 - busy) + -0.28 * busy;
    armL.rotation.z = (-rest - 0.05 * Math.sin(t * 1.8)) * (1 - busy) + 0.28 * busy;
    armR.rotation.x = reachR * busy;
    armL.rotation.x = reachL * busy;
    // Occasional page lift: every ~6 s the right hand raises a page.
    const cyc = (t % 6.2) / 6.2;
    const lift = cyc > 0.62 && cyc < 0.86 ? Math.sin(((cyc - 0.62) / 0.24) * Math.PI) : 0;
    desk.page.rotation.z = -lift * 1.25 * busy;
    if (lift > 0) armR.rotation.x = (reachR - 0.45 * lift) * busy + reachR * 0 * (1 - busy);
  };
  return { x, z, hit, update };
}


/**
 * Alternative host options, chosen with ?host=1..4. The default host above is
 * untouched. Each option stands behind the reception desk and shares the same
 * behaviour: facing the visitor and waving when near, turning to the desk and
 * looking through the papers when the visitor walks away.
 */
function placeHostVariant(
  variant: number,
  scene: THREE.Scene,
  obstacles: Obstacle[],
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  desk: Desk,
  camera: THREE.PerspectiveCamera,
): Host {
  const f = frameAt(HOST_S);
  const x = f.x + f.lx * HOST_LAT;
  const z = f.z + f.lz * HOST_LAT;
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const sp = frameAt(SPAWN_S);
  root.rotation.y = Math.atan2(sp.x - x, sp.z - z);
  scene.add(root);
  const body = new THREE.Group();
  root.add(body);

  const shadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.42, 24)), trackMat(new THREE.MeshBasicMaterial({ color: 0x8f7240, transparent: true, opacity: 0.45 })));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.006;
  root.add(shadow);

  let rig: { torso: THREE.Object3D; head: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; billboard?: THREE.Group; waveArm?: THREE.Object3D; front?: THREE.Object3D; back?: THREE.Object3D };
  if (variant === 1) rig = buildFlatHost(body, trackGeo, trackMat);
  else rig = buildToonHost(variant, body, trackGeo, trackMat);
  const { torso, head, armL, armR } = rig;

  const hit = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.95, 10)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
  hit.position.set(x, 0.97, z);
  hit.userData.host = true;
  scene.add(hit);
  obstacles.push({ x, z, hx: 0.42, hz: 0.42, yaw: 0 });

  let wave = 0;
  let busy = 0;
  const baseYaw = root.rotation.y;
  const camPos = new THREE.Vector3();
  const update = (t: number, near: boolean, dt: number) => {
    const breath = Math.sin(t * 1.8);
    body.position.y = 0.012 * Math.sin(t * 1.8) + 0.004;
    torso.scale.y = 1 + 0.015 * breath;
    busy += ((near ? 0 : 1) - busy) * Math.min(1, dt * 2.2);
    if (rig.billboard) {
      // Flat cutout always faces the camera; turns slightly toward the desk when busy.
      camera.getWorldPosition(camPos);
      root.rotation.y = Math.atan2(camPos.x - x, camPos.z - z);
      rig.billboard.rotation.z = -0.04 * busy;
      if (rig.front && rig.back) {
        rig.back.visible = busy > 0.5;
        rig.front.visible = busy <= 0.5;
      }
    } else {
      root.rotation.y = baseYaw + 0.22 * busy;
    }
    const scan = Math.sin(t * 0.7) * 0.12;
    head.rotation.z = 0.04 * Math.sin(t * 0.9) * (1 - busy) + 0.06 * busy;
    head.rotation.y = 0.08 * Math.sin(t * 0.6) * (1 - busy) + scan * busy;
    head.rotation.x = 0.42 * busy;
    body.rotation.x = 0.1 * busy;
    wave += ((near ? 1 : 0) - wave) * Math.min(1, dt * 4);
    const rest = 0.16;
    const raised = 2.45 + 0.28 * Math.sin(t * 7);
    const reachR = -1.05 + 0.08 * Math.sin(t * 1.3);
    const reachL = -1.0 + 0.1 * Math.sin(t * 1.1 + 1.7);
    armR.rotation.z = (rest + (raised - rest) * wave) * (1 - busy) + -0.28 * busy;
    armL.rotation.z = (-rest - 0.05 * Math.sin(t * 1.8)) * (1 - busy) + 0.28 * busy;
    armR.rotation.x = reachR * busy;
    armL.rotation.x = reachL * busy;
    const cyc = (t % 6.2) / 6.2;
    const lift = cyc > 0.62 && cyc < 0.86 ? Math.sin(((cyc - 0.62) / 0.24) * Math.PI) : 0;
    desk.page.rotation.z = -lift * 1.25 * busy;
    if (lift > 0) armR.rotation.x = (reachR - 0.45 * lift) * busy;
    if (rig.waveArm) {
      // 2D arms: rotate in the picture plane.
      rig.waveArm.visible = busy <= 0.5;
      armL.visible = busy <= 0.5;
      rig.waveArm.rotation.z = -0.1 + 2.0 * wave * (1 - busy) - 0.15 * Math.sin(t * 7) * wave * (1 - busy) + 0.9 * busy;
      armL.rotation.z = -0.22 - 0.05 * Math.sin(t * 1.8) - 0.7 * busy;
      armR.rotation.x = 0;
      armL.rotation.x = 0;
      rig.waveArm.rotation.x = 0;
    }
  };
  return { x, z, hit, update };
}

type HostRig = { torso: THREE.Object3D; head: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; billboard?: THREE.Group; waveArm?: THREE.Object3D; front?: THREE.Object3D; back?: THREE.Object3D };

/** Option 1: flat illustrated cutout in the card-art style, drawn on canvas planes. */
function buildFlatHost(body: THREE.Group, trackGeo: TrackGeo, trackMat: TrackMat): HostRig {
  const billboard = new THREE.Group();
  body.add(billboard);
  const draw = (w: number, h: number, paint: (g: CanvasRenderingContext2D, W: number, H: number) => void) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.lineJoin = "round";
    g.lineCap = "round";
    paint(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return trackMat(new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
  };
  const INK = "#2a1e16";
  const SKIN = "#f3c9a6";
  const RED = "#d23b32";
  const REDD = "#b02c26";
  const HAIR = "#4a3328";

  const bodyMat = draw(512, 900, (g, W) => {
    const cx = W / 2;
    g.strokeStyle = INK;
    g.lineWidth = 9;
    // Legs.
    g.fillStyle = "#3a3f4d";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.roundRect(cx + s * 58 - 36, 600, 72, 230, 30);
      g.fill();
      g.stroke();
    }
    // Shoes.
    g.fillStyle = "#2a2420";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 58 + s * 8, 832, 52, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // Jacket torso.
    g.fillStyle = RED;
    g.beginPath();
    g.moveTo(cx - 120, 380);
    g.quadraticCurveTo(cx - 140, 600, cx - 118, 640);
    g.lineTo(cx + 118, 640);
    g.quadraticCurveTo(cx + 140, 600, cx + 120, 380);
    g.quadraticCurveTo(cx, 340, cx - 120, 380);
    g.closePath();
    g.fill();
    g.stroke();
    // Shirt and collar.
    g.fillStyle = "#f6efe2";
    g.beginPath();
    g.moveTo(cx - 34, 362);
    g.lineTo(cx + 34, 362);
    g.lineTo(cx + 22, 470);
    g.lineTo(cx - 22, 470);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = REDD;
    g.fillRect(cx - 118, 618, 236, 22);
    // Neck.
    g.fillStyle = SKIN;
    g.fillRect(cx - 26, 318, 52, 52);
    // Head.
    g.fillStyle = SKIN;
    g.beginPath();
    g.ellipse(cx, 210, 118, 126, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Ears.
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 116, 222, 16, 22, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // Short neat hair: a clean cap with a soft side part.
    g.fillStyle = HAIR;
    g.beginPath();
    g.moveTo(cx - 120, 214);
    g.bezierCurveTo(cx - 134, 30, cx + 134, 30, cx + 120, 214);
    g.quadraticCurveTo(cx + 112, 160, cx + 80, 150);
    g.quadraticCurveTo(cx + 20, 176, cx - 50, 146);
    g.quadraticCurveTo(cx - 104, 150, cx - 120, 214);
    g.closePath();
    g.fill();
    g.stroke();
    // Face.
    g.fillStyle = INK;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 44, 222, 11, 15, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(240,140,120,0.55)";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 74, 258, 20, 11, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, 258, 30, 0.2 * Math.PI, 0.8 * Math.PI);
    g.stroke();
  });
  // Back view, used when the visitor walks away: the host turns to the desk and looks down at the papers.
  const backMat = draw(512, 900, (g, W) => {
    const cx = W / 2;
    g.strokeStyle = INK;
    g.lineWidth = 9;
    g.fillStyle = "#3a3f4d";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.roundRect(cx + s * 58 - 36, 600, 72, 230, 30);
      g.fill();
      g.stroke();
    }
    g.fillStyle = "#2a2420";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 58 + s * 8, 832, 52, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // Arms reaching forward onto the desk, seen from behind.
    for (const s of [-1, 1]) {
      g.save();
      g.translate(cx + s * 118, 400);
      g.rotate(s * 0.42);
      g.fillStyle = RED;
      g.beginPath();
      g.roundRect(-34, 0, 68, 210, 34);
      g.fill();
      g.stroke();
      g.fillStyle = SKIN;
      g.beginPath();
      g.arc(0, 222, 38, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }
    g.fillStyle = RED;
    g.beginPath();
    g.moveTo(cx - 120, 380);
    g.quadraticCurveTo(cx - 140, 600, cx - 118, 640);
    g.lineTo(cx + 118, 640);
    g.quadraticCurveTo(cx + 140, 600, cx + 120, 380);
    g.quadraticCurveTo(cx, 340, cx - 120, 380);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = REDD;
    g.fillRect(cx - 118, 618, 236, 22);
    // Centre back seam.
    g.strokeStyle = REDD;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(cx, 372);
    g.lineTo(cx, 616);
    g.stroke();
    g.strokeStyle = INK;
    g.lineWidth = 9;
    // Neck and head from behind, tilted down.
    g.fillStyle = SKIN;
    g.fillRect(cx - 26, 318, 52, 52);
    g.beginPath();
    g.ellipse(cx, 214, 118, 126, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 116, 236, 16, 22, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = HAIR;
    g.beginPath();
    g.ellipse(cx, 200, 124, 124, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Nape hairline.
    g.fillStyle = SKIN;
    g.beginPath();
    g.ellipse(cx, 330, 34, 10, 0, 0, Math.PI);
    g.fill();
  });
  const H = 1.95;
  const fig = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(H * (512 / 900), H)), bodyMat);
  fig.position.set(0, H / 2, 0);
  billboard.add(fig);
  const figBack = new THREE.Mesh(fig.geometry, backMat);
  figBack.position.set(0, H / 2, -0.003);
  figBack.visible = false;
  billboard.add(figBack);

  // Arms as separate flat pieces pivoting at the shoulder.
  const armMat = (mirror: number) =>
    draw(160, 360, (g) => {
      g.strokeStyle = INK;
      g.lineWidth = 9;
      g.fillStyle = RED;
      g.beginPath();
      g.roundRect(46, 20, 68, 230, 34);
      g.fill();
      g.stroke();
      g.fillStyle = SKIN;
      g.beginPath();
      g.arc(80, 272, 40, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      void mirror;
    });
  const mkArm = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.265, 1.17, 0.006);
    billboard.add(pivot);
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.17, 0.39)), armMat(sx));
    m.position.set(0, -0.17, 0);
    pivot.add(m);
    return pivot;
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);
  const head = new THREE.Group();
  billboard.add(head);
  return { torso: fig, head, armL, armR, billboard, waveArm: armR, front: fig, back: figBack };
}

/** Options 2-4: soft toon-shaded 3D hosts. */
function buildToonHost(variant: number, body: THREE.Group, trackGeo: TrackGeo, trackMat: TrackMat): HostRig {
  const grad = (() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 1;
    const g = c.getContext("2d")!;
    ["#8a8a8a", "#bdbdbd", "#e4e4e4", "#ffffff"].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(i, 0, 1, 1);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    return tex;
  })();
  const outlineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x2a1e16, side: THREE.BackSide }));
  const toon = (color: number) => trackMat(new THREE.MeshToonMaterial({ color, gradientMap: grad, emissive: color, emissiveIntensity: 0.62 }));
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, px = 0, py = 0, pz = 0, outline = 1.045) => {
    const mesh = new THREE.Mesh(trackGeo(geo), m);
    mesh.position.set(px, py, pz);
    parent.add(mesh);
    if (outline > 0) {
      const o = new THREE.Mesh(mesh.geometry, outlineMat);
      o.scale.setScalar(outline);
      mesh.add(o);
    }
    return mesh;
  };

  const SKIN = toon(0xf1c9a5);
  const RED = toon(0xd23b32);
  const REDD = toon(0xae2b25);
  const SHIRT = toon(0xf6efe2);
  const PANTS = toon(0x3a3f4d);
  const SHOE = toon(0x2a2420);
  const HAIR = toon(0x4a3328);
  const INK = toon(0x2a1e16);
  const WHITE = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const BLUSH = trackMat(new THREE.MeshBasicMaterial({ color: 0xee8f7c, transparent: true, opacity: 0.6 }));

  // Proportions per option.
  const mascot = variant === 3;
  const slim = variant === 4;
  const legR = slim ? 0.062 : mascot ? 0.08 : 0.075;
  const hipX = slim ? 0.085 : 0.1;
  const torsoR = slim ? 0.19 : mascot ? 0.24 : 0.215;
  const shoulderY = mascot ? 1.12 : 1.3;
  const headY = mascot ? 1.5 : slim ? 1.66 : 1.62;
  const headR = mascot ? 0.27 : slim ? 0.165 : 0.175;

  for (const sx of [-1, 1]) {
    add(body, new THREE.CapsuleGeometry(legR, 0.52, 6, 16), PANTS, sx * hipX, 0.4, 0);
    const shoe = add(body, new THREE.SphereGeometry(legR * 1.35, 16, 12), SHOE, sx * hipX, 0.06, 0.04);
    shoe.scale.set(1, 0.6, 1.5);
  }

  const torsoH = mascot ? 0.26 : 0.36;
  const torsoY = mascot ? 0.9 : 1.02;
  const torso = add(body, new THREE.CapsuleGeometry(torsoR, torsoH, 8, 24), RED, 0, torsoY, 0);
  torso.scale.set(slim ? 1.02 : 1.08, 1, 0.78);

  if (slim) {
    // Blazer: white shirt front, notched lapels, two buttons.
    const shirt = add(body, new THREE.CylinderGeometry(0.075, 0.03, 0.34, 12), SHIRT, 0, 1.2, torsoR * 0.62);
    shirt.scale.z = 0.3;
    for (const sx of [-1, 1]) {
      const lap = add(body, new THREE.BoxGeometry(0.03, 0.2, 0.014), REDD, sx * 0.052, 1.25, torsoR * 0.74, 0);
      lap.rotation.z = -sx * 0.32;
    }
    for (const yy of [0.98, 0.9]) add(body, new THREE.SphereGeometry(0.014, 8, 6), INK, 0.0, yy, torsoR * 0.8, 0);
    // Slim trousers hem line is implicit; add a narrow belt.
    const belt = add(body, new THREE.CylinderGeometry(torsoR * 1.0, torsoR * 1.0, 0.035, 20), SHOE, 0, 0.8, 0, 0);
    belt.scale.z = 0.78;
  } else {
    const shirt = add(body, new THREE.CylinderGeometry(0.085, 0.05, 0.26, 12), SHIRT, 0, shoulderY - 0.08, torsoR * 0.64);
    shirt.scale.z = 0.3;
    const hem = add(body, new THREE.CylinderGeometry(torsoR * 1.08, torsoR * 1.1, 0.05, 20), REDD, 0, torsoY - torsoH / 2 - torsoR * 0.55, 0);
    hem.scale.z = 0.78;
    if (variant === 2) {
      // Zip line down the jacket.
      add(body, new THREE.BoxGeometry(0.012, 0.42, 0.01), REDD, 0.035, torsoY - 0.02, torsoR * 0.79, 0);
    }
  }

  const armR0 = slim ? 0.052 : mascot ? 0.07 : 0.06;
  const armLen = mascot ? 0.3 : 0.4;
  const arm = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * (torsoR * 1.12), shoulderY, 0);
    body.add(pivot);
    add(pivot, new THREE.SphereGeometry(armR0 * 1.25, 16, 12), RED, 0, 0, 0);
    add(pivot, new THREE.CapsuleGeometry(armR0, armLen, 6, 14), RED, 0, -armLen / 2 - armR0, 0);
    add(pivot, new THREE.SphereGeometry(armR0 * 1.1, 14, 10), SKIN, 0, -armLen - armR0 * 2.1, 0.01);
    return pivot;
  };
  const armL = arm(-1);
  const armR = arm(1);
  armL.rotation.z = -0.16;
  armR.rotation.z = 0.16;

  add(body, new THREE.CylinderGeometry(headR * 0.42, headR * 0.48, 0.1, 12), SKIN, 0, headY - headR * 0.95, 0, 0);
  const head = new THREE.Group();
  head.position.set(0, headY, 0);
  body.add(head);
  const skull = add(head, new THREE.SphereGeometry(headR, 32, 24), SKIN);
  skull.scale.set(slim ? 0.94 : 1, mascot ? 0.96 : 1.08, 0.96);
  for (const sx of [-1, 1]) {
    const ear = add(head, new THREE.SphereGeometry(headR * 0.2, 12, 8), SKIN, sx * headR * 0.96, -headR * 0.05, 0, 0);
    ear.scale.x = 0.55;
  }

  if (variant === 2) {
    // Short tousled crop: one clean mass, slightly fuller on top, soft hairline.
    const hair = add(head, new THREE.SphereGeometry(headR * 1.06, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.4), HAIR, 0, headR * 0.1, -headR * 0.06);
    hair.scale.set(1, 1.0, 1.0);
    const top = add(head, new THREE.SphereGeometry(headR * 0.92, 28, 20), HAIR, 0.0, headR * 0.42, -headR * 0.08, 1.03);
    top.scale.set(1.02, 0.62, 0.98);
    const side = add(head, new THREE.SphereGeometry(headR * 1.02, 28, 20, 0, Math.PI * 2, Math.PI * 0.36, Math.PI * 0.24), HAIR, 0, headR * 0.04, -headR * 0.1, 1.02);
    void side;
  } else if (variant === 3) {
    // Beanie: soft rounded cap with a folded brim and a small bobble.
    const BEANIE = toon(0x2f5d62);
    const BRIM = toon(0x274c50);
    const cap = add(head, new THREE.SphereGeometry(headR * 1.07, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), BEANIE, 0, headR * 0.2, -headR * 0.02);
    cap.scale.set(1, 1.08, 1);
    const brim = add(head, new THREE.TorusGeometry(headR * 1.02, headR * 0.13, 12, 36), BRIM, 0, headR * 0.2, -headR * 0.02);
    brim.rotation.x = Math.PI / 2;
    brim.scale.y = 0.98;
    brim.position.y = headR * 0.42;
    add(head, new THREE.SphereGeometry(headR * 0.17, 14, 10), BRIM, 0, headR * 1.3, -headR * 0.02);
  } else {
    // Sleek short bob / undercut: smooth mass over the top, sweeping to the jaw at the sides, close at the back.
    const top = add(head, new THREE.SphereGeometry(headR * 1.05, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.48), HAIR, 0, headR * 0.08, -headR * 0.02);
    top.scale.set(1, 0.98, 1.02);
    for (const sx of [-1, 1]) {
      const wing = add(head, new THREE.SphereGeometry(headR * 0.42, 20, 14), HAIR, sx * headR * 0.86, -headR * 0.18, headR * 0.12, 1.05);
      wing.scale.set(0.55, 1.55, 0.95);
    }
    const sweep = add(head, new THREE.SphereGeometry(headR * 0.7, 24, 16), HAIR, -headR * 0.3, headR * 0.62, headR * 0.5, 1.03);
    sweep.scale.set(1.25, 0.34, 0.6);
    sweep.rotation.z = 0.18;
    const back = add(head, new THREE.SphereGeometry(headR * 1.0, 28, 20, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.32), HAIR, 0, 0, -headR * 0.08, 1.02);
    void back;
  }

  // Face.
  const ez = headR * 0.9;
  for (const sx of [-1, 1]) {
    const eye = add(head, new THREE.SphereGeometry(headR * (mascot ? 0.15 : 0.12), 14, 10), INK, sx * headR * 0.36, headR * 0.05, ez, 0);
    eye.scale.set(1, mascot ? 1.2 : 1.25, 0.45);
    const hi = add(head, new THREE.SphereGeometry(headR * 0.04, 8, 6), WHITE, sx * headR * 0.36 + headR * 0.04, headR * 0.1, ez + headR * 0.05, 0);
    void hi;
    const cheek = add(head, new THREE.SphereGeometry(headR * 0.16, 12, 8), BLUSH, sx * headR * 0.6, -headR * 0.22, headR * 0.74, 0);
    cheek.scale.set(1.2, 0.7, 0.3);
    if (slim) {
      const brow = add(head, new THREE.BoxGeometry(headR * 0.3, headR * 0.035, headR * 0.03), HAIR, sx * headR * 0.36, headR * 0.27, ez + headR * 0.02, 0);
      brow.rotation.z = -sx * 0.08;
    }
  }
  const smile = add(head, new THREE.TorusGeometry(headR * 0.22, headR * 0.035, 6, 20, Math.PI), INK, 0, -headR * 0.3, headR * 0.86, 0);
  smile.rotation.z = Math.PI;
  return { torso, head, armL, armR };
}

/**
 * Modern museum reception desk in front of the host: pale stone body, warm wood
 * top with a thin dark edge, matching the doors and signage. The host stands
 * behind it; a small stack of papers sits on the visitor side of the top.
 */
type Desk = { papers: THREE.Group; page: THREE.Mesh };

/** Distance from the host standing point forward to the built-in counter centre. */
const HOST_COUNTER_BACK = 0.62;
/**
 * Staff exit gap between the drum-side end of the reception counter and the alcove's drum-side cheek
 * wall, so the host can walk out from behind the desk into the foyer.
 */
const HOST_EXIT_W = 1.0;

/** Directory board texture for the wall behind the reception host: "Ask the Host" header and the six exact host topic titles.
 * Heritage-green museum directory (chosen by Billy from four options, with the stepped arrow rule and the small
 * eyebrow line removed): deep botanical green matte field with a fine inner brass hairline (the board's walnut/brass
 * 3D frame surrounds it), a left-aligned warm-parchment Cormorant Garamond "Ask the Host" over one straight brass
 * hairline rule, and the six titles in large warm-parchment serif with small brass Roman numerals I-VI at the right,
 * separated by faint brass hairlines. No boxes, cards or numbered circles. One shared title size, single line, never truncated. */
function paintHostDirectoryBoard(g: CanvasRenderingContext2D, w: number, h: number): void {
  const SERIF = '"Cormorant Garamond", "EB Garamond", Georgia, serif';
  const ROMAN_F = '"Cinzel", "Cormorant Garamond", Georgia, serif';
  const PARCH = "#f1e6cd";
  const BRASS = "#c9a961";
  const BRASS_L = "#d9bd7c";
  const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
  const ls = (v: string) => {
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = v;
  };
  let seed = 3;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Deep green field with a soft centre lift.
  const grd = g.createRadialGradient(w / 2, h * 0.4, h * 0.1, w / 2, h * 0.5, w * 0.62);
  grd.addColorStop(0, "#294236");
  grd.addColorStop(1, "#1d3027");
  g.fillStyle = "#1f3329";
  g.fillRect(0, 0, w, h);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // Fine matte felt grain.
  const dots = Math.round((w * h) / 52);
  for (let i = 0; i < dots; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    g.fillStyle = rnd() < 0.5 ? "rgba(255,240,210,0.025)" : "rgba(0,0,0,0.05)";
    g.fillRect(x, y, 2, 2);
  }

  // Fine inner brass hairline.
  const inset = h * 0.047;
  g.strokeStyle = "rgba(201,169,97,0.55)";
  g.lineWidth = Math.max(1.5, h * 0.0011);
  g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

  const L = w * 0.0988;
  const R = w - w * 0.0988;

  // Header: clean left-aligned parchment "Ask the Host" (no eyebrow line above it).
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillStyle = PARCH;
  g.font = "500 " + Math.round(h * 0.1016) + "px " + SERIF;
  g.fillText("Ask the Host", L, h * 0.215);

  // One clean, straight brass hairline rule under the header.
  const ry = h * 0.262;
  g.strokeStyle = BRASS;
  g.lineWidth = Math.max(2, h * 0.0016);
  g.beginPath();
  g.moveTo(L, ry);
  g.lineTo(R, ry);
  g.stroke();

  // Six titles, large parchment serif, small brass Roman numerals at the right margin.
  const titles = HOST_TOPIC_TITLES.slice(0, 6);
  const top = h * 0.292;
  const bot = h - h * 0.064;
  const n = titles.length;
  const rowH = (bot - top) / n;
  const numW = h * 0.07;
  const maxW = R - numW - L;
  let size = Math.round(h * 0.0749);
  for (;;) {
    g.font = "500 " + size + "px " + SERIF;
    const widest = Math.max(...titles.map((t) => g.measureText(t).width));
    if (widest <= maxW || size <= 12) break;
    size -= 1;
  }
  titles.forEach((t, i) => {
    const cy = top + rowH * (i + 0.5);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = PARCH;
    g.font = "500 " + size + "px " + SERIF;
    g.fillText(t, L, cy + size * 0.04);
    g.textAlign = "right";
    g.fillStyle = "rgba(217,189,124,0.95)";
    g.font = "500 " + Math.round(h * 0.031) + "px " + ROMAN_F;
    ls(Math.max(1, Math.round(h * 0.0011)) + "px");
    g.fillText(ROMAN[i] ?? "", R - h * 0.005, cy + size * 0.04);
    ls("0px");
    if (i < n - 1) {
      g.strokeStyle = "rgba(201,169,97,0.32)";
      g.lineWidth = Math.max(1.2, h * 0.0011);
      g.beginPath();
      g.moveTo(L, top + rowH * (i + 1));
      g.lineTo(R, top + rowH * (i + 1));
      g.stroke();
    }
  });
}

function drawHostDirectoryBoard(w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  paintHostDirectoryBoard(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // Cormorant Garamond and Cinzel arrive from Google Fonts after first paint; repaint once they are ready.
  if (typeof document !== "undefined" && document.fonts) {
    if (!document.querySelector("link[data-host-board-font]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.dataset.hostBoardFont = "1";
      link.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Cinzel:wght@500&display=swap";
      document.head.appendChild(link);
    }
    Promise.all([
      document.fonts.load('500 190px "Cormorant Garamond"'),
      document.fonts.load('500 140px "Cormorant Garamond"'),
      document.fonts.load('500 58px "Cinzel"'),
    ])
      .then(() => document.fonts.ready)
      .then(() => {
        const gg = c.getContext("2d");
        if (!gg) return;
        paintHostDirectoryBoard(gg, w, h);
        tex.needsUpdate = true;
      })
      .catch(() => undefined);
  }
  return tex;
}

/**
 * Recessed reception alcove built into the left foyer wall beside the Museum Shop doorway:
 * sandstone side/back walls, a warm ceiling, and a built-in sandstone counter with a walnut top
 * whose front edge sits just proud of the wall line. The host stands inside the recess.
 */
function placeDesk(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  trackGeo: TrackGeo,
  trackMat: TrackMat,
): Desk {
  const { hx, hz, yaw } = hostPlacement();
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const root = new THREE.Group();
  root.position.set(hx, 0, hz);
  root.rotation.y = yaw;
  scene.add(root);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number) => {
    const mesh = new THREE.Mesh(trackGeo(geo), m);
    mesh.position.set(px, py, pz);
    root.add(mesh);
    return mesh;
  };
  const stone = trackMat(new THREE.MeshBasicMaterial({ color: 0xefe7d8 }));
  const stoneShade = trackMat(new THREE.MeshBasicMaterial({ color: 0xdccfb9 }));
  const plaster = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6d8c2, side: THREE.DoubleSide }));
  const wood = trackMat(new THREE.MeshBasicMaterial({ color: 0xb98a55 }));
  const walnut = trackMat(new THREE.MeshBasicMaterial({ color: 0x4a3222 }));
  const dark = trackMat(new THREE.MeshBasicMaterial({ color: 0x2c2825 }));

  // Alcove geometry in the desk-local frame: local +z faces the foyer, local -z goes into the wall.
  const fH = frameAt(HOST_S);
  const wallLat = fH.hL;
  const frontZ = HOST_LAT - wallLat; // wall line in local z (positive: toward the foyer from the host)
  const backZ = frontZ - HOST_ALC_DEPTH;
  const a0 = frameAt(HOST_ALC_S0);
  const a1 = frameAt(HOST_ALC_S1);
  const width = Math.hypot(a1.left.x - a0.left.x, a1.left.z - a0.left.z);
  // The alcove is no longer centred on the host point: it keeps its shop-side cheek and extends toward
  // the Foundations wall, so work with the two cheek planes in the desk frame (local +x toward +s).
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const deskX = (q: Pt) => (q.x - hx) * cosY - (q.z - hz) * sinY;
  const xL = Math.min(deskX(a0.left), deskX(a1.left));
  const xR = Math.max(deskX(a0.left), deskX(a1.left));
  const xM = (xL + xR) / 2;
  // Original (pre-extension) alcove width: the directory board and the counter keep their original size.
  const origA1 = frameAt(SHOP_S1 + 5 * RING_STEP).left;
  const origWidth = Math.hypot(origA1.x - a0.left.x, origA1.z - a0.left.z);
  const origL = Math.min(deskX(a0.left), deskX(origA1));
  const origR = Math.max(deskX(a0.left), deskX(origA1));
  const recessH = CEILING;
  const wallQuad = (pts: [number, number, number][], mat: THREE.Material) => {
    const g = new THREE.BufferGeometry();
    const v: number[] = [];
    for (const q of pts) v.push(q[0], q[1], q[2]);
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    root.add(new THREE.Mesh(trackGeo(g), mat));
  };
  const zA = backZ - 0.02;
  const zB = frontZ + 0.01;
  // Back wall of the recess.
  add(new THREE.BoxGeometry(width + 0.12, recessH, 0.1), plaster, xM, recessH / 2, zA - 0.05);
  // Side walls.
  for (const sx of [-1, 1]) {
    const x = sx < 0 ? xL : xR;
    add(new THREE.BoxGeometry(0.1, recessH, zB - zA + 0.1), plaster, x + sx * 0.055, recessH / 2, (zA + zB) / 2);
  }
  // Recess ceiling and floor.
  const ceilMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf3ead9, side: THREE.DoubleSide }));
  wallQuad([[xL, recessH - 0.004, zA], [xR, recessH - 0.004, zA], [xR, recessH - 0.004, zB], [xL, recessH - 0.004, zA], [xR, recessH - 0.004, zB], [xL, recessH - 0.004, zB]], ceilMat);
  const flMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xdcc096, side: THREE.DoubleSide }));
  wallQuad([[xL, 0.004, zA], [xR, 0.004, zA], [xR, 0.004, zB], [xL, 0.004, zA], [xR, 0.004, zB], [xL, 0.004, zB]], flMat);
  // Walnut baseboard along the recess back and sides.
  add(new THREE.BoxGeometry(width, 0.16, 0.02), walnut, xM, 0.08, zA + 0.012);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.16, zB - zA), walnut, (sx < 0 ? xL : xR) - sx * 0.012, 0.08, (zA + zB) / 2);
  // Directory board behind the host on the recess back wall: walnut frame with a brass fillet,
  // listing the six topics visitors can ask the host about. Tall enough that the header and all
  // six titles sit above the host's head.
  // Modestly enlarged: ~0.14 m clear of each alcove cheek, bottom kept at 1.55 m (above the host's head),
  // top raised to 3.42 m (0.26 m below the 3.68 m recess ceiling).
  // Billy (t908u): make the board wider and centre it on the whole alcove back wall. The board used to be
  // sized and centred for the original (pre-extension) alcove, so it sat on the host point (local x = 0),
  // left of the extended back wall's centre. Visible back-wall span between the finished side faces at the
  // back wall plane: left = Museum Shop exterior side wall seen from the alcove (local x -1.3585), right =
  // drum-side cheek inner face (local x 2.4469) -> 3.805 m wide, midpoint local x 0.5442.
  const backWallVisL = -1.3585;
  const backWallVisR = 2.4469;
  const backWallVisW = backWallVisR - backWallVisL;
  const boardCX = (backWallVisL + backWallVisR) / 2;
  const boardW = Math.round(backWallVisW * 0.72 * 1000) / 1000; // 2.740 m: ~72% of the back wall, ~9.7% wider than 2.497 m
  const boardH = 1.87;
  const boardCY = 2.485; // 1.55 .. 3.42
  add(new THREE.BoxGeometry(boardW, boardH, 0.012), trackMat(new THREE.MeshBasicMaterial({ color: 0xb8914a })), boardCX, boardCY, zA + 0.012);
  add(new THREE.BoxGeometry(boardW - 0.06, boardH - 0.06, 0.025), walnut, boardCX, boardCY, zA + 0.02);
  const boardFaceW = boardW - 0.14;
  const boardFaceH = boardH - 0.14;
  const boardTex = drawHostDirectoryBoard(Math.round(boardFaceW * 900), Math.round(boardFaceH * 900));
  const boardFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(boardFaceW, boardFaceH)),
    trackMat(new THREE.MeshBasicMaterial({ map: boardTex })),
  );
  boardFace.position.set(boardCX, boardCY, zA + 0.0335);
  boardFace.name = "hostDirectoryBoard";
  boardFace.userData.hostBoardTitles = [...HOST_TOPIC_TITLES];
  boardFace.raycast = () => {};
  root.add(boardFace);

  // Built-in counter across the alcove opening.
  const CD = 0.66;
  const counterFrontZ = frontZ + 0.2;
  const counterBackZ = counterFrontZ - CD;
  const cz0 = (counterFrontZ + counterBackZ) / 2;
  // Staff exit: the counter stops HOST_EXIT_W short of the drum-side end of the alcove.
  const CW0 = origWidth - 0.04 - HOST_EXIT_W;
  // Billy (t849u): extend the host desk 30% to the right. The shop-side (left) end stays put; the body,
  // kickplate, front trim lines, dark top edge, wood top, drum-side end cap and collision box all grow
  // together toward the drum-side staff exit, which stays well over 1 m wide.
  const CW = CW0 * 1.3;
  // Counter stays flush with the shop-side cheek; the staff exit gap grows into the extended alcove.
  const counterShiftX = xL + 0.02 + CW / 2;
  const H = 1.0;
  add(new RoundedBoxGeometry(CW - 0.1, 0.08, CD - 0.1, 2, 0.01), dark, counterShiftX, 0.04, cz0 + 0.02);
  add(new RoundedBoxGeometry(CW, H - 0.12, CD, 3, 0.02), stone, counterShiftX, 0.08 + (H - 0.12) / 2, cz0);
  add(new THREE.BoxGeometry(CW - 0.3, 0.012, 0.006), stoneShade, counterShiftX, 0.8, counterFrontZ + 0.002);
  add(new THREE.BoxGeometry(CW - 0.3, 0.012, 0.006), stoneShade, counterShiftX, 0.2, counterFrontZ + 0.002);
  add(new RoundedBoxGeometry(CW + 0.08, 0.025, CD + 0.08, 2, 0.008), dark, counterShiftX, H - 0.03, cz0);
  add(new RoundedBoxGeometry(CW + 0.04, 0.035, CD + 0.04, 2, 0.008), wood, counterShiftX, H - 0.005, cz0);
  const top = H + 0.013;
  // Finished end-cap on the counter's drum-side end, facing the staff exit gap.
  add(new THREE.BoxGeometry(0.025, H - 0.1, CD - 0.04), walnut, counterShiftX + CW / 2 + 0.012, 0.08 + (H - 0.12) / 2, cz0);

  // Papers: a small neat stack near the host side of the top, plus a loose page.
  const paperMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfbf7ee }));
  const paperEdge = trackMat(new THREE.MeshBasicMaterial({ color: 0xe3d9c6 }));
  const papers = new THREE.Group();
  papers.position.set(-0.34, top, cz0);
  papers.rotation.y = 0.12;
  root.add(papers);
  add2(papers, trackGeo(new THREE.BoxGeometry(0.3, 0.022, 0.4)), paperEdge, 0, 0.011, 0);
  add2(papers, trackGeo(new THREE.BoxGeometry(0.292, 0.004, 0.392)), paperMat, 0.004, 0.024, 0);
  const ink = trackMat(new THREE.MeshBasicMaterial({ color: 0x9a8a76 }));
  for (let i = 0; i < 5; i++) add2(papers, trackGeo(new THREE.PlaneGeometry(0.2 - (i % 2) * 0.05, 0.006)), ink, -0.02, 0.0265, -0.12 + i * 0.055, true);
  const pagePivot = new THREE.Group();
  pagePivot.position.set(-0.02, top + 0.002, cz0 - 0.03);
  pagePivot.rotation.y = -0.2;
  root.add(pagePivot);
  const page = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.27, 0.003, 0.37)), paperMat);
  page.position.set(0.135, 0.002, 0);
  pagePivot.add(page);
  for (let i = 0; i < 4; i++) {
    const l = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.17, 0.006)), ink);
    l.rotation.x = -Math.PI / 2;
    l.position.set(0.13, 0.0042, -0.1 + i * 0.06);
    pagePivot.add(l);
  }

  // Collision: the counter, plus the recess is outside the hall walkable region anyway.
  const ccx = hx + fx * cz0 + Math.cos(yaw) * counterShiftX;
  const ccz = hz + fz * cz0 - Math.sin(yaw) * counterShiftX;
  obstacles.push({ x: ccx, z: ccz, hx: CW / 2 + 0.05, hz: CD / 2 + 0.05, yaw });
  root.updateMatrixWorld(true);
  clipAlcoveCheekOutOfShop(scene, root);
  cleanFoyerAlcoveSeams(scene);
  clipAlcoveBackWallOutOfShop(scene);
  // After the color-based geometry cleanup, paint the adjoining alcove and its return
  // with the same finish as the Dick, Kerr Ladies and Pioneers walls.
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    if (mat === plaster || (mat.color && !mat.map && mat.color.getHex() === 0xe6d8c2)) {
      mat.color.setHex(WALL_TONES.lobby);
      applyWallPlaster(mat);
      mat.needsUpdate = true;
    }
  });
  return { papers, page: pagePivot as unknown as THREE.Mesh };
}

/**
 * The reception alcove's shop-side cheek wall follows the foyer wall line, which is a few degrees off square
 * to the Museum Shop's far side wall. Its shop-facing face therefore crossed into the shop (up to ~8 cm past the
 * side-wall plaster at the facade end, starting ~1.86 m along the side wall), so the front part of the tee-rail
 * wall showed the alcove's flat plaster instead of the shop's warm plaster: a two-toned wall with a vertical seam.
 * Cut away every part of the cheek that lies on the shop side of the side-wall plane (kept 4 mm behind it), so the
 * shop's own plaster is the only surface seen along that wall. The alcove-facing side of the cheek is unchanged.
 */
function clipAlcoveCheekOutOfShop(scene: THREE.Scene, root: THREE.Object3D): void {
  const shop = scene.getObjectByName("entranceGiftShop");
  if (!shop) return;
  scene.updateMatrixWorld(true);
  const side = shop.children.find((c) => (c as THREE.Group).isGroup)?.children.find(
    (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.PlaneGeometry && Math.abs(c.rotation.y - Math.PI / 2) < 1e-6 && c.position.x > 1,
  ) as THREE.Mesh | undefined;
  if (!side) return;
  const inv = shop.matrixWorld.clone().invert();
  const wallX = side.position.x;
  const keepX = wallX + 0.004;
  const sideDepth = (side.geometry as THREE.PlaneGeometry).parameters.height;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !(mesh.geometry instanceof THREE.BoxGeometry)) return;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    if (!mat.color || mat.color.getHex() !== 0xe6d8c2) return;
    const toShop = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const pos = mesh.geometry.attributes.position;
    const idx = mesh.geometry.index;
    const v = new THREE.Vector3();
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) pts.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(toShop));
    const bb = new THREE.Box3().setFromPoints(pts);
    // Only the cheek alongside the shop's far side wall.
    if (!(bb.min.x < keepX && bb.max.x > wallX - 0.3 && bb.max.z > 0 && bb.min.z < sideDepth + 0.3 && bb.max.z - bb.min.z > 1)) return;
    if (!pts.some((q) => q.x < keepX)) return;
    const nrm = mesh.geometry.attributes.normal;
    const uv = mesh.geometry.attributes.uv;
    const triCount = idx ? idx.count : pos.count;
    const outP: number[] = [];
    const outN: number[] = [];
    const outU: number[] = [];
    type V = { p: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector2 };
    const get = (k: number): V => {
      const i = idx ? idx.getX(k) : k;
      return {
        p: pts[i].clone(),
        n: new THREE.Vector3(nrm.getX(i), nrm.getY(i), nrm.getZ(i)),
        u: uv ? new THREE.Vector2(uv.getX(i), uv.getY(i)) : new THREE.Vector2(),
      };
    };
    const lerp = (a: V, b: V, t: number): V => ({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t), u: a.u.clone().lerp(b.u, t) });
    const fromShop = toShop.clone().invert();
    for (let k = 0; k < triCount; k += 3) {
      const poly = [get(k), get(k + 1), get(k + 2)];
      const clipped: V[] = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const ain = a.p.x >= keepX;
        const bin = b.p.x >= keepX;
        if (ain) clipped.push(a);
        if (ain !== bin) clipped.push(lerp(a, b, (keepX - a.p.x) / (b.p.x - a.p.x)));
      }
      for (let i = 1; i + 1 < clipped.length; i++) {
        for (const q of [clipped[0], clipped[i], clipped[i + 1]]) {
          const lp = q.p.clone().applyMatrix4(fromShop);
          outP.push(lp.x, lp.y, lp.z);
          outN.push(q.n.x, q.n.y, q.n.z);
          outU.push(q.u.x, q.u.y);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(outP, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(outN, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(outU, 2));
    mesh.geometry = g;
    mesh.name = "host-alcove-shop-cheek";
  });
}

/**
 * The host alcove's back wall (and its sandstone footing) is a box that runs past both alcove cheeks.
 * Its shop-side end poked ~12 mm through the Museum Shop's far side wall, so its end face stood in front of
 * the shop's interior side liner: a pale vertical strip (the alcove plaster #e6d8c2) running from the floor
 * to the ceiling across the Japan pennant and the hanging tees. Clip that end back to 6 mm behind the
 * shop's interior side-wall plane, inside the shop's solid side wall, so nothing shows inside the shop and
 * the alcove side stays closed by the shop wall.
 */
function clipAlcoveBackWallOutOfShop(scene: THREE.Scene): void {
  const shop = scene.getObjectByName("entranceGiftShop");
  if (!shop) return;
  scene.updateMatrixWorld(true);
  const side = shop.children.find((c) => (c as THREE.Group).isGroup)?.children.find(
    (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.PlaneGeometry && Math.abs(c.rotation.y - Math.PI / 2) < 1e-6 && c.position.x > 1,
  ) as THREE.Mesh | undefined;
  if (!side) return;
  const inv = shop.matrixWorld.clone().invert();
  const keepX = side.position.x + 0.006;
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !(mesh.geometry instanceof THREE.BoxGeometry)) return;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    if (!mat.color) return;
    const isBack = mat.color.getHex() === 0xe6d8c2;
    const isFoot = mesh.name === "host-alcove-back-footing";
    if (!isBack && !isFoot) return;
    const toShop = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const pos = mesh.geometry.attributes.position;
    const idx = mesh.geometry.index;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) pts.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(toShop));
    const bb = new THREE.Box3().setFromPoints(pts);
    // The alcove back wall runs along shop x, is thin along shop z (~0.2 m) and starts beside the shop side wall.
    if (!(bb.min.x < keepX && bb.max.x > keepX + 1 && bb.max.z - bb.min.z < 0.4 && bb.min.z > 1.5 && bb.max.z < 2.3)) return;
    const nrm = mesh.geometry.attributes.normal;
    const uv = mesh.geometry.attributes.uv;
    const triCount = idx ? idx.count : pos.count;
    const outP: number[] = [];
    const outN: number[] = [];
    const outU: number[] = [];
    type V = { p: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector2 };
    const get = (k: number): V => {
      const i = idx ? idx.getX(k) : k;
      return {
        p: pts[i].clone(),
        n: new THREE.Vector3(nrm.getX(i), nrm.getY(i), nrm.getZ(i)),
        u: uv ? new THREE.Vector2(uv.getX(i), uv.getY(i)) : new THREE.Vector2(),
      };
    };
    const lerp = (a: V, b: V, t: number): V => ({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t), u: a.u.clone().lerp(b.u, t) });
    const fromShop = toShop.clone().invert();
    for (let k = 0; k < triCount; k += 3) {
      const poly = [get(k), get(k + 1), get(k + 2)];
      const clipped: V[] = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const ain = a.p.x >= keepX;
        const bin = b.p.x >= keepX;
        if (ain) clipped.push(a);
        if (ain !== bin) clipped.push(lerp(a, b, (keepX - a.p.x) / (b.p.x - a.p.x)));
      }
      for (let i = 1; i + 1 < clipped.length; i++) {
        for (const q of [clipped[0], clipped[i], clipped[i + 1]]) {
          const lp = q.p.clone().applyMatrix4(fromShop);
          outP.push(lp.x, lp.y, lp.z);
          outN.push(q.n.x, q.n.y, q.n.z);
          outU.push(q.u.x, q.u.y);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(outP, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(outN, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(outU, 2));
    mesh.geometry = g;
    mesh.userData.shopClipX = keepX;
  });
}

/**
 * Foyer seam cleanup along the Museum Shop exit -> host alcove -> Dick, Kerr Ladies drum.
 *
 * 1. The shop-side cheek of the host alcove follows the foyer wall line, a few degrees off the Museum
 *    Shop's far side wall. After clipAlcoveCheekOutOfShop its alcove-facing face still sat 3-8 cm behind
 *    the shop's exterior side cladding, leaving an open slot between the two that ran up to the ceiling.
 *    The cheek is rebuilt so its alcove-facing face lies 2 mm behind the shop's exterior side plane
 *    (parallel to it), its shop-side face stays on the clipped plane 4 mm behind the shop plaster, and it
 *    runs from the back wall to the facade's outer face, so the shop side wall and the cheek meet flush.
 * 2. Both cheeks and their baseboards used to run to frontZ + 0.06, ~6 cm proud of the foyer wall line
 *    (frontZ). The drum-side cheek, its baseboard and the shop-side baseboard are cut back to frontZ so
 *    the alcove mouth is flush with the foyer wall and the drum return.
 * 3. The alcove baseboards become the hall's sandstone footing colour, so the footing from the shop side
 *    wall through the alcove to the drum is one continuous 0.16 m sandstone band.
 */
function cleanFoyerAlcoveSeams(scene: THREE.Scene): void {
  const cheek = scene.getObjectByName("host-alcove-shop-cheek") as THREE.Mesh | undefined;
  const shop = scene.getObjectByName("entranceGiftShop");
  if (!cheek || !shop) return;
  const root = cheek.parent as THREE.Object3D;
  scene.updateMatrixWorld(true);
  const ext = shop.getObjectByName("gift-shop-exterior-side") as THREE.Mesh | undefined;
  if (!ext) return;
  const side = shop.children.find((c) => (c as THREE.Group).isGroup)?.children.find(
    (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.PlaneGeometry && Math.abs(c.rotation.y - Math.PI / 2) < 1e-6 && c.position.x > 1,
  ) as THREE.Mesh | undefined;
  if (!side) return;
  const toRoot = new THREE.Matrix4().multiplyMatrices(root.matrixWorld.clone().invert(), shop.matrixWorld);
  const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(toRoot);
  // Shop exterior side plane and interior plaster plane, as lines x = a + b z in the desk frame.
  const lineOf = (m: THREE.Mesh, x: number) => {
    const h = (m.geometry as THREE.PlaneGeometry).parameters.height;
    const a = P(x, 0, -h / 2);
    const b = P(x, 0, h / 2);
    const slope = (b.x - a.x) / (b.z - a.z);
    return (z: number) => a.x + slope * (z - a.z);
  };
  const extX = lineOf(ext, ext.position.x);
  const inX = lineOf(side, side.position.x);
  const keepX = (z: number) => inX(z) + 0.004;
  const faceX = (z: number) => extX(z) - 0.002;
  // Facade outer face plane (shop local z = DEPTH + 0.05) -> desk-frame line z = c + d x.
  const fo0 = P(0, 0, DEPTH_SHOP + 0.05);
  const fo1 = P(1, 0, DEPTH_SHOP + 0.05);
  const fSlope = (fo1.z - fo0.z) / (fo1.x - fo0.x);
  const facadeZ = (x: number) => fo0.z + fSlope * (x - fo0.x);
  // Existing cheek extents.
  const cb = new THREE.Box3().setFromObject(cheek);
  void cb;
  cheek.geometry.computeBoundingBox();
  const gb = cheek.geometry.boundingBox!;
  const zBack = gb.min.z;
  const top = 3.68;
  // Back-wall front face: back wall spans z in [zA - 0.1, zA]; its alcove face is zA.
  const backWall = root.children.find((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !(m.geometry instanceof THREE.BoxGeometry)) return false;
    const pr = m.geometry.parameters;
    return pr.height > 3.6 && pr.depth < 0.11 && pr.width > 2;
  }) as THREE.Mesh | undefined;
  const zA = backWall ? backWall.position.z + 0.05 : zBack + 0.05;
  const zFrontAt = (x: number) => facadeZ(x);
  const mk = (pts: number[][]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.computeVertexNormals();
    return g;
  };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) =>
    [a, b, c, a, c, d].map((v) => [v.x, v.y, v.z]);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // Cross-section corners (x, z): shop-side back, alcove-side back, alcove-side front, shop-side front.
  const zb = zA - 0.002;
  const xsB = keepX(zb);
  const xaB = faceX(zb);
  // front: intersect faces with facade plane
  const frontOn = (fx: (z: number) => number) => {
    let z = 0.83;
    for (let i = 0; i < 8; i++) z = facadeZ(fx(z));
    return z;
  };
  const zsF = frontOn(keepX);
  const zaF = frontOn(faceX);
  const xsF = keepX(zsF);
  const xaF = faceX(zaF);
  void zFrontAt;
  const A = V(xsB, 0, zb), B = V(xaB, 0, zb), C = V(xaF, 0, zaF), D = V(xsF, 0, zsF);
  const up = (p: THREE.Vector3) => V(p.x, top, p.z);
  const tris: number[][] = [];
  tris.push(...quad(B, C, up(C), up(B))); // alcove face
  tris.push(...quad(D, A, up(A), up(D))); // shop face
  tris.push(...quad(C, D, up(D), up(C))); // front end
  tris.push(...quad(A, B, up(B), up(A))); // back end
  tris.push(...quad(up(A), up(D), up(C), up(B))); // top
  tris.push(...quad(A, B, C, D)); // bottom
  cheek.geometry.dispose();
  // The cheek keeps its original box offset inside the desk group.
  const off = cheek.position.clone();
  cheek.geometry = mk(tris.map((q) => [q[0] - off.x, q[1] - off.y, q[2] - off.z]));
  cheek.userData.foyerSeam = { xsB, xaB, xsF, xaF, zb, zsF, zaF };

  // Foyer wall line in the desk frame.
  const fH = frameAt(HOST_S);
  const frontZ = HOST_LAT - fH.hL;
  const walnut = 0x4a3222;
  const stone = new THREE.Color(0xc4965a);
  for (const c of root.children) {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !(m.geometry instanceof THREE.BoxGeometry)) continue;
    const mat = m.material as THREE.MeshBasicMaterial;
    if (!mat.color) continue;
    const pr = m.geometry.parameters;
    // The walnut material is shared across the hall, so match the baseboards by colour AND by their thin box.
    const isBase = mat.color.getHex() === walnut && Math.abs(pr.height - 0.16) < 1e-6 && m.position.y < 0.1 && Math.min(pr.width, pr.depth) < 0.03;
    const isDrumCheek = mat.color.getHex() === 0xe6d8c2 && pr.width < 0.11 && pr.depth > 1.5 && m.position.x > 0;
    if (!isBase && !isDrumCheek) continue;
    if (isBase) {
      const own = (mat as THREE.MeshBasicMaterial).clone();
      own.color.copy(stone);
      m.material = own;
      m.name = "host-alcove-baseboard";
    }
    // Side pieces (run along z) that reach past the wall line: cut back to frontZ.
    // Box parameters are pre-scale; the desk block and plinth are unit boxes scaled in place.
    const runsAlongZ = pr.depth * m.scale.z > pr.width * m.scale.x;
    if (runsAlongZ && Math.abs(m.position.x) > 1.0) {
      const z0 = m.position.z - pr.depth / 2;
      const z1 = m.position.z + pr.depth / 2;
      if (z1 > frontZ + 1e-4) {
        const nd = frontZ - z0;
        m.geometry = new THREE.BoxGeometry(pr.width, pr.height, nd);
        m.position.z = z0 + nd / 2;
        if (isDrumCheek) m.name = "host-alcove-drum-cheek";
      }
    }
  }

  // Flush footing: the hall's footing is the bottom 0.16 m of the wall itself (sandstone c4965a), not a
  // proud board. The alcove's 2 cm proud walnut boards broke that line, so they are removed and the
  // alcove back wall and drum-side cheek get the same flush 0.16 m sandstone band (the shop-side band is
  // the shop's exterior side footing, which is the surface seen from the alcove).
  const stoneMat = new THREE.MeshBasicMaterial({ color: 0xc4965a, side: THREE.DoubleSide });
  for (const c of [...root.children]) {
    const m = c as THREE.Mesh;
    if (!m.isMesh) continue;
    if (m.name === "host-alcove-baseboard") {
      m.visible = false;
      m.name = "host-alcove-baseboard-removed";
      continue;
    }
    if (!(m.geometry instanceof THREE.BoxGeometry)) continue;
    const pr = m.geometry.parameters;
    const mat = m.material as THREE.MeshBasicMaterial;
    const isBack = mat.color && mat.color.getHex() === 0xe6d8c2 && pr.height > 3.6 && pr.depth < 0.11 && pr.width > 2;
    const isDrum = m.name === "host-alcove-drum-cheek";
    if (!isBack && !isDrum) continue;
    const top = m.position.y + pr.height / 2;
    const upper = new THREE.BoxGeometry(pr.width, top - 0.16, pr.depth);
    m.geometry = upper;
    m.position.y = 0.16 + (top - 0.16) / 2;
    const band = new THREE.Mesh(new THREE.BoxGeometry(pr.width, 0.16, pr.depth), stoneMat);
    band.position.set(m.position.x, 0.08, m.position.z);
    band.name = isBack ? "host-alcove-back-footing" : "host-alcove-drum-cheek-footing";
    root.add(band);
  }
  root.updateMatrixWorld(true);
  flushDrumCheekToFoundationsWave(root);
}

/**
 * Billy (t784u): the host alcove's drum-side cheek (and its sandstone footing) ended ~10 mm proud of the
 * Foundations wavy wall face on the foyer side, leaving a small lip at the corner where the Dick, Kerr
 * section starts. Pull the cheek's foyer end back so its foyer face sits on the wave face plane
 * (the wave is lifted WAVE_LIFT into the foyer), keeping the cheek's alcove-side and Dick, Kerr-side faces.
 */
function flushDrumCheekToFoundationsWave(root: THREE.Object3D): void {
  const f0 = frameAt(2.52);
  // Foyer-side direction (toward the hall centre) in world XZ.
  const nx = -f0.lx;
  const nz = -f0.lz;
  const waveFaceLat = f0.hL - 0.004;
  for (const c of root.children) {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !(m.geometry instanceof THREE.BoxGeometry)) continue;
    if (m.name !== "host-alcove-drum-cheek" && m.name !== "host-alcove-drum-cheek-footing") continue;
    m.updateMatrix();
    const g = m.geometry.clone();
    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    // Work in root-local coordinates (root carries the desk yaw).
    const toRoot = m.matrix.clone();
    const fromRoot = toRoot.clone().invert();
    root.updateMatrixWorld(true);
    const rootInv = root.matrixWorld.clone().invert();
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(toRoot));
    // lat of each vertex
    const lats = pts.map((q) => {
      const w = q.clone().applyMatrix4(root.matrixWorld);
      let best = Infinity;
      let blat = 0;
      for (let s = 2.2; s <= 2.9; s += 0.001) {
        const f = frameAt(s);
        const d = (w.x - f.x) ** 2 + (w.z - f.z) ** 2;
        if (d < best) {
          best = d;
          blat = (w.x - f.x) * f.lx + (w.z - f.z) * f.lz;
        }
      }
      return blat;
    });
    // Direction of decreasing lat (into the foyer) expressed in root-local XZ: move root origin by a tiny step.
    const o = new THREE.Vector3(0, 0, 0).applyMatrix4(root.matrixWorld);
    const step = new THREE.Vector3(nx * 0.01, 0, nz * 0.01).applyMatrix4(rootInv).sub(new THREE.Vector3(0, 0, 0).applyMatrix4(rootInv));
    void o;
    for (let i = 0; i < pos.count; i++) {
      if (lats[i] > 5.6) continue; // back end of the cheek stays put
      const delta = lats[i] - waveFaceLat; // > 0: behind the wave face; < 0: proud of it
      if (Math.abs(delta) < 1e-5) continue;
      const q = pts[i].clone().addScaledVector(step, delta / 0.01).applyMatrix4(fromRoot);
      pos.setXYZ(i, q.x, q.y, q.z);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    m.geometry = g;
  }
  root.updateMatrixWorld(true);
}
const DEPTH_SHOP = 3.4;

function add2(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number, flat = false): void {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(px, py, pz);
  if (flat) mesh.rotation.x = -Math.PI / 2;
  parent.add(mesh);
}

/**
 * "The Gloves": a bronze sculpture of a pair of goalkeeper gloves on a pale
 * stone plinth, standing in the empty left alcove between the Pioneers and
 * 2000s sections.
 */
const STATUE_S = 31.8;
const STATUE_LAT = 3.75;

function placeGloveStatue(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  obstacles: Obstacle[],
  pickables: THREE.Object3D[],
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  garbage: { maps: Set<THREE.Texture> },
): void {
  const f = frameAt(STATUE_S);
  const x = f.x + f.lx * STATUE_LAT;
  const z = f.z + f.lz * STATUE_LAT;
  // Face the Champions board on the right wall straight on: aim along the wall's
  // inward normal at the point directly across the corridor (perpendicular, no turn).
  let footS = STATUE_S;
  let bestD = Infinity;
  for (let s = STATUE_S - 4; s <= STATUE_S + 4; s += 0.001) {
    const g = frameAt(s);
    const d = Math.hypot(g.right.x - x, g.right.z - z);
    if (d < bestD) {
      bestD = d;
      footS = s;
    }
  }
  const foot = frameAt(footS);
  const yaw = Math.atan2(foot.right.x - x, foot.right.z - z);

  // Lighting for the metallic bronze. Basic materials elsewhere ignore lights.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = env;
  garbage.maps.add(env);
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0xb89a6a, 0.55));
  const spot = new THREE.SpotLight(0xfff1dc, 18, 9, 0.55, 0.7, 1.2);
  spot.position.set(x - f.lx * 1.6, 3.55, z - f.lz * 1.6);
  spot.target.position.set(x, 1.6, z);
  scene.add(spot, spot.target);

  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
  scene.add(root);

  const add = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    px = 0,
    py = 0,
    pz = 0,
  ) => {
    const mesh = new THREE.Mesh(trackGeo(geo), m);
    mesh.position.set(px, py, pz);
    parent.add(mesh);
    return mesh;
  };

  // Plinth: pale stone with a darker base and a thin top slab. Wider and a little
  // taller than before so the Honor Roll names can be engraved on the front.
  const stone = trackMat(new THREE.MeshStandardMaterial({ color: 0xefe7d8, roughness: 0.85, metalness: 0 }));
  const stoneDark = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.9, metalness: 0 }));
  const PW = 1.34;
  const PD = 0.78;
  const PH = 1.14;
  const honorPick: THREE.Mesh[] = [];
  honorPick.push(add(root, new RoundedBoxGeometry(PW + 0.12, 0.1, PD + 0.12, 2, 0.015), stoneDark, 0, 0.05, 0));
  honorPick.push(add(root, new RoundedBoxGeometry(PW, PH - 0.16, PD, 2, 0.012), stone, 0, 0.1 + (PH - 0.16) / 2, 0));
  honorPick.push(add(root, new RoundedBoxGeometry(PW + 0.08, 0.06, PD + 0.08, 2, 0.012), stoneDark, 0, PH - 0.03, 0));

  // Soft floor shadow.
  const shadow = add(
    root,
    new THREE.CircleGeometry(1.25, 32),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x8f7240, transparent: true, opacity: 0.28 })),
    0,
    0.005,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1, 0.7, 1);

  // Engraved names: three columns BY AWARD, each with a bold header, names with years,
  // darker inlaid letters with a faint light lip below, as if cut into the stone.
  type HK = { name: string; honors: { award: string; year: number }[] };
  const honorKeepers = (honorsJson as { keepers: HK[] }).keepers;
  const awardCols: { award: string; head: string[] }[] = [
    { award: "Golden Glove", head: ["WORLD CUP", "GOLDEN GLOVE"] },
    { award: "World Cup All-Star Team", head: ["WORLD CUP", "ALL-STAR TEAM"] },
    { award: "FIFA Best Goalkeeper", head: ["FIFA BEST", "GOALKEEPER"] },
  ];
  const namesTex = canvasTexture(
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const cols = awardCols.length;
      const cw = w / cols;
      const engrave = (text: string, x: number, y: number, align: CanvasTextAlign) => {
        g.textAlign = align;
        g.fillStyle = "rgba(255, 250, 240, 0.75)";
        g.fillText(text, x, y + 3);
        g.fillStyle = "#3b291c";
        g.fillText(text, x, y);
      };
      g.textBaseline = "middle";
      awardCols.forEach((col, c) => {
        const x0 = cw * c;
        g.font = "700 70px Teko, sans-serif";
        engrave(col.head[0], x0 + cw / 2, 52, "center");
        engrave(col.head[1], x0 + cw / 2, 112, "center");
        g.fillStyle = "#c4621f";
        g.fillRect(x0 + cw / 2 - 40, 150, 80, 6);
        const rows: { name: string; years: number[] }[] = [];
        for (const k of honorKeepers) {
          const ys = k.honors.filter((x) => x.award === col.award).map((x) => x.year).sort((a, b) => a - b);
          if (ys.length) rows.push({ name: k.name, years: ys });
        }
        rows.sort((a, b) => a.years[0] - b.years[0] || a.name.localeCompare(b.name));
        const top = 176;
        const rh = (h - top - 10) / Math.max(rows.length, 1);
        rows.forEach((r, i) => {
          const y = top + rh * i + rh / 2;
          const name = r.name.toUpperCase();
          const years = r.years.map((yy) => "'" + String(yy).slice(2)).join(" ");
          let size = 62;
          g.font = "500 " + size + "px Teko, sans-serif";
          const yrW = () => { g.font = "600 50px Teko, sans-serif"; const m = g.measureText(years).width; g.font = "500 " + size + "px Teko, sans-serif"; return m; };
          while (g.measureText(name).width + yrW() + 26 > cw - 56 && size > 28) {
            size -= 2;
            g.font = "500 " + size + "px Teko, sans-serif";
          }
          const nw = g.measureText(name).width;
          const yw = yrW();
          const left = x0 + (cw - (nw + 18 + yw)) / 2;
          g.font = "500 " + size + "px Teko, sans-serif";
          engrave(name, left, y, "left");
          g.font = "600 50px Teko, sans-serif";
          g.textAlign = "left";
          g.fillStyle = "rgba(255, 250, 240, 0.75)";
          g.fillText(years, left + nw + 18, y + 3);
          g.fillStyle = "#9a4a14";
          g.fillText(years, left + nw + 18, y);
        });
      });
      g.fillStyle = "rgba(120, 96, 66, 0.35)";
      for (let c = 1; c < cols; c++) g.fillRect(cw * c - 1, 14, 2, h - 28);
    },
    1536,
    860,
  );
  garbage.maps.add(namesTex);
  honorPick.push(add(
    root,
    new THREE.PlaneGeometry(PW - 0.06, (PW - 0.06) * (860 / 1536)),
    trackMat(new THREE.MeshBasicMaterial({ map: namesTex, transparent: true })),
    0,
    0.5,
    PD / 2 + 0.004,
  ));
  // Thin engraved rule above the names.
  add(root, new THREE.PlaneGeometry(PW - 0.3, 0.006), trackMat(new THREE.MeshBasicMaterial({ color: 0x8a6f50 })), 0, 0.86, PD / 2 + 0.004);

  // Twin Golden Glove trophies (left + right) standing on the plinth top.
  const pair = createGoldenGlovePair({ renderer });
  pair.group.position.y = PH;
  root.add(pair.group);

  // Collision: plinth plus a margin, so the visitor cannot walk through it.
  obstacles.push({ x, z, hx: PW / 2 + 0.12, hz: PD / 2 + 0.12, yaw });
  // Invisible hit volume so a click anywhere on the statue or plinth opens the Honor Roll.
  const hitBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(PW + 0.1, PH + 1.35, PD + 0.1)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitBox.position.set(0, (PH + 1.35) / 2, 0);
  root.add(hitBox);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.userData.exhibit = "honors";
      pickables.push(o);
    }
  });
  void honorPick;
}

/**
 * First section: the right wall is a floor-to-ceiling glass wall with slim dark
 * mullions, looking out onto a garden with a fountain and children playing
 * soccer in the distance. Returns an animation update for the outside scene.
 */
function placeGlassWall(
  scene: THREE.Scene,
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  garbage: { maps: Set<THREE.Texture> },
): { update: (t: number) => void; setTrainingVisible: (visible: boolean) => void; outFrame: OutdoorFrame } {
  const metal = trackMat(new THREE.MeshBasicMaterial({ color: 0x2c2825 }));
  const S0 = ENTRANCE_S + 0.02;
  const S1 = GLASS_END_S;
  /** Keep the outdoor scene local frame anchored at its original midpoint so the pond, field, and pathway stay fixed. */
  const OUT_MID_S = (0.02 + S1) / 2;

  // The solid right wall resumes on the first main ring segment whose midpoint is
  // past GLASS_END_S (rings every 0.42 m), i.e. at GS1 = 26.88. End the glass, rails
  // and closing post exactly there; ending at the last 0.35 m sample (26.62) left
  // the final pane short of the wall with an open sliver.
  const RING = 0.42;
  const GS1 = Math.ceil(GLASS_END_S / RING - 0.5) * RING;
  // Sample the right wall line, including exact doorway boundaries (DOOR_S0, DOOR_S1) and end point.
  const sampleS: number[] = [];
  for (let s = S0; s < GS1 - 0.05; s += 0.35) sampleS.push(s);
  sampleS.push(DOOR_S0, DOOR_S1, GS1);
  sampleS.sort((a, b) => a - b);
  const pts: { s: number; x: number; z: number; ox: number; oz: number }[] = [];
  for (const s of sampleS) {
    if (pts.length && Math.abs(pts[pts.length - 1].s - s) < 0.02) continue;
    const f = frameAt(s);
    pts.push({ s, x: f.right.x, z: f.right.z, ox: -f.lx, oz: -f.lz });
  }
  const inDoorGap = (sA: number, sB: number) => {
    const m = (sA + sB) * 0.5;
    return m > DOOR_S0 && m < DOOR_S1;
  };

  // Glass panes: slightly tinted, a little transparent, with soft reflection streaks.
  const glassTex = canvasTexture((g, w, h) => {
    g.fillStyle = "#cfe0e4";
    g.fillRect(0, 0, w, h);
    const streak = g.createLinearGradient(0, h, w, 0);
    streak.addColorStop(0.0, "rgba(255,255,255,0)");
    streak.addColorStop(0.38, "rgba(255,255,255,0)");
    streak.addColorStop(0.47, "rgba(255,255,255,0.42)");
    streak.addColorStop(0.53, "rgba(255,255,255,0.12)");
    streak.addColorStop(0.62, "rgba(255,255,255,0)");
    streak.addColorStop(1.0, "rgba(255,255,255,0)");
    g.fillStyle = streak;
    g.fillRect(0, 0, w, h);
  }, 256, 256);
  garbage.maps.add(glassTex);
  const glass = trackMat(
    new THREE.MeshBasicMaterial({
      map: glassTex,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (inDoorGap(a.s, b.s)) continue;
    pushQuad(pos, idx, { x: a.x, y: 0, z: a.z }, { x: b.x, y: 0, z: b.z }, { x: b.x, y: CEILING, z: b.z }, { x: a.x, y: CEILING, z: a.z });
  }
  const ggeo = trackGeo(new THREE.BufferGeometry());
  ggeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  ggeo.setIndex(idx);
  const pane = new THREE.Mesh(ggeo, glass);
  pane.renderOrder = 2;
  scene.add(pane);

  const bar = (a: THREE.Vector3, b: THREE.Vector3, thick: number, depth = 0.08) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thick, len, depth)), metal);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    scene.add(m);
    return m;
  };
  // Head and sill rails (skip bottom sill rail across the open double glass doors).
  for (const y of [CEILING - 0.035, 0.03]) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (y < 0.5 && inDoorGap(a.s, b.s)) continue;
      const m = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.07, 0.07, Math.hypot(b.x - a.x, b.z - a.z) + 0.01)),
        metal,
      );
      m.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
      m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      scene.add(m);
    }
  }
  // Vertical mullions about every 1.9 m, plus end posts.
  const mull = (s: number) => {
    const f = frameAt(s);
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, CEILING, 0.08)), metal);
    m.position.set(f.right.x, CEILING / 2, f.right.z);
    m.rotation.y = Math.atan2(f.tx, f.tz);
    scene.add(m);
  };
  mull(S0 + 0.03);
  for (let s = ENTRANCE_S + 1.9; s < GS1 - 0.6; s += 1.9) {
    if (s > DOOR_S0 - 0.15 && s < DOOR_S1 + 0.15) continue;
    mull(s);
  }
  mull(GS1 - 0.03);
  void bar;

  // ---- Outside scene, built in a local frame at the middle of the glass. ----
  const mid = frameAt(OUT_MID_S);
  const out = new THREE.Group();
  out.position.set(mid.right.x, 0, mid.right.z);
  // local +z points outward (away from the hall), local +x along the wall.
  const ox = -mid.lx;
  const oz = -mid.lz;
  out.rotation.y = Math.atan2(ox, oz);
  scene.add(out);

  const flat = (color: number) => trackMat(new THREE.MeshBasicMaterial({ color }));
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = out) => {
    const mesh = new THREE.Mesh(trackGeo(geo), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Sky: big backdrop with a soft gradient.
  const skyTex = canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#cfe3ee");
    grad.addColorStop(0.55, "#e6f0f3");
    grad.addColorStop(1, "#f4f3ea");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 64, 256);
  garbage.maps.add(skyTex);
  const sky = add(new THREE.CylinderGeometry(150, 150, 120, 48, 1, true), trackMat(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })), 0, 30, 0);
  // Sky cap: the backdrop cylinder is open-ended, so looking up from the outdoor
  // grounds showed the cream clear colour through its open top as a big pale circle
  // at the zenith. Close it with a disc in the sky's top gradient colour.
  const skyCap = add(new THREE.CircleGeometry(151, 64), trackMat(new THREE.MeshBasicMaterial({ color: 0xcfe3ee, side: THREE.DoubleSide })), 0, 89.8, 0);
  skyCap.rotation.x = Math.PI / 2;

  // Ground: lawn, with a pale plaza around the fountain.
  // Lush sunlit museum-park lawn (procedural seamless texture, world-metre UVs).
  const ground = add(lawnWorldUVs(new THREE.CircleGeometry(150, 64)), trackMat(lawnMaterial()), 0, -0.02, 0);
  ground.name = "exterior-lawn";
  ground.rotation.x = -Math.PI / 2;
  const plaza = add(new THREE.CircleGeometry(6.2, 40), flat(0xe3d6bc), 1.5, -0.005, 12.5);
  plaza.rotation.x = -Math.PI / 2;
  const plazaRing = add(new THREE.RingGeometry(6.2, 6.55, 40), flat(0xd2c2a4), 1.5, -0.002, 12.5);
  plazaRing.rotation.x = -Math.PI / 2;

  // Garden trees (distant tree line and the nearer trees flanking the view) are now
  // the living Mediterranean trees built by buildExteriorLandscaping(), added to
  // this same outdoor frame in boot().

  // Fountain: contemporary travertine / brushed-brass architectural fountain with
  // animated water (src/gardenFountain.ts). Same footprint as the original basin.
  const fountainWater = buildGardenFountain(out, trackGeo, trackMat);

  // Soccer field farther away, to the right of the fountain.
  const pitchX = -15;
  const pitchZ = 33;
  const pitch = new THREE.Group();
  pitch.position.set(pitchX, 0, pitchZ);
  pitch.scale.setScalar(1.15);
  out.add(pitch);
  // Soft daylight for the lit medium-walnut wooden training figures (Lambert),
  // identical to the Goalkeeper Wars pitch lighting; basic-material scenery ignores it.
  {
    const hemi = new THREE.HemisphereLight(0xfff4e2, 0x8f9a6a, 1.45);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.35);
    sun.position.set(pitchX - 6, 12, pitchZ - 8);
    const fill = new THREE.DirectionalLight(0xe8f0ff, 0.55);
    fill.position.set(pitchX + 7, 8, pitchZ + 9);
    out.add(hemi, sun, fill);
  }
  let fieldX = 0;
  let fieldZ = 0;
  // Grass runs past both goal lines so the full-depth regulation goals stand on turf.
  // Washed lawn grain (world-metre UVs in the outdoor frame, continuous with the
  // surrounding lawn) plus freshly cut 4.8 m stadium mowing bands along the length.
  const field = add(
    lawnWorldUVsScaled(new THREE.PlaneGeometry(35, 17), pitch.scale.x, pitchX + fieldX * pitch.scale.x, pitchZ + fieldZ * pitch.scale.x),
    trackMat(pitchMaterial()),
    fieldX,
    -0.01,
    fieldZ,
    pitch,
  );
  field.rotation.x = -Math.PI / 2;
  field.name = "gk-wars-pitch-turf";
  // Clean, proportional pitch markings. All lines share one thickness and sit on
  // clearly separated heights (grass -0.01, stripes -0.008, lines -0.004) so nothing
  // z-fights. The goals are regulation size (7.32 m x 2.44 m) and stand centred
  // on each endline, with clear grass on both flanks.
  const line = flat(0xf4f1e6);
  const T = 0.12; // uniform painted line thickness
  const YL = -0.004;
  const mark = (x: number, z: number, w: number, d: number) => {
    const l = add(new THREE.PlaneGeometry(w, d), line, x, YL, z, pitch);
    l.rotation.x = -Math.PI / 2;
  };
  // Segment from (x0,z0) to (x1,z1), extended by half a line width at each end so corners join cleanly.
  const seg = (x0: number, z0: number, x1: number, z1: number) => {
    if (Math.abs(z0 - z1) < 1e-6) mark((x0 + x1) / 2, z0, Math.abs(x1 - x0) + T, T);
    else mark(x0, (z0 + z1) / 2, T, Math.abs(z1 - z0) + T);
  };
  const HALF_LEN = 12.5; // endlines run through the goal lines
  const HALF_WID = 8.2; // touchlines: leaves ~5 of grass beside each regulation goal post
  // Outer rectangle: touchlines + endlines.
  seg(-HALF_LEN, -HALF_WID, HALF_LEN, -HALF_WID);
  seg(-HALF_LEN, HALF_WID, HALF_LEN, HALF_WID);
  seg(-HALF_LEN, -HALF_WID, -HALF_LEN, HALF_WID);
  seg(HALF_LEN, -HALF_WID, HALF_LEN, HALF_WID);
  // Halfway line, centre circle and centre spot.
  seg(fieldX, -HALF_WID, fieldX, HALF_WID);
  const circle = add(new THREE.RingGeometry(2.75, 2.75 + T, 64), line, fieldX, YL, fieldZ, pitch);
  circle.rotation.x = -Math.PI / 2;
  const spot = add(new THREE.CircleGeometry(0.17, 24), line, fieldX, YL, fieldZ, pitch);
  spot.rotation.x = -Math.PI / 2;
  // GK Wars pitch: no penalty (18-yard) or goal (6-yard) areas and no penalty spots;
  // just the outer lines, halfway line, centre circle and centre spot.
  // Goals at each end, regulation size (7.32 m wide x 2.44 m tall x 2.0 m deep in
  // world units; the pitch group is scaled 1.15) so they read in proportion with the
  // life-size (~1.75 m) keepers. White posts, soft net.
  const goalMat = flat(0xfbfaf5);
  const PS = pitch.scale.x;
  const GOAL_SCALE = 1;
  const GW = (7.32 * GOAL_SCALE) / PS;
  const GH = (2.44 * GOAL_SCALE) / PS;
  const GD = (2.0 * GOAL_SCALE) / PS;
  const GTOP = (0.85 * GOAL_SCALE) / PS; // top bars run back level, then the back bar slopes to the ground
  const POST_R = 0.06 / PS; // ~0.12 m post / crossbar diameter
  const netTex = canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "rgba(255, 255, 255, 0.85)";
    g.lineWidth = 2;
    for (let i = 0; i <= w; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, h);
      g.stroke();
    }
    for (let j = 0; j <= h; j += 16) {
      g.beginPath();
      g.moveTo(0, j);
      g.lineTo(w, j);
      g.stroke();
    }
  }, 64, 64);
  netTex.wrapS = THREE.RepeatWrapping;
  netTex.wrapT = THREE.RepeatWrapping;
  garbage.maps.add(netTex);
  const goalBar = (a: THREE.Vector3, b: THREE.Vector3, parent: THREE.Object3D, r = POST_R) => {
    const len = a.distanceTo(b);
    const m = add(new THREE.CylinderGeometry(r, r, len, 8), goalMat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, parent);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  };
  const netPanel = (pts: THREE.Vector3[], parent: THREE.Object3D) => {
    // Quad a-b-c-d with UVs in metres so the mesh squares stay even.
    const [a, b, , d] = pts;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
    const u = a.distanceTo(b) * PS * 3;
    const v = a.distanceTo(d) * PS * 3;
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(trackGeo(geo), trackMat(new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })));
    parent.add(m);
  };
  for (const sx of [-1, 1]) {
    const goal = new THREE.Group();
    goal.position.set(fieldX + sx * 12.5, 0, fieldZ);
    pitch.add(goal);
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x * sx, y, z);
    const hw = GW / 2;
    for (const sz of [-1, 1]) {
      goalBar(V(0, 0, sz * hw), V(0, GH, sz * hw), goal); // post
      goalBar(V(0, GH, sz * hw), V(GTOP, GH, sz * hw), goal, POST_R * 0.6); // top support
      goalBar(V(GTOP, GH, sz * hw), V(GD, 0, sz * hw), goal, POST_R * 0.6); // sloping back stanchion
      goalBar(V(0, 0.02, sz * hw), V(GD, 0.02, sz * hw), goal, POST_R * 0.5); // ground side bar
    }
    goalBar(V(0, GH, -hw), V(0, GH, hw), goal); // crossbar
    goalBar(V(GD, 0.02, -hw), V(GD, 0.02, hw), goal, POST_R * 0.5); // ground back bar
    // Net: roof, sloped back, and the two side panels.
    netPanel([V(0, GH, -hw), V(0, GH, hw), V(GTOP, GH, hw), V(GTOP, GH, -hw)], goal);
    netPanel([V(GD, 0, -hw), V(GD, 0, hw), V(GTOP, GH, hw), V(GTOP, GH, -hw)], goal);
    for (const sz of [-1, 1]) {
      const geo = new THREE.BufferGeometry();
      const pts = [V(0, 0, sz * hw), V(GD, 0, sz * hw), V(GTOP, GH, sz * hw), V(0, GH, sz * hw)];
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
      const s3 = PS * 3;
      geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, GD * s3, 0, GTOP * s3, GH * s3, 0, GH * s3], 2));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      goal.add(new THREE.Mesh(trackGeo(geo), trackMat(new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }))));
    }
  }

  // Goalkeeper training: one group at each goal. Each group is 3 keepers in bright
  // keeper jerseys (with gloves and dark shorts) and 2 coaches in navy tracksuits.
  // Loop: a coach serves a ball toward the goal, the keeper in goal dives or steps to
  // catch it, rolls it back, and every third serve the keepers rotate.
  type Person = {
    g: THREE.Group;
    upper: THREE.Group;
    armL: THREE.Group;
    armR: THREE.Group;
    legL: THREE.Mesh;
    legR: THREE.Mesh;
  };
  // Life-size training figures: the unscaled sculpt is ~1.34 units tall head-to-cleats.
  const PERSON_SCALE = 1.135;
  const person = (
    x: number,
    z: number,
    shirt: number,
    shortsColor: number,
    pants: boolean,
    gloves: boolean,
    seed: number,
    bib?: number,
  ): Person => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(PERSON_SCALE); // life-size: ~1.75 m tall in world units
    pitch.add(g);
    // Hairless turned-wood finish, same sculpt as the Hall of Fame visitors, host and
    // Goalkeeper Wars keepers, in the 10%-darker Goalkeeper Wars player tone.
    const skin: THREE.Material = gkWarsWoodMaterial();
    const shirtM = flat(shirt);
    const shorts = flat(shortsColor);
    const sockM = flat(0xe9e6dc);
    const shoeM = flat(0x1c1a18);
    // Smooth tapered limb (lathe) with rounded ends, like the indoor visitors: no
    // capsule seams or bulbous joints. Pivot at the top; the top dome rises `up`.
    const limbGeo = (r0: number, r1: number, len: number, up: number) => {
      const pts: THREE.Vector2[] = [];
      const N = 6;
      for (let i = N; i >= 0; i--) {
        const a = (i / N) * Math.PI * 0.5;
        pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r1), -len - Math.sin(a) * r1));
      }
      for (let i = 1; i <= 5; i++) {
        const q = i / 5;
        pts.push(new THREE.Vector2(r1 + (r0 - r1) * q, -len + (len + up) * q));
      }
      for (let i = 1; i <= N; i++) {
        const a = (i / N) * Math.PI * 0.5;
        pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r0), up + Math.sin(a) * r0));
      }
      return trackGeo(new THREE.LatheGeometry(pts, 14));
    };
    const lathe = (prof: [number, number][]) =>
      trackGeo(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), 18));

    // Neutral athletic stance: straight torso, modest hips, goalkeeper shorts + socks.
    const hipY = 0.56;
    const pelvis = add(new THREE.SphereGeometry(1, 14, 10), pants ? shirtM : shorts, 0, hipY - 0.01, 0, g);
    pelvis.scale.set(0.135, 0.08, 0.095);
    const leg = (sx: number): THREE.Mesh => {
      const hp = new THREE.Group();
      hp.position.set(sx * 0.07, hipY, 0);
      g.add(hp);
      // One continuous leg from hip to ankle: shorts/pants colour on top, sock below for keepers.
      const top = add(limbGeo(0.062, 0.05, pants ? 0.5 : 0.22, 0.04), pants ? shirtM : shorts, 0, 0, 0, hp);
      if (!pants) {
        add(limbGeo(0.05, 0.042, 0.27, 0.02), sockM, 0, -0.22, 0, hp);
      }
      const shoe = add(new THREE.SphereGeometry(1, 10, 8), shoeM, 0, -0.52, 0.025, hp);
      shoe.scale.set(0.055, 0.035, 0.085);
      return top;
    };
    const legL = leg(-1);
    const legR = leg(1);
    if (!pants) {
      // Shorts: slightly flared athletic cut over the hips and upper thighs.
      const sh = add(
        lathe([
          [0, -0.2],
          [0.15, -0.2],
          [0.152, -0.17],
          [0.145, -0.06],
          [0.138, 0.04],
          [0.1, 0.07],
          [0, 0.07],
        ]),
        shorts,
        0,
        hipY,
        0,
        g,
      );
      sh.scale.z = 0.72;
    }

    const upper = new THREE.Group();
    upper.position.y = hipY;
    g.add(upper);
    // Straight athletic jersey: even shoulders, no waist pinch.
    const torso = add(
      lathe([
        [0, -0.03],
        [0.13, -0.03],
        [0.135, 0.02],
        [0.138, 0.18],
        [0.145, 0.34],
        [0.14, 0.42],
        [0.1, 0.47],
        [0.05, 0.49],
        [0, 0.49],
      ]),
      shirtM,
      0,
      0,
      0,
      upper,
    );
    torso.scale.z = 0.68;
    if (bib !== undefined) {
      const bb = add(new THREE.BoxGeometry(0.22, 0.3, 0.2), flat(bib), 0, 0.2, 0, upper);
      void bb;
    }
    add(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), skin, 0, 0.5, 0, upper);
    const headY = 0.64;
    const head = add(new THREE.SphereGeometry(0.13, 16, 12), skin, 0, headY, 0, upper);
    head.scale.set(0.95, 1.08, 1.0);
    void seed;

    const arm = (sx: number) => {
      const p = new THREE.Group();
      p.position.set(sx * 0.15, 0.4, 0);
      upper.add(p);
      // Sleeve top tucked into the shoulder, one piece down to the cuff.
      add(limbGeo(0.05, 0.04, 0.34, 0.03), shirtM, 0, 0, 0, p);
      if (gloves) {
        const gl = add(new THREE.SphereGeometry(1, 10, 8), flat(0xf7f4ea), 0, -0.4, 0.01, p);
        gl.scale.set(0.06, 0.085, 0.045);
      } else {
        const hd = add(new THREE.SphereGeometry(1, 10, 8), skin, 0, -0.39, 0, p);
        hd.scale.set(0.042, 0.055, 0.035);
      }
      return p;
    };
    const armL = arm(-1);
    const armR = arm(1);
    armL.rotation.z = -0.12;
    armR.rotation.z = 0.12;
    return { g, upper, armL, armR, legL, legR };
  };

  type Group = {
    side: 1 | -1;
    keeper: Person; // currently in goal
    waiting: Person[];
    coaches: Person[];
    ball: THREE.Mesh;
    slots: { keeper: [number, number]; wait: [number, number][] };
    phase: number;
    lastN: number;
  };
  const groups: Group[] = [];
  const keeperShirts = [
    [0x9be22d, 0xffd23a, 0xff7a1a],
    [0x2fd0c4, 0xff5fa2, 0x9be22d],
  ];
  const pileShadowTex = softShadowTexture();
  garbage.maps.add(pileShadowTex);
  const pileShadowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: pileShadowTex, transparent: true, depthWrite: false, opacity: 0.85 }),
  );
  const groundY = -0.01;
  const trainingProps = new THREE.Group();
  trainingProps.name = "pitch-training-props";
  const pileOfBalls = (cx: number, cz: number, seed: number) => {
    const R = 0.11 / 1.15; // FIFA size 5 ball radius in pitch-local units
    const d = R * 2.0;
    const rot = seed * 0.7 + 0.35;
    const shadow = (x: number, z: number, w: number, o = 1) => {
      const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, w)), pileShadowMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = seed;
      m.position.set(x, groundY + 0.003 * o, z);
      trainingProps.add(m);
    };
    shadow(cx, cz, R * 8.2);
    let n = 0;
    const ball = (x: number, y: number, z: number) => {
      const b = createSoccerBall(R, "trainingPileBall");
      b.position.set(x, y, z);
      trainingProps.add(b);
      n++;
      b.rotation.set(n * 1.37 + seed * 2.1, n * 2.29 + seed, n * 0.83 + seed * 0.5);
      return b;
    };
    const base = groundY + R * 0.97;
    // Bottom layer: centre ball + ring of six.
    ball(cx, base, cz);
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * Math.PI) / 3;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      ball(x, base, z);
      shadow(x, z, R * 3.0, 2);
    }
    // Middle layer: three balls resting in the pockets between the centre and two neighbours.
    const up = d * Math.sqrt(2 / 3);
    const mid: [number, number][] = [];
    for (let k = 0; k < 3; k++) {
      const a = rot + ((2 * k + 0.5) * Math.PI) / 3;
      const rr = d / Math.sqrt(3);
      const x = cx + Math.cos(a) * rr;
      const z = cz + Math.sin(a) * rr;
      mid.push([x, z]);
      ball(x, base + up, z);
    }
    // Top ball.
    const tx = (mid[0][0] + mid[1][0] + mid[2][0]) / 3;
    const tz = (mid[0][1] + mid[1][1] + mid[2][1]) / 3;
    ball(tx, base + 2 * up, tz);
    // A couple of loose balls rolled off beside the pile.
    for (const [ang, dist] of [
      [rot + 2.2, d * 2.35],
      [rot - 1.1, d * 2.55],
    ]) {
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      ball(x, base, z);
      shadow(x, z, R * 3.0, 2);
    }
  };

  const BALL_RL = 0.11 / 1.15;

  const makeGroup = (side: 1 | -1, gi: number) => {
    // side = -1: left goal, keepers face +x (toward the middle). side = 1: right goal.
    const gx = fieldX + side * 12.5;
    const inward = -side; // direction from the goal toward the middle
    const kx = gx + inward * 0.8;
    const slots = {
      keeper: [kx, fieldZ] as [number, number],
      // Waiting keepers stand off to the side of the goal mouth.
      wait: [
        [gx + inward * 1.7, fieldZ + side * 5.0],
        [gx + inward * 2.9, fieldZ + side * 5.7],
      ] as [number, number][],
    };
    const shirts = keeperShirts[gi];
    const keeper = person(slots.keeper[0], slots.keeper[1], shirts[0], 0x23283a, false, true, gi * 3);
    const waiting = [
      person(slots.wait[0][0], slots.wait[0][1], shirts[1], 0x23283a, false, true, gi * 3 + 1),
      person(slots.wait[1][0], slots.wait[1][1], shirts[2], 0x23283a, false, true, gi * 3 + 2),
    ];
    const coaches = [
      person(gx + inward * 8.2, fieldZ - 1.3, 0x26324d, 0x26324d, true, false, gi * 2 + 3, 0xf28c28),
      person(gx + inward * 9.0, fieldZ + 1.6, 0x1f2a44, 0x1f2a44, true, false, gi * 2 + 4),
    ];
    const face = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
    keeper.g.rotation.y = face;
    for (const w of waiting) w.g.rotation.y = face + (inward > 0 ? -0.5 : 0.5);
    for (const c of coaches) c.g.rotation.y = -face;
    // Pile of classic black-and-white training soccer balls beside the coaches, kept in
    // trainingProps so it is hidden during a live Goalkeeper Wars match.
    pileOfBalls(gx + inward * 9.8, fieldZ + 0.3, gi);
    const ball = createSoccerBall(BALL_RL, "trainingGroupBall");
    ball.position.set(gx + inward * 8, BALL_RL, fieldZ);
    pitch.add(ball);
    groups.push({ side, keeper, waiting, coaches, ball, slots, phase: gi * 2.3, lastN: -1 });
  };
  makeGroup(-1, 0);
  makeGroup(1, 1);
  pitch.add(trainingProps);

  const smooth = (u: number) => {
    const v = Math.max(0, Math.min(1, u));
    return v * v * (3 - 2 * v);
  };
  const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

  const animateGroup = (gr: Group, t: number) => {
    const P = 5.2; // seconds per serve
    const tt = t + gr.phase;
    const n = Math.floor(tt / P);
    // Commit finished keeper rotations: after every third serve the keepers walk to
    // new spots, and when that serve ends the roles follow them, so each keeper keeps
    // their own jersey / look instead of snapping back (which read as colours swapping).
    if (gr.lastN < 0) gr.lastN = n;
    while (gr.lastN < n) {
      if (gr.lastN % 3 === 2) {
        const oldK = gr.keeper;
        gr.keeper = gr.waiting[0];
        gr.waiting = [gr.waiting[1], oldK];
      }
      gr.lastN++;
    }
    const u = (tt / P) % 1;
    const inward = -gr.side;
    const gx = fieldX + gr.side * 12.5;
    // Serving coach alternates; dive direction alternates.
    const server = gr.coaches[n % 2];
    const dir = n % 2 === 0 ? 1 : -1;
    const kind = n % 3; // 0 dive low, 1 dive high, 2 step and catch
    const rot = n % 3 === 2; // rotate keepers after every third serve
    const face = inward > 0 ? Math.PI / 2 : -Math.PI / 2;

    // Keeper in goal: athletic set, explosive dive (big full-extension save), land, recover.
    const k = gr.keeper;
    const HIP = 0.56 * PERSON_SCALE;
    const isDive = kind !== 2;
    const high = kind === 1;
    // Which way the body must roll so the head travels toward dir * z.
    // Head leads toward the dive: dir * z. With Euler order XYZ the local roll (Rz) is
    // applied before the facing yaw (Ry); local +x is the keeper's right, and the yaw maps
    // it to world z by -inward, so a positive roll carries the head toward +inward * z.
    // The old -dir * inward rolled the keeper the wrong way: the head trailed away from
    // the ball and the keeper landed on the opposite side.
    const rollSign = dir * inward;
    // Timeline (fraction of the 5.2 s serve):
    //  0.00-0.30 ready set | 0.30-0.37 crouch load | 0.37-0.43 power step
    //  0.43-0.52 flight to full extension (ball arrives ~0.52) | 0.52-0.62 land + slide
    //  0.62-0.72 on the ground holding the ball | 0.72-0.86 push up to feet | then ready.
    const load = smooth((u - 0.29) / 0.07) * (1 - smooth((u - 0.37) / 0.05));
    const step = smooth((u - 0.36) / 0.07);
    const flight = smooth((u - 0.43) / 0.1);
    const horiz = smooth((u - 0.42) / 0.1) * (1 - smooth((u - 0.73) / 0.12));
    const down = smooth((u - 0.52) / 0.1) * (1 - smooth((u - 0.73) / 0.12));
    const rise = smooth((u - 0.73) / 0.13);
    const latMax = (high ? 3.1 : 3.4) * (PERSON_SCALE / 2.3);
    const stepLat = 0.45;
    const bounce = Math.abs(Math.sin(t * 3.2 + gr.phase)) * 0.04;

    // Hip path in the pitch plane: lateral offset and height.
    let lat = 0;
    let hipH = HIP + bounce * (1 - load);
    let roll = 0;
    let crouch = 0;
    if (isDive) {
      lat = stepLat * step * (1 - flight) + (stepLat + (latMax - stepLat) * flight) * flight;
      // small dip on the load, launch up, parabolic arc, land on the hip/shoulder.
      const peak = (high ? 1.55 : 0.55) * (PERSON_SCALE / 2.3);
      const lieHip = 0.56 * PERSON_SCALE * 0.3;
      const launchH = HIP - 0.22 * (PERSON_SCALE / 2.3) * load;
      if (u < 0.52) hipH = lerp(launchH, HIP + ((high ? 1.75 : 0.95) - 0.56 * 2.3) * (PERSON_SCALE / 2.3), flight) + Math.sin(flight * Math.PI) * peak * 0.35;
      else hipH = lerp(HIP + ((high ? 1.75 : 0.95) - 0.56 * 2.3) * (PERSON_SCALE / 2.3), lieHip, smooth((u - 0.52) / 0.1));
      hipH = lerp(hipH, HIP, rise);
      // After getting back up, jog back to the middle of the goal before the next
      // serve; without this the keeper stood at the dive spot until the cycle
      // wrapped and then snapped back to the centre.
      lat *= 1 - smooth((u - 0.86) / 0.13);
      crouch = load;
      roll = rollSign * (high ? 1.5 : 1.36) * horiz;
      // slight extra roll on landing (shoulder rolls onto the grass)
      roll += rollSign * 0.08 * down;
    } else {
      // Step and catch: crouch, step across, gather the ball at the chest.
      lat = 0.8 * (PERSON_SCALE / 2.3) * smooth((u - 0.38) / 0.14) * (1 - smooth((u - 0.78) / 0.18));
      crouch = smooth((u - 0.3) / 0.08) * (1 - smooth((u - 0.62) / 0.12));
      hipH = HIP - 0.18 * (PERSON_SCALE / 2.3) * crouch + bounce * (1 - crouch);
    }
    // Place the root so the hip (local (0, HIP, 0)) ends up at the intended spot,
    // compensating for the roll pivoting around the feet.
    const cs = Math.cos(roll);
    const sn = Math.sin(roll);
    // Rz(roll): (0, HIP) -> (-HIP*sin, HIP*cos), in the group's local x, which maps to
    // world z by -inward after the yaw (local +x -> -inward * z? see face).
    const hipShiftLocalX = -HIP * sn;
    const hipShiftY = HIP * cs;
    // local +x direction in world z: face = +pi/2 -> local x maps to -z; face = -pi/2 -> +z.
    const localXtoZ = inward > 0 ? -1 : 1;
    const hipZ = gr.slots.keeper[1] + dir * lat;
    k.g.position.z = hipZ - hipShiftLocalX * localXtoZ;
    k.g.position.x = gr.slots.keeper[0] + (isDive ? 0 : inward * 0.35 * smooth((u - 0.4) / 0.12) * (1 - smooth((u - 0.78) / 0.18)));
    k.g.position.y = hipH - hipShiftY;
    k.g.rotation.y = face;
    k.g.rotation.z = roll;
    k.g.rotation.x = 0;
    // Upper body: set crouch leans forward; in flight the torso stays long.
    k.upper.rotation.x = 0.35 * crouch + (isDive ? 0.0 : 0.25 * smooth((u - 0.46) / 0.08) * (1 - smooth((u - 0.66) / 0.12)));

    // Arms.
    if (isDive) {
      const ext = smooth((u - 0.4) / 0.11) * (1 - smooth((u - 0.72) / 0.1));
      const setArms = 1 - ext;
      // Ready: hands out in front. Extension: both arms straight overhead along the body,
      // the lead (top) arm reaching slightly further.
      const overhead = Math.PI * 0.93;
      k.armL.rotation.z = -0.55 * setArms - (dir > 0 ? overhead : overhead * 0.9) * ext * 0 - 0.0;
      k.armR.rotation.z = 0.55 * setArms;
      k.armL.rotation.x = -0.9 * setArms - overhead * ext;
      k.armR.rotation.x = -0.9 * setArms - overhead * ext;
      k.armL.rotation.z = -0.55 * setArms - 0.18 * ext;
      k.armR.rotation.z = 0.55 * setArms + 0.18 * ext;
      if (!high) {
        // Low dive: arms reach forward-down along the body toward the corner.
        k.armL.rotation.x = -0.9 * setArms - Math.PI * 0.8 * ext;
        k.armR.rotation.x = -0.9 * setArms - Math.PI * 0.8 * ext;
      }
      // Legs: lead knee drives up toward the ball side, trailing leg extends.
      const leadIsLeft = dir * localXtoZ < 0; // which local leg is on the dive side
      const drive = smooth((u - 0.43) / 0.09) * (1 - smooth((u - 0.66) / 0.1));
      const lead = leadIsLeft ? k.legL : k.legR;
      const trail = leadIsLeft ? k.legR : k.legL;
      lead.parent!.rotation.x = -1.05 * drive;
      trail.parent!.rotation.x = 0.25 * drive;
      lead.parent!.rotation.z = 0;
      trail.parent!.rotation.z = 0;
    } else {
      const gather = smooth((u - 0.44) / 0.08) * (1 - smooth((u - 0.68) / 0.12));
      k.armL.rotation.z = -0.55 + 0.3 * gather;
      k.armR.rotation.z = 0.55 - 0.3 * gather;
      k.armL.rotation.x = -0.9 - 0.5 * gather;
      k.armR.rotation.x = -0.9 - 0.5 * gather;
      k.armL.rotation.z -= 0;
      k.legL.parent!.rotation.x = -0.35 * crouch;
      k.legR.parent!.rotation.x = -0.35 * crouch;
    }
    // Remember where the keeper's hands are at full extension for the ball target.

    // Waiting keepers: gentle ready bounce; after every third serve they rotate.
    gr.waiting.forEach((w, i) => {
      const bounce = Math.abs(Math.sin(t * 2.6 + i * 1.1 + gr.phase)) * 0.06;
      // Back on their feet after their turn in goal: clear any leftover dive pose.
      w.g.rotation.z = 0;
      w.g.rotation.x = 0;
      w.upper.rotation.x = 0;
      w.legL.parent!.rotation.x = 0;
      w.legR.parent!.rotation.x = 0;
      w.g.position.y = bounce;
      w.armL.rotation.z = -0.7;
      w.armR.rotation.z = 0.7;
      w.armL.rotation.x = -0.6;
      w.armR.rotation.x = -0.6;
      const from = i === 0 ? gr.slots.wait[0] : gr.slots.keeper;
      const to = i === 0 ? gr.slots.keeper : gr.slots.wait[0];
      if (rot && i === 0) {
        const m = smooth((u - 0.72) / 0.26);
        w.g.position.x = lerp(gr.slots.wait[0][0], gr.slots.keeper[0], m);
        w.g.position.z = lerp(gr.slots.wait[0][1], gr.slots.keeper[1], m);
      } else if (rot && i === 1) {
        const m = smooth((u - 0.72) / 0.26);
        w.g.position.x = lerp(gr.slots.wait[1][0], gr.slots.wait[0][0], m);
        w.g.position.z = lerp(gr.slots.wait[1][1], gr.slots.wait[0][1], m);
      } else {
        const home = gr.slots.wait[i];
        w.g.position.x = home[0];
        w.g.position.z = home[1];
      }
      void from;
      void to;
    });
    if (rot) {
      const m = smooth((u - 0.72) / 0.26);
      k.g.position.x = lerp(gr.slots.keeper[0], gr.slots.wait[1][0], m);
      k.g.position.z = lerp(k.g.position.z, gr.slots.wait[1][1], m);
    }

    // Coaches: the server winds up and throws; the other watches / shifts.
    gr.coaches.forEach((c, i) => {
      const serving = c === server;
      const wind = serving ? smooth((u - 0.05) / 0.15) * (1 - smooth((u - 0.26) / 0.1)) : 0;
      const thr = serving ? smooth((u - 0.22) / 0.1) * (1 - smooth((u - 0.4) / 0.2)) : 0;
      c.armR.rotation.x = -0.2 - 2.4 * wind + 1.2 * thr - 2.2 * thr * 0;
      c.armL.rotation.x = -0.2 - 1.2 * wind;
      c.armR.rotation.x = serving ? -0.3 - 2.2 * wind - 1.0 * thr : -0.2;
      c.g.position.y = 0;
      if (!serving) {
        c.armL.rotation.x = -0.1;
        c.armR.rotation.x = -0.1;
        c.upper.rotation.y = 0.15 * Math.sin(t * 0.8 + i);
      }
    });

    // Ground lock: the crouch/load drops the root while the legs stay straight, the
    // landing roll swings shoes and gloves down, and recovery passes through tilted
    // poses, so parts of the keeper used to sink below the turf. Raise each training
    // figure by exactly the amount its lowest vertex dips under the turf (y = 0).
    const groundV = new THREE.Vector3();
    const keepAboveTurf = (g: THREE.Object3D) => {
      g.updateMatrixWorld(true);
      let minY = Infinity;
      g.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        const pos = mesh.geometry.attributes.position;
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          groundV.fromBufferAttribute(pos, i);
          mesh.localToWorld(groundV);
          pitch.worldToLocal(groundV);
          if (groundV.y < minY) minY = groundV.y;
        }
      });
      if (minY < 0.002) {
        g.position.y += 0.002 - minY;
        g.updateMatrixWorld(true);
      }
    };
    keepAboveTurf(k.g);
    for (const w of gr.waiting) keepAboveTurf(w.g);
    for (const c of gr.coaches) keepAboveTurf(c.g);

    // Ball: held by server, flies to the keeper, is caught, then rolled back.
    const sp = server.g.position;
    const start = new THREE.Vector3(sp.x + inward * 0.3, 1.15, sp.z);
    // Serve targets the keeper's gloves: midpoint of the two gloves, wherever the dive
    // has carried them, so the ball meets the outstretched hands at full extension.
    const target = new THREE.Vector3();
    {
      k.g.updateMatrixWorld(true);
      const ga = new THREE.Vector3();
      const gb = new THREE.Vector3();
      k.armL.localToWorld(ga.set(0, -0.42, 0.02));
      k.armR.localToWorld(gb.set(0, -0.42, 0.02));
      target.addVectors(ga, gb).multiplyScalar(0.5);
      pitch.worldToLocal(target);
    }
    if (u < 0.26) {
      gr.ball.position.copy(start);
      gr.ball.position.y = 0.95 + 0.4 * smooth((u - 0.05) / 0.15);
    } else if (u < 0.52) {
      const m = (u - 0.26) / 0.26;
      gr.ball.position.lerpVectors(start, target, m);
      gr.ball.position.y += Math.sin(m * Math.PI) * (kind === 0 ? 0.5 : 0.9);
    } else if (u < 0.72) {
      // Caught: the ball stays in the keeper's gloves through the landing and the push-up.
      const m = smooth((u - 0.6) / 0.12);
      const hold = new THREE.Vector3();
      k.g.updateMatrixWorld(true);
      k.upper.localToWorld(hold.set(0, 0.3, 0.28));
      pitch.worldToLocal(hold);
      gr.ball.position.lerpVectors(target, hold, m);
      if (u < 0.6) gr.ball.position.copy(target);
    } else {
      const m = smooth((u - 0.66) / 0.3);
      const from = new THREE.Vector3(gr.slots.keeper[0], BALL_RL + 0.06, gr.slots.keeper[1]);
      const back = new THREE.Vector3(sp.x + inward * 0.4, BALL_RL, sp.z);
      gr.ball.position.lerpVectors(from, back, m);
      gr.ball.position.y = BALL_RL + Math.abs(Math.sin(m * Math.PI * 3)) * 0.13 * (1 - m);
    }
    gr.ball.rotation.x += 0.05;
    void gx;
  };

  const outYaw = out.rotation.y;
  const cYaw = Math.cos(outYaw);
  const sYaw = Math.sin(outYaw);
  const outFrame: OutdoorFrame = {
    origin: { x: mid.right.x, z: mid.right.z },
    yaw: outYaw,
    toWorld: (lx, lz) => ({
      x: mid.right.x + lx * cYaw + lz * sYaw,
      z: mid.right.z - lx * sYaw + lz * cYaw,
    }),
    toLocal: (wx, wz) => {
      const dx = wx - mid.right.x;
      const dz = wz - mid.right.z;
      return { x: dx * cYaw - dz * sYaw, z: dx * sYaw + dz * cYaw };
    },
  };
  let trainingVisible = true;
  const setTrainingVisible = (visible: boolean) => {
    trainingVisible = visible;
    for (const gr of groups) {
      gr.keeper.g.visible = visible;
      gr.waiting.forEach((w) => { w.g.visible = visible; });
      gr.coaches.forEach((c) => { c.g.visible = visible; });
      gr.ball.visible = visible;
    }
    trainingProps.visible = visible;
  };
  return {
    update: (t: number) => {
      if (trainingVisible) {
        for (const gr of groups) animateGroup(gr, t);
      }
      fountainWater.update(t);
    },
    setTrainingVisible,
    outFrame,
  };
}

/** Screen-space bounding box of a framed card, so the card viewer can fly out from it. */
function cardScreenRect(obj: THREE.Object3D, camera: THREE.Camera): DOMRect | null {
  const mesh = obj as THREE.Mesh;
  const geo = mesh.geometry as THREE.BufferGeometry | undefined;
  if (!geo) return null;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return null;
  mesh.updateWorldMatrix(true, false);
  const canvas = document.querySelector<HTMLCanvasElement>("canvas.hall-canvas") ?? document.querySelector("canvas");
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const v = new THREE.Vector3();
  for (const x of [bb.min.x, bb.max.x]) {
    for (const y of [bb.min.y, bb.max.y]) {
      for (const z of [bb.min.z, bb.max.z]) {
        v.set(x, y, z).applyMatrix4(mesh.matrixWorld).project(camera);
        const px = rect.left + ((v.x + 1) / 2) * rect.width;
        const py = rect.top + ((1 - v.y) / 2) * rect.height;
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
    }
  }
  return new DOMRect(minX, minY, maxX - minX, maxY - minY);
}


// ---------------------------------------------------------------------------
// Wave 2 exhibits: Champions spread, moment murals, Today's Stars wall,
// illustrated museum guests, and the B4 illustrated host.
// ---------------------------------------------------------------------------

const ART = import.meta.env.BASE_URL + "art/";

/** A strip that follows a hall wall between two path positions, slightly off the wall. */
function wallRibbon(
  side: 1 | -1,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  off: number,
  mat: THREE.Material,
  trackGeo: TrackGeo,
): { mesh: THREE.Mesh; length: number } {
  const pts: { x: number; z: number }[] = [];
  const N = Math.max(8, Math.ceil((s1 - s0) / 0.2));
  for (let i = 0; i <= N; i++) {
    const f = frameAt(s0 + ((s1 - s0) * i) / N);
    const w = side === 1 ? f.left : f.right;
    // Inward is toward the path centre.
    pts.push({ x: w.x - f.lx * side * off, z: w.z - f.lz * side * off });
  }
  const arcs = [0];
  for (let i = 1; i < pts.length; i++) arcs.push(arcs[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const L = arcs[arcs.length - 1];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    // Texture reads left to right as the visitor faces the wall.
    const u = side === -1 ? 1 - arcs[i] / L : arcs[i] / L;
    pos.push(p.x, y0, p.z, p.x, y1, p.z);
    uv.push(u, 0, u, 1);
    if (i > 0) {
      const n = i * 2;
      idx.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
    }
  });
  const g = trackGeo(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return { mesh: new THREE.Mesh(g, mat), length: L };
}

/** Soft rectangular shadow texture, used behind murals and panels. */
function softShadowTexture(): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.filter = "blur(18px)";
    g.fillStyle = "rgba(60, 40, 20, 0.55)";
    g.fillRect(40, 40, w - 80, h - 80);
  }, 256, 256);
}

const CHAMP_S0 = 27.75;
const CHAMP_HEADS: Record<string, string> = {
  wwc: "WORLD CUP",
  oly: "OLYMPICS",
  euro: "UEFA EURO",
  uwcl: "CHAMPIONS LEAGUE",
  uscl: "WUSA · WPS · NWSL",
  concacaf: "CONCACAF W",
  copa: "COPA AMÉRICA",
  afc: "AFC ASIAN CUP",
  caf: "AFRICA CUP · WAFCON",
  ofc: "OFC NATIONS CUP",
};
/** Small line under each column head (region / era), followed by the year span. */
const CHAMP_SUBS: Record<string, string> = {
  wwc: "Unofficial editions 1970–88",
  oly: "Gold medal match",
  uwcl: "Incl. UEFA Women\u2019s Cup",
  uscl: "Pro league champions",
  euro: "Europe",
  concacaf: "N. & C. America · Caribbean",
  copa: "South America",
  afc: "Asia",
  caf: "Africa",
  ofc: "Oceania",
};
const CHAMP_UNRECORDED = "Unrecorded";
type ChampRow = { year: number; winner: string; goalkeeper: string; finalNote?: string; inHall: boolean; league?: string };
const CHAMP_S1 = 36.85;
const CHAMP_Y0 = 0.4;
const CHAMP_Y1 = 3.42;

/** Rows for one column: entries oldest first, with a sub-heading row whenever the "league" changes. */
function champRows(entries: ChampRow[], includeLeagueHeads = true): (ChampRow | string)[] {
  // Stable sort by year keeps the data file's order for same-year editions (1988 Mundialito before the 1988 FIFA invitational).
  const sorted = entries.map((e, i) => ({ e, i })).sort((a, b) => a.e.year - b.e.year || a.i - b.i).map((x) => x.e);
  const rows: (ChampRow | string)[] = [];
  let last = "";
  for (const e of sorted) {
    if (includeLeagueHeads && e.league && e.league !== last) {
      rows.push(e.league);
      last = e.league;
    }
    rows.push(e);
  }
  return rows;
}

/**
 * Draws the main Champions Wall (World Cups & Olympics only) on a canvas of size w x h.
 * Three monumental, evenly balanced columns: Pre-1991 World Cups, FIFA Women's World Cup,
 * and Olympic Games — each row showing year, champion, and goalkeeper (no final scores).
 */
function drawChampionsBoard(g: CanvasRenderingContext2D, w: number, h: number): void {
  const k = h / 1000;
  const INK = "#2a1e16";
  const FAINT = "#a3948a";
  const RULE = "#d9cbb2";
  const ROW_RULE = "#e6dac4";
  const ORANGE = "#e07a28";
  const BRONZE = "#b08a57";
  g.fillStyle = "#f7f1e6";
  g.fillRect(0, 0, w, h);
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const font = (weight: number, px: number, fam: "Teko" | "Montserrat") => (g.font = weight + " " + Math.round(px) + "px " + fam + ", sans-serif");

  // Monumental espresso title block on the left.
  const tb = Math.round(w * 0.165);
  g.fillStyle = INK;
  g.fillRect(0, 0, tb, h);
  const tx = 44 * k;
  const tw = tb - 2 * tx;
  g.fillStyle = ORANGE;
  g.fillRect(tx, 68 * k, 84 * k, 8 * k);
  g.fillStyle = "#f7f1e6";
  let tsz = 116 * k;
  font(600, tsz, "Teko");
  while (Math.max(g.measureText("CHAMPIONS").width, g.measureText("WORLD &").width) > tw && tsz > 24) font(600, (tsz -= 1), "Teko");
  ["WORLD &", "OLYMPIC", "CHAMPIONS"].forEach((t, i) => g.fillText(t, tx, 174 * k + i * tsz * 0.86));

  const fitLines = (lines: string[], px: number, weight: number, color: string, y: number, lead = 1.48): number => {
    let s = px;
    font(weight, s, "Montserrat");
    while (Math.max(...lines.map((t) => g.measureText(t).width)) > tw && s > 10) font(weight, (s -= 0.5), "Montserrat");
    g.fillStyle = color;
    lines.forEach((t, i) => g.fillText(t, tx, y + i * s * lead));
    return y + lines.length * s * lead;
  };
  fitLines(
    [
      "Every FIFA Women’s World Cup,",
      "pre-1991 unofficial world",
      "championship, and Olympic",
      "gold-medal final — and the",
      "goalkeeper in net for every title.",
    ],
    22 * k,
    500,
    "#e8dcc8",
    174 * k + 3 * tsz * 0.86 + 38 * k,
  );

  // Billy (t1083u–t1085u): the foot legend ("Keeper = started…", "Unrecorded…") and the
  // "Continental champions → on the World Map" pointer were removed from the title block.

  // Build the 3 global columns from verified champions.json entries only.
  const byId = new Map(TOURNAMENTS.map((t) => [t.id, t]));
  const wwcEntries = (byId.get("wwc")?.entries ?? []) as ChampRow[];
  const olyEntries = (byId.get("oly")?.entries ?? []) as ChampRow[];
  const pre91 = wwcEntries.filter((e) => e.year < 1991);
  const fifaWwc = wwcEntries.filter((e) => e.year >= 1991);

  const columns: { head: string; rows: (ChampRow | string)[] }[] = [
    // Billy (t1081u): "Pre-1991 World Cups" renamed. Billy (t1082u): section subtitles removed.
    { head: "EARLY WORLD TOURNAMENTS", rows: champRows(pre91, true) },
    { head: "FIFA WOMEN’S WORLD CUP", rows: champRows(fifaWwc, false) },
    { head: "OLYMPIC GAMES", rows: champRows(olyEntries, false) },
  ];

  const gx0 = tb + 54 * k;
  const gx1 = w - 46 * k;
  const colW = (gx1 - gx0) / columns.length;
  const TOP = 42 * k;
  const TIER_H = 0; // banner removed (t1146u): columns start at TOP, no empty strip
  const HEAD_H = 106 * k; // subtitles removed (t1082u): rows start just below the orange underline
  const BOTTOM = 36 * k;

  // Billy (t1146u): the "THE GLOBAL STAGE · WORLD CUPS & OLYMPIC GOLD" banner and its rule were removed.

  const colTop = TOP + TIER_H;
  const maxRows = Math.max(...columns.map((c) => c.rows.length));
  const availH = h - colTop - HEAD_H - BOTTOM;
  const rh = availH / maxRows;

  // Year → country spacing (Billy t1080u): years are drawn with tabular (fixed-width) digits so every
  // year occupies the same width, and the country column starts a fixed, generous gap after that width.
  // The gap matches the old "1970  Denmark" breathing room measured from the widest year.
  const YEAR_SCALE = 1.32;
  const YEAR_GAP = 0.62; // in units of the row font size fs
  const digitW = (size: number): number => {
    font(600, size * YEAR_SCALE, "Teko");
    return Math.max(..."0123456789".split("").map((d) => g.measureText(d).width));
  };
  const drawTabularYear = (text: string, x: number, y: number): void => {
    const dw = digitW(fs);
    [...text].forEach((ch, i) => {
      const cw = g.measureText(ch).width;
      g.fillText(ch, x + i * dw + (dw - cw) / 2, y);
    });
  };
  const yearColFor = (size: number): number => 4 * digitW(size) + size * YEAR_GAP;

  // Size the row font so all three columns read crisply with generous breathing room.
  let fs = Math.min(30 * k, rh * 0.42);
  const rowFits = (size: number): boolean => {
    for (const col of columns) {
      const plain = col.rows.filter((r): r is ChampRow => typeof r !== "string");
      font(600, size, "Montserrat");
      const team = Math.max(...plain.map((r) => g.measureText(r.winner).width));
      font(500, size, "Montserrat");
      const gk = Math.max(...plain.map((r) => g.measureText(r.goalkeeper).width));
      if (yearColFor(size) + team + size * 1.2 + gk > colW - 56 * k) return false;
    }
    return true;
  };
  while (!rowFits(fs) && fs > 12) fs -= 0.5;
  const yearColW = yearColFor(fs);

  columns.forEach((col, ci) => {
    const x = gx0 + ci * colW;
    const innerW = colW - 44 * k;
    if (ci > 0) {
      g.fillStyle = RULE;
      g.fillRect(x - 24 * k, colTop + 8 * k, 2.5 * k, h - colTop - BOTTOM - 8 * k);
    }
    // Column title
    let hs = 70 * k;
    font(600, hs, "Teko");
    while (g.measureText(col.head).width > innerW && hs > 26) font(600, (hs -= 1), "Teko");
    g.fillStyle = INK;
    g.fillText(col.head, x, colTop + 64 * k);
    g.fillStyle = ORANGE;
    g.fillRect(x, colTop + 82 * k, 64 * k, 6 * k);

    // Compute per-column row pitch so shorter columns (8-9 rows) still breathe nicely without looking sparse.
    const colRh = Math.min(rh * 1.18, availH / col.rows.length);
    const plain = col.rows.filter((r): r is ChampRow => typeof r !== "string");
    const yearW = yearColW;
    font(600, fs, "Montserrat");
    const teamW = Math.max(...plain.map((r) => g.measureText(r.winner).width)) + fs * 1.2;

    col.rows.forEach((row, ri) => {
      const yTop = colTop + HEAD_H + ri * colRh;
      if (typeof row === "string") {
        const ly = yTop + colRh * 0.62;
        font(600, fs * 1.16, "Teko");
        g.fillStyle = BRONZE;
        g.fillText(row, x, ly);
        const ew = g.measureText(row).width;
        g.fillStyle = "#e3d5bd";
        g.fillRect(x + ew + 14 * k, ly - fs * 0.34, Math.max(0, innerW - ew - 14 * k), 2 * k);
        return;
      }
      // Single line per row (scorelines removed): centre it vertically between the row rules.
      const primaryY = yTop + colRh * 0.5 + fs * 0.36;
      font(600, fs * 1.32, "Teko");
      g.fillStyle = INK;
      drawTabularYear(String(row.year), x, primaryY);

      font(600, fs, "Montserrat");
      g.fillStyle = INK;
      g.fillText(row.winner, x + yearW, primaryY);

      const unknown = row.goalkeeper === CHAMP_UNRECORDED;
      font(500, fs, "Montserrat");
      g.fillStyle = unknown ? FAINT : "#4a3a2e";
      g.fillText(row.goalkeeper, x + yearW + teamW, primaryY);

      if (ri < col.rows.length - 1) {
        g.fillStyle = ROW_RULE;
        g.fillRect(x, yTop + colRh - 2 * k, innerW, 1.5 * k);
      }
    });
  });

  g.strokeStyle = INK;
  g.lineWidth = 6 * k;
  g.strokeRect(3 * k, 3 * k, w - 6 * k, h - 6 * k);
}

function placeChampionsSpread(
  scene: THREE.Scene,
  pickables: THREE.Object3D[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  maxTex: number,
): Pt {
  const y0 = CHAMP_Y0;
  const y1 = CHAMP_Y1;
  // Arc length of the board strip (same inset as wallRibbon) so the two halves split it cleanly.
  const arc = (a: number, b: number): number => {
    const n = Math.max(8, Math.ceil((b - a) / 0.05));
    let L = 0;
    let prev: Pt | null = null;
    for (let i = 0; i <= n; i++) {
      const f = frameAt(a + ((b - a) * i) / n);
      const p = { x: f.right.x + f.lx * 0.05, z: f.right.z + f.lz * 0.05 };
      if (prev) L += Math.hypot(p.x - prev.x, p.z - prev.z);
      prev = p;
    }
    return L;
  };
  const L = arc(CHAMP_S0, CHAMP_S1);
  // Split the board right on the divider between Column 1 (Pre-1991 World Cups) and Column 2
  // (FIFA Women's World Cup) so the seam never cuts through text and both textures stay balanced.
  const aspect = (y1 - y0) / L;
  const tbF = 0.165;
  const gx0F = tbF + (54 / 1000) * aspect;
  const gx1F = 1 - (46 / 1000) * aspect;
  const fSplit = gx0F + (gx1F - gx0F) / 3;
  let lo = CHAMP_S0;
  let hi = CHAMP_S1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    // left part of the board (fraction fSplit) lies at the high-s end
    if (arc(mid, CHAMP_S1) < fSplit * L) hi = mid;
    else lo = mid;
  }
  const sSplit = (lo + hi) / 2;
  const total = Math.min(7168, maxTex * 2);
  const TH = Math.min(maxTex, Math.round((total * (y1 - y0)) / L));
  const leftW = Math.round(total * fSplit);
  const rightW = total - leftW;
  // On the right-hand wall the texture reads right-to-left in s: the left part of the board sits at the high-s end.
  const parts: { a: number; b: number; w: number; off: number }[] = [
    { a: sSplit, b: CHAMP_S1, w: leftW, off: 0 },
    { a: CHAMP_S0, b: sSplit, w: rightW, off: leftW },
  ];
  parts.forEach((pt, i) => {
    const tex = canvasTexture((g, w, h) => {
      g.scale(w / pt.w, 1);
      g.translate(-pt.off, 0);
      drawChampionsBoard(g, total, h);
    }, pt.w, TH);
    tex.anisotropy = 8;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    garbage.maps.add(tex);
    const { mesh } = wallRibbon(-1, pt.a, pt.b, y0, y1, 0.05, trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })), trackGeo);
    mesh.name = "championsBoard" + i;
    mesh.userData.exhibit = "champions";
    scene.add(mesh);
    pickables.push(mesh);
  });
  // Soft shadow strip behind, a little larger and lower.
  const shadowTex = softShadowTexture();
  garbage.maps.add(shadowTex);
  const shadow = wallRibbon(-1, CHAMP_S0 - 0.12, CHAMP_S1 + 0.12, y0 - 0.1, y1 + 0.06, 0.03, trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })), trackGeo);
  scene.add(shadow.mesh);
  const f = frameAt((CHAMP_S0 + CHAMP_S1) / 2);
  return { x: f.right.x + f.lx * 0.1, z: f.right.z + f.lz * 0.1 };
}

/** Six iconic save murals on the right wall facing the 2000s portraits (7 = Naeher v England, 2019). Each opens its YouTube clip. */
const MURAL_S0 = 44.75;
const MURAL_IDS = [1, 2, 3, 4, 5, 7]; // Mary Earps 2023 penalty save moved to the sage cove quote wall
const MURAL_COUNT = MURAL_IDS.length;
const MURAL_S1 = 56.4;

function placeMurals(
  scene: THREE.Scene,
  pickables: THREE.Object3D[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  loader: THREE.TextureLoader,
  aniso: number,
): Pt[] {
  const rows = arcTable(80);
  const a0 = arcAtS(rows, MURAL_S0);
  const a1 = arcAtS(rows, MURAL_S1);
  const MW = 1.36;
  const MH = MW * 1.25;
  const cy = 1.78;
  const shadowTex = softShadowTexture();
  garbage.maps.add(shadowTex);
  const shadowMat = trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  const frameMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x2a1e16 }));
  const spots: Pt[] = [];
  for (let i = 0; i < MURAL_COUNT; i++) {
    const id = MURAL_IDS[i];
    const s = sAtArc(rows, a0 + ((a1 - a0) * i) / (MURAL_COUNT - 1));
    const f = frameAt(s);
    const inx = f.lx;
    const inz = f.lz;
    const yaw = Math.atan2(inx, inz);
    const at = (off: number) => ({ x: f.right.x + inx * off, z: f.right.z + inz * off });
    const sh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(MW + 0.5, MH + 0.5)), shadowMat);
    const p0 = at(0.015);
    sh.position.set(p0.x + f.tx * 0.03, cy - 0.06, p0.z + f.tz * 0.03);
    sh.rotation.y = yaw;
    scene.add(sh);
    const fr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(MW + 0.07, MH + 0.07, 0.04)), frameMat);
    const p1 = at(0.04);
    fr.position.set(p1.x, cy, p1.z);
    fr.rotation.y = yaw;
    scene.add(fr);
    const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe9dcc6 }));
    const art = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(MW, MH)), mat);
    const p2 = at(0.062);
    art.position.set(p2.x, cy, p2.z);
    art.rotation.y = yaw;
    art.userData.moment = id;
    scene.add(art);
    pickables.push(art);
    loader.load(ART + "murals/moment-" + id + ".webp", (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = aniso;
      mat.map = tex;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
      garbage.maps.add(tex);
    });
    spots.push({ x: p2.x, z: p2.z });
  }
  return spots;
}

/** Wall point and inward normal on one side wall of the map cove, at a fraction along it. */
function coveWall(rings: Ring[], side: "left" | "right", t: number): { x: number; z: number; nx: number; nz: number; len: number; room: number } {
  const n = rings.length;
  const k = Math.max(2, Math.min(n - 3, Math.round((n - 1) * t)));
  const p = rings[k][side];
  const a = rings[k - 1][side];
  const b = rings[k + 1][side];
  // Inward normal: perpendicular to the local wall line, toward the corridor centre.
  let dx = b.x - a.x;
  let dz = b.z - a.z;
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  let nx = -dz;
  let nz = dx;
  if (nx * (rings[k].x - p.x) + nz * (rings[k].z - p.z) < 0) {
    nx = -nx;
    nz = -nz;
  }
  // Free straight wall either side of the centre, measured to the jamb ring and the end ring.
  const first = rings[1][side];
  const last = rings[n - 1][side];
  const room = Math.min(Math.hypot(first.x - p.x, first.z - p.z), Math.hypot(last.x - p.x, last.z - p.z));
  return { x: p.x, z: p.z, nx, nz, len: Math.hypot(last.x - first.x, last.z - first.z), room };
}

function initials(name: string): string {
  const parts = name.replace(/-/g, " ").split(/\s+/).filter(Boolean);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function placeTodaysStars(
  scene: THREE.Scene,
  rings: Ring[],
  pickables: THREE.Object3D[],
  garbage: { maps: Set<THREE.Texture> },
  trackGeo: TrackGeo,
  trackMat: TrackMat,
): { x: number; z: number; nx: number; nz: number } {
  // Gallery wall: the 12 active keepers as mural-style posters (public/art/stars/<slug>.jpg)
  // in a 5 x 3 grid with three open "Who's next?" frames, composed into one image
  // (public/art/stars/todays-stars-wall.jpg, built by stars-posters/wall.py). Not clickable.
  const w = coveWall(rings, "left", 0.55);
  const ASPECT = 2536 / 2477;
  const PW = Math.min(2.42, (w.room - 0.3) * 2);
  const PH = PW * ASPECT;
  const cy = 1.8;
  const yaw = Math.atan2(w.nx, w.nz);
  const put = (mesh: THREE.Mesh, off: number, y: number) => {
    mesh.position.set(w.x + w.nx * off, y, w.z + w.nz * off);
    mesh.rotation.y = yaw;
    mesh.raycast = () => {};
    scene.add(mesh);
  };
  const shadowTex = softShadowTexture();
  garbage.maps.add(shadowTex);
  const sh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(PW + 0.4, PH + 0.4)), trackMat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })));
  put(sh, 0.015, cy - 0.05);
  const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(PW + 0.06, PH + 0.06, 0.04)), trackMat(new THREE.MeshBasicMaterial({ color: 0x2a1e16 })));
  put(back, 0.035, cy);
  const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf7f1e6 }));
  const panel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(PW, PH)), mat);
  put(panel, 0.058, cy);
  new THREE.TextureLoader().load(ART + "stars/todays-stars-wall.webp", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    mat.map = tex;
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
    garbage.maps.add(tex);
  });
  void pickables;
  return { x: w.x + w.nx * 0.06, z: w.z + w.nz * 0.06, nx: w.nx, nz: w.nz };
}

/** Floor contact shadow texture for the visitors. */
function contactShadowTexture(): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(70, 48, 22, 0.5)");
    grad.addColorStop(0.55, "rgba(70, 48, 22, 0.24)");
    grad.addColorStop(1, "rgba(70, 48, 22, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 128, 128);
}

function placeB4Host(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  loader: THREE.TextureLoader,
  garbage: { maps: Set<THREE.Texture> },
  camera: THREE.Camera,
): Host {
  const f = frameAt(HOST_S);
  const hx = f.x + f.lx * HOST_LAT;
  const hz = f.z + f.lz * HOST_LAT;
  const sp = frameAt(SPAWN_S);
  const yaw = Math.atan2(sp.x - hx, sp.z - hz);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  // Desk: centre 0.78 in front of the host point, 0.66 deep, top at 1.013. The host
  // stands in a small counter enclosure: the front desk, two short side returns and a
  // back cabinet at desk height, with a dark recess filled to just under the rim. The
  // cut row of the art sits below the recess top, so no gap shows from any angle.
  const deskBack = 0.78 - 0.33;
  const SOFF = 0.2;
  const x = hx + fx * SOFF;
  const z = hz + fz * SOFF;
  const DESK_TOP = 1.013;
  const PX_PER_M = 1040;
  const IW = 864 / PX_PER_M;
  const IH = 1152 / PX_PER_M;
  const CUT = 872;
  const cy = DESK_TOP - 0.12 + (CUT - 576) / PX_PER_M;
  {
    const enc = new THREE.Group();
    enc.position.set(x, 0, z);
    enc.rotation.y = yaw;
    scene.add(enc);
    const stone = trackMat(new THREE.MeshBasicMaterial({ color: 0xefe7d8 }));
    const wood = trackMat(new THREE.MeshBasicMaterial({ color: 0xb98a55 }));
    const dark = trackMat(new THREE.MeshBasicMaterial({ color: 0x2c2825 }));
    const recess = trackMat(new THREE.MeshBasicMaterial({ color: 0x4a3d31 }));
    const box = (w: number, h: number, d: number, m: THREE.Material, px: number, py: number, pz: number) => {
      const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), m);
      mesh.position.set(px, py, pz);
      enc.add(mesh);
    };
    const front = deskBack - SOFF; // local +z toward the visitor
    const backZ = -0.27;
    const halfW = 0.62;
    // Back cabinet.
    box(halfW * 2 + 0.1, DESK_TOP - 0.04, 0.38, stone, 0, (DESK_TOP - 0.04) / 2, backZ - 0.19);
    box(halfW * 2 + 0.14, 0.035, 0.42, wood, 0, DESK_TOP - 0.02, backZ - 0.19);
    box(halfW * 2 + 0.02, 0.06, 0.3, dark, 0, 0.03, backZ - 0.19);
    // Side returns.
    for (const sx of [-1, 1]) {
      box(0.09, DESK_TOP - 0.04, front - backZ, stone, sx * halfW, (DESK_TOP - 0.04) / 2, (front + backZ) / 2);
      box(0.12, 0.035, front - backZ + 0.02, wood, sx * halfW, DESK_TOP - 0.02, (front + backZ) / 2);
    }
    // Dark recess filled to 7 cm under the rim.
    box(halfW * 2 - 0.08, DESK_TOP - 0.07, front - backZ, recess, 0, (DESK_TOP - 0.07) / 2, (front + backZ) / 2);
    obstacles.push({ x: hx + fx * 0.36, z: hz + fz * 0.36, hx: 1.05, hz: 0.78, yaw });
  }
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
  scene.add(root);
  const mk = (name: string, order: number) => {
    const m = trackMat(new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.04, opacity: 0, depthWrite: true }));
    loader.load(ART + "host/host-b4-" + name + ".webp", (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      m.map = tex;
      m.needsUpdate = true;
      garbage.maps.add(tex);
    });
    const mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(IW, IH)), m);
    mesh.position.set(0, cy, 0.001 * order);
    mesh.renderOrder = 2 + order;
    root.add(mesh);
    return { mesh, m };
  };
  const wave = mk("wave", 1);
  const papers = mk("papers", 0);
  const hit = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.95, 10)), trackMat(new THREE.MeshBasicMaterial({ visible: false })));
  hit.position.set(hx, 0.97, hz);
  hit.userData.host = true;
  scene.add(hit);
  obstacles.push({ x: hx, z: hz, hx: 0.42, hz: 0.42, yaw: 0 });
  let mix = 1;
  let loaded = false;
  const update = (t: number, near: boolean, dt: number) => {
    if (!loaded && wave.m.map && papers.m.map) loaded = true;
    mix += ((near ? 1 : 0) - mix) * Math.min(1, dt * 5);
    const a = loaded ? mix : 0;
    wave.m.opacity = a;
    papers.m.opacity = loaded ? 1 - mix : 0;
    wave.mesh.visible = a > 0.02;
    papers.mesh.visible = loaded && 1 - mix > 0.02;
    // Gentle breathing.
    const b = Math.sin(t * 1.8) * 0.004;
    // Always turn toward the visitor; the counter hides the cut from every side.
    root.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    wave.mesh.position.y = cy + b;
    papers.mesh.position.y = cy + b;
  };
  return { x: hx, z: hz, hit, update };
}

// ---------------------------------------------------------------- Hall Integration Pass

type Garbage = { geos: Set<THREE.BufferGeometry>; mats: Set<THREE.Material>; maps: Set<THREE.Texture> };

/** Registers a self-contained module's geometries, materials and textures for disposal with the hall. */
function adopt<T extends THREE.Object3D>(obj: T, garbage: Garbage): T {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    garbage.geos.add(mesh.geometry);
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      garbage.mats.add(m);
      const mapped = m as THREE.Material & { map?: THREE.Texture | null };
      if (mapped.map) garbage.maps.add(mapped.map);
    }
  });
  return obj;
}

/** Host standing point and the yaw toward the spawn (desk local +z faces the visitor). */
function hostPlacement(): { hx: number; hz: number; yaw: number } {
  const f = frameAt(HOST_S);
  const hx = f.x + f.lx * HOST_LAT;
  const hz = f.z + f.lz * HOST_LAT;
  // Faces straight out of the built-in wall alcove into the foyer (toward -left).
  return { hx, hz, yaw: Math.atan2(-f.lx, -f.lz) };
}

/** The 3D reception-desk host (./host3d), standing behind placeDesk's counter. */
function placeHost3D(scene: THREE.Scene, obstacles: Obstacle[], camera: THREE.Camera, garbage: Garbage): Host {
  const { hx, hz, yaw } = hostPlacement();
  const h3: Host3D = buildHost3D(new THREE.Vector3(hx, 0, hz), yaw, { anchor: "hostPoint" });
  scene.add(adopt(h3.group, garbage));
  obstacles.push({ x: hx, z: hz, hx: 0.42, hz: 0.42, yaw: 0 });
  return {
    x: h3.position.x,
    z: h3.position.z,
    hit: h3.hitMesh,
    update: (t, _near, dt) => h3.update(dt, camera.position, t),
    thankYou: () => h3.triggerThankYou(),
  };
}

/**
 * Walk-in Museum Shop recessed behind the immediate left lobby wall. The span is
 * aligned to main-ring boundaries (rings every 0.42 m: 1.68 = 4 x 0.42, 5.46 = 13 x 0.42)
 * so the hall wall opening (shopOpen) ends exactly where the storefront begins.
 */
/** Museum Shop shifted 5 ring steps (~2.9 m) back toward the main entrance doors, leaving a short solid pier (s = ENTRANCE_S..SHOP_S0) at the left entrance corner. */
/** Museum Shop moved down so its entrance-end ("back") wall, where the framed jerseys hang, lies on the front entrance-door wall plane (s = ENTRANCE_S). */
const SHOP_SHIFT = ENTRANCE_S;
const SHOP_S0 = ENTRANCE_S; // -5.88
const SHOP_S1 = 5.46 + ENTRANCE_S; // -0.42
/** Recessed reception alcove built into the left foyer wall right beside the Museum Shop doorway. */
const HOST_ALC_S0 = SHOP_S1; // -0.42
const HOST_ALC_S1 = SHOP_S1 + 7 * RING_STEP; // 2.52 (extended toward the wavy Foundations wall, was 1.68)
const HOST_ALC_DEPTH = 1.45;
/** Left lobby wall segments removed for the Museum Shop doorway/storefront. */
function shopOpen(side: 1 | -1, mid: number): boolean {
  return side === 1 && ((mid > SHOP_S0 && mid < SHOP_S1) || (mid > HOST_ALC_S0 && mid < HOST_ALC_S1));
}
/** Walkable floor inside the Museum Shop (set by placeGiftShop). */
let shopWalkable: (x: number, z: number) => boolean = () => false;
let shopBookSpots: { college: { x: number; y: number; z: number }; gkhof: { x: number; y: number; z: number } } | null = null;
let shopFocusSpace: import("./giftShop").ShopFocusSpace | null = null;

/** Freestanding perpendicular Foundations: Dick, Kerr Ladies feature wall behind the host desk. */
/** Dick, Kerr Ladies oval moved 5 ft (~1.52 m) closer to the entrance doors for generous walk-around room. */
/** Drum centre on the blank left foyer wall stretch between the host alcove end (s = 1.68) and where the wall widens (s = 5.46). */
/** Moved back 0.90 m toward Annie Hastie / the Pioneers wall (was 3.55). */
const FOUNDATIONS_WALL_S = 4.7;
function placeFoundationsFeatureWall(scene: THREE.Scene, obstacles: Obstacle[], pickables: THREE.Object3D[], garbage: Garbage): Pt {
  const f = frameAt(FOUNDATIONS_WALL_S);
  const wall = buildFoundationsFeatureWall({
    frame: f,
    frameAt,
    lat: f.hL,
    wallColor: WALL_TONES.lobby,
    applyWallPlaster,
  });
  scene.add(adopt(wall.group, garbage));
  obstacles.push(...wall.obstacles.map((o) => ({ ...o, visitorKeepOut: true })));
  pickables.push(...wall.pickables);
  return wall.spot;
}
function placeGiftShop(scene: THREE.Scene, obstacles: Obstacle[], pickables: THREE.Object3D[], garbage: Garbage): void {
  const fa = frameAt(SHOP_S0);
  const fb = frameAt(SHOP_S1);
  let a: Pt = fa.left;
  let b: Pt = fb.left;
  const ux = b.x - a.x;
  const uz = b.z - a.z;
  const ul = Math.hypot(ux, uz) || 1;
  // Inward normal: perpendicular to the back line, toward the path centre.
  let nx = -uz / ul;
  let nz = ux / ul;
  const mid = frameAt((SHOP_S0 + SHOP_S1) / 2);
  if (nx * (mid.x - a.x) + nz * (mid.z - a.z) < 0) {
    nx = -nx;
    nz = -nz;
  }
  // The hall wall between SHOP_S0 and SHOP_S1 is removed (shopOpen), so the
  // storefront sits on the chord between the two wall ends, a hair proud of it
  // (no face coplanar with the neighbouring wall), and the room is recessed behind.
  const off = 0.015;
  a = { x: a.x + nx * off, z: a.z + nz * off };
  b = { x: b.x + nx * off, z: b.z + nz * off };
  // With the entrance wall set back to ENTRANCE_S, the Museum Shop sits behind the solid left foyer wall (s = ENTRANCE_S..0) and uses its own square end walls.
  const f0 = frameAt(ENTRANCE_S);
  const shop = buildEntranceGiftShop({ a, b, inward: { x: nx, z: nz }, ceiling: CEILING - 0.004, frontWall: { point: fa.left, normal: { x: f0.tx, z: f0.tz } } });
  scene.add(adopt(shop.group, garbage));
  obstacles.push(...shop.obstacles);
  shopWalkable = shop.walkable;
  shopBookSpots = shop.bookSpots;
  pickables.push(shop.hitMesh, ...shop.itemHits);
  shopFocusSpace = shop.focusSpace;
}

/** Guest book on the visitor's left-hand front corner of the reception desk (moved from the right corner, which now opens into the staff exit gap). */
function placeGuestBook(scene: THREE.Scene, pickables: THREE.Object3D[], garbage: Garbage): { x: number; z: number } {
  const { hx, hz, yaw } = hostPlacement();
  const desk = new THREE.Vector3(hx + Math.sin(yaw) * HOST_COUNTER_BACK + Math.cos(yaw) * -0.62, 0, hz + Math.cos(yaw) * HOST_COUNTER_BACK - Math.sin(yaw) * -0.62);
  const gb = buildGuestBookProp(desk, yaw);
  scene.add(adopt(gb.group, garbage));
  pickables.push(gb.hitMesh);
  return { x: desk.x, z: desk.z };
}

/**
 * Women's College Goalkeepers book on its walnut lectern, tucked into the deep
 * right corner of the map cove (where the Women's Int'l Soccer wall meets the map
 * end wall). The lectern stands close to the right wall with its long reading board
 * running along that wall, the reading face turned out toward the cove and angled a
 * little toward visitors arriving from the cove mouth. It sits past the deep end of
 * the wide Int'l Soccer screen and close to the right wall, so it stays clear of
 * both that screen and the World Map on the end wall.
 */
const LECTERN_DIST = 6.1; // metres into the cove from the jamb line (map end wall at ~7.2)
const LECTERN_FROM_RIGHT_WALL = 0.62; // centre distance from the right cove wall
const LECTERN_TURN = THREE.MathUtils.degToRad(10); // turn from facing straight into the cove, toward the mouth

function placeCollegeLectern(scene: THREE.Scene, rings: Ring[], pickables: THREE.Object3D[], obstacles: Obstacle[], garbage: Garbage): Pt {
  let k = 1;
  while (k < rings.length - 2 && rings[k + 1].s < LECTERN_DIST) k++;
  const a = rings[k];
  const b = rings[k + 1];
  const t = Math.min(1, Math.max(0, (LECTERN_DIST - a.s) / (b.s - a.s || 1)));
  const cx = a.x + (b.x - a.x) * t;
  const cz = a.z + (b.z - a.z) * t;
  // Unit vector from the cove centre line toward the right wall, and the wall distance.
  const wa = { x: a.right.x - a.x, z: a.right.z - a.z };
  const wb = { x: b.right.x - b.x, z: b.right.z - b.z };
  let lx = wa.x + (wb.x - wa.x) * t;
  let lz = wa.z + (wb.z - wa.z) * t;
  const half = Math.hypot(lx, lz) || 1;
  lx /= half;
  lz /= half;
  const ped = buildCollegeBookPedestal();
  const off = half - LECTERN_FROM_RIGHT_WALL;
  const x = cx + lx * off;
  const z = cz + lz * off;
  // Reading face looks out from the right wall into the cove, turned slightly toward the mouth.
  let fx = -lx * Math.cos(LECTERN_TURN) - a.tx * Math.sin(LECTERN_TURN);
  let fz = -lz * Math.cos(LECTERN_TURN) - a.tz * Math.sin(LECTERN_TURN);
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl;
  fz /= fl;
  const yaw = Math.atan2(fx, fz);
  ped.group.position.set(x, 0, z);
  ped.group.rotation.y = yaw;
  scene.add(adopt(ped.group, garbage));
  pickables.push(ped.hitMesh);
  obstacles.push({ x, z, hx: ped.footprint.halfWidth + 0.05, hz: ped.footprint.halfDepth + 0.05, yaw });
  return { x, z };
}
