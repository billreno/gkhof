import * as THREE from "three";

/**
 * Official FIFA Women's World Cup match balls, 1991-2023 (one per tournament),
 * referenced from https://football-balls.com/balls/womens-world-cup.
 * Textures are high-res equirectangular maps in public/art/wwc-balls/.
 */
export interface WwcBallDef {
  year: number;
  name: string;
  host: string;
  roughness: number;
  bump: number;
  /** Yaw (radians) that turns the ball's signature face toward the shop (-x). */
  face: number;
}

export const WWC_BALLS: WwcBallDef[] = [
  { year: 1991, name: "Etrusco Unico", host: "China", roughness: 0.55, bump: 0.012, face: 0 },
  { year: 1995, name: "Questra", host: "Sweden", roughness: 0.55, bump: 0.012, face: 0 },
  { year: 1999, name: "Icon", host: "USA", roughness: 0.5, bump: 0.01, face: 0 },
  { year: 2003, name: "Fevernova", host: "USA", roughness: 0.45, bump: 0.008, face: 0 },
  { year: 2007, name: "Teamgeist", host: "China", roughness: 0.38, bump: 0.008, face: 0 },
  { year: 2011, name: "Speedcell", host: "Germany", roughness: 0.4, bump: 0.006, face: 0 },
  { year: 2015, name: "Conext 15 Final Vancouver", host: "Canada", roughness: 0.42, bump: 0.005, face: 0 },
  { year: 2019, name: "Tricolore 19", host: "France", roughness: 0.42, bump: 0.004, face: 0 },
  { year: 2023, name: "Final Oceaunz", host: "Australia & New Zealand", roughness: 0.42, bump: 0.005, face: 0 },
];

const loader = new THREE.TextureLoader();
const base = (import.meta.env.BASE_URL || "./") + "art/wwc-balls/";

function load(url: string, srgb: boolean, anisotropy: number): THREE.Texture {
  const t = loader.load(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function wwcBallMaterial(def: WwcBallDef, anisotropy = 8): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: load(base + "wwc-" + def.year + ".webp", true, anisotropy),
    bumpMap: load(base + "wwc-" + def.year + "-bump.jpg", false, anisotropy),
    bumpScale: def.bump,
    roughness: def.roughness,
    metalness: 0.0,
  });
}

/** Small cream shelf card: year on top, ball name below. */
export function wwcBallLabelTexture(def: WwcBallDef): THREE.CanvasTexture {
  const W = 512;
  const H = 192;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4ecd9";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b8914a";
  g.lineWidth = 8;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.textAlign = "center";
  g.fillStyle = "#7a5a32";
  g.font = "700 52px Georgia, 'Times New Roman', serif";
  g.fillText(String(def.year), W / 2, 74);
  g.fillStyle = "#1e1a17";
  let size = 50;
  do {
    g.font = "700 " + size + "px 'Helvetica Neue', Arial, sans-serif";
    size -= 2;
  } while (g.measureText(def.name).width > W - 48 && size > 20);
  g.fillText(def.name, W / 2, 142);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
