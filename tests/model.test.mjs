import test from "node:test";
import assert from "node:assert/strict";
import { day, firstQualifyingDate, iso, makeTimeline, presence, tripDaysInWindow } from "../web/model.mjs";

const base = { permanent: "2023-07-01", trips: [], temporary: [], excluded: [] };

test("counts calendar days, omits the application day, and clips the rolling window", () => {
  const result = presence(makeTimeline(base), day("2026-07-01"));
  assert.equal(result.prDays, 1096);
  assert.equal(iso(result.start), "2021-07-01");
  assert.equal(iso(presence(makeTimeline(base), day("2028-02-29")).start), "2023-02-28");
  assert.throws(() => day("2025-02-29"));
});

test("counts only full days abroad and de-duplicates overlapping pre-PR status", () => {
  const trips = [{ start: "2025-07-01", end: "2025-07-15" }, { start: "2025-08-15", end: "2025-08-15" }];
  const temporary = [{ start: "2023-05-01", end: "2023-06-30" }, { start: "2023-06-25", end: "2023-06-30" }];
  const result = presence(makeTimeline({ ...base, trips, temporary }), day("2026-07-01"));
  assert.equal(result.awayDays, 13);
  assert.equal(result.prePrCredit, 30.5);
  assert.equal(result.credit, 1113.5);
});

test("finds the projected date while applying planned travel and the pre-PR cap", () => {
  const temporal = makeTimeline({ ...base, temporary: [{ start: "2019-01-01", end: "2023-06-30" }],
    trips: [{ start: "2025-05-11", end: "2025-07-20" }] });
  const proposed = day("2025-05-12");
  const counts = presence(temporal, proposed);
  assert.equal(counts.prePrCredit, 365);
  const first = firstQualifyingDate(temporal, proposed, counts.credit);
  assert.ok(first > proposed);
  assert.equal(presence(temporal, first - 1).credit, 1094);
  assert.equal(presence(temporal, first).credit, 1095);
});

test("rejects overlapping absences and pre-PR status that extends into PR", () => {
  assert.throws(() => makeTimeline({ ...base, trips: [
    { start: "2024-03-01", end: "2024-03-10" }, { start: "2024-03-05", end: "2024-03-08" },
  ] }), /overlap/);
  assert.throws(() => makeTimeline({ ...base, temporary: [{ start: "2023-06-01", end: "2023-07-02" }] }), /Pre-PR/);
});

test("trip annotations reconcile with the estimate at both window boundaries", () => {
  const trips = [
    {start: "2021-06-28", end: "2021-07-02"},
    {start: "2023-03-04", end: "2023-03-04"},
    {start: "2025-07-01", end: "2025-07-15"},
    {start: "2026-06-28", end: "2026-07-04"},
    {start: "2026-07-04", end: "2026-07-06"},
  ];
  const counts = presence(makeTimeline({ ...base, trips }), day("2026-07-01"));
  const annotations = trips.map(trip => tripDaysInWindow(trip.start, trip.end, counts));
  assert.deepEqual(annotations, [1, 0, 13, 2, 0]);
  assert.equal(annotations.reduce((a, b) => a + b), counts.awayDays);
});
