/**
 * Archive Room 4: "The Best Matches By a US National Goalkeeper"
 * Pure data + exact architectural layout coordinates (no DOM / Three.js imports)
 * so Node audits verify the exact same geometry and facts rendered in 3D.
 *
 * Source: Bill Reno, Everybody Soccer (March 13, 2020),
 * https://everybodysoccer.com/even-the-goalkeepers-like-to/american-goalkeepers-greatest-performances
 * Curated with verified corrections (#7: 15 saves, #8: Belgium 1930, #30: Italy U17 1991, #34: "The U17s",
 * 1999 Scurry keeper's left / Liu Ying shooter's right, 1998 Keller 10 saves Feb 10 1998).
 */

export type Room4Era = "1930–1989" | "1990–1999" | "2000–2009" | "2010–2024";
export type PlayableMomentId = "scurry-1999-shootout" | "keller-1998-brazil" | "howard-2014-belgium";

export interface Room4GameEntry {
  rank: number;
  section: "Top 10" | "Best of the Rest";
  keeper: string;
  opponent: string;
  competition: string;
  year: number | null;
  era: Room4Era;
  team: string;
  level: string;
  displayHeading: string;
  dateVerified: string | null;
  setting: string | null;
  whyItsGreat: string | null;
  note: string | null;
  embeddedVideoUrl: string | null;
  youtubeId: string | null;
  linkedVideos: string[];
  otherLinks: string[];
  playableMoment: PlayableMomentId | null;
  confirmedSaveCount?: number;
  correctionNote?: string;
}

export interface Room4WallFixture {
  id: string;
  wall: "east" | "south" | "north" | "west";
  /** Center coordinate along the wall's tangent axis (v for east/west, u for north/south). */
  centerU: number;
  centerV: number;
  centerY: number;
  widthM: number;
  heightM: number;
  depthM: number;
  /** Visible finished wall face coordinate where the back of the fixture sits (0.000 m flush). */
  wallFaceCoord: number;
  /** Unit inward normal into Room 4. */
  nu: number;
  nv: number;
}

export interface Room4Top10PlaqueSpec extends Room4WallFixture {
  rank: number;
}

export interface Room4LedgerPanelSpec extends Room4WallFixture {
  panelIndex: number;
  rankStart: number;
  rankEnd: number;
  title: string;
}

export interface Room4PodiumSpec {
  id: string;
  u: number;
  v: number;
  /** Width along v (facing the entering visitor on -u). */
  widthV: number;
  /** Depth along u. */
  depthU: number;
  heightM: number;
  /** Facing direction (unit inward vector toward the doorway). */
  nu: number;
  nv: number;
}

export interface PlayableMomentMeta {
  id: PlayableMomentId;
  rank: number;
  shortTitle: string;
  title: string;
  keeper: string;
  opponent: string;
  dateDisplay: string;
  dateIso: string;
  venue: string;
  scoreline: string;
  targetSaves: number;
  jerseyColor: string;
  jerseyAccent: string;
  opponentColor: string;
  historicalOutcome: string;
  reconstructionNote: string;
  verifiedHighlights: readonly { minute: string; detail: string }[];
}

export const ROOM4_SOURCE_POST = {
  title: "The Best Matches By a US National Goalkeeper",
  author: "Bill Reno",
  site: "Everybody Soccer",
  published: "March 13, 2020",
  url: "https://everybodysoccer.com/even-the-goalkeepers-like-to/american-goalkeepers-greatest-performances",
  intro:
    "Meola, Scurry, Friedel, Keller, Solo, Howard. You know the names — now you can explore the games. Here are 42 of the most important matches by American goalkeepers on the international stage, across senior and youth national teams, judged by overall impact, the match, historical relevance, and the stage.",
} as const;

/** Exact Room 4 interior structural bounds and visible finished wall faces (from americanArchive.ts). */
export const ROOM4_BOUNDS = {
  uMin: 43.87,
  uMax: 58.51,
  vMin: -43.75,
  vMax: -33.54,
  doorCenterV: -38.64,
  doorWidth: 2.6,
  doorVMin: -39.94,
  doorVMax: -37.34,
  ceilingY: 4.64,
  baseboardTopY: 0.18,
  crownBottomY: 4.492,
  /** Visible finished interior wall faces for exact 0.000 m flush mounting. */
  faces: {
    eastU: 58.50,   // E_FACE: 1 cm ivory lining proud of outer wall inner face 58.51
    southV: -43.74, // S_FACE: 1 cm ivory lining proud of outer wall inner face -43.75
    northV: -33.54, // Partition 2 south face (direct ivory plaster)
    westU: 43.87,   // Divider wall room-side face (direct ivory plaster)
  },
} as const;

/** Top 10 feature plaques: #1-#5 on the Back (East) wall, #6-#10 on the South wall. */
export const ROOM4_TOP10_PLAQUES: readonly Room4Top10PlaqueSpec[] = [
  // East wall (u = 53.62, facing -u toward doorway): left-to-right when facing East goes +v -> -v
  { id: "r4-top-1", rank: 1, wall: "east", centerU: 53.62, centerV: -35.04, centerY: 1.98, widthM: 1.56, heightM: 1.96, depthM: 0.055, wallFaceCoord: 53.62, nu: -1, nv: 0 },
  { id: "r4-top-2", rank: 2, wall: "east", centerU: 53.62, centerV: -36.84, centerY: 1.98, widthM: 1.56, heightM: 1.96, depthM: 0.055, wallFaceCoord: 53.62, nu: -1, nv: 0 },
  { id: "r4-top-3", rank: 3, wall: "east", centerU: 53.62, centerV: -38.64, centerY: 1.98, widthM: 1.56, heightM: 1.96, depthM: 0.055, wallFaceCoord: 53.62, nu: -1, nv: 0 },
  { id: "r4-top-4", rank: 4, wall: "east", centerU: 53.62, centerV: -40.44, centerY: 1.98, widthM: 1.56, heightM: 1.96, depthM: 0.055, wallFaceCoord: 53.62, nu: -1, nv: 0 },
  { id: "r4-top-5", rank: 5, wall: "east", centerU: 53.62, centerV: -42.24, centerY: 1.98, widthM: 1.56, heightM: 1.96, depthM: 0.055, wallFaceCoord: 53.62, nu: -1, nv: 0 },
  // South wall (v = -43.74, facing +v into Room 4): left-to-right when facing South goes -u -> +u
  { id: "r4-top-6", rank: 6, wall: "south", centerU: 45.25, centerV: -43.74, centerY: 1.98, widthM: 1.52, heightM: 1.96, depthM: 0.055, wallFaceCoord: -43.74, nu: 0, nv: 1 },
  { id: "r4-top-7", rank: 7, wall: "south", centerU: 47.00, centerV: -43.74, centerY: 1.98, widthM: 1.52, heightM: 1.96, depthM: 0.055, wallFaceCoord: -43.74, nu: 0, nv: 1 },
  { id: "r4-top-8", rank: 8, wall: "south", centerU: 48.75, centerV: -43.74, centerY: 1.98, widthM: 1.52, heightM: 1.96, depthM: 0.055, wallFaceCoord: -43.74, nu: 0, nv: 1 },
  { id: "r4-top-9", rank: 9, wall: "south", centerU: 50.50, centerV: -43.74, centerY: 1.98, widthM: 1.52, heightM: 1.96, depthM: 0.055, wallFaceCoord: -43.74, nu: 0, nv: 1 },
  { id: "r4-top-10", rank: 10, wall: "south", centerU: 52.25, centerV: -43.74, centerY: 1.98, widthM: 1.52, heightM: 1.96, depthM: 0.055, wallFaceCoord: -43.74, nu: 0, nv: 1 },
];

