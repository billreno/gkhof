/**
 * Reception host welcome dialog.
 *
 * Clicking (or tapping) the 3D host at the front desk (or pressing Enter at the
 * host prompt) opens a warm, museum-styled welcome card that greets the visitor
 * and offers a directory of the Hall's sections. Each section can offer a
 * "Take me there" / "Open it" action.
 *
 * Self-contained: injects its own styles and mounts on document.body.
 * Wiring only needs openHostDialog() / closeHostDialog() / isHostDialogOpen()
 *
 */

export type HostTopicId = "foundations" | "galleries" | "champions" | "stars" | "library" | "shop";

export type HostAction = {
  label: string;
  run: () => void;
  /** Close the dialog after running (default true). */
  keepOpen?: boolean;
};

export type HostDialogOptions = {
  /** Actions offered per section (e.g. "Take me there"). Missing = no button. */
  actions?: Partial<Record<HostTopicId, HostAction[]>>;
  onClose?: () => void;
};

type Topic = { id: HostTopicId; num: string; label: string; tag?: string; desc: string };

/** Section directory offered by the host, in suggested visiting order. */
const TOPICS: Topic[] = [
  {
    id: "foundations",
    num: "01",
    label: "Foundations of the Game",
    tag: "Start here",
    desc: "The Dick, Kerr Ladies, the FA's 1921 ban on women's football, and how the club carried on in spite of it. It's the curved wall right past my desk on the left — read it first, then follow the left side on into the galleries.",
  },
  {
    id: "galleries",
    num: "02",
    label: "Hall of Fame Inductees",
    desc: "The main gallery honours the pioneering and legendary goalkeepers of the women's game, era by era, ending in the round Rotunda. Walk straight ahead from my desk and click any portrait to read her story.",
  },
  {
    id: "champions",
    num: "03",
    label: "World & Olympic Champions",
    desc: "The goalkeepers who won on the biggest stages: every World Cup and Olympic final, with the winning keeper. The Champions Wall is about halfway down the hall, on your right.",
  },
  {
    id: "stars",
    num: "04",
    label: "Today's Stars",
    desc: "Current standout goalkeepers shaping the modern position, with action clips. Find them on the computer workstations inside the Research Library.",
  },
  {
    id: "library",
    num: "05",
    label: "Research Library",
    desc: "The Pathway to the 1991 World Cup archival poster, set-piece tactics chalkboards, the International Match Archives and the College Yearbook. The library is off the right side, further down the hall.",
  },
  {
    id: "shop",
    num: "06",
    label: "Museum Shop & Guest Book",
    desc: "Browse Clean Sheets, gloves, prints and books in the Museum Shop, just inside on your left. And the Guest Book is right here on my desk, so please sign it before you go.",
  },
];

export const HOST_TOPICS: readonly Topic[] = TOPICS;
/** Exact topic titles offered by the host (source of truth for the directory board behind the desk). */
export const HOST_TOPIC_TITLES: readonly string[] = TOPICS.map((t) => t.label);

