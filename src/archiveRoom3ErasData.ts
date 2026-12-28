/**
 * Archive Room 3 — USMNT & USWNT Goalkeeper Eras (1924–2026)
 * Primary authoritative source: Bill Reno's Everybody Soccer Goalkeeper Eras workbook (.xlsx)
 *   - USMNT sheet: Jan 1924 – Nov 2016 (819 cumulative GK appearances across 67 keepers)
 *   - USWNT sheet: Jul 1985 – Apr 2017 (701 cumulative GK appearances across 24 keepers)
 * Extended & verified through December 2026 via:
 *   - Bill Reno, "USMNT Goalkeeper Eras", Everybody Soccer (updated March 13, 2026)
 *   - Bill Reno, "USWNT Goalkeeping Eras", Everybody Soccer (updated 2026)
 *   - U.S. Soccer Official 2026 USMNT Statistics (Oct. 10, 2026) + Nov. 2026 CNL QF reports
 *   - U.S. Soccer Official 2026 USWNT Statistics (updated Dec. 7, 2026)
 */

export type ErasProgram = "usmnt" | "uswnt";

export interface EraKeeperStat {
  name: string;
  caps?: number;
  note?: string;
}

export interface RollingSharePoint {
  /** Decimal year (e.g. 1994.5 = July 1994). */
  y: number;
  /** Rolling 12-month share by keeper key (0..1). */
  s: Record<string, number>;
  /** True for verified post-workbook continuation points (post-Nov 2016 USMNT / post-Apr 2017 USWNT). */
  postWorkbook?: boolean;
}

export interface GoalkeeperEraRecord {
  id: string;
  program: ErasProgram;
  span: string;
  shortSpan: string;
  title: string;
  headline: string;
  peakNote: string;
  summary: string;
  milestones: string[];
  keepers: EraKeeperStat[];
  updated2026?: boolean;
  updateNote?: string;
}

export const ERAS_WORKBOOK_PROVENANCE =
  "Historical rolling 12-month cap shares (USMNT 1924–Nov. 2016, 819 GK appearances; USWNT Jul. 1985–Apr. 2017, 701 GK appearances) " +
  "are computed directly from Bill Reno's Everybody Soccer workbook. Post-workbook eras through December 2026 are updated from " +
  "Billy's March 2026 Everybody Soccer posts and official U.S. Soccer 2026 statistics.";

export const ERAS_SOURCES = [
  {
    label: "Bill Reno — Goalkeeper Eras Master Workbook (.xlsx: USMNT 1924–2016, USWNT 1985–2017)",
    url: "https://everybodysoccer.com/even-the-goalkeepers-like-to/2013/10/30/usmnt-goalkeeper-eras",
  },
  {
    label: "Bill Reno — USMNT Goalkeeper Eras (Everybody Soccer, updated Mar. 13, 2026)",
    url: "https://everybodysoccer.com/even-the-goalkeepers-like-to/2013/10/30/usmnt-goalkeeper-eras",
  },
  {
    label: "Bill Reno — USWNT Goalkeeping Eras (Everybody Soccer, updated 2026)",
    url: "https://everybodysoccer.com/even-the-goalkeepers-like-to/2017/5/29/uswnt-goalkeeping-eras",
  },
  {
    label: "U.S. Soccer — 2026 USMNT & USWNT Official Statistics (Oct. / Dec. 2026)",
    url: "https://www.ussoccer.com/uswnt-stats",
  },
] as const;

export const USMNT_CHART_KEYS: readonly { key: string; label: string; color: string; fullName: string }[] = [
  { key: "Mausser", label: "Mausser", color: "#B27C3C", fullName: "Arnie Mausser" },
  { key: "DuBose", label: "DuBose", color: "#5D7348", fullName: "Winston DuBose" },
  { key: "Vanole", label: "Vanole", color: "#3D6B73", fullName: "David Vanole" },
  { key: "Meola", label: "Meola", color: "#9E4F38", fullName: "Tony Meola" },
  { key: "Keller", label: "Keller", color: "#7A3B46", fullName: "Kasey Keller" },
  { key: "Friedel", label: "Friedel", color: "#364D6B", fullName: "Brad Friedel" },
  { key: "Howard", label: "Howard", color: "#C28B37", fullName: "Tim Howard" },
  { key: "Guzan", label: "Guzan", color: "#4E7A74", fullName: "Brad Guzan" },
  { key: "Rimando", label: "Rimando", color: "#8B6D3F", fullName: "Nick Rimando" },
  { key: "Steffen", label: "Steffen", color: "#6A7C52", fullName: "Zack Steffen" },
  { key: "Turner", label: "Turner", color: "#3E5678", fullName: "Matt Turner" },
  { key: "Freese", label: "Freese", color: "#B5583B", fullName: "Matt Freese" },
  { key: "Other", label: "Other", color: "#C5B79E", fullName: "Other keepers" },
];

