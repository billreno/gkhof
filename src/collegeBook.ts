/**
 * Women's College Goalkeepers — "The Archives & Schools" interactive flip-book.
 *
 * Full-screen open-book encyclopedia built from public/data/college-gk-women.json
 * (fetched lazily the first time the book opens). Self-contained: it injects its
 * own styles and mounts its own overlay on document.body, so wiring it into the
 * hall only needs openCollegeBook() / closeCollegeBook() / isCollegeBookOpen().
 */

type Entry = { name?: string; school: string };
type ArchiveColumn = { key: string; label: string };
type ArchiveRow = { year: number } & Record<string, Entry[] | number>;
type ArchiveSection = {
  id: string;
  title: string;
  from: number;
  to: number;
  columns: ArchiveColumn[];
  years: ArchiveRow[];
  entries: number;
};
type Honor = { honor: string; year?: number };
type Keeper = {
  rank: number;
  name: string;
  years: string;
  complete?: boolean;
  estimated?: boolean;
  awards?: Honor[];
  otherHonors?: Honor[];
  nationalTeam?: { team: string; years: string; extraYears?: number[] };
  proCareer?: string;
  proNote?: string;
  alsoAt?: { school: string; years: string }[];
};
type School = { name: string; letter: string; conference?: string; keepers: Keeper[] };
type Stats = {
  womenSchools: number;
  notableGoalkeeperEntries: number;
  uniqueNotableGoalkeepers: number;
  archiveSeasons: number;
  archiveFrom: number;
  archiveTo: number;
  archiveAwardEntries: number;
};
type BookData = {
  title: string;
  edition: string;
  source: { name: string; url: string; note?: string };
  stats: Stats;
  archives: { from: number; to: number; seasons: number; sections: ArchiveSection[] };
  schools: School[];
};

type Tab = "cover" | "archives" | "schools";
type Page = {
  tab: Tab;
  run: string;
  html: string;
  blank?: boolean;
  anchors: string[];
  letters?: string;
};
type Block = { html: string; anchors: string[]; letters?: string; breakBefore?: boolean };
type Layout = { bodyW: number; bodyH: number; padX: number; padTop: number; padBottom: number; fs: number };

const DATA_URL = (import.meta.env.BASE_URL || "./") + "data/college-gk-women.json";
const FLIP_MS = 720;
const REDUCED = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
let dataPromise: Promise<BookData> | null = null;
let data: BookData | null = null;

let pages: Page[] = [];
/** Left page index of the current spread (even in two-page mode). */
let spread = 0;
/** Visible page in single-page (narrow) mode. */
let singleIdx = 0;
let flipping = false;
let pageW = 500;
let pageH = 640;
let single = false;
let pendingFlash: string | null = null;
let builtFor = "";

const el = <T extends HTMLElement = HTMLElement>(sel: string) => root!.querySelector(sel) as T;

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
function fold(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function fmt(n: number): string {
  return n.toLocaleString("en-US");
}
function dash(s: string): string {
  return s.replace(/(\d)-(\d|present)/g, "$1–$2");
}

function loadData(): Promise<BookData> {
  if (!dataPromise) {
    dataPromise = fetch(DATA_URL).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json() as Promise<BookData>;
    });
    dataPromise.catch(() => {
      dataPromise = null;
    });
  }
  return dataPromise;
}

