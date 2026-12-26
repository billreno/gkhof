import * as THREE from "three";
import { geoAlbersUsa, geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import usAtlas from "us-atlas/states-10m.json";
import type { ArchiveFrame, ArchiveObstacle } from "./americanArchive";
import {
  ARCHIVE_ROOM2_KEEPERS,
  ARCHIVE_ROOM2_PLACES,
  ROOM2_ATLAS_PANELS,
  ROOM2_BOUNDS,
  ROOM2_EAST_HEADER,
  ROOM2_FLOOR_INLAY,
  ROOM2_INTRO_PLAQUE,
  ROOM2_OCULUS,
  ROOM2_PALETTE,
  ROOM2_PLACE_BY_KEY,
  ROOM2_RESEARCH_PLAQUE,
  ROOM2_STATS,
  type Room2AtlasPanelId,
  type Room2AtlasPanelSpec,
  type Room2Place,
} from "./archiveRoom2Data";

export interface Room2Spot {
  id: string;
  title: string;
  kind: "table" | "atlas" | "plaque";
  panelId?: Room2AtlasPanelId;
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export interface Room2BuildInput {
  group: THREE.Group;
  toWorld: (u: number, v: number) => { x: number; z: number };
  ef: ArchiveFrame;
  groupYaw: number;
  obstacles: ArchiveObstacle[];
  pickables: THREE.Object3D[];
}

const worldTopo = world as unknown as Topology;
const worldCountries = feature(worldTopo, worldTopo.objects.countries as GeometryCollection);
const usTopo = usAtlas as unknown as Topology;
const usStates = feature(usTopo, usTopo.objects.states as GeometryCollection);

const US_EAST_SOUTH_NAMES = new Set([
  "Connecticut", "Maine", "Massachusetts", "New Hampshire", "New Jersey", "New York",
  "Pennsylvania", "Rhode Island", "Vermont",
  "Alabama", "Arkansas", "Delaware", "District of Columbia", "Florida", "Georgia",
  "Kentucky", "Louisiana", "Maryland", "Mississippi", "North Carolina", "Oklahoma",
  "South Carolina", "Tennessee", "Texas", "Virginia", "West Virginia",
]);

const US_MIDWEST_WEST_NAMES = new Set([
  "Illinois", "Indiana", "Iowa", "Kansas", "Michigan", "Minnesota", "Missouri",
  "Nebraska", "North Dakota", "Ohio", "South Dakota", "Wisconsin",
  "Alaska", "Arizona", "California", "Colorado", "Hawaii", "Idaho", "Montana",
  "Nevada", "New Mexico", "Oregon", "Utah", "Washington", "Wyoming",
]);

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  return [c, g];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Precompute keeper counts per geocoded place key. */
function buildPlaceKeeperCounts(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const k of ARCHIVE_ROOM2_KEEPERS) {
    for (const pk of k.placeKeys) {
      counts.set(pk, (counts.get(pk) ?? 0) + 1);
    }
  }
  return counts;
}

/** Subtle pale travertine floor texture for Room 2. */
function drawTravertineFloorTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = ROOM2_PALETTE.paleTravertine;
  g.fillRect(0, 0, 512, 512);
  // Subtle warm stone veining and fine tile grid
  g.strokeStyle = "rgba(155, 140, 118, 0.16)";
  g.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 512);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(512, i);
    g.stroke();
  }
  for (let y = 8; y < 512; y += 18) {
    g.fillStyle = y % 36 === 0 ? "rgba(255, 252, 245, 0.18)" : "rgba(176, 158, 132, 0.08)";
    g.fillRect(0, y, 512, 4);
  }
  const tex = toTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/** Subtle warm sunlit daylight wash for the recessed plaster oculus dome. */
function drawOculusDomeTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 512);
  const grad = g.createRadialGradient(256, 256, 18, 256, 256, 256);
  grad.addColorStop(0, "#fffdf8");
  grad.addColorStop(0.55, "#faf4e8");
  grad.addColorStop(0.85, "#eee6d6");
  grad.addColorStop(1, "#ddd3bf");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  // Faint concentric plaster cove line
  g.strokeStyle = "rgba(179, 154, 98, 0.35)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(256, 256, 232, 0, Math.PI * 2);
  g.stroke();
  return toTexture(c);
}

