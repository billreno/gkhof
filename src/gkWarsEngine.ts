import rawPool from "./data/gkWarsPool.json";
import { THEMED_TEAM_CATALOG, type GkTeamTheme, type ThemedTeamDef } from "./gkWarsThemedCatalog";

export type { GkTeamTheme };

export interface GkPlayer {
  id: string;
  name: string;
  detail: string;
  badge: string;
  rating: number;
  country?: string;
  schools?: string[];
  states?: string[];
}

interface RawPoolRow {
  id: string;
  n: string;
  d: string;
  b: string;
  r: number;
  c?: string;
  s?: string[];
  st?: string[];
}

export const GK_POOL: readonly GkPlayer[] = (rawPool as RawPoolRow[]).map((g) => ({
  id: g.id,
  name: g.n,
  detail: g.d,
  badge: g.b,
  rating: g.r,
  country: g.c,
  schools: g.s,
  states: g.st,
}));

export interface GkTeam {
  id: string;
  name: string;
  isUser: boolean;
  /** Theme category for opposing squads ("Nationality" | "State" | "School") */
  theme?: GkTeamTheme;
  /** 5 drafted goalkeepers */
  roster: GkPlayer[];
  /** Mean of the 5 GKs' ratings */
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

export const DRAFT_ROUND_SIZE = 10;

/**
 * "New Batch of Goalkeepers (1 use)" on the draft screen: deal a fresh batch of goalkeeper
 * options for the current draft round, using the same draw as createDraftRounds() (a uniform
 * shuffle of the whole pool, 10 keepers per round). Every keeper in `excludeIds` is left out;
 * the draft screen passes the user's picks plus every keeper scheduled in any draft round
 * (the batch being replaced, earlier rounds, and upcoming rounds), so no keeper can ever
 * appear twice across the draft. Returns fewer than `count` only if the pool runs dry.
 */
export function rerollDraftRound(
  roundIndex: number,
  excludeIds: Iterable<string>,
  count: number = DRAFT_ROUND_SIZE,
  rng: () => number = Math.random,
): GkPlayer[] {
  void roundIndex; // every round draws from the same uniform pool, so the index does not change the draw
  const exclude = new Set(excludeIds);
  const available = GK_POOL.filter((g) => !exclude.has(g.id));
  return shuffleCopy(available, rng).slice(0, Math.max(0, count));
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

// ── Themed Team Eligibility & Target-Rating Roster Assembly ──────────────────

function eligibleForTeam(def: ThemedTeamDef, usedIds: ReadonlySet<string>): GkPlayer[] {
  const out: GkPlayer[] = [];
  for (const g of GK_POOL) {
    if (usedIds.has(g.id)) continue;
    if (def.theme === "Nationality" && g.country === def.matchKey) {
      out.push(g);
    } else if (def.theme === "State" && g.states?.includes(def.matchKey)) {
      out.push(g);
    } else if (def.theme === "School" && g.schools?.includes(def.matchKey)) {
      out.push(g);
    }
  }
  return out;
}

/**
 * Select 5 distinct GKs from `eligible` whose average rating is as close as possible
 * to `targetAvg`, while preserving natural variety across runs via randomized seeding
 * and 1-swap local search.
 */
function pickFiveForTarget(
  eligible: readonly GkPlayer[],
  targetAvg: number,
  rng: () => number,
): GkPlayer[] | null {
  if (eligible.length < 5) return null;

  const targetSum = targetAvg * 5;
  const shuffled = shuffleCopy(eligible, rng);
  // Start with the 5 GKs individually closest to targetAvg (with slight random tie-break from shuffle)
  const sortedByProximity = shuffled
    .slice()
    .sort((a, b) => Math.abs(a.rating - targetAvg) - Math.abs(b.rating - targetAvg));

  const picked = sortedByProximity.slice(0, 5);
  const rest = sortedByProximity.slice(5);
  let sum = picked.reduce((s, g) => s + g.rating, 0);

  // Fast 1-swap hill climb to nail targetSum within <= 0.4 avg (<= 2 sum pts)
  for (let pass = 0; pass < 16; pass++) {
    const curErr = Math.abs(sum - targetSum);
    if (curErr <= 1.5) break;

    let bestI = -1;
    let bestJ = -1;
    let bestErr = curErr;

    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < rest.length; j++) {
        const nextSum = sum - picked[i].rating + rest[j].rating;
        const err = Math.abs(nextSum - targetSum);
        if (err < bestErr - 1e-6) {
          bestErr = err;
          bestI = i;
          bestJ = j;
        }
      }
    }

    if (bestI < 0) break;
    const tmp = picked[bestI];
    picked[bestI] = rest[bestJ];
    rest[bestJ] = tmp;
    sum = picked.reduce((s, g) => s + g.rating, 0);
  }

