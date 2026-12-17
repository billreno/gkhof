/**
 * Reception host welcome dialog.
 *
 * Clicking (or tapping) the 3D host at the front desk opens a warm, museum-styled
 * welcome card. Topic chips let the visitor ask the host what there is to do,
 * and each answer can offer a "Take me there" / "Open it" action.
 *
 * Self-contained: injects its own styles and mounts on document.body.
 * Wiring only needs openHostDialog() / closeHostDialog() / isHostDialogOpen()
 * and createHostHoverHint().
 */

export type HostTopicId = "galleries" | "yearbook" | "gloves" | "champions" | "international" | "shop" | "pitch";

export type HostAction = {
  label: string;
  run: () => void;
  /** Close the dialog after running (default true). */
  keepOpen?: boolean;
};

export type HostDialogOptions = {
  /** Actions offered per topic (e.g. "Take me there"). Missing = no button. */
  actions?: Partial<Record<HostTopicId, HostAction[]>>;
  onClose?: () => void;
};

type Topic = { id: HostTopicId; label: string; answer: string };

const TOPICS: Topic[] = [
  {
    id: "galleries",
    label: "The Inductee Galleries",
    answer:
      "Follow the hall from Foundations of the Game and the Pioneers, on through the 2000s, 2010s, 2020s and Today's Stars at the end. Click any portrait plaque and her full card flips open. Take your time, every one of them earned a clean sheet or ten.",
  },
  {
    id: "yearbook",
    label: "The College Yearbook",
    answer:
      "The College Yearbook is on its lectern in the side cove. Flip through the collegiate goalkeeping award winners and the schools they kept goal for, all across the country. Great for finding out who starred at your alma mater.",
  },
  {
    id: "gloves",
    label: "Golden Gloves & Moments of Greatness",
    answer:
      "The Golden Gloves trophies sit together in their alcove about halfway down the hall. A little further on, the Moments of Greatness murals let you watch some unforgettable saves. Bring tissues, some of them are that good.",
  },
  {
    id: "champions",
    label: "Champions Wall & Rotunda",
    answer:
      "The Champions wall lists the winning goalkeeper from every major final, right across from the Golden Gloves. At the end of the hall, the round Rotunda holds the 2010s and 2020s portraits and a glass case of artifacts. Go have a slow lap.",
  },
  {
    id: "international",
    label: "International Soccer & World Map",
    answer:
      "In the side cove you'll find the Women's International Soccer screen and the world map. Explore keepers and national-team history from all around the globe, and see where our Hall of Famers come from.",
  },
  {
    id: "shop",
    label: "Museum Shop & Guest Book",
    answer:
      "The Museum Shop is just inside on your left as you arrive. Browse Clean Sheets, gloves, signed prints and books. And the Guest Book is right here on my desk, so please sign it before you head out. I love reading the notes.",
  },
  {
    id: "pitch",
    label: "Outside on the Pitch",
    answer:
      "The tall windows along the right side of the hall look out onto the pitch. Peek through, or step outside, to watch the keepers diving and hitting side volleys by the fountain. Best seats in the house, honestly.",
  },
];

