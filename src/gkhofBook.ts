/**
 * The GKHOF Book: a flip-through hardcover companion volume to the Hall of Fame, opened
 * from the "Inductee Bios" book in the Museum Shop bookcase. Every fact, name and image
 * comes from the Hall's own data modules (inductees, foundations essay, milestone posters,
 * pre-1991 tournament stops, Today's Stars, champions, honor roll, world map / states data,
 * rotunda curiosities) — nothing is invented here.
 */
import { cardFile, data, ERAS, eraLabel, eraOf, eraRange, flagImage, inductees, stat, type Inductee } from "./data";
import { FOUNDATIONS_ESSAY_HTML } from "./foundations";
import { MILESTONE_SPECS } from "./milestonePosters";
import { PRE1991_STOPS, buildPathwayPosterSVG } from "./pre1991Tournaments";
import { STARS, starArtUrl } from "./stars";
import { TAB_NAMES, TOURNAMENTS } from "./champions";
import { annotateWctIn } from "./wctInfo";
import { HONOR_KEEPERS } from "./honors";
import { ROTUNDA_CURIOSITIES } from "./rotundaCase";
import { mapTextureCanvas } from "./map";
import countryReps from "./data/country_reps.json";
import usStates from "./data/us_states.json";
import BOOK_CSS from "./gkhofBook.css?raw";
import esFlag from "flag-icons/flags/4x3/es.svg";

type ChapterId =
  | "contents"
  | "cards"
  | "foundations"
  | "milestones"
  | "pre1991"
  | "stars"
  | "champions"
  | "honors"
  | "world"
  | "library"
  | "rotunda";

interface BookPage {
  chapter: ChapterId;
  runhead: string;
  html: string;
  blank?: boolean;
}

interface Chapter {
  id: ChapterId;
  num: string;
  title: string;
  desc: string;
}

const CHAPTERS: Chapter[] = [
  { id: "contents", num: "", title: "Title Page & Contents", desc: "" },
  { id: "cards", num: "I", title: "Hall of Fame Cards", desc: "Every inductee, 1990–2025, with her card, career facts, honors and biography" },
  { id: "foundations", num: "II", title: "Foundations: Dick, Kerr Ladies & the 1921 FA Ban", desc: "The Preston pioneers and the fifty-year ban on women's football" },
  { id: "milestones", num: "III", title: "American Milestones: Title IX & the Dallas Sting", desc: "The 1972 statute and America's first all-girls soccer club" },
  { id: "pre1991", num: "IV", title: "Pathway to the 1991 World Cup", desc: "The pre-1991 international tournaments, 1957–1991" },
  { id: "stars", num: "V", title: "Today's Stars", desc: "Current standout goalkeepers shaping the modern position" },
  { id: "champions", num: "VI", title: "World & Olympic Champions", desc: "Champions and their goalkeepers across the major tournaments" },
  { id: "honors", num: "VII", title: "Honor Roll", desc: "World Cup Golden Gloves, All-Star Teams and FIFA Best Goalkeeper" },
  { id: "world", num: "VIII", title: "The World in Goal", desc: "The World Map and U.S. 50 States representatives" },
  { id: "library", num: "IX", title: "The Research Library", desc: "College Yearbook, International Match Archives, chalkboards and Goalkeeper Wars" },
  { id: "rotunda", num: "X", title: "The Rotunda Curiosity Cabinet", desc: "Seven curious keepsakes from the round room" },
];

const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const BASE = import.meta.env.BASE_URL;

const STAR_FLAGS: Record<string, string> = { Chile: "cl", Spain: esFlag, Japan: "jp" };

function flagHtml(country: string): string {
  const meta = data.countries[country];
  if (meta) {
    const img = flagImage(meta.flag);
    return img.src ? `<img class="flag" src="${esc(img.src)}" alt="">` : "";
  }
  const extra = STAR_FLAGS[country];
  if (!extra) return "";
  const src = extra.length <= 3 ? flagImage(extra).src : extra;
  return src ? `<img class="flag" src="${esc(src)}" alt="">` : "";
}

function honorsFor(name: string): { award: string; year: number }[] {
  const k = HONOR_KEEPERS.find((h) => h.name === name);
  return k ? [...k.honors].sort((a, b) => a.year - b.year) : [];
}

let pages: BookPage[] = [];
let chapterStart = new Map<ChapterId, number>();
let cardPageByYear = new Map<number, number>();

