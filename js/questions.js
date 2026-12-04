/* Q1 to Q10. All numbers come from js/stats.js, computed from data/sales_compact.json.
   Q1-Q6 always use the full dataset; Q7-Q10 use their own controls, saved in the address bar. */
(function (root) {
  "use strict";
  const S = root.Stats, F = root.Fmt, C = root.Charts, U = root.UrlState;
  const { money, moneyShort, int, pct, signedPct, days, miles, esc, list, MONTHS } = F;

  let data, rows;
  const city = (i) => data.cities[i].name;
  const campus = (i) => data.campuses[i];
  const short = (i) => F.shortCampus(campus(i));
  const el = (id) => document.querySelector(`#${id} [data-chart]`);
  const setAnswer = (id, html) => { document.querySelector(`#${id} [data-answer]`).innerHTML = html; };

  // ---------- Q1 to Q6: full dataset ----------
  function renderQ1() {
    const t = C.theme();
    const r = S.q1(rows);
    const top = r.answer;
    const runnerUp = r.by.find((d) => !top.includes(d));
    const lowest = r.by[r.by.length - 1];
    setAnswer("q1",
      `<strong>${esc(list(top.map((d) => city(d.c))))}</strong> ${top.length > 1 ? "tie for" : "has"} the highest median sale price, <strong>${money(top[0].median)}</strong>` +
      (runnerUp ? `, ahead of ${esc(city(runnerUp.c))} at ${money(runnerUp.median)}` : "") +
      `. The lowest is ${esc(city(lowest.c))} at ${money(lowest.median)}.`);
    C.hbar(el("q1"), r.by.map((d) => ({
      name: city(d.c), value: d.median,
      color: top.includes(d) ? t.accent : t.neutral,
      label: C.narrow() ? moneyShort(d.median) : money(d.median),
      tip: `<b>${esc(city(d.c))}</b><br>Median sale price: ${money(d.median)}<br>Sales: ${int(d.n)}`,
    })), { title: "Median sale price by city", xName: "Median sale price", yName: "City", axisFormat: moneyShort });
  }

  function renderQ2() {
    const t = C.theme();
    const r = S.q2(rows);
    const a = r.answer[0];
    const isDatasetMax = a.max === Math.max(...r.by.map((d) => d.max));
    setAnswer("q2",
      `Using all rows, <strong>${esc(list(r.answer.map((d) => city(d.c))))}</strong> has the largest gap: its mean sale price (${money(a.mean)}) is <strong>${pct(a.gap)}</strong> above its median (${money(a.median)}). ` +
      `The cause is a single extreme sale. ${esc(city(a.c))}'s largest sale is <strong>${money(a.max)}</strong>${isDatasetMax ? ", the largest in the whole dataset," : ""} and that one sale alone lifts the mean by ${money(a.mean - a.withoutMax)}. ` +
      `A median barely moves when one value is extreme, but a mean is pulled toward it.`);
    const node = el("q2");
    const chart = C.get(node);
    const opt = C.base(t, "Mean vs median sale price by city (all rows)", node);
    const isAns = (d) => r.answer.includes(d);
    opt.legend = { top: C.narrow() ? 42 : 0, right: 0, textStyle: { color: t.muted, fontFamily: t.font }, data: ["Median", "Mean"] };
    opt.grid = { left: 8, right: C.narrow() ? 56 : 70, top: C.narrow() ? 92 : 62, bottom: 44, containLabel: true };
    opt.tooltip.trigger = "axis";
    opt.tooltip.axisPointer = { type: "shadow", shadowStyle: { color: t.line, opacity: 0.35 } };
    opt.tooltip.formatter = (ps) => {
      const d = r.by[ps[0].dataIndex];
      return `<b>${esc(city(d.c))}</b><br>Mean: ${money(d.mean)}<br>Median: ${money(d.median)}<br>Gap: ${pct(d.gap)} above the median<br>Sales: ${int(d.n)}`;
    };
    opt.xAxis = Object.assign(C.axis(t), { type: "value", scale: true, name: "Sale price", nameLocation: "middle", nameGap: 30, axisLabel: { color: t.muted, formatter: moneyShort, hideOverlap: true } });
    opt.yAxis = Object.assign(C.axis(t), { type: "category", inverse: true, data: r.by.map((d) => city(d.c)), name: "City", nameLocation: "start", nameGap: 10, nameTextStyle: { color: t.muted, fontFamily: t.font, fontSize: 12, align: "right", fontWeight: 500 }, axisLabel: { color: t.ink, fontSize: C.narrow() ? 11 : 12 }, splitLine: { show: false } });
    opt.series = [
      {
        type: "custom", name: "gap", silent: true, z: 1,
        renderItem: (params, api) => {
          const p1 = api.coord([api.value(1), api.value(0)]);
          const p2 = api.coord([api.value(2), api.value(0)]);
          return { type: "line", shape: { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] }, style: { stroke: api.value(3) ? t.accent : t.neutral, lineWidth: 3 } };
        },
        encode: { x: [1, 2], y: 0 },
        data: r.by.map((d, i) => [i, d.median, d.mean, isAns(d) ? 1 : 0]),
      },
      { type: "scatter", name: "Median", symbolSize: 10, z: 2, itemStyle: { color: t.series }, data: r.by.map((d, i) => [d.median, i]) },
      {
        type: "scatter", name: "Mean", symbolSize: 10, z: 3, itemStyle: { color: t.accent2 },
        data: r.by.map((d, i) => ({ value: [d.mean, i], itemStyle: isAns(d) ? { color: t.accent } : undefined })),
        label: { show: true, position: "right", color: t.ink, fontSize: C.narrow() ? 10 : 12, formatter: (p) => "+" + pct(r.by[p.dataIndex].gap) },
      },
    ];
    chart.setOption(opt, true);
  }

  function renderQ3() {
    const t = C.theme();
    const r = S.q3(rows);
    const ord = (n) => { const sfx = ["th", "st", "nd", "rd"], v = n % 100; return n + (sfx[(v - 20) % 10] || sfx[v] || sfx[0]); };
    const moves = r.changed.map((d) => `${esc(city(d.c))} ${d.change < 0 ? "drops" : "rises"} ${Math.abs(d.change)} place${Math.abs(d.change) > 1 ? "s" : ""} (${ord(d.rankAll)} → ${ord(d.rankValid)})`);
    const biggest = r.changed.slice().sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
    setAnswer("q3", r.changed.length
      ? `Applying the price rule changes the rank of <strong>${r.changed.length} cities</strong>: ${list(moves)}. The other ${r.by.length - r.changed.length} cities keep their rank. ` +
        `${esc(city(biggest.c))} moves most because removing its sales above $5,000,000 lowers its mean from ${money(biggest.meanAll)} to ${money(biggest.meanValid)}.`
      : "No city changes rank when the price rule is applied.");

    const node = el("q3");
    const chart = C.get(node);
    const opt = C.base(t, "Rank by mean sale price, before and after the price rule", node);
    const side = C.narrow() ? 116 : 170;
    opt.grid = { left: side, right: side, top: C.pad(64), bottom: 16 };
    opt.tooltip.trigger = "item";
    opt.xAxis = { type: "category", data: ["All rows", "$10K–$5M only"], boundaryGap: false, position: "top", axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: t.ink, fontWeight: 600, fontSize: 12, margin: 14, interval: 0 }, splitLine: { show: true, lineStyle: { color: t.line } } };
    opt.yAxis = { type: "value", inverse: true, min: 1, max: r.by.length, show: false };
    opt.series = r.by.map((d) => {
      const changed = d.change !== 0;
      const color = d.change < 0 ? t.accent : d.change > 0 ? t.accent2 : t.neutral;
      const nm = C.narrow() ? city(d.c).replace(/, [A-Z]{2}$/, "") : city(d.c);
      const lab = { fontSize: C.narrow() ? 11 : 12, color: changed ? t.ink : t.muted, fontWeight: changed ? 600 : 400, distance: C.narrow() ? 6 : 8 };
      return {
        type: "line", name: city(d.c), z: changed ? 3 : 2,
        data: [
          { value: d.rankAll, label: Object.assign({ show: true, position: "left", formatter: `${nm}  ${d.rankAll}` }, lab) },
          { value: d.rankValid, label: Object.assign({ show: true, position: "right", formatter: `${d.rankValid}  ${nm}` }, lab) },
        ],
        symbol: "circle", symbolSize: changed ? 9 : 6,
        lineStyle: { color, width: changed ? 3 : 1.5 }, itemStyle: { color },
        tooltip: { formatter: () => `<b>${esc(city(d.c))}</b><br>All rows: rank ${d.rankAll}, mean ${money(d.meanAll)}<br>$10K–$5M only: rank ${d.rankValid}, mean ${money(d.meanValid)}` },
      };
    });
    chart.setOption(opt, true);
  }

  function renderQ4() {
    const t = C.theme();
    const r = S.q4(rows);
    const top = r.largest;
    setAnswer("q4",
      `<strong>${esc(list(top.map((d) => campus(d.u))))}</strong> had the largest increase, <strong>${signedPct(top[0].change)}</strong> (median ${money(top[0].m24)} in 2024 → ${money(top[0].m25)} in 2025). ` +
      (r.decreases.length
        ? `${r.decreases.length === 1 ? "One campus area" : r.decreases.length + " campus areas"} had a <span class="second">decrease</span>: ${list(r.decreases.map((d) => `${esc(campus(d.u))} (${signedPct(d.change)})`))}.`
        : "No campus area had a decrease."));
    C.hbar(el("q4"), r.by.map((d) => ({
      name: short(d.u), value: Math.round(d.change * 100) / 100,
      color: top.includes(d) ? t.accent : d.change < 0 ? t.accent2 : t.neutral,
      label: signedPct(d.change),
      tip: `<b>${esc(campus(d.u))}</b><br>2024 median: ${money(d.m24)}<br>2025 median: ${money(d.m25)}<br>Change: ${signedPct(d.change)}`,
    })), { title: "Change in median sale price, 2024 to 2025", xName: "Percent change", yName: "Campus area", axisFormat: (v) => v + "%", labelRoom: 70 });
  }

  function renderQ5() {
    const t = C.theme();
    const r = S.q5(rows);
    const tie = r.fastest.length > 1;
    setAnswer("q5",
      `Slowest: <strong>${esc(list(r.slowest.map((d) => campus(d.u))))}</strong>, with a median of <strong>${days(r.slowest[0].median)}</strong> on market. ` +
      `Fastest: <span class="second">${tie ? `a ${r.fastest.length}-way tie at <b>${days(r.fastest[0].median)}</b> between ` : ""}${esc(list(r.fastest.map((d) => campus(d.u))))}${tie ? "" : `, at <b>${days(r.fastest[0].median)}</b>`}</span>.`);
    C.hbar(el("q5"), r.by.map((d) => ({
      name: short(d.u), value: d.median,
      color: r.slowest.includes(d) ? t.accent : r.fastest.includes(d) ? t.accent2 : t.neutral,
      label: days(d.median),
      tip: `<b>${esc(campus(d.u))}</b><br>Median days on market: ${days(d.median)}<br>Sales with both dates: ${int(d.n)}`,
    })), { title: "Median days on market by campus area", xName: "Median days on market", yName: "Campus area", axisFormat: (v) => v, labelRoom: 80 });
  }

  function renderQ6() {
    const t = C.theme();
    const r = S.q6(rows);
    setAnswer("q6",
      `Highest tax burden: <strong>${esc(list(r.highest.map((d) => campus(d.u))))}</strong>, where annual property tax totals <strong>${pct(r.highest[0].burden, 2)}</strong> of the total sale price. ` +
      `Lowest: <span class="second">${esc(list(r.lowest.map((d) => campus(d.u))))}</span>, at <b>${pct(r.lowest[0].burden, 2)}</b>. ` +
      `${int(r.excluded)} sales with a valid price were left out because their tax amount was missing, $0, or 10% of the price or more.`);
    C.hbar(el("q6"), r.by.map((d) => ({
      name: short(d.u), value: Math.round(d.burden * 1000) / 1000,
      color: r.highest.includes(d) ? t.accent : r.lowest.includes(d) ? t.accent2 : t.neutral,
      label: pct(d.burden, 2),
      tip: `<b>${esc(campus(d.u))}</b><br>Total tax: ${money(d.tax)}<br>Total sale price: ${money(d.price)}<br>Tax burden: ${pct(d.burden, 2)}<br>Sales used: ${int(d.n)}`,
    })), { title: "Annual property tax as a share of sale price", xName: "Total tax ÷ total sale price", yName: "Campus area", axisFormat: (v) => v + "%", labelRoom: 70 });
  }

  // ---------- Q7 to Q10: visitor settings ----------
  const $ = (id) => document.getElementById(id);
  const num = (input, fallback) => {
    const v = F.parseNum(input.value);
    return Number.isFinite(v) ? v : fallback;
  };

  function renderQ7() {
    const t = C.theme();
    const beds = parseInt($("q7-beds").value, 10);
    const r = S.q7(rows, beds);
    const label = `${beds} bedroom${beds === 1 ? "" : "s"}`;
    if (!r.by.length) {
      setAnswer("q7", `<span class="empty">No sales with exactly ${label} and a valid price. Try another number.</span>`);
      return C.empty(el("q7"), "No sales match this setting");
    }
    const missing = data.cities.length - r.by.length;
    setAnswer("q7",
      `With exactly ${label}, <strong>${esc(list(r.answer.map((d) => city(d.c))))}</strong> ${r.answer.length > 1 ? "tie for" : "has"} the lowest median sale price, <strong>${money(r.answer[0].median)}</strong> ` +
      `(${list(r.answer.map((d) => int(d.n) + " sale" + (d.n === 1 ? "" : "s")))}). ` +
      `${r.by.length} cities have at least one such sale` + (missing ? `; ${missing} have none.` : "."));
    C.hbar(el("q7"), r.by.map((d) => ({
      name: city(d.c), value: d.median,
      color: r.answer.includes(d) ? t.accent : t.neutral,
      label: `${C.narrow() ? moneyShort(d.median) : money(d.median)} · ${int(d.n)}`,
      tip: `<b>${esc(city(d.c))}</b><br>Median sale price: ${money(d.median)}<br>Sales with ${label}: ${int(d.n)}`,
    })), { title: `Median sale price by city, homes with ${label}`, subtitle: "Bar labels: median price · number of sales", xName: "Median sale price", yName: "City", axisFormat: moneyShort, labelRoom: 150 });
  }

  function renderQ8() {
    const t = C.theme();
    const lo = Math.max(0, num($("q8-min"), 0));
    const hi = num($("q8-max"), Infinity);
    if (lo > hi) {
      setAnswer("q8", `<span class="empty">The minimum price is above the maximum. Lower the minimum or raise the maximum.</span>`);
      return C.empty(el("q8"), "No sales match this range");
    }
    const r = S.q8(rows, lo, hi);
    const range = `${money(r.from)} and ${money(r.to)}`;
    if (!r.by.length) {
      setAnswer("q8", `<span class="empty">No sales between ${range} have both a list and a contract date. Try a wider range.</span>`);
      return C.empty(el("q8"), "No sales match this range");
    }
    setAnswer("q8",
      `For sales between ${range} (inclusive), the shortest median days on market is <strong>${days(r.answer[0].median)}</strong>, in ` +
      `<strong>${esc(list(r.answer.map((d) => city(d.c))))}</strong>${r.answer.length > 1 ? ` (a ${r.answer.length}-way tie)` : ""}. ` +
      `${int(r.by.reduce((a, d) => a + d.n, 0))} sales with both a list and a contract date are used.`);
    C.hbar(el("q8"), r.by.map((d) => ({
      name: city(d.c), value: d.median,
      color: r.answer.includes(d) ? t.accent : t.neutral,
      label: `${days(d.median)} · ${int(d.n)}`,
      tip: `<b>${esc(city(d.c))}</b><br>Median days on market: ${days(d.median)}<br>Sales used: ${int(d.n)}`,
    })), { title: "Median days on market by city", subtitle: "Bar labels: median days · number of sales", xName: "Median days on market", yName: "City", axisFormat: (v) => v, labelRoom: 120 });
  }

  function renderQ9() {
    const t = C.theme();
    const c = parseInt($("q9-city").value, 10);
    const year = parseInt($("q9-year").value, 10);
    const r = S.q9(rows, c, year);
    const partial = year === +data.first_sale.slice(0, 4) ? ` The data starts on ${data.first_sale}, so ${year} is a partial year.`
      : year === +data.last_sale.slice(0, 4) ? ` The data ends on ${data.last_sale}, so ${year} is a partial year.` : "";
    if (!r.total) {
      setAnswer("q9", `<span class="empty">No sales recorded in ${esc(city(c))} in ${year}.</span>`);
      return C.empty(el("q9"), "No sales match this setting");
    }
    const busy = r.busiest.map((d) => d.month);
    setAnswer("q9",
      `In ${esc(city(c))} in ${year}, <strong>${list(busy.map((m) => MONTHS[m - 1]))}</strong> had the most sales: <strong>${int(r.busiest[0].n)}</strong> of ${int(r.total)} that year.` + partial);
    const node = el("q9");
    const chart = C.get(node);
    const opt = C.base(t, `Sales per month, ${city(c)}, ${year}`, node);
    opt.grid = { left: 8, right: 16, top: C.pad(48), bottom: 40, containLabel: true };
    opt.tooltip.trigger = "axis";
    opt.tooltip.formatter = (ps) => `<b>${MONTHS[ps[0].dataIndex]} ${year}</b><br>Sales: ${int(ps[0].value)}`;
    opt.xAxis = Object.assign(C.axis(t), { type: "category", data: MONTHS.map((m) => m.slice(0, 3)), name: "Month of sale", nameLocation: "middle", nameGap: 28, splitLine: { show: false }, axisLabel: { color: t.muted, interval: 0, fontSize: C.narrow() ? 10 : 12 } });
    opt.yAxis = Object.assign(C.axis(t), { type: "value", name: "Sales", nameLocation: "end", minInterval: 1 });
    opt.series = [{
      type: "line", symbol: "circle", symbolSize: 8, lineStyle: { color: t.series, width: 2.5 }, itemStyle: { color: t.series },
      data: r.counts.map((n, i) => ({ value: n, itemStyle: busy.includes(i + 1) ? { color: t.accent } : undefined, symbolSize: busy.includes(i + 1) ? 14 : 8 })),
      label: { show: true, position: "top", color: t.ink, fontSize: C.narrow() ? 9 : 11 },
      areaStyle: { color: t.series, opacity: 0.08 },
    }];
    chart.setOption(opt, true);
  }

  function renderQ10() {
    const u = parseInt($("q10-campus").value, 10);
    const budget = Math.max(0, num($("q10-budget"), Infinity));
    const minBeds = Math.max(0, num($("q10-beds"), 0));
    const r = S.q10(rows, u, budget, minBeds);
    const budgetText = Number.isFinite(budget) ? `at or under ${money(budget)}` : "at any price";
    const bedText = `at least ${minBeds} bedroom${minBeds === 1 ? "" : "s"}`;
    if (!r.n) {
      setAnswer("q10", `<span class="empty">No sales in the ${esc(campus(u))} area ${budgetText} with ${bedText}. Try a higher budget or fewer bedrooms.</span>`);
      return C.empty(el("q10"), "No sales match this setting");
    }
    setAnswer("q10",
      `In the ${esc(campus(u))} area, <strong>${int(r.n)} sales</strong> were ${budgetText} with ${bedText}. ` +
      `Their median distance to campus is <strong>${miles(r.median)}</strong>.`);
    C.histogram(el("q10"), r.miles, {
      title: "Distance to campus of the matching sales", xName: "Miles to campus", binWidth: 0.5, median: r.median,
      fmt: (v) => miles(v), axisFormat: (v) => v,
    });
  }

  // ---------- controls and saved settings ----------
  const DEFAULTS = { q7b: 3, q8min: 200000, q8max: 400000, q9c: "Champaign, IL", q9y: 2025, q10u: "University of Illinois Urbana-Champaign", q10b: 400000, q10m: 3 };

  function fillSelect(sel, options, selected) {
    sel.innerHTML = options.map((o) => `<option value="${o.value}"${String(o.value) === String(selected) ? " selected" : ""}>${esc(o.label)}</option>`).join("");
  }

  const raw = (input) => { const v = F.parseNum(input.value); return Number.isFinite(v) ? v : ""; };

  function save() {
    U.set({
      q7b: $("q7-beds").value,
      q8min: raw($("q8-min")), q8max: raw($("q8-max")),
      q9c: city(+$("q9-city").value), q9y: $("q9-year").value,
      q10u: campus(+$("q10-campus").value), q10b: raw($("q10-budget")), q10m: $("q10-beds").value,
    }, DEFAULTS);
  }

  function setupControls() {
    const bedValues = [...new Set(rows.filter((r) => S.isValidPrice(r.p)).map((r) => r.bd))].sort((a, b) => a - b);
    const q7b = U.get("q7b", DEFAULTS.q7b);
    fillSelect($("q7-beds"), bedValues.map((b) => ({ value: b, label: String(b) })), bedValues.includes(+q7b) ? q7b : DEFAULTS.q7b);

    $("q8-min").value = F.inputNum(U.get("q8min", DEFAULTS.q8min));
    $("q8-max").value = F.inputNum(U.get("q8max", DEFAULTS.q8max));

    const cityIx = (name) => data.cities.findIndex((c) => c.name === name);
    const savedCity = cityIx(U.get("q9c", DEFAULTS.q9c));
    fillSelect($("q9-city"), data.cities.map((c, i) => ({ value: i, label: c.name })).sort((a, b) => a.label.localeCompare(b.label)),
      savedCity >= 0 ? savedCity : cityIx(DEFAULTS.q9c));
    const years = [...new Set(rows.map((r) => r.y).filter(Boolean))].sort();
    const savedYear = +U.get("q9y", DEFAULTS.q9y);
    fillSelect($("q9-year"), years.map((y) => ({ value: y, label: String(y) })), years.includes(savedYear) ? savedYear : DEFAULTS.q9y);

    const savedCampus = data.campuses.indexOf(U.get("q10u", DEFAULTS.q10u));
    fillSelect($("q10-campus"), data.campuses.map((c, i) => ({ value: i, label: c })).sort((a, b) => a.label.localeCompare(b.label)),
      savedCampus >= 0 ? savedCampus : data.campuses.indexOf(DEFAULTS.q10u));
    $("q10-budget").value = F.inputNum(U.get("q10b", DEFAULTS.q10b));
    $("q10-beds").value = U.get("q10m", DEFAULTS.q10m);

    const wire = (ids, fn) => {
      const run = () => { fn(); save(); };
      let timer;
      for (const id of ids) {
        $(id).addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 250); });
        $(id).addEventListener("change", run);
      }
    };
    wire(["q7-beds"], renderQ7);
    wire(["q8-min", "q8-max"], renderQ8);
    wire(["q9-city", "q9-year"], renderQ9);
    wire(["q10-campus", "q10-budget", "q10-beds"], renderQ10);
  }

  function render() {
    [renderQ1, renderQ2, renderQ3, renderQ4, renderQ5, renderQ6, renderQ7, renderQ8, renderQ9, renderQ10].forEach((f) => f());
  }

  function init(d, r) {
    data = d;
    rows = r;
    setupControls();
  }

  root.Questions = { init, render };
})(window);
