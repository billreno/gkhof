// Research Library right wall: "Pathway to the 1991 World Cup"
// Framed archival scrapbook poster with a winding dotted path marking 23 verified pre-1991
// women's international tournaments (1957–1991) plus the Nov 1991 destination (24 unique
// archival pieces in a 4x6 serpentine layout, zero repeats). Both the 3D Research Library
// wall CanvasTexture and the interactive modal render the exact same high-resolution SVG.
import * as THREE from "three";
import { makeModal, type Modal } from "./modal";
import { PATHWAY_ENRICHMENT } from "./pre1991Enrichment";

type Pt = { x: number; z: number };

export interface Pre1991Stop {
  id: string;
  num: number;
  year: string;
  shortLabel: string;
  subLabel: string;
  officialName: string;
  host: string;
  dates: string;
  teams: string;
  champion: string;
  runnerUp?: string;
  significance: string;
  goalkeeperNote?: string;
  /** Normalized poster coordinates (0..1, origin top-left) shared by 3D UV hit-test & SVG. */
  x: number;
  y: number;
}

const VB_W = 1600;
const VB_H = 1180;

// 5 serpentine rows: rows 1–4 hold 5 pieces each, row 5 holds 4 (stops 21–23 + ★ Nov 1991 at bottom-right)
const COLS = [190, 495, 800, 1105, 1410] as const;
const ROWS = [252, 430, 608, 786, 964] as const;
const ROW5_COLS = [200, 600, 1000, 1400] as const;

function gridCenter(index0: number): [number, number] {
  if (index0 >= 20) return [ROW5_COLS[index0 - 20], ROWS[4]];
  const row = Math.floor(index0 / 5);
  const colInRow = index0 % 5;
  const col = row % 2 === 0 ? colInRow : 4 - colInRow;
  return [COLS[col], ROWS[row]];
}

const STOP_DATA: Omit<Pre1991Stop, "num" | "x" | "y">[] = [
  {
    id: "1957-ilfa",
    year: "1957",
    shortLabel: "ILFA European Cup",
    subLabel: "West Berlin · 4 teams",
    officialName: "1957 ILFA European Cup (Damen-Fußball-Europameisterschaft)",
    host: "West Berlin (Post-Stadion)",
    dates: "2–3 November 1957",
    teams: "4 teams (England [Manchester Corinthian LFC], West Germany, Netherlands, Austria)",
    champion: "England (Manchester Corinthian LFC)",
    runnerUp: "West Germany",
    significance:
      "Organized by the short-lived International Ladies Football Association at Berlin's 1936 Olympic Post-Stadion, this four-nation prelude predated the 1969 Coppa Europa by twelve years. Manchester Corinthian LFC, representing England, beat the Netherlands 2–1 and routed West Germany 4–0 in the final.",
  },
  {
    id: "1969-coppa-europa",
    year: "1969",
    shortLabel: "Coppa Europa",
    subLabel: "Italy · 4 teams",
    officialName: "1969 European Competition for Women's Football (Coppa Europa per Nazioni)",
    host: "Italy (Novara, Aosta & Turin)",
    dates: "1–2 November 1969",
    teams: "4 nations (Italy, Denmark, England, France)",
    champion: "Italy",
    runnerUp: "Denmark",
    significance:
      "Organized by the Federazione Italiana Calcio Femminile (FICF), this four-nation invitational was Europe's first cross-border women's international tournament and laid the groundwork for the FIEFF World Cups that followed the next summer.",
  },
  {
    id: "1970-wwc",
    year: "1970",
    shortLabel: "Coppa del Mondo",
    subLabel: "Italy · FIEFF",
    officialName: "1970 Women's World Cup (Coppa del Mondo / Martini & Rossi Cup)",
    host: "Italy (7 cities; final in Turin)",
    dates: "6–15 July 1970",
    teams: "7 nations across Europe & the Americas",
    champion: "Denmark",
    runnerUp: "Italy",
    significance:
      "Organized by the Federation of Independent European Female Football (FIEFF), this was the first tournament staged under the name 'Women's World Cup,' bringing seven national sides together across Italy.",
    goalkeeperNote: "Jytta Termansen kept a clean sheet in goal for Denmark in the 2–0 final win over hosts Italy in Turin.",
  },
  {
    id: "1971-wwc",
    year: "1971",
    shortLabel: "Mundial 1971",
    subLabel: "Mexico · Azteca",
    officialName: "1971 Women's World Cup (Campeonato de Fútbol Femenil)",
    host: "Mexico (Mexico City & Guadalajara)",
    dates: "15 August – 5 September 1971",
    teams: "6 finalists (Denmark, Mexico, Italy, Argentina, England, France)",
    champion: "Denmark",
    runnerUp: "Mexico",
    significance:
      "The first major women's international tournament hosted in Latin America. Denmark defended its title before 110,000 spectators at Estadio Azteca, while European qualifying produced the April 1971 France–Netherlands match—the first FIFA-recognized women's international.",
    goalkeeperNote: "Birte Kjems stood in net for Denmark, shutting out hosts Mexico 3–0 in front of 110,000 at Estadio Azteca.",
  },
  {
    id: "1974-nordic",
    year: "1974–82",
    shortLabel: "Nordic Championship",
    subLabel: "9 annual editions",
    officialName: "Women's Nordic Football Championship",
    host: "Rotated annually across Finland, Denmark, Sweden & Norway",
    dates: "Annual, 1974–1982 (9 editions)",
    teams: "3–4 nations (Denmark, Sweden, Finland; Norway joined in 1978)",
    champion: "Sweden (5 titles) · Denmark (4 titles)",
    significance:
      "Held every summer for nine straight years before UEFA launched its own competition, the Nordic Championship gave Scandinavian nations regular, high-level international competition and built the competitive foundation for early European and world play.",
  },
  {
    id: "1975-afc",
    year: "1975",
    shortLabel: "AFC Asian Cup",
    subLabel: "Hong Kong · 1st confed.",
    officialName: "1975 AFC Women's Championship (Asian Cup Ladies Football Tournament)",
    host: "Hong Kong (followed by 7 more pre-1991 editions)",
    dates: "25 August – 3 September 1975",
    teams: "6 teams (New Zealand, Thailand, Australia, Malaysia, Hong Kong, Singapore)",
    champion: "New Zealand",
    runnerUp: "Thailand",
    significance:
      "The world's first confederation-level women's championship—predating UEFA's official tournament by nearly a decade. Subsequent pre-1991 editions were won by Taiwan (1977, 1980, 1981), Thailand (1983), and China PR (1986, 1989, 1991).",
  },
  {
    id: "1978-abruzzo",
    year: "1978",
    shortLabel: "Abruzzo Cup",
    subLabel: "Italy · 6 nations",
    officialName: "1978 Abruzzo Cup (Women's Tournament)",
    host: "Italy (Pescara, Atri, Francavilla & L'Aquila)",
    dates: "28 July – 5 August 1978",
    teams: "6 nations (Italy, Scotland, Belgium, Yugoslavia, Switzerland, Wales)",
    champion: "Italy",
    runnerUp: "Scotland",
    significance:
      "Played across Italy's Abruzzo region between the 1971 FIEFF Mundial and the 1979 Unofficial Euro, this six-nation tournament bridged a quiet stretch in European women's international play, with Italy defeating Scotland 4–1 in the Pescara final and Belgium edging Yugoslavia 1–0 for third.",
  },
  {
    id: "1978-taiwan",
    year: "1978–87",
    shortLabel: "Chunghua Cup",
    subLabel: "Taipei · 4 editions",
    officialName: "Women's World Invitational Tournament (Chunghua Cup)",
    host: "Taipei, Taiwan (1978, 1981, 1984 & 1987)",
    dates: "Triennial, 1978–1987",
    teams: "10–14 invited national & elite club sides per edition",
    champion: "Reims FF & HJK Helsinki (1978) · SSG Bergisch Gladbach (1981, 1984) · Taiwan WNFT (1987)",
    significance:
      "Organized by the Chinese Taipei Football Association, this prestigious global invitational brought together national teams and powerhouse clubs across continents—helping build sustained pressure on FIFA to create an official women's World Cup.",
  },
  {
    id: "1979-euro",
    year: "1979",
    shortLabel: "Unofficial Euro",
    subLabel: "Italy · 12 teams",
    officialName: "1979 Unofficial European Competition for Women's Football",
    host: "Italy (Naples & Rimini)",
    dates: "19–27 July 1979",
    teams: "12 European nations",
    champion: "Denmark",
    runnerUp: "Italy",
    significance:
      "Tripling the field of 1969's Coppa Europa to twelve European nations, the 1979 tournament proved women's international football had taken root across Europe and directly spurred UEFA to launch its own European competition.",
  },
  {
    id: "1981-mundialito",
    year: "1981–88",
    shortLabel: "Mundialito",
    subLabel: "Japan & Italy · 5 eds.",
    officialName: "Mundialito (International Ladies Football Festival)",
    host: "Japan (1981) & Northern Italy (1984, 1985, 1986, 1988)",
    dates: "5 editions, 1981–1988",
    teams: "4–6 invited national teams per edition",
    champion: "Italy (1981, 1984, 1986) · England (1985, 1988)",
    significance:
      "Nicknamed the 'Little World Cup,' Mundialito was the premier global national-team showcase of the 1980s. Its 1985 edition in Italy also hosted the first-ever international matches of the United States women's national team.",
    goalkeeperNote:
      "Verified winning goalkeepers include Daniela Sogliani (Italy, 1981), Eva Russo (Italy, 1984 & 1986), and Theresa Wiseman (England, 1988, 2–1 a.e.t. vs Italy). Russo started all four of Italy's 1986 matches, including the 1–0 final vs the USA, while USA's Janine Szpara and Japan's Masae Suzuki also started every match. Theresa \"Terry\" Wiseman kept goal for England in 1985; Italy's Eva Russo appeared in all four line-ups, the USA started Kim Wyant, and Denmark used Gitte Hansen and Marianne Riis.",
  },
  {
    id: "1982-asean",
    year: "1982 & 1985",
    shortLabel: "ASEAN Championship",
    subLabel: "Bangkok & Kuala Lumpur",
    officialName: "ASEAN Women's Championship (1982 & 1985)",
    host: "Thailand (Bangkok & Chaiyaphum, 1982) · Malaysia (Kuala Lumpur, 1985)",
    dates: "23–28 March 1982 & 9–16 February 1985",
    teams: "4 nations in 1982 · 5 nations in 1985 (Thailand, Indonesia, Singapore, Malaysia; Philippines added in 1985)",
    champion: "Thailand (1982 & 1985)",
    runnerUp: "Indonesia",
    significance:
      "Southeast Asia's regional women's championship gave ASEAN nations regular tournament play alongside the AFC Asian Cup. Thailand went unbeaten across both editions, beating Indonesia 4–1 in Bangkok and 1–0 at Kuala Lumpur's Mindef Stadium.",
  },
  {
    id: "1983-ofc",
    year: "1983–89",
    shortLabel: "OFC Championship",
    subLabel: "Nouméa · Christchurch · Brisbane",
    officialName: "OFC Women's Championship (1983–1989)",
    host: "Nouméa, New Caledonia (1983) · Christchurch, New Zealand (1986) · Brisbane, Australia (1989)",
    dates: "1983, 1986 & 1989 (3 pre-1991 editions; 1991 doubled as WWC qualifying)",
    teams: "4–5 sides per edition (New Zealand, Australia, Chinese Taipei, New Caledonia, Fiji, Papua New Guinea)",
    champion: "New Zealand (1983) · Chinese Taipei (1986, 1989)",
    runnerUp: "Australia (1983, 1986) · New Zealand (1989)",
    significance:
      "Oceania's confederation championship established regular South Pacific competition. New Zealand won the 1983 inaugural final 3–2 a.e.t. over Australia, before invited powerhouse Chinese Taipei captured back-to-back titles in Christchurch (4–1 vs Australia) and Brisbane (1–0 vs New Zealand).",
    goalkeeperNote: "Angela Hall guarded the net for New Zealand in the 1983 inaugural 3–2 extra-time final win over Australia.",
  },
  {
    id: "1984-uefa",
    year: "1984",
    shortLabel: "UEFA Euro 1984",
    subLabel: "1st UEFA comp.",
    officialName: "1984 UEFA European Competition for Women's Football",
    host: "Home-and-away knockout (final legs in Gothenburg & Luton)",
    dates: "8 April – 27 May 1984 (16 nations in qualifying)",
    teams: "4 semi-finalists (Sweden, England, Italy, Denmark)",
    champion: "Sweden",
    runnerUp: "England",
    significance:
      "UEFA's first women's European competition brought the continent's national teams under official confederation governance, played with 35-minute halves and culminating in a dramatic two-legged final.",
    goalkeeperNote:
      "Elisabeth Leidinge anchored Sweden through both final legs and the decisive 4–3 penalty shootout at Kenilworth Road in Luton.",
  },
  {
    id: "1984-xian",
    year: "1984",
    shortLabel: "Xi'an Tournament",
    subLabel: "China · Sting SC U-19",
    officialName: "1984 Xi'an Women's Tournament",
    host: "Xi'an, Shaanxi Province, China (with one opening match in Beijing)",
    dates: "14–24 October 1984",
    teams: "8 teams (Italy, Australia, Japan, Dallas Sting SC U-19 [USA], plus 4 Chinese provincial sides)",
    champion: "Sting SC U-19 (USA)",
    runnerUp: "Australia",
    significance:
      "Ten months before the official USWNT debuted, Dallas-area club Sting SC U-19 represented the United States in China—stunning powerhouse Italy 3–2 in the semifinals and edging Australia 1–0 on Toni Catchings' 65th-minute goal to win an international tournament abroad.",
  },
  {
    id: "1985-cabo-frio",
    year: "1985",
    shortLabel: "Mundialito Cabo Frio",
    subLabel: "Brazil · clubs & nations",
    officialName: "1985 Torneio Internacional de Futebol Feminino (Mundialito de Cabo Frio)",
    host: "Cabo Frio, Rio de Janeiro, Brazil (Estádio do Correião, opened by the tournament)",
    dates: "Late January – early February 1985",
    teams: "6 teams in a round-robin: FSV Frankfurt (West Germany), Ajax Soccer Club (USA), EC Radar (Brazil), Argentina, Chile & Suriname",
    champion: "FSV Frankfurt (West Germany)",
    runnerUp: "Ajax Soccer Club of Manhattan Beach, California (USA) — second, one point back · EC Radar (Brazil) third",
    significance:
      "Staged to open a new stadium in Cabo Frio and promoted by the Rio de Janeiro football federation (FERJ) with CBF and FIFA authorization, this pioneering invitational mixed foreign clubs with national teams. Ajax, representing the United States, went 4–1 and finished second by one point; its only defeat was 2–1 to West Germany, while Radar drew Frankfurt 1–1 and beat Argentina 9–0.",
    goalkeeperNote:
      "Lori Farber kept goal for Ajax. On 8 February 1985 Ajax beat EC Radar 1–0 (Robin Queen scoring from a Heidi Redner assist), ending Radar's 80-match unbeaten run—one of only two international defeats Radar suffered.",
  },
  {
    id: "1987-uefa",
    year: "1987",
    shortLabel: "UEFA Euro 1987",
    subLabel: "Norway · 1st finals host",
    officialName: "1987 UEFA European Competition for Women's Football",
    host: "Norway (Oslo, Moss & Drammen)",
    dates: "11–14 June 1987",
    teams: "4 finalists (Norway, Sweden, Italy, England)",
    champion: "Norway",
    runnerUp: "Sweden",
    significance:
      "The first UEFA women's finals staged in a single host nation rather than home-and-away legs. Hosts Norway defeated defending champions Sweden in Oslo, marking Norway's arrival among the world's elite.",
    goalkeeperNote: "Janne Andreassen kept goal for Norway in the 2–1 final victory over Sweden.",
  },
  {
    id: "1987-north-america",
    year: "1987 & 1990",
    shortLabel: "North America Cup",
    subLabel: "Blaine, Minnesota",
    officialName: "North America Cup (1987 & 1990)",
    host: "Blaine, Minnesota, USA",
    dates: "5–11 July 1987 & 5–11 August 1990",
    teams: "6 teams in 1987 (Sweden, USA, USA U-19, Norway, Canada, Changchun) · 5 teams in 1990 (USA, West Germany, England, USSR, USA B)",
    champion: "Sweden (1987) · USA (1990)",
    runnerUp: "USA U-19 (1987) · West Germany (1990)",
    significance:
      "Among the earliest U.S.-hosted international women's tournaments, Blaine's North America Cup brought top European and Asian sides to Minnesota. Sweden claimed the 1987 final 5–1, while the USWNT swept the 1990 edition 14–0 on aggregate ahead of West Germany, England, and the Soviet Union.",
  },
  {
    id: "1988-fifa-pilot",
    year: "1988",
    shortLabel: "FIFA Pilot Cup",
    subLabel: "China · 12 nations",
    officialName: "1988 FIFA Women's Invitation Tournament",
    host: "China (Guangdong Province — Guangzhou, Foshan, Jiangmen & Panyu)",
    dates: "1–12 June 1988",
    teams: "12 nations representing all 6 FIFA confederations",
    champion: "Norway",
    runnerUp: "Sweden",
    significance:
      "FIFA's official test event to determine whether a global Women's World Cup was viable. Its six-confederation field and strong crowds in Guangdong convinced FIFA to greenlight the first Women's World Cup in China three years later.",
    goalkeeperNote: "Hege Ludvigsen kept a clean sheet for Norway in the 1–0 final win over Sweden in Guangzhou.",
  },
  {
    id: "1988-varna",
    year: "1988–91",
    shortLabel: "Grand Hotel Varna Cup",
    subLabel: "Varna, Bulgaria · Albena",
    officialName: "Grand Hotel Varna Tournament (Albena Cup, 1988–1991)",
    host: "Varna & Albena region, Bulgaria",
    dates: "Annual spring tournament (1988–89 indoor; 1990–91 outdoor)",
    teams: "8–13 national teams and invited clubs from Europe, Asia & North America",
    champion: "Norway (1988, 1989) · China PR (1990) · USA (1991)",
    runnerUp: "Renova Budapest (1988, 1989) · France (1990) · Soviet Union (1991)",
    significance:
      "Launched as an indoor event in Varna before moving outdoors across northeastern Bulgaria, the tournament became a key spring testing ground for World Cup contenders—culminating in April 1991 when the USWNT beat the Soviet Union 5–0 in the final.",
  },
  {
    id: "1989-uefa",
    year: "1989",
    shortLabel: "UEFA Euro 1989",
    subLabel: "West Germany",
    officialName: "1989 UEFA European Competition for Women's Football",
    host: "West Germany (Osnabrück, Siegen & Lüdenscheid)",
    dates: "28 June – 2 July 1989",
    teams: "4 finalists (West Germany, Norway, Sweden, Italy)",
    champion: "West Germany",
    runnerUp: "Norway",
    significance:
      "Drawing 35,500 spectators across four matches, West Germany's breakthrough European title raised the tournament's media profile across Europe and launched Germany's long-standing international dynasty.",
    goalkeeperNote: "Marion Isbert (née Feiden) was in goal for West Germany in the 4–1 final victory over defending champions Norway.",
  },
  {
    id: "1990-asian-games",
    year: "1990",
    shortLabel: "Asian Games",
    subLabel: "Beijing · 1st edition",
    officialName: "1990 Asian Games Women's Football Tournament",
    host: "Beijing, China",
    dates: "27 September – 6 October 1990",
    teams: "6 nations (China PR, Japan, North Korea, Chinese Taipei, South Korea, Hong Kong)",
    champion: "China PR (Gold)",
    runnerUp: "Japan (Silver) · North Korea (Bronze)",
    significance:
      "The first women's football tournament ever staged at the Asian Games. Hosts China PR swept all five round-robin matches without conceding a goal (26–0), beating Japan 5–0 and North Korea 2–0 to showcase Asian football's readiness one year before the 1991 World Cup.",
  },
  {
    id: "1991-uefa",
    year: "1991",
    shortLabel: "UEFA Euro 1991",
    subLabel: "Denmark · 1st official",
    officialName: "1991 UEFA Women's Championship",
    host: "Denmark (Aalborg, Hjørring & Frederikshavn)",
    dates: "10–14 July 1991",
    teams: "4 finalists (Germany, Norway, Denmark, Italy)",
    champion: "Germany",
    runnerUp: "Norway",
    significance:
      "The first edition played under the official UEFA Women's Championship banner, also serving as Europe's qualifying showcase for China 1991. Reunified Germany retained its title by defeating Norway 3–1 after extra time in Aalborg.",
    goalkeeperNote: "Marion Isbert (née Feiden) guarded the net for Germany in their 1991 UEFA Women's Championship title run.",
  },
  {
    id: "1991-qualifiers",
    year: "1991",
    shortLabel: "Continental Qualifiers",
    subLabel: "CONCACAF · CONMEBOL · CAF · AFC · OFC",
    officialName: "1991 Continental World Cup Qualifiers",
    host: "Haiti (CONCACAF) · Maringá, Brazil (CONMEBOL) · Home/Away (CAF) · Fukuoka, Japan (AFC) · Sydney (OFC)",
    dates: "February – June 1991",
    teams: "5 confederations joining UEFA's 5 finalists to complete the 12-team World Cup field",
    champion: "USA (CONCACAF) · Brazil (CONMEBOL) · Nigeria (CAF) · China PR (AFC) · New Zealand (OFC)",
    significance:
      "In the spring of 1991, South America, CONCACAF, and Africa staged their inaugural women's championships alongside AFC and OFC—completing the global qualifying road to the inaugural November 1991 FIFA Women's World Cup in China.",
    goalkeeperNote:
      "Title-winning keepers included Kimberlee Maslin-Kammerdeiner (USA, CONCACAF) and Margarete Pioresan (Brazil, CONMEBOL).",
  },
];

