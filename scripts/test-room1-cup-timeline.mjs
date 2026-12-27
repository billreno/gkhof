import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
async function load(name) {
  const source = fs.readFileSync(path.join(root, "src", name + ".ts"), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}
const data = await load("archiveRoom1CupsData");
const { cupTimeline, cupYearLabel, cupGapLabel } = await load("archiveRoom1CupTimeline");
const college = await load("archiveRoom1Data");

const cases = [
  ["usoc", data.ROOM1_USOC_CHAMPIONS, 1914, 2026, { 2020: "canceled", 2021: "canceled" }],
  ["usasa-open", data.ROOM1_USASA_OPEN_CHAMPIONS, 1996, 2016, {}],
  ["usasa-amateur", data.ROOM1_USASA_AMATEUR_CHAMPIONS, 1980, 2026,
    Object.fromEntries([
      [2012, "not-held"],
      ...[2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022].map((y) => [y, "unidentified"]),
    ])],
];
for (const [competition, records, from, to, expected] of cases) {
  const slots = cupTimeline(competition, records);
  const expectedYears = Array.from({ length: to - from + 1 }, (_, i) => to - i)
    .filter((y) => competition !== "usasa-amateur" || y < 2009 || y > 2011);
  assert.deepEqual(slots.map((s) => s.year), expectedYears);
  if (competition === "usasa-amateur") {
    const condensed = slots.filter((s) => s.status === "not-held");
    assert.deepEqual(condensed, [{ year: 2012, startYear: 2009, record: null, status: "not-held" }]);
    assert.equal(cupYearLabel(condensed[0]), "2009–12");
    assert.equal(cupGapLabel(condensed[0].status), "Not held");
    assert.deepEqual(
      cupTimeline(competition, records, 2008, 2013).map((s) => [cupYearLabel(s), s.status]),
      [["2013", "known"], ["2009–12", "not-held"], ["2008", "known"]],
    );
    assert.deepEqual(
      cupTimeline(competition, records, 2015, 2022).map((s) => [cupYearLabel(s), s.status]),
      [2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015].map((y) => [String(y), "unidentified"]),
    );
  }
  const gaps = {};
  for (const slot of slots) {
    if (slot.record) {
      assert.equal(slot.status, "known");
      assert.ok(records.includes(slot.record));
    } else gaps[slot.year] = slot.status;
  }
  assert.deepEqual(gaps, expected);
  assert.deepEqual(slots.filter((s) => s.record).map((s) => s.record), [...records].reverse());
  console.log("PASS", competition, slots.length, "chronological years");
}
for (const [competition, year, keeper] of [
  [data.ROOM1_USASA_OPEN_CHAMPIONS, 2012, "Kelsey Devonshire"],
  [data.ROOM1_USASA_OPEN_CHAMPIONS, 2010, "Tatiana Saunders"],
  [data.ROOM1_USASA_AMATEUR_CHAMPIONS, 2024, "Breanna Empey"],
  [data.ROOM1_USASA_AMATEUR_CHAMPIONS, 2025, "Breanna Empey"],
]) assert.equal(competition.find((r) => r.year === year)?.goalkeeper, keeper);

for (const gender of ["men", "women"]) {
  const from = college.ROOM1_D1_COVERAGE[gender + "From"];
  const to = college.ROOM1_D1_COVERAGE[gender + "To"];
  const champs = college.ROOM1_COLLEGE_RECORDS.filter((r) => r.gender === gender && r.role === "National Champion");
  for (let year = from; year <= to; year++) {
    assert.ok(champs.some((r) => r.year === year && r.school && r.keeper), gender + " college champion " + year);
  }
  console.log("PASS NCAA", gender, from + "–" + to);
}
