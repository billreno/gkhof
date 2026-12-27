import * as THREE from "three";

/**
 * Main Archive: warm terrazzo pentagons and hexagons with thin brushed-brass inlays.
 * The artwork replaces the existing hall floor's material, so the brass and stone
 * share one surface and add no overlapping floor layers.
 */
type V = [number, number, number];

/** Keep the part of a polygon on one side of an axis-aligned plane. */
function clip(poly: V[], axis: 0 | 2, value: number, keepLess: boolean): V[] {
  const out: V[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = keepLess ? a[axis] <= value : a[axis] >= value;
    const ib = keepLess ? b[axis] <= value : b[axis] >= value;
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (value - a[axis]) / (b[axis] - a[axis]);
      const q: V = [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ];
      q[axis] = value;
      out.push(q);
    }
  }
  return out;
}

/** Remove the hall floor beneath the existing lobby-portal floor, meeting it edge to edge. */
function cutPortalOverlap(group: THREE.Group, floor: THREE.Mesh, source: THREE.BufferGeometry): THREE.BufferGeometry {
  const portal = group.getObjectByName("archive-portal-floor-terrazzo") as THREE.Mesh | undefined;
  if (!portal) return source;

  group.updateMatrixWorld(true);
  portal.geometry.computeBoundingBox();
  const pb = portal.geometry.boundingBox!.clone();
  const matrix = new THREE.Matrix4().copy(floor.matrixWorld).invert().multiply(portal.matrixWorld);
  pb.applyMatrix4(matrix);

  const src = source.index ? source.toNonIndexed() : source;
  const pos = src.attributes.position as THREE.BufferAttribute;
  const out: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const tri: V[] = [0, 1, 2].map((k) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)]);
    const band = clip(clip(tri, 0, pb.min.x, false), 0, pb.max.x, true);
    const pieces = [
      clip(tri, 0, pb.min.x, true),
      clip(tri, 0, pb.max.x, false),
      clip(band, 2, pb.min.z, true),
      clip(band, 2, pb.max.z, false),
    ];
    for (const pc of pieces) {
      for (let k = 1; k + 1 < pc.length; k++) {
        const a = pc[0], b = pc[k], c = pc[k + 1];
        const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
        if (Math.abs(area) < 1e-10) continue;
        out.push(...a, ...b, ...c);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  geo.computeVertexNormals();
  if (src !== source) src.dispose();
  source.dispose();
  return geo;
}

export function applyArchiveFloor(group: THREE.Group): void {
  const floors: THREE.Mesh[] = [];
  const obsolete: THREE.Object3D[] = [];

  group.traverse((o) => {
    if (o.name === "archive-main-floor" && o.visible && (o as THREE.Mesh).isMesh) {
      floors.push(o as THREE.Mesh);
    }
    if (
      o.name === "archive-stadium-surroundings-mat" ||
      o.name.startsWith("archive-stadium-mat-border") ||
      o.name.startsWith("archive-loop-runner") ||
      o.name.startsWith("archive-entry-runner")
    ) {
      obsolete.push(o);
    }
  });

  for (const o of obsolete) {
    o.removeFromParent();
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
  }

  const tex = new THREE.TextureLoader().load(
    import.meta.env.BASE_URL + "art/archive-floor/main-archive-terrazzo.webp",
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 16;

  const U0 = 9.35, U1 = 43.87, V0 = -44.0, V1 = -2.0;
  for (const floor of floors) {
    const geo = cutPortalOverlap(group, floor, floor.geometry.clone());
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const u = -pos.getX(i);
      const v = pos.getZ(i);
      uv[i * 2] = (u - U0) / (U1 - U0);
      uv[i * 2 + 1] = (v - V0) / (V1 - V0);
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    floor.geometry.dispose();
    floor.geometry = geo;
    floor.material = new THREE.MeshBasicMaterial({ map: tex });
    floor.userData.archiveFloorDesign = "terrazzo-pentagon-hexagon";
  }
}
