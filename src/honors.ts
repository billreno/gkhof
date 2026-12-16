import honorsData from "./data/honors.json";
import { data, flagImage } from "./data";
import { isOverlayOpen, openKeeper } from "./overlay";

type Honor = { award: string; year: number; event: string };
type HonorKeeper = { name: string; nation: string; honors: Honor[] };

const KEEPERS = (honorsData as { keepers: HonorKeeper[] }).keepers;
const AWARDS = ["Golden Glove", "World Cup All-Star Team", "FIFA Best Goalkeeper"];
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

function inducteeYear(name: string): number | null {
  const k = data.inductees.find((item) => item.name === name);
  return k ? k.year : null;
}

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;

export function isHonorOpen(): boolean {
  return open;
}

function nameEl(k: HonorKeeper): HTMLElement {
  const year = inducteeYear(k.name);
  if (year === null) {
    const s = document.createElement("span");
    s.className = "honor-name";
    s.textContent = k.name;
    return s;
  }
  const b = document.createElement("button");
  b.type = "button";
  b.className = "honor-name honor-link";
  b.textContent = k.name;
  b.title = "Open her Hall of Fame card";
  b.addEventListener("click", () => {
    closeHonors();
    openKeeper(year);
  });
  return b;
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
  hd.innerHTML = '<h2 id="honor-title">Honor Roll</h2><p>Every goalkeeper who won the World Cup Golden Glove, was named to a World Cup All-Star Team, or was named FIFA Best Goalkeeper. Names in orange are Hall of Fame inductees; choose one to open her card.</p>';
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
  for (const k of KEEPERS) {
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

  const byAward = document.createElement("section");
  byAward.className = "honor-awards";
  byAward.innerHTML = "<h3>By award</h3>";
  const cols = document.createElement("div");
  cols.className = "honor-cols";
  for (const award of AWARDS) {
    const col = document.createElement("div");
    col.className = "honor-col";
    const h = document.createElement("h4");
    h.textContent = award;
    col.append(h);
    const rows: { year: number; k: HonorKeeper }[] = [];
    for (const k of KEEPERS) for (const x of k.honors) if (x.award === award) rows.push({ year: x.year, k });
    rows.sort((a, b) => a.year - b.year);
    const ul = document.createElement("ul");
    for (const r of rows) {
      const li = document.createElement("li");
      const y = document.createElement("span");
      y.className = "honor-year";
      y.textContent = String(r.year);
      li.append(y, nameEl(r.k), flagEl(r.k));
      ul.append(li);
    }
    col.append(ul);
    cols.append(col);
  }
  byAward.append(cols);

  body.append(byKeeper, byAward);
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
