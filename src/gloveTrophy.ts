import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/**
 * Golden Glove trophy pair: two upright, mirror-image metallic gold goalkeeper
 * gloves (left + right, thumbs inward, no ball), modelled after the FIFA World
 * Cup Golden Glove award. The sculpted right glove lives in
 * public/art/golden-glove.glb (SDF + marching cubes, ~24k triangles); the left
 * glove is the same mesh mirrored on X (three.js flips the winding for negative
 * scale, so normals and culling stay correct).
 *
 * The returned group's origin is the centre of the plinth top surface (y = 0 is
 * the top of the plinth); +Z is the viewing front, so the backhands face +Z.
 */
export interface GoldenGlovePairOptions {
  /** When given, a high-contrast studio environment map is generated for the gold only. */
  renderer?: THREE.WebGLRenderer;
  /** Height of each glove in metres (excluding its riser). Default 0.62. */
  gloveHeight?: number;
  /** Centre-to-centre distance between the two gloves. Default 0.62. */
  spacing?: number;
  /** Inward turn of each glove, radians. Default 0.19 (about 11 degrees). */
  toeIn?: number;
  /** Small stepped espresso + cream riser under each glove. Default true. */
  risers?: boolean;
  /** GLB url. Default BASE_URL + "art/golden-glove.glb". */
  url?: string;
  /**
   * Horizontal (palm / finger width) scale relative to the sculpt. Default 0.78:
   * the raw sculpt read too wide and chunky, so the gloves are about 22% slimmer
   * side to side while keeping their full height and depth.
   */
  widthScale?: number;
}

export interface GoldenGlovePair {
  group: THREE.Group;
  /** Resolves once the glove mesh is loaded and placed. */
  ready: Promise<void>;
  /** Overall footprint on the plinth (metres), for sizing the plinth / collision. */
  footprint: { width: number; depth: number; height: number };
  dispose(): void;
}

const RISER_H = 0.085;

function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  // Dark studio with a few bright softboxes: gives gold its deep-to-bright reflections.
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(10, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x3a3029, side: THREE.BackSide }),
  );
  s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: 0x1a1410 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.5;
  s.add(floor);
  const box = (w: number, h: number, x: number, y: number, z: number, c: number, i: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(3.2, 1.6, 0, 4.4, 1.5, 0xfff4e0, 6); // key overhead
  box(1.2, 3.4, -4.6, 0.6, 2.2, 0xfff0d8, 4.5); // left strip
  box(1.2, 3.4, 4.6, 0.4, -1.4, 0xffe8c8, 3.5); // right strip
  box(4.0, 0.6, 0, 1.2, 4.8, 0xffffff, 2.2); // front fill bar
  box(4.2, 2.2, 0.8, 1.6, -4.7, 0xffe2b8, 4.5); // warm back light
  box(2.0, 1.0, -2.5, -0.6, -4.2, 0xfff4e0, 2.5); // low back fill
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return tex;
}

export function createGoldenGlovePair(opts: GoldenGlovePairOptions = {}): GoldenGlovePair {
  const gloveHeight = opts.gloveHeight ?? 0.62;
  // Brought closer together (was 0.62) so the two trophies read as a tight pair.
  const spacing = opts.spacing ?? 0.36;
  const toeIn = opts.toeIn ?? 0.19;
  const risers = opts.risers ?? true;
  const widthScale = opts.widthScale ?? 0.78;
  const url = opts.url ?? import.meta.env.BASE_URL + "art/golden-glove.glb";

  const group = new THREE.Group();
  group.name = "GoldenGlovePair";
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const env = opts.renderer ? studioEnvironment(opts.renderer) : null;
  if (env) texs.push(env);

  const gold = new THREE.MeshStandardMaterial({
    color: 0xe0b044,
    metalness: 0.95,
    roughness: 0.2,
    envMap: env,
    envMapIntensity: env ? 1.15 : 1.0,
  });
  const espresso = new THREE.MeshStandardMaterial({ color: 0x2a1d15, roughness: 0.42, metalness: 0.05, envMap: env, envMapIntensity: 0.6 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf3ecdf, roughness: 0.55, metalness: 0, envMap: env, envMapIntensity: 0.5 });
  const plate = new THREE.MeshStandardMaterial({ color: 0xd6aa52, metalness: 0.9, roughness: 0.34, envMap: env });
  mats.push(gold, espresso, cream, plate);

  const lift = risers ? RISER_H : 0;
  const sides: { name: string; side: 1 | -1 }[] = [
    { name: "GoldenGloveLeft", side: -1 },
    { name: "GoldenGloveRight", side: 1 },
  ];
  const holders = sides.map(({ name, side }) => {
    const h = new THREE.Group();
    h.name = name;
    h.position.set((side * spacing) / 2, 0, 0);
    h.rotation.y = -side * toeIn;
    group.add(h);
    if (risers) {
      // Risers narrowed with the gloves so the slimmer silhouette still sits centred.
      const g1 = new RoundedBoxGeometry(0.3 * (0.4 + 0.6 * widthScale), 0.035, 0.24, 2, 0.008);
      const g2 = new RoundedBoxGeometry(0.25 * (0.4 + 0.6 * widthScale), 0.05, 0.195, 2, 0.01);
      const g3 = new THREE.BoxGeometry(0.13 * (0.4 + 0.6 * widthScale), 0.026, 0.003);
      geos.push(g1, g2, g3);
      const a = new THREE.Mesh(g1, espresso);
      a.position.y = 0.0175;
      const b = new THREE.Mesh(g2, cream);
      b.position.y = 0.035 + 0.025;
      const c = new THREE.Mesh(g3, plate);
      c.position.set(0, 0.06, 0.0975 + 0.0016);
      h.add(a, b, c);
    }
    return h;
  });

  const footprint = { width: spacing + 0.46 * widthScale, depth: 0.3, height: gloveHeight + lift };

  const ready = new GLTFLoader().loadAsync(url).then((gltf) => {
    let src: THREE.Mesh | null = null;
    gltf.scene.traverse((o) => {
      if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh;
    });
    if (!src) throw new Error("golden-glove.glb has no mesh");
    const geo = (src as THREE.Mesh).geometry as THREE.BufferGeometry;
    geo.deleteAttribute("color");
    if (!geo.getAttribute("normal")) geo.computeVertexNormals();
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const s = gloveHeight / (bb.max.y - bb.min.y);
    geos.push(geo);
    holders.forEach((h, i) => {
      const side = sides[i].side;
      const m = new THREE.Mesh(geo, gold);
      m.name = sides[i].name + "Mesh";
      // Model is a right glove with the thumb toward -X; mirror for the left glove.
      m.scale.set(s * side * widthScale, s, s);
      m.position.y = lift - bb.min.y * s;
      // Keep the slimmed glove centred on its riser.
      m.position.x = -((bb.min.x + bb.max.x) / 2) * s * side * widthScale;
      m.castShadow = true;
      m.receiveShadow = true;
      h.add(m);
    });
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m !== src) m.geometry.dispose();
    });
  });

  return {
    group,
    ready,
    footprint,
    dispose() {
      group.removeFromParent();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
