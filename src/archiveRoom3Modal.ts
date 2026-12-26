import {
  TOP100_AI_BIO_DISCLAIMER,
  TOP100_KEEPERS,
  TOP100_SUMMARY,
  TOP100_THEMES,
  TOP15_AGE_TEAM_NOTE,
  TOP15_MEN_CLEARED_YEARS,
  TOP15_SUMMARY,
  TOP15_WOMEN_CLEARED_YEARS,
  findTop100KeeperByName,
  findTop15AppearancesForKeeper,
  getTop100DecadeCounts,
  getTop100Theme,
  getTop15Year,
  normalizeKeeperName,
  searchTop15Keepers,
  type Top100Keeper,
  type Top15Division,
} from "./archiveRoom3Data";
import type { Room3OpenTarget } from "./archiveRoom3";
import {
  ERAS_SOURCES,
  ERAS_WORKBOOK_PROVENANCE,
  USMNT_ERAS,
  USWNT_ERAS,
  type ErasProgram,
} from "./archiveRoom3ErasData";

export interface OpenRoom3Options {
  target?: Room3OpenTarget;
  themeId?: number;
  keeperName?: string;
  division?: Top15Division;
  year?: number;
}

type ModalTab = "top100" | "top15" | "eras";

let overlayEl: HTMLElement | null = null;
let styleInjected = false;
let isOpen = false;

// Active modal state
let activeTab: ModalTab = "top100";
let filterThemeId: number | null = null;
let includeCrossTags = true;
let filterDecade = "";
let filterHofOnly = false;
let filterBioStatus: "all" | "full" | "needs_bio" = "all";
let top100Query = "";
let expandedRank: number | null = null;

let activeDivision: Top15Division = "men";
let activeErasProgram: ErasProgram = "usmnt";
let activeYearMen = 1994;
let activeYearWomen = 1999;
let top15Query = "";