/** Best of the Rest (#11-#42) archival ledger panels on the North wall (v = -33.54, facing -v). */
export const ROOM4_LEDGER_PANELS: readonly Room4LedgerPanelSpec[] = [
  // Facing North wall (+v), left-to-right goes +u -> -u
  { id: "r4-ledger-1", panelIndex: 0, rankStart: 11, rankEnd: 18, title: "Best of the Rest · #11–#18", wall: "north", centerU: 51.90, centerV: -33.54, centerY: 1.98, widthM: 1.88, heightM: 2.08, depthM: 0.050, wallFaceCoord: -33.54, nu: 0, nv: -1 },
  { id: "r4-ledger-2", panelIndex: 1, rankStart: 19, rankEnd: 26, title: "Best of the Rest · #19–#26", wall: "north", centerU: 49.80, centerV: -33.54, centerY: 1.98, widthM: 1.88, heightM: 2.08, depthM: 0.050, wallFaceCoord: -33.54, nu: 0, nv: -1 },
  { id: "r4-ledger-3", panelIndex: 2, rankStart: 27, rankEnd: 34, title: "Best of the Rest · #27–#34", wall: "north", centerU: 47.70, centerV: -33.54, centerY: 1.98, widthM: 1.88, heightM: 2.08, depthM: 0.050, wallFaceCoord: -33.54, nu: 0, nv: -1 },
  { id: "r4-ledger-4", panelIndex: 3, rankStart: 35, rankEnd: 42, title: "Best of the Rest · #35–#42", wall: "north", centerU: 45.60, centerV: -33.54, centerY: 1.98, widthM: 1.88, heightM: 2.08, depthM: 0.050, wallFaceCoord: -33.54, nu: 0, nv: -1 },
];

/** Wall gallery header bands (flush-mounted above each exhibition wall). */
export const ROOM4_WALL_HEADERS: readonly (Room4WallFixture & { title: string; subtitle: string })[] = [
  { id: "r4-header-east", wall: "east", centerU: 53.62, centerV: -38.64, centerY: 3.55, widthM: 7.60, heightM: 0.42, depthM: 0.032, wallFaceCoord: 53.62, nu: -1, nv: 0, title: "TOP 10 PERFORMANCES · #1 – #5", subtitle: "THE BEST MATCHES BY A US NATIONAL GOALKEEPER" },
  { id: "r4-header-south", wall: "south", centerU: 48.75, centerV: -43.74, centerY: 3.55, widthM: 7.40, heightM: 0.42, depthM: 0.032, wallFaceCoord: -43.74, nu: 0, nv: 1, title: "TOP 10 PERFORMANCES · #6 – #10", subtitle: "SENIOR INTERNATIONAL MILESTONES" },
  { id: "r4-header-north", wall: "north", centerU: 48.75, centerV: -33.54, centerY: 3.55, widthM: 7.60, heightM: 0.42, depthM: 0.032, wallFaceCoord: -33.54, nu: 0, nv: -1, title: "BEST OF THE REST · #11 – #42", subtitle: "CLICK ANY ARCHIVAL LEDGER PANEL TO FILTER & READ" },
];

/** West entry-wall interior plaques flanking the Room 4 doorway (clear of doorVMin..doorVMax). */
export const ROOM4_ENTRY_PLAQUES: readonly (Room4WallFixture & { kind: "intro" | "playable-guide" })[] = [
  { id: "r4-entry-intro", kind: "intro", wall: "west", centerU: 43.87, centerV: -35.44, centerY: 2.05, widthM: 2.40, heightM: 1.45, depthM: 0.045, wallFaceCoord: 43.87, nu: 1, nv: 0 },
  { id: "r4-entry-playable", kind: "playable-guide", wall: "west", centerU: 43.87, centerV: -41.84, centerY: 2.05, widthM: 2.20, heightM: 1.35, depthM: 0.045, wallFaceCoord: 43.87, nu: 1, nv: 0 },
];

/** Centerpiece museum interactive console podium for the 3-Moment Playable. */
export const ROOM4_PODIUM: Room4PodiumSpec = {
  id: "r4-playable-podium",
  u: 48.55,
  v: -38.64,
  widthV: 1.56,
  depthU: 0.86,
  heightM: 1.14,
  nu: -1,
  nv: 0,
};