const CSS: string = "\n.cb-overlay{position:fixed;inset:0;z-index:120;background:radial-gradient(ellipse at 50% 40%,#3a2a20 0%,#241a14 55%,#140e0a 100%);color:#1E1915;font-family:Montserrat,system-ui,sans-serif;display:flex;flex-direction:column;opacity:0;transition:opacity .25s ease}\n.cb-overlay[hidden]{display:none}\n.cb-overlay.is-in{opacity:1}\n.cb-top{flex:0 0 auto;display:flex;align-items:center;gap:14px;padding:10px 18px 6px;color:#F6EFE2}\n.cb-brand{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:26px;line-height:1;white-space:nowrap}\n.cb-brand small{display:block;font-family:Montserrat,sans-serif;font-size:10px;letter-spacing:.22em;color:#d8c7ad;margin-top:3px}\n.cb-tabs{display:flex;gap:6px;margin-left:auto;align-items:flex-end}\n.cb-tab{appearance:none;border:1px solid rgba(246,239,226,.35);border-bottom:none;background:#5a2a22;color:#f3e6d2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:20px;letter-spacing:.08em;text-transform:uppercase;padding:7px 18px 5px;border-radius:7px 7px 0 0;cursor:pointer;transition:transform .15s,background .15s}\n.cb-tab:hover{transform:translateY(-2px)}\n.cb-tab[aria-selected=\"true\"]{background:#D15B27;color:#fff;border-color:#D15B27}\n.cb-tab.cb-tab-arch[aria-selected=\"true\"]{background:#6E8575;border-color:#6E8575}\n.cb-close{appearance:none;border:1px solid rgba(246,239,226,.5);background:transparent;color:#F6EFE2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:19px;letter-spacing:.08em;text-transform:uppercase;padding:6px 14px;border-radius:4px;cursor:pointer;white-space:nowrap}\n.cb-close:hover{background:rgba(246,239,226,.12)}\n.cb-sub{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:4px 18px 6px;min-height:40px;position:relative;z-index:8;flex-wrap:wrap;color:#F6EFE2}\n.cb-sub[hidden]{display:none}\n.cb-pill{appearance:none;border:1px solid rgba(246,239,226,.35);background:rgba(246,239,226,.06);color:#f3e6d2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:17px;letter-spacing:.05em;text-transform:uppercase;padding:3px 11px;border-radius:20px;cursor:pointer}\n.cb-pill:hover{background:rgba(209,91,39,.55)}\n.cb-pill.is-on{background:#6E8575;border-color:#6E8575;color:#fff}\n.cb-letters{display:flex;gap:3px;flex-wrap:wrap}\n.cb-letter{appearance:none;min-width:27px;height:27px;border:1px solid rgba(246,239,226,.3);background:rgba(246,239,226,.06);color:#f3e6d2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:17px;border-radius:3px;cursor:pointer;padding:0 4px}\n.cb-letter:hover{background:rgba(209,91,39,.55)}\n.cb-letter.is-on{background:#D15B27;border-color:#D15B27;color:#fff}\n.cb-letter[disabled]{opacity:.28;cursor:default}\n.cb-search{position:relative;margin-left:auto;display:flex;align-items:center}\n.cb-search input{width:250px;max-width:44vw;background:#F6EFE2;border:1px solid #b89f7c;border-radius:4px;padding:5px 10px;font-size:13px;color:#1E1915}\n.cb-results{position:absolute;right:0;top:calc(100% + 4px);width:340px;max-width:80vw;max-height:50vh;overflow:auto;background:#F6EFE2;border:1px solid #b89f7c;border-radius:4px;box-shadow:0 10px 30px rgba(0,0,0,.45);z-index:5;padding:4px}\n.cb-results[hidden]{display:none}\n.cb-results button{display:block;width:100%;text-align:left;appearance:none;border:0;background:transparent;padding:6px 8px;cursor:pointer;font-size:13px;border-radius:3px;color:#1E1915}\n.cb-results button:hover,.cb-results button.is-active{background:#EFE4CE}\n.cb-results button small{color:#6b5947;margin-left:6px}\n.cb-results .cb-none{padding:8px;color:#6b5947;font-size:13px}\n.cb-stage{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:26px 64px 30px;position:relative;perspective:5200px}\n.cb-book{position:relative;transform-style:preserve-3d}\n.cb-cover{position:absolute;inset:-16px -22px -20px -22px;border-radius:6px 10px 10px 6px;background:linear-gradient(135deg,#4a2a20 0%,#3a1f1a 40%,#2c1714 100%);box-shadow:0 30px 60px rgba(0,0,0,.6),inset 0 0 0 2px rgba(200,160,90,.35),inset 0 0 0 7px rgba(0,0,0,.18)}\n.cb-cover::after{content:\"\";position:absolute;left:50%;top:-16px;bottom:-20px;width:34px;margin-left:-17px;background:linear-gradient(90deg,rgba(0,0,0,.0),rgba(0,0,0,.35),rgba(0,0,0,0))}\n.cb-edges{position:absolute;top:4px;bottom:-10px;width:14px;background:repeating-linear-gradient(90deg,#efe4cf 0 1px,#d9c8a8 1px 2px);box-shadow:0 2px 4px rgba(0,0,0,.3)}\n.cb-edges.l{left:-14px;border-radius:3px 0 0 3px}\n.cb-edges.r{right:-14px;border-radius:0 3px 3px 0}\n.cb-spread{position:absolute;inset:0;display:flex;transform-style:preserve-3d}\n.cb-page{position:relative;height:100%;overflow:hidden;background-color:#F6EFE2;color:#1E1915}\n.cb-page::before{content:\"\";position:absolute;inset:0;pointer-events:none;opacity:.5;background-image:radial-gradient(rgba(120,90,50,.07) 1px,transparent 1.2px),radial-gradient(rgba(90,60,30,.05) 1px,transparent 1.3px);background-size:7px 7px,11px 13px;background-position:0 0,3px 5px}\n.cb-page.l{border-radius:3px 0 0 3px;background-image:linear-gradient(90deg,rgba(0,0,0,.05),rgba(255,255,255,.25) 6%,rgba(255,255,255,0) 14%,rgba(120,90,50,.05) 80%,rgba(70,45,20,.20) 100%)}\n.cb-page.r{border-radius:0 3px 3px 0;background-image:linear-gradient(270deg,rgba(0,0,0,.05),rgba(255,255,255,.25) 6%,rgba(255,255,255,0) 14%,rgba(120,90,50,.05) 80%,rgba(70,45,20,.20) 100%)}\n.cb-page-in{position:absolute;inset:0;display:flex;flex-direction:column}\n.cb-run{flex:0 0 auto;display:flex;justify-content:space-between;align-items:flex-end;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:15px;letter-spacing:.18em;text-transform:uppercase;color:#6E8575;border-bottom:1px solid rgba(110,133,117,.45);padding-bottom:4px}\n.cb-body{position:relative;flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden}\n.cb-foot{flex:0 0 auto;text-align:center;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:15px;letter-spacing:.14em;color:#7a6650;padding-top:4px}\n.cb-blank{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:.18}\n.cb-corner{position:absolute;bottom:0;width:64px;height:64px;cursor:pointer;z-index:3;border:0;background:transparent;padding:0}\n.cb-corner.r{right:0}\n.cb-corner.l{left:0}\n.cb-corner span{position:absolute;bottom:0;width:0;height:0;transition:all .2s}\n.cb-corner.r span{right:0;border-bottom:0 solid transparent;border-left:0 solid transparent;border-right:22px solid #e3d3b4;border-top:22px solid transparent;filter:drop-shadow(-2px -2px 2px rgba(0,0,0,.18))}\n.cb-corner.r:hover span{border-right-width:40px;border-top-width:40px}\n.cb-corner.l span{left:0;border-bottom:0 solid transparent;border-right:0 solid transparent;border-left:22px solid #e3d3b4;border-top:22px solid transparent;filter:drop-shadow(2px -2px 2px rgba(0,0,0,.18))}\n.cb-corner.l:hover span{border-left-width:40px;border-top-width:40px}\n.cb-corner[disabled]{display:none}\n.cb-flip{position:absolute;top:0;transform-style:preserve-3d;z-index:6;pointer-events:none}\n.cb-flip .cb-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}\n.cb-flip .cb-back{transform:rotateY(180deg)}\n.cb-flip .cb-shade{position:absolute;inset:0;pointer-events:none;opacity:0}\n.cb-nav{position:absolute;top:50%;transform:translateY(-50%);width:46px;height:74px;border-radius:6px;border:1px solid rgba(246,239,226,.35);background:rgba(246,239,226,.08);color:#F6EFE2;font-size:34px;line-height:1;cursor:pointer;font-family:\"Barlow Condensed\",Teko,sans-serif}\n.cb-nav:hover{background:rgba(209,91,39,.6)}\n.cb-nav[disabled]{opacity:.25;cursor:default}\n.cb-nav.prev{left:10px}.cb-nav.next{right:10px}\n.cb-bottom{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:16px;padding:6px 18px 12px;color:#e8d9c2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:18px;letter-spacing:.08em}\n.cb-bottom button{appearance:none;border:1px solid rgba(246,239,226,.35);background:rgba(246,239,226,.06);color:#F6EFE2;font:inherit;text-transform:uppercase;padding:3px 14px;border-radius:4px;cursor:pointer}\n.cb-bottom button:hover{background:rgba(209,91,39,.55)}\n.cb-bottom button[disabled]{opacity:.3;cursor:default}\n.cb-status{min-width:220px;text-align:center}\n.cb-msg{color:#F6EFE2;font-size:18px;text-align:center;padding:40px}\n.cb-msg button{margin-top:12px}\n/* typography inside pages */\n.cbp{font-family:\"Libre Baskerville\",Georgia,\"Times New Roman\",serif;color:#1E1915}\n.cb-h1{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.06em;line-height:.95;margin:0}\n.cb-rule{height:3px;background:#D15B27;width:64px;margin:8px 0}\n.cb-title-page{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}\n.cb-crest{width:92px;height:92px;border-radius:50%;border:3px double #D15B27;display:flex;align-items:center;justify-content:center;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:34px;color:#D15B27;letter-spacing:.04em;margin-bottom:14px;background:radial-gradient(circle,#fff8ea,#EFE4CE)}\n.cb-kicker{font-family:\"Barlow Condensed\",Teko,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:#6E8575;font-size:17px}\n.cb-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 14px;margin-top:18px;width:100%}\n.cb-stat{border-top:1px solid rgba(30,25,21,.25);padding-top:5px}\n.cb-stat b{display:block;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:34px;line-height:1;color:#D15B27;font-weight:600}\n.cb-stat span{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#5d4c3d}\n.cb-fine{font-size:11px;color:#6b5947;margin-top:14px;line-height:1.45}\n.cb-toc h3{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.1em;font-size:24px;margin:10px 0 4px;color:#1E1915}\n.cb-toc-row{display:flex;align-items:baseline;gap:6px;width:100%;appearance:none;border:0;background:transparent;cursor:pointer;text-align:left;padding:3px 0;font:inherit;color:inherit}\n.cb-toc-row:hover .cb-toc-name{color:#D15B27}\n.cb-toc-name{font-size:14px}\n.cb-toc-dots{flex:1;border-bottom:1px dotted rgba(30,25,21,.45);transform:translateY(-3px)}\n.cb-toc-pg{font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:17px;color:#6E8575}\n.cb-toc-letters{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}\n.cb-toc-letters button{appearance:none;min-width:38px;height:44px;line-height:1.05;border:1px solid rgba(30,25,21,.3);background:#EFE4CE;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:19px;cursor:pointer;border-radius:3px;color:#1E1915}\n.cb-toc-letters button:hover{background:#D15B27;color:#fff}\n.cb-toc-letters button small{display:block;font-family:Montserrat,sans-serif;font-size:9px;opacity:.7;line-height:1.2;margin-top:2px;white-space:nowrap}\n.cb-sec-title{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.06em;margin:0 0 2px;line-height:1;color:#1E1915}\n.cb-sec-sub{font-size:11px;color:#6b5947;font-style:italic;margin:0 0 6px}\n.cb-table{width:100%;border-collapse:collapse;table-layout:fixed}\n.cb-table th{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.06em;text-align:center;color:#6E8575;border-bottom:2px solid #6E8575;padding:2px 5px;vertical-align:bottom}\n.cb-table td{text-align:center;vertical-align:top;padding:4px 5px;border-bottom:1px solid rgba(30,25,21,.14);line-height:1.3}\n.cb-table tr:nth-child(even) td{background:rgba(239,228,206,.55)}\n.cb-table td.yr{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;color:#D15B27}\n.cb-table .nm{display:block}\n.cb-table .sc{color:#6b5947}\n.cb-table .dash{color:#a89880}\n.cb-school{break-inside:avoid}\n.cb-school-head{display:flex;align-items:baseline;gap:8px;border-bottom:2px solid #D15B27;padding-bottom:2px;margin-bottom:5px}\n.cb-school-head h3{margin:0;font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.05em;line-height:1}\n.cb-school-head .cont{font-style:italic;color:#6b5947;font-size:.7em;text-transform:none;letter-spacing:0}\n.cb-school-head .meta{margin-left:auto;font-family:\"Barlow Condensed\",Teko,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#6E8575;white-space:nowrap}\n.cb-k{display:grid;grid-template-columns:auto 1fr;column-gap:7px;padding:3px 0;border-bottom:1px dotted rgba(30,25,21,.22)}\n.cb-k .rk{font-family:\"Barlow Condensed\",Teko,sans-serif;color:#6E8575;text-align:right;min-width:1.4em}\n.cb-k .kn{font-weight:600}\n.cb-k .ky{font-family:\"Barlow Condensed\",Teko,sans-serif;color:#D15B27;margin-left:6px;letter-spacing:.03em}\n.cb-k .tag{display:inline-block;font-family:Montserrat,sans-serif;font-size:.72em;letter-spacing:.06em;text-transform:uppercase;border:1px solid #6E8575;color:#6E8575;border-radius:3px;padding:0 4px;margin-left:5px;vertical-align:1px}\n.cb-k .hl{color:#3d3128}\n.cb-k .hl b{font-weight:600;color:#1E1915}\n.cb-k .hl .nt{color:#6E8575;font-weight:600}\n.cb-letter-head{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;color:#D15B27;line-height:.9;border-bottom:1px solid rgba(209,91,39,.4);margin-bottom:6px}\n.cb-school.is-flash{animation:cbflash 1.6s ease}\n@keyframes cbflash{0%,60%{background:rgba(209,91,39,.22)}100%{background:transparent}}\n.cb-index-cols{column-gap:18px}\n.cb-ix{display:flex;align-items:baseline;gap:5px;width:100%;appearance:none;border:0;background:transparent;padding:1px 0;cursor:pointer;text-align:left;font:inherit;color:inherit;break-inside:avoid}\n.cb-ix:hover .n{color:#D15B27}\n.cb-ix .d{flex:1;border-bottom:1px dotted rgba(30,25,21,.35)}\n.cb-ix .p{font-family:\"Barlow Condensed\",Teko,sans-serif;color:#6E8575}\n@media (max-width:760px){.cb-stage{padding:4px 8px}.cb-nav{display:none}.cb-brand small{display:none}.cb-brand{font-size:20px}.cb-tab{font-size:17px;padding:6px 10px 4px}}\n\n@media (max-width:760px){.cb-top{flex-wrap:wrap;gap:6px 8px;padding:8px 10px 4px}.cb-tabs{margin-left:0;order:3;width:100%}.cb-tab{flex:1;padding:6px 4px 4px;font-size:16px}.cb-close{margin-left:auto}.cb-sub{padding:2px 10px 4px}.cb-stage{padding:18px 8px 22px}.cb-search{margin-left:0;width:100%}.cb-search input{width:100%;max-width:none}.cb-bottom{padding:4px 10px 8px}}\n\n.cb-stage{overflow:visible}\n@media (max-width:1100px){.cb-pill{font-size:15px;padding:2px 9px}.cb-letter{min-width:24px;height:24px;font-size:15px}}\n";

