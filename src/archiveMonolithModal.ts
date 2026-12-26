import { makeModal, type Modal } from "./modal";
import { findArchiveMonolith, type ArchiveMonolithSpec } from "./americanArchiveData";
import { archiveMonolithPhotoUrl, archiveWalkLabel, ARCHIVE_UNIFIED_MONOLITHS, MONO_00_ARCHIVE_PHOTOS } from "./americanArchive";


let lightbox: HTMLElement | null = null;
let lightboxImg: HTMLImageElement | null = null;
let lightboxCap: HTMLElement | null = null;
let lightboxReturnFocus: HTMLElement | null = null;

function closeArchivePhotoLightbox(): void {
  if (!lightbox || lightbox.hidden) return;
  lightbox.hidden = true;
  lightbox.style.display = "none";
  lightboxReturnFocus?.focus();
  lightboxReturnFocus = null;
}

function isArchivePhotoLightboxOpen(): boolean {
  return !!lightbox && !lightbox.hidden;
}

function ensureArchivePhotoLightbox(): void {
  if (lightbox || !modal) return;
  const lb = document.createElement("div");
  lb.className = "archive-monolith-lightbox";
  lb.hidden = true;
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-modal", "true");
  lb.setAttribute("aria-label", "Archival photograph, enlarged");
  lb.style.cssText =
    "position:fixed;inset:0;z-index:10050;display:none;flex-direction:column;align-items:center;justify-content:center;" +
    "gap:14px;padding:28px;background:rgba(24,17,11,0.965);cursor:zoom-out;";
  const img = document.createElement("img");
  img.alt = "";
  img.style.cssText =
    "max-width:min(94vw,1200px);max-height:76vh;object-fit:contain;background:#f3ecdf;padding:10px;" +
    "border:8px solid #4a3424;outline:2px solid #c2a05c;outline-offset:-6px;box-shadow:0 18px 50px rgba(0,0,0,0.45);cursor:default;";
  const cap = document.createElement("p");
  cap.style.cssText =
    "margin:0;max-width:min(92vw,900px);text-align:center;color:#f4ecdc;font-family:Georgia,'EB Garamond',serif;" +
    "font-size:15px;line-height:1.5;";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close photo";
  close.setAttribute("data-archive-photo-close", "");
  close.style.cssText =
    "position:absolute;top:16px;right:18px;cursor:pointer;border:1px solid #c2a05c;background:#4a3424;color:#f7f2e8;" +
    "padding:8px 14px;border-radius:4px;font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.04em;";
  close.addEventListener("click", (e) => {
    e.stopPropagation();
    closeArchivePhotoLightbox();
  });
  lb.append(close, img, cap);
  lb.addEventListener("click", (e) => {
    if (e.target === lb) closeArchivePhotoLightbox();
  });
  document.body.append(lb);
  lightbox = lb;
  lightboxImg = img;
  lightboxCap = cap;
  // Window capture runs before the modal's own Escape handler, so the first Escape closes only
  // the enlarged photo and leaves the monolith reading view open.
  window.addEventListener(
    "keydown",
    (event) => {
      if (!isArchivePhotoLightboxOpen()) return;
      if (event.key === "Escape" || event.key === "Backspace") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeArchivePhotoLightbox();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.stopImmediatePropagation();
      }
    },
    true,
  );
}

function openArchivePhotoLightbox(src: string, alt: string, caption: string, from: HTMLElement): void {
  ensureArchivePhotoLightbox();
  if (!lightbox || !lightboxImg || !lightboxCap) return;
  lightboxImg.src = src;
  lightboxImg.alt = alt;
  lightboxCap.textContent = caption;
  lightboxReturnFocus = from;
  lightbox.hidden = false;
  lightbox.style.display = "flex";
  (lightbox.querySelector("button") as HTMLButtonElement | null)?.focus();
}

