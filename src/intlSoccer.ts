// "Women's Int'l Soccer (1968-2004)": full-screen museum overlay that embeds the
// all-time Elo & match archive (billreno.github.io/wintl-soccer-elo). Opened from
// the vertical interactive screen beside Foundations of the Game in the map cove.
const URL_ELO = "https://billreno.github.io/wintl-soccer-elo/";

let root: HTMLElement | null = null;
let frame: HTMLIFrameElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;

function ensureRoot(): void {
  if (root) return;
  root = document.createElement("div");
  root.className = "intl-overlay";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "intl-title");
  root.innerHTML =
    '<div class="intl-bar">' +
    '<div><h2 id="intl-title">WOMEN\'S INT\'L SOCCER (1968\u20132004)</h2><small>All-Time Elo &amp; Match Archive \u00b7 Interactive</small></div>' +
    '<a class="intl-newtab" href="' + URL_ELO + '" target="_blank" rel="noopener">Open in new tab \u2197</a>' +
    '<button type="button" class="intl-back" data-close>\u2190 Back to Hall</button>' +
    "</div>";
  frame = document.createElement("iframe");
  frame.className = "intl-frame";
  frame.title = "Women's International Soccer 1968-2004: all-time Elo and match archive";
  frame.setAttribute("loading", "lazy");
  frame.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
  frame.setAttribute("allow", "fullscreen");
  root.append(frame);
  root.querySelector("[data-close]")!.addEventListener("click", () => closeIntlSoccer());
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && open) {
        event.preventDefault();
        event.stopPropagation();
        closeIntlSoccer();
      }
    },
    true,
  );
  (document.querySelector("#app") ?? document.body).append(root);
}

export function isIntlSoccerOpen(): boolean {
  return open;
}

export function openIntlSoccer(): void {
  ensureRoot();
  if (open) return;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  // Load on first open only, so the hall itself never waits on the archive.
  if (frame && !frame.src) frame.src = URL_ELO;
  root!.hidden = false;
  document.body.classList.add("overlay-open");
  root!.querySelector<HTMLButtonElement>("[data-close]")!.focus();
}

export function closeIntlSoccer(): void {
  if (!root || !open) return;
  open = false;
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  lastFocus?.focus();
}
