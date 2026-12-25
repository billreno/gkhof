// Hall of Fame search panel, opened ONLY from the hanging cursive "Can't find what you're
// looking for?" sign in the Research Library. A focused search box over the museum's real data:
// Hall of Fame inductees, Today's Stars, Honor Roll, Champions & Their Keepers, the College
// Goalkeeper Yearbook (schools, college goalkeepers, archive sections), Pre-1991 Pathway stops,
// World Cup mascot pins, and the museum's rooms / exhibits. Nothing is fabricated.
import { inductees } from "./data";
import { openKeeper } from "./overlay";
import { makeModal, type Modal } from "./modal";
import { TOURNAMENTS, TAB_NAMES, inducteeYear } from "./champions";
import { STARS } from "./stars";
import { HONOR_KEEPERS } from "./honors";
import { MASCOT_PINS } from "./mascotPins";
import { PRE1991_STOPS } from "./pre1991Tournaments";
import { loadCollegeBookData } from "./collegeBook";

export interface LibrarySearchActions {
  champions: (tabId?: string) => void;
  stars: (index: number) => void;
  honors: () => void;
  collegeBook: (opts?: { school?: string; archiveSection?: string }) => void;
  map: (view?: "world" | "us") => void;
  foundations: () => void;
  milestone: (id: "titleIx" | "dallasSting") => void;
  pre1991: (index: number) => void;
  mascot: (id: string) => void;
  intlSoccer: () => void;
  guestBook: () => void;
  gkhofBook: () => void;
  gkWars: () => void;
  browseShelves: () => void;
  chalkboards: () => void;
  goTo: (place: "library" | "shop") => void;
}

type Entry = {
  label: string;
  note: string;
  group: string;
  /** Extra searchable text (country, club, tournament...). */
  keywords: string;
  run: () => void;
  /** Lower sorts first among equal match quality. */
  rank: number;
};

const CSS = `
@font-face{font-family:"GKHOF Dancing Script";font-weight:700;font-style:normal;font-display:swap;src:url("${import.meta.env.BASE_URL || "./"}fonts/DancingScript-Bold.ttf") format("truetype")}
.hof-search-overlay .foundations-sheet{width:min(720px,100%);height:min(86vh,700px)}
.hof-search-overlay .map-sheet-head h2{font-family:"GKHOF Dancing Script","Brush Script MT","Segoe Script",cursive;font-weight:700;letter-spacing:.01em;text-transform:none}
.hs-wrap{display:flex;flex-direction:column;gap:12px;min-height:0;flex:1}
.hs-box{display:flex;align-items:center;gap:10px;border:2px solid #b89254;border-radius:10px;background:#fffaf0;padding:8px 14px}
.hs-box:focus-within{box-shadow:0 0 0 3px rgba(184,146,84,.28)}
.hs-box svg{flex:0 0 auto;width:22px;height:22px;stroke:#8a642e;fill:none;stroke-width:2.2}
.hs-input{flex:1;min-width:0;border:0;outline:0;background:transparent;font-family:Montserrat,system-ui,sans-serif;font-size:17px;color:#231912}
.hs-input::-webkit-search-cancel-button{cursor:pointer}
.hs-hint{font-size:12px;color:#6b5542;margin:0}
.hs-results{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:4px;padding-right:2px}
.hs-group{font-family:"Barlow Condensed",Teko,sans-serif;font-size:14px;letter-spacing:.14em;text-transform:uppercase;color:#8a642e;margin:10px 2px 2px}
.hs-item{appearance:none;text-align:left;border:1px solid rgba(45,36,30,.14);background:#f3ead9;color:#231912;border-radius:8px;padding:9px 12px;font-family:Montserrat,system-ui,sans-serif;cursor:pointer;display:flex;flex-direction:column;gap:2px}
.hs-item:hover,.hs-item.is-active{background:#e6d4b3;border-color:#9e7438}
.hs-item b{font-size:14.5px;font-weight:600}
.hs-item small{font-size:12px;color:#6b5542}
.hs-none{padding:18px 6px;color:#6b5542;font-size:13.5px}
`;

