import * as THREE from "three";
import { ROOM4_BOUNDS } from "./archiveRoom4Data";

/** Omit structural wall fragments completely covered by Room 4's espresso skins.
 * This prevents the backing from flickering through the skins without biasing the skins
 * or the exhibits toward the camera, which would let interior objects show through walls. */
export function hideArchiveRoom4BackingWalls(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const worldToArchive = { value: new THREE.Matrix4().copy(group.matrixWorld).invert() };
  const B = ROOM4_BOUNDS;
  const F = B.faces;
  const n = (x: number) => x.toFixed(4);
  const cache = new Map<THREE.Material, THREE.Material>();

  const fragment = [
    "#include <clipping_planes_fragment>",
    "{",
    "vec3 p = (r4WorldToArchive * vec4(vR4BackingWorld, 1.0)).xyz;",
    "float u = -p.x;",
    "float v = p.z;",
    "vec3 cam = (r4WorldToArchive * vec4(cameraPosition, 1.0)).xyz;",
    "vec3 normalR4 = normalize(cross(dFdx(p), dFdy(p)));",
    "if (dot(normalR4, cam - p) < 0.0) normalR4 = -normalR4;",
    "bool inV = v > " + n(F.southV) + " && v < " + n(F.northV) + ";",
    "bool inU = u > " + n(F.westU) + " && u < " + n(F.eastU) + ";",
    "bool east = normalR4.x > 0.9 && u > " + n(F.eastU - 0.003) + " && u < " + n(F.eastU + 0.025) + " && inV;",
    "bool south = normalR4.z > 0.9 && v < " + n(F.southV + 0.003) + " && v > " + n(F.southV - 0.025) + " && inU;",
    "bool north = normalR4.z < -0.9 && v > " + n(F.northV - 0.003) + " && v < " + n(F.northV + 0.025) + " && inU;",
    "bool west = normalR4.x < -0.9 && u < " + n(F.westU + 0.003) + " && u > " + n(F.westU - 0.025) + " && inV && (v < " + n(B.doorVMin) + " || v > " + n(B.doorVMax) + ");",
    "if (p.y >= 0.0 && p.y <= " + n(B.ceilingY) + " && (east || south || north || west)) discard;",
    "}",
  ].join("\n");

  const patch = (original: THREE.Material): THREE.Material => {
    const cached = cache.get(original);
    if (cached) return cached;
    const mat = original.clone();
    const previous = original.onBeforeCompile;
    const previousKey = original.customProgramCacheKey();
    mat.onBeforeCompile = (shader, renderer) => {
      previous.call(mat, shader, renderer);
      shader.uniforms.r4WorldToArchive = worldToArchive;
      shader.vertexShader = "varying vec3 vR4BackingWorld;\n" + shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n vR4BackingWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
      shader.fragmentShader = "uniform mat4 r4WorldToArchive;\nvarying vec3 vR4BackingWorld;\n" + shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        fragment,
      );
    };
    mat.customProgramCacheKey = () => previousKey + "|archive-room-4-backing";
    cache.set(original, mat);
    return mat;
  };

  for (const child of group.children) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) continue;
    const name = mesh.name;
    const structural = name === "archive-perimeter-wall" || name === "archive-perimeter-wall-raised"
      || name === "archive-lining-raised" || name === "archive-pal-sideroom-lining-original"
      || /^archive-room-(divider|partition)-/.test(name);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const unnamedLining = !name && materials.every((m) => (m as THREE.MeshBasicMaterial).color?.getHex() === 0xefe8da);
    if (!structural && !unnamedLining) continue;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(patch) : patch(mesh.material);
    const previousRender = mesh.onBeforeRender;
    mesh.onBeforeRender = function (...args: Parameters<THREE.Object3D["onBeforeRender"]>) {
      previousRender.apply(this, args);
      worldToArchive.value.copy(group.matrixWorld).invert();
    };
  }
}
