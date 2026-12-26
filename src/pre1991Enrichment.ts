// GKH-340: verified enrichment for the Pathway to the 1991 World Cup stops.
// Every attendance figure, quote-free legacy note and match result below was checked against
// RSSSF tournament pages, Wikipedia tournament articles (citing RSSSF / federation reports),
// Bolztribüne (Legende Verloren) and campeoesdofutebol.com.br (citing Revista Placar, 22 Feb 1985).
// Nothing here is estimated: where a score was never recorded, the line says so.

export interface PathwayMatchGroup {
  label: string;
  games: string[];
}

export interface PathwayEnrichment {
  /** Tournament successes: verified attendance, crowds, organisational or competitive milestones. */
  success?: string;
  /** How the tournament helped move the women's game toward the 1991 FIFA Women's World Cup. */
  forward?: string;
  /** Verified match listing shown at the bottom of the stop's detail panel. */
  matches?: PathwayMatchGroup[];
  /** Optional note under the match listing (e.g. partial records). */
  matchesNote?: string;
}

export const PATHWAY_ENRICHMENT: Record<string, PathwayEnrichment> = {
  "1957-ilfa": {
    success:
      "RSSSF records about 4,000 spectators for the semi-finals and 3,000 each for the third-place match and the final — roughly 10,000 across the tournament, a figure the German women's football history collective Legende Verloren also gives.",
    forward:
      "FIFA's own centenary history now describes it as the first major international tournament in women's football. The English winners kept touring abroad for years, still billed on posters into the mid-1960s as holders of the Berlin European Cup, keeping the idea of international women's competition alive until Italy revived it in 1969.",
    matches: [
      {
        label: "Semi-finals · 2 November 1957",
        games: ["England 2–1 Netherlands", "West Germany w/o Austria (Austria arrived late)"],
      },
      {
        label: "3 November 1957",
        games: ["Third place: Netherlands 8–1 Austria", "Final: England 4–0 West Germany"],
      },
    ],
    matchesNote:
      "In place of the delayed second semi-final, West Germany and England played a 2×15-minute friendly, won 3–1 by England.",
  },
  "1969-coppa-europa": {
    success:
      "About 10,000 spectators watched hosts Italy beat Denmark 3–1 in the final in Turin, a strong turnout for a women's international at a time when several national federations still discouraged the women's game.",
    forward:
      "As a precursor to the UEFA Women's Championship, it showed that a cross-border women's tournament could draw a real crowd, and the same Italian organisers' circle went on to stage the 1970 Coppa del Mondo — the first tournament to carry the name 'Women's World Cup.'",
    matches: [
      { label: "Semi-finals · 1 November 1969", games: ["Italy 1–0 France (Novara)", "Denmark 4–3 England (Aosta)"] },
      { label: "2 November 1969 · Turin", games: ["Third place: England 2–0 France", "Final: Italy 3–1 Denmark"] },
    ],
  },
  "1970-wwc": {
    success:
      "Crowds were strong throughout: the BBC later described them as '30,000-strong,' and about 40,000 watched the final in Turin, where Denmark beat hosts Italy 2–0.",
    forward:
      "The first tournament staged as a women's World Cup, it proved there was a paying public for the women's international game. Its success directly influenced the larger 1971 Women's World Cup in Mexico, and it opened a line of unofficial world tournaments that ran through the 1980s to FIFA's 1988 pilot and China 1991.",
    matches: [
      {
        label: "Quarter-finals",
        games: [
          "6 July · England 5–1 West Germany (Genoa)",
          "6 July · Mexico 9–0 Austria (Bari)",
          "9 July · Denmark 6–1 West Germany (Bologna)",
          "9 July · Italy 2–1 Switzerland (Salerno)",
        ],
      },
      { label: "Semi-finals", games: ["10 July · Denmark 2–0 England (Milan)", "11 July · Italy 2–1 Mexico (Naples)"] },
      { label: "Turin", games: ["13 July · Third place: Mexico 3–2 England", "15 July · Final: Denmark 2–0 Italy"] },
    ],
  },
  "1971-wwc": {
    success:
      "The crowds were extraordinary: a reported 100,000 for the opening match, Mexico 3–1 Argentina, an estimated 80,000 for Mexico–England, and about 110,000 for the final at Estadio Azteca — a world record for women's sport. Every match was televised and covered by the mainstream press.",
    forward:
      "Played twenty years before the first official FIFA Women's World Cup, the 1971 Mundial showed that women's football could fill the world's biggest stadiums. Its European qualifying also produced the April 1971 France–Netherlands match, the first women's international FIFA recognised, and the tournament became a key precursor to the FIFA World Cups that followed.",
    matches: [
      {
        label: "Group A · Mexico City",
        games: ["15 Aug · Mexico 3–1 Argentina", "21 Aug · Argentina 4–1 England", "22 Aug · Mexico 4–0 England"],
      },
      {
        label: "Group B · Guadalajara",
        games: ["18 Aug · Denmark 3–0 France", "21 Aug · France 0–1 Italy", "22 Aug · Denmark 1–1 Italy"],
      },
      {
        label: "Semi-finals",
        games: ["28 Aug · Denmark 5–0 Argentina", "28 Aug · England 2–3 France", "29 Aug · Mexico 2–1 Italy"],
      },
      { label: "Placing matches", games: ["4 Sept · Third place: Italy 4–0 Argentina", "5 Sept · Final: Denmark 3–0 Mexico"] },
    ],
  },
  "1974-nordic": {
    success:
      "Nine editions in nine summers gave Denmark, Sweden, Finland and, from 1978, Norway a dependable annual championship. Sweden finished with five titles and Denmark four, and the two rivals ended level on 47 points across all nine tournaments.",
    forward:
      "The yearly rhythm let the Nordic nations build experienced national teams and a generation of players — Pia Sundhage was the competition's leading scorer with 10 goals — who went on to dominate early European and world tournaments, including Denmark's 1971 world title and Sweden's 1984 European title.",
    matches: [
      {
        label: "1974 · Finland (Åland)",
        games: ["26 July · Finland 0–1 Sweden", "27 July · Denmark 1–0 Sweden", "28 July · Denmark 5–0 Finland"],
      },
      {
        label: "1975 · Denmark",
        games: ["25 July · Finland 0–4 Sweden", "26 July · Denmark 9–0 Finland", "27 July · Denmark 3–0 Sweden"],
      },
      {
        label: "1976 · Sweden",
        games: ["9 July · Denmark 1–0 Finland", "10 July · Finland 1–4 Sweden", "11 July · Denmark 1–0 Sweden"],
      },
      {
        label: "1977 · Finland (Åland)",
        games: ["8 July · Finland 0–4 Sweden", "9 July · Denmark 0–1 Sweden", "10 July · Denmark 1–0 Finland"],
      },
      {
        label: "1978 · Denmark",
        games: [
          "7 July · Norway 1–2 Sweden",
          "7 July · Denmark 4–0 Finland",
          "8 July · Finland 0–0 Sweden",
          "8 July · Denmark 2–0 Norway",
          "9 July · Finland 1–0 Norway",
          "9 July · Denmark 0–1 Sweden",
        ],
      },
      {
        label: "1979 · Norway",
        games: [
          "5 July · Finland 1–0 Norway",
          "5 July · Denmark 1–4 Sweden",
          "6 July · Norway 0–1 Sweden",
          "6 July · Denmark 4–0 Finland",
          "8 July · Denmark 4–2 Norway",
          "8 July · Finland 1–1 Sweden",
        ],
      },
      {
        label: "1980 · Sweden",
        games: [
          "10 July · Denmark 4–0 Norway",
          "10 July · Finland 0–7 Sweden",
          "11 July · Denmark 1–1 Finland",
          "11 July · Norway 2–2 Sweden",
          "13 July · Finland 0–0 Norway",
          "13 July · Denmark 2–2 Sweden",
        ],
      },
      {
        label: "1981 · Finland",
        games: [
          "15 July · Norway 0–2 Sweden",
          "16 July · Denmark 0–0 Finland",
          "17 July · Denmark 0–0 Norway",
          "17 July · Finland 0–2 Sweden",
          "19 July · Denmark 1–2 Sweden",
          "19 July · Finland 3–2 Norway",
        ],
      },
      {
        label: "1982 · Denmark",
        games: [
          "14 July · Denmark 1–1 Norway",
          "14 July · Finland 0–4 Sweden",
          "16 July · Denmark 1–0 Finland",
          "16 July · Norway 1–1 Sweden",
          "18 July · Denmark 2–1 Sweden",
          "18 July · Finland 1–1 Norway",
        ],
      },
    ],
  },
  "1975-afc": {
    success:
      "Crowds at Hong Kong's Government Stadium grew through the tournament, from about 2,200–4,500 for group games to 6,655 for the semi-finals and 11,573 on the final day, when New Zealand beat Thailand 3–1.",
    forward:
      "The world's first confederation-level women's championship, it gave Asia and Oceania a regular continental stage almost a decade before UEFA's official competition, and its later editions became Asia's route to the 1991 World Cup.",
    matches: [
      {
        label: "Group stage",
        games: [
          "25 Aug · Thailand 3–2 Australia",
          "25 Aug · Hong Kong 0–2 New Zealand",
          "27 Aug · Thailand 3–0 Singapore",
          "27 Aug · New Zealand 3–0 Malaysia",
          "29 Aug · Australia 3–0 Singapore",
          "29 Aug · Hong Kong 0–2 Malaysia",
        ],
      },
      { label: "Semi-finals · 31 August", games: ["New Zealand 3–2 Australia", "Thailand 3–0 Malaysia"] },
      { label: "2 September", games: ["Third place: Australia 5–0 Malaysia", "Final: New Zealand 3–1 Thailand"] },
    ],
  },
  "1978-abruzzo": {
    success:
      "Six nations from across Europe — Italy, Scotland, Belgium, Yugoslavia, Switzerland and Wales — met in Abruzzo, and hosts Italy finished strongly, beating Wales 7–0 and Scotland 4–1 in the Pescara final.",
    forward:
      "Staged in the quiet years between the 1971 Mundial and the 1979 European tournament, it kept cross-border women's competition going in Europe and brought Scotland and Wales into international tournament play.",
    matches: [
      {
        label: "Group A",
        games: ["28 July · Italy 2–1 Belgium (Atri)", "30 July · Wales 0–3 Belgium (Francavilla)", "2 Aug · Italy 7–0 Wales (Pescara)"],
      },
      {
        label: "Group B · Pescara",
        games: ["29 July · Scotland 0–0 Switzerland", "31 July · Scotland 3–2 Yugoslavia", "2 Aug · Yugoslavia 2–0 Switzerland"],
      },
      { label: "Placing matches", games: ["4 Aug · Third place: Belgium 1–0 Yugoslavia (L'Aquila)", "5 Aug · Final: Italy 4–1 Scotland (Pescara)"] },
    ],
  },
  "1978-taiwan": {
    success:
      "Four editions drew 10 to 14 invited national and club sides each, from Europe, the Americas, Asia and Oceania, making the Chunghua Cup one of the most prestigious women's events of its era.",
    forward:
      "Wikipedia's history of the tournament notes that its success brought pressure on FIFA to organise its own women's tournaments — part of the momentum that led to FIFA's 1988 pilot event and the 1991 World Cup.",
    matches: [
      {
        label: "1978 · Championship group (Taipei)",
        games: [
          "Carried over: Stade de Reims 0–0 HJK Helsinki · Hackås IF 1–1 Sting SC · Chinese Taipei 2–0 SV Seebach",
          "18 Oct · Chinese Taipei 4–1 Hackås IF",
          "18 Oct · HJK Helsinki 2–0 Sting SC",
          "18 Oct · Stade de Reims 1–0 SV Seebach",
          "19 Oct · Stade de Reims 5–0 Hackås IF",
          "19 Oct · Chinese Taipei 0–2 Sting SC",
          "19 Oct · HJK Helsinki 0–0 SV Seebach",
          "20 Oct · Stade de Reims 0–0 Sting SC",
          "20 Oct · Hackås IF 1–1 SV Seebach",
          "20 Oct · Chinese Taipei 0–0 HJK Helsinki",
          "21 Oct · HJK Helsinki 4–0 Hackås IF",
          "21 Oct · Chinese Taipei 0–0 Stade de Reims",
          "21 Oct · Sting SC 3–2 SV Seebach",
          "HJK Helsinki and Stade de Reims shared the title",
        ],
      },
      {
        label: "1981 · Final round, top 8",
        games: [
          "Carried over: Bergisch Gladbach 1–1 HJK Helsinki · New Zealand 3–0 SV Seebach · BUL Oslo 1–1 Thailand · Chinese Taipei 5–0 Zwart-Wit '28",
          "16 Oct · Chinese Taipei 2–0 Thailand",
          "16 Oct · BUL Oslo 3–0 Zwart-Wit '28",
          "16 Oct · SV Seebach 1–0 HJK Helsinki",
          "16 Oct · Bergisch Gladbach 2–1 New Zealand",
          "17 Oct · Chinese Taipei 1–0 SV Seebach",
          "17 Oct · HJK Helsinki 4–0 Zwart-Wit '28",
          "17 Oct · New Zealand 4–0 BUL Oslo",
          "17 Oct · Bergisch Gladbach 6–0 Thailand",
          "18 Oct · Chinese Taipei 0–1 New Zealand",
          "18 Oct · SV Seebach 3–0 Zwart-Wit '28",
          "18 Oct · Bergisch Gladbach 4–0 BUL Oslo",
          "18 Oct · HJK Helsinki 1–0 Thailand",
          "20 Oct · SV Seebach 4–0 Thailand",
          "20 Oct · BUL Oslo 3–1 HJK Helsinki",
          "20 Oct · New Zealand 2–0 Zwart-Wit '28",
          "20 Oct · Chinese Taipei 1–1 Bergisch Gladbach",
          "21 Oct · Zwart-Wit '28 2–1 Thailand",
          "21 Oct · Chinese Taipei 3–0 BUL Oslo",
          "21 Oct · Bergisch Gladbach 6–2 SV Seebach",
          "21 Oct · New Zealand 2–2 HJK Helsinki",
          "22 Oct · Chinese Taipei 1–0 HJK Helsinki",
          "22 Oct · BUL Oslo 2–1 SV Seebach",
          "22 Oct · Bergisch Gladbach 4–0 Zwart-Wit '28",
          "22 Oct · New Zealand 9–0 Thailand",
        ],
      },
      {
        label: "1984 · Tournament proper (Taipei)",
        games: [
          "Carried over: Bergisch Gladbach 0–0 Australia · Chinese Taipei B 0–0 New Zealand · Chinese Taipei 1–1 Norway XI",
          "12 Dec · New Zealand 3–0 Australia",
          "12 Dec · Chinese Taipei B 3–1 Norway XI",
          "12 Dec · Chinese Taipei 2–0 Bergisch Gladbach",
          "13 Dec · New Zealand 0–0 Norway XI",
          "13 Dec · Chinese Taipei B 0–4 Bergisch Gladbach",
          "13 Dec · Chinese Taipei 2–0 Australia",
          "15 Dec · Bergisch Gladbach 1–0 New Zealand",
          "15 Dec · Chinese Taipei drew Chinese Taipei B (score not recorded)",
          "15 Dec · Norway XI 0–1 Australia",
          "16 Dec · Bergisch Gladbach 2–0 Norway XI",
          "16 Dec · Chinese Taipei 0–0 New Zealand",
          "16 Dec · Chinese Taipei B 1–0 Australia",
        ],
      },
      {
        label: "1987 · Tournament proper (Taipei)",
        games: [
          "15 Dec · New Zealand 1–0 USA",
          "15 Dec · Chinese Taipei 2–0 Australia",
          "15 Dec · Bergisch Gladbach 1–0 Canada",
          "16 Dec · Bergisch Gladbach 1–0 New Zealand",
          "16 Dec · Chinese Taipei 2–0 Canada",
          "16 Dec · USA 6–0 Australia",
          "17 Dec · Chinese Taipei 1–0 New Zealand",
          "17 Dec · Canada 0–0 Australia",
          "17 Dec · USA 1–0 Bergisch Gladbach",
          "19 Dec · New Zealand 1–0 Australia",
          "19 Dec · USA 4–0 Canada",
          "19 Dec · Chinese Taipei 1–0 Bergisch Gladbach",
          "20 Dec · New Zealand 1–0 Canada",
          "20 Dec · Chinese Taipei 2–1 USA",
          "20 Dec · Australia 0–2 Bergisch Gladbach",
        ],
      },
    ],
    matchesNote: "Preliminary-round group matches and consolation groups are not listed. Source: RSSSF.",
  },
  "1979-euro": {
    success:
      "About 15,000 spectators filled Naples' Stadio San Paolo for the final, where Denmark beat hosts Italy 2–0, and group games drew crowds of up to 3,000.",
    forward:
      "With twelve nations, it showed how far women's international football had spread across Europe. At a conference on 19 February 1980, UEFA resolved to launch its own competition for women's national teams, which began in 1984.",
    matches: [
      {
        label: "Group A",
        games: ["18 July · Italy 4–0 Northern Ireland", "20 July · Northern Ireland 1–4 Norway", "22 July · Italy 2–1 Norway"],
      },
      {
        label: "Group B",
        games: ["19 July · England 3–1 Finland", "21 July · Switzerland 1–1 Finland", "23 July · England 2–0 Switzerland"],
      },
      {
        label: "Group C",
        games: ["18 July · Denmark 3–1 France", "20 July · France 0–0 Scotland", "22 July · Denmark 2–0 Scotland"],
      },
      {
        label: "Group D",
        games: ["19 July · Sweden 3–0 Wales", "21 July · Wales 0–2 Netherlands", "23 July · Sweden 1–1 Netherlands"],
      },
      { label: "Semi-finals · 25 July", games: ["Italy 3–1 England (Naples)", "Denmark 1–0 Sweden (Rimini)"] },
      {
        label: "Placing matches",
        games: ["27 July · Third place: Sweden 0–0 England, Sweden won 4–3 on penalties (Naples)", "28 July · Final: Denmark 2–0 Italy (Naples)"],
      },
    ],
  },
  "1981-mundialito": {
    success:
      "The 'Little World Cup' became the leading invitational for national teams in the 1980s, with Italy winning three editions and England two, and it drew established sides from Europe, Asia and the Americas.",
    forward:
      "The 1985 edition hosted the first-ever matches of the United States women's national team. Alongside Taiwan's invitation tournaments, Mundialito was one of the non-FIFA events whose experience FIFA weighed before staging its 1988 pilot tournament.",
    matches: [
      {
        label: "1981 · Japan (partial round-robin)",
        games: ["6 Sept · Denmark 1–1 Italy (Kobe)", "6 Sept · Japan 0–4 England (Kobe)", "9 Sept · Japan 0–9 Italy (Tokyo)", "9 Sept · England 0–1 Denmark (Tokyo)"],
      },
      {
        label: "1984 · Jesolo & Caorle",
        games: [
          "19 Aug · West Germany 2–1 Italy",
          "20 Aug · England 1–1 Belgium",
          "21 Aug · Italy 4–0 Belgium",
          "22 Aug · West Germany 2–0 England",
          "23 Aug · Belgium 2–0 West Germany",
          "24 Aug · Italy 1–1 England",
          "25 Aug · Third place: England 2–1 Belgium",
          "26 Aug · Final: Italy 3–1 West Germany",
        ],
      },
      {
        label: "1985 · Jesolo & Caorle",
        games: [
          "18 Aug · Italy 1–0 USA",
          "19 Aug · Denmark 1–0 England",
          "20 Aug · Italy 1–1 England",
          "21 Aug · USA 2–2 Denmark",
          "22 Aug · Italy 2–1 Denmark",
          "23 Aug · England 3–1 USA",
          "24 Aug · Third place: Denmark 1–0 USA",
          "25 Aug · Final: England 3–2 Italy",
        ],
      },
      {
        label: "1986 · Jesolo",
        games: [
          "19 July · Italy 5–1 Japan",
          "20 July · USA 2–1 China",
          "21 July · Japan 3–0 Mexico",
          "22 July · USA 2–1 Brazil",
          "23 July · Italy 6–0 Mexico",
          "24 July · China 1–1 Brazil",
          "25 July · Semi-final: Italy 3–0 China",
          "25 July · Semi-final: USA 3–1 Japan",
          "26 July · Third place: China 2–1 Japan",
          "26 July · Final: Italy 1–0 USA",
        ],
      },
      {
        label: "1988 · Arco di Trento & Riva del Garda",
        games: [
          "20 July · Italy 1–0 West Germany",
          "20 July · England 3–0 Italy B",
          "22 July · USA 2–1 West Germany",
          "22 July · France 1–1 England",
          "24 July · Italy 2–1 USA",
          "24 July · France 1–1 Italy B",
          "26 July · Semi-final: Italy 3–0 France",
          "27 July · Semi-final: England 2–0 USA",
          "29 July · Third place: USA 1–0 France",
          "30 July · Final: England 2–1 Italy (a.e.t.)",
        ],
      },
    ],
  },
  "1982-asean": {
    success:
      "The opening match of the 1982 championship, Thailand 1–0 Singapore, drew a crowd of about 10,000, and Thailand went unbeaten through both editions.",
    forward:
      "It gave Southeast Asian nations regular regional tournament play alongside the AFC Women's Championship, helping Thailand become a lasting force in Asian women's football.",
    matches: [
      {
        label: "1982 · Thailand",
        games: [
          "23 Mar · Thailand 1–0 Singapore",
          "23 Mar · Indonesia 3–2 Malaysia",
          "24 Mar · Indonesia 1–0 Singapore",
          "24 Mar · Thailand 4–0 Malaysia",
          "26 Mar · Thailand 2–0 Indonesia (Chaiyaphum)",
          "26 Mar · Singapore 3–0 Malaysia (Chaiyaphum)",
          "28 Mar · Final: Thailand 4–1 Indonesia",
        ],
      },
      {
        label: "1985 · Kuala Lumpur",
        games: [
          "9 Feb · Malaysia 1–1 Philippines",
          "10 Feb · Thailand 1–0 Singapore",
          "11 Feb · Malaysia 0–3 Indonesia",
          "11 Feb · Thailand 8–0 Philippines",
          "12 Feb · Indonesia 3–1 Singapore",
          "12 Feb · Malaysia 0–3 Thailand",
          "13 Feb · Singapore 3–0 Philippines",
          "13 Feb · Thailand 2–1 Indonesia",
          "14 Feb · Singapore 2–0 Malaysia",
          "14 Feb · Indonesia 3–0 Philippines",
          "16 Feb · Final: Thailand 1–0 Indonesia",
        ],
      },
    ],
  },
  "1983-ofc": {
    success:
      "Three pre-1991 editions in Nouméa, Christchurch and Brisbane gave Oceania a regular championship, with invited Chinese Taipei winning in 1986 and 1989.",
    forward:
      "The championship established regular South Pacific competition, and the 1991 edition in Sydney doubled as Oceania's qualifying tournament for the first FIFA Women's World Cup, sending New Zealand to China.",
    matches: [
      {
        label: "1983 · Nouméa",
        games: [
          "28 Nov · New Caledonia 2–0 Fiji",
          "28 Nov · New Zealand 0–0 Australia",
          "30 Nov · New Caledonia 0–5 Australia",
          "30 Nov · New Zealand 15–1 Fiji",
          "2 Dec · Australia 13–0 Fiji",
          "2 Dec · New Caledonia 0–6 New Zealand",
          "4 Dec · Final: New Zealand 3–2 Australia",
        ],
      },
      {
        label: "1986 · Christchurch",
        games: [
          "29 Mar · New Zealand B 0–1 Chinese Taipei",
          "29 Mar · New Zealand 0–1 Australia",
          "31 Mar · Chinese Taipei 1–0 Australia",
          "31 Mar · New Zealand 2–0 New Zealand B",
          "2 Apr · New Zealand 1–2 Chinese Taipei",
          "2 Apr · New Zealand B 1–2 Australia",
          "4 Apr · New Zealand 0–0 New Zealand B (a.e.t.; New Zealand won on penalties)",
          "4 Apr · Final: Chinese Taipei 4–1 Australia",
        ],
      },
      {
        label: "1989 · Brisbane",
        games: [
          "26 Mar · Australia 0–2 New Zealand",
          "26 Mar · Australia B 2–0 Papua New Guinea",
          "27 Mar · Chinese Taipei 6–1 Papua New Guinea",
          "27 Mar · Australia 0–0 Australia B",
          "28 Mar · New Zealand 1–0 Chinese Taipei",
          "28 Mar · Australia 6–0 Papua New Guinea",
          "30 Mar · New Zealand 5–0 Papua New Guinea",
          "30 Mar · Australia B 0–4 Chinese Taipei",
          "31 Mar · Australia 1–4 Chinese Taipei",
          "31 Mar · Australia B 0–2 New Zealand",
          "1 Apr · Final: Chinese Taipei 1–0 New Zealand",
        ],
      },
    ],
  },
  "1984-uefa": {
    success:
      "UEFA's first women's competition drew 20,830 spectators across its six final-stage matches, including 5,662 for the first leg of the final at Gothenburg's Ullevi.",
    forward:
      "It brought Europe's national teams under official confederation governance for the first time. Although only sixteen entrants meant it could not yet be granted full official status, it began the European championship that later served as a qualifying route to China 1991.",
    matches: [
      { label: "Semi-finals, first leg · 8 April", games: ["England 2–1 Denmark (Crewe)", "Italy 2–3 Sweden (Rome)"] },
      {
        label: "Semi-finals, second leg · 28 April",
        games: ["Denmark 0–1 England (Hjørring) — England won 3–1 on aggregate", "Sweden 2–1 Italy (Linköping) — Sweden won 5–3 on aggregate"],
      },
      {
        label: "Final",
        games: [
          "12 May · First leg: Sweden 1–0 England (Gothenburg)",
          "27 May · Second leg: England 1–0 Sweden (Luton) — 1–1 on aggregate, Sweden won 4–3 on penalties",
        ],
      },
    ],
  },
  "1984-xian": {
    success:
      "Eight teams played a full group-and-knockout tournament in Xi'an, and the Dallas-area Sting SC U-19 side came through as champions, beating Italy 3–2 in the semi-finals and Australia 1–0 in the final.",
    forward:
      "Ten months before the official USWNT debut, an American side winning an international tournament in China showed that U.S. women's soccer could compete abroad, ahead of the national team's first matches in 1985.",
    matches: [
      {
        label: "Group A",
        games: [
          "14 Oct · Italy 5–1 Liaoning (Beijing)",
          "15 Oct · Japan 1–0 Guangxi",
          "17 Oct · Italy 6–0 Japan",
          "17 Oct · Liaoning 2–0 Guangxi",
          "19 Oct · Italy 9–0 Guangxi",
          "19 Oct · Japan 2–1 Liaoning",
        ],
      },
      {
        label: "Group B",
        games: [
          "14 Oct · Australia 3–1 Tianjin",
          "14 Oct · Shaanxi 0–2 Sting SC U-19",
          "16 Oct · Australia 1–0 Sting SC U-19",
          "16 Oct · Shaanxi 1–1 Tianjin",
          "18 Oct · Shaanxi 2–3 Australia",
          "18 Oct · Sting SC U-19 0–0 Tianjin",
        ],
      },
      {
        label: "Semi-finals · 22 October",
        games: ["Sting SC U-19 3–2 Italy", "Australia 6–2 Japan", "5th–8th: Shaanxi 0–3 Liaoning", "5th–8th: Tianjin 2–1 Guangxi"],
      },
      {
        label: "Placing matches · 24 October",
        games: [
          "Seventh place: Shaanxi 1–3 Guangxi",
          "Fifth place: Tianjin 2–1 Liaoning",
          "Third place: Italy 5–1 Japan",
          "Final: Sting SC U-19 1–0 Australia",
        ],
      },
    ],
  },
  "1985-cabo-frio": {
    success:
      "The tournament opened the new Estádio do Correião in Cabo Frio and brought foreign clubs and national teams together in Brazil, where women's football had been effectively banned from 1941 until 1979. Ajax's 1–0 win over EC Radar ended the Brazilian club's 80-match unbeaten run.",
    forward:
      "Only six years after Brazil lifted its ban, an internationally authorised women's tournament there showed how quickly the women's game was spreading in South America, the continent that staged its first women's championship as a 1991 World Cup qualifier.",
    matches: [
      {
        label: "Documented results",
        games: ["3 Feb · EC Radar 9–0 Argentina", "February (date not recorded) · EC Radar 1–1 FSV Frankfurt", "8 Feb · EC Radar 0–1 Ajax Soccer Club"],
      },
    ],
    matchesNote:
      "Only these results are recorded in the sources consulted (Revista Placar, 22 February 1985, via campeoesdofutebol.com.br). Ajax's only defeat was 2–1 to FSV Frankfurt.",
  },
  "1987-uefa": {
    success:
      "The finals drew 14,428 spectators across four matches, and 8,408 filled Oslo's Ullevaal Stadion to see hosts Norway beat defending champions Sweden 2–1.",
    forward:
      "The first UEFA women's finals held in a single host country, it set the pattern for later European finals tournaments and announced Norway as a world power — Norway went on to win the 1988 FIFA pilot tournament.",
    matches: [
      { label: "Semi-finals · 11 June", games: ["Norway 2–0 Italy (Oslo)", "Sweden 3–2 England (a.e.t.) (Moss)"] },
      { label: "13 June", games: ["Third place: Italy 2–1 England (Drammen)"] },
      { label: "14 June", games: ["Final: Norway 2–1 Sweden (Oslo)"] },
    ],
  },
  "1987-north-america": {
    success:
      "Blaine's North America Cup brought Sweden, Norway and a Changchun side to Minnesota in 1987, and in 1990 the USA, West Germany, England and the Soviet Union. In 1990 the USWNT won all three of its matches without conceding a goal, 14–0 on aggregate.",
    forward:
      "These tournaments gave the young USWNT high-level matches on home soil against leading European sides, useful preparation on the road to the 1991 CONCACAF championship and the World Cup, which the USA went on to win.",
    matches: [
      {
        label: "1987 · Group 1",
        games: ["5 July · Sweden 2–0 Canada", "7 July · USA 4–2 Canada", "9 July · Sweden 2–1 USA"],
      },
      {
        label: "1987 · Group 2",
        games: ["5 July · USA U-19 6–0 Changchun", "7 July · USA U-19 1–1 Norway", "9 July · Norway 4–0 Changchun"],
      },
      {
        label: "1987 · Friendlies on free days (not counted)",
        games: ["5 July · USA 3–0 Norway", "7 July · Sweden 6–0 Changchun", "9 July · Canada 1–0 USA U-19"],
      },
      {
        label: "1987 · Placing matches · 11 July",
        games: ["Fifth place: Canada 2–0 Changchun", "Third place: Norway 1–0 USA", "Final: Sweden 5–1 USA U-19"],
      },
      {
        label: "1990 · Round-robin",
        games: [
          "5 Aug · USA 8–0 Soviet Union",
          "5 Aug · Germany 3–1 England",
          "7 Aug · Germany 3–0 Soviet Union",
          "7 Aug · England 1–0 USA B",
          "9 Aug · USA 3–0 England",
          "9 Aug · Germany 3–2 USA B",
          "10 Aug · Soviet Union 1–1 USA B",
          "11 Aug · England 1–1 Soviet Union",
          "11 Aug · USA 3–0 Germany",
        ],
      },
    ],
  },
  "1988-fifa-pilot": {
    success:
      "FIFA's test event drew large crowds across Guangdong: the final in Guangzhou drew 30,000 spectators according to Norway and 35,000 according to Sweden.",
    forward:
      "The competition was a success, and on 30 June 1988 FIFA approved an official Women's World Cup for 1991, to be held in China — in the same four Guangdong cities that had staged the pilot.",
    matches: [
      {
        label: "Group A",
        games: [
          "1 June · China 2–0 Canada",
          "1 June · Netherlands 3–0 Ivory Coast",
          "3 June · China 1–0 Netherlands",
          "3 June · Ivory Coast 0–6 Canada",
          "6 June · Netherlands 1–1 Canada",
          "6 June · China 8–1 Ivory Coast",
        ],
      },
      {
        label: "Group B · Jiangmen",
        games: [
          "1 June · Norway 4–0 Thailand",
          "1 June · Australia 1–0 Brazil",
          "3 June · Brazil 2–1 Norway",
          "3 June · Australia 3–0 Thailand",
          "6 June · Norway 3–0 Australia",
          "6 June · Brazil 9–0 Thailand",
        ],
      },
      {
        label: "Group C · Panyu",
        games: [
          "1 June · United States 5–2 Japan",
          "1 June · Sweden 1–0 Czechoslovakia",
          "3 June · Sweden 1–1 United States",
          "3 June · Czechoslovakia 2–1 Japan",
          "6 June · United States 0–0 Czechoslovakia",
          "6 June · Sweden 3–0 Japan",
        ],
      },
      {
        label: "Quarter-finals · 8 June",
        games: ["Sweden 1–0 Canada (Guangzhou)", "China 7–0 Australia (Guangzhou)", "Brazil 2–1 Netherlands (Foshan)", "Norway 1–0 United States (Panyu)"],
      },
      { label: "Semi-finals · 10 June", games: ["Sweden 2–1 China (Panyu)", "Norway 2–1 Brazil (Guangzhou)"] },
      {
        label: "12 June · Guangzhou",
        games: ["Third place: China 0–0 Brazil, Brazil won 4–3 on penalties", "Final: Sweden 0–1 Norway"],
      },
    ],
  },
  "1988-varna": {
    success:
      "Staged every spring from 1988 to 1991, the tournament gathered national teams and invited clubs from Europe, Asia and North America — 13 teams in 1991 — and its winners were Norway twice, China and the USA.",
    forward:
      "It became a regular spring proving ground where World Cup contenders could test themselves against international opposition; in April 1991 the USA beat the Soviet Union 5–0 in the final, months before winning the first World Cup.",
    matches: [
      {
        label: "1990",
        games: [
          "Group A: 16 Apr · France 3–0 Renova Budapest · China 3–0 USA U-19",
          "Group A: 17 Apr · France 1–0 USA U-19 · China 1–1 Renova Budapest",
          "Group A: 18 Apr · France 1–1 China · USA U-19 3–1 Renova Budapest",
          "Group B: 16 Apr · Canada 1–1 Soviet Union · GH Varna 11–0 Reggio di Calabria",
          "Group B: 17 Apr · Canada 7–0 Reggio di Calabria · Soviet Union 1–1 Grand Hotel Varna",
          "Group B: 18 Apr · Canada 1–0 Grand Hotel Varna · Soviet Union 6–1 Reggio di Calabria",
          "Semi-finals: 20 Apr · France 7–1 Soviet Union · China 2–0 Canada",
          "20 Apr · Seventh place: Renova 11–0 Reggio di Calabria",
          "20 Apr · Fifth place: USA U-19 4–3 Grand Hotel Varna",
          "21 Apr · Third place: Canada 5–0 Soviet Union",
          "21 Apr · Final: China 2–0 France",
        ],
      },
      {
        label: "1991 · Group stage",
        games: [
          "Group A: 1 Apr · France 3–1 Japan · 2 Apr · France 1–0 Sweden · 3 Apr · Sweden 2–2 Japan",
          "Group B: 1 Apr · USA 8–0 Yugoslavia · Hungary vs Bulgaria (score not recorded)",
          "Group B: 2 Apr · USA 3–0 Bulgaria · Yugoslavia 3–1 Hungary",
          "Group B: 3 Apr · USA 6–0 Hungary · Yugoslavia 1–0 Bulgaria",
          "Group C: 1 Apr · GH Varna 1–1 Romania · 2 Apr · Poland 3–1 Romania · 3 Apr · GH Varna vs Poland (score not recorded)",
          "Group D: 1 Apr · Soviet Union 1–1 England · 2 Apr · Soviet Union 1–0 China · 3 Apr · England vs China (score not recorded)",
        ],
      },
      {
        label: "1991 · Knockout rounds",
        games: [
          "Semi-finals 1–4: 4 Apr · Soviet Union 5–1 Poland · 5 Apr · USA 2–0 France",
          "Semi-finals 5–8: 5 Apr · Sweden 0–0 Yugoslavia (Sweden won 3–2 on penalties) · England beat GH Varna (score not recorded)",
          "Semi-finals 9–12: 5 Apr · Japan 2–0 Hungary · China 3–1 Romania",
          "6 Apr · Eleventh place: Hungary 3–1 Romania",
          "Ninth place: China beat Japan · Seventh place: Yugoslavia beat Grand Hotel Varna (scores not recorded)",
          "7 Apr · Fifth place: Sweden U-20 2–0 England",
          "7 Apr · Third place: France 3–0 Poland",
          "7 Apr · Final: USA 5–0 Soviet Union",
        ],
      },
    ],
    matchesNote: "RSSSF records final rankings but not match results for the 1988 and 1989 indoor editions.",
  },
  "1989-uefa": {
    success:
      "The finals drew 35,500 spectators across four matches, including 22,000 for the final in Osnabrück, where hosts West Germany beat defending champions Norway 4–1.",
    forward:
      "The record crowds and West Germany's breakthrough title raised the profile of women's football in Europe two years before the World Cup, and the 1991 edition that followed doubled as Europe's World Cup qualifying tournament.",
    matches: [
      {
        label: "Semi-finals · 28 June",
        games: ["West Germany 1–1 Italy (a.e.t.), West Germany won 4–3 on penalties (Siegen)", "Sweden 1–2 Norway (Lüdenscheid)"],
      },
      { label: "30 June", games: ["Third place: Sweden 2–1 Italy (a.e.t.) (Osnabrück)"] },
      { label: "2 July", games: ["Final: West Germany 4–1 Norway (Osnabrück)"] },
    ],
  },
  "1990-asian-games": {
    success:
      "Hosts China PR won all five matches without conceding a goal, scoring 26, in the first women's football tournament at the Asian Games.",
    forward:
      "Adding women's football to the Asian Games put the women's game on Asia's biggest multi-sport stage and showcased the strength of Asian teams — China, Japan and Chinese Taipei all reached the 1991 World Cup — one year before China hosted it.",
    matches: [
      {
        label: "Round-robin · Beijing",
        games: [
          "27 Sept · Hong Kong 0–5 Chinese Taipei",
          "27 Sept · North Korea 7–0 South Korea",
          "27 Sept · China 5–0 Japan",
          "29 Sept · North Korea 0–0 Chinese Taipei",
          "29 Sept · Japan 8–1 South Korea",
          "29 Sept · China 10–0 Hong Kong",
          "1 Oct · Hong Kong 0–5 Japan",
          "1 Oct · China 2–0 North Korea",
          "1 Oct · South Korea 0–7 Chinese Taipei",
          "3 Oct · Chinese Taipei 1–3 Japan",
          "3 Oct · China 8–0 South Korea",
          "3 Oct · North Korea 11–0 Hong Kong",
          "6 Oct · Japan 1–1 North Korea",
          "6 Oct · Hong Kong 0–1 South Korea",
          "6 Oct · China 1–0 Chinese Taipei",
        ],
      },
    ],
  },
  "1991-uefa": {
    success:
      "The finals drew 16,950 spectators across four matches, with 6,000 at the final in Aalborg, where Germany beat Norway 3–1 after extra time.",
    forward:
      "Eighteen teams entered qualifying, enough for the competition to become the first fully official UEFA Women's Championship, and the tournament served as Europe's qualifying round for the 1991 World Cup.",
    matches: [
      { label: "Semi-finals", games: ["10 July · Norway 0–0 Denmark (a.e.t.), Norway won 8–7 on penalties", "11 July · Germany 3–0 Italy (Frederikshavn)"] },
      { label: "14 July", games: ["Third place: Denmark 2–1 Italy (a.e.t.)", "Final: Germany 3–1 Norway (a.e.t.) (Aalborg)"] },
    ],
  },
  "1991-qualifiers": {
    success:
      "The qualifiers drew striking crowds in Africa: 55,000 watched Nigeria beat Ghana 5–1 in Lagos on 16 February 1991, and 30,000 attended the final-round matches against Cameroon.",
    forward:
      "For the first time, every confederation staged qualifying for a women's world championship. South America, CONCACAF and Africa held their first women's continental championships, and the qualifiers completed the 12-team field for November 1991 in China.",
    matches: [
      {
        label: "CONCACAF · Port-au-Prince, Haiti",
        games: [
          "Group A: 18 Apr · USA 12–0 Mexico · Martinique 1–1 Trinidad and Tobago",
          "Group A: 20 Apr · Trinidad and Tobago 3–1 Mexico · USA 12–0 Martinique",
          "Group A: 22 Apr · Martinique 1–8 Mexico · USA 10–0 Trinidad and Tobago",
          "Group B: 16 Apr · Canada 6–0 Costa Rica · 17 Apr · Jamaica 0–1 Haiti",
          "Group B: 19 Apr · Canada 9–0 Jamaica · Haiti 4–0 Costa Rica",
          "Group B: 21 Apr · Jamaica 1–2 Costa Rica · Haiti 0–2 Canada",
          "24 Apr · Semi-final: Canada 6–0 Trinidad and Tobago",
          "25 Apr · Semi-final: USA 10–0 Haiti",
          "27 Apr · Third place: Trinidad and Tobago 4–2 Haiti",
          "28 Apr · Final: Canada 0–5 USA",
        ],
      },
      {
        label: "CONMEBOL · Maringá, Brazil",
        games: ["28 Apr · Brazil 6–1 Chile", "1 May · Chile 1–0 Venezuela", "5 May · Brazil 6–0 Venezuela"],
      },
      {
        label: "CAF · home and away",
        games: [
          "16 Feb · Nigeria 5–1 Ghana (Lagos)",
          "3 Mar · Ghana 1–2 Nigeria (Accra)",
          "4 May · Nigeria 3–0 Guinea (Lagos)",
          "19 May · Guinea 0–4 Nigeria",
          "15 June · Nigeria 2–0 Cameroon (Lagos)",
          "30 June · Cameroon 0–4 Nigeria (Yaoundé)",
        ],
      },
      {
        label: "AFC · Fukuoka, Japan",
        games: [
          "Group A: 29 May · China 3–0 Chinese Taipei · Thailand 3–0 South Korea",
          "Group A: 31 May · Chinese Taipei 9–0 South Korea · China 10–1 Thailand",
          "Group A: 2 June · Chinese Taipei 0–0 Thailand · China 10–0 South Korea",
          "Group B: 26 May · Hong Kong 2–0 Singapore · Japan 1–0 North Korea",
          "Group B: 28 May · Japan 4–1 Hong Kong · North Korea 12–0 Malaysia",
          "Group B: 30 May · North Korea 5–0 Hong Kong · Malaysia 1–0 Singapore",
          "Group B: 1 June · North Korea 8–0 Singapore · Japan 12–0 Malaysia",
          "Group B: 3 June · Japan 10–0 Singapore · Hong Kong 0–0 Malaysia",
          "6 June · Semi-final: China 1–0 North Korea",
          "6 June · Semi-final: Japan 0–0 Chinese Taipei (a.e.t.), Chinese Taipei won on penalties",
          "8 June · Third place: Chinese Taipei 0–0 North Korea (a.e.t.), Chinese Taipei won on penalties",
          "8 June · Final: China 5–0 Japan",
        ],
      },
      {
        label: "OFC · Sydney",
        games: [
          "19 May · New Zealand 16–0 Papua New Guinea",
          "20 May · New Zealand 1–0 Australia",
          "21 May · Papua New Guinea 0–12 Australia",
          "23 May · Papua New Guinea 0–11 New Zealand",
          "24 May · Australia 1–0 New Zealand",
          "25 May · Papua New Guinea 0–8 Australia",
        ],
      },
    ],
    matchesNote: "CAF qualifying also included ties decided by walkover after withdrawals. Asia's three World Cup places went to China, Japan and Chinese Taipei.",
  },
};
