/* Keeps the page's settings in the address bar, so a copied link opens the same view. */
(function (root) {
  "use strict";
  const params = new URLSearchParams(window.location.search);

  /* The saved value for a key, or the fallback when there is none. */
  function get(key, fallback) {
    return params.has(key) ? params.get(key) : fallback;
  }

  /* Save several keys at once. A value equal to its default (or empty) is removed to keep links short. */
  function set(values, defaults = {}) {
    for (const [k, v] of Object.entries(values)) {
      if (v === null || v === undefined || v === "" || String(v) === String(defaults[k])) params.delete(k);
      else params.set(k, String(v));
    }
    const qs = params.toString();
    history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
  }

  root.UrlState = { get, set };
})(window);
