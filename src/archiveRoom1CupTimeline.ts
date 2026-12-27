/** Descending chronological cup ledger. Verified champion arrays remain unchanged. */
export type CupCompetition = "usoc" | "usasa-open" | "usasa-amateur";
export type CupGapStatus = "unidentified" | "not-held" | "canceled";
export type CupSlot<T> =
  | { year: number; startYear?: never; record: T; status: "known" }
  | { year: number; startYear?: number; record: null; status: CupGapStatus };

const UNAVAILABLE: Record<CupCompetition, Readonly<Record<number, CupGapStatus>>> = {
  // The U.S. Open Cup was canceled in both 2020 and 2021 during the COVID-19 pandemic.
  usoc: { 2020: "canceled", 2021: "canceled" },
  "usasa-open": {},
  // Amateur Cup was not held 2009–2012. The 2015–2022 winners are unrecorded.
  "usasa-amateur": { 2009: "not-held", 2010: "not-held", 2011: "not-held", 2012: "not-held" },
};

export function cupTimeline<T extends { year: number; winner: string }>(
  competition: CupCompetition,
  records: readonly T[],
  from?: number,
  to?: number,
): CupSlot<T>[] {
  if (!records.length && (from === undefined || to === undefined)) return [];
  const years = records.map((r) => r.year);
  const lo = from ?? Math.min(...years);
  const hi = to ?? Math.max(...years);
  const slots: CupSlot<T>[] = [];
  for (let year = hi; year >= lo; year--) {
    const found = records.filter((r) => r.year === year && r.winner.trim() !== "");
    if (found.length) {
      for (const record of found) slots.push({ year, record, status: "known" });
    } else {
      slots.push({ year, record: null, status: UNAVAILABLE[competition][year] ?? "unidentified" });
    }
  }
  // Condense consecutive Women's Amateur years in which the tournament was not held.
  if (competition === "usasa-amateur") {
    const condensed: CupSlot<T>[] = [];
    for (const slot of slots) {
      const prev = condensed[condensed.length - 1];
      if (!slot.record && slot.status === "not-held" && prev && !prev.record &&
          prev.status === "not-held" && (prev.startYear ?? prev.year) - 1 === slot.year) {
        prev.startYear = slot.year;
      } else {
        condensed.push(slot);
      }
    }
    return condensed;
  }
  return slots;
}

export function cupYearLabel<T>(slot: CupSlot<T>): string {
  if (!slot.record && slot.startYear !== undefined && slot.startYear !== slot.year) {
    const startCentury = Math.floor(slot.startYear / 100);
    const endCentury = Math.floor(slot.year / 100);
    return slot.startYear + "–" + (startCentury === endCentury ? String(slot.year).slice(-2) : String(slot.year));
  }
  return String(slot.year);
}

export function cupGapLabel(status: CupGapStatus | "known"): string {
  return status === "not-held" ? "Not held" : status === "canceled" ? "Canceled" : "—";
}

export function cupGapDescription(status: CupGapStatus | "known", range = false): string {
  return status === "not-held"
    ? (range ? "The tournament was not held during these years." : "The tournament was not held this year.")
    : status === "canceled"
      ? "The tournament was canceled during the COVID-19 pandemic."
      : "The winning team for this year has not yet been identified.";
}
