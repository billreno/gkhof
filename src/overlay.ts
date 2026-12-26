import { addWctHelpAfter, renderTextWithWctHelp } from "./wctInfo";
import { data, cardFile, findKeeper, flagImage, stat, websiteBioParagraphs, hofBioPhotosFor, type Inductee } from "./data";

let open = false;
let showingBack = false;
let closing = false;
let current: Inductee | null = null;
let root: HTMLElement | null = null;
let lastFocus: HTMLElement | null = null;
let sourceRect: DOMRect | null = null;
let draggedBar = false;
let flight: Animation | null = null;

/** Custom scrollbar that stays visible whenever the bio overflows (overlay scrollbars hide). */
function syncBar(): void {
  if (!root) return;
  const scroll = q<HTMLElement>(".cb-scroll");
  const bar = q<HTMLElement>(".cb-bar");
  const thumb = q<HTMLElement>(".cb-thumb");
  const over = scroll.scrollHeight - scroll.clientHeight;
  bar.hidden = over <= 2;
  if (over <= 2) return;
  const head = q<HTMLElement>(".cb-head");
  bar.style.top = `${head.offsetHeight + 12}px`;
  const h = bar.clientHeight;
  const th = Math.max(28, (scroll.clientHeight / scroll.scrollHeight) * h);
  thumb.style.height = `${th}px`;
  thumb.style.top = `${(scroll.scrollTop / over) * (h - th)}px`;
}

const ASPECT = 700 / 954;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function isOverlayOpen(): boolean {
  return open;
}

export function mountOverlay(parent: HTMLElement): void {
  root = document.createElement("div");
  root.className = "overlay";
  root.hidden = true;
  root.innerHTML = `
    <div class="ov-stage" role="dialog" aria-modal="true" aria-labelledby="ov-name">
      <div class="ov-mover">
        <div class="ov-flipper">
          <div class="ov-face ov-front">
            <img class="ov-img" alt="" draggable="false" />
          </div>
          <div class="ov-face ov-back" aria-hidden="true">
            <div class="cb">
              <div class="cb-head">
                <p class="cb-series">Women's Goalkeeper Hall of Fame <span class="cb-year"></span></p>
                <h2 id="ov-name" class="cb-name"></h2>
                <p class="cb-country"></p>
              </div>
              <div class="cb-scroll" tabindex="0">
                <p class="cb-note" hidden></p>
                <dl class="cb-stats">
                  <div><dt>Caps</dt><dd class="cb-caps"></dd></div>
                  <div><dt class="cb-wct-label">WCT</dt><dd class="cb-wct"></dd></div>
                </dl>
                <p class="cb-acc"></p>
                <div class="cb-photos" hidden></div>
                <p class="cb-bio"></p>
              </div>
              <div class="cb-bar" aria-hidden="true"><div class="cb-thumb"></div></div>
            </div>
          </div>
        </div>
      </div>
      <div class="ov-actions">
        <button type="button" class="btn ov-flip" data-flip aria-pressed="false">Flip to bio</button>
        <button type="button" class="btn ov-close" data-close>Close</button>
      </div>
      <p class="ov-hint">Click the card to flip it</p>
    </div>
  `;
  parent.append(root);

  root.addEventListener("click", (event) => {
    const t = event.target as HTMLElement;
    if (t === root || t.classList.contains("ov-stage")) closeKeeper();
  });
  root.querySelector("[data-close]")!.addEventListener("click", (e) => {
    e.stopPropagation();
    closeKeeper();
  });
  root.querySelector("[data-flip]")!.addEventListener("click", (e) => {
    e.stopPropagation();
    setBack(!showingBack);
  });
  const flipperEl = root.querySelector(".ov-flipper")!;
  let downX = 0;
  let downY = 0;
  let downScroll = 0;
  flipperEl.addEventListener("pointerdown", (ev: Event) => {
    const event = ev as MouseEvent;
    downX = event.clientX;
    downY = event.clientY;
    downScroll = q<HTMLElement>(".cb-scroll").scrollTop;
  });
  flipperEl.addEventListener("click", (ev: Event) => {
    const event = ev as MouseEvent;
    const t = event.target as HTMLElement;
    if (t.closest(".cb-bar")) return;
    // A drag (scrolling or selecting text) is not a flip.
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return;
    if (showingBack && Math.abs(q<HTMLElement>(".cb-scroll").scrollTop - downScroll) > 1) return;
    const sel = window.getSelection();
    if (showingBack && sel && !sel.isCollapsed) return;
    setBack(!showingBack);
  });
  const scroll = q<HTMLElement>(".cb-scroll");
  scroll.addEventListener("scroll", syncBar);
  const bar = q<HTMLElement>(".cb-bar");
  const thumb = q<HTMLElement>(".cb-thumb");
  bar.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    draggedBar = true;
    const move = (e: PointerEvent) => {
      const r = bar.getBoundingClientRect();
      const frac = (e.clientY - r.top - thumb.offsetHeight / 2) / Math.max(1, r.height - thumb.offsetHeight);
      scroll.scrollTop = Math.max(0, Math.min(1, frac)) * (scroll.scrollHeight - scroll.clientHeight);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.setTimeout(() => (draggedBar = false), 0);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    move(event);
  });

  // Wheel over the backdrop should not scroll the bio; wheel over the back scrolls it.
  root.addEventListener(
    "wheel",
    (event) => {
      const t = event.target as HTMLElement;
      if (!t.closest(".cb-scroll")) event.preventDefault();
    },
    { passive: false },
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeKeeper();
      } else if ((event.key === "f" || event.key === "F") && !(event.target instanceof HTMLInputElement)) {
        setBack(!showingBack);
      }
    },
    true,
  );
  window.addEventListener("resize", () => {
    if (open && !closing) {
      layout();
      syncBar();
    }
  });
}