export const USWNT_CHART_KEYS: readonly { key: string; label: string; color: string; fullName: string }[] = [
  { key: "Griffin", label: "Griffin", color: "#5D7348", fullName: "Amy Griffin (née Allman)" },
  { key: "Harvey", label: "Harvey", color: "#B27C3C", fullName: "Mary Harvey" },
  { key: "Scurry", label: "Scurry", color: "#9E4F38", fullName: "Briana Scurry" },
  { key: "Mullinix", label: "Mullinix", color: "#3D6B73", fullName: "Siri Mullinix" },
  { key: "Solo", label: "Solo", color: "#C28B37", fullName: "Hope Solo" },
  { key: "Barnhart", label: "Barnhart", color: "#7A3B46", fullName: "Nicole Barnhart" },
  { key: "Harris", label: "Harris", color: "#6E5A78", fullName: "Ashlyn Harris" },
  { key: "Naeher", label: "Naeher", color: "#364D6B", fullName: "Alyssa Naeher" },
  { key: "Dickey", label: "Dickey", color: "#B5583B", fullName: "Claudia Dickey" },
  { key: "Tullis-Joyce", label: "Tullis-Joyce", color: "#3D6B73", fullName: "Phallon Tullis-Joyce" },
  { key: "McGlynn", label: "McGlynn", color: "#8B6D3F", fullName: "Mandy McGlynn" },
  { key: "Other", label: "Other", color: "#C5B79E", fullName: "Other keepers" },
];

export const USMNT_ROLLING_SERIES: readonly RollingSharePoint[] = [{"y":1972.5,"s":{}},{"y":1973.5,"s":{"Other":1}},{"y":1974.5,"s":{"Other":1}},{"y":1975.5,"s":{"Mausser":0.2,"Other":0.8}},{"y":1976.5,"s":{"Mausser":0.333,"Other":0.667}},{"y":1977.5,"s":{"Mausser":0.875,"Other":0.125}},{"y":1978.5,"s":{"Mausser":0.444,"Other":0.556}},{"y":1979.5,"s":{"Mausser":0.875,"Other":0.125}},{"y":1980.5,"s":{"Mausser":0.5,"DuBose":0.5}},{"y":1981.5,"s":{"Mausser":0.556,"DuBose":0.444}},{"y":1982.5,"s":{"DuBose":1}},{"y":1983.5,"s":{"Mausser":1}},{"y":1984.5,"s":{"Other":1}},{"y":1985.5,"s":{"Mausser":0.318,"DuBose":0.364,"Other":0.318}},{"y":1986.5,"s":{"Vanole":1}},{"y":1987.5,"s":{"Vanole":0.75,"Other":0.25}},{"y":1988.5,"s":{"Vanole":0.556,"Meola":0.056,"Other":0.389}},{"y":1989.5,"s":{"Vanole":0.625,"Meola":0.25,"Other":0.125}},{"y":1990.5,"s":{"Vanole":0.04,"Meola":0.72,"Keller":0.24}},{"y":1991.5,"s":{"Meola":0.824,"Other":0.176}},{"y":1992.5,"s":{"Meola":0.667,"Keller":0.042,"Other":0.292}},{"y":1993.5,"s":{"Meola":0.655,"Friedel":0.31,"Other":0.034}},{"y":1994.5,"s":{"Meola":0.531,"Friedel":0.469}},{"y":1995.5,"s":{"Keller":0.211,"Friedel":0.421,"Other":0.368}},{"y":1996.5,"s":{"Keller":0.333,"Friedel":0.417,"Other":0.25}},{"y":1997.5,"s":{"Keller":0.318,"Friedel":0.455,"Other":0.227}},{"y":1998.5,"s":{"Keller":0.5,"Friedel":0.417,"Other":0.083}},{"y":1999.5,"s":{"Meola":0.25,"Keller":0.25,"Friedel":0.083,"Other":0.417}},{"y":2000.5,"s":{"Meola":0.111,"Keller":0.389,"Friedel":0.389,"Other":0.111}},{"y":2001.5,"s":{"Meola":0.333,"Keller":0.4,"Friedel":0.267}},{"y":2002.5,"s":{"Meola":0.087,"Keller":0.435,"Friedel":0.348,"Howard":0.043,"Other":0.087}},{"y":2003.5,"s":{"Keller":0.389,"Howard":0.333,"Rimando":0.167,"Other":0.111}},{"y":2004.5,"s":{"Keller":0.188,"Friedel":0.312,"Howard":0.25,"Other":0.25}},{"y":2005.5,"s":{"Keller":0.762,"Howard":0.048,"Other":0.19}},{"y":2006.5,"s":{"Meola":0.048,"Keller":0.476,"Howard":0.19,"Guzan":0.048,"Other":0.238}},{"y":2007.5,"s":{"Keller":0.545,"Howard":0.273,"Guzan":0.091,"Other":0.091}},{"y":2008.5,"s":{"Howard":0.579,"Guzan":0.368,"Other":0.053}},{"y":2009.5,"s":{"Howard":0.421,"Guzan":0.211,"Other":0.368}},{"y":2010.5,"s":{"Howard":0.684,"Guzan":0.158,"Rimando":0.053,"Other":0.105}},{"y":2011.5,"s":{"Howard":0.533,"Guzan":0.2,"Rimando":0.067,"Other":0.2}},{"y":2012.5,"s":{"Howard":0.81,"Guzan":0.048,"Rimando":0.048,"Other":0.095}},{"y":2013.5,"s":{"Howard":0.56,"Guzan":0.12,"Rimando":0.24,"Other":0.08}},{"y":2014.5,"s":{"Howard":0.778,"Guzan":0.111,"Rimando":0.111}},{"y":2015.5,"s":{"Guzan":0.545,"Rimando":0.318,"Other":0.136}},{"y":2016.5,"s":{"Howard":0.25,"Guzan":0.65,"Other":0.1}},{"y":2016.83,"s":{"Howard":0.227,"Guzan":0.545,"Other":0.227}},{"y":2017.95,"s":{"Howard":0.526,"Guzan":0.263,"Rimando":0.053,"Other":0.158},"postWorkbook":true},{"y":2018.95,"s":{"Steffen":0.545,"Guzan":0.182,"Other":0.273},"postWorkbook":true},{"y":2019.95,"s":{"Steffen":0.579,"Guzan":0.211,"Other":0.211},"postWorkbook":true},{"y":2020.95,"s":{"Steffen":0.4,"Other":0.6},"postWorkbook":true},{"y":2021.95,"s":{"Turner":0.565,"Steffen":0.304,"Other":0.13},"postWorkbook":true},{"y":2022.95,"s":{"Turner":0.688,"Steffen":0.188,"Other":0.125},"postWorkbook":true},{"y":2023.95,"s":{"Turner":0.722,"Other":0.278},"postWorkbook":true},{"y":2024.95,"s":{"Turner":0.8,"Other":0.2},"postWorkbook":true},{"y":2025.95,"s":{"Freese":0.722,"Turner":0.167,"Steffen":0.056,"Other":0.056},"postWorkbook":true},{"y":2026.95,"s":{"Freese":0.5,"Turner":0.188,"Other":0.313},"postWorkbook":true}];

