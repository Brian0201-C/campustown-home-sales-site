/* Loads the data, then starts the questions, the Explore section and the theme toggle. */
(function () {
  "use strict";
  const S = window.Stats, F = window.Fmt, C = window.Charts;

  function renderKeyNumbers(data, rows) {
    const valid = rows.filter((r) => S.isValidPrice(r.p));
    const set = (k, v) => { document.querySelector(`[data-key="${k}"]`).textContent = v; };
    set("sales", F.int(rows.length));
    set("valid", F.int(valid.length));
    set("median", F.money(S.median(valid.map((r) => r.p))));
    set("cities", String(data.cities.length));
    const long = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    document.querySelector("[data-first]").textContent = long(data.first_sale);
    document.querySelector("[data-last]").textContent = long(data.last_sale);
    document.querySelector("[data-outside]").textContent = F.int(rows.length - valid.length);
  }

  function renderAll() {
    Questions.render();
    Insights.render();
    Explore.render();
    C.resizeAll();
    Explore.resize();
  }

  // ----- light and dark modes -----
  function setupTheme() {
    const btn = document.getElementById("theme-toggle");
    const label = () => {
      const dark = document.documentElement.dataset.theme === "dark";
      btn.setAttribute("aria-pressed", String(dark));
      btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      btn.querySelector(".theme-label").textContent = dark ? "Light mode" : "Dark mode";
    };
    label();
    btn.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) { /* storage unavailable: the choice lasts for this visit */ }
      label();
      Explore.onTheme();
      renderAll();
    });
  }

  /* Mark the top-bar link of the section being read. */
  function highlightCurrentSection() {
    const links = [...document.querySelectorAll(".toc-links a")];
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const visible = new Map();
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
      let best = null, ratio = 0;
      for (const [id, r] of visible) if (r > ratio) { best = id; ratio = r; }
      links.forEach((a) => a.classList.toggle("is-active", byId.get(best) === a));
      if (best) document.getElementById("jump").value = best;
    }, { rootMargin: "-80px 0px -45% 0px", threshold: [0, 0.1, 0.25, 0.5] });
    for (const id of byId.keys()) { const sec = document.getElementById(id); if (sec) obs.observe(sec); }
  }

  async function init() {
    const loading = document.getElementById("loading");
    try {
      const res = await fetch("data/sales_compact.json");
      if (!res.ok) throw new Error(res.status + " " + res.statusText);
      const data = await res.json();
      const rows = S.expandRows(data);
      renderKeyNumbers(data, rows);
      Questions.init(data, rows);
      Insights.init(data, rows);
      Explore.init(data, rows);
      setupTheme();
      document.querySelectorAll("input[data-num]").forEach((el) => {
        el.addEventListener("blur", () => { el.value = F.inputNum(el.value); });
      });
      document.body.classList.remove("is-loading");
      loading.remove();
      renderAll();
      // Jump to a section named in the link once the charts have their final height
      if (window.location.hash) {
        const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
        if (target) target.scrollIntoView();
      }
      let timer;
      window.addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(renderAll, 200); });
      highlightCurrentSection();
      document.getElementById("jump").addEventListener("change", (e) => {
        const target = document.getElementById(e.target.value);
        if (!target) return;
        target.scrollIntoView({ behavior: "smooth" });
        history.replaceState(null, "", window.location.pathname + window.location.search + "#" + target.id);
      });
    } catch (err) {
      loading.textContent = "The data could not be loaded. Please refresh the page. (" + err.message + ")";
    }
  }
  init();
})();
