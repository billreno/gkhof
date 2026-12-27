import * as THREE from "three";

/** GKH-362: accessible parking markings and reserved-parking signs. */
export const ADA_BLUE = "#005eb8";
const WHITE = "#f7f5ed";

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
}

/** International Symbol of Access, upright, person facing to the viewer's right. */
function drawAccessSymbol(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, size / 100);
  g.fillStyle = WHITE;
  g.strokeStyle = WHITE;
  g.lineCap = "round";
  g.lineJoin = "round";

  g.beginPath();
  g.arc(43, 13.5, 8, 0, Math.PI * 2);
  g.fill();

  g.lineWidth = 8.6;
  g.beginPath();
  g.moveTo(39.5, 28);
  g.lineTo(42, 54.5);
  g.lineTo(65, 54.5);
  g.lineTo(74.5, 77);
  g.lineTo(86, 73);
  g.stroke();

  g.lineWidth = 7.4;
  g.beginPath();
  g.moveTo(41, 38.5);
  g.lineTo(62, 38.5);
  g.stroke();

  // Open wheel, separated from the torso and legs by a clear gap.
  g.lineWidth = 7.6;
  g.lineCap = "butt";
  g.beginPath();
  g.arc(42, 62, 25.5, 55 * Math.PI / 180, 247 * Math.PI / 180, false);
  g.stroke();
  g.restore();
}

function roundedRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

export const ADA_LINE_W = 0.12;

/**
 * One opaque-where-painted decal contains the stall lines, symbol and access aisle,
 * so none of the new painted markings overlap one another.
 * Coordinates are absolute distances from the central walkway.
 */
