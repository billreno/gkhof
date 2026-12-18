// Close-reading inspection overlay for the Research Library set-piece chalkboards.
import { makeModal, type Modal } from "./modal";

let modal: Modal | null = null;
let img: HTMLImageElement | null = null;
let tabs: HTMLButtonElement[] = [];
let sources: (() => string)[] = [];
let current = 0;

export function isChalkboardInspectOpen(): boolean {
  return modal?.isOpen() ?? false;
}

function show(i: number) {
  current = i;
  if (img && sources[i]) img.src = sources[i]();
  tabs.forEach((t, k) => t.classList.toggle("is-active", k === i));
}

export function openChalkboardInspect(board = 0): void {
  if (!modal) return;
  show(board);
  modal.open();
}

export function mountChalkboardInspect(parent: HTMLElement, canvases: HTMLCanvasElement[]): void {
  sources = canvases.map((c) => () => c.toDataURL("image/jpeg", 0.92));
  modal = makeModal(parent, "chalkboard", "Set-Piece Chalkboards", "Research Library · Goalkeeper tactical studies", "chalkboard-overlay");
  const bar = document.createElement("div");
  bar.className = "chalkboard-tabs";
  ["Fig. 01 · Free-Kick Wall Geometry", "Fig. 02 · Angle Reduction & Set-Piece Arcs"].forEach((label, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chalkboard-tab";
    b.textContent = label;
    b.addEventListener("click", () => show(i));
    tabs.push(b);
    bar.append(b);
  });
  img = document.createElement("img");
  img.className = "chalkboard-img";
  img.alt = "Research Library set-piece chalkboard";
  modal.body.append(bar, img);
  void current;
}