function injectStyles(): void {
  if (document.getElementById("cb-styles")) return;
  const style = document.createElement("style");
  style.id = "cb-styles";
  style.textContent = CSS;
  document.head.append(style);
  if (!document.getElementById("cb-font")) {
    const link = document.createElement("link");
    link.id = "cb-font";
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&display=swap";
    document.head.append(link);
  }
}

function ensureRoot(): void {
  if (root) return;
  injectStyles();
  root = document.createElement("div");
  root.className = "cb-overlay";
  root.hidden = true;
  root.innerHTML =
    '<div class="cb-top">' +
    '<div class="cb-brand">Women\'s College Goalkeepers<small>The Archives &amp; Schools · Everybody Soccer</small></div>' +
    '<div class="cb-tabs" role="tablist" aria-label="Book sections">' +
    '<button type="button" class="cb-tab" role="tab" data-tab="cover">Cover &amp; Contents</button>' +
    '<button type="button" class="cb-tab cb-tab-arch" role="tab" data-tab="archives">The Archives</button>' +
    '<button type="button" class="cb-tab" role="tab" data-tab="schools">The Schools</button>' +
    "</div>" +
    '<button type="button" class="cb-close" data-close aria-label="Close the book and return to the hall">✕ Back to Hall</button>' +
    "</div>" +
    '<div class="cb-sub" data-sub hidden></div>' +
    '<div class="cb-stage" data-stage>' +
    '<button type="button" class="cb-nav prev" data-prev aria-label="Previous page">‹</button>' +
    '<div class="cb-book" data-book role="dialog" aria-modal="true" aria-label="Women\'s College Goalkeepers encyclopedia">' +
    '<div class="cb-cover"></div><div class="cb-edges l"></div><div class="cb-edges r"></div>' +
    '<div class="cb-spread" data-spread></div>' +
    "</div>" +
    '<button type="button" class="cb-nav next" data-next aria-label="Next page">›</button>' +
    "</div>" +
    '<div class="cb-bottom">' +
    '<button type="button" data-prev>‹ Previous</button>' +
    '<div class="cb-status" data-status aria-live="polite"></div>' +
    '<button type="button" data-next>Next ›</button>' +
    "</div>";
  mountHost().append(root);
  // Full Screen puts #app (not <body>) in the top layer, so anything left on <body>
  // is hidden behind it. Follow the fullscreen root and re-fit the pages.
  const onFullscreen = () => {
    remount();
    if (!open) return;
    el<HTMLButtonElement>("[data-close]").focus({ preventScroll: true });
    if (!data) return;
    window.clearTimeout(fsTimer);
    requestAnimationFrame(() => relayout(true));
    fsTimer = window.setTimeout(() => relayout(true), 220);
  };
  document.addEventListener("fullscreenchange", onFullscreen);
  document.addEventListener("webkitfullscreenchange", onFullscreen);

  root.addEventListener("click", (event) => {
    const t = event.target as HTMLElement;
    if (t.closest("[data-close]")) return closeCollegeBook();
    if (t.closest("[data-prev]")) return void flip(-1);
    if (t.closest("[data-next]")) return void flip(1);
    const tab = t.closest<HTMLElement>("[data-tab]");
    if (tab) return goToTab(tab.dataset.tab as Tab);
    const jump = t.closest<HTMLElement>("[data-jump]");
    if (jump) return goToAnchor(jump.dataset.jump!, true);
    const letter = t.closest<HTMLButtonElement>("[data-letter]");
    if (letter && !letter.disabled) return goToAnchor("letter:" + letter.dataset.letter, true);
    const pill = t.closest<HTMLElement>("[data-sec]");
    if (pill) return goToAnchor("sec:" + pill.dataset.sec, true);
    const res = t.closest<HTMLElement>("[data-school]");
    if (res) {
      hideResults();
      const input = root!.querySelector<HTMLInputElement>("[data-search]");
      if (input) input.value = "";
      return goToSchool(res.dataset.school!);
    }
    if (!t.closest("[data-search]") && !t.closest("[data-results]")) hideResults();
  });

  root.addEventListener("input", (event) => {
    const t = event.target as HTMLInputElement;
    if (t.matches("[data-search]")) showResults(t.value);
  });
  root.addEventListener("keydown", (event) => {
    const t = event.target as HTMLElement;
    if (!t.matches("[data-search]")) return;
    const box = root!.querySelector<HTMLElement>("[data-results]")!;
    if (event.key === "Escape") {
      event.stopPropagation();
      if (!box.hidden) hideResults();
      else closeCollegeBook();
      return;
    }
    if (event.key === "Enter") {
      const first = box.querySelector<HTMLElement>("[data-school]");
      if (first) {
        event.preventDefault();
        first.click();
      }
    }
  });

  document.addEventListener(
    "keydown",
    (event) => {
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeCollegeBook();
        return;
      }
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        void flip(1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        void flip(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goToPage(0, false);
      } else if (event.key === "End") {
        event.preventDefault();
        goToPage(pages.length - 1, false);
      }
    },
    true,
  );

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    // Entering / leaving Full Screen always resizes; follow the fullscreen root even
    // if a fullscreenchange event was missed.
    remount();
    if (!open || !data) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => relayout(true), 150);
  });
}