export function buildAdaMarkings(
  side: 1 | -1, inner: number, divider: number, outer: number,
  v0: number, v1: number, asphaltY: number,
): THREE.Mesh {
  const lw = ADA_LINE_W;
  const a0 = inner;
  const a1 = outer + lw / 2;
  const b0 = v0 - lw / 2;
  const b1 = v1;
  const W = a1 - a0;
  const H = b1 - b0;
  const [c, g] = makeCanvas(2048, 2048);

  // The parking root mirrors child positions only. Looking toward the museum (-v),
  // the viewer's right is decreasing u. Canvas top points toward the museum.
  const X = (a: number) => {
    const u = side * a;
    const uLeft = side > 0 ? a1 : -a0;
    return ((uLeft - u) / W) * c.width;
  };
  const Y = (v: number) => ((v - b0) / H) * c.height;
  const rect = (p0: number, p1: number, q0: number, q1: number, color: string) => {
    const x0 = Math.min(X(p0), X(p1)), x1 = Math.max(X(p0), X(p1));
    const y0 = Math.min(Y(q0), Y(q1)), y1 = Math.max(Y(q0), Y(q1));
    g.fillStyle = color;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  };

  // Access aisle: blue field with white diagonal hatching, clipped to its interior.
  const aisle0 = a0 + lw;
  const aisle1 = divider - lw / 2;
  const head1 = v0 + lw / 2;
  rect(aisle0, aisle1, head1, v1, ADA_BLUE);
  g.save();
  g.beginPath();
  const cx0 = Math.min(X(aisle0), X(aisle1)), cx1 = Math.max(X(aisle0), X(aisle1));
  g.rect(cx0, Y(head1), cx1 - cx0, Y(v1) - Y(head1));
  g.clip();
  for (let v = head1 - 2; v < v1 + 2; v += 0.72) {
    // Diagonals run toward the central walkway as they approach the museum.
    const pts: [number, number][] = [
      [aisle0 - 0.1, v - 0.1],
      [aisle1 + 0.1, v + (aisle1 - aisle0) + 0.1],
      [aisle1 + 0.1, v + (aisle1 - aisle0) + 0.34],
      [aisle0 - 0.1, v + 0.14],
    ];
    g.beginPath();
    pts.forEach(([a, b], i) => i === 0 ? g.moveTo(X(a), Y(b)) : g.lineTo(X(a), Y(b)));
    g.closePath();
    g.fillStyle = WHITE;
    g.fill();
  }
  g.restore();

  // Blue stall and aisle boundaries with narrow white pinstripes.
  const vertical = (p0: number, p1: number) => {
    rect(p0, p1, b0, b1, ADA_BLUE);
    rect(p0, p0 + 0.022, b0, b1, WHITE);
    rect(p1 - 0.022, p1, b0, b1, WHITE);
  };
  rect(a0, a1, b0, head1, ADA_BLUE);
  rect(a0, a1, b0, b0 + 0.022, WHITE);
  rect(a0, a1, head1 - 0.022, head1, WHITE);
  vertical(a0, a0 + lw);
  vertical(divider - lw / 2, divider + lw / 2);
  vertical(outer - lw / 2, outer + lw / 2);

  // Clean up the head corners: redraw a continuous head stripe over the joints.
  rect(a0, a1, b0, head1, ADA_BLUE);
  rect(a0, a1, b0, b0 + 0.022, WHITE);
  rect(a0, a0 + 0.022, b0, head1, WHITE);
  rect(a1 - 0.022, a1, b0, head1, WHITE);
  // Inner white pinstripe of the head stops at each longitudinal line.
  rect(a0 + lw, divider - lw / 2, head1 - 0.022, head1, WHITE);
  rect(divider + lw / 2, outer - lw / 2, head1 - 0.022, head1, WHITE);

  // Large access symbol in the rear half of the stall.
  const size = 1.9;
  const centerA = (divider + outer) / 2;
  const centerV = (v0 + v1) / 2 + 0.45;
  const sx = X(centerA) - (size / W) * c.width / 2;
  const sy = Y(centerV) - (size / H) * c.height / 2;
  g.save();
  g.translate(sx, sy);
  g.scale((size / W) * c.width / 1000, (size / H) * c.height / 1000);
  g.fillStyle = WHITE;
  g.fillRect(0, 0, 1000, 1000);
  g.fillStyle = ADA_BLUE;
  g.fillRect(38, 38, 924, 924);
  drawAccessSymbol(g, 105, 100, 790);
  g.restore();

  const mat = new THREE.MeshBasicMaterial({
    map: texture(c),
    transparent: false,
    alphaTest: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(side * (a0 + a1) / 2, asphaltY + 0.012, (b0 + b1) / 2);
  m.name = "front-parking-ada";
  return m;
}

let signTexture: THREE.CanvasTexture | null = null;

function getSignTexture(): THREE.CanvasTexture {
  if (signTexture) return signTexture;
  const [c, g] = makeCanvas(1024, 1408);
  g.fillStyle = WHITE;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = ADA_BLUE;
  g.lineWidth = 24;
  roundedRect(g, 30, 30, 964, 1348, 30);
  g.stroke();

  g.fillStyle = "#172536";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const label = (text: string, y: number, px: number) => {
    g.font = `800 ${px}px Montserrat, Arial, Helvetica, sans-serif`;
    g.fillText(text, 512, y, 850);
  };
  label("RESERVED", 155, 142);
  label("PARKING", 315, 142);

  g.fillStyle = ADA_BLUE;
  roundedRect(g, 112, 440, 800, 800, 22);
  g.fill();
  drawAccessSymbol(g, 167, 490, 690);

  g.fillStyle = ADA_BLUE;
  label("ACCESSIBLE", 1305, 66);
  signTexture = texture(c);
  return signTexture;
}

/** Upright sign mounted on the head curb, facing the driving aisle. */
export function buildAdaSign(u: number, curbV: number, curbTop: number): THREE.Group {
  const group = new THREE.Group();
  group.name = "front-parking-ada-sign";
  group.position.set(u, 0, curbV);

  const metal = new THREE.MeshStandardMaterial({ color: 0x9da3a5, roughness: 0.42, metalness: 0.55 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x555b5e, roughness: 0.5, metalness: 0.5 });
  const back = new THREE.MeshBasicMaterial({ color: 0xa7adae });
  const front = new THREE.MeshBasicMaterial({
    map: getSignTexture(),
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, name: string) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.name = name;
    group.add(m);
    return m;
  };

  // Base plate is seated slightly into the curb; the post extends down into it.
  add(new THREE.BoxGeometry(0.14, 0.018, 0.14), darkMetal, 0, curbTop + 0.004, 0, "front-parking-ada-sign-base");
  const signW = 0.62, signH = 0.8525;
  const bottom = 1.58;
  const centerY = bottom + signH / 2;
  const postBottom = curbTop - 0.06;
  const postTop = bottom + signH - 0.07;
  add(new THREE.CylinderGeometry(0.032, 0.032, postTop - postBottom, 16), metal,
    0, (postBottom + postTop) / 2, 0, "front-parking-ada-sign-post");

  // Backplate sits in front of the post, joined by two brackets.
  const plateBack = 0.052;
  const plateDepth = 0.018;
  add(new THREE.BoxGeometry(signW, signH, plateDepth), back,
    0, centerY, plateBack + plateDepth / 2, "front-parking-ada-sign-backplate");
  add(new THREE.PlaneGeometry(signW - 0.008, signH - 0.008), front,
    0, centerY, plateBack + plateDepth + 0.004, "front-parking-ada-sign-face");

  for (const dy of [-0.27, 0.27]) {
    add(new THREE.BoxGeometry(0.11, 0.055, 0.065), darkMetal,
      0, centerY + dy, 0.025, "front-parking-ada-sign-bracket");
    for (const bx of [-0.045, 0.045]) {
      const bolt = add(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12), darkMetal,
        bx, centerY + dy, plateBack - 0.004, "front-parking-ada-sign-bolt");
      bolt.rotation.x = Math.PI / 2;
    }
  }
  return group;
}
