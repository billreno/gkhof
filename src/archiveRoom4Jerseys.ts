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
  | "adidas-shoulder-stripes";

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
    colorsLabel: "Yellow / Dark collar",
    designLabel: "Long sleeves, dark collar, pale chest patch",
    verifiedSource: "Mike Ryan collection team photo of the first USWNT before its debut v Italy, Jesolo, 18 Aug 1985 (Sounder at Heart, Aug 2025; SI, Jun 2022); Wikipedia, 1985 USWNT season (men's uniforms, 'USA' decal sewn on the front); WeLoveFootballShirts match-worn USA adidas yellow goalkeeper shirt 1985/87",
    notes: "Kim Wyant started in goal for the first-ever USWNT match, a 1-0 loss to Italy in Jesolo on August 18, 1985. The team was issued hand-me-down men's uniforms, and the players sewed 'USA' onto their shirts. In the team photo taken before that match, the goalkeepers wear long-sleeve keeper shirts rather than the white field shirts: one yellow with a dark collar and a pale patch on the left chest, one maroon with a white collar. No source identifies which of those two shirts Wyant wore, so this display shows the yellow goalkeeper shirt and notes the uncertainty.",
    kit: { baseHex: "#e8c22e", secondaryHex: "#1d2230", accentHex: "#f1efe8", collarHex: "#1d2230", numberHex: "#1d2230", pattern: "plain", longSleeve: true, collarStyle: "crew", noCrest: true, paleChestPatch: true, noBrand: true, noNumber: true },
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
    number: "",
    team: "USMNT",
    year: 1950,
    tournament: "1950 FIFA World Cup · USA 1–0 England",
    brand: "Unbranded",
    colorsLabel: "Light shirt (B&W photos)",
    designLabel: "Short sleeves, crew neck, centered USA shield",
    verifiedSource: "1950 USA team photograph (Alamy GBD14C: back row, Frank Borghi fourth from left, in the plain keeper shirt); match photographs from England v USA, Belo Horizonte, 29 June 1950 (Wikimedia Commons, El Gráfico; SI)",
    notes: "Frank Borghi kept a clean sheet as the United States beat England 1-0 in Belo Horizonte on June 29, 1950, the 'Miracle on Grass'. Period photographs show him in a plain light short-sleeve shirt with a round crew neck and the USA shield centered on the chest, without the red diagonal sash worn by his outfield teammates. The surviving photographs are black and white, so the shirt's exact color is not documented; it is shown as a light shirt.",
    kit: { baseHex: "#e6e3da", secondaryHex: "#d6d2c7", accentHex: "#f4f2ec", collarHex: "#e6e3da", numberHex: "#f4f2ec", pattern: "plain", longSleeve: false, collarStyle: "crew", crestKind: "usa", centerCrest: true, noNumber: true, noBrand: true },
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
    colorsLabel: "Yellow / Black / Gray",
    designLabel: "Black scribble graphic, gray collar and stripes",
    verifiedSource: "Museum of Jerseys, '1990 World Cup – all of the kits worn' (USA 1990 adidas goalkeeper jersey, Meola); George Herringshaw photograph of Tony Meola v Czechoslovakia, Florence, 10 June 1990 (sporting-heroes.net)",
    notes: "Tony Meola played every minute in goal for the United States at Italia '90, the country's first World Cup in 40 years. His adidas goalkeeper shirt was bright yellow with a black scribble graphic over faint gray vertical marks, a gray polo collar, gray cuffs and gray adidas three-stripes running over the shoulders and down the sleeves, The front carried no number. Chest markings are not clearly visible in the match photograph and are omitted here.",
    kit: { baseHex: "#f2dc3a", secondaryHex: "#9a9da1", accentHex: "#1c1c1e", collarHex: "#9a9da1", numberHex: "#1c1c1e", pattern: "italia90-scribble", longSleeve: true, collarStyle: "polo", noCrest: true, noNumber: true, noBrand: true },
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
    // 1990 USMNT adidas GK (Meola, Italia '90): faint gray vertical marks under a black scribble
    // graphic across the torso, gray adidas three-stripes over the shoulders and down the sleeves.
    g.fillStyle = k.secondaryHex;
    g.globalAlpha = 0.55;
    for (let x = -0.21; x < 0.21; x += 0.034) {
      const top = 0.30 - Math.abs(x) * 0.25;
      for (let y = top; y > -0.40; y -= 0.075) {
        const h = 0.03 + 0.025 * Math.abs(Math.sin(x * 37 + y * 11));
        g.fillRect(tx(x), ty(y), tx(0.009) - tx(0), ty(y - h) - ty(y));
      }
    }
    g.globalAlpha = 1;
    g.strokeStyle = k.accentHex;
    g.lineCap = "round";
    let seed = 1990;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 46; i++) {
      g.lineWidth = 3 + rnd() * 5;
      let x = -0.23 + rnd() * 0.46;
      let y = 0.30 - rnd() * 0.70;
      g.beginPath();
      g.moveTo(tx(x), ty(y));
      const segs = 2 + Math.floor(rnd() * 3);
      for (let q = 0; q < segs; q++) {
        const nx = x + (rnd() - 0.35) * 0.16;
        const ny = y - 0.03 - rnd() * 0.10;
        const cx = (x + nx) / 2 + (rnd() - 0.5) * 0.08;
        const cy = (y + ny) / 2 + (rnd() - 0.5) * 0.05;
        g.quadraticCurveTo(tx(cx), ty(cy), tx(nx), ty(ny));
        x = nx; y = ny;
      }
      g.stroke();
    }
    g.strokeStyle = k.secondaryHex;
    g.lineWidth = 5;
    for (const sgn of [-1, 1]) {
      for (const off of [0.0, 0.014, 0.028]) {
        g.beginPath();
        g.moveTo(tx(sgn * (0.125 + off * 0.6)), ty(0.345));
        g.quadraticCurveTo(tx(sgn * (0.25 + off)), ty(0.27), tx(sgn * (0.318 + off)), ty(0.12));
        g.quadraticCurveTo(tx(sgn * (0.335 + off)), ty(-0.05), tx(sgn * (0.318 + off)), ty(-0.27));
        g.stroke();
      }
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
  for (const fx of [-0.13, -0.045, 0.05, 0.135]) {
    const x0 = tx(fx);
    const lg = g.createLinearGradient(x0 - 26, 0, x0 + 26, 0);
    lg.addColorStop(0, "rgba(0,0,0,0)");
    lg.addColorStop(0.5, "rgba(0,0,0,0.075)");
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
    const cx = k.centerCrest ? tx(0) : tx(0.118), cy = k.centerCrest ? ty(0.19) : ty(0.205);
    const cw = tx(0.028) - tx(0);
    if (k.paleChestPatch) {
      g.fillStyle = "#eee9d8";
      g.fillRect(cx - cw * 1.25, cy - cw * 0.55, cw * 2.5, cw * 1.1);
    } else if (k.noCrest) {
      // no crest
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
      // adidas trefoil: three rounded leaves over three horizontal bars
      const bx = tx(-0.118), by = ty(0.205);
      const u = tx(0.006) - tx(0);
      g.fillStyle = k.accentHex;
      for (let i = -1; i <= 1; i++) {
        g.save();
        g.translate(bx, by + u * 0.6);
        g.rotate(i * 0.62);
        g.beginPath();
        g.ellipse(0, -u * (i === 0 ? 1.9 : 1.55), u * 0.42, u * (i === 0 ? 1.7 : 1.35), 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      for (let i = 0; i < 3; i++) g.fillRect(bx - u * 1.7 + i * u * 0.12, by + u * 1.0 + i * u * 0.62, u * 3.4 - i * u * 0.24, u * 0.36);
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
