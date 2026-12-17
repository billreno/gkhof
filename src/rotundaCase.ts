// Rotunda centerpiece: a walnut-and-brass museum display table with a clear glass
// vitrine holding women's-goalkeeping artifacts, set on the compass medallion in
// the middle of the rotunda. Self-contained; wired from hall.ts with one call.
import * as THREE from "three";

type Pt = { x: number; z: number };
type Obstacle = { x: number; z: number; hx: number; hz: number; yaw: number };
type Frame = { tx: number; tz: number; lx: number; lz: number };

export interface RotundaCaseDeps {
  scene: THREE.Scene;
  /** Rotunda centre (hall.rotundaCenter()). */
  center: Pt;
  /** frameAt(57.6): used to orient the case so its long side faces visitors entering the rotunda. */
  frame: Frame;
  obstacles: Obstacle[];
  pickables: THREE.Object3D[];
  root: HTMLElement;
  camera: THREE.Camera;
}

export const ROTUNDA_CASE = { width: 2.1, depth: 1.1 };

const WALNUT = 0x4b3122;
const WALNUT_DARK = 0x33211a;
const ESPRESSO = 0x2a1d15;
const BRASS = 0xb8924f;
const BRASS_DARK = 0x8c6c38;
const CREAM = 0xefe5d0;
const LINEN = 0xe4d6ba;
const VELVET = 0x3b2430;

// ------------------------------------------------------------------ textures

function canvasTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function walnutTexture(): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.fillStyle = "#54382a";
    g.fillRect(0, 0, w, h);
    let s = 12345;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 140; i++) {
      const y = rnd() * h;
      g.strokeStyle = rnd() < 0.5 ? "rgba(30,18,12,0.28)" : "rgba(140,96,60,0.22)";
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const yy = y + Math.sin(x * 0.02 + i) * 2.5 + Math.sin(x * 0.007 + i * 2) * 4;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
  }, 512, 512);
}

function linenTexture(base = "#efe5d0"): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.12;
    for (let i = 0; i < w; i += 3) {
      g.fillStyle = i % 6 ? "#8a7456" : "#ffffff";
      g.fillRect(i, 0, 1, h);
      g.fillRect(0, i, w, 1);
    }
    g.globalAlpha = 1;
  }, 128, 128);
}

function placardTexture(lines: string[]): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    g.fillStyle = "#f6efdf";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b8924f";
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#2a1e16";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const size = lines.length > 1 ? 50 : 58;
    g.font = "800 " + size + "px Montserrat, Arial, sans-serif";
    lines.forEach((t, i) => {
      let fs = size;
      while (g.measureText(t).width > w - 50 && fs > 20) {
        fs -= 2;
        g.font = "700 " + fs + "px Montserrat, Arial, sans-serif";
      }
      g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (size + 8));
      g.font = "700 " + size + "px Montserrat, Arial, sans-serif";
    });
  }, 512, 160);
}

function ballTexture(): THREE.CanvasTexture {
  // Classic truncated-icosahedron look: cream field with black pentagons.
  return canvasTexture((g, w, h) => {
    g.fillStyle = "#f3efe4";
    g.fillRect(0, 0, w, h);
    const pent = (cx: number, cy: number, r: number, rot: number) => {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
    };
    const spots: [number, number, number][] = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        spots.push([((col + (row % 2) * 0.5) / 4) * w, ((row + 0.5) / 4) * h, (row + col) * 0.7]);
      }
    }
    g.strokeStyle = "#2a2a2c";
    g.lineWidth = 3;
    for (const [cx, cy, rot] of spots) {
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * w * 0.075, cy + Math.sin(a) * w * 0.075);
        g.lineTo(cx + Math.cos(a) * w * 0.15, cy + Math.sin(a) * w * 0.15);
        g.stroke();
      }
    }
    g.fillStyle = "#232325";
    for (const [cx, cy, rot] of spots) {
      pent(cx, cy, w * 0.075, rot);
      g.fill();
    }
    // Aged leather warmth.
    g.fillStyle = "rgba(170,130,70,0.14)";
    g.fillRect(0, 0, w, h);
  }, 512, 256);
}

