import * as THREE from "three";

export type JerseyPattern =
  | "plain"
  | "chest-band"
  | "sash"
  | "contrasting-sleeves"
  | "predator-graphic"
  | "stripes"
  | "graphic"
  | "side-panels"
  | "topo-waves"
  | "shoulder-yoke"
  | "harvey-stripes"
  | "wave-graphic"
  | "sleeve-stripes"
  | "italia90-scribble"
  | "adidas-shoulder-stripes"
  | "vintage-knit-1950"
  | "vintage-gk-1985";

export interface JerseyKitSpec {
  baseHex: string;
  secondaryHex: string;
  accentHex: string;
  collarHex: string;
  numberHex: string;
  numberOutlineHex?: string;
  pattern: JerseyPattern;
  longSleeve: boolean;
  collarStyle?: "vneck" | "crew" | "polo";
  chestWordmark?: string;
  crestKind?: "usa" | "club" | "college";
  /** Historical shirts: USA shield centred on the chest (1930) instead of the wearer's left. */
  centerCrest?: boolean;
  /** Shirt carried no squad number (pre-numbering era, e.g. 1930). */
  noNumber?: boolean;
  /** No manufacturer mark on the shirt. */
  noBrand?: boolean;
  /** Front chest number when it differs from the squad number printed on the back. */
  frontNumber?: string;
  /** Contrasting side/underarm panels (e.g. purple panels on the 2021 Sounders pink GK shirt). */
  sidePanelHex?: string;
  /** Draw no crest at all (e.g. plain historical shirt whose chest mark is a wordmark). */
  noCrest?: boolean;
  /** adidas trefoil on the wearer's right chest instead of the brand name in text (1990 GK). */
  trefoilBrand?: boolean;
  /** Chest mark is the plain red "USA" lettering sewn on by the team (1985 USWNT). */
  usaLettering?: boolean;
  /** Pale chest patch visible in a period photo; its lettering is illegible. */
  paleChestPatch?: boolean;
  /** Color override for sewn-on "USA" chest lettering (defaults to red). */
  usaLetteringHex?: string;
  /** Large 1950-era centered "U.S.A." vertical-striped felt shield (Borghi 1950). */
  vintage1950Shield?: boolean;
}

export interface VerifiedJerseyEntry {
  id: string;
  category: "USWNT" | "USMNT" | "MLS" | "NASL" | "NWSL" | "WPS" | "WUSA" | "NCAA";
  keeper: string;
  number: string;
  team: string;
  year: number;
  tournament: string;
  brand: string;
  colorsLabel: string;
  designLabel: string;
  verifiedSource: string;
  notes: string;
  kit: JerseyKitSpec;
}

export interface VerifiedNTJersey extends VerifiedJerseyEntry {
  island: "uswnt" | "usmnt";
  bay: 0 | 1 | 2;
  face: "north" | "south";
}

export interface VerifiedWallJersey extends VerifiedJerseyEntry {
  wall: "east" | "south" | "west" | "north";
  centerU: number;
  centerV: number;
  nu: number;
  nv: number;
}

export const ROOM4_VERIFIED_JERSEYS: readonly VerifiedNTJersey[] = [
  // NORTH ISLAND: USWNT (6 verified jerseys)
  {
    id: "j-uswnt-1999-scurry",
    category: "USWNT",
    island: "uswnt",
    bay: 0,
    face: "south",
    keeper: "Briana Scurry",
    number: "1",
    team: "USWNT",
    year: 1999,
    tournament: "1999 FIFA Women's World Cup",
    brand: "Nike",
    colorsLabel: "Dark Navy Blue / White",
    designLabel: "Plain long-sleeve; white #1 outlined in red",
    verifiedSource: "Smithsonian NMAAHC (2015.58.1) & Football Kit Archive (USA Women 1999 GK 1)",
    notes: "Worn during the 1999 FIFA Women's World Cup title run; preserved in the Smithsonian NMAAHC.",
    kit: { baseHex: "#1b2847", secondaryHex: "#141f38", accentHex: "#c83232", collarHex: "#f2efe8", numberHex: "#f7f5f0", numberOutlineHex: "#c83232", pattern: "plain", longSleeve: true, collarStyle: "vneck", crestKind: "usa" },
  },
  {
    id: "j-uswnt-2003-scurry",
    category: "USWNT",
    island: "uswnt",
    bay: 1,
    face: "south",
    keeper: "Briana Scurry",
    number: "1",
    team: "USWNT",
    year: 2003,
    tournament: "2003 FIFA Women's World Cup",
    brand: "Nike",
    colorsLabel: "Green / Black",
    designLabel: "Plain with black trim",
    verifiedSource: "Football Kit Archive (USA Women 2003 GK 1)",
    notes: "Nike primary USWNT goalkeeper shirt from the 2003 FIFA Women's World Cup hosted in the United States.",
    kit: { baseHex: "#2e7d47", secondaryHex: "#1e1e20", accentHex: "#1e1e20", collarHex: "#1e1e20", numberHex: "#f7f5f0", pattern: "plain", longSleeve: true, collarStyle: "crew", crestKind: "usa" },
  },
  {
    id: "j-uswnt-2007-solo",
    category: "USWNT",
    island: "uswnt",
    bay: 2,
    face: "south",
    keeper: "Hope Solo / Briana Scurry",
    number: "18",
    team: "USWNT",
    year: 2007,
    tournament: "2007 FIFA Women's World Cup",
    brand: "Nike",
    colorsLabel: "Blue / Navy",
    designLabel: "Plain royal blue with navy trim",
    verifiedSource: "Football Kit Archive (USA Women 2007 GK 2)",
    notes: "Nike second USWNT goalkeeper shirt worn during the 2007 FIFA Women's World Cup in China.",
    kit: { baseHex: "#2560a8", secondaryHex: "#172a4f", accentHex: "#f2efe8", collarHex: "#172a4f", numberHex: "#f7f5f0", pattern: "plain", longSleeve: true, collarStyle: "vneck", crestKind: "usa" },
  },
  {
    id: "j-uswnt-2011-solo-purple",
    category: "USWNT",
    island: "uswnt",
    bay: 0,
    face: "north",
    keeper: "Hope Solo",
    number: "1",
    team: "USWNT",
    year: 2011,
    tournament: "2011 FIFA Women's World Cup",
    brand: "Nike",
    colorsLabel: "Purple",
    designLabel: "Plain purple (GK 1)",
    verifiedSource: "Football Kit Archive (USA Women 2011 GK 1)",
    notes: "Nike primary purple goalkeeper kit from the 2011 FIFA Women's World Cup in Germany, where Hope Solo won the Golden Glove.",
    kit: { baseHex: "#5c347d", secondaryHex: "#3e2257", accentHex: "#f2efe8", collarHex: "#3e2257", numberHex: "#f7f5f0", pattern: "plain", longSleeve: true, collarStyle: "crew", crestKind: "usa" },
  },
  {
    id: "j-uswnt-2011-solo-yellow",
    category: "USWNT",
    island: "uswnt",
    bay: 1,
    face: "north",
    keeper: "Hope Solo",
    number: "1",
    team: "USWNT",
    year: 2011,
    tournament: "2011 FIFA Women's World Cup",
    brand: "Nike",
    colorsLabel: "Yellow / Black",
    designLabel: "Plain yellow with black trim (GK 2)",
    verifiedSource: "Football Kit Archive (USA Women 2011 GK 2)",
    notes: "Nike alternate yellow-and-black goalkeeper kit worn by the USWNT during the 2011 FIFA Women's World Cup campaign.",
    kit: { baseHex: "#e8c42e", secondaryHex: "#1c1c1e", accentHex: "#1c1c1e", collarHex: "#1c1c1e", numberHex: "#1c1c1e", pattern: "plain", longSleeve: true, collarStyle: "crew", crestKind: "usa" },
  },
  {
    id: "j-uswnt-2023-naeher",
    category: "USWNT",
    island: "uswnt",
    bay: 2,
    face: "north",
    keeper: "Alyssa Naeher",
    number: "1",
    team: "USWNT",
    year: 2023,
    tournament: "2023 FIFA Women's World Cup",
    brand: "Nike",
    colorsLabel: "Blue / White",
    designLabel: "Nike 2023 GK template",
    verifiedSource: "Football Kit Archive (USA Women 2023 GK 1)",
    notes: "Nike primary USWNT goalkeeper jersey worn by Alyssa Naeher at the 2023 FIFA Women's World Cup in Australia and New Zealand.",
    kit: { baseHex: "#1d5fa7", secondaryHex: "#123d70", accentHex: "#f4f6f9", collarHex: "#f4f6f9", numberHex: "#f7f8fa", pattern: "graphic", longSleeve: true, collarStyle: "vneck", crestKind: "usa" },
  },

  // SOUTH ISLAND: USMNT (6 verified jerseys)
  {
    id: "j-usmnt-1994-meola",
    category: "USMNT",
    island: "usmnt",
    bay: 0,
    face: "north",
    keeper: "Tony Meola",
    number: "1",
    team: "USMNT",
    year: 1994,
    tournament: "1994 FIFA World Cup",
    brand: "adidas",
    colorsLabel: "Black / Green / White",
    designLabel: "1994 adidas Predator graphic",
    verifiedSource: "Football Kit Archive (USA 1994 GK 1)",
    notes: "Iconic 1994 FIFA World Cup home-soil adidas goalkeeper jersey worn by captain Tony Meola.",
    kit: { baseHex: "#1a1c1e", secondaryHex: "#2e8b4e", accentHex: "#f3f1ea", collarHex: "#2e8b4e", numberHex: "#f5f3ec", pattern: "predator-graphic", longSleeve: true, collarStyle: "vneck", crestKind: "usa" },
  },
  {
    id: "j-usmnt-1998-keller",
    category: "USMNT",
    island: "usmnt",
    bay: 1,
    face: "north",
    keeper: "Kasey Keller",
    number: "18",
    team: "USMNT",
    year: 1998,
    tournament: "1998 FIFA World Cup & Gold Cup",
    brand: "Nike",
    colorsLabel: "Navy / White / Red",
    designLabel: "Chest band",
    verifiedSource: "Football Kit Archive (USA 1998 GK 1)",
    notes: "Nike navy chest-band goalkeeper shirt worn in 1998, the year Kasey Keller shut out Brazil 1-0 at the Gold Cup.",
    kit: { baseHex: "#1b2b4b", secondaryHex: "#f2efe8", accentHex: "#c93434", collarHex: "#f2efe8", numberHex: "#1b2b4b", pattern: "chest-band", longSleeve: true, collarStyle: "vneck", crestKind: "usa" },
  },
  {
    id: "j-usmnt-2002-friedel",
    category: "USMNT",
    island: "usmnt",
    bay: 2,
    face: "north",
    keeper: "Brad Friedel",
    number: "1",
    team: "USMNT",
    year: 2002,
    tournament: "2002 FIFA World Cup",
    brand: "Nike",
    colorsLabel: "Gray / Blue",
    designLabel: "Plain cool gray with blue accents",
    verifiedSource: "Football Kit Archive (USA 2002 GK 1)",
    notes: "Nike primary goalkeeper jersey from the USMNT's historic 2002 World Cup quarterfinal run, where Brad Friedel saved two penalties.",
    kit: { baseHex: "#8d959e", secondaryHex: "#1f4788", accentHex: "#1f4788", collarHex: "#1f4788", numberHex: "#16263d", pattern: "plain", longSleeve: true, collarStyle: "crew", crestKind: "usa" },
  },
  {
    id: "j-usmnt-2010-howard",
    category: "USMNT",
    island: "usmnt",
    bay: 0,
    face: "south",
    keeper: "Tim Howard",
    number: "1",
    team: "USMNT",
    year: 2010,
    tournament: "2010 FIFA World Cup",
    brand: "Nike",
    colorsLabel: "Gray / Navy / Red",
    designLabel: "Diagonal sash",
    verifiedSource: "Football Kit Archive (USA 2010 GK 1)",
    notes: "Nike diagonal-sash goalkeeper jersey worn by Tim Howard in South Africa as the USMNT won Group C.",
    kit: { baseHex: "#9aa1a8", secondaryHex: "#1c2c4c", accentHex: "#c43030", collarHex: "#1c2c4c", numberHex: "#f5f4f0", pattern: "sash", longSleeve: true, collarStyle: "vneck", crestKind: "usa" },
  },
  {
    id: "j-usmnt-2014-howard",
    category: "USMNT",
    island: "usmnt",
    bay: 1,
    face: "south",
    keeper: "Tim Howard",
    number: "1",
    team: "USMNT",
    year: 2014,
    tournament: "2014 FIFA World Cup",
    brand: "Nike",
    colorsLabel: "Green / Black",
    designLabel: "Contrasting black sleeves",
    verifiedSource: "Football Kit Archive (USA 2014 GK 1)",
    notes: "Nike green-and-black goalkeeper kit from Brazil 2014, where Tim Howard set the World Cup record with 16 saves vs. Belgium.",
    kit: { baseHex: "#319b54", secondaryHex: "#191a1c", accentHex: "#191a1c", collarHex: "#191a1c", numberHex: "#f7f7f4", pattern: "contrasting-sleeves", longSleeve: true, collarStyle: "vneck", crestKind: "usa" },
  },
  {
    id: "j-usmnt-2022-turner",
    category: "USMNT",
    island: "usmnt",
    bay: 2,
    face: "south",
    keeper: "Matt Turner",
    number: "1",
    team: "USMNT",
    year: 2022,
    tournament: "2022 FIFA World Cup",
    brand: "Nike",
    colorsLabel: "Orange / Red",
    designLabel: "Stripes (GK 2)",
    verifiedSource: "Football Kit Archive (USA 2022 GK 2)",
    notes: "Nike orange-and-red goalkeeper kit from the 2022 FIFA World Cup in Qatar, where Matt Turner posted clean sheets vs. England and Iran.",
    kit: { baseHex: "#e66424", secondaryHex: "#b82924", accentHex: "#f7f3eb", collarHex: "#b82924", numberHex: "#f7f5f0", pattern: "stripes", longSleeve: false, collarStyle: "crew", crestKind: "usa" },
  },
];