export const PRE1991_STOPS: Pre1991Stop[] = STOP_DATA.map((item, idx) => {
  const [cx, cy] = gridCenter(idx);
  return {
    ...item,
    num: idx + 1,
    x: cx / VB_W,
    y: cy / VB_H,
  };
});

/** Map a 3D PlaneGeometry UV (u: 0..1 left-to-right, v: 0..1 bottom-to-top) to the closest tournament stop. */
export function nearestStopFromUV(u: number, v: number): number {
  const px = u;
  const py = 1 - v;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < PRE1991_STOPS.length; i++) {
    const s = PRE1991_STOPS[i];
    const d = Math.hypot(s.x - px, s.y - py);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

// =============================================================================
// Shared Archival Scrapbook SVG Generator (24 distinct pieces, zero repeats)
// =============================================================================
const INK = "#3b2a1e";
const SEP = "#6b4a2e";
const VERM = "#a63d2a";
const NAVY = "#24364f";
const GREEN = "#2a4f3a";
const BRASS = "#b8924c";

// System font stacks render identically in SVG-as-Image (3D CanvasTexture) and inline DOM SVG
const SER = "Georgia, 'Times New Roman', serif";
const LB = "Georgia, 'Palatino Linotype', serif";
const BC = "'Arial Narrow', 'Liberation Sans Narrow', 'Helvetica Neue', Arial, sans-serif";
const OSW = "'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";
const TW = "'Courier New', 'Liberation Mono', Courier, monospace";

interface TextOpts {
  a?: "start" | "middle" | "end";
  f?: string;
  s?: number;
  w?: number | string;
  i?: boolean;
  ls?: number;
  c?: string;
  op?: number;
}

function T(x: number, y: number, txt: string, o: TextOpts = {}): string {
  return (
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"` +
    (o.a ? ` text-anchor="${o.a}"` : "") +
    ` font-family="${o.f || LB}" font-size="${o.s || 12}"` +
    (o.w ? ` font-weight="${o.w}"` : "") +
    (o.i ? ` font-style="italic"` : "") +
    (o.ls ? ` letter-spacing="${o.ls}"` : "") +
    ` fill="${o.c || INK}"` +
    (o.op !== undefined ? ` opacity="${o.op}"` : "") +
    `>${txt}</text>`
  );
}

function numTag(cx: number, cy: number, n: number | string, color: string): string {
  return (
    `<g pointer-events="none">` +
    `<circle cx="${(cx + 1.2).toFixed(1)}" cy="${(cy + 2).toFixed(1)}" r="13.5" fill="#000" opacity=".26"/>` +
    `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="13.5" fill="${color}" stroke="#f3e8d2" stroke-width="2.4"/>` +
    T(cx, cy + 4.5, String(n), { a: "middle", f: BC, w: 700, s: 13, c: "#f8efdc" }) +
    `</g>`
  );
}

function tack(x: number, y: number): string {
  return (
    `<g>` +
    `<circle cx="${x + 1.5}" cy="${y + 2.5}" r="8" fill="#000" opacity=".35"/>` +
    `<circle cx="${x}" cy="${y}" r="8" fill="url(#p91-brass)" stroke="#5c421e" stroke-width="1"/>` +
    `<circle cx="${x - 2}" cy="${y - 2}" r="2.5" fill="#fff6d4" opacity=".6"/>` +
    `</g>`
  );
}

function buildSerpentinePath(): string {
  const segs: string[] = [];
  const [x0, y0] = gridCenter(0);
  segs.push(`M ${x0} ${y0}`);
  for (let i = 0; i < 23; i++) {
    const [ax, ay] = gridCenter(i);
    const [bx, by] = gridCenter(i + 1);
    if (ay === by) {
      segs.push(`L ${bx} ${by}`);
    } else {
      // Smooth U-turn at row ends (right edge for rows 0->1 and 2->3, left edge for row 1->2)
      const isRight = ax > VB_W / 2;
      const bulge = isRight ? 1516 : 84;
      segs.push(`C ${bulge} ${ay}, ${bulge} ${by}, ${bx} ${by}`);
    }
  }
  return segs.join(" ");
}

function wrapStop(
  idx: number,
  rot: number,
  inner: string,
  tagPos: [number, number],
  tagColor: string,
  interactive: boolean,
  activeIdx: number,
): string {
  const [cx, cy] = gridCenter(idx);
  const stop = PRE1991_STOPS[idx];
  const isActive = interactive && idx === activeIdx;
  const hitW = 216;
  const hitH = 166;
  const ring = interactive
    ? `<rect class="pre1991-stop-ring" x="${cx - hitW / 2}" y="${cy - hitH / 2}" width="${hitW}" height="${hitH}" rx="12" fill="#d97724" fill-opacity="0.10" stroke="#c85a1e" stroke-width="3.2" stroke-dasharray="8 4"/>`
    : "";
  const openTag = interactive
    ? `<g class="pre1991-stop${isActive ? " is-active" : ""}" data-idx="${idx}" tabindex="0" role="button" aria-label="Stop ${stop.num}: ${stop.year} ${stop.shortLabel}" aria-pressed="${isActive ? "true" : "false"}">`
    : `<g>`;
  return (
    openTag +
    ring +
    `<g transform="rotate(${rot} ${cx} ${cy})" filter="url(#p91-ds)">${inner}</g>` +
    numTag(tagPos[0], tagPos[1], stop.num, tagColor) +
    `</g>`
  );
}

// ---------- 1. 1957 ILFA European Cup — Vintage Edmondson railway/ferry ticket ----------
function piece0(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(0);
  const W = 198, H = 114, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="3" fill="#e5c896" stroke="#7d5d33" stroke-width="1.3"/>` +
    `<rect x="${x + 6}" y="${y + 6}" width="${W - 12}" height="${H - 12}" fill="none" stroke="#7d5d33" stroke-width="0.9"/>` +
    // Edmondson side notches
    `<circle cx="${x}" cy="${cy}" r="7" fill="#e9dcc0" stroke="#7d5d33" stroke-width="1"/>` +
    `<circle cx="${x + W}" cy="${cy}" r="7" fill="#e9dcc0" stroke="#7d5d33" stroke-width="1"/>` +
    // Top burgundy header strip
    `<rect x="${x + 9}" y="${y + 9}" width="${W - 18}" height="20" fill="#5c2824"/>` +
    T(cx, y + 22.5, "BERLIN · POST-STADION", { a: "middle", f: BC, w: 700, s: 9.8, ls: 1.1, c: "#f4e6cc" }) +
    T(x + 16, y + 43, "№ 0057", { f: TW, w: 700, s: 10.5, c: "#8f2c22" }) +
    T(x + W - 16, y + 43, "KLASSE I", { a: "end", f: BC, w: 700, s: 10, ls: 1.2, c: "#5c4328" }) +
    T(cx, y + 69, "1957", { a: "middle", f: SER, w: 700, s: 30, c: INK }) +
    `<line x1="${x + 18}" y1="${y + 77}" x2="${x + W - 18}" y2="${y + 77}" stroke="#7d5d33" stroke-width="0.8"/>` +
    T(cx, y + 91, "ILFA European Cup", { a: "middle", w: 700, s: 12, c: INK }) +
    T(cx, y + 104, "West Berlin · 4 teams", { a: "middle", i: true, s: 9.5, c: SEP });
  return wrapStop(0, -1.8, inner, [x - 4, y - 4], "#5c2824", interactive, activeIdx);
}

// ---------- 2. 1969 Coppa Europa — Circular crimson ink passport stamp ----------
function piece1(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(1);
  const R = 64, col = "#9c3a2c";
  const inner =
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#efe3ca" fill-opacity=".42"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${col}" stroke-width="3.2"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R - 6}" fill="none" stroke="${col}" stroke-width="1"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R - 23}" fill="none" stroke="${col}" stroke-width="0.9" stroke-dasharray="2 3"/>` +
    `<defs><path id="p91-s1t" d="M${cx - (R - 14)},${cy} A${R - 14},${R - 14} 0 0 1 ${cx + (R - 14)},${cy}"/>` +
    `<path id="p91-s1b" d="M${cx - (R - 14)},${cy} A${R - 14},${R - 14} 0 0 0 ${cx + (R - 14)},${cy}"/></defs>` +
    `<text font-family="${BC}" font-weight="700" font-size="13.5" letter-spacing="2.8" fill="${col}"><textPath href="#p91-s1t" startOffset="50%" text-anchor="middle">TORINO · ITALY</textPath></text>` +
    `<text font-family="${BC}" font-weight="600" font-size="11" letter-spacing="2.2" fill="${col}"><textPath href="#p91-s1b" startOffset="50%" text-anchor="middle">FEDERAZIONE · 1969</textPath></text>` +
    T(cx, cy - 4, "1969", { a: "middle", f: SER, w: 700, s: 27, c: col }) +
    `<line x1="${cx - 28}" y1="${cy + 4}" x2="${cx + 28}" y2="${cy + 4}" stroke="${col}" stroke-width="0.9"/>` +
    T(cx, cy + 20, "Coppa Europa", { a: "middle", w: 700, s: 11, c: col }) +
    `<g fill="#efe3ca" opacity=".55"><circle cx="${cx + 38}" cy="${cy - 48}" r="2.1"/><circle cx="${cx - 50}" cy="${cy + 26}" r="1.7"/></g>`;
  return wrapStop(1, -6, inner, [cx - R + 6, cy - R + 8], col, interactive, activeIdx);
}

// ---------- 3. 1970 Coppa del Mondo — Torn newspaper clipping ----------
function piece2(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(2);
  const W = 204, H = 136, x = cx - W / 2, y = cy - H / 2;
  let p = `M${x},${y + 2}`;
  for (let i = 0; i <= 12; i++) p += ` L${(x + (W * i) / 12).toFixed(1)},${(y + (i % 2 ? 3.2 : 0) + (i % 3 ? 0.8 : 0)).toFixed(1)}`;
  for (let i = 1; i <= 8; i++) p += ` L${(x + W - (i % 2 ? 3.5 : 0) - (i % 3 ? 1.2 : 0)).toFixed(1)},${(y + (H * i) / 8).toFixed(1)}`;
  for (let i = 11; i >= 0; i--) p += ` L${(x + (W * i) / 12).toFixed(1)},${(y + H - (i % 2 ? 2.8 : 0)).toFixed(1)}`;
  p += " Z";
  let cols = "";
  for (let c = 0; c < 2; c++) {
    const x0 = x + 13 + c * 92;
    for (let l = 0; l < 7; l++) {
      const yy = y + 81 + l * 6.2;
      const w = (l === 6 ? 54 : 84) - ((l * 7 + c * 3) % 5) * 3;
      cols += `<rect x="${x0}" y="${yy.toFixed(1)}" width="${w}" height="2" fill="#5b4a3a" opacity=".55"/>`;
    }
  }
  const inner =
    `<path d="${p}" fill="#f1eadb" stroke="#c9bda3" stroke-width="0.7"/>` +
    T(cx, y + 20, "LA GAZZETTA · SPORT", { a: "middle", f: BC, w: 700, s: 10, ls: 2.2, c: "#4a3c2f" }) +
    `<line x1="${x + 12}" y1="${y + 25}" x2="${x + W - 12}" y2="${y + 25}" stroke="#3b2a1e" stroke-width="1.3"/>` +
    `<line x1="${x + 12}" y1="${y + 28}" x2="${x + W - 12}" y2="${y + 28}" stroke="#3b2a1e" stroke-width="0.5"/>` +
    T(cx, y + 48, "MONDIALE DONNE", { a: "middle", f: SER, w: 700, s: 17.5, c: "#231a14" }) +
    T(x + 14, y + 68, "1970", { f: SER, w: 700, s: 20, c: "#231a14" }) +
    T(x + 68, y + 67, "Coppa del Mondo · Italy", { i: true, s: 10.5, c: SEP }) +
    `<line x1="${x + 12}" y1="${y + 74}" x2="${x + W - 12}" y2="${y + 74}" stroke="#8c7a62" stroke-width="0.6"/>` +
    cols;
  return wrapStop(2, 1.8, inner, [x + 6, y + 4], "#3b2a1e", interactive, activeIdx);
}

// ---------- 4. 1971 Mundial 1971 — Serrated stadium match ticket ----------
function piece3(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(3);
  const W = 204, H = 114, x = cx - W / 2, y = cy - H / 2;
  const stubX = x + W - 40;
  let serL = "", serR = "", perf = "";
  for (let yy = y + 8; yy < y + H - 4; yy += 11) {
    serL += `<circle cx="${x}" cy="${yy}" r="3.2" fill="#e9dcc0"/>`;
    serR += `<circle cx="${x + W}" cy="${yy}" r="3.2" fill="#e9dcc0"/>`;
  }
  for (let yy = y + 6; yy < y + H - 4; yy += 7) {
    perf += `<circle cx="${stubX}" cy="${yy}" r="1.4" fill="#9a6b48"/>`;
  }
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f6ebd6" stroke="#c89056" stroke-width="1"/>` +
    `<rect x="${x}" y="${y}" width="${W}" height="21" fill="#d37a3a"/>` +
    T(x + (stubX - x) / 2, y + 14.5, "ESTADIO AZTECA · MÉXICO", { a: "middle", f: BC, w: 700, s: 9.2, ls: 0.9, c: "#fff5df" }) +
    `<rect x="${stubX}" y="${y}" width="${x + W - stubX}" height="${H}" fill="#c85c2d"/>` +
    `<text x="${stubX + 20}" y="${cy + 4}" text-anchor="middle" font-family="${BC}" font-weight="700" font-size="13" letter-spacing="2.8" fill="#fcecd2" transform="rotate(90 ${stubX + 20} ${cy})">AZTECA</text>` +
    serL + serR + perf +
    T(x + 14, y + 58, "1971", { f: SER, w: 700, s: 30, c: INK }) +
    `<g transform="rotate(-8 ${x + 124} ${y + 50})"><rect x="${x + 98}" y="${y + 39}" width="52" height="19" fill="none" stroke="#8a3822" stroke-width="1.3"/>` +
    T(x + 124, y + 52, "GATE 7", { a: "middle", f: BC, w: 700, s: 11, ls: 1.4, c: "#8a3822" }) + `</g>` +
    T(x + 14, y + 80, "Mundial 1971", { w: 700, s: 13, c: INK }) +
    T(x + 14, y + 97, "México · 110,000 final", { i: true, s: 10, c: SEP });
  return wrapStop(3, -1.6, inner, [x - 4, y - 4], "#c85c2d", interactive, activeIdx);
}

// ---------- 5. 1974–82 Nordic Championship — Green felt triangular pennant ----------
function piece4(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(4);
  const W = 208, H = 122, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<polygon points="${x},${y} ${x + W},${cy} ${x},${y + H}" fill="#1f4d36" stroke="#133322" stroke-width="1.2"/>` +
    `<polygon points="${x + 10},${y + 9} ${x + W - 16},${cy} ${x + 10},${y + H - 9}" fill="none" stroke="#e8dec6" stroke-width="1.1" stroke-dasharray="4 3" opacity=".8"/>` +
    `<rect x="${x}" y="${y}" width="11" height="${H}" fill="#173828"/>` +
    `<circle cx="${x + 5.5}" cy="${y + 14}" r="2.5" fill="#e9dcc0"/>` +
    `<circle cx="${x + 5.5}" cy="${y + H - 14}" r="2.5" fill="#e9dcc0"/>` +
    T(x + 20, cy - 6, "1974–82", { f: SER, w: 700, s: 23, c: "#f7eed8" }) +
    T(x + 20, cy + 12, "NORDIC CHAMPIONSHIP", { f: BC, w: 700, s: 9.6, ls: 0.4, c: "#e6d8b8" }) +
    T(x + 20, cy + 27, "Scandinavia · 9 eds.", { i: true, s: 8.8, c: "#c2d4c6" });
  return wrapStop(4, 2.0, inner, [x - 4, y - 2], GREEN, interactive, activeIdx);
}

// ---------- 6. 1975 AFC Asian Cup — Illustrated Matchday magazine cover ----------
function piece5(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(5);
  const W = 136, H = 160, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f5ecd6" stroke="#8c7a5c" stroke-width="1"/>` +
    `<rect x="${x}" y="${y}" width="${W}" height="28" fill="#a83226"/>` +
    T(cx, y + 19.5, "MATCHDAY", { a: "middle", f: OSW, w: 700, s: 15.5, ls: 1.5, c: "#fbf3e0" }) +
    T(x + 8, y + 39, "VOL. 1975 · ASIA", { f: BC, w: 700, s: 8.5, ls: 1.2, c: SEP }) +
    // Pitch cover art
    `<rect x="${x + 12}" y="${y + 44}" width="${W - 24}" height="56" fill="#215740"/>` +
    `<line x1="${x + 12}" y1="${y + 72}" x2="${x + W - 12}" y2="${y + 72}" stroke="#87b59a" stroke-width="0.9" opacity=".6"/>` +
    `<circle cx="${cx}" cy="${y + 72}" r="18" fill="#e6b843"/>` +
    `<polygon points="${cx},${y + 65} ${cx + 6},${y + 70} ${cx + 4},${y + 77} ${cx - 4},${y + 77} ${cx - 6},${y + 70}" fill="#2b2118"/>` +
    T(cx, y + 123, "1975", { a: "middle", f: SER, w: 700, s: 25, c: INK }) +
    T(cx, y + 139, "AFC Asian Cup", { a: "middle", w: 700, s: 11.5, c: INK }) +
    T(cx, y + 152, "Hong Kong · 1st confed.", { a: "middle", i: true, s: 9, c: SEP });
  return wrapStop(5, -2.2, inner, [x - 4, y - 4], "#a83226", interactive, activeIdx);
}

// ---------- 7. 1978 Abruzzo Cup — Perforated postage-stamp souvenir sheet ----------
function piece6(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(6);
  const W = 180, H = 136, x = cx - W / 2, y = cy - H / 2;
  let perfs = "";
  for (let xx = x + 6; xx <= x + W - 6; xx += 10) {
    perfs += `<circle cx="${xx}" cy="${y}" r="3.4" fill="#e9dcc0"/>` +
             `<circle cx="${xx}" cy="${y + H}" r="3.4" fill="#e9dcc0"/>`;
  }
  for (let yy = y + 6; yy <= y + H - 6; yy += 10) {
    perfs += `<circle cx="${x}" cy="${yy}" r="3.4" fill="#e9dcc0"/>` +
             `<circle cx="${x + W}" cy="${yy}" r="3.4" fill="#e9dcc0"/>`;
  }
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f6eedb" stroke="#9e8a6c" stroke-width="0.9"/>` +
    perfs +
    `<rect x="${x + 10}" y="${y + 10}" width="${W - 20}" height="${H - 20}" fill="#235c6b"/>` +
    `<rect x="${x + 14}" y="${y + 14}" width="${W - 28}" height="${H - 28}" fill="none" stroke="#e8cfa0" stroke-width="1"/>` +
    T(x + 19, y + 29, "POSTE ITALIANE", { f: BC, w: 700, s: 8.5, ls: 0.9, c: "#e8cfa0" }) +
    T(x + W - 19, y + 29, "L. 170", { a: "end", f: SER, w: 700, s: 9.5, c: "#f4d898" }) +
    // Adriatic arch emblem
    `<path d="M${cx - 38},${y + 62} Q${cx},${y + 34} ${cx + 38},${y + 62}" fill="none" stroke="#d97a4a" stroke-width="2.2"/>` +
    T(cx, y + 76, "1978", { a: "middle", f: SER, w: 700, s: 30, c: "#fcf3df" }) +
    T(cx, y + 95, "Abruzzo Cup", { a: "middle", w: 700, s: 13, c: "#f4d898" }) +
    T(cx, y + 111, "Pescara, Italy · 6 nations", { a: "middle", i: true, s: 9.5, c: "#d4e6ea" });
  return wrapStop(6, 2.2, inner, [x + 6, y + 6], "#235c6b", interactive, activeIdx);
}

// ---------- 8. 1978–87 Chunghua Cup — Airmail postcard ----------
function piece7(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(7);
  const W = 204, H = 128, x = cx - W / 2, y = cy - H / 2;
  let stripes = "";
  for (let i = 0; i < 15; i++) {
    const c = i % 2 ? "#2b4d82" : "#b83b2c";
    stripes += `<rect x="${x + 2 + i * 13.4}" y="${y + 2}" width="9" height="6" fill="${c}"/>` +
               `<rect x="${x + 2 + i * 13.4}" y="${y + H - 8}" width="9" height="6" fill="${c}"/>`;
  }
  for (let i = 0; i < 9; i++) {
    const c = i % 2 ? "#b83b2c" : "#2b4d82";
    stripes += `<rect x="${x + 2}" y="${y + 8 + i * 12.6}" width="6" height="8.5" fill="${c}"/>` +
               `<rect x="${x + W - 8}" y="${y + 8 + i * 12.6}" width="6" height="8.5" fill="${c}"/>`;
  }
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f7efe0" stroke="#9e8a6c" stroke-width="1"/>` +
    stripes +
    `<rect x="${x + 9}" y="${y + 9}" width="${W - 18}" height="${H - 18}" fill="#f7efe0"/>` +
    T(x + 16, y + 25, "PAR AVION · AIR MAIL", { f: BC, w: 700, s: 8.6, ls: 1.0, c: "#2b4d82" }) +
    // Mini Taipei stamp + cancel wave
    `<rect x="${x + W - 44}" y="${y + 15}" width="26" height="30" fill="#2d6b45" stroke="#efe6cf" stroke-width="1.5"/>` +
    `<circle cx="${x + W - 31}" cy="${y + 30}" r="7" fill="#f2d26b"/>` +
    `<path d="M${x + W - 78},${y + 23} q7,-3 14,0 t14,0 M${x + W - 78},${y + 30} q7,-3 14,0 t14,0" fill="none" stroke="#4a4035" stroke-width="1" opacity=".6"/>` +
    T(x + 16, y + 63, "1978–87", { f: SER, w: 700, s: 27, c: INK }) +
    T(x + 16, y + 83, "Chunghua Cup", { w: 700, s: 13, c: INK }) +
    T(x + 16, y + 99, "Taipei · 4 editions", { i: true, s: 10, c: SEP }) +
    `<line x1="${x + 124}" y1="${y + 78}" x2="${x + W - 16}" y2="${y + 78}" stroke="#b8a586" stroke-width="0.7"/>` +
    `<line x1="${x + 124}" y1="${y + 92}" x2="${x + W - 16}" y2="${y + 92}" stroke="#b8a586" stroke-width="0.7"/>` +
    `<line x1="${x + 124}" y1="${y + 106}" x2="${x + W - 16}" y2="${y + 106}" stroke="#b8a586" stroke-width="0.7"/>`;
  return wrapStop(7, -1.6, inner, [x + 6, y + 6], "#2b4d82", interactive, activeIdx);
}

// ---------- 9. 1979 Unofficial Euro — Retro modernist mini exhibition poster ----------
function piece8(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(8);
  const W = 148, H = 158, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f3e8d2" stroke="#8c7a5c" stroke-width="1"/>` +
    `<rect x="${x + 5}" y="${y + 5}" width="${W - 10}" height="${H - 10}" fill="none" stroke="#24364f" stroke-width="1"/>` +
    T(cx, y + 19.5, "CALCIO FEMMINILE", { a: "middle", f: BC, w: 700, s: 9.2, ls: 1.0, c: NAVY }) +
    // Bauhaus geometric graphic
    `<rect x="${x + 12}" y="${y + 26}" width="${W - 24}" height="62" fill="#d9a646"/>` +
    `<polygon points="${x + 54},${y + 26} ${x + 74},${y + 26} ${x + 36},${y + 88} ${x + 16},${y + 88}" fill="#1f3758"/>` +
    `<circle cx="${x + W - 36}" cy="${y + 56}" r="20" fill="#b83b2c"/>` +
    `<circle cx="${x + 30}" cy="${y + 54}" r="6" fill="#f7eed8"/>` +
    T(cx, y + 115, "1979", { a: "middle", f: OSW, w: 700, s: 28, c: NAVY }) +
    T(cx, y + 132, "UNOFFICIAL EURO", { a: "middle", f: BC, w: 700, s: 12.5, ls: 1, c: "#b83b2c" }) +
    T(cx, y + 146, "Italia · Naples &amp; Rimini", { a: "middle", i: true, s: 9.2, c: SEP });
  return wrapStop(8, 1.5, inner, [x - 4, y - 4], NAVY, interactive, activeIdx);
}

// ---------- 10. 1981–88 Mundialito — Official programme booklet ----------
function piece9(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(9);
  const W = 152, H = 158, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f4ead4" stroke="#8a7456" stroke-width="1"/>` +
    // Navy book spine
    `<rect x="${x}" y="${y}" width="16" height="${H}" fill="#24364f"/>` +
    `<line x1="${x + 16}" y1="${y}" x2="${x + 16}" y2="${y + H}" stroke="#d9c39a" stroke-width="1"/>` +
    T(cx + 8, y + 20, "OFFICIAL PROGRAMME", { a: "middle", f: BC, w: 700, s: 8.8, ls: 0.7, c: NAVY }) +
    `<rect x="${x + 26}" y="${y + 27}" width="${W - 36}" height="52" fill="#b6402c"/>` +
    `<circle cx="${cx + 8}" cy="${y + 53}" r="18" fill="#f4ead4"/>` +
    `<circle cx="${cx + 8}" cy="${y + 53}" r="11" fill="#b6402c"/>` +
    T(cx + 8, y + 106, "1981–88", { a: "middle", f: SER, w: 700, s: 25, c: INK }) +
    T(cx + 8, y + 123, "Mundialito", { a: "middle", w: 700, s: 13, c: INK }) +
    T(cx + 8, y + 137, "Japan &amp; Italy", { a: "middle", i: true, s: 10, c: SEP }) +
    `<line x1="${x + 30}" y1="${y + 143}" x2="${x + W - 14}" y2="${y + 143}" stroke="#b39a72" stroke-width="0.7"/>` +
    T(cx + 8, y + 153, "5 EDITIONS · 1981–88", { a: "middle", f: BC, w: 600, s: 8.2, ls: 0.7, c: SEP });
  return wrapStop(9, -1.8, inner, [x - 4, y - 4], NAVY, interactive, activeIdx);
}

// ---------- 11. 1982 & 1985 ASEAN Championship — Folded fixture / bracket card ----------
function piece10(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(10);
  const W = 204, H = 128, x = cx - W / 2, y = cy - H / 2;
  const mid = x + W * 0.57;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f3ebd8" stroke="#4a6e54" stroke-width="1.2"/>` +
    // Center fold crease
    `<line x1="${mid}" y1="${y}" x2="${mid}" y2="${y + H}" stroke="#b8a684" stroke-width="1.2" stroke-dasharray="3 2"/>` +
    `<rect x="${x}" y="${y}" width="${W}" height="22" fill="#1e5945"/>` +
    T(cx, y + 15, "FIXTURES · ASEAN CUP", { a: "middle", f: BC, w: 700, s: 10, ls: 1.2, c: "#f6ecd4" }) +
    // Left half text
    T(x + 12, y + 54, "1982 &amp; 85", { f: SER, w: 700, s: 22, c: "#1e5945" }) +
    T(x + 12, y + 74, "ASEAN Cup", { w: 700, s: 12.5, c: INK }) +
    T(x + 12, y + 90, "Bangkok · KL", { i: true, s: 10, c: SEP }) +
    T(x + 12, y + 112, "Thailand 2× Winner", { f: BC, w: 700, s: 10, ls: 0.6, c: "#1e5945" }) +
    // Right half mini tournament bracket graphic
    `<g stroke="#2a6049" stroke-width="1.2" fill="none">` +
    `<path d="M${mid + 10},${y + 40} h24 v22 h-24 M${mid + 34},${y + 51} h14"/>` +
    `<path d="M${mid + 10},${y + 82} h24 v22 h-24 M${mid + 34},${y + 93} h14"/>` +
    `<path d="M${mid + 48},${y + 51} v42 M${mid + 48},${y + 72} h24"/>` +
    `</g>` +
    T(mid + 10, y + 37, "THA", { f: TW, w: 700, s: 8.5, c: INK }) +
    T(mid + 10, y + 59, "SGP", { f: TW, s: 8.5, c: SEP }) +
    T(mid + 10, y + 79, "IDN", { f: TW, w: 700, s: 8.5, c: INK }) +
    T(mid + 10, y + 101, "MAS", { f: TW, s: 8.5, c: SEP }) +
    T(mid + 52, y + 68, "THA", { f: TW, w: 700, s: 9, c: "#9c3a2c" });
  return wrapStop(10, 1.4, inner, [x - 4, y - 4], "#1e5945", interactive, activeIdx);
}

// ---------- 12. 1983–89 OFC Championship — Chamfered luggage tag on string ----------
function piece11(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(11);
  const W = 200, H = 122, x = cx - W / 2, y = cy - H / 2, ch = 15;
  const d = `M${x + ch},${y} H${x + W - ch} L${x + W},${y + ch} V${y + H - ch} L${x + W - ch},${y + H} H${x + ch} L${x},${y + H - ch} V${y + ch} Z`;
  const inner =
    `<path d="${d}" fill="#efe5cc" stroke="#7a6242" stroke-width="1.3"/>` +
    `<path d="M${x + ch + 4},${y + 5} H${x + W - ch - 4} L${x + W - 5},${y + ch + 4} V${y + H - ch - 4} L${x + W - ch - 4},${y + H - 5} H${x + ch + 4} L${x + 5},${y + H - ch - 4} V${y + ch + 4} Z" fill="none" stroke="#2d6a6a" stroke-width="0.9"/>` +
    `<path d="M${cx - 2},${y + 13} C${cx - 10},${y - 9} ${cx - 28},${y - 14} ${cx - 44},${y - 6}" fill="none" stroke="#8a6a42" stroke-width="1.6"/>` +
    `<circle cx="${cx}" cy="${y + 15}" r="5.5" fill="#2a221c" stroke="${BRASS}" stroke-width="2.8"/>` +
    `<rect x="${x + 14}" y="${y + 28}" width="${W - 28}" height="21" fill="#2d6a6a"/>` +
    T(cx, y + 43, "OCEANIA · OFC", { a: "middle", f: BC, w: 700, s: 13, ls: 2.6, c: "#f3ead2" }) +
    T(cx, y + 79, "1983–89", { a: "middle", f: SER, w: 700, s: 27, c: INK }) +
    T(cx, y + 97, "OFC Championship", { a: "middle", w: 700, s: 12, c: INK }) +
    T(cx, y + 111, "Nouméa · Christchurch · Brisbane", { a: "middle", i: true, s: 9.2, c: SEP });
  return wrapStop(11, -1.8, inner, [x + 6, y + 6], "#2d6a6a", interactive, activeIdx);
}

// ---------- 13. 1984 UEFA Euro 1984 — Lanyard press accreditation pass ----------
function piece12(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(12);
  const W = 200, H = 126, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<path d="M${cx - 13},${y - 1} C${cx - 28},${y - 22} ${cx + 28},${y - 22} ${cx + 13},${y - 1}" fill="none" stroke="#3a3028" stroke-width="2.8"/>` +
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="8" fill="#f5eeda" stroke="#9c8766" stroke-width="1.2"/>` +
    `<rect x="${cx - 15}" y="${y + 6}" width="30" height="6.5" rx="3.2" fill="#2a221c"/>` +
    `<rect x="${x + 9}" y="${y + 20}" width="${W - 18}" height="21" fill="#b23a2c"/>` +
    T(cx, y + 35, "PRESS · 1984", { a: "middle", f: BC, w: 700, s: 13.5, ls: 3.2, c: "#fbeed6" }) +
    `<rect x="${x + 13}" y="${y + 50}" width="44" height="60" fill="#d9ccb0" stroke="#9c8766" stroke-width="1"/>` +
    `<circle cx="${x + 35}" cy="${y + 72}" r="9.5" fill="#a8957a"/>` +
    `<path d="M${x + 19},${y + 108} C${x + 21},${y + 88} ${x + 49},${y + 88} ${x + 51},${y + 108} Z" fill="#a8957a"/>` +
    T(x + 67, y + 76, "1984", { f: SER, w: 700, s: 28, c: INK }) +
    T(x + 67, y + 95, "UEFA Euro 1984", { w: 700, s: 12.5, c: INK }) +
    T(x + 67, y + 110, "Europe · Home &amp; away", { i: true, s: 9.8, c: SEP });
  return wrapStop(12, 1.5, inner, [x + 6, y + 6], "#b23a2c", interactive, activeIdx);
}

// ---------- 14. 1984 Xi'an Tournament — Sepia Polaroid archival snapshot ----------
function piece13(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(13);
  const W = 148, H = 158, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="2" fill="#fbf7ee" stroke="#c2b49a" stroke-width="1"/>` +
    // Sepia photograph window
    `<rect x="${x + 10}" y="${y + 10}" width="${W - 20}" height="96" fill="#5e4b3a"/>` +
    // Distant pagoda-like stadium roofline & pitch
    `<rect x="${x + 10}" y="${y + 62}" width="${W - 20}" height="44" fill="#7a654f"/>` +
    `<path d="M${x + 10},${y + 62} L${x + 36},${y + 46} L${x + W - 36},${y + 46} L${x + W - 10},${y + 62} Z" fill="#46372a"/>` +
    // Minimalist goalpost silhouette
    `<path d="M${cx - 24},${y + 84} V${y + 60} H${cx + 24} V${y + 84}" fill="none" stroke="#efe4cc" stroke-width="2.2"/>` +
    `<line x1="${x + 16}" y1="${y + 84}" x2="${x + W - 16}" y2="${y + 84}" stroke="#efe4cc" stroke-width="1" opacity=".7"/>` +
    `<circle cx="${cx + 14}" cy="${y + 74}" r="4" fill="#f7eed8"/>` +
    // Polaroid bottom handwritten-style caption
    T(cx, y + 126, "1984 · Xi’an, China", { a: "middle", f: SER, w: 700, s: 13.5, c: INK }) +
    T(cx, y + 143, "Sting SC U-19 (USA)", { a: "middle", i: true, s: 10.5, c: SEP });
  return wrapStop(13, -2.4, inner, [x + 4, y + 4], "#5e4b3a", interactive, activeIdx);
}

// ---------- 15. 1985 Mundialito de Cabo Frio — Placar-style Brazilian magazine cover ----------
function piece14(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(14);
  const W = 138, H = 160, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f2c230" stroke="#b39a30" stroke-width="1"/>` +
    `<rect x="${x}" y="${y}" width="${W}" height="27" fill="#1f7a3e"/>` +
    T(cx, y + 20, "PLACAR", { a: "middle", f: OSW, w: 700, s: 20, ls: 2.5, c: "#f7e7a0" }) +
    T(x + 7, y + 38, "FEV. 1985 · RIO", { f: BC, w: 700, s: 8.8, ls: 1.2, c: "#2c4a2a" }) +
    `<rect x="${x + 10}" y="${y + 43}" width="${W - 20}" height="52" fill="#1d3b4f"/>` +
    `<path d="M${x + 10},${y + 80} Q${cx},${y + 64} ${x + W - 10},${y + 80} V${y + 95} H${x + 10} Z" fill="#2f6b45"/>` +
    `<ellipse cx="${cx}" cy="${y + 86}" rx="36" ry="6" fill="#3f8a55"/>` +
    `<circle cx="${x + W - 28}" cy="${y + 56}" r="7.5" fill="#f2c230"/>` +
    T(cx, y + 122, "1985", { a: "middle", f: OSW, w: 700, s: 30, c: "#1f3a24" }) +
    T(cx, y + 137, "MUNDIALITO", { a: "middle", f: BC, w: 700, s: 13.5, ls: 1.4, c: "#1f7a3e" }) +
    T(cx, y + 150, "Cabo Frio · Correião", { a: "middle", w: 700, s: 9.8, c: "#2c3a22" });
  return wrapStop(14, 2.2, inner, [x + 4, y + 4], "#1f7a3e", interactive, activeIdx);
}

// ---------- 16. 1987 UEFA Euro 1987 — Embroidered navy & gold shield patch ----------
function piece15(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(15);
  const W = 136, H = 152, x = cx - W / 2, y = cy - H / 2;
  const sh = `M${x},${y} H${x + W} V${y + H * 0.55} C${x + W},${y + H * 0.86} ${cx + W * 0.25},${y + H * 0.96} ${cx},${y + H} C${cx - W * 0.25},${y + H * 0.96} ${x},${y + H * 0.86} ${x},${y + H * 0.55} Z`;
  const inner =
    `<path d="${sh}" fill="#c9a24e"/>` +
    `<path d="M${x + 4},${y + 4} H${x + W - 4} V${y + H * 0.55} C${x + W - 4},${y + H * 0.84} ${cx + W * 0.24},${y + H * 0.93} ${cx},${y + H - 5} C${cx - W * 0.24},${y + H * 0.93} ${x + 4},${y + H * 0.84} ${x + 4},${y + H * 0.55} Z" fill="#1f3354"/>` +
    `<path d="M${x + 9},${y + 9} H${x + W - 9} V${y + H * 0.54} C${x + W - 9},${y + H * 0.81} ${cx + W * 0.22},${y + H * 0.89} ${cx},${y + H - 11} C${cx - W * 0.22},${y + H * 0.89} ${x + 9},${y + H * 0.81} ${x + 9},${y + H * 0.54} Z" fill="none" stroke="#e9d3a2" stroke-width="1.1" stroke-dasharray="3 2.2"/>` +
    `<rect x="${x + 15}" y="${y + 82}" width="${W - 30}" height="8" fill="#a8323a"/>` +
    `<rect x="${x + 15}" y="${y + 84.5}" width="${W - 30}" height="3" fill="#1f3354"/>` +
    T(cx, y + 30, "UEFA · NORGE", { a: "middle", f: BC, w: 700, s: 10.5, ls: 2.2, c: "#e9d3a2" }) +
    T(cx, y + 69, "1987", { a: "middle", f: SER, w: 700, s: 32, c: "#f6ead0" }) +
    T(cx, y + 108, "UEFA EURO 1987", { a: "middle", f: BC, w: 700, s: 11.2, ls: 0.6, c: "#f6ead0" }) +
    T(cx, y + 126, "Oslo · Norway", { a: "middle", i: true, s: 10, c: "#dcc79a" });
  return wrapStop(15, -2.0, inner, [x + 6, y + 6], "#1f3354", interactive, activeIdx);
}

// ---------- 17. 1987 & 1990 North America Cup — Vintage stadium scoreboard tally card ----------
function piece16(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(16);
  const W = 204, H = 128, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="4" fill="#22352c" stroke="#8a744e" stroke-width="2.2"/>` +
    `<rect x="${x + 6}" y="${y + 6}" width="${W - 12}" height="${H - 12}" fill="none" stroke="#c8b07a" stroke-width="0.9" opacity=".75"/>` +
    // Corner rivets
    `<circle cx="${x + 11}" cy="${y + 11}" r="2.2" fill="#c8b07a"/>` +
    `<circle cx="${x + W - 11}" cy="${y + 11}" r="2.2" fill="#c8b07a"/>` +
    `<circle cx="${x + 11}" cy="${y + H - 11}" r="2.2" fill="#c8b07a"/>` +
    `<circle cx="${x + W - 11}" cy="${y + H - 11}" r="2.2" fill="#c8b07a"/>` +
    T(cx, y + 24.5, "SCOREBOARD · BLAINE, MN", { a: "middle", f: BC, w: 700, s: 9.2, ls: 1.0, c: "#e6cf98" }) +
    `<line x1="${x + 14}" y1="${y + 32}" x2="${x + W - 14}" y2="${y + 32}" stroke="#c8b07a" stroke-width="0.8" opacity=".6"/>` +
    T(cx, y + 61, "1987 &amp; 1990", { a: "middle", f: SER, w: 700, s: 24, c: "#f7f0dc" }) +
    T(cx, y + 81, "North America Cup", { a: "middle", w: 700, s: 12.5, c: "#e6cf98" }) +
    // Chalk tally boxes
    `<rect x="${x + 16}" y="${y + 92}" width="82" height="22" fill="#182620" stroke="#7a9484" stroke-width="0.8"/>` +
    `<rect x="${x + 106}" y="${y + 92}" width="82" height="22" fill="#182620" stroke="#7a9484" stroke-width="0.8"/>` +
    T(x + 57, y + 107, "87: SWE 5–1", { a: "middle", f: TW, w: 700, s: 10, c: "#f0e8d4" }) +
    T(x + 147, y + 107, "90: USA 3–0", { a: "middle", f: TW, w: 700, s: 10, c: "#f0e8d4" });
  return wrapStop(16, 1.4, inner, [x - 4, y - 4], "#22352c", interactive, activeIdx);
}

// ---------- 18. 1988 FIFA Pilot Cup — Yellow perforated FIFA telex slip ----------
function piece17(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(17);
  const W = 204, H = 132, x = cx - W / 2, y = cy - H / 2;
  let perf = "";
  for (let yy = y + 7; yy < y + H - 2; yy += 9) {
    perf += `<circle cx="${x + 10}" cy="${yy}" r="2.2" fill="#e9dcc0"/>`;
  }
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f1df9e" stroke="#c2a85e" stroke-width="1"/>` +
    perf +
    `<rect x="${x + 20}" y="${y + 9}" width="${W - 30}" height="18" fill="none" stroke="#3a3020" stroke-width="1"/>` +
    T(x + 26, y + 22, "FIFA · TELEX GUANGDONG", { f: TW, w: 700, s: 10.5, c: "#2e2818" }) +
    T(x + 24, y + 57, "1988", { f: TW, w: 700, s: 26, c: "#2a2416" }) +
    T(x + 98, y + 46, "FIFA PILOT CUP", { f: TW, w: 700, s: 10.5, c: "#2a2416" }) +
    T(x + 98, y + 60, "INVITATIONAL", { f: TW, s: 9.5, c: "#2a2416" }) +
    `<line x1="${x + 22}" y1="${y + 70}" x2="${x + W - 12}" y2="${y + 70}" stroke="#6a5a30" stroke-width="0.6" stroke-dasharray="3 2"/>` +
    T(x + 24, y + 87, "TO: ALL MEMBER ASSNS", { f: TW, s: 9.8, c: "#3a3220" }) +
    T(x + 24, y + 102, "CHINA · 12 TEAMS · 6 CONF.", { f: TW, s: 9.5, c: "#3a3220" }) +
    T(x + 24, y + 117, "JUNE 1988 · STOP", { f: TW, s: 9.8, c: "#3a3220" });
  return wrapStop(17, -1.2, inner, [x + 4, y + 4], "#6a5520", interactive, activeIdx);
}

// ---------- 19. 1988–91 Grand Hotel Varna / Albena Cup — Embossed gold-foil federation invitation ----------
function piece18(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(18);
  const W = 200, H = 128, x = cx - W / 2, y = cy - H / 2;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="4" fill="#5e2129" stroke="#d4af64" stroke-width="1.6"/>` +
    // Scalloped cream inner panel
    `<rect x="${x + 10}" y="${y + 10}" width="${W - 20}" height="${H - 20}" rx="8" fill="#f7efdd" stroke="#c89e52" stroke-width="1.2"/>` +
    `<rect x="${x + 14}" y="${y + 14}" width="${W - 28}" height="${H - 28}" rx="5" fill="none" stroke="#c89e52" stroke-width="0.6"/>` +
    // Corner gold dots
    `<circle cx="${x + 18}" cy="${y + 18}" r="2" fill="#c89e52"/>` +
    `<circle cx="${x + W - 18}" cy="${y + 18}" r="2" fill="#c89e52"/>` +
    `<circle cx="${x + 18}" cy="${y + H - 18}" r="2" fill="#c89e52"/>` +
    `<circle cx="${x + W - 18}" cy="${y + H - 18}" r="2" fill="#c89e52"/>` +
    T(cx, y + 31, "VARNA · BULGARIA", { a: "middle", f: BC, w: 700, s: 9.6, ls: 1.4, c: "#6e2a32" }) +
    T(cx, y + 66, "1988–91", { a: "middle", f: SER, w: 700, s: 27, c: "#4a1b22" }) +
    `<line x1="${cx - 48}" y1="${y + 74}" x2="${cx + 48}" y2="${y + 74}" stroke="#c89e52" stroke-width="0.9"/>` +
    T(cx, y + 90, "Grand Hotel Varna", { a: "middle", w: 700, s: 12, c: INK }) +
    T(cx, y + 104, "Albena Cup · Indoor &amp; Outdoor", { a: "middle", i: true, s: 9.2, c: SEP });
  return wrapStop(18, 1.8, inner, [x - 4, y - 4], "#5e2129", interactive, activeIdx);
}

// ---------- 20. 1989 UEFA Euro 1989 — Perforated stub-and-counterfoil admission pass ----------
function piece19(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(19);
  const W = 204, H = 114, x = cx - W / 2, y = cy - H / 2;
  const px = x + W - 56;
  let perf = "", sc = "";
  for (let yy = y + 6; yy < y + H - 2; yy += 7) perf += `<circle cx="${px}" cy="${yy}" r="1.4" fill="#8a7456"/>`;
  for (let yy = y + 8; yy < y + H; yy += 12) sc += `<circle cx="${x}" cy="${yy}" r="2.8" fill="#e9dcc0"/>`;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#ece6d6" stroke="#9a876a" stroke-width="1"/>` +
    sc +
    `<rect x="${x}" y="${y}" width="${px - x}" height="10" fill="#1d1d1b"/>` +
    `<rect x="${x}" y="${y + 10}" width="${px - x}" height="4" fill="#c9a02e"/>` +
    `<rect x="${x}" y="${y + 14}" width="${px - x}" height="4" fill="#b23a2c"/>` +
    T(x + 14, y + 49, "1989", { f: OSW, w: 700, s: 30, c: "#1d1d1b" }) +
    T(x + 14, y + 71, "UEFA EURO 1989", { f: OSW, w: 700, s: 14, ls: 0.9, c: "#1d1d1b" }) +
    T(x + 14, y + 89, "West Germany", { i: true, s: 10, c: "#4a4034" }) +
    T(x + 14, y + 103, "Osnabrück &amp; Siegen", { i: true, s: 9.5, c: "#4a4034" }) +
    perf +
    `<circle cx="${px}" cy="${y}" r="4.5" fill="#e9dcc0" stroke="#9a876a" stroke-width="0.6"/>` +
    `<circle cx="${px}" cy="${y + H}" r="4.5" fill="#e9dcc0" stroke="#9a876a" stroke-width="0.6"/>` +
    `<rect x="${px + 1}" y="${y}" width="${x + W - px - 1}" height="${H}" fill="#ddd4c0"/>` +
    T(px + 28, y + 21, "STUB", { a: "middle", f: OSW, w: 700, s: 9.5, ls: 1.6, c: "#4a4034" }) +
    T(px + 28, y + 58, "№ 1989", { a: "middle", f: OSW, w: 700, s: 15, c: "#1d1d1b" }) +
    T(px + 28, y + 80, "EINTRITT", { a: "middle", f: OSW, w: 600, s: 10, ls: 1.4, c: "#4a4034" }) +
    T(px + 28, y + 96, "BRD", { a: "middle", f: OSW, w: 600, s: 10, ls: 1.4, c: "#4a4034" });
  return wrapStop(19, -1.5, inner, [x + 4, y + 4], "#1d1d1b", interactive, activeIdx);
}

// ---------- 21. 1990 Asian Games — Brass & enamel lapel-pin display card ----------
function piece20(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(20);
  const W = 200, H = 126, x = cx - W / 2, y = cy - H / 2;
  const pinX = x + 46, pinY = cy;
  const inner =
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="5" fill="#2b2628" stroke="#c29c52" stroke-width="1.6"/>` +
    `<rect x="${x + 6}" y="${y + 6}" width="${W - 12}" height="${H - 12}" rx="3" fill="none" stroke="#c29c52" stroke-width="0.7" opacity=".7"/>` +
    // Round enamel lapel pin on left
    `<circle cx="${pinX + 1.5}" cy="${pinY + 2.5}" r="30" fill="#000" opacity=".4"/>` +
    `<circle cx="${pinX}" cy="${pinY}" r="30" fill="url(#p91-brass)"/>` +
    `<circle cx="${pinX}" cy="${pinY}" r="25" fill="#9e2622" stroke="#f5d98a" stroke-width="1.4"/>` +
    `<circle cx="${pinX}" cy="${pinY}" r="18" fill="none" stroke="#f5d98a" stroke-width="0.8" stroke-dasharray="2.5 2"/>` +
    T(pinX, pinY - 3, "XI", { a: "middle", f: SER, w: 700, s: 15, c: "#f7e5b0" }) +
    T(pinX, pinY + 11, "BEIJING", { a: "middle", f: BC, w: 700, s: 8.5, ls: 1, c: "#f7e5b0" }) +
    // Right text on velvet card
    T(x + 88, y + 32, "COMMEMORATIVE PIN", { f: BC, w: 700, s: 8.2, ls: 0.8, c: "#d9ba74" }) +
    T(x + 88, y + 66, "1990", { f: SER, w: 700, s: 29, c: "#fbf3df" }) +
    T(x + 88, y + 86, "Asian Games", { w: 700, s: 13, c: "#f2d896" }) +
    T(x + 88, y + 103, "Beijing · China Gold", { i: true, s: 9.8, c: "#d0c2ae" });
  return wrapStop(20, 1.4, inner, [x + 4, y + 4], "#9e2622", interactive, activeIdx);
}

// ---------- 22. 1991 UEFA Women's Championship — Woven striped cloth scarf-end swatch ----------
function piece21(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(21);
  const W = 190, H = 122, x = cx - W / 2, y = cy - H / 2;
  let fringe = "";
  for (let yy = y + 6; yy <= y + H - 6; yy += 7) {
    fringe += `<line x1="${x - 10}" y1="${yy}" x2="${x}" y2="${yy}" stroke="#d8cdb4" stroke-width="1.8" stroke-linecap="round"/>` +
              `<line x1="${x + W}" y1="${yy}" x2="${x + W + 10}" y2="${yy}" stroke="#d8cdb4" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  const inner =
    fringe +
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#a8282b" stroke="#751c1e" stroke-width="1"/>` +
    // Danish crimson & cream woven horizontal bars
    `<rect x="${x}" y="${y + 12}" width="${W}" height="10" fill="#f3ebd8"/>` +
    `<rect x="${x}" y="${y + H - 22}" width="${W}" height="10" fill="#f3ebd8"/>` +
    // Stitched center woven patch label
    `<rect x="${x + 18}" y="${y + 28}" width="${W - 36}" height="${H - 56}" rx="3" fill="#f7efde" stroke="#8a2225" stroke-width="1.2"/>` +
    `<rect x="${x + 22}" y="${y + 32}" width="${W - 44}" height="${H - 64}" rx="2" fill="none" stroke="#c89e52" stroke-width="0.8" stroke-dasharray="3 2"/>` +
    T(cx, y + 58, "1991", { a: "middle", f: SER, w: 700, s: 25, c: "#8a2225" }) +
    T(cx, y + 74, "UEFA Women’s Euro", { a: "middle", w: 700, s: 11.5, c: INK }) +
    T(cx, y + 87, "Denmark · 1st official", { a: "middle", i: true, s: 9.2, c: SEP });
  return wrapStop(21, -1.6, inner, [x + 2, y + 4], "#a8282b", interactive, activeIdx);
}

// ---------- 23. 1991 Continental Qualifiers — Tabbed manila archive dossier card ----------
function piece22(interactive: boolean, activeIdx: number): string {
  const [cx, cy] = gridCenter(22);
  const W = 200, H = 124, x = cx - W / 2, y = cy - H / 2 + 8;
  const tabW = 110, tabH = 19;
  const conf = [
    ["CONCACAF", "CONMEBOL"],
    ["CAF", "AFC · OFC"],
  ];
  let rows = "";
  for (let r = 0; r < 2; r++) {
    const yy = y + 66 + r * 22;
    rows += `<line x1="${x + 14}" y1="${yy + 5}" x2="${x + W - 14}" y2="${yy + 5}" stroke="#8a6a42" stroke-width="0.7" opacity=".8"/>`;
    rows += T(x + 16, yy, conf[r][0], { f: TW, w: 700, s: 10.5, c: "#3a2c1c" });
    rows += T(x + 108, yy, conf[r][1], { f: TW, w: 700, s: 10.5, c: "#3a2c1c" });
  }
  const inner =
    `<path d="M${x + 8},${y} V${y - tabH + 5} Q${x + 8},${y - tabH} ${x + 13},${y - tabH} H${x + tabW - 5} Q${x + tabW},${y - tabH} ${x + tabW},${y - tabH + 5} V${y} Z" fill="#d2b27e" stroke="#9c8050" stroke-width="1"/>` +
    T(x + 18, y - 5, "1991 QUALIFIERS", { f: BC, w: 700, s: 9.8, ls: 1.0, c: "#4a3620" }) +
    `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="3" fill="#e2c99a" stroke="#9c8050" stroke-width="1.2"/>` +
    `<circle cx="${x + W - 16}" cy="${y + 13}" r="3.8" fill="#efe3ca" stroke="#9c8050" stroke-width="1"/>` +
    T(x + 14, y + 36, "1991", { f: SER, w: 700, s: 26, c: INK }) +
    T(x + 82, y + 25, "Continental", { w: 700, s: 12.5, c: INK }) +
    T(x + 82, y + 40, "Qualifiers", { w: 700, s: 12.5, c: INK }) +
    rows +
    T(x + 14, y + 112, "Road to China · 12-team field", { i: true, s: 9.8, c: "#5a4028" });
  return wrapStop(22, 1.3, inner, [x - 4, y - tabH - 2], "#7a5a30", interactive, activeIdx);
}

// ---------- ★ Destination: Nov 1991 — Scalloped crimson & gold wax-seal ribbon on a cartographic target halo ----------
const DEST_SCALE = 1.11;

/** Cartographic target / compass halo drawn BEHIND the wax seal (warm ochre wash, brass hairline rings, N/S/E/W ticks). */
function destHalo(): string {
  const [cx, cy0] = gridCenter(23);
  const cy = cy0 - 8;
  const R1 = 92, R2 = 100;
  let ticks = "";
  for (const a of [0, 90, 180, 270]) {
    const t = (a * Math.PI) / 180;
    const ux = Math.cos(t), uy = Math.sin(t);
    const x1 = cx + ux * (R2 + 1), y1 = cy + uy * (R2 + 1);
    const x2 = cx + ux * (R2 + 9), y2 = cy + uy * (R2 + 9);
    // tiny diamond tip at the outer end of each cardinal tick
    const dx = cx + ux * (R2 + 12), dy = cy + uy * (R2 + 12);
    const px = -uy * 3.4, py = ux * 3.4;
    const d = `M${(dx + ux * 4).toFixed(1)},${(dy + uy * 4).toFixed(1)} L${(dx + px).toFixed(1)},${(dy + py).toFixed(1)} L${(dx - ux * 4).toFixed(1)},${(dy - uy * 4).toFixed(1)} L${(dx - px).toFixed(1)},${(dy - py).toFixed(1)} Z`;
    ticks +=
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#4a2e16" stroke-width="3.2" stroke-linecap="round"/>` +
      `<path d="${d}" fill="#4a2e16" stroke="#e0b85e" stroke-width="0.8" stroke-linejoin="round"/>`;
  }
  return (
    // soft warm glow just outside the disc
    `<circle cx="${cx}" cy="${cy}" r="126" fill="url(#p91-halo)"/>` +
    // luminous sunlit-amber disc so the target feels gently backlit on the parchment
    `<circle cx="${cx}" cy="${cy}" r="${R2}" fill="url(#p91-disc)"/>` +
    // dark-espresso outer ring giving the glowing gold tube crisp contrast
    `<circle cx="${cx}" cy="${cy}" r="${R2}" fill="none" stroke="#3c2210" stroke-width="4.4" opacity=".96"/>` +
    // bright luminous warm-gold ring with layered amber bloom (vintage marquee glow)
    `<circle cx="${cx}" cy="${cy}" r="${R2 - 4}" fill="none" stroke="#efe4cc" stroke-width="2.2" stroke-opacity="0.7" filter="url(#targetGlow)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R2 - 4}" fill="none" stroke="#fbf7ee" stroke-width="1" stroke-opacity="0.85"/>` +
    // inner burnished-gold ring
    `<circle cx="${cx}" cy="${cy}" r="${R1 - 4}" fill="none" stroke="#c8902e" stroke-width="1.4" opacity=".9"/>` +
    ticks
  );
}

/** Vermilion/gold arrival arrowhead on the dotted trail where it reaches the right side of the target ring. */
function destArrow(): string {
  const [cx, cy0] = gridCenter(23);
  const cy = cy0 - 8;
  // Stop 23 now sits to the LEFT of the destination, so the arrow sits on the left side pointing RIGHT
  const tipX = cx - 104;
  return (
    `<g filter="url(#p91-ds)">` +
    `<path d="M${tipX},${cy} L${tipX - 23},${cy - 11.5} L${tipX - 18},${cy} L${tipX - 23},${cy + 11.5} Z" fill="#9b2c22" stroke="#4a2e16" stroke-width="1.4" stroke-linejoin="round"/>` +
    `</g>`
  );
}

function pieceDest(): string {
  const [cx, cy0] = gridCenter(23);
  const cy = cy0 - 8;
  const R = 64;
  let scallops = "";
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    scallops += `<circle cx="${(Math.cos(a) * (R - 2)).toFixed(1)}" cy="${(Math.sin(a) * (R - 2)).toFixed(1)}" r="6" fill="#8a2820"/>`;
  }
  // Star badge sits just outside the halo, upper-left, clear of the target rings
  const sa = (222 * Math.PI) / 180;
  const starX = cx + Math.cos(sa) * 118;
  const starY = cy + Math.sin(sa) * 118;
  return (
    `<g transform="translate(${cx},${cy}) scale(${DEST_SCALE})" filter="url(#p91-ds)">` +
    // Twin ribbon tails
    `<path d="M-34,34 L-50,104 L-32,90 L-18,106 L-6,44 Z" fill="#8f2c22" stroke="#e6c068" stroke-width="0.7" stroke-opacity=".65"/>` +
    `<path d="M34,34 L50,104 L32,90 L18,106 L6,44 Z" fill="#7d261d" stroke="#e6c068" stroke-width="0.7" stroke-opacity=".65"/>` +
    scallops +
    `<circle r="${R - 2}" fill="#9b2c22"/>` +
    // Burnished-gold double rim
    `<circle r="${R - 9}" fill="#962a20" stroke="#ffe08a" stroke-width="2.4"/>` +
    `<circle r="${R - 13.5}" fill="none" stroke="#f2c862" stroke-width="1.1"/>` +
    `<circle r="${R - 16.5}" fill="none" stroke="#e6c068" stroke-width="0.7" stroke-dasharray="2.5 2.5" opacity=".8"/>` +
    T(0, -25, "DESTINATION", { a: "middle", f: BC, w: 700, s: 8.6, ls: 2.2, c: "#f0d28a" }) +
    T(0, 3, "1991", { a: "middle", f: SER, w: 700, s: 30, c: "#fff8e1" }) +
    T(0, 16, "NOV · CHINA", { a: "middle", f: BC, w: 700, s: 9.2, ls: 1.6, c: "#f6e3b4" }) +
    T(0, 30, "1ST FIFA WOMEN’S", { a: "middle", f: BC, w: 700, s: 8.6, ls: 0.6, c: "#f8ebca" }) +
    T(0, 40.5, "WORLD CUP", { a: "middle", f: BC, w: 700, s: 8.6, ls: 0.6, c: "#f8ebca" }) +
    `</g>` +
    numTag(starX, starY, "★", "#5a4224")
  );
}

