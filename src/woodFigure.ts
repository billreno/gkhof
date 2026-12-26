// Shared medium-walnut wooden finish for every person in the Hall of Fame and
// Goalkeeper Wars: hairless, smooth, turned-wood heads, necks and exposed limbs.
// The tone is the average of pale maple (#d7b98e) and deep dark walnut (#6b4428).
import * as THREE from "three";

export const MAPLE_HEX = 0xd7b98e;
export const DARK_WALNUT_HEX = 0x6b4428;

/** Average (per sRGB channel) of maple and dark walnut -> medium honey walnut (#a17f5b). */
export const MEDIUM_WALNUT_HEX = (() => {
  const ch = (sh: number) =>
    Math.round((((MAPLE_HEX >> sh) & 255) + ((DARK_WALNUT_HEX >> sh) & 255)) / 2);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
})();

/** Shared figure wood tone: #997956 darkened 10% in sRGB. */
export const FIGURE_WALNUT_HEX = 0x8a6d4d;

let grainTex: THREE.CanvasTexture | null = null;

let gkWarsWood: THREE.MeshLambertMaterial | null = null;

/**
 * Goalkeeper Wars player wood tone: the shared medium-walnut finish darkened by 10%
 * (Billy: GK Wars players should have ~10% darker tones so they look richer and less
 * washed out under the outdoor sun). Used by the match keepers, substitutes, the
 * side-volley keepers and the pitch-side training keepers / coaches.
 */
export function gkWarsWoodMaterial(): THREE.MeshLambertMaterial {
  if (!gkWarsWood) {
    gkWarsWood = walnutMaterial().clone();
    gkWarsWood.color.multiplyScalar(0.9);
    // Billy (t1070u): players and visitors 10% darker again -> rich medium-dark walnut (#8a6d4d),
    // darkened in sRGB so the change reads as a full 10% (a linear multiply would barely show).
    gkWarsWood.color.setHex(FIGURE_WALNUT_HEX);
  }
  return gkWarsWood;
}

/** Subtle procedural vertical wood grain, used as a light multiplier (near white). */
export function woodGrainTexture(): THREE.CanvasTexture {
  if (grainTex) return grainTex;
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 128, 256);
  let seed = 9173;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 46; i++) {
    const x0 = rnd() * 128;
    const dark = rnd() < 0.7;
    const a = 0.05 + rnd() * 0.1;
    g.strokeStyle = dark
      ? "rgba(70,40,18," + a.toFixed(3) + ")"
      : "rgba(255,236,200," + (a * 0.8).toFixed(3) + ")";
    g.lineWidth = 0.6 + rnd() * 1.6;
    g.beginPath();
    const wobble = 1.5 + rnd() * 3;
    const ph = rnd() * Math.PI * 2;
    for (let y = 0; y <= 256; y += 8) {
      const x = x0 + Math.sin(y * 0.025 + ph) * wobble;
      if (y === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const cx = rnd() * 128;
    const cy = rnd() * 256;
    for (let r = 7; r > 1; r -= 1.6) {
      g.strokeStyle = "rgba(70,40,18,0.07)";
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(cx, cy, r * 0.6, r, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  grainTex = tex;
  return tex;
}

let sharedWood: THREE.MeshLambertMaterial | null = null;

/**
 * Warm, lit medium-walnut wood material. Lambert so every figure catches real
 * light (the hall already carries soft hemisphere + key fill lights for its
 * Lambert figures; the GK Wars outdoor group adds its own).
 */
export function walnutMaterial(): THREE.MeshLambertMaterial {
  if (!sharedWood) {
    sharedWood = new THREE.MeshLambertMaterial({ color: MEDIUM_WALNUT_HEX, map: woodGrainTexture() });
  }
  return sharedWood;
}
