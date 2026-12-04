/* Check the site's calculations (js/stats.js) against the pandas answers
   (data/answers_reference.json, made by scripts/compute_answers.py).

   Run from the repository root:  node scripts/check_answers.js
   Prints one line per check and exits with an error if any number differs. */
const fs = require("fs");
const S = require("../js/stats.js");

const data = JSON.parse(fs.readFileSync("data/sales_compact.json", "utf8"));
const ref = JSON.parse(fs.readFileSync("data/answers_reference.json", "utf8"));
const rows = S.expandRows(data);
const city = (i) => data.cities[i].name;
const camp = (i) => data.campuses[i];
let failures = 0;

function check(label, got, want) {
  const ok = typeof want === "number" ? Math.abs(got - want) < 1e-6 * Math.max(1, Math.abs(want)) : JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}: ${JSON.stringify(got)}${ok ? "" : " (expected " + JSON.stringify(want) + ")"}`);
}
const names = (list, f) => list.map(f).sort();

const r1 = S.q1(rows);
check("Q1 answer", names(r1.answer, (d) => city(d.c)), ref.Q1.answer);
for (const d of r1.by) check(`Q1 median ${city(d.c)}`, d.median, ref.Q1.median_by_city[city(d.c)]);

const r2 = S.q2(rows);
check("Q2 answer", names(r2.answer, (d) => city(d.c)), ref.Q2.answer);
for (const d of r2.by) check(`Q2 gap ${city(d.c)}`, d.gap, ref.Q2.by_city[city(d.c)].gap_pct);

const r3 = S.q3(rows);
for (const d of r3.by) check(`Q3 ranks ${city(d.c)}`, [d.rankAll, d.rankValid], [ref.Q3.by_city[city(d.c)].rank_all, ref.Q3.by_city[city(d.c)].rank_valid]);

const r4 = S.q4(rows);
check("Q4 largest", names(r4.largest, (d) => camp(d.u)), ref.Q4.largest_increase);
check("Q4 decreases", names(r4.decreases, (d) => camp(d.u)), ref.Q4.decreases);
for (const d of r4.by) check(`Q4 change ${camp(d.u)}`, d.change, ref.Q4.by_campus[camp(d.u)].pct_change);

const r5 = S.q5(rows);
check("Q5 slowest", names(r5.slowest, (d) => camp(d.u)), ref.Q5.slowest);
check("Q5 fastest", names(r5.fastest, (d) => camp(d.u)), ref.Q5.fastest);
for (const d of r5.by) check(`Q5 median ${camp(d.u)}`, d.median, ref.Q5.by_campus[camp(d.u)].median);

const r6 = S.q6(rows);
check("Q6 highest", names(r6.highest, (d) => camp(d.u)), ref.Q6.highest);
check("Q6 lowest", names(r6.lowest, (d) => camp(d.u)), ref.Q6.lowest);
for (const d of r6.by) check(`Q6 burden ${camp(d.u)}`, d.burden, ref.Q6.by_campus[camp(d.u)].burden_pct);

for (const e of ref.examples.Q7) {
  const r = S.q7(rows, e.beds);
  check(`Q7 beds=${e.beds} lowest`, names(r.answer, (d) => city(d.c)), e.lowest);
  for (const d of r.by) check(`Q7 beds=${e.beds} ${city(d.c)}`, [d.median, d.n], [e.by_city[city(d.c)].median, e.by_city[city(d.c)].size]);
}
for (const e of ref.examples.Q8) {
  const r = S.q8(rows, e.range[0], e.range[1]);
  check(`Q8 ${e.range} shortest`, names(r.answer, (d) => city(d.c)), e.shortest);
  for (const d of r.by) check(`Q8 ${e.range} ${city(d.c)}`, [d.median, d.n], [e.by_city[city(d.c)].median, e.by_city[city(d.c)].size]);
}
for (const e of ref.examples.Q9) {
  const r = S.q9(rows, data.cities.findIndex((c) => c.name === e.city), e.year);
  check(`Q9 ${e.city} ${e.year} counts`, r.counts, e.counts);
  check(`Q9 ${e.city} ${e.year} busiest`, r.busiest.map((d) => d.month), e.busiest_months);
}
for (const e of ref.examples.Q10) {
  const r = S.q10(rows, data.campuses.indexOf(e.campus), e.budget, e.min_beds);
  check(`Q10 ${e.campus} ${e.budget} ${e.min_beds}`, [r.median, r.n], [e.median_miles, e.sales]);
}

const p = S.p1(rows);
check("P1 overall [both, med, med0]", [p.both, p.med, p.med0], [ref.P1.overall.both, ref.P1.overall.med, ref.P1.overall.med0]);
check("P1 overall mean", p.mean, ref.P1.overall.mean);
check("P1 overall mean0", p.mean0, ref.P1.overall.mean0);
check("P1 fastest", names(p.fastest, (d) => camp(d.u)), ref.P1.fastest);
check("P1 fastest0", names(p.fastest0, (d) => camp(d.u)), ref.P1.fastest0);
for (const d of p.by) {
  const e = ref.P1.by_campus[camp(d.u)];
  check(`P1 ${camp(d.u)} [med, med0, rank, rank0]`, [d.med, d.med0, d.rank, d.rank0], [e.med, e.med0, e.rank, e.rank0]);
  check(`P1 ${camp(d.u)} missing %`, d.missing, e.missing_pct);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
