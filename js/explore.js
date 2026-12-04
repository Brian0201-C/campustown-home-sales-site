/* "Explore the data": filters, key numbers, map, price distribution, comparison and a sortable table.
   Everything here uses sales with a valid price ($10,000 to $5,000,000) and the filters below.
   These filters never change Q1-Q10. */
(function (root) {
  "use strict";
  const S = root.Stats, F = root.Fmt, C = root.Charts, U = root.UrlState;
  const { money, moneyShort, int, days, miles, sqft, esc } = F;
  const $ = (id) => document.getElementById(id);

  let data, rows, valid, SQ_MAX;
  let map, tiles, markers = [];
  const city = (i) => data.cities[i].name;
  const campus = (i) => data.campuses[i];

  // ---------- filter state ----------
  const FEATURES = [["gar", "garage"], ["bas", "basement"], ["fp", "fireplace"]];
  let DEFAULTS;
  const f = {};

  /* Area values are "all", "campus:<name>" or "city:<name>", so they read well in a link. */
  function parseArea(v) {
    if (v && v.startsWith("campus:")) { const i = data.campuses.indexOf(v.slice(7)); if (i >= 0) return { type: "campus", i }; }
    if (v && v.startsWith("city:")) { const i = data.cities.findIndex((c) => c.name === v.slice(5)); if (i >= 0) return { type: "city", i }; }
    return { type: "all" };
  }
  const areaValue = (a) => (a.type === "campus" ? "campus:" + campus(a.i) : a.type === "city" ? "city:" + city(a.i) : "all");
  const areaName = (a) => (a.type === "campus" ? campus(a.i) : a.type === "city" ? city(a.i) : "All areas");
  const inArea = (r, a) => (a.type === "all" ? true : a.type === "city" ? r.c === a.i : r.u === a.i);

  const sqActive = () => f.sqmin > 0 || f.sqmax < SQ_MAX;

  /* Does a sale pass every filter? ignoreArea is used by the map and the comparison. */
  function match(r, ignoreArea) {
    if (r.p < f.pmin || r.p > f.pmax) return false;
    if (!ignoreArea && !inArea(r, f.area)) return false;
    if (f.year && r.y !== f.year) return false;
    if (f.beds) { if (f.beds === "5+" ? r.bd < 5 : r.bd !== +f.beds) return false; }
    if (sqActive() && (r.sq === null || r.sq < f.sqmin || r.sq > f.sqmax)) return false;
    for (const [k] of FEATURES) {
      const want = f[k], v = r[k];
      if (want === "yes" && v !== 1) return false;
      if (want === "no" && v !== 0) return false;
      if (want === "unknown" && v !== null) return false;
    }
    return true;
  }

  /* Median summary of a group of sales. */
  function summary(rs) {
    const pick = (fn) => rs.map(fn).filter((v) => v !== null && v !== undefined);
    return {
      n: rs.length,
      price: S.median(rs.map((r) => r.p)),
      ppsf: S.median(rs.filter((r) => r.sq > 0).map((r) => r.p / r.sq)),
      dom: S.median(pick((r) => r.dom)),
      domN: pick((r) => r.dom).length,
      sq: S.median(rs.filter((r) => r.sq > 0).map((r) => r.sq)),
      yb: S.median(pick((r) => r.yb)),
      mi: S.median(rs.map((r) => r.mi)),
    };
  }
  const show = (v, fmt) => (v === null || v === undefined || Number.isNaN(v) ? "–" : fmt(v));

  // ---------- read and write the controls ----------
  function readControls() {
    f.area = parseArea($("f-area").value);
    f.year = $("f-year").value === "all" ? null : +$("f-year").value;
    f.beds = $("f-beds").value === "any" ? null : $("f-beds").value;
    const pmin = F.parseNum($("f-pmin").value), pmax = F.parseNum($("f-pmax").value);
    f.pmin = Math.max(S.PRICE_MIN, Number.isFinite(pmin) ? pmin : S.PRICE_MIN);
    f.pmax = Math.min(S.PRICE_MAX, Number.isFinite(pmax) ? pmax : S.PRICE_MAX);
    f.sqmin = sq.lo;
    f.sqmax = sq.hi;
    for (const [k] of FEATURES) f[k] = $("f-" + k).value;
  }

  const raw = (input) => { const v = F.parseNum(input.value); return Number.isFinite(v) ? v : ""; };

  function saveControls() {
    U.set({
      area: $("f-area").value, year: $("f-year").value, beds: $("f-beds").value,
      pmin: raw($("f-pmin")), pmax: raw($("f-pmax")), sqmin: sq.lo, sqmax: sq.hi,
      gar: f.gar, bas: f.bas, fp: f.fp,
      cmpa: $("cmp-a").value, cmpb: $("cmp-b").value, sort: sort.key, dir: sort.dir,
    }, DEFAULTS);
  }

  function setControls(v) {
    $("f-area").value = parseArea(v.area).type === "all" ? "all" : v.area;
    $("f-year").value = [...$("f-year").options].some((o) => o.value === String(v.year)) ? v.year : "all";
    $("f-beds").value = [...$("f-beds").options].some((o) => o.value === String(v.beds)) ? v.beds : "any";
    $("f-pmin").value = F.inputNum(v.pmin);
    $("f-pmax").value = F.inputNum(v.pmax);
    setSqft(+v.sqmin, +v.sqmax);
    for (const [k] of FEATURES) $("f-" + k).value = ["any", "yes", "no", "unknown"].includes(v[k]) ? v[k] : "any";
    if (v.cmpa && parseArea(v.cmpa).type !== "all") $("cmp-a").value = v.cmpa;
    if (v.cmpb && parseArea(v.cmpb).type !== "all") $("cmp-b").value = v.cmpb;
  }

  // ---------- living-area range: slider and number inputs kept in step ----------
  const sq = { lo: 0, hi: 0 };
  function setSqft(lo, hi) {
    lo = Math.max(0, Math.min(Number.isFinite(lo) ? lo : 0, SQ_MAX));
    hi = Math.max(0, Math.min(Number.isFinite(hi) ? hi : SQ_MAX, SQ_MAX));
    if (lo > hi) [lo, hi] = [hi, lo];
    sq.lo = lo; sq.hi = hi;   // exact values; the slider itself moves in steps of 100
    $("f-sq-lo").value = lo; $("f-sq-hi").value = hi;
    $("f-sqmin").value = F.inputNum(lo); $("f-sqmax").value = F.inputNum(hi);
    const fill = $("f-sq-fill");
    fill.style.left = (lo / SQ_MAX) * 100 + "%";
    fill.style.right = (100 - (hi / SQ_MAX) * 100) + "%";
    $("f-sq-lo").setAttribute("aria-valuetext", sqft(lo));
    $("f-sq-hi").setAttribute("aria-valuetext", sqft(hi));
  }

  function wireSqft(onChange) {
    const lo = $("f-sq-lo"), hi = $("f-sq-hi");
    const fromSliders = (moved) => {
      let a = +lo.value, b = +hi.value;
      if (a > b) { if (moved === lo) a = b; else b = a; }
      setSqft(a, b);
      onChange();
    };
    lo.addEventListener("input", () => fromSliders(lo));
    hi.addEventListener("input", () => fromSliders(hi));
    const fromInputs = () => { setSqft(F.parseNum($("f-sqmin").value), F.parseNum($("f-sqmax").value)); onChange(); };
    $("f-sqmin").addEventListener("change", fromInputs);
    $("f-sqmax").addEventListener("change", fromInputs);
  }

  // ---------- rendering ----------
  function render() {
    readControls();
    const sel = valid.filter((r) => match(r, false));
    renderNumbers(sel);
    renderMap();
    renderHist(sel);
    renderTable(sel);
    renderCompare();
  }

  function renderNumbers(sel) {
    const s = summary(sel);
    const put = (k, v) => { document.querySelector(`[data-x="${k}"]`).textContent = v; };
    put("n", int(s.n));
    put("price", show(s.price, money));
    put("ppsf", show(s.ppsf, (v) => money(v)));
    put("dom", show(s.dom, days));
    put("mi", show(s.mi, miles));

    const parts = [areaName(f.area)];
    if (f.year) parts.push(String(f.year));
    if (f.beds) parts.push(f.beds === "5+" ? "5 or more bedrooms" : `${f.beds} bedroom${f.beds === "1" ? "" : "s"}`);
    if (f.pmin > S.PRICE_MIN || f.pmax < S.PRICE_MAX) parts.push(`${money(f.pmin)} to ${money(f.pmax)}`);
    if (sqActive()) parts.push(`${int(f.sqmin)}–${int(f.sqmax)} sq ft`);
    for (const [k, label] of FEATURES) if (f[k] !== "any") parts.push(`${label}: ${f[k]}`);
    $("x-summary").innerHTML = s.n
      ? `Showing <b>${int(s.n)}</b> of ${int(valid.length)} sales with a valid price · ${esc(parts.join(" · "))}`
      : `<span class="empty">No sales match these filters (${esc(parts.join(" · "))}). Try widening the price or living-area range, or choose “Any” for a feature.</span>`;
  }

  function renderHist(sel) {
    const node = $("x-hist");
    if (!sel.length) return C.empty(node, "No sales match these filters");
    const prices = sel.map((r) => r.p).sort((a, b) => a - b);
    const p99 = prices[Math.floor(0.99 * (prices.length - 1))];
    const step = [10000, 25000, 50000, 100000, 250000].find((s) => p99 / s <= 40) || 500000;
    const cap = Math.max(step * 2, Math.ceil(p99 / step) * step);
    C.histogram(node, prices, {
      title: "Sale prices of the selected sales", xName: "Sale price", binWidth: step, min: 0, cap,
      median: S.median(prices), fmt: money, axisFormat: moneyShort,
    });
  }

  // ----- map -----
  function initMap() {
    map = L.map("x-map", { scrollWheelZoom: false, zoomSnap: 0.5, maxZoom: 16, attributionControl: true });
    setTiles();
    map.fitBounds(L.latLngBounds(data.cities.map((c) => [c.lat, c.lon])), { padding: [20, 20] });
  }

  function setTiles() {
    const dark = document.documentElement.dataset.theme === "dark";
    const shade = dark ? "Dark" : "Light";
    if (tiles) tiles.forEach((t) => map.removeLayer(t));
    const url = (layer) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${shade}_Gray_${layer}/MapServer/tile/{z}/{y}/{x}`;
    tiles = [
      L.tileLayer(url("Base"), { maxZoom: 16, attribution: "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors" }),
      L.tileLayer(url("Reference"), { maxZoom: 16 }),
    ];
    tiles.forEach((t) => t.addTo(map));
  }

  function renderMap() {
    const t = C.theme();
    const counts = new Map();
    for (const r of valid) if (match(r, true)) {
      if (!counts.has(r.c)) counts.set(r.c, []);
      counts.get(r.c).push(r.p);
    }
    markers.forEach((m) => m.remove());
    markers = data.cities.map((c, i) => {
      const prices = counts.get(i) || [];
      const chosen = f.area.type !== "all" && inArea({ c: i, u: c.campus }, f.area);
      const m = L.circleMarker([c.lat, c.lon], {
        radius: prices.length ? Math.max(C.narrow() ? 4 : 6, Math.sqrt(prices.length) / (C.narrow() ? 3.5 : 2.2)) : 5,
        color: chosen ? t.accent : t.series, weight: chosen ? 3 : 1.5,
        fillColor: chosen ? t.accent : prices.length ? t.series : t.card, fillOpacity: prices.length ? 0.55 : 0.9,
      }).addTo(map);
      m.bindTooltip(
        `<b>${esc(c.name)}</b><br>${esc(campus(c.campus))}<br>` +
        (prices.length ? `${int(prices.length)} sales · median ${money(S.median(prices))}` : "No sales match the other filters") +
        `<br><i>${f.area.type === "city" && f.area.i === i ? "Click to show all areas" : "Click to filter to this city"}</i>`,
        { direction: "top", className: "map-tip" });
      m.on("click", () => {
        $("f-area").value = f.area.type === "city" && f.area.i === i ? "all" : "city:" + c.name;
        onChange({ fit: true });
      });
      return m;
    });
  }

  function fitMap() {
    const pts = data.cities.filter((c, i) => f.area.type === "all" || inArea({ c: i, u: c.campus }, f.area)).map((c) => [c.lat, c.lon]);
    if (f.area.type === "all") map.fitBounds(L.latLngBounds(pts), { padding: [20, 20] });
    else if (pts.length === 1) map.setView(pts[0], 11);
    else map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 11 });
  }

  // ----- sortable table -----
  const COLS = [
    { key: "city", label: "City", get: (d) => d.name, fmt: esc, text: true },
    { key: "campus", label: "Campus area", get: (d) => d.campus, fmt: esc, text: true, opt: true },
    { key: "n", label: "Sales", short: "Sales", get: (d) => d.s.n, fmt: int },
    { key: "price", label: "Median price", short: "Price", get: (d) => d.s.price, fmt: money },
    { key: "ppsf", label: "Median $/sq ft", get: (d) => d.s.ppsf, fmt: money, opt: true },
    { key: "dom", label: "Median days on market", short: "Days", get: (d) => d.s.dom, fmt: (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)) },
    { key: "sq", label: "Median sq ft", get: (d) => d.s.sq, fmt: int, opt: true, wide: true },
    { key: "mi", label: "Median miles to campus", get: (d) => d.s.mi, fmt: (v) => String(Math.round(v * 100) / 100), opt: true, wide: true },
  ];
  const sort = { key: "price", dir: "desc" };
  const ICON = {
    none: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3l3.5 4h-7z" opacity=".35"/><path d="M8 13l-3.5-4h7z" opacity=".35"/></svg>',
    asc: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3l3.5 4h-7z"/><path d="M8 13l-3.5-4h7z" opacity=".2"/></svg>',
    desc: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3l3.5 4h-7z" opacity=".2"/><path d="M8 13l-3.5-4h7z"/></svg>',
  };

  function renderTable(sel) {
    const groups = S.groupBy(sel, (r) => r.c);
    const items = [...groups].map(([c, rs]) => ({ name: city(c), campus: F.shortCampus(campus(data.cities[c].campus)), s: summary(rs) }));
    const col = COLS.find((c) => c.key === sort.key) || COLS[3];
    const dir = sort.dir === "asc" ? 1 : -1;
    items.sort((a, b) => {
      const x = col.get(a), y = col.get(b);
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      return (col.text ? String(x).localeCompare(String(y)) : x - y) * dir;
    });
    const head = COLS.map((c) => {
      const state = c.key === sort.key ? sort.dir : "none";
      const aria = state === "asc" ? "ascending" : state === "desc" ? "descending" : "none";
      return `<th scope="col" class="${c.text ? "" : "num"}${c.opt ? " opt" : ""}${c.wide ? " wide" : ""}" aria-sort="${aria}">` +
        `<button type="button" data-sort="${c.key}" aria-label="Sort by ${esc(c.label)}"><span class="lbl-long">${esc(c.label)}</span><span class="lbl-short" aria-hidden="true">${esc(c.short || c.label)}</span><span class="sort-icon ${state}">${ICON[state]}</span></button></th>`;
    }).join("");
    const body = items.length
      ? items.map((d) => `<tr>${COLS.map((c) => {
          const v = c.get(d);
          return `<td class="${c.text ? "" : "num"}${c.opt ? " opt" : ""}${c.wide ? " wide" : ""}">${v === null ? "–" : c.fmt(v)}</td>`;
        }).join("")}</tr>`).join("")
      : `<tr><td colspan="${COLS.length}" class="empty">No sales match these filters.</td></tr>`;
    $("x-table").innerHTML = `<caption class="sr-only">Cities in the current selection, sorted by ${esc(col.label)} ${sort.dir === "asc" ? "ascending" : "descending"}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
  }

  // ----- side-by-side comparison -----
  const CMP = [
    { key: "price", label: "Median sale price", fmt: money },
    { key: "n", label: "Number of sales", fmt: int },
    { key: "ppsf", label: "Median price per sq ft", fmt: money },
    { key: "dom", label: "Median days on market", short: "Days", fmt: days },
    { key: "sq", label: "Median living area", fmt: sqft },
    { key: "mi", label: "Median distance to campus", fmt: miles },
  ];

  function renderCompare() {
    const t = C.theme();
    const a = parseArea($("cmp-a").value), b = parseArea($("cmp-b").value);
    const sa = summary(valid.filter((r) => inArea(r, a) && match(r, true)));
    const sb = summary(valid.filter((r) => inArea(r, b) && match(r, true)));
    $("cmp-name-a").textContent = areaName(a);
    $("cmp-name-b").textContent = areaName(b);
    $("cmp-body").innerHTML = CMP.map((m) => {
      const va = sa[m.key], vb = sb[m.key];
      const top = Math.max(va || 0, vb || 0) || 1;
      const bar = (v, color) => `<span class="cmp-track"><span class="cmp-bar" style="width:${v ? (v / top) * 100 : 0}%;background:${color}"></span></span>`;
      return `<div class="cmp-row"><div class="cmp-label">${m.label}</div>` +
        `<div class="cmp-cell">${bar(va, t.accent)}<span class="cmp-val">${show(va, m.fmt)}</span></div>` +
        `<div class="cmp-cell">${bar(vb, t.accent2)}<span class="cmp-val">${show(vb, m.fmt)}</span></div></div>`;
    }).join("");
  }

  // ---------- setup ----------
  function areaOptions(withAll) {
    const camps = data.campuses.map((c) => ({ v: "campus:" + c, l: c })).sort((x, y) => x.l.localeCompare(y.l));
    const cities = data.cities.map((c) => ({ v: "city:" + c.name, l: c.name })).sort((x, y) => x.l.localeCompare(y.l));
    const opts = (list) => list.map((o) => `<option value="${esc(o.v)}">${esc(o.l)}</option>`).join("");
    return (withAll ? '<option value="all">All areas</option>' : "") +
      `<optgroup label="Campus areas">${opts(camps)}</optgroup><optgroup label="Cities">${opts(cities)}</optgroup>`;
  }

  let renderTimer;
  function onChange(opts = {}) {
    clearTimeout(renderTimer);
    render();
    saveControls();
    if (opts.fit) fitMap();
  }
  const later = () => { clearTimeout(renderTimer); renderTimer = setTimeout(() => onChange(), 250); };

  function init(d, r) {
    data = d;
    rows = r;
    valid = rows.filter((x) => S.isValidPrice(x.p));
    SQ_MAX = Math.ceil(Math.max(...valid.map((x) => x.sq || 0)) / 100) * 100;

    DEFAULTS = {
      area: "all", year: "all", beds: "any", pmin: S.PRICE_MIN, pmax: S.PRICE_MAX, sqmin: 0, sqmax: SQ_MAX,
      gar: "any", bas: "any", fp: "any",
      cmpa: "campus:University of Illinois Urbana-Champaign", cmpb: "campus:Purdue University", sort: "price", dir: "desc",
    };

    $("f-area").innerHTML = areaOptions(true);
    $("cmp-a").innerHTML = areaOptions(false);
    $("cmp-b").innerHTML = areaOptions(false);
    const years = [...new Set(valid.map((x) => x.y).filter(Boolean))].sort();
    $("f-year").innerHTML = '<option value="all">All years</option>' + years.map((y) => `<option value="${y}">${y}</option>`).join("");
    for (const id of ["f-sq-lo", "f-sq-hi"]) $(id).max = SQ_MAX;
    $("f-sq-max-label").textContent = int(SQ_MAX);

    const saved = {};
    for (const k of Object.keys(DEFAULTS)) saved[k] = U.get(k, DEFAULTS[k]);
    $("cmp-a").value = DEFAULTS.cmpa;
    $("cmp-b").value = DEFAULTS.cmpb;
    setControls(saved);
    if (COLS.some((c) => c.key === saved.sort)) sort.key = saved.sort;
    sort.dir = saved.dir === "asc" ? "asc" : "desc";

    for (const id of ["f-year", "f-beds", "f-gar", "f-bas", "f-fp", "cmp-a", "cmp-b"]) $(id).addEventListener("change", () => onChange());
    $("f-area").addEventListener("change", () => onChange({ fit: true }));
    for (const id of ["f-pmin", "f-pmax"]) { $(id).addEventListener("input", later); $(id).addEventListener("change", () => onChange()); }
    wireSqft(later);

    $("x-table").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-sort]");
      if (!btn) return;
      const key = btn.dataset.sort;
      const col = COLS.find((c) => c.key === key);
      sort.dir = sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : col.text ? "asc" : "desc";
      sort.key = key;
      onChange();
      const again = document.querySelector(`#x-table button[data-sort="${key}"]`);
      if (again) again.focus();
    });

    $("f-reset").addEventListener("click", () => {
      setControls(DEFAULTS);
      $("cmp-a").value = DEFAULTS.cmpa;
      $("cmp-b").value = DEFAULTS.cmpb;
      sort.key = DEFAULTS.sort; sort.dir = DEFAULTS.dir;
      onChange({ fit: true });
    });

    $("f-copy").addEventListener("click", async () => {
      const status = $("f-copied");
      try {
        await navigator.clipboard.writeText(window.location.href);
        status.textContent = "Link copied. Anyone who opens it sees this view.";
      } catch (e) {
        status.textContent = "Copy the address in your browser's address bar to share this view.";
      }
      setTimeout(() => { status.textContent = ""; }, 4000);
    });

    initMap();
    readControls();
    if (f.area.type !== "all") fitMap();
  }

  /* Called when the theme changes: new map tiles to match. */
  function onTheme() { if (map) setTiles(); }
  function resize() { if (map) map.invalidateSize(); }

  root.Explore = { init, render, onTheme, resize };
})(window);
