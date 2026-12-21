/**
 * Guest Book overlay — "Sign the Guest Book" / "Visitor Signatures".
 *
 * ---------------------------------------------------------------------------
 * GUESTBOOK_ENDPOINT  (moderation backend)
 * ---------------------------------------------------------------------------
 * Paste Billy's Google Apps Script Web App URL here (see
 * docs/guestbook-apps-script.gs for the ready-to-paste script). While it is an
 * empty string the guest book still works: submissions are kept on the
 * visitor's own device as "pending" and the approved list comes from
 * public/data/guestbook.json.
 *
 *   POST  { name, location, message, submittedAt }  -> the script appends a row
 *         with Status = "pending". Nothing is published until Billy changes the
 *         row's Status to "approved" in the sheet.
 *   GET   -> JSON of ONLY approved rows: { "entries": [ { id, name, location,
 *         date, message, status: "approved" } ] } (a bare array also works).
 *
 * A Formspree URL also works for POST (emailing Billy each submission), but
 * Formspree cannot serve approved rows, so the approved list then comes only
 * from public/data/guestbook.json.
 *
 * The POST is sent as Content-Type text/plain (a CORS "simple request", which
 * Apps Script accepts without a preflight). If the browser still cannot read
 * the response, it is retried in no-cors mode and treated as delivered.
 *
 * Self-contained: injects its own styles and mounts its own overlay on
 * document.body. Wiring only needs openGuestBook() / closeGuestBook() /
 * isGuestBookOpen().
 */

/** Billy's moderation endpoint. Empty = local-only mode. */
export const GUESTBOOK_ENDPOINT: string = "";

export type GuestBookEntry = {
  id: string;
  name: string;
  location?: string;
  date?: string;
  message: string;
};

type PendingEntry = GuestBookEntry & { submittedAt: string; delivered: boolean };

const DATA_URL = (import.meta.env.BASE_URL || "./") + "data/guestbook.json";
const PENDING_KEY = "gkhof.guestbook.pending.v1";
const NAME_MAX = 60;
const LOC_MAX = 60;
const MSG_MAX = 400;

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
let approvedPromise: Promise<GuestBookEntry[]> | null = null;
let approved: GuestBookEntry[] = [];
let onSignedCb: ((name: string) => void) | null = null;
let sending = false;

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function el<T extends HTMLElement = HTMLElement>(sel: string): T {
  return root!.querySelector<T>(sel)!;
}

function fmtDate(d?: string): string {
  if (!d) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  if (!m) return d;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dt.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function readPending(): PendingEntry[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((p) => p && typeof p.name === "string" && typeof p.message === "string") : [];
  } catch {
    return [];
  }
}

function writePending(list: PendingEntry[]): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-20)));
  } catch {
    /* storage unavailable (private mode) — the confirmation still shows */
  }
}

function normalizeRows(payload: unknown): GuestBookEntry[] {
  const rows: unknown[] = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { entries?: unknown[] }).entries)
      ? (payload as { entries: unknown[] }).entries
      : [];
  const out: GuestBookEntry[] = [];
  rows.forEach((r, i) => {
    if (!r || typeof r !== "object") return;
    const o = r as Record<string, unknown>;
    const status = o.status ?? o.Status;
    // Defence in depth: never show a remote row that is explicitly not approved.
    if (status !== undefined && String(status).trim().toLowerCase() !== "approved") return;
    const name = String(o.name ?? o.Name ?? "").trim();
    const message = String(o.message ?? o.Message ?? "").trim();
    if (!name || !message) return;
    const rawDate = o.date ?? o.Date ?? o.timestamp ?? o.Timestamp ?? "";
    let date = String(rawDate);
    if (rawDate && !/^\d{4}-\d{2}-\d{2}/.test(date)) {
      const t = new Date(date);
      if (!Number.isNaN(t.getTime())) date = t.toISOString().slice(0, 10);
    }
    out.push({
      id: String(o.id ?? o.Id ?? "remote-" + i),
      name: name.slice(0, NAME_MAX),
      location: String(o.location ?? o.Location ?? "").trim().slice(0, LOC_MAX),
      date: date.slice(0, 10),
      message: message.slice(0, MSG_MAX),
    });
  });
  return out;
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function loadApproved(force = false): Promise<GuestBookEntry[]> {
  if (approvedPromise && !force) return approvedPromise;
  approvedPromise = (async () => {
    let base: GuestBookEntry[] = [];
    try {
      base = normalizeRows(await fetchJson(DATA_URL));
    } catch {
      base = [];
    }
    let live: GuestBookEntry[] = [];
    if (GUESTBOOK_ENDPOINT) {
      try {
        const sep = GUESTBOOK_ENDPOINT.includes("?") ? "&" : "?";
        live = normalizeRows(await fetchJson(GUESTBOOK_ENDPOINT + sep + "_=" + Date.now()));
      } catch {
        live = [];
      }
    }
    const seen = new Set<string>();
    const merged: GuestBookEntry[] = [];
    for (const e of [...base, ...live]) {
      const key = (e.name + "|" + e.message).toLowerCase().replace(/\s+/g, " ").trim();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(e);
    }
    approved = merged;
    return merged;
  })();
  return approvedPromise;
}