/**
 * 14 Verified Club & College Championship Goalkeeper Jerseys mounted in walnut-and-brass
 * glass-front wall shadowboxes on the East, South, and West walls of Archive Room 4.
 * Every keeper, club/school, year, title, and kit colorway is verified from archival sources.
 */
export const ROOM4_WALL_JERSEYS: readonly VerifiedWallJersey[] = [
  // =========================================================================
  // EAST WALL (u = 53.62, facing -u): 4 MLS Cup Champions + 2 NASL Champions
  // =========================================================================
  {
    id: "j-mls-1998-thornton",
    category: "MLS",
    wall: "east",
    centerU: 58.50,
    centerV: -34.94,
    nu: -1,
    nv: 0,
    keeper: "Zach Thornton",
    number: "18",
    team: "Chicago Fire",
    year: 1998,
    tournament: "MLS Cup '98 Champion · MLS GK of the Year",
    brand: "Nike",
    colorsLabel: "Green / White",
    designLabel: "Plain emerald long-sleeve with white trim",
    verifiedSource: "Football Kit Archive (Chicago Fire 1998 GK 3, MLS Champion)",
    notes: "Zach Thornton anchored expansion side Chicago Fire to the 1998 MLS Cup and U.S. Open Cup double, winning MLS Goalkeeper of the Year.",
    kit: { baseHex: "#217a48", secondaryHex: "#175934", accentHex: "#f4f4f0", collarHex: "#f4f4f0", numberHex: "#f7f7f4", pattern: "plain", longSleeve: true, collarStyle: "vneck", crestKind: "club" },
  },
  {
    id: "j-mls-2009-rimando",
    category: "MLS",
    wall: "east",
    centerU: 58.50,
    centerV: -36.42,
    nu: -1,
    nv: 0,
    keeper: "Nick Rimando",
    number: "18",
    team: "Real Salt Lake",
    year: 2009,
    tournament: "MLS Cup 2009 Champion · MLS Cup MVP",
    brand: "adidas",
    colorsLabel: "Black / White",
    designLabel: "Stripes (adidas 2009 GK 1)",
    verifiedSource: "Football Kit Archive (Real Salt Lake 2009 GK 1, MLS Champion)",
    notes: "Nick Rimando stopped two LA Galaxy penalties in the MLS Cup 2009 shootout to earn MLS Cup MVP honors and lift RSL's first championship.",
    kit: { baseHex: "#1b1d20", secondaryHex: "#2d3138", accentHex: "#f2f2ee", collarHex: "#f2f2ee", numberHex: "#f7f7f4", pattern: "stripes", longSleeve: true, collarStyle: "vneck", crestKind: "club" },
  },
  {
    id: "j-mls-2021-frei",
    category: "MLS",
    wall: "east",
    centerU: 58.50,
    centerV: -37.90,
    nu: -1,
    nv: 0,
    keeper: "Stefan Frei",
    number: "24",
    team: "Seattle Sounders FC",
    year: 2021,
    tournament: "MLS · 2021 MLS Save of the Year",
    brand: "adidas",
    colorsLabel: "Pink / Purple",
    designLabel: "Pink with tonal wave graphic & purple side panels",
    verifiedSource: "Football Kit Archive (Seattle Sounders FC 2021 GK 1) & Seattle Sounders FC, 'Stefan Frei wins 2021 MLS Save of the Year' (Frei pictured in the pink shirt)",
    notes: "Stefan Frei won the 2021 MLS Save of the Year for his close-range kick save on Albert Rusnák in Seattle's match at Real Salt Lake on September 18, 2021, his second Save of the Year award after 2018.",
    kit: { baseHex: "#e8459a", secondaryHex: "#c62f80", accentHex: "#1d1b1f", collarHex: "#4b2354", numberHex: "#1d1b1f", pattern: "wave-graphic", longSleeve: true, collarStyle: "vneck", crestKind: "club", sidePanelHex: "#4a2350" },
  },

  {
    id: "j-mls-2024-mccarthy",
    category: "MLS",
    wall: "east",
    centerU: 58.50,
    centerV: -39.38,
    nu: -1,
    nv: 0,
    keeper: "John McCarthy",
    number: "77",
    team: "LA Galaxy",
    year: 2024,
    tournament: "MLS Cup 2024 Champion",
    brand: "adidas",
    colorsLabel: "Sky Blue / Purple / White",
    designLabel: "adidas 2024 graphic GK template",
    verifiedSource: "Football Kit Archive (LA Galaxy 2024 GK 1, MLS Champion)",
    notes: "John McCarthy backstopped LA Galaxy to their record sixth MLS Cup title in 2024, becoming a two-time MLS Cup champion.",
    kit: { baseHex: "#55a8dc", secondaryHex: "#4d357a", accentHex: "#f5f7fa", collarHex: "#4d357a", numberHex: "#ffffff", pattern: "graphic", longSleeve: true, collarStyle: "crew", crestKind: "club" },
  },
  {
    id: "j-nasl-1973-rigby",
    category: "NASL",
    wall: "east",
    centerU: 58.50,
    centerV: -40.86,
    nu: -1,
    nv: 0,
    keeper: "Bob Rigby",
    number: "1",
    team: "Philadelphia Atoms",
    year: 1973,
    tournament: "NASL Soccer Bowl '73 Champion",
    brand: "Classic Knit",
    colorsLabel: "Forest Green / White",
    designLabel: "Classic long-sleeve knit pullover with white chest mark",
    verifiedSource: "Sports Illustrated Cover (Sept. 3, 1973, Photo: John Iacono) & NASL Jerseys Archive",
    notes: "Rookie Bob Rigby led the expansion Philadelphia Atoms to the 1973 NASL title and became the first soccer player on the cover of Sports Illustrated.",
    kit: { baseHex: "#216b3b", secondaryHex: "#19522d", accentHex: "#f5f3ec", collarHex: "#216b3b", numberHex: "#f5f3ec", pattern: "plain", longSleeve: true, collarStyle: "crew", chestWordmark: "ATOMS", crestKind: "club" },
  },
  {
    id: "j-nasl-1977-messing",
    category: "NASL",
    wall: "east",
    centerU: 58.50,
    centerV: -42.34,
    nu: -1,
    nv: 0,
    keeper: "Shep Messing",
    number: "1",
    team: "New York Cosmos",
    year: 1977,
    tournament: "NASL Soccer Bowl '77 Champion · MVP",
    brand: "Umbro",
    colorsLabel: "Kelly Green / White",
    designLabel: "Collared kelly green long-sleeve goalie shirt",
    verifiedSource: "NASL Jerseys Archive & Ebbets Field Flannels NY Cosmos Goalie Jersey Record",
    notes: "Harvard grad and U.S. Olympian Shep Messing was named MVP of Soccer Bowl '77 as the New York Cosmos won Pelé's final competitive championship.",
    kit: { baseHex: "#1f8a44", secondaryHex: "#156330", accentHex: "#f5f3ec", collarHex: "#f5f3ec", numberHex: "#f5f3ec", pattern: "plain", longSleeve: true, collarStyle: "polo", chestWordmark: "COSMOS", crestKind: "club" },
  },

  // =========================================================================
  // SOUTH WALL (v = -43.74, facing +v): 3 NWSL + 2 WPS + 1 WUSA Champions
  // =========================================================================
  {
    id: "j-uswnt-1985-wyant",
    category: "USWNT",
    wall: "south",
    centerU: 45.241,
    centerV: -43.74,
    nu: 0,
    nv: 1,
    keeper: "Kim Wyant",
    number: "",
    team: "USWNT",
    year: 1985,
    tournament: "Mundialito, Jesolo · First USWNT Match",
    brand: "Unconfirmed",
    colorsLabel: "Gold-Yellow / Dark Navy",
    designLabel: "Long sleeves, dark crew collar, white 'USA' chest",
    verifiedSource: "Mike Ryan collection team photo of the first USWNT before its debut v Italy, Lido di Jesolo, 18 Aug 1985 (Sports Illustrated, Jun 2022; Sounder at Heart, Aug 2025); US Soccer / 1985 USWNT season archives (oversized men's uniforms with 'USA' lettering)",
    notes: "Kim Wyant started in goal for the first-ever USWNT match, a 1-0 loss to Italy in Lido di Jesolo on August 18, 1985. The squad was issued oversized hand-me-down men's kits. In the pre-match team photograph, Wyant (center, back row) wears a warm golden-yellow long-sleeve goalkeeper shirt with a dark navy ribbed crew collar and white block 'USA' lettering on the left chest (while backup keeper Ruth Harker beside her wears maroon). No manufacturer logo is legible on her shirt in the photograph.",
    kit: { baseHex: "#e5a317", secondaryHex: "#c9850c", accentHex: "#f6f4ee", collarHex: "#1b2234", numberHex: "#1b2234", pattern: "vintage-gk-1985", longSleeve: true, collarStyle: "crew", noCrest: true, usaLettering: true, usaLetteringHex: "#f6f4ee", noBrand: true, noNumber: true },
  },
  {
    id: "j-uswnt-1991-harvey",
    category: "USWNT",
    wall: "south",
    centerU: 47.222,
    centerV: -43.74,
    nu: 0,
    nv: 1,
    keeper: "Mary Harvey",
    number: "1",
    team: "USWNT",
    year: 1991,
    tournament: "1991 FIFA Women's World Cup Champion",
    brand: "adidas",
    colorsLabel: "Blue / Sky Blue",
    designLabel: "Polo with sky-blue stripes & sleeve dashes",
    verifiedSource: "Football Kit Archive (USA Women 1991 GK 1; Getty Images photo by Bob Thomas) & 1991 FIFA Women's World Cup squads (Harvey #1)",
    notes: "Mary Harvey played every minute of all six United States matches at the first FIFA Women's World Cup in China in 1991, recording three shutouts as the USA won the title.",
    kit: { baseHex: "#1f3f9c", secondaryHex: "#6fb6e6", accentHex: "#8f8cf0", collarHex: "#1a3486", numberHex: "#f4f4f2", pattern: "harvey-stripes", longSleeve: true, collarStyle: "polo", crestKind: "usa" },
  },

  {
    id: "j-nwsl-2025-bixby",
    category: "NWSL",
    wall: "south",
    centerU: 49.203,
    centerV: -43.74,
    nu: 0,
    nv: 1,
    keeper: "Bella Bixby (née Geist)",
    number: "1",
    team: "Portland Thorns FC",
    year: 2025,
    tournament: "NWSL · 2022 NWSL Champion Club",
    brand: "Nike",
    colorsLabel: "Green / Dark Green",
    designLabel: "Stripes (Nike NWSL GK 1)",
    verifiedSource: "Football Kit Archive (Portland Thorns 2025 GK 1)",
    notes: "Portland native Bella Bixby (née Geist) shut out Kansas City Current 2-0 in the 2022 NWSL Championship; represented here in Portland's striped green Nike GK kit.",
    kit: { baseHex: "#28844c", secondaryHex: "#195a33", accentHex: "#f4f4ee", collarHex: "#195a33", numberHex: "#f7f7f4", pattern: "stripes", longSleeve: false, collarStyle: "crew", crestKind: "club" },
  },
  {
    id: "j-nwsl-2026-murphy",
    category: "NWSL",
    wall: "south",
    centerU: 51.184,
    centerV: -43.74,
    nu: 0,
    nv: 1,
    keeper: "Casey Murphy",
    number: "1",
    team: "North Carolina Courage",
    year: 2026,
    tournament: "NWSL · 2× NWSL Challenge Cup Champion",
    brand: "Nike",
    colorsLabel: "White / Purple / Gray",
    designLabel: "Nike NWSL graphic goalkeeper shirt",
    verifiedSource: "Football Kit Archive (North Carolina Courage 2026 GK 2)",
    notes: "USWNT and North Carolina Courage standout Casey Murphy helped NC Courage lift back-to-back NWSL Challenge Cup trophies (2022–2023).",
    kit: { baseHex: "#eef0f3", secondaryHex: "#5f3e8c", accentHex: "#8c929c", collarHex: "#5f3e8c", numberHex: "#2a2038", pattern: "graphic", longSleeve: false, collarStyle: "crew", crestKind: "club" },
  },
  {
    id: "j-wps-2010-barnhart",
    category: "WPS",
    wall: "south",
    centerU: 53.165,
    centerV: -43.74,
    nu: 0,
    nv: 1,
    keeper: "Nicole Barnhart",
    number: "1",
    team: "FC Gold Pride",
    year: 2010,
    tournament: "2010 WPS Champion · WPS GK of the Year",
    brand: "PUMA",
    colorsLabel: "Bright Orange / Charcoal",
    designLabel: "PUMA long-sleeve with charcoal shoulder yoke",
    verifiedSource: "Wikimedia Commons Match Photo (2010 WPS Championship, Sept. 26, 2010)",
    notes: "Nicole Barnhart kept a 4-0 clean sheet in the 2010 WPS Championship Final at Pioneer Stadium, earning WPS Goalkeeper of the Year honors.",
    kit: { baseHex: "#f07824", secondaryHex: "#474a4f", accentHex: "#f5f4f0", collarHex: "#474a4f", numberHex: "#242426", pattern: "shoulder-yoke", longSleeve: true, collarStyle: "vneck", crestKind: "club" },
  },
  {
    id: "j-wps-2010-harris",
    category: "WPS",
    wall: "south",
    centerU: 55.146,
    centerV: -43.74,
    nu: 0,
    nv: 1,
    keeper: "Ashlyn Harris",
    number: "24",
    team: "Saint Louis Athletica",
    year: 2010,
    tournament: "WPS · 2011 WPS Champion & GK of the Year",
    brand: "PUMA",
    colorsLabel: "Slate Gray / White / Orange",
    designLabel: "PUMA chest graphic with bright orange shoulder piping",
    verifiedSource: "Wikimedia Commons Match Photo (AshlynHarris-pic2010.jpg, May 15, 2010)",
    notes: "Future 2011 WPS Champion and WPS Goalkeeper of the Year Ashlyn Harris in PUMA's distinctive 2010 WPS goalkeeper design.",
    kit: { baseHex: "#5d6066", secondaryHex: "#e8eaed", accentHex: "#f26b21", collarHex: "#f26b21", numberHex: "#ffffff", pattern: "chest-band", longSleeve: false, collarStyle: "vneck", crestKind: "club" },
  },
  {
    id: "j-wusa-2001-beene",
    category: "WUSA",
    wall: "south",
    centerU: 57.127,
    centerV: -43.74,
    nu: 0,
    nv: 1,
    keeper: "LaKeysia Beene",
    number: "1",
    team: "San Jose CyberRays",
    year: 2001,
    tournament: "2001 WUSA Founders Cup Champion · GK of the Year",
    brand: "Umbro",
    colorsLabel: "Tangerine Orange / Black / White",
    designLabel: "Umbro short-sleeve with black side panels & white raglan piping",
    verifiedSource: "History San Jose Research Library / Calisphere (2012-67-9, game-worn Umbro jersey)",
    notes: "LaKeysia Beene led the inaugural 2001 WUSA in saves with six straight shutouts, winning WUSA Goalkeeper of the Year and Founders Cup I.",
    kit: { baseHex: "#f08a4b", secondaryHex: "#1c1d22", accentHex: "#f7f7f5", collarHex: "#1c1d22", numberHex: "#1a1b20", pattern: "side-panels", longSleeve: false, collarStyle: "crew", crestKind: "club" },
  },

  // =========================================================================
  // WEST ENTRY-WALL PIERS (u = 43.87, facing +u): NCAA Division I Champions
  // =========================================================================
  {
    id: "j-ncaa-2019-meyer",
    category: "NCAA",
    wall: "west",
    centerU: 43.87,
    centerV: -35.44,
    nu: 1,
    nv: 0,
    keeper: "Katie Meyer",
    number: "19",
    team: "Stanford Cardinal",
    year: 2019,
    tournament: "2019 NCAA Division I Women's Champion",
    brand: "Nike",
    colorsLabel: "Emerald Green / Cardinal Red / White",
    designLabel: "Nike short-sleeve; cardinal V-neck & chest wordmark",
    verifiedSource: "Stanford University Athletics 2019 Official Portrait & NCAA College Cup Record",
    notes: "Katie Meyer made two clutch penalty-kick saves against North Carolina in the 2019 NCAA College Cup Final shootout to deliver Stanford's third national title.",
    kit: { baseHex: "#169c5b", secondaryHex: "#107a46", accentHex: "#b82234", collarHex: "#b82234", numberHex: "#ffffff", numberOutlineHex: "#b82234", pattern: "plain", longSleeve: false, collarStyle: "vneck", chestWordmark: "STANFORD", crestKind: "college" },
  },
  {
    id: "j-ncaa-2021-marks",
    category: "NCAA",
    wall: "west",
    centerU: 43.87,
    centerV: -41.84,
    nu: 1,
    nv: 0,
    keeper: "George Marks",
    number: "1",
    team: "Clemson Tigers",
    year: 2021,
    tournament: "2021 NCAA Division I Men's Champion",
    brand: "Nike",
    colorsLabel: "Royal Purple / Dark Violet / White",
    designLabel: "Nike long-sleeve topographical wave graphic with purple raglan sleeves",
    verifiedSource: "Clemson University Athletics 2021–22 Official Portrait & NCAA College Cup Record",
    notes: "Senior captain George Marks posted a 2-0 shutout over Washington in the 2021 Men's College Cup Final to bring Clemson its third NCAA championship.",
    kit: { baseHex: "#4d2b8c", secondaryHex: "#2e1659", accentHex: "#f56600", collarHex: "#5d3aa1", numberHex: "#ffffff", pattern: "topo-waves", longSleeve: true, collarStyle: "crew", crestKind: "college" },
  },

  // =========================================================================
  // NORTH WALL (v = -33.54, facing -v): flanking the Top Performances screen
  // (GKH-350: replaces the "Step Into the Crease" poster and the Room 4 intro poster)
  // =========================================================================
  {
    id: "j-usmnt-1950-borghi",
    category: "USMNT",
    wall: "north",
    centerU: 45.32,
    centerV: -33.54,
    nu: 0,
    nv: -1,
    keeper: "Frank Borghi",
    number: "1",
    team: "USMNT",
    year: 1950,
    tournament: "1950 FIFA World Cup · USA 1–0 England",
    brand: "Unbranded",
    colorsLabel: "Light-tone cotton (B&W photos)",
    designLabel: "Heavy knit short-sleeve, ribbed crew, large USA shield",
    verifiedSource: "1950 USA v England team photograph, Belo Horizonte, 29 June 1950 (Alamy GBD14C: back row center, Frank Borghi); match photographs (Getty 3247975, El Gráfico); Squad Numbers 1950 USA shirt-number audit (Borghi #1)",
    notes: "Frank Borghi kept a clean sheet as the United States stunned England 1-0 in Belo Horizonte on June 29, 1950, the 'Miracle on Grass'. Period photographs show him in a heavy-knit short-sleeve athletic shirt with a wide ribbed crew neck and a large, prominent 'U.S.A.' striped shield centered on the chest (without his outfield teammates' diagonal sash). In black-and-white photos his shirt reads noticeably darker than the outfielders' bright white jerseys, though its exact hue (heather gray, pale yellow, or powder blue) is undocumented; it is rendered in archival heather stone cotton.",
    kit: { baseHex: "#cbc6ba", secondaryHex: "#b3ada0", accentHex: "#ece8dd", collarHex: "#c2bdb0", numberHex: "#20242c", pattern: "vintage-knit-1950", longSleeve: false, collarStyle: "crew", crestKind: "usa", centerCrest: true, vintage1950Shield: true, noNumber: true, noBrand: true },
  },
  {
    id: "j-usmnt-1930-douglas",
    category: "USMNT",
    wall: "north",
    centerU: 47.40,
    centerV: -33.54,
    nu: 0,
    nv: -1,
    keeper: "Jimmy Douglas",
    number: "",
    team: "USMNT",
    year: 1930,
    tournament: "1930 FIFA World Cup · Third Place",
    brand: "Unbranded",
    colorsLabel: "Dark Red / USA Shield",
    designLabel: "Dark red long-sleeve, V-neck, centered USA shield",
    verifiedSource: "Football Kit Archive (USA 1930 GK 1) & Cores das Copas (Estados Unidos 1930, uniforme de goleiro); Wikimedia Commons portrait of Jimmy Douglas in the USA shield shirt",
    notes: "Jimmy Douglas kept goal for the United States at the first FIFA World Cup in Uruguay in 1930, where the USA finished third, and recorded the first clean sheet in World Cup history.",
    kit: { baseHex: "#8e1214", secondaryHex: "#6e0d0f", accentHex: "#f4f2ec", collarHex: "#7a0f11", numberHex: "#f4f2ec", pattern: "plain", longSleeve: true, collarStyle: "vneck", crestKind: "usa", centerCrest: true, noNumber: true, noBrand: true },
  },
  {
    id: "j-nasl-1978-dubose",
    category: "NASL",
    wall: "north",
    centerU: 54.98,
    centerV: -33.54,
    nu: 0,
    nv: -1,
    keeper: "Winston DuBose",
    number: "18",
    team: "Tampa Bay Rowdies",
    year: 1978,
    tournament: "NASL · Tampa Bay Rowdies Goalkeeper",
    brand: "Unbranded",
    colorsLabel: "Red / Gold / White",
    designLabel: "Red with gold sleeve stripes & script 'Rowdies'",
    verifiedSource: "NASLJerseys.com (Tampa Bay Rowdies 77–78 & 1978 Goalie Winston DuBose photos; DuBose born Orlando, Florida, USA, #18 in 1977–78)",
    notes: "Orlando-born Winston DuBose, a United States international from 1979 to 1985, wore the Rowdies' red goalkeeper shirt with gold sleeve stripes and the script 'Rowdies' across the chest.",
    kit: { baseHex: "#b3202a", secondaryHex: "#d8a93a", accentHex: "#f3efe4", collarHex: "#f3efe4", numberHex: "#f3efe4", pattern: "sleeve-stripes", longSleeve: true, collarStyle: "vneck", crestKind: "club", chestWordmark: "Rowdies", noBrand: true, frontNumber: "18" },
  },
  {
    id: "j-usmnt-1990-meola",
    category: "USMNT",
    wall: "north",
    centerU: 57.055,
    centerV: -33.54,
    nu: 0,
    nv: -1,
    keeper: "Tony Meola",
    number: "1",
    team: "USMNT",
    year: 1990,
    tournament: "1990 FIFA World Cup · Italia '90",
    brand: "adidas",
    colorsLabel: "Yellow / Slate-Black / Silver-Gray",
    designLabel: "Diagonal splatter graphic, gray polo & 3-stripes",
    verifiedSource: "Getty Images match & anthem photographs of Tony Meola v Czechoslovakia (Florence, 10 June 1990; Getty 2153682544 & 79653883) and v Italy (Rome, 14 June 1990); 1990 USMNT team photo",
    notes: "Tony Meola played every minute in goal for the United States at Italia '90, the country's first World Cup in 40 years. Match and anthem photographs confirm his bright canary-yellow adidas long-sleeve template with a deep slate-charcoal diagonal brush-stroke and paint-splatter graphic across the torso, light silver-gray fold-over polo collar, three silver-gray shoulder/sleeve stripes, quilted yellow elbow pads, three gray wrist stripes, and a black adidas trefoil on the right chest. The front carried no number, and his left chest is obscured by his glove in the pre-match photos.",
    kit: { baseHex: "#f6d92c", secondaryHex: "#cfd4d9", accentHex: "#18303d", collarHex: "#cfd4d9", numberHex: "#18303d", pattern: "italia90-scribble", longSleeve: true, collarStyle: "polo", noCrest: true, noNumber: true, trefoilBrand: true },
  },
];

