import { data, cardFile, findKeeper, flagImage, stat, type Inductee } from "./data";

let open = false;
let showingBack = false;
let current: Inductee | null = null;
let root: HTMLElement | null = null;
let lastFocus: HTMLElement | null = null;

export function isOverlayOpen(): boolean {
  return open;
}

export function mountOverlay(parent: HTMLElement): void {
  root = document.createElement("div");
  root.className = "overlay";
  root.hidden = true;
  root.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="ov-name">
      <div class="sheet-card">
        <img class="ov-img" alt="" />
        <div class="sheet-card-actions">
          <button type="button" class="btn" data-flip>Show back</button>
        </div>
      </div>
      <div class="sheet-copy">
        <button type="button" class="close" data-close aria-label="Close">Close</button>
        <p class="kicker ov-year"></p>
        <h2 id="ov-name"></h2>
        <p class="ov-country"></p>
        <p class="ov-note" hidden></p>
        <dl class="stats">
          <div><dt>Caps</dt><dd class="ov-caps"></dd></div>
          <div><dt>WCT</dt><dd class="ov-wct"></dd></div>
        </dl>
        <p class="ov-acc"></p>
        <p class="ov-bio"></p>
        <p class="ov-link"></p>
      </div>
    </div>
  `;
  parent.append(root);
  root.addEventListener("click", (event) => {
    if (event.target === root) closeKeeper();
  });
  root.querySelector("[data-close]")!.addEventListener("click", closeKeeper);
  root.querySelector("[data-flip]")!.addEventListener("click", () => {
    showingBack = !showingBack;
    paintImage();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeKeeper();
    }
  });
}

export function openKeeper(year: number): void {
  const keeper = findKeeper(year);
  if (!keeper || !root) return;
  current = keeper;
  showingBack = false;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.exitPointerLock();
  root.hidden = false;
  document.body.classList.add("overlay-open");

  const img = root.querySelector(".ov-img") as HTMLImageElement;
  img.alt = `${keeper.name}, ${keeper.year} Hall of Fame card`;
  root.querySelector(".ov-year")!.textContent = String(keeper.year);
  root.querySelector("#ov-name")!.textContent = keeper.name;
  const country = root.querySelector(".ov-country")!;
  country.textContent = "";
  country.append(flagImage(data.countries[keeper.country].flag), document.createTextNode(" " + keeper.country));

  const note = root.querySelector(".ov-note") as HTMLElement;
  if (keeper.cardStatus === "placeholder") {
    note.hidden = false;
    note.textContent =
      "Placeholder card for review. The portrait follows an existing card and is recolored.";
  } else {
    note.hidden = true;
    note.textContent = "";
  }

  root.querySelector(".ov-caps")!.textContent = stat(keeper.caps, keeper.estimate);
  const wct = root.querySelector(".ov-wct")!;
  wct.textContent = stat(keeper.wct, keeper.estimate);
  root.querySelector(".ov-acc")!.textContent = keeper.accomplishments;
  root.querySelector(".ov-bio")!.textContent = keeper.bio;

  const linkP = root.querySelector(".ov-link")!;
  linkP.textContent = "";
  const a = document.createElement("a");
  a.href = keeper.bioUrl;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = "Full bio";
  linkP.append(a);

  paintImage();
  (root.querySelector("[data-close]") as HTMLButtonElement).focus();
}

function paintImage(): void {
  if (!root || !current) return;
  const img = root.querySelector(".ov-img") as HTMLImageElement;
  img.src = cardFile(current.year, showingBack);
  const flip = root.querySelector("[data-flip]") as HTMLButtonElement;
  flip.textContent = showingBack ? "Show front" : "Show back";
}

export function closeKeeper(): void {
  if (!root) return;
  open = false;
  current = null;
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  lastFocus?.focus();
}