let modal: Modal | null = null;
let actions: LibrarySearchActions | null = null;
let entries: Entry[] = [];
let collegeLoaded = false;
let input: HTMLInputElement | null = null;
let results: HTMLElement | null = null;
let shown: Entry[] = [];
let activeIdx = -1;

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function buildBaseEntries(a: LibrarySearchActions): Entry[] {
  const out: Entry[] = [];
  for (const k of inductees) {
    out.push({
      label: k.name,
      note: `Hall of Fame inductee · Class of ${k.year} · ${k.country}`,
      group: "Hall of Fame",
      keywords: `${k.country} ${k.accomplishments ?? ""} inductee hall of fame`,
      run: () => openKeeper(k.year),
      rank: 0,
    });
  }
  STARS.forEach((s, i) => {
    out.push({
      label: s.name,
      note: `Today's Stars · ${s.country}${s.club ? " · " + s.club : ""}`,
      group: "Today's Stars",
      keywords: `${s.country} ${s.club ?? ""} ${s.headline ?? ""} today's stars future`,
      run: () => a.stars(i),
      rank: 1,
    });
  });
  for (const h of HONOR_KEEPERS) {
    out.push({
      label: h.name,
      note: `Honor Roll · ${h.nation}${h.honors?.[0] ? " · " + h.honors[0].award + " " + h.honors[0].year : ""}`,
      group: "Honor Roll",
      keywords: `${h.nation} ${(h.honors ?? []).map((x) => `${x.award} ${x.event ?? ""} ${x.year}`).join(" ")} honor roll golden glove`,
      run: () => a.honors(),
      rank: 2,
    });
  }
  for (const t of TOURNAMENTS) {
    const tab = TAB_NAMES[t.id] ?? t.name;
    out.push({ label: t.name, note: `Champions & Their Keepers · ${tab}`, group: "Champions", keywords: `${tab} champions winners final`, run: () => a.champions(t.id), rank: 3 });
    for (const e of t.entries) {
      const yr = inducteeYear(e.goalkeeper);
      const season = e.season ?? String(e.year);
      out.push({
        label: `${e.goalkeeper} — ${tab} ${season}`,
        note: `Champions & Their Keepers · ${e.winner} champion${yr !== undefined ? " · Hall of Fame inductee" : ""}`,
        group: "Champions",
        keywords: `${e.goalkeeper} ${e.winner} ${t.name} ${tab} ${season} ${e.league ?? ""}`,
        run: () => (yr !== undefined ? openKeeper(yr) : a.champions(t.id)),
        rank: 3,
      });
    }
  }
  PRE1991_STOPS.forEach((s, i) => {
    out.push({
      label: `${s.officialName} (${s.year})`,
      note: `Pathway to the 1991 World Cup · ${s.host}`,
      group: "Pathway to 1991",
      keywords: `${s.shortLabel} ${s.champion} ${s.host} pre-1991 pathway`,
      run: () => a.pre1991(i),
      rank: 4,
    });
  });
  for (const m of MASCOT_PINS) {
    out.push({
      label: `${m.name} (${m.year})`,
      note: `World Cup mascot pin · ${m.host} · Museum Shop`,
      group: "Museum Shop",
      keywords: `${m.host} ${m.species} mascot pin world cup shop`,
      run: () => a.mascot(m.id),
      rank: 5,
    });
  }
  const places: { label: string; note: string; keywords: string; run: () => void }[] = [
    { label: "Research Library", note: "Room · shelves of yearbooks, Int'l Matches wall screen, computer workstations", keywords: "library research shelves bookcase yearbooks", run: () => a.goTo("library") },
    { label: "College Yearbooks bookcase", note: "Research Library · browse the shelves volume by volume", keywords: "bookcase shelves browse yearbook college", run: () => a.browseShelves() },
    { label: "Women's College Goalkeeper Yearbook", note: "Research Library · College Encyclopedia of schools and goalkeepers", keywords: "college encyclopedia yearbook schools", run: () => a.collegeBook() },
    { label: "International Match Archives", note: "Research Library · wall-mounted Int'l Matches screen", keywords: "wall screen international matches records elo archive", run: () => a.intlSoccer() },
    { label: "Today's Stars workstations", note: "Research Library · computer workstations", keywords: "computers workstations stars", run: () => a.stars(0) },
    { label: "Set-piece chalkboards", note: "Research Library · back wall", keywords: "chalkboard chalkboards set piece tactics", run: () => a.chalkboards() },
    { label: "Champions & Their Keepers", note: "Exhibit · champions wall spread", keywords: "champions wall winners", run: () => a.champions("wwc") },
    { label: "Honor Roll", note: "Exhibit · Golden Gloves, All-Star Teams and FIFA Best Goalkeeper", keywords: "honors golden glove all-star fifa best", run: () => a.honors() },
    { label: "World Map", note: "Exhibit · where the keepers come from", keywords: "map world countries representatives", run: () => a.map("world") },
    { label: "U.S. 50 States representatives", note: "Exhibit · World Map, U.S. view", keywords: "states usa america map", run: () => a.map("us") },
    { label: "Foundations: Dick, Kerr Ladies", note: "Exhibit · the Preston pioneers and the 1921 FA ban", keywords: "dick kerr ladies foundations 1921 ban preston", run: () => a.foundations() },
    { label: "Title IX (1972)", note: "Research Library · milestone poster", keywords: "title ix 1972 milestone", run: () => a.milestone("titleIx") },
    { label: "Dallas Sting", note: "Research Library · milestone poster", keywords: "dallas sting milestone girls club", run: () => a.milestone("dallasSting") },
    { label: "Pathway to the 1991 World Cup", note: "Research Library · pre-1991 tournaments poster", keywords: "pre-1991 pathway poster tournaments", run: () => a.pre1991(0) },
    { label: "Hall of Fame companion book", note: "Museum Shop · Inductee Bios", keywords: "gkhof book bios shop", run: () => a.gkhofBook() },
    { label: "Museum Shop", note: "Room · books, pins, tees and keepsakes", keywords: "shop gift store", run: () => a.goTo("shop") },
    { label: "Guest Book", note: "Entrance · sign the guest book", keywords: "guest book sign visitors", run: () => a.guestBook() },
    { label: "Goalkeeper Wars", note: "Outdoor · card game", keywords: "goalkeeper wars game cards outdoor", run: () => a.gkWars() },
  ];
  for (const p of places) out.push({ ...p, group: "Rooms & Exhibits", rank: 6 });
  return out;
}