/* ------------------------------------------------------------------ */
/* Layout + pagination                                                 */
/* ------------------------------------------------------------------ */

let fsTimer = 0;

/** Element the overlay must live in to be visible: the fullscreen root when there is one. */
function mountHost(): HTMLElement {
  const d = document as Document & { webkitFullscreenElement?: Element | null };
  const f = document.fullscreenElement ?? d.webkitFullscreenElement ?? null;
  return f instanceof HTMLElement && f !== document.documentElement ? f : document.body;
}

/** Re-parent the overlay (and the page measurer) into the current fullscreen root or <body>. */
function remount(): void {
  const host = mountHost();
  if (root && root.parentElement !== host) host.append(root);
  if (measurer && measurer.parentElement !== host) host.append(measurer);
}

function computeSize(): void {
  const stage = el("[data-stage]");
  single = window.innerWidth <= 760;
  const availW = stage.clientWidth - (single ? 8 : 124);
  const availH = stage.clientHeight - 34;
  const ratio = 0.74;
  if (single) {
    pageW = Math.min(availW, availH * ratio * 1.05);
    pageH = Math.min(availH, pageW / (ratio * 0.92));
  } else {
    pageH = Math.min(availH, availW / 2 / ratio);
    pageW = pageH * ratio;
  }
  pageW = Math.max(260, Math.floor(pageW));
  pageH = Math.max(320, Math.floor(pageH));
  const book = el("[data-book]");
  book.style.width = (single ? pageW : pageW * 2) + "px";
  book.style.height = pageH + "px";
}

function layoutMetrics(): Layout {
  const padX = Math.round(pageW * 0.07);
  const padTop = Math.round(pageH * 0.04);
  const padBottom = Math.round(pageH * 0.025);
  const fs = Math.max(9.5, Math.min(16.5, pageH / 50));
  const runH = fs * 1.75;
  const footH = fs * 1.8;
  return { bodyW: pageW - padX * 2, bodyH: pageH - padTop - padBottom - runH - footH - 2 - Math.ceil(fs * 0.9), padX, padTop, padBottom, fs };
}

let measurer: HTMLElement | null = null;
function measure(html: string, L: Layout): number {
  if (!measurer) {
    measurer = document.createElement("div");
    measurer.className = "cbp";
    measurer.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none;";
    mountHost().append(measurer);
  }
  measurer.style.width = L.bodyW + "px";
  measurer.style.fontSize = L.fs + "px";
  measurer.innerHTML = html;
  return measurer.getBoundingClientRect().height;
}

