/**
 * Verified historical tournament records for Archive Room 1 ("The Big Tournament"):
 * - Men's U.S. Open Cup (1914–2026, 111 editions; verified final goalkeepers 2010–2026)
 * - USASA National Women's Open (1996–2016, 21 editions)
 * - USASA National Women's Amateur Cup (1980–2026, 35 documented editions; not held 2009–2012)
 *
 * Sources: USASA historical summaries, U.S. Soccer / Wikipedia List of U.S. Open Cup finals &
 * match reports, and TheCup.us. Unverified historical goalkeepers are explicitly null ("—").
 */

export interface UsocChampionRecord {
  year: number;
  season: string;
  winner: string;
  goalkeeper: string | null;
  runnerUp: string | null;
  runnerUpGoalkeeper: string | null;
  score: string | null;
}

export interface UsasaOpenRecord {
  year: number;
  winner: string;
  goalkeeper: string | null;
  runnerUp: string | null;
  score: string | null;
  semifinalists?: readonly string[];
  formatNote?: string;
}

export interface UsasaAmateurRecord {
  year: number;
  winner: string;
  state?: string;
  era: "Pre-Open Era" | "Open Era" | "Modern Revival";
  goalkeeper: string | null;
  note?: string;
}

export const ROOM1_USOC_CHAMPIONS: readonly UsocChampionRecord[] = [
  {
    "year": 1914,
    "season": "1913–14",
    "winner": "Brooklyn Field Club",
    "goalkeeper": null,
    "runnerUp": "Brooklyn Celtic",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1915,
    "season": "1914–15",
    "winner": "Bethlehem Steel",
    "goalkeeper": null,
    "runnerUp": "Brooklyn Celtic",
    "runnerUpGoalkeeper": null,
    "score": "3–1"
  },
  {
    "year": 1916,
    "season": "1915–16",
    "winner": "Bethlehem Steel",
    "goalkeeper": null,
    "runnerUp": "Fall River Rovers",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1917,
    "season": "1916–17",
    "winner": "Fall River Rovers",
    "goalkeeper": null,
    "runnerUp": "Bethlehem Steel",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1918,
    "season": "1917–18",
    "winner": "Bethlehem Steel",
    "goalkeeper": null,
    "runnerUp": "Fall River Rovers",
    "runnerUpGoalkeeper": null,
    "score": "2–2"
  },
  {
    "year": 1919,
    "season": "1918–19",
    "winner": "Bethlehem Steel",
    "goalkeeper": null,
    "runnerUp": "Paterson F.C.",
    "runnerUpGoalkeeper": null,
    "score": "2–0"
  },
  {
    "year": 1920,
    "season": "1919–20",
    "winner": "Ben Millers",
    "goalkeeper": null,
    "runnerUp": "Fore River",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1921,
    "season": "1920–21",
    "winner": "Robins Dry Dock",
    "goalkeeper": null,
    "runnerUp": "Scullin Steel",
    "runnerUpGoalkeeper": null,
    "score": "4–2"
  },
  {
    "year": 1922,
    "season": "1921–22",
    "winner": "Scullin Steel",
    "goalkeeper": null,
    "runnerUp": "Todd Shipyards",
    "runnerUpGoalkeeper": null,
    "score": "3–2"
  },
  {
    "year": 1923,
    "season": "1922–23",
    "winner": "Paterson F.C.",
    "goalkeeper": null,
    "runnerUp": "Scullin Steel",
    "runnerUpGoalkeeper": null,
    "score": "2–2"
  },
  {
    "year": 1924,
    "season": "1923–24",
    "winner": "Fall River F.C.",
    "goalkeeper": null,
    "runnerUp": "Vesper Buick",
    "runnerUpGoalkeeper": null,
    "score": "4–2"
  },
  {
    "year": 1925,
    "season": "1924–25",
    "winner": "Shawsheen Indians",
    "goalkeeper": null,
    "runnerUp": "Chicago Canadian Club",
    "runnerUpGoalkeeper": null,
    "score": "3–0"
  },
  {
    "year": 1926,
    "season": "1925–26",
    "winner": "Bethlehem Steel",
    "goalkeeper": null,
    "runnerUp": "Ben Millers",
    "runnerUpGoalkeeper": null,
    "score": "7–2"
  },
  {
    "year": 1927,
    "season": "1927",
    "winner": "Fall River F.C.",
    "goalkeeper": null,
    "runnerUp": "Holley Carburetor",
    "runnerUpGoalkeeper": null,
    "score": "7–0"
  },
  {
    "year": 1928,
    "season": "1928",
    "winner": "New York Nationals",
    "goalkeeper": null,
    "runnerUp": "Chicago Bricklayers",
    "runnerUpGoalkeeper": null,
    "score": "1–1"
  },
  {
    "year": 1929,
    "season": "1928–29",
    "winner": "New York Hakoah",
    "goalkeeper": null,
    "runnerUp": "St. Louis Madison Kennel",
    "runnerUpGoalkeeper": null,
    "score": "2–0"
  },
  {
    "year": 1930,
    "season": "1929–30",
    "winner": "Fall River F.C.",
    "goalkeeper": null,
    "runnerUp": "Cleveland Bruell",
    "runnerUpGoalkeeper": null,
    "score": "7–2"
  },
  {
    "year": 1931,
    "season": "1931",
    "winner": "Fall River F.C.",
    "goalkeeper": null,
    "runnerUp": "Chicago Bricklayers",
    "runnerUpGoalkeeper": null,
    "score": "6–2"
  },
  {
    "year": 1932,
    "season": "1932",
    "winner": "New Bedford Whalers",
    "goalkeeper": null,
    "runnerUp": "Stix, Baer and Fuller",
    "runnerUpGoalkeeper": null,
    "score": "3–3"
  },
  {
    "year": 1933,
    "season": "1933",
    "winner": "Stix, Baer and Fuller",
    "goalkeeper": null,
    "runnerUp": "New York Americans",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1934,
    "season": "1934",
    "winner": "Stix, Baer and Fuller",
    "goalkeeper": null,
    "runnerUp": "Pawtucket Rangers",
    "runnerUpGoalkeeper": null,
    "score": "4–2"
  },
  {
    "year": 1935,
    "season": "1935",
    "winner": "St. Louis Central Breweries",
    "goalkeeper": null,
    "runnerUp": "Pawtucket Rangers",
    "runnerUpGoalkeeper": null,
    "score": "5–2"
  },
  {
    "year": 1936,
    "season": "1936",
    "winner": "Uhrik Truckers",
    "goalkeeper": null,
    "runnerUp": "St. Louis Shamrocks",
    "runnerUpGoalkeeper": null,
    "score": "2–2"
  },
  {
    "year": 1937,
    "season": "1937",
    "winner": "New York Americans",
    "goalkeeper": null,
    "runnerUp": "St. Louis Shamrocks",
    "runnerUpGoalkeeper": null,
    "score": "0–1"
  },
  {
    "year": 1938,
    "season": "1938",
    "winner": "Chicago Sparta",
    "goalkeeper": null,
    "runnerUp": "Brooklyn St. Mary's Celtic",
    "runnerUpGoalkeeper": null,
    "score": "3–0"
  },
  {
    "year": 1939,
    "season": "1939",
    "winner": "Brooklyn St. Mary's Celtic",
    "goalkeeper": null,
    "runnerUp": "Chicago Manhattan Beer",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1940,
    "season": "1939–40",
    "winner": "Baltimore S.C.",
    "goalkeeper": null,
    "runnerUp": "(none)",
    "runnerUpGoalkeeper": null,
    "score": "0–0"
  },
  {
    "year": 1941,
    "season": "1941",
    "winner": "Pawtucket F.C.",
    "goalkeeper": null,
    "runnerUp": "Detroit Chrysler",
    "runnerUpGoalkeeper": null,
    "score": "4–2"
  },
  {
    "year": 1942,
    "season": "1942",
    "winner": "Pittsburgh Gallatin",
    "goalkeeper": null,
    "runnerUp": "Pawtucket F.C.",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1943,
    "season": "1943",
    "winner": "Brooklyn Hispano",
    "goalkeeper": null,
    "runnerUp": "Morgan Strasser",
    "runnerUpGoalkeeper": null,
    "score": "2–2"
  },
  {
    "year": 1944,
    "season": "1944",
    "winner": "Brooklyn Hispano",
    "goalkeeper": null,
    "runnerUp": "Morgan Strasser",
    "runnerUpGoalkeeper": null,
    "score": "4–0"
  },
  {
    "year": 1945,
    "season": "1945",
    "winner": "Brookhattan",
    "goalkeeper": null,
    "runnerUp": "Cleveland Americans",
    "runnerUpGoalkeeper": null,
    "score": "4–1"
  },
  {
    "year": 1946,
    "season": "1946",
    "winner": "Chicago Viking A.A.",
    "goalkeeper": null,
    "runnerUp": "Ponta Delgada S.C.",
    "runnerUpGoalkeeper": null,
    "score": "1–1"
  },
  {
    "year": 1947,
    "season": "1947",
    "winner": "Ponta Delgada S.C.",
    "goalkeeper": null,
    "runnerUp": "Chicago Sparta",
    "runnerUpGoalkeeper": null,
    "score": "6–1"
  },
  {
    "year": 1948,
    "season": "1948",
    "winner": "St. Louis Simpkins–Ford",
    "goalkeeper": null,
    "runnerUp": "Brookhattan–Galicia",
    "runnerUpGoalkeeper": null,
    "score": "3–2"
  },
  {
    "year": 1949,
    "season": "1949",
    "winner": "Morgan Strasser",
    "goalkeeper": null,
    "runnerUp": "Philadelphia Nationals",
    "runnerUpGoalkeeper": null,
    "score": "0–1"
  },
  {
    "year": 1950,
    "season": "1950",
    "winner": "St. Louis Simpkins–Ford",
    "goalkeeper": null,
    "runnerUp": "Ponta Delgada S.C.",
    "runnerUpGoalkeeper": null,
    "score": "2–0"
  },
  {
    "year": 1951,
    "season": "1951",
    "winner": "New York German–Hungarian S.C.",
    "goalkeeper": null,
    "runnerUp": "Heidelberg S.C.",
    "runnerUpGoalkeeper": null,
    "score": "2–4"
  },
  {
    "year": 1952,
    "season": "1952",
    "winner": "Harmarville Hurricanes",
    "goalkeeper": null,
    "runnerUp": "Philadelphia Nationals",
    "runnerUpGoalkeeper": null,
    "score": "3–4"
  },
  {
    "year": 1953,
    "season": "1953",
    "winner": "Chicago Falcons",
    "goalkeeper": null,
    "runnerUp": "Harmarville Hurricanes",
    "runnerUpGoalkeeper": null,
    "score": "2–0"
  },
  {
    "year": 1954,
    "season": "1954",
    "winner": "New York Americans",
    "goalkeeper": null,
    "runnerUp": "St. Louis Kutis S.C.",
    "runnerUpGoalkeeper": null,
    "score": "1–1"
  },
  {
    "year": 1955,
    "season": "1955",
    "winner": "S.C. Eintracht",
    "goalkeeper": null,
    "runnerUp": "Los Angeles Danes",
    "runnerUpGoalkeeper": null,
    "score": "2–0"
  },
  {
    "year": 1956,
    "season": "1956",
    "winner": "Harmarville Hurricanes",
    "goalkeeper": null,
    "runnerUp": "Chicago Schwaben",
    "runnerUpGoalkeeper": null,
    "score": "0–1"
  },
  {
    "year": 1957,
    "season": "1957",
    "winner": "St. Louis Kutis S.C.",
    "goalkeeper": null,
    "runnerUp": "New York Hakoah",
    "runnerUpGoalkeeper": null,
    "score": "3–0"
  },
  {
    "year": 1958,
    "season": "1958",
    "winner": "Los Angeles Kickers",
    "goalkeeper": null,
    "runnerUp": "Baltimore Pompei",
    "runnerUpGoalkeeper": null,
    "score": "2–1 (a.e.t.)"
  },
  {
    "year": 1959,
    "season": "1959",
    "winner": "McIlvaine Canvasbacks",
    "goalkeeper": null,
    "runnerUp": "Fall River S.C.",
    "runnerUpGoalkeeper": null,
    "score": "4–3"
  },
  {
    "year": 1960,
    "season": "1960",
    "winner": "Philadelphia Ukrainian Nationals",
    "goalkeeper": null,
    "runnerUp": "Los Angeles Kickers",
    "runnerUpGoalkeeper": null,
    "score": "5–3 (a.e.t.)"
  },
  {
    "year": 1961,
    "season": "1961",
    "winner": "Philadelphia Ukrainian Nationals",
    "goalkeeper": null,
    "runnerUp": "Los Angeles Scots",
    "runnerUpGoalkeeper": null,
    "score": "2–2"
  },
  {
    "year": 1962,
    "season": "1962",
    "winner": "New York Hungaria",
    "goalkeeper": null,
    "runnerUp": "San Francisco Scots",
    "runnerUpGoalkeeper": null,
    "score": "3–2"
  },
  {
    "year": 1963,
    "season": "1963",
    "winner": "Philadelphia Ukrainian Nationals",
    "goalkeeper": null,
    "runnerUp": "Los Angeles Armenians",
    "runnerUpGoalkeeper": null,
    "score": "1–0 (a.e.t.)"
  },
  {
    "year": 1964,
    "season": "1964",
    "winner": "Los Angeles Kickers",
    "goalkeeper": null,
    "runnerUp": "Philadelphia Ukrainian Nationals",
    "runnerUpGoalkeeper": null,
    "score": "2–2 (a.e.t.)"
  },
  {
    "year": 1965,
    "season": "1965",
    "winner": "New York Ukrainians",
    "goalkeeper": null,
    "runnerUp": "Chicago Hansa",
    "runnerUpGoalkeeper": null,
    "score": "1–1 (a.e.t.)"
  },
  {
    "year": 1966,
    "season": "1966",
    "winner": "Philadelphia Ukrainian Nationals",
    "goalkeeper": null,
    "runnerUp": "Orange County SC",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1967,
    "season": "1967",
    "winner": "Greek American AA",
    "goalkeeper": null,
    "runnerUp": "Orange County SC",
    "runnerUpGoalkeeper": null,
    "score": "4–2"
  },
  {
    "year": 1968,
    "season": "1968",
    "winner": "Greek American AA",
    "goalkeeper": null,
    "runnerUp": "Chicago Olympic",
    "runnerUpGoalkeeper": null,
    "score": "1–1"
  },
  {
    "year": 1969,
    "season": "1969",
    "winner": "Greek American AA",
    "goalkeeper": null,
    "runnerUp": "Montabello Armenians",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1970,
    "season": "1970",
    "winner": "Elizabeth S.C.",
    "goalkeeper": null,
    "runnerUp": "Los Angeles Croatia",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1971,
    "season": "1971",
    "winner": "New York Hota Bavarian S.C.",
    "goalkeeper": null,
    "runnerUp": "San Pedro Yugoslavs",
    "runnerUpGoalkeeper": null,
    "score": "6–4 (a.e.t.)"
  },
  {
    "year": 1972,
    "season": "1972",
    "winner": "Elizabeth S.C.",
    "goalkeeper": null,
    "runnerUp": "San Pedro Yugoslavs",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1973,
    "season": "1973",
    "winner": "Maccabee Los Angeles",
    "goalkeeper": null,
    "runnerUp": "Cleveland Inter",
    "runnerUpGoalkeeper": null,
    "score": "5–3 (a.e.t.)"
  },
  {
    "year": 1974,
    "season": "1974",
    "winner": "Greek American AA",
    "goalkeeper": null,
    "runnerUp": "Chicago Croatian",
    "runnerUpGoalkeeper": null,
    "score": "2–0"
  },
  {
    "year": 1975,
    "season": "1975",
    "winner": "Maccabee Los Angeles",
    "goalkeeper": null,
    "runnerUp": "New York Inter–Giuliana",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1976,
    "season": "1976",
    "winner": "San Francisco I.A.C.",
    "goalkeeper": null,
    "runnerUp": "New York Inter–Giuliana",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1977,
    "season": "1977",
    "winner": "Maccabee Los Angeles",
    "goalkeeper": null,
    "runnerUp": "Philadelphia United German–Hungarians",
    "runnerUpGoalkeeper": null,
    "score": "5–1"
  },
  {
    "year": 1978,
    "season": "1978",
    "winner": "Maccabee Los Angeles",
    "goalkeeper": null,
    "runnerUp": "Bridgeport Vasco da Gama",
    "runnerUpGoalkeeper": null,
    "score": "2–0 (a.e.t.)"
  },
  {
    "year": 1979,
    "season": "1979",
    "winner": "Brooklyn Dodgers S.C.",
    "goalkeeper": null,
    "runnerUp": "Chicago Croatian",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1980,
    "season": "1980",
    "winner": "New York Pancyprian-Freedoms",
    "goalkeeper": null,
    "runnerUp": "Maccabee Los Angeles",
    "runnerUpGoalkeeper": null,
    "score": "3–2"
  },
  {
    "year": 1981,
    "season": "1981",
    "winner": "Maccabee Los Angeles",
    "goalkeeper": null,
    "runnerUp": "Brooklyn Dodgers S.C.",
    "runnerUpGoalkeeper": null,
    "score": "5–1"
  },
  {
    "year": 1982,
    "season": "1982",
    "winner": "New York Pancyprian-Freedoms",
    "goalkeeper": null,
    "runnerUp": "Maccabee Los Angeles",
    "runnerUpGoalkeeper": null,
    "score": "4–3 (a.e.t.)"
  },
  {
    "year": 1983,
    "season": "1983",
    "winner": "New York Pancyprian-Freedoms",
    "goalkeeper": null,
    "runnerUp": "St. Louis Kutis S.C.",
    "runnerUpGoalkeeper": null,
    "score": "4–3"
  },
  {
    "year": 1984,
    "season": "1984",
    "winner": "New York AO Krete",
    "goalkeeper": null,
    "runnerUp": "San Pedro Yugoslavs",
    "runnerUpGoalkeeper": null,
    "score": "4–2"
  },
  {
    "year": 1985,
    "season": "1985",
    "winner": "Greek-American A.C.",
    "goalkeeper": null,
    "runnerUp": "St. Louis Kutis S.C.",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1986,
    "season": "1986",
    "winner": "St. Louis Kutis S.C.",
    "goalkeeper": null,
    "runnerUp": "San Pedro Yugoslavs",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1987,
    "season": "1987",
    "winner": "Club España",
    "goalkeeper": null,
    "runnerUp": "Seattle Mitre Eagles",
    "runnerUpGoalkeeper": null,
    "score": "0–0 (3–2 p)"
  },
  {
    "year": 1988,
    "season": "1988",
    "winner": "St. Louis Busch Seniors",
    "goalkeeper": null,
    "runnerUp": "Greek-American A.C.",
    "runnerUpGoalkeeper": null,
    "score": "2–1 (a.e.t.)"
  },
  {
    "year": 1989,
    "season": "1989",
    "winner": "St. Petersburg Kickers",
    "goalkeeper": null,
    "runnerUp": "Greek American AA",
    "runnerUpGoalkeeper": null,
    "score": "2–1 (a.e.t.)"
  },
  {
    "year": 1990,
    "season": "1990",
    "winner": "A.A.C. Eagles",
    "goalkeeper": null,
    "runnerUp": "Brooklyn Italians",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1991,
    "season": "1991",
    "winner": "Brooklyn Italians",
    "goalkeeper": null,
    "runnerUp": "Richardson Rockets",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 1992,
    "season": "1992",
    "winner": "San Jose Oaks",
    "goalkeeper": null,
    "runnerUp": "Bridgeport Vasco da Gama",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 1993,
    "season": "1993",
    "winner": "C.D. Mexico",
    "goalkeeper": null,
    "runnerUp": "Philadelphia United German–Hungarians",
    "runnerUpGoalkeeper": null,
    "score": "5–0"
  },
  {
    "year": 1994,
    "season": "1994",
    "winner": "Greek-American A.C.",
    "goalkeeper": null,
    "runnerUp": "Bavarian Leinenkugel",
    "runnerUpGoalkeeper": null,
    "score": "3–0"
  },
  {
    "year": 1995,
    "season": "1995",
    "winner": "Richmond Kickers",
    "goalkeeper": null,
    "runnerUp": "El Paso Patriots",
    "runnerUpGoalkeeper": null,
    "score": "1–1 (4–2 p)"
  },
  {
    "year": 1996,
    "season": "1996",
    "winner": "D.C. United",
    "goalkeeper": null,
    "runnerUp": "Rochester Rhinos",
    "runnerUpGoalkeeper": null,
    "score": "3–0"
  },
  {
    "year": 1997,
    "season": "1997",
    "winner": "Dallas Burn",
    "goalkeeper": null,
    "runnerUp": "D.C. United",
    "runnerUpGoalkeeper": null,
    "score": "0–0 (5–3 p)"
  },
  {
    "year": 1998,
    "season": "1998",
    "winner": "Chicago Fire",
    "goalkeeper": null,
    "runnerUp": "Columbus Crew",
    "runnerUpGoalkeeper": null,
    "score": "2–1 (a.e.t.)"
  },
  {
    "year": 1999,
    "season": "1999",
    "winner": "Rochester Rhinos",
    "goalkeeper": null,
    "runnerUp": "Colorado Rapids",
    "runnerUpGoalkeeper": null,
    "score": "2–0"
  },
  {
    "year": 2000,
    "season": "2000",
    "winner": "Chicago Fire",
    "goalkeeper": null,
    "runnerUp": "Miami Fusion",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 2001,
    "season": "2001",
    "winner": "Los Angeles Galaxy",
    "goalkeeper": null,
    "runnerUp": "New England Revolution",
    "runnerUpGoalkeeper": null,
    "score": "2–1 (a.e.t.)"
  },
  {
    "year": 2002,
    "season": "2002",
    "winner": "Columbus Crew",
    "goalkeeper": null,
    "runnerUp": "Los Angeles Galaxy",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 2003,
    "season": "2003",
    "winner": "Chicago Fire",
    "goalkeeper": null,
    "runnerUp": "MetroStars",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 2004,
    "season": "2004",
    "winner": "Kansas City Wizards",
    "goalkeeper": null,
    "runnerUp": "Chicago Fire",
    "runnerUpGoalkeeper": null,
    "score": "1–0 (a.e.t.)"
  },
  {
    "year": 2005,
    "season": "2005",
    "winner": "Los Angeles Galaxy",
    "goalkeeper": null,
    "runnerUp": "FC Dallas",
    "runnerUpGoalkeeper": null,
    "score": "1–0"
  },
  {
    "year": 2006,
    "season": "2006",
    "winner": "Chicago Fire",
    "goalkeeper": null,
    "runnerUp": "Los Angeles Galaxy",
    "runnerUpGoalkeeper": null,
    "score": "3–1"
  },
  {
    "year": 2007,
    "season": "2007",
    "winner": "New England Revolution",
    "goalkeeper": null,
    "runnerUp": "FC Dallas",
    "runnerUpGoalkeeper": null,
    "score": "3–2"
  },
  {
    "year": 2008,
    "season": "2008",
    "winner": "D.C. United",
    "goalkeeper": null,
    "runnerUp": "Charleston Battery",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 2009,
    "season": "2009",
    "winner": "Seattle Sounders FC",
    "goalkeeper": null,
    "runnerUp": "D.C. United",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 2010,
    "season": "2010",
    "winner": "Seattle Sounders FC",
    "goalkeeper": "Kasey Keller",
    "runnerUp": "Columbus Crew",
    "runnerUpGoalkeeper": "Andy Gruenebaum",
    "score": "2–1"
  },
  {
    "year": 2011,
    "season": "2011",
    "winner": "Seattle Sounders FC",
    "goalkeeper": "Kasey Keller",
    "runnerUp": "Chicago Fire",
    "runnerUpGoalkeeper": "Sean Johnson",
    "score": "2–0"
  },
  {
    "year": 2012,
    "season": "2012",
    "winner": "Sporting Kansas City",
    "goalkeeper": "Jimmy Nielsen",
    "runnerUp": "Seattle Sounders FC",
    "runnerUpGoalkeeper": "Michael Gspurning",
    "score": "1–1 (3–2 p)"
  },
  {
    "year": 2013,
    "season": "2013",
    "winner": "D.C. United",
    "goalkeeper": "Bill Hamid",
    "runnerUp": "Real Salt Lake",
    "runnerUpGoalkeeper": "Nick Rimando",
    "score": "1–0"
  },
  {
    "year": 2014,
    "season": "2014",
    "winner": "Seattle Sounders FC",
    "goalkeeper": "Stefan Frei",
    "runnerUp": "Philadelphia Union",
    "runnerUpGoalkeeper": "Zac MacMath",
    "score": "3–1 (a.e.t.)"
  },
  {
    "year": 2015,
    "season": "2015",
    "winner": "Sporting Kansas City",
    "goalkeeper": "Tim Melia",
    "runnerUp": "Philadelphia Union",
    "runnerUpGoalkeeper": "Andre Blake / John McCarthy",
    "score": "1–1 (7–6 p)"
  },
  {
    "year": 2016,
    "season": "2016",
    "winner": "FC Dallas",
    "goalkeeper": "Chris Seitz",
    "runnerUp": "New England Revolution",
    "runnerUpGoalkeeper": "Brad Knighton",
    "score": "4–2"
  },
  {
    "year": 2017,
    "season": "2017",
    "winner": "Sporting Kansas City",
    "goalkeeper": "Tim Melia",
    "runnerUp": "New York Red Bulls",
    "runnerUpGoalkeeper": "Ryan Meara",
    "score": "2–1"
  },
  {
    "year": 2018,
    "season": "2018",
    "winner": "Houston Dynamo",
    "goalkeeper": "Joe Willis",
    "runnerUp": "Philadelphia Union",
    "runnerUpGoalkeeper": "Andre Blake",
    "score": "3–0"
  },
  {
    "year": 2019,
    "season": "2019",
    "winner": "Atlanta United FC",
    "goalkeeper": "Brad Guzan",
    "runnerUp": "Minnesota United FC",
    "runnerUpGoalkeeper": null,
    "score": "2–1"
  },
  {
    "year": 2022,
    "season": "2022",
    "winner": "Orlando City SC",
    "goalkeeper": "Pedro Gallese",
    "runnerUp": "Sacramento Republic FC",
    "runnerUpGoalkeeper": "Danny Vitiello",
    "score": "3–0"
  },
  {
    "year": 2023,
    "season": "2023",
    "winner": "Houston Dynamo FC",
    "goalkeeper": "Andrew Tarbell",
    "runnerUp": "Inter Miami CF",
    "runnerUpGoalkeeper": "Drake Callender",
    "score": "2–1"
  },
  {
    "year": 2024,
    "season": "2024",
    "winner": "Los Angeles FC",
    "goalkeeper": "Hugo Lloris",
    "runnerUp": "Sporting Kansas City",
    "runnerUpGoalkeeper": "Tim Melia",
    "score": "3–1 (a.e.t.)"
  },
  {
    "year": 2025,
    "season": "2025",
    "winner": "Nashville SC",
    "goalkeeper": "Brian Schwake",
    "runnerUp": "Austin FC",
    "runnerUpGoalkeeper": "Brad Stuver",
    "score": "2–1"
  },
  {
    "year": 2026,
    "season": "2026",
    "winner": "St. Louis City SC",
    "goalkeeper": "Ben Lundt",
    "runnerUp": "Columbus Crew",
    "runnerUpGoalkeeper": null,
    "score": "0–0 (5–3 p)"
  }
];