function entryHtml(e: GuestBookEntry, pending = false): string {
  const meta = [e.location, fmtDate(e.date)].filter(Boolean).map(esc).join(" · ");
  return (
    '<li class="gb-entry' + (pending ? " gb-entry-pending" : "") + '">' +
    '<div class="gb-entry-head"><span class="gb-entry-name">' + esc(e.name) + "</span>" +
    (meta ? '<span class="gb-entry-meta">' + meta + "</span>" : "") +
    "</div>" +
    '<p class="gb-entry-msg">' + esc(e.message) + "</p>" +
    (pending ? '<span class="gb-badge">Pending curator approval (visible only to you)</span>' : "") +
    "</li>"
  );
}

function renderSignatures(): void {
  const list = el<HTMLUListElement>("[data-gb-list]");
  const approvedKeys = new Set(approved.map((e) => (e.name + "|" + e.message).toLowerCase().replace(/\s+/g, " ").trim()));
  // Once a pending entry has been approved and published, drop the local copy.
  const pending = readPending().filter((p) => !approvedKeys.has((p.name + "|" + p.message).toLowerCase().replace(/\s+/g, " ").trim()));
  writePending(pending);
  const html =
    [...pending].reverse().map((p) => entryHtml({ ...p, date: p.date || p.submittedAt.slice(0, 10) }, true)).join("") +
    approved.map((e) => entryHtml(e)).join("");
  list.innerHTML = html || '<li class="gb-empty">Be the first to sign the guest book.</li>';
  const count = el("[data-gb-count]");
  count.textContent = approved.length + (approved.length === 1 ? " signature" : " signatures");
}