function chapterOpen(id: ChapterId, sub: string): string {
  const c = CHAPTERS.find((x) => x.id === id)!;
  return (
    `<div class="gkb-chap-open"><p class="gkb-kicker">Chapter ${esc(c.num)}</p><div class="num">${esc(c.num)}</div>` +
    `<div class="gkb-orn"><i></i><b></b><i></i></div><h2 class="gkb-h1">${esc(c.title)}</h2>` +
    `<p class="gkb-title gkb-sub" style="border:0;margin:0;padding:0;font-family:Georgia,serif;font-style:italic;color:#6b4a2c">${esc(sub)}</p></div>`
  );
}

function buildPages(): void {
  pages = [];
  chapterStart = new Map();
  cardPageByYear = new Map();
  const add = (chapter: ChapterId, runhead: string, html: string) => {
    if (!chapterStart.has(chapter)) chapterStart.set(chapter, pages.length);
    pages.push({ chapter, runhead, html });
  };

  // ---- Title page & contents ----
  const fan = [1990, 2011, 2016]
    .map((y) => inductees.find((k) => k.year === y))
    .filter((k): k is Inductee => !!k)
    .map((k) => `<img src="${esc(cardFile(k.year))}" alt="${esc(k.name)} Hall of Fame card">`)
    .join("");
  add(
    "contents",
    "",
    `<div class="gkb-title gkb-fit"><p class="gkb-eyebrow">Everybody Soccer · Museum Shop Edition</p>` +
      `<h1>Women's<br>Goalkeeper<br>Hall of Fame</h1><div class="gkb-orn"><i></i><b></b><i></i></div>` +
      `<div class="gkb-cards-fan">${fan}</div>` +
      `<p class="gkb-sub">The complete companion volume to the Hall of Fame</p>` +
      `<p class="gkb-pub">Inductees 1990 – 2025</p></div>`,
  );
  // Contents is filled after pagination is known (placeholder now).
  add("contents", "Contents", "<!--TOC-->");

  // ---- I. Hall of Fame cards ----
  const sorted = [...inductees].sort((a, b) => a.year - b.year);
  const eraButtons = (current: string) =>
    `<div class="gkb-erafilter"><span class="gkb-small" style="align-self:center;margin-right:2px">Jump to era:</span>` +
    ERAS.map((e) => `<button type="button" data-era="${e}" aria-current="${e === current}">${esc(eraLabel(e))} · ${esc(eraRange(e))}</button>`).join("") +
    `<button type="button" data-goto-index>Index of inductees</button></div>`;
  // Index page first.
  const indexHtml =
    `<p class="gkb-kicker">Chapter I · Hall of Fame Inductees</p><h2 class="gkb-h2">The Inductee Cards</h2><div class="gkb-rule"></div>` +
    `<p class="gkb-p">The Hall honours ${sorted.length} goalkeepers, inducted one per year from ${sorted[0].year} to ${sorted[sorted.length - 1].year}. Each of the following pages presents one inductee's card with her country, induction year, caps, accomplishments, honors and biography. Choose an era or a name to jump straight to her page.</p>` +
    eraButtons("") +
    ERAS.map((e) => {
      const list = sorted.filter((k) => eraOf(k.year) === e);
      return (
        `<h3 class="gkb-h3">${esc(eraLabel(e))} · ${esc(eraRange(e))}</h3><div class="gkb-index">` +
        list.map((k) => `<button type="button" data-card-year="${k.year}"><i>${k.year}</i><span>${esc(k.name)} · ${esc(k.country)}</span></button>`).join("") +
        `</div>`
      );
    }).join("");
  add("cards", "Hall of Fame Cards", indexHtml);

  for (const k of sorted) {
    cardPageByYear.set(k.year, pages.length);
    const era = eraOf(k.year);
    const n = String(k.year - 1989).padStart(2, "0");
    const hon = honorsFor(k.name);
    const html =
      `<div class="gkb-card">` +
      eraButtons(era) +
      `<div class="gkb-card-top"><img class="gkb-card-art" src="${esc(cardFile(k.year))}" alt="${esc(k.name)} Hall of Fame card, ES-HOF-${n}" loading="lazy">` +
      `<div class="gkb-card-id"><p class="gkb-kicker">${esc(eraLabel(era))} · Inducted ${k.year} · ES-HOF-${n}</p>` +
      `<h2 class="gkb-name">${esc(k.name)}</h2>` +
      `<p class="gkb-meta">${flagHtml(k.country)}<span>${esc(k.country)}</span></p>` +
      `<p class="gkb-acc">${esc(k.accomplishments)}</p>` +
      `<div class="gkb-stats"><div class="gkb-stat"><b>${esc(stat(k.caps, k.estimate))}</b><span>Caps</span></div>` +
      `<div class="gkb-stat"><b>${esc(stat(k.wct, k.estimate))}</b><span title="${esc(data.wct)}">WCT</span></div></div>` +
      (hon.length ? `<ul class="gkb-honors">${hon.map((h) => `<li>${esc(h.award)} · ${h.year}</li>`).join("")}</ul>` : "") +
      `</div></div>` +
      `<div class="gkb-bio"><p>${esc(k.bio)}</p></div></div>`;
    add("cards", `Hall of Fame Cards · ${eraLabel(era)}`, html);
  }

  // ---- II. Foundations: Dick, Kerr Ladies ----
  const tpl = document.createElement("template");
  tpl.innerHTML = FOUNDATIONS_ESSAY_HTML;
  const stats = tpl.content.querySelector(".foundations-stats")?.outerHTML ?? "";
  const sections = [...tpl.content.querySelectorAll(".foundations-section")].map((s) => s.outerHTML);
  const callout = tpl.content.querySelector(".foundations-callout")?.outerHTML ?? "";
  const essayHead = `<p class="gkb-kicker">01 · Start Here · Foundations of the Game</p><h2 class="gkb-h2">Dick, Kerr Ladies &amp; the 1921 FA Ban</h2><div class="gkb-rule"></div>` +
    `<p class="gkb-small" style="margin:0 0 10px">Preston, England · 1917–1965 · The team that packed stadiums, the ban that tried to erase the women's game worldwide, and the club that refused to fold.</p>`;
  add("foundations", "Foundations · Dick, Kerr Ladies", `<div class="gkb-essay">${essayHead}${stats}${sections[0] ?? ""}</div>`);
  add("foundations", "Foundations · Dick, Kerr Ladies", `<div class="gkb-essay">${sections.slice(1, 3).join("")}</div>`);
  add("foundations", "Foundations · Dick, Kerr Ladies", `<div class="gkb-essay">${sections.slice(3).join("")}${callout}</div>`);

  // ---- III. Title IX & Dallas Sting ----
  for (const id of ["titleIx", "dallasSting"] as const) {
    const m = MILESTONE_SPECS[id];
    add(
      "milestones",
      "American Milestones",
      `<p class="gkb-kicker">${esc(m.kicker)}</p><h2 class="gkb-h2">${esc(m.title)}</h2><div class="gkb-rule"></div>` +
        `<p class="gkb-small" style="margin:0 0 4px">${esc(m.years)}</p>` +
        `<p class="gkb-p" style="font-style:italic;color:#6b4a2c">${esc(m.subtitle)}</p>` +
        `<div class="gkb-mstats">${m.stats.map((s) => `<div><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join("")}</div>` +
        m.body.map((p) => `<p class="gkb-p">${esc(p)}</p>`).join("") +
        (m.calloutTitle ? `<div class="gkb-essay"><aside class="foundations-callout"><h4>${esc(m.calloutTitle)}</h4><p>${esc(m.calloutText ?? "")}</p></aside></div>` : ""),
    );
  }

  // ---- IV. Pre-1991 tournaments ----
  add(
    "pre1991",
    "Pathway to the 1991 World Cup",
    `<p class="gkb-kicker">Chapter IV · Research Library</p><h2 class="gkb-h2">Pathway to the 1991 World Cup</h2><div class="gkb-rule"></div>` +
      `<div style="flex:1 1 auto;min-height:0;display:flex;justify-content:center"><img class="gkb-poster" data-poster alt="Pathway to the 1991 World Cup archival scrapbook poster" style="height:100%;width:auto;max-width:100%;object-fit:contain;display:block;margin:auto;box-shadow:0 4px 12px rgba(50,30,15,.25)"></div>`,
  );
  const perPage = 3;
  for (let i = 0; i < PRE1991_STOPS.length; i += perPage) {
    const chunk = PRE1991_STOPS.slice(i, i + perPage);
    add(
      "pre1991",
      "Pathway to the 1991 World Cup",
      (i === 0 ? `<p class="gkb-kicker">Pre-1991 International Tournaments</p>` : "") +
        chunk
          .map(
            (s) =>
              `<div class="gkb-stop"><div class="gkb-stop-h"><span class="gkb-stop-n">${s.num}</span><h3>${esc(s.officialName)}</h3></div><dl>` +
              `<dt>Host</dt><dd>${esc(s.host)}</dd><dt>Dates</dt><dd>${esc(s.dates)}</dd><dt>Teams</dt><dd>${esc(s.teams)}</dd>` +
              `<dt>Champion</dt><dd>${esc(s.champion)}</dd>` +
              (s.runnerUp ? `<dt>Runner-up</dt><dd>${esc(s.runnerUp)}</dd>` : "") +
              `</dl><p>${esc(s.significance)}</p>` +
              (s.goalkeeperNote ? `<p class="gk">In goal: ${esc(s.goalkeeperNote)}</p>` : "") +
              `</div>`,
          )
          .join(""),
    );
  }

  // ---- V. Today's Stars ----
  for (let i = 0; i < STARS.length; i += 2) {
    const chunk = STARS.slice(i, i + 2);
    add(
      "stars",
      "Today's Stars",
      (i === 0
        ? `<p class="gkb-kicker">Chapter V · Research Library Computer Workstations</p><h2 class="gkb-h2">Today's Stars</h2><div class="gkb-rule"></div>`
        : "") +
        chunk
          .map(
            (s) =>
              `<div class="gkb-star"><img src="${esc(starArtUrl(s.name))}" alt="${esc(s.name)}" loading="lazy"><div>` +
              `<h3>${esc(s.name)}</h3><p class="gkb-meta">${flagHtml(s.country) || ""}<span>${esc(s.country)}</span></p>` +
              `<p class="gkb-small" style="margin:0">${esc(s.club)} · Born ${s.birthYear} · Senior career ${esc(s.seniorSpan)}</p>` +
              `<p class="hl">${esc(s.headline)}</p><p class="gkb-p" style="font-size:12.3px">${esc(s.bio)}</p></div></div>`,
          )
          .join(""),
    );
  }

  // ---- VI. Champions ----
  type Row = { html: string };
  const rows: Row[] = [];
  for (const t of TOURNAMENTS) {
    rows.push({ html: `<tr class="grp"><td colspan="4">${esc(t.name)}</td></tr>` });
    for (const e of t.entries) {
      rows.push({
        html:
          `<tr><td class="y">${esc(e.season ?? String(e.year))}</td><td>${esc(e.winner)}</td>` +
          `<td class="${e.inHall ? "hof" : ""}">${esc(e.goalkeeper)}</td><td>${esc(e.finalNote)}</td></tr>`,
      });
    }
  }
  const ROWS_PER = 24;
  for (let i = 0, p = 0; i < rows.length; i += ROWS_PER, p++) {
    add(
      "champions",
      "World & Olympic Champions",
      (p === 0
        ? `<p class="gkb-kicker">Chapter VI · Champions Wall</p><h2 class="gkb-h2">World &amp; Olympic Champions</h2><div class="gkb-rule"></div>` +
          `<p class="gkb-small" style="margin:0 0 6px">The goalkeepers who won on the biggest stages. Goalkeepers in <span class="hof">burnt orange</span> are Hall of Fame inductees.</p>`
        : "") +
        `<table class="gkb-table"><thead><tr><th>Year</th><th>Winner</th><th>Goalkeeper</th><th>Final</th></tr></thead><tbody>` +
        rows.slice(i, i + ROWS_PER).map((r) => r.html).join("") +
        `</tbody></table>`,
    );
  }

  // ---- VII. Honor Roll ----
  add(
    "honors",
    "Honor Roll",
    `<p class="gkb-kicker">Chapter VII · Awards &amp; Records</p><h2 class="gkb-h2">Honor Roll</h2><div class="gkb-rule"></div>` +
      `<p class="gkb-p">Every goalkeeper who won the World Cup Golden Glove, was named to a World Cup All-Star Team, or was named FIFA Best Goalkeeper.</p>` +
      `<div class="gkb-honor-grid">` +
      HONOR_KEEPERS.map(
        (k) =>
          `<div class="gkb-honor"><b>${esc(k.name)}</b><small>${esc(k.nation)}</small><ul>` +
          [...k.honors].sort((a, b) => a.year - b.year).map((h) => `<li><span>${h.year}</span>${esc(h.award)}</li>`).join("") +
          `</ul></div>`,
      ).join("") +
      `</div>`,
  );

  // ---- VIII. World map & states ----
  const reps = (countryReps as { description: string; hallCountries: { country: string }[]; representatives: { country: string; goalkeeper: string }[] });
  const repsSorted = [...reps.representatives].sort((a, b) => a.country.localeCompare(b.country));
  add(
    "world",
    "The World in Goal",
    `<p class="gkb-kicker">Chapter VIII · The World Map</p><h2 class="gkb-h2">The World in Goal</h2><div class="gkb-rule"></div>` +
      `<p class="gkb-p">Every country with a Hall of Fame inductee, plus one goalkeeper representing each other country.</p>` +
      `<div style="border:1px solid rgba(120,90,50,.4);background:#efe5d0;margin:0 0 8px"><canvas data-map width="960" height="520" style="display:block;width:100%;height:auto"></canvas></div>` +
      `<h3 class="gkb-h3">Hall of Fame Countries (${reps.hallCountries.length})</h3>` +
      `<p class="gkb-small">${reps.hallCountries.map((c) => esc(c.country)).join(" · ")}</p>`,
  );
  const REP_PER = 78;
  for (let i = 0; i < repsSorted.length; i += REP_PER) {
    add(
      "world",
      "The World in Goal",
      `<h3 class="gkb-h3">Country Representatives${i ? " (continued)" : ""}</h3><p class="gkb-small" style="margin:0 0 6px">${esc(reps.description)}</p>` +
        `<div class="gkb-cols3">` +
        repsSorted.slice(i, i + REP_PER).map((r) => `<div><b>${esc(r.country)}</b> · ${esc(r.goalkeeper)}</div>`).join("") +
        `</div>`,
    );
  }
  const states = usStates as { description: string; hallNote: string; states: { state: string; goalkeeper: string; inHall: boolean }[] };
  add(
    "world",
    "The World in Goal · U.S. 50 States",
    `<h3 class="gkb-h3" style="margin-top:0">U.S. 50 States</h3><p class="gkb-small" style="margin:0 0 6px">One goalkeeper from each of the 50 states. ${esc(states.description)}</p>` +
      `<div class="gkb-cols3">` +
      states.states.map((s) => `<div><b>${esc(s.state)}</b> · <span class="${s.inHall ? "hof" : ""}">${esc(s.goalkeeper)}</span></div>`).join("") +
      `</div><p class="gkb-note">${esc(states.hallNote)}</p>`,
  );

  // ---- IX. Research Library & Goalkeeper Wars ----
  add(
    "library",
    "The Research Library",
    `<p class="gkb-kicker">Chapter IX · Research Library Wing</p><h2 class="gkb-h2">The Research Library</h2><div class="gkb-rule"></div>` +
      `<p class="gkb-p">The walk-in Research Library wing is entered through a dark-bronze glass wall with permanently open sliding glass doors on the cove's right wall. It houses the shelves of yearbooks (the Women's College Goalkeeper Yearbook), the wall-mounted Int'l Matches screen (the International Match Archives), the computer workstations (Today's Stars), the set-piece tactics chalkboards, the Pathway to the 1991 World Cup archival poster, and the Title IX and Dallas Sting milestone posters.</p>` +
      `<div class="gkb-essay" data-college-stats></div>` +
      `<h3 class="gkb-h3">Goalkeeper Wars · Outdoor Grounds</h3>` +
      `<p class="gkb-p">On the outdoor grounds, the Goalkeeper Wars organizer runs a 3v3 spectator tournament. Visitors draft a 5-goalkeeper squad in a 5-round blind draft from real goalkeepers spanning the Hall of Fame, Today's Stars, the U.S. Top 100 &amp; Encyclopedia, and the College Encyclopedia, then enter a 16-team seeded bracket. Matches are played 1-1-1 (GK · SW · ST), first to 5 points.</p>` +
      `<p class="gkb-note">Library descriptions quoted from the Hall's own exhibit notes and host guide.</p>`,
  );

  // ---- X. Rotunda curiosities ----
  add(
    "rotunda",
    "The Rotunda",
    `<p class="gkb-kicker">Chapter X · The Rotunda</p><h2 class="gkb-h2">The Curiosity Cabinet</h2><div class="gkb-rule"></div>` +
      `<p class="gkb-p">The round Rotunda, home to the 2010s and later inductees, holds a glass vitrine of curious keepsakes.</p>` +
      `<ol class="gkb-list">` +
      ROTUNDA_CURIOSITIES.map((c) => `<li><i>${c.no}</i><div><b>${esc(c.title).split("\n").join("<br>")}</b><span>${esc(c.story)}</span></div></li>`).join("") +
      `</ol>`,
  );

  // Contents page with real page numbers (folio = index + 1).
  const tocIdx = pages.findIndex((p) => p.html === "<!--TOC-->");
  pages[tocIdx].html =
    `<p class="gkb-kicker">Contents</p><h2 class="gkb-h1">Table of Contents</h2><div class="gkb-rule"></div>` +
    `<ol class="gkb-toc">` +
    CHAPTERS.filter((c) => c.id !== "contents")
      .map((c) => {
        const start = chapterStart.get(c.id) ?? 0;
        return `<li><button type="button" data-goto="${start}"><span class="n">${esc(c.num)}</span><span><span class="t">${esc(c.title)}</span><span class="d">${esc(c.desc)}</span></span><span class="pg">${start + 1}</span></button></li>`;
      })
      .join("") +
    `</ol><p class="gkb-note">Use the arrow keys or the Previous / Next buttons to flip through the pages, or choose any chapter above.</p>`;
}