/** Monolith #1 archival photo gallery: three framed thumbnails, each opening an enlarged view with its caption. */
function buildArchivePhotoGallery(): HTMLElement {
  const box = document.createElement("section");
  box.className = "archive-monolith-photos";
  box.setAttribute("aria-label", "Archival photographs");
  box.style.cssText =
    "margin-top:6px;padding:16px 16px 18px;border:1px solid rgba(181,145,79,0.55);border-radius:8px;" +
    "background:linear-gradient(180deg,#fbf7ee 0%,#f2ead9 100%);display:flex;flex-direction:column;gap:12px;";
  const head = document.createElement("div");
  head.textContent = "Archival Photographs";
  head.style.cssText =
    "text-align:center;font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:700;" +
    "letter-spacing:0.12em;text-transform:uppercase;color:#8a6f3f;";
  const hint = document.createElement("div");
  hint.textContent = "Select a photograph to view it enlarged.";
  hint.style.cssText =
    "text-align:center;font-family:Georgia,'EB Garamond',serif;font-style:italic;font-size:14px;color:#6b5a42;margin-top:-6px;";
  const row = document.createElement("div");
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:18px;justify-content:center;align-items:flex-start;";
  for (const photo of MONO_00_ARCHIVE_PHOTOS) {
    const src = archiveMonolithPhotoUrl(photo.file);
    const fullCaption = photo.caption + (photo.credit ? " \u2014 " + photo.credit : "");
    const fig = document.createElement("figure");
    fig.style.cssText = "margin:0;flex:0 1 220px;max-width:240px;display:flex;flex-direction:column;gap:8px;align-items:center;";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "archive-monolith-photo";
    btn.setAttribute("aria-label", "Enlarge: " + photo.alt);
    btn.style.cssText =
      "cursor:zoom-in;padding:6px;border:6px solid #4a3424;outline:2px solid #c2a05c;outline-offset:-5px;border-radius:2px;" +
      "background:#f3ecdf;height:300px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(60,42,24,0.22);";
    const img = document.createElement("img");
    img.src = src;
    img.alt = photo.alt;
    img.loading = "lazy";
    img.decoding = "async";
    img.style.cssText = "display:block;max-height:276px;max-width:100%;width:auto;height:auto;object-fit:contain;";
    btn.append(img);
    btn.addEventListener("click", () => openArchivePhotoLightbox(src, photo.alt, fullCaption, btn));
    const cap = document.createElement("figcaption");
    cap.style.cssText =
      "font-family:Georgia,'EB Garamond',serif;font-size:13.5px;line-height:1.45;color:#3a2f22;text-align:center;";
    cap.textContent = photo.caption;
    if (photo.credit) {
      const cr = document.createElement("div");
      cr.textContent = photo.credit;
      cr.style.cssText =
        "margin-top:3px;font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:11px;font-weight:600;letter-spacing:0.04em;color:#6e5632;";
      cap.append(cr);
    }
    fig.append(btn, cap);
    row.append(fig);
  }
  box.append(head, hint, row);
  return box;
}

let modal: Modal | null = null;
let titleEl: HTMLElement | null = null;
let subEl: HTMLElement | null = null;
let currentIndex = 0;

interface UnifiedEntry {
  primary: ArchiveMonolithSpec;
  partner: ArchiveMonolithSpec | null;
}

function unifiedEntries(): UnifiedEntry[] {
  const out: UnifiedEntry[] = [];
  for (const layout of ARCHIVE_UNIFIED_MONOLITHS) {
    const primary = findArchiveMonolith(layout.id);
    if (!primary) continue;
    const partner = layout.partnerId ? findArchiveMonolith(layout.partnerId) ?? null : null;
    out.push({ primary, partner });
  }
  return out;
}

function indexForId(id: string): number {
  const entries = unifiedEntries();
  const i = entries.findIndex((e) => e.primary.id === id || e.partner?.id === id);
  return i < 0 ? 0 : i;
}

export function mountArchiveMonolithModal(parent: HTMLElement): void {
  if (modal) return;
  const created = makeModal(
    parent,
    "archive-monolith",
    "American Goalkeeping Archive",
    "Archive Monolith",
    "archive-monolith-overlay",
  );
  modal = created;
  titleEl = created.sheet.querySelector("#archive-monolith-title");
  subEl = created.sheet.querySelector(".map-sheet-head p");
  // Arrow keys step through the Archive history while the monolith reading view is open.
  // Escape is left to the modal's own handler.
  window.addEventListener(
    "keydown",
    (event) => {
      if (!modal?.isOpen()) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      event.preventDefault();
      stepMonolith(event.key === "ArrowRight" ? 1 : -1);
    },
    false,
  );
}