export const ROOM1_USASA_OPEN_CHAMPIONS: readonly UsasaOpenRecord[] = [
  {
    "year": 1996,
    "winner": "Dallas Lightning",
    "goalkeeper": null,
    "runnerUp": "Sacramento Storm",
    "score": "2–1"
  },
  {
    "year": 1997,
    "winner": "Dallas Lightning",
    "goalkeeper": null,
    "runnerUp": "Sacramento Storm",
    "score": "4–2"
  },
  {
    "year": 1998,
    "winner": "Ajax America",
    "goalkeeper": null,
    "runnerUp": "Dallas Lightning",
    "score": "5–0"
  },
  {
    "year": 1999,
    "winner": "Auto Trader San Diego",
    "goalkeeper": null,
    "runnerUp": "Patrick Real Wyckoff",
    "score": "14–0"
  },
  {
    "year": 2000,
    "winner": "Ajax America",
    "goalkeeper": null,
    "runnerUp": "Detroit Rocker Hawks",
    "score": "2–1"
  },
  {
    "year": 2001,
    "winner": "Detroit Rocker Hawks",
    "goalkeeper": null,
    "runnerUp": "SoCal Blues",
    "score": "1–0"
  },
  {
    "year": 2002,
    "winner": "SoCal Blues",
    "goalkeeper": null,
    "runnerUp": "Peninsula Aztecs",
    "score": "5–0"
  },
  {
    "year": 2003,
    "winner": "Ajax America",
    "goalkeeper": null,
    "runnerUp": null,
    "score": null,
    "formatNote": "Finalist & semifinalists unrecorded in archive"
  },
  {
    "year": 2004,
    "winner": "Ajax America",
    "goalkeeper": null,
    "runnerUp": "Detroit Jaguars",
    "score": "2–1"
  },
  {
    "year": 2005,
    "winner": "FC Indiana",
    "goalkeeper": null,
    "runnerUp": "DCS Titans",
    "score": "4–0"
  },
  {
    "year": 2006,
    "winner": "Dallas Roma F.C.",
    "goalkeeper": null,
    "runnerUp": "Sockers F.C. Chicago",
    "score": null
  },
  {
    "year": 2007,
    "winner": "Ajax America",
    "goalkeeper": null,
    "runnerUp": "FC Indiana",
    "score": "2–1"
  },
  {
    "year": 2008,
    "winner": "FC Indiana",
    "goalkeeper": null,
    "runnerUp": null,
    "score": null,
    "semifinalists": [
      "Ajax America",
      "Philadelphia United German-Hungarians",
      "Dallas Sting"
    ],
    "formatNote": "Top four known; match scores unrecorded"
  },
  {
    "year": 2009,
    "winner": "Chicago Eclipse Select",
    "goalkeeper": null,
    "runnerUp": "NYAC",
    "score": "3–1",
    "semifinalists": [
      "Houston Challengers",
      "Phoenix Inferno"
    ]
  },
  {
    "year": 2010,
    "winner": "NYAC",
    "goalkeeper": "Tatiana Saunders",
    "runnerUp": "Dallas Premier",
    "score": "2–0 (OT)",
    "semifinalists": [
      "Kentucky Wanderers"
    ]
  },
  {
    "year": 2011,
    "winner": "J.B. Marine S.C.",
    "goalkeeper": null,
    "runnerUp": "Sparta United WSC",
    "score": "2–1 (OT)",
    "semifinalists": [
      "ASA Chesapeake Charge",
      "Triad United Aces"
    ]
  },
  {
    "year": 2012,
    "winner": "Chicago Red Stars",
    "goalkeeper": "Kelsey Devonshire",
    "runnerUp": "NYAC",
    "score": "3–2",
    "semifinalists": [
      "Salt Lake City Sparta",
      "Turbo D'Feeters"
    ]
  },
  {
    "year": 2013,
    "winner": "Houston Aces",
    "goalkeeper": null,
    "runnerUp": "Kansas City Dynamos",
    "score": null,
    "semifinalists": [
      "Des Moines Menace",
      "Kansas City Shock"
    ],
    "formatNote": "Contested as round-robin group"
  },
  {
    "year": 2014,
    "winner": "NYAC",
    "goalkeeper": null,
    "runnerUp": "ASA Chesapeake Charge",
    "score": "2–1",
    "semifinalists": [
      "Houston Aces",
      "Salt Lake City Sparta",
      "Fire and Ice Soccer Club",
      "Tampa Bay Hellenic"
    ],
    "formatNote": "Round-robin group + final"
  },
  {
    "year": 2015,
    "winner": "Olympic Club",
    "goalkeeper": null,
    "runnerUp": "ASA Chesapeake Charge",
    "score": null,
    "semifinalists": [
      "NYAC",
      "Fredericksburg FC"
    ],
    "formatNote": "Contested as round-robin group"
  },
  {
    "year": 2016,
    "winner": "Olympic Club",
    "goalkeeper": null,
    "runnerUp": "United FC",
    "score": "2–0",
    "semifinalists": [
      "CO Sporting Fury",
      "Mothershucker"
    ],
    "formatNote": "Round-robin group + final"
  }
];

