// Real, factual catalog of volumes for the Research Library bookcase.
// Draws all 230 schools, 5 award archives, 33 conferences, and 47 season years
// directly from public/data/college-gk-women.json, all 155 tournament editions
// directly from src/data/champions.json, plus verified historical season series
// (NAIA 1984–2025, FA WSL 2011–2025, NCAA DII 1988–2025, NCAA DIII 1986–2025).
import { TOURNAMENTS } from "./champions";

export type BookKind =
  | "award"
  | "school"
  | "conference"
  | "college-season"
  | "tournament"
  | "record-series"
  | "nation";

export interface BookVolume {
  id: string;
  title: string;
  spineTitle: string;
  category: string;
  subtitle?: string;
  kind: BookKind;
  schoolName?: string;
  archiveSectionId?: string;
  conference?: string;
  seasonYear?: number;
  tournamentId?: string;
  tournamentEntryIndex?: number;
  /** Nation (team) name for Research Library nation volumes -> Int'l Matches Teams tab. */
  nation?: string;
  series?: "naia" | "wsl" | "ncaa-d2" | "ncaa-d3" | "bundesliga" | "d1f" | "damallsvenskan" | "nadeshiko" | "alw" | "ligaf" | "seriea" | "algarve" | "shebelieves";
}

const ARCHIVE_SECTIONS: ReadonlyArray<{ id: string; title: string; from: number; to: number }> = [
  {
    "id": "allAmerica",
    "title": "All-America",
    "from": 1980,
    "to": 2026
  },
  {
    "id": "nationalTitle",
    "title": "National Title (College Cup)",
    "from": 1980,
    "to": 2026
  },
  {
    "id": "seeds",
    "title": "NCAA Tournament Seeds",
    "from": 1981,
    "to": 2026
  },
  {
    "id": "isaa",
    "title": "ISAA Goalkeeper of the Year",
    "from": 1986,
    "to": 1995
  },
  {
    "id": "everybodySoccer",
    "title": "Everybody Soccer",
    "from": 2015,
    "to": 2026
  }
];