const CSS = `
.gb-overlay{position:fixed;inset:0;z-index:130;background:radial-gradient(ellipse at 50% 40%,#3a2a20 0%,#241a14 55%,#140e0a 100%);color:#1E1915;font-family:Montserrat,system-ui,sans-serif;display:flex;flex-direction:column;opacity:0;transition:opacity .25s ease}
.gb-overlay[hidden]{display:none}
.gb-overlay.is-in{opacity:1}
.gb-top{flex:0 0 auto;display:flex;align-items:center;gap:14px;padding:12px 20px 8px;color:#F6EFE2}
.gb-brand{font-family:"Barlow Condensed",Teko,sans-serif;font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:28px;line-height:1}
.gb-brand small{display:block;font-family:Montserrat,sans-serif;font-size:10px;letter-spacing:.22em;color:#d8c7ad;margin-top:3px}
.gb-close{margin-left:auto;appearance:none;border:1px solid rgba(246,239,226,.5);background:transparent;color:#F6EFE2;font-family:"Barlow Condensed",Teko,sans-serif;font-size:19px;letter-spacing:.08em;text-transform:uppercase;padding:6px 14px;border-radius:4px;cursor:pointer;white-space:nowrap}
.gb-close:hover,.gb-close:focus-visible{background:rgba(246,239,226,.12)}
.gb-stage{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:6px 18px 22px}
.gb-book{position:relative;display:flex;width:min(1180px,100%);height:min(760px,100%);background:#3b2418;border-radius:10px 14px 14px 10px;padding:14px 16px 18px;box-shadow:0 30px 70px rgba(0,0,0,.6),inset 0 0 0 2px #5a3a26,inset 0 0 0 6px #2a1810}
.gb-page{position:relative;flex:1 1 0;min-width:0;background:#f7f0e1;overflow:auto;padding:34px 42px 30px;box-sizing:border-box}
.gb-left{border-radius:4px 0 0 4px;background:linear-gradient(90deg,#f7f0e1 82%,#e6d9c0 100%)}
.gb-right{border-radius:0 4px 4px 0;background:linear-gradient(270deg,#f7f0e1 82%,#e6d9c0 100%)}
.gb-spine{flex:0 0 10px;background:linear-gradient(90deg,#2a1810,#5a3a26,#2a1810)}
.gb-h{font-family:"Barlow Condensed",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.06em;font-size:44px;line-height:1;margin:0 0 6px;color:#3a2418}
.gb-rule{height:3px;width:84px;background:#D15B27;margin:0 0 14px}
.gb-lead{margin:0 0 18px;font-size:14px;line-height:1.5;color:#5a4636}
.gb-field{display:block;margin:0 0 14px}
.gb-label{display:flex;justify-content:space-between;font-family:"Barlow Condensed",Teko,sans-serif;font-size:19px;letter-spacing:.08em;text-transform:uppercase;color:#3a2418;margin-bottom:4px}
.gb-label em{font-style:normal;opacity:.55;font-size:16px}
.gb-input,.gb-text{width:100%;box-sizing:border-box;background:transparent;border:none;border-bottom:1.5px solid #b89f7c;padding:7px 2px;font:inherit;font-size:15px;color:#2a1810;border-radius:0}
.gb-input:focus,.gb-text:focus{outline:none;border-bottom-color:#D15B27;box-shadow:0 1px 0 #D15B27}
.gb-text{resize:vertical;min-height:120px;line-height:1.7;background:repeating-linear-gradient(transparent 0 1.68em,rgba(120,92,60,.28) 1.68em calc(1.68em + 1px))}
.gb-hp{position:absolute!important;left:-10000px!important;width:1px;height:1px;overflow:hidden}
.gb-actions{display:flex;align-items:center;gap:14px;margin-top:6px;flex-wrap:wrap}
.gb-submit{appearance:none;border:none;background:#D15B27;color:#fff;font-family:"Barlow Condensed",Teko,sans-serif;font-size:24px;letter-spacing:.08em;text-transform:uppercase;padding:9px 26px 7px;border-radius:4px;cursor:pointer;box-shadow:0 3px 0 #9c3f17}
.gb-submit:hover{background:#e06a34}
.gb-submit[disabled]{opacity:.6;cursor:default}
.gb-note{font-size:12px;color:#7a6654}
.gb-error{margin:10px 0 0;color:#a3331a;font-size:13px;min-height:1em}
.gb-done{text-align:center;padding:40px 10px}
.gb-done .gb-h{font-size:48px}
.gb-done p{font-size:15px;line-height:1.6;color:#5a4636}
.gb-done-actions{display:flex;gap:12px;justify-content:center;margin-top:22px;flex-wrap:wrap}
.gb-secondary{appearance:none;border:1px solid #b89f7c;background:transparent;color:#3a2418;font-family:"Barlow Condensed",Teko,sans-serif;font-size:20px;letter-spacing:.08em;text-transform:uppercase;padding:8px 18px 6px;border-radius:4px;cursor:pointer}
.gb-right-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.gb-count{font-family:"Barlow Condensed",Teko,sans-serif;font-size:18px;letter-spacing:.08em;text-transform:uppercase;color:#8a7259}
.gb-list{list-style:none;margin:0;padding:0}
.gb-entry{padding:12px 0 12px;border-bottom:1px solid rgba(120,92,60,.3)}
.gb-entry-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px}
.gb-entry-name{font-family:"Barlow Condensed",Teko,sans-serif;font-weight:600;font-size:26px;letter-spacing:.03em;color:#2a1810}
.gb-entry-meta{font-size:12px;color:#8a7259;letter-spacing:.04em}
.gb-entry-msg{margin:4px 0 0;font-size:14px;line-height:1.55;color:#3a2418;white-space:pre-wrap;overflow-wrap:anywhere}
.gb-entry-pending{background:rgba(209,91,39,.07);margin:6px -12px 0;padding:12px;border:1px dashed rgba(209,91,39,.55);border-radius:6px}
.gb-badge{display:inline-block;margin-top:8px;font-size:11px;letter-spacing:.04em;color:#9c3f17;border:1px solid rgba(209,91,39,.5);border-radius:20px;padding:2px 9px}
.gb-empty{padding:20px 0;color:#8a7259;font-style:italic}
@media (max-width:820px),(max-height:520px) and (orientation:landscape) and (max-width:1000px){
 .gb-book{flex-direction:column;height:100%;overflow:auto}
 .gb-page{flex:0 0 auto;overflow:visible;padding:24px 22px}
 .gb-left{border-radius:4px 4px 0 0;background:#f7f0e1}
 .gb-right{border-radius:0 0 4px 4px;background:#f7f0e1}
 .gb-spine{flex-basis:8px}
 .gb-h{font-size:36px}
}
`;