function packBlocks(blocks: Block[], L: Layout, tab: Tab, run: string): Page[] {
  const out: Page[] = [];
  let cur: Block[] = [];
  let curH = 0;
  const flush = () => {
    if (!cur.length) return;
    const letters = cur.map((b) => b.letters).filter((x): x is string => !!x);
    const page: Page = {
      tab,
      run,
      html: cur.map((b) => b.html).join(""),
      anchors: cur.flatMap((b) => b.anchors),
    };
    if (letters.length) page.letters = letters[0] === letters[letters.length - 1] ? letters[0] : letters[0] + "–" + letters[letters.length - 1];
    out.push(page);
    cur = [];
    curH = 0;
  };
  for (const b of blocks) {
    const h = measure(b.html, L);
    if (cur.length && (b.breakBefore || curH + h > L.bodyH)) flush();
    cur.push(b);
    curH += h;
  }
  flush();
  return out;
}

/* ---------------------------- Archives ---------------------------- */

function entryHtml(list: Entry[] | undefined): string {
  if (!list || !list.length) return '<span class="dash">—</span>';
  return list
    .map((e) =>
      e.name
        ? '<span class="nm">' + esc(e.name) + ' <span class="sc">(' + esc(e.school) + "</span>)</span>"
        : '<span class="nm">' + esc(e.school) + "</span>",
    )
    .join("");
}

function archiveTable(sec: ArchiveSection, rows: ArchiveRow[], continued: boolean): string {
  const cols = sec.columns;
  const yearW = 12;
  const colW = (100 - yearW) / cols.length;
  const head =
    '<thead><tr><th style="width:' + yearW + '%">Year</th>' +
    cols.map((c) => '<th style="width:' + colW + '%">' + esc(c.label) + "</th>").join("") +
    "</tr></thead>";
  const body = rows
    .map((r) => '<tr><td class="yr">' + r.year + "</td>" + cols.map((c) => "<td>" + entryHtml(r[c.key] as Entry[] | undefined) + "</td>").join("") + "</tr>")
    .join("");
  const title =
    '<h2 class="cb-sec-title" style="font-size:2.1em">' +
    esc(sec.title) +
    (continued ? ' <span style="font-size:.55em;color:#6b5947;font-style:italic;text-transform:none;letter-spacing:0">continued</span>' : "") +
    "</h2>" +
    '<p class="cb-sec-sub">' + sec.from + "–" + sec.to + " · " + fmt(sec.entries) + " listings</p>";
  return '<div class="cb-arch">' + title + '<table class="cb-table">' + head + "<tbody>" + body + "</tbody></table></div>";
}

function buildArchivePages(L: Layout): Page[] {
  const out: Page[] = [];
  for (const sec of data!.archives.sections) {
    let rows: ArchiveRow[] = [];
    let continued = false;
    let first = true;
    const push = () => {
      out.push({
        tab: "archives",
        run: "The Archives · Awards & Honors",
        html: archiveTable(sec, rows, continued),
        anchors: first ? ["sec:" + sec.id] : [],
      });
      first = false;
    };
    for (const row of sec.years) {
      const trial = rows.concat([row]);
      if (rows.length && measure(archiveTable(sec, trial, continued), L) > L.bodyH) {
        push();
        rows = [row];
        continued = true;
      } else {
        rows = trial;
      }
    }
    if (rows.length) push();
  }
  return out;
}

/* ----------------------------- Schools ---------------------------- */

function honorList(list: Honor[] | undefined): string {
  if (!list || !list.length) return "";
  const groups = new Map<string, number[]>();
  for (const h of list) {
    const arr = groups.get(h.honor) ?? [];
    if (h.year && !arr.includes(h.year)) arr.push(h.year);
    groups.set(h.honor, arr);
  }
  return [...groups.entries()].map(([name, yrs]) => esc(name) + (yrs.length ? " " + yrs.join(", ") : "")).join(" · ");
}

function keeperHtml(k: Keeper): string {
  const bits: string[] = [];
  const aw = honorList(k.awards);
  if (aw) bits.push('<span class="hl">' + aw + "</span>");
  const oh = honorList(k.otherHonors);
  if (oh) bits.push('<span class="hl">' + oh + "</span>");
  if (k.nationalTeam) bits.push('<span class="hl"><span class="nt">' + esc(k.nationalTeam.team) + "</span> " + esc(dash(k.nationalTeam.years)) + "</span>");
  if (k.proCareer) bits.push('<span class="hl"><b>Pro</b> ' + esc(dash(k.proCareer)) + (k.proNote ? " " + esc(k.proNote) : "") + "</span>");
  if (k.alsoAt && k.alsoAt.length)
    bits.push('<span class="hl">Also at ' + k.alsoAt.map((a) => esc(a.school) + (a.years ? " (" + esc(a.years) + ")" : "")).join(", ") + "</span>");
  return (
    '<div class="cb-k"><span class="rk">' + k.rank + '</span><div><span class="kn">' + esc(k.name) + "</span>" +
    (k.years ? '<span class="ky">' + esc(k.years) + "</span>" : "") +
    (k.complete === false ? '<span class="tag">active / incomplete</span>' : "") +
    (bits.length ? '<div style="font-size:.88em;line-height:1.35">' + bits.join('<span style="color:#b09a7c"> | </span>') + "</div>" : "") +
    "</div></div>"
  );
}

function schoolBlockHtml(s: School, keepers: Keeper[], continued: boolean): string {
  const head =
    '<div class="cb-school-head"><h3 style="font-size:1.55em">' +
    esc(s.name) +
    (continued ? ' <span class="cont">(continued)</span>' : "") +
    "</h3>" +
    '<span class="meta" style="font-size:.95em">' +
    (s.conference ? esc(s.conference) + " · " : "") +
    s.keepers.length +
    (s.keepers.length === 1 ? " keeper" : " keepers") +
    "</span></div>";
  return '<div class="cb-school" data-school-block="' + esc(s.name) + '">' + head + keepers.map(keeperHtml).join("") + "</div>";
}

function letterHeadHtml(letter: string): string {
  return '<div class="cb-letter-head" style="font-size:2.5em">' + esc(letter) + "</div>";
}

const GAP = '<div style="height:.75em"></div>';

