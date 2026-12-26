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
  wall: "north" | "south";
  uCenter: number;
  yBot: number;
  width: number;
  height: number;
  entries: Room2CountryEntry[];
}

export const ROOM2_COUNTRY_FRAME_DEPTH = 0.042;

/** Wall title bands above each gallery. */
export const ROOM2_COUNTRY_HEADERS = {
  north: {
    uCenter: 51.185,
    width: 6.4,
    height: 0.42,
    yBot: 3.80,
    depth: 0.03,
    title: "BEYOND THE UNITED STATES  ·  EUROPE",
    subtitle: "COUNTRY MAPS OF AMERICAN GOALKEEPERS FROM OUTSIDE THE U.S.",
  },
  south: {
    uCenter: 51.185,
    width: 6.4,
    height: 0.42,
    yBot: 3.80,
    depth: 0.03,
    title: "BEYOND THE UNITED STATES  ·  THE AMERICAS, AFRICA & ASIA",
    subtitle: "COUNTRY MAPS OF AMERICAN GOALKEEPERS FROM OUTSIDE THE U.S.",
  },
} as const;

const NORTH_W = 1.66;
const NORTH_H = 1.38;
const SOUTH_W = 2.5;
const SOUTH_H = 1.42;
const UPPER_Y = 2.22;
const LOWER_Y = 0.58;

function northU(col: number, count: number): number {
  const gap = 0.25;
  const total = count * NORTH_W + (count - 1) * gap;
  const start = 51.185 - total / 2 + NORTH_W / 2;
  return +(start + col * (NORTH_W + gap)).toFixed(3);
}
function southU(col: number): number {
  const gap = 0.42;
  const total = 4 * SOUTH_W + 3 * gap;
  // Facing the south wall, the viewer's left is +u, so column 0 starts at the high-u end.
  const start = 51.185 + total / 2 - SOUTH_W / 2;
  return +(start - col * (SOUTH_W + gap)).toFixed(3);
}

type E = Room2CountryEntry;
const e = (placeKey: string | undefined, keeperRank: number, keeperName: string, label: string, note?: string): E => ({
  placeKey,
  keeperRank,
  keeperName,
  label,
  note,
});

