/**
 * Archive Room 2 — U.S. regional maps on the left (north) and right (south) walls.
 * Four cohesive regional maps, one per U.S. Census region (Billy V, t1203u:
 * "Let's do four regions of the US. two on each wall"):
 *   left wall  = Northeast + South
 *   right wall = Midwest + West (Alaska & Hawaii inset)
 * Pure data module.
 */
import { ARCHIVE_ROOM2_KEEPERS, ARCHIVE_ROOM2_PLACES, ROOM2_BOUNDS, type Room2CensusRegion, type Room2Place } from "./archiveRoom2Data";

export interface Room2StateEntry {
  keeperRank: number;
  keeperName: string;
  place: Room2Place;
}

/** Per-state record (kept for audits and the regional legend). */
export interface Room2StateMapSpec {
  id: string;
  state: string;
  wall: "north" | "south";
  places: Room2Place[];
  entries: Room2StateEntry[];
  keeperCount: number;
  width?: number;
  height?: number;
}

export type Room2UsRegion = "northeast" | "south" | "midwest" | "west";

export interface Room2RegionMapSpec {
  id: Room2UsRegion;
  region: Room2UsRegion;
  title: string;
  wall: "north" | "south";
  uCenter: number;
  yBot: number;
  width: number;
  height: number;
  states: Room2StateMapSpec[];
  keeperCount: number;
}

const isStatePlace = (p: Room2Place) =>
  (p.regionKind === "us_state" || p.regionKind === "us_state_only") && !!p.stateOrRegion;

/** U.S. Census Bureau regions. */
export const ROOM2_REGION_STATES: Record<Room2UsRegion, readonly string[]> = {
  northeast: [
    "Connecticut", "Maine", "Massachusetts", "New Hampshire", "Rhode Island", "Vermont",
    "New Jersey", "New York", "Pennsylvania",
  ],
  south: [
    "Delaware", "Florida", "Georgia", "Maryland", "North Carolina", "South Carolina", "Virginia",
    "West Virginia", "Alabama", "Kentucky", "Mississippi", "Tennessee", "Arkansas", "Louisiana",
    "Oklahoma", "Texas",
  ],
  midwest: [
    "Illinois", "Indiana", "Michigan", "Ohio", "Wisconsin", "Iowa", "Kansas", "Minnesota",
    "Missouri", "Nebraska", "North Dakota", "South Dakota",
  ],
  west: [
    "Arizona", "Colorado", "Idaho", "Montana", "Nevada", "New Mexico", "Utah", "Wyoming",
    "Alaska", "California", "Hawaii", "Oregon", "Washington",
  ],
};

export const ROOM2_STATE_ABBR: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO",
  Connecticut: "CT", Delaware: "DE", "District of Columbia": "DC", Florida: "FL", Georgia: "GA",
  Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY",
  Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN",
  Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH",
  "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND",
  Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI",
  "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT",
  Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY",
};

const EAST_SOUTH = [...ROOM2_REGION_STATES.northeast, ...ROOM2_REGION_STATES.south];
const MIDWEST_WEST = [...ROOM2_REGION_STATES.midwest, ...ROOM2_REGION_STATES.west];

export const ROOM2_ALL_STATES: readonly string[] = [...EAST_SOUTH, ...MIDWEST_WEST].sort((a, b) => a.localeCompare(b, "en"));

const CENTER_U = (ROOM2_BOUNDS.eastFaceU + ROOM2_BOUNDS.westFaceU) / 2;

function stateSpec(state: string, wall: "north" | "south"): Room2StateMapSpec {
  const places = ARCHIVE_ROOM2_PLACES.filter((p) => isStatePlace(p) && p.stateOrRegion === state);
  const entries: Room2StateEntry[] = [];
  const seen = new Set<number>();
  for (const k of ARCHIVE_ROOM2_KEEPERS) {
    for (const p of places) {
      if (k.placeKeys.includes(p.key) && !seen.has(k.rank)) {
        seen.add(k.rank);
        entries.push({ keeperRank: k.rank, keeperName: k.name, place: p });
      }
    }
  }
  return {
    id: state.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    state,
    wall,
    places,
    entries,
    keeperCount: seen.size,
  };
}

export const ROOM2_STATE_MAPS: readonly Room2StateMapSpec[] = [
  ...EAST_SOUTH.map((s) => stateSpec(s, "north")),
  ...MIDWEST_WEST.map((s) => stateSpec(s, "south")),
];

export const ROOM2_REGION_PANEL = {
  width: 6.7,
  height: 3.42,
  yBot: 0.46,
  /** Offset of each panel centre from the wall centre. */
  offset: 3.53,
} as const;

function header(wall: "north" | "south") {
  return {
    uCenter: CENTER_U,
    width: 6.4,
    height: 0.36,
    yBot: 4.00,
    depth: 0.03,
    title: wall === "north" ? "UNITED STATES  ·  NORTHEAST & SOUTH" : "UNITED STATES  ·  MIDWEST & WEST",
    subtitle: wall === "north"
      ? "NORTHEAST & SOUTHERN REGIONS  ·  SELECT A STATE TO EXPLORE"
      : "MIDWESTERN & WESTERN REGIONS  ·  SELECT A STATE TO EXPLORE",
  };
}

export const ROOM2_STATE_HEADERS = {
  north: header("north"),
  south: header("south"),
};

const REGION_TITLES: Record<Room2UsRegion, string> = {
  northeast: "NORTHEAST",
  south: "SOUTH",
  midwest: "MIDWEST",
  west: "WEST",
};

export const ROOM2_REGION_MAPS: readonly Room2RegionMapSpec[] = (
  [
    ["north", "northeast", -1],
    ["north", "south", 1],
    ["south", "midwest", -1],
    ["south", "west", 1],
  ] as Array<["north" | "south", Room2UsRegion, number]>
).map(([wall, region, side]) => {
  // Facing north, the viewer reads toward +u; facing south, toward -u.
  const dir = wall === "north" ? 1 : -1;
  const states = ROOM2_REGION_STATES[region].map((s) => stateSpec(s, wall));
  const ranks = new Set<number>();
  for (const s of states) for (const e of s.entries) ranks.add(e.keeperRank);
  return {
    id: region,
    region,
    title: REGION_TITLES[region],
    wall,
    uCenter: +(CENTER_U + dir * side * ROOM2_REGION_PANEL.offset).toFixed(3),
    yBot: ROOM2_REGION_PANEL.yBot,
    width: ROOM2_REGION_PANEL.width,
    height: ROOM2_REGION_PANEL.height,
    states,
    keeperCount: ranks.size,
  };
});

export function room2RegionOfState(state: string): Room2CensusRegion | undefined {
  for (const r of Object.keys(ROOM2_REGION_STATES) as Room2UsRegion[]) {
    if (ROOM2_REGION_STATES[r].includes(state)) return r;
  }
  return undefined;
}