export const ROOM4_GAMES: readonly Room4GameEntry[] = [
  {
    "rank": 1,
    "section": "Top 10",
    "keeper": "Briana Scurry",
    "opponent": "China",
    "competition": "1999 World Cup Final",
    "year": 1999,
    "era": "1990–1999",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Briana Scurry vs. China — 1999 World Cup Final",
    "dateVerified": "1999-07-10",
    "setting": "1999 World Cup Final. The US had finished a respectable third in 1995 but weren't willing to accept anything less than winning the 1999 tournament.",
    "whyItsGreat": "There isn’t a more iconic save in American soccer history. While it’s true that Scurry had very little to do in the match prior to the save, and the referees were extremely generous with the goalkeepers leaving their line early, it’s impossible to overstate the impact of this one save as it laid the foundation for countless factors on the women’s soccer scene.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/gbpDeyxuytE",
    "youtubeId": "gbpDeyxuytE",
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": "scurry-1999-shootout"
  },
  {
    "rank": 2,
    "section": "Top 10",
    "keeper": "Brad Friedel",
    "opponent": "South Korea",
    "competition": "2002 World Cup",
    "year": 2002,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Brad Friedel vs. South Korea — 2002 World Cup",
    "dateVerified": null,
    "setting": "2002 World Cup. The US and South Korea are both coming off big wins in their first game (3-2 over Portugal and 2-0 over Poland, respectively). Going into their second game, either team could secure their bid to the knockout stage with win.",
    "whyItsGreat": "Friedel did more than his fair share to help earn the point for the US. If they lose this game they don't escape group stage and the storied run to the quarterfinals washes away. There's a penalty save, which Friedel would later finish the tournament with a total of two penalty saves, and three shots saved from within ten yards. It’s arguably Friedel’s best performance with the national team and the stage doesn’t get much bigger for the USMNT.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/2QEtJv-eBDk",
    "youtubeId": "2QEtJv-eBDk",
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 3,
    "section": "Top 10",
    "keeper": "Briana Scurry",
    "opponent": "Brazil",
    "competition": "1999 World Cup Semifinal",
    "year": 1999,
    "era": "1990–1999",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Briana Scurry vs. Brazil — 1999 World Cup Semifinal",
    "dateVerified": null,
    "setting": "After a narrow 3-2 win, where the US came back from behind twice in the match, the Americans face Brazil in the semifinals. (Highlights from the game are the first two minutes of the video.)",
    "whyItsGreat": "Coach Tony DiCicco summed it up well, “Briana just took over.” The final would go on to overshadow Scurry’s semifinal performance but Scurry prevents multiple goals in the 2-0 win for the US. Displaying impressive extension dives and shutting down crosses into the box, Scurry was performing on another level when compared to her peers.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/vOmCd-bsX8M?t=26",
    "youtubeId": "vOmCd-bsX8M",
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 4,
    "section": "Top 10",
    "keeper": "Kasey Keller",
    "opponent": "Brazil",
    "competition": "1998 Gold Cup Semifinal",
    "year": 1998,
    "era": "1990–1999",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Kasey Keller vs. Brazil — 1998 Gold Cup Semifinal",
    "dateVerified": "1998-02-10",
    "setting": "1998 Gold Cup. Brazil, CONMEBOL's representative and tournament invitee, had struggled in the group stage but advanced to the the semifinals of the tournament to meet the US. The US had never beaten Brazil at this point (and hasn't since).",
    "whyItsGreat": "While Brazil wasn't playing their best going into the game (they had previously tied both Jamaica and Guatemala in the group stage), Keller ends up making ten saves and shocks Brazil's striker Romário so much that he congratulates Keller during the game. Later Romário would go on to say, “That is the best performance by a goalkeeper I have ever seen.\" While failing Brazilian strikers aren’t the best litmus test for gauging goalkeepers, it’s not a bad start either.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/q8A9VcF7s-c",
    "youtubeId": "q8A9VcF7s-c",
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": "keller-1998-brazil",
    "confirmedSaveCount": 10
  },
  {
    "rank": 5,
    "section": "Top 10",
    "keeper": "Frank Borghi",
    "opponent": "England",
    "competition": "1950 World Cup",
    "year": 1950,
    "era": "1930–1989",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Frank Borghi vs. England — 1950 World Cup",
    "dateVerified": null,
    "setting": "1950 World Cup. The US lost their opener 3-1 to Spain, giving up all thee goals in the last ten minutes. Facing the best team in the world, the US had a tall task ahead of them in the second of two group stage games.",
    "whyItsGreat": "While the US would struggle to close out either of it’s two other group stage matches, Borghi’s performance is the lone bright spot for Americans on the international stage for over 50 years, as the US would not return to the World Cup until 1990. Additionally, it’s the only American goalkeeper performance that’s been the subject of a full-length feature film.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/gRcTDRoQ3j8",
    "youtubeId": "gRcTDRoQ3j8",
    "linkedVideos": [
      "https://www.youtube.com/watch?v=PhcBQp9NFJI"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 6,
    "section": "Top 10",
    "keeper": "Alyssa Naeher",
    "opponent": "England",
    "competition": "2019 World Cup Semifinal",
    "year": 2019,
    "era": "2010–2024",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Alyssa Naeher vs. England — 2019 World Cup Semifinal",
    "dateVerified": null,
    "setting": "Naeher wasn’t utilized much in the first five matches for the US’s 2019 World Cup run and while everyone expected a close match, it was largely assumed the team’s pressing would remove most responsibility for Naeher.",
    "whyItsGreat": "Despite being overlooked by many, Naeher provided two clutch saves in a surprisingly close match, including a long-distance shot destined for the top corner and an untimely penalty. It wasn’t the most active night for Naeher but she reminded everyone why she is more than capable to replace Hope Solo. Watch the highlights here.",
    "note": null,
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=1yKvVneKSUc"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 7,
    "section": "Top 10",
    "keeper": "Tim Howard",
    "opponent": "Belgium",
    "competition": "2014 World Cup (Round of 16)",
    "year": 2014,
    "era": "2010–2024",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tim Howard vs. Belgium — 2014 World Cup (Round of 16)",
    "dateVerified": "2014-07-01",
    "setting": "2014 World Cup Knockout Stage. The US slipped through the supposed Group of Death only to face Belgium in the round of 16.",
    "whyItsGreat": "Despite not being able to pull out the win, it was because of Howard that the US was able stay in contention for so long, losing 2-1 in extra time. Howard tallied 15 saves in total (per match facts; FIFA and the original post cited 16), a World Cup record. Howard’s performance would reach national fame, including receiving a call from President Obama.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/lIIPwX0dxO8",
    "youtubeId": "lIIPwX0dxO8",
    "linkedVideos": [],
    "otherLinks": [
      "https://time.com/2952196/usa-soccer-tim-howard-clint-dempsey-call-president/"
    ],
    "playableMoment": "howard-2014-belgium",
    "confirmedSaveCount": 15,
    "correctionNote": "Display 15 saves (per Billy V & BBC/Opta match facts); note original post/FIFA/CBS/LA Times cited 16."
  },
  {
    "rank": 8,
    "section": "Top 10",
    "keeper": "Jimmy Douglas",
    "opponent": "Belgium",
    "competition": "1930 World Cup",
    "year": 1930,
    "era": "1930–1989",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Jimmy Douglas vs. Belgium, 1930 World Cup",
    "dateVerified": "1930-07-13",
    "setting": "After two unsuccessful campaigns in the 1924 and 1928 Olympic games, losing their final matches 3-0 to Uruguay and 11-2 to Argentina, respectively, the US rebounded in their opening match of the first World Cup.",
    "whyItsGreat": "While the 3-0 win over Belgium wasn’t entirely eventful for Douglas, the Times would praise Douglas and the defensive unit, “the backs and goalie were unbeatable”. Perhaps most telling of his impact, when Douglas was removed in the semifinal matchup against Argentina due to an injury, the team would go on to lose 6-1. The Americans had a strong run in the tournament, finishing third, but it’s Douglas who holds the distinction of being in net for the first shutout in World Cup history.",
    "note": null,
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [
      "https://www.nytimes.com/1930/07/21/archives/us-favorite-to-win-worlds-soccer-title-brazil-and-paraguay-triumph.html"
    ],
    "playableMoment": null,
    "correctionNote": "Heading corrected from VS PARAGUAY to Belgium to match the body text (opening 3-0 win, first shutout in World Cup history, July 13, 1930). USA also beat Paraguay 3-0 on July 17, 1930, and lost 6-1 to Argentina in the semifinal on July 26, 1930."
  },
  {
    "rank": 9,
    "section": "Top 10",
    "keeper": "Tim Howard",
    "opponent": "Mexico",
    "competition": "2012 Friendly",
    "year": 2012,
    "era": "2010–2024",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tim Howard vs. Mexico — 2012 Friendly",
    "dateVerified": null,
    "setting": "One of the most important friendlies in US history. The US enters the game winless in Mexico in 24 matches. Fourteen months earlier, the US blew a 2-0 lead in the 2011 Gold Cup to lose 4-2 and Mexico's U23 team won the recent Olympic tournament. Things were not looking the US's way.",
    "whyItsGreat": "It’s a historic, first win at Azteca and Howard has two unreal saves at the end of the game. Yes, it was a friendly but the win helped propel the US to turn the tide against a largely favorable run for Mexico.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/U5QVy_5TCxA",
    "youtubeId": "U5QVy_5TCxA",
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 10,
    "section": "Top 10",
    "keeper": "Tony Meola",
    "opponent": "England",
    "competition": "1993 US Cup",
    "year": 1993,
    "era": "1990–1999",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tony Meola vs. England — 1993 US Cup",
    "dateVerified": null,
    "setting": "1993 US Cup. America had come off a 2-0 loss to Brazil and turned around to play England in their second game.",
    "whyItsGreat": "Meola has the game of his life, shutting down England repeatedly. While the US finished third in the tournament, it was Meola who secured England’s last-place finish by saving goal after goal. The consequences aren’t severe from the win but as far as goal-saving performances go, this is at the top.",
    "note": null,
    "embeddedVideoUrl": "https://www.youtube.com/embed/0yxBi-Ur2mE",
    "youtubeId": "0yxBi-Ur2mE",
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 11,
    "section": "Best of the Rest",
    "keeper": "David Vanole",
    "opponent": "Costa Rica",
    "competition": "1989 World Cup Qualifier",
    "year": 1989,
    "era": "1930–1989",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "David Vanole vs. Costa Rica — 1989 World Cup Qualifier",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The US’s 1986 World Cup qualifying ended at the hands of Costa Rica, losing 1-0 in Los Angeles. Four years later, the US is into the final round of qualifying riding on the momentum of topping Jamaica in the previous round and Mexico getting banned from qualifying by FIFA. Listen to head coach Bob Gansler and teammate John Harkes recount Vanole’s match-saving stop.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=015X32NTq80"
    ],
    "otherLinks": [
      "https://en.wikipedia.org/wiki/Cachirules"
    ],
    "playableMoment": null
  },
  {
    "rank": 12,
    "section": "Best of the Rest",
    "keeper": "Hope Solo",
    "opponent": "Australia",
    "competition": "2015 World Cup",
    "year": 2015,
    "era": "2010–2024",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Hope Solo vs. Australia — 2015 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Early on, Solo was tested from just inside the 18 (5th minute) and again on a one-time volley (12th minute) but the Aussies were held at bay on both attempts. The game would be 1-1 at halftime before the US would open it up in the second half, winning 3-1. It was a mostly quiet second half but it easily could have been 3-1 the other way had it not been for some crucial stops from Solo.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=1dqla_-R39Y"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 13,
    "section": "Best of the Rest",
    "keeper": "Hope Solo",
    "opponent": "Brazil",
    "competition": "2011 World Cup Quarterfinal",
    "year": 2011,
    "era": "2010–2024",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Hope Solo vs. Brazil — 2011 World Cup Quarterfinal",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "After all the drama from the 2007 World Cup matchup against Brazil, it seems only fitting that Solo would have something to prove when the two teams went to penalties in the knockout round. While the US would lose to Japan in the final, Solo would finish the tournament with the Best Goalkeeper award.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=30VhT_4SxK0"
    ],
    "otherLinks": [
      "https://www.espn.com/espnw/news-commentary/story/_/id/8262829/espnw-us-goalkeeper-hope-solo-details-benching-2007-world-cup"
    ],
    "playableMoment": null
  },
  {
    "rank": 14,
    "section": "Best of the Rest",
    "keeper": "Tony Meola",
    "opponent": "Colombia",
    "competition": "1994 World Cup",
    "year": 1994,
    "era": "1990–1999",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tony Meola vs. Colombia — 1994 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Meola’s best save of the match was unfortunately immediately followed by Colombia’s lone goal in a 2-1 win for the US. True to his nature, Meola did an excellent job of shutting down through balls into the box with his explosive speed, as well as handling some dangerous headers flicked on to frame. Meola’s involvement with the match wasn’t the most when you survey the field, but he was in net for the US’s first World Cup win since 1950, propelling them out of the group stage since 1930.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 15,
    "section": "Best of the Rest",
    "keeper": "Tim Howard",
    "opponent": "England",
    "competition": "2010 World Cup",
    "year": 2010,
    "era": "2010–2024",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tim Howard vs. England — 2010 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The last time the two played in the World Cup was in 1950 when the US won 1-0. While it wasn’t exactly the right start for the US in the night, Howard made sure there weren't any more goals after that. He would win Man of the Match and preserve the much-needed point that eventually put the US atop the group.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 16,
    "section": "Best of the Rest",
    "keeper": "Briana Scurry",
    "opponent": "Brazil",
    "competition": "2004 Olympics Final",
    "year": 2004,
    "era": "2000–2009",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Briana Scurry vs. Brazil — 2004 Olympics Final",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Scurry and the USWNT would need extra time in an eventual 2-1 win over the Brazilians but it was because of Scurry’s low saves and denial of an indirect kick in the box that kept her team in the gold medal match. 2004 would be Scurry’s last tournament run as the starting goalkeeper.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://youtu.be/vOmCd-bsX8M?t=239"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 17,
    "section": "Best of the Rest",
    "keeper": "Hope Solo",
    "opponent": "Canada",
    "competition": "2012 Friendly",
    "year": 2012,
    "era": "2010–2024",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Hope Solo vs. Canada — 2012 Friendly",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Watch quite possibly the best save by any US goalkeeper ever at 2:05 that earmarked Solo’s tenacious approach to being the number one for the USWNT.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=_AeKzcx4eiU"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 18,
    "section": "Best of the Rest",
    "keeper": "Brad Friedel",
    "opponent": "Mexico",
    "competition": "1996 US Cup",
    "year": 1996,
    "era": "1990–1999",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Brad Friedel vs. Mexico — 1996 US Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The 2-2 draw cemented Mexico’s gold medal finish in the short-lived tournament but Friedel showcases an amazing save in the 22nd minute and a clutch footsave in the 61st.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=EmvG6sJD-tg"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 19,
    "section": "Best of the Rest",
    "keeper": "Briana Scurry",
    "opponent": "North Korea",
    "competition": "2003 World Cup",
    "year": 2003,
    "era": "2000–2009",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Briana Scurry vs. North Korea — 2003 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Scurry faced two looping shots under the crossbar that, if faced against another goalkeeper, they’re certainly goals. Of course, Scurry covers them with ease in a 2-0 group stage win.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://youtu.be/vOmCd-bsX8M?t=128"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 20,
    "section": "Best of the Rest",
    "keeper": "Hope Solo",
    "opponent": "Japan",
    "competition": "2012 Olympic Final",
    "year": 2012,
    "era": "2010–2024",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Hope Solo vs. Japan — 2012 Olympic Final",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The year before the US’s World Cup pursuit ended short in penalties to Japan in an emotional finale. Fast-forward a year and it’s the same two teams in the final, both going for an Olympic gold. With multiple high reflex saves, including a massive 1v1 stop near the end of the game, Solo led the US to the gold medal stage.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=EEDKjCoVfYA"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 21,
    "section": "Best of the Rest",
    "keeper": "Hope Solo",
    "opponent": "France",
    "competition": "2011 World Cup Semifinal",
    "year": 2011,
    "era": "2010–2024",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Hope Solo vs. France — 2011 World Cup Semifinal",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The 3-1 win is a little deceiving as the US scored two goals late into the match, long after Solo made an important 1v1 save in the first half of the World Cup semifinal. It was a tightly contested battle that only opened up late into the match.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=mu-v8hTJK-8"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 22,
    "section": "Best of the Rest",
    "keeper": "Tony Meola",
    "opponent": "Trinidad and Tobago",
    "competition": "1990 World Cup Qualifying (final game; body cites the 1989 CONCACAF Championship)",
    "year": 1990,
    "era": "1990–1999",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tony Meola vs. Trinidad and Tobago — 1990 World Cup Qualifying (final game; body cites the 1989 CONCACAF Championship)",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "This game is largely remembered for a singular offensive moment but Meola made some crucial stops in the defensive third by coming off his line and shutting down attacks. This was the final game in WC qualifying, where the US gave up just three goals over the eight matches in the CONCACAF Championship.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [
      "https://en.wikipedia.org/wiki/1989_CONCACAF_Championship"
    ],
    "playableMoment": null
  },
  {
    "rank": 23,
    "section": "Best of the Rest",
    "keeper": "Kasey Keller",
    "opponent": "Italy",
    "competition": "2006 World Cup",
    "year": 2006,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Kasey Keller vs. Italy — 2006 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The game often gets overlooked due to the US crashing out in the group stage but a 1-1 tie against the eventual champs is nothing to scoff at, especially with Keller’s immaculate save in the 73rd minute (8:37 in the video) to keep the score level.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://youtu.be/N06B9Q9ErIk?si=QWZfXiie4-5BPD-H&t=517"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 24,
    "section": "Best of the Rest",
    "keeper": "Chris Seitz",
    "opponent": "Brazil U20s",
    "competition": "2007 U20 World Cup",
    "year": 2007,
    "era": "2000–2009",
    "team": "USA U20",
    "level": "youth",
    "displayHeading": "Chris Seitz vs. Brazil U20s — 2007 U20 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Seitz weathers the storm, providing a number of saves throughout the match, including a big double save in the 86th minute. The win would be the springboard for the US to finish 7th at the U20 World Cup, one of its best finishes at the time.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=EmExheyGwKs"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 25,
    "section": "Best of the Rest",
    "keeper": "Kasey Keller",
    "opponent": "New Zealand",
    "competition": "1999 Confederations Cup",
    "year": 1999,
    "era": "1990–1999",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Kasey Keller vs. New Zealand — 1999 Confederations Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Keller has two extension saves against New Zealand in their opening game of the 1999 Confederations Cup, helping the US win 2-1.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "http://www.youtube.com/watch?v=0Q6tN0wPpIM&feature=plcp"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 26,
    "section": "Best of the Rest",
    "keeper": "Kasey Keller",
    "opponent": "Iraq",
    "competition": "1989 U20 World Cup Quarterfinal",
    "year": 1989,
    "era": "1930–1989",
    "team": "USA U20",
    "level": "youth",
    "displayHeading": "Kasey Keller vs. Iraq — 1989 U20 World Cup Quarterfinal",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Keller was the anchor for the 1989 run, seeing the US finish fourth in the tournament. The US beat Iraq in the quarterfinals in extra time before falling short to Nigeria in the semifinal match. The team would unanimously support Keller’s outstanding play as well as see him earn praise from FIFA. Keller was awarded the Silver Ball, the tournament’s second-best player.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 27,
    "section": "Best of the Rest",
    "keeper": "Tim Howard",
    "opponent": "Spain",
    "competition": "2009 Confederations Cup Semifinal",
    "year": 2009,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tim Howard vs. Spain — 2009 Confederations Cup Semifinal",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Howard snaps Spain's thirty-five game unbeaten streak with a shutout in the 2009 Confederations Cup. Howard would finish up the Confederations Cup by winning best goalkeeper of the tournament. Not a ton of involvement from the Evertonian but still a massive win in the end.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=jA8Yq3p-TbU"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 28,
    "section": "Best of the Rest",
    "keeper": "Brad Friedel",
    "opponent": "Mexico",
    "competition": "2002 World Cup",
    "year": 2002,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Brad Friedel vs. Mexico — 2002 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Not the most exciting 2-0 shutout but Friedel deals well with some dangerous high balls in the US’s most notable win ever over Mexico, setting up their best World Cup finish since 1930.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=3YMZcwyB1ec"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 29,
    "section": "Best of the Rest",
    "keeper": "Alyssa Naeher",
    "opponent": "Canada",
    "competition": "2024 Gold Cup Semifinal",
    "year": 2024,
    "era": "2010–2024",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Alyssa Naeher vs. Canada — 2024 Gold Cup Semifinal",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Following a disappointing foul in the box, Naeher responds by saving three penalties and netting her own in put the US in the final.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=PBVVyDABQjI"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 30,
    "section": "Best of the Rest",
    "keeper": "Kyle Campbell",
    "opponent": "Italy U17",
    "competition": "1991 U17 World Cup",
    "year": 1991,
    "era": "1990–1999",
    "team": "USA U17",
    "level": "youth",
    "displayHeading": "Kyle Campbell vs. Italy U17, 1991 U17 World Cup",
    "dateVerified": "1991-08-16",
    "setting": null,
    "whyItsGreat": null,
    "note": "Campbell and the US opened the U17 World Cup with a 1-0 win over Italy, after which Campbell would receive an award from Pele. The U17s would finish fifth in the tournament, losing in penalties to Qatar in the quarterfinals.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [
      "https://www.facebook.com/390812221013885/posts/tbt-in-1991-us-soccer-also-played-the-opening-match-of-the-fifau17wc-also-agains/1430285737066523/"
    ],
    "playableMoment": null,
    "correctionNote": "Heading corrected from Italy U20s / 1991 U16 World Cup to Italy U17 / 1991 U17 World Cup (USA U17 1-0 Italy U17, Aug 16, 1991; Mike Dunne 18')."
  },
  {
    "rank": 31,
    "section": "Best of the Rest",
    "keeper": "Brian Bailey",
    "opponent": "Brazil U16s",
    "competition": "1989 U16 World Cup",
    "year": 1989,
    "era": "1930–1989",
    "team": "USA U16",
    "level": "youth",
    "displayHeading": "Brian Bailey vs. Brazil U16s — 1989 U16 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The Washington Post would praise Bailey’s efforts in the 1-0 win, as he “saved the victory eight minutes into the second half when he smothered a shot from the wide-open Marcio.”",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [
      "https://www.washingtonpost.com/archive/sports/1989/06/11/us-under-16-team-upsets-brazil-1-0/53a463ee-0cdb-4f0c-a8bf-0cc5548895ae/"
    ],
    "playableMoment": null
  },
  {
    "rank": 32,
    "section": "Best of the Rest",
    "keeper": "Kasey Keller",
    "opponent": "Costa Rica",
    "competition": "2005 World Cup Qualifier",
    "year": 2005,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Kasey Keller vs. Costa Rica — 2005 World Cup Qualifier",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Keller builds off his 2006 campaign with some very nice saves in a 3-0 win.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "http://www.youtube.com/watch?v=ORrGFUgkaio"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 33,
    "section": "Best of the Rest",
    "keeper": "Kasey Keller",
    "opponent": "Panama",
    "competition": "2005 World Cup Qualifier",
    "year": 2005,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Kasey Keller vs. Panama — 2005 World Cup Qualifier",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Keller displays the rarely seen but always fantastic triple-save against Panama.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=jka_9kEnLw4&feature=plcp"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 34,
    "section": "Best of the Rest",
    "keeper": "Josh Lambo",
    "opponent": "Germany U17",
    "competition": "2007 U17 World Cup",
    "year": 2007,
    "era": "2000–2009",
    "team": "USA U17",
    "level": "youth",
    "displayHeading": "Josh Lambo vs. Germany U17, 2007 U17 World Cup",
    "dateVerified": "2007-08-30",
    "setting": null,
    "whyItsGreat": null,
    "note": "The U17s stumbled into the round of 16 against the heavily favored German-side. The US lost 2-1 but Lambo would do his best to keep the US in the game, including a save in the second half ( 1:25 in video) that resulted in a handshake from the referee, according to Josh Lambo on the Goalkeeper Union podcast.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=-84l_yxRSas"
    ],
    "otherLinks": [],
    "playableMoment": null,
    "correctionNote": "Body text corrected from U20s to U17s to match the 2007 FIFA U-17 World Cup Round of 16 (Germany U17 2-1 USA U17, Aug 30, 2007)."
  },
  {
    "rank": 35,
    "section": "Best of the Rest",
    "keeper": "Brad Guzan",
    "opponent": "Mexico",
    "competition": "2013 World Cup Qualifier",
    "year": 2013,
    "era": "2010–2024",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Brad Guzan vs. Mexico — 2013 World Cup Qualifier",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Longtime back Brad Guzan fills in mightily for Howard when he's dealing with a back injury, earning a rare point at Azteca in WCQ. Guzan never looked overwhelmed and held his ground strong in situations that could have easily ended up with the ball in the net.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "http://www.youtube.com/watch?v=VuyQ51MbQ1I"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 36,
    "section": "Best of the Rest",
    "keeper": "Kasey Keller",
    "opponent": "Mexico",
    "competition": "2001 World Cup Qualifier",
    "year": 2001,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Kasey Keller vs. Mexico — 2001 World Cup Qualifier",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "It’s only the second of two losses included on this list but Keller stood on his head to keep the scoreline only at 1-0 for a World Cup qualifier in Mexico.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=fQiwY8u7cQw"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 37,
    "section": "Best of the Rest",
    "keeper": "Tim Howard",
    "opponent": "Argentina",
    "competition": "2008 Friendly",
    "year": 2008,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Tim Howard vs. Argentina — 2008 Friendly",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The US is coming off of losses to England and Spain and heading into their first World Cup Qualifying, need some momentum. Howard rises to the challenge, stopping three 1v1s all in the first half.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "http://www.youtube.com/watch?v=V2QVOai88iE&feature=plcp"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 38,
    "section": "Best of the Rest",
    "keeper": "DJ Countess",
    "opponent": "England",
    "competition": "1999 U20 World Cup",
    "year": 1999,
    "era": "1990–1999",
    "team": "USA U20",
    "level": "youth",
    "displayHeading": "DJ Countess vs. England — 1999 U20 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "The U20s would end up losing in the knockout round 3-2 to Spain, the eventual champions, but Countess’ efforts in the opening rounds impressed many, including European scouts.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [],
    "otherLinks": [
      "https://www.socceramerica.com/publications/article/11321/u-20-goalkeeper-dj-countess-signs-with-mls.html"
    ],
    "playableMoment": null
  },
  {
    "rank": 39,
    "section": "Best of the Rest",
    "keeper": "Brad Guzan",
    "opponent": "Panama",
    "competition": "2017 Gold Cup",
    "year": 2017,
    "era": "2010–2024",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Brad Guzan vs. Panama — 2017 Gold Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "A disappointing team-effort from the USMNT but Guzan manages to help salvage a point in the opening game of the 2017 Gold Cup with some quick reactions in a 1-1 tie.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=uqabMCnd0dc"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 40,
    "section": "Best of the Rest",
    "keeper": "Hope Solo",
    "opponent": "China PR",
    "competition": "2006 Friendly",
    "year": 2006,
    "era": "2000–2009",
    "team": "USWNT",
    "level": "senior",
    "displayHeading": "Hope Solo vs. China PR — 2006 Friendly",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Solo displays an incredible double save. Skip to 2:15 for the acrobatic display.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=gBXZtTLljNw"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 41,
    "section": "Best of the Rest",
    "keeper": "Marcus Hahnemann",
    "opponent": "Guatemala",
    "competition": "2005 World Cup Qualifier (body: for the 2006 World Cup Qualifying)",
    "year": 2005,
    "era": "2000–2009",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Marcus Hahnemann vs. Guatemala — 2005 World Cup Qualifier (body: for the 2006 World Cup Qualifying)",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "Hahnemann earned nine caps for the national team, including this one here where the long-time Reading goalkeeper makes a couple nice saves against Guatemala for the 2006 World Cup Qualifying, including a top-notch save at 2:25",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "http://www.youtube.com/watch?v=P79VRRBJkjM"
    ],
    "otherLinks": [],
    "playableMoment": null
  },
  {
    "rank": 42,
    "section": "Best of the Rest",
    "keeper": "Matt Turner",
    "opponent": "England",
    "competition": "2022 World Cup",
    "year": 2022,
    "era": "2010–2024",
    "team": "USMNT",
    "level": "senior",
    "displayHeading": "Matt Turner vs. England — 2022 World Cup",
    "dateVerified": null,
    "setting": null,
    "whyItsGreat": null,
    "note": "In a mostly uneventful outing, Turner helped preserve the US’s untarnished World Cup record against big brother England.",
    "embeddedVideoUrl": null,
    "youtubeId": null,
    "linkedVideos": [
      "https://www.youtube.com/watch?v=H99a2DYyRAo"
    ],
    "otherLinks": [],
    "playableMoment": null
  }
];