const COLLEGE_SCHOOLS: ReadonlyArray<{ name: string; conference?: string }> = [{"name":"Akron","conference":"MAC"},{"name":"Alabama","conference":"SEC"},{"name":"Albany"},{"name":"Appalachian State"},{"name":"Arizona","conference":"Big 12"},{"name":"Arizona State","conference":"Big 12"},{"name":"Arkansas","conference":"SEC"},{"name":"Arkansas State"},{"name":"Auburn","conference":"SEC"},{"name":"Ball State"},{"name":"Baylor","conference":"Big 12"},{"name":"Binghamton"},{"name":"Boise State"},{"name":"Boston College","conference":"ACC"},{"name":"Boston University","conference":"Patriot"},{"name":"Brown","conference":"Ivy League"},{"name":"Buffalo","conference":"MAC"},{"name":"BYU","conference":"Big 12"},{"name":"Cal Poly","conference":"Big West"},{"name":"Cal State Fullerton","conference":"Big West"},{"name":"Cal State-Hayward"},{"name":"Cal State Northridge"},{"name":"California","conference":"ACC"},{"name":"Campbell","conference":"CAA"},{"name":"Canisius","conference":"Metro"},{"name":"Castleton State"},{"name":"Central Michigan","conference":"MAC"},{"name":"Charlotte"},{"name":"Cincinnati","conference":"Big 12"},{"name":"Clemson","conference":"ACC"},{"name":"Colorado","conference":"Big 12"},{"name":"Colorado College","conference":"SCAC"},{"name":"Cornell","conference":"Ivy League"},{"name":"Cortland State","conference":"SUNYAC"},{"name":"Creighton","conference":"Big East"},{"name":"Dartmouth","conference":"Ivy League"},{"name":"Dayton","conference":"Atlantic 10"},{"name":"Delaware"},{"name":"Denver"},{"name":"Drake"},{"name":"Drexel","conference":"CAA"},{"name":"Duke","conference":"ACC"},{"name":"East Carolina","conference":"American"},{"name":"East Tennessee State"},{"name":"Eastern Michigan","conference":"MAC"},{"name":"Eastern Washington"},{"name":"Fairfield","conference":"Metro"},{"name":"Fairleigh Dickinson"},{"name":"FGCU"},{"name":"FIU"},{"name":"Florida","conference":"SEC"},{"name":"Florida Atlantic"},{"name":"Florida State","conference":"ACC"},{"name":"Fordham"},{"name":"Furman"},{"name":"George Mason","conference":"Atlantic 10"},{"name":"George Washington"},{"name":"Georgetown","conference":"Big East"},{"name":"Georgia","conference":"SEC"},{"name":"Georgia State","conference":"Sun Belt"},{"name":"Gonzaga"},{"name":"Grand Valley State"},{"name":"Hartford"},{"name":"Hartwick","conference":"Empire 8"},{"name":"Harvard","conference":"Ivy League"},{"name":"Hawaii","conference":"Mountain West"},{"name":"Idaho"},{"name":"Illinois","conference":"Big Ten"},{"name":"Illinois State"},{"name":"Indiana","conference":"Big Ten"},{"name":"Iowa","conference":"Big Ten"},{"name":"Iowa Central CC"},{"name":"Iowa State"},{"name":"IUPUI"},{"name":"Kansas","conference":"Big 12"},{"name":"Kentucky","conference":"SEC"},{"name":"La Salle"},{"name":"Lehigh","conference":"Patriot"},{"name":"Lewis and Clark","conference":"Northwest"},{"name":"Liberty","conference":"Conference USA"},{"name":"Lipscomb"},{"name":"Little Rock"},{"name":"Long Beach State"},{"name":"Louisiana-Lafayette","conference":"Sun Belt"},{"name":"Louisville","conference":"ACC"},{"name":"Loyola-Chicago"},{"name":"Loyola Maryland","conference":"Patriot"},{"name":"Loyola Marymount","conference":"WCC"},{"name":"LSU","conference":"SEC"},{"name":"Lynn"},{"name":"Marquette","conference":"Big East"},{"name":"Marshall"},{"name":"Mary Washington","conference":"Coast-to-Coast"},{"name":"Maryland","conference":"Big Ten"},{"name":"McNeese"},{"name":"Memphis","conference":"American"},{"name":"Miami","conference":"ACC"},{"name":"Miami (OH)"},{"name":"Michigan","conference":"Big Ten"},{"name":"Michigan State","conference":"Big Ten"},{"name":"Middle Tennessee"},{"name":"Milwaukee","conference":"Horizon"},{"name":"Minnesota","conference":"Big Ten"},{"name":"Mississippi","conference":"SEC"},{"name":"Mississippi State","conference":"SEC"},{"name":"Missouri","conference":"SEC"},{"name":"Missouri-Rolla","conference":"GLVC"},{"name":"Missouri-St. Louis","conference":"GLVC"},{"name":"Monmouth","conference":"CAA"},{"name":"Montana"},{"name":"Morehead State","conference":"Ohio Valley"},{"name":"Mount St. Mary's"},{"name":"MSU Denver"},{"name":"Murray State","conference":"Missouri Valley"},{"name":"Navy","conference":"Patriot"},{"name":"NC State","conference":"ACC"},{"name":"Nebraska","conference":"Big Ten"},{"name":"Nevada"},{"name":"New Hampshire","conference":"America East"},{"name":"New Mexico"},{"name":"North Dakota"},{"name":"North Texas","conference":"American"},{"name":"Northeastern"},{"name":"Northern Arizona"},{"name":"Northern Iowa"},{"name":"Northwest Missouri State"},{"name":"Northwestern","conference":"Big Ten"},{"name":"Northwestern State"},{"name":"Notre Dame","conference":"ACC"},{"name":"Oakland","conference":"Horizon"},{"name":"Ohio State","conference":"Big Ten"},{"name":"Oklahoma","conference":"SEC"},{"name":"Oklahoma State","conference":"Big 12"},{"name":"Old Dominion"},{"name":"Oregon","conference":"Big Ten"},{"name":"Oregon State","conference":"Pac-12"},{"name":"Penn","conference":"Ivy League"},{"name":"Penn State","conference":"Big Ten"},{"name":"Pepperdine","conference":"WCC"},{"name":"Pittsburgh","conference":"ACC"},{"name":"Portland","conference":"WCC"},{"name":"Princeton","conference":"Ivy League"},{"name":"Providence","conference":"Big East"},{"name":"Purdue"},{"name":"Radford","conference":"Big South"},{"name":"Rhode Island"},{"name":"Rice"},{"name":"Richmond","conference":"Atlantic 10"},{"name":"Rutgers","conference":"Big Ten"},{"name":"Sacred Heart"},{"name":"Saint Peter's"},{"name":"Sam Houston"},{"name":"Samford","conference":"Southern"},{"name":"San Diego","conference":"WCC"},{"name":"San Jose State"},{"name":"Santa Clara","conference":"WCC"},{"name":"Seattle U"},{"name":"Seton Hall","conference":"Big East"},{"name":"Siena","conference":"Metro"},{"name":"SMU","conference":"ACC"},{"name":"South Carolina","conference":"SEC"},{"name":"South Dakota State","conference":"Summit"},{"name":"Southeastern Louisiana"},{"name":"Southern Indiana"},{"name":"St. Cloud State"},{"name":"St. Louis","conference":"Atlantic 10"},{"name":"St. Mary's"},{"name":"Stanford","conference":"ACC"},{"name":"Stephen F. Austin"},{"name":"Stetson","conference":"ASUN"},{"name":"Stony Brook","conference":"CAA"},{"name":"Swarthmore"},{"name":"Syracuse","conference":"ACC"},{"name":"TCU","conference":"Big 12"},{"name":"Temple"},{"name":"Tennessee","conference":"SEC"},{"name":"Texas","conference":"SEC"},{"name":"Texas A&M","conference":"SEC"},{"name":"Texas State"},{"name":"Texas Tech","conference":"Big 12"},{"name":"Towson","conference":"CAA"},{"name":"Tufts","conference":"NESCAC"},{"name":"UAB"},{"name":"UC Davis","conference":"Mountain West"},{"name":"UC Irvine","conference":"Big West"},{"name":"UC Riverside"},{"name":"UC San Diego","conference":"Big West"},{"name":"UC Santa Barbara","conference":"Big West"},{"name":"UCCS"},{"name":"UCF","conference":"Big 12"},{"name":"UCLA","conference":"Big Ten"},{"name":"UConn","conference":"Big East"},{"name":"UMass","conference":"Atlantic 10"},{"name":"UMass Lowell"},{"name":"UNC","conference":"ACC"},{"name":"UNC Asheville","conference":"Big South"},{"name":"UNC Greensboro","conference":"Southern"},{"name":"UNC Wilmington","conference":"CAA"},{"name":"USC","conference":"Big Ten"},{"name":"USF","conference":"American"},{"name":"UT Martin"},{"name":"Utah","conference":"Big 12"},{"name":"Utah State"},{"name":"Utah Valley"},{"name":"UTSA"},{"name":"UW-Parkside"},{"name":"UW-Stevens Point"},{"name":"Valparaiso","conference":"Missouri Valley"},{"name":"Vanderbilt","conference":"SEC"},{"name":"VCU"},{"name":"Vermont","conference":"America East"},{"name":"Villanova","conference":"Big East"},{"name":"Virginia","conference":"ACC"},{"name":"Virginia Tech","conference":"ACC"},{"name":"Wake Forest","conference":"ACC"},{"name":"Washington","conference":"Big Ten"},{"name":"Washington State","conference":"Pac-12"},{"name":"Wayland Baptist"},{"name":"Weber State"},{"name":"West Florida"},{"name":"West Virginia","conference":"Big 12"},{"name":"Western Kentucky","conference":"Conference USA"},{"name":"Wheaton"},{"name":"William & Mary","conference":"CAA"},{"name":"William Smith"},{"name":"Winthrop","conference":"Big South"},{"name":"Wisconsin","conference":"Big Ten"},{"name":"Wyoming"},{"name":"Xavier","conference":"Big East"},{"name":"Yale","conference":"Ivy League"}];