function scrollModalTop(): void {
  if (!modal) return;
  modal.body.scrollTo({ top: 0, behavior: "smooth" });
  modal.sheet.scrollTo({ top: 0, behavior: "smooth" });
  modal.body.scrollTop = 0;
}

function stepMonolith(delta: number): void {
  const entries = unifiedEntries();
  const next = currentIndex + delta;
  if (next < 0 || next >= entries.length) return;
  renderUnified(next);
  scrollModalTop();
}

function appendHalf(wrap: HTMLElement, spec: ArchiveMonolithSpec, accentHex: string, showHeading: boolean): void {
  if (showHeading) {
    const head = document.createElement("div");
    head.style.cssText = "display:flex;flex-direction:column;gap:4px;margin-top:4px;";
    const eyebrow = document.createElement("div");
    eyebrow.textContent = spec.subtitle;
    eyebrow.style.cssText =
      "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:700;" +
      "letter-spacing:0.08em;text-transform:uppercase;color:" + accentHex + ";";
    const h = document.createElement("h3");
    const walkNum = archiveWalkLabel(spec.id);
    h.textContent = spec.title;
    h.dataset.walk = walkNum;
    h.style.cssText =
      "margin:0;font-family:Georgia,'EB Garamond',serif;font-size:24px;font-weight:700;line-height:1.25;color:#1c1813;";
    head.append(eyebrow, h);
    wrap.append(head);
  }

  for (const para of spec.paragraphs) {
    const p = document.createElement("p");
    p.textContent = para;
    p.style.cssText = "margin:0;font-size:17px;line-height:1.64;color:#241e18;";
    wrap.append(p);
  }

  if (spec.quotes && spec.quotes.length > 0) {
    for (const q of spec.quotes) {
      const boxEl = document.createElement("blockquote");
      boxEl.style.cssText =
        "margin:2px 0;padding:12px 16px;border-left:4px solid #b5914f;border-radius:0 6px 6px 0;" +
        "background:rgba(181,145,79,0.10);display:flex;flex-direction:column;gap:6px;";

      const qText = document.createElement("p");
      qText.textContent = "“" + q.text + "”";
      qText.style.cssText = "margin:0;font-size:16px;line-height:1.55;font-style:italic;color:#1f1912;";

      const citeRow = document.createElement("div");
      citeRow.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;" +
        "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;color:#5d4d37;";

      const citeSpan = document.createElement("span");
      citeSpan.textContent = "— " + q.cite;
      citeRow.append(citeSpan);

      if (q.url && /^https?:\/\//.test(q.url)) {
        const link = document.createElement("a");
        link.href = q.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Source ↗";
        link.style.cssText =
          "color:" + accentHex + ";font-weight:700;text-decoration:underline;white-space:nowrap;";
        citeRow.append(link);
      }

      boxEl.append(qText, citeRow);
      wrap.append(boxEl);
    }
  }
}

