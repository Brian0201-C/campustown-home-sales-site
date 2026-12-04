/* Calculations for the graded questions. No drawing here, so the same code can be
   checked outside the browser against scripts/compute_answers.py. */
(function (root) {
  "use strict";

  const PRICE_MIN = 10000;
  const PRICE_MAX = 5000000;
  const EPS = 1e-9;

  const isValidPrice = (p) => p >= PRICE_MIN && p <= PRICE_MAX;

  function median(values) {
    if (!values.length) return null;
    const s = Float64Array.from(values).sort();
    const mid = s.length >> 1;
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function mean(values) {
    if (!values.length) return null;
    let t = 0;
    for (const v of values) t += v;
    return t / values.length;
  }

  function groupBy(rows, keyFn) {
    const m = new Map();
    for (const r of rows) {
      const k = keyFn(r);
      if (k === null || k === undefined) continue;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return m;
  }

  const close = (a, b) => Math.abs(a - b) <= EPS * Math.max(1, Math.abs(a), Math.abs(b));

  /* Every item whose value equals the best one, so ties are all reported. */
  function best(items, valueKey, which) {
    const vals = items.map((d) => d[valueKey]).filter((v) => v !== null);
    if (!vals.length) return [];
    const target = which === "max" ? Math.max(...vals) : Math.min(...vals);
    return items.filter((d) => d[valueKey] !== null && close(d[valueKey], target));
  }

  /* Turn columnar JSON into one object per sale. */
  function expandRows(data) {
    const cols = data.rows;
    const keys = Object.keys(cols);
    const n = cols.c.length;
    const rows = new Array(n);
    for (let i = 0; i < n; i++) {
      const r = {};
      for (const k of keys) r[k] = cols[k][i];
      rows[i] = r;
    }
    return rows;
  }

  // Q1. Highest median sale price by city (valid price)
  function q1(rows) {
    const g = groupBy(rows.filter((r) => isValidPrice(r.p)), (r) => r.c);
    const by = [...g].map(([c, rs]) => ({ c, median: median(rs.map((r) => r.p)), n: rs.length }));
    by.sort((a, b) => b.median - a.median);
    return { by, answer: best(by, "median", "max") };
  }

  // Q2. All rows: (mean - median) / median, by city
  function q2(rows) {
    const g = groupBy(rows, (r) => r.c);
    const by = [...g].map(([c, rs]) => {
      const prices = rs.map((r) => r.p);
      const md = median(prices);
      const mn = mean(prices);
      const max = Math.max(...prices);
      // The mean once the single largest sale is set aside, to explain the gap
      const withoutMax = (mn * prices.length - max) / (prices.length - 1);
      return { c, mean: mn, median: md, gap: ((mn - md) / md) * 100, n: rs.length, max, withoutMax };
    });
    by.sort((a, b) => b.gap - a.gap);
    return { by, answer: best(by, "gap", "max") };
  }

  // Q3. Rank cities by mean price, all rows vs valid price (rank 1 = highest mean)
  function q3(rows) {
    const rank = (list) => {
      const out = new Map();
      for (const d of list) out.set(d.c, 1 + list.filter((o) => o.mean > d.mean && !close(o.mean, d.mean)).length);
      return out;
    };
    const means = (rs) => [...groupBy(rs, (r) => r.c)].map(([c, g]) => ({ c, mean: mean(g.map((r) => r.p)) }));
    const all = means(rows);
    const valid = means(rows.filter((r) => isValidPrice(r.p)));
    const rAll = rank(all);
    const rValid = rank(valid);
    const meanValid = new Map(valid.map((d) => [d.c, d.mean]));
    const by = all.map((d) => ({
      c: d.c,
      meanAll: d.mean,
      meanValid: meanValid.get(d.c),
      rankAll: rAll.get(d.c),
      rankValid: rValid.get(d.c),
      change: rAll.get(d.c) - rValid.get(d.c), // positive = moves up once the price rule is applied
    }));
    by.sort((a, b) => a.rankAll - b.rankAll);
    return { by, changed: by.filter((d) => d.change !== 0) };
  }

  // Q4. Campus area median price, 2024 -> 2025 (valid price)
  function q4(rows) {
    const g = groupBy(rows.filter((r) => isValidPrice(r.p) && (r.y === 2024 || r.y === 2025)), (r) => r.u);
    const by = [...g].map(([u, rs]) => {
      const m24 = median(rs.filter((r) => r.y === 2024).map((r) => r.p));
      const m25 = median(rs.filter((r) => r.y === 2025).map((r) => r.p));
      return { u, m24, m25, change: ((m25 - m24) / m24) * 100 };
    });
    by.sort((a, b) => b.change - a.change);
    return { by, largest: best(by, "change", "max"), decreases: by.filter((d) => d.change < 0) };
  }

  // Q5. Campus area median days on market (valid price, both dates)
  function q5(rows) {
    const g = groupBy(rows.filter((r) => isValidPrice(r.p) && r.dom !== null), (r) => r.u);
    const by = [...g].map(([u, rs]) => ({ u, median: median(rs.map((r) => r.dom)), n: rs.length }));
    by.sort((a, b) => b.median - a.median);
    return { by, slowest: best(by, "median", "max"), fastest: best(by, "median", "min") };
  }

  // Q6. Total tax / total sale price by campus area (valid price, 0 < tax < 10% of price)
  function q6(rows) {
    const keep = rows.filter((r) => isValidPrice(r.p) && r.tax !== null && r.tax > 0 && r.tax < 0.1 * r.p);
    const g = groupBy(keep, (r) => r.u);
    const by = [...g].map(([u, rs]) => {
      let tax = 0, price = 0;
      for (const r of rs) { tax += r.tax; price += r.p; }
      return { u, tax, price, burden: (tax / price) * 100, n: rs.length };
    });
    by.sort((a, b) => b.burden - a.burden);
    return { by, highest: best(by, "burden", "max"), lowest: best(by, "burden", "min"), excluded: rows.filter((r) => isValidPrice(r.p)).length - keep.length };
  }

  // Q7. For exactly `beds` bedrooms, the city with the lowest median price (valid price)
  function q7(rows, beds) {
    const g = groupBy(rows.filter((r) => isValidPrice(r.p) && r.bd === beds), (r) => r.c);
    const by = [...g].map(([c, rs]) => ({ c, median: median(rs.map((r) => r.p)), n: rs.length }));
    by.sort((a, b) => a.median - b.median);
    return { by, answer: best(by, "median", "min") };
  }

  // Q8. For a price range (inclusive, clamped to the price scope), shortest median days on market
  function q8(rows, lo, hi) {
    const from = Math.max(lo, PRICE_MIN);
    const to = Math.min(hi, PRICE_MAX);
    const g = groupBy(rows.filter((r) => isValidPrice(r.p) && r.p >= from && r.p <= to && r.dom !== null), (r) => r.c);
    const by = [...g].map(([c, rs]) => ({ c, median: median(rs.map((r) => r.dom)), n: rs.length }));
    by.sort((a, b) => a.median - b.median);
    return { by, answer: best(by, "median", "min"), from, to };
  }

  // Q9. Sales per month for a city and year (all rows with a sale date)
  function q9(rows, c, year) {
    const counts = new Array(12).fill(0);
    for (const r of rows) if (r.c === c && r.y === year && r.m) counts[r.m - 1]++;
    const months = counts.map((n, i) => ({ month: i + 1, n }));
    const total = counts.reduce((a, b) => a + b, 0);
    return { counts, total, busiest: total ? best(months, "n", "max") : [] };
  }

  // Q10. Campus area + maximum budget + minimum bedrooms: median miles to campus (valid price)
  function q10(rows, u, budget, minBeds) {
    const keep = rows.filter((r) => isValidPrice(r.p) && r.u === u && r.p <= budget && r.bd >= minBeds);
    const miles = keep.map((r) => r.mi);
    return { n: keep.length, median: median(miles), miles };
  }

  // P1. Days on market with blank dates left out (the site's rule) vs counted as 0 days
  function p1(rows) {
    const valid = rows.filter((r) => isValidPrice(r.p));
    const g = groupBy(valid, (r) => r.u);
    const rankOf = (list, key) => new Map(list.map((d) => [d.u, 1 + list.filter((o) => o[key] > d[key]).length]));
    const by = [...g].map(([u, rs]) => {
      const kept = rs.filter((r) => r.dom !== null).map((r) => r.dom);
      const zero = rs.map((r) => (r.dom === null ? 0 : r.dom));
      return { u, n: rs.length, both: kept.length, missing: (1 - kept.length / rs.length) * 100, med: median(kept), med0: median(zero) };
    });
    const r1 = rankOf(by, "med"), r0 = rankOf(by, "med0");
    by.forEach((d) => { d.rank = r1.get(d.u); d.rank0 = r0.get(d.u); });
    by.sort((a, b) => b.med - a.med);
    const kept = valid.filter((r) => r.dom !== null).map((r) => r.dom);
    const zero = valid.map((r) => (r.dom === null ? 0 : r.dom));
    return {
      by, n: valid.length, both: kept.length, missing: (1 - kept.length / valid.length) * 100,
      med: median(kept), med0: median(zero), mean: mean(kept), mean0: mean(zero),
      fastest: best(by, "med", "min"), fastest0: best(by, "med0", "min"),
      biggestMove: by.slice().sort((a, b) => Math.abs(b.rank0 - b.rank) - Math.abs(a.rank0 - a.rank))[0],
    };
  }

  const api = { PRICE_MIN, PRICE_MAX, isValidPrice, median, mean, groupBy, best, expandRows, q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, p1 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Stats = api;
})(typeof window !== "undefined" ? window : globalThis);