function buildSchoolPages(L: Layout): Page[] {
  const blocks: Block[] = [];
  let lastLetter = "";
  for (const s of data!.schools) {
    const newLetter = s.letter !== lastLetter;
    lastLetter = s.letter;
    const anchors = ["school:" + s.name];
    if (newLetter) anchors.push("letter:" + s.letter);
    const prefix = newLetter ? letterHeadHtml(s.letter) : "";
    const full = prefix + schoolBlockHtml(s, s.keepers, false) + GAP;
    if (measure(full, L) <= L.bodyH) {
      blocks.push({ html: full, anchors, letters: s.letter, breakBefore: false });
      continue;
    }
    let chunk: Keeper[] = [];
    let continued = false;
    let pre = prefix;
    let firstChunk = true;
    // If the letter head plus the school head and one keeper does not fit after a letter change,
    // start the letter on a fresh page so the big letter is not stranded.
    const emit = () => {
      blocks.push({
        html: pre + schoolBlockHtml(s, chunk, continued) + GAP,
        anchors: firstChunk ? anchors : [],
        letters: s.letter,
        breakBefore: firstChunk && newLetter,
      });
      chunk = [];
      continued = true;
      pre = "";
      firstChunk = false;
    };
    for (const k of s.keepers) {
      const trial = chunk.concat([k]);
      if (chunk.length && measure(pre + schoolBlockHtml(s, trial, continued) + GAP, L) > L.bodyH) emit();
      chunk.push(k);
    }
    if (chunk.length) emit();
  }
  const out = packBlocks(blocks, L, "schools", "Schools Directory");
  if (out.length) out[0].anchors.push("schools:start");
  return out;
}

/* ------------------------- Cover & contents ------------------------ */

function titlePageHtml(): string {
  const st = data!.stats;
  const stat = (n: number | string, label: string) =>
    '<div class="cb-stat"><b>' + (typeof n === "number" ? fmt(n) : esc(n)) + "</b><span>" + esc(label) + "</span></div>";
  return (
    '<div class="cb-title-page"><div class="cb-crest">GK</div>' +
    '<h1 class="cb-h1" style="font-size:3.5em;margin-top:6px">Women\'s College<br>Goalkeepers</h1>' +
    '<div class="cb-rule" style="margin:12px auto"></div>' +
    '<div class="cb-kicker" style="color:#D15B27">The Archives &amp; Schools · ' + st.archiveFrom + "–" + st.archiveTo + "</div>" +
    '<div class="cb-stats">' +
    stat(st.womenSchools, "Schools") +
    stat(st.uniqueNotableGoalkeepers, "Notable goalkeepers") +
    stat(st.archiveAwardEntries, "Archive award listings") +
    stat(st.archiveSeasons, "Seasons in the archives") +
    "</div>" +
    '<p class="cb-fine">From the Everybody Soccer <i>History of College Goalkeepers</i>. Only known years are listed, and not every goalkeeper is listed; research is ongoing.</p>' +
    "</div>"
  );
}

function contentsHtml(archiveStart: number, archivePages: Page[], schoolStart: number, schoolPages: Page[]): string {
  const row = (label: string, anchor: string, idx: number) =>
    '<button type="button" class="cb-toc-row" data-jump="' + esc(anchor) + '"><span class="cb-toc-name">' + esc(label) +
    '</span><span class="cb-toc-dots"></span><span class="cb-toc-pg">' + (idx + 1) + "</span></button>";
  let html = '<div class="cb-toc"><h2 class="cb-h1" style="font-size:2.6em">Contents</h2><div class="cb-rule"></div><h3>The Archives · Awards &amp; Honors</h3>';
  for (const sec of data!.archives.sections) {
    const i = archivePages.findIndex((p) => p.anchors.includes("sec:" + sec.id));
    html += row(sec.title + " (" + sec.from + "–" + sec.to + ")", "sec:" + sec.id, archiveStart + Math.max(0, i));
  }
  html += "<h3>The Schools · Directory A–Z</h3>" + row("Every school, A to Z", "schools:start", schoolStart);
  const letters = [...new Set(data!.schools.map((s) => s.letter))];
  html += '<div class="cb-toc-letters">';
  for (const Lt of letters) {
    const i = schoolPages.findIndex((p) => p.anchors.includes("letter:" + Lt));
    html += '<button type="button" data-jump="letter:' + Lt + '">' + Lt + "<small>p. " + (schoolStart + Math.max(0, i) + 1) + "</small></button>";
  }
  html += "</div>";
  html += '<p class="cb-fine">Turn pages with the page corners, the Previous / Next buttons, or the ← → arrow keys. Press Esc to return to the hall.</p></div>';
  return html;
}

function blankPage(tab: Tab): Page {
  return { tab, run: "", html: "", blank: true, anchors: [] };
}

