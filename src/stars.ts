// "Today's Stars": opened from the Research Library computer workstations, where
// visitors browse all 12 active goalkeepers with live looping highlight clips.
import raw from "./data/future_hof.json";
import { makeModal, type Modal } from "./modal";
import { drawStarClip } from "./starClips";

export type Star = {
  order: number;
  name: string;
  country: string;
  code: string;
  club: string;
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
  return `${BASE}art/stars/${starSlug(name)}.webp`;
}

let modal: Modal | null = null;
let pick: (i: number) => void = () => {};
let currentIndex = 0;
let startAnim: () => void = () => {};

export function isStarsOpen(): boolean {
  return modal?.isOpen() ?? false;
}

export function openStars(index = 0): void {
  if (!modal) return;
  pick(index);
  modal.open();
  startAnim();
}

export function mountStarsOverlay(parent: HTMLElement): void {
  modal = makeModal(
    parent,
    "stars",
    "Today's Stars",
    "",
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
    codeEl.textContent = `${s.country} · ${s.club}`;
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

  // Persistent canvas + card DOM for silky 60fps looping clip playback
  const stage = document.createElement("div");
  stage.className = "stars-stage";

  const frame = document.createElement("figure");
  frame.className = "stars-art-frame";
  const canvas = document.createElement("canvas");
  canvas.className = "stars-art-canvas";
  canvas.width = 480;
  canvas.height = 640;
  canvas.setAttribute("role", "img");
  frame.append(canvas);

  const copy = document.createElement("div");
  copy.className = "stars-copy";

  const h = document.createElement("h3");

  const dl = document.createElement("dl");
  dl.className = "stars-facts";
  const makeFact = (label: string) => {
    const d = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    d.append(dt, dd);
    dl.append(d);
    return dd;
  };
  const natVal = makeFact("Nationality");
  const clubVal = makeFact("Club");

  const nav = document.createElement("div");
  nav.className = "stars-nav";
  const prev = document.createElement("button");
  prev.type = "button";
  prev.className = "btn";
  prev.textContent = "← Previous";
  prev.addEventListener("click", () => pick(currentIndex - 1));

  const count = document.createElement("span");

  const nx = document.createElement("button");
  nx.type = "button";
  nx.className = "btn";
  nx.textContent = "Next →";
  nx.addEventListener("click", () => pick(currentIndex + 1));

  nav.append(prev, count, nx);
  copy.append(h, dl, nav);
  stage.append(frame, copy);
  detail.append(stage);

  const ctx = canvas.getContext("2d");
  let activeSlug = starSlug(STARS[0].name);
  let clipStartMs = performance.now();
  let rafId = 0;

  const renderFrame = (now: number) => {
    if (!ctx) return;
    const tSec = (now - clipStartMs) / 1000;
    drawStarClip(ctx, activeSlug, tSec, 0, 0, canvas.width, canvas.height);
  };

  const loop = (now: number) => {
    if (!isStarsOpen()) {
      rafId = 0;
      return;
    }
    renderFrame(now);
    rafId = requestAnimationFrame(loop);
  };

  startAnim = () => {
    clipStartMs = performance.now();
    renderFrame(clipStartMs);
    if (!rafId) rafId = requestAnimationFrame(loop);
  };

  pick = (i: number) => {
    const idx = ((i % STARS.length) + STARS.length) % STARS.length;
    currentIndex = idx;
    const s = STARS[idx];
    activeSlug = starSlug(s.name);
    clipStartMs = performance.now();

    buttons.forEach((b, j) => {
      b.classList.toggle("is-active", j === idx);
      if (j === idx) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
    buttons[idx]?.scrollIntoView({ block: "nearest", behavior: "smooth" });

    canvas.setAttribute("aria-label", `Animated goalkeeper action clip of ${s.name} (${s.country}, ${s.club})`);
    h.textContent = s.name;
    natVal.textContent = s.country;
    clubVal.textContent = s.club;
    count.textContent = `${idx + 1} of ${STARS.length}`;
    renderFrame(clipStartMs);
    if (isStarsOpen() && !rafId) rafId = requestAnimationFrame(loop);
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