// ------------------------------------------------------------------ viewer

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
let cursor = 0; // index of the left page of the current spread (or the single page)
let collegeStatsHtml: string | null = null;

const spreadMode = () => window.innerWidth >= 900 && !(window.innerHeight < 520 && window.innerWidth < 1000);

function ensureRoot(): void {
  if (root) return;
  if (!document.getElementById("gkhof-book-css")) {
    const st = document.createElement("style");
    st.id = "gkhof-book-css";
    st.textContent = BOOK_CSS + "\n.gkb-poster svg{width:100%;height:100%;display:block}";
    document.head.appendChild(st);
  }
  root = document.createElement("div");
  root.className = "gkb-overlay";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "The GKHOF Book: Women's Goalkeeper Hall of Fame companion volume");
  root.innerHTML =
    '<div class="gkb-shell">' +
    '<div class="gkb-top"><span class="gkb-brand">The GKHOF Book</span><nav class="gkb-chapters" aria-label="Chapters"></nav>' +
    '<button type="button" class="gkb-close" data-close aria-label="Close the book (Esc / Q)">Close ✕</button></div>' +
    '<div class="gkb-stage">' +
    '<button type="button" class="gkb-turn" data-prev aria-label="Previous page">‹</button>' +
    '<div class="gkb-cover" data-cover></div>' +
    '<button type="button" class="gkb-turn" data-next aria-label="Next page">›</button>' +
    "</div>" +
    '<div class="gkb-bottom"><span class="gkb-counter" data-counter></span><span class="gkb-hint"><kbd>←</kbd> <kbd>→</kbd> flip pages · <kbd>Esc</kbd> / <kbd>Q</kbd> close</span></div>' +
    "</div>";
  document.body.append(root);

  const nav = root.querySelector<HTMLElement>(".gkb-chapters")!;
  nav.innerHTML = CHAPTERS.map((c) => `<button type="button" class="gkb-chip" data-chapter="${c.id}">${esc(c.num ? c.num + " · " : "")}${esc(c.id === "contents" ? "Contents" : c.title.split(":")[0].replace(/^Foundations$/, "Dick, Kerr Ladies"))}</button>`).join("");

  root.addEventListener("click", (event) => {
    const t = event.target as HTMLElement;
    if (event.target === root) return closeGkhofBook();
    if (t.closest("[data-close]")) return closeGkhofBook();
    if (t.closest("[data-prev]")) return turn(-1);
    if (t.closest("[data-next]")) return turn(1);
    const chip = t.closest<HTMLElement>("[data-chapter]");
    if (chip) return goTo(chapterStart.get(chip.dataset.chapter as ChapterId) ?? 0);
    const go = t.closest<HTMLElement>("[data-goto]");
    if (go) return goTo(Number(go.dataset.goto));
    const card = t.closest<HTMLElement>("[data-card-year]");
    if (card) return goTo(cardPageByYear.get(Number(card.dataset.cardYear)) ?? 0);
    const era = t.closest<HTMLElement>("[data-era]");
    if (era) {
      const first = [...inductees].sort((a, b) => a.year - b.year).find((k) => eraOf(k.year) === era.dataset.era);
      if (first) goTo(cardPageByYear.get(first.year) ?? 0);
      return;
    }
    if (t.closest("[data-goto-index]")) return goTo(chapterStart.get("cards") ?? 0);
  });

  document.addEventListener(
    "keydown",
    (event) => {
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeGkhofBook();
      } else if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        event.stopImmediatePropagation();
        turn(1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        event.stopImmediatePropagation();
        turn(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(pages.length - 1);
      }
    },
    true,
  );
  window.addEventListener("resize", () => {
    if (open) render();
  });
}