export const ROOM1_USASA_AMATEUR_CHAMPIONS: readonly UsasaAmateurRecord[] = [
  {
    "year": 1980,
    "winner": "Seattle PCI Sharks",
    "state": "WA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1981,
    "winner": "Romiosa F.C.",
    "state": "WA",
    "era": "Pre-Open Era",
    "goalkeeper": null,
    "note": "Formerly Seattle PCI Sharks"
  },
  {
    "year": 1982,
    "winner": "F.C. Lowenbrau",
    "state": "WA",
    "era": "Pre-Open Era",
    "goalkeeper": null,
    "note": "Formerly Romiosa F.C."
  },
  {
    "year": 1983,
    "winner": "Michelob Ladies",
    "state": "TX",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1984,
    "winner": "Chapel Hill Kix",
    "state": "NC",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1985,
    "winner": "Michelob Ladies",
    "state": "TX",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1986,
    "winner": "Fairfax Wildfire",
    "state": "VA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1987,
    "winner": "Michelob Ladies",
    "state": "TX",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1988,
    "winner": "California Tremors",
    "state": "CA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1989,
    "winner": "Michelob Ladies",
    "state": "TX",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1990,
    "winner": "Opus County S.C.",
    "state": "MA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1991,
    "winner": "Texas Challenge",
    "state": "TX",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1992,
    "winner": "Ajax America",
    "state": "CA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1993,
    "winner": "Ajax America",
    "state": "CA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1994,
    "winner": "Sacramento Storm",
    "state": "CA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1995,
    "winner": "Sacramento Storm",
    "state": "CA",
    "era": "Pre-Open Era",
    "goalkeeper": null
  },
  {
    "year": 1996,
    "winner": "Soccer Academy United",
    "state": "VA",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 1997,
    "winner": "Soccer Academy United",
    "state": "VA",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 1998,
    "winner": "Soccer Academy United",
    "state": "VA",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 1999,
    "winner": "Colorado Rush",
    "state": "CO",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2000,
    "winner": "Real Colorado Cougars",
    "state": "CO",
    "era": "Open Era",
    "goalkeeper": null,
    "note": "Formerly Colorado Rush"
  },
  {
    "year": 2001,
    "winner": "J.B. Marine S.C.",
    "state": "MO",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2002,
    "winner": "St. Paul Blackhawks",
    "state": "MN",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2003,
    "winner": "Hibernian Saints",
    "state": "WA",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2004,
    "winner": "Chicago Eclipse Select",
    "state": "IL",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2005,
    "winner": "Chicago Eclipse Select",
    "state": "IL",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2006,
    "winner": "Chicago Eclipse Select",
    "state": "IL",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2007,
    "winner": "New York Athletic Club",
    "state": "NY",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2008,
    "winner": "Turbo D'Feeters",
    "state": "TX",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2013,
    "winner": "ASA Chesapeake Charge",
    "state": "MD",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2014,
    "winner": "Olympic Club",
    "state": "CA",
    "era": "Open Era",
    "goalkeeper": null
  },
  {
    "year": 2023,
    "winner": "NTX Image",
    "state": "TX",
    "era": "Modern Revival",
    "goalkeeper": null
  },
  {
    "year": 2024,
    "winner": "Pan World Elite",
    "state": "UT",
    "era": "Modern Revival",
    "goalkeeper": "Breanna Empey"
  },
  {
    "year": 2025,
    "winner": "Pan World Elite",
    "state": "UT",
    "era": "Modern Revival",
    "goalkeeper": "Breanna Empey"
  },
  {
    "year": 2026,
    "winner": "Rochester Lazers",
    "state": "NY",
    "era": "Modern Revival",
    "goalkeeper": null
  }
];

export const ROOM1_BOOK_PEDESTAL = {
  id: "r1-corner-reference-book",
  u: 57.23,
  v: -3.55,
  yaw: (3 * Math.PI) / 4, // faces SW toward the center of Room 1 and the West entry doorway
} as const;