function injectStyles(): void {
  if (styleInjected) return;
  styleInjected = true;
  const st = document.createElement("style");
  st.textContent = [
    ".r3-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;background:rgba(28,22,17,0.74);backdrop-filter:blur(4px);padding:20px;font-family:Georgia,serif;color:#2E2A27;}",
    ".r3-overlay[hidden]{display:none !important;}",
    ".r3-sheet{width:min(1120px,96vw);height:min(860px,92vh);background:#F2EADA;border:2px solid #B27C3C;border-radius:10px;box-shadow:0 24px 64px rgba(0,0,0,0.55);display:flex;flex-direction:column;overflow:hidden;}",
    ".r3-head{background:#5A3E2B;color:#F2EADA;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:3px solid #B27C3C;}",
    ".r3-title-wrap h2{margin:0;font-size:21px;font-weight:700;letter-spacing:0.01em;}",
    ".r3-title-wrap p{margin:3px 0 0;font-size:12px;color:#E6CFA6;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-close{background:rgba(242,234,218,0.14);color:#F2EADA;border:1px solid rgba(230,207,166,0.45);border-radius:6px;padding:7px 13px;font-size:13px;font-family:system-ui,-apple-system,sans-serif;cursor:pointer;font-weight:600;}",
    ".r3-close:hover{background:rgba(242,234,218,0.26);}",
    ".r3-tabs{display:flex;background:#EAE0CD;border-bottom:1px solid rgba(90,62,43,0.25);padding:0 18px;gap:8px;}",
    ".r3-tab{appearance:none;border:none;background:transparent;padding:11px 18px;font-size:14px;font-weight:700;color:#5A3E2B;cursor:pointer;border-bottom:3px solid transparent;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-tab.is-active{color:#2E2A27;border-bottom-color:#B27C3C;background:rgba(242,234,218,0.65);}",
    ".r3-body{flex:1;overflow-y:auto;padding:16px 20px 22px;display:flex;flex-direction:column;gap:14px;}",
    ".r3-controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:#EAE0CD;padding:12px 14px;border-radius:8px;border:1px solid rgba(90,62,43,0.2);font-family:system-ui,-apple-system,sans-serif;font-size:13px;}",
    ".r3-input,.r3-select{background:#FBF8F1;border:1px solid rgba(90,62,43,0.35);border-radius:6px;padding:7px 10px;font-size:13px;color:#2E2A27;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-input{min-width:210px;flex:1;}",
    ".r3-btn{background:#5A3E2B;color:#F2EADA;border:1px solid #5A3E2B;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-btn:hover{background:#6E4D36;}",
    ".r3-btn.is-ghost{background:#FBF8F1;color:#5A3E2B;border-color:rgba(90,62,43,0.35);}",
    ".r3-btn.is-ghost.is-active{background:#B27C3C;color:#FFFDF8;border-color:#B27C3C;}",
    ".r3-chapters{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;}",
    ".r3-ch-chip{text-align:left;background:#FBF8F1;border:1px solid rgba(90,62,43,0.24);border-radius:7px;padding:8px 10px;cursor:pointer;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-ch-chip.is-active{border-color:#B27C3C;background:#FFF7E8;box-shadow:0 0 0 2px rgba(178,124,60,0.25);}",
    ".r3-ch-chip .r3-ch-num{font-size:11px;font-weight:700;color:#B27C3C;letter-spacing:0.04em;}",
    ".r3-ch-chip .r3-ch-t{font-size:13px;font-weight:700;color:#2E2A27;margin:2px 0;}",
    ".r3-ch-chip .r3-ch-m{font-size:11px;color:#6A5B4B;}",
    ".r3-badge{display:inline-block;padding:2px 7px;border-radius:4px;font-size:11px;font-weight:700;font-family:system-ui,-apple-system,sans-serif;vertical-align:middle;}",
    ".r3-badge-hof{background:#B27C3C;color:#FFFDF8;}",
    ".r3-badge-prov{background:rgba(178,124,60,0.2);color:#7D4F1A;border:1px solid rgba(178,124,60,0.45);}",
    ".r3-badge-cleared{background:#2F6A4A;color:#F4FBF6;}",
    ".r3-badge-bio{background:#EAE0CD;color:#5A3E2B;border:1px solid rgba(90,62,43,0.25);}",
    ".r3-list{display:flex;flex-direction:column;gap:8px;}",
    ".r3-card{background:#FBF8F1;border:1px solid rgba(90,62,43,0.22);border-radius:8px;overflow:hidden;}",
    ".r3-card-head{width:100%;text-align:left;background:transparent;border:none;padding:11px 14px;display:flex;align-items:center;gap:12px;cursor:pointer;color:#2E2A27;}",
    ".r3-card-head:hover{background:rgba(201,163,110,0.12);}",
    ".r3-rank{min-width:44px;font-family:ui-monospace,SFMono-Regular,monospace;font-weight:700;font-size:15px;color:#B27C3C;}",
    ".r3-card-main{flex:1;min-width:0;}",
    ".r3-card-name{font-size:16px;font-weight:700;display:flex;flex-wrap:wrap;align-items:center;gap:6px;}",
    ".r3-card-sub{font-size:12px;color:#6A5B4B;font-family:system-ui,-apple-system,sans-serif;margin-top:2px;}",
    ".r3-card-body{padding:0 16px 14px 70px;border-top:1px solid rgba(90,62,43,0.12);font-size:14px;line-height:1.55;}",
    ".r3-card-body p{margin:10px 0 0;}",
    ".r3-meta-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;font-family:system-ui,-apple-system,sans-serif;font-size:12px;}",
    ".r3-flag-box{margin-top:10px;padding:8px 10px;background:#FFF7E8;border-left:3px solid #B27C3C;font-size:12px;font-family:system-ui,-apple-system,sans-serif;color:#5A3E2B;}",
    ".r3-disclaimer{margin-top:8px;font-size:11px;color:#7A6B5C;font-style:italic;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-slider-panel{background:#FBF8F1;border:1px solid rgba(90,62,43,0.25);border-radius:8px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-slider-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;}",
    ".r3-year-big{font-family:Georgia,serif;font-size:28px;font-weight:700;color:#2E2A27;display:flex;align-items:center;gap:10px;}",
    ".r3-range{width:100%;accent-color:#B27C3C;cursor:pointer;}",
    ".r3-table{width:100%;border-collapse:collapse;background:#FBF8F1;border:1px solid rgba(90,62,43,0.22);border-radius:8px;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;font-size:13px;}",
    ".r3-table th{background:#EAE0CD;color:#5A3E2B;text-align:left;padding:8px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;border-bottom:1px solid rgba(90,62,43,0.2);}",
    ".r3-table td{padding:8px 10px;border-bottom:1px solid rgba(90,62,43,0.1);}",
    ".r3-table tr:last-child td{border-bottom:none;}",
    ".r3-link-btn{background:transparent;border:1px solid #B27C3C;color:#7D4F1A;border-radius:5px;padding:3px 8px;font-size:11px;font-weight:700;cursor:pointer;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-link-btn:hover{background:#B27C3C;color:#FFFDF8;}",
    ".r3-search-hits{display:flex;flex-direction:column;gap:8px;}",
    ".r3-hit-card{background:#FBF8F1;border:1px solid rgba(90,62,43,0.22);border-radius:8px;padding:10px 12px;font-family:system-ui,-apple-system,sans-serif;}",
    ".r3-year-pills{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;}",
    ".r3-year-pill{background:#EAE0CD;border:1px solid rgba(90,62,43,0.28);border-radius:4px;padding:3px 7px;font-size:11px;cursor:pointer;color:#2E2A27;font-family:ui-monospace,SFMono-Regular,monospace;}",
    ".r3-year-pill.is-cleared{border-color:#2F6A4A;background:#E5F3EA;color:#1F4D34;}",
    ".r3-year-pill:hover{background:#B27C3C;color:#FFFDF8;border-color:#B27C3C;}",
    ".r3-summary-bar{font-size:12px;color:#5A3E2B;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;}",
  ].join("\n");
  document.head.appendChild(st);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function getActiveYear(): number {
  return activeDivision === "men" ? activeYearMen : activeYearWomen;
}

function setActiveYear(y: number): void {
  const bounds = TOP15_SUMMARY[activeDivision];
  const clamped = Math.max(bounds.minYear, Math.min(bounds.maxYear, y));
  if (activeDivision === "men") activeYearMen = clamped;
  else activeYearWomen = clamped;
}

function filteredTop100(): Top100Keeper[] {
  const q = normalizeKeeperName(top100Query);
  return TOP100_KEEPERS.filter((k) => {
    if (filterThemeId !== null) {
      const matchPrimary = k.primaryThemeId === filterThemeId;
      const matchCross = includeCrossTags && k.crossThemeIds.includes(filterThemeId);
      if (!matchPrimary && !matchCross) return false;
    }
    if (filterDecade && k.birthDecade !== filterDecade) return false;
    if (filterHofOnly && !k.hof) return false;
    if (filterBioStatus !== "all" && k.bioStatus !== filterBioStatus) return false;
    if (q) {
      const hay = normalizeKeeperName(
        [k.name, k.hometown ?? "", k.stateOrCountry ?? "", k.teams ?? "", k.factHook].join(" "),
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderTop100Tab(body: HTMLElement): void {
  // Chapter quick-filter grid (8 real chapters)
  const chGrid = el("div", "r3-chapters");
  const allChip = el("button", "r3-ch-chip" + (filterThemeId === null ? " is-active" : ""));
  allChip.type = "button";
  allChip.append(
    el("div", "r3-ch-num", "ALL 8 CHAPTERS"),
    el("div", "r3-ch-t", "Complete Top 100"),
    el("div", "r3-ch-m", TOP100_SUMMARY.primaryTotal + " primary · " + TOP100_SUMMARY.crossTagTotal + " cross-tags"),
  );
  allChip.addEventListener("click", () => { filterThemeId = null; renderModalBody(); });
  chGrid.append(allChip);

  for (const th of TOP100_THEMES) {
    const chip = el("button", "r3-ch-chip" + (filterThemeId === th.id ? " is-active" : ""));
    chip.type = "button";
    const num = el("div", "r3-ch-num", "CH. 0" + th.id + (th.workingTitle ? " · WORKING TITLE" : th.titleProvisional ? " · PROVISIONAL" : ""));
    chip.append(
      num,
      el("div", "r3-ch-t", th.title),
      el("div", "r3-ch-m", th.primaryCount + " primary · " + th.crossTagCount + " cross-tags"),
    );
    chip.addEventListener("click", () => { filterThemeId = th.id; renderModalBody(); });
    chGrid.append(chip);
  }
  body.append(chGrid);

  // Filter bar
  const controls = el("div", "r3-controls");
  const search = el("input", "r3-input");
  search.type = "search";
  search.placeholder = "Search Top 100 by name, hometown, team, or note...";
  search.value = top100Query;
  search.addEventListener("input", () => { top100Query = search.value; renderTop100ListOnly(body); });
  controls.append(search);

  const decSel = el("select", "r3-select");
  decSel.append(new Option("All birth decades", ""));
  for (const d of getTop100DecadeCounts()) {
    decSel.append(new Option(d.decade + " (" + d.count + ")", d.decade));
  }
  decSel.value = filterDecade;
  decSel.addEventListener("change", () => { filterDecade = decSel.value; renderModalBody(); });
  controls.append(decSel);

  const bioSel = el("select", "r3-select");
  bioSel.append(
    new Option("All bios (100)", "all"),
    new Option("Full bios (" + TOP100_SUMMARY.fullBioCount + ")", "full"),
    new Option("Fallback summaries (" + TOP100_SUMMARY.needsBioCount + ")", "needs_bio"),
  );
  bioSel.value = filterBioStatus;
  bioSel.addEventListener("change", () => {
    filterBioStatus = bioSel.value as "all" | "full" | "needs_bio";
    renderModalBody();
  });
  controls.append(bioSel);

  const hofBtn = el("button", "r3-btn is-ghost" + (filterHofOnly ? " is-active" : ""), "HOF Only (" + TOP100_SUMMARY.hofCount + ")");
  hofBtn.type = "button";
  hofBtn.addEventListener("click", () => { filterHofOnly = !filterHofOnly; renderModalBody(); });
  controls.append(hofBtn);

  if (filterThemeId !== null) {
    const crossBtn = el("button", "r3-btn is-ghost" + (includeCrossTags ? " is-active" : ""), includeCrossTags ? "Primary + Cross-Tags" : "Primary Only");
    crossBtn.type = "button";
    crossBtn.addEventListener("click", () => { includeCrossTags = !includeCrossTags; renderModalBody(); });
    controls.append(crossBtn);
  }
  body.append(controls);

  const listHost = el("div");
  listHost.dataset.r3ListHost = "1";
  body.append(listHost);
  renderTop100ListOnly(body);
}

function renderTop100ListOnly(body: HTMLElement): void {
  const host = body.querySelector<HTMLElement>("[data-r3-list-host]");
  if (!host) return;
  host.innerHTML = "";

  const rows = filteredTop100();
  const activeTheme = filterThemeId !== null ? getTop100Theme(filterThemeId) : undefined;

  const summary = el("div", "r3-summary-bar");
  const leftText = activeTheme
    ? "Chapter " + activeTheme.id + ": " + activeTheme.title + " — showing " + rows.length + " keepers (" + activeTheme.eraSpan + ")"
    : "Showing " + rows.length + " of " + TOP100_SUMMARY.keepers + " keepers";
  summary.append(el("span", "", leftText));
  if (activeTheme && (activeTheme.workingTitle || activeTheme.titleProvisional)) {
    const note = activeTheme.altTitles.length ? "Alternates: " + activeTheme.altTitles.join(" / ") : "Provisional chapter title";
    summary.append(el("span", "r3-badge r3-badge-prov", note));
  }
  host.append(summary);

  const list = el("div", "r3-list");
  for (const k of rows) {
    const card = el("div", "r3-card");
    const isExpanded = expandedRank === k.rank;
    const head = el("button", "r3-card-head");
    head.type = "button";
    head.append(el("div", "r3-rank", "#" + k.rank));

    const main = el("div", "r3-card-main");
    const nameRow = el("div", "r3-card-name");
    nameRow.append(el("span", "", k.name));
    if (k.hof) nameRow.append(el("span", "r3-badge r3-badge-hof", "HOF"));
    if (k.bioStatus === "needs_bio") {
      nameRow.append(el("span", "r3-badge r3-badge-bio", "Fallback Summary"));
    }
    if (k.dataFlags.length > 0) {
      nameRow.append(el("span", "r3-badge r3-badge-prov", "Data Note"));
    }
    const apps = findTop15AppearancesForKeeper(k.name);
    if (apps.length > 0) {
      nameRow.append(el("span", "r3-badge r3-badge-cleared", apps.length + " Top 15/Yr"));
    }

    const primaryTheme = getTop100Theme(k.primaryThemeId);
    const subParts: string[] = [];
    if (k.birthYear) subParts.push("b. " + k.birthYear);
    subParts.push(k.caps > 0 ? k.caps + " caps" + (k.capYears ? " (" + k.capYears + ")" : "") : "Uncapped");
    if (k.hometown) subParts.push(k.hometown);
    if (primaryTheme) subParts.push("Ch. " + primaryTheme.id + ": " + primaryTheme.title);
    main.append(nameRow, el("div", "r3-card-sub", subParts.join("  ·  ")));
    head.append(main, el("span", "", isExpanded ? "▾" : "▸"));

    head.addEventListener("click", () => {
      expandedRank = expandedRank === k.rank ? null : k.rank;
      renderTop100ListOnly(body);
    });
    card.append(head);

    if (isExpanded) {
      const cBody = el("div", "r3-card-body");
      if (k.teams) cBody.append(el("p", "", "Teams: " + k.teams));
      if (k.bio) {
        cBody.append(el("p", "", k.bio));
        if (k.hasAiDisclaimer) {
          cBody.append(el("div", "r3-disclaimer", TOP100_AI_BIO_DISCLAIMER));
        }
      } else {
        cBody.append(el("p", "", k.factHook));
        cBody.append(el("div", "r3-disclaimer", "Fallback fact summary — full archival biography pending."));
      }

      const metaRow = el("div", "r3-meta-row");
      if (k.crossThemeIds.length > 0) {
        for (const cid of k.crossThemeIds) {
          const ct = getTop100Theme(cid);
          if (!ct) continue;
          const pill = el("button", "r3-link-btn", "Cross-tag: Ch. " + ct.id + " " + ct.title);
          pill.type = "button";
          pill.addEventListener("click", () => { filterThemeId = ct.id; includeCrossTags = true; renderModalBody(); });
          metaRow.append(pill);
        }
      }
      if (apps.length > 0) {
        const jumpBtn = el("button", "r3-link-btn", "View " + apps.length + " Top 15/Year Appearances →");
        jumpBtn.type = "button";
        jumpBtn.addEventListener("click", () => {
          activeTab = "top15";
          activeDivision = apps[0].division;
          setActiveYear(apps[0].year);
          top15Query = k.name;
          renderModalBody();
        });
        metaRow.append(jumpBtn);
      }
      if (metaRow.childElementCount > 0) cBody.append(metaRow);

      for (const fl of k.dataFlags) {
        cBody.append(el("div", "r3-flag-box", "Archival Note (" + fl.code + "): " + fl.note));
      }
      card.append(cBody);
    }

    list.append(card);
  }

  if (rows.length === 0) {
    host.append(el("div", "r3-flag-box", "No Top 100 keepers match your current filters."));
  } else {
    host.append(list);
  }
}

function renderTop15Tab(body: HTMLElement): void {
  const bounds = TOP15_SUMMARY[activeDivision];
  const clearedYears = activeDivision === "men" ? TOP15_MEN_CLEARED_YEARS : TOP15_WOMEN_CLEARED_YEARS;
  const year = getActiveYear();
  const rec = getTop15Year(activeDivision, year);

  // Division + Keeper Search bar
  const controls = el("div", "r3-controls");
  const menBtn = el("button", "r3-btn is-ghost" + (activeDivision === "men" ? " is-active" : ""), "Men (1920–2026 · 107 yrs)");
  menBtn.type = "button";
  menBtn.addEventListener("click", () => { activeDivision = "men"; renderModalBody(); });

  const womenBtn = el("button", "r3-btn is-ghost" + (activeDivision === "women" ? " is-active" : ""), "Women (1980–2026 · 47 yrs)");
  womenBtn.type = "button";
  womenBtn.addEventListener("click", () => { activeDivision = "women"; renderModalBody(); });

  const search = el("input", "r3-input");
  search.type = "search";
  search.placeholder = "Search keeper across all Top 15/Year lists...";
  search.value = top15Query;
  search.addEventListener("input", () => { top15Query = search.value; renderTop15SearchHost(body); });

  const clearedSel = el("select", "r3-select");
  clearedSel.append(new Option("Jump to Cleared 15/15 year (" + clearedYears.length + ")", ""));
  for (const cy of clearedYears) clearedSel.append(new Option(String(cy) + " (15/15 cleared)", String(cy)));
  clearedSel.addEventListener("change", () => {
    const v = Number(clearedSel.value);
    if (Number.isFinite(v) && v > 0) { setActiveYear(v); renderModalBody(); }
  });

  controls.append(menBtn, womenBtn, search, clearedSel);
  body.append(controls);

  // Keeper search results host
  const searchHost = el("div");
  searchHost.dataset.r3Top15Search = "1";
  body.append(searchHost);
  renderTop15SearchHost(body);

  // Interactive Year Slider Panel
  const sliderPanel = el("div", "r3-slider-panel");
  const topRow = el("div", "r3-slider-top");
  const yearHead = el("div", "r3-year-big");
  yearHead.append(el("span", "", (activeDivision === "men" ? "Men · " : "Women · ") + year));
  if (rec) {
    if (rec.fullyCleared) {
      yearHead.append(el("span", "r3-badge r3-badge-cleared", "CLEARED 15/15"));
    } else {
      yearHead.append(el("span", "r3-badge r3-badge-prov", "PROVISIONAL · " + rec.checkedCount + "/15 CHECKED"));
    }
  }

  const stepWrap = el("div", "");
  stepWrap.style.display = "flex";
  stepWrap.style.gap = "6px";
  const prevBtn = el("button", "r3-btn is-ghost", "← Prev Year");
  prevBtn.type = "button";
  prevBtn.disabled = year <= bounds.minYear;
  prevBtn.addEventListener("click", () => { setActiveYear(year - 1); renderModalBody(); });

  const nextBtn = el("button", "r3-btn is-ghost", "Next Year →");
  nextBtn.type = "button";
  nextBtn.disabled = year >= bounds.maxYear;
  nextBtn.addEventListener("click", () => { setActiveYear(year + 1); renderModalBody(); });
  stepWrap.append(prevBtn, nextBtn);
  topRow.append(yearHead, stepWrap);

  const range = el("input", "r3-range");
  range.type = "range";
  range.min = String(bounds.minYear);
  range.max = String(bounds.maxYear);
  range.step = "1";
  range.value = String(year);
  range.addEventListener("input", () => { setActiveYear(Number(range.value)); renderModalBody(); });

  const hintRow = el("div", "r3-summary-bar");
  hintRow.append(
    el("span", "", bounds.minYear + " — " + bounds.maxYear + " · Tip: use Left / Right arrow keys to step years"),
    el("span", "", bounds.clearedYears + " of " + bounds.years + " years fully cleared (15/15) · " + bounds.uniqueKeepers + " unique keepers"),
  );
  sliderPanel.append(topRow, range, hintRow);
  body.append(sliderPanel);

  if (rec) {
    const table = el("table", "r3-table");
    const thead = el("thead");
    const htr = el("tr");
    for (const col of ["Rank", "Goalkeeper", "Age", "Team", "Verification", "Cross-Link"]) {
      htr.append(el("th", "", col));
    }
    thead.append(htr);
    table.append(thead);

    const tbody = el("tbody");
    for (const row of rec.entries) {
      const tr = el("tr");
      tr.append(el("td", "", "#" + row.rank));
      const nameTd = el("td", "");
      const strong = el("strong", "", row.name);
      nameTd.append(strong);
      tr.append(nameTd);
      tr.append(el("td", "", row.age !== null ? String(row.age) : "—"));
      tr.append(el("td", "", row.team ?? "—"));
      const stTd = el("td", "");
      stTd.append(el("span", row.checked ? "r3-badge r3-badge-cleared" : "r3-badge r3-badge-prov", row.checked ? "Cleared" : "Provisional"));
      tr.append(stTd);

      const linkTd = el("td", "");
      const k100 = findTop100KeeperByName(row.name);
      if (k100) {
        const btn = el("button", "r3-link-btn", "Top 100 #" + k100.rank + " →");
        btn.type = "button";
        btn.addEventListener("click", () => {
          activeTab = "top100";
          filterThemeId = null;
          filterDecade = "";
          filterHofOnly = false;
          filterBioStatus = "all";
          top100Query = k100.name;
          expandedRank = k100.rank;
          renderModalBody();
        });
        linkTd.append(btn);
      } else {
        linkTd.textContent = "—";
      }
      tr.append(linkTd);
      tbody.append(tr);
    }
    table.append(tbody);
    body.append(table);

    if (rec.considerNote) {
      body.append(el("div", "r3-flag-box", "Also under consideration (" + year + "): " + rec.considerNote));
    }
    if (TOP15_AGE_TEAM_NOTE) {
      body.append(el("div", "r3-disclaimer", TOP15_AGE_TEAM_NOTE));
    }
  }
}

function renderTop15SearchHost(body: HTMLElement): void {
  const host = body.querySelector<HTMLElement>("[data-r3-top15-search]");
  if (!host) return;
  host.innerHTML = "";
  if (!top15Query.trim()) return;

  const hits = searchTop15Keepers(top15Query);
  if (hits.length === 0) {
    host.append(el("div", "r3-flag-box", "No Top 15/Year entries match \"" + top15Query.trim() + "\"."));
    return;
  }

  const wrap = el("div", "r3-search-hits");
  wrap.append(el("div", "r3-summary-bar", "Keeper search matches (" + hits.length + " — click any year pill to jump):"));
  for (const h of hits.slice(0, 12)) {
    const card = el("div", "r3-hit-card");
    const top = el("div", "r3-summary-bar");
    const left = el("strong", "", h.name + " (" + (h.division === "men" ? "Men" : "Women") + ") — " + h.appearances.length + " yrs · Best #" + h.bestRank);
    top.append(left);
    if (h.top100Rank !== null) {
      const btn = el("button", "r3-link-btn", "Open Top 100 #" + h.top100Rank + " →");
      btn.type = "button";
      btn.addEventListener("click", () => {
        activeTab = "top100";
        filterThemeId = null;
        top100Query = h.name;
        expandedRank = h.top100Rank;
        renderModalBody();
      });
      top.append(btn);
    }
    card.append(top);

    const pills = el("div", "r3-year-pills");
    for (const app of h.appearances) {
      const p = el("button", "r3-year-pill" + (app.fullyCleared ? " is-cleared" : ""), app.year + " (#" + app.rank + ")");
      p.type = "button";
      p.addEventListener("click", () => {
        activeDivision = app.division;
        setActiveYear(app.year);
        renderModalBody();
      });
      pills.append(p);
    }
    card.append(pills);
    wrap.append(card);
  }
  host.append(wrap);
}

function renderErasTab(body: HTMLElement): void {
  const controls = el("div", "r3-controls");
  const btnM = el("button", "r3-link-btn", "USMNT Eras (1924–2026)");
  btnM.type = "button";
  if (activeErasProgram === "usmnt") {
    btnM.style.background = "#5A3E2B";
    btnM.style.color = "#F2EADA";
  }
  btnM.addEventListener("click", () => {
    activeErasProgram = "usmnt";
    renderModalBody();
  });

  const btnW = el("button", "r3-link-btn", "USWNT Eras (1985–2026)");
  btnW.type = "button";
  if (activeErasProgram === "uswnt") {
    btnW.style.background = "#5A3E2B";
    btnW.style.color = "#F2EADA";
  }
  btnW.addEventListener("click", () => {
    activeErasProgram = "uswnt";
    renderModalBody();
  });

  controls.append(btnM, btnW);
  body.append(controls);

  const prov = el("div", "r3-flag-box", ERAS_WORKBOOK_PROVENANCE);
  body.append(prov);

  const eras = activeErasProgram === "usmnt" ? USMNT_ERAS : USWNT_ERAS;
  for (const era of eras) {
    const card = el("div", "r3-hit-card");
    card.style.padding = "14px 16px";
    card.style.borderLeft = era.updated2026 ? "5px solid #9E4F38" : "5px solid #B27C3C";

    const top = el("div", "r3-summary-bar");
    const title = el("strong", "", era.span + "  —  " + era.title + " (" + era.headline + ")");
    top.append(title);
    if (era.updated2026) {
      const b = el("span", "r3-year-pill is-cleared", "UPDATED DEC. 2026");
      b.style.background = "#9E4F38";
      b.style.color = "#F2EADA";
      top.append(b);
    }
    card.append(top);

    const peak = el("div", "", "Peak & Milestones: " + era.peakNote + "  ·  " + era.milestones.join(" · "));
    peak.style.fontSize = "13px";
    peak.style.color = "#5A3E2B";
    peak.style.fontFamily = "system-ui,-apple-system,sans-serif";
    peak.style.margin = "4px 0 8px";
    card.append(peak);

    const sum = el("p", "", era.summary);
    sum.style.margin = "0 0 10px";
    sum.style.lineHeight = "1.48";
    sum.style.fontSize = "14px";
    card.append(sum);

    const pills = el("div", "r3-year-pills");
    for (const k of era.keepers) {
      const txt = k.caps !== undefined ? k.name + " (" + k.caps + " caps)" : k.name;
      const p = el("span", "r3-year-pill", k.note ? txt + " — " + k.note : txt);
      pills.append(p);
    }
    card.append(pills);

    if (era.updateNote) {
      const un = el("div", "r3-disclaimer", era.updateNote);
      un.style.marginTop = "8px";
      card.append(un);
    }
    body.append(card);
  }

  const srcBox = el("div", "r3-disclaimer");
  srcBox.append(el("strong", "", "Verified Sources: "));
  srcBox.append(document.createTextNode(ERAS_SOURCES.map((s) => s.label).join("  |  ")));
  body.append(srcBox);
}

function renderModalBody(): void {
  if (!overlayEl) return;
  const tab100 = overlayEl.querySelector<HTMLButtonElement>("[data-r3-tab=top100]");
  const tab15 = overlayEl.querySelector<HTMLButtonElement>("[data-r3-tab=top15]");
  const tabEras = overlayEl.querySelector<HTMLButtonElement>("[data-r3-tab=eras]");
  if (tab100) tab100.classList.toggle("is-active", activeTab === "top100");
  if (tab15) tab15.classList.toggle("is-active", activeTab === "top15");
  if (tabEras) tabEras.classList.toggle("is-active", activeTab === "eras");

  const body = overlayEl.querySelector<HTMLElement>("[data-r3-body]");
  if (!body) return;
  body.innerHTML = "";
  if (activeTab === "top100") renderTop100Tab(body);
  else if (activeTab === "top15") renderTop15Tab(body);
  else renderErasTab(body);
}

function onKeyDown(event: KeyboardEvent): void {
  if (!isOpen) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    closeArchiveRoom3Modal();
    return;
  }
  const tag = (event.target as HTMLElement | null)?.tagName ?? "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (activeTab === "top15" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
    event.preventDefault();
    setActiveYear(getActiveYear() + (event.key === "ArrowRight" ? 1 : -1));
    renderModalBody();
  }
}

export function mountArchiveRoom3Modal(parent: HTMLElement = document.body): void {
  if (overlayEl) return;
  injectStyles();

  const overlay = el("div", "r3-overlay");
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Archive Room 3 — The Top 100 and Top 15 per Year");

  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) closeArchiveRoom3Modal();
  });

  const sheet = el("div", "r3-sheet");
  const head = el("div", "r3-head");
  const tw = el("div", "r3-title-wrap");
  tw.append(
    el("h2", "", "Archive Room 3 — The Top 100 & Top 15 / Year"),
    el("p", "", "Combined Ranking Archive · 100 Keepers (8 Chapters) · Men 1920–2026 & Women 1980–2026"),
  );
  const closeBtn = el("button", "r3-close", "Close (Esc)");
  closeBtn.type = "button";
  closeBtn.setAttribute("data-r3-close", "1");
  closeBtn.addEventListener("click", closeArchiveRoom3Modal);
  head.append(tw, closeBtn);

  const tabs = el("div", "r3-tabs");
  const t100 = el("button", "r3-tab", "Top 100 (8 Chapters)");
  t100.type = "button";
  t100.dataset.r3Tab = "top100";
  t100.addEventListener("click", () => { activeTab = "top100"; renderModalBody(); });

  const t15 = el("button", "r3-tab", "Top 15 / Year");
  t15.type = "button";
  t15.dataset.r3Tab = "top15";
  t15.addEventListener("click", () => { activeTab = "top15"; renderModalBody(); });

  const tEras = el("button", "r3-tab", "USMNT & USWNT Eras (1924–2026)");
  tEras.type = "button";
  tEras.dataset.r3Tab = "eras";
  tEras.addEventListener("click", () => { activeTab = "eras"; renderModalBody(); });
  tabs.append(t100, t15, tEras);

  const body = el("div", "r3-body");
  body.dataset.r3Body = "1";

  sheet.append(head, tabs, body);
  overlay.append(sheet);
  parent.append(overlay);
  overlayEl = overlay;

  window.addEventListener("keydown", onKeyDown);
}

export function openArchiveRoom3Modal(opts: OpenRoom3Options = {}): void {
  if (!overlayEl) mountArchiveRoom3Modal(document.body);
  if (!overlayEl) return;

  if (opts.target === "top15") {
    activeTab = "top15";
  } else if (opts.target === "top100") {
    activeTab = "top100";
  } else if (opts.target === "eras-usmnt") {
    activeTab = "eras";
    activeErasProgram = "usmnt";
  } else if (opts.target === "eras-uswnt") {
    activeTab = "eras";
    activeErasProgram = "uswnt";
  } else if (opts.target === "lectern") {
    // Keep current tab or default to Top 100
    activeTab = activeTab || "top100";
  }

  if (opts.themeId !== undefined) {
    activeTab = "top100";
    filterThemeId = opts.themeId;
    includeCrossTags = true;
    top100Query = "";
    expandedRank = null;
  }
  if (opts.division) activeDivision = opts.division;
  if (opts.year !== undefined) setActiveYear(opts.year);
  if (opts.keeperName) {
    if (activeTab === "top100") {
      top100Query = opts.keeperName;
      const found = findTop100KeeperByName(opts.keeperName);
      expandedRank = found ? found.rank : null;
    } else {
      top15Query = opts.keeperName;
    }
  }

  isOpen = true;
  overlayEl.hidden = false;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch { /* ignore */ }
  }
  renderModalBody();
}

export function closeArchiveRoom3Modal(): void {
  if (!overlayEl) return;
  isOpen = false;
  overlayEl.hidden = true;
}

export function isArchiveRoom3Open(): boolean {
  return isOpen;
}