function buildPages(): void {
  const L = layoutMetrics();
  const archivePages = buildArchivePages(L);
  const schoolPages = buildSchoolPages(L);
  const front: Page[] = [
    { tab: "cover", run: "", html: titlePageHtml(), anchors: ["cover"] },
    { tab: "cover", run: "Contents", html: "", anchors: ["contents"] },
  ];
  const built: Page[] = front.slice();
  // Two-page mode: the archives open on a left-hand page; a blank verso closes them if needed.
  const archiveStart = built.length;
  built.push(...archivePages);
  if (!single && built.length % 2 === 1) built.push(blankPage("archives"));
  const schoolStart = built.length;
  built.push(...schoolPages);
  front[1].html = contentsHtml(archiveStart, archivePages, schoolStart, schoolPages);
  built[1] = front[1];
  pages = built;
  builtFor = pageW + "x" + pageH + (single ? "s" : "d");
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

function pageNumber(i: number): string {
  return i >= 0 && i < pages.length && !pages[i].blank ? String(i + 1) : "";
}

function renderPage(i: number, side: "l" | "r"): string {
  const p = pages[i];
  const L = layoutMetrics();
  const pad = L.padTop + "px " + L.padX + "px " + L.padBottom + "px";
  const base = 'class="cb-page ' + side + '" style="width:' + pageW + "px;height:" + pageH + 'px"';
  if (!p || p.blank) {
    return "<div " + base + '><div class="cb-blank"><div class="cb-crest">GK</div></div></div>';
  }
  let run = p.run;
  if (p.tab === "schools" && p.letters) run += " · " + p.letters;
  const runHtml =
    p.tab === "cover"
      ? '<div class="cb-run" style="border:0">&nbsp;</div>'
      : side === "l"
        ? '<div class="cb-run"><span>' + esc(run) + "</span><span>Women's College Goalkeepers</span></div>"
        : '<div class="cb-run"><span>Women\'s College Goalkeepers</span><span>' + esc(run) + "</span></div>";
  const corner =
    side === "r"
      ? '<button type="button" class="cb-corner r" data-next aria-label="Turn to the next page"' + (canFlip(1) ? "" : " disabled") + "><span></span></button>"
      : '<button type="button" class="cb-corner l" data-prev aria-label="Turn to the previous page"' + (canFlip(-1) ? "" : " disabled") + "><span></span></button>";
  return (
    "<div " + base + ' data-page="' + i + '"><div class="cb-page-in" style="padding:' + pad + '">' +
    runHtml +
    '<div class="cb-body cbp" style="font-size:' + L.fs + 'px">' + p.html + "</div>" +
    '<div class="cb-foot">' + pageNumber(i) + "</div></div>" + corner + "</div>"
  );
}

/** Safety net: if late font swaps make a page slightly taller than measured, shrink its type a touch. */
function fitBody(body: HTMLElement): void {
  let size = parseFloat(body.style.fontSize) || 14;
  for (let i = 0; i < 8 && (body.scrollHeight > body.clientHeight + 1 || body.scrollWidth > body.clientWidth + 1); i++) {
    size *= 0.96;
    body.style.fontSize = size + "px";
  }
}

function renderSpread(): void {
  const host = el("[data-spread]");
  if (single) host.innerHTML = renderPage(singleIdx, "r");
  else host.innerHTML = renderPage(spread, "l") + renderPage(spread + 1, "r");
  host.querySelectorAll<HTMLElement>(".cb-body").forEach(fitBody);
  updateChrome();
  if (pendingFlash) {
    const name = pendingFlash;
    pendingFlash = null;
    host.querySelectorAll<HTMLElement>("[data-school-block]").forEach((b) => {
      if (b.dataset.schoolBlock === name) b.classList.add("is-flash");
    });
  }
}

function visibleIdx(): number {
  return single ? singleIdx : spread;
}

function currentTab(): Tab {
  const i = visibleIdx();
  return pages[i]?.tab ?? pages[i + 1]?.tab ?? "cover";
}

function canFlip(dir: 1 | -1): boolean {
  if (!pages.length) return false;
  if (single) {
    const n = singleIdx + dir;
    return n >= 0 && n < pages.length;
  }
  if (dir > 0) return spread + 2 < pages.length;
  return spread - 2 >= 0;
}

function updateChrome(): void {
  const tab = currentTab();
  root!.querySelectorAll<HTMLElement>("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab ? "true" : "false"));
  root!.querySelectorAll<HTMLButtonElement>("[data-prev]").forEach((b) => (b.disabled = !canFlip(-1)));
  root!.querySelectorAll<HTMLButtonElement>("[data-next]").forEach((b) => (b.disabled = !canFlip(1)));
  const status = el("[data-status]");
  const total = pages.filter((p) => !p.blank).length;
  if (single) status.textContent = "Page " + (pageNumber(singleIdx) || "·") + " · " + total + " pages";
  else {
    const a = pageNumber(spread);
    const b = pageNumber(spread + 1);
    status.textContent = (a && b ? "Pages " + a + "–" + b : "Page " + (a || b || "·")) + " · " + total + " pages";
  }
  renderSub(tab);
}

function renderSub(tab: Tab): void {
  const sub = el("[data-sub]");
  if (!data || tab === "cover") {
    sub.hidden = true;
    sub.innerHTML = "";
    return;
  }
  const searchValue = sub.querySelector<HTMLInputElement>("[data-search]")?.value ?? "";
  const hadFocus = document.activeElement instanceof HTMLInputElement && document.activeElement.matches("[data-search]");
  sub.hidden = false;
  const ids = single ? [singleIdx] : [spread, spread + 1];
  if (tab === "archives") {
    let activeSec = "";
    for (const sec of data.archives.sections) {
      const idx = pages.findIndex((p) => p.anchors.includes("sec:" + sec.id));
      if (idx >= 0 && idx <= Math.max(...ids)) activeSec = sec.id;
    }
    sub.innerHTML =
      '<span style="font-family:\'Barlow Condensed\',Teko,sans-serif;letter-spacing:.14em;text-transform:uppercase;font-size:15px;opacity:.8">Jump to</span>' +
      data.archives.sections
        .map((s) => '<button type="button" class="cb-pill' + (s.id === activeSec ? " is-on" : "") + '" data-sec="' + s.id + '">' + esc(s.title) + "</button>")
        .join("");
    return;
  }
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const have = new Set(data.schools.map((s) => s.letter));
  let activeLetter = "";
  for (let i = Math.max(...ids); i >= 0 && !activeLetter; i--) {
    const lt = pages[i]?.letters;
    if (pages[i]?.tab === "schools" && lt) activeLetter = lt.split("–")[0];
  }
  sub.innerHTML =
    '<div class="cb-letters">' +
    letters
      .map(
        (Lt) =>
          '<button type="button" class="cb-letter' + (activeLetter === Lt ? " is-on" : "") + '" data-letter="' + Lt + '"' + (have.has(Lt) ? "" : " disabled") +
          ' aria-label="Jump to schools starting with ' + Lt + '">' + Lt + "</button>",
      )
      .join("") +
    "</div>" +
    '<div class="cb-search"><input type="search" data-search placeholder="Find a school or goalkeeper…" aria-label="Find a school or goalkeeper" autocomplete="off" value="' + esc(searchValue) +
    '"><div class="cb-results" data-results hidden></div></div>';
  if (hadFocus) {
    const input = sub.querySelector<HTMLInputElement>("[data-search]");
    input?.focus();
    if (input && searchValue) showResults(searchValue);
  }
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

function hideResults(): void {
  const box = root?.querySelector<HTMLElement>("[data-results]");
  if (box) box.hidden = true;
}

function showResults(q: string): void {
  const box = root!.querySelector<HTMLElement>("[data-results]");
  if (!box || !data) return;
  const f = fold(q.trim());
  if (!f) {
    box.hidden = true;
    return;
  }
  const hits: { school: string; label: string; note: string; score: number }[] = [];
  for (const s of data.schools) {
    const fs = fold(s.name);
    if (fs.includes(f)) hits.push({ school: s.name, label: s.name, note: s.keepers.length + (s.keepers.length === 1 ? " keeper" : " keepers"), score: fs.startsWith(f) ? 0 : 1 });
  }
  for (const s of data.schools) {
    for (const k of s.keepers) {
      if (fold(k.name).includes(f)) hits.push({ school: s.name, label: k.name, note: s.name + (k.years ? " · " + k.years : ""), score: 2 });
    }
  }
  hits.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
  box.hidden = false;
  box.innerHTML = hits.length
    ? hits
        .slice(0, 40)
        .map((h) => '<button type="button" data-school="' + esc(h.school) + '">' + esc(h.label) + "<small>" + esc(h.note) + "</small></button>")
        .join("")
    : '<div class="cb-none">No school or goalkeeper matches.</div>';
}

/* ------------------------------------------------------------------ */
/* Navigation + flip                                                   */
/* ------------------------------------------------------------------ */

function anchorPage(anchor: string): number {
  if (anchor === "cover") return 0;
  return pages.findIndex((p) => p.anchors.includes(anchor));
}

function goToAnchor(anchor: string, animate: boolean): void {
  const i = anchorPage(anchor);
  if (i >= 0) goToPage(i, animate);
}

function goToSchool(name: string): void {
  const i = anchorPage("school:" + name);
  if (i < 0) return;
  pendingFlash = name;
  goToPage(i, true);
}

function goToTab(tab: Tab): void {
  if (!data) return;
  if (tab === "cover") return goToPage(0, true);
  if (tab === "archives") return goToAnchor("sec:" + data.archives.sections[0].id, true);
  return goToAnchor("schools:start", true);
}

function goToPage(i: number, animate: boolean): void {
  if (!pages.length || flipping) return;
  i = Math.max(0, Math.min(pages.length - 1, i));
  if (single) {
    if (i === singleIdx) return renderSpread();
    const dir: 1 | -1 = i > singleIdx ? 1 : -1;
    singleIdx = i;
    if (animate) void animateSingle(dir);
    else renderSpread();
    return;
  }
  const target = i - (i % 2);
  if (target === spread) return renderSpread();
  const from = spread;
  spread = target;
  if (animate && Math.abs(target - from) === 2) void animateFlip(target > from ? 1 : -1, from);
  else renderSpread();
}

async function flip(dir: 1 | -1): Promise<void> {
  if (flipping || !pages.length || !canFlip(dir)) return;
  if (single) {
    singleIdx += dir;
    await animateSingle(dir);
    return;
  }
  const from = spread;
  spread += dir * 2;
  await animateFlip(dir, from);
}

function animateSingle(dir: 1 | -1): Promise<void> {
  renderSpread();
  const pg = el("[data-spread]").firstElementChild as HTMLElement | null;
  if (!pg || REDUCED()) return Promise.resolve();
  flipping = true;
  const anim = pg.animate(
    [
      { transform: "perspective(1800px) rotateY(" + (dir > 0 ? -55 : 55) + "deg)", opacity: 0.25 },
      { transform: "perspective(1800px) rotateY(0deg)", opacity: 1 },
    ],
    { duration: FLIP_MS * 0.65, easing: "cubic-bezier(.2,.7,.2,1)" },
  );
  return anim.finished
    .catch(() => undefined)
    .then(() => {
      flipping = false;
    });
}

/** 3D page turn. `from` is the spread shown before the turn; `spread` already holds the destination. */
function animateFlip(dir: 1 | -1, from: number): Promise<void> {
  const host = el("[data-spread]");
  if (REDUCED()) {
    renderSpread();
    return Promise.resolve();
  }
  flipping = true;
  const to = spread;
  // Under the turning leaf: the page that stays, plus the destination page on the other side.
  if (dir > 0) host.innerHTML = renderPage(from, "l") + renderPage(to + 1, "r");
  else host.innerHTML = renderPage(to, "l") + renderPage(from + 1, "r");

  const leaf = document.createElement("div");
  leaf.className = "cb-flip";
  leaf.style.width = pageW + "px";
  leaf.style.height = pageH + "px";
  const frontIdx = dir > 0 ? from + 1 : from;
  const backIdx = dir > 0 ? to : to + 1;
  leaf.style.left = (dir > 0 ? pageW : 0) + "px";
  leaf.style.transformOrigin = dir > 0 ? "left center" : "right center";
  leaf.innerHTML =
    '<div class="cb-face cb-front">' + renderPage(frontIdx, dir > 0 ? "r" : "l") + '<div class="cb-shade"></div></div>' +
    '<div class="cb-face cb-back">' + renderPage(backIdx, dir > 0 ? "l" : "r") + '<div class="cb-shade"></div></div>';
  el("[data-book]").append(leaf);
  const shades = leaf.querySelectorAll<HTMLElement>(".cb-shade");
  shades[0].style.background = dir > 0 ? "linear-gradient(90deg,rgba(40,25,10,.35),rgba(40,25,10,0) 60%)" : "linear-gradient(270deg,rgba(40,25,10,.35),rgba(40,25,10,0) 60%)";
  shades[1].style.background = dir > 0 ? "linear-gradient(270deg,rgba(40,25,10,.30),rgba(40,25,10,0) 60%)" : "linear-gradient(90deg,rgba(40,25,10,.30),rgba(40,25,10,0) 60%)";

  const end = dir > 0 ? -180 : 180;
  const anim = leaf.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(" + end / 2 + "deg)" }, { transform: "rotateY(" + end + "deg)" }], {
    duration: FLIP_MS,
    easing: "cubic-bezier(.45,.05,.35,1)",
  });
  shades.forEach((s) => s.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: FLIP_MS }));
  updateChrome();
  return anim.finished
    .catch(() => undefined)
    .then(() => {
      leaf.remove();
      flipping = false;
      renderSpread();
    });
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

