// Rotunda centerpiece: a walnut-and-brass museum display table with a clear glass
// vitrine holding women's-goalkeeping curiosities, set on the compass medallion in
// the middle of the rotunda. Self-contained; wired from hall.ts with one call.
import * as THREE from "three";

type Pt = { x: number; z: number };
type Obstacle = { x: number; z: number; hx: number; hz: number; yaw: number; visitorKeepOut?: boolean };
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


// ------------------------------------------------------------------ modal

export interface Curiosity {
  no: number;
  title: string;
  story: string;
  placard: string[];
}

/** Billy's approved "non-artifact" curiosities for the rotunda vitrine, in display order. */
export const ROTUNDA_CURIOSITIES: Curiosity[] = [
  {
    no: 1,
    title: "Original 1991 M&M's Bag",
    story: "1st FIFA World Championship for Women's Football for the M&M's Cup · China, 1991",
    placard: ["1991 M&M's", "CUP BAG"],
  },
  {
    no: 2,
    title: "1999 Rose Bowl Goal-Line Turf Strip",
    story: "Briana Scurry's 1999 Rose Bowl Goal Line — A strip of chalked grass well behind where she actually saved Liu Ying's penalty",
    placard: ["1999 ROSE BOWL", "GOAL LINE"],
  },
  {
    no: 3,
    title: "2012 Old Trafford Referee's Whistle",
    story: "The 6-Second Whistle · Old Trafford, 2012 — Blown for the famously rare 6-second holding call against Canada's Erin McLeod in the Olympic semifinal",
    placard: ["2012 SIX-SECOND", "WHISTLE"],
  },
  {
    no: 4,
    title: "Jar of 2015 Canada Turf Pellets",
    story: "2015 Canada Crumb-Rubber Turf Pellets — Harvested from the artificial turf of the 2015 World Cup and every diving goalkeeper's elbows",
    placard: ["2015 CANADA", "TURF PELLETS"],
  },
  {
    no: 5,
    title: "The \"1-Millimeter\" Goal-Line Model (2023)",
    story: "The 1-Millimeter Line · Melbourne, 2023 — Commemorating Lina Hurtig's decisive shootout penalty for Sweden against Alyssa Naeher",
    placard: ["2023 ONE-", "MILLIMETER LINE"],
  },
  {
    no: 6,
    title: "Blank 1996 Atlanta Olympics VHS Tape",
    story: "NBC LIVE: 1996 GOLD MEDAL MATCH — Still completely blank — the 1996 Olympic final wasn't aired live",
    placard: ["1996 BLANK", "VHS TAPE"],
  },
  {
    no: 7,
    title: "The \"Allegedly-Thrown\" Euro 2025 Water Bottle",
    story: "Euro 2025 Penalty Water Bottle · Basel — Hannah Hampton claimed she threw Spain keeper Cata Coll's penalty-notes bottle into the England fans. Coll laughed it off: 'If only it were true...'",
    placard: ["EURO 2025", "WATER BOTTLE"],
  },
];