/** Sage patina header band above the 3 backlit regional atlas panels on the east wall. */
function drawEastHeaderTexture(): THREE.CanvasTexture {
  const W = 1792;
  const H = 128;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 3;
  g.strokeRect(8, 8, W - 16, H - 16);

  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f7f3ea";
  g.font = "700 40px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_EAST_HEADER.title, W / 2, 48);

  g.fillStyle = "#dcd1b8";
  g.font = "600 21px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_EAST_HEADER.subtitle, W / 2, 92);
  return toTexture(c);
}

/** Backlit regional atlas panel texture rendered with real d3-geo outlines + real geocoded city dots. */
function drawAtlasPanelTexture(
  panel: Room2AtlasPanelSpec,
  placeCounts: Map<string, number>,
): THREE.CanvasTexture {
  const W = 768;
  const H = 648;
  const [c, g] = makeCanvas(W, H);

  // Warm backlit vellum background
  const bg = g.createRadialGradient(W / 2, H * 0.48, 30, W / 2, H * 0.48, W * 0.65);
  bg.addColorStop(0, "#fdfbf6");
  bg.addColorStop(0.75, "#f5efe3");
  bg.addColorStop(1, "#eae1d0");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Outer brass rule & sage top bar
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 4;
  g.strokeRect(10, 10, W - 20, H - 20);

  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(12, 12, W - 24, 72);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#f8f4ec";
  g.font = "700 27px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(panel.title, 30, 38);

  g.fillStyle = "#d9cdb5";
  g.font = "500 16px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(panel.subtitle, 30, 66);

  // Right-aligned keeper count badge in header
  g.textAlign = "right";
  g.fillStyle = "#f7e7c0";
  g.font = "700 24px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(`${panel.keeperCount} KEEPERS`, W - 30, 48);

  // Map viewport
  const mapX = 28;
  const mapY = 104;
  const mapW = W - 56;
  const mapH = 420;

  g.fillStyle = "#f2ece0";
  g.fillRect(mapX, mapY, mapW, mapH);
  g.strokeStyle = "rgba(179, 154, 98, 0.45)";
  g.lineWidth = 1.5;
  g.strokeRect(mapX, mapY, mapW, mapH);

  // Subtle lat/long graticule lines
  g.strokeStyle = "rgba(140, 125, 100, 0.16)";
  g.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const gx = mapX + (mapW * i) / 6;
    g.beginPath();
    g.moveTo(gx, mapY);
    g.lineTo(gx, mapY + mapH);
    g.stroke();
  }
  for (let i = 1; i < 4; i++) {
    const gy = mapY + (mapH * i) / 4;
    g.beginPath();
    g.moveTo(mapX, gy);
    g.lineTo(mapX + mapW, gy);
    g.stroke();
  }

  g.save();
  g.beginPath();
  g.rect(mapX, mapY, mapW, mapH);
  g.clip();

  const panelPlaces = ARCHIVE_ROOM2_PLACES.filter(
    (p) => p.atlasPanel === panel.id && p.pinRecommended,
  );

  if (panel.id === "international") {
    const proj = geoNaturalEarth1().fitExtent(
      [
        [mapX + 10, mapY + 12],
        [mapX + mapW - 10, mapY + mapH - 12],
      ],
      worldCountries as unknown as GeoPermissibleObjects,
    );
    const path = geoPath(proj, g);
    for (const feat of worldCountries.features) {
      g.beginPath();
      path(feat as unknown as GeoPermissibleObjects);
      g.fillStyle = "#e3d9c5";
      g.fill();
      g.strokeStyle = "#b5a78f";
      g.lineWidth = 0.8;
      g.stroke();
    }
    for (const p of panelPlaces) {
      const pt = proj([p.lng, p.lat]);
      if (!pt) continue;
      const cnt = placeCounts.get(p.key) ?? 1;
      const r = Math.min(11, 4.2 + Math.sqrt(cnt) * 2.1);
      g.beginPath();
      g.arc(pt[0], pt[1], r + 2.2, 0, Math.PI * 2);
      g.fillStyle = "rgba(179, 154, 98, 0.35)";
      g.fill();
      g.beginPath();
      g.arc(pt[0], pt[1], r, 0, Math.PI * 2);
      g.fillStyle = ROOM2_PALETTE.sagePatina;
      g.fill();
      g.strokeStyle = "#faf6ee";
      g.lineWidth = 1.4;
      g.stroke();
    }
  } else {
    const proj = geoAlbersUsa().fitExtent(
      [
        [mapX + 12, mapY + 12],
        [mapX + mapW - 12, mapY + mapH - 12],
      ],
      usStates as unknown as GeoPermissibleObjects,
    );
    const path = geoPath(proj, g);
    const activeSet = panel.id === "east_south" ? US_EAST_SOUTH_NAMES : US_MIDWEST_WEST_NAMES;
    for (const feat of usStates.features) {
      const name = String((feat.properties as { name?: string } | null)?.name ?? "");
      const active = activeSet.has(name);
      g.beginPath();
      path(feat as unknown as GeoPermissibleObjects);
      g.fillStyle = active ? "#dfd5c0" : "#ece6da";
      g.fill();
      g.strokeStyle = active ? "#8c7f69" : "#ccc3b2";
      g.lineWidth = active ? 1.15 : 0.7;
      g.stroke();
    }
    for (const p of panelPlaces) {
      const pt = proj([p.lng, p.lat]);
      if (!pt) continue;
      const cnt = placeCounts.get(p.key) ?? 1;
      const r = Math.min(13, 4.0 + Math.sqrt(cnt) * 2.2);
      g.beginPath();
      g.arc(pt[0], pt[1], r + 2.4, 0, Math.PI * 2);
      g.fillStyle = "rgba(179, 154, 98, 0.35)";
      g.fill();
      g.beginPath();
      g.arc(pt[0], pt[1], r, 0, Math.PI * 2);
      g.fillStyle = cnt >= 4 ? "#6B4E36" : ROOM2_PALETTE.sagePatina;
      g.fill();
      g.strokeStyle = "#faf6ee";
      g.lineWidth = 1.4;
      g.stroke();
    }
  }
  g.restore();

  // Footer summary strip
  g.fillStyle = "#ebe3d3";
  g.fillRect(28, 540, W - 56, 80);
  g.strokeStyle = "rgba(179, 154, 98, 0.5)";
  g.lineWidth = 1.5;
  g.strokeRect(28, 540, W - 56, 80);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = ROOM2_PALETTE.ink;
  g.font = "700 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(
    `${panel.cityPinCount} Mapped Cities  ·  ${panel.entryCount} Hometown Entries`,
    48,
    568,
  );

  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.font = "600 17px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("Click panel to open interactive atlas filtered to this region  →", 48, 600);

  return toTexture(c);
}

