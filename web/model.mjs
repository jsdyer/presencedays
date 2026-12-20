const dayMillis = 86400000;
export const target = 1095;

export function day(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Use a complete calendar date.");
  const stamp = Date.parse(value + "T00:00:00Z");
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== value) throw new Error("Enter a valid calendar date.");
  return stamp / dayMillis;
}

export function iso(value) {
  return new Date(value * dayMillis).toISOString().slice(0, 10);
}

function fiveYearsBefore(value) {
  const [year, month, date] = iso(value).split("-").map(Number);
  const endOfMonth = new Date(Date.UTC(year - 5, month, 0)).getUTCDate();
  return Date.UTC(year - 5, month - 1, Math.min(date, endOfMonth)) / dayMillis;
}

export function makeTimeline({ permanent, trips, temporary, excluded }) {
  const pr = day(permanent);
  const absences = trips.map(({ start, end }) => [day(start), day(end)]).sort((a, b) => a[0] - b[0]);
  const spans = source => source.map(({ start, end }) => [day(start), day(end)]);
  const statuses = spans(temporary);
  const restrictions = spans(excluded);
  if ([...absences, ...statuses, ...restrictions].some(([start, end]) => end < start)) {
    throw new Error("Each end date must be on or after its start date.");
  }
  if (absences.some(([start], i) => i && absences[i - 1][1] > start)) {
    throw new Error("Trips overlap. Check that each return is on or before the next departure.");
  }
  if (statuses.some(([, end]) => end >= pr)) {
    throw new Error("Pre-PR status must end before the permanent-residence date.");
  }
  return { pr, absences, statuses, restrictions };
}

export function presence(timeline, application) {
  const start = fiveYearsBefore(application);
  const counts = { start, application, prDays: 0, prePrDays: 0, awayDays: 0, excludedDays: 0 };
  for (let d = start; d < application; d++) {
    if (timeline.absences.some(([out, back]) => out < d && d < back)) counts.awayDays++;
    else if (timeline.restrictions.some(([from, until]) => from <= d && d <= until)) counts.excludedDays++;
    else if (d >= timeline.pr) counts.prDays++;
    else if (timeline.statuses.some(([from, until]) => from <= d && d <= until)) counts.prePrDays++;
  }
  counts.prePrCredit = Math.min(365, counts.prePrDays / 2);
  counts.credit = counts.prDays + counts.prePrCredit;
  return counts;
}

export function firstQualifyingDate(timeline, start, knownCredit) {
  if (knownCredit >= target) return start;
  // Evaluate the rolling window for each day. Credits can fall as past days age out.
  for (let d = Math.max(start + 1, timeline.pr + 730); d <= start + 1830; d++) {
    if (presence(timeline, d).credit >= target) return d;
  }
  return null;
}

// Annotate a validated trip with its contribution to the existing awayDays count.
// Departure, return and proposed application dates are outside the interval.
export function tripDaysInWindow(departure, back, counts) {
  return Math.max(0, Math.min(day(back), counts.application) -
    Math.max(day(departure) + 1, counts.start));
}