const MODAL_CSS = [
  ".rotunda-modal{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(42,30,22,.62);opacity:0;transition:opacity .22s ease}",
  ".rotunda-modal[hidden]{display:none}",
  ".rotunda-modal.is-on{opacity:1}",
  ".rotunda-modal-card{position:relative;width:min(720px,100%);max-height:min(86vh,820px);overflow:auto;background:#f6efdf;color:#2a1e16;border:1px solid #b8924f;box-shadow:0 18px 48px rgba(0,0,0,.38);padding:26px 28px 24px;transform:translateY(10px);transition:transform .22s ease}",
  ".rotunda-modal.is-on .rotunda-modal-card{transform:none}",
  ".rotunda-modal-card:before{content:'';position:absolute;inset:7px;border:1px solid rgba(184,146,79,.55);pointer-events:none}",
  ".rotunda-modal-kicker{font:600 12px/1 Montserrat,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:#8c6c38;margin:0 0 8px}",
  ".rotunda-modal h2{font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:34px;letter-spacing:.1em;text-transform:uppercase;color:#4b3122;margin:0 0 6px;line-height:1}",
  ".rotunda-modal-sub{font:500 13px/1.5 Montserrat,sans-serif;color:#6b5140;margin:0 0 16px}",
  ".rotunda-modal ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}",
  ".rotunda-modal li{display:grid;grid-template-columns:34px 1fr;gap:12px;align-items:start;background:#efe5d0;border-left:3px solid #b8924f;padding:10px 14px 11px 10px}",
  ".rotunda-modal li i{font-style:normal;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:24px;color:#8c6c38;line-height:1.1;text-align:center}",
  ".rotunda-modal li b{display:block;font:700 14px/1.35 Montserrat,sans-serif;color:#2a1e16}",
  ".rotunda-modal li span{display:block;font:500 13px/1.5 Montserrat,sans-serif;color:#4d3a2c;margin-top:3px}",
  ".rotunda-modal-close{position:absolute;top:12px;right:12px;z-index:1;width:34px;height:34px;border:1px solid #b8924f;background:#2a1e16;color:#ead3a0;font:400 22px/1 Montserrat,sans-serif;cursor:pointer}",
  "@media (max-width:560px){.rotunda-modal-card{padding:22px 16px 18px}.rotunda-modal h2{font-size:28px}}",
].join("");

export function showRotundaCaseModal(host: HTMLElement): void {
  if (!document.getElementById("rotunda-modal-css")) {
    const st = document.createElement("style");
    st.id = "rotunda-modal-css";
    st.textContent = MODAL_CSS;
    document.head.appendChild(st);
  }
  let el = host.querySelector<HTMLElement>(".rotunda-modal");
  if (!el) {
    el = document.createElement("div");
    el.className = "rotunda-modal";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Rotunda Curiosities");
    const card = document.createElement("div");
    card.className = "rotunda-modal-card";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "rotunda-modal-close";
    close.setAttribute("aria-label", "Close");
    close.textContent = "\u00d7";
    const kicker = document.createElement("p");
    kicker.className = "rotunda-modal-kicker";
    kicker.textContent = "Rotunda Vitrine \u00b7 Curiosities, Not Artifacts";
    const h2 = document.createElement("h2");
    h2.textContent = "The Curiosities Case";
    const sub = document.createElement("p");
    sub.className = "rotunda-modal-sub";
    sub.textContent = "Seven small, slightly odd keepsakes from the history of women's goalkeeping.";
    const ol = document.createElement("ol");
    for (const c of ROTUNDA_CURIOSITIES) {
      const li = document.createElement("li");
      const n = document.createElement("i");
      n.textContent = String(c.no);
      const txt = document.createElement("div");
      const b = document.createElement("b");
      b.textContent = c.title;
      const sp = document.createElement("span");
      sp.textContent = c.story;
      txt.append(b, sp);
      li.append(n, txt);
      ol.append(li);
    }
    card.append(close, kicker, h2, sub, ol);
    el.append(card);
    host.append(el);
    const node = el;
    const hide = () => {
      node.classList.remove("is-on");
      window.setTimeout(() => { if (!node.classList.contains("is-on")) node.hidden = true; }, 240);
    };
    close.addEventListener("click", (e) => { e.stopPropagation(); hide(); });
    node.addEventListener("pointerup", (e) => e.stopPropagation());
    node.addEventListener("click", (e) => { if (e.target === node) hide(); });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !node.hidden) hide(); });
  }
  const node = el;
  node.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
  requestAnimationFrame(() => node.classList.add("is-on"));
}

