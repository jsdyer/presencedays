import { day, firstQualifyingDate, iso, makeTimeline, presence, target, tripDaysInWindow } from "./model.mjs?v=diary";

const get = id => document.getElementById(id);
const form = get("calculator");
const groups = [
  { id: "trips", button: "add-trip", labels: ["Departure date", "Return date"], name: "trip" },
  { id: "temporary", button: "add-status", labels: ["Status start", "Status end"], name: "status period" },
  { id: "excluded", button: "add-exclusion", labels: ["Excluded from", "Excluded through"], name: "excluded period" },
];
let evaluated = false;
const summary = get("summary");
summary.tabIndex = -1;
function action(label, handle) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", handle);
  return button;
}

// Keep one removed row per section only until undo, another removal or reset.
for (const group of groups) {
  group.undo = action("Undo removal", () => {
    const { row, index } = group.removed;
    const list = get(group.id);
    list.insertBefore(row, list.children[index] ?? null);
    group.removed = null;
    group.undo.hidden = true;
    if (evaluated) render();
    row.querySelector("input").focus();
  });
  group.undo.hidden = true;
  group.undo.className = "undo";
  get(group.button).after(group.undo);
}

// Change the actual input so the displayed estimate and the printout stay in sync.
const shift = document.createElement("div");
shift.className = "adjust";
const proposed = paragraph("");
proposed.id = "proposed";
const earlier = action("−7 days", () => moveBy(-7));
const later = action("+7 days", () => moveBy(7));
const edit = action("Edit dates ↑", () => get("application").focus());
shift.hidden = true;
shift.append(proposed, earlier, later, edit);
summary.after(shift);

function moveBy(offset) {
  get("application").value = iso(day(get("application").value) + offset);
  render();
  if (document.activeElement === document.body || document.activeElement?.disabled) summary.focus();
}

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
  const remove = action("Remove", () => {
    group.removed = { row, index: Array.from(get(group.id).children).indexOf(row) };
    group.undo.hidden = false;
    row.remove();
    if (evaluated) render();
    group.undo.focus();
  });
  remove.className = "remove";
  remove.setAttribute("aria-label", `Remove ${group.name}`);
  row.append(remove);
  if (group.id === "trips") {
    const [out, back] = row.querySelectorAll("input");
    const same = action("Same day", () => {
      back.value = out.value;
      back.focus();
      back.dispatchEvent(new Event("input", { bubbles: true }));
    });
    same.disabled = !out.value;
    out.addEventListener("input", () => { same.disabled = !out.value; });
    same.className = "same";
    const count = paragraph("");
    count.className = "trip-count";
    row.append(same, count);
  }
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

function clearEstimate() {
  shift.hidden = true;
  proposed.textContent = "";
  for (const note of form.querySelectorAll(".trip-count")) note.textContent = "";
  get("print").disabled = true;
  get("print-summary").replaceChildren();
}

function render() {
  clearEstimate();
  try {
    const end = day(get("application").value);
    const permanent = get("pr").value;
    const [trips, temporary, excluded] = groups.map(readRows);
    const timeline = makeTimeline({ permanent, trips, temporary, excluded });
    if (end <= timeline.pr) throw new Error("Choose an application date after becoming a permanent resident.");
    const counts = presence(timeline, end);
    for (const row of get("trips").children) {
      const [out, back] = row.querySelectorAll("input");
      if (!out.value) continue;
      const n = tripDaysInWindow(out.value, back.value, counts);
      row.querySelector(".trip-count").textContent =
        `${n} full ${n === 1 ? "day" : "days"} away in this window`;
    }
    const header = document.createElement("strong");
    header.textContent = `${counts.credit.toLocaleString("en-CA")} of ${target.toLocaleString("en-CA")} credited days`;
    const dates = paragraph(`Window: ${iso(counts.start)} to ${iso(end - 1)}. The application date is excluded.`);
    const breakdown = paragraph(`${counts.prDays} PR days + ${counts.prePrCredit} pre-PR credits from ${counts.prePrDays} days. Full days away: ${counts.awayDays}. Other excluded days: ${counts.excludedDays}.`);
    const first = firstQualifyingDate(timeline, end, counts.credit);
    const estimate = counts.credit >= target ? "You reach the physical-presence threshold on the selected date."
      : first === null ? "No qualifying date was found in the five-year projection."
        : `Projected first date at the threshold: ${iso(first)}, assuming no additional travel or exclusions.`;
    const meter = document.createElement("progress");
    meter.max = target;
    meter.value = Math.min(target, counts.credit);
    meter.setAttribute("aria-label", "Progress toward the credited day threshold");
    const difference = Math.abs(counts.credit - target);
    const balance = paragraph(difference === 0 ? "At the threshold" :
      `${difference.toLocaleString("en-CA")} ${difference === 1 ? "day" : "days"} ${counts.credit < target ? "below" : "above"} the threshold`);
    balance.className = "balance";
    summary.replaceChildren(header, meter, balance, dates, breakdown, paragraph(estimate));
    proposed.textContent = `Proposed application · ${iso(end)}`;
    earlier.disabled = end - 7 <= timeline.pr;
    later.disabled = end + 7 > day("9999-12-31");
    shift.hidden = false;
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
  if (get("print").disabled) get("status").scrollIntoView({ block: "center" });
  else summary.focus();
});
form.addEventListener("input", () => { if (evaluated) render(); });
function reset() {
  evaluated = false;
  form.reset();
  for (const group of groups) {
    get(group.id).replaceChildren();
    group.removed = null;
    group.undo.hidden = true;
  }
  get("summary").textContent = "Enter your dates to see your estimated count.";
  get("status").textContent = "";
  clearEstimate();
}
get("clear").addEventListener("click", () => {
  reset();
  get("pr").focus();
});
get("example").addEventListener("click", event => {
  if (Array.from(form.querySelectorAll("input")).some(input => input.value) &&
      !window.confirm("Replace the dates in your diary with example dates?")) return;
  reset();
  get("pr").value = "2023-07-01";
  get("application").value = "2026-07-01";
  addRow(groups[0], ["2025-07-01", "2025-07-15"], false);
  addRow(groups[0], ["2025-08-15", "2025-08-15"], false);
  addRow(groups[1], ["2023-05-01", "2023-06-30"], false);
  evaluated = true;
  render();
  if (event.isTrusted) summary.focus();
});
get("print").addEventListener("click", () => window.print());
if (document.body.dataset.workedExample) get("example").click();