export const ROOM4_ALL_JERSEYS: readonly VerifiedJerseyEntry[] = [
  ...ROOM4_VERIFIED_JERSEYS,
  ...ROOM4_WALL_JERSEYS,
];

export function findRoom4Jersey(id: string): VerifiedJerseyEntry | undefined {
  return ROOM4_ALL_JERSEYS.find((j) => j.id === id);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Unified mounted-jersey silhouette (one seamless garment: torso + both sleeves)
// Shape coordinates are meters, y up, centered on the chest.
// ---------------------------------------------------------------------------
interface JerseyDims {
  minX: number; maxX: number; minY: number; maxY: number;
}

const JERSEY_BOUNDS: JerseyDims = { minX: -0.50, maxX: 0.50, minY: -0.44, maxY: 0.40 };

function buildJerseyShape(longSleeve: boolean, collar: "vneck" | "crew" | "polo"): THREE.Shape {
  const s = new THREE.Shape();
  // Sleeves hang down alongside the torso (museum-pinned), not out sideways.
  // Right-side landmarks, mirrored for the left.
  const shX = 0.286, shY = 0.312;          // shoulder point
  const cuffOutTopX = longSleeve ? 0.356 : 0.350;
  const cuffOutTopY = longSleeve ? -0.150 : 0.062;
  const cuffOutBotX = longSleeve ? 0.338 : 0.336;
  const cuffOutBotY = longSleeve ? -0.258 : -0.052;
  const cuffInX = longSleeve ? 0.258 : 0.262;
  const cuffInY = longSleeve ? -0.232 : -0.028;
  const armX = 0.228, armY = 0.098;        // underarm
  const sideX = 0.214;
  const hemY = -0.392;

  // Left cuff, outer lower corner, up the cuff end
  s.moveTo(-cuffOutBotX, cuffOutBotY);
  s.quadraticCurveTo(-cuffOutTopX - 0.006, (cuffOutBotY + cuffOutTopY) / 2, -cuffOutTopX, cuffOutTopY);
  // Outer sleeve rising into the shoulder
  s.bezierCurveTo(-cuffOutTopX - 0.004, cuffOutTopY + 0.14, -0.338, shY - 0.02, -shX, shY);
  // Broad shoulder sloping gently up to the collar
  s.quadraticCurveTo(-0.210, 0.342, -0.104, 0.352);
  // Neckline
  if (collar === "vneck") {
    s.quadraticCurveTo(-0.070, 0.330, -0.040, 0.300);
    s.quadraticCurveTo(-0.018, 0.276, 0.0, 0.262);
    s.quadraticCurveTo(0.018, 0.276, 0.040, 0.300);
    s.quadraticCurveTo(0.070, 0.330, 0.104, 0.352);
  } else {
    s.bezierCurveTo(-0.086, 0.300, -0.052, 0.282, 0.0, 0.280);
    s.bezierCurveTo(0.052, 0.282, 0.086, 0.300, 0.104, 0.352);
  }
  // Right shoulder
  s.quadraticCurveTo(0.210, 0.342, shX, shY);
  // Outer right sleeve dropping down to the cuff
  s.bezierCurveTo(0.338, shY - 0.02, cuffOutTopX + 0.004, cuffOutTopY + 0.14, cuffOutTopX, cuffOutTopY);
  // Cuff end
  s.quadraticCurveTo(cuffOutTopX + 0.006, (cuffOutBotY + cuffOutTopY) / 2, cuffOutBotX, cuffOutBotY);
  s.lineTo(cuffInX, cuffInY);
  // Inner sleeve back up to the underarm
  s.quadraticCurveTo(cuffInX - 0.012, (cuffInY + armY) / 2 + 0.02, armX, armY);
  // Small underarm notch, then torso side
  s.quadraticCurveTo(sideX + 0.006, armY - 0.012, sideX, 0.040);
  s.quadraticCurveTo(sideX - 0.010, -0.120, sideX - 0.004, -0.240);
  s.quadraticCurveTo(sideX, -0.340, sideX + 0.002, hemY + 0.012);
  s.quadraticCurveTo(sideX - 0.006, hemY - 0.004, sideX - 0.030, hemY - 0.006);
  // Hem
  s.quadraticCurveTo(0.0, hemY - 0.022, -sideX + 0.030, hemY - 0.006);
  s.quadraticCurveTo(-sideX + 0.006, hemY - 0.004, -sideX - 0.002, hemY + 0.012);
  s.quadraticCurveTo(-sideX, -0.340, -sideX + 0.004, -0.240);
  s.quadraticCurveTo(-sideX + 0.010, -0.120, -sideX, 0.040);
  s.quadraticCurveTo(-sideX - 0.006, armY - 0.012, -armX, armY);
  // Inner left sleeve down to the cuff
  s.quadraticCurveTo(-cuffInX + 0.012, (cuffInY + armY) / 2 + 0.02, -cuffInX, cuffInY);
  s.lineTo(-cuffOutBotX, cuffOutBotY);
  s.closePath();
  return s;
}

const jerseyGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Single unified garment mesh: beveled extrusion of the full jersey silhouette,
 * with a gentle chest fullness and soft vertical drape, planar UVs mapped 1:1
 * onto the silhouette bounding box.
 */
function getJerseyGeometry(longSleeve: boolean, collar: "vneck" | "crew" | "polo"): THREE.BufferGeometry {
  const key = (longSleeve ? "L" : "S") + collar;
  const cached = jerseyGeoCache.get(key);
  if (cached) return cached;

  const shape = buildJerseyShape(longSleeve, collar);
  const depth = 0.014;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelOffset: 0,
    bevelSegments: 3,
    curveSegments: 18,
    steps: 1,
  });

  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const B = JERSEY_BOUNDS;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Gentle chest fullness on the front half + soft vertical drape ripples
    const frontness = THREE.MathUtils.clamp((z - depth * 0.35) / (depth * 0.65 + 0.005), 0, 1);
    const nx = x / 0.24;
    const ny = (y + 0.02) / 0.40;
    const chest = Math.exp(-(nx * nx * 1.1 + (ny - 0.25) * (ny - 0.25) * 1.6));
    const drape = Math.cos(x * 46.0) * 0.0022 * THREE.MathUtils.clamp((-y + 0.12) / 0.5, 0, 1) * (Math.abs(x) < 0.24 ? 1 : 0.35);
    z += frontness * (0.010 * chest + drape);
    pos.setZ(i, z);
    uv[i * 2] = (x - B.minX) / (B.maxX - B.minX);
    uv[i * 2 + 1] = (y - B.minY) / (B.maxY - B.minY);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  bakeMuseumLightingVertexColors(geo, 0.80, 0.24);
  jerseyGeoCache.set(key, geo);
  return geo;
}