function relayout(keepPosition: boolean): void {
  if (!data) return;
  const anchorIdx = visibleIdx();
  const anchorIds = pages[anchorIdx]?.anchors ?? [];
  const anchorTab = pages[anchorIdx]?.tab ?? pages[anchorIdx + 1]?.tab;
  computeSize();
  const key = pageW + "x" + pageH + (single ? "s" : "d");
  if (key !== builtFor || !pages.length) buildPages();
  let idx = keepPosition ? anchorIdx : 0;
  if (keepPosition && anchorIds.length) {
    const found = anchorPage(anchorIds[0]);
    if (found >= 0) idx = found;
  } else if (keepPosition && anchorTab && anchorTab !== "cover") {
    const found = pages.findIndex((p) => p.tab === anchorTab);
    if (found >= 0) idx = found;
  }
  idx = Math.max(0, Math.min(pages.length - 1, idx));
  singleIdx = idx;
  spread = idx - (idx % 2);
  renderSpread();
}

function showMessage(html: string): void {
  const book = el("[data-book]");
  if (!book.style.width) {
    book.style.width = "600px";
    book.style.height = "300px";
  }
  el("[data-spread]").innerHTML = '<div class="cb-msg" style="margin:auto">' + html + "</div>";
}

export function isCollegeBookOpen(): boolean {
  return open;
}

export function openCollegeBook(): void {
  ensureRoot();
  if (open) return;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  remount();
  root!.hidden = false;
  document.body.classList.add("overlay-open");
  requestAnimationFrame(() => root!.classList.add("is-in"));
  el<HTMLButtonElement>("[data-close]").focus();
  if (data) {
    relayout(false);
    return;
  }
  computeSize();
  showMessage("Opening the book…");
  loadData()
    .then((d) => {
      data = d;
      if (!open) return;
      relayout(false);
      document.fonts?.ready.then(() => {
        if (open && data) relayout(true);
      });
    })
    .catch(() => {
      if (open) showMessage('The book could not be loaded right now.<br><button type="button" class="cb-close" data-close>Back to Hall</button>');
    });
}

export function closeCollegeBook(): void {
  if (!root || !open) return;
  open = false;
  root.classList.remove("is-in");
  root.hidden = true;
  document.body.classList.remove("overlay-open");
  hideResults();
  lastFocus?.focus();
}
