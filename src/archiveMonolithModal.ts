import { makeModal, type Modal } from "./modal";
import { findArchiveMonolith, type ArchiveMonolithSpec } from "./americanArchiveData";
import { archiveWalkLabel } from "./americanArchive";

let modal: Modal | null = null;
let titleEl: HTMLElement | null = null;
let subEl: HTMLElement | null = null;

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
  const accentHex = isRed ? "#7c3530" : "#325343";
  const accentSoft = isRed ? "rgba(124, 53, 48, 0.10)" : "rgba(50, 83, 67, 0.10)";
  const seriesLabel = isRed ? "Crimson Series · Era A" : "Forest Series · Era B";

  // TEMPORARY walk number in the modal header (Billy t853u).
  if (titleEl) titleEl.textContent = (archiveWalkLabel(spec.id) ? archiveWalkLabel(spec.id) + "  " : "") + spec.title;
  if (subEl) subEl.textContent = spec.badge;

  modal.body.innerHTML = "";

  const wrap = document.createElement("div");
  wrap.style.cssText =
    "display:flex;flex-direction:column;gap:16px;padding:6px 2px 8px;color:#241e18;font-family:Georgia,'EB Garamond',serif;";

  const banner = document.createElement("div");
  banner.style.cssText =
    "display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;" +
    "padding:10px 14px;border-radius:6px;border-left:5px solid " +
    accentHex +
    ";background:" +
    accentSoft +
    ";font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;";

  const seriesSpan = document.createElement("span");
  seriesSpan.textContent = seriesLabel;
  seriesSpan.style.cssText =
    "font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:" + accentHex + ";";

  const subSpan = document.createElement("span");
  subSpan.textContent = spec.subtitle;
  subSpan.style.cssText = "font-size:12px;font-weight:600;color:#5a4d3c;";

  banner.append(seriesSpan, subSpan);
  wrap.append(banner);

  for (const para of spec.paragraphs) {
    const p = document.createElement("p");
    p.textContent = para;
    p.style.cssText = "margin:0;font-size:17px;line-height:1.62;color:#241e18;";
    wrap.append(p);
  }

  if (spec.companionId) {
    const comp = findArchiveMonolith(spec.companionId);
    if (comp) {
      const footer = document.createElement("div");
      footer.style.cssText =
        "margin-top:6px;padding-top:14px;border-top:1px solid rgba(143,116,75,0.35);" +
        "display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;";

      const hint = document.createElement("span");
      hint.textContent =
        spec.role === "intro"
          ? "Next along the winding path:"
          : "Companion monolith in this pairing:";
      hint.style.cssText =
        "font-family:Montserrat,'Helvetica Neue',Arial,sans-serif;font-size:12px;font-weight:600;color:#6c5a3e;";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = comp.title + " →";
      const compAccent = comp.series === "red" ? "#7c3530" : "#325343";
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
