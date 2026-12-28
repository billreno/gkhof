/**
 * Archive Room 2 — non-U.S. country wall maps ("Beyond the United States").
 *
 * One framed country map per non-U.S. country that the Room 2 hometown atlas records
 * for an American goalkeeper (ARCHIVE_ROOM2_PLACES entries with censusRegion
 * "international"), plus Johnny Reder's documented birthplace (Lublin, Congress Poland,
 * now Poland) recorded in the American Archive data, whose stored hometown is
 * Fall River, Massachusetts.
 *
 * Pure data (no DOM / Three.js imports) so Node audits read the same specs the scene builds.
 */

export interface Room2CountryEntry {
  /** Room 2 place key, when the entry comes from the Room 2 atlas. */
  placeKey?: string;
  keeperRank: number;
  keeperName: string;
  /** Short place label drawn beside the pin / in the footer. */
  label: string;
  /** Pin coordinates; omitted for country-only records (the whole country is highlighted instead). */
  lat?: number;
  lng?: number;
  /** Optional historical note (e.g. "now Croatia"). */
  note?: string;
}

export interface Room2CountryMapSpec {
  id: string;
  /** Outline name in the detail GeoJSON. */
  outline: string;
  title: string;
  subtitle?: string;
  wall: "east";
  region: "europe" | "other";
  /** Position along the east wall (archive-local v). */
  vCenter: number;
  yBot: number;
  width: number;
  height: number;
  entries: Room2CountryEntry[];
}

export const ROOM2_COUNTRY_FRAME_DEPTH = 0.042;

/** Wall title bands on the far (east) wall. */
export const ROOM2_COUNTRY_HEADERS = {
  main: {
    vCenter: -17.785,
    width: 6.4,
    height: 0.34,
    yBot: 4.01,
    depth: 0.03,
    title: "BEYOND THE UNITED STATES",
    subtitle: "22 COUNTRIES OF AMERICAN GOALKEEPERS FROM OUTSIDE THE U.S.  ·  SELECT A COUNTRY TO EXPLORE",
  },
  world: {
    vCenter: -17.785,
    width: 9.2,
    height: 3.42,
    yBot: 0.46,
  },
  europe: {
    vCenter: -17.785,
    width: 3.6,
    height: 0.18,
    yBot: 3.76,
    depth: 0.03,
    title: "EUROPE",
    subtitle: "",
  },
  other: {
    vCenter: -17.785,
    width: 5.2,
    height: 0.18,
    yBot: 1.49,
    depth: 0.03,
    title: "THE AMERICAS, AFRICA & ASIA",
    subtitle: "",
  },
} as const;

type E = Room2CountryEntry;
const e = (placeKey: string | undefined, keeperRank: number, keeperName: string, label: string, note?: string): E => ({
  placeKey,
  keeperRank,
  keeperName,
  label,
  note,
});

