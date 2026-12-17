// "Today's Stars": the gallery wall in the map cove opens this overlay, where
// visitors browse 18 current and recent keepers.
import raw from "./data/future_hof.json";
import { makeModal, type Modal } from "./modal";

export type Star = { order: number; name: string; country: string; code: string; birthYear: number; seniorSpan: string; status: string; headline: string; bio: string };
export const STARS = (raw as Star[]).slice().sort((a, b) => a.order - b.order);

let modal: Modal | null = null;
let pick: (i: number) => void = () => {};

export function isStarsOpen(): boolean {
  return modal?.isOpen() ?? false;
}

export function openStars(index = 0): void {
  if (!modal) return;
  pick(index);
  modal.open();
}

export function mountStarsOverlay(parent: HTMLElement): void {
  modal = makeModal(parent, "stars", "Today's Stars", "Goalkeepers of today and the recent past whose careers could one day earn a place in the Hall.", "stars-overlay");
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
    b.innerHTML = '<span class="stars-code"></span><span class="stars-name"></span>';
    (b.firstChild as HTMLElement).textContent = s.code;
    (b.lastChild as HTMLElement).textContent = s.name;
    b.addEventListener("click", () => pick(i));
    li.append(b);
    list.append(li);
    buttons.push(b);
  });
  const next = document.createElement("li");
  next.className = "stars-next";
  next.textContent = "Who's next?";
  list.append(next);
  pick = (i: number) => {
    const s = STARS[Math.max(0, Math.min(STARS.length - 1, i))];
    buttons.forEach((b, j) => b.classList.toggle("is-active", j === i));
    detail.textContent = "";
    const kick = document.createElement("p");
    kick.className = "foundations-years";
    kick.textContent = s.country + " · " + (s.status === "retired" ? "Retired" : "Active");
    const h = document.createElement("h3");
    h.textContent = s.name;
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
    const head = document.createElement("p");
    head.className = "stars-headline";
    head.textContent = s.headline;
    const bio = document.createElement("p");
    bio.className = "stars-bio";
    bio.textContent = s.bio;
    const nav = document.createElement("div");
    nav.className = "stars-nav";
    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "btn";
    prev.textContent = "Previous";
    prev.addEventListener("click", () => pick((i + STARS.length - 1) % STARS.length));
    const nx = document.createElement("button");
    nx.type = "button";
    nx.className = "btn";
    nx.textContent = "Next";
    nx.addEventListener("click", () => pick((i + 1) % STARS.length));
    const count = document.createElement("span");
    count.textContent = i + 1 + " of " + STARS.length;
    nav.append(prev, count, nx);
    detail.append(kick, h, head, dl, bio, nav);
  };
  layout.append(list, detail);
  modal.body.append(layout);
  pick(0);
}
