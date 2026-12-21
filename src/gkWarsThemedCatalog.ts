export type GkTeamTheme = "Nationality" | "State" | "School";

export interface ThemedTeamDef {
  id: string;
  name: string;
  theme: GkTeamTheme;
  /** Value matched against GkPlayer.country / states / schools */
  matchKey: string;
  kitPrimary: number;
  kitSecondary: number;
  cssColor: string;
}

/**
 * 60 themed Goalkeeper Wars teams across Nationality (20), U.S. State (20), and School (20).
 * Every team has 10+ verified real goalkeepers in GK_POOL so each tournament can draw 15
 * distinct themed opponents with zero duplicate players even after the user's 5-round draft.
 */
export const THEMED_TEAM_CATALOG: readonly ThemedTeamDef[] = [
  // ── NATIONALITY (20) ────────────────────────────────────────────────────────
  { id: "nat-usa", name: "USA", theme: "Nationality", matchKey: "USA", kitPrimary: 0x1d3b6e, kitSecondary: 0xb22234, cssColor: "#1d3b6e" },
  { id: "nat-england", name: "England", theme: "Nationality", matchKey: "England", kitPrimary: 0xc8102e, kitSecondary: 0x1b2a4a, cssColor: "#c8102e" },
  { id: "nat-germany", name: "Germany", theme: "Nationality", matchKey: "Germany", kitPrimary: 0x222222, kitSecondary: 0xc99700, cssColor: "#2c2c2c" },
  { id: "nat-sweden", name: "Sweden", theme: "Nationality", matchKey: "Sweden", kitPrimary: 0x005293, kitSecondary: 0xfecd00, cssColor: "#005293" },
  { id: "nat-japan", name: "Japan", theme: "Nationality", matchKey: "Japan", kitPrimary: 0x002f6c, kitSecondary: 0xbc002d, cssColor: "#002f6c" },
  { id: "nat-spain", name: "Spain", theme: "Nationality", matchKey: "Spain", kitPrimary: 0xaa151b, kitSecondary: 0xf1bf00, cssColor: "#aa151b" },
  { id: "nat-france", name: "France", theme: "Nationality", matchKey: "France", kitPrimary: 0x002395, kitSecondary: 0x1c2841, cssColor: "#002395" },
  { id: "nat-brazil", name: "Brazil", theme: "Nationality", matchKey: "Brazil", kitPrimary: 0x009c3b, kitSecondary: 0x002776, cssColor: "#00843d" },
  { id: "nat-australia", name: "Australia", theme: "Nationality", matchKey: "Australia", kitPrimary: 0x00843d, kitSecondary: 0xffcd00, cssColor: "#166b3a" },
  { id: "nat-canada", name: "Canada", theme: "Nationality", matchKey: "Canada", kitPrimary: 0xd80621, kitSecondary: 0x2c1b1e, cssColor: "#c8102e" },
  { id: "nat-netherlands", name: "Netherlands", theme: "Nationality", matchKey: "Netherlands", kitPrimary: 0xe86c1f, kitSecondary: 0x1c2541, cssColor: "#d95d16" },
  { id: "nat-norway", name: "Norway", theme: "Nationality", matchKey: "Norway", kitPrimary: 0xba0c2f, kitSecondary: 0x00205b, cssColor: "#ba0c2f" },
  { id: "nat-italy", name: "Italy", theme: "Nationality", matchKey: "Italy", kitPrimary: 0x0066b2, kitSecondary: 0x152942, cssColor: "#0066b2" },
  { id: "nat-mexico", name: "Mexico", theme: "Nationality", matchKey: "Mexico", kitPrimary: 0x006847, kitSecondary: 0xce1126, cssColor: "#006847" },
  { id: "nat-nigeria", name: "Nigeria", theme: "Nationality", matchKey: "Nigeria", kitPrimary: 0x008751, kitSecondary: 0x143828, cssColor: "#007a47" },
  { id: "nat-denmark", name: "Denmark", theme: "Nationality", matchKey: "Denmark", kitPrimary: 0xc60c30, kitSecondary: 0x3b131b, cssColor: "#c60c30" },
  { id: "nat-switzerland", name: "Switzerland", theme: "Nationality", matchKey: "Switzerland", kitPrimary: 0xd52b1e, kitSecondary: 0x331919, cssColor: "#c92a2a" },
  { id: "nat-south-korea", name: "South Korea", theme: "Nationality", matchKey: "South Korea", kitPrimary: 0xcd2e3a, kitSecondary: 0x0047a0, cssColor: "#cd2e3a" },
  { id: "nat-scotland", name: "Scotland", theme: "Nationality", matchKey: "Scotland", kitPrimary: 0x003078, kitSecondary: 0x17243d, cssColor: "#003078" },
  { id: "nat-colombia", name: "Colombia", theme: "Nationality", matchKey: "Colombia", kitPrimary: 0xc99700, kitSecondary: 0x003893, cssColor: "#b58600" },

  // ── U.S. STATE (20) ─────────────────────────────────────────────────────────
  { id: "st-california", name: "California", theme: "State", matchKey: "California", kitPrimary: 0x1f6f8b, kitSecondary: 0x994c1a, cssColor: "#1f6f8b" },
  { id: "st-north-carolina", name: "North Carolina", theme: "State", matchKey: "North Carolina", kitPrimary: 0x4b9cd3, kitSecondary: 0x13294b, cssColor: "#3a7ca5" },
  { id: "st-florida", name: "Florida", theme: "State", matchKey: "Florida", kitPrimary: 0xd96b27, kitSecondary: 0x1d3557, cssColor: "#c85a17" },
  { id: "st-texas", name: "Texas", theme: "State", matchKey: "Texas", kitPrimary: 0xbf5700, kitSecondary: 0x2f2520, cssColor: "#a94b00" },
  { id: "st-virginia", name: "Virginia", theme: "State", matchKey: "Virginia", kitPrimary: 0x232d4b, kitSecondary: 0xe57200, cssColor: "#232d4b" },
  { id: "st-pennsylvania", name: "Pennsylvania", theme: "State", matchKey: "Pennsylvania", kitPrimary: 0x1e407c, kitSecondary: 0x2d3a4b, cssColor: "#1e407c" },
  { id: "st-massachusetts", name: "Massachusetts", theme: "State", matchKey: "Massachusetts", kitPrimary: 0x7c1d2e, kitSecondary: 0x2a1c21, cssColor: "#7c1d2e" },
  { id: "st-indiana", name: "Indiana", theme: "State", matchKey: "Indiana", kitPrimary: 0x990000, kitSecondary: 0x2c1b1b, cssColor: "#990000" },
  { id: "st-oregon", name: "Oregon", theme: "State", matchKey: "Oregon", kitPrimary: 0x154733, kitSecondary: 0x2b3a2e, cssColor: "#154733" },
  { id: "st-new-york", name: "New York", theme: "State", matchKey: "New York", kitPrimary: 0x2b4c7e, kitSecondary: 0x1b263b, cssColor: "#2b4c7e" },
  { id: "st-new-jersey", name: "New Jersey", theme: "State", matchKey: "New Jersey", kitPrimary: 0xb01e2b, kitSecondary: 0x262626, cssColor: "#b01e2b" },
  { id: "st-washington", name: "Washington", theme: "State", matchKey: "Washington", kitPrimary: 0x4b2e83, kitSecondary: 0x2b2438, cssColor: "#4b2e83" },
  { id: "st-wisconsin", name: "Wisconsin", theme: "State", matchKey: "Wisconsin", kitPrimary: 0xc5050c, kitSecondary: 0x2e1a1b, cssColor: "#b0080e" },
  { id: "st-colorado", name: "Colorado", theme: "State", matchKey: "Colorado", kitPrimary: 0x8a6d3b, kitSecondary: 0x1d252c, cssColor: "#8a6d3b" },
  { id: "st-connecticut", name: "Connecticut", theme: "State", matchKey: "Connecticut", kitPrimary: 0x0e2240, kitSecondary: 0x3b4d6b, cssColor: "#0e2240" },
  { id: "st-michigan", name: "Michigan", theme: "State", matchKey: "Michigan", kitPrimary: 0x00274c, kitSecondary: 0xc99700, cssColor: "#00274c" },
  { id: "st-ohio", name: "Ohio", theme: "State", matchKey: "Ohio", kitPrimary: 0xbb0000, kitSecondary: 0x4a4a4a, cssColor: "#a80000" },
  { id: "st-alabama", name: "Alabama", theme: "State", matchKey: "Alabama", kitPrimary: 0x9e1b32, kitSecondary: 0x2c1b1e, cssColor: "#9e1b32" },
  { id: "st-tennessee", name: "Tennessee", theme: "State", matchKey: "Tennessee", kitPrimary: 0xd96b1f, kitSecondary: 0x3b2c20, cssColor: "#c95e16" },
  { id: "st-south-carolina", name: "South Carolina", theme: "State", matchKey: "South Carolina", kitPrimary: 0x73000a, kitSecondary: 0x262626, cssColor: "#73000a" },

  // ── SCHOOL (20) ─────────────────────────────────────────────────────────────
  { id: "sch-unc", name: "UNC", theme: "School", matchKey: "UNC", kitPrimary: 0x56a0d3, kitSecondary: 0x13294b, cssColor: "#4b8ec2" },
  { id: "sch-stanford", name: "Stanford", theme: "School", matchKey: "Stanford", kitPrimary: 0x8c1515, kitSecondary: 0x2e2d29, cssColor: "#8c1515" },
  { id: "sch-ucla", name: "UCLA", theme: "School", matchKey: "UCLA", kitPrimary: 0x2774ae, kitSecondary: 0xc99700, cssColor: "#2774ae" },
  { id: "sch-notre-dame", name: "Notre Dame", theme: "School", matchKey: "Notre Dame", kitPrimary: 0x0c2340, kitSecondary: 0xae9142, cssColor: "#0c2340" },
  { id: "sch-fsu", name: "Florida State", theme: "School", matchKey: "Florida State", kitPrimary: 0x782f40, kitSecondary: 0xceb888, cssColor: "#782f40" },
  { id: "sch-santa-clara", name: "Santa Clara", theme: "School", matchKey: "Santa Clara", kitPrimary: 0x862633, kitSecondary: 0x2a1c1e, cssColor: "#862633" },
  { id: "sch-penn-state", name: "Penn State", theme: "School", matchKey: "Penn State", kitPrimary: 0x041e42, kitSecondary: 0x3b4d6b, cssColor: "#041e42" },
  { id: "sch-duke", name: "Duke", theme: "School", matchKey: "Duke", kitPrimary: 0x003087, kitSecondary: 0x1a2639, cssColor: "#003087" },
  { id: "sch-uva", name: "UVA", theme: "School", matchKey: "Virginia", kitPrimary: 0x232d4b, kitSecondary: 0xd96b1f, cssColor: "#2d3b66" },
  { id: "sch-uconn", name: "UConn", theme: "School", matchKey: "UConn", kitPrimary: 0x000e2f, kitSecondary: 0x6b7c93, cssColor: "#142952" },
  { id: "sch-portland", name: "Portland", theme: "School", matchKey: "Portland", kitPrimary: 0x582c83, kitSecondary: 0x271936, cssColor: "#582c83" },
  { id: "sch-usc", name: "USC", theme: "School", matchKey: "USC", kitPrimary: 0x990000, kitSecondary: 0xd4a017, cssColor: "#990000" },
  { id: "sch-boston-college", name: "Boston College", theme: "School", matchKey: "Boston College", kitPrimary: 0x8a100b, kitSecondary: 0xb29d6c, cssColor: "#8a100b" },
  { id: "sch-ucf", name: "UCF", theme: "School", matchKey: "UCF", kitPrimary: 0x262626, kitSecondary: 0xba9b37, cssColor: "#5c4d1c" },
  { id: "sch-villanova", name: "Villanova", theme: "School", matchKey: "Villanova", kitPrimary: 0x00205b, kitSecondary: 0x13b5ea, cssColor: "#003580" },
  { id: "sch-clemson", name: "Clemson", theme: "School", matchKey: "Clemson", kitPrimary: 0xd9591c, kitSecondary: 0x522d80, cssColor: "#d9591c" },
  { id: "sch-wake-forest", name: "Wake Forest", theme: "School", matchKey: "Wake Forest", kitPrimary: 0x3b3326, kitSecondary: 0x9e7e38, cssColor: "#7a6128" },
  { id: "sch-georgetown", name: "Georgetown", theme: "School", matchKey: "Georgetown", kitPrimary: 0x041e42, kitSecondary: 0x63666a, cssColor: "#2e466b" },
  { id: "sch-wsu", name: "Washington State", theme: "School", matchKey: "Washington State", kitPrimary: 0x981e32, kitSecondary: 0x4d565c, cssColor: "#981e32" },
  { id: "sch-nebraska", name: "Nebraska", theme: "School", matchKey: "Nebraska", kitPrimary: 0xd00000, kitSecondary: 0x2b1d1d, cssColor: "#c40000" },
];