function injectStyles(): void {
  if (document.getElementById("gb-styles")) return;
  const style = document.createElement("style");
  style.id = "gb-styles";
  style.textContent = CSS;
  document.head.append(style);
  if (!document.getElementById("cb-font") && !document.getElementById("gb-font")) {
    const link = document.createElement("link");
    link.id = "gb-font";
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&display=swap";
    document.head.append(link);
  }
}

function formHtml(): string {
  return (
    '<div data-gb-form-wrap>' +
    '<h2 class="gb-h" id="gb-title">Sign the Guest Book</h2><div class="gb-rule"></div>' +
    '<p class="gb-lead">Leave your name and a note for the Hall. Every signature is read by the curator before it appears on the opposite page.</p>' +
    '<form data-gb-form novalidate>' +
    '<label class="gb-field"><span class="gb-label"><span>Name</span></span><input class="gb-input" name="name" maxlength="' + NAME_MAX + '" autocomplete="name" required></label>' +
    '<label class="gb-field"><span class="gb-label"><span>Location / Club / Team</span><em>optional</em></span><input class="gb-input" name="location" maxlength="' + LOC_MAX + '" autocomplete="organization"></label>' +
    '<label class="gb-field"><span class="gb-label"><span>Message</span><em data-gb-count-msg>0 / ' + MSG_MAX + '</em></span><textarea class="gb-text" name="message" maxlength="' + MSG_MAX + '" rows="5" required></textarea></label>' +
    '<div class="gb-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' +
    '<div class="gb-actions"><button type="submit" class="gb-submit" data-gb-submit>Sign Guest Book</button><span class="gb-note">Reviewed by the curator before publishing.</span></div>' +
    '<p class="gb-error" data-gb-error role="alert"></p>' +
    "</form></div>" +
    '<div class="gb-done" data-gb-done hidden></div>'
  );
}

function ensureRoot(): void {
  if (root) return;
  injectStyles();
  root = document.createElement("div");
  root.className = "gb-overlay";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "gb-title");
  root.innerHTML =
    '<div class="gb-top"><div class="gb-brand">Guest Book<small>Women\'s Goalkeeper Hall of Fame · Reception</small></div>' +
    '<button type="button" class="gb-close" data-gb-close>Close ✕</button></div>' +
    '<div class="gb-stage"><div class="gb-book">' +
    '<section class="gb-page gb-left">' + formHtml() + "</section>" +
    '<div class="gb-spine" aria-hidden="true"></div>' +
    '<section class="gb-page gb-right"><div class="gb-right-head"><div><h2 class="gb-h">Visitor Signatures</h2><div class="gb-rule"></div></div><span class="gb-count" data-gb-count></span></div>' +
    '<ul class="gb-list" data-gb-list aria-live="polite"><li class="gb-empty">Opening the guest book…</li></ul></section>' +
    "</div></div>";
  document.body.append(root);

  root.addEventListener("click", (event) => {
    const t = event.target as HTMLElement;
    if (t.closest("[data-gb-close]")) closeGuestBook();
    // Clicking the darkened area around the book backs out (never touches full screen).
    else if (open && (t === root || t.classList.contains("gb-stage"))) closeGuestBook();
    else if (t.closest("[data-gb-again]")) showForm();
  });
  root.addEventListener("input", (event) => {
    const t = event.target as HTMLElement;
    if (t instanceof HTMLTextAreaElement && t.name === "message") {
      el("[data-gb-count-msg]").textContent = t.value.length + " / " + MSG_MAX;
    }
  });
  root.addEventListener("submit", (event) => {
    const form = event.target as HTMLFormElement;
    if (!form.matches("[data-gb-form]")) return;
    event.preventDefault();
    void submit(form);
  });
  // Keep typing inside the book from reaching the hall's movement keys.
  root.addEventListener("keydown", (event) => event.stopPropagation());
  root.addEventListener("keyup", (event) => event.stopPropagation());
  document.addEventListener(
    "keydown",
    (event) => {
      if (!open || event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      closeGuestBook();
    },
    true,
  );
}

