import rawPool from "./data/gkWarsPool.json";

export interface GkPlayer {
  id: string;
  name: string;
  detail: string;
  badge: string;
  rating: number;
}

export const GK_POOL: readonly GkPlayer[] = (
  rawPool as { id: string; n: string; d: string; b: string; r: number }[]
).map((g) => ({
  id: g.id,
  name: g.n,
  detail: g.d,
  badge: g.b,
  rating: g.r,
}));

export interface GkTeam {
  id: string;
  name: string;
  isUser: boolean;
  /** 5 drafted goalkeepers */
  roster: GkPlayer[];
  /** Mean of the 5 GKs' ratings (hidden from user until tournament ends) */
  overallRating: number;
  /** Primary kit hex */
  kitPrimary: number;
  /** Secondary / shorts hex */
  kitSecondary: number;
  /** CSS hex for UI badges */
  cssColor: string;
}

export type Role111 = "GK" | "SW" | "ST";

export interface ActiveKeeperSlot {
  player: GkPlayer;
  role: Role111;
  /** Number of consecutive points played since entering the pitch */
  stintPoints: number;
  /** Total points played in this match */
  totalPoints: number;
}

export interface TeamMatchState {
  team: GkTeam;
  score: number;
  /** 3 on-field GKs in 1-1-1 formation: [0]=GK, [1]=SW, [2]=ST */
  onField: [ActiveKeeperSlot, ActiveKeeperSlot, ActiveKeeperSlot];
  /** 2 bench GKs in FIFO queue order (index 0 enters next) */
  bench: [GkPlayer, GkPlayer];
  /** Most recent substitution note for HUD/animation */
  lastSub?: { out: GkPlayer; in: GkPlayer; role: Role111 };
}

export interface BracketMatch {
  id: string;
  round: 0 | 1 | 2 | 3; // 0=R16, 1=QF, 2=SF, 3=Final
  slot: number;
  teamA: GkTeam | null;
  teamB: GkTeam | null;
  scoreA: number | null;
  scoreB: number | null;
  winner: GkTeam | null;
  completed: boolean;
}

export interface TournamentState {
  userTeam: GkTeam;
  allTeams: GkTeam[];
  /** rounds[0]=8 R16 matches, rounds[1]=4 QF, rounds[2]=2 SF, rounds[3]=1 Final */
  rounds: [BracketMatch[], BracketMatch[], BracketMatch[], BracketMatch[]];
  currentRound: 0 | 1 | 2 | 3;
  userEliminated: boolean;
  champion: GkTeam | null;
  finished: boolean;
}

const AI_CLUB_NAMES = [
  "Preston Keepers",
  "Goodison Five",
  "Deepdale United",
  "Highbury Gloves",
  "Anfield Wall",
  "Craven Union",
  "Bramall Athletic",
  "Villa Park XI",
  "Molineux Rovers",
  "Hillsborough FC",
  "Meadow Lane",
  "Elland Keepers",
  "St. James Union",
  "Roker Park Five",
  "Maine Road XI",
];

const AI_KIT_PALETTE: { primary: number; secondary: number; css: string }[] = [
  { primary: 0xb93838, secondary: 0x2a1c1c, css: "#b93838" },
  { primary: 0x2d6a4f, secondary: 0x1b3329, css: "#2d6a4f" },
  { primary: 0x3b5998, secondary: 0x1d2a44, css: "#3b5998" },
  { primary: 0x7a3e8c, secondary: 0x2c1b33, css: "#7a3e8c" },
  { primary: 0xc26a28, secondary: 0x332215, css: "#c26a28" },
  { primary: 0x1f7a8c, secondary: 0x14333a, css: "#1f7a8c" },
  { primary: 0x9c3d54, secondary: 0x30171f, css: "#9c3d54" },
  { primary: 0x4b6e3c, secondary: 0x1f2d19, css: "#4b6e3c" },
];

export function shuffleCopy<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Draw 5 rounds of 10 unique goalkeepers (50 total, zero repeats) for the blind draft.
 */