export const USWNT_ROLLING_SERIES: readonly RollingSharePoint[] = [{"y":1986.5,"s":{"Other":1}},{"y":1987.5,"s":{"Griffin":0.6,"Other":0.4}},{"y":1988.5,"s":{"Griffin":0.812,"Other":0.188}},{"y":1989.5,"s":{"Harvey":1}},{"y":1990.5,"s":{"Griffin":0.667,"Other":0.333}},{"y":1991.5,"s":{"Harvey":0.167,"Griffin":0.278,"Other":0.556}},{"y":1992.5,"s":{"Harvey":0.538,"Griffin":0.077,"Other":0.385}},{"y":1993.5,"s":{"Harvey":0.263,"Other":0.737}},{"y":1994.5,"s":{"Scurry":0.6,"Other":0.4}},{"y":1995.5,"s":{"Harvey":0.097,"Scurry":0.742,"Other":0.161}},{"y":1996.5,"s":{"Harvey":0.296,"Scurry":0.593,"Other":0.111}},{"y":1997.5,"s":{"Scurry":0.565,"Other":0.435}},{"y":1998.5,"s":{"Scurry":0.633,"Other":0.367}},{"y":1999.5,"s":{"Scurry":0.656,"Mullinix":0.031,"Other":0.312}},{"y":2000.5,"s":{"Scurry":0.135,"Mullinix":0.486,"Solo":0.054,"Other":0.324}},{"y":2001.5,"s":{"Scurry":0.125,"Mullinix":0.5,"Solo":0.208,"Other":0.167}},{"y":2002.5,"s":{"Scurry":0.071,"Solo":0.286,"Other":0.643}},{"y":2003.5,"s":{"Scurry":0.517,"Mullinix":0.241,"Solo":0.034,"Other":0.207}},{"y":2004.5,"s":{"Scurry":0.645,"Mullinix":0.226,"Other":0.129}},{"y":2005.5,"s":{"Scurry":0.485,"Solo":0.152,"Barnhart":0.061,"Other":0.303}},{"y":2006.5,"s":{"Solo":0.929,"Other":0.071}},{"y":2007.5,"s":{"Scurry":0.304,"Solo":0.696}},{"y":2008.5,"s":{"Scurry":0.189,"Solo":0.595,"Barnhart":0.216}},{"y":2009.5,"s":{"Scurry":0.107,"Solo":0.571,"Barnhart":0.321}},{"y":2010.5,"s":{"Solo":0.7,"Barnhart":0.3}},{"y":2011.5,"s":{"Solo":0.37,"Barnhart":0.593,"Other":0.037}},{"y":2012.5,"s":{"Solo":0.8,"Barnhart":0.16,"Other":0.04}},{"y":2013.5,"s":{"Solo":0.5,"Barnhart":0.281,"Harris":0.062,"Other":0.156}},{"y":2014.5,"s":{"Solo":0.714,"Barnhart":0.095,"Harris":0.048,"Other":0.143}},{"y":2015.5,"s":{"Solo":0.862,"Harris":0.103,"Naeher":0.034}},{"y":2016.5,"s":{"Solo":0.724,"Harris":0.069,"Naeher":0.207}},{"y":2017.25,"s":{"Solo":0.381,"Harris":0.238,"Naeher":0.333,"Other":0.048}},{"y":2017.95,"s":{"Naeher":0.813,"Harris":0.063,"Other":0.125},"postWorkbook":true},{"y":2018.95,"s":{"Naeher":0.75,"Harris":0.2,"Other":0.05},"postWorkbook":true},{"y":2019.95,"s":{"Naeher":0.792,"Harris":0.083,"Other":0.125},"postWorkbook":true},{"y":2020.95,"s":{"Naeher":0.636,"Harris":0.273,"Other":0.091},"postWorkbook":true},{"y":2021.95,"s":{"Naeher":0.538,"Other":0.462},"postWorkbook":true},{"y":2022.95,"s":{"Naeher":0.444,"Other":0.556},"postWorkbook":true},{"y":2023.95,"s":{"Naeher":0.611,"Other":0.389},"postWorkbook":true},{"y":2024.95,"s":{"Naeher":0.783,"McGlynn":0.043,"Other":0.174},"postWorkbook":true},{"y":2025.95,"s":{"Dickey":0.4,"Tullis-Joyce":0.267,"McGlynn":0.2,"Other":0.133},"postWorkbook":true},{"y":2026.95,"s":{"Dickey":0.6,"Tullis-Joyce":0.267,"McGlynn":0.133},"postWorkbook":true}];