async function addCollegeEntries(a: LibrarySearchActions): Promise<void> {
  if (collegeLoaded) return;
  try {
    const data = (await loadCollegeBookData()) as unknown as {
      schools: { name: string; conference?: string; keepers: { name: string; years?: string }[] }[];
      archives: { sections: { id: string; title: string }[] };
    };
    const add: Entry[] = [];
    for (const sec of data.archives?.sections ?? []) {
      add.push({ label: sec.title, note: "College Yearbook · archive section", group: "College Yearbook", keywords: `${sec.title} archive college award`, run: () => a.collegeBook({ archiveSection: sec.id }), rank: 4 });
    }
    for (const s of data.schools) {
      add.push({ label: s.name, note: `College Yearbook · school${s.conference ? " · " + s.conference : ""}`, group: "College Yearbook", keywords: `${s.conference ?? ""} college school`, run: () => a.collegeBook({ school: s.name }), rank: 4 });
      for (const k of s.keepers ?? []) {
        add.push({
          label: k.name,
          note: `College goalkeeper · ${s.name}${k.years ? " · " + k.years : ""}`,
          group: "College Yearbook",
          keywords: `${s.name} ${s.conference ?? ""} college goalkeeper`,
          run: () => a.collegeBook({ school: s.name }),
          rank: 4,
        });
      }
    }
    entries = entries.concat(add);
    collegeLoaded = true;
    if (modal?.isOpen() && input) render(input.value);
  } catch {
    /* College data unavailable: the rest of the index still searches. */
  }
}

function score(e: Entry, q: string, words: string[]): number | null {
  const label = fold(e.label);
  if (label.startsWith(q)) return 0;
  if (label.split(" ").some((w) => w.startsWith(q))) return 1;
  if (label.includes(q)) return 2;
  const all = label + " " + fold(e.keywords) + " " + fold(e.note);
  if (words.every((w) => all.includes(w))) return 3;
  return null;
}