function q<T extends HTMLElement>(sel: string): T {
  return root!.querySelector(sel) as T;
}

/** Size and center the card for the current viewport. */
function layout(): void {
  const mover = q<HTMLElement>(".ov-mover");
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const availH = vh - (vw < 700 ? 150 : 170);
  const availW = vw - 32;
  const h = Math.max(240, Math.min(availH, availW / ASPECT, 860));
  const w = h * ASPECT;
  mover.style.width = `${w}px`;
  mover.style.height = `${h}px`;
  const actions = q<HTMLElement>(".ov-actions");
  actions.style.top = `${vh / 2 + h / 2 + 14}px`;
  const hint = q<HTMLElement>(".ov-hint");
  hint.style.top = `${vh / 2 + h / 2 + 64}px`;
}

/** Transform that maps the centered card onto the source rectangle. */
function fromTransform(): string {
  const mover = q<HTMLElement>(".ov-mover");
  const w = mover.offsetWidth;
  const h = mover.offsetHeight;
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  if (!sourceRect || sourceRect.width < 4 || sourceRect.height < 4) {
    return "translate(0px, 0px) scale(0.35)";
  }
  const sx = sourceRect.left + sourceRect.width / 2 - cx;
  const sy = sourceRect.top + sourceRect.height / 2 - cy;
  const scale = Math.max(0.04, sourceRect.height / h);
  void w;
  return `translate(${sx}px, ${sy}px) scale(${scale})`;
}

/** Where the keeper was opened from: the Cards view shows the card-back text; everywhere else (hall portraits, list, map, champions) shows the official website bio. */
export type KeeperSource = "card" | "portrait";