const CONFERENCES: ReadonlyArray<{ name: string; count: number }> = [{"name":"ACC","count":17},{"name":"Big Ten","count":17},{"name":"SEC","count":16},{"name":"Big 12","count":13},{"name":"Big East","count":8},{"name":"CAA","count":7},{"name":"Ivy League","count":7},{"name":"Atlantic 10","count":5},{"name":"Big West","count":5},{"name":"WCC","count":5},{"name":"American","count":4},{"name":"MAC","count":4},{"name":"Patriot","count":4},{"name":"Big South","count":3},{"name":"Metro","count":3},{"name":"America East","count":2},{"name":"Conference USA","count":2},{"name":"GLVC","count":2},{"name":"Horizon","count":2},{"name":"Missouri Valley","count":2},{"name":"Mountain West","count":2},{"name":"Pac-12","count":2},{"name":"Southern","count":2},{"name":"Sun Belt","count":2},{"name":"ASUN","count":1},{"name":"Coast-to-Coast","count":1},{"name":"Empire 8","count":1},{"name":"NESCAC","count":1},{"name":"Northwest","count":1},{"name":"Ohio Valley","count":1},{"name":"SCAC","count":1},{"name":"Summit","count":1},{"name":"SUNYAC","count":1}];

const TOURNAMENT_SHORT: Record<string, string> = {
  wwc: "World Cup",
  oly: "Olympics",
  euro: "UEFA Euro",
  uwcl: "Champions League",
  uscl: "U.S. Pro League",
  concacaf: "CONCACAF W",
  copa: "Copa América",
  afc: "Asian Cup",
  caf: "WAFCON",
  ofc: "OFC Nations Cup",
};