export const USMNT_ERAS: readonly GoalkeeperEraRecord[] = [
  {
    id: "usmnt-1924-1972",
    program: "usmnt",
    span: "January 1924 – Summer 1972",
    shortSpan: "1924–1972",
    title: "Early Pioneers",
    headline: "Douglas, Borghi & Sparse Schedules",
    peakNote: "1930 WC shutout (Douglas) · 1950 England upset (Borghi)",
    summary:
      "Very few official matches and long federation absences between tournaments. Jimmy Douglas (9 caps) recorded the first World Cup shutout in 1930 and Frank Borghi (9 caps) anchored the 1950 upset of England, yet the U.S. did not qualify for another World Cup for 40 years.",
    milestones: ["1930 WC Semis (Douglas)", "1950 WC 1–0 England (Borghi)"],
    keepers: [
      { name: "Jimmy Douglas", caps: 9, note: "1930 WC starter; first WC shutout" },
      { name: "Frank Borghi", caps: 9, note: "1950 WC hero vs. England" },
      { name: "Gary DeLong", caps: 7 },
      { name: "Victor Gerley", caps: 6 },
      { name: "Patrick Hughes", note: "Earliest pre-1913 US keeper" },
      { name: "George Tintle", note: "Early 1916 pioneer" },
    ],
  },
  {
    id: "usmnt-1972-1986",
    program: "usmnt",
    span: "Fall 1972 – Summer 1986",
    shortSpan: "1972–1986",
    title: "The NASL Era",
    headline: "Arnie Mausser & NASL Stalwarts",
    peakNote: "Mausser 100.0% rolling peak (Sept. 1976)",
    summary:
      "Forgotten stalwarts plying their craft in the NASL competed for caps during an erratic calendar (including zero official matches in 1981). Arnie Mausser earned 35 caps (#7 all-time), while Tampa Bay Rowdies keeper Winston DuBose (14 caps) enjoyed a six-year tenure.",
    milestones: ["Mausser 35 caps (#7 all-time)", "1981: 0 official matches"],
    keepers: [
      { name: "Arnie Mausser", caps: 35, note: "#7 all-time; 100% peak Sep '76" },
      { name: "Winston DuBose", caps: 14, note: "6-year USMNT tenure" },
      { name: "Mike Ivanow", caps: 10 },
      { name: "Bob Rigby", caps: 7 },
      { name: "David Brcic", caps: 6 },
      { name: "Mike Winter", caps: 6 },
      { name: "Alan Mayer", caps: 6 },
    ],
  },
  {
    id: "usmnt-1986-1995",
    program: "usmnt",
    span: "Summer 1986 – Summer 1995",
    shortSpan: "1986–1995",
    title: "Vanole, Meola & WC Return",
    headline: "1990 & 1994 World Cup Resurgence",
    peakNote: "Vanole 100.0% (Jun '86) · Meola 89.5% (Nov '91)",
    summary:
      "David Vanole (22 caps) was the last keeper to reach a 100% rolling 12-month share before Tony Meola (100 caps) surged to 89.5% in late 1991 and started both the 1990 and 1994 World Cups. Kasey Keller and Brad Friedel debuted as competition heated up.",
    milestones: ["1990 WC (Meola)", "1994 Home WC R16 (Meola)", "Vanole last 100% peak"],
    keepers: [
      { name: "Tony Meola", caps: 100, note: "89.5% peak Nov '91; '90 & '94 WC" },
      { name: "David Vanole", caps: 22, note: "Last GK to hit 100% (Jun '86)" },
      { name: "Mark Dodd", caps: 15 },
      { name: "Kasey Keller", caps: 102, note: "Debuted in era" },
      { name: "Brad Friedel", caps: 82, note: "Debuted in era" },
      { name: "Juergen Sommer", caps: 10 },
      { name: "Marcus Hahnemann", caps: 9, note: "Caps spanned 18 years" },
    ],
  },
  {
    id: "usmnt-1995-2002",
    program: "usmnt",
    span: "Summer 1995 – End of 2002",
    shortSpan: "1995–2002",
    title: "Start of the Golden Age",
    headline: "Keller vs. Friedel Overseas Duel",
    peakNote: "Max share capped at 63% · Friedel 57.1% (Jan '97)",
    summary:
      "After Meola stepped away, over half a dozen keepers auditioned before Kasey Keller and Brad Friedel separated themselves—splitting the 1998 World Cup, 1999 Confederations Cup, and 2002 qualifying. Competition capped any keeper's share at 63% as Friedel won the 2002 WC Quarterfinal run and Tim Howard debuted in 2002.",
    milestones: ["1998 WC (Keller/Friedel)", "2002 WC QF (Friedel)", "Max share capped at 63%"],
    keepers: [
      { name: "Kasey Keller", caps: 102 },
      { name: "Brad Friedel", caps: 82, note: "2002 WC Quarterfinal starter" },
      { name: "Tony Meola", caps: 100, note: "Returned during '02 cycle" },
      { name: "Tim Howard", caps: 121, note: "Debuted 2002" },
      { name: "Nick Rimando", caps: 22 },
      { name: "Mark Dodd", caps: 15 },
      { name: "Juergen Sommer", caps: 10 },
      { name: "Zach Thornton", caps: 8 },
    ],
  },
  {
    id: "usmnt-2003-2018",
    program: "usmnt",
    span: "Early 2003 – Fall 2018",
    shortSpan: "2003–2018",
    title: "Golden Age & Howard's Reign",
    headline: "Keller, Howard (121) & Guzan (64)",
    peakNote: "Howard 86.7% (Jan '13) · Guzan 77.8% (Apr '16)",
    summary:
      "Friedel stepped down in 2005 and Keller (76.2% peak, Jul '05) started the 2006 World Cup before Tim Howard claimed #1 across the 2010 and 2014 World Cups (121 caps, all-time leader), pausing for a post-2014 hiatus while Brad Guzan and Nick Rimando (43.8% peak, Jun '15) stepped in.",
    milestones: ["2006 WC (Keller)", "2010 & 2014 WC R16 (Howard)", "Howard 121 caps (#1 all-time)"],
    keepers: [
      { name: "Tim Howard", caps: 121, note: "#1 all-time; 86.7% peak Jan '13" },
      { name: "Brad Guzan", caps: 64, note: "77.8% peak Apr '16" },
      { name: "Kasey Keller", caps: 102, note: "2006 WC starter; 76.2% Jul '05" },
      { name: "Brad Friedel", caps: 82, note: "Retired from USMNT 2005" },
      { name: "Zack Steffen", caps: 30 },
      { name: "Nick Rimando", caps: 22, note: "43.8% peak Jun '15" },
      { name: "Sean Johnson", caps: 13 },
      { name: "Ethan Horvath", caps: 10 },
      { name: "Bill Hamid", caps: 8 },
      { name: "Troy Perkins", caps: 7 },
    ],
  },
  {
    id: "usmnt-2018-2026",
    program: "usmnt",
    span: "Fall 2018 – December 2026",
    shortSpan: "2018–2026",
    title: "Post-Howard Search & Home WC",
    headline: "Steffen → Turner → Freese (2026 WC)",
    peakNote: "Turner 80% (Dec '24) → Freese 2026 WC starter",
    summary:
      "After Howard's exit, Guzan bridged to Zack Steffen (30) and Matt Turner (55 caps; 2022 World Cup starter, 80% share in Dec. 2024). As Turner's club minutes waned in 2025–26, Matt Freese (21 caps through Dec. 2026) seized #1 under Mauricio Pochettino for the 2026 Home World Cup (wins vs. Paraguay, Australia, Bosnia & Herzegovina; R16 vs. Belgium), while Diego Kochen started both Nov. 2026 CNL QF clean sheets vs. Haiti.",
    milestones: ["2022 WC R16 (Turner)", "2026 Home WC R16 (Freese)", "Nov '26 CNL QFs (Kochen)"],
    keepers: [
      { name: "Matt Turner", caps: 55, note: "2022 WC starter; 80% share Dec '24" },
      { name: "Zack Steffen", caps: 30 },
      { name: "Matt Freese", caps: 21, note: "2026 WC primary starter (13 in '25, 8 in '26)" },
      { name: "Brad Guzan", caps: 64 },
      { name: "Sean Johnson", caps: 13 },
      { name: "Ethan Horvath", caps: 10 },
      { name: "Diego Kochen", note: "Started both Nov '26 CNL QF shutouts vs. Haiti" },
      { name: "Chris Brady", note: "2026 WC 3rd GK" },
    ],
    updated2026: true,
    updateNote:
      "Workbook ends Nov. 2016 (819 GK appearances); extended through Dec. 2026 via Bill Reno's Mar. 2026 post, U.S. Soccer 2026 stats, and Nov. 2026 CNL QF match reports.",
  },
];

