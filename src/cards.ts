import {
  ERAS,
  cardFile,
  countryNames,
  data,
  eraLabel,
  eraOf,
  flagImage,
  inductees,
  stat,
  type Era,
  type Inductee,
} from "./data";
import { openKeeper } from "./overlay";

type SortKey = "year" | "name" | "country" | "caps" | "wct";

export function mountCards(root: HTMLElement): void {
  const page = document.createElement("div");
  page.className = "page";
  page.innerHTML = `
    <div class="page-head">
      <h1>Cards</h1>
      <p>Flip a card for the back. Caps and WCT marked with * are estimates. Annie Hastie has no recorded caps.</p>
    </div>
    <div class="filters">
      <label>Country <select data-country><option value="">All</option></select></label>
      <label>Era <select data-era><option value="">All</option></select></label>
      <label>Sort <select data-sort>
        <option value="year">Induction year</option>
        <option value="name">Name</option>
        <option value="country">Country</option>
        <option value="caps">Caps</option>
        <option value="wct">WCT</option>
      </select></label>
    </div>
    <div class="grid" data-grid></div>
    <p class="empty" data-empty hidden>No keepers match.</p>
  `;
  root.append(page);

  const country = page.querySelector("[data-country]") as HTMLSelectElement;
  for (const name of countryNames()) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    country.append(opt);
  }
  const era = page.querySelector("[data-era]") as HTMLSelectElement;
  for (const name of ERAS) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = eraLabel(name);
    era.append(opt);
  }
  const sort = page.querySelector("[data-sort]") as HTMLSelectElement;
  const grid = page.querySelector("[data-grid]") as HTMLElement;
  const empty = page.querySelector("[data-empty]") as HTMLElement;

  const draw = () => {
    const list = inductees.filter((k) => {
      if (country.value && k.country !== country.value) return false;
      if (era.value && eraOf(k.year) !== (era.value as Era)) return false;
      return true;
    });
    list.sort((a, b) => compare(a, b, sort.value as SortKey));
    grid.textContent = "";
    empty.hidden = list.length > 0;
    for (const keeper of list) grid.append(card(keeper));
  };
  country.addEventListener("change", draw);
  era.addEventListener("change", draw);
  sort.addEventListener("change", draw);
  draw();
}

function compare(a: Inductee, b: Inductee, key: SortKey): number {
  if (key === "name") return a.name.localeCompare(b.name);
  if (key === "country") return a.country.localeCompare(b.country) || a.year - b.year;
  if (key === "caps") return (a.caps ?? -1) - (b.caps ?? -1);
  if (key === "wct") return (a.wct ?? -1) - (b.wct ?? -1);
  return a.year - b.year;
}

function card(keeper: Inductee): HTMLElement {
  const item = document.createElement("article");
  item.className = "keeper-card";

  const flip = document.createElement("button");
  flip.type = "button";
  flip.className = "flip";
  flip.setAttribute("aria-pressed", "false");
  flip.setAttribute("aria-label", `Flip ${keeper.name}'s card`);
  const inner = document.createElement("span");
  inner.className = "flip-inner";
  const front = document.createElement("img");
  front.src = cardFile(keeper.year);
  front.alt = `${keeper.name} card front, ${keeper.year}`;
  front.loading = "lazy";
  const back = document.createElement("img");
  back.src = cardFile(keeper.year, true);
  back.alt = "";
  back.className = "back";
  back.loading = "lazy";
  inner.append(front, back);
  flip.append(inner);
  flip.addEventListener("click", () => {
    const on = flip.classList.toggle("is-back");
    flip.setAttribute("aria-pressed", on ? "true" : "false");
    back.alt = on ? `${keeper.name} card back` : "";
  });

  const meta = document.createElement("div");
  meta.className = "meta";
  const title = document.createElement("h2");
  title.textContent = keeper.name;
  const place = document.createElement("p");
  place.className = "place";
  place.append(
    flagImage(data.countries[keeper.country].flag),
    document.createTextNode(` ${keeper.country} · ${keeper.year}`),
  );
  const line = document.createElement("p");
  line.className = "nums";
  line.textContent = `Caps ${stat(keeper.caps, keeper.estimate)} · WCT ${stat(keeper.wct, keeper.estimate)}`;
  const acc = document.createElement("p");
  acc.className = "acc";
  acc.textContent = keeper.accomplishments;
  const row = document.createElement("p");
  row.className = "meta-actions";
  const open = document.createElement("button");
  open.type = "button";
  open.className = "text-btn";
  open.textContent = "Read bio";
  open.addEventListener("click", () => openKeeper(keeper.year));
  const link = document.createElement("a");
  link.href = keeper.bioUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "Full bio";
  row.append(open, link);
  if (keeper.cardStatus === "placeholder") {
    const tag = document.createElement("p");
    tag.className = "tag";
    tag.textContent = "Placeholder for review";
    meta.append(title, place, line, acc, tag, row);
  } else {
    meta.append(title, place, line, acc, row);
  }
  item.append(flip, meta);
  return item;
}

