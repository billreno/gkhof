import type { ArchiveMonolithQuote, ArchiveMonolithSpec } from "./americanArchiveData";

/** One unified museum chapter for each double-wide Main Archive monolith.
 *  All highlights are drawn from the verified copy of the original monoliths. */
export interface ArchiveChapterItem {
  big: string;
  text: string;
  /** Optional bar length, 0–1. */
  bar?: number;
}

export interface ArchiveChapter {
  title: string;
  subtitle: string;
  layout: "photos" | "rail" | "lead" | "bottom" | "closing";
  items?: ArchiveChapterItem[];
  /** Dark walnut highlight panel instead of a pale sandstone one. */
  dark?: boolean;
  /** A quotation shown within the narrative, directly after the given paragraph. */
  narrativeQuote?: { afterParagraph: number; quote: ArchiveMonolithQuote };
  /** Share of the content width given to the narrative in rail layouts. */
  split?: number;
}

export const ARCHIVE_CHAPTERS: Readonly<Record<string, ArchiveChapter>> = {
  "mono-00": {
    title: "Fit for Any Field",
    subtitle: "How other sports helped make the goal an American strength",
    layout: "photos",
  },
  "mono-02": {
    title: "A Rising Tide Lifts All Boats",
    subtitle: "How players, coaches and clubs from abroad helped build the American game",
    layout: "rail",
    split: 0.61,
    narrativeQuote: {
      afterParagraph: 1,
      quote: {
        text: "It brought the very best out of [our American players] because they knew they absolutely had to make the most of the limited chances they had.",
        cite: "Justin Bryant",
      },
    },
    items: [
      { big: "1924 & 1930", text: "Jimmy Douglas kept clean sheets at the Olympics and the World Cup" },
      { big: "1950", text: "Frank Borghi held England scoreless" },
    ],
  },
  "mono-04": {
    title: "From Around the World to the U.S. Goal",
    subtitle: "American goalkeepers with roots across the globe",
    layout: "bottom",
    items: [
      { big: "Scotland", text: "Findlay Kerr, Millport" },
      { big: "Sweden", text: "Julius Hjulian, Eskilstuna" },
      { big: "Fiume", text: "Gino Gardassanich" },
      { big: "Hungary", text: "Victor Gerley, Budapest" },
      { big: "Shanghai", text: "Mike Ivanow" },
      { big: "Mexico", text: "William Yarbrough, Aguascalientes" },
    ],
  },
  "mono-06": {
    title: "For Love of the Game",
    subtitle: "Goalkeepers who kept playing when there was no professional league",
    layout: "lead",
    split: 0.62,
    items: [
      { big: "1977", text: "Marianne Rogers kept goal for Texas Sting, with no blueprint for the position" },
    ],
  },
  "mono-08": {
    title: "Rising to a World Standard",
    subtitle: "The NASL, Title IX, and the first United States women's national team",
    layout: "rail",
    split: 0.62,
    dark: true,
    items: [
      { big: "1968", text: "The NASL begins" },
      { big: "1972", text: "Title IX opens school doors for girls and women" },
      { big: "1985", text: "First USWNT match, with Kim Wyant and Ruth Harker" },
      { big: "1991", text: "Mary Harvey in goal for the World Cup champions" },
    ],
  },
  "mono-10": {
    title: "Early Keepers Who Earned Praise",
    subtitle: "Early Olympic and World Cup goalkeepers, 1924–1934",
    layout: "bottom",
  },
  "mono-16": {
    title: "Respect That Outlasted the Score",
    subtitle: "The World Cup and the Olympics, 1950–1956",
    layout: "rail",
    split: 0.55,
    dark: true,
  },
  "mono-18": {
    title: "On the World's Stage",
    subtitle: "World Cup and Olympic moments for American goalkeepers, 1990–2024",
    layout: "bottom",
    dark: true,
    items: [
      { big: "1991", text: "Mary Harvey, Women's World Cup final" },
      { big: "1999", text: "Briana Scurry saves Liu Ying's penalty" },
      { big: "2002", text: "Brad Friedel saves a penalty against South Korea" },
      { big: "2012", text: "Hope Solo, Olympic final" },
      { big: "2014", text: "Tim Howard, 15 saves against Belgium" },
      { big: "2024", text: "Alyssa Naeher, Olympic final" },
    ],
  },
  "mono-20": {
    title: "Building a Place for Goalkeepers",
    subtitle: "Dedicated camps and the federation's investment in the position",
    layout: "lead",
    split: 0.60,
    items: [
      { big: "1977", text: "Joe Machnik starts the No. 1 Goalkeeper's Camp" },
      { big: "1982", text: "Tony DiCicco founds SoccerPlus Goalkeeper School" },
      { big: "1997", text: "Peter Mellor becomes U.S. Soccer's full-time goalkeeping director" },
    ],
  },
  "mono-22": {
    title: "Great Without a Cap",
    subtitle: "Uncapped standouts across the Top 100",
    layout: "rail",
    split: 0.61,
    items: [
      { big: "28", text: "of the Top 100 have zero senior national-team caps" },
    ],
  },
  "mono-26": {
    title: "Playing Where They Grew Up",
    subtitle: "Club and college ties between goalkeepers and their hometowns",
    layout: "bottom",
    items: [
      { big: "Harmarville", text: "Don Malinowski" },
      { big: "Fall River", text: "Walter Romanowicz" },
      { big: "Orlando", text: "Winston DuBose" },
      { big: "Seattle", text: "Marcus Hahnemann" },
      { big: "New Jersey", text: "Casey Murphy" },
      { big: "Philadelphia", text: "Bob Rigby and Matt Freese" },
    ],
  },
  "mono-28": {
    title: "Where American Goalkeepers Grew",
    subtitle: "The cities and states that kept producing keepers",
    layout: "rail",
    split: 0.61,
    dark: true,
    items: [
      { big: "12", text: "New York", bar: 1 },
      { big: "11", text: "New Jersey", bar: 11 / 12 },
      { big: "11", text: "Pennsylvania", bar: 11 / 12 },
      { big: "11", text: "California", bar: 11 / 12 },
    ],
  },
  "mono-30": {
    title: "The Next Pair of Gloves",
    subtitle: "Thank you for walking the Archive",
    layout: "closing",
  },
};

/** Remove only the old references to a split pair or theme, so each chapter reads as one story. */
const TRANSITIONS: readonly [string, string][] = [
  ["This opening pair asks why", "This chapter asks why"],
  ["The theme also includes Americans born here", "Others were Americans born here"],
];

export function archiveChapterContent(primary: ArchiveMonolithSpec, partner: ArchiveMonolithSpec | null): {
  chapter: ArchiveChapter;
  paragraphs: string[];
  quotes: ArchiveMonolithQuote[];
  footnotes: string[];
} {
  const specs = partner ? [primary, partner] : [primary];
  const chapter = ARCHIVE_CHAPTERS[primary.id] ?? {
    title: primary.title,
    subtitle: "",
    layout: "closing" as const,
  };
  const paragraphs = specs.flatMap((s) => s.paragraphs).map((p) => {
    let out = p;
    for (const [a, b] of TRANSITIONS) out = out.replace(a, b);
    return out;
  });
  return {
    chapter,
    paragraphs,
    quotes: specs.flatMap((s) => s.quotes ?? []),
    footnotes: specs.flatMap((s) => (s.wallFootnote ? [s.wallFootnote] : [])),
  };
}