export const USWNT_ERAS: readonly GoalkeeperEraRecord[] = [
  {
    id: "uswnt-1985-1994",
    program: "uswnt",
    span: "1985 – 1994",
    shortSpan: "1985–1994",
    title: "Pioneers & 1991 World Cup",
    headline: "Wyant, Griffin & Harvey",
    peakNote: "Griffin 81.2% (Jun '88) · Harvey 100.0% (Jul '89)",
    summary:
      "Erratic early schedules (11 games in 1987, 1 in 1989, 28 in 1991) limited chances. Kim Wyant (9 caps) started the first six matches, Amy Griffin (née Allman, 24 caps) played 16 of 19 games in 1987–88, and Mary Harvey (27 caps) claimed #1 for the inaugural 1991 Women's World Cup title.",
    milestones: ["First 6 matches (Wyant)", "1991 WWC Champions (Harvey)", "1994 Scurry debut"],
    keepers: [
      { name: "Mary Harvey", caps: 27, note: "1991 WWC champion; 100% Jul '89" },
      { name: "Amy Griffin (née Allman)", caps: 24, note: "81.2% peak Jun '88" },
      { name: "Kim Maslin-Kammerdeiner", caps: 17 },
      { name: "Kim Wyant", caps: 9, note: "Started first 6 USWNT matches" },
      { name: "Janine Szpara", caps: 6 },
      { name: "Jen Mead", caps: 6 },
      { name: "Gretchen Zigante (née Gegg)", caps: 2 },
      { name: "Ruth Harker", caps: 2 },
    ],
  },
  {
    id: "uswnt-1995-2005",
    program: "uswnt",
    span: "1995 – 2005",
    shortSpan: "1995–2005",
    title: "Briana Scurry's Reign",
    headline: "Scurry (175) & Mullinix's 2000 Run",
    peakNote: "Scurry 93.8% (Feb '95) · Mullinix 66.7% (Feb '01)",
    summary:
      "Briana Scurry sprang onto the scene in 1994 and held 50%+ of caps every year through 1999 (1996 Olympic gold, 1999 WWC title). Siri Mullinix (45 caps) started the 2000 Olympic silver run before Scurry reclaimed #1 for the 2003 WWC and 2004 Olympic gold. Hope Solo debuted spring 2000.",
    milestones: ["1996 & 2004 Olympic Gold (Scurry)", "1999 WWC Champions (Scurry)", "2000 Olympic Silver (Mullinix)"],
    keepers: [
      { name: "Briana Scurry", caps: 175, note: "#2 all-time; 93.8% peak Feb '95" },
      { name: "Siri Mullinix", caps: 45, note: "2000 Olympic silver; 66.7% Feb '01" },
      { name: "Saskia Webber", caps: 28 },
      { name: "Tracy Noonan (née Ducar)", caps: 24 },
      { name: "LaKeysia Beene", caps: 18 },
      { name: "Kristin Luckenbill", caps: 14 },
      { name: "Hope Solo", caps: 202, note: "Debuted spring 2000" },
    ],
  },
  {
    id: "uswnt-2005-2016",
    program: "uswnt",
    span: "2005 – 2016",
    shortSpan: "2005–2016",
    title: "Hope Solo's Decade",
    headline: "Solo (202) & Barnhart (53)",
    peakNote: "Solo 92.9% (Jul '06) · Barnhart 84.2% (Mar '11)",
    summary:
      "Hope Solo dominated USWNT caps for over a decade—dipping only during late-2010 shoulder surgery when Nicole Barnhart (53 caps) hit an 84.2% rolling share. Solo split 2007 WWC duty with Scurry, then anchored 2008 & 2012 Olympic gold and the 2011 & 2015 World Cups (2015 champion).",
    milestones: ["2008 & 2012 Olympic Gold (Solo)", "2015 WWC Champions (Solo)", "Solo 202 caps (#1 all-time)"],
    keepers: [
      { name: "Hope Solo", caps: 202, note: "#1 all-time; 92.9% peak Jul '06" },
      { name: "Nicole Barnhart", caps: 53, note: "84.2% peak Mar '11" },
      { name: "Ashlyn Harris", caps: 25 },
      { name: "Briana Scurry", caps: 175, note: "Split 2007 WWC" },
      { name: "Jill Loyden", caps: 10 },
      { name: "Jane Campbell", caps: 10 },
      { name: "Alyssa Naeher", caps: 115, note: "Rose late in cycle" },
    ],
  },
  {
    id: "uswnt-2017-2024",
    program: "uswnt",
    span: "2017 – 2024",
    shortSpan: "2017–2024",
    title: "Alyssa Naeher's Reign",
    headline: "Naeher (115) — ~75% Share & Paris Gold",
    peakNote: "~75% rolling share · 2019 WWC & 2024 Paris Gold",
    summary:
      "The post-Solo era belonged to Alyssa Naeher, hovering around 75% of goalkeeper caps across the 2019 Women's World Cup title, 2020/21 Olympic bronze, 2023 World Cup, and 2024 Paris Olympic gold before retiring from international soccer in December 2024.",
    milestones: ["2019 WWC Champions (Naeher)", "2024 Paris Olympic Gold (Naeher)", "Retired Dec. 2024 (115 caps)"],
    keepers: [
      { name: "Alyssa Naeher", caps: 115, note: "#3 all-time; ~75% share" },
      { name: "Ashlyn Harris", caps: 25 },
      { name: "Casey Murphy", caps: 20 },
      { name: "Adrianna Franch", caps: 10 },
      { name: "Jane Campbell", caps: 10 },
      { name: "Aubrey Kingsbury (née Bledsoe)", caps: 2 },
    ],
  },
  {
    id: "uswnt-2025-2026",
    program: "uswnt",
    span: "2025 – December 2026",
    shortSpan: "2025–2026",
    title: "Post-Naeher Transition",
    headline: "Open Race Into 2027 WWC Cycle",
    peakNote: "2026: Dickey 60.0% (9/15) · Tullis-Joyce 26.7% (4/15)",
    summary:
      "With only 29 women ever capped at GK in 42 USWNT years, Emma Hayes's post-Naeher era has yet to crown a runaway #1 entering the 2027 World Cup cycle. In 2026 (15 matches through Dec. 7), Claudia Dickey led with 9 starts (60% share, 5 shutouts, 0.56 GAA), ahead of Phallon Tullis-Joyce (4 starts) and Mandy McGlynn (2 starts).",
    milestones: ["29 USWNT GKs in 42 yrs", "2026: Dickey 9/15 starts (60%)", "Entering 2027 WWC Cycle"],
    keepers: [
      { name: "Claudia Dickey", caps: 15, note: "9 GS in 2026 (5 SO, 0.56 GAA)" },
      { name: "Phallon Tullis-Joyce", caps: 8, note: "4 GS in 2026 (2 SO, 0.75 GAA)" },
      { name: "Mandy McGlynn", caps: 6, note: "2 GS in 2026 (1 SO, 1.00 GAA)" },
    ],
    updated2026: true,
    updateNote:
      "Workbook ends Apr. 2017 (701 GK appearances); extended through Dec. 7, 2026 via Bill Reno's updated USWNT post and official U.S. Soccer 2026 statistics.",
  },
];

