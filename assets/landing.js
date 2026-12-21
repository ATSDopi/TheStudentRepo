/* landing.js — populate categories, top offers, animate counters */
(function () {
  "use strict";

  // ---- animated counters (respect reduced motion) ----
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function animateCount(el) {
    const target = parseInt(el.dataset.count, 10);
    if (reduceMotion || isNaN(target)) {
      el.textContent = el.dataset.count ? Number(el.dataset.count).toLocaleString("en-US") : "0";
      return;
    }
    const dur = 1400;
    const start = performance.now();
    function tick(now) {
      const p = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString("en-US");
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  const counterObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        animateCount(e.target);
        counterObs.unobserve(e.target);
      }
    });
  }, { threshold: 0.4 });
  document.querySelectorAll("[data-count]").forEach((el) => counterObs.observe(el));

  // ---- load data ----
  fetch("assets/data.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((data) => {
      renderCategories(data);
      renderTop(data);
    })
    .catch(() => {
      // graceful fallback — static content still present
      const cg = document.getElementById("cat-grid");
      if (cg) cg.innerHTML = '<p style="color:var(--text-3);font-size:14px">Browse the full list in the explorer →</p>';
    });

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function renderCategories(data) {
    const grid = document.getElementById("cat-grid");
    if (!grid) return;
    grid.innerHTML = data.categories
      .map(
        (c) => `
      <a class="cat-card" href="explore.html#${c.id}">
        <span class="ic" aria-hidden="true">${window.TSR_ICON(c.icon, 20)}</span>
        <h3>${esc(c.label)}</h3>
        <span class="tag">${esc(c.tagline)}</span>
        <span class="count">${c.count.toLocaleString("en-US")} offers</span>
      </a>`
      )
      .join("");
  }

  // curate the "top" rows: starred offers across categories, highest-value first
  function renderTop(data) {
    const list = document.getElementById("toplist");
    if (!list) return;
    const starred = [];
    data.categories.forEach((c) => {
      (c.sections || []).forEach((s) => {
        s.offers.forEach((o) => {
          if (o.starred && o.url) starred.push({ ...o, cat: c.id, kind: s.kind });
        });
      });
    });
    // dedupe by name, cap at 8
    const seen = new Set();
    const rows = [];
    for (const o of starred) {
      if (seen.has(o.name)) continue;
      seen.add(o.name);
      rows.push(o);
      if (rows.length >= 8) break;
    }
    list.innerHTML = rows
      .map((o, i) => {
        const pill = o.kind === "free"
          ? '<span class="pill free">Free</span>'
          : '<span class="pill student">Student</span>';
        return `
        <a class="toprow" href="${esc(o.url)}" target="_blank" rel="noopener">
          <span class="rank">${String(i + 1).padStart(2, "0")}</span>
          <span class="info">
            <span class="nm">${esc(o.name)}</span>
            <span class="ds">${esc(o.what)}</span>
          </span>
          ${pill}
        </a>`;
      })
      .join("");
  }
})();
