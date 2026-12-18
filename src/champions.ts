// "Champions & Their Keepers": the wall spread after the glass wall opens this
// tabbed overlay listing every final and the goalkeeper in net.
import raw from "./data/champions.json";
import { inductees } from "./data";
import { openKeeper } from "./overlay";
import { makeModal, type Modal } from "./modal";

export type ChampEntry = { year: number; season?: string; league?: string; edition?: string; winner: string; winnerCode: string; goalkeeper: string; finalNote: string; inHall: boolean };
export type Tournament = { id: string; name: string; entries: ChampEntry[] };

export const TOURNAMENTS = (raw as { tournaments: Tournament[] }).tournaments;
export const TAB_NAMES: Record<string, string> = { wwc: "World Cup", oly: "Olympics", euro: "UEFA Euro", uwcl: "Champions League", uscl: "U.S. Pro Leagues", concacaf: "CONCACAF W", copa: "Copa América", afc: "Asian Cup", caf: "WAFCON", ofc: "OFC Nations Cup" };
const FULL: Record<string, string> = {
  wwc: "FIFA Women's World Cup",
  oly: "Olympic Women's Football Tournament",
  euro: "UEFA Women's Euro",
  uwcl: "UEFA Women's Champions League",
  concacaf: "CONCACAF W Championship",
  copa: "CONMEBOL Copa América Femenina",
  afc: "AFC Women's Asian Cup",
  caf: "Women's Africa Cup of Nations",
  ofc: "OFC Women's Nations Cup",
};

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
export function inducteeYear(name: string): number | undefined {
  const n = norm(name);
  return inductees.find((k) => norm(k.name) === n || norm(k.name).startsWith(n) || n.startsWith(norm(k.name)))?.year;
}

let modal: Modal | null = null;
let selectTabById: ((id: string) => void) | null = null;

export function isChampionsOpen(): boolean {
  return modal?.isOpen() ?? false;
}

export function openChampions(tabId?: string): void {
  if (tabId) selectTabById?.(tabId);
  modal?.open();
}

export function mountChampionsOverlay(parent: HTMLElement): void {
  modal = makeModal(parent, "champions", "Champions & Their Keepers", "Every final of the major women's tournaments, and the goalkeeper who was in net for the winners.", "champions-overlay");
  const tabs = document.createElement("div");
  tabs.className = "foundations-tabs";
  tabs.setAttribute("role", "tablist");
  const panels = document.createElement("div");
  panels.className = "foundations-panels";
  const buttons: HTMLButtonElement[] = [];
  const sections: HTMLElement[] = [];
  const select = (i: number) => {
    buttons.forEach((b, j) => {
      b.classList.toggle("is-active", i === j);
      b.setAttribute("aria-selected", i === j ? "true" : "false");
      b.tabIndex = i === j ? 0 : -1;
      sections[j].hidden = i !== j;
    });
  };
  TOURNAMENTS.forEach((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "foundations-tab";
    b.id = "ctab-" + t.id;
    b.setAttribute("role", "tab");
    b.textContent = TAB_NAMES[t.id] ?? t.name;
    b.addEventListener("click", () => select(i));
    tabs.append(b);
    buttons.push(b);
    const sec = document.createElement("section");
    sec.className = "foundations-panel champ-panel";
    sec.setAttribute("role", "tabpanel");
    sec.setAttribute("aria-labelledby", b.id);
    const h = document.createElement("h3");
    h.textContent = FULL[t.id] ?? t.name;
    const sub = document.createElement("p");
    sub.className = "foundations-years";
    const ys = t.entries.map((e) => e.year);
    sub.textContent = Math.min(...ys) + "–" + Math.max(...ys) + " · " + t.entries.length + " finals";
    const table = document.createElement("table");
    table.className = "champ-table";
    // The World Cup and Olympics tabs (the World & Olympic Champions board) list no final scorelines.
    const noScores = t.id === "wwc" || t.id === "oly";
    table.innerHTML = noScores
      ? "<thead><tr><th>Year</th><th>Champion</th><th>Goalkeeper in net</th></tr></thead>"
      : "<thead><tr><th>Year</th><th>Champion</th><th>Final</th><th>Goalkeeper in net</th></tr></thead>";
    if (noScores) table.classList.add("champ-table-noscore");
    const tb = document.createElement("tbody");
    for (const e of [...t.entries].sort((a, b) => b.year - a.year)) {
      const tr = document.createElement("tr");
      const td = (text: string, cls = "") => {
        const c = document.createElement("td");
        c.textContent = text;
        if (cls) c.className = cls;
        tr.append(c);
        return c;
      };
      td(String(e.year), "champ-year");
      const team = td(e.winner, "champ-team");
      if (noScores) {
        // Keep the pre-1991 edition name (tournament/host), which is not a scoreline.
        if (e.edition) {
          const ed = document.createElement("span");
          ed.className = "champ-edition";
          ed.textContent = e.edition;
          team.append(ed);
        }
      } else td(e.edition ? e.edition + " · " + e.finalNote : e.finalNote, "champ-note");
      const gk = td("", "champ-gk");
      const y = e.inHall ? inducteeYear(e.goalkeeper) : undefined;
      if (y) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "champ-gk-link";
        btn.textContent = e.goalkeeper;
        btn.addEventListener("click", () => openKeeper(y));
        gk.append(btn);
      } else gk.append(document.createTextNode(e.goalkeeper));
      tb.append(tr);
    }
    table.append(tb);
    sec.append(h, sub, table);
    panels.append(sec);
    sections.push(sec);
  });
  tabs.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const i = buttons.findIndex((b) => b.classList.contains("is-active"));
    const n = (i + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length;
    select(n);
    buttons[n].focus();
  });
  selectTabById = (id: string) => {
    const idx = TOURNAMENTS.findIndex((t) => t.id === id);
    if (idx >= 0) select(idx);
  };
  select(0);
  modal.body.append(tabs, panels);
}