export function findRoom4Game(rank: number): Room4GameEntry | undefined {
  return ROOM4_GAMES.find((g) => g.rank === rank);
}

export const ROOM4_PLAYABLE_MOMENTS: readonly PlayableMomentMeta[] = [
  {
    id: "scurry-1999-shootout",
    rank: 1,
    shortTitle: "1999 · Scurry vs. China",
    title: "1999 Women's World Cup Final Shootout",
    keeper: "Briana Scurry",
    opponent: "China PR (Liu Ying)",
    dateDisplay: "July 10, 1999",
    dateIso: "1999-07-10",
    venue: "Rose Bowl, Pasadena",
    scoreline: "USA 0–0 China PR (5–4 pens)",
    targetSaves: 1,
    jerseyColor: "#1f2d3a",
    jerseyAccent: "#c8a356",
    opponentColor: "#b8292f",
    historicalOutcome:
      "Verified outcome: Briana Scurry dove to the keeper's left as Liu Ying drove the ball to the shooter's right (the same side of the goal), parrying China's third kick to set up Brandi Chastain's winner.",
    reconstructionNote:
      "Clutch Kick mode recreates Liu Ying's decisive attempt (shooter's right / keeper's left). Full 5-Round Shootout mode includes earlier kicks whose exact heights or sides are reconstructed for playability where historical reports omit them.",
    verifiedHighlights: [
      { minute: "Round 3 (China)", detail: "Liu Ying shoots to the shooter's right; Briana Scurry dives to the keeper's left and pushes it away." },
      { minute: "Round 5 (USA)", detail: "Brandi Chastain buries the fifth U.S. penalty to seal the 5–4 shootout victory." },
    ],
  },
  {
    id: "keller-1998-brazil",
    rank: 4,
    shortTitle: "1998 · Keller vs. Brazil",
    title: "1998 Gold Cup Semifinal vs. Brazil",
    keeper: "Kasey Keller",
    opponent: "Brazil",
    dateDisplay: "February 10, 1998",
    dateIso: "1998-02-10",
    venue: "Los Angeles Memorial Coliseum",
    scoreline: "USA 1–0 Brazil (Preki 65')",
    targetSaves: 10,
    jerseyColor: "#285943",
    jerseyAccent: "#d4b46a",
    opponentColor: "#d9b42b",
    historicalOutcome:
      "Verified outcome: Kasey Keller made 10 saves in a 1–0 upset — the United States' only win over Brazil — prompting Romário to shake his hand mid-match and call it the best goalkeeping performance he had ever seen.",
    reconstructionNote:
      "First-half chances honor documented LA Times / Sounders match reports (Edmundo 10', Romário 12'/24'/31'/late 1H header, plus Keller's deflected toe-drag save). Second-half shots are plainly reconstructed gameplay because match reports did not itemize the remaining saves shot-by-shot.",
    verifiedHighlights: [
      { minute: "10'", detail: "Edmundo — fierce strike; Keller dives to his left to smother." },
      { minute: "12'", detail: "Romário — close-range rebound; Keller throws himself to his right around the post." },
      { minute: "24'", detail: "Romário — Zinho feeds Romário; Keller clutches the near-post effort." },
      { minute: "31'", detail: "Romário — denied again from close range." },
      { minute: "Late 1H", detail: "Romário — point-blank header stopped, drawing an on-field handshake." },
    ],
  },
  {
    id: "howard-2014-belgium",
    rank: 7,
    shortTitle: "2014 · Howard vs. Belgium",
    title: "2014 World Cup Round of 16 vs. Belgium",
    keeper: "Tim Howard",
    opponent: "Belgium",
    dateDisplay: "July 1, 2014",
    dateIso: "2014-07-01",
    venue: "Arena Fonte Nova, Salvador",
    scoreline: "Belgium 2–1 USA (AET)",
    targetSaves: 15,
    jerseyColor: "#30485e",
    jerseyAccent: "#e0c26b",
    opponentColor: "#a62632",
    historicalOutcome:
      "Verified outcome: Tim Howard made 15 saves (per match facts; FIFA and the original post cited 16) in 120 minutes against Belgium's relentless attack, earning Man of the Match honors in defeat.",
    reconstructionNote:
      "Reconstructed 15-shot gameplay barrage featuring documented Belgian chances (Origi at 38 seconds, De Bruyne, Mirallas low sprawl, Hazard, and extra-time Lukaku). Because no complete shot-by-shot directional log exists in public match reports, individual shot placements are illustrative gameplay.",
    verifiedHighlights: [
      { minute: "1' (0:38)", detail: "Divock Origi — opening blast stuffed with Howard's leg." },
      { minute: "1H", detail: "Kevin De Bruyne — driven effort handled cleanly." },
      { minute: "2H", detail: "Kevin Mirallas — low sprawling fingertip save; Eden Hazard also denied." },
      { minute: "~75'", detail: "Sustained 10-minute Belgian flurry repelled." },
      { minute: "ET", detail: "Romelu Lukaku — two extra-time stops before Belgium finally broke through." },
    ],
  },
];

