// "Today's Stars": opened from the Research Library computer workstations, where
// visitors browse all 12 active goalkeepers with upgraded editorial action shots.
import raw from "./data/future_hof.json";
import { makeModal, type Modal } from "./modal";

export type Star = {
  order: number;
  name: string;
  country: string;
  code: string;
  birthYear: number;
  seniorSpan: string;
  status: string;
  headline: string;
  bio: string;
};

export const STARS = (raw as Star[]).slice().sort((a, b) => a.order - b.order);

const BASE = import.meta.env.BASE_URL;

export function starSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function starArtUrl(name: string): string {
  return `${BASE}art/stars/${starSlug(name)}.jpg`;
}

let modal: Modal | null = null;
let pick: (i: number) => void = () => {};
let currentIndex = 0;

export function isStarsOpen(): boolean {
  return modal?.isOpen() ?? false;
}

export function openStars(index = 0): void {
  if (!modal) return;
  pick(index);
  modal.open();
}

export function mountStarsOverlay(parent: HTMLElement): void {
  modal = makeModal(
    parent,
    "stars",
    "Today's Stars",
    "Active goalkeepers of today whose careers could one day earn a place in the Hall.",
    "stars-overlay",
  );

  const layout = document.createElement("div");
  layout.className = "stars-layout";

  const list = document.createElement("ul");
  list.className = "stars-list";

  const detail = document.createElement("article");
  detail.className = "stars-detail";
  detail.setAttribute("aria-live", "polite");

  const buttons: HTMLButtonElement[] = [];
  STARS.forEach((s, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";

    const thumb = document.createElement("img");
    thumb.className = "stars-thumb";
    thumb.src = starArtUrl(s.name);
    thumb.alt = "";
    thumb.loading = "lazy";

    const meta = document.createElement("span");
    meta.className = "stars-item-meta";
    const nameEl = document.createElement("span");
    nameEl.className = "stars-name";
    nameEl.textContent = s.name;
    const codeEl = document.createElement("span");
    codeEl.className = "stars-code";
    codeEl.textContent = s.country;
    meta.append(nameEl, codeEl);

    b.append(thumb, meta);
    b.addEventListener("click", () => pick(i));
    li.append(b);
    list.append(li);
    buttons.push(b);
  });

  const nextPrompt = document.createElement("li");
  nextPrompt.className = "stars-next";
  nextPrompt.textContent = "Who's next?";
  list.append(nextPrompt);

  pick = (i: number) => {
    const idx = ((i % STARS.length) + STARS.length) % STARS.length;
    currentIndex = idx;
    const s = STARS[idx];
    buttons.forEach((b, j) => {
      b.classList.toggle("is-active", j === idx);
      if (j === idx) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
    buttons[idx]?.scrollIntoView({ block: "nearest", behavior: "smooth" });

    detail.textContent = "";

    const stage = document.createElement("div");
    stage.className = "stars-stage";

    const frame = document.createElement("figure");
    frame.className = "stars-art-frame";
    const img = document.createElement("img");
    img.className = "stars-art-img";
    img.src = starArtUrl(s.name);
    img.alt = `Action illustration of ${s.name} (${s.country})`;
    frame.append(img);

    const copy = document.createElement("div");
    copy.className = "stars-copy";

    const kick = document.createElement("p");
    kick.className = "foundations-years";
    kick.textContent = `${s.country} · ${s.status === "retired" ? "Retired" : "Active"}`;

    const h = document.createElement("h3");
    h.textContent = s.name;

    const head = document.createElement("p");
    head.className = "stars-headline";
    head.textContent = s.headline;

    const dl = document.createElement("dl");
    dl.className = "stars-facts";
    const fact = (k: string, v: string) => {
      const d = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      d.append(dt, dd);
      dl.append(d);
    };
    fact("Country", s.country);
    fact("Born", String(s.birthYear));
    fact("Senior career", s.seniorSpan);

    const bio = document.createElement("p");
    bio.className = "stars-bio";
    bio.textContent = s.bio;

    const nav = document.createElement("div");
    nav.className = "stars-nav";
    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "btn";
    prev.textContent = "← Previous";
    prev.addEventListener("click", () => pick(idx - 1));

    const count = document.createElement("span");
    count.textContent = `${idx + 1} of ${STARS.length}`;

    const nx = document.createElement("button");
    nx.type = "button";
    nx.className = "btn";
    nx.textContent = "Next →";
    nx.addEventListener("click", () => pick(idx + 1));

    nav.append(prev, count, nx);
    copy.append(kick, h, head, dl, bio, nav);
    stage.append(frame, copy);
    detail.append(stage);
  };

  window.addEventListener("keydown", (e) => {
    if (!isStarsOpen()) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      pick(currentIndex - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      pick(currentIndex + 1);
    }
  });

  layout.append(list, detail);
  modal.body.append(layout);
  pick(0);
}
