// "Foundations of the Game": wall-mounted interactive screen in the map cove.
// Opens a modal with tabs for early milestones of women's football.

type Topic = { id: string; tab: string; title: string; years: string; body: string[] };

const TOPICS: Topic[] = [
  {
    id: "dick-kerr",
    tab: "Dick, Kerr Ladies",
    title: "Dick, Kerr Ladies",
    years: "Preston, England · 1917",
    body: [
      "Dick, Kerr Ladies FC was formed in 1917 by women working at the Dick, Kerr & Co. munitions factory in Preston, England. The team played charity matches through the later years of the First World War and quickly became the best-known women's side in the country.",
      "On Boxing Day 1920 the club drew a crowd of about 53,000 to Goodison Park in Liverpool for a match against St Helens. In the same year the team toured France, and England played France in the first women's international matches.",
      "In December 1921 the English Football Association banned women's matches from grounds under its control, a ban that lasted until 1971. Dick, Kerr Ladies kept playing, later as Preston Ladies, and carried on for decades. Early goalkeepers of the club included E. Clayton, and Annie Hastie, the Hall's first inductee, kept goal for the side from 1919 to 1921.",
    ],
  },
  {
    id: "copa-71",
    tab: "Copa 71",
    title: "Copa 71",
    years: "Mexico · 1971",
    body: [
      "In 1971 Mexico hosted the Women's World Cup, known as the Mundial or Copa 71. It was not sanctioned by FIFA, which did not hold an official Women's World Cup until 1991, but it was a full international tournament with teams from Europe, Latin America and beyond.",
      "The final was played at the Estadio Azteca in Mexico City in front of a crowd reported at around 110,000, one of the largest ever for a women's match. Denmark beat the host nation Mexico to win the title.",
      "For decades the tournament was largely forgotten. It showed that there was a huge audience for women's football at a time when the sport was still restricted in many countries.",
    ],
  },
  {
    id: "title-ix",
    tab: "Title IX",
    title: "Title IX",
    years: "United States · 1972",
    body: [
      "Title IX is a United States law passed in 1972 as part of the Education Amendments. It says that no person shall, on the basis of sex, be excluded from participation in, be denied the benefits of, or be subjected to discrimination under any education program or activity receiving federal funding.",
      "The law opened school and college sports to girls and women on a scale never seen before. Participation in girls' high school sports and women's college sports grew enormously in the decades that followed.",
      "That growth built the college game that produced generations of American players and goalkeepers, and helped the United States become a leading force in women's football.",
    ],
  },
  {
    id: "dallas-sting",
    tab: "Dallas Sting",
    title: "Dallas Sting Women's Youth Teams",
    years: "Dallas, Texas · from 1973",
    body: [
      "The Dallas Sting was founded in 1973 by coach Bill Kinder in the Dallas area. Growing out of a new High School Girls Soccer League, it became the first all-girls soccer club in the United States, and its teams grew to cover every age group from under-11 to under-19.",
      "Before the first official U.S. women's national team was formed in 1985, the Sting under-19 team was for years America's main international representative in women's soccer. In 1976 it became the first girls' or women's team to travel outside the United States, facing Mexico's national champion in Mexico City, and in 1977 it became the first American girls' team to play in Europe, reaching the final of Sweden's Gothia Cup.",
      "In 1980 the Sting under-19s won the first-ever U.S. girls' youth national championship. In October 1984 the team represented the United States at the Xi'an International Women's Football Tournament in China. The teenagers beat Italy 3–2 in the semifinal, then beat Australia 1–0 in the final on a second-half goal by captain Toni Catchings, becoming the first American team, male or female, to win a major international soccer tournament.",
      "The Sting goalkeeper, Kasey Jones Parker, was named the tournament's most valuable player. Two Sting players, Carla Werden Overbeck and Tracey Bates-Leone, went on to play for the United States at the first FIFA Women's World Cup in 1991.",
    ],
  },
  {
    id: "college",
    tab: "The Women's College Game",
    title: "The Women's College Game",
    years: "United States · from the 1970s",
    body: [
      "Women's soccer took root on American college campuses in the 1970s, helped by the opportunities that followed Title IX. College teams gave young players regular competition, coaching and a path to the national team.",
      "The Association for Intercollegiate Athletics for Women (AIAW) held a national women's soccer championship from 1981. The NCAA began sponsoring women's soccer in 1982, and North Carolina, led by coach Anson Dorrance, won the first NCAA title and went on to dominate the sport.",
      "College soccer became the main development route for American goalkeepers, including many of the keepers honored in this hall.",
    ],
  },
];

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;
let select: (id: string) => void = () => {};

export function isFoundationsOpen(): boolean {
  return open;
}

export function mountFoundationsOverlay(parent: HTMLElement): void {
  root = document.createElement("div");
  root.className = "overlay map-overlay foundations-overlay";
  root.hidden = true;
  const sheet = document.createElement("div");
  sheet.className = "map-sheet foundations-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "foundations-title");

  const head = document.createElement("div");
  head.className = "map-sheet-head";
  head.innerHTML = '<div><h2 id="foundations-title">Foundations of the Game</h2><p>Early moments that helped women\'s football grow.</p></div>';
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Close";
  close.addEventListener("click", () => closeFoundations());
  head.append(close);

  const tabs = document.createElement("div");
  tabs.className = "foundations-tabs";
  tabs.setAttribute("role", "tablist");
  const panels = document.createElement("div");
  panels.className = "foundations-panels";
  const buttons: HTMLButtonElement[] = [];
  const sections: HTMLElement[] = [];
  for (const t of TOPICS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "foundations-tab";
    b.id = "ftab-" + t.id;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-controls", "fpanel-" + t.id);
    b.textContent = t.tab;
    b.addEventListener("click", () => select(t.id));
    tabs.append(b);
    buttons.push(b);

    const sec = document.createElement("section");
    sec.className = "foundations-panel";
    sec.id = "fpanel-" + t.id;
    sec.setAttribute("role", "tabpanel");
    sec.setAttribute("aria-labelledby", b.id);
    const h = document.createElement("h3");
    h.textContent = t.title;
    const y = document.createElement("p");
    y.className = "foundations-years";
    y.textContent = t.years;
    sec.append(h, y);
    for (const para of t.body) {
      const p = document.createElement("p");
      p.textContent = para;
      sec.append(p);
    }
    panels.append(sec);
    sections.push(sec);
  }
  select = (id: string) => {
    TOPICS.forEach((t, i) => {
      const on = t.id === id;
      buttons[i].setAttribute("aria-selected", on ? "true" : "false");
      buttons[i].classList.toggle("is-active", on);
      buttons[i].tabIndex = on ? 0 : -1;
      sections[i].hidden = !on;
    });
  };
  tabs.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const i = buttons.findIndex((b) => b.classList.contains("is-active"));
    const n = (i + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length;
    select(TOPICS[n].id);
    buttons[n].focus();
  });
  select(TOPICS[0].id);

  sheet.append(head, tabs, panels);
  root.append(sheet);
  parent.append(root);
  root.addEventListener("click", (event) => {
    if (event.target === root) closeFoundations();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeFoundations();
    }
  });
}

export function openFoundations(): void {
  if (!root || open) return;
  open = true;
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  root.hidden = false;
  root.querySelector<HTMLElement>(".foundations-tab.is-active")?.focus();
}

export function closeFoundations(): void {
  if (!root || !open) return;
  open = false;
  root.hidden = true;
  lastFocus?.focus();
}