// Canvas helpers mapping shape meters -> texture pixels
const TEX = 1024;
function tx(x: number): number {
  return ((x - JERSEY_BOUNDS.minX) / (JERSEY_BOUNDS.maxX - JERSEY_BOUNDS.minX)) * TEX;
}
function ty(y: number): number {
  return (1 - (y - JERSEY_BOUNDS.minY) / (JERSEY_BOUNDS.maxY - JERSEY_BOUNDS.minY)) * TEX;
}

function traceJerseyPath(g: CanvasRenderingContext2D, longSleeve: boolean, collar: "vneck" | "crew" | "polo"): void {
  const pts = buildJerseyShape(longSleeve, collar).getPoints(48);
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(tx(p.x), ty(p.y)) : g.lineTo(tx(p.x), ty(p.y))));
  g.closePath();
}

function shade(hex: string, amt: number): string {
  const c = new THREE.Color(hex);
  if (amt >= 0) c.lerp(new THREE.Color("#ffffff"), amt);
  else c.lerp(new THREE.Color("#000000"), -amt);
  return "#" + c.getHexString();
}

/**
 * 1024x1024 museum texture for one face of the unified jersey.
 * side = "front" draws crest, brand, chest number; "back" draws surname + back number.
 */
function drawJerseyFaceTexture(j: VerifiedJerseyEntry, side: "front" | "back"): THREE.CanvasTexture {
  const [c, g] = makeCanvas(TEX, TEX);
  const k = j.kit;
  const collar = k.collarStyle ?? "vneck";

  // Outside the silhouette: neutral (only bevel edges sample near the outline)
  g.fillStyle = k.baseHex;
  g.fillRect(0, 0, TEX, TEX);

  g.save();
  traceJerseyPath(g, k.longSleeve, collar);
  g.clip();

  // Base cloth with a soft top-lit gradient
  const baseGrad = g.createLinearGradient(0, ty(0.36), 0, ty(-0.41));
  baseGrad.addColorStop(0, shade(k.baseHex, 0.06));
  baseGrad.addColorStop(0.45, k.baseHex);
  baseGrad.addColorStop(1, shade(k.baseHex, -0.08));
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, TEX, TEX);

  const sleeveCol = k.pattern === "contrasting-sleeves" || k.pattern === "predator-graphic" ? k.secondaryHex : null;

  // Kit patterns
  if (k.pattern === "chest-band") {
    g.fillStyle = k.secondaryHex;
    g.fillRect(0, ty(0.13), TEX, ty(-0.02) - ty(0.13));
    g.fillStyle = k.accentHex;
    g.fillRect(0, ty(0.145), TEX, ty(0.13) - ty(0.145));
    g.fillRect(0, ty(-0.02), TEX, ty(-0.035) - ty(-0.02));
  } else if (k.pattern === "sash") {
    g.fillStyle = k.accentHex;
    g.beginPath();
    g.moveTo(tx(0.30), ty(0.40)); g.lineTo(tx(0.46), ty(0.40)); g.lineTo(tx(-0.10), ty(-0.44)); g.lineTo(tx(-0.28), ty(-0.44));
    g.closePath(); g.fill();
    g.fillStyle = k.secondaryHex;
    g.beginPath();
    g.moveTo(tx(0.325), ty(0.40)); g.lineTo(tx(0.43), ty(0.40)); g.lineTo(tx(-0.13), ty(-0.44)); g.lineTo(tx(-0.25), ty(-0.44));
    g.closePath(); g.fill();
  } else if (k.pattern === "predator-graphic") {
    g.fillStyle = k.secondaryHex;
    g.beginPath(); g.moveTo(tx(-0.5), ty(0.22)); g.lineTo(tx(-0.10), ty(0.04)); g.lineTo(tx(-0.5), ty(-0.16)); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(tx(0.5), ty(0.18)); g.lineTo(tx(0.09), ty(-0.02)); g.lineTo(tx(0.5), ty(-0.24)); g.closePath(); g.fill();
    g.fillStyle = k.accentHex;
    g.beginPath(); g.moveTo(tx(-0.5), ty(0.17)); g.lineTo(tx(-0.16), ty(0.04)); g.lineTo(tx(-0.5), ty(-0.10)); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(tx(0.5), ty(0.13)); g.lineTo(tx(0.15), ty(-0.02)); g.lineTo(tx(0.5), ty(-0.18)); g.closePath(); g.fill();
  } else if (k.pattern === "stripes") {
    g.fillStyle = k.secondaryHex;
    const n = 11;
    for (let i = 0; i < n; i++) {
      const x0 = -0.5 + (i / n) * 1.0;
      if (i % 2 === 0) g.fillRect(tx(x0), 0, tx(x0 + 0.045) - tx(x0), TEX);
    }
  } else if (k.pattern === "side-panels") {
    g.fillStyle = k.secondaryHex;
    g.beginPath();
    g.moveTo(tx(-0.5), ty(0.16)); g.lineTo(tx(-0.19), ty(0.16)); g.lineTo(tx(-0.20), ty(-0.44)); g.lineTo(tx(-0.5), ty(-0.44));
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(tx(0.5), ty(0.16)); g.lineTo(tx(0.19), ty(0.16)); g.lineTo(tx(0.20), ty(-0.44)); g.lineTo(tx(0.5), ty(-0.44));
    g.closePath(); g.fill();
    g.strokeStyle = k.accentHex;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(tx(-0.15), ty(0.40)); g.lineTo(tx(-0.19), ty(0.16)); g.lineTo(tx(-0.20), ty(-0.44));
    g.moveTo(tx(0.15), ty(0.40)); g.lineTo(tx(0.19), ty(0.16)); g.lineTo(tx(0.20), ty(-0.44));
    g.stroke();
  } else if (k.pattern === "shoulder-yoke") {
    g.fillStyle = k.secondaryHex;
    g.beginPath();
    g.moveTo(tx(-0.5), ty(0.40)); g.lineTo(tx(0.5), ty(0.40)); g.lineTo(tx(0.5), ty(0.25));
    g.quadraticCurveTo(tx(0.30), ty(0.19), tx(0.20), ty(0.25));
    g.lineTo(tx(-0.20), ty(0.25));
    g.quadraticCurveTo(tx(-0.30), ty(0.19), tx(-0.5), ty(0.25));
    g.closePath(); g.fill();
  } else if (k.pattern === "topo-waves") {
    g.strokeStyle = k.secondaryHex;
    g.lineWidth = 7;
    for (let y = 0.38; y > -0.44; y -= 0.024) {
      g.beginPath();
      for (let x = -0.5; x <= 0.5; x += 0.012) {
        const yy = y + Math.sin(x * 22 + y * 9) * 0.012 + Math.cos(x * 9 - y * 5) * 0.007;
        if (x === -0.5) g.moveTo(tx(x), ty(yy));
        else g.lineTo(tx(x), ty(yy));
      }
      g.stroke();
    }
  } else if (k.pattern === "harvey-stripes") {
    // 1991 USWNT GK: sky-blue vertical stripes over royal blue, broken-dash columns on the sleeves,
    // pale diagonal streaks on the wearer's right chest.
    g.fillStyle = k.secondaryHex;
    for (const x0 of [-0.19, -0.095, 0.0, 0.095]) {
      g.fillRect(tx(x0), 0, tx(x0 + 0.048) - tx(x0), TEX);
    }
    g.fillStyle = shade(k.secondaryHex, -0.05);
    for (const sgn of [-1, 1]) {
      for (const cx of [0.262, 0.292, 0.322, 0.350]) {
        for (let y = 0.36; y > -0.30; y -= 0.036) {
          const w = tx(0.011) - tx(0);
          const yy = ty(y);
          const hh = ty(y - 0.022) - yy;
          g.fillRect(tx(sgn * cx) - w / 2, yy, w, hh);
        }
      }
    }
    g.strokeStyle = k.accentHex;
    g.globalAlpha = 0.55;
    g.lineWidth = 5;
    for (let i = 0; i < 7; i++) {
      const x0 = -0.215 + i * 0.022;
      g.beginPath();
      g.moveTo(tx(x0), ty(0.30));
      g.lineTo(tx(x0 + 0.07), ty(0.17));
      g.stroke();
    }
    g.globalAlpha = 1;
  } else if (k.pattern === "wave-graphic") {
    // 2021 Sounders pink GK: tonal flowing wave lines across the shirt
    g.strokeStyle = k.secondaryHex;
    g.globalAlpha = 0.75;
    g.lineWidth = 4;
    for (let y = 0.40; y > -0.46; y -= 0.030) {
      g.beginPath();
      for (let x = -0.5; x <= 0.5; x += 0.01) {
        const yy = y + Math.sin(x * 14 + y * 6) * 0.014 + Math.sin(x * 31 - y * 3) * 0.004;
        if (x === -0.5) g.moveTo(tx(x), ty(yy));
        else g.lineTo(tx(x), ty(yy));
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  } else if (k.pattern === "sleeve-stripes") {
    // 1978 Rowdies GK: gold stripes running along each sleeve
    g.strokeStyle = k.secondaryHex;
    g.lineWidth = 6;
    for (const sgn of [-1, 1]) {
      for (const off of [0.0, 0.016]) {
        g.beginPath();
        g.moveTo(tx(sgn * (0.318 + off)), ty(0.33));
        g.quadraticCurveTo(tx(sgn * (0.345 + off)), ty(0.05), tx(sgn * (0.318 + off)), ty(-0.27));
        g.stroke();
      }
    }
  } else if (k.pattern === "italia90-scribble") {
    // Authentic 1990 USMNT adidas GK (Tony Meola, Italia '90):
    // Confined to the torso panel (shoulders & sleeves remain clean canary yellow).
    // Kinetic diagonal whip-stroke / zig-zag brush lines (~55 deg) + organic paint-splatter
    // clusters in deep slate-teal/charcoal, silver-gray 3-stripes on shoulders/sleeves,
    // quilted yellow elbow pads, and 3 silver-gray wrist bands.
    g.save();
    // Clip graphic cleanly to the torso panel
    g.beginPath();
    g.moveTo(tx(-0.212), ty(0.305));
    g.lineTo(tx(0.212), ty(0.305));
    g.lineTo(tx(0.214), ty(-0.40));
    g.lineTo(tx(-0.214), ty(-0.40));
    g.closePath();
    g.clip();

    // Subtle warm sunlit tonal modulation across torso
    const torsoGrad = g.createLinearGradient(tx(-0.21), ty(0.30), tx(0.21), ty(-0.38));
    torsoGrad.addColorStop(0, "rgba(255,248,185,0.22)");
    torsoGrad.addColorStop(0.5, "rgba(246,217,44,0.0)");
    torsoGrad.addColorStop(1, "rgba(196,158,10,0.12)");
    g.fillStyle = torsoGrad;
    g.fillRect(tx(-0.22), ty(0.32), tx(0.44) - tx(0), ty(-0.42) - ty(0.32));

    let seed = 19900610;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    // Layer 1: Secondary tonal slate-teal diagonal brush ribbons
    g.lineCap = "round";
    g.lineJoin = "round";
    const drawDiagonalRibbon = (
      x0: number, y0: number, len: number, angleDeg: number, zigs: number,
      width: number, color: string, alpha: number
    ) => {
      const rad = (angleDeg * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      const px = -dy, py = dx;
      g.strokeStyle = color;
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.beginPath();
      let cx = x0, cy = y0;
      g.moveTo(tx(cx), ty(cy));
      for (let z = 0; z < zigs; z++) {
        const fwd = (len / zigs) * (0.7 + rnd() * 0.65);
        const side = (z % 2 === 0 ? 1 : -1) * (0.012 + rnd() * 0.024);
        const nx = cx + dx * fwd + px * side;
        const ny = cy + dy * fwd + py * side;
        const mx = (cx + nx) * 0.5 + px * (rnd() - 0.5) * 0.014;
        const my = (cy + ny) * 0.5 + py * (rnd() - 0.5) * 0.014;
        g.quadraticCurveTo(tx(mx), ty(my), tx(nx), ty(ny));
        // Sharp whip return-flick on some strokes
        if (rnd() > 0.45) {
          const rx = nx - dx * (fwd * 0.55) + px * (side * 0.45);
          const ry = ny - dy * (fwd * 0.55) + py * (side * 0.45);
          g.lineTo(tx(rx), ty(ry));
          cx = rx; cy = ry;
        } else {
          cx = nx; cy = ny;
        }
      }
      g.stroke();
    };

    // Dense energetic diagonal brush clusters (lower-left to upper-right, ~52-62 deg)
    for (let i = 0; i < 42; i++) {
      const bx = -0.23 + rnd() * 0.42;
      const by = -0.40 + rnd() * 0.66;
      const len = 0.14 + rnd() * 0.22;
      const ang = 46 + rnd() * 20;
      drawDiagonalRibbon(bx, by, len, ang, 3 + Math.floor(rnd() * 3), 1.6 + rnd() * 2.2, "#244757", 0.72);
    }
    // Crisp primary dark slate-charcoal whip-strokes
    for (let i = 0; i < 34; i++) {
      const bx = -0.22 + rnd() * 0.42;
      const by = -0.38 + rnd() * 0.64;
      const len = 0.12 + rnd() * 0.24;
      const ang = 48 + rnd() * 18;
      drawDiagonalRibbon(bx, by, len, ang, 3 + Math.floor(rnd() * 4), 1.8 + rnd() * 2.6, k.accentHex, 0.90);
    }
    // A few fine counter-angle intersecting lines for authentic screen-print weave
    for (let i = 0; i < 14; i++) {
      const bx = -0.20 + rnd() * 0.40;
      const by = -0.32 + rnd() * 0.58;
      const len = 0.08 + rnd() * 0.14;
      const ang = 115 + rnd() * 25;
      drawDiagonalRibbon(bx, by, len, ang, 2 + Math.floor(rnd() * 2), 1.3 + rnd() * 1.4, "#1e3c4a", 0.62);
    }

    // Layer 2: Organic paint-splatter & ink-blotch clusters (concentrated on left/right chest flanks & diagonal bands)
    const splatterCenters: [number, number, number][] = [
      [-0.175, 0.18, 0.055], [-0.155, 0.04, 0.060], [-0.14, -0.14, 0.055], [-0.10, -0.28, 0.050],
      [0.165, 0.16, 0.055], [0.155, -0.02, 0.060], [0.135, -0.18, 0.055], [0.06, 0.22, 0.048],
      [-0.03, 0.06, 0.052], [0.04, -0.10, 0.055], [-0.06, -0.22, 0.048], [0.11, -0.31, 0.045],
    ];
    for (const [sx, sy, spread] of splatterCenters) {
      const dots = 26 + Math.floor(rnd() * 20);
      for (let d = 0; d < dots; d++) {
        const ang = rnd() * Math.PI * 2;
        const rad = Math.pow(rnd(), 0.72) * spread;
        const px = sx + Math.cos(ang) * rad;
        const py = sy + Math.sin(ang) * rad * 1.25;
        const r = 1.2 + Math.pow(rnd(), 2.2) * 7.5;
        g.fillStyle = rnd() > 0.32 ? k.accentHex : "#25495a";
        g.globalAlpha = 0.68 + rnd() * 0.28;
        g.beginPath();
        g.ellipse(tx(px), ty(py), r * (0.75 + rnd() * 0.6), r * (0.65 + rnd() * 0.55), rnd() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Fine mist splatter across the whole torso
    for (let m = 0; m < 150; m++) {
      const px = -0.21 + rnd() * 0.42;
      const py = -0.39 + rnd() * 0.69;
      const r = 0.9 + rnd() * 2.6;
      g.fillStyle = rnd() > 0.4 ? k.accentHex : "#295062";
      g.globalAlpha = 0.55 + rnd() * 0.35;
      g.beginPath();
      g.arc(tx(px), ty(py), r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.restore();

    // Clean inner gray crew neckband shadow directly under the polo opening
    g.strokeStyle = "#b2b8be";
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(tx(-0.088), ty(0.342));
    g.quadraticCurveTo(tx(0), ty(0.286), tx(0.088), ty(0.342));
    g.stroke();
    g.strokeStyle = "#e7eaed";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(tx(-0.075), ty(0.345));
    g.quadraticCurveTo(tx(0), ty(0.298), tx(0.075), ty(0.345));
    g.stroke();

    // Subtle polo-wing drop shadow on torso so the 3D wings sit naturally
    g.fillStyle = "rgba(0,0,0,0.14)";
    for (const sgn of [-1, 1]) {
      g.beginPath();
      g.moveTo(tx(sgn * 0.100), ty(0.350));
      g.lineTo(tx(sgn * 0.030), ty(0.324));
      g.lineTo(tx(sgn * 0.054), ty(0.254));
      g.lineTo(tx(sgn * 0.132), ty(0.306));
      g.closePath();
      g.fill();
    }

    // Three silver-gray adidas stripes running smoothly over shoulders and down outer sleeves
    for (const sgn of [-1, 1]) {
      for (const off of [0.0, 0.015, 0.030]) {
        // Subtle dark border so silver stripes read crisply on yellow
        g.strokeStyle = "rgba(120,126,132,0.55)";
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(tx(sgn * (0.118 + off * 0.55)), ty(0.348));
        g.quadraticCurveTo(tx(sgn * (0.255 + off * 0.85)), ty(0.275), tx(sgn * (0.314 + off * 0.72)), ty(0.11));
        g.quadraticCurveTo(tx(sgn * (0.332 + off * 0.72)), ty(-0.04), tx(sgn * (0.318 + off * 0.65)), ty(-0.19));
        g.stroke();

        g.strokeStyle = k.secondaryHex;
        g.lineWidth = 6.5;
        g.stroke();
      }

      // Quilted yellow elbow pad grid (clearly visible in Florence match photo)
      g.save();
      g.translate(tx(sgn * 0.308), ty(0.01));
      g.rotate(sgn * -0.06);
      const pw = tx(0.052) - tx(0);
      const ph = ty(0) - ty(0.105);
      g.fillStyle = "rgba(255,244,160,0.22)";
      g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.strokeStyle = "rgba(176,142,12,0.48)";
      g.lineWidth = 2;
      g.strokeRect(-pw / 2, -ph / 2, pw, ph);
      for (let r = 1; r <= 3; r++) {
        const ry = -ph / 2 + (ph * r) / 4;
        g.beginPath(); g.moveTo(-pw / 2, ry); g.lineTo(pw / 2, ry); g.stroke();
      }
      g.beginPath(); g.moveTo(0, -ph / 2); g.lineTo(0, ph / 2); g.stroke();
      g.restore();

      // Three horizontal silver-gray wrist bands above the cuff (visible in Florence anthem photo)
      g.save();
      g.translate(tx(sgn * 0.306), ty(-0.155));
      g.rotate(sgn * 0.10);
      const ww = tx(0.098) - tx(0);
      for (let b = 0; b < 3; b++) {
        const by = -18 + b * 11;
        g.fillStyle = "rgba(130,136,142,0.5)";
        g.fillRect(-ww / 2, by - 1, ww, 7);
        g.fillStyle = k.secondaryHex;
        g.fillRect(-ww / 2, by, ww, 5);
      }
      g.restore();
    }
  } else if (k.pattern === "vintage-knit-1950") {
    // 1950 USMNT heavy cotton athletic knit (Frank Borghi, Belo Horizonte):
    // Warm archival heather marl, fine horizontal cotton-jersey ribs, subtle chest/waist
    // drape, and wide ribbed crew-neck collar band.
    let seed = 19500629;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    // Soft natural cotton tonal gradient (warmer sunlit chest, deeper sides)
    const cg = g.createRadialGradient(tx(0), ty(0.14), 20, tx(0), ty(0.04), 380);
    cg.addColorStop(0, "rgba(255,252,244,0.22)");
    cg.addColorStop(0.65, "rgba(203,198,186,0.0)");
    cg.addColorStop(1, "rgba(92,86,74,0.16)");
    g.fillStyle = cg;
    g.fillRect(0, 0, TEX, TEX);

    // Fine 1950s heavy-cotton heathering & horizontal rib weave
    for (let y = 0; y < TEX; y += 3) {
      g.fillStyle = y % 6 === 0 ? "rgba(255,255,255,0.06)" : "rgba(70,64,54,0.055)";
      g.fillRect(0, y, TEX, 1.5);
    }
    for (let i = 0; i < 650; i++) {
      const hx = rnd() * TEX;
      const hy = rnd() * TEX;
      const hw = 2 + rnd() * 7;
      g.fillStyle = rnd() > 0.45 ? "rgba(85,78,68,0.09)" : "rgba(255,252,245,0.10)";
      g.fillRect(hx, hy, hw, 1.6);
    }

    // Subtle soft horizontal waist/chest cotton creases (no harsh vertical stripes)
    g.strokeStyle = "rgba(80,74,64,0.08)";
    g.lineWidth = 6;
    for (const cy of [-0.08, -0.18, -0.27]) {
      g.beginPath();
      g.moveTo(tx(-0.19), ty(cy));
      g.quadraticCurveTo(tx(0), ty(cy - 0.018), tx(0.19), ty(cy));
      g.stroke();
    }

    // Wide 1950s ribbed crew-neck collar band painted around neckline
    g.strokeStyle = shade(k.baseHex, -0.10);
    g.lineWidth = 22;
    g.beginPath();
    g.moveTo(tx(-0.118), ty(0.352));
    g.quadraticCurveTo(tx(0), ty(0.258), tx(0.118), ty(0.352));
    g.stroke();
    g.strokeStyle = shade(k.baseHex, 0.06);
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(tx(-0.112), ty(0.352));
    g.quadraticCurveTo(tx(0), ty(0.264), tx(0.112), ty(0.352));
    g.stroke();
    // Fine vertical rib-knit lines along crew neck
    g.strokeStyle = "rgba(65,58,48,0.22)";
    g.lineWidth = 1.6;
    for (let t = 0.06; t <= 0.94; t += 0.032) {
      const omt = 1 - t;
      const nx = omt * omt * -0.114 + 2 * omt * t * 0 + t * t * 0.114;
      const ny = omt * omt * 0.352 + 2 * omt * t * 0.262 + t * t * 0.352;
      g.beginPath();
      g.moveTo(tx(nx), ty(ny + 0.012));
      g.lineTo(tx(nx), ty(ny - 0.012));
      g.stroke();
    }
  } else if (k.pattern === "vintage-gk-1985") {
    // 1985 USWNT inaugural Mundialito goalkeeper jersey (Kim Wyant, Jesolo):
    // Rich warm golden-amber oversized men's long-sleeve athletic knit with subtle
    // 1980s satin-knit sheen, gentle oversized waist/chest drape folds, and dark ribbed crew neck.
    const sheen = g.createRadialGradient(tx(-0.02), ty(0.15), 25, tx(0), ty(0.0), 420);
    sheen.addColorStop(0, "rgba(255,235,140,0.26)");
    sheen.addColorStop(0.55, "rgba(229,163,23,0.0)");
    sheen.addColorStop(1, "rgba(138,82,4,0.20)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, TEX, TEX);

    // Fine 1980s athletic interlock knit grain
    for (let y = 0; y < TEX; y += 4) {
      g.fillStyle = y % 8 === 0 ? "rgba(255,240,180,0.06)" : "rgba(110,64,0,0.05)";
      g.fillRect(0, y, TEX, 1.5);
    }

    // Soft oversized-jersey diagonal/horizontal drape shadows across torso
    for (const [yL, yM, yR, alpha] of [
      [0.06, 0.03, 0.08, 0.075],
      [-0.08, -0.11, -0.06, 0.085],
      [-0.22, -0.25, -0.20, 0.095],
      [-0.31, -0.33, -0.30, 0.08],
    ] as const) {
      g.strokeStyle = `rgba(115,66,4,${alpha})`;
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(tx(-0.20), ty(yL));
      g.quadraticCurveTo(tx(0), ty(yM), tx(0.20), ty(yR));
      g.stroke();
    }

    // Subtle tonal elbow-patch seam on long sleeves
    for (const sgn of [-1, 1]) {
      g.save();
      g.translate(tx(sgn * 0.308), ty(0.0));
      g.rotate(sgn * -0.05);
      const pw = tx(0.048) - tx(0);
      const ph = ty(0) - ty(0.095);
      g.strokeStyle = "rgba(145,88,6,0.34)";
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.strokeRect(-pw / 2, -ph / 2, pw, ph);
      g.setLineDash([]);
      g.restore();
    }

    // Crisp dark navy ribbed crew-neck collar trim painted around neckline
    g.strokeStyle = k.collarHex;
    g.lineWidth = 20;
    g.beginPath();
    g.moveTo(tx(-0.116), ty(0.352));
    g.quadraticCurveTo(tx(0), ty(0.266), tx(0.116), ty(0.352));
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.12)";
    g.lineWidth = 1.5;
    for (let t = 0.08; t <= 0.92; t += 0.036) {
      const omt = 1 - t;
      const nx = omt * omt * -0.112 + 2 * omt * t * 0 + t * t * 0.112;
      const ny = omt * omt * 0.352 + 2 * omt * t * 0.270 + t * t * 0.352;
      g.beginPath();
      g.moveTo(tx(nx), ty(ny + 0.010));
      g.lineTo(tx(nx), ty(ny - 0.010));
      g.stroke();
    }
  } else if (k.pattern === "adidas-shoulder-stripes") {
    // 1985 USWNT field shirt: three stripes over each shoulder and down the sleeve
    g.strokeStyle = k.secondaryHex;
    g.lineWidth = 5;
    for (const sgn of [-1, 1]) {
      for (const off of [0.0, 0.013, 0.026]) {
        g.beginPath();
        g.moveTo(tx(sgn * (0.13 + off * 0.6)), ty(0.345));
        g.quadraticCurveTo(tx(sgn * (0.25 + off)), ty(0.25), tx(sgn * (0.33 + off * 0.5)), ty(0.02));
        g.stroke();
      }
    }
  } else if (k.pattern === "graphic") {
    g.fillStyle = k.secondaryHex;
    g.globalAlpha = 0.30;
    for (let i = 0; i < 9; i++) {
      const x0 = -0.55 + i * 0.13;
      g.beginPath();
      g.moveTo(tx(x0), ty(0.40)); g.lineTo(tx(x0 + 0.06), ty(0.40)); g.lineTo(tx(x0 - 0.10), ty(-0.44)); g.lineTo(tx(x0 - 0.16), ty(-0.44));
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }

  if (k.sidePanelHex) {
    g.fillStyle = k.sidePanelHex;
    for (const sgn of [-1, 1]) {
      g.beginPath();
      g.moveTo(tx(sgn * 0.5), ty(0.12));
      g.lineTo(tx(sgn * 0.19), ty(0.12));
      g.lineTo(tx(sgn * 0.19), ty(-0.44));
      g.lineTo(tx(sgn * 0.5), ty(-0.44));
      g.closePath();
      g.fill();
    }
  }

  // Contrasting sleeves: paint the sleeve regions outside the torso
  if (sleeveCol) {
    g.fillStyle = sleeveCol;
    for (const sgn of [-1, 1]) {
      g.beginPath();
      g.moveTo(tx(sgn * 0.5), ty(0.40));
      g.lineTo(tx(sgn * 0.262), ty(0.40));
      g.lineTo(tx(sgn * 0.250), ty(0.135));
      g.lineTo(tx(sgn * 0.5), ty(-0.02));
      g.closePath();
      g.fill();
    }
  }

  // Breathable knit / mesh weave
  g.fillStyle = "rgba(255,255,255,0.035)";
  for (let y = 0; y < TEX; y += 5) g.fillRect(0, y, TEX, 1.4);
  g.fillStyle = "rgba(0,0,0,0.035)";
  for (let x = 0; x < TEX; x += 5) g.fillRect(x, 0, 1.2, TEX);

  // Raglan / set-in shoulder seam stitching
  g.strokeStyle = "rgba(0,0,0,0.22)";
  g.lineWidth = 2.2;
  g.setLineDash([7, 5]);
  for (const sgn of [-1, 1]) {
    g.beginPath();
    g.moveTo(tx(sgn * 0.112), ty(0.348));
    g.quadraticCurveTo(tx(sgn * 0.20), ty(0.24), tx(sgn * 0.232), ty(0.100));
    g.stroke();
  }
  // Side seams + hem stitching
  g.beginPath();
  g.moveTo(tx(-0.212), ty(0.10)); g.lineTo(tx(-0.214), ty(-0.39));
  g.moveTo(tx(0.212), ty(0.10)); g.lineTo(tx(0.214), ty(-0.39));
  g.moveTo(tx(-0.22), ty(-0.372)); g.quadraticCurveTo(tx(0), ty(-0.392), tx(0.22), ty(-0.372));
  g.stroke();
  g.setLineDash([]);

  // Cuff bands
  g.fillStyle = k.collarHex;
  for (const sgn of [-1, 1]) {
    g.save();
    const cx = sgn * (k.longSleeve ? 0.306 : 0.306);
    g.translate(tx(cx), ty(k.longSleeve ? -0.196 : 0.006));
    g.rotate(sgn * (k.longSleeve ? 0.10 : 0.08));
    const cw = tx(0.105) - tx(0);
    const ch = ty(0) - ty(0.028);
    g.fillRect(-cw / 2, -ch / 2, cw, ch);
    g.restore();
  }

  // Soft fabric fold shadows: underarms, waist, and gentle vertical drapes
  for (const sgn of [-1, 1]) {
    const ux = tx(sgn * 0.235), uy = ty(0.10);
    const rg = g.createRadialGradient(ux, uy, 4, ux, uy, 120);
    rg.addColorStop(0, "rgba(0,0,0,0.20)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(ux - 130, uy - 130, 260, 260);
  }
  const foldAlpha = k.pattern === "vintage-knit-1950" ? 0.032 : k.pattern === "vintage-gk-1985" ? 0.045 : 0.075;
  for (const fx of [-0.13, -0.045, 0.05, 0.135]) {
    const x0 = tx(fx);
    const lg = g.createLinearGradient(x0 - 26, 0, x0 + 26, 0);
    lg.addColorStop(0, "rgba(0,0,0,0)");
    lg.addColorStop(0.5, `rgba(0,0,0,${foldAlpha})`);
    lg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = lg;
    g.fillRect(x0 - 26, ty(-0.02), 52, ty(-0.40) - ty(-0.02));
  }
  // Edge falloff so the garment reads rounded at the sides
  const edge = g.createLinearGradient(tx(-0.23), 0, tx(0.23), 0);
  edge.addColorStop(0, "rgba(0,0,0,0.16)");
  edge.addColorStop(0.12, "rgba(255,255,255,0.03)");
  edge.addColorStop(0.5, "rgba(255,255,255,0.05)");
  edge.addColorStop(0.88, "rgba(255,255,255,0.03)");
  edge.addColorStop(1, "rgba(0,0,0,0.16)");
  g.fillStyle = edge;
  g.fillRect(tx(-0.23), 0, tx(0.23) - tx(-0.23), TEX);

  // Neckline inner shadow
  const ng = g.createRadialGradient(tx(0), ty(0.33), 10, tx(0), ty(0.33), 120);
  ng.addColorStop(0, "rgba(0,0,0,0.22)");
  ng.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = ng;
  g.fillRect(tx(-0.14), ty(0.40), tx(0.14) - tx(-0.14), ty(0.20) - ty(0.40));

  g.textAlign = "center";
  g.textBaseline = "middle";

  if (side === "front") {
    // Crest on wearer's left chest (viewer's right)
    const cx = k.centerCrest ? tx(0) : tx(0.118), cy = k.vintage1950Shield ? ty(0.158) : k.centerCrest ? ty(0.19) : ty(0.205);
    const cw = k.vintage1950Shield ? (tx(0.056) - tx(0)) : (tx(0.028) - tx(0));
    if (k.usaLettering) {
      // 1985 USWNT sewn-on athletic block "USA" on the left chest (white on Wyant's gold shirt)
      const col = k.usaLetteringHex ?? "#c8282c";
      g.save();
      g.font = "900 44px Montserrat, Helvetica Neue, Arial, sans-serif";
      g.fillStyle = "rgba(0,0,0,0.22)";
      g.fillText("USA", cx + 2, cy + 2);
      g.fillStyle = col;
      g.fillText("USA", cx, cy);
      g.strokeStyle = "rgba(255,255,255,0.35)";
      g.lineWidth = 1.2;
      g.strokeText("USA", cx, cy);
      g.restore();
    } else if (k.paleChestPatch) {
      g.fillStyle = "#eee9d8";
      g.fillRect(cx - cw * 1.25, cy - cw * 0.55, cw * 2.5, cw * 1.1);
    } else if (k.noCrest) {
      // no crest
    } else if (k.vintage1950Shield) {
      // Large 1950 World Cup centered felt "U.S.A." vertical-striped shield (Belo Horizonte team photo)
      g.save();
      // Subtle embroidered patch shadow
      g.beginPath();
      g.moveTo(cx - cw, cy - cw * 1.05);
      g.lineTo(cx + cw, cy - cw * 1.05);
      g.lineTo(cx + cw, cy + cw * 0.12);
      g.quadraticCurveTo(cx + cw * 0.85, cy + cw * 0.92, cx, cy + cw * 1.28);
      g.quadraticCurveTo(cx - cw * 0.85, cy + cw * 0.92, cx - cw, cy + cw * 0.12);
      g.closePath();
      g.fillStyle = "rgba(0,0,0,0.16)";
      g.save(); g.translate(2.5, 3); g.fill(); g.restore();
      g.fillStyle = "#f2efe6";
      g.fill();
      g.save();
      g.clip();
      // Top dark navy header band with bold "U.S.A."
      g.fillStyle = "#1c2a48";
      g.fillRect(cx - cw, cy - cw * 1.05, cw * 2, cw * 0.62);
      g.fillStyle = "#f4f1e8";
      g.font = "900 29px Georgia, Times New Roman, serif";
      g.fillText("U.S.A.", cx, cy - cw * 0.72);
      // 7 crisp vertical heritage stripes below header
      g.fillStyle = "#9e2a2b";
      const stripeW = (cw * 2) / 13;
      for (let sIdx = 0; sIdx < 7; sIdx++) {
        const sx = cx - cw + stripeW * (sIdx * 2);
        g.fillRect(sx, cy - cw * 0.43, stripeW, cw * 1.75);
      }
      g.restore();
      // Crisp outer stitched shield border
      g.strokeStyle = "#263042";
      g.lineWidth = 3.5;
      g.stroke();
      g.restore();
    } else if (k.crestKind === "usa" || !k.crestKind) {
      g.fillStyle = "#f4f2ec";
      g.beginPath();
      g.moveTo(cx - cw, cy - cw * 1.15); g.lineTo(cx + cw, cy - cw * 1.15); g.lineTo(cx + cw, cy + cw * 0.25);
      g.quadraticCurveTo(cx, cy + cw * 1.45, cx - cw, cy + cw * 0.25); g.closePath(); g.fill();
      g.fillStyle = "#1b2847"; g.fillRect(cx - cw * 0.86, cy - cw, cw * 1.72, cw * 0.72);
      g.fillStyle = "#c83232";
      for (let sIdx = -2; sIdx <= 2; sIdx++) g.fillRect(cx + sIdx * cw * 0.36 - cw * 0.09, cy - cw * 0.25, cw * 0.18, cw * 0.9);
      g.strokeStyle = "#b5914f"; g.lineWidth = 2.5; g.stroke();
    } else {
      g.fillStyle = k.accentHex;
      g.beginPath();
      g.moveTo(cx - cw, cy - cw * 1.15); g.lineTo(cx + cw, cy - cw * 1.15); g.lineTo(cx + cw, cy + cw * 0.2);
      g.quadraticCurveTo(cx, cy + cw * 1.45, cx - cw, cy + cw * 0.2); g.closePath(); g.fill();
      g.fillStyle = shade(k.secondaryHex, -0.1);
      g.beginPath();
      g.moveTo(cx - cw * 0.76, cy - cw * 0.9); g.lineTo(cx + cw * 0.76, cy - cw * 0.9); g.lineTo(cx + cw * 0.76, cy + cw * 0.12);
      g.quadraticCurveTo(cx, cy + cw * 1.1, cx - cw * 0.76, cy + cw * 0.12); g.closePath(); g.fill();
      g.fillStyle = "#f5f3ec";
      g.font = "700 20px Montserrat, Helvetica Neue, Arial, sans-serif";
      const abbr = j.team.split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase();
      g.fillText(abbr, cx, cy - cw * 0.05);
    }

    // Brand mark on wearer's right chest
    if (k.trefoilBrand) {
      // Crisp adidas trefoil (3 leaves with 3 horizontal cutouts + "adidas" wordmark below)
      const bx = tx(-0.124), by = ty(0.188);
      const u = tx(0.0085) - tx(0);
      // Subtle yellow backing halo so trefoil reads cleanly over the splatter graphic
      g.fillStyle = k.baseHex;
      g.globalAlpha = 0.72;
      g.beginPath();
      g.ellipse(bx, by + u * 0.35, u * 3.2, u * 3.0, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = "#11161b";
      for (let i = -1; i <= 1; i++) {
        g.save();
        g.translate(bx, by + u * 0.9);
        g.rotate(i * 0.64);
        g.beginPath();
        g.ellipse(0, -u * (i === 0 ? 1.75 : 1.45), u * 0.62, u * (i === 0 ? 1.75 : 1.45), 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      // 3 crisp horizontal negative cutouts through the lower trefoil
      g.fillStyle = k.baseHex;
      for (let i = 0; i < 3; i++) {
        g.fillRect(bx - u * 2.5, by + u * (0.05 + i * 0.44), u * 5.0, u * 0.19);
      }
      g.fillStyle = "#11161b";
      g.font = "800 18px Montserrat, Helvetica Neue, Arial, sans-serif";
      g.fillText("adidas", bx, by + u * 2.35);
    } else if (!k.noBrand) {
      g.fillStyle = k.numberHex;
      g.font = "700 22px Montserrat, Helvetica Neue, Arial, sans-serif";
      g.fillText(j.brand.toUpperCase(), tx(-0.118), ty(0.205));
    }

    if (k.chestWordmark) {
      g.font = "800 46px Montserrat, Helvetica Neue, Arial, sans-serif";
      g.fillStyle = k.accentHex;
      g.fillText(k.chestWordmark, tx(0), ty(0.105));
    }

    // Modest chest number (goalkeeper shirts often carry a small front number)
    const frontNumber = k.frontNumber ?? j.number;
    const numY = k.chestWordmark ? ty(-0.06) : ty(0.0);
    g.font = "700 118px Montserrat, Helvetica Neue, Arial, sans-serif";
    if (k.numberOutlineHex) {
      g.strokeStyle = k.numberOutlineHex;
      g.lineWidth = 9;
      if (!k.noNumber) g.strokeText(frontNumber, tx(0), numY);
    }
    g.fillStyle = k.numberHex;
    if (!k.noNumber) g.fillText(frontNumber, tx(0), numY);
  } else {
    const surname = j.keeper.replace(/\s*\((?:née|nee)\s+[^)]*\)/gi, "").split("/")[0].trim().split(/\s+/).pop()!.toUpperCase();
    g.fillStyle = k.numberHex;
    g.font = "700 40px Montserrat, Helvetica Neue, Arial, sans-serif";
    // These early national-team shirts are not documented as carrying the keeper's surname.
    const omitSurname = ["j-usmnt-1950-borghi", "j-usmnt-1990-meola", "j-uswnt-1985-wyant"].includes(j.id);
    if (!omitSurname) g.fillText(surname, tx(0), k.noNumber ? ty(0.08) : ty(0.19));
    g.font = "700 190px Montserrat, Helvetica Neue, Arial, sans-serif";
    if (k.numberOutlineHex && !k.noNumber) {
      g.strokeStyle = k.numberOutlineHex;
      g.lineWidth = 12;
      g.strokeText(j.number, tx(0), ty(-0.03));
    }
    g.fillStyle = k.numberHex;
    if (!k.noNumber) g.fillText(j.number, tx(0), ty(-0.03));
  }

  g.restore();

  // Crisp hemmed outline just inside the silhouette edge
  g.save();
  traceJerseyPath(g, k.longSleeve, collar);
  g.strokeStyle = "rgba(0,0,0,0.28)";
  g.lineWidth = 3;
  g.stroke();
  g.restore();

  return toTexture(c);
}

/**
 * Bake subtle studio key + rim lighting into vertex colors so unlit MeshBasicMaterial
 * exhibits 3D curvature.
 */
export function bakeMuseumLightingVertexColors(
  geo: THREE.BufferGeometry,
  ambient = 0.72,
  diffuse = 0.34,
): void {
  const norm = geo.getAttribute("normal");
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(norm.count * 3);
  const keyDir = new THREE.Vector3(0.28, 0.56, 0.78).normalize();
  const backDir = new THREE.Vector3(-0.22, 0.45, -0.86).normalize();
  const n = new THREE.Vector3();

  for (let i = 0; i < norm.count; i++) {
    n.set(norm.getX(i), norm.getY(i), norm.getZ(i)).normalize();
    const k1 = Math.max(0, n.dot(keyDir));
    const k2 = Math.max(0, n.dot(backDir)) * 0.65;
    const up = Math.max(0, n.y) * 0.10;
    const yFade = pos ? Math.min(1, Math.max(0.9, 0.95 + pos.getY(i) * 0.12)) : 1;
    const shadeV = Math.min(1.04, (ambient + diffuse * Math.max(k1, k2) + up) * yFade);
    colors[i * 3] = shadeV;
    colors[i * 3 + 1] = shadeV;
    colors[i * 3 + 2] = shadeV;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

/** Collar band following the neckline, laid just proud of the front face. */
function buildCollarBand(collar: "vneck" | "crew" | "polo", hex: string): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 left collar point -> 1 right collar point
    const x = -0.104 + 0.208 * t;
    let y: number;
    const u = Math.abs(t - 0.5) * 2; // 1 at sides, 0 at center
    if (collar === "vneck") {
      y = 0.262 + (0.352 - 0.262) * Math.pow(u, 0.85);
    } else {
      y = 0.280 + (0.352 - 0.280) * Math.pow(u, 1.7);
    }
    pts.push(new THREE.Vector3(x, y, 0.030));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const radius = collar === "polo" ? 0.017 : collar === "vneck" ? 0.010 : 0.012;
  const geo = new THREE.TubeGeometry(curve, 48, radius, 8, false);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), vertexColors: false });
  return new THREE.Mesh(geo, mat);
}

/**
 * Unified museum-mounted jersey: one seamless garment silhouette (front face textured
 * with the kit, back face with surname/number), collar band, and a soft contact shadow.
 */
export function createSculptedJerseyGroup(
  j: VerifiedJerseyEntry,
  scale = 1.0,
): { group: THREE.Group; pickMeshes: THREE.Mesh[] } {
  const jg = new THREE.Group();
  jg.scale.setScalar(scale);
  const pickMeshes: THREE.Mesh[] = [];
  const collar = j.kit.collarStyle ?? "vneck";
  const geo = getJerseyGeometry(j.kit.longSleeve, collar);

  const frontMat = new THREE.MeshBasicMaterial({ map: drawJerseyFaceTexture(j, "front"), vertexColors: true });
  const backMat = new THREE.MeshBasicMaterial({ map: drawJerseyFaceTexture(j, "back"), vertexColors: true });
  const sideMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(shade(j.kit.baseHex, -0.18)), vertexColors: true });
  // ExtrudeGeometry groups: 0 = lids (front + back), 1 = side walls.
  const mesh = new THREE.Mesh(geo, [frontMat, sideMat]);
  // Split lids: assign back material to back-facing lid triangles via a third group.
  splitBackLid(geo, 0.004);
  mesh.material = [frontMat, sideMat, backMat];
  mesh.name = "r4-jersey-garment-" + j.id;
  jg.add(mesh);
  pickMeshes.push(mesh);

  const band = buildCollarBand(collar, j.kit.collarHex);
  band.name = "r4-jersey-collar-" + j.id;
  jg.add(band);

  if (collar === "polo") {
    // Classic fold-over polo collar: two flat wings either side of the neck opening
    const wingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(j.kit.collarHex) });
    for (const sgn of [-1, 1]) {
      const wing = new THREE.Shape();
      wing.moveTo(sgn * 0.100, 0.356);
      wing.lineTo(sgn * 0.030, 0.330);
      wing.lineTo(sgn * 0.052, 0.262);
      wing.lineTo(sgn * 0.128, 0.312);
      wing.closePath();
      const wm = new THREE.Mesh(new THREE.ShapeGeometry(wing), wingMat);
      wm.position.z = 0.031;
      jg.add(wm);
    }
  }

  return { group: jg, pickMeshes };
}

/**
 * Move back-facing lid triangles (normal -Z, low z) out of group 0 into a new group 2.
 */
function splitBackLid(geo: THREE.BufferGeometry, zThreshold: number): void {
  if (geo.groups.length > 2) return;
  const index = geo.getIndex();
  const pos = geo.getAttribute("position");
  const normal = geo.getAttribute("normal");
  if (!index) return;
  const lids = geo.groups.find((gr) => gr.materialIndex === 0);
  const sides = geo.groups.find((gr) => gr.materialIndex === 1);
  if (!lids || !sides) return;
  const front: number[] = [];
  const back: number[] = [];
  const side: number[] = [];
  for (let i = lids.start; i < lids.start + lids.count; i++) {
    const vi = index.getX(i);
    (normal.getZ(vi) < -0.5 && pos.getZ(vi) < zThreshold + 0.01 ? back : front).push(index.getX(i));
  }
  for (let i = sides.start; i < sides.start + sides.count; i++) side.push(index.getX(i));
  const merged = [...front, ...side, ...back];
  geo.setIndex(merged);
  geo.clearGroups();
  geo.addGroup(0, front.length, 0);
  geo.addGroup(front.length, side.length, 1);
  geo.addGroup(front.length + side.length, back.length, 2);
}

function drawJerseyPlaqueTexture(j: VerifiedJerseyEntry): THREE.CanvasTexture {
  const W = 768, H = 256;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#f5eee0";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 6;
  g.strokeRect(10, 10, W - 20, H - 20);

  const headerBg =
    j.category === "USWNT" || j.category === "NWSL" || j.category === "WPS" || j.category === "WUSA"
      ? "#2a3b52"
      : j.category === "NCAA"
      ? "#264234"
      : "#3a2820";
  g.fillStyle = headerBg;
  g.fillRect(10, 10, W - 20, 52);

  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillStyle = "#e3c584";
  g.font = "700 22px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.category + "  ·  " + j.year + (j.number ? "  ·  #" + j.number : ""), 32, 36);

  g.textAlign = "right";
  g.fillStyle = "#f4ebd8";
  g.font = "700 20px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.brand.toUpperCase(), W - 32, 36);

  g.textAlign = "left";
  g.fillStyle = "#201812";
  g.font = "700 34px Georgia, Times New Roman, serif";
  g.fillText(j.keeper + " — " + j.team, 32, 106);

  g.fillStyle = "#6c5236";
  g.font = "700 21px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(j.tournament, 32, 152);

  g.fillStyle = "#473c32";
  g.font = "600 19px Montserrat, Helvetica Neue, Arial, sans-serif";
  const detail = j.colorsLabel + " — " + j.designLabel;
  if (["j-usmnt-1950-borghi", "j-usmnt-1990-meola", "j-uswnt-1985-wyant"].includes(j.id)) {
    let size = 23;
    g.font = "600 " + size + "px Montserrat, Helvetica Neue, Arial, sans-serif";
    while (size > 12 && g.measureText(detail).width > W - 64) {
      size -= 1;
      g.font = "600 " + size + "px Montserrat, Helvetica Neue, Arial, sans-serif";
    }
  }
  g.fillText(detail, 32, 200);
  return toTexture(c);
}

function drawIslandHeaderTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const W = 1536, H = 128;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#2a1f18";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#b5914f";
  g.lineWidth = 4;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f4ebd8";
  g.font = "700 40px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(title, W / 2, 48);
  g.fillStyle = "#d9b773";
  g.font = "600 22px Montserrat, Helvetica Neue, Arial, sans-serif";
  g.fillText(subtitle, W / 2, 94);
  return toTexture(c);
}

export interface Room4JerseysBuildInput {
  r4Group: THREE.Group;
  toWorld: (u: number, v: number) => { x: number; z: number };
  groupYaw: number;
  obstacles: { x: number; z: number; hx: number; hz: number; yaw: number }[];
  pickables: THREE.Object3D[];
}

export function buildArchiveRoom4Jerseys(input: Room4JerseysBuildInput): void {
  const { r4Group, toWorld, groupYaw, obstacles, pickables } = input;
  const bronzeMat = new THREE.MeshBasicMaterial({ color: 0x201a16 });
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x463223 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xb5914f });
  const linenMat = new THREE.MeshBasicMaterial({ color: 0xd9d0c1 });
  const coveLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xeaf1f4, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });

  const islands: { key: "uswnt" | "usmnt"; centerU: number; centerV: number; title: string; subtitle: string }[] = [
    { key: "uswnt", centerU: 51.19, centerV: -36.55, title: "USWNT GOALKEEPER JERSEYS · 1999 – 2023", subtitle: "VERIFIED NATIONAL TEAM ARCHIVE · CLICK ANY JERSEY FOR DETAILS" },
    { key: "usmnt", centerU: 51.19, centerV: -40.73, title: "USMNT GOALKEEPER JERSEYS · 1994 – 2022", subtitle: "VERIFIED NATIONAL TEAM ARCHIVE · CLICK ANY JERSEY FOR DETAILS" },
  ];

  const L = 4.68, D = 0.72, PLH = 0.46, TOP_Y = 2.24, CORNICE_H = 0.14;
  const bayCentersLocalX = [-1.52, 0, 1.52];

  for (const isl of islands) {
    const g = new THREE.Group();
    g.name = "r4-jersey-island-" + isl.key;
    g.position.set(-isl.centerU, 0, isl.centerV);
    r4Group.add(g);

    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, name: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.name = name;
      g.add(m);
      return m;
    };

    const plinthH = PLH - 0.025;
    addBox(L - 0.08, plinthH, D - 0.08, 0, plinthH / 2, 0, bronzeMat, isl.key + "-plinth");
    addBox(L - 0.02, 0.025, D - 0.02, 0, plinthH + 0.0125, 0, brassMat, isl.key + "-plinth-brass");
    addBox(L, 0.045, D, 0, PLH + 0.0225, 0, walnutMat, isl.key + "-deck");

    const spineBotY = PLH + 0.045;
    const corniceBotY = TOP_Y - CORNICE_H;
    const spineH = corniceBotY - spineBotY;
    addBox(L - 0.10, spineH, 0.05, 0, spineBotY + spineH / 2, 0, linenMat, isl.key + "-linen-spine");

    const postXs = [-L / 2 + 0.03, -0.76, 0.76, L / 2 - 0.03];
    for (let i = 0; i < postXs.length; i++) {
      addBox(0.055, spineH, D - 0.02, postXs[i], spineBotY + spineH / 2, 0, walnutMat, isl.key + "-post-" + i);
      addBox(0.014, spineH - 0.004, D + 0.004, postXs[i], spineBotY + spineH / 2, 0, brassMat, isl.key + "-post-brass-" + i);
    }

    // Solid dark walnut cornice forms a clean, z-fighting-free soffit at corniceBotY;
    // the brass molding sits strictly above the soffit plane (no coplanar bottom face) and below the header sign.
    const brassBandBotY = corniceBotY + 0.006;
    const brassBandH = 0.014;
    addBox(L + 0.03, CORNICE_H, D + 0.03, 0, corniceBotY + CORNICE_H / 2, 0, walnutMat, isl.key + "-cornice");
    addBox(L + 0.038, brassBandH, D + 0.038, 0, brassBandBotY + brassBandH / 2, 0, brassMat, isl.key + "-cornice-brass");

    // Per-bay recessed LED bars seated strictly beneath the walnut soffit and clear of divider posts
    for (let bi = 0; bi < bayCentersLocalX.length; bi++) {
      const bx = bayCentersLocalX[bi];
      addBox(1.36, 0.012, 0.036, bx, corniceBotY - 0.007, D / 2 - 0.12, coveLightMat, isl.key + "-led-n-" + bi);
      addBox(1.36, 0.012, 0.036, bx, corniceBotY - 0.007, -D / 2 + 0.12, coveLightMat, isl.key + "-led-s-" + bi);
    }

    const hdrTex = drawIslandHeaderTexture(isl.title, isl.subtitle);
    const hdrMat = new THREE.MeshBasicMaterial({ map: hdrTex });
    const hdrBotY = brassBandBotY + brassBandH + 0.004;
    const hdrTopY = TOP_Y - 0.006;
    const hdrH = hdrTopY - hdrBotY;
    const hdrMidY = (hdrBotY + hdrTopY) / 2;
    for (const sgn of [1, -1] as const) {
      const hp = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.12, hdrH), hdrMat);
      hp.position.set(0, hdrMidY, sgn * (D / 2 + 0.017));
      if (sgn < 0) hp.rotation.y = Math.PI;
      hp.name = isl.key + "-hdr-" + (sgn > 0 ? "n" : "s");
      g.add(hp);
    }

    const islJerseys = ROOM4_VERIFIED_JERSEYS.filter((j) => j.island === isl.key);
    for (const j of islJerseys) {
      const bx = bayCentersLocalX[j.bay];
      const fSign = j.face === "north" ? 1 : -1;
      const jGroup = new THREE.Group();
      jGroup.position.set(bx, 0, fSign * 0.165);
      if (fSign < 0) jGroup.rotation.y = Math.PI;
      jGroup.name = "r4-jersey-" + j.id;
      g.add(jGroup);

      // Museum-mounted: jersey pinned flat to the linen board (no rod or hanger through the neck)
      const { group: sculpted, pickMeshes } = createSculptedJerseyGroup(j, 1.0);
      sculpted.position.set(0, 1.40, 0.028);
      jGroup.add(sculpted);

      const pTex = drawJerseyPlaqueTexture(j);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.25), new THREE.MeshBasicMaterial({ map: pTex }));
      plaque.position.set(0, PLH + 0.16, 0.14);
      plaque.rotation.x = -0.34;
      plaque.name = "r4-jersey-plaque-" + j.id;
      jGroup.add(plaque);

      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 1.56, 0.30),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitBox.position.set(0, 1.30, 0.02);
      hitBox.name = "r4-jersey-hit-" + j.id;
      jGroup.add(hitBox);

      for (const m of [...pickMeshes, plaque, hitBox]) {
        m.userData.exhibit = "archiveRoom4Jersey";
        m.userData.jerseyId = j.id;
        pickables.push(m);
      }
    }

    const glassH = spineH - 0.02;
    const glassY = PLH + 0.045 + spineH / 2;
    for (const sgn of [1, -1] as const) {
      const gp = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.06, glassH), glassMat);
      gp.position.set(0, glassY, sgn * (D / 2 - 0.008));
      gp.renderOrder = 3;
      g.add(gp);
    }
    for (const sgn of [1, -1] as const) {
      const ep = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.04, glassH), glassMat);
      ep.position.set(sgn * (L / 2 - 0.008), glassY, 0);
      ep.rotation.y = Math.PI / 2;
      ep.renderOrder = 3;
      g.add(ep);
    }

    const wp = toWorld(isl.centerU, isl.centerV);
    obstacles.push({ x: wp.x, z: wp.z, hx: L / 2 + 0.14, hz: D / 2 + 0.14, yaw: groupYaw });
  }
}

