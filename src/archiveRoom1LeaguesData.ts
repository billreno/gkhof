/**
 * Archive Room 1 — Division I professional league champion goalkeepers (GKH-390, Billy t1239u).
 *
 * Six leagues: ASL (1921–1933), NASL (1968–1984), MLS (1996–2026), WUSA (2001–2003),
 * WPS (2009–2011), NWSL (2013–2026). Room 1 is the championship room, so each poster lists the
 * goalkeeper of the league champion for every season.
 *
 *  - NASL, MLS, WUSA, WPS, NWSL: the goalkeeper who started the championship final (title game) for
 *    the winning club, from the published final line-ups (Wikipedia match pages) and, for the
 *    women's leagues, src/data/champions.json ("uscl").
 *  - ASL: league titles were decided on the league table (no single title game), so the poster lists
 *    the champion club's most-used goalkeeper that season by games played (StatsCrew ASL rosters and
 *    statistics). Seasons without a documented goalkeeper record are shown as "not documented".
 *  - 1968 NASL: the final line-up is not published; Vic Rouse played 26 of Atlanta's 31 games.
 *  - 1969 NASL: no final was held; Leonel Conde kept goal in the title-clinching 2–0 win over Baltimore.
 *
 * Nothing here is guessed: an undocumented season is listed with keeper = null.
 */

export type Room1LeagueId = "asl" | "nasl" | "mls" | "wusa" | "wps" | "nwsl";

export interface Room1LeagueSeason {
  /** Display season label, e.g. "1921–22" or "1996". */
  season: string;
  club: string;
  /** null = starting goalkeeper not reliably documented. */
  keeper: string | null;
  note?: string;
}

export interface Room1League {
  id: Room1LeagueId;
  abbr: string;
  name: string;
  span: string;
  gender: "men" | "women";
  /** Short description of what the goalkeeper column means for this league. */
  basis: string;
  footnote: string;
  sources: string;
  seasons: readonly Room1LeagueSeason[];
}

const ND = "Starting goalkeeper not documented";

