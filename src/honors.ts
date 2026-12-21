import honorsData from "./data/honors.json";
import { flagImage } from "./data";
import { isOverlayOpen } from "./overlay";

type Honor = { award: string; year: number; event: string };
type HonorKeeper = { name: string; nation: string; honors: Honor[] };

export const HONOR_KEEPERS = (honorsData as { keepers: HonorKeeper[] }).keepers;
const NATION_FLAGS: Record<string, string> = {
  China: "cn",
  USA: "us",
  Germany: "de",
  Sweden: "se",
  Norway: "no",
  Japan: "jp",
  England: "gb-eng",
  Netherlands: "nl",
  France: "fr",
  Chile: "cl",
};

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;

export function isHonorOpen(): boolean {
  return open;
}

function nameEl(k: HonorKeeper): HTMLElement {
  const s = document.createElement("span");
  s.className = "honor-name";
  s.textContent = k.name;
  return s;
}

function flagEl(k: HonorKeeper): HTMLElement {
  const wrap = document.createElement("span");
  wrap.className = "honor-nation";
  const code = NATION_FLAGS[k.nation];
  if (code) wrap.append(flagImage(code));
  wrap.append(document.createTextNode(k.nation));
  return wrap;
}

export function mountHonorOverlay(parent: HTMLElement): void {
  root = document.createElement("div");
  root.className = "overlay map-overlay honor-overlay";
  root.hidden = true;
  const sheet = document.createElement("div");
  sheet.className = "map-sheet honor-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "honor-title");

  const head = document.createElement("div");
  head.className = "map-sheet-head";
  const hd = document.createElement("div");
  hd.innerHTML = '<h2 id="honor-title">Honor Roll</h2><p>Every goalkeeper who won the World Cup Golden Glove, was named to a World Cup All-Star Team, or was named FIFA Best Goalkeeper.</p>';
  head.append(hd);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Close";
  close.addEventListener("click", () => closeHonors());
  head.append(close);

  const body = document.createElement("div");
  body.className = "honor-body";

  const byKeeper = document.createElement("section");
  byKeeper.className = "honor-keepers";
  byKeeper.innerHTML = "<h3>By goalkeeper</h3>";
  const grid = document.createElement("div");
  grid.className = "honor-grid";
  for (const k of HONOR_KEEPERS) {
    const card = document.createElement("article");
    card.className = "honor-card";
    const top = document.createElement("div");
    top.className = "honor-card-head";
    top.append(nameEl(k), flagEl(k));
    const ul = document.createElement("ul");
    for (const h of [...k.honors].sort((a, b) => a.year - b.year)) {
      const li = document.createElement("li");
      const y = document.createElement("span");
      y.className = "honor-year";
      y.textContent = String(h.year);
      li.append(y, document.createTextNode(" " + h.award));
      ul.append(li);
    }
    card.append(top, ul);
    grid.append(card);
  }
  byKeeper.append(grid);

  body.append(byKeeper);
  sheet.append(head, body);
  root.append(sheet);
  parent.append(root);

  root.addEventListener("click", (event) => {
    if (event.target === root) closeHonors();
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && open && !isOverlayOpen()) {
        event.preventDefault();
        closeHonors();
      }
    },
    true,
  );
}

export function openHonors(): void {
  if (!root || open) return;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  root.hidden = false;
  document.body.classList.add("overlay-open");
  (root.querySelector(".close") as HTMLButtonElement | null)?.focus();
}

export function closeHonors(): void {
  if (!root || !open) return;
  open = false;
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  lastFocus?.focus?.();
}
