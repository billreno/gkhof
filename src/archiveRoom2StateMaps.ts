/**
 * Archive Room 2 — framed U.S. state maps on the left (north) and right (south) walls.
 * One map for each of the 50 states: 25 East & South states on the left wall and
 * 25 Midwest & West states on the right wall. Pure data module.
 */
import { ARCHIVE_ROOM2_KEEPERS, ARCHIVE_ROOM2_PLACES, ROOM2_BOUNDS, type Room2Place } from "./archiveRoom2Data";

export interface Room2StateEntry {
  keeperRank: number;
  keeperName: string;
  place: Room2Place;
}

export interface Room2StateMapSpec {
  id: string;
  state: string;
  wall: "north" | "south";
  uCenter: number;
  yBot: number;
  width: number;
  height: number;
  places: Room2Place[];
  entries: Room2StateEntry[];
  keeperCount: number;
}

const isStatePlace = (p: Room2Place) =>
  (p.regionKind === "us_state" || p.regionKind === "us_state_only") && !!p.stateOrRegion;

const EAST_SOUTH = [
  "Alabama", "Arkansas", "Connecticut", "Delaware", "Florida", "Georgia", "Kentucky",
  "Louisiana", "Maine", "Maryland", "Massachusetts", "Mississippi", "New Hampshire",
  "New Jersey", "New York", "North Carolina", "Oklahoma", "Pennsylvania", "Rhode Island",
  "South Carolina", "Tennessee", "Texas", "Vermont", "Virginia", "West Virginia",
];
const MIDWEST_WEST = [
  "Alaska", "Arizona", "California", "Colorado", "Hawaii", "Idaho", "Illinois", "Indiana",
  "Iowa", "Kansas", "Michigan", "Minnesota", "Missouri", "Montana", "Nebraska", "Nevada",
  "New Mexico", "North Dakota", "Ohio", "Oregon", "South Dakota", "Utah", "Washington",
  "Wisconsin", "Wyoming",
];

export const ROOM2_ALL_STATES: readonly string[] = [...EAST_SOUTH, ...MIDWEST_WEST].sort((a, b) => a.localeCompare(b, "en"));

const WALL_STATES = {
  north: EAST_SOUTH,
  south: MIDWEST_WEST,
};

const CENTER_U = (ROOM2_BOUNDS.eastFaceU + ROOM2_BOUNDS.westFaceU) / 2;
const STATE_W = 1.34;
const STATE_H = 1.00;
const STATE_GAP = 0.18;

function header(wall: "north" | "south") {
  const list = WALL_STATES[wall];
  return {
    uCenter: CENTER_U,
    width: 6.4,
    height: 0.36,
    yBot: 4.00,
    depth: 0.03,
    title: wall === "north" ? "UNITED STATES  ·  EAST & SOUTH" : "UNITED STATES  ·  MIDWEST & WEST",
    subtitle: list.length + " STATE MAPS  ·  " +
      (wall === "north" ? "NORTHEAST & SOUTHERN STATES" : "MIDWESTERN & WESTERN STATES") +
      "  ·  SELECT A STATE TO EXPLORE",
  };
}

export const ROOM2_STATE_HEADERS = {
  north: header("north"),
  south: header("south"),
};

export const ROOM2_STATE_MAPS: readonly Room2StateMapSpec[] = (["north", "south"] as const).flatMap((wall) => {
  const list = WALL_STATES[wall];
  return list.map((state, i) => {
    const row = i < 9 ? 0 : i < 17 ? 1 : 2;
    const col = row === 0 ? i : row === 1 ? i - 9 : i - 17;
    const count = row === 0 ? 9 : 8;
    const total = count * STATE_W + (count - 1) * STATE_GAP;
    const offset = -total / 2 + STATE_W / 2 + col * (STATE_W + STATE_GAP);
    // Facing north, the viewer reads toward +u; facing south, toward -u.
    const uCenter = CENTER_U + (wall === "north" ? offset : -offset);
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
      uCenter: +uCenter.toFixed(3),
      yBot: [2.84, 1.68, 0.52][row],
      width: STATE_W,
      height: STATE_H,
      places,
      entries,
      keeperCount: seen.size,
    };
  });
});