export const ROOM1_D1_LEAGUES: readonly Room1League[] = [
  {
    id: "asl",
    abbr: "ASL",
    name: "American Soccer League",
    span: "1921–1933",
    gender: "men",
    basis: "Champion club's most-used goalkeeper (games played)",
    footnote: "ASL titles were decided by the league table. Goalkeeper = the champion club's most-used keeper that season (StatsCrew games played). Later seasons have no surviving goalkeeper records.",
    sources: "Wikipedia ASL champions list · RSSSF ASL I standings · StatsCrew ASL I rosters & statistics",
    seasons: [
      { season: "1921–22", club: "Philadelphia F.C.", keeper: "Findlay Kerr", note: "18 games (William Forrest 13, Billy Highfield 5)" },
      { season: "1922–23", club: "J&P Coats", keeper: "Tommy Schofield", note: "25 games" },
      { season: "1923–24", club: "Fall River F.C.", keeper: "Findlay Kerr", note: "27 games" },
      { season: "1924–25", club: "Fall River Marksmen", keeper: "Findlay Kerr", note: "42 games" },
      { season: "1925–26", club: "Fall River Marksmen", keeper: "Findlay Kerr", note: "29 games (Tommy Blair 17)" },
      { season: "1926–27", club: "Bethlehem Steel", keeper: "Dave Edwards", note: "39 games" },
      { season: "1927–28", club: "Boston Soccer Club", keeper: "Jack Davidson", note: "32 games (Dave Solloway 19)" },
      { season: "1928–29", club: "Fall River Marksmen", keeper: "Bill Harper", note: "50 games" },
      { season: "Fall 1929", club: "Fall River Marksmen", keeper: "Johnny Reder", note: "12 games (Jimmy Douglas 8)" },
      { season: "1930", club: "Fall River Marksmen", keeper: "Johnny Reder", note: "22 games (Jock Brown 12)" },
      { season: "1931", club: "New York Giants", keeper: null, note: ND + " (recorded games: Jock Brown 9, Johnny Pentland 7)" },
      { season: "1932", club: "New Bedford Whalers", keeper: null, note: ND + "; season record incomplete" },
      { season: "1932–33", club: "Fall River (fall) · Brookhattan (spring)", keeper: null, note: ND + "; split-season champions" },
    ],
  },
  {
    id: "nasl",
    abbr: "NASL",
    name: "North American Soccer League",
    span: "1968–1984",
    gender: "men",
    basis: "Goalkeeper who started the championship final",
    footnote: "Goalkeeper = starter in the NASL championship final for the winning club. 1968–70 and 1984 were two-leg or series finals; 1969 had no final.",
    sources: "Wikipedia NASL Final / Soccer Bowl match line-ups · StatsCrew 1968 Atlanta Chiefs · Sporting Kansas City (1969)",
    seasons: [
      { season: "1968", club: "Atlanta Chiefs", keeper: "Vic Rouse", note: "Final line-up not published; Rouse played 26 of 31 games" },
      { season: "1969", club: "Kansas City Spurs", keeper: "Leonel Conde", note: "No final held; Conde in goal for the title-clinching 2–0 win over Baltimore" },
      { season: "1970", club: "Rochester Lancers", keeper: "Claude Campos / Lincoln Phillips", note: "Two-leg final: Campos started the 1st leg, Phillips (player-coach) the 2nd" },
      { season: "1971", club: "Dallas Tornado", keeper: "Mirko Stojanović" },
      { season: "1972", club: "New York Cosmos", keeper: "Richard Blackmore" },
      { season: "1973", club: "Philadelphia Atoms", keeper: "Bob Rigby" },
      { season: "1974", club: "Los Angeles Aztecs", keeper: "Blas Sánchez" },
      { season: "1975", club: "Tampa Bay Rowdies", keeper: "Paul Hammond" },
      { season: "1976", club: "Toronto Metros-Croatia", keeper: "Željko Bilecki" },
      { season: "1977", club: "New York Cosmos", keeper: "Shep Messing" },
      { season: "1978", club: "New York Cosmos", keeper: "Jack Brand" },
      { season: "1979", club: "Vancouver Whitecaps", keeper: "Phil Parkes" },
      { season: "1980", club: "New York Cosmos", keeper: "Hubert Birkenmeier" },
      { season: "1981", club: "Chicago Sting", keeper: "Dieter Ferner" },
      { season: "1982", club: "New York Cosmos", keeper: "Hubert Birkenmeier" },
      { season: "1983", club: "Tulsa Roughnecks", keeper: "Winston DuBose" },
      { season: "1984", club: "Chicago Sting", keeper: "Victor Nogueira", note: "Best-of-three series; Nogueira started both games" },
    ],
  },
  {
    id: "mls",
    abbr: "MLS",
    name: "Major League Soccer",
    span: "1996–2026",
    gender: "men",
    basis: "Goalkeeper who started MLS Cup for the champion",
    footnote: "Goalkeeper = starter in MLS Cup for the winning club (Wikipedia MLS Cup line-ups). 2022: Maxime Crépeau started and was sent off in extra time; John McCarthy came on.",
    sources: "Wikipedia MLS Cup match line-ups, 1996–2026",
    seasons: [
      { season: "1996", club: "D.C. United", keeper: "Mark Simpson" },
      { season: "1997", club: "D.C. United", keeper: "Scott Garlick" },
      { season: "1998", club: "Chicago Fire", keeper: "Zach Thornton" },
      { season: "1999", club: "D.C. United", keeper: "Tom Presthus" },
      { season: "2000", club: "Kansas City Wizards", keeper: "Tony Meola" },
      { season: "2001", club: "San Jose Earthquakes", keeper: "Joe Cannon" },
      { season: "2002", club: "LA Galaxy", keeper: "Kevin Hartman" },
      { season: "2003", club: "San Jose Earthquakes", keeper: "Pat Onstad" },
      { season: "2004", club: "D.C. United", keeper: "Nick Rimando" },
      { season: "2005", club: "LA Galaxy", keeper: "Kevin Hartman" },
      { season: "2006", club: "Houston Dynamo", keeper: "Pat Onstad" },
      { season: "2007", club: "Houston Dynamo", keeper: "Pat Onstad" },
      { season: "2008", club: "Columbus Crew", keeper: "Will Hesmer" },
      { season: "2009", club: "Real Salt Lake", keeper: "Nick Rimando" },
      { season: "2010", club: "Colorado Rapids", keeper: "Matt Pickens" },
      { season: "2011", club: "LA Galaxy", keeper: "Josh Saunders" },
      { season: "2012", club: "LA Galaxy", keeper: "Josh Saunders" },
      { season: "2013", club: "Sporting Kansas City", keeper: "Jimmy Nielsen" },
      { season: "2014", club: "LA Galaxy", keeper: "Jaime Penedo" },
      { season: "2015", club: "Portland Timbers", keeper: "Adam Larsen Kwarasey" },
      { season: "2016", club: "Seattle Sounders FC", keeper: "Stefan Frei" },
      { season: "2017", club: "Toronto FC", keeper: "Alex Bono" },
      { season: "2018", club: "Atlanta United FC", keeper: "Brad Guzan" },
      { season: "2019", club: "Seattle Sounders FC", keeper: "Stefan Frei" },
      { season: "2020", club: "Columbus Crew", keeper: "Eloy Room" },
      { season: "2021", club: "New York City FC", keeper: "Sean Johnson" },
      { season: "2022", club: "Los Angeles FC", keeper: "Maxime Crépeau", note: "Started; sent off 116', John McCarthy on" },
      { season: "2023", club: "Columbus Crew", keeper: "Patrick Schulte" },
      { season: "2024", club: "LA Galaxy", keeper: "John McCarthy" },
      { season: "2025", club: "Inter Miami CF", keeper: "Rocco Ríos Novo" },
      { season: "2026", club: "Vancouver Whitecaps FC", keeper: "Yohei Takaoka" },
    ],
  },
  {
    id: "wusa",
    abbr: "WUSA",
    name: "Women's United Soccer Association",
    span: "2001–2003",
    gender: "women",
    basis: "Goalkeeper who started the Founders Cup for the champion",
    footnote: "Goalkeeper = starter in the WUSA Founders Cup final for the winning club.",
    sources: "champions.json (U.S. pro league champions) · Wikipedia WUSA Founders Cup",
    seasons: [
      { season: "2001", club: "Bay Area CyberRays", keeper: "LaKeysia Beene" },
      { season: "2002", club: "Carolina Courage", keeper: "Kristin Luckenbill" },
      { season: "2003", club: "Washington Freedom", keeper: "Siri Mullinix" },
    ],
  },
  {
    id: "wps",
    abbr: "WPS",
    name: "Women's Professional Soccer",
    span: "2009–2011",
    gender: "women",
    basis: "Goalkeeper who started the WPS Championship for the champion",
    footnote: "Goalkeeper = starter in the WPS Championship final for the winning club.",
    sources: "champions.json (U.S. pro league champions)",
    seasons: [
      { season: "2009", club: "Sky Blue FC", keeper: "Jenni Branam" },
      { season: "2010", club: "FC Gold Pride", keeper: "Nicole Barnhart" },
      { season: "2011", club: "Western New York Flash", keeper: "Ashlyn Harris" },
    ],
  },
  {
    id: "nwsl",
    abbr: "NWSL",
    name: "National Women's Soccer League",
    span: "2013–2026",
    gender: "women",
    basis: "Goalkeeper who started the NWSL Championship for the champion",
    footnote: "Goalkeeper = starter in the NWSL Championship for the winning club. 2020: no championship (COVID-19).",
    sources: "champions.json (U.S. pro league champions) · Wikipedia NWSL Championship",
    seasons: [
      { season: "2013", club: "Portland Thorns FC", keeper: "Karina LeBlanc" },
      { season: "2014", club: "FC Kansas City", keeper: "Nicole Barnhart" },
      { season: "2015", club: "FC Kansas City", keeper: "Nicole Barnhart" },
      { season: "2016", club: "Western New York Flash", keeper: "Sabrina D'Angelo" },
      { season: "2017", club: "Portland Thorns FC", keeper: "Adrianna Franch" },
      { season: "2018", club: "North Carolina Courage", keeper: "Katelyn Rowland" },
      { season: "2019", club: "North Carolina Courage", keeper: "Stephanie Labbé" },
      { season: "2020", club: "No championship", keeper: null, note: "No championship held (COVID-19)" },
      { season: "2021", club: "Washington Spirit", keeper: "Aubrey Kingsbury (née Bledsoe)" },
      { season: "2022", club: "Portland Thorns FC", keeper: "Bella Bixby (née Geist)" },
      { season: "2023", club: "NJ/NY Gotham FC", keeper: "Mandy McGlynn" },
      { season: "2024", club: "Orlando Pride", keeper: "Anna Moorhouse" },
      { season: "2025", club: "Gotham FC", keeper: "Ann-Katrin Berger" },
      { season: "2026", club: "Kansas City Current", keeper: "Lorena" },
    ],
  },
];

export function room1LeagueById(id: string): Room1League | undefined {
  return ROOM1_D1_LEAGUES.find((l) => l.id === id);
}
