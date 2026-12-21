// "Women's Int'l Soccer (1968-2004)": full-screen museum overlay that embeds the
// all-time Elo & match archive (billreno.github.io/wintl-soccer-elo). Opened from
// the vertical interactive screen beside Foundations of the Game in the map cove.
const URL_ELO = "https://billreno.github.io/wintl-soccer-elo/";

let root: HTMLElement | null = null;
let frame: HTMLIFrameElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
/** Nation to show on the archive's Teams tab once the embedded archive is ready (null = leave as is). */
let pendingTeam: string | null = null;
let teamTries = 0;

// The archive (billreno.github.io/wintl-soccer-elo) is served from the same origin as GKHOF, so the
// parent can drive its own UI: pick the team in the Teams tab's team <select>, fire its change handler
// (renderTeam) and activate the Teams tab. Returns true once applied.
function applyPendingTeam(): boolean {
  if (!pendingTeam || !frame) return false;
  try {
    const doc = frame.contentDocument;
    
    if (!doc) return false;
    const sel = doc.getElementById("tm-sel") as HTMLSelectElement | null;
    const tab = doc.querySelector<HTMLElement>('.tab[data-tab="teams"]');
    if (!sel || !tab || sel.options.length === 0) return false;
    const want = pendingTeam.trim().toLocaleLowerCase();
    const opt = Array.from(sel.options).find((o) => (o.textContent ?? "").trim().toLocaleLowerCase() === want);
    if (!opt) return false;
    sel.value = opt.value;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    tab.click();
    pendingTeam = null;
    return true;
  } catch {
    return false;
  }
}

function schedulePendingTeam(): void {
  if (!pendingTeam) return;
  if (applyPendingTeam()) return;
  if (++teamTries > 80) return; // ~20 s; give up quietly
  window.setTimeout(schedulePendingTeam, 250);
}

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
    '<div><h2 id="intl-title">WOMEN\'S INT\'L SOCCER (1968\u20132004)</h2><small>All-Time Elo &amp; Match Archive</small></div>' +
    '<a class="intl-newtab" href="' + URL_ELO + '" target="_blank" rel="noopener">Open in new tab \u2197</a>' +
    '<button type="button" class="intl-back" data-close>\u2190 Back to Hall</button>' +
    "</div>";
  frame = document.createElement("iframe");
  frame.className = "intl-frame";
  frame.title = "Women's International Soccer 1968-2004: all-time Elo and match archive";
  frame.setAttribute("loading", "lazy");
  frame.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
  frame.setAttribute("allow", "fullscreen");
  frame.addEventListener("load", () => {
    teamTries = 0;
    schedulePendingTeam();
  });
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

export function openIntlSoccer(opts?: { team?: string }): void {
  ensureRoot();
  if (opts?.team) {
    pendingTeam = opts.team;
    teamTries = 0;
  }
  if (open) {
    schedulePendingTeam();
    return;
  }
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  // Load on first open only, so the hall itself never waits on the archive.
  if (frame && !frame.src) frame.src = URL_ELO;
  else schedulePendingTeam();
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