function pageHtml(i: number, side: "left" | "right" | "single"): string {
  const p = pages[i];
  if (!p) return `<div class="gkb-page ${side} is-blank" aria-hidden="true"></div>`;
  return (
    `<div class="gkb-page ${side}${p.blank ? " is-blank" : ""}" data-page="${i}">` +
    (p.runhead ? `<span class="gkb-runhead">${esc(p.runhead)}</span>` : "") +
    `<div class="gkb-body">${p.html}</div><span class="gkb-folio">${i + 1}</span></div>`
  );
}

function render(dir: -1 | 0 | 1 = 0): void {
  if (!root) return;
  const cover = root.querySelector<HTMLElement>("[data-cover]")!;
  const spread = spreadMode();
  if (spread) {
    if (cursor > 0 && cursor % 2 === 0) cursor -= 1; // spreads are (0), (1,2), (3,4)...
    if (cursor === 0) cover.innerHTML = pageHtml(-1, "left") + pageHtml(0, "right");
    else cover.innerHTML = pageHtml(cursor, "left") + pageHtml(cursor + 1, "right");
    if (cursor === 0) cover.innerHTML = `<div class="gkb-page left is-blank" aria-hidden="true"><div class="gkb-chap-open"><div class="gkb-orn" style="width:50%"><i></i><b></b><i></i></div></div></div>` + pageHtml(0, "right");
    cover.insertAdjacentHTML("beforeend", '<div class="gkb-spine"></div>');
  } else {
    cover.innerHTML = pageHtml(cursor, "single");
  }
  cover.classList.remove("turn-next", "turn-prev");
  if (dir) {
    void cover.offsetWidth;
    cover.classList.add(dir > 0 ? "turn-next" : "turn-prev");
  }
  const last = spread && cursor > 0 ? Math.min(cursor + 1, pages.length - 1) : cursor;
  const counter = root.querySelector<HTMLElement>("[data-counter]")!;
  counter.textContent = (spread && last !== cursor ? `Pages ${cursor + 1}–${last + 1}` : `Page ${cursor + 1}`) + ` of ${pages.length}`;
  (root.querySelector("[data-prev]") as HTMLButtonElement).disabled = cursor <= 0;
  (root.querySelector("[data-next]") as HTMLButtonElement).disabled = last >= pages.length - 1;
  const visible = pages[cursor]?.chapter ?? "contents";
  const visible2 = spread && cursor > 0 ? pages[cursor + 1]?.chapter : undefined;
  root.querySelectorAll<HTMLElement>("[data-chapter]").forEach((b) => {
    const on = b.dataset.chapter === visible || b.dataset.chapter === visible2 || (cursor === 0 && b.dataset.chapter === "contents");
    b.setAttribute("aria-current", on ? "true" : "false");
  });
  // Map canvas on the world-map page.
  cover.querySelectorAll<HTMLCanvasElement>("canvas[data-map]").forEach((cv) => {
    const src = mapTextureCanvas();
    cv.getContext("2d")?.drawImage(src, 0, 0, cv.width, cv.height);
  });
  if (collegeStatsHtml !== null) fillCollege(collegeStatsHtml);
  // WCT "?" info buttons on the Hall of Fame card pages (Billy t1095u).
  cover.querySelectorAll<HTMLElement>(".gkb-card").forEach((c) => annotateWctIn(c));
  paintPoster();
  fitPages();
}