function render(raw: string): void {
  if (!results) return;
  const q = fold(raw);
  shown = [];
  activeIdx = -1;
  if (!q) {
    const picks = entries.filter((e) => e.group === "Rooms & Exhibits").slice(0, 8);
    results.innerHTML =
      '<p class="hs-hint">Search goalkeepers, schools, tournaments, exhibits and rooms across the Hall of Fame.</p>' +
      '<div class="hs-group">Browse the Hall of Fame</div>' +
      picks.map((e, i) => itemHtml(e, i)).join("");
    shown = picks;
    bind();
    return;
  }
  const words = q.split(" ");
  const scored: { e: Entry; s: number }[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    const s = score(e, q, words);
    if (s === null) continue;
    const key = e.group + "|" + e.label + "|" + e.note;
    if (seen.has(key)) continue;
    seen.add(key);
    scored.push({ e, s });
  }
  scored.sort((a, b) => a.s - b.s || a.e.rank - b.e.rank || a.e.label.localeCompare(b.e.label));
  const top = scored.slice(0, 60);
  if (!top.length) {
    results.innerHTML = `<div class="hs-none">No matches for “${esc(raw.trim())}”. Try a goalkeeper, school, country, tournament or exhibit name.</div>`;
    return;
  }
  let html = "";
  let lastGroup = "";
  // Keep relevance order but label runs of the same group.
  top.forEach(({ e }, i) => {
    if (e.group !== lastGroup) {
      html += `<div class="hs-group">${esc(e.group)}</div>`;
      lastGroup = e.group;
    }
    html += itemHtml(e, i);
  });
  shown = top.map((x) => x.e);
  results.innerHTML = html;
  bind();
}

function itemHtml(e: Entry, i: number): string {
  return `<button type="button" class="hs-item" data-hs-idx="${i}"><b>${esc(e.label)}</b><small>${esc(e.note)}</small></button>`;
}

function bind(): void {
  results?.querySelectorAll<HTMLButtonElement>("[data-hs-idx]").forEach((b) => {
    b.addEventListener("click", () => choose(Number(b.dataset.hsIdx)));
  });
}

function choose(i: number): void {
  const e = shown[i];
  if (!e) return;
  modal?.close();
  e.run();
}

function setActive(i: number): void {
  const items = results?.querySelectorAll<HTMLElement>("[data-hs-idx]");
  if (!items || !items.length) return;
  activeIdx = (i + items.length) % items.length;
  items.forEach((el, k) => el.classList.toggle("is-active", k === activeIdx));
  items[activeIdx].scrollIntoView({ block: "nearest" });
}

export function isLibrarySearchOpen(): boolean {
  return modal?.isOpen() ?? false;
}

export function mountLibrarySearch(parent: HTMLElement, a: LibrarySearchActions): void {
  if (modal) return;
  actions = a;
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);
  modal = makeModal(parent, "hof-search", "Can't find what you're looking for?", "Search the Hall of Fame", "hof-search-overlay");
  modal.body.innerHTML =
    '<div class="hs-wrap">' +
    '<div class="hs-box"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>' +
    '<input class="hs-input" type="search" placeholder="Search goalkeepers, schools, exhibits…" aria-label="Search the Hall of Fame" autocomplete="off" spellcheck="false" /></div>' +
    '<div class="hs-results" role="listbox" aria-label="Search results"></div>' +
    '<p class="hs-hint">↑ ↓ to move · Enter to open · Esc or Q to close</p>' +
    "</div>";
  input = modal.body.querySelector<HTMLInputElement>(".hs-input");
  results = modal.body.querySelector<HTMLElement>(".hs-results");
  entries = buildBaseEntries(a);
  // Escape backs out of the search panel (also while typing in the search box). Window capture
  // runs before the shared modal's document-capture Escape handler, which closes the panel but does
  // not stop the key, so the same press could carry on to handlers underneath (e.g. leaving the
  // immersive full-screen mode). Close it here and swallow the key.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !modal?.isOpen()) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (!event.repeat) modal.close();
    },
    true,
  );
  input?.addEventListener("input", () => render(input!.value));
  input?.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setActive(activeIdx + 1);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setActive(activeIdx - 1);
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      choose(activeIdx >= 0 ? activeIdx : 0);
    }
  });
}

export function openLibrarySearch(): void {
  if (!modal || !actions) return;
  if (document.pointerLockElement) document.exitPointerLock();
  modal.open();
  if (input) {
    input.value = "";
    render("");
    requestAnimationFrame(() => input?.focus());
  }
  void addCollegeEntries(actions);
}