const CSS = `
.hd-overlay{position:fixed;inset:0;z-index:140;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 40%,rgba(58,42,32,.72) 0%,rgba(36,26,20,.82) 55%,rgba(20,14,10,.9) 100%);opacity:0;transition:opacity .22s ease;font-family:Montserrat,system-ui,sans-serif;color:#2a1810}
.hd-overlay.is-in{opacity:1}
.hd-overlay[hidden]{display:none}
.hd-card{position:relative;width:min(720px,100%);max-height:calc(100vh - 40px);overflow:auto;box-sizing:border-box;background:linear-gradient(180deg,#f8f1e2 0%,#f1e6d1 100%);border-radius:6px;padding:20px 36px 16px;box-shadow:0 30px 70px rgba(0,0,0,.55),0 0 0 1px #b08a4e,0 0 0 7px #efe3cc,0 0 0 8px rgba(176,138,78,.7);transform:translateY(10px) scale(.985);transition:transform .26s cubic-bezier(.2,.8,.2,1)}
.hd-overlay.is-in .hd-card{transform:none}
.hd-close{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:1px solid #b08a4e;background:transparent;color:#3a2418;font-size:24px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0 0 2px}
.hd-close:hover,.hd-close:focus-visible{background:rgba(176,138,78,.18);outline:none}
.hd-eyebrow{display:flex;align-items:center;gap:10px;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:17px;letter-spacing:.22em;text-transform:uppercase;color:#8a6a3a;margin:0 0 6px}
.hd-eyebrow::before{content:"";width:28px;height:2px;background:#b08a4e}
.hd-title{font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-weight:600;font-size:38px;line-height:.98;letter-spacing:.03em;text-transform:uppercase;color:#3a2418;margin:0 0 8px;padding-right:40px}
.hd-rule{height:3px;width:84px;background:#D15B27;margin:0 0 12px}
.hd-greet{font-size:16px;line-height:1.55;margin:0 0 8px;color:#2a1810}
.hd-greet b{font-weight:600;color:#9c3f17}
.hd-ask{font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:21px;letter-spacing:.1em;text-transform:uppercase;color:#6b4a2c;margin:10px 0 7px}
.hd-answer[hidden]{display:none}
@keyframes hd-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.hd-answer p{margin:0;font-size:15px;line-height:1.55}
.hd-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
.hd-actions:empty{display:none}
.hd-go{appearance:none;border:none;background:#D15B27;color:#fff;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:21px;letter-spacing:.08em;text-transform:uppercase;padding:7px 20px 5px;border-radius:4px;cursor:pointer;box-shadow:0 3px 0 #9c3f17}
.hd-go:hover,.hd-go:focus-visible{background:#e06a34;outline:none}
.hd-go.is-alt{background:transparent;color:#3a2418;border:1px solid #b08a4e;box-shadow:none}
.hd-go.is-alt:hover{background:rgba(176,138,78,.18)}
.hd-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:10px;padding-top:10px;border-top:1px solid rgba(176,138,78,.45);font-size:13px;color:#6b4a2c}
.hd-foot kbd{font:inherit;border:1px solid #b89f7c;border-bottom-width:2px;border-radius:3px;padding:0 5px;background:#fbf6ea}
.hd-bye{appearance:none;border:1px solid #3a2418;background:transparent;color:#3a2418;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-size:20px;letter-spacing:.08em;text-transform:uppercase;padding:6px 18px 4px;border-radius:4px;cursor:pointer}
.hd-bye:hover,.hd-bye:focus-visible{background:#3a2418;color:#f6efe2;outline:none}
.hd-sections{display:flex;flex-direction:column;gap:6px}
.hd-section{appearance:none;display:grid;grid-template-columns:44px 1fr 16px;align-items:center;gap:10px;text-align:left;border:1px solid rgba(176,138,78,.55);background:#fbf6ea;color:#3a2418;padding:8px 14px;border-radius:5px;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.hd-section:hover,.hd-section:focus-visible{background:#f3e6cc;border-color:#b08a4e;outline:none}
.hd-section.is-start{border-color:#D15B27;box-shadow:inset 3px 0 0 #D15B27}
.hd-section[aria-pressed="true"]{background:#efe0c4;border-color:#3a2418}
.hd-num{font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-weight:600;font-size:26px;letter-spacing:.04em;color:#b08a4e;line-height:1}
.hd-section.is-start .hd-num{color:#D15B27}
.hd-sec-body{display:flex;flex-direction:column;gap:2px;min-width:0}
.hd-sec-h{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-family:"Barlow Condensed",Teko,"Arial Narrow",sans-serif;font-weight:600;font-size:23px;letter-spacing:.05em;text-transform:uppercase;line-height:1.05;color:#3a2418}
.hd-tag{font-family:Montserrat,system-ui,sans-serif;font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#fff;background:#D15B27;border-radius:999px;padding:3px 8px 2px}
.hd-sec-d{font-size:13.5px;line-height:1.45;color:#4a3322}
.hd-sec-arrow{font-size:26px;line-height:1;color:#b08a4e;text-align:right}
.hd-section[aria-expanded="true"] .hd-sec-arrow{transform:rotate(90deg)}
.hd-answer{border-left:4px solid #D15B27;background:rgba(255,252,244,.75);padding:10px 16px;border-radius:0 4px 4px 0;animation:hd-in .22s ease}
@media (max-width:600px){.hd-card{padding:24px 20px 20px}.hd-title{font-size:36px}.hd-greet{font-size:15px}.hd-section{grid-template-columns:38px 1fr 14px;padding:9px 10px}.hd-sec-h{font-size:21px}}`;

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
    '<button type="button" class="hd-close" data-hd-close aria-label="Close the host\'s welcome" title="Close (Esc / Q)">&times;</button>' +
    '<p class="hd-eyebrow">Reception &middot; Your museum host</p>' +
    '<h2 class="hd-title" id="hd-title">Welcome to the Women\'s Goalkeeper Hall of Fame!</h2>' +
    '<div class="hd-rule"></div>' +
    '<p class="hd-greet">I\'m your host, and I\'m happy to help you find your way around. Pick a section below and I\'ll tell you where it is.</p>' +
    '<p class="hd-ask">What would you like to learn about?</p>' +
    '<div class="hd-sections" role="group" aria-label="Sections of the Hall">' +
    TOPICS.map(
      (t) =>
        '<button type="button" class="hd-section' + (t.tag ? " is-start" : "") + '" data-topic="' + t.id + '" aria-pressed="false" aria-expanded="false">' +
        '<span class="hd-num">' + t.num + '</span>' +
        '<span class="hd-sec-body"><span class="hd-sec-h">' + t.label + (t.tag ? '<span class="hd-tag">' + t.tag + '</span>' : "") + '</span>' +
        '<span class="hd-sec-d">' + t.desc + '</span></span>' +
        '<span class="hd-sec-arrow" aria-hidden="true">&rsaquo;</span>' +
        '</button>',
    ).join("") +
    "</div>" +
    '<div class="hd-answer" hidden aria-live="polite"><div class="hd-actions"></div></div>' +
    '<div class="hd-foot"><span>Press <kbd>Esc</kbd> or <kbd>Q</kbd> to close</span><button type="button" class="hd-bye" data-hd-close>Thanks, I\'ll explore!</button></div>' +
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
  const box = root.querySelector<HTMLElement>(".hd-answer")!;
  const row = root.querySelector<HTMLElement>('[data-topic="' + id + '"]');
  root.querySelectorAll<HTMLElement>("[data-topic]").forEach((c) => { c.setAttribute("aria-pressed", String(c === row)); c.setAttribute("aria-expanded", String(c === row)); });
  // The actions sit directly under the chosen section.
  if (row) row.after(box);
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
  el.querySelectorAll<HTMLElement>("[data-topic]").forEach((c) => { c.setAttribute("aria-pressed", "false"); c.setAttribute("aria-expanded", "false"); });
  (el.querySelector(".hd-answer") as HTMLElement).hidden = true;
  el.hidden = false;
  document.body.classList.add("overlay-open");
  requestAnimationFrame(() => el.classList.add("is-in"));
  (el.querySelector(".hd-section") as HTMLElement | null)?.focus({ preventScroll: true });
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