/** Research note plaque mounted below the 3 regional atlas panels. */
function drawResearchPlaqueTexture(): THREE.CanvasTexture {
  const W = 1280;
  const H = 192;
  const [c, g] = makeCanvas(W, H);

  g.fillStyle = "#f9f5ec";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 5;
  g.strokeRect(6, 6, W - 12, H - 12);

  // Left sage accent pill
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(16, 16, 14, H - 32);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.font = "700 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("ARCHIVE RESEARCH COVERAGE NOTE", 52, 46);

  g.fillStyle = ROOM2_PALETTE.ink;
  g.font = "700 32px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_RESEARCH_PLAQUE.headline, 52, 98);

  g.fillStyle = ROOM2_PALETTE.inkMuted;
  g.font = "500 20px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText(ROOM2_RESEARCH_PLAQUE.subline, 52, 148);

  return toTexture(c);
}

/** Intro plaque mounted inside the west doorway pier. */
function drawIntroPlaqueTexture(): THREE.CanvasTexture {
  const W = 640;
  const H = 512;
  const [c, g] = makeCanvas(W, H);

  g.fillStyle = "#f8f4eb";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = ROOM2_PALETTE.brushedBrass;
  g.lineWidth = 5;
  g.strokeRect(8, 8, W - 16, H - 16);

  g.fillStyle = ROOM2_PALETTE.sagePatina;
  g.fillRect(12, 12, W - 24, 90);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#dfd4bc";
  g.font = "700 16px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("ARCHIVE ROOM 2  ·  HOMETOWN ATLAS", 32, 38);

  g.fillStyle = "#faf7f0";
  g.font = "700 30px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("WHERE THEY'RE FROM", 32, 74);

  const lines = [
    "Every goalkeeper in the Everybody Soccer",
    "Encyclopedia has a hometown story — from",
    "St. Louis and Kearny to California and",
    "beyond U.S. borders.",
    "",
    `• ${ROOM2_STATS.mappedKeepers} of ${ROOM2_STATS.totalKeepers} keepers currently mapped`,
    `• ${ROOM2_STATS.cityPlaces} distinct cities (${ROOM2_STATS.cityPinEntries} pin entries)`,
    `• ${ROOM2_STATS.multiHometownKeepers} keepers with multiple hometowns`,
    `• ${ROOM2_STATS.nonPinEntries} region/country-only entries`,
    `• ${ROOM2_STATS.unmappedKeepers} hometowns awaiting research`,
  ];

  g.fillStyle = ROOM2_PALETTE.ink;
  let y = 138;
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln) {
      y += 14;
      continue;
    }
    g.font = i >= 5
      ? "600 20px Montserrat, 'Helvetica Neue', Arial, sans-serif"
      : "500 21px Montserrat, 'Helvetica Neue', Arial, sans-serif";
    g.fillStyle = i >= 5 ? ROOM2_PALETTE.sagePatinaDark : ROOM2_PALETTE.ink;
    g.fillText(ln, 32, y);
    y += 30;
  }

  g.fillStyle = ROOM2_PALETTE.brushedBrass;
  g.fillRect(32, H - 58, W - 64, 2);
  g.fillStyle = ROOM2_PALETTE.walnut;
  g.font = "700 18px Montserrat, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("Click any atlas panel on the east wall to explore", 32, H - 32);

  return toTexture(c);
}