export function openKeeper(year: number, source?: DOMRect | null, from: KeeperSource = "portrait"): void {
  const keeper = findKeeper(year);
  if (!keeper || !root) return;
  if (open && !closing) return;
  current = keeper;
  showingBack = false;
  closing = false;
  open = true;
  sourceRect = source ?? null;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.exitPointerLock();
  root.hidden = false;
  document.body.classList.add("overlay-open");

  const img = q<HTMLImageElement>(".ov-img");
  img.src = cardFile(keeper.year);
  img.alt = `${keeper.name}, ${keeper.year} Hall of Fame card`;
  q(".cb-year").textContent = String(keeper.year);
  q("#ov-name").textContent = keeper.name;
  const country = q(".cb-country");
  country.textContent = "";
  country.append(flagImage(data.countries[keeper.country].flag), document.createTextNode(" " + keeper.country));

  const note = q(".cb-note");
  if (keeper.cardStatus === "placeholder") {
    note.hidden = false;
    note.textContent = "Placeholder card for review. The portrait follows an existing card and is recolored.";
  } else {
    note.hidden = true;
    note.textContent = "";
  }

  q(".cb-caps").textContent = stat(keeper.caps, keeper.estimate);
  q(".cb-wct").textContent = stat(keeper.wct, keeper.estimate);
  addWctHelpAfter(q(".cb-stats dt.cb-wct-label"));
  renderTextWithWctHelp(q(".cb-acc"), keeper.accomplishments);
  const photos = q<HTMLElement>(".cb-photos");
  photos.textContent = "";
  const shots = hofBioPhotosFor(keeper);
  photos.hidden = shots.length === 0;
  photos.classList.toggle("is-multi", shots.length > 1);
  for (const shot of shots) {
    const fig = document.createElement("figure");
    fig.className = "cb-photo";
    const img = document.createElement("img");
    img.src = (import.meta.env.BASE_URL || "./") + shot.src;
    img.alt = shot.alt;
    img.width = shot.w;
    img.height = shot.h;
    img.loading = "lazy";
    img.decoding = "async";
    img.draggable = false;
    img.addEventListener("load", syncBar);
    fig.append(img);
    if (shot.caption) {
      const cap = document.createElement("figcaption");
      cap.textContent = shot.caption;
      fig.append(cap);
    }
    photos.append(fig);
  }
  const bioEl = q<HTMLElement>(".cb-bio");
  bioEl.textContent = "";
  if (from === "card") {
    renderTextWithWctHelp(bioEl, keeper.bio);
  } else {
    for (const para of websiteBioParagraphs(keeper)) {
      const p = document.createElement("p");
      renderTextWithWctHelp(p, para);
      bioEl.append(p);
    }
  }
  q(".cb-scroll").scrollTop = 0;

  const flipper = q<HTMLElement>(".ov-flipper");
  flipper.classList.remove("is-back");
  paintFlip();

  layout();
  window.setTimeout(syncBar, 60);
  flight?.cancel();
  const mover = q<HTMLElement>(".ov-mover");
  const dur = reduced() ? 1 : 520;
  root.classList.remove("is-in");
  void root.offsetWidth;
  root.classList.add("is-in");
  flight = mover.animate(
    [
      { transform: fromTransform(), filter: "brightness(0.96)" },
      { transform: "translate(0px, 0px) scale(1)", filter: "brightness(1)" },
    ],
    { duration: dur, easing: "cubic-bezier(0.16, 0.84, 0.3, 1)", fill: "both" },
  );
  q<HTMLButtonElement>("[data-flip]").focus({ preventScroll: true });
}

function setBack(back: boolean): void {
  if (!root || !open || closing) return;
  showingBack = back;
  const flipper = q<HTMLElement>(".ov-flipper");
  flipper.classList.toggle("is-back", back);
  q(".ov-back").setAttribute("aria-hidden", back ? "false" : "true");
  paintFlip();
  if (back) q(".cb-scroll").scrollTop = 0;
  window.setTimeout(syncBar, 60);
}

function paintFlip(): void {
  const flip = q<HTMLButtonElement>("[data-flip]");
  flip.textContent = showingBack ? "Flip to front" : "Flip to bio";
  flip.setAttribute("aria-pressed", showingBack ? "true" : "false");
}

export function closeKeeper(): void {
  if (!root || !open || closing) return;
  closing = true;
  const mover = q<HTMLElement>(".ov-mover");
  const flipper = q<HTMLElement>(".ov-flipper");
  const finish = () => {
    if (!root) return;
    flight?.cancel();
    flight = null;
    open = false;
    closing = false;
    current = null;
    root.hidden = true;
    root.classList.remove("is-in");
    document.body.classList.remove("overlay-open");
    lastFocus?.focus({ preventScroll: true });
  };
  const run = () => {
    flight?.cancel();
    const dur = reduced() ? 1 : 420;
    root!.classList.remove("is-in");
    flight = mover.animate(
      [
        { transform: "translate(0px, 0px) scale(1)" },
        { transform: fromTransform() },
      ],
      { duration: dur, easing: "cubic-bezier(0.5, 0, 0.75, 0.4)", fill: "both" },
    );
    flight.onfinish = finish;
    flight.oncancel = null;
  };
  if (showingBack) {
    // Turn back to the front first, then fly back to its place.
    showingBack = false;
    flipper.classList.remove("is-back");
    paintFlip();
    window.setTimeout(run, reduced() ? 0 : 380);
  } else {
    run();
  }
}