// =========================================================================
// Approved dark espresso screening-gallery reskin (Billy V, Dec 25 2026 concept board).
// Swatches from /workspace/gkhof-mockups/rooms-concepts/common.py Room 4:
//   Espresso #2C2623 · Antique brass #9A7B4A · Pitch-moss #3C5040 · Travertine #E0D5C1 · Slate #5E5A55
// Pure data so the Node audit verifies the exact shell, floor and inlay geometry.
// =========================================================================
export const ROOM4_PALETTE = {
  espressoWall: "#2c2623",
  espressoWallDeep: "#26201b",
  espressoCeiling: "#26211e",
  espressoConsole: "#2c2623",
  darkWalnutFrame: "#3a2c22",
  antiqueBrass: "#9a7b4a",
  pitchMoss: "#3c5040",
  slateTravertine: "#b8b0a1",
  creaseLine: "#e8ddc4",
  spotWarm: "#ffd9a0",
  spotHousing: "#0f0d0c",
} as const;

export interface Room4Rect { u0: number; u1: number; v0: number; v1: number }

/** Finished-face interior rectangle of Room 4. */
export const ROOM4_FINISHED_RECT: Room4Rect = {
  u0: ROOM4_BOUNDS.faces.westU,
  u1: ROOM4_BOUNDS.faces.eastU,
  v0: ROOM4_BOUNDS.faces.southV,
  v1: ROOM4_BOUNDS.faces.northV,
};

