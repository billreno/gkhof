// 2023 USA–Sweden goal-line technology display for the rotunda vitrine.
// Screen: the actual broadcast graphic, published by UOL on 6 August 2023.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type V = [number, number, number];

export function buildGoalLineMonitor(g: THREE.Group): void {
  g.name = "rotundaGoalLineMonitor";
  let seed = 374;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    draw(cv.getContext("2d")!, w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const woodMap = tex(512, 512, (c, w, h) => {
    c.fillStyle = "#60402b"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) {
      const y = rnd() * h;
      c.strokeStyle = rnd() < .55 ? "rgba(30,17,10,.25)" : "rgba(174,124,78,.22)";
      c.lineWidth = .5 + rnd() * 2;
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const yy = y + Math.sin(x * .012 + i * .3) * 3 + Math.sin(x * .031 + i) * 1.2;
        if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
      }
      c.stroke();
    }
  });
  const brushMap = tex(256, 256, (c, w, h) => {
    c.fillStyle = "#c8c8c8"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const n = 150 + Math.floor(rnd() * 100);
      c.fillStyle = "rgb(" + n + "," + n + "," + n + ")";
      c.fillRect(0, rnd() * h, w, .5 + rnd());
    }
  });
  brushMap.colorSpace = THREE.NoColorSpace;
  const walnut = new THREE.MeshStandardMaterial({ map: woodMap, color: 0xb9a08c, roughness: .48 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xa98240, roughness: .38, metalness: .82, roughnessMap: brushMap });
  const brassDark = new THREE.MeshStandardMaterial({ color: 0x705024, roughness: .4, metalness: .72 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x202426, roughness: .48, metalness: .15 });

  const add = (name: string, geo: THREE.BufferGeometry, m: THREE.Material, p: V, parent: THREE.Object3D = g) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = name;
    mesh.position.set(...p);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const slab = (name: string, w: number, h: number, d: number, m: THREE.Material, x: number, bottom: number, z: number, parent: THREE.Object3D = g, r = .002) =>
    add(name, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 3, h / 3, d / 3)), m, [x, bottom + h / 2, z], parent);
  const rod = (name: string, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
    const dir = b.clone().sub(a);
    const mesh = add(name, new THREE.CylinderGeometry(r, r, dir.length(), 24), m, a.clone().add(b).multiplyScalar(.5).toArray() as V);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  };

  // Stacked walnut and brass base. Each layer overlaps the next internally;
  // exposed faces are separated in both height and width.
  slab("goalLineBaseBottom", .304, .014, .204, walnut, 0, .0003, 0);
  slab("goalLineBaseBrass", .292, .003, .192, brassDark, 0, .0138, 0, g, .0008);
  slab("goalLineBaseTop", .284, .018, .184, walnut, 0, .0163, 0);
  const T = .0343;

  const screenMap = new THREE.TextureLoader().load(import.meta.env.BASE_URL + "art/rotunda-2023-goal-line.webp");
  screenMap.colorSpace = THREE.SRGBColorSpace;
  screenMap.anisotropy = 8;

  const screenW = .240;
  const screenH = screenW * 717 / 1275;
  const monitorW = screenW + .016;
  const monitorH = screenH + .018;
  const monitor = new THREE.Group();
  monitor.name = "goalLineMonitor";
  monitor.position.set(0, .137, -.032);
  monitor.rotation.set(-.30, 0, 0);
  g.add(monitor);

  add("goalLineBezel", new RoundedBoxGeometry(monitorW, monitorH, .014, 3, .003), dark, [0, 0, 0], monitor);
  add("goalLineRearShell", new RoundedBoxGeometry(monitorW - .014, monitorH - .014, .008, 3, .002), brassDark, [0, 0, -.010], monitor);
  // The bezel front is at z = .007; keep the screen 1.2 mm in front of it.
  const screen = add("goalLineScreen", new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: screenMap, toneMapped: false }), [0, .001, .0082], monitor);
  screen.castShadow = false;
  screen.receiveShadow = false;
  const led = add("goalLineLed", new THREE.SphereGeometry(.0012, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffdf9e }), [monitorW / 2 - .012, -monitorH / 2 + .0045, .0072], monitor);
  led.castShadow = false;

  // Centered brass support, terminating inside the rear shell.
  slab("goalLineStandFoot", .112, .006, .072, brassDark, 0, T - .0005, -.032);
  monitor.updateMatrix();
  const mount = new THREE.Vector3(0, -.025, -.011).applyMatrix4(monitor.matrix);
  add("goalLineMount", new RoundedBoxGeometry(.052, .032, .008, 3, .002), brass, [0, -.025, -.015], monitor);
  rod("goalLineStand", new THREE.Vector3(0, T + .003, -.032), mount, .0065, brass);
  const rear = new THREE.Vector3(0, -.035, -.014).applyMatrix4(monitor.matrix);
  rod("goalLineRearBrace", new THREE.Vector3(0, T + .003, -.064), rear, .0035, brassDark);

  // Centered brass plaque in front of the monitor.
  const plaqueMap = tex(1024, 192, (c, w, h) => {
    c.fillStyle = "#c2a268"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#806333"; c.lineWidth = 5;
    c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = "#302419"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "600 88px Montserrat, Arial, sans-serif";
    c.fillText("USA v SWEDEN · 2023", w / 2, h / 2 + 3, w - 80);
  });
  slab("goalLinePlaqueBody", .150, .004, .034, brassDark, 0, T - .0005, .062, g, .001);
  const plaqueFace = add("goalLinePlaqueFace", new THREE.PlaneGeometry(.144, .028),
    new THREE.MeshStandardMaterial({ map: plaqueMap, roughness: .48, metalness: .15 }), [0, T + .0047, .062]);
  plaqueFace.rotation.x = -Math.PI / 2;
  plaqueFace.castShadow = false;
}