export function buildArchiveRoom2(input: Room2BuildInput): { spots: Room2Spot[] } {
  const { group, toWorld, ef, pickables } = input;
  const B = ROOM2_BOUNDS;
  const spots: Room2Spot[] = [];

  const roomGroup = new THREE.Group();
  roomGroup.name = "archive-room-2";
  group.add(roomGroup);

  const placeCounts = buildPlaceKeeperCounts();

  // Materials matching the approved Room 2 concept palette
  const chalkWallMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.chalkLinen });
  const sageMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.sagePatina });
  const brassMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.brushedBrass });
  const brassBrightMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.brushedBrassLight });
  const walnutMat = new THREE.MeshBasicMaterial({ color: ROOM2_PALETTE.walnut });

  // Helper to convert archive-local (nu, nv) normal to world (nx, nz)
  const normalToWorld = (nu: number, nv: number) => ({
    nx: nu * ef.lx + nv * ef.tx,
    nz: nu * ef.lz + nv * ef.tz,
  });

  // =========================================================================
  // 1. CHALK-LINEN PLASTER WALL LININGS (strictly between baseboard y=0.181 and crown y=4.491)
  // =========================================================================
  {
    const y0 = B.baseboardH + 0.001;
    const y1 = B.crownBotY - 0.001;
    const h = y1 - y0;
    const yc = (y0 + y1) / 2;

    // East wall lining (u = 58.497, faces -u / +X)
    const eastW = B.vMax - B.vMin - 0.006;
    const eastM = new THREE.Mesh(new THREE.PlaneGeometry(eastW, h), chalkWallMat);
    eastM.rotation.y = Math.PI / 2;
    eastM.position.set(-B.eastFaceU, yc, (B.vMin + B.vMax) / 2);
    eastM.name = "r2-wall-east";
    roomGroup.add(eastM);

    // North wall lining (v = -12.683, faces -v / -Z)
    const nsW = B.eastFaceU - B.westFaceU;
    const northM = new THREE.Mesh(new THREE.PlaneGeometry(nsW, h), chalkWallMat);
    northM.rotation.y = Math.PI;
    northM.position.set(-(B.eastFaceU + B.westFaceU) / 2, yc, B.northFaceV);
    northM.name = "r2-wall-north";
    roomGroup.add(northM);

    // South wall lining (v = -22.887, faces +v / +Z)
    const southM = new THREE.Mesh(new THREE.PlaneGeometry(nsW, h), chalkWallMat);
    southM.rotation.y = 0;
    southM.position.set(-(B.eastFaceU + B.westFaceU) / 2, yc, B.southFaceV);
    southM.name = "r2-wall-south";
    roomGroup.add(southM);

    // West wall lining (u = 43.873, faces +u / -X), split cleanly around the 2.60 m doorway
    const westNorthW = B.vMax - 0.003 - B.doorV1;
    const westNorthM = new THREE.Mesh(new THREE.PlaneGeometry(westNorthW, h), chalkWallMat);
    westNorthM.rotation.y = -Math.PI / 2;
    westNorthM.position.set(-B.westFaceU, yc, (B.doorV1 + B.vMax - 0.003) / 2);
    westNorthM.name = "r2-wall-west-north";
    roomGroup.add(westNorthM);

    const westSouthW = B.doorV0 - (B.vMin + 0.003);
    const westSouthM = new THREE.Mesh(new THREE.PlaneGeometry(westSouthW, h), chalkWallMat);
    westSouthM.rotation.y = -Math.PI / 2;
    westSouthM.position.set(-B.westFaceU, yc, (B.vMin + 0.003 + B.doorV0) / 2);
    westSouthM.name = "r2-wall-west-south";
    roomGroup.add(westSouthM);
  }

  // =========================================================================
  // 2. PALE TRAVERTINE FLOOR + RADIATING LAT/LONG BRASS FLOOR INLAYS
  // =========================================================================
  {
    const F = ROOM2_FLOOR_INLAY;
    const floorTex = drawTravertineFloorTexture();
    const floorMat = new THREE.MeshBasicMaterial({ map: floorTex });

    const mainFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(F.u1 - F.u0, F.v1 - F.v0),
      floorMat,
    );
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(-(F.u0 + F.u1) / 2, F.y, (F.v0 + F.v1) / 2);
    mainFloor.name = "r2-floor-travertine";
    roomGroup.add(mainFloor);

    // Doorway threshold fill (strictly inside Room 2, u >= 43.872, zero corridor bleed)
    const threshFill = new THREE.Mesh(
      new THREE.PlaneGeometry(F.threshU1 - F.threshU0, F.threshV1 - F.threshV0),
      floorMat,
    );
    threshFill.rotation.x = -Math.PI / 2;
    threshFill.position.set(-(F.threshU0 + F.threshU1) / 2, F.y, (F.threshV0 + F.threshV1) / 2);
    threshFill.name = "r2-floor-threshold";
    roomGroup.add(threshFill);

    // Slim brushed-brass threshold transition bar right inside the doorway line
    const threshBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.026, F.threshV1 - F.threshV0),
      brassMat,
    );
    threshBar.rotation.x = -Math.PI / 2;
    threshBar.position.set(-(F.threshU0 + 0.013), F.inlayY, (F.threshV0 + F.threshV1) / 2);
    threshBar.name = "r2-floor-threshold-brass";
    roomGroup.add(threshBar);

    // Concentric brass latitude rings
    for (let i = 0; i < F.ringRadii.length; i++) {
      const r = F.ringRadii[i];
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - F.ringWidth / 2, r + F.ringWidth / 2, 72),
        brassMat,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(-B.centerU, F.inlayY, B.centerV);
      ring.name = `r2-floor-ring-${i}`;
      roomGroup.add(ring);
    }

    // 8 radiating brass longitude lines
    const radLen = F.radialOuterR - F.radialInnerR;
    const radMid = (F.radialOuterR + F.radialInnerR) / 2;
    for (let i = 0; i < F.radialCount; i++) {
      const ang = (i * Math.PI * 2) / F.radialCount;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(radLen, F.radialWidth), brassMat);
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = -ang;
      line.position.set(
        -(B.centerU + Math.cos(ang) * radMid),
        F.inlayY,
        B.centerV + Math.sin(ang) * radMid,
      );
      line.name = `r2-floor-radial-${i}`;
      roomGroup.add(line);
    }
  }

  // =========================================================================
  // 3. RECESSED PLASTER OCULUS + WARM BRASS HALO PENDANT OVERHEAD
  // =========================================================================
  {
    const O = ROOM2_OCULUS;
    const oculusGroup = new THREE.Group();
    oculusGroup.name = "r2-oculus";
    oculusGroup.position.set(-O.centerU, 0, O.centerV);
    roomGroup.add(oculusGroup);

    // Bright recessed plaster dome disc just beneath ceiling y=4.64
    const dome = new THREE.Mesh(
      new THREE.CircleGeometry(O.innerRadius, 64),
      new THREE.MeshBasicMaterial({ map: drawOculusDomeTexture() }),
    );
    dome.rotation.x = Math.PI / 2;
    dome.position.y = O.domeY;
    oculusGroup.add(dome);

    // Stepped chalk-linen plaster molding ring framing the oculus
    const moldingH = B.ceilingH - O.moldingBotY;
    const moldingOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(O.outerRadius, O.outerRadius, moldingH, 64, 1, true),
      chalkWallMat,
    );
    moldingOuter.position.y = O.moldingBotY + moldingH / 2;
    oculusGroup.add(moldingOuter);

    const moldingSoffit = new THREE.Mesh(
      new THREE.RingGeometry(O.innerRadius, O.outerRadius, 64),
      chalkWallMat,
    );
    moldingSoffit.rotation.x = Math.PI / 2;
    moldingSoffit.position.y = O.moldingBotY;
    oculusGroup.add(moldingSoffit);

    const moldingInner = new THREE.Mesh(
      new THREE.CylinderGeometry(O.innerRadius, O.innerRadius, moldingH, 64, 1, true),
      new THREE.MeshBasicMaterial({ color: "#e4dbc9", side: THREE.BackSide }),
    );
    moldingInner.position.y = O.moldingBotY + moldingH / 2;
    oculusGroup.add(moldingInner);

    // Thin brass cove accent ring around the oculus rim
    const coveBrass = new THREE.Mesh(
      new THREE.TorusGeometry(O.innerRadius, 0.014, 10, 64),
      brassMat,
    );
    coveBrass.rotation.x = Math.PI / 2;
    coveBrass.position.y = O.moldingBotY + 0.008;
    oculusGroup.add(coveBrass);

    // Suspended warm brushed-brass halo pendant
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(O.haloRadius, O.haloTubeR, 14, 72),
      brassBrightMat,
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = O.haloY;
    halo.name = "r2-brass-halo";
    oculusGroup.add(halo);

    // Soft warm glow diffuser ring tucked under the brass halo
    const haloGlow = new THREE.Mesh(
      new THREE.RingGeometry(O.haloRadius - 0.032, O.haloRadius - 0.012, 64),
      new THREE.MeshBasicMaterial({ color: "#fff7e2", side: THREE.DoubleSide }),
    );
    haloGlow.rotation.x = Math.PI / 2;
    haloGlow.position.y = O.haloY - 0.012;
    oculusGroup.add(haloGlow);

    // 4 slender vertical brass suspension rods from halo up to the oculus dome
    const rodH = O.domeY - O.haloY;
    for (let i = 0; i < O.rodCount; i++) {
      const ang = (i * Math.PI * 2) / O.rodCount + Math.PI / 4;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, rodH, 8), brassMat);
      rod.position.set(Math.cos(ang) * O.haloRadius, O.haloY + rodH / 2, Math.sin(ang) * O.haloRadius);
      oculusGroup.add(rod);
    }
  }

  // =========================================================================
  // 5. BACK (EAST) WALL: SAGE HEADER + 3 BACKLIT REGIONAL ATLAS PANELS + RESEARCH PLAQUE
  //    All mounted 0.000 m flush to Room 2 east wall face (u = 58.497)
  // =========================================================================
  {
    const H = ROOM2_EAST_HEADER;
    const headerBox = new THREE.Mesh(
      new THREE.BoxGeometry(H.depth, H.height, H.width),
      sageMat,
    );
    headerBox.position.set(-(B.eastFaceU - H.depth / 2), H.yBot + H.height / 2, H.vCenter);
    headerBox.name = "r2-east-header";
    roomGroup.add(headerBox);

    const headerFace = new THREE.Mesh(
      new THREE.PlaneGeometry(H.width - 0.02, H.height - 0.02),
      new THREE.MeshBasicMaterial({ map: drawEastHeaderTexture() }),
    );
    headerFace.rotation.y = Math.PI / 2;
    headerFace.position.set(-(B.eastFaceU - H.depth) + 0.001, H.yBot + H.height / 2, H.vCenter);
    roomGroup.add(headerFace);

    // 3 backlit regional atlas panels
    for (const panel of ROOM2_ATLAS_PANELS) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(panel.depth, panel.height, panel.width),
        walnutMat,
      );
      frame.position.set(
        -(B.eastFaceU - panel.depth / 2),
        panel.yBot + panel.height / 2,
        panel.vCenter,
      );
      frame.name = `r2-atlas-frame-${panel.id}`;
      roomGroup.add(frame);

      // Slim brass outer trim lip
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, panel.height + 0.024, panel.width + 0.024),
        brassMat,
      );
      trim.position.set(
        -(B.eastFaceU - 0.006),
        panel.yBot + panel.height / 2,
        panel.vCenter,
      );
      roomGroup.add(trim);

      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(panel.width - 0.04, panel.height - 0.04),
        new THREE.MeshBasicMaterial({ map: drawAtlasPanelTexture(panel, placeCounts) }),
      );
      face.rotation.y = Math.PI / 2;
      face.position.set(
        -(B.eastFaceU - panel.depth) + 0.001,
        panel.yBot + panel.height / 2,
        panel.vCenter,
      );
      face.name = `r2-atlas-panel-${panel.id}`;
      face.userData = { exhibit: "archiveRoom2Atlas", panelId: panel.id };
      roomGroup.add(face);
      pickables.push(face);

      const pw = toWorld(B.eastFaceU - panel.depth, panel.vCenter);
      const pn = normalToWorld(-1, 0);
      spots.push({
        id: `r2-atlas-${panel.id}`,
        title: `${panel.title} Atlas (${panel.keeperCount} Keepers)`,
        kind: "atlas",
        panelId: panel.id,
        x: pw.x,
        z: pw.z,
        nx: pn.nx,
        nz: pn.nz,
      });
    }

    // Research coverage note plaque (flush to east wall, centered beneath the 3 panels)
    const R = ROOM2_RESEARCH_PLAQUE;
    const rBack = new THREE.Mesh(
      new THREE.BoxGeometry(R.depth, R.height, R.width),
      brassMat,
    );
    rBack.position.set(-(B.eastFaceU - R.depth / 2), R.yBot + R.height / 2, R.vCenter);
    rBack.name = "r2-research-plaque-frame";
    roomGroup.add(rBack);

    const rFace = new THREE.Mesh(
      new THREE.PlaneGeometry(R.width - 0.024, R.height - 0.024),
      new THREE.MeshBasicMaterial({ map: drawResearchPlaqueTexture() }),
    );
    rFace.rotation.y = Math.PI / 2;
    rFace.position.set(-(B.eastFaceU - R.depth) + 0.001, R.yBot + R.height / 2, R.vCenter);
    rFace.name = "r2-research-plaque";
    rFace.userData = { exhibit: "archiveRoom2Map", region: "all" };
    roomGroup.add(rFace);
    pickables.push(rFace);
  }

  // =========================================================================
  // 6. WEST ENTRY DOORWAY INTRO PLAQUE (flush to u = 43.873 on interior north pier)
  // =========================================================================
  {
    const I = ROOM2_INTRO_PLAQUE;
    const iBack = new THREE.Mesh(
      new THREE.BoxGeometry(I.depth, I.height, I.width),
      walnutMat,
    );
    iBack.position.set(-(B.westFaceU + I.depth / 2), I.yBot + I.height / 2, I.vCenter);
    iBack.name = "r2-intro-plaque-frame";
    roomGroup.add(iBack);

    const iFace = new THREE.Mesh(
      new THREE.PlaneGeometry(I.width - 0.03, I.height - 0.03),
      new THREE.MeshBasicMaterial({ map: drawIntroPlaqueTexture() }),
    );
    iFace.rotation.y = -Math.PI / 2;
    iFace.position.set(-(B.westFaceU + I.depth) - 0.001, I.yBot + I.height / 2, I.vCenter);
    iFace.name = "r2-intro-plaque";
    iFace.userData = { exhibit: "archiveRoom2Map", region: "all" };
    roomGroup.add(iFace);
    pickables.push(iFace);

    const iw = toWorld(B.westFaceU + I.depth, I.vCenter);
    const inorm = normalToWorld(1, 0);
    spots.push({
      id: "r2-intro-plaque",
      title: "Where They're From — Hometown Atlas",
      kind: "plaque",
      x: iw.x,
      z: iw.z,
      nx: inorm.nx,
      nz: inorm.nz,
    });
  }

  return { spots };
}