/** Espresso wall skins: proud of each finished face (behind the 20-22 mm baseboards and crown).
 *  Was 2 mm. At 2 mm the north and south skins met the east MLS & NASL skin at the back corners
 *  with almost no depth separation from the ivory lining and from each other, which drew dashed
 *  z-fighting seams down both back corners and diagonally across the side walls. 12 mm keeps the
 *  skins clearly in front of the lining and of each other at the corners, still behind the
 *  20 mm baseboards and the crown, and behind the front of every wall-mounted frame. */
export const ROOM4_SKIN_PROUD = 0.012;
export const ROOM4_WALL_SKINS: readonly { id: string; wall: "east" | "south" | "north" | "west-north" | "west-south"; rect: Room4Rect; y0: number; y1: number }[] = (() => {
  const F = ROOM4_BOUNDS.faces, P = ROOM4_SKIN_PROUD, B = ROOM4_BOUNDS;
  const y1 = B.ceilingY;
  return [
    { id: "r4-skin-east", wall: "east", rect: { u0: F.eastU - P, u1: F.eastU, v0: F.southV, v1: F.northV }, y0: 0, y1 },
    { id: "r4-skin-south", wall: "south", rect: { u0: F.westU, u1: F.eastU, v0: F.southV, v1: F.southV + P }, y0: 0, y1 },
    { id: "r4-skin-north", wall: "north", rect: { u0: F.westU, u1: F.eastU, v0: F.northV - P, v1: F.northV }, y0: 0, y1 },
    // West entry wall piers only; the doorway opening (v -39.94..-37.34) and its jamb reveals stay warm ivory.
    { id: "r4-skin-west-south", wall: "west-south", rect: { u0: F.westU, u1: F.westU + P, v0: F.southV, v1: B.doorVMin }, y0: 0, y1 },
    { id: "r4-skin-west-north", wall: "west-north", rect: { u0: F.westU, u1: F.westU + P, v0: B.doorVMax, v1: F.northV }, y0: 0, y1 },
  ];
})();

