// Shared museum modal in the Foundations / Honor Roll style: a paper sheet with a
// Teko heading, a Close button, Escape and backdrop to close.
import { isOverlayOpen } from "./overlay";

export interface Modal {
  root: HTMLElement;
  sheet: HTMLElement;
  body: HTMLElement;
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
}

export function makeModal(parent: HTMLElement, id: string, title: string, sub: string, extraClass = ""): Modal {
  const root = document.createElement("div");
  root.className = "overlay map-overlay foundations-overlay " + extraClass;
  root.hidden = true;
  const sheet = document.createElement("div");
  sheet.className = "map-sheet foundations-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", id + "-title");
  const head = document.createElement("div");
  head.className = "map-sheet-head";
  const h = document.createElement("div");
  const h2 = document.createElement("h2");
  h2.id = id + "-title";
  h2.textContent = title;
  h.append(h2);
  if (sub) {
    const p = document.createElement("p");
    p.textContent = sub;
    h.append(p);
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Close";
  head.append(h, close);
  const body = document.createElement("div");
  body.className = "modal-body";
  sheet.append(head, body);
  root.append(sheet);
  parent.append(root);

  let open = false;
  let lastFocus: HTMLElement | null = null;
  const m: Modal = {
    root,
    sheet,
    body,
    isOpen: () => open,
    open: () => {
      if (open) return;
      open = true;
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (document.pointerLockElement) document.exitPointerLock();
      root.hidden = false;
      close.focus();
    },
    close: () => {
      if (!open) return;
      open = false;
      root.hidden = true;
      lastFocus?.focus();
    },
  };
  close.addEventListener("click", () => m.close());
  root.addEventListener("click", (event) => {
    if (event.target === root) m.close();
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && open && !isOverlayOpen()) {
        event.preventDefault();
        m.close();
      }
    },
    true,
  );
  return m;
}