const CSS = `
.hd-overlay{position:fixed;inset:0;z-index:140;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 40%,rgba(58,42,32,.72) 0%,rgba(36,26,20,.82) 55%,rgba(20,14,10,.9) 100%);opacity:0;transition:opacity .22s ease;font-family:Montserrat,system-ui,sans-serif;color:#2a1810}
.hd-overlay.is-in{opacity:1}
.hd-overlay[hidden]{display:none}
.hd-card{position:relative;width:min(760px,100%);max-height:calc(100vh - 40px);overflow:auto;box-sizing:border-box;background:linear-gradient(180deg,#f8f1e2 0%,#f1e6d1 100%);border-radius:6px;padding:24px 36px 20px;box-shadow:0 30px 70px rgba(0,0,0,.55),0 0 0 1px #b08a4e,0 0 0 7px #efe3cc,0 0 0 8px rgba(176,138,78,.7);transform:translateY(10px) scale(.985);transition:transform .26s cubic-bezier(.2,.8,.2,1)}
.hd-overlay.is-in .hd-card{transform:none}
.hd-close{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:1px solid #b08a4e;background:transparent;color:#3a2418;font-size:24px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0 0 2px}
.hd-close:hover,.hd-close:focus-visible{background:rgba(176,138,78,.18);outline:none}
.hd-eyebrow{display:flex;align-items:center;gap:10px;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:17px;letter-spacing:.22em;text-transform:uppercase;color:#8a6a3a;margin:0 0 6px}
.hd-eyebrow::before{content:"";width:28px;height:2px;background:#b08a4e}
.hd-title{font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-weight:600;font-size:42px;line-height:.98;letter-spacing:.03em;text-transform:uppercase;color:#3a2418;margin:0 0 8px;padding-right:40px}
.hd-rule{height:3px;width:84px;background:#D15B27;margin:0 0 12px}
.hd-greet{font-size:16px;line-height:1.55;margin:0 0 8px;color:#2a1810}
.hd-greet b{font-weight:600;color:#9c3f17}
.hd-ask{font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:21px;letter-spacing:.1em;text-transform:uppercase;color:#6b4a2c;margin:14px 0 8px}
.hd-chips{display:flex;flex-wrap:wrap;gap:8px}
.hd-chip{appearance:none;border:1.5px solid #b08a4e;background:#fbf6ea;color:#3a2418;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-weight:600;font-size:20px;letter-spacing:.05em;text-transform:uppercase;padding:6px 14px 4px;border-radius:999px;cursor:pointer;transition:background .15s ease,color .15s ease,border-color .15s ease}
.hd-chip:hover,.hd-chip:focus-visible{background:#efe0c4;outline:none}
.hd-chip[aria-pressed="true"]{background:#3a2418;border-color:#3a2418;color:#f6efe2}
.hd-answer{margin-top:14px;border-left:4px solid #D15B27;background:rgba(255,252,244,.75);padding:14px 18px 14px;border-radius:0 4px 4px 0;animation:hd-in .22s ease}
.hd-answer[hidden]{display:none}
@keyframes hd-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.hd-answer-h{font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-weight:600;font-size:24px;letter-spacing:.06em;text-transform:uppercase;color:#9c3f17;margin:0 0 4px}
.hd-answer p{margin:0;font-size:15px;line-height:1.55}
.hd-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
.hd-actions:empty{display:none}
.hd-go{appearance:none;border:none;background:#D15B27;color:#fff;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:21px;letter-spacing:.08em;text-transform:uppercase;padding:7px 20px 5px;border-radius:4px;cursor:pointer;box-shadow:0 3px 0 #9c3f17}
.hd-go:hover,.hd-go:focus-visible{background:#e06a34;outline:none}
.hd-go.is-alt{background:transparent;color:#3a2418;border:1px solid #b08a4e;box-shadow:none}
.hd-go.is-alt:hover{background:rgba(176,138,78,.18)}
.hd-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(176,138,78,.45);font-size:13px;color:#6b4a2c}
.hd-foot kbd{font:inherit;border:1px solid #b89f7c;border-bottom-width:2px;border-radius:3px;padding:0 5px;background:#fbf6ea}
.hd-bye{appearance:none;border:1px solid #3a2418;background:transparent;color:#3a2418;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:20px;letter-spacing:.08em;text-transform:uppercase;padding:6px 18px 4px;border-radius:4px;cursor:pointer}
.hd-bye:hover,.hd-bye:focus-visible{background:#3a2418;color:#f6efe2;outline:none}
.host-hover-hint{position:fixed;z-index:60;pointer-events:none;transform:translate(-50%,-100%);background:#f8f1e2;color:#3a2418;border:1px solid #b08a4e;border-radius:999px;padding:5px 13px 4px;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:18px;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.28);opacity:0;transition:opacity .15s ease}
.host-hover-hint.is-on{opacity:1}
.host-hover-hint[hidden]{display:none}
@media (max-width:600px){.hd-card{padding:24px 20px 20px}.hd-title{font-size:36px}.hd-greet{font-size:15px}.hd-chip{font-size:18px}}
`;

let root: HTMLElement | null = null;
let open = false;
let opts: HostDialogOptions = {};
let lastFocus: HTMLElement | null = null;
let keysBound = false;

function ensureCss(): void {
  if (document.getElementById("host-dialog-css")) return;
  const st = document.createElement("style");
  st.id = "host-dialog-css";
  st.textContent = CSS;
  document.head.append(st);
}