export function buildArchiveRoom4WallJerseys(input: Room4JerseysBuildInput): void {
  const { r4Group, pickables } = input;
  const walnutMat = new THREE.MeshBasicMaterial({ color: 0x3b291d });
  const darkWalnutMat = new THREE.MeshBasicMaterial({ color: 0x261a12 });
  const brassMat = new THREE.MeshBasicMaterial({ color: 0xb5914f });
  const linenMat = new THREE.MeshBasicMaterial({ color: 0xd9d0c1 });
  const coveLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xeaf1f4,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const CASE_H = 1.92;
  const CASE_D = 0.24;
  const CASE_Y = 2.04;
  const FRAME_T = 0.055;

  for (const j of ROOM4_WALL_JERSEYS) {
    const CASE_W = j.wall === "west" ? 1.32 : j.wall === "east" ? 1.24 : j.wall === "north" ? 1.26 : 1.22;
    const wg = new THREE.Group();
    wg.name = "r4-wall-shadowbox-" + j.id;
    wg.position.set(-j.centerU, 0, j.centerV);
    if (j.wall === "east") wg.rotation.y = Math.PI / 2;
    else if (j.wall === "west") wg.rotation.y = -Math.PI / 2;
    else if (j.wall === "south") wg.rotation.y = 0;
    else wg.rotation.y = Math.PI;
    r4Group.add(wg);

    const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      wg.add(m);
      return m;
    };

    addBox(CASE_W - FRAME_T * 1.4, CASE_H - FRAME_T * 1.4, 0.024, 0, CASE_Y, 0.012, linenMat);
    addBox(CASE_W, FRAME_T, CASE_D, 0, CASE_Y + CASE_H / 2 - FRAME_T / 2, CASE_D / 2, walnutMat);
    addBox(CASE_W, FRAME_T, CASE_D, 0, CASE_Y - CASE_H / 2 + FRAME_T / 2, CASE_D / 2, walnutMat);
    addBox(FRAME_T, CASE_H - FRAME_T * 2, CASE_D, -CASE_W / 2 + FRAME_T / 2, CASE_Y, CASE_D / 2, walnutMat);
    addBox(FRAME_T, CASE_H - FRAME_T * 2, CASE_D, CASE_W / 2 - FRAME_T / 2, CASE_Y, CASE_D / 2, walnutMat);

    const bT = 0.016;
    addBox(CASE_W + 0.012, bT, 0.018, 0, CASE_Y + CASE_H / 2 + 0.002, CASE_D - 0.005, brassMat);
    addBox(CASE_W + 0.012, bT, 0.018, 0, CASE_Y - CASE_H / 2 - 0.002, CASE_D - 0.005, brassMat);
    // Side brass trim butts against the horizontal trim instead of overlapping its coplanar corners.
    addBox(bT, CASE_H - 0.012, 0.018, -CASE_W / 2 - 0.002, CASE_Y, CASE_D - 0.005, brassMat);
    addBox(bT, CASE_H - 0.012, 0.018, CASE_W / 2 + 0.002, CASE_Y, CASE_D - 0.005, brassMat);

    addBox(CASE_W - FRAME_T * 2 - 0.04, 0.014, 0.032, 0, CASE_Y + CASE_H / 2 - FRAME_T - 0.008, CASE_D - 0.06, coveLightMat);

    // Museum-mounted flat on the linen backplate (no brass rod through the neck)
    const scale = j.wall === "west" ? 1.12 : 1.06;
    const { group: sculpted, pickMeshes } = createSculptedJerseyGroup(j, scale);
    sculpted.position.set(0, CASE_Y + 0.03, 0.026);
    wg.add(sculpted);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(CASE_W - FRAME_T * 1.8, CASE_H - FRAME_T * 1.8), glassMat);
    glass.position.set(0, CASE_Y, CASE_D - 0.006);
    glass.renderOrder = 3;
    wg.add(glass);

    const pW = CASE_W - 0.08, pH = 0.34, pY = 0.76;
    addBox(pW + 0.03, pH + 0.03, 0.032, 0, pY, 0.016, darkWalnutMat);
    addBox(pW + 0.044, pH + 0.044, 0.014, 0, pY, 0.009, brassMat);
    const pTex = drawJerseyPlaqueTexture(j);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(pW, pH), new THREE.MeshBasicMaterial({ map: pTex }));
    plaque.position.set(0, pY, 0.034);
    plaque.name = "r4-wall-jersey-plaque-" + j.id;
    wg.add(plaque);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(CASE_W, CASE_H + 0.56, CASE_D + 0.06),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitBox.position.set(0, CASE_Y - 0.22, CASE_D / 2);
    hitBox.name = "r4-wall-jersey-hit-" + j.id;
    wg.add(hitBox);

    for (const m of [...pickMeshes, plaque, hitBox]) {
      m.userData.exhibit = "archiveRoom4Jersey";
      m.userData.jerseyId = j.id;
      pickables.push(m);
    }
  }
}