/** Backwards-compatible alias for the old toast entry point. */
export const showRotundaCaseToast = showRotundaCaseModal;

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

  // ---------------------------------------------------------- curiosities
  // Seven petite "non-artifact" curiosities in two neat rows on the warm felt deck.
  const felt = new THREE.MeshStandardMaterial({ map: linenTexture("#d9c6a3"), roughness: 0.98 });
  box(VW - 0.06, 0.004, VD - 0.06, felt, 0, DECK + 0.002, 0);
  const FD = DECK + 0.004;
  const turfMat = new THREE.MeshStandardMaterial({ color: 0x4f7d3a, roughness: 0.95 });
  const turfDark = new THREE.MeshStandardMaterial({ color: 0x3f6830, roughness: 0.95 });
  const chalk = new THREE.MeshStandardMaterial({ color: 0xf7f4ea, roughness: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.18, metalness: 0.95 });
  const blackMatte = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.62 });
  const lanyardMat = new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.85 });
  const walnutBase = (g: THREE.Group, w: number, d: number, h = 0.012) => {
    box(w, h, d, walnut, 0, h / 2, 0, g);
    box(w + 0.008, 0.003, d + 0.008, brassDark, 0, 0.0015, 0, g);
  };
  const grp = (x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, FD, z);
    root.add(g);
    return g;
  };
  const BACK_Z = -0.2;
  const FRONT_Z = 0.17;
  const backX = [-0.69, -0.23, 0.23, 0.69];
  const frontX = [-0.48, 0, 0.48];

  // ---- 1. Original 1991 M&M's bag: petite brown pillow-pouch on a tiny brass easel (back row).
  {
    const g = grp(backX[0], BACK_Z);
    walnutBase(g, 0.2, 0.12);
    const bagTex = canvasTexture((c, w, h) => {
      c.fillStyle = "#5a3320";
      c.fillRect(0, 0, w, h);
      const grad = c.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, "rgba(0,0,0,.35)");
      grad.addColorStop(0.25, "rgba(255,220,170,.12)");
      grad.addColorStop(0.75, "rgba(255,220,170,.08)");
      grad.addColorStop(1, "rgba(0,0,0,.35)");
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      // crimped seals top and bottom
      c.fillStyle = "#3f2316";
      for (const y0 of [0, h - 26]) {
        c.fillRect(0, y0, w, 26);
        c.strokeStyle = "rgba(220,180,130,.35)";
        c.lineWidth = 2;
        for (let x = 4; x < w; x += 8) { c.beginPath(); c.moveTo(x, y0 + 2); c.lineTo(x, y0 + 24); c.stroke(); }
      }
      // yellow logo oval
      c.fillStyle = "#f2c230";
      c.beginPath();
      c.ellipse(w / 2, h * 0.47, w * 0.3, h * 0.2, -0.12, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#7a2a1a";
      c.lineWidth = 5;
      c.stroke();
      c.fillStyle = "#6b2a18";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "900 64px Montserrat, Arial, sans-serif";
      c.fillText("m&m's", w / 2, h * 0.47);
      c.fillStyle = "#f4e6c8";
      c.font = "700 22px Montserrat, Arial, sans-serif";
      c.fillText("MILK CHOCOLATE", w / 2, h * 0.74);
      // a few candy dots
      const cols = ["#c8332b", "#e0a526", "#3a7d44", "#d96b2b", "#3b5fa8"];
      cols.forEach((col, i) => {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(50 + i * 38, h * 0.2 + (i % 2) * 8, 13, 10, 0.3 * i, 0, Math.PI * 2);
        c.fill();
      });
    }, 256, 320);
    const bagMat = new THREE.MeshStandardMaterial({ map: bagTex, roughness: 0.55 });
    const bagSide = new THREE.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 0.6 });
    // Pillow-pouch: rounded rectangle outline, extruded thin and puffed toward the middle.
    const pw = 0.15, ph = 0.19, cr = 0.018;
    const ps = new THREE.Shape();
    ps.moveTo(-pw / 2 + cr, -ph / 2);
    ps.lineTo(pw / 2 - cr, -ph / 2);
    ps.quadraticCurveTo(pw / 2, -ph / 2, pw / 2, -ph / 2 + cr);
    ps.lineTo(pw / 2, ph / 2 - cr);
    ps.quadraticCurveTo(pw / 2, ph / 2, pw / 2 - cr, ph / 2);
    ps.lineTo(-pw / 2 + cr, ph / 2);
    ps.quadraticCurveTo(-pw / 2, ph / 2, -pw / 2, ph / 2 - cr);
    ps.lineTo(-pw / 2, -ph / 2 + cr);
    ps.quadraticCurveTo(-pw / 2, -ph / 2, -pw / 2 + cr, -ph / 2);
    const bagGeo = new THREE.ExtrudeGeometry(ps, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.004, bevelSegments: 4, curveSegments: 8 });
    bagGeo.translate(0, 0, -0.006);
    {
      const pos = bagGeo.getAttribute("position");
      const uv = bagGeo.getAttribute("uv");
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        uv.setXY(i, x / pw + 0.5, y / ph + 0.5);
        const puff = Math.max(0, 1 - (x / (pw / 2)) ** 2) * Math.max(0, 1 - (y / (ph / 2)) ** 2);
        pos.setZ(i, pos.getZ(i) * (0.35 + 1.1 * puff));
      }
      bagGeo.computeVertexNormals();
    }
    const bag = new THREE.Mesh(bagGeo, bagMat);
    bag.position.set(0, 0.03 + ph / 2, 0.006);
    bag.rotation.x = -0.14;
    g.add(bag);
    // Tiny brass easel behind the pouch.
    for (const sd of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.17, 8), brass);
      leg.position.set(sd * 0.05, 0.09, -0.03);
      leg.rotation.x = -0.18;
      g.add(leg);
    }
    const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.15, 8), brass);
    backLeg.position.set(0, 0.08, -0.06);
    backLeg.rotation.x = -0.45;
    g.add(backLeg);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.006, 0.018), brass);
    ledge.position.set(0, 0.03, 0.0);
    g.add(ledge);
  }

  // ---- 2. 1999 Rose Bowl goal-line turf strip with chalk line and brass marker arrow.
  {
    const g = grp(backX[1], BACK_Z);
    walnutBase(g, 0.3, 0.17, 0.008);
    box(0.28, 0.014, 0.15, turfMat, 0, 0.015, 0, g);
    for (let i = 0; i < 5; i++) box(0.28, 0.0008, 0.012, turfDark, 0, 0.0222, -0.06 + i * 0.03, g);
    // chalk goal line running across the strip
    box(0.28, 0.0015, 0.012, chalk, 0, 0.0225, 0.035, g);
    // tiny brass marker arrow pointing to where Scurry stepped forward (well off the line)
    const arrow = new THREE.Group();
    arrow.position.set(0.03, 0.0235, -0.035);
    g.add(arrow);
    box(0.006, 0.003, 0.04, brass, 0, 0, 0.012, arrow);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.02, 3), brass);
    head.rotation.x = Math.PI / 2;
    head.rotation.y = Math.PI / 3;
    head.position.set(0, 0, -0.016);
    arrow.add(head);
  }

  // ---- 3. 2012 Old Trafford referee's whistle with coiled black lanyard on a small riser.
  {
    const g = grp(backX[2], BACK_Z);
    walnutBase(g, 0.22, 0.16, 0.008);
    cyl(0.07, 0.075, 0.022, velvet, 0, 0.019, 0, 36, g);
    cyl(0.072, 0.072, 0.003, brassDark, 0, 0.009, 0, 36, g);
    const top = 0.03;
    // coiled lanyard: flattened black torus loops
    for (let i = 0; i < 3; i++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.04 - i * 0.004, 0.0032, 8, 40), lanyardMat);
      loop.rotation.x = Math.PI / 2;
      loop.scale.y = 0.8;
      loop.position.set(-0.012, top + 0.003 + i * 0.005, 0.012);
      g.add(loop);
    }
    // whistle body: barrel + mouthpiece, lying on the coil
    const wy = top + 0.05;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.066, 24), chrome);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.014, wy, -0.005);
    g.add(barrel);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.026, 20, 14), chrome);
    ball.position.set(-0.019, wy, -0.005);
    g.add(ball);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.032), chrome);
    mouth.position.set(0.07, wy - 0.005, -0.005);
    g.add(mouth);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.024), blackMatte);
    slot.position.set(0.022, wy + 0.025, -0.005);
    g.add(slot);
    const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0022, 8, 20), chrome);
    ringL.position.set(-0.048, wy, -0.005);
    g.add(ringL);
  }

  // ---- 4. Tiny specimen jar of 2015 Canada crumb-rubber turf pellets.
  {
    const g = grp(backX[3], BACK_Z);
    walnutBase(g, 0.14, 0.14, 0.008);
    const pellet = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.95 });
    cyl(0.044, 0.044, 0.07, pellet, 0, 0.043, 0, 32, g);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const dot = new THREE.SphereGeometry(0.0042, 6, 5);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2;
      const rr = Math.sqrt(rnd()) * 0.041;
      const m = new THREE.Mesh(dot, rnd() < 0.2 ? new THREE.MeshStandardMaterial({ color: 0x2e2e30, roughness: 0.9 }) : pellet);
      m.position.set(Math.cos(a) * rr, 0.079 + rnd() * 0.004, Math.sin(a) * rr);
      m.scale.y = 0.7;
      g.add(m);
    }
    const jarGlass = new THREE.MeshPhysicalMaterial({ color: 0xe4f1f2, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 36, 1, true), jarGlass);
    jar.position.y = 0.063;
    jar.renderOrder = 4;
    g.add(jar);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 36), jarGlass);
    bottom.position.y = 0.011;
    g.add(bottom);
    // cork lid with a thin brass band
    cyl(0.047, 0.052, 0.024, new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.9 }), 0, 0.13, 0, 32, g);
    cyl(0.0525, 0.0525, 0.006, brass, 0, 0.121, 0, 32, g);
  }

  // ---- 5. The "1-Millimeter" goal-line model (2023): mini ball overhanging the line by a sliver.
  {
    const g = grp(frontX[0], FRONT_Z);
    walnutBase(g, 0.28, 0.19, 0.008);
    box(0.26, 0.012, 0.17, turfMat, 0, 0.014, 0, g);
    // goal line near the back edge; the "goal" is behind it (-z)
    const lineZ = -0.035;
    const lineW = 0.014;
    box(0.26, 0.0015, lineW, chalk, 0, 0.0205, lineZ, g);
    const R = 0.034;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 22), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.5 }));
    // ball centre just in front of the line's back edge, so its rear overhangs by a sliver
    ball.position.set(-0.02, 0.02 + R, lineZ - lineW / 2 + R - 0.004);
    ball.rotation.set(0.4, 0.9, 0);
    g.add(ball);
    // tiny brass magnifier beside the line
    const mg = new THREE.Group();
    mg.position.set(0.075, 0.024, -0.04);
    g.add(mg);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 8, 28), brass);
    rim.rotation.x = Math.PI / 2;
    mg.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 24), new THREE.MeshPhysicalMaterial({ color: 0xe8f3f4, transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }));
    lens.rotation.x = -Math.PI / 2;
    mg.add(lens);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.04, 8), brassDark);
    handle.rotation.x = Math.PI / 2;
    handle.rotation.y = -0.6;
    handle.position.set(0.018, 0, 0.03);
    mg.add(handle);
  }

  // ---- 6. Blank 1996 Atlanta Olympics VHS tape with a white paper label.
  {
    const g = grp(frontX[1], FRONT_Z);
    walnutBase(g, 0.28, 0.18, 0.008);
    const label = canvasTexture((c, w, h) => {
      c.fillStyle = "#f5f1e6";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#b9ad93";
      c.lineWidth = 4;
      c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = "#2b6cb0";
      c.fillRect(14, 14, w - 28, 10);
      c.fillStyle = "#c0392b";
      c.fillRect(14, 26, w - 28, 6);
      c.fillStyle = "#1d1d22";
      c.textAlign = "center";
      c.font = "800 40px Montserrat, Arial, sans-serif";
      c.fillText("NBC LIVE:", w / 2, 86);
      c.font = "800 34px Montserrat, Arial, sans-serif";
      c.fillText("1996 GOLD MEDAL", w / 2, 128);
      c.fillText("MATCH", w / 2, 166);
      c.strokeStyle = "#8a8274";
      c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(40, 196 + i * 20); c.lineTo(w - 40, 196 + i * 20); c.stroke(); }
    }, 384, 256);
    const vhs = new THREE.Group();
    vhs.rotation.y = -0.18;
    g.add(vhs);
    box(0.25, 0.034, 0.145, blackMatte, 0, 0.008 + 0.017, 0, vhs);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.118), new THREE.MeshStandardMaterial({ map: label, roughness: 0.85 }));
    top.rotation.x = -Math.PI / 2;
    top.position.set(-0.012, 0.008 + 0.0345, 0);
    vhs.add(top);
    // spine label on the front edge
    const spine = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.018), new THREE.MeshStandardMaterial({ color: 0xf5f1e6, roughness: 0.85 }));
    spine.position.set(-0.012, 0.008 + 0.017, 0.0728);
    vhs.add(spine);
    // two reel windows
    for (const sd of [-1, 1]) {
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.002, 20), new THREE.MeshStandardMaterial({ color: 0x3a3733, roughness: 0.4 }));
      reel.position.set(-0.012 + sd * 0.055, 0.008 + 0.0352, 0);
      reel.visible = false;
      vhs.add(reel);
    }
  }

  // ---- 7. The "allegedly-thrown" Euro 2025 water bottle with taped penalty notes.
  {
    const g = grp(frontX[2], FRONT_Z);
    walnutBase(g, 0.16, 0.14, 0.008);
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.35, transparent: true, opacity: 0.92 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.17, 28), bottleMat);
    body.scale.z = 0.8;
    body.position.y = 0.008 + 0.085;
    g.add(body);
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.036, 0.03, 28), bottleMat);
    shoulder.scale.z = 0.8;
    shoulder.position.y = 0.008 + 0.185;
    g.add(shoulder);
    cyl(0.017, 0.017, 0.02, new THREE.MeshStandardMaterial({ color: 0x2f4a6a, roughness: 0.5 }), 0, 0.008 + 0.208, 0, 20, g);
    const spout = cyl(0.007, 0.009, 0.018, new THREE.MeshStandardMaterial({ color: 0x24384f, roughness: 0.5 }), 0, 0.008 + 0.226, 0, 16, g);
    void spout;
    // crinkled white tape strip wrapped around the body, with scribbled penalty notes
    const tapeTex = canvasTexture((c, w, h) => {
      c.fillStyle = "#f4f1e8";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "rgba(180,170,150,.35)";
      for (let i = 0; i < 14; i++) {
        c.beginPath();
        c.moveTo((i * 37) % w, 0);
        c.lineTo(((i * 37) % w) + 10, h);
        c.lineTo(((i * 37) % w) + 16, h);
        c.lineTo(((i * 37) % w) + 6, 0);
        c.fill();
      }
      c.strokeStyle = "#26324a";
      c.lineWidth = 3;
      let s = 3;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let row = 0; row < 4; row++) {
        const y = 22 + row * 26;
        c.beginPath();
        c.moveTo(12, y);
        for (let x = 12; x < w - 12; x += 9) c.lineTo(x, y + (rnd() - 0.5) * 12);
        c.stroke();
      }
    }, 256, 128);
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0415, 0.075, 28, 1, true), new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.9, side: THREE.DoubleSide }));
    tape.scale.z = 0.8;
    tape.position.y = 0.008 + 0.085;
    g.add(tape);
  }

  // Delicate low-profile placards: back row just in front of its curiosities, front row along the front edge.
  ROTUNDA_CURIOSITIES.slice(0, 4).forEach((c, i) => placard(c.placard, backX[i], -0.035));
  ROTUNDA_CURIOSITIES.slice(4).forEach((c, i) => placard(c.placard, frontX[i], 0.385));

  // Collision: oriented box matching the table footprint plus a small margin.
  // visitorKeepOut: the walking museum visitors (visitors.ts) steer around this footprint too.
  d.obstacles.push({ x: C.x, z: C.z, hx: W / 2 + 0.08, hz: D / 2 + 0.08, yaw, visitorKeepOut: true });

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
    if (ray.intersectObject(hit, false).length) showRotundaCaseModal(d.root);
  }, true);
}