// ===========================================================================
// ERA GRAPH SLIDES & #1 SHARE-LEADER BREAKDOWN (computed from the series above)
// ===========================================================================

export interface ErasChartKey {
  key: string;
  label: string;
  color: string;
  fullName: string;
}

export interface ErasSlideSpec {
  id: string;
  title: string;
  /** Inclusive decimal-year window shown on this slide. */
  y0: number;
  y1: number;
  overview?: boolean;
}

export function erasSeries(program: ErasProgram): readonly RollingSharePoint[] {
  return program === "usmnt" ? USMNT_ROLLING_SERIES : USWNT_ROLLING_SERIES;
}

export function erasChartKeys(program: ErasProgram): readonly ErasChartKey[] {
  return program === "usmnt" ? USMNT_CHART_KEYS : USWNT_CHART_KEYS;
}

const MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];

/** Decimal year -> "July 1994" (series stores year + (month-1)/12). */
export function formatSeriesDate(y: number): string {
  const yr = Math.floor(y + 1e-6);
  const m = Math.min(11, Math.max(0, Math.round((y - yr) * 12)));
  return MONTHS[m] + " " + yr;
}

/** Slide 1 = full overview; following slides zoom into each era window that the rolling series covers. */
export function erasSlides(program: ErasProgram): ErasSlideSpec[] {
  const series = erasSeries(program);
  const first = series[0].y;
  const last = series[series.length - 1].y;
  const eras = program === "usmnt" ? USMNT_ERAS : USWNT_ERAS;
  const slides: ErasSlideSpec[] = [
    {
      id: program + "-overview",
      title: "Full Overview · " + Math.floor(first) + "–" + Math.floor(last),
      y0: first,
      y1: last,
      overview: true,
    },
  ];
  const ranged = eras
    .map((era) => {
      const nums = era.shortSpan.split(/[–-]/).map((t) => parseInt(t, 10));
      return { era, start: nums[0], end: nums[1] ?? nums[0] };
    })
    .filter((r) => r.end > Math.floor(first));
  ranged.forEach((r, i) => {
    const next = ranged[i + 1];
    const y0 = i === 0 ? first : r.start;
    const y1 = next ? next.start : last + 0.001;
    slides.push({
      id: r.era.id,
      title: r.era.shortSpan,
      y0,
      y1,
    });
  });
  return slides;
}

