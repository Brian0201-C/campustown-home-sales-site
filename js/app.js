/* Draws Q1 to Q10. All numbers come from js/stats.js, computed from data/sales_compact.json. */
(function () {
  "use strict";
  const S = window.Stats;

  // ---------- formatting ----------
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const moneyShort = (v) => (v === 0 ? "$0" : Math.abs(v) >= 1e6 ? "$" + (v / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : "$" + Math.round(v / 1000) + "K");
  const int = (v) => Math.round(v).toLocaleString("en-US");
  const pct = (v, d = 1) => v.toFixed(d) + "%";
  const signedPct = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + "%";
  const days = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)) + (v === 1 ? " day" : " days");
  const miles = (v) => (Math.round(v * 100) / 100).toString() + " miles";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* "A", "A and B", "A, B and C" */
  function list(items) {
    if (items.length <= 1) return items.join("");
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }

  const SHORT = {
    "Purdue University": "Purdue",
    "The Pennsylvania State University": "Penn State",
    "The University of Iowa": "Iowa",
    "The University of North Carolina at Chapel Hill": "UNC Chapel Hill",
    "University of California, Davis": "UC Davis",
    "University of Florida": "Florida",
    "University of Georgia": "Georgia",
    "University of Illinois Urbana-Champaign": "UIUC",
    "University of Michigan": "Michigan",
    "University of Virginia": "Virginia",
    "University of Wisconsin-Madison": "Wisconsin–Madison",
  };

  let data, rows;
  const city = (i) => data.cities[i].name;
  const campus = (i) => data.campuses[i];
  const short = (i) => SHORT[campus(i)] || campus(i);

  // ---------- theme ----------
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  function theme() {
    return {
      ink: css("--ink"), muted: css("--muted"), line: css("--line"), card: css("--card"),
      accent: css("--accent"), accent2: css("--accent-2"), neutral: css("--neutral"), navy: css("--navy"),
      font: css("--font-body"),
    };
  }
  const narrow = () => window.innerWidth < 600;

  // ---------- charts ----------
  const charts = new Map();
  function chartFor(id) {
    if (!charts.has(id)) {
      const el = document.querySelector(`#${id} [data-chart]`);
      charts.set(id, echarts.init(el, null, { renderer: "svg" }));
    }
    return charts.get(id);
  }
  window.addEventListener("resize", debounce(() => { renderAll(); }, 200));

  function setAnswer(id, html) {
    document.querySelector(`#${id} [data-answer]`).innerHTML = html;
  }

  /* Extra room above the plot on phones, where chart titles wrap onto a second line. */
  const pad = (px) => px + (narrow() ? 20 : 0);

  function base(t, title, id) {
    const width = document.querySelector(`#${id} [data-chart]`).clientWidth;
    return {
      animationDuration: 400,
      textStyle: { fontFamily: t.font, color: t.ink },
      title: { text: title, left: 0, top: 0, textStyle: { fontSize: narrow() ? 13 : 14, fontWeight: 600, color: t.ink, fontFamily: t.font, width: width - 8, overflow: "break", lineHeight: 18 } },
      tooltip: {
        backgroundColor: t.card, borderColor: t.line, borderWidth: 1, padding: [8, 12],
        textStyle: { color: t.ink, fontFamily: t.font, fontSize: 13 },
        extraCssText: "box-shadow:0 4px 14px rgba(0,0,0,.12);border-radius:8px;",
      },
    };
  }

  const axisCommon = (t) => ({
    axisLine: { lineStyle: { color: t.line } },
    axisTick: { show: false },
    axisLabel: { color: t.muted, fontFamily: t.font },
    splitLine: { lineStyle: { color: t.line, type: "dashed" } },
    nameTextStyle: { color: t.muted, fontFamily: t.font, fontSize: 12 },
  });

  /* Horizontal bar chart. items: {name, value, color, label, tip}. Top item first. */
  function hbar(id, items, o) {
    const t = theme();
    const chart = chartFor(id);
    const opt = base(t, o.title, id);
    opt.grid = { left: 8, right: narrow() ? 70 : o.labelRoom || 110, top: pad(40), bottom: 44, containLabel: true };
    opt.tooltip.trigger = "item";
    opt.tooltip.formatter = (p) => items[p.dataIndex].tip;
    opt.xAxis = Object.assign(axisCommon(t), {
      type: "value", name: o.xName, nameLocation: "middle", nameGap: 30,
      axisLabel: { color: t.muted, fontFamily: t.font, formatter: o.axisFormat, hideOverlap: true },
      min: o.min, max: o.max,
    });
    opt.yAxis = Object.assign(axisCommon(t), {
      type: "category", inverse: true, data: items.map((d) => d.name),
      axisLabel: { color: t.ink, fontFamily: t.font, fontSize: narrow() ? 11 : 12 },
      splitLine: { show: false },
    });
    opt.series = [{
      type: "bar", barMaxWidth: 22,
      data: items.map((d) => ({ value: d.value, itemStyle: { color: d.color, borderRadius: d.value < 0 ? [3, 0, 0, 3] : [0, 3, 3, 0] } })),
      label: {
        show: true, position: "right", color: t.ink, fontFamily: t.font, fontSize: narrow() ? 10 : 12,
        formatter: (p) => items[p.dataIndex].label,
      },
    }];
    chart.setOption(opt, true);
  }

  function emptyChart(id, message) {
    const t = theme();
    const chart = chartFor(id);
    chart.setOption({
      title: { text: message, left: "center", top: "middle", textStyle: { color: t.muted, fontSize: 14, fontWeight: 400, fontFamily: t.font } },
    }, true);
  }

  // ---------- questions ----------
  function renderQ1() {
    const t = theme();
    const r = S.q1(rows);
    const top = r.answer;
    const runnerUp = r.by.find((d) => !top.includes(d));
    const lowest = r.by[r.by.length - 1];
    setAnswer("q1",
      `<strong>${esc(list(top.map((d) => city(d.c))))}</strong> ${top.length > 1 ? "tie for" : "has"} the highest median sale price, <strong>${money(top[0].median)}</strong>` +
      (runnerUp ? `, ahead of ${esc(city(runnerUp.c))} at ${money(runnerUp.median)}` : "") +
      `. The lowest is ${esc(city(lowest.c))} at ${money(lowest.median)}.`);
    hbar("q1", r.by.map((d) => ({
      name: city(d.c), value: d.median,
      color: top.includes(d) ? t.accent : t.neutral,
      label: narrow() ? moneyShort(d.median) : money(d.median),
      tip: `<b>${esc(city(d.c))}</b><br>Median sale price: ${money(d.median)}<br>Sales: ${int(d.n)}`,
    })), { title: "Median sale price by city", xName: "Median sale price", axisFormat: moneyShort });
  }

  function renderQ2() {
    const t = theme();
    const r = S.q2(rows);
    const a = r.answer[0];
    setAnswer("q2",
      `Using all rows, <strong>${esc(list(r.answer.map((d) => city(d.c))))}</strong> has the largest gap: its mean sale price (${money(a.mean)}) is <strong>${pct(a.gap)}</strong> above its median (${money(a.median)}). ` +
      `The cause is a single extreme sale. ${esc(city(a.c))}'s largest sale is <strong>${money(a.max)}</strong>${a.max === Math.max(...r.by.map((d) => d.max)) ? ", the largest in the whole dataset," : ""} and that one sale alone lifts the mean by ${money(a.mean - a.withoutMax)}. ` +
      `A median barely moves when one value is extreme, but a mean is pulled toward it.`);
    const chart = chartFor("q2");
    const opt = base(t, "Mean vs median sale price by city (all rows)", "q2");
    const names = r.by.map((d) => city(d.c));
    const isAns = (d) => r.answer.includes(d);
    opt.legend = { top: narrow() ? 42 : 0, right: 0, textStyle: { color: t.muted, fontFamily: t.font }, data: ["Median", "Mean"] };
    opt.grid = { left: 8, right: narrow() ? 56 : 70, top: narrow() ? 76 : 44, bottom: 44, containLabel: true };
    opt.tooltip.trigger = "axis";
    opt.tooltip.axisPointer = { type: "shadow" };
    opt.tooltip.formatter = (ps) => {
      const d = r.by[ps[0].dataIndex];
      return `<b>${esc(city(d.c))}</b><br>Mean: ${money(d.mean)}<br>Median: ${money(d.median)}<br>Gap: ${pct(d.gap)} above the median<br>Sales: ${int(d.n)}`;
    };
    opt.xAxis = Object.assign(axisCommon(t), { type: "value", scale: true, name: "Sale price", nameLocation: "middle", nameGap: 30, axisLabel: { color: t.muted, formatter: moneyShort, hideOverlap: true } });
    opt.yAxis = Object.assign(axisCommon(t), { type: "category", inverse: true, data: names, axisLabel: { color: t.ink, fontSize: narrow() ? 11 : 12 }, splitLine: { show: false } });
    opt.series = [
      {
        type: "custom", name: "gap", silent: true,
        renderItem: (params, api) => {
          const y = api.value(0);
          const p1 = api.coord([api.value(1), y]);
          const p2 = api.coord([api.value(2), y]);
          return { type: "line", shape: { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] }, style: { stroke: api.value(3) ? t.accent : t.neutral, lineWidth: 3 } };
        },
        encode: { x: [1, 2], y: 0 },
        data: r.by.map((d, i) => [i, d.median, d.mean, isAns(d) ? 1 : 0]),
        z: 1,
      },
      {
        type: "scatter", name: "Median", symbolSize: 10, z: 2,
        itemStyle: { color: t.navy },
        data: r.by.map((d, i) => [d.median, i]),
      },
      {
        type: "scatter", name: "Mean", symbolSize: 10, z: 3,
        itemStyle: { color: t.accent2 },
        data: r.by.map((d, i) => ({ value: [d.mean, i], itemStyle: isAns(d) ? { color: t.accent } : undefined })),
        label: { show: true, position: "right", color: t.ink, fontSize: narrow() ? 10 : 12, formatter: (p) => "+" + pct(r.by[p.dataIndex].gap) },
      },
    ];
    chart.setOption(opt, true);
  }

  function renderQ3() {
    const t = theme();
    const r = S.q3(rows);
    const ord = (n) => { const sfx = ["th", "st", "nd", "rd"], v = n % 100; return n + (sfx[(v - 20) % 10] || sfx[v] || sfx[0]); };
    const moves = r.changed.map((d) => `${esc(city(d.c))} ${d.change < 0 ? "drops" : "rises"} ${Math.abs(d.change)} place${Math.abs(d.change) > 1 ? "s" : ""} (${ord(d.rankAll)} → ${ord(d.rankValid)})`);
    const biggest = r.changed.slice().sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
    setAnswer("q3", r.changed.length
      ? `Applying the price rule changes the rank of <strong>${r.changed.length} cities</strong>: ${list(moves)}. The other ${r.by.length - r.changed.length} cities keep their rank. ` +
        (biggest ? `${esc(city(biggest.c))} moves most because removing its sales above $5,000,000 lowers its mean from ${money(biggest.meanAll)} to ${money(biggest.meanValid)}.` : "")
      : "No city changes rank when the price rule is applied.");

    const chart = chartFor("q3");
    const opt = base(t, "Rank by mean sale price, before and after the price rule", "q3");
    const n = r.by.length;
    const sideRoom = narrow() ? 112 : 170;
    opt.grid = { left: sideRoom, right: sideRoom, top: pad(64), bottom: 16 };
    opt.tooltip.trigger = "item";
    opt.xAxis = { type: "category", data: ["All rows", "$10K–$5M only"], boundaryGap: false, position: "top", axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: t.ink, fontWeight: 600, fontSize: 12, margin: 14, interval: 0 }, splitLine: { show: true, lineStyle: { color: t.line } } };
    opt.yAxis = { type: "value", inverse: true, min: 1, max: n, show: false };
    opt.series = r.by.map((d) => {
      const color = d.change < 0 ? t.accent : d.change > 0 ? t.accent2 : t.neutral;
      const changed = d.change !== 0;
      const nm = narrow() ? city(d.c).replace(/, [A-Z]{2}$/, "") : city(d.c);
      const lab = { fontSize: narrow() ? 10 : 12, color: changed ? t.ink : t.muted, fontWeight: changed ? 600 : 400, distance: 8 };
      return {
        type: "line", name: city(d.c), z: changed ? 3 : 2,
        data: [
          { value: d.rankAll, label: Object.assign({ show: true, position: "left", formatter: `${nm}  ${d.rankAll}` }, lab) },
          { value: d.rankValid, label: Object.assign({ show: true, position: "right", formatter: `${d.rankValid}  ${nm}` }, lab) },
        ],
        symbol: "circle", symbolSize: changed ? 9 : 6,
        lineStyle: { color, width: changed ? 3 : 1.5 },
        itemStyle: { color },
        tooltip: { formatter: () => `<b>${esc(city(d.c))}</b><br>All rows: rank ${d.rankAll}, mean ${money(d.meanAll)}<br>$10K–$5M only: rank ${d.rankValid}, mean ${money(d.meanValid)}` },
      };
    });
    chart.setOption(opt, true);
  }

  function renderQ4() {
    const t = theme();
    const r = S.q4(rows);
    const top = r.largest;
    setAnswer("q4",
      `<strong>${esc(list(top.map((d) => campus(d.u))))}</strong> had the largest increase, <strong>${signedPct(top[0].change)}</strong> (median ${money(top[0].m24)} in 2024 → ${money(top[0].m25)} in 2025). ` +
      (r.decreases.length
        ? `${r.decreases.length === 1 ? "One campus area" : r.decreases.length + " campus areas"} had a <span class="second">decrease</span>: ${list(r.decreases.map((d) => `${esc(campus(d.u))} (${signedPct(d.change)})`))}.`
        : "No campus area had a decrease."));
    hbar("q4", r.by.map((d) => ({
      name: short(d.u), value: Math.round(d.change * 100) / 100,
      color: top.includes(d) ? t.accent : d.change < 0 ? t.accent2 : t.neutral,
      label: signedPct(d.change),
      tip: `<b>${esc(campus(d.u))}</b><br>2024 median: ${money(d.m24)}<br>2025 median: ${money(d.m25)}<br>Change: ${signedPct(d.change)}`,
    })), { title: "Change in median sale price, 2024 to 2025", xName: "Percent change", axisFormat: (v) => v + "%", labelRoom: 70 });
  }

  function renderQ5() {
    const t = theme();
    const r = S.q5(rows);
    setAnswer("q5",
      `Slowest: <strong>${esc(list(r.slowest.map((d) => campus(d.u))))}</strong>, with a median of <strong>${days(r.slowest[0].median)}</strong> on market. ` +
      `Fastest: <span class="second">${r.fastest.length > 1 ? `a ${r.fastest.length}-way tie at <b>${days(r.fastest[0].median)}</b> between ` : ""}${esc(list(r.fastest.map((d) => campus(d.u))))}${r.fastest.length > 1 ? "" : `, at <b>${days(r.fastest[0].median)}</b>`}</span>.`);
    hbar("q5", r.by.map((d) => ({
      name: short(d.u), value: d.median,
      color: r.slowest.includes(d) ? t.accent : r.fastest.includes(d) ? t.accent2 : t.neutral,
      label: days(d.median),
      tip: `<b>${esc(campus(d.u))}</b><br>Median days on market: ${days(d.median)}<br>Sales with both dates: ${int(d.n)}`,
    })), { title: "Median days on market by campus area", xName: "Median days on market", axisFormat: (v) => v, labelRoom: 80 });
  }

  function renderQ6() {
    const t = theme();
    const r = S.q6(rows);
    setAnswer("q6",
      `Highest tax burden: <strong>${esc(list(r.highest.map((d) => campus(d.u))))}</strong>, where annual property tax totals <strong>${pct(r.highest[0].burden, 2)}</strong> of the total sale price. ` +
      `Lowest: <span class="second">${esc(list(r.lowest.map((d) => campus(d.u))))}</span>, at <b>${pct(r.lowest[0].burden, 2)}</b>. ` +
      `${int(r.excluded)} sales with a valid price were left out because their tax amount was missing, $0, or 10% of the price or more.`);
    hbar("q6", r.by.map((d) => ({
      name: short(d.u), value: Math.round(d.burden * 1000) / 1000,
      color: r.highest.includes(d) ? t.accent : r.lowest.includes(d) ? t.accent2 : t.neutral,
      label: pct(d.burden, 2),
      tip: `<b>${esc(campus(d.u))}</b><br>Total tax: ${money(d.tax)}<br>Total sale price: ${money(d.price)}<br>Tax burden: ${pct(d.burden, 2)}<br>Sales used: ${int(d.n)}`,
    })), { title: "Annual property tax as a share of sale price", xName: "Total tax ÷ total sale price", axisFormat: (v) => v + "%", labelRoom: 70 });
  }

  // ----- interactive questions -----
  const num = (el, fallback) => {
    const v = parseFloat(el.value);
    return Number.isFinite(v) ? v : fallback;
  };

  function renderQ7() {
    const t = theme();
    const beds = parseInt(document.getElementById("q7-beds").value, 10);
    const r = S.q7(rows, beds);
    const label = `${beds} bedroom${beds === 1 ? "" : "s"}`;
    if (!r.by.length) {
      setAnswer("q7", `<span class="empty">No sales with exactly ${label} and a valid price. Try another number.</span>`);
      return emptyChart("q7", "No sales match this setting");
    }
    const missing = data.cities.map((c, i) => i).filter((i) => !r.by.some((d) => d.c === i));
    setAnswer("q7",
      `With exactly ${label}, <strong>${esc(list(r.answer.map((d) => city(d.c))))}</strong> ${r.answer.length > 1 ? "tie for" : "has"} the lowest median sale price, <strong>${money(r.answer[0].median)}</strong> ` +
      `(${list(r.answer.map((d) => int(d.n) + " sale" + (d.n === 1 ? "" : "s")))}). ` +
      `${r.by.length} cities have at least one such sale` + (missing.length ? `; ${missing.length} have none.` : "."));
    hbar("q7", r.by.map((d) => ({
      name: city(d.c), value: d.median,
      color: r.answer.includes(d) ? t.accent : t.neutral,
      label: `${narrow() ? moneyShort(d.median) : money(d.median)} · ${int(d.n)}`,
      tip: `<b>${esc(city(d.c))}</b><br>Median sale price: ${money(d.median)}<br>Sales with ${label}: ${int(d.n)}`,
    })), { title: `Median sale price, ${label} (label: price · number of sales)`, xName: "Median sale price", axisFormat: moneyShort, labelRoom: 150 });
  }

  function renderQ8() {
    const t = theme();
    const lo = Math.max(0, num(document.getElementById("q8-min"), 0));
    const hi = num(document.getElementById("q8-max"), Infinity);
    if (lo > hi) {
      setAnswer("q8", `<span class="empty">The minimum price is above the maximum. Lower the minimum or raise the maximum.</span>`);
      return emptyChart("q8", "No sales match this range");
    }
    const r = S.q8(rows, lo, hi);
    const range = `${money(r.from)} and ${money(r.to)}`;
    if (!r.by.length) {
      setAnswer("q8", `<span class="empty">No sales between ${range} have both a list and a contract date. Try a wider range.</span>`);
      return emptyChart("q8", "No sales match this range");
    }
    setAnswer("q8",
      `For sales between ${range} (inclusive), the shortest median days on market is <strong>${days(r.answer[0].median)}</strong>, in ` +
      `<strong>${esc(list(r.answer.map((d) => city(d.c))))}</strong>${r.answer.length > 1 ? ` (a ${r.answer.length}-way tie)` : ""}. ` +
      `${int(r.by.reduce((a, d) => a + d.n, 0))} sales with both a list and a contract date are used.`);
    hbar("q8", r.by.map((d) => ({
      name: city(d.c), value: d.median,
      color: r.answer.includes(d) ? t.accent : t.neutral,
      label: `${days(d.median)} · ${int(d.n)}`,
      tip: `<b>${esc(city(d.c))}</b><br>Median days on market: ${days(d.median)}<br>Sales used: ${int(d.n)}`,
    })), { title: "Median days on market (label: days · number of sales)", xName: "Median days on market", axisFormat: (v) => v, labelRoom: 120 });
  }

  function renderQ9() {
    const t = theme();
    const c = parseInt(document.getElementById("q9-city").value, 10);
    const year = parseInt(document.getElementById("q9-year").value, 10);
    const r = S.q9(rows, c, year);
    const firstYear = +data.first_sale.slice(0, 4);
    const lastYear = +data.last_sale.slice(0, 4);
    const partial = year === firstYear ? ` The data starts on ${data.first_sale}, so ${year} is a partial year.`
      : year === lastYear ? ` The data ends on ${data.last_sale}, so ${year} is a partial year.` : "";
    if (!r.total) {
      setAnswer("q9", `<span class="empty">No sales recorded in ${esc(city(c))} in ${year}.</span>`);
      return emptyChart("q9", "No sales match this setting");
    }
    const busy = r.busiest.map((d) => d.month);
    setAnswer("q9",
      `In ${esc(city(c))} in ${year}, <strong>${list(busy.map((m) => MONTHS[m - 1]))}</strong> had the most sales: <strong>${int(r.busiest[0].n)}</strong> of ${int(r.total)} that year.` + partial);
    const chart = chartFor("q9");
    const opt = base(t, `Sales per month, ${city(c)}, ${year}`, "q9");
    opt.grid = { left: 8, right: 16, top: pad(48), bottom: 40, containLabel: true };
    opt.tooltip.trigger = "axis";
    opt.tooltip.formatter = (ps) => `<b>${MONTHS[ps[0].dataIndex]} ${year}</b><br>Sales: ${int(ps[0].value)}`;
    opt.xAxis = Object.assign(axisCommon(t), { type: "category", data: MONTHS.map((m) => m.slice(0, 3)), name: "Month of sale", nameLocation: "middle", nameGap: 28, splitLine: { show: false }, axisLabel: { color: t.muted, interval: 0, fontSize: narrow() ? 10 : 12 } });
    opt.yAxis = Object.assign(axisCommon(t), { type: "value", name: "Sales", nameLocation: "end", minInterval: 1 });
    opt.series = [{
      type: "line", smooth: false, symbol: "circle", lineStyle: { color: t.navy, width: 2.5 }, symbolSize: 8,
      itemStyle: { color: t.navy },
      data: r.counts.map((n, i) => ({ value: n, itemStyle: busy.includes(i + 1) ? { color: t.accent } : undefined, symbolSize: busy.includes(i + 1) ? 14 : 8 })),
      label: { show: true, position: "top", color: t.ink, fontSize: narrow() ? 9 : 11 },
      areaStyle: { color: t.navy, opacity: 0.06 },
    }];
    chart.setOption(opt, true);
  }

  function renderQ10() {
    const t = theme();
    const u = parseInt(document.getElementById("q10-campus").value, 10);
    const budget = Math.max(0, num(document.getElementById("q10-budget"), Infinity));
    const minBeds = Math.max(0, num(document.getElementById("q10-beds"), 0));
    const r = S.q10(rows, u, budget, minBeds);
    const budgetText = Number.isFinite(budget) ? `at or under ${money(budget)}` : "at any price";
    if (!r.n) {
      setAnswer("q10", `<span class="empty">No sales in the ${esc(campus(u))} area ${budgetText} with at least ${minBeds} bedroom${minBeds === 1 ? "" : "s"}. Try a higher budget or fewer bedrooms.</span>`);
      return emptyChart("q10", "No sales match this setting");
    }
    setAnswer("q10",
      `In the ${esc(campus(u))} area, <strong>${int(r.n)} sales</strong> were ${budgetText} with at least ${minBeds} bedroom${minBeds === 1 ? "" : "s"}. ` +
      `Their median distance to campus is <strong>${miles(r.median)}</strong>.`);

    const width = 0.5;
    const top = Math.max(...r.miles);
    const bins = new Array(Math.floor(top / width) + 1).fill(0);
    for (const m of r.miles) bins[Math.floor(m / width)]++;
    const chart = chartFor("q10");
    const opt = base(t, "Distance to campus of the matching sales", "q10");
    opt.grid = { left: 8, right: 16, top: pad(48), bottom: 40, containLabel: true };
    opt.tooltip.trigger = "item";
    opt.tooltip.formatter = (p) => p.seriesType === "custom"
      ? `<b>${(p.value[0]).toFixed(1)}–${(p.value[0] + width).toFixed(1)} miles</b><br>Sales: ${int(p.value[1])}`
      : `Median: ${miles(r.median)}`;
    opt.xAxis = Object.assign(axisCommon(t), { type: "value", min: 0, max: bins.length * width, name: "Miles to campus", nameLocation: "middle", nameGap: 28, splitLine: { show: false } });
    opt.yAxis = Object.assign(axisCommon(t), { type: "value", name: "Sales", nameLocation: "end", minInterval: 1 });
    opt.series = [{
      type: "custom",
      renderItem: (params, api) => {
        const x0 = api.value(0);
        const p0 = api.coord([x0, api.value(1)]);
        const p1 = api.coord([x0 + width, 0]);
        return { type: "rect", shape: { x: p0[0] + 1, y: p0[1], width: Math.max(1, p1[0] - p0[0] - 2), height: p1[1] - p0[1] }, style: { fill: t.neutral } };
      },
      encode: { x: 0, y: 1 },
      data: bins.map((n, i) => [i * width, n]),
      markLine: {
        symbol: "none", silent: false,
        lineStyle: { color: t.accent, width: 2.5, type: "solid" },
        label: { formatter: `Median ${miles(r.median)}`, color: t.accent, fontWeight: 600, fontFamily: t.font },
        data: [{ xAxis: r.median }],
      },
    }];
    chart.setOption(opt, true);
  }

  // ---------- setup ----------
  function debounce(fn, ms) {
    let id;
    return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); };
  }

  function fillSelect(el, options, selected) {
    el.innerHTML = options.map((o) => `<option value="${o.value}"${String(o.value) === String(selected) ? " selected" : ""}>${esc(o.label)}</option>`).join("");
  }

  function setupControls() {
    const bedValues = [...new Set(rows.filter((r) => S.isValidPrice(r.p)).map((r) => r.bd))].sort((a, b) => a - b);
    fillSelect(document.getElementById("q7-beds"), bedValues.map((b) => ({ value: b, label: String(b) })), 3);

    const byName = data.cities.map((c, i) => ({ value: i, label: c.name })).sort((a, b) => a.label.localeCompare(b.label));
    fillSelect(document.getElementById("q9-city"), byName, data.cities.findIndex((c) => c.name === "Champaign, IL"));
    const years = [...new Set(rows.map((r) => r.y).filter(Boolean))].sort();
    fillSelect(document.getElementById("q9-year"), years.map((y) => ({ value: y, label: String(y) })), 2025);

    const camps = data.campuses.map((c, i) => ({ value: i, label: c })).sort((a, b) => a.label.localeCompare(b.label));
    fillSelect(document.getElementById("q10-campus"), camps, data.campuses.indexOf("University of Illinois Urbana-Champaign"));

    const wire = (ids, fn) => {
      const run = debounce(fn, 250);
      for (const id of ids) {
        const el = document.getElementById(id);
        el.addEventListener("input", run);
        el.addEventListener("change", fn);
      }
    };
    wire(["q7-beds"], renderQ7);
    wire(["q8-min", "q8-max"], renderQ8);
    wire(["q9-city", "q9-year"], renderQ9);
    wire(["q10-campus", "q10-budget", "q10-beds"], renderQ10);
  }

  function renderKeyNumbers() {
    const valid = rows.filter((r) => S.isValidPrice(r.p));
    const set = (k, v) => { document.querySelector(`[data-key="${k}"]`).textContent = v; };
    set("sales", int(rows.length));
    set("valid", int(valid.length));
    set("median", money(S.median(valid.map((r) => r.p))));
    set("cities", String(data.cities.length));
  }

  function renderAll() {
    [renderQ1, renderQ2, renderQ3, renderQ4, renderQ5, renderQ6, renderQ7, renderQ8, renderQ9, renderQ10].forEach((f) => f());
    charts.forEach((c) => c.resize());
  }

  async function init() {
    const loading = document.getElementById("loading");
    try {
      const res = await fetch("data/sales_compact.json");
      if (!res.ok) throw new Error(res.status + " " + res.statusText);
      data = await res.json();
      rows = S.expandRows(data);
      renderKeyNumbers();
      setupControls();
      loading.remove();
      renderAll();
    } catch (err) {
      loading.textContent = "The data could not be loaded. Please refresh the page. (" + err.message + ")";
    }
  }
  init();
})();