const PIECE_RENDERERS = [
  piece0, piece1, piece2, piece3, piece4, piece5,
  piece6, piece7, piece8, piece9, piece10, piece11,
  piece12, piece13, piece14, piece15, piece16, piece17,
  piece18, piece19, piece20, piece21, piece22,
];

/** Build the complete scrapbook SVG string. Shared verbatim by 3D wall texture and interactive modal. */
export function buildPathwayPosterSVG(opts: { interactive?: boolean; activeIdx?: number } = {}): string {
  const interactive = Boolean(opts.interactive);
  const activeIdx = opts.activeIdx ?? 0;
  const trailD = buildSerpentinePath();
  const pieces = PIECE_RENDERERS.map((fn) => fn(interactive, activeIdx)).join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB_W} ${VB_H}" class="pre1991-svg" role="img" aria-label="Pathway to the 1991 World Cup archival scrapbook poster">` +
    `<defs>` +
    `<radialGradient id="p91-wal" cx="50%" cy="40%" r="80%"><stop offset="0%" stop-color="#3c3026"/><stop offset="100%" stop-color="#211914"/></radialGradient>` +
    `<radialGradient id="p91-parch" cx="50%" cy="45%" r="76%"><stop offset="0%" stop-color="#f2e8d2"/><stop offset="70%" stop-color="#e9dcc0"/><stop offset="100%" stop-color="#d7c4a0"/></radialGradient>` +
    `<radialGradient id="p91-disc" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fbf8f1" stop-opacity="0.55"/><stop offset="45%" stop-color="#f8f3e8" stop-opacity="0.42"/><stop offset="80%" stop-color="#f6f0e4" stop-opacity="0.26"/><stop offset="100%" stop-color="#f3ecdf" stop-opacity="0.12"/></radialGradient>
    <radialGradient id="p91-halo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#f8f3e9" stop-opacity="0.34"/><stop offset="70%" stop-color="#f6f0e4" stop-opacity="0.16"/><stop offset="100%" stop-color="#f6f0e4" stop-opacity="0"/></radialGradient>
    <filter id="targetGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="wide"/><feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="tight"/><feMerge><feMergeNode in="wide"/><feMergeNode in="tight"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="p91-brass" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#f6e09e"/><stop offset="55%" stop-color="#c39a4b"/><stop offset="100%" stop-color="#6e5020"/></radialGradient>` +
    `<filter id="p91-ds" x="-14%" y="-14%" width="132%" height="136%"><feDropShadow dx="1.5" dy="3.5" stdDeviation="3.2" flood-color="#1b120b" flood-opacity="0.32"/></filter>` +
    `<filter id="p91-sheet" x="-5%" y="-5%" width="110%" height="114%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000" flood-opacity="0.52"/></filter>` +
    `<filter id="p91-fiber" x="0%" y="0%" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.045 0.14" numOctaves="3" seed="7" result="n"/><feColorMatrix type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.44  0 0 0 0 0.30  0 0 0 0.08 0"/></filter>` +
    `</defs>` +
    // Dark walnut-linen outer mat
    `<rect width="${VB_W}" height="${VB_H}" fill="url(#p91-wal)"/>` +
    // Pinned parchment sheet
    `<g filter="url(#p91-sheet)"><rect x="46" y="40" width="${VB_W - 92}" height="${VB_H - 80}" fill="url(#p91-parch)"/></g>` +
    `<rect x="46" y="40" width="${VB_W - 92}" height="${VB_H - 80}" filter="url(#p91-fiber)"/>` +
    // Double border frame & 4 brass corner tacks
    `<rect x="62" y="56" width="${VB_W - 124}" height="${VB_H - 112}" fill="none" stroke="#8a6a42" stroke-width="1.3" opacity=".72"/>` +
    `<rect x="68" y="62" width="${VB_W - 136}" height="${VB_H - 124}" fill="none" stroke="#8a6a42" stroke-width="0.6" opacity=".6"/>` +
    tack(64, 58) + tack(VB_W - 64, 58) + tack(64, VB_H - 58) + tack(VB_W - 64, VB_H - 58) +
    // Single-line heading ONLY (no eyebrow above, no subtitle below)
    `<g stroke="#8a6a42" stroke-width="1" opacity=".75"><line x1="112" y1="111" x2="365" y2="111"/><line x1="1235" y1="111" x2="1488" y2="111"/></g>` +
    T(VB_W / 2, 125, "Pathway to the 1991 World Cup", { a: "middle", f: SER, w: 700, s: 52, ls: 1.5, c: INK }) +
    // Serpentine dotted vermilion trail
    `<path d="${trailD}" fill="none" stroke="${VERM}" stroke-width="3.2" stroke-dasharray="1 11" stroke-linecap="round" opacity=".9"/>` +
    destHalo() +
    pieces +
    pieceDest() +
    destArrow() +
    `</svg>`
  );
}