export const ROOM2_COUNTRY_MAPS: readonly Room2CountryMapSpec[] = [
  // ---------------- NORTH WALL: EUROPE (upper row, west -> east) ----------------
  {
    id: "scotland", outline: "Scotland", title: "SCOTLAND", wall: "north",
    uCenter: northU(0, 7), yBot: UPPER_Y, width: NORTH_W, height: NORTH_H,
    entries: [
      e("millport, scotland", 44, "Findlay Kerr", "Millport"),
      e("glasgow, scotland", 275, "Tommy Steel", "Glasgow"),
    ],
  },
  {
    id: "northern-ireland", outline: "Northern Ireland", title: "NORTHERN IRELAND", wall: "north",
    uCenter: northU(1, 7), yBot: UPPER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("belfast, northern ireland", 271, "Cecil Moore", "Belfast")],
  },
  {
    id: "england", outline: "England", title: "ENGLAND", wall: "north",
    uCenter: northU(2, 7), yBot: UPPER_Y, width: NORTH_W, height: NORTH_H,
    entries: [
      e("london, england", 131, "Charlie Horton", "London"),
      e("nottingham, england", 247, "Paul Hammond", "Nottingham"),
    ],
  },
  {
    id: "france", outline: "France", title: "FRANCE", wall: "north",
    uCenter: northU(3, 7), yBot: UPPER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("suresnes, france", 210, "Quentin Westberg", "Suresnes")],
  },
  {
    id: "switzerland", outline: "Switzerland", title: "SWITZERLAND", wall: "north",
    uCenter: northU(4, 7), yBot: UPPER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("widnau, switzerland", 46, "Stefan Frei", "Widnau")],
  },
  {
    id: "germany", outline: "Germany", title: "GERMANY", wall: "north",
    uCenter: northU(5, 7), yBot: UPPER_Y, width: NORTH_W, height: NORTH_H,
    entries: [
      e("munich, germany", 169, "Jonathan Klinsmann", "Munich"),
      e("gütersloh, germany", 172, "Julia Dohle", "Gütersloh"),
      e("neu-ulm, germany", 206, "Orest Banach", "Neu-Ulm"),
      e("stuttgart, germany", 277, "David Yelldell", "Stuttgart"),
    ],
  },
  {
    id: "denmark", outline: "Denmark", title: "DENMARK", wall: "north",
    uCenter: northU(6, 7), yBot: UPPER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("egvad, denmark", 219, "Svend Engedal", "Egvad")],
  },
  // ---------------- NORTH WALL: EUROPE (lower row) ----------------
  {
    id: "sweden", outline: "Sweden", title: "SWEDEN", wall: "north",
    uCenter: northU(0, 7), yBot: LOWER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("eskilstuna, sweden", 54, "Julius Hjulian", "Eskilstuna")],
  },
  {
    id: "austria", outline: "Austria", title: "AUSTRIA", wall: "north",
    uCenter: northU(1, 7), yBot: LOWER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("austria", 202, "Mike Winter", "Austria")],
  },
  {
    id: "hungary", outline: "Hungary", title: "HUNGARY", wall: "north",
    uCenter: northU(2, 7), yBot: LOWER_Y, width: NORTH_W, height: NORTH_H,
    entries: [
      e("budapest", 214, "Sandy Feher", "Budapest"),
      e("budapest, hungary", 93, "Victor Gerley", "Budapest"),
    ],
  },
  {
    id: "poland", outline: "Poland", title: "POLAND", subtitle: "Birthplace recorded in the American Archive", wall: "north",
    uCenter: northU(3, 7), yBot: LOWER_Y, width: NORTH_W, height: NORTH_H,
    entries: [
      { keeperRank: 88, keeperName: "Johnny Reder", label: "Lublin", lat: 51.2504, lng: 22.5727, note: "born in Congress Poland" },
    ],
  },
  {
    id: "croatia", outline: "Croatia", title: "CROATIA", subtitle: "Recorded under earlier place names", wall: "north",
    uCenter: northU(4, 7), yBot: LOWER_Y, width: NORTH_W, height: NORTH_H,
    entries: [
      e("fiume, free state of fiume", 90, "Gino Gardassanich", "Fiume", "Free State of Fiume"),
      e("sibenik, yugoslavia", 94, "Dragan Radovich", "Šibenik", "Yugoslavia"),
    ],
  },
  {
    id: "serbia", outline: "Serbia", title: "SERBIA", wall: "north",
    uCenter: northU(5, 7), yBot: LOWER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("belgrade, serbia", 274, "Scoop Stanisic", "Belgrade")],
  },
  {
    id: "ukraine", outline: "Ukraine", title: "UKRAINE", wall: "north",
    uCenter: northU(6, 7), yBot: LOWER_Y, width: NORTH_W, height: NORTH_H,
    entries: [e("pavlohrad, ukraine", 236, "Yuriy George Kulishenko", "Pavlohrad")],
  },
  // ---------------- SOUTH WALL: THE AMERICAS, AFRICA & ASIA ----------------
  {
    id: "canada", outline: "Canada", title: "CANADA", wall: "south",
    uCenter: southU(0), yBot: UPPER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [e("oakville, ontario", 160, "Jack Kortkamp", "Oakville, Ontario")],
  },
  {
    id: "mexico", outline: "Mexico", title: "MEXICO", wall: "south",
    uCenter: southU(1), yBot: UPPER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [
      e("aguascalientes, mexico", 91, "William Yarbrough", "Aguascalientes"),
      e("mexico city", 229, "William Lodmell", "Mexico City"),
      e("pachuca, mexico", 115, "Antonio Carrera", "Pachuca"),
    ],
  },
  {
    id: "venezuela", outline: "Venezuela", title: "VENEZUELA", wall: "south",
    uCenter: southU(2), yBot: UPPER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [e("mérida, venezuela", 143, "Diego Restrepo", "Mérida")],
  },
  {
    id: "colombia", outline: "Colombia", title: "COLOMBIA", wall: "south",
    uCenter: southU(3), yBot: UPPER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [e("colombia", 143, "Diego Restrepo", "Colombia")],
  },
  {
    id: "brazil", outline: "Brazil", title: "BRAZIL", wall: "south",
    uCenter: southU(0), yBot: LOWER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [e("brazil", 224, "Valentina Amaral", "Brazil")],
  },
  {
    id: "mozambique", outline: "Mozambique", title: "MOZAMBIQUE", wall: "south",
    uCenter: southU(1), yBot: LOWER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [e("maputo, mozambique", 253, "Victor Nogueira", "Maputo")],
  },
  {
    id: "south-africa", outline: "South Africa", title: "SOUTH AFRICA", wall: "south",
    uCenter: southU(2), yBot: LOWER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [e("south africa", 253, "Victor Nogueira", "South Africa")],
  },
  {
    id: "china", outline: "China", title: "CHINA", wall: "south",
    uCenter: southU(3), yBot: LOWER_Y, width: SOUTH_W, height: SOUTH_H,
    entries: [e("shanghai, china", 68, "Mike Ivanow", "Shanghai")],
  },
];