/** Espresso ceiling skin, 3 mm below the 4.64 m Archive ceiling, inset behind the crown bands. */
export const ROOM4_CEILING_SKIN = { rect: { u0: 43.872, u1: 58.498, v0: -43.738, v1: -33.542 } as Room4Rect, y: 4.637 };

/** Floor layers (Archive floor is y 0.001): slate-travertine border slab, moss crease inset, ivory crease lines. */
export const ROOM4_FLOOR = {
  border: { rect: { u0: 43.87, u1: 58.50, v0: -43.74, v1: -33.54 } as Room4Rect, y: 0.003 },
  mossInsetM: 0.7,
  moss: { rect: { u0: 44.57, u1: 57.80, v0: -43.04, v1: -34.24 } as Room4Rect, y: 0.005 },
  lineY: 0.007,
  lineW: 0.05,
  /** Goal line near the back (east) wall; boxes open toward the doorway (-u), centred on the doorway axis. */
  goalLineU: 57.65,
  axisV: -38.64,
  scale: 0.4,
} as const;

export interface Room4LineSeg { id: string; u0: number; v0: number; u1: number; v1: number }

/** Scaled pitch-crease line diagram (goal area, penalty area clipped to the moss inset, goal line, arc, spot). */
export function room4CreaseLines(): { segs: Room4LineSeg[]; arc: { u: number; v: number }[]; spot: { u: number; v: number } } {
  const F = ROOM4_FLOOR, k = F.scale, gl = F.goalLineU, vc = F.axisV, m = F.moss.rect;
  const gaW = 18.32 * k, gaD = 5.5 * k, paW = 40.32 * k, paD = 16.5 * k;
  const segs: Room4LineSeg[] = [];
  const clampV = (v: number) => Math.min(Math.max(v, m.v0), m.v1);
  // goal line across the moss inset
  segs.push({ id: "goal-line", u0: gl, v0: m.v0, u1: gl, v1: m.v1 });
  // goal area (6-yard box)
  segs.push({ id: "ga-front", u0: gl - gaD, v0: vc - gaW / 2, u1: gl - gaD, v1: vc + gaW / 2 });
  segs.push({ id: "ga-side-s", u0: gl - gaD, v0: vc - gaW / 2, u1: gl, v1: vc - gaW / 2 });
  segs.push({ id: "ga-side-n", u0: gl - gaD, v0: vc + gaW / 2, u1: gl, v1: vc + gaW / 2 });
  // penalty area (side lines clipped by the moss inset)
  const paFront = gl - paD;
  segs.push({ id: "pa-front", u0: paFront, v0: clampV(vc - paW / 2), u1: paFront, v1: clampV(vc + paW / 2) });
  if (vc - paW / 2 > m.v0) segs.push({ id: "pa-side-s", u0: paFront, v0: vc - paW / 2, u1: gl, v1: vc - paW / 2 });
  if (vc + paW / 2 < m.v1) segs.push({ id: "pa-side-n", u0: paFront, v0: vc + paW / 2, u1: gl, v1: vc + paW / 2 });
  const spotU = gl - 11.0 * k;
  const R = 9.15 * k;
  const arc: { u: number; v: number }[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = -0.93 + (1.86 * i) / 40;
    const u = spotU - R * Math.cos(t);
    const v = vc + R * Math.sin(t);
    if (u > m.u0 && v > m.v0 && v < m.v1) arc.push({ u, v });
  }
  return { segs, arc, spot: { u: spotU, v: vc } };
}

