import { makeModal, type Modal } from "./modal";
import { findArchiveMonolith, type ArchiveMonolithSpec } from "./americanArchiveData";
import { archiveWalkLabel } from "./americanArchive";

let modal: Modal | null = null;
let titleEl: HTMLElement | null = null;
let subEl: HTMLElement | null = null;

const STATUS_META: Record<NonNullable<ArchiveMonolithSpec["reviewStatus"]>, { label: string; bg: string; fg: string }> = {
  ready: { label: "Ready to review", bg: "rgba(50, 83, 67, 0.14)", fg: "#2a4a3a" },
  quote: { label: "Clipping check pending", bg: "rgba(181, 145, 79, 0.22)", fg: "#6e511e" },
  decision: { label: "Editorial check", bg: "rgba(124, 53, 48, 0.13)", fg: "#7c3530" },
};

export function mountArchiveMonolithModal(parent: HTMLElement): void {
  if (modal) return;
  const created = makeModal(
    parent,
    "archive-monolith",
    "American Goalkeeping Archive",
    "Paired Era Monolith",
    "archive-monolith-overlay",
  );
  modal = created;
  titleEl = created.sheet.querySelector("#archive-monolith-title");
  subEl = created.sheet.querySelector(".map-sheet-head p");
}

function renderMonolith(spec: ArchiveMonolithSpec): void {
  if (!modal) return;
  const isRed = spec.series === "red";
  const accentHex = isRed ? "#7c3530" : "#34485e";
  const accentSoft = isRed ? "rgba(124, 53, 48, 0.09)" : "rgba(52, 72, 94, 0.09)";
  const walkNum = archiveWalkLabel(spec.id);
  const seriesLabel =
    spec.pairLabel === "31"
      ? "Exit Monolith · #31"
      : (isRed ? "Brick Red Face" : "Slate-Navy Face") + " · Pair " + spec.pairLabel;

  if (titleEl) titleEl.textContent = (walkNum ? walkNum + "  " : "") + spec.title;
  if (subEl) subEl.textContent = spec.badge;

  modal.body.innerHTML = "";

  const wrap = document.createElement("div");
  wrap.style.cssText =
    "display:flex;flex-direction:column;gap:16px;padding:6px 2px 10px;color:#241e18;font-family:Georgia,'EB Garamond',serif;";

  // Eyebrow / series banner
  const banner = document.createElement("div");
  banner.style.cssText =
    "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;" +
    "padding:10px 14px;border-radius:6px;border-left:5px solid " +
    accentHex +
    ";background:" +
    accentSoft +
    ";font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;";

  const leftCol = document.createElement("div");
  leftCol.style.cssText = "display:flex;flex-direction:column;gap:3px;";

  const seriesSpan = document.createElement("span");
  seriesSpan.textContent = seriesLabel;
  seriesSpan.style.cssText =
    "font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:" + accentHex + ";";

  const subSpan = document.createElement("span");
  subSpan.textContent = spec.subtitle;
  subSpan.style.cssText = "font-size:13px;font-weight:600;color:#4a3e30;";

  leftCol.append(seriesSpan, subSpan);
  banner.append(leftCol);

  if (spec.reviewStatus && STATUS_META[spec.reviewStatus]) {
    const st = STATUS_META[spec.reviewStatus];
    const pill = document.createElement("span");
    pill.textContent = st.label;
    pill.style.cssText =
      "font-size:11px;font-weight:700;letter-spacing:0.04em;padding:4px 9px;border-radius:999px;background:" +
      st.bg +
      ";color:" +
      st.fg +
      ";";
    banner.append(pill);
  }
  wrap.append(banner);

  // Main narrative paragraphs
  for (const para of spec.paragraphs) {
    const p = document.createElement("p");
    p.textContent = para;
    p.style.cssText = "margin:0;font-size:17px;line-height:1.64;color:#241e18;";
    wrap.append(p);
  }

  // Featured verbatim quotes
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

  // Featured keepers
  if (spec.featured && spec.featured.length > 0) {
    const featWrap = document.createElement("div");
    featWrap.style.cssText =
      "display:flex;flex-direction:column;gap:8px;padding-top:4px;";

    const featTitle = document.createElement("div");
    featTitle.textContent = "Featured Keepers";
    featTitle.style.cssText =
      "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:11px;font-weight:700;" +
      "letter-spacing:0.08em;text-transform:uppercase;color:#6c5a3e;";

    const chipRow = document.createElement("div");
    chipRow.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;";

    for (const f of spec.featured) {
      const chip = document.createElement("span");
      chip.textContent = f;
      chip.style.cssText =
        "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:600;" +
        "padding:4px 9px;border-radius:4px;background:rgba(36,30,24,0.06);color:#2d251c;border:1px solid rgba(143,116,75,0.28);";
      chipRow.append(chip);
    }

    featWrap.append(featTitle, chipRow);
    wrap.append(featWrap);
  }

  // Curatorial & Source Notes (kept off the 3D wall, shown honestly here for review)
  if (spec.quoteNote || (spec.editorialNotes && spec.editorialNotes.length > 0)) {
    const notesBox = document.createElement("div");
    notesBox.style.cssText =
      "margin-top:2px;padding:12px 14px;border-radius:6px;background:rgba(36,30,24,0.045);" +
      "border:1px solid rgba(143,116,75,0.32);display:flex;flex-direction:column;gap:6px;";

    const notesHead = document.createElement("div");
    notesHead.textContent = "Curatorial & Source Notes";
    notesHead.style.cssText =
      "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:11px;font-weight:700;" +
      "letter-spacing:0.08em;text-transform:uppercase;color:#6c5a3e;";
    notesBox.append(notesHead);

    const list = document.createElement("ul");
    list.style.cssText =
      "margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px;" +
      "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12.5px;line-height:1.5;color:#4a3f33;";

    if (spec.quoteNote) {
      const li = document.createElement("li");
      li.textContent = "Quote provenance: " + spec.quoteNote;
      list.append(li);
    }
    if (spec.editorialNotes) {
      for (const note of spec.editorialNotes) {
        const li = document.createElement("li");
        li.textContent = note;
        list.append(li);
      }
    }
    notesBox.append(list);
    wrap.append(notesBox);
  }

  // Companion monolith navigation
  if (spec.companionId) {
    const comp = findArchiveMonolith(spec.companionId);
    if (comp) {
      const footer = document.createElement("div");
      footer.style.cssText =
        "margin-top:4px;padding-top:14px;border-top:1px solid rgba(143,116,75,0.35);" +
        "display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;";

      const hint = document.createElement("span");
      hint.textContent =
        spec.role === "intro"
          ? "Start of the winding path:"
          : "Companion monolith in this pairing:";
      hint.style.cssText =
        "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:600;color:#6c5a3e;";

      const btn = document.createElement("button");
      btn.type = "button";
      const compNum = archiveWalkLabel(comp.id);
      btn.textContent = (compNum ? compNum + " " : "") + comp.title + " →";
      const compAccent = comp.series === "red" ? "#7c3530" : "#34485e";
      btn.style.cssText =
        "cursor:pointer;border:1px solid " +
        compAccent +
        ";background:" +
        compAccent +
        ";color:#f7f2e8;padding:8px 14px;border-radius:5px;" +
        "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:600;letter-spacing:0.03em;";
      btn.addEventListener("click", () => renderMonolith(comp));

      footer.append(hint, btn);
      wrap.append(footer);
    }
  }

  modal.body.append(wrap);
}

export function openArchiveMonolith(id: string): void {
  const spec = findArchiveMonolith(id);
  if (!spec || !modal) return;
  renderMonolith(spec);
  modal.open();
}

export function isArchiveMonolithOpen(): boolean {
  return modal?.isOpen() ?? false;
}
