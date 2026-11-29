import { day, firstQualifyingDate, iso, makeTimeline, presence, target } from "./model.mjs";

const get = id => document.getElementById(id);
const form = get("calculator");
const groups = [
  { id: "trips", button: "add-trip", labels: ["Departure date", "Return date"], name: "trip" },
  { id: "temporary", button: "add-status", labels: ["Status start", "Status end"], name: "status period" },
  { id: "excluded", button: "add-exclusion", labels: ["Excluded from", "Excluded through"], name: "excluded period" },
];
let evaluated = false;

function addRow(group, dates = [], focus = true) {
  const row = document.createElement("div");
  row.className = "date-row";
  group.labels.forEach((text, i) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    label.textContent = text;
    input.type = "date";
    input.value = dates[i] ?? "";
    label.append(input);
    row.append(label);
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Remove";
  remove.setAttribute("aria-label", `Remove ${group.name}`);
  remove.addEventListener("click", () => {
    row.remove();
    if (evaluated) render();
    get(group.button).focus();
  });
  row.append(remove);
  get(group.id).append(row);
  if (focus) row.querySelector("input").focus();
}

function readRows(group) {
  return Array.from(get(group.id).children).map((row, index) => {
    const [start, end] = Array.from(row.querySelectorAll("input"), input => input.value);
    if ((start || end) && !(start && end)) throw new Error(`Enter both dates for ${group.name} ${index + 1}.`);
    return { start, end };
  }).filter(row => row.start);
}

function paragraph(text) {
  const p = document.createElement("p");
  p.textContent = text;
  return p;
}

function render() {
  get("print").disabled = true;
  get("print-summary").replaceChildren();
  try {
    const end = day(get("application").value);
    const permanent = get("pr").value;
    const [trips, temporary, excluded] = groups.map(readRows);
    const timeline = makeTimeline({ permanent, trips, temporary, excluded });
    if (end <= timeline.pr) throw new Error("Choose an application date after becoming a permanent resident.");
    const counts = presence(timeline, end);
    const header = document.createElement("strong");
    header.textContent = `${counts.credit.toLocaleString("en-CA")} of ${target.toLocaleString("en-CA")} credited days`;
    const dates = paragraph(`Window: ${iso(counts.start)} to ${iso(end - 1)}. The application date is excluded.`);
    const breakdown = paragraph(`${counts.prDays} PR days + ${counts.prePrCredit} pre-PR credits from ${counts.prePrDays} days. Full days away: ${counts.awayDays}. Other excluded days: ${counts.excludedDays}.`);
    const first = firstQualifyingDate(timeline, end, counts.credit);
    const estimate = counts.credit >= target ? "You reach the physical-presence threshold on the selected date."
      : first === null ? "No qualifying date was found in the five-year projection."
        : `Projected first date at the threshold: ${iso(first)}, assuming no additional travel or exclusions.`;
    get("summary").replaceChildren(header, dates, breakdown, paragraph(estimate));
    const heading = document.createElement("h2");
    heading.textContent = "Travel and status dates";
    get("print-summary").append(heading,
      paragraph(`Permanent residence: ${permanent}. Proposed application: ${iso(end)}.`));
    for (const [name, rows] of [["Trip", trips], ["Pre-PR status", temporary], ["Excluded period", excluded]]) {
      const ordered = [...rows].sort((a, b) => a.start.localeCompare(b.start));
      for (const row of ordered) get("print-summary").append(paragraph(`${name}: ${row.start} to ${row.end}`));
    }
    get("status").textContent = "";
    get("print").disabled = false;
  } catch (error) {
    get("status").textContent = error.message;
    get("summary").textContent = "Correct the dates to see the estimate.";
  }
}

for (const group of groups) get(group.button).addEventListener("click", () => addRow(group));
form.addEventListener("submit", event => {
  event.preventDefault();
  evaluated = true;
  render();
});
form.addEventListener("input", () => { if (evaluated) render(); });
function reset() {
  evaluated = false;
  form.reset();
  for (const group of groups) get(group.id).replaceChildren();
  get("summary").textContent = "Enter your dates to see your estimated count.";
  get("status").textContent = "";
  get("print").disabled = true;
  get("print-summary").replaceChildren();
}
get("clear").addEventListener("click", reset);
get("example").addEventListener("click", () => {
  reset();
  get("pr").value = "2023-07-01";
  get("application").value = "2026-07-01";
  addRow(groups[0], ["2025-07-01", "2025-07-15"], false);
  addRow(groups[0], ["2025-08-15", "2025-08-15"], false);
  addRow(groups[1], ["2023-05-01", "2023-06-30"], false);
  evaluated = true;
  render();
});
get("print").addEventListener("click", () => window.print());
if (document.body.dataset.workedExample) get("example").click();