// =============================================================================
// 3D Research Library Wall Poster (renders the exact same SVG onto CanvasTexture)
// =============================================================================
function createPosterCanvasTexture(garbage: { maps: Set<THREE.Texture> }): THREE.CanvasTexture {
  const W = 2048;
  const H = 1510;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Immediate warm parchment + walnut mat fallback so there is never a black frame
  ctx.fillStyle = "#2b211a";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#e9dcc0";
  ctx.fillRect(Math.round(W * 0.03), Math.round(H * 0.04), Math.round(W * 0.94), Math.round(H * 0.92));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  garbage.maps.add(tex);

  const svgStr = buildPathwayPosterSVG({ interactive: false });
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    tex.needsUpdate = true;
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
  };
  img.src = url;

  return tex;
}

export interface Pre1991Poster3DDeps {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  garbage: { maps: Set<THREE.Texture> };
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  toWorld: (u: number, v: number) => Pt;
  roomYaw: number;
  leftWallU: (v: number) => number;
  depth: number;
  /** GKH-191: mount on the shelves wall (interior plaster face u, centre v, centre height y), facing into the room. */
  shelvesWall?: { u: number; v: number; y: number };
}

export function mountPre1991Poster3D(deps: Pre1991Poster3DDeps): { spot: Pt } {
  const { group, pickables, garbage, trackGeo, trackMat, toWorld, roomYaw, leftWallU, depth } = deps;

  const POSTER_W = 2.42;
  const POSTER_H = 1.785;
  const POSTER_Y = 1.76;
  const bayStart = 7.05;
  const POSTER_V = Math.min(depth - POSTER_W / 2 - 0.28, Math.max(bayStart + POSTER_W / 2 + 0.28, (bayStart + depth) / 2));

  const v0 = POSTER_V - POSTER_W / 2;
  const v1 = POSTER_V + POSTER_W / 2;
  const u0 = leftWallU(v0);
  const uMid = leftWallU(POSTER_V);
  const u1 = leftWallU(v1);
  const wallAngle = Math.atan2(u1 - u0, v1 - v0);
  const posterYaw = Math.PI / 2 + wallAngle;

  const chordMid = (u0 + u1) / 2;
  const bulge = Math.max(0, uMid - chordMid);
  const mountU = chordMid + bulge + 0.022;

  const tex = createPosterCanvasTexture(garbage);

  const frameGroup = new THREE.Group();
  frameGroup.name = "pre1991-tournaments-frame";
  const walnutMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x4c301c }));
  const walnutDarkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x331f12 }));
  const brassMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xb89254 }));

  const frameT = 0.055;
  const frameD = 0.044;

  const backBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(POSTER_W + frameT * 2, POSTER_H + frameT * 2, 0.016)),
    walnutDarkMat,
  );
  backBoard.position.set(0, 0, 0.008);
  frameGroup.add(backBoard);

  const hBarGeo = trackGeo(new THREE.BoxGeometry(POSTER_W + frameT * 2, frameT, frameD));
  const vBarGeo = trackGeo(new THREE.BoxGeometry(frameT, POSTER_H, frameD));
  const topBar = new THREE.Mesh(hBarGeo, walnutMat);
  topBar.position.set(0, POSTER_H / 2 + frameT / 2, frameD / 2);
  const botBar = new THREE.Mesh(hBarGeo, walnutMat);
  botBar.position.set(0, -POSTER_H / 2 - frameT / 2, frameD / 2);
  const leftBar = new THREE.Mesh(vBarGeo, walnutMat);
  leftBar.position.set(-POSTER_W / 2 - frameT / 2, 0, frameD / 2);
  const rightBar = new THREE.Mesh(vBarGeo, walnutMat);
  rightBar.position.set(POSTER_W / 2 + frameT / 2, 0, frameD / 2);
  frameGroup.add(topBar, botBar, leftBar, rightBar);

  const brassW = 0.009;
  const bhGeo = trackGeo(new THREE.BoxGeometry(POSTER_W + brassW * 2, brassW, 0.008));
  const bvGeo = trackGeo(new THREE.BoxGeometry(brassW, POSTER_H, 0.008));
  for (const sy of [-1, 1]) {
    const b = new THREE.Mesh(bhGeo, brassMat);
    b.position.set(0, sy * (POSTER_H / 2 + brassW / 2), 0.028);
    frameGroup.add(b);
  }
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(bvGeo, brassMat);
    b.position.set(sx * (POSTER_W / 2 + brassW / 2), 0, 0.028);
    frameGroup.add(b);
  }

  const posterMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(POSTER_W, POSTER_H)),
    trackMat(new THREE.MeshBasicMaterial({ map: tex })),
  );
  posterMesh.position.set(0, 0, 0.024);
  posterMesh.userData = { exhibit: "pre1991" };
  posterMesh.name = "pre1991-tournaments-poster";
  frameGroup.add(posterMesh);
  pickables.push(posterMesh);

  if (deps.shelvesWall) {
    // GKH-191: Billy - put the Pathway to '91 on the right side of the bookshelf. Hung on the shelves wall to
    // the right (back-wall side) of the two-unit bookcase, at the same eye-level centre as the wall-mounted
    // Int'l Matches screen on the left, with a matching slim brass picture light above the frame.
    const sw = deps.shelvesWall;
    const brassLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xb89254 }));
    const frameTop = POSTER_H / 2 + frameT;
    // GKH-207: local +Z points into the room and z = 0 is the back of the backing board. Stand that back
    // 8 mm proud of the plaster face so the backing (0-16 mm), print (24 mm), brass fillet and walnut rails
    // are all cleanly separated from the wall and from each other (no coplanar faces).
    const WALL_GAP = 0.008;
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.018, 0.018)), brassLightMat);
    bar.position.set(0, frameTop + 0.11, 0.05);
    bar.name = "pre1991-poster-light";
    frameGroup.add(bar);
    // Support arms run from 6 mm inside the plaster (z = -(WALL_GAP + 0.006)) to the middle of the light bar,
    // so the picture light is visibly mounted to the wall instead of hovering in front of it.
    const armBack = -(WALL_GAP + 0.006);
    const armFront = 0.05;
    for (const sx of [-0.24, 0.24]) {
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.012, armFront - armBack)), brassLightMat);
      arm.position.set(sx, frameTop + 0.11, (armFront + armBack) / 2);
      arm.name = "pre1991-poster-light-arm";
      frameGroup.add(arm);
    }
    const wPos = toWorld(sw.u - WALL_GAP, sw.v);
    frameGroup.position.set(wPos.x, sw.y, wPos.z);
    frameGroup.rotation.y = roomYaw - Math.PI / 2; // local +Z (poster front) faces -u, into the room
    group.add(frameGroup);
    return { spot: toWorld(sw.u - 0.07, sw.v) };
  }

  const wPos = toWorld(mountU, POSTER_V);
  frameGroup.position.set(wPos.x, POSTER_Y, wPos.z);
  frameGroup.rotation.y = roomYaw + posterYaw;
  group.add(frameGroup);

  const spot = toWorld(mountU + 0.05, POSTER_V);
  return { spot };
}

