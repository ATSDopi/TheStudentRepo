/* explore.js — data-driven offer explorer
   sidebar nav · live search · kind/star filters · scroll-spy · hash routing */
(function () {
  "use strict";

  const state = {
    data: null,
    query: "",
    filter: "all", // all | student | free | starred
    activeCat: null,
  };

  const stream = document.getElementById("stream");
  const sideCats = document.getElementById("side-cats");
  const sideCountries = document.getElementById("side-countries");
  const countryLabel = document.getElementById("country-label");
  const searchInput = document.getElementById("search");

  /* ---------------- utils ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
    }[c]));
  }
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  const extIcon = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h7v7M13 3 7 9M5 5H3v8h8v-2"/></svg>';

  /* ---------------- boot ---------------- */
  fetch("assets/data.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((data) => {
      state.data = data;
      buildSidebar();
      renderStream();
      bindToolbar();
      bindHash();
      scrollSpyInit();
      toTopInit();
    })
    .catch((err) => {
      stream.innerHTML = '<div class="empty"><div class="big"></div><p>Could not load the offers data. Open the list <a style="color:var(--accent-text)" href="https://github.com/ATSDopi/TheStudentRepo">on GitHub</a>.</p></div>';
      console.error(err);
    });

  /* ---------------- sidebar ---------------- */
  function buildSidebar() {
    const cats = state.data.categories;
    sideCats.innerHTML = cats
      .map(
        (c) => `
      <a class="side-link" href="#${c.id}" data-cat="${c.id}">
        <span class="si" aria-hidden="true">${window.TSR_ICON(c.icon, 15)}</span>
        <span>${esc(shortLabel(c.label))}</span>
        <span class="cn">${c.count}</span>
      </a>`
      )
      .join("");

    // countries sub-list
    const countries = state.data.countries.filter((c) => c.offers.length);
    if (countries.length) {
      countryLabel.style.display = "";
      sideCountries.innerHTML = countries
        .map(
          (c, i) => `
        <a class="side-link" href="#country-${i}" data-country="${i}">
          <span>${esc(c.name)}</span>
          <span class="cn">${c.offers.length}</span>
        </a>`
        )
        .join("");
    }

    // sidebar click -> smooth activate
    document.querySelectorAll(".side-link").forEach((a) => {
      a.addEventListener("click", () => {
        document.querySelectorAll(".side-link.active").forEach((x) => x.classList.remove("active"));
        a.classList.add("active");
      });
    });

    // mobile category strip — quick jump chips
    const strip = document.getElementById("cat-strip");
    if (strip) {
      strip.innerHTML = cats
        .map((c) => `<a class="chip chip-ic" href="#${c.id}">${window.TSR_ICON(c.icon, 13)}<span>${esc(shortLabel(c.label))}</span></a>`)
        .join("");
    }
  }

  function shortLabel(label) {
    // shorten long category names for the sidebar
    return label
      .replace("GitHub Student Developer Pack", "GitHub Pack")
      .replace("Dev tools, cloud & free tiers", "Dev & cloud")
      .replace("Design, 3D, gamedev & audio", "Design & media")
      .replace("Learning, courses & textbooks", "Learning")
      .replace("Career & internships", "Career")
      .replace("Study tools & useful sites", "Study tools")
      .replace("Streaming, media & gaming", "Entertainment")
      .replace("Money, banking & budgeting", "Money")
      .replace("Scholarships & grants", "Scholarships")
      .replace("AI & coding assistants", "AI tools");
  }

  /* ---------------- render stream ---------------- */
  function renderStream() {
    const q = norm(state.query);
    const f = state.filter;
    const cats = state.data.categories;
    let html = "";
    let totalShown = 0;

    cats.forEach((c) => {
      if (c.isCountries) {
        html += renderCountries(c, q, f);
        return;
      }
      const body = renderCategorySections(c, q, f);
      if (!body) return;
      totalShown++;
      html += `
        <section class="cat-banner" id="${c.id}">
          <div class="cb-in">
            <span class="bic" aria-hidden="true">${window.TSR_ICON(c.icon, 24)}</span>
            <h2>${esc(c.label)}</h2>
            <span class="bn">${c.count} offers</span>
          </div>
          <p class="btag">${esc(c.tagline)}</p>
        </section>
        ${body}`;
    });

    if (!totalShown) {
      html = `<div class="empty"><div class="big">${window.TSR_ICON("search", 32)}</div><p>No offers match “${esc(state.query)}”. Try another term or clear the filters.</p></div>`;
    }

    stream.innerHTML = html;
  }

  function offerMatches(o, q, f, kindHint) {
    // kind filter
    if (f === "student" && kindHint !== "student") return false;
    if (f === "free" && kindHint !== "free") return false;
    if (f === "starred" && !o.starred) return false;
    // search query
    if (!q) return true;
    const hay = norm(o.name + " " + o.what + " " + (o.verify || "") + " " + (o.sub || ""));
    return q.split(/\s+/).every((tok) => hay.includes(tok));
  }

  function offerCard(o, kindHint) {
    const verify = o.verify || "";
    const isFreeKind = kindHint === "free" || /fully free/i.test(verify);
    const tagClass = isFreeKind ? "free" : "student";
    const tagText = verify ? esc(verify.length > 42 ? verify.slice(0, 42) + "…" : verify) : (isFreeKind ? "Free" : "Student");
    const star = o.starred ? '<span class="star" title="Top value">' + window.TSR_ICON("star", 13, "star-fill") + "</span>" : "";
    const link = o.url
      ? `<a class="lk" href="${esc(o.url)}" target="_blank" rel="noopener" aria-label="Open ${esc(o.name)}">Open ${extIcon}</a>`
      : "";
    return `
      <article class="offer">
        <div class="oh">${star}<span class="nm">${esc(o.name)}</span></div>
        <p class="what">${esc(o.what)}</p>
        <div class="meta">
          <span class="verify-tag ${tagClass}">${tagText}</span>
          ${link}
        </div>
      </article>`;
  }

  function renderCategorySections(c, q, f) {
    let out = "";
    let anyOffer = false;

    (c.sections || []).forEach((s) => {
      const matching = s.offers.filter((o) => offerMatches(o, q, f, s.kind));
      if (!matching.length) return;
      anyOffer = true;

      const label = s.kind === "student" ? "Student offers" : "Free for everyone";
      out += `<div class="sec-label ${s.kind}"><span class="dotk"></span>${label}</div>`;

      // group by subsection if present, preserving order
      const withSub = {};
      const noSub = [];
      matching.forEach((o) => {
        if (o.sub) (withSub[o.sub] = withSub[o.sub] || []).push(o);
        else noSub.push(o);
      });

      if (noSub.length) {
        out += `<div class="offer-grid">${noSub.map((o) => offerCard(o, s.kind)).join("")}</div>`;
      }
      Object.keys(withSub).forEach((sub) => {
        out += `<div class="sub-label">${esc(sub)}</div>`;
        out += `<div class="offer-grid">${withSub[sub].map((o) => offerCard(o, s.kind)).join("")}</div>`;
      });
    });

    return anyOffer ? out : "";
  }

  function renderCountries(c, q, f) {
    const countries = state.data.countries.filter((x) => x.offers.length);
    let out = "";
    let anyCountry = false;

    const header = `
      <section class="cat-banner" id="countries">
        <div class="cb-in">
          <span class="bic" aria-hidden="true">${window.TSR_ICON(c.icon, 24)}</span>
          <h2>${esc(c.label)}</h2>
          <span class="bn">${countries.length} countries</span>
        </div>
        <p class="btag">${esc(c.tagline)}</p>
      </section>`;

    countries.forEach((country, i) => {
      // countries treat every offer as "student-ish" unless clearly free
      const matching = country.offers.filter((o) => {
        if (f === "starred" && !o.starred) return false;
        if (f === "free" && !/free|gratuit|zero tuition|no tuition|fully free/i.test(o.what + (o.verify || ""))) return false;
        if (f === "student") { /* countries are student-focused; allow all */ }
        if (!q) return true;
        const hay = norm(o.name + " " + o.what + " " + country.name + " " + (o.verify || ""));
        return q.split(/\s+/).every((tok) => hay.includes(tok));
      });
      if (!matching.length) return;
      anyCountry = true;

      out += `
        <div class="cat-banner" id="country-${i}" style="margin-top:34px">
          <div class="cb-in">
            <h2 style="font-size:21px">${esc(country.name)}</h2>
            <span class="bn">${matching.length} offers</span>
          </div>
        </div>
        <div class="offer-grid">${matching.map((o) => offerCard(o, "student")).join("")}</div>`;
    });

    return anyCountry ? header + out : "";
  }

  /* ---------------- toolbar ---------------- */
  function bindToolbar() {
    let debounce;
    searchInput.addEventListener("input", () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        state.query = searchInput.value.trim();
        renderStream();
        scrollSpyInit(true);
      }, 140);
    });

    document.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".chip").forEach((c) => c.classList.remove("on"));
        chip.classList.add("on");
        state.filter = chip.dataset.filter;
        renderStream();
        scrollSpyInit(true);
      });
    });
  }

  /* ---------------- hash routing ---------------- */
  function bindHash() {
    if (location.hash) {
      const id = location.hash.slice(1);
      // countries deep-link: open countries section
      const el = document.getElementById(id);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "auto", block: "start" }), 60);
      } else if (id === "countries") {
        const c = document.getElementById("countries");
        if (c) setTimeout(() => c.scrollIntoView(), 60);
      }
      // mark sidebar active
      const link = document.querySelector(`.side-link[data-cat="${id}"]`);
      if (link) {
        document.querySelectorAll(".side-link.active").forEach((x) => x.classList.remove("active"));
        link.classList.add("active");
      }
    }
    window.addEventListener("hashchange", bindHash);
  }

  /* ---------------- scroll-spy ---------------- */
  let spyObs;
  function scrollSpyInit(rebuild) {
    if (spyObs) spyObs.disconnect();
    const banners = stream.querySelectorAll(".cat-banner[id]");
    if (!banners.length) return;
    spyObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const id = e.target.id;
            const link = document.querySelector(`.side-link[data-cat="${id}"], .side-link[data-country="${id.replace("country-", "")}"]`);
            if (link) {
              document.querySelectorAll(".side-link.active").forEach((x) => x.classList.remove("active"));
              link.classList.add("active");
            }
          }
        });
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );
    banners.forEach((b) => spyObs.observe(b));
  }

  /* ---------------- back to top ---------------- */
  function toTopInit() {
    const btn = document.getElementById("to-top");
    window.addEventListener("scroll", () => {
      btn.classList.toggle("show", window.scrollY > 600);
    }, { passive: true });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
})();