function showForm(): void {
  el("[data-gb-form-wrap]").hidden = false;
  el("[data-gb-done]").hidden = true;
  const form = el<HTMLFormElement>("[data-gb-form]");
  form.reset();
  el("[data-gb-count-msg]").textContent = "0 / " + MSG_MAX;
  el("[data-gb-error]").textContent = "";
  form.querySelector<HTMLInputElement>('[name="name"]')?.focus();
}

function showDone(name: string, delivered: boolean): void {
  el("[data-gb-form-wrap]").hidden = true;
  const done = el("[data-gb-done]");
  done.hidden = false;
  done.innerHTML =
    '<h2 class="gb-h">Thank you, ' + esc(name) + "!</h2><div class=\"gb-rule\" style=\"margin-left:auto;margin-right:auto\"></div>" +
    "<p>Your signature has been received and is waiting for the curator's approval. It is shown on the opposite page for you until it is published.</p>" +
    (delivered || !GUESTBOOK_ENDPOINT ? "" : "<p>We couldn't reach the guest book service just now, so your note is saved on this device.</p>") +
    '<div class="gb-done-actions"><button type="button" class="gb-secondary" data-gb-again>Sign again</button>' +
    '<button type="button" class="gb-submit" data-gb-close>Back to the Hall</button></div>';
  done.querySelector<HTMLButtonElement>("[data-gb-close]")?.focus();
}

async function postEntry(payload: { name: string; location: string; message: string; submittedAt: string }): Promise<boolean> {
  if (!GUESTBOOK_ENDPOINT) return false;
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(GUESTBOOK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body,
    });
    return res.ok;
  } catch {
    try {
      await fetch(GUESTBOOK_ENDPOINT, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
      return true; // opaque response; the request was sent
    } catch {
      return false;
    }
  }
}

async function submit(form: HTMLFormElement): Promise<void> {
  if (sending) return;
  const fd = new FormData(form);
  const name = String(fd.get("name") ?? "").trim().slice(0, NAME_MAX);
  const location = String(fd.get("location") ?? "").trim().slice(0, LOC_MAX);
  const message = String(fd.get("message") ?? "").trim().slice(0, MSG_MAX);
  const honey = String(fd.get("website") ?? "").trim();
  const err = el("[data-gb-error]");
  if (!name) {
    err.textContent = "Please write your name.";
    form.querySelector<HTMLInputElement>('[name="name"]')?.focus();
    return;
  }
  if (!message) {
    err.textContent = "Please leave a short message.";
    form.querySelector<HTMLTextAreaElement>('[name="message"]')?.focus();
    return;
  }
  err.textContent = "";
  const btn = el<HTMLButtonElement>("[data-gb-submit]");
  sending = true;
  btn.disabled = true;
  const submittedAt = new Date().toISOString();
  let delivered = false;
  try {
    if (!honey) delivered = await postEntry({ name, location, message, submittedAt });
  } finally {
    sending = false;
    btn.disabled = false;
  }
  if (!open) return;
  const pending = readPending();
  const now = new Date();
  const localDay = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  pending.push({ id: "local-" + submittedAt, name, location, message, date: localDay, submittedAt, delivered });
  writePending(pending);
  renderSignatures();
  showDone(name, delivered || !!honey);
  try {
    onSignedCb?.(name);
  } catch {
    /* host reaction is best-effort */
  }
}

export function isGuestBookOpen(): boolean {
  return open;
}

export function openGuestBook(opts?: { onSigned?: (name: string) => void }): void {
  ensureRoot();
  onSignedCb = opts?.onSigned ?? null;
  if (open) return;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  root!.hidden = false;
  document.body.classList.add("overlay-open");
  requestAnimationFrame(() => root!.classList.add("is-in"));
  showForm();
  renderSignatures();
  void loadApproved().then(() => {
    if (root) renderSignatures();
  });
}

export function closeGuestBook(): void {
  if (!root || !open) return;
  open = false;
  root.classList.remove("is-in");
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  lastFocus?.focus();
}