function navCard(label: string, title: string, dir: -1 | 1, disabled: boolean): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = dir < 0 ? "archive-monolith-prev" : "archive-monolith-next";
  btn.disabled = disabled;
  btn.style.cssText =
    "cursor:" + (disabled ? "default" : "pointer") + ";flex:1 1 0;min-width:0;min-height:78px;display:flex;align-items:center;gap:14px;" +
    "justify-content:" + (dir < 0 ? "flex-start" : "flex-end") + ";text-align:" + (dir < 0 ? "left" : "right") + ";" +
    "padding:16px 20px;border-radius:8px;border:1px solid rgba(181,145,79,0.65);" +
    (dir < 0 ? "border-left:6px solid #8a6f3f;" : "border-right:6px solid #8a6f3f;") +
    "background:linear-gradient(180deg,#fbf7ee 0%,#f2ead9 100%);color:#241e18;box-shadow:0 1px 2px rgba(36,30,24,0.08);" +
    "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;opacity:" + (disabled ? "0.38" : "1") + ";";
  const arrow = document.createElement("span");
  arrow.textContent = dir < 0 ? "←" : "→";
  arrow.setAttribute("aria-hidden", "true");
  arrow.style.cssText =
    "flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;" +
    "background:#5a4630;color:#f7f2e8;font-size:21px;line-height:1;";
  const col = document.createElement("span");
  col.style.cssText = "display:flex;flex-direction:column;gap:4px;min-width:0;";
  const cue = document.createElement("span");
  cue.textContent = label;
  cue.style.cssText = "font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#8a6f3f;";
  const t = document.createElement("span");
  t.textContent = title;
  t.style.cssText = "font-family:Georgia,'EB Garamond',serif;font-size:18px;font-weight:700;line-height:1.25;color:#1f1912;";
  col.append(cue, t);
  if (dir < 0) btn.append(arrow, col);
  else btn.append(col, arrow);
  if (!disabled) {
    btn.addEventListener("click", () => stepMonolith(dir));
    btn.addEventListener("mouseenter", () => {
      btn.style.background = "linear-gradient(180deg,#fdfaf3 0%,#efe3cb 100%)";
      btn.style.boxShadow = "0 3px 10px rgba(36,30,24,0.14)";
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.background = "linear-gradient(180deg,#fbf7ee 0%,#f2ead9 100%)";
      btn.style.boxShadow = "0 1px 2px rgba(36,30,24,0.08)";
    });
  }
  return btn;
}

function renderUnified(index: number): void {
  if (!modal) return;
  const entries = unifiedEntries();
  const entry = entries[index];
  if (!entry) return;
  currentIndex = index;
  const spec = entry.primary;
  const isRed = spec.series === "red";
  const accentHex = isRed ? "#7c3530" : "#34485e";

  if (titleEl) titleEl.textContent = spec.title;
  if (subEl) subEl.textContent = spec.badge;

  modal.body.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.style.cssText =
    "display:flex;flex-direction:column;gap:16px;padding:6px 2px 10px;color:#241e18;font-family:Georgia,'EB Garamond',serif;";

  // First half: its eyebrow, then the story (the modal header already carries the title).
  const eyebrow = document.createElement("div");
  eyebrow.textContent = spec.subtitle;
  eyebrow.style.cssText =
    "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:700;" +
    "letter-spacing:0.08em;text-transform:uppercase;color:" + accentHex + ";";
  wrap.append(eyebrow);
  appendHalf(wrap, spec, accentHex, false);

  if (entry.partner) {
    const partnerAccent = entry.partner.series === "red" ? "#7c3530" : "#34485e";
    appendHalf(wrap, entry.partner, partnerAccent, true);
  }

  // Monolith #1 archival photographs
  if (spec.id === "mono-00") {
    wrap.append(buildArchivePhotoGallery());
  }

  // Sequential reading navigation
  const nav = document.createElement("div");
  nav.className = "archive-monolith-nav";
  nav.style.cssText =
    "margin-top:8px;padding-top:16px;border-top:1px solid rgba(143,116,75,0.35);display:flex;flex-direction:column;gap:10px;";
  const progress = document.createElement("div");
  progress.className = "archive-monolith-progress";
  progress.textContent = index + 1 + " of " + entries.length;
  progress.style.cssText =
    "text-align:center;font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:700;" +
    "letter-spacing:0.12em;text-transform:uppercase;color:#8a6f3f;";
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:14px;align-items:stretch;";
  const prev = entries[index - 1];
  const next = entries[index + 1];
  row.append(
    navCard("← Previous", prev ? prev.primary.title : "Start of the Archive", -1, !prev),
    navCard("Next →", next ? next.primary.title : "End of the Archive", 1, !next),
  );
  nav.append(progress, row);
  wrap.append(nav);

  modal.body.append(wrap);
}

export function openArchiveMonolith(id: string): void {
  if (!modal) return;
  closeArchivePhotoLightbox();
  renderUnified(indexForId(id));
  modal.open();
  modal.body.scrollTop = 0;
}

export function isArchiveMonolithOpen(): boolean {
  return modal?.isOpen() ?? false;
}
