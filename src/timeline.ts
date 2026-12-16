import { cardFile, data, inductees, stat } from "./data";
import { openKeeper } from "./overlay";

export function mountTimeline(root: HTMLElement): void {
  const page = document.createElement("div");
  page.className = "page";
  const head = document.createElement("div");
  head.className = "page-head";
  head.innerHTML = `<h1>Timeline</h1><p>One inductee a year, from Annie Hastie in 1990 to Hedvig Lindahl in 2025.</p>`;
  const rail = document.createElement("div");
  rail.className = "rail";
  for (const keeper of inductees) {
    const stop = document.createElement("button");
    stop.type = "button";
    stop.className = "stop";
    const img = document.createElement("img");
    img.src = cardFile(keeper.year);
    img.alt = "";
    img.loading = "lazy";
    const year = document.createElement("span");
    year.className = "stop-year";
    year.textContent = String(keeper.year);
    const name = document.createElement("strong");
    name.textContent = keeper.name;
    const sub = document.createElement("span");
    sub.className = "stop-sub";
    sub.textContent = `${keeper.country} · Caps ${stat(keeper.caps, keeper.estimate)} · WCT ${stat(keeper.wct, keeper.estimate)}`;
    const acc = document.createElement("span");
    acc.className = "stop-acc";
    acc.textContent = keeper.accomplishments;
    stop.append(img, year, name, sub, acc);
    stop.addEventListener("click", () => openKeeper(keeper.year));
    rail.append(stop);
  }
  const note = document.createElement("p");
  note.className = "fine";
  note.textContent = data.wct + " An asterisk marks an estimate. A dash means the figure was not recorded.";
  page.append(head, rail, note);
  root.append(page);
}
