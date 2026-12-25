const $ = (id) => document.getElementById(id);

// Monthly rent by home type, and how other prices compare with Dubai. Edit these to update the estimates.
const EMIRATES = {
  dubai: { name: "Dubai", level: 1, rent: { bedspace: 800, partition: 1200, studio: 4000, "1bed": 6500, "2bed": 9000, "3bed": 12000, villa: 18000 } },
  abudhabi: { name: "Abu Dhabi", level: 1.05, rent: { bedspace: 850, partition: 1300, studio: 4200, "1bed": 6800, "2bed": 9500, "3bed": 12500, villa: 19000 } },
  sharjah: { name: "Sharjah", level: 0.8, rent: { bedspace: 600, partition: 900, studio: 2500, "1bed": 4000, "2bed": 5500, "3bed": 7000, villa: 10000 } },
  ajman: { name: "Ajman", level: 0.7, rent: { bedspace: 500, partition: 750, studio: 2000, "1bed": 3200, "2bed": 4500, "3bed": 6000, villa: 8500 } },
  rasalkhaimah: { name: "Ras Al Khaimah", level: 0.75, rent: { bedspace: 550, partition: 800, studio: 2200, "1bed": 3500, "2bed": 4800, "3bed": 6500, villa: 9000 } },
  fujairah: { name: "Fujairah", level: 0.72, rent: { bedspace: 520, partition: 780, studio: 2100, "1bed": 3300, "2bed": 4600, "3bed": 6200, villa: 8800 } },
  ummalquwain: { name: "Umm Al Quwain", level: 0.68, rent: { bedspace: 480, partition: 700, studio: 1900, "1bed": 3000, "2bed": 4200, "3bed": 5800, villa: 8000 } },
};
const HOMES = { bedspace: "Bedspace", partition: "Partition room", studio: "Studio", "1bed": "1 bedroom", "2bed": "2 bedrooms", "3bed": "3 bedrooms", villa: "Villa" };
const LINES = { rent: "Rent", bills: "Bills and internet", transport: "Transport", food: "Food and groceries", health: "Healthcare", fun: "Leisure", family: "Money sent home", loans: "Loans and cards", other: "Everything else" };
const SETUP = ["emirate", "people", "home", "lifestyle", "transport", "dining"];
const KEY = "uae-budget-v1";
const STYLE = { budget: 0.8, moderate: 1, comfortable: 1.3, luxury: 2 };

function estimate(s, emirate = s.emirate) {
  const { rent, level } = EMIRATES[emirate];
  const n = Number(s.people);
  const shared = s.home === "bedspace" || s.home === "partition";
  const r10 = (x) => Math.round(x / 10) * 10;
  return {
    rent: rent[s.home] * (s.home === "bedspace" ? n : 1), // a bedspace is priced per person
    bills: r10((shared ? 200 : 500 + n * 100 + (s.home === "villa" ? 300 : 0)) * level),
    transport: r10({ public: 300, car: 1500 + n * 100, multiple: 2500 + n * 150 }[s.transport] * level * Math.min(STYLE[s.lifestyle], 1.5)),
    food: r10(n * 600 * { home: 1, mixed: 1.5, frequent: 2.2 }[s.dining] * STYLE[s.lifestyle] * level),
    health: r10(n * 200 * level),
    fun: r10(n * { budget: 200, moderate: 400, comfortable: 700, luxury: 1200 }[s.lifestyle] * level),
    family: 0, loans: 0, other: 0,
  };
}

const state = {
  salary: "", extra: "", own: {}, spent: [],
  setup: { emirate: "dubai", people: "1", home: "studio", lifestyle: "moderate", transport: "public", dining: "mixed" },
};
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old) {
    Object.assign(state, { salary: old.salary ?? "", extra: old.extra ?? "", own: old.own || {}, spent: Array.isArray(old.spent) ? old.spent : [] });
    Object.assign(state.setup, old.setup);
  }
} catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