export interface Room4SpotLight { id: string; u: number; v: number; targetU: number; targetV: number; targetY: number; kind: "pin" | "wash" }

/** Ceiling pin-spots over each Top 10 frame and gentle washes over the ledger rail, console and entry piers. */
export const ROOM4_SPOTLIGHTS: readonly Room4SpotLight[] = [
  ...ROOM4_TOP10_PLAQUES.map((p) => ({
    id: "r4-pin-" + p.rank,
    u: p.centerU + p.nu * 1.25,
    v: p.centerV + p.nv * 1.25,
    targetU: p.centerU + p.nu * p.depthM,
    targetV: p.centerV + p.nv * p.depthM,
    targetY: p.centerY,
    kind: "pin" as const,
  })),
  ...ROOM4_LEDGER_PANELS.map((p, i) => ({
    id: "r4-wash-ledger-" + (i + 1),
    u: p.centerU,
    v: p.centerV + p.nv * 1.35,
    targetU: p.centerU,
    targetV: p.centerV + p.nv * p.depthM,
    targetY: p.centerY,
    kind: "wash" as const,
  })),
  { id: "r4-wash-console", u: ROOM4_PODIUM.u - 0.2, v: ROOM4_PODIUM.v, targetU: ROOM4_PODIUM.u, targetV: ROOM4_PODIUM.v, targetY: 1.1, kind: "wash" },
];
