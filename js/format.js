/* Number and text formatting shared by every part of the page. */
(function (root) {
  "use strict";
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const moneyShort = (v) => {
    if (v === 0) return "$0";
    if (Math.abs(v) >= 1e6) return "$" + (v / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M";
    return "$" + Math.round(v / 1000) + "K";
  };
  const int = (v) => Math.round(v).toLocaleString("en-US");
  const pct = (v, d = 1) => v.toFixed(d) + "%";
  const signedPct = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + "%";
  const days = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)) + (v === 1 ? " day" : " days");
  const miles = (v) => String(Math.round(v * 100) / 100) + (v === 1 ? " mile" : " miles");
  const sqft = (v) => int(v) + " sq ft";
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  /* "A", "A and B", "A, B and C" */
  function list(items) {
    if (items.length <= 1) return items.join("");
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }

  /* Short campus names for chart axes; the full name is used in text and tooltips. */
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
  const shortCampus = (name) => SHORT[name] || name;

  /* Number boxes show thousands separators ("400,000"); these read and write them. */
  const parseNum = (str) => {
    const v = parseFloat(String(str).replace(/[^0-9.\-]/g, ""));
    return Number.isFinite(v) ? v : NaN;
  };
  const inputNum = (v) => {
    const n = typeof v === "number" ? v : parseNum(v);
    return Number.isFinite(n) ? Math.round(n).toLocaleString("en-US") : "";
  };

  root.Fmt = { money, moneyShort, int, pct, signedPct, days, miles, sqft, esc, list, MONTHS, shortCampus, parseNum, inputNum };
})(window);
