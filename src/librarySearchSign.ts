// Research Library hanging search sign: "Can't find what you're looking for?"
// A cursive walnut-framed parchment board hung by two thin brass rods from the underside of the
// shelf directly above the open College Yearbook in the centre showcase niche. Clicking it opens
// ONLY the Hall of Fame search panel (librarySearch.ts).
import * as THREE from "three";

type Garbage = { maps: Set<THREE.Texture>; };

export const SEARCH_SIGN_TEXT: [string, string] = ["Can't find", "what you're looking for?"];
const SCRIPT_FAMILY = "GKHOF Dancing Script";
const SCRIPT_STACK = `"${SCRIPT_FAMILY}", "Dancing Script", "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive`;

/** Loads the bundled Dancing Script (public/fonts) so the canvas never falls back to a plain face. */
let scriptFontPromise: Promise<boolean> | null = null;
export function loadScriptFont(): Promise<boolean> {
  if (scriptFontPromise) return scriptFontPromise;
  scriptFontPromise = (async () => {
    if (typeof document === "undefined" || !document.fonts) return false;
    try {
      if (!document.fonts.check(`700 64px "${SCRIPT_FAMILY}"`)) {
        const url = (import.meta.env.BASE_URL || "./") + "fonts/DancingScript-Bold.ttf";
        const face = new FontFace(SCRIPT_FAMILY, `url("${url}")`, { weight: "700" });
        await face.load();
        document.fonts.add(face);
      }
      await document.fonts.load(`700 64px "${SCRIPT_FAMILY}"`);
      return document.fonts.check(`700 64px "${SCRIPT_FAMILY}"`);
    } catch {
      return false;
    }
  })();
  return scriptFontPromise;
}

function drawSign(g: CanvasRenderingContext2D, w: number, h: number): void {
  // Warm parchment board
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#f6eedd");
  bg.addColorStop(1, "#ebdfc7");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // Fine brass inner rule
  g.strokeStyle = "#b89254";
  g.lineWidth = 5;
  g.strokeRect(22, 22, w - 44, h - 44);
  g.strokeStyle = "rgba(139, 100, 46, 0.55)";
  g.lineWidth = 2;
  g.strokeRect(32, 32, w - 64, h - 64);

  const [l1, l2] = SEARCH_SIGN_TEXT;
  const maxW = w - 120;
  let size = 150;
  const fit = () => {
    g.font = `700 ${size}px ${SCRIPT_STACK}`;
    return Math.max(g.measureText(l1).width, g.measureText(l2).width);
  };
  while (fit() > maxW && size > 40) size -= 3;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#3a2415"; // deep walnut ink
  // Script faces sit a little low; nudge up slightly for optical centring
  g.fillText(l1, w / 2, h * 0.315 - 4);
  g.fillText(l2, w / 2, h * 0.705 - 4);
  // Small brass flourish between the lines
  g.fillStyle = "#a8803f";
  g.beginPath();
  g.ellipse(w / 2, h * 0.505, 5, 5, 0, 0, Math.PI * 2);
  g.fill();
}

export interface SearchSignDims {
  /** Bookcase shelf boards (centre y) and thickness, from researchLibrary. */
  shelfYs: number[];
  shelfThickness: number;
  brassMat: THREE.Material;
  walnutMat: THREE.Material;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  garbage: Garbage;
}

export interface SearchSignBuild {
  group: THREE.Group;
  hit: THREE.Mesh;
}

/**
 * Builds the sign in bookcase-local coordinates (x across the shelves, +z toward the room).
 * The open book sits on shelf row 3 (moved up one row, Billy t687u); the shelf above it is row 4.
 */
export function buildLibrarySearchSign(d: SearchSignDims): SearchSignBuild {
  const { shelfYs, shelfThickness: T, brassMat, walnutMat, trackGeo, trackMat, garbage } = d;
  // Billy (t687u): the open book moved up one row to row 3, so the sign hangs from the shelf above it (row 4).
  // That compartment is 4 cm shorter (0.42 m vs 0.46 m), so the rods are shortened from 0.048 m to 0.010 m to
  // keep the sign's board and click hitbox clear above the open book's raised back edge.
  const underside = shelfYs[4] - T / 2; // underside of the shelf directly above the open book
  const group = new THREE.Group();
  group.name = "library-search-sign";

  const SIGN_W = 0.7;
  const SIGN_H = 0.16;
  const BOARD_T = 0.012;
  const FRAME = 0.014; // walnut frame border around the parchment
  const Z = 0.1; // sign plane depth inside the niche, in front of the open book's raised back edge
  const drop = 0.010; // rod length from shelf underside to the top of the sign frame
  const frameTop = underside - drop;
  const frameH = SIGN_H + FRAME * 2;
  const frameW = SIGN_W + FRAME * 2;
  const cy = frameTop - frameH / 2;

  // Walnut frame + parchment face (front and back, so it reads from either side)
  const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frameW, frameH, BOARD_T + 0.006)), walnutMat);
  frame.position.set(0, cy, Z);
  group.add(frame);

  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;
  drawSign(ctx, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);
  const faceMat = trackMat(new THREE.MeshBasicMaterial({ map: tex }));
  for (const s of [1, -1]) {
    const face = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(SIGN_W, SIGN_H)), faceMat);
    face.position.set(0, cy, Z + s * (BOARD_T / 2 + 0.0035));
    if (s < 0) face.rotation.y = Math.PI;
    group.add(face);
  }
  // Redraw once the cursive font is ready (and again on fonts.ready) so the lettering is never a fallback face.
  const repaint = () => {
    drawSign(ctx, canvas.width, canvas.height);
    tex.needsUpdate = true;
  };
  void loadScriptFont().then(repaint);
  if (typeof document !== "undefined" && document.fonts) void document.fonts.ready.then(repaint);

  // Two thin brass suspension rods with small brass anchors at the shelf underside and eyes on the frame top
  const rodX = SIGN_W / 2 - 0.07;
  for (const sx of [-1, 1]) {
    const x = sx * rodX;
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0035, 0.0035, drop + 0.008, 10)), brassMat);
    rod.position.set(x, underside - (drop + 0.008) / 2, Z);
    group.add(rod);
    const anchor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 14)), brassMat);
    anchor.position.set(x, underside - 0.003, Z);
    group.add(anchor);
    const eye = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.009, 0.0028, 8, 18)), brassMat);
    eye.position.set(x, frameTop + 0.004, Z);
    group.add(eye);
  }

  const hit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(frameW + 0.04, frameH + drop + 0.02, 0.07)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hit.position.set(0, (underside + frameTop - frameH) / 2, Z);
  hit.userData.exhibit = "librarySearch";
  group.add(hit);
  return { group, hit };
}
