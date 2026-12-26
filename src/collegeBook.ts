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
/**
 * Years shown for a keeper. Current players whose range ends in 2026 become "YYYY–present" when
 * they still have NCAA eligibility left (5 seasons total, counted across this school and any
 * prior schools in "Also at") and have not turned pro; otherwise the range stays "–2026".
 */
function seasonSet(years: string | undefined): Set<number> {
  const out = new Set<number>();
  if (!years) return out;
  const nums = (years.match(/\d{4}/g) ?? []).map(Number);
  if (!nums.length) return out;
  const a = Math.min(...nums);
  const b = /present/i.test(years) ? 2026 : Math.max(...nums);
  for (let y = a; y <= b && y - a < 12; y++) out.add(y);
  return out;
}

function displayYears(k: Keeper): string {
  const y = k.years ?? "";
  if (!/2026\s*$/.test(y) || k.proCareer) return y;
  const seasons = seasonSet(y);
  for (const a of k.alsoAt ?? []) for (const yr of seasonSet(a.years)) seasons.add(yr);
  if (seasons.size >= 5) return y;
  const start = y.match(/\d{4}/)?.[0] ?? "2026";
  return start + "–present";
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

const CSS: string = "\n.cb-overlay{position:fixed;inset:0;z-index:120;background:radial-gradient(ellipse at 50% 40%,#3a2a20 0%,#241a14 55%,#140e0a 100%);color:#1E1915;font-family:Montserrat,system-ui,sans-serif;display:flex;flex-direction:column;opacity:0;transition:opacity .25s ease}\n.cb-overlay[hidden]{display:none}\n.cb-overlay.is-in{opacity:1}\n.cb-top{flex:0 0 auto;display:flex;align-items:center;gap:14px;padding:10px 18px 6px;color:#F6EFE2}\n.cb-brand{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:26px;line-height:1;white-space:nowrap}\n.cb-brand small{display:block;font-family:Montserrat,sans-serif;font-size:10px;letter-spacing:.22em;color:#d8c7ad;margin-top:3px}\n.cb-tabs{display:flex;gap:6px;margin-left:auto;align-items:flex-end}\n.cb-tab{appearance:none;border:1px solid rgba(246,239,226,.35);border-bottom:none;background:#5a2a22;color:#f3e6d2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:20px;letter-spacing:.08em;text-transform:uppercase;padding:7px 18px 5px;border-radius:7px 7px 0 0;cursor:pointer;transition:transform .15s,background .15s}\n.cb-tab:hover{transform:translateY(-2px)}\n.cb-tab[aria-selected=\"true\"]{background:#D15B27;color:#fff;border-color:#D15B27}\n.cb-tab.cb-tab-arch[aria-selected=\"true\"]{background:#6E8575;border-color:#6E8575}\n.cb-close{appearance:none;border:1px solid rgba(246,239,226,.5);background:transparent;color:#F6EFE2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:19px;letter-spacing:.08em;text-transform:uppercase;padding:6px 14px;border-radius:4px;cursor:pointer;white-space:nowrap}\n.cb-close:hover{background:rgba(246,239,226,.12)}\n.cb-sub{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:4px 18px 6px;min-height:40px;position:relative;z-index:8;flex-wrap:wrap;color:#F6EFE2}\n.cb-sub[hidden]{display:none}\n.cb-pill{appearance:none;border:1px solid rgba(246,239,226,.35);background:rgba(246,239,226,.06);color:#f3e6d2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:17px;letter-spacing:.05em;text-transform:uppercase;padding:3px 11px;border-radius:20px;cursor:pointer}\n.cb-pill:hover{background:rgba(209,91,39,.55)}\n.cb-pill.is-on{background:#6E8575;border-color:#6E8575;color:#fff}\n.cb-letters{display:flex;gap:3px;flex-wrap:wrap}\n.cb-letter{appearance:none;min-width:27px;height:27px;border:1px solid rgba(246,239,226,.3);background:rgba(246,239,226,.06);color:#f3e6d2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:17px;border-radius:3px;cursor:pointer;padding:0 4px}\n.cb-letter:hover{background:rgba(209,91,39,.55)}\n.cb-letter.is-on{background:#D15B27;border-color:#D15B27;color:#fff}\n.cb-letter[disabled]{opacity:.28;cursor:default}\n.cb-sort[hidden]{display:none}.cb-sort{flex:0 0 auto;display:flex;align-items:center;gap:0;margin-left:auto;align-self:center;border:1px solid rgba(246,239,226,.32);border-radius:20px;overflow:hidden;background:rgba(246,239,226,.05)}.cb-sort-label{font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:14px;letter-spacing:.16em;text-transform:uppercase;color:#d8c7ad;padding:0 8px 0 11px}.cb-sort-btn{appearance:none;border:0;border-left:1px solid rgba(246,239,226,.22);background:transparent;color:#f3e6d2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:16px;letter-spacing:.06em;text-transform:uppercase;padding:3px 11px;cursor:pointer;white-space:nowrap}.cb-sort-btn:hover{background:rgba(209,91,39,.45)}.cb-sort-btn.is-on{background:#D15B27;color:#fff}.cb-sort{margin-left:12px}.cb-sort .cb-sort-btn:first-child{border-left:0}.cb-sort + .cb-search{margin-left:auto}.cb-search{position:relative;margin-left:auto;display:flex;align-items:center}\n.cb-search input{width:215px;max-width:44vw;background:#F6EFE2;border:1px solid #b89f7c;border-radius:4px;padding:5px 10px;font-size:13px;color:#1E1915}\n.cb-results{position:absolute;right:0;top:calc(100% + 4px);width:340px;max-width:80vw;max-height:50vh;overflow:auto;background:#F6EFE2;border:1px solid #b89f7c;border-radius:4px;box-shadow:0 10px 30px rgba(0,0,0,.45);z-index:5;padding:4px}\n.cb-results[hidden]{display:none}\n.cb-results button{display:block;width:100%;text-align:left;appearance:none;border:0;background:transparent;padding:6px 8px;cursor:pointer;font-size:13px;border-radius:3px;color:#1E1915}\n.cb-results button:hover,.cb-results button.is-active{background:#EFE4CE}\n.cb-results button small{color:#6b5947;margin-left:6px}\n.cb-results .cb-none{padding:8px;color:#6b5947;font-size:13px}\n.cb-stage{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:26px 64px 30px;position:relative;perspective:5200px}\n.cb-book{position:relative;transform-style:preserve-3d}\n.cb-cover{position:absolute;inset:-16px -22px -20px -22px;border-radius:6px 10px 10px 6px;background:linear-gradient(135deg,#4a2a20 0%,#3a1f1a 40%,#2c1714 100%);box-shadow:0 30px 60px rgba(0,0,0,.6),inset 0 0 0 2px rgba(200,160,90,.35),inset 0 0 0 7px rgba(0,0,0,.18)}\n.cb-cover::after{content:\"\";position:absolute;left:50%;top:-16px;bottom:-20px;width:34px;margin-left:-17px;background:linear-gradient(90deg,rgba(0,0,0,.0),rgba(0,0,0,.35),rgba(0,0,0,0))}\n.cb-edges{position:absolute;top:4px;bottom:-10px;width:14px;background:repeating-linear-gradient(90deg,#efe4cf 0 1px,#d9c8a8 1px 2px);box-shadow:0 2px 4px rgba(0,0,0,.3)}\n.cb-edges.l{left:-14px;border-radius:3px 0 0 3px}\n.cb-edges.r{right:-14px;border-radius:0 3px 3px 0}\n.cb-spread{position:absolute;inset:0;display:flex;transform-style:preserve-3d}\n.cb-page{position:relative;height:100%;overflow:hidden;background-color:#F6EFE2;color:#1E1915}\n.cb-page::before{content:\"\";position:absolute;inset:0;pointer-events:none;opacity:.5;background-image:radial-gradient(rgba(120,90,50,.07) 1px,transparent 1.2px),radial-gradient(rgba(90,60,30,.05) 1px,transparent 1.3px);background-size:7px 7px,11px 13px;background-position:0 0,3px 5px}\n.cb-page.l{border-radius:3px 0 0 3px;background-image:linear-gradient(90deg,rgba(0,0,0,.05),rgba(255,255,255,.25) 6%,rgba(255,255,255,0) 14%,rgba(120,90,50,.05) 80%,rgba(70,45,20,.20) 100%)}\n.cb-page.r{border-radius:0 3px 3px 0;background-image:linear-gradient(270deg,rgba(0,0,0,.05),rgba(255,255,255,.25) 6%,rgba(255,255,255,0) 14%,rgba(120,90,50,.05) 80%,rgba(70,45,20,.20) 100%)}\n.cb-page-in{position:absolute;inset:0;display:flex;flex-direction:column}\n.cb-run{flex:0 0 auto;display:flex;justify-content:space-between;align-items:flex-end;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:15px;letter-spacing:.18em;text-transform:uppercase;color:#6E8575;border-bottom:1px solid rgba(110,133,117,.45);padding-bottom:4px}\n.cb-body{position:relative;flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden}\n.cb-foot{flex:0 0 auto;text-align:center;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:15px;letter-spacing:.14em;color:#7a6650;padding-top:4px}\n.cb-blank{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:.18}\n.cb-corner{position:absolute;bottom:0;width:64px;height:64px;cursor:pointer;z-index:3;border:0;background:transparent;padding:0}\n.cb-corner.r{right:0}\n.cb-corner.l{left:0}\n.cb-corner span{position:absolute;bottom:0;width:0;height:0;transition:all .2s}\n.cb-corner.r span{right:0;border-bottom:0 solid transparent;border-left:0 solid transparent;border-right:22px solid #e3d3b4;border-top:22px solid transparent;filter:drop-shadow(-2px -2px 2px rgba(0,0,0,.18))}\n.cb-corner.r:hover span{border-right-width:40px;border-top-width:40px}\n.cb-corner.l span{left:0;border-bottom:0 solid transparent;border-right:0 solid transparent;border-left:22px solid #e3d3b4;border-top:22px solid transparent;filter:drop-shadow(2px -2px 2px rgba(0,0,0,.18))}\n.cb-corner.l:hover span{border-left-width:40px;border-top-width:40px}\n.cb-corner[disabled]{display:none}\n.cb-flip{position:absolute;top:0;transform-style:preserve-3d;z-index:6;pointer-events:none}\n.cb-flip .cb-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}\n.cb-flip .cb-back{transform:rotateY(180deg)}\n.cb-flip .cb-shade{position:absolute;inset:0;pointer-events:none;opacity:0}\n.cb-nav{position:absolute;top:50%;transform:translateY(-50%);width:46px;height:74px;border-radius:6px;border:1px solid rgba(246,239,226,.35);background:rgba(246,239,226,.08);color:#F6EFE2;font-size:34px;line-height:1;cursor:pointer;font-family:\"Barlow Condensed\",Teko,sans-serif}\n.cb-nav:hover{background:rgba(209,91,39,.6)}\n.cb-nav[disabled]{opacity:.25;cursor:default}\n.cb-nav.prev{left:10px}.cb-nav.next{right:10px}\n.cb-bottom{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:16px;padding:6px 18px 12px;color:#e8d9c2;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:18px;letter-spacing:.08em}\n.cb-bottom button{appearance:none;border:1px solid rgba(246,239,226,.35);background:rgba(246,239,226,.06);color:#F6EFE2;font:inherit;text-transform:uppercase;padding:3px 14px;border-radius:4px;cursor:pointer}\n.cb-bottom button:hover{background:rgba(209,91,39,.55)}\n.cb-bottom button[disabled]{opacity:.3;cursor:default}\n.cb-status{min-width:220px;text-align:center}\n.cb-msg{color:#F6EFE2;font-size:18px;text-align:center;padding:40px}\n.cb-msg button{margin-top:12px}\n/* typography inside pages */\n.cbp{font-family:\"Libre Baskerville\",Georgia,\"Times New Roman\",serif;color:#1E1915}\n.cb-h1{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.06em;line-height:.95;margin:0}\n.cb-rule{height:3px;background:#D15B27;width:64px;margin:8px 0}\n.cb-title-page{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}\n.cb-crest{width:92px;height:92px;border-radius:50%;border:3px double #D15B27;display:flex;align-items:center;justify-content:center;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:34px;color:#D15B27;letter-spacing:.04em;margin-bottom:14px;background:radial-gradient(circle,#fff8ea,#EFE4CE)}\n.cb-kicker{font-family:\"Barlow Condensed\",Teko,sans-serif;letter-spacing:.3em;text-transform:uppercase;color:#6E8575;font-size:17px}\n.cb-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 14px;margin-top:18px;width:100%}\n.cb-stat{border-top:1px solid rgba(30,25,21,.25);padding-top:5px}\n.cb-stat b{display:block;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:34px;line-height:1;color:#D15B27;font-weight:600}\n.cb-stat span{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#5d4c3d}\n.cb-fine{font-size:11px;color:#6b5947;margin-top:14px;line-height:1.45}\n.cb-toc h3{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.1em;font-size:24px;margin:10px 0 4px;color:#1E1915}\n.cb-toc-row{display:flex;align-items:baseline;gap:6px;width:100%;appearance:none;border:0;background:transparent;cursor:pointer;text-align:left;padding:3px 0;font:inherit;color:inherit}\n.cb-toc-row:hover .cb-toc-name{color:#D15B27}\n.cb-toc-name{font-size:14px}\n.cb-toc-dots{flex:1;border-bottom:1px dotted rgba(30,25,21,.45);transform:translateY(-3px)}\n.cb-toc-pg{font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:17px;color:#6E8575}\n.cb-toc-letters{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}\n.cb-toc-letters button{appearance:none;min-width:38px;height:44px;line-height:1.05;border:1px solid rgba(30,25,21,.3);background:#EFE4CE;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:19px;cursor:pointer;border-radius:3px;color:#1E1915}\n.cb-toc-letters button:hover{background:#D15B27;color:#fff}\n.cb-toc-letters button small{display:block;font-family:Montserrat,sans-serif;font-size:9px;opacity:.7;line-height:1.2;margin-top:2px;white-space:nowrap}\n.cb-sec-title{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.06em;margin:0 0 2px;line-height:1;color:#1E1915}\n.cb-sec-sub{font-size:11px;color:#6b5947;font-style:italic;margin:0 0 6px}\n.cb-table{width:100%;border-collapse:collapse;table-layout:fixed}\n.cb-table th{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.06em;text-align:center;color:#6E8575;border-bottom:2px solid #6E8575;padding:2px 5px;vertical-align:bottom}\n.cb-table td{text-align:center;vertical-align:top;padding:4px 5px;border-bottom:1px solid rgba(30,25,21,.14);line-height:1.3}\n.cb-table tr:nth-child(even) td{background:rgba(239,228,206,.55)}\n.cb-table td.yr{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;color:#D15B27}\n.cb-table .nm{display:block}\n.cb-table .sc{color:#6b5947}\n.cb-table .dash{color:#a89880}\n.cb-school{break-inside:avoid}\n.cb-school-head{display:flex;align-items:baseline;gap:8px;border-bottom:2px solid #D15B27;padding-bottom:2px;margin-bottom:5px}\n.cb-school-head h3{margin:0;font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.05em;line-height:1}\n.cb-school-head .cont{font-style:italic;color:#6b5947;font-size:.7em;text-transform:none;letter-spacing:0}\n.cb-school-head .meta{margin-left:auto;font-family:\"Barlow Condensed\",Teko,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#6E8575;white-space:nowrap}\n.cb-k{display:grid;grid-template-columns:auto 1fr;column-gap:7px;padding:3px 0;border-bottom:1px dotted rgba(30,25,21,.22)}\n.cb-k .rk{font-family:\"Barlow Condensed\",Teko,sans-serif;color:#6E8575;text-align:right;min-width:1.4em}\n.cb-k .kn{font-weight:600}\n.cb-k .ky{font-family:\"Barlow Condensed\",Teko,sans-serif;color:#D15B27;margin-left:6px;letter-spacing:.03em}\n\n.cb-k .hl{color:#3d3128}\n.cb-k .hl b{font-weight:600;color:#1E1915}\n.cb-k .hl .nt{color:#6E8575;font-weight:600}\n.cb-letter-head{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;color:#D15B27;line-height:.9;border-bottom:1px solid rgba(209,91,39,.4);margin-bottom:6px}\n.cb-school.is-flash{animation:cbflash 1.6s ease}\n@keyframes cbflash{0%,60%{background:rgba(209,91,39,.22)}100%{background:transparent}}\n.cb-index-cols{column-gap:18px}\n.cb-ix{display:flex;align-items:baseline;gap:5px;width:100%;appearance:none;border:0;background:transparent;padding:1px 0;cursor:pointer;text-align:left;font:inherit;color:inherit;break-inside:avoid}\n.cb-ix:hover .n{color:#D15B27}\n.cb-ix .d{flex:1;border-bottom:1px dotted rgba(30,25,21,.35)}\n.cb-ix .p{font-family:\"Barlow Condensed\",Teko,sans-serif;color:#6E8575}\n@media (max-width:760px){.cb-stage{padding:4px 8px}.cb-nav{display:none}.cb-brand small{display:none}.cb-brand{font-size:20px}.cb-tab{font-size:17px;padding:6px 10px 4px}}\n\n@media (max-width:760px){.cb-top{flex-wrap:wrap;gap:6px 8px;padding:8px 10px 4px}.cb-tabs{margin-left:0;order:3;width:100%}.cb-tab{flex:1;padding:6px 4px 4px;font-size:16px}.cb-close{margin-left:auto}.cb-sub{padding:2px 10px 4px}.cb-stage{padding:18px 8px 22px}.cb-search{margin-left:0;width:100%}.cb-search input{width:100%;max-width:none}.cb-bottom{padding:4px 10px 8px}}\n\n.cb-stage{overflow:visible}\n@media (max-width:1100px){.cb-pill{font-size:15px;padding:2px 9px}.cb-letter{min-width:24px;height:24px;font-size:15px}}\n.cb-school-link{display:inline;appearance:none;-webkit-appearance:none;border:0;background:none;padding:0;margin:0;font:inherit;color:inherit;cursor:pointer;text-decoration:none!important;border-radius:2px;transition:color .12s}.cb-school-link:hover,.cb-school-link:focus-visible{color:#D15B27;text-decoration:none!important}.cb-school-link:focus-visible{outline:2px solid rgba(209,91,39,.55);outline-offset:1px}.cb-k-info{list-style:none;margin:2px 0 1px;padding:0;font-size:.88em;line-height:1.35}.cb-k-info li{position:relative;padding-left:1em;margin:0}.cb-k-info li::before{content:\"\";position:absolute;left:.15em;top:.5em;width:.36em;height:.36em;border-radius:50%;background:#B08D57}.cb-workspace{flex:1 1 auto;min-height:0;display:flex;align-items:stretch;position:relative}.cb-workspace .cb-stage{min-width:0;padding:18px 54px 22px}.cb-toc-rail{flex:0 0 218px;width:218px;margin:14px 0 18px 16px;display:flex;flex-direction:column;min-height:0;background:rgba(28,20,15,.82);border:1px solid rgba(246,239,226,.22);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.38);backdrop-filter:blur(8px);color:#F6EFE2;overflow:hidden;z-index:4}.cb-toc-rail-head{flex:0 0 auto;padding:9px 12px 7px;border-bottom:1px solid rgba(246,239,226,.16);display:flex;align-items:baseline;justify-content:space-between;gap:6px;background:rgba(246,239,226,.04)}.cb-toc-rail-title{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;font-size:18px;letter-spacing:.12em;text-transform:uppercase;color:#F6EFE2}.cb-toc-rail-loc{font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:13px;letter-spacing:.06em;color:#d8c7ad;white-space:nowrap}.cb-toc-rail-list{flex:1 1 auto;min-height:0;overflow-y:auto;padding:6px 6px 12px;scrollbar-width:thin;scrollbar-color:rgba(246,239,226,.28) transparent}.cb-toc-rail-list::-webkit-scrollbar{width:6px}.cb-toc-rail-list::-webkit-scrollbar-thumb{background:rgba(246,239,226,.24);border-radius:3px}.cb-rail-sec{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#B08D57;padding:8px 8px 3px;margin-top:2px}.cb-rail-sec:first-child{padding-top:2px;margin-top:0}.cb-rail-letter{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;font-size:13px;letter-spacing:.12em;color:#D15B27;padding:5px 8px 1px;border-top:1px solid rgba(246,239,226,.09);margin-top:3px}.cb-rail-item{display:flex;align-items:baseline;justify-content:space-between;gap:6px;width:100%;appearance:none;border:0;border-left:2px solid transparent;background:transparent;color:#e8d9c2;text-align:left;padding:4px 8px 4px 7px;border-radius:0 4px 4px 0;cursor:pointer;font-family:Montserrat,system-ui,sans-serif;font-size:11.5px;line-height:1.28;transition:background .12s,color .12s,border-color .12s}.cb-rail-item:hover{background:rgba(246,239,226,.1);color:#fff}.cb-rail-item.is-active{background:rgba(209,91,39,.26);border-left-color:#D15B27;color:#fff;font-weight:600}.cb-rail-item .rn{min-width:0;overflow-wrap:anywhere;white-space:normal}.cb-rail-item .rp{flex:0 0 auto;font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:13px;color:#b8a58c}.cb-rail-item.is-active .rp{color:#f5c29b}@media (max-width:960px){.cb-toc-rail{display:none}.cb-workspace .cb-stage{padding:14px 44px 18px}}.cb-school-body.has-gallery{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);column-gap:11px;align-items:stretch}.cb-school-list{min-width:0}.cb-school-gallery{min-width:0;display:flex;flex-direction:column;gap:6px;padding:2px 0 3px}.cb-school-gallery.is-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;align-content:start}.cb-school-gallery.is-trio-grid .cb-photo-card:first-child{grid-column:1 / -1}.cb-photo-card{position:relative;appearance:none;border:1px solid #b89f7c;background:#EFE4CE;border-radius:3px;padding:3px 3px 4px;margin:0;cursor:pointer;display:flex;flex-direction:column;text-align:left;color:#1E1915;box-shadow:0 1px 4px rgba(30,25,21,.16);transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease;overflow:hidden;width:100%}.cb-school-gallery.is-stack .cb-photo-card{flex:1 1 auto}.cb-school-gallery.is-stack-1 .cb-photo-card{max-height:17.5em}.cb-school-gallery.is-stack-2 .cb-photo-card{max-height:13.2em}.cb-school-gallery.is-stack-3 .cb-photo-card{max-height:10.2em}.cb-photo-card:hover,.cb-photo-card:focus-visible{transform:translateY(-2px);border-color:#D15B27;box-shadow:0 5px 14px rgba(30,25,21,.28);outline:none}.cb-photo-frame{container-type:inline-size;position:relative;width:100%;overflow:hidden;border-radius:2px;background:#e2d4b8}.cb-school-gallery.is-stack .cb-photo-frame{flex:1 1 auto;min-height:7.6em}.cb-school-gallery.is-stack-1 .cb-photo-frame{min-height:9.2em}.cb-school-gallery.is-stack-3 .cb-photo-frame{min-height:6.2em}.cb-school-gallery.is-grid .cb-photo-frame{aspect-ratio:4 / 3}.cb-school-gallery.is-trio-grid .cb-photo-card:first-child .cb-photo-frame{aspect-ratio:16 / 10}.cb-photo-frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;transition:transform .24s ease}.cb-photo-card:hover .cb-photo-frame img{transform:scale(1.04)}.cb-photo-zoom{position:absolute;right:4px;bottom:4px;width:20px;height:20px;border-radius:50%;background:rgba(24,17,12,.72);color:#F6EFE2;display:flex;align-items:center;justify-content:center;font-size:11px;line-height:1;opacity:0;transition:opacity .16s ease;pointer-events:none}.cb-photo-card:hover .cb-photo-zoom,.cb-photo-card:focus-visible .cb-photo-zoom{opacity:1}.cb-photo-cap{display:flex;align-items:baseline;justify-content:space-between;gap:4px;padding:3px 2px 0;font-family:\"Barlow Condensed\",Teko,sans-serif;line-height:1.1;min-width:0}.cb-photo-cap{flex-direction:column;align-items:flex-start;gap:1px;padding:4px 3px 0}.cb-photo-cap strong{display:block;max-width:100%;font-size:.98em;font-weight:600;letter-spacing:.02em;color:#1E1915;white-space:normal;overflow:visible;overflow-wrap:break-word}.cb-photo-cap span{line-height:1}.cb-photo-cap span{font-size:.82em;color:#D15B27;white-space:nowrap;flex:0 0 auto}.cb-lightbox-back{position:absolute;inset:0;z-index:60;background:rgba(16,11,8,.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:24px}.cb-lightbox-back[hidden]{display:none}.cb-lightbox{position:relative;display:flex;align-items:center;gap:14px;max-width:min(92vw,760px);max-height:90vh}.cb-lb-card{position:relative;background:#F6EFE2;color:#1E1915;border:1px solid #b89f7c;border-top:4px solid #D15B27;border-radius:6px;box-shadow:0 24px 64px rgba(0,0,0,.65);padding:16px 16px 14px;display:flex;flex-direction:column;align-items:center;max-width:min(82vw,620px);max-height:86vh}.cb-lb-x{position:absolute;top:8px;right:10px;appearance:none;border:0;background:rgba(246,239,226,.9);border-radius:50%;width:32px;height:32px;font-size:19px;line-height:1;color:#5d4c3d;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2;transition:background .12s,color .12s}.cb-lb-x:hover{background:#D15B27;color:#fff}.cb-lb-img-wrap{background:#EFE4CE;border:1px solid #c5ae8b;border-radius:3px;padding:6px;display:flex;align-items:center;justify-content:center;max-width:100%;overflow:hidden}.cb-lb-img-wrap img{display:block;min-width:min(340px,68vw);max-width:min(74vw,560px);max-height:62vh;width:auto;height:auto;object-fit:contain;border-radius:2px}.cb-lb-cap{width:100%;margin-top:10px;display:flex;align-items:baseline;justify-content:space-between;gap:12px;border-top:1px solid rgba(30,25,21,.16);padding-top:8px}.cb-lb-name{font-family:\"Barlow Condensed\",Teko,sans-serif;font-weight:600;font-size:28px;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:#1E1915}.cb-lb-meta{font-family:Montserrat,system-ui,sans-serif;font-size:13px;color:#5d4c3d;margin-top:2px}.cb-lb-meta b{color:#D15B27;font-weight:600}.cb-lb-count{font-family:\"Barlow Condensed\",Teko,sans-serif;font-size:16px;letter-spacing:.08em;color:#6E8575;white-space:nowrap}.cb-lb-nav{appearance:none;width:44px;height:44px;flex:0 0 44px;border-radius:50%;border:1px solid rgba(246,239,226,.38);background:rgba(24,17,12,.72);color:#F6EFE2;font-size:28px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .15s,border-color .15s}.cb-lb-nav:hover{background:#D15B27;border-color:#D15B27}.cb-lb-nav[hidden]{display:none}" + ".cb-photo-ai{position:absolute;left:0;right:0;bottom:0;z-index:1;background:rgba(18,12,8,.62);color:#F6EFE2;font-family:Montserrat,system-ui,sans-serif;font-style:italic;font-weight:500;font-size:8.5px;line-height:1.2;letter-spacing:.01em;text-align:center;white-space:nowrap;padding:3px 4px;pointer-events:none;overflow:hidden;font-size:clamp(6px,6.4cqi,8.5px)}.cb-lb-photo{position:relative;display:inline-block;line-height:0;max-width:100%}.cb-lb-photo .cb-photo-ai{font-size:13px;padding:5px 8px;border-radius:0 0 2px 2px}.cb-lb-photo .cb-photo-ai[hidden]{display:none}.cb-photo-frame:has(.cb-photo-ai) .cb-photo-zoom{bottom:auto;top:4px}";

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
    '<div class="cb-workspace">' +
    '<aside class="cb-toc-rail" data-toc-rail aria-label="Yearbook table of contents">' +
    '<div class="cb-toc-rail-head"><span class="cb-toc-rail-title">Index</span><span class="cb-toc-rail-loc" data-toc-loc></span></div>' +
    '<div class="cb-toc-rail-list" data-toc-list></div>' +
    "</aside>" +
    '<div class="cb-stage" data-stage>' +
    '<button type="button" class="cb-nav prev" data-prev aria-label="Previous page">‹</button>' +
    '<div class="cb-book" data-book role="dialog" aria-modal="true" aria-label="Women\'s College Goalkeepers encyclopedia">' +
    '<div class="cb-cover"></div><div class="cb-edges l"></div><div class="cb-edges r"></div>' +
    '<div class="cb-spread" data-spread></div>' +
    "</div>" +
    '<button type="button" class="cb-nav next" data-next aria-label="Next page">›</button>' +
    "</div>" +
    "</div>" +
    '<div class="cb-lightbox-back" data-lightbox-back hidden>' +
    '<div class="cb-lightbox" role="dialog" aria-modal="true" aria-labelledby="cb-lb-title">' +
    '<button type="button" class="cb-lb-nav prev" data-lightbox-prev aria-label="Previous photo">‹</button>' +
    '<div class="cb-lb-card">' +
    '<button type="button" class="cb-lb-x" data-lightbox-close aria-label="Close enlarged photo">✕</button>' +
    '<div class="cb-lb-img-wrap"><span class="cb-lb-photo"><img data-lightbox-img src="" alt=""><span class="cb-photo-ai" data-lightbox-ai hidden></span></span></div>' +
    '<div class="cb-lb-cap"><div><div class="cb-lb-name" id="cb-lb-title" data-lightbox-name></div><div class="cb-lb-meta" data-lightbox-meta></div></div><div class="cb-lb-count" data-lightbox-count></div></div>' +
    "</div>" +
    '<button type="button" class="cb-lb-nav next" data-lightbox-next aria-label="Next photo">›</button>' +
    "</div>" +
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
    // Clicking the area around the book backs out (never touches full screen).
    if (open && (t === root || t.matches("[data-stage]"))) return closeCollegeBook();
    if (t.closest("[data-lightbox-close]") || t.matches("[data-lightbox-back]")) return closePhotoLightbox();
    if (t.closest("[data-lightbox-prev]")) return stepPhotoLightbox(-1);
    if (t.closest("[data-lightbox-next]")) return stepPhotoLightbox(1);
    const photoCard = t.closest<HTMLElement>("[data-photo-src]");
    if (photoCard) return openPhotoLightbox(photoCard);
    const goSchool = t.closest<HTMLElement>("[data-go-school]");
    if (goSchool) return goToSchool(goSchool.dataset.goSchool!);
    if (t.closest("[data-prev]")) return void flip(-1);
    if (t.closest("[data-next]")) return void flip(1);
    const tab = t.closest<HTMLElement>("[data-tab]");
    if (tab) return goToTab(tab.dataset.tab as Tab);
    const jump = t.closest<HTMLElement>("[data-jump]");
    if (jump) return goToAnchor(jump.dataset.jump!, true);
    const letter = t.closest<HTMLButtonElement>("[data-letter]");
    if (letter && !letter.disabled) return goToAnchor("letter:" + letter.dataset.letter, true);
    const sortBtn = t.closest<HTMLElement>("[data-sort]");
    if (sortBtn) return setSchoolSort(sortBtn.dataset.sort as SchoolSort);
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

  root.addEventListener("keydown", (event) => {
    const t = event.target as HTMLElement;
    if ((event.key === "Enter" || event.key === " ") && t.matches?.("span.cb-school-link")) {
      event.preventDefault();
      event.stopPropagation();
      goToSchool(t.dataset.goSchool!);
    }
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
        if (photoLightboxOpen()) return closePhotoLightbox();
        closeCollegeBook();
        return;
      }
      if (photoLightboxOpen()) {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          stepPhotoLightbox(1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          stepPhotoLightbox(-1);
        }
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
  const availW = stage.clientWidth - (single ? 8 : 108);
  const availH = stage.clientHeight - 28;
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

/** Every school name in the book jumps directly to that school's directory page (no underline). */
function schoolLink(name: string): string {
  return (
    // A <span> (not <button>, which Chrome lays out as inline-block) so the name flows inline with its parentheses.
    '<span role="button" tabindex="0" class="cb-school-link" data-go-school="' + esc(name) + '" title="Go to ' + esc(name) + ' page">' +
    esc(name) +
    "</span>"
  );
}

/*
 * Main portraits for college goalkeepers, from the Everybody Soccer "History of College
 * Goalkeepers" photo set (PLAYER_PHOTOS main image for each keeper), saved as small
 * WebP thumbnails in public/art/college-portraits/. Keys are folded keeper names.
 */
const PORTRAIT_DIR = (import.meta.env.BASE_URL || "./") + "art/college-portraits/";
/*
 * Full-size copies (long side up to 1200 px, never upscaled) of the portraits above, used only
 * by the enlarged photo view. The grid keeps the small 300 px thumbnails. Slugs missing here
 * (no larger original was found) simply keep showing their thumbnail, so nothing 404s.
 */
const PORTRAIT_FULL_DIR = (import.meta.env.BASE_URL || "./") + "art/college-portraits-full/";
const PORTRAIT_FULL: ReadonlySet<string> = new Set([
  "abby-smith", "adelaide-gay", "adrianna-franch", "aline-reis", "alison-jahansouz", "aly-winget",
  "alyssa-naeher", "amy-allman", "angelina-anderson", "anna-leat", "anna-picarelli", "anna-rodenbough",
  "arianna-criscione", "arielle-schechtman", "ashley-thompson", "ashlyn-harris", "aubrey-kingsbury", "beth-huber",
  "bianca-henninger", "briana-scurry", "bridgette-skiba", "britt-eckerstrom", "carla-desantis", "caroline-birkel",
  "casey-murphy", "cassie-miller", "catalina-perez", "chante-sandiford", "cheryl-loveless", "christiane-endler",
  "claudia-dickey", "courtney-brosnan", "cristina-roque", "crystal-gordon", "dayle-colpitts", "didi-haracic",
  "ej-proctor", "ella-dederick", "emily-alvarado", "emily-boyd", "emily-oleksiuk", "emily-oliver",
  "erika-bohn", "erin-fahey", "erin-mcleod", "erin-mcnulty", "gretchen-gegg", "heather-taggart",
  "hillary-beall", "hope-solo", "ingrid-sternhoff", "izzy-lee", "jaime-pagliarulo", "jane-campbell",
  "janine-szpara", "jen-mead", "jen-renola", "jenni-branam", "jillian-loyden", "jillian-mastroianni",
  "jo-fletcher", "joan-schockow", "jordan-nytes", "jordyn-bloomer", "kailen-sheridan", "karen-bardsley",
  "karen-romero", "karina-leblanc", "katelyn-rowland", "kati-jo-spisak", "katie-markesbery", "katie-meyer", "kelsey-davis",
  "kelsey-wys", "kim-maslin", "kim-wyant", "kira-maker", "kris-ziets", "kristin-luckenbill",
  "kristin-olsen", "lainey-burdett", "lakeysia-beene", "laurel-ivory", "lauren-brzykcy", "lauren-kozal",
  "leah-freeman", "lindsay-brecher", "lysianne-proulx", "macy-enneking", "mandy-mcglynn", "marianne-johnson",
  "mary-harvey", "meagan-mcclelland", "merridee-proost", "molly-vapensky", "morgan-stearns", "neeku-purcell",
  "nicole-barnhart", "nicole-mcclure", "pauline-nelles", "rachel-brown-finnis", "ruth-harker", "ruthie-jones",
  "ryann-torrero", "rylee-foster", "sabrina-dangelo", "samantha-leshnak", "sammy-jo-prudhomme", "sandy-maciver",
  "saskia-webber", "shelley-finger", "siri-mullinix", "skye-eddy", "stephanie-labbe", "sue-ohare",
  "sue-wall", "sydney-schneider", "teagan-micah", "thora-helgadottir", "tracee-whitley", "tracy-noonan",
  "valentina-amaral", "valerie-henderson", "vera-varis", "victoria-esson", "yewande-balogun",
]);

/** Full-size URL for a grid thumbnail URL, or null when no larger copy exists. */
function fullPortraitSrc(thumbSrc: string): string | null {
  const marker = "/college-portraits/";
  const at = thumbSrc.lastIndexOf(marker);
  if (at < 0) return null;
  const file = thumbSrc.slice(at + marker.length);
  const slug = file.replace(/\.webp$/, "");
  return PORTRAIT_FULL.has(slug) ? PORTRAIT_FULL_DIR + file : null;
}
const KEEPER_PORTRAITS: Record<string, string> = {
  "abby smith": "abby-smith.webp",
  "adelaide gay": "adelaide-gay.webp",
  "adrianna franch": "adrianna-franch.webp",
  "aline reis": "aline-reis.webp",
  "alison jahansouz": "alison-jahansouz.webp",
  "aly winget": "aly-winget.webp",
  "alyssa naeher": "alyssa-naeher.webp",
  "amy allman": "amy-allman.webp",
  "angelina anderson": "angelina-anderson.webp",
  "anna leat": "anna-leat.webp",
  "anna picarelli": "anna-picarelli.webp",
  "anna rodenbough": "anna-rodenbough.webp",
  "arianna criscione": "arianna-criscione.webp",
  "arielle schechtman": "arielle-schechtman.webp",
  "ashley thompson": "ashley-thompson.webp",
  "ashlyn harris": "ashlyn-harris.webp",
  "aubrey kingsbury": "aubrey-kingsbury.webp",
  "beth huber": "beth-huber.webp",
  "bianca henninger": "bianca-henninger.webp",
  "briana scurry": "briana-scurry.webp",
  "bridgette skiba": "bridgette-skiba.webp",
  "britt eckerstrom": "britt-eckerstrom.webp",
  "carla desantis": "carla-desantis.webp",
  "caroline birkel": "caroline-birkel.webp",
  "casey murphy": "casey-murphy.webp",
  "cassie miller": "cassie-miller.webp",
  "catalina perez": "catalina-perez.webp",
  "chante sandiford": "chante-sandiford.webp",
  "cheryl loveless": "cheryl-loveless.webp",
  "christiane endler": "christiane-endler.webp",
  "claudia dickey": "claudia-dickey.webp",
  "courtney brosnan": "courtney-brosnan.webp",
  "cristina roque": "cristina-roque.webp",
  "crystal gordon": "crystal-gordon.webp",
  "dayle colpitts": "dayle-colpitts.webp",
  "didi haracic": "didi-haracic.webp",
  "ej proctor": "ej-proctor.webp",
  "elizabeth beardsley": "elizabeth-beardsley.webp",
  "ella dederick": "ella-dederick.webp",
  "emily alvarado": "emily-alvarado.webp",
  "emily boyd": "emily-boyd.webp",
  "emily oleksiuk": "emily-oleksiuk.webp",
  "emily oliver": "emily-oliver.webp",
  "erika bohn": "erika-bohn.webp",
  "erin fahey": "erin-fahey.webp",
  "erin mcleod": "erin-mcleod.webp",
  "erin mcnulty": "erin-mcnulty.webp",
  "genevieve richard": "genevieve-richard.webp",
  "gretchen gegg": "gretchen-gegg.webp",
  "gretchen zigante": "gretchen-gegg.webp",
  "heather taggart": "heather-taggart.webp",
  "hillary beall": "hillary-beall.webp",
  "hope solo": "hope-solo.webp",
  "ingrid sternhoff": "ingrid-sternhoff.webp",
  "izzy lee": "izzy-lee.webp",
  "jaime pagliarulo": "jaime-pagliarulo.webp",
  "jane campbell": "jane-campbell.webp",
  "janine szpara": "janine-szpara.webp",
  "jen mead": "jen-mead.webp",
  "jen renola": "jen-renola.webp",
  "jenni branam": "jenni-branam.webp",
  "jillian loyden": "jillian-loyden.webp",
  "jillian mastroianni": "jillian-mastroianni.webp",
  "jo fletcher": "jo-fletcher.webp",
  "joan schockow": "joan-schockow.webp",
  "jordan nytes": "jordan-nytes.webp",
  "jordyn bloomer": "jordyn-bloomer.webp",
  "kailen sheridan": "kailen-sheridan.webp",
  "karen bardsley": "karen-bardsley.webp",
  "karen romero": "karen-romero.webp",
  "karina leblanc": "karina-leblanc.webp",
  "katelyn rowland": "katelyn-rowland.webp",
  "kati jo spisak": "kati-jo-spisak.webp",
  "katie markesbery": "katie-markesbery.webp",
  "katie meyer": "katie-meyer.webp",
  "kelsey davis": "kelsey-davis.webp",
  "kelsey wys": "kelsey-wys.webp",
  "kim maslin": "kim-maslin.webp",
  "kim wyant": "kim-wyant.webp",
  "kira maker": "kira-maker.webp",
  "kris ziets": "kris-ziets.webp",
  "kristin luckenbill": "kristin-luckenbill.webp",
  "kristin olsen": "kristin-olsen.webp",
  "lainey burdett": "lainey-burdett.webp",
  "lakeysia beene": "lakeysia-beene.webp",
  "laurel ivory": "laurel-ivory.webp",
  "lauren brzykcy": "lauren-brzykcy.webp",
  "lauren kozal": "lauren-kozal.webp",
  "leah freeman": "leah-freeman.webp",
  "lindsay brecher": "lindsay-brecher.webp",
  "lysianne proulx": "lysianne-proulx.webp",
  "macy enneking": "macy-enneking.webp",
  "mandy mcglynn": "mandy-mcglynn.webp",
  "maria yatrakis": "maria-yatrakis.webp",
  "marianne johnson": "marianne-johnson.webp",
  "mary harvey": "mary-harvey.webp",
  "mary lou breen": "mary-lou-breen.webp",
  "meagan mcclelland": "meagan-mcclelland.webp",
  "merridee proost": "merridee-proost.webp",
  "mia justus": "mia-justus.webp",
  "mikayla krzeczowski": "mikayla-krzeczowski.webp",
  "molly vapensky": "molly-vapensky.webp",
  "morgan stearns": "morgan-stearns.webp",
  "neeku purcell": "neeku-purcell.webp",
  "nicole barnhart": "nicole-barnhart.webp",
  "nicole mcclure": "nicole-mcclure.webp",
  "pauline nelles": "pauline-nelles.webp",
  "peyton trayer": "peyton-trayer.webp",
  "rachel brown finnis": "rachel-brown-finnis.webp",
  "ruth harker": "ruth-harker.webp",
  "ruthie jones": "ruthie-jones.webp",
  "ryann torrero": "ryann-torrero.webp",
  "rylee foster": "rylee-foster.webp",
  "sabrina dangelo": "sabrina-dangelo.webp",
  "samantha leshnak": "samantha-leshnak.webp",
  "sammy jo prudhomme": "sammy-jo-prudhomme.webp",
  "sandy maciver": "sandy-maciver.webp",
  "saskia webber": "saskia-webber.webp",
  "shelley finger": "shelley-finger.webp",
  "siri mullinix": "siri-mullinix.webp",
  "skye eddy": "skye-eddy.webp",
  "sonoma kasica": "sonoma-kasica.webp",
  "stephanie labbe": "stephanie-labbe.webp",
  "sue ohare": "sue-ohare.webp",
  "sue wall": "sue-wall.webp",
  "sydney schneider": "sydney-schneider.webp",
  "teagan micah": "teagan-micah.webp",
  "thora helgadottir": "thora-helgadottir.webp",
  "tracee whitley": "tracee-whitley.webp",
  "tracy noonan": "tracy-noonan.webp",
  "valentina amaral": "valentina-amaral.webp",
  "valerie henderson": "valerie-henderson.webp",
  "vera varis": "vera-varis.webp",
  "victoria esson": "victoria-esson.webp",
  "yewande balogun": "yewande-balogun.webp"
};

/*
 * Portraits that were touched up with AI carry the photo disclaimer "Photo touched up with AI."
 * as an HTML/CSS strip (.cb-photo-ai) along the bottom edge of the photo, both on the grid
 * thumbnail card and in the enlarged photo view. The image files themselves stay clean.
 */
const PORTRAIT_AI_DISCLAIMER = "Photo touched up with AI.";
const AI_DISCLAIMER_PORTRAITS: ReadonlySet<string> = new Set(["kati-jo-spisak.webp"]);

function keeperPortrait(name: string): string | null {
  // "(née Maiden)" notes are display-only; portraits stay keyed by the plain name.
  const key = fold(name.replace(/\s*\((?:née|nee)\s+[^)]*\)/gi, "")).replace(/-/g, " ").replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
  const file = KEEPER_PORTRAITS[key];
  return file ? PORTRAIT_DIR + file : null;
}

/* ---------------------------- Archives ---------------------------- */

function entryHtml(list: Entry[] | undefined): string {
  if (!list || !list.length) return '<span class="dash">—</span>';
  return list
    .map((e) =>
      e.name
        ? '<span class="nm">' + esc(e.name) + ' <span class="sc">(' + schoolLink(e.school) + ")</span></span>"
        : '<span class="nm">' + schoolLink(e.school) + "</span>",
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

function keeperHtml(k: Keeper): string {
  const items: string[] = [];
  // One bullet per honor, with all of its years together.
  const honorItems = (list: Honor[] | undefined) => {
    if (!list || !list.length) return;
    const groups = new Map<string, number[]>();
    for (const h of list) {
      const arr = groups.get(h.honor) ?? [];
      if (h.year && !arr.includes(h.year)) arr.push(h.year);
      groups.set(h.honor, arr);
    }
    for (const [name, yrs] of groups) items.push('<span class="hl">' + esc(name) + (yrs.length ? " " + yrs.join(", ") : "") + "</span>");
  };
  honorItems(k.awards);
  honorItems(k.otherHonors);
  if (k.nationalTeam) items.push('<span class="hl"><span class="nt">' + esc(k.nationalTeam.team) + "</span> " + esc(dash(k.nationalTeam.years)) + "</span>");
  if (k.proCareer) items.push('<span class="hl"><b>Pro</b> ' + esc(dash(k.proCareer)) + (k.proNote ? " " + esc(k.proNote) : "") + "</span>");
  if (k.alsoAt && k.alsoAt.length)
    items.push(
      '<span class="hl">Also at ' +
        k.alsoAt.map((a) => schoolLink(a.school) + (a.years ? " (" + esc(a.years) + ")" : "")).join(", ") +
        "</span>",
    );
  return (
    '<div class="cb-k"><span class="rk">' + k.rank + '</span><div><span class="kn">' + esc(k.name) + "</span>" +
    (k.years ? '<span class="ky">' + esc(dash(displayYears(k))) + "</span>" : "") +
    (items.length ? '<ul class="cb-k-info">' + items.map((it) => "<li>" + it + "</li>").join("") + "</ul>" : "") +
    "</div></div>"
  );
}

function photoCardHtml(k: Keeper, schoolName: string, src: string): string {
  const yrs = k.years ? dash(displayYears(k)) : "";
  return (
    '<button type="button" class="cb-photo-card" data-photo-src="' + esc(src) +
    '" data-photo-name="' + esc(k.name) +
    '" data-photo-school="' + esc(schoolName) +
    '" data-photo-years="' + esc(yrs) +
    '" aria-label="Enlarge photo of ' + esc(k.name) + '">' +
    '<span class="cb-photo-frame">' +
    '<img src="' + esc(src) + '" alt="' + esc(k.name) + '" loading="lazy" decoding="async" onerror="this.closest(\'.cb-photo-card\')?.remove()">' +
    '<span class="cb-photo-zoom" aria-hidden="true">⤢</span>' +
    (AI_DISCLAIMER_PORTRAITS.has(src.split("/").pop() ?? "") ? '<span class="cb-photo-ai">' + esc(PORTRAIT_AI_DISCLAIMER) + "</span>" : "") +
    "</span>" +
    '<span class="cb-photo-cap"><strong>' + esc(k.name) + "</strong>" + (yrs ? "<span>" + esc(yrs) + "</span>" : "") + "</span>" +
    "</button>"
  );
}

function schoolBlockHtml(s: School, keepers: Keeper[], continued: boolean): string {
  const head =
    '<div class="cb-school-head"><h3 style="font-size:1.55em">' +
    esc(s.name) +
    (continued ? ' <span class="cont">(continued)</span>' : "") +
    "</h3>" +
    (s.conference ? '<span class="meta" style="font-size:.95em">' + esc(s.conference) + "</span>" : "") +
    "</div>";
  const pics = keepers
    .map((k) => ({ k, src: keeperPortrait(k.name) }))
    .filter((x): x is { k: Keeper; src: string } => !!x.src);
  if (!pics.length) {
    return '<div class="cb-school" data-school-block="' + esc(s.name) + '">' + head + '<div class="cb-school-list">' + keepers.map(keeperHtml).join("") + "</div></div>";
  }
  let galleryCls = "cb-school-gallery ";
  if (pics.length === 1) {
    galleryCls += "is-stack is-stack-1";
  } else if (pics.length === 2) {
    galleryCls += keepers.length <= 3 ? "is-grid" : "is-stack is-stack-2";
  } else if (pics.length === 3) {
    galleryCls += keepers.length <= 6 ? "is-grid is-trio-grid" : "is-stack is-stack-3";
  } else {
    galleryCls += "is-grid";
  }
  const galleryHtml = '<div class="' + galleryCls + '">' + pics.map((p) => photoCardHtml(p.k, s.name, p.src)).join("") + "</div>";
  return (
    '<div class="cb-school" data-school-block="' + esc(s.name) + '">' +
    head +
    '<div class="cb-school-body has-gallery"><div class="cb-school-list">' +
    keepers.map(keeperHtml).join("") +
    "</div>" +
    galleryHtml +
    "</div></div>"
  );
}

function letterHeadHtml(letter: string): string {
  return '<div class="cb-letter-head" style="font-size:2.5em">' + esc(letter) + "</div>";
}

const GAP = '<div style="height:.75em"></div>';

type SchoolSort = "decorated" | "years";
let schoolSort: SchoolSort = "decorated";

function keeperStartYear(k: Keeper): number {
  const m = (k.years ?? "").match(/\d{4}/);
  return m ? Number(m[0]) : 9999;
}

function sortedKeepers(s: School): Keeper[] {
  if (schoolSort !== "years") return s.keepers;
  return s.keepers
    .map((k, i) => ({ k, i }))
    .sort((a, b) => keeperStartYear(a.k) - keeperStartYear(b.k) || a.k.rank - b.k.rank || a.i - b.i)
    .map((x) => x.k);
}

function buildSchoolPages(L: Layout): Page[] {
  const blocks: Block[] = [];
  let lastLetter = "";
  for (const s of data!.schools) {
    const keepers = sortedKeepers(s);
    const newLetter = s.letter !== lastLetter;
    lastLetter = s.letter;
    const anchors = ["school:" + s.name];
    if (newLetter) anchors.push("letter:" + s.letter);
    const prefix = newLetter ? letterHeadHtml(s.letter) : "";
    const full = prefix + schoolBlockHtml(s, keepers, false) + GAP;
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
    for (const k of keepers) {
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
    '<div class="cb-title-page">' +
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
  html += "</div>";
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
  renderTocRail();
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
    return "<div " + base + '><div class="cb-blank"></div></div>';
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
  const sortGroup = root!.querySelector<HTMLElement>("[data-sort-group]");
  if (sortGroup) {
    sortGroup.hidden = tab !== "schools";
    sortGroup.querySelectorAll<HTMLElement>("[data-sort]").forEach((b) => {
      const on = b.dataset.sort === schoolSort;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  updateTocRailActive();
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
    '<div class="cb-sort" data-sort-group role="group" aria-label="Sort goalkeepers within each school" hidden>' +
    '<button type="button" class="cb-sort-btn is-on" data-sort="decorated" aria-pressed="true">Most Decorated</button>' +
    '<button type="button" class="cb-sort-btn" data-sort="years" aria-pressed="false">By Years</button></div>' +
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
    if (fs.includes(f)) hits.push({ school: s.name, label: s.name, note: s.conference ?? "", score: fs.startsWith(f) ? 0 : 1 });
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


/* --------------------------- Floating TOC rail --------------------------- */

type RailItem = { anchor: string; pageIdx: number };
let railItems: RailItem[] = [];

function renderTocRail(): void {
  if (!root || !data || !pages.length) return;
  const list = root.querySelector<HTMLElement>("[data-toc-list]");
  if (!list) return;
  railItems = [];
  const itemHtml = (label: string, anchor: string, pageIdx: number, schoolName?: string) => {
    railItems.push({ anchor, pageIdx });
    const attr = schoolName
      ? 'data-go-school="' + esc(schoolName) + '"'
      : 'data-jump="' + esc(anchor) + '"';
    return (
      '<button type="button" class="cb-rail-item" data-rail-anchor="' + esc(anchor) + '" ' + attr + ">" +
      '<span class="rn">' + esc(label) + '</span><span class="rp">' + (pageIdx + 1) + "</span></button>"
    );
  };

  let html = '<div class="cb-rail-sec">Front Matter</div>';
  html += itemHtml("Cover", "cover", 0);
  html += itemHtml("Contents", "contents", 1);

  html += '<div class="cb-rail-sec">The Archives</div>';
  for (const sec of data.archives.sections) {
    const idx = anchorPage("sec:" + sec.id);
    if (idx >= 0) html += itemHtml(sec.title, "sec:" + sec.id, idx);
  }

  html += '<div class="cb-rail-sec">The Schools</div>';
  let lastLetter = "";
  for (const s of data.schools) {
    const idx = anchorPage("school:" + s.name);
    if (idx < 0) continue;
    if (s.letter !== lastLetter) {
      lastLetter = s.letter;
      html += '<div class="cb-rail-letter">' + esc(s.letter) + "</div>";
    }
    html += itemHtml(s.name, "school:" + s.name, idx, s.name);
  }
  list.innerHTML = html;
}

function updateTocRailActive(): void {
  if (!root || !railItems.length) return;
  const list = root.querySelector<HTMLElement>("[data-toc-list]");
  const loc = root.querySelector<HTMLElement>("[data-toc-loc]");
  if (!list) return;
  const visible = single ? [singleIdx] : [spread, spread + 1].filter((i) => i >= 0 && i < pages.length && !pages[i].blank);
  const visibleSet = new Set(visible);
  const maxVis = visible.length ? Math.max(...visible) : 0;

  // Highlight any item whose anchor starts on the currently visible spread;
  // otherwise highlight the last item starting on or before the visible spread.
  const activeAnchors = new Set<string>();
  for (const it of railItems) {
    if (visibleSet.has(it.pageIdx)) activeAnchors.add(it.anchor);
  }
  if (!activeAnchors.size) {
    let best: RailItem | null = null;
    for (const it of railItems) {
      if (it.pageIdx <= maxVis && (!best || it.pageIdx >= best.pageIdx)) best = it;
    }
    if (best) activeAnchors.add(best.anchor);
  }

  let firstActive: HTMLElement | null = null;
  list.querySelectorAll<HTMLElement>("[data-rail-anchor]").forEach((btn) => {
    const on = activeAnchors.has(btn.dataset.railAnchor!);
    btn.classList.toggle("is-active", on);
    if (on && !firstActive) firstActive = btn;
  });
  if (loc) {
    const a = pageNumber(visible[0] ?? 0);
    const b = visible.length > 1 ? pageNumber(visible[1]) : "";
    loc.textContent = a && b ? "pp. " + a + "–" + b : a ? "p. " + a : "";
  }
  if (firstActive) {
    (firstActive as HTMLElement).scrollIntoView({ block: "nearest", behavior: REDUCED() ? "auto" : "smooth" });
  }
}

/* ----------------------------- Photo lightbox ---------------------------- */

type LightboxPhoto = { src: string; name: string; school: string; years: string };
let lightboxPhotos: LightboxPhoto[] = [];
let lightboxIdx = 0;
let lightboxTrigger: HTMLElement | null = null;

function photoLightboxOpen(): boolean {
  const back = root?.querySelector<HTMLElement>("[data-lightbox-back]");
  return !!back && !back.hidden;
}

let lightboxFullToken = 0;

/**
 * Swap the enlarged view from the 300 px thumbnail to the full-size copy, fetched only now
 * (on click or when stepping to another photo). The thumbnail stays up until the larger
 * image has loaded, and stays for good if there is no larger copy or it fails to load.
 */
function showFullPortrait(img: HTMLImageElement, thumbSrc: string): void {
  const token = ++lightboxFullToken;
  const full = fullPortraitSrc(thumbSrc);
  if (!full) return;
  const hi = new Image();
  hi.decoding = "async";
  hi.onload = () => {
    if (token !== lightboxFullToken || !photoLightboxOpen()) return;
    if (img.getAttribute("src") === thumbSrc) img.src = full;
  };
  hi.src = full;
}

function renderPhotoLightbox(): void {
  if (!root || !lightboxPhotos.length) return;
  const p = lightboxPhotos[lightboxIdx];
  const img = root.querySelector<HTMLImageElement>("[data-lightbox-img]")!;
  const nameEl = root.querySelector<HTMLElement>("[data-lightbox-name]")!;
  const metaEl = root.querySelector<HTMLElement>("[data-lightbox-meta]")!;
  const countEl = root.querySelector<HTMLElement>("[data-lightbox-count]")!;
  const prevBtn = root.querySelector<HTMLElement>("[data-lightbox-prev]")!;
  const nextBtn = root.querySelector<HTMLElement>("[data-lightbox-next]")!;
  img.src = p.src;
  img.alt = p.name;
  showFullPortrait(img, p.src);
  const aiEl = root.querySelector<HTMLElement>("[data-lightbox-ai]");
  if (aiEl) {
    const ai = AI_DISCLAIMER_PORTRAITS.has(p.src.split("/").pop() ?? "");
    aiEl.textContent = ai ? PORTRAIT_AI_DISCLAIMER : "";
    aiEl.hidden = !ai;
  }
  nameEl.textContent = p.name;
  metaEl.innerHTML = esc(p.school) + (p.years ? " · <b>" + esc(p.years) + "</b>" : "");
  const multi = lightboxPhotos.length > 1;
  countEl.textContent = multi ? (lightboxIdx + 1) + " / " + lightboxPhotos.length : "";
  prevBtn.hidden = !multi;
  nextBtn.hidden = !multi;
}

function openPhotoLightbox(card: HTMLElement): void {
  if (!root) return;
  const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-spread] [data-photo-src]"));
  lightboxPhotos = cards.map((c) => ({
    src: c.dataset.photoSrc || "",
    name: c.dataset.photoName || "",
    school: c.dataset.photoSchool || "",
    years: c.dataset.photoYears || "",
  }));
  const idx = cards.indexOf(card);
  lightboxIdx = idx >= 0 ? idx : 0;
  if (!lightboxPhotos.length) return;
  lightboxTrigger = card;
  renderPhotoLightbox();
  const back = root.querySelector<HTMLElement>("[data-lightbox-back]")!;
  back.hidden = false;
  root.querySelector<HTMLElement>("[data-lightbox-close]")?.focus({ preventScroll: true });
}

function stepPhotoLightbox(dir: 1 | -1): void {
  if (!lightboxPhotos.length) return;
  lightboxIdx = (lightboxIdx + dir + lightboxPhotos.length) % lightboxPhotos.length;
  renderPhotoLightbox();
}

function closePhotoLightbox(): void {
  const back = root?.querySelector<HTMLElement>("[data-lightbox-back]");
  if (!back || back.hidden) return;
  back.hidden = true;
  lightboxFullToken++;
  lightboxTrigger?.focus({ preventScroll: true });
  lightboxTrigger = null;
}

/** Switch school sort order, rebuild the book, and keep the school currently in view on screen. */
function setSchoolSort(mode: SchoolSort): void {
  if (!data || mode === schoolSort) return;
  const ids = single ? [singleIdx] : [spread, spread + 1];
  let keep: string | null = null;
  for (const i of ids) {
    const a = pages[i]?.anchors.find((x) => x.startsWith("school:"));
    if (a) {
      keep = a;
      break;
    }
  }
  if (!keep) {
    const blk = root!.querySelector<HTMLElement>("[data-spread] [data-school-block]");
    if (blk) keep = "school:" + blk.dataset.schoolBlock;
  }
  schoolSort = mode;
  buildPages();
  let idx = keep ? anchorPage(keep) : -1;
  if (idx < 0) idx = anchorPage("schools:start");
  idx = Math.max(0, idx);
  singleIdx = idx;
  spread = idx - (idx % 2);
  renderSpread();
}

function goToSchool(name: string): void {
  const school = data?.schools.find((x) => x.name === name) ?? data?.schools.find((x) => fold(x.name) === fold(name));
  const targetName = school ? school.name : name;
  const i = anchorPage("school:" + targetName);
  if (i < 0) return;
  pendingFlash = targetName;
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

export interface OpenCollegeBookOptions {
  school?: string;
  archiveSection?: string;
  focusSearch?: boolean;
  searchQuery?: string;
  onClose?: () => void;
}

let activeOnClose: (() => void) | null = null;

function applyOpenOptions(opts?: OpenCollegeBookOptions): void {
  if (!opts || !data) return;
  if (opts.school) {
    goToSchool(opts.school);
  } else if (opts.archiveSection) {
    goToAnchor("sec:" + opts.archiveSection, false);
  } else if (opts.focusSearch || opts.searchQuery) {
    goToAnchor("schools:start", false);
  }
  if (opts.focusSearch || opts.searchQuery) {
    requestAnimationFrame(() => {
      if (!open || !root) return;
      const input = root.querySelector<HTMLInputElement>("[data-search]");
      if (!input) return;
      if (opts.searchQuery) {
        input.value = opts.searchQuery;
        showResults(opts.searchQuery);
      }
      if (opts.focusSearch) {
        input.focus();
        input.select();
      }
    });
  }
}

export function loadCollegeBookData(): Promise<BookData> {
  return loadData();
}

export function isCollegeBookOpen(): boolean {
  return open;
}

export function openCollegeBook(opts?: OpenCollegeBookOptions): void {
  ensureRoot();
  if (open) {
    if (opts?.onClose !== undefined) activeOnClose = opts.onClose ?? null;
    if (data) applyOpenOptions(opts);
    return;
  }
  open = true;
  activeOnClose = opts?.onClose ?? null;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (document.pointerLockElement) document.exitPointerLock();
  remount();
  root!.hidden = false;
  document.body.classList.add("overlay-open");
  requestAnimationFrame(() => root!.classList.add("is-in"));
  el<HTMLButtonElement>("[data-close]").focus();
  if (data) {
    relayout(false);
    applyOpenOptions(opts);
    return;
  }
  computeSize();
  showMessage("Opening the book…");
  loadData()
    .then((d) => {
      data = d;
      if (!open) return;
      relayout(false);
      applyOpenOptions(opts);
      document.fonts?.ready.then(() => {
        if (open && data) {
          const searchFocused = document.activeElement instanceof HTMLInputElement && document.activeElement.matches("[data-search]");
          relayout(true);
          if (searchFocused) {
            root?.querySelector<HTMLInputElement>("[data-search]")?.focus();
          }
        }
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
  closePhotoLightbox();
  hideResults();
  const cb = activeOnClose;
  activeOnClose = null;
  if (cb) cb();
  else lastFocus?.focus();
}