  return picked;
}

interface BracketSlotSpec {
  slotKey: string;
  targetAvg: number;
  maxTolerance: number;
}

/**
 * 15 opposing bracket slots ordered from hardest-to-fill (~80 Final contenders)
 * down to easiest (~50 Round of 16 opponent).
 *
 * Bracket mapping (user is r16-m0 teamA):
 * - r16Opp          -> r16-m0 teamB (~50) -> User's Round of 16 opponent
 * - qfA, qfB        -> r16-m1 (~60, ~60)  -> Winner faces User in Quarterfinals (~60)
 * - sfA..sfD        -> r16-m2 & r16-m3 (~70 each) -> Quadrant winner faces User in Semifinals (~70)
 * - fin1..fin4      -> r16-m4..m7 teamA (~80 each) -> Elite Final contenders on opposite half
 * - opp1..opp4      -> r16-m4..m7 teamB (~74–76 each) -> Opposite-half challengers
 */
const SLOT_SPECS: readonly BracketSlotSpec[] = [
  // Opposite half elite Final contenders (target ~80)
  { slotKey: "fin1", targetAvg: 81.0, maxTolerance: 2.5 },
  { slotKey: "fin2", targetAvg: 80.5, maxTolerance: 2.5 },
  { slotKey: "fin3", targetAvg: 80.0, maxTolerance: 2.5 },
  { slotKey: "fin4", targetAvg: 80.0, maxTolerance: 2.5 },
  // Opposite half R16 challengers (target ~75 so an ~80 powerhouse emerges as Finalist)
  { slotKey: "opp1", targetAvg: 75.0, maxTolerance: 3.0 },
  { slotKey: "opp2", targetAvg: 74.5, maxTolerance: 3.0 },
  { slotKey: "opp3", targetAvg: 74.5, maxTolerance: 3.0 },
  { slotKey: "opp4", targetAvg: 74.0, maxTolerance: 3.0 },
  // User's Semifinal quadrant (all 4 teams ~70 so Semifinal opponent is reliably ~70)
  { slotKey: "sf1", targetAvg: 70.5, maxTolerance: 2.5 },
  { slotKey: "sf2", targetAvg: 69.5, maxTolerance: 2.5 },
  { slotKey: "sf3", targetAvg: 70.5, maxTolerance: 2.5 },
  { slotKey: "sf4", targetAvg: 69.5, maxTolerance: 2.5 },
  // User's Quarterfinal pod (both teams ~60 so Quarterfinal opponent is reliably ~60)
  { slotKey: "qf1", targetAvg: 60.0, maxTolerance: 2.5 },
  { slotKey: "qf2", targetAvg: 60.0, maxTolerance: 2.5 },
  // User's Round of 16 opponent (~50)
  { slotKey: "r16Opp", targetAvg: 50.0, maxTolerance: 2.5 },
];

/**
 * Build the 16-team tournament bracket (User + 15 distinct themed AI teams drawn from
 * the 60-team Nationality / State / School catalog, with zero duplicate GKs and exact
 * ~50 / ~60 / ~70 / ~80 round-by-round opposing difficulty).
 */