function programTexture(): THREE.CanvasTexture {
  return canvasTexture((g, w, h) => {
    const half = w / 2;
    g.fillStyle = "#f1e7d2";
    g.fillRect(0, 0, w, h);
    // Left page: cover.
    g.fillStyle = "#3f5a4a";
    g.fillRect(14, 14, half - 28, h - 28);
    g.strokeStyle = "#d9bf8f";
    g.lineWidth = 4;
    g.strokeRect(28, 28, half - 56, h - 56);
    g.fillStyle = "#f3e6c6";
    g.textAlign = "center";
    g.font = "700 34px Montserrat, Arial, sans-serif";
    g.fillText("MATCHDAY", half / 2, 110);
    g.fillText("PROGRAM", half / 2, 152);
    g.fillStyle = "#d9bf8f";
    g.beginPath();
    g.arc(half / 2, 245, 52, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3f5a4a";
    g.beginPath();
    g.arc(half / 2, 245, 40, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#f3e6c6";
    g.font = "600 22px Montserrat, Arial, sans-serif";
    g.fillText("KEEPER", half / 2, 252);
    // Right page: keeper ledger lines (decorative rules only).
    g.fillStyle = "#5b4030";
    g.font = "700 26px Montserrat, Arial, sans-serif";
    g.fillText("KEEPER LEDGER", half + half / 2, 70);
    g.strokeStyle = "#a8906a";
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = 110 + i * 30;
      g.beginPath();
      g.moveTo(half + 30, y);
      g.lineTo(w - 30, y);
      g.stroke();
    }
    g.strokeStyle = "#b8924f";
    g.beginPath();
    g.moveTo(half + 70, 110);
    g.lineTo(half + 70, 350);
    g.stroke();
    // Spine shadow.
    const grad = g.createLinearGradient(half - 24, 0, half + 24, 0);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.5, "rgba(40,25,15,0.35)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(half - 24, 0, 48, h);
  }, 512, 384);
}

function softShadow(): THREE.CanvasTexture {
  const t = canvasTexture((g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(30,18,10,0.42)");
    grad.addColorStop(0.7, "rgba(30,18,10,0.2)");
    grad.addColorStop(1, "rgba(30,18,10,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, 128, 128);
  return t;
}


/** Flat glove silhouette (palm + four spread fingers + thumb), extruded, centred on x, wrist at y=0. */
function gloveGeometry(h: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const pts: [number, number][] = [];
  const finger = (cx: number, base: number, len: number, w: number, lean: number) => {
    // Up the left side, rounded tip, down the right side.
    const tx = cx + lean;
    pts.push([cx - w, base], [tx - w, base + len - w]);
    for (let i = 1; i < 6; i++) {
      const a = Math.PI - (i / 6) * Math.PI;
      pts.push([tx + Math.cos(a) * w, base + len - w + Math.sin(a) * w]);
    }
    pts.push([tx + w, base + len - w], [cx + w, base]);
  };
  // Left edge of wrist up to the thumb.
  pts.push([-0.27, 0], [-0.29, 0.26], [-0.31, 0.36]);
  // Thumb angled out to the left.
  pts.push([-0.46, 0.46], [-0.52, 0.56], [-0.47, 0.64], [-0.38, 0.62], [-0.31, 0.52]);
  pts.push([-0.31, 0.56]);
  finger(-0.225, 0.5, 0.36, 0.062, -0.03); // index
  pts.push([-0.15, 0.56]);
  finger(-0.075, 0.52, 0.44, 0.064, -0.01); // middle
  pts.push([0.0, 0.57]);
  finger(0.075, 0.52, 0.4, 0.062, 0.01); // ring
  pts.push([0.15, 0.56]);
  finger(0.225, 0.5, 0.31, 0.058, 0.03); // little
  pts.push([0.3, 0.42], [0.28, 0.26], [0.27, 0]);
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x * h, y * h) : s.lineTo(x * h, y * h)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: depth * 0.12, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Side profile of a classic soccer boot: heel at -x, toe at +x, sole at y=0. */
function bootGeometry(len: number, wid: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const L = len;
  s.moveTo(-0.46 * L, 0.06 * L);
  s.lineTo(-0.48 * L, 0.40 * L);
  s.quadraticCurveTo(-0.47 * L, 0.50 * L, -0.36 * L, 0.50 * L);
  s.lineTo(-0.22 * L, 0.48 * L);
  s.quadraticCurveTo(-0.16 * L, 0.47 * L, -0.12 * L, 0.36 * L);
  s.quadraticCurveTo(0.05 * L, 0.30 * L, 0.26 * L, 0.22 * L);
  s.quadraticCurveTo(0.46 * L, 0.17 * L, 0.50 * L, 0.09 * L);
  s.quadraticCurveTo(0.50 * L, 0.05 * L, 0.44 * L, 0.05 * L);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: wid, bevelEnabled: true, bevelThickness: wid * 0.22, bevelSize: wid * 0.18, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -wid / 2);
  return g;
}

// ------------------------------------------------------------------ toast

const TOAST_CSS = [
  ".rotunda-toast{position:absolute;left:50%;bottom:clamp(90px,16vh,150px);transform:translate(-50%,12px);opacity:0;pointer-events:none;z-index:31;",
  "background:#2a1e16;color:#f4ead8;border:1px solid #b8914a;padding:12px 22px 11px;max-width:min(86vw,480px);text-align:center;",
  "box-shadow:0 10px 28px rgba(0,0,0,.28);transition:opacity .25s ease,transform .25s ease}",
  ".rotunda-toast.is-on{opacity:1;transform:translate(-50%,0)}",
  ".rotunda-toast b{display:block;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:24px;letter-spacing:.12em;text-transform:uppercase;color:#ead3a0;line-height:1.05}",
  ".rotunda-toast span{display:block;font:500 13px/1.4 Montserrat,sans-serif;margin-top:3px}",
].join("");
let toastTimer = 0;

export function showRotundaCaseToast(host: HTMLElement): void {
  if (!document.getElementById("rotunda-toast-css")) {
    const st = document.createElement("style");
    st.id = "rotunda-toast-css";
    st.textContent = TOAST_CSS;
    document.head.appendChild(st);
  }
  let el = host.querySelector<HTMLElement>(".rotunda-toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "rotunda-toast";
    el.setAttribute("role", "status");
    host.append(el);
  }
  el.replaceChildren();
  const b = document.createElement("b");
  b.textContent = "Rotunda Artifact Collection";
  const sp = document.createElement("span");
  sp.textContent = "Classic match gloves, a vintage paneled match ball, the Golden Glove Award, a matchday program, match cleats, and a Hall of Fame medallion with a captain's armband.";
  el.append(b, sp);
  const node = el;
  requestAnimationFrame(() => node.classList.add("is-on"));
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove("is-on"), 4200);
}

// ------------------------------------------------------------------ build

export function placeRotundaCase(d: RotundaCaseDeps): void {
  const { scene, center: C } = d;
  const root = new THREE.Group();
  root.name = "rotundaCase";
  // Local +Z faces back toward the hall entrance (direction -tangent from the centre).
  const yaw = Math.atan2(-d.frame.tx, -d.frame.tz);
  root.position.set(C.x, 0, C.z);
  root.rotation.y = yaw;
  scene.add(root);

  const walnutMap = walnutTexture();
  const walnut = new THREE.MeshStandardMaterial({ map: walnutMap, color: 0xffffff, roughness: 0.48, metalness: 0.04 });
  const walnutDark = new THREE.MeshStandardMaterial({ map: walnutMap, color: 0x9a8272, roughness: 0.55, metalness: 0.04 });
  const espresso = new THREE.MeshStandardMaterial({ color: ESPRESSO, roughness: 0.4, metalness: 0.05 });
  const brass = new THREE.MeshStandardMaterial({ color: BRASS, roughness: 0.3, metalness: 0.85 });
  const brassDark = new THREE.MeshStandardMaterial({ color: BRASS_DARK, roughness: 0.38, metalness: 0.8 });
  const cream = new THREE.MeshStandardMaterial({ map: linenTexture(), roughness: 0.85 });
  const linen = new THREE.MeshStandardMaterial({ map: linenTexture("#e4d6ba"), roughness: 0.9 });
  const velvet = new THREE.MeshStandardMaterial({ color: VELVET, roughness: 0.95 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xe8f3f4,
    transparent: true,
    opacity: 0.1,
    roughness: 0.04,
    metalness: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  void WALNUT; void WALNUT_DARK; void CREAM; void LINEN;

  const box = (w: number, h: number, dd: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const cyl = (rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 32, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const W = ROTUNDA_CASE.width;
  const D = ROTUNDA_CASE.depth;

  // Floor shadow.
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.0, D + 1.0), new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  root.add(shadow);

  // Plinth base, cabinet body, brass belt lines, top slab.
  box(W - 0.16, 0.08, D - 0.16, walnutDark, 0, 0.04, 0);
  box(W - 0.26, 0.66, D - 0.26, walnut, 0, 0.41, 0);
  // Recessed panels on the long faces with brass trim.
  for (const sz of [-1, 1]) {
    const zf = sz * ((D - 0.26) / 2 + 0.004);
    for (const px of [-0.66, 0, 0.66]) {
      box(0.56, 0.46, 0.012, walnutDark, px, 0.41, zf);
      box(0.58, 0.012, 0.014, brass, px, 0.645, zf);
      box(0.58, 0.012, 0.014, brass, px, 0.175, zf);
      box(0.012, 0.48, 0.014, brass, px - 0.29, 0.41, zf);
      box(0.012, 0.48, 0.014, brass, px + 0.29, 0.41, zf);
    }
  }
  for (const sx of [-1, 1]) {
    const xf = sx * ((W - 0.26) / 2 + 0.004);
    box(0.012, 0.46, 0.56, walnutDark, xf, 0.41, 0);
    box(0.014, 0.012, 0.58, brass, xf, 0.645, 0);
    box(0.014, 0.012, 0.58, brass, xf, 0.175, 0);
    for (const pz of [-0.29, 0.29]) box(0.014, 0.48, 0.012, brass, xf, 0.41, pz);
  }
  // Brass inlay band around the body just under the top.
  box(W - 0.24, 0.018, D - 0.24, brass, 0, 0.725, 0);
  // Top slab with brass edge inlay.
  box(W, 0.06, D, walnut, 0, 0.765, 0);
  box(W + 0.006, 0.012, D + 0.006, brass, 0, 0.742, 0);
  const TOP = 0.795;
  // Brass inlay line inset on the table top, framing the vitrine.
  const VW = W - 0.16;
  const VD = D - 0.16;
  box(VW + 0.06, 0.004, 0.012, brass, 0, TOP + 0.002, (VD + 0.06) / 2);
  box(VW + 0.06, 0.004, 0.012, brass, 0, TOP + 0.002, -(VD + 0.06) / 2);
  box(0.012, 0.004, VD + 0.06, brass, (VW + 0.06) / 2, TOP + 0.002, 0);
  box(0.012, 0.004, VD + 0.06, brass, -(VW + 0.06) / 2, TOP + 0.002, 0);
  // Linen display deck inside the vitrine.
  box(VW - 0.02, 0.012, VD - 0.02, linen, 0, TOP + 0.006, 0);
  const DECK = TOP + 0.012;

  // Vitrine: glass walls, glass lid, thin antique-brass rails.
  const GH = 0.58;
  const rail = 0.018;
  const wall = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.renderOrder = 5;
    root.add(m);
  };
  wall(VW, GH, 0, DECK + GH / 2, VD / 2, 0);
  wall(VW, GH, 0, DECK + GH / 2, -VD / 2, 0);
  wall(VD, GH, VW / 2, DECK + GH / 2, 0, Math.PI / 2);
  wall(VD, GH, -VW / 2, DECK + GH / 2, 0, Math.PI / 2);
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(VW, VD), glass);
  lid.rotation.x = -Math.PI / 2;
  lid.position.y = DECK + GH;
  lid.renderOrder = 5;
  root.add(lid);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(rail, GH + rail, rail, brass, (sx * VW) / 2, DECK + GH / 2, (sz * VD) / 2);
  for (const sz of [-1, 1]) {
    box(VW + rail, rail, rail, brass, 0, DECK + GH, (sz * VD) / 2);
    box(VW + rail, rail * 0.7, rail * 0.7, brassDark, 0, DECK + rail * 0.35, (sz * VD) / 2);
  }
  for (const sx of [-1, 1]) {
    box(rail, rail, VD + rail, brass, (sx * VW) / 2, DECK + GH, 0);
    box(rail * 0.7, rail * 0.7, VD + rail, brassDark, (sx * VW) / 2, DECK + rail * 0.35, 0);
  }

  // Placards.
  const placard = (lines: string[], x: number, z: number, ry = 0) => {
    const grp = new THREE.Group();
    grp.position.set(x, DECK, z);
    grp.rotation.y = ry;
    root.add(grp);
    const stand = box(0.17, 0.005, 0.036, brass, 0, 0.0025, 0, grp);
    void stand;
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.048, 0.003), [
      brass, brass, brass, brass,
      new THREE.MeshStandardMaterial({ map: placardTexture(lines), roughness: 0.7 }),
      brass,
    ]);
    face.position.set(0, 0.029, 0.003);
    face.rotation.x = -0.42;
    grp.add(face);
  };

  // ---- 1. Classic match goalkeeper gloves on a delicate thin brass display stand (back left).
  {
    const g = new THREE.Group();
    g.position.set(-0.64, DECK, -0.2);
    g.scale.setScalar(0.64);
    root.add(g);
    box(0.4, 0.01, 0.16, walnut, 0, 0.005, 0, g);
    box(0.41, 0.003, 0.17, brass, 0, 0.0015, 0, g);
    const lean = -0.18;
    for (const sd of [-1, 1]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.3, 8), brass);
      rod.position.set(sd * 0.15, 0.16, -0.05);
      rod.rotation.x = lean;
      g.add(rod);
    }
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.32, 8), brass);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 0.27, -0.077);
    g.add(cross);
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.72 });
    const strap = new THREE.MeshStandardMaterial({ color: 0x2f5a46, roughness: 0.75 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xb4532f, roughness: 0.6 });
    for (const sd of [-1, 1]) {
      const gl = new THREE.Group();
      gl.position.set(sd * 0.105, 0.035, -0.03);
      gl.rotation.x = lean;
      gl.rotation.z = sd * 0.05;
      gl.scale.set(0.86, 1, 1); // slimmer palms
      g.add(gl);
      const body = new THREE.Mesh(gloveGeometry(0.29, 0.012), gloveMat);
      gl.add(body);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.026), strap);
      cuff.position.set(0, 0.024, 0.002);
      gl.add(cuff);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.009, 0.028), accent);
      band.position.set(0, 0.046, 0.002);
      gl.add(band);
    }
  }

  // ---- 2. Vintage paneled match ball on a brass ring cradle (back centre).
  {
    const g = new THREE.Group();
    g.position.set(0, DECK, -0.24);
    g.scale.setScalar(0.64);
    root.add(g);
    cyl(0.1, 0.115, 0.02, walnut, 0, 0.01, 0, 40, g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.009, 10, 40), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.045;
    g.add(ring);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.04, 8), brass);
      leg.position.set(Math.cos(a) * 0.075, 0.028, Math.sin(a) * 0.075);
      g.add(leg);
    }
    const R = 0.125;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.5 }));
    ball.position.y = 0.045 + Math.sqrt(R * R - 0.075 * 0.075) + 0.004;
    ball.rotation.set(0.3, 0.6, 0.1);
    g.add(ball);
  }

  // ---- 3. Golden Glove sculpture in antique brass on a stepped espresso pedestal (back right).
  {
    const g = new THREE.Group();
    g.position.set(0.64, DECK, -0.2);
    g.scale.setScalar(0.64);
    root.add(g);
    box(0.32, 0.035, 0.24, espresso, 0, 0.0175, 0, g);
    box(0.25, 0.06, 0.18, espresso, 0, 0.065, 0, g);
    box(0.26, 0.008, 0.19, brass, 0, 0.098, 0, g);
    const goldM = new THREE.MeshStandardMaterial({ color: 0xc9a04e, roughness: 0.26, metalness: 0.9 });
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.05, 24), goldM);
    wrist.scale.z = 0.7;
    wrist.position.y = 0.125;
    g.add(wrist);
    const gl = new THREE.Mesh(gloveGeometry(0.36, 0.04), goldM);
    gl.position.set(0, 0.14, 0);
    gl.rotation.y = -0.12;
    g.add(gl);
  }

  // ---- 4. Matchday program on an angled acrylic easel (front left).
  {
    const g = new THREE.Group();
    g.position.set(-0.64, DECK, 0.2);
    g.scale.setScalar(0.64);
    root.add(g);
    const acrylic = new THREE.MeshPhysicalMaterial({ color: 0xe6f0f2, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
    const tilt = -0.95;
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.25, 0.008), acrylic);
    backPlate.position.set(0, 0.12, -0.03);
    backPlate.rotation.x = tilt;
    g.add(backPlate);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.012), [
      cream, cream, cream, cream,
      new THREE.MeshStandardMaterial({ map: programTexture(), roughness: 0.8 }),
      cream,
    ]);
    pages.rotation.x = Math.PI / 2 + tilt;
    pages.position.set(0, 0.115, -0.018);
    g.add(pages);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.008), acrylic);
    lip.position.set(0, 0.018, 0.055);
    lip.rotation.x = -0.2;
    g.add(lip);
    box(0.37, 0.012, 0.12, walnut, 0, 0.006, 0.0, g);
  }

  // ---- 5. Classic goalkeeper cleats on a low velvet riser (front centre).
  {
    const g = new THREE.Group();
    g.position.set(0, DECK, 0.2);
    g.scale.setScalar(0.64);
    root.add(g);
    box(0.5, 0.03, 0.28, velvet, 0, 0.015, 0, g);
    box(0.51, 0.008, 0.29, brassDark, 0, 0.004, 0, g);
    const leather = new THREE.MeshStandardMaterial({ color: 0x2e2622, roughness: 0.42 });
    const sole = new THREE.MeshStandardMaterial({ color: 0x171311, roughness: 0.6 });
    const lace = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.8 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf0eadb, roughness: 0.6 });
    const studMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.4, metalness: 0.3 });
    const L = 0.27;
    for (const sd of [-1, 1]) {
      const b2 = new THREE.Group();
      b2.position.set(0, 0.03, sd * 0.065);
      // Side profile lies in XY; rotate so the boot length runs along X, pair side by side.
      b2.rotation.y = sd * 0.08;
      g.add(b2);
      const so = new THREE.Mesh(new THREE.BoxGeometry(L * 0.98, 0.01, 0.078), sole);
      so.position.set(0.005 * L, 0.02, 0);
      b2.add(so);
      const body = new THREE.Mesh(bootGeometry(L, 0.062), leather);
      body.position.y = 0.02;
      body.scale.y = 0.8;
      b2.add(body);
      // White side stripes.
      for (const zs of [-1, 1]) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.004), white);
        st.position.set(0.0, 0.07, zs * 0.046);
        st.rotation.z = -0.25;
        b2.add(st);
      }
      // Laces on the instep.
      for (let i = 0; i < 3; i++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.05), lace);
        l.position.set(-0.045 * L + i * 0.022, 0.024 + L * (0.45 - i * 0.035), 0);
        l.rotation.z = -0.3;
        b2.add(l);
      }
      for (const [sx, sz] of [[-0.34, -1], [-0.34, 1], [-0.12, -1], [-0.12, 1], [0.2, -1], [0.2, 1], [0.38, 0]] as const) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.014, 8), studMat);
        st.position.set(sx * L, 0.006, sz * 0.026);
        b2.add(st);
      }
    }
  }

  // ---- 6. HOF medallion & captain's armband on a dark velvet cushion (front right).
  {
    const g = new THREE.Group();
    g.position.set(0.64, DECK, 0.2);
    g.scale.setScalar(0.64);
    root.add(g);
    const cush = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 16), velvet);
    cush.scale.set(1.05, 0.2, 0.72);
    cush.position.y = 0.012;
    g.add(cush);
    box(0.37, 0.012, 0.26, walnut, 0, 0.006, 0, g);
    // Ribbon.
    const ribbon = new THREE.MeshStandardMaterial({ color: 0x6e2430, roughness: 0.8, side: THREE.DoubleSide });
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.12), ribbon);
    rib.position.set(-0.07, 0.05, -0.05);
    rib.rotation.x = -0.05;
    g.add(rib);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.1), new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.8 }));
    rib2.position.set(-0.07, 0.052, -0.05);
    rib2.scale.set(0.4, 1, 1);
    g.add(rib2);
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.01, 40), brass);
    med.position.set(-0.07, 0.05, 0.035);
    g.add(med);
    const medIn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 40), new THREE.MeshStandardMaterial({ color: 0xd8b466, roughness: 0.22, metalness: 0.9 }));
    medIn.position.set(-0.07, 0.051, 0.035);
    g.add(medIn);
    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 5), brassDark);
    star.position.set(-0.07, 0.052, 0.035);
    g.add(star);
    // Captain's armband: a fabric loop with a brass "C" plate.
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xefe7d4, roughness: 0.85 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 32, 1, true), bandMat);
    band.scale.set(1, 1, 0.75);
    band.position.set(0.08, 0.058, 0.0);
    g.add(band);
    const bandStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0505, 0.0505, 0.014, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: 0.8 }));
    bandStripe.scale.set(1, 1, 0.75);
    bandStripe.position.set(0.08, 0.04, 0.0);
    g.add(bandStripe);
    const cPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.006), brass);
    cPlate.position.set(0.08, 0.066, 0.039);
    g.add(cPlate);
  }

  // Delicate low-profile placards, one in front of each artifact.
  placard(["CLASSIC LATEX", "MATCH GLOVES"], -0.64, -0.02);
  placard(["MATCH BALL"], 0, -0.03);
  placard(["GOLDEN GLOVE", "AWARD"], 0.64, -0.02);
  placard(["MATCHDAY", "PROGRAM"], -0.64, 0.41);
  placard(["MATCH CLEATS"], 0, 0.41);
  placard(["HALL OF FAME", "MEDALLION"], 0.64, 0.41);

  // Collision: oriented box matching the table footprint plus a small margin.
  d.obstacles.push({ x: C.x, z: C.z, hx: W / 2 + 0.08, hz: D / 2 + 0.08, yaw });

  // Click target: invisible volume around the whole vitrine.
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.04, DECK + GH + 0.05, D + 0.04),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.set(C.x, (DECK + GH + 0.05) / 2, C.z);
  hit.rotation.y = yaw;
  hit.userData.rotundaCase = true;
  scene.add(hit);
  d.pickables.push(hit);

  // Click handling without touching hall.ts's click router: a capture-phase
  // listener on the hall root raycasts the case before the hall's own handler.
  let ray: THREE.Raycaster | null = null;
  const ptr = new THREE.Vector2();
  let down: { x: number; y: number; id: number } | null = null;
  d.root.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; }, true);
  d.root.addEventListener("pointerup", (e) => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 4) return;
    if ((e.target as HTMLElement | null)?.closest?.("button, a, input, .overlay, .modal")) return;
    const canvas = d.root.querySelector("canvas");
    const camera = d.camera;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const locked = document.pointerLockElement === canvas;
    if (locked) ptr.set(0, 0);
    else ptr.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray ??= new THREE.Raycaster();
    ray.setFromCamera(ptr, camera);
    if (ray.intersectObject(hit, false).length) showRotundaCaseToast(d.root);
  }, true);
}
