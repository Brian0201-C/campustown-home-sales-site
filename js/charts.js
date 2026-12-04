/* Shared ECharts setup: colors from the CSS theme, tooltip style, and a horizontal bar chart. */
(function (root) {
  "use strict";
  const F = root.Fmt;
  const instances = new Map();

  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  function theme() {
    return {
      ink: css("--ink"), muted: css("--muted"), line: css("--line"), card: css("--card"), bg: css("--bg"),
      accent: css("--accent"), accent2: css("--accent-2"), neutral: css("--neutral"), series: css("--series"),
      font: css("--font-body"),
    };
  }
  const narrow = () => window.innerWidth < 600;
  /* Extra room above the plot on phones, where chart titles wrap onto a second line. */
  const pad = (px) => px + (narrow() ? 20 : 0);

  function get(el) {
    if (!instances.has(el)) instances.set(el, echarts.init(el, null, { renderer: "svg" }));
    return instances.get(el);
  }
  const resizeAll = () => instances.forEach((c) => c.resize());

  /* Common chart options. A subtitle, if given, explains the bar labels. */
  function base(t, title, el, subtitle) {
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", title + (subtitle ? ". " + subtitle : ""));
    return {
      animationDuration: 400,
      textStyle: { fontFamily: t.font, color: t.ink },
      title: {
        text: title, left: 0, top: 0,
        textStyle: { fontSize: narrow() ? 13 : 14, fontWeight: 600, color: t.ink, fontFamily: t.font, width: el.clientWidth - 8, overflow: "break", lineHeight: 18 },
        subtext: subtitle || "", itemGap: 4,
        subtextStyle: { fontSize: 12, color: t.muted, fontFamily: t.font, width: el.clientWidth - 8, overflow: "break", lineHeight: 16 },
      },
      tooltip: {
        backgroundColor: t.card, borderColor: t.line, borderWidth: 1, padding: [8, 12],
        textStyle: { color: t.ink, fontFamily: t.font, fontSize: 13 },
        extraCssText: "box-shadow:0 10px 30px -10px rgba(0,0,0,.35);border-radius:12px;",
      },
    };
  }

  const axis = (t) => ({
    axisLine: { lineStyle: { color: t.line } },
    axisTick: { show: false },
    axisLabel: { color: t.muted, fontFamily: t.font },
    splitLine: { lineStyle: { color: t.line, type: "dashed" } },
    nameTextStyle: { color: t.muted, fontFamily: t.font, fontSize: 12 },
  });

  /* Horizontal bar chart. items: {name, value, color, label, tip}; the first item is drawn on top. */
  function hbar(el, items, o) {
    const t = theme();
    const chart = get(el);
    const opt = base(t, o.title, el, o.subtitle);
    opt.grid = { left: 8, right: narrow() ? 70 : o.labelRoom || 110, top: pad(40 + (o.yName ? 18 : 0) + (o.subtitle ? 20 : 0)), bottom: 44, containLabel: true };
    opt.tooltip.trigger = "item";
    opt.tooltip.formatter = (p) => items[p.dataIndex].tip;
    opt.xAxis = Object.assign(axis(t), {
      type: "value", name: o.xName, nameLocation: "middle", nameGap: 30,
      axisLabel: { color: t.muted, fontFamily: t.font, formatter: o.axisFormat, hideOverlap: true },
    });
    opt.yAxis = Object.assign(axis(t), {
      type: "category", inverse: true, data: items.map((d) => d.name),
      name: o.yName, nameLocation: "start", nameGap: 10,
      nameTextStyle: { color: t.muted, fontFamily: t.font, fontSize: 12, align: "right", fontWeight: 500 },
      axisLabel: { color: t.ink, fontFamily: t.font, fontSize: narrow() ? 11 : 12 },
      splitLine: { show: false },
    });
    opt.series = [{
      type: "bar", barMaxWidth: 20,
      emphasis: { focus: "self", label: { fontWeight: 600 } }, blur: { itemStyle: { opacity: 0.45 } },
      data: items.map((d) => ({ value: d.value, itemStyle: { color: d.color, borderRadius: d.value < 0 ? [6, 0, 0, 6] : [0, 6, 6, 0] } })),
      label: { show: true, position: "right", color: t.ink, fontFamily: t.font, fontSize: narrow() ? 10 : 12, formatter: (p) => items[p.dataIndex].label },
    }];
    chart.setOption(opt, true);
  }

  function empty(el, message) {
    const t = theme();
    get(el).setOption({
      title: { text: message, left: "center", top: "middle", textStyle: { color: t.muted, fontSize: 14, fontWeight: 400, fontFamily: t.font } },
    }, true);
  }

  /* Histogram drawn as rectangles on a value axis, so a median line can sit at its exact value.
     o.cap (optional): values at or above it are counted in the last bin, labelled "and above". */
  function histogram(el, values, o) {
    const t = theme();
    const chart = get(el);
    const width = o.binWidth;
    const lo = o.min !== undefined ? o.min : 0;
    let top = values.reduce((m, v) => (v > m ? v : m), -Infinity);
    const capped = o.cap !== undefined && top >= o.cap;
    if (capped) top = o.cap;
    const bins = new Array(Math.max(1, Math.floor((top - lo) / width) + (capped ? 0 : 1))).fill(0);
    for (const v of values) bins[Math.max(0, Math.min(bins.length - 1, Math.floor((v - lo) / width)))]++;
    const opt = base(t, o.title, el);
    opt.grid = { left: 8, right: 16, top: pad(48), bottom: 40, containLabel: true };
    opt.tooltip.trigger = "item";
    opt.tooltip.formatter = (p) => {
      if (p.seriesType !== "custom") return `Median: ${o.fmt(o.median)}`;
      const last = capped && p.dataIndex === bins.length - 1;
      const range = last ? `${o.fmt(p.value[0])} and above` : `${o.fmt(p.value[0])} – ${o.fmt(p.value[0] + width)}`;
      return `<b>${range}</b><br>Sales: ${F.int(p.value[1])}`;
    };
    opt.xAxis = Object.assign(axis(t), {
      type: "value", min: lo, max: lo + bins.length * width, name: o.xName, nameLocation: "middle", nameGap: 28, splitLine: { show: false },
      axisLabel: { color: t.muted, fontFamily: t.font, formatter: o.axisFormat, hideOverlap: true },
    });
    opt.yAxis = Object.assign(axis(t), { type: "value", name: "Sales", nameLocation: "end", minInterval: 1 });
    opt.series = [{
      type: "custom",
      renderItem: (params, api) => {
        const x0 = api.value(0);
        const p0 = api.coord([x0, api.value(1)]);
        const p1 = api.coord([x0 + width, 0]);
        return { type: "rect", shape: { x: p0[0] + 1, y: p0[1], width: Math.max(1, p1[0] - p0[0] - 2), height: p1[1] - p0[1], r: [3, 3, 0, 0] }, style: { fill: t.neutral } };
      },
      encode: { x: 0, y: 1 },
      data: bins.map((n, i) => [lo + i * width, n]),
      markLine: {
        symbol: "none",
        lineStyle: { color: t.accent, width: 2.5, type: "solid" },
        label: { formatter: `Median ${o.fmt(o.median)}`, color: t.accent, fontWeight: 600, fontFamily: t.font },
        data: [{ xAxis: o.median }],
      },
    }];
    chart.setOption(opt, true);
  }

  root.Charts = { theme, narrow, pad, get, resizeAll, base, axis, hbar, empty, histogram };
})(window);