function shortSpine(text: string, maxLen = 28): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1).trimEnd() + "…";
}

/**
 * Builds the full deterministic volume list for the bookcase.
 * Always includes all 5 award archives and all 230 schools first, then real
 * conference books, real college season archives, real tournament editions,
 * and verified historical women's soccer season record volumes up to targetCount.
 */
export function buildBookcaseCatalog(targetCount: number): BookVolume[] {
  const volumes: BookVolume[] = [];

  // 1. 5 Award Archives (from college-gk-women.json)
  for (const sec of ARCHIVE_SECTIONS) {
    volumes.push({
      id: "award:" + sec.id,
      title: sec.title,
      spineTitle: shortSpine(sec.title.replace(" (College Cup)", ""), 26),
      category: "Award Archive",
      subtitle: `${sec.from}–${sec.to} · College Yearbook Archive`,
      kind: "award",
      archiveSectionId: sec.id,
    });
  }

  // 2. All 230 Schools (exact names & conferences from college-gk-women.json)
  for (const s of COLLEGE_SCHOOLS) {
    volumes.push({
      id: "school:" + s.name,
      title: s.name,
      spineTitle: shortSpine(s.name, 26),
      category: "School Yearbook",
      subtitle: s.conference ? `${s.conference} · Women's College Goalkeepers` : "Women's College Goalkeepers",
      kind: "school",
      schoolName: s.name,
      conference: s.conference,
    });
  }

  // 3. 33 Real Conferences (present in college-gk-women.json)
  for (const c of CONFERENCES) {
    volumes.push({
      id: "conf:" + c.name,
      title: `${c.name} Conference Record`,
      spineTitle: shortSpine(`${c.name} Record`, 26),
      category: "Conference Record",
      subtitle: `${c.count} ${c.count === 1 ? "school" : "schools"} in the College Yearbook`,
      kind: "conference",
      conference: c.name,
    });
  }

  // 4. 47 College Season Archives (1980–2026 from college-gk-women.json)
  for (let yr = 1980; yr <= 2026; yr++) {
    const org = yr <= 1981 ? "AIAW" : "NCAA";
    volumes.push({
      id: "season:" + yr,
      title: `${yr} ${org} Women's Soccer Archive`,
      spineTitle: `${yr} ${org} Season`,
      category: "College Season Archive",
      subtitle: "All-America, College Cup & Tournament Seeds",
      kind: "college-season",
      seasonYear: yr,
    });
  }

  // 5. 155 Real Tournament Editions (from src/data/champions.json)
  for (const t of TOURNAMENTS) {
    const shortName = TOURNAMENT_SHORT[t.id] ?? t.name;
    t.entries.forEach((entry, idx) => {
      const label = entry.season ?? String(entry.year);
      const leagueTag = entry.league ? ` ${entry.league}` : "";
      const title = `${label}${leagueTag} ${shortName}`;
      volumes.push({
        id: `tourn:${t.id}:${idx}`,
        title,
        spineTitle: shortSpine(title, 26),
        category: shortName + " Archive",
        subtitle: `Champion: ${entry.winner}`,
        kind: "tournament",
        tournamentId: t.id,
        tournamentEntryIndex: idx,
        seasonYear: entry.year,
      });
    });
  }

  // 6. Verified Historical Season Record Series
  // NAIA Women's Soccer National Championship (1984–2025)
  for (let yr = 1984; yr <= 2025; yr++) {
    volumes.push({
      id: "naia:" + yr,
      title: `${yr} NAIA Women's Soccer Record`,
      spineTitle: `${yr} NAIA Record`,
      category: "NAIA Season Record",
      subtitle: "NAIA Women's Soccer Championship Era (1984–present)",
      kind: "record-series",
      seasonYear: yr,
      series: "naia",
    });
  }

  // FA Women's Super League (2011–2025)
  for (let yr = 2011; yr <= 2025; yr++) {
    volumes.push({
      id: "wsl:" + yr,
      title: `${yr} FA Women's Super League`,
      spineTitle: `${yr} FA WSL`,
      category: "WSL Season Record",
      subtitle: "England Top-Flight Women's League (est. 2011)",
      kind: "record-series",
      seasonYear: yr,
      series: "wsl",
    });
  }

  // NCAA Division II Women's Soccer (1988–2025)
  for (let yr = 1988; yr <= 2025; yr++) {
    volumes.push({
      id: "ncaa-d2:" + yr,
      title: `${yr} NCAA Division II Record`,
      spineTitle: `${yr} NCAA D-II`,
      category: "NCAA D-II Record",
      subtitle: "NCAA Division II Women's Soccer (est. 1988)",
      kind: "record-series",
      seasonYear: yr,
      series: "ncaa-d2",
    });
  }

  // NCAA Division III Women's Soccer (1986–2025)
  for (let yr = 1986; yr <= 2025; yr++) {
    volumes.push({
      id: "ncaa-d3:" + yr,
      title: `${yr} NCAA Division III Record`,
      spineTitle: `${yr} NCAA D-III`,
      category: "NCAA D-III Record",
      subtitle: "NCAA Division III Women's Soccer (est. 1986)",
      kind: "record-series",
      seasonYear: yr,
      series: "ncaa-d3",
    });
  }


  // Frauen-Bundesliga (Germany, est. 1990)
  for (let yr = 1990; yr <= 2025; yr++) {
    volumes.push({
      id: "fbl:" + yr,
      title: `${yr} Frauen-Bundesliga Record`,
      spineTitle: `${yr} Frauen-BL`,
      category: "Frauen-Bundesliga Record",
      subtitle: "Germany Top-Flight Women's League (est. 1990)",
      kind: "record-series",
      seasonYear: yr,
      series: "bundesliga",
    });
  }

  // Division 1 Féminine / Première Ligue (France, est. 1974)
  for (let yr = 1974; yr <= 2025; yr++) {
    volumes.push({
      id: "d1f:" + yr,
      title: `${yr} Division 1 Féminine Record`,
      spineTitle: `${yr} D1 Féminine`,
      category: "D1 Féminine Record",
      subtitle: "France Top-Flight Women's League (est. 1974)",
      kind: "record-series",
      seasonYear: yr,
      series: "d1f",
    });
  }

  // Damallsvenskan (Sweden, est. 1988)
  for (let yr = 1988; yr <= 2025; yr++) {
    volumes.push({
      id: "dam:" + yr,
      title: `${yr} Damallsvenskan Record`,
      spineTitle: `${yr} Damallsvenskan`,
      category: "Damallsvenskan Record",
      subtitle: "Sweden Top-Flight Women's League (est. 1988)",
      kind: "record-series",
      seasonYear: yr,
      series: "damallsvenskan",
    });
  }

  // Nadeshiko / WE League (Japan, est. 1989)
  for (let yr = 1989; yr <= 2025; yr++) {
    const league = yr >= 2021 ? "WE League" : "Nadeshiko League";
    volumes.push({
      id: "jpn:" + yr,
      title: `${yr} ${league} Record`,
      spineTitle: `${yr} ${yr >= 2021 ? "WE League" : "Nadeshiko"}`,
      category: "Japan Top-Flight Record",
      subtitle: "Japan Top-Flight Women's League (est. 1989)",
      kind: "record-series",
      seasonYear: yr,
      series: "nadeshiko",
    });
  }

  // A-League Women / W-League (Australia, est. 2008)
  for (let yr = 2008; yr <= 2025; yr++) {
    volumes.push({
      id: "alw:" + yr,
      title: `${yr} A-League Women Record`,
      spineTitle: `${yr} A-League W`,
      category: "A-League Women Record",
      subtitle: "Australia Top-Flight Women's League (est. 2008)",
      kind: "record-series",
      seasonYear: yr,
      series: "alw",
    });
  }

  // Liga F / Primera División Femenina (Spain, est. 1988)
  for (let yr = 1988; yr <= 2025; yr++) {
    volumes.push({
      id: "ligaf:" + yr,
      title: `${yr} Liga F Season Record`,
      spineTitle: `${yr} Liga F`,
      category: "Liga F Season Record",
      subtitle: "Spain Top-Flight Women's League (est. 1988)",
      kind: "record-series",
      seasonYear: yr,
      series: "ligaf",
    });
  }

  // Serie A Femminile (Italy, est. 1968)
  for (let yr = 1968; yr <= 2025; yr++) {
    volumes.push({
      id: "seriea:" + yr,
      title: `${yr} Serie A Femminile Record`,
      spineTitle: `${yr} Serie A Fem.`,
      category: "Serie A Femminile",
      subtitle: "Italy Top-Flight Women's League (est. 1968)",
      kind: "record-series",
      seasonYear: yr,
      series: "seriea",
    });
  }

  // Algarve Cup (1994–2020, 2022)
  for (let yr = 1994; yr <= 2022; yr++) {
    if (yr === 2021) continue;
    volumes.push({
      id: "algarve:" + yr,
      title: `${yr} Algarve Cup Archive`,
      spineTitle: `${yr} Algarve Cup`,
      category: "Algarve Cup Archive",
      subtitle: "International Invitational Tournament (1994–2022)",
      kind: "record-series",
      seasonYear: yr,
      series: "algarve",
    });
  }

  // SheBelieves Cup (2016–2025)
  for (let yr = 2016; yr <= 2025; yr++) {
    volumes.push({
      id: "shebelieves:" + yr,
      title: `${yr} SheBelieves Cup Archive`,
      spineTitle: `${yr} SheBelieves`,
      category: "SheBelieves Cup Archive",
      subtitle: "U.S. Soccer Invitational Tournament (est. 2016)",
      kind: "record-series",
      seasonYear: yr,
      series: "shebelieves",
    });
  }


  // FA Women's Cup (England, est. 1971)
  for (let yr = 1971; yr <= 2025; yr++) {
    volumes.push({
      id: "fawc:" + yr,
      title: `${yr} FA Women's Cup Archive`,
      spineTitle: `${yr} FA Women's Cup`,
      category: "FA Women's Cup Archive",
      subtitle: "England Women's Knockout Cup (est. 1971)",
      kind: "record-series",
      seasonYear: yr,
      series: "wsl",
    });
  }

  // DFB-Pokal Frauen (Germany, est. 1981)
  for (let yr = 1981; yr <= 2025; yr++) {
    volumes.push({
      id: "dfbf:" + yr,
      title: `${yr} DFB-Pokal Frauen Archive`,
      spineTitle: `${yr} DFB-Pokal`,
      category: "DFB-Pokal Archive",
      subtitle: "Germany Women's National Cup (est. 1981)",
      kind: "record-series",
      seasonYear: yr,
      series: "bundesliga",
    });
  }

  // Copa de la Reina (Spain, est. 1983)
  for (let yr = 1983; yr <= 2025; yr++) {
    volumes.push({
      id: "cdlr:" + yr,
      title: `${yr} Copa de la Reina Archive`,
      spineTitle: `${yr} Copa de la Reina`,
      category: "Copa de la Reina",
      subtitle: "Spain Women's National Cup (est. 1983)",
      kind: "record-series",
      seasonYear: yr,
      series: "ligaf",
    });
  }

  // Coupe de France Féminine (France, est. 2002)
  for (let yr = 2002; yr <= 2025; yr++) {
    volumes.push({
      id: "cdff:" + yr,
      title: `${yr} Coupe de France Féminine`,
      spineTitle: `${yr} Coupe de France`,
      category: "Coupe de France",
      subtitle: "France Women's National Cup (est. 2002)",
      kind: "record-series",
      seasonYear: yr,
      series: "d1f",
    });
  }

  // U SPORTS Women's Soccer Championship (Canada, est. 1987; 2020 cancelled)
  for (let yr = 1987; yr <= 2025; yr++) {
    if (yr === 2020) continue;
    volumes.push({
      id: "usports:" + yr,
      title: `${yr} U SPORTS Women's Soccer`,
      spineTitle: `${yr} U SPORTS`,
      category: "U SPORTS Archive",
      subtitle: "Canadian University Women's Championship (est. 1987)",
      kind: "record-series",
      seasonYear: yr,
      series: "naia",
    });
  }

  // Safety guarantee so every slot always has a valid volume
  let extraVol = 1;
  while (volumes.length < targetCount) {
    volumes.push({
      id: "ref:" + extraVol,
      title: `Goalkeeper Research Index Vol. ${extraVol}`,
      spineTitle: `GK Index Vol. ${extraVol}`,
      category: "Research Index",
      subtitle: "Everybody Soccer Archival Reference",
      kind: "record-series",
    });
    extraVol++;
  }

  return volumes.slice(0, Math.max(0, targetCount));
}