const nf = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const aed = (n) => (Math.round(n) < 0 ? "−" : "") + "AED " + nf.format(Math.abs(n));
const num = (v) => Math.max(0, Number(v) || 0);
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
function make(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
const fill = (sel, map) => sel.append(...Object.entries(map).map(([v, t]) => new Option(t, v)));
function bar(name, value, share) {
  const li = make("li"), head = make("div"), track = make("div", undefined, "track"), i = make("i");
  head.append(make("span", name), make("strong", value));
  i.style.width = Math.min(100, Math.max(0, share * 100)) + "%";
  track.append(i);
  li.append(head, track);
  return li;
}

fill($("emirate"), Object.fromEntries(Object.entries(EMIRATES).map(([k, e]) => [k, e.name])));
fill($("home"), HOMES);
fill($("cat"), LINES);
for (const [k, name] of Object.entries(LINES)) {
  const label = make("label", name + " (AED)"), input = make("input");
  Object.assign(input, { id: "line-" + k, type: "number", min: 0, step: "any", inputMode: "decimal" });
  input.addEventListener("input", () => {
    if (input.value === "") delete state.own[k]; else state.own[k] = num(input.value);
    update();
  });
  input.addEventListener("blur", update);
  label.append(input);
  $("lines").append(label);
}

const budget = () => ({ ...estimate(state.setup), ...state.own });

function update() {
  save();
  const plan = budget(), costs = sum(plan), income = num(state.salary) + num(state.extra), left = income - costs;
  for (const k in LINES) {
    const input = $("line-" + k);
    if (input !== document.activeElement) input.value = plan[k];
    else if (input.value === "") input.placeholder = plan[k];
  }
  $("reset").hidden = !Object.keys(state.own).length;
  $("left-label").textContent = left < 0 && income ? "Short each month" : "Left each month";
  $("left").textContent = income ? aed(Math.abs(left)) : "Add your salary";
  $("peek").textContent = `${$("left-label").textContent}: ${aed(Math.abs(left))}`;
  $("income").textContent = aed(income);
  $("costs").textContent = aed(costs);
  $("rate").textContent = income ? Math.max(0, Math.round((left / income) * 100)) + "%" : "–";
  $("year").textContent = income ? aed(left * 12) : "–";
  $("need").textContent = aed(costs / 0.8);
  const top = Object.entries(plan).sort((a, b) => b[1] - a[1]).filter(([, v]) => v > 0);
  $("advice").textContent = !income ? "Your costs are already estimated below."
    : left < 0 ? `Your biggest cost is ${LINES[top[0][0]].toLowerCase()}, at ${aed(top[0][1])} a month.`
    : left / income >= 0.2 ? "You keep at least 20% of what you earn."
    : `To keep 20%, spend ${aed(income * 0.2 - left)} less a month.`;
  $("bars").replaceChildren(...top.map(([k, v]) => bar(LINES[k], `${aed(v)} (${Math.round((v / costs) * 100)}%)`, v / costs)));
  $("table").replaceChildren(...Object.keys(EMIRATES).map((k) => {
    const e = estimate(state.setup, k), all = sum(e), tr = make("tr"), th = make("th", EMIRATES[k].name);
    th.scope = "row";
    if (k === state.setup.emirate) tr.className = "on";
    tr.append(th, make("td", nf.format(e.rent)), make("td", nf.format(all)), make("td", income ? nf.format(income - all) : "–"));
    return tr;
  }));
  tracker(plan);
}

// On phones, keep the result in view while the form is being filled in.
let formSeen = false;
const peek = () => { $("peek").hidden = !formSeen || !(num(state.salary) + num(state.extra)); };
new IntersectionObserver(([e]) => { formSeen = e.isIntersecting; peek(); }, { rootMargin: "0px 0px -35% 0px" }).observe($("form"));
$("form").addEventListener("input", peek);

const now = new Date();
let shown = new Date(now.getFullYear(), now.getMonth(), 1);
const pad = (n) => String(n).padStart(2, "0");
const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
$("date").value = `${ym(now)}-${pad(now.getDate())}`;

function tracker(plan) {
  $("month").textContent = shown.toLocaleDateString("en", { month: "long", year: "numeric" });
  const list = state.spent.filter((x) => x.date.startsWith(ym(shown))).sort((a, b) => b.date.localeCompare(a.date));
  $("empty").hidden = list.length > 0;
  $("csv").hidden = !state.spent.length;
  $("entries").replaceChildren(...list.map((x) => {
    const li = make("li"), p = make("p", x.note || LINES[x.cat]), del = make("button", "Delete", "btn small");
    p.append(make("span", `${new Date(x.date + "T00:00").toLocaleDateString("en", { day: "numeric", month: "short" })}, ${LINES[x.cat]}`));
    del.type = "button";
    del.setAttribute("aria-label", `Delete ${x.note || LINES[x.cat]}, ${aed(x.amount)}`);
    del.addEventListener("click", () => { state.spent.splice(state.spent.indexOf(x), 1); update(); });
    li.append(p, make("strong", "AED " + x.amount.toLocaleString("en")), del);
    return li;
  }));
  const spent = {};
  list.forEach((x) => { spent[x.cat] = (spent[x.cat] || 0) + x.amount; });
  const row = (name, used, planned) => bar(name, used > planned ? `${aed(used)}, over by ${aed(used - planned)}` : `${aed(used)} of ${aed(planned)}`, planned ? used / planned : used ? 1 : 0);
  $("actual").replaceChildren(row("Total", sum(spent), sum(plan)),
    ...Object.keys(LINES).filter((k) => plan[k] || spent[k]).map((k) => row(LINES[k], spent[k] || 0, plan[k])));
}

for (const id of ["salary", "extra"]) {
  $(id).value = state[id];
  $(id).addEventListener("input", (e) => { state[id] = e.target.value; e.target.setAttribute("aria-invalid", Number(e.target.value) < 0); update(); });
}
for (const id of SETUP) {
  $(id).value = state.setup[id];
  if (!$(id).value) $(id).selectedIndex = 0;
  state.setup[id] = $(id).value;
  $(id).addEventListener("change", (e) => { state.setup[id] = e.target.value; update(); });
}
$("form").addEventListener("submit", (e) => e.preventDefault());
$("reset").addEventListener("click", () => { state.own = {}; update(); });
$("add").addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = Number($("amount").value), date = $("date").value;
  if (!(amount > 0) || !date) return;
  state.spent.push({ date, cat: $("cat").value, amount, note: $("memo").value.trim() });
  shown = new Date(date.slice(0, 4), date.slice(5, 7) - 1, 1);
  $("amount").value = $("memo").value = "";
  update();
  $("amount").focus();
});
const move = (n) => { shown = new Date(shown.getFullYear(), shown.getMonth() + n, 1); update(); };
$("prev").addEventListener("click", () => move(-1));
$("next").addEventListener("click", () => move(1));
$("csv").addEventListener("click", () => {
  // A leading apostrophe stops a spreadsheet from running a note as a formula.
  const cell = (v) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [["Date", "Category", "Amount (AED)", "Note"], ...[...state.spent].sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, LINES[x.cat], x.amount, x.note])];
  const a = make("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  a.download = "uae-spending.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$("clear").addEventListener("click", () => {
  if (!confirm("Delete your salary, budget and all spending from this browser? This can't be undone.")) return;
  try { localStorage.removeItem(KEY); } catch {}
  Object.assign(state, { salary: "", extra: "", own: {}, spent: [] });
  $("salary").value = $("extra").value = "";
  update();
});

const theme = (t) => { document.documentElement.dataset.theme = t; const other = t === "dark" ? "Light" : "Dark"; $("theme").textContent = other; $("theme").setAttribute("aria-label", `Switch to ${other.toLowerCase()} mode`); };
let saved = null;
try { saved = localStorage.getItem("theme"); } catch {}
theme(saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
$("theme").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  theme(t);
  try { localStorage.setItem("theme", t); } catch {}
});
update();