export function createDraftRounds(rng: () => number = Math.random): GkPlayer[][] {
  const shuffled = shuffleCopy(GK_POOL, rng);
  const rounds: GkPlayer[][] = [];
  for (let r = 0; r < 5; r++) {
    rounds.push(shuffled.slice(r * 10, (r + 1) * 10));
  }
  return rounds;
}

export function teamOverallRating(roster: readonly GkPlayer[]): number {
  if (!roster.length) return 0;
  return roster.reduce((s, g) => s + g.rating, 0) / roster.length;
}

/**
 * Exact match win probability per Billy's specification:
 * +10 team rating points => 90.0% win chance.
 * Formula: P(A beats B) = 1 / (1 + 9^(-(ratingA - ratingB) / 10))
 */
export function matchWinProbability(ratingA: number, ratingB: number): number {
  const diff = ratingA - ratingB;
  return 1 / (1 + Math.pow(9, -diff / 10));
}

/**
 * Probability that Team A wins a first-to-5 match given independent per-point win probability p.
 * P_match(p) = sum_{k=0}^{4} C(4+k, k) * p^5 * (1-p)^k
 */
export function firstToFiveMatchProb(p: number): number {
  const q = 1 - p;
  const p5 = p * p * p * p * p;
  // Binomial coefficients C(4+k, k) for k = 0..4 are: 1, 5, 15, 35, 70
  return p5 * (1 + 5 * q + 15 * q * q + 35 * q * q * q + 70 * q * q * q * q);
}

/**
 * Invert firstToFiveMatchProb(p) = targetMatchProb via binary search.
 * Guarantees that a live first-to-5 match matches Billy's +10 => 90% win curve exactly.
 */