/**
 * Spatial neighbour of a stop on the poster grid in direction (dx, dy) (screen axes, +y down).
 * Picks the closest stop that lies in that direction, preferring ones aligned with the current
 * row/column. Returns the same index when there is nothing further that way.
 */
function neighbourStop(index: number, dx: number, dy: number): number {
  const [cx, cy] = gridCenter(index);
  let best = index;
  let bestScore = Infinity;
  for (let i = 0; i < PRE1991_STOPS.length; i++) {
    if (i === index) continue;
    const [x, y] = gridCenter(i);
    const along = (x - cx) * dx + (y - cy) * dy;
    if (along <= 1) continue;
    const lateral = Math.abs((x - cx) * dy - (y - cy) * dx);
    // Must be mostly in the requested direction (within ~60 degrees).
    if (lateral > along * 1.8) continue;
    const score = along + lateral * 2;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

// =============================================================================
// Interactive Modal Overlay
// =============================================================================
let modal: Modal | null = null;
let selectStopFn: ((idx: number) => void) | null = null;

export function isPre1991OverlayOpen(): boolean {
  return modal?.isOpen() ?? false;
}

export function openPre1991Overlay(initialIndex = 0): void {
  if (!modal) return;
  const clamped = Math.max(0, Math.min(PRE1991_STOPS.length - 1, initialIndex));
  selectStopFn?.(clamped);
  modal.open();
}

export function mountPre1991Overlay(host: HTMLElement): void {
  if (modal) return;

  modal = makeModal(
    host,
    "pre1991",
    "Pathway to the 1991 World Cup",
    "23 verified international tournaments (1957–1991) on the road to China — click any archival piece to inspect.",
    "pre1991-overlay",
  );

  const layout = document.createElement("div");
  layout.className = "pre1991-layout";

  const mapWrap = document.createElement("div");
  mapWrap.className = "pre1991-poster-wrap";
  mapWrap.innerHTML = buildPathwayPosterSVG({ interactive: true, activeIdx: 0 });

  const detail = document.createElement("div");
  detail.className = "pre1991-detail";

  const stepMeta = document.createElement("div");
  stepMeta.className = "pre1991-step-meta";
  const titleEl = document.createElement("h3");
  titleEl.className = "pre1991-detail-title";
  const factsEl = document.createElement("dl");
  factsEl.className = "pre1991-facts";
  const sigEl = document.createElement("p");
  sigEl.className = "pre1991-significance";
  const gkEl = document.createElement("div");
  gkEl.className = "pre1991-gk-note";
  const successEl = document.createElement("div");
  successEl.className = "pre1991-enrich pre1991-success";
  const forwardEl = document.createElement("div");
  forwardEl.className = "pre1991-enrich pre1991-forward";
  const matchesEl = document.createElement("div");
  matchesEl.className = "pre1991-matches";
  const hintEl = document.createElement("div");
  hintEl.className = "pre1991-keys-hint";
  hintEl.textContent = "WASD or arrow keys move between tournaments on the board";

  const nav = document.createElement("div");
  nav.className = "pre1991-nav";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "pre1991-nav-btn";
  prevBtn.textContent = "← Previous";
  const counterEl = document.createElement("span");
  counterEl.className = "pre1991-counter";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "pre1991-nav-btn";
  nextBtn.textContent = "Next →";
  nav.append(prevBtn, counterEl, nextBtn);

  detail.append(stepMeta, titleEl, factsEl, sigEl, gkEl, successEl, forwardEl, nav, matchesEl, hintEl);
  layout.append(mapWrap, detail);
  modal.body.append(layout);

  let selectedIndex = 0;

  const stopGroups = Array.from(mapWrap.querySelectorAll<SVGGElement>(".pre1991-stop"));
  for (const g of stopGroups) {
    const idx = Number(g.dataset.idx);
    g.addEventListener("click", () => selectStop(idx, true));
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectStop(idx, true);
      }
    });
  }

  prevBtn.addEventListener("click", () => {
    selectStop((selectedIndex - 1 + PRE1991_STOPS.length) % PRE1991_STOPS.length, true);
  });
  nextBtn.addEventListener("click", () => {
    selectStop((selectedIndex + 1) % PRE1991_STOPS.length, true);
  });

  function addFact(label: string, value: string): void {
    const row = document.createElement("div");
    row.className = "pre1991-fact-row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    row.append(dt, dd);
    factsEl.append(row);
  }

  // Smoothly bring the selected tournament's info panel into view inside whichever
  // ancestor actually scrolls (the layout on desktop, the sheet/body on narrow screens).
  function scrollDetailIntoView(): void {
    requestAnimationFrame(() => {
      let scroller: HTMLElement | null = detail.parentElement;
      while (scroller) {
        const oy = getComputedStyle(scroller).overflowY;
        if ((oy === "auto" || oy === "scroll" || oy === "overlay") && scroller.scrollHeight > scroller.clientHeight + 2) break;
        scroller = scroller.parentElement;
      }
      if (!scroller) return;
      const pad = 16;
      const raw = detail.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - pad;
      const max = scroller.scrollHeight - scroller.clientHeight;
      const top = Math.max(0, Math.min(max, raw));
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      scroller.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
    });
  }

  // userInitiated is only true for real selections (poster click/keyboard, Previous/Next,
  // arrow keys) so opening the modal never auto-scrolls.
  function selectStop(idx: number, userInitiated = false): void {
    selectedIndex = idx;
    const stop = PRE1991_STOPS[idx];

    stopGroups.forEach((g, i) => {
      const active = i === idx;
      g.classList.toggle("is-active", active);
      g.setAttribute("aria-pressed", active ? "true" : "false");
    });

    stepMeta.textContent = `STOP ${stop.num} OF ${PRE1991_STOPS.length} · ${stop.year}`;
    titleEl.textContent = stop.officialName;

    factsEl.replaceChildren();
    addFact("Host", stop.host);
    addFact("Dates", stop.dates);
    addFact("Field", stop.teams);
    addFact("Champion", stop.champion);
    if (stop.runnerUp) addFact("Runner-up", stop.runnerUp);

    sigEl.textContent = stop.significance;

    if (stop.goalkeeperNote) {
      gkEl.hidden = false;
      gkEl.innerHTML = "";
      const k = document.createElement("strong");
      k.textContent = "In Goal: ";
      gkEl.append(k, document.createTextNode(stop.goalkeeperNote));
    } else {
      gkEl.hidden = true;
      gkEl.textContent = "";
    }

    counterEl.textContent = `${idx + 1} / ${PRE1991_STOPS.length}`;

    const extra = PATHWAY_ENRICHMENT[stop.id];
    const fillNote = (el: HTMLElement, label: string, text?: string) => {
      el.replaceChildren();
      if (!text) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      const h = document.createElement("strong");
      h.className = "pre1991-enrich-label";
      h.textContent = label;
      const p = document.createElement("p");
      p.textContent = text;
      el.append(h, p);
    };
    fillNote(successEl, "Tournament Success", extra?.success);
    fillNote(forwardEl, "Road to 1991", extra?.forward);

    matchesEl.replaceChildren();
    if (extra?.matches?.length) {
      matchesEl.hidden = false;
      const h = document.createElement("h4");
      h.className = "pre1991-matches-title";
      h.textContent = "Match Results";
      matchesEl.append(h);
      for (const group of extra.matches) {
        const g = document.createElement("div");
        g.className = "pre1991-match-group";
        const gl = document.createElement("div");
        gl.className = "pre1991-match-group-label";
        gl.textContent = group.label;
        const ul = document.createElement("ul");
        for (const line of group.games) {
          const li = document.createElement("li");
          li.textContent = line;
          ul.append(li);
        }
        g.append(gl, ul);
        matchesEl.append(g);
      }
      if (extra.matchesNote) {
        const n = document.createElement("p");
        n.className = "pre1991-matches-note";
        n.textContent = extra.matchesNote;
        matchesEl.append(n);
      }
    } else {
      matchesEl.hidden = true;
    }

    if (userInitiated) scrollDetailIntoView();
  }

  selectStopFn = selectStop;
  selectStop(0);

  // WASD navigates the board (Billy t1090u): A/D step to the stop on the left/right of the
  // current one, W/S step to the stop above/below it, following the serpentine poster layout.
  // Arrow keys keep their previous/next behaviour (Left/Right) and also move up/down.
  window.addEventListener(
    "keydown",
    (e) => {
      if (!modal?.isOpen()) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      let next: number | null = null;
      if (k === "ArrowRight") next = (selectedIndex + 1) % PRE1991_STOPS.length;
      else if (k === "ArrowLeft") next = (selectedIndex - 1 + PRE1991_STOPS.length) % PRE1991_STOPS.length;
      else if (k === "d") next = neighbourStop(selectedIndex, 1, 0);
      else if (k === "a") next = neighbourStop(selectedIndex, -1, 0);
      else if (k === "s" || k === "ArrowDown") next = neighbourStop(selectedIndex, 0, 1);
      else if (k === "w" || k === "ArrowUp") next = neighbourStop(selectedIndex, 0, -1);
      else return;
      e.preventDefault();
      e.stopPropagation();
      if (next !== null && next !== selectedIndex) selectStop(next, true);
    },
    true,
  );
}