/** The scrapbook poster renders its archival pieces reliably as an image (inline SVG filters drop them). */
let posterUrl: string | null = null;
function paintPoster(): void {
  const imgs = root ? [...root.querySelectorAll<HTMLImageElement>("img[data-poster]")] : [];
  if (!imgs.length) return;
  if (posterUrl) {
    imgs.forEach((i) => (i.src = posterUrl!));
    return;
  }
  const svg = buildPathwayPosterSVG();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 1180;
    c.getContext("2d")?.drawImage(img, 0, 0, 1600, 1180);
    URL.revokeObjectURL(url);
    posterUrl = c.toDataURL("image/png");
    root?.querySelectorAll<HTMLImageElement>("img[data-poster]").forEach((i) => (i.src = posterUrl!));
  };
  img.src = url;
}

function fillCollege(html: string): void {
  root?.querySelectorAll<HTMLElement>("[data-college-stats]").forEach((el) => {
    el.innerHTML = html;
  });
}

/** Shrink a page's body slightly if its content runs past the page bottom (keeps text from clipping). */
function fitPages(): void {
  root?.querySelectorAll<HTMLElement>(".gkb-body").forEach((body) => {
    body.style.fontSize = "";
    body.style.removeProperty("--s");
    let scale = 1;
    const over = () => body.scrollHeight > body.clientHeight + 1 || [...body.children].some((c) => (c as HTMLElement).scrollHeight > (c as HTMLElement).clientHeight + 1 && getComputedStyle(c).overflow === "hidden");
    while (over() && scale > 0.7) {
      scale -= 0.04;
      body.style.zoom = String(scale);
    }
    if (scale === 1) body.style.zoom = "";
  });
}