export function pointWinProbabilityForRatings(ratingA: number, ratingB: number): number {
  const target = matchWinProbability(ratingA, ratingB);
  let lo = 0.001;
  let hi = 0.999;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) * 0.5;
    if (firstToFiveMatchProb(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

/**
 * Billy's exact starting 3 rule:
 * Starting 3 on the field = team's 1st, 4th, and 5th best GKs.
 * Bench (FIFO queue) = 2nd best, 3rd best.
 */
export function createTeamMatchState(team: GkTeam): TeamMatchState {
  const sorted = team.roster.slice().sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  // Indices: 0 = 1st best, 1 = 2nd best, 2 = 3rd best, 3 = 4th best, 4 = 5th best
  const onField: [ActiveKeeperSlot, ActiveKeeperSlot, ActiveKeeperSlot] = [
    { player: sorted[0], role: "GK", stintPoints: 0, totalPoints: 0 },
    { player: sorted[3], role: "SW", stintPoints: 0, totalPoints: 0 },
    { player: sorted[4], role: "ST", stintPoints: 0, totalPoints: 0 },
  ];
  const bench: [GkPlayer, GkPlayer] = [sorted[1], sorted[2]];
  return { team, score: 0, onField, bench };
}

/**
 * Billy's exact substitution rule after EVERY point scored (by EITHER team):
 * 1. Increment stintPoints & totalPoints for all 3 on-field GKs.
 * 2. Find the on-field GK who has been on the field the longest (max stintPoints).
 * 3. Tie-breaker: if 2 or more GKs are tied for longest time on the field,
 *    the weakest (lowest-rated) GK among those tied gets subbed out.
 * 4. Sub that GK out to the back of the bench, and bring in bench[0] into that role.
 */
export function applyPostPointSubstitution(state: TeamMatchState): {
  out: GkPlayer;
  in: GkPlayer;
  role: Role111;
} {
  for (const slot of state.onField) {
    slot.stintPoints += 1;
    slot.totalPoints += 1;
  }

  let subIdx = 0;
  for (let i = 1; i < state.onField.length; i++) {
    const cur = state.onField[i];
    const best = state.onField[subIdx];
    if (
      cur.stintPoints > best.stintPoints ||
      (cur.stintPoints === best.stintPoints && cur.player.rating < best.player.rating)
    ) {
      subIdx = i;
    }
  }

  const outPlayer = state.onField[subIdx].player;
  const role = state.onField[subIdx].role;
  const inPlayer = state.bench[0];

  state.bench = [state.bench[1], outPlayer];
  state.onField[subIdx] = {
    player: inPlayer,
    role,
    stintPoints: 0,
    totalPoints: 0,
  };
  state.lastSub = { out: outPlayer, in: inPlayer, role };
  return state.lastSub;
}

/**
 * Build the 16-team tournament bracket (User + 15 AI teams from remaining pool).
 * AI teams are sorted weakest -> strongest and placed so the user faces progressively
 * tougher opposition each round (R16 -> QF -> SF -> Final) if higher-rated teams advance.
 */
export function createTournament(
  userRoster: GkPlayer[],
  rng: () => number = Math.random,
): TournamentState {
  const usedIds = new Set(userRoster.map((g) => g.id));
  const remaining = shuffleCopy(
    GK_POOL.filter((g) => !usedIds.has(g.id)),
    rng,
  );

  const userTeam: GkTeam = {
    id: "user",
    name: "Your GK Squad",
    isUser: true,
    roster: userRoster.slice(),
    overallRating: teamOverallRating(userRoster),
    kitPrimary: 0xd4a33b,
    kitSecondary: 0x1c2838,
    cssColor: "#b8841f",
  };

  const clubNames = shuffleCopy(AI_CLUB_NAMES, rng);
  const aiTeams: GkTeam[] = [];
  for (let i = 0; i < 15; i++) {
    const roster = remaining.slice(i * 5, (i + 1) * 5);
    const kit = AI_KIT_PALETTE[i % AI_KIT_PALETTE.length];
    aiTeams.push({
      id: `ai-${i + 1}`,
      name: clubNames[i],
      isUser: false,
      roster,
      overallRating: teamOverallRating(roster),
      kitPrimary: kit.primary,
      kitSecondary: kit.secondary,
      cssColor: kit.css,
    });
  }

  // Sort AI teams from weakest (0) to strongest (14)
  aiTeams.sort((a, b) => a.overallRating - b.overallRating);

  // Seed 16-team bracket so user's expected opponent strength climbs each round:
  // R16: User vs ai[0] (weakest)
  // QF quarter: winner of ai[1] vs ai[3] (lower-mid)
  // SF half: winner from {ai[2], ai[6], ai[4], ai[8]} (mid-upper)
  // Final opposite half: winner from {ai[5], ai[11], ai[7], ai[13], ai[9], ai[12], ai[10], ai[14]} (strongest!)
  const r16Pairs: [GkTeam, GkTeam][] = [
    [userTeam, aiTeams[0]],
    [aiTeams[1], aiTeams[3]],
    [aiTeams[2], aiTeams[6]],
    [aiTeams[4], aiTeams[8]],
    [aiTeams[5], aiTeams[11]],
    [aiTeams[7], aiTeams[13]],
    [aiTeams[9], aiTeams[12]],
    [aiTeams[10], aiTeams[14]],
  ];

  const makeEmpty = (round: 0 | 1 | 2 | 3, count: number): BracketMatch[] =>
    Array.from({ length: count }, (_, slot) => ({
      id: `r${round}-m${slot}`,
      round,
      slot,
      teamA: null,
      teamB: null,
      scoreA: null,
      scoreB: null,
      winner: null,
      completed: false,
    }));

  const r0 = makeEmpty(0, 8);
  r16Pairs.forEach(([a, b], i) => {
    r0[i].teamA = a;
    r0[i].teamB = b;
  });

  const rounds: [BracketMatch[], BracketMatch[], BracketMatch[], BracketMatch[]] = [
    r0,
    makeEmpty(1, 4),
    makeEmpty(2, 2),
    makeEmpty(3, 1),
  ];

  return {
    userTeam,
    allTeams: [userTeam, ...aiTeams],
    rounds,
    currentRound: 0,
    userEliminated: false,
    champion: null,
    finished: false,
  };
}

/**
 * Simulate a first-to-5 match using Billy's exact per-point probability & substitution rules.
 */
export function simulateFirstToFive(
  teamA: GkTeam,
  teamB: GkTeam,
  rng: () => number = Math.random,
): { scoreA: number; scoreB: number; winner: GkTeam } {
  const stA = createTeamMatchState(teamA);
  const stB = createTeamMatchState(teamB);
  const pPointA = pointWinProbabilityForRatings(teamA.overallRating, teamB.overallRating);

  while (stA.score < 5 && stB.score < 5) {
    if (rng() < pPointA) stA.score += 1;
    else stB.score += 1;
    if (stA.score < 5 && stB.score < 5) {
      applyPostPointSubstitution(stA);
      applyPostPointSubstitution(stB);
    }
  }
  return {
    scoreA: stA.score,
    scoreB: stB.score,
    winner: stA.score >= 5 ? teamA : teamB,
  };
}

export function getUserMatchForRound(t: TournamentState, round: 0 | 1 | 2 | 3 = t.currentRound): BracketMatch | null {
  return t.rounds[round].find((m) => m.teamA?.isUser || m.teamB?.isUser) ?? null;
}

/**
 * Record the user's live match result, simulate all other matches in the same round,
 * and advance winners into the next round (or finish the tournament if user lost or Final ended).
 */
export function completeCurrentRound(
  t: TournamentState,
  userScoreA: number,
  userScoreB: number,
  rng: () => number = Math.random,
): void {
  const r = t.currentRound;
  const matches = t.rounds[r];

  for (const m of matches) {
    if (m.completed || !m.teamA || !m.teamB) continue;
    if (m.teamA.isUser || m.teamB.isUser) {
      m.scoreA = userScoreA;
      m.scoreB = userScoreB;
      m.winner = userScoreA > userScoreB ? m.teamA : m.teamB;
      m.completed = true;
      if (!m.winner.isUser) {
        t.userEliminated = true;
      }
    } else {
      const res = simulateFirstToFive(m.teamA, m.teamB, rng);
      m.scoreA = res.scoreA;
      m.scoreB = res.scoreB;
      m.winner = res.winner;
      m.completed = true;
    }
  }

  // Advance winners into next round
  if (r < 3) {
    const nextRound = t.rounds[(r + 1) as 1 | 2 | 3];
    for (let i = 0; i < matches.length; i += 2) {
      const target = nextRound[i >> 1];
      target.teamA = matches[i].winner;
      target.teamB = matches[i + 1].winner;
    }
  }

  if (t.userEliminated) {
    // Finish simulating the rest of the bracket so the user sees the full tournament outcome & ratings reveal
    for (let rr = (r + 1) as 1 | 2 | 3; rr <= 3; rr = (rr + 1) as 1 | 2 | 3) {
      const ms = t.rounds[rr];
      for (const m of ms) {
        if (!m.teamA || !m.teamB) continue;
        const res = simulateFirstToFive(m.teamA, m.teamB, rng);
        m.scoreA = res.scoreA;
        m.scoreB = res.scoreB;
        m.winner = res.winner;
        m.completed = true;
      }
      if (rr < 3) {
        const nxt = t.rounds[(rr + 1) as 2 | 3];
        for (let i = 0; i < ms.length; i += 2) {
          nxt[i >> 1].teamA = ms[i].winner;
          nxt[i >> 1].teamB = ms[i + 1].winner;
        }
      }
    }
    t.champion = t.rounds[3][0].winner;
    t.finished = true;
  } else if (r === 3) {
    t.champion = t.rounds[3][0].winner;
    t.finished = true;
  } else {
    t.currentRound = (r + 1) as 1 | 2 | 3;
  }
}

export const ROUND_NAMES = ["Round of 16", "Quarterfinals", "Semifinals", "Championship Final"] as const;
