import * as THREE from "three";

/**
 * From high above the museum, edge-on interior walls can bleed through the roof
 * because of limited depth precision. Mark the roof deck in the stencil buffer
 * and prevent geometry entirely beneath it from drawing over those pixels.
 * The skylight and rotunda openings are absent from the deck, so views through
 * the skylight remain unchanged.
 */
export function installRoofOcclusion(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
  const deck = scene.getObjectByName("clean-roof-deck") as THREE.Mesh | undefined;
  if (!deck) return;

  const render = renderer.render.bind(renderer);
  const direct = renderer.renderBufferDirect.bind(renderer);
  const cameraPosition = new THREE.Vector3();
  let active = false;

  const belowRoof = (object: THREE.Object3D, geometry: THREE.BufferGeometry): boolean => {
    if ((object as THREE.SkinnedMesh).isSkinnedMesh || (object as THREE.Sprite).isSprite) return false;
    let box: THREE.Box3 | null;
    if ((object as THREE.InstancedMesh).isInstancedMesh) {
      const inst = object as THREE.InstancedMesh;
      if (!inst.boundingBox) inst.computeBoundingBox();
      box = inst.boundingBox;
    } else {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      box = geometry.boundingBox;
    }
    if (!box || box.isEmpty()) return false;
    const e = object.matrixWorld.elements;
    const maxY = e[13] +
      Math.max(e[1] * box.min.x, e[1] * box.max.x) +
      Math.max(e[5] * box.min.y, e[5] * box.max.y) +
      Math.max(e[9] * box.min.z, e[9] * box.max.z);
    return maxY <= 4.801;
  };

  renderer.render = (s: THREE.Object3D, camera: THREE.Camera): void => {
    const previous = active;
    const previousOrder = deck.renderOrder;
    camera.getWorldPosition(cameraPosition);
    active = s === scene && cameraPosition.y > 4.9 && deck.visible && deck.parent?.visible !== false;
    if (active) deck.renderOrder = -10000;
    try {
      render(s, camera);
    } finally {
      deck.renderOrder = previousOrder;
      active = previous;
    }
  };

  renderer.renderBufferDirect = (camera, s, geometry, material, object, group): void => {
    if (!active || s !== scene || material.stencilWrite) {
      direct(camera, s, geometry, material, object, group);
      return;
    }
    const isDeck = object === deck;
    if (!isDeck && (object.parent === deck.parent || !belowRoof(object, geometry))) {
      direct(camera, s, geometry, material, object, group);
      return;
    }

    const saved = {
      func: material.stencilFunc,
      ref: material.stencilRef,
      funcMask: material.stencilFuncMask,
      writeMask: material.stencilWriteMask,
      fail: material.stencilFail,
      zfail: material.stencilZFail,
      zpass: material.stencilZPass,
    };
    material.stencilWrite = true;
    material.stencilRef = 1;
    material.stencilFuncMask = 0xff;
    material.stencilFail = THREE.KeepStencilOp;
    if (isDeck) {
      material.stencilFunc = THREE.AlwaysStencilFunc;
      material.stencilWriteMask = 0xff;
      material.stencilZFail = THREE.ReplaceStencilOp;
      material.stencilZPass = THREE.ReplaceStencilOp;
    } else {
      material.stencilFunc = THREE.NotEqualStencilFunc;
      material.stencilWriteMask = 0;
      material.stencilZFail = THREE.KeepStencilOp;
      material.stencilZPass = THREE.KeepStencilOp;
    }
    try {
      direct(camera, s, geometry, material, object, group);
    } finally {
      material.stencilWrite = false;
      material.stencilFunc = saved.func;
      material.stencilRef = saved.ref;
      material.stencilFuncMask = saved.funcMask;
      material.stencilWriteMask = saved.writeMask;
      material.stencilFail = saved.fail;
      material.stencilZFail = saved.zfail;
      material.stencilZPass = saved.zpass;
    }
  };
}