type CountrySource = Omit<Room2CountryMapSpec, 'wall' | 'region' | 'vCenter' | 'yBot' | 'width' | 'height'>;
const COUNTRY_SOURCE: readonly CountrySource[] = [
  // ---------------- EAST WALL: EUROPE (upper row) ----------------
  {
    id: "scotland", outline: "Scotland", title: "SCOTLAND",
    entries: [
      e("millport, scotland", 44, "Findlay Kerr", "Millport"),
      e("glasgow, scotland", 275, "Tommy Steel", "Glasgow"),
    ],
  },
  {
    id: "northern-ireland", outline: "Northern Ireland", title: "NORTHERN IRELAND",
    entries: [e("belfast, northern ireland", 271, "Cecil Moore", "Belfast")],
  },
  {
    id: "england", outline: "England", title: "ENGLAND",
    entries: [
      e("london, england", 131, "Charlie Horton", "London"),
      e("nottingham, england", 247, "Paul Hammond", "Nottingham"),
    ],
  },
  {
    id: "france", outline: "France", title: "FRANCE",
    entries: [e("suresnes, france", 210, "Quentin Westberg", "Suresnes")],
  },
  {
    id: "switzerland", outline: "Switzerland", title: "SWITZERLAND",
    entries: [e("widnau, switzerland", 46, "Stefan Frei", "Widnau")],
  },
  {
    id: "germany", outline: "Germany", title: "GERMANY",
    entries: [
      e("munich, germany", 169, "Jonathan Klinsmann", "Munich"),
      e("gütersloh, germany", 172, "Julia Dohle", "Gütersloh"),
      e("neu-ulm, germany", 206, "Orest Banach", "Neu-Ulm"),
      e("stuttgart, germany", 277, "David Yelldell", "Stuttgart"),
    ],
  },
  {
    id: "denmark", outline: "Denmark", title: "DENMARK",
    entries: [e("egvad, denmark", 219, "Svend Engedal", "Egvad")],
  },
  // ---------------- EAST WALL: EUROPE (middle row) ----------------
  {
    id: "sweden", outline: "Sweden", title: "SWEDEN",
    entries: [e("eskilstuna, sweden", 54, "Julius Hjulian", "Eskilstuna")],
  },
  {
    id: "austria", outline: "Austria", title: "AUSTRIA",
    entries: [e("austria", 202, "Mike Winter", "Austria")],
  },
  {
    id: "hungary", outline: "Hungary", title: "HUNGARY",
    entries: [
      e("budapest", 214, "Sandy Feher", "Budapest"),
      e("budapest, hungary", 93, "Victor Gerley", "Budapest"),
    ],
  },
  {
    id: "poland", outline: "Poland", title: "POLAND", subtitle: "Birthplace recorded in the American Archive",
    entries: [
      { keeperRank: 88, keeperName: "Johnny Reder", label: "Lublin", lat: 51.2504, lng: 22.5727, note: "born in Congress Poland" },
    ],
  },
  {
    id: "croatia", outline: "Croatia", title: "CROATIA", subtitle: "Recorded under earlier place names",
    entries: [
      e("fiume, free state of fiume", 90, "Gino Gardassanich", "Fiume", "Free State of Fiume"),
      e("sibenik, yugoslavia", 94, "Dragan Radovich", "Šibenik", "Yugoslavia"),
    ],
  },
  {
    id: "serbia", outline: "Serbia", title: "SERBIA",
    entries: [e("belgrade, serbia", 274, "Scoop Stanisic", "Belgrade")],
  },
  {
    id: "ukraine", outline: "Ukraine", title: "UKRAINE",
    entries: [e("pavlohrad, ukraine", 236, "Yuriy George Kulishenko", "Pavlohrad")],
  },
  // ---------------- EAST WALL: THE AMERICAS, AFRICA & ASIA (lower row) ----------------
  {
    id: "canada", outline: "Canada", title: "CANADA",
    entries: [e("oakville, ontario", 160, "Jack Kortkamp", "Oakville, Ontario")],
  },
  {
    id: "mexico", outline: "Mexico", title: "MEXICO",
    entries: [
      e("aguascalientes, mexico", 91, "William Yarbrough", "Aguascalientes"),
      e("mexico city", 229, "William Lodmell", "Mexico City"),
      e("pachuca, mexico", 115, "Antonio Carrera", "Pachuca"),
    ],
  },
  {
    id: "venezuela", outline: "Venezuela", title: "VENEZUELA",
    entries: [e("mérida, venezuela", 143, "Diego Restrepo", "Mérida")],
  },
  {
    id: "colombia", outline: "Colombia", title: "COLOMBIA",
    entries: [e("colombia", 143, "Diego Restrepo", "Colombia")],
  },
  {
    id: "brazil", outline: "Brazil", title: "BRAZIL",
    entries: [e("brazil", 224, "Valentina Amaral", "Brazil")],
  },
  {
    id: "mozambique", outline: "Mozambique", title: "MOZAMBIQUE",
    entries: [e("maputo, mozambique", 253, "Victor Nogueira", "Maputo")],
  },
  {
    id: "south-africa", outline: "South Africa", title: "SOUTH AFRICA",
    entries: [e("south africa", 253, "Victor Nogueira", "South Africa")],
  },
  {
    id: "china", outline: "China", title: "CHINA",
    entries: [e("shanghai, china", 68, "Mike Ivanow", "Shanghai")],
  },
];