export function createTournament(
  userRoster: GkPlayer[],
  rng: () => number = Math.random,
  opts: { avoidTeamIds?: ReadonlySet<string> } = {},
): TournamentState {
  const usedIds = new Set(userRoster.map((g) => g.id));
  const usedTeamIds = new Set<string>();
  const themeCounts: Record<GkTeamTheme, number> = {
    Nationality: 0,
    State: 0,
    School: 0,
  };

  const userTeam: GkTeam = {
    id: "user",
    name: "Clean Sheet FC",
    isUser: true,
    roster: userRoster.slice(),
    overallRating: teamOverallRating(userRoster),
    kitPrimary: 0xd4a33b,
    kitSecondary: 0x1c2838,
    cssColor: "#b8841f",
  };

  const assignedBySlot: Record<string, GkTeam> = {};

  for (const spec of SLOT_SPECS) {
    const candidates = shuffleCopy(
      THEMED_TEAM_CATALOG.filter((def) => !usedTeamIds.has(def.id)),
      rng,
    );

    // Evaluate all available themed teams that can assemble a valid 5-GK squad near spec.targetAvg
    const feasible: { def: ThemedTeamDef; roster: GkPlayer[]; avg: number; err: number }[] = [];
    for (const def of candidates) {
      const elig = eligibleForTeam(def, usedIds);
      if (elig.length < 5) continue;
      const roster = pickFiveForTarget(elig, spec.targetAvg, rng);
      if (!roster) continue;
      const avg = teamOverallRating(roster);
      const err = Math.abs(avg - spec.targetAvg);
      feasible.push({ def, roster, avg, err });
    }

    // New Batch reroll: prefer themed teams that were not in the previous bracket (when possible).
    const avoid = opts.avoidTeamIds;
    if (avoid && avoid.size) {
      const fresh = feasible.filter((f) => !avoid.has(f.def.id));
      if (fresh.some((f) => f.err <= spec.maxTolerance)) feasible.splice(0, feasible.length, ...fresh);
    }

    // Prefer teams within tolerance; among those, favor under-represented themes for a rich mix
    let poolChoices = feasible.filter((f) => f.err <= spec.maxTolerance);
    if (!poolChoices.length) {
      feasible.sort((a, b) => a.err - b.err);
      poolChoices = feasible.slice(0, 3);
    }

    // Sort by theme balance (with randomness preserved among ties) so each bracket mixes Nationality, State & School
    poolChoices.sort((a, b) => {
      const diffTheme = themeCounts[a.def.theme] - themeCounts[b.def.theme];
      if (diffTheme !== 0) return diffTheme;
      return a.err - b.err;
    });

    // Pick randomly among the top balanced choices so every tournament feels fresh
    const minThemeCount = poolChoices.length ? themeCounts[poolChoices[0].def.theme] : 0;
    const topBand = poolChoices.filter(
      (c) => themeCounts[c.def.theme] <= minThemeCount + 1 && c.err <= spec.maxTolerance + 0.5,
    );
    const pickPool = topBand.length ? topBand : poolChoices;
    const chosen = pickPool[Math.floor(rng() * Math.min(pickPool.length, 6))];

    usedTeamIds.add(chosen.def.id);
    themeCounts[chosen.def.theme] += 1;
    for (const g of chosen.roster) usedIds.add(g.id);

    assignedBySlot[spec.slotKey] = {
      id: chosen.def.id,
      name: chosen.def.name,
      isUser: false,
      theme: chosen.def.theme,
      roster: chosen.roster,
      overallRating: chosen.avg,
      kitPrimary: chosen.def.kitPrimary,
      kitSecondary: chosen.def.kitSecondary,
      cssColor: chosen.def.cssColor,
    };
  }

  const aiTeams = Object.values(assignedBySlot);

  const r16Pairs: [GkTeam, GkTeam][] = [
    [userTeam, assignedBySlot.r16Opp],
    [assignedBySlot.qf1, assignedBySlot.qf2],
    [assignedBySlot.sf1, assignedBySlot.sf2],
    [assignedBySlot.sf3, assignedBySlot.sf4],
    [assignedBySlot.fin1, assignedBySlot.opp1],
    [assignedBySlot.fin2, assignedBySlot.opp2],
    [assignedBySlot.fin3, assignedBySlot.opp3],
    [assignedBySlot.fin4, assignedBySlot.opp4],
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