function turn(d: -1 | 1): void {
  const spread = spreadMode();
  let next = cursor;
  if (spread) {
    if (d > 0) next = cursor === 0 ? 1 : cursor + 2;
    else next = cursor <= 1 ? 0 : cursor - 2;
  } else next = cursor + d;
  if (next < 0 || next >= pages.length) return;
  cursor = next;
  render(d);
}

function goTo(i: number): void {
  const target = Math.max(0, Math.min(pages.length - 1, i));
  const dir: -1 | 1 = target >= cursor ? 1 : -1;
  cursor = target;
  if (spreadMode() && cursor > 0 && cursor % 2 === 0) cursor -= 1;
  render(dir);
}

async function loadCollegeStats(): Promise<void> {
  if (collegeStatsHtml !== null) return;
  try {
    const res = await fetch(`${BASE}data/college-gk-women.json`);
    const d = (await res.json()) as { title: string; edition: string; stats: { womenSchools: number; notableGoalkeeperEntries: number; uniqueNotableGoalkeepers: number; archiveSeasons: number; archiveFrom: number; archiveTo: number; archiveAwardEntries: number } };
    const s = d.stats;
    collegeStatsHtml =
      `<h3 class="gkb-h3">${esc(d.title)} Yearbook · ${esc(d.edition)}</h3>` +
      `<div class="foundations-stats"><div class="foundations-stat"><strong>${s.womenSchools}</strong><span>Women's college programs</span></div>` +
      `<div class="foundations-stat"><strong>${s.uniqueNotableGoalkeepers}</strong><span>Notable goalkeepers (${s.notableGoalkeeperEntries} entries)</span></div>` +
      `<div class="foundations-stat"><strong>${s.archiveFrom}–${s.archiveTo}</strong><span>${s.archiveSeasons} archive seasons · ${s.archiveAwardEntries} award entries</span></div>` +
      `<div class="foundations-stat"><strong>College Encyclopedia</strong><span>Open the yearbook in this shop or on the library shelves</span></div></div>`;
  } catch {
    collegeStatsHtml = "";
  }
  if (open) {
    fillCollege(collegeStatsHtml);
    fitPages();
  }
}

export function isGkhofBookOpen(): boolean {
  return open;
}

export function openGkhofBook(startPage = 0): void {
  ensureRoot();
  if (open) return;
  buildPages();
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  cursor = startPage;
  root!.hidden = false;
  document.body.classList.add("overlay-open");
  render();
  requestAnimationFrame(() => {
    root!.classList.add("is-in");
    fitPages();
  });
  root!.querySelector<HTMLButtonElement>("[data-close]")?.focus();
  void loadCollegeStats();
  document.fonts?.ready.then(() => {
    if (open) fitPages();
  });
}

export function closeGkhofBook(): void {
  if (!root || !open) return;
  open = false;
  root.classList.remove("is-in");
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  lastFocus?.focus();
}