/** Europe: two centered rows of seven. The Americas, Africa & Asia: one row of eight. */
export const ROOM2_COUNTRY_MAPS: readonly Room2CountryMapSpec[] = COUNTRY_SOURCE.map((src, i) => {
  const row = i < 7 ? 0 : i < 14 ? 1 : 2;
  const col = row === 0 ? i : row === 1 ? i - 7 : i - 14;
  const count = row === 2 ? 8 : 7;
  const width = 1.06;
  const height = 0.90;
  const gap = 0.15;
  const total = count * width + (count - 1) * gap;
  // Facing the east wall, the viewer's left is the high-v (north) end.
  const vCenter = -17.785 + total / 2 - width / 2 - col * (width + gap);
  return {
    ...src,
    wall: "east",
    region: row === 2 ? "other" : "europe",
    vCenter: +vCenter.toFixed(3),
    yBot: [2.78, 1.75, 0.51][row],
    width,
    height,
  };
});

/** One unified fractured world-map panel on the far (east) wall (Billy V, t1202u). */
export const ROOM2_WORLD_PANEL = ROOM2_COUNTRY_HEADERS.world;

/** Countries drawn in the enlarged European fracture cluster. */
export const ROOM2_EUROPE_COUNTRY_IDS: readonly string[] = ROOM2_COUNTRY_MAPS.filter((c) => c.region === "europe").map((c) => c.id);

/** Six fractured world-map sections on the far (east) wall (Billy V, t1236u). */
export type Room2WorldSectionId = "europe" | "africa" | "asia" | "canada" | "mexico" | "south-america";

export interface Room2WorldSectionSpec {
  id: Room2WorldSectionId;
  title: string;
  /** Position along the east wall (archive-local v). */
  vCenter: number;
  yBot: number;
  width: number;
  height: number;
  countryIds: string[];
}

const SECTION_OF_OTHER: Record<string, Room2WorldSectionId> = {
  canada: "canada",
  mexico: "mexico",
  venezuela: "south-america",
  colombia: "south-america",
  brazil: "south-america",
  mozambique: "africa",
  "south-africa": "africa",
  china: "asia",
};

export function room2WorldSectionOf(c: Room2CountryMapSpec): Room2WorldSectionId {
  return c.region === "europe" ? "europe" : SECTION_OF_OTHER[c.id];
}

/** Countries recorded on the world map that belong to none of the six sections (expected: none). */
export const ROOM2_WORLD_UNSECTIONED: readonly string[] = ROOM2_COUNTRY_MAPS
  .filter((c) => c.region !== "europe" && !SECTION_OF_OTHER[c.id])
  .map((c) => c.id);

const WORLD_GRID_W = 9.2;
const WORLD_GRID_GAP_X = 0.16;
const WORLD_GRID_GAP_Y = 0.14;
const WORLD_GRID_YBOT = 0.46;
const WORLD_GRID_H = 3.42;
const SEC_W = (WORLD_GRID_W - 2 * WORLD_GRID_GAP_X) / 3;
const SEC_H = (WORLD_GRID_H - WORLD_GRID_GAP_Y) / 2;

/** Row-major from the viewer's left (north / high v): Canada, Europe, Asia / Mexico, South America, Africa. */
const SECTION_LAYOUT: ReadonlyArray<{ id: Room2WorldSectionId; title: string; col: number; row: number }> = [
  { id: "canada", title: "CANADA", col: 0, row: 0 },
  { id: "europe", title: "EUROPE", col: 1, row: 0 },
  { id: "asia", title: "ASIA", col: 2, row: 0 },
  { id: "mexico", title: "MEXICO", col: 0, row: 1 },
  { id: "south-america", title: "SOUTH AMERICA", col: 1, row: 1 },
  { id: "africa", title: "AFRICA", col: 2, row: 1 },
];

export const ROOM2_WORLD_SECTIONS: readonly Room2WorldSectionSpec[] = SECTION_LAYOUT.map((s) => ({
  id: s.id,
  title: s.title,
  vCenter: +(-17.785 + WORLD_GRID_W / 2 - SEC_W / 2 - s.col * (SEC_W + WORLD_GRID_GAP_X)).toFixed(3),
  yBot: +(WORLD_GRID_YBOT + (1 - s.row) * (SEC_H + WORLD_GRID_GAP_Y)).toFixed(3),
  width: +SEC_W.toFixed(3),
  height: +SEC_H.toFixed(3),
  countryIds: ROOM2_COUNTRY_MAPS.filter((c) => room2WorldSectionOf(c) === s.id).map((c) => c.id),
}));