function ensureRoot(): HTMLElement {
  if (root) return root;
  ensureCss();
  const el = document.createElement("div");
  el.className = "hd-overlay";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "hd-title");
  el.innerHTML =
    '<div class="hd-card">' +
    '<button type="button" class="hd-close" data-hd-close aria-label="Close the host\'s welcome" title="Close (Esc)">&times;</button>' +
    '<p class="hd-eyebrow">Reception &middot; Your museum host</p>' +
    '<h2 class="hd-title" id="hd-title">Welcome to the Women\'s Goalkeeper Hall of Fame!</h2>' +
    '<div class="hd-rule"></div>' +
    '<p class="hd-greet">Hi there, I\'m so glad you came! <b>Gloves optional, diving encouraged.</b> There\'s a lot to explore in here, so ask me about anything and I\'ll point you the right way.</p>' +
    '<p class="hd-ask">What would you like to know about?</p>' +
    '<div class="hd-chips" role="group" aria-label="Ask the host about">' +
    TOPICS.map((t) => '<button type="button" class="hd-chip" data-topic="' + t.id + '" aria-pressed="false">' + t.label + "</button>").join("") +
    "</div>" +
    '<div class="hd-answer" hidden aria-live="polite"><p class="hd-answer-h"></p><p class="hd-answer-t"></p><div class="hd-actions"></div></div>' +
    '<div class="hd-foot"><span>Press <kbd>Esc</kbd> to close</span><button type="button" class="hd-bye" data-hd-close>Thanks, I\'ll explore!</button></div>' +
    "</div>";
  document.body.append(el);

  el.addEventListener("click", (event) => {
    const t = event.target as HTMLElement;
    if (t === el || t.closest("[data-hd-close]")) {
      closeHostDialog();
      return;
    }
    const chip = t.closest<HTMLElement>("[data-topic]");
    if (chip) selectTopic(chip.dataset.topic as HostTopicId);
  });
  root = el;

  if (!keysBound) {
    keysBound = true;
    window.addEventListener(
      "keydown",
      (event) => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        closeHostDialog();
      },
      { capture: true },
    );
    // Keep movement / activation keys from reaching the hall while reading.
    window.addEventListener(
      "keydown",
      (event) => {
        if (!open) return;
        const k = event.key.toLowerCase();
        if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright", "enter", " "].includes(k)) {
          if (k === " " || k === "enter") {
            const a = document.activeElement;
            if (a instanceof HTMLButtonElement && root?.contains(a)) return;
          }
          event.preventDefault();
          event.stopPropagation();
        }
      },
      { capture: true },
    );
  }
  return el;
}

function selectTopic(id: HostTopicId): void {
  if (!root) return;
  const topic = TOPICS.find((t) => t.id === id);
  if (!topic) return;
  root.querySelectorAll<HTMLElement>("[data-topic]").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.topic === id)));
  const box = root.querySelector<HTMLElement>(".hd-answer")!;
  box.querySelector(".hd-answer-h")!.textContent = topic.label;
  box.querySelector(".hd-answer-t")!.textContent = topic.answer;
  const actions = box.querySelector<HTMLElement>(".hd-actions")!;
  actions.innerHTML = "";
  (opts.actions?.[id] ?? []).forEach((a, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hd-go" + (i > 0 ? " is-alt" : "");
    b.textContent = a.label;
    b.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!a.keepOpen) closeHostDialog();
      a.run();
    });
    actions.append(b);
  });
  box.hidden = false;
  box.style.animation = "none";
  void box.offsetWidth;
  box.style.animation = "";
}

export function isHostDialogOpen(): boolean {
  return open;
}

export function openHostDialog(options: HostDialogOptions = {}): void {
  const el = ensureRoot();
  opts = options;
  if (open) return;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  el.querySelectorAll<HTMLElement>("[data-topic]").forEach((c) => c.setAttribute("aria-pressed", "false"));
  (el.querySelector(".hd-answer") as HTMLElement).hidden = true;
  el.hidden = false;
  document.body.classList.add("overlay-open");
  requestAnimationFrame(() => el.classList.add("is-in"));
  (el.querySelector(".hd-chip") as HTMLElement | null)?.focus({ preventScroll: true });
}

export function closeHostDialog(): void {
  if (!root || !open) return;
  open = false;
  root.classList.remove("is-in");
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  opts.onClose?.();
  lastFocus?.blur?.();
}

/** Small floating hint shown while the pointer hovers the reception host. */
export function createHostHoverHint(text = "Say hello to the museum host"): {
  show: (x: number, y: number) => void;
  hide: () => void;
} {
  ensureCss();
  const el = document.createElement("div");
  el.className = "host-hover-hint";
  el.hidden = true;
  el.textContent = text;
  document.body.append(el);
  return {
    show(x, y) {
      el.hidden = false;
      el.style.left = Math.round(x) + "px";
      el.style.top = Math.round(y - 14) + "px";
      el.classList.add("is-on");
    },
    hide() {
      el.classList.remove("is-on");
      el.hidden = true;
    },
  };
}
