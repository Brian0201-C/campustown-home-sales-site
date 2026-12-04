/* Insights P1: how blank dates would change days on market. Numbers come from Stats.p1. */
(function (root) {
  "use strict";
  const S = root.Stats, F = root.Fmt, C = root.Charts;
  const { int, pct, days, esc } = F;
  let data, rows;

  const ord = (n) => { const sfx = ["th", "st", "nd", "rd"], v = n % 100; return n + (sfx[(v - 20) % 10] || sfx[v] || sfx[0]); };
  const place = (rank, total) => (rank === 1 ? "the slowest" : rank === total ? "the fastest" : `the ${ord(rank)}-slowest`);

  function render() {
    const t = C.theme();
    const r = S.p1(rows);
    const campus = (i) => data.campuses[i];
    const total = r.by.length;
    const sortedMissing = r.by.slice().sort((a, b) => b.missing - a.missing);
    const most = sortedMissing.slice(0, 2), least = sortedMissing[sortedMissing.length - 1];
    const mover = r.biggestMove;
    document.getElementById("p1-text").innerHTML =
      `<p><b>The problem.</b> Days on market is <code>contract_date − list_date</code>, but <strong>${pct(r.missing)}</strong> of the sales with a valid price ` +
      `(${int(r.n - r.both)} of ${int(r.n)}) are missing one or both dates, mostly homes sold off-market or by a builder. ` +
      `The blanks are not spread evenly: ${list2(most.map((d) => `${esc(campus(d.u))} is missing dates on ${pct(d.missing, 0)} of its sales`))}, ` +
      `against ${pct(least.missing, 0)} for ${esc(campus(least.u))}.</p>` +
      `<p><b>How I handled it.</b> Following the data description sheet, days on market is computed only on the ${int(r.both)} sales that have both dates; ` +
      `the rest are left out rather than counted as zero. Q5, Q8 and the Explore section all use this rule.</p>` +
      `<p><b>What it changed.</b> Counting blanks as 0 days would cut the overall median from <strong>${days(r.med)}</strong> to <strong>${days(r.med0)}</strong> ` +
      `and the mean from ${days(Math.round(r.mean * 10) / 10)} to ${days(Math.round(r.mean0 * 10) / 10)}. It would also reorder the campus areas: ` +
      `${esc(campus(mover.u))}, ${place(mover.rank, total)} market at ${days(mover.med)}, would look like ${place(mover.rank0, total)} at ${days(mover.med0)}, ` +
      `only because ${pct(mover.missing, 0)} of its sales would count as selling instantly. ` +
      `Q5's fastest campus area would change from ${r.fastest.length > 1 ? `a ${r.fastest.length}-way tie at ${days(r.fastest[0].med)}` : esc(campus(r.fastest[0].u))} ` +
      `to ${r.fastest0.length > 1 ? `a ${r.fastest0.length}-way tie` : esc(campus(r.fastest0[0].u)) + " alone"}. ` +
      `Leaving blanks out keeps the measure about homes that were actually listed, which is also how listing sites count it.</p>`;

    const node = document.getElementById("p1-chart");
    const chart = C.get(node);
    const opt = C.base(t, "Median days on market by campus area, two ways of handling blank dates", node);
    const names = r.by.map((d) => F.shortCampus(campus(d.u)));
    opt.legend = { top: C.narrow() ? 42 : 24, left: 0, textStyle: { color: t.muted, fontFamily: t.font }, itemWidth: 14, itemHeight: 10 };
    opt.grid = { left: 8, right: C.narrow() ? 40 : 56, top: C.narrow() ? 100 : 82, bottom: 44, containLabel: true };
    opt.tooltip.trigger = "axis";
    opt.tooltip.axisPointer = { type: "shadow", shadowStyle: { color: t.line, opacity: 0.35 } };
    opt.tooltip.formatter = (ps) => {
      const d = r.by[ps[0].dataIndex];
      return `<b>${esc(campus(d.u))}</b><br>Missing a date: ${pct(d.missing)} of ${int(d.n)} sales<br>Blanks left out: ${days(d.med)} (rank ${d.rank} of ${total} slowest)<br>Blanks as 0 days: ${days(d.med0)} (rank ${d.rank0})`;
    };
    opt.xAxis = Object.assign(C.axis(t), { type: "value", name: "Median days on market", nameLocation: "middle", nameGap: 30 });
    opt.yAxis = Object.assign(C.axis(t), { type: "category", inverse: true, data: names, name: "Campus area", nameLocation: "start", nameGap: 10, nameTextStyle: { color: t.muted, fontFamily: t.font, fontSize: 12, align: "right", fontWeight: 500 }, axisLabel: { color: t.ink, fontSize: C.narrow() ? 11 : 12 }, splitLine: { show: false } });
    const label = { show: true, position: "right", color: t.ink, fontSize: C.narrow() ? 9 : 11, formatter: (p) => (Number.isInteger(p.value) ? p.value : p.value.toFixed(1)) };
    opt.series = [
      { type: "bar", name: "Blanks left out (used on this site)", barGap: "15%", barMaxWidth: 12, itemStyle: { color: t.accent, borderRadius: [0, 5, 5, 0] }, label, data: r.by.map((d) => d.med) },
      { type: "bar", name: "Blanks counted as 0 days", barMaxWidth: 12, itemStyle: { color: t.accent2, borderRadius: [0, 5, 5, 0] }, label, data: r.by.map((d) => d.med0) },
    ];
    chart.setOption(opt, true);
  }

  /* "A and B" for two phrases */
  function list2(items) { return items.length === 2 ? `${items[0]} and ${items[1]}` : items.join(""); }

  function init(d, r) { data = d; rows = r; }
  root.Insights = { init, render };
})(window);