export interface ShareLeaderRow {
  key: string;
  name: string;
  color: string;
  /** Points where this keeper held (or tied for) the highest share. */
  led: number;
  tied: number;
  /** Credit for points led, with ties split equally. */
  credit: number;
  pct: number;
}

export interface ShareLeaderBreakdown {
  points: number;
  ties: number;
  rows: ShareLeaderRow[];
  firstDate: string;
  lastDate: string;
}

/**
 * For every plotted point in [y0, y1] with data, find the keeper(s) with the highest rolling share.
 * Percentages use equal split credit for ties, so the rows sum to 100%.
 */
export function computeShareLeaders(program: ErasProgram, y0: number, y1: number): ShareLeaderBreakdown {
  const keys = erasChartKeys(program);
  const pts = erasSeries(program).filter(
    (p) => p.y >= y0 - 1e-6 && p.y <= y1 + 1e-6 && Object.keys(p.s).length > 0,
  );
  const led = new Map<string, number>();
  const tied = new Map<string, number>();
  const credit = new Map<string, number>();
  let ties = 0;
  for (const p of pts) {
    let max = -Infinity;
    for (const v of Object.values(p.s)) if (v > max) max = v;
    const leaders = Object.keys(p.s).filter((k) => Math.abs(p.s[k] - max) < 1e-9);
    if (leaders.length > 1) ties++;
    for (const k of leaders) {
      led.set(k, (led.get(k) ?? 0) + 1);
      if (leaders.length > 1) tied.set(k, (tied.get(k) ?? 0) + 1);
      credit.set(k, (credit.get(k) ?? 0) + 1 / leaders.length);
    }
  }
  const order = new Map(keys.map((k, i) => [k.key, i]));
  const rows: ShareLeaderRow[] = [...led.keys()]
    .map((k) => {
      const meta = keys.find((x) => x.key === k);
      return {
        key: k,
        name: meta ? meta.fullName : k,
        color: meta ? meta.color : "#C5B79E",
        led: led.get(k) ?? 0,
        tied: tied.get(k) ?? 0,
        credit: credit.get(k) ?? 0,
        pct: pts.length ? (100 * (credit.get(k) ?? 0)) / pts.length : 0,
      };
    })
    .sort((a, b) => b.credit - a.credit || (order.get(a.key) ?? 99) - (order.get(b.key) ?? 99));
  return {
    points: pts.length,
    ties,
    rows,
    firstDate: pts.length ? formatSeriesDate(pts[0].y) : "",
    lastDate: pts.length ? formatSeriesDate(pts[pts.length - 1].y) : "",
  };
}
