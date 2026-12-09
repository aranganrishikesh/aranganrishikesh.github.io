(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  const store = {
    get(key, maxAgeMs) {
      try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return null;
        const { t, v } = JSON.parse(raw);
        return Date.now() - t < maxAgeMs ? v : null;
      } catch (e) { return null; }
    },
    set(key, value) {
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v: value })); } catch (e) {}
    },
  };

  const fetchJSON = async (url, timeoutMs = 7000) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };

  if (isMac) $$("[data-mod]").forEach((el) => (el.textContent = "⌘"));

  /* ================================================ name: split into letters */
  $$("[data-split]").forEach((line, lineIndex) => {
    const text = line.textContent;
    line.textContent = "";
    line.setAttribute("aria-hidden", "true");
    let i = lineIndex * 6;
    text.split(" ").forEach((w, wi) => {
      if (wi) line.append(" ");
      const word = document.createElement("span");
      word.className = "word";          // keeps letters of a word together when the line wraps
      for (const char of w) {
        const span = document.createElement("span");
        span.className = "ch";
        span.textContent = char;
        span.style.setProperty("--i", i++);
        word.append(span);
      }
      line.append(word);
    });
  });
  // hand the letters over to hover once the lamp test has played
  setTimeout(() => $$(".ch").forEach((c) => c.classList.add("is-done")), reduceMotion ? 0 : 2900);

  /* ================================================ single-line diagram */
  const sld = $(".sld");
  if (sld) {
    const bus = $(".live--bus", sld);
    const markLive = () => sld.classList.add("is-live");
    if (reduceMotion || !bus) markLive();
    else {
      bus.addEventListener("animationend", markLive, { once: true });
      setTimeout(markLive, 2700);
    }
  }

  const goTo = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
    history.replaceState(null, "", "#" + id);
  };

  const feeders = $$(".feeder");
  feeders.forEach((feeder) => {
    feeder.addEventListener("click", (event) => {
      event.preventDefault();
      feeders.forEach((f) => f.classList.remove("is-closed"));
      feeder.classList.add("is-closed");
      setTimeout(() => goTo(feeder.dataset.target), reduceMotion ? 0 : 380);
    });
    feeder.addEventListener("keydown", (event) => {
      if (event.key === " ") { event.preventDefault(); feeder.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); }
    });
  });

  $$(".feeder-list a, .nav a, .hero__ctas a[href^='#']").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      goTo(link.getAttribute("href").slice(1));
    });
  });

  /* ================================================ hero: pointer spotlight */
  const hero = $(".hero");
  const spot = $(".hero__spot");
  if (hero && spot && !reduceMotion) {
    let frame = 0;
    hero.addEventListener("pointermove", (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const r = hero.getBoundingClientRect();
        spot.style.setProperty("--mx", event.clientX - r.left + "px");
        spot.style.setProperty("--my", event.clientY - r.top + "px");
        frame = 0;
      });
    });
  }

  /* ================================================ readouts: local time */
  const clock = $("#clock");
  if (clock) {
    const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London", timeZoneName: "short" });
    const tick = () => (clock.textContent = fmt.format(new Date()));
    tick();
    setInterval(tick, 15000);
  }

  /* ================================================ readouts: live GB generation mix */
  const FUELS = {
    wind: { label: "Wind", color: "#6FC3B2" },
    solar: { label: "Solar", color: "#F2C94C" },
    nuclear: { label: "Nuclear", color: "#A895E0" },
    gas: { label: "Gas", color: "#D97B5A" },
    biomass: { label: "Biomass", color: "#93B25C" },
    imports: { label: "Imports", color: "#8FA2AE" },
    hydro: { label: "Hydro", color: "#5B9BD5" },
    coal: { label: "Coal", color: "#6B6B6B" },
    other: { label: "Other", color: "#B9C2BE" },
  };

  const renderMix = ({ mix, intensity }) => {
    const box = $("#grid-mix");
    const bar = $("#mix-bar");
    const legend = $("#mix-legend");
    if (!box || !mix || !mix.length) return;
    // only trust numbers from the API; every label and colour comes from FUELS
    intensity = Number.isFinite(Number(intensity)) && intensity !== null ? Math.round(Number(intensity)) : null;
    const parts = mix
      .map((m) => ({ fuel: m.fuel, perc: Number(m.perc) }))
      .filter((m) => FUELS[m.fuel] && Number.isFinite(m.perc) && m.perc > 0.4)
      .sort((a, b) => b.perc - a.perc);
    bar.replaceChildren();
    parts.forEach((p) => {
      const seg = document.createElement("span");
      seg.className = "mix__seg";
      seg.style.background = FUELS[p.fuel].color;
      seg.title = `${FUELS[p.fuel].label} ${p.perc.toFixed(1)}%`;
      bar.append(seg);
      requestAnimationFrame(() => requestAnimationFrame(() => (seg.style.width = p.perc + "%")));
    });
    legend.replaceChildren();
    parts.slice(0, 4).forEach((p) => {
      const item = document.createElement("span");
      const swatch = document.createElement("i");
      const value = document.createElement("b");
      swatch.style.background = FUELS[p.fuel].color;
      value.textContent = Math.round(p.perc) + "%";
      item.append(swatch, FUELS[p.fuel].label + " ", value);
      legend.append(item);
    });
    if (intensity !== null) {
      const item = document.createElement("span");
      item.textContent = `${intensity} gCO₂/kWh`;
      legend.append(item);
    }
    const summary = parts.map((p) => `${FUELS[p.fuel].label} ${Math.round(p.perc)}%`).join(", ");
    $(".mix", box).setAttribute("aria-label", `Current GB generation mix: ${summary}` + (intensity ? `. Carbon intensity ${intensity} grams per kilowatt hour.` : ""));
    box.hidden = false;
  };

  (async () => {
    const cached = store.get("gridmix", 10 * 60 * 1000);
    if (cached) return renderMix(cached);
    try {
      const [gen, int] = await Promise.allSettled([
        fetchJSON("https://api.carbonintensity.org.uk/generation"),
        fetchJSON("https://api.carbonintensity.org.uk/intensity"),
      ]);
      if (gen.status !== "fulfilled") return;
      const g = gen.value.data;
      const mix = (Array.isArray(g) ? g[0] : g).generationmix;
      let intensity = null;
      if (int.status === "fulfilled") {
        const d = int.value.data;
        const row = Array.isArray(d) ? d[0] : d;
        intensity = row && row.intensity ? (row.intensity.actual ?? row.intensity.forecast) : null;
      }
      const value = { mix, intensity };
      store.set("gridmix", value);
      renderMix(value);
    } catch (e) { /* stays hidden: the page doesn't need it */ }
  })();

  /* ================================================ masthead: section spy */
  const nav = $(".nav");
  const navLinks = $$(".nav a");
  const placeIndicator = (link) => {
    if (!nav) return;
    if (!link) { nav.style.setProperty("--o", 0); return; }
    nav.style.setProperty("--x", link.offsetLeft + "px");
    nav.style.setProperty("--w", link.offsetWidth + "px");
    nav.style.setProperty("--o", 1);
  };
  if ("IntersectionObserver" in window && nav) {
    const visible = new Map();
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
      let best = null, bestRatio = 0;
      visible.forEach((ratio, id) => { if (ratio > bestRatio) { best = id; bestRatio = ratio; } });
      navLinks.forEach((a) => a.removeAttribute("aria-current"));
      const active = best && navLinks.find((a) => a.dataset.spy === best);
      if (active) active.setAttribute("aria-current", "true");
      placeIndicator(active || null);
    }, { rootMargin: "-30% 0px -50% 0px", threshold: [0, 0.01, 0.25, 0.5, 1] });
    ["work", "tools", "experience", "contact"].forEach((id) => { const el = document.getElementById(id); if (el) spy.observe(el); });
    window.addEventListener("resize", () => placeIndicator($(".nav a[aria-current]")));
  }

  /* ================================================ explorer: what I design */
  const tabs = $$('.tabs [role="tab"]');
  const parts = $$(".part");
  const select = (part, focus = false) => {
    tabs.forEach((tab) => {
      const on = tab.dataset.part === part;
      tab.setAttribute("aria-selected", on);
      tab.tabIndex = on ? 0 : -1;
      $("#" + tab.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) tab.focus();
    });
    parts.forEach((p) => {
      const on = p.dataset.part === part;
      p.classList.toggle("is-active", on);
      // replay the lightning bolt
      if (on) $$(".part__bolt", p).forEach((b) => { b.style.animation = "none"; b.getBoundingClientRect(); b.style.animation = ""; });
    });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab.dataset.part));
    tab.addEventListener("keydown", (event) => {
      const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (event.key in keys) {
        event.preventDefault();
        select(tabs[(i + keys[event.key] + tabs.length) % tabs.length].dataset.part, true);
      } else if (event.key === "Home") { event.preventDefault(); select(tabs[0].dataset.part, true); }
      else if (event.key === "End") { event.preventDefault(); select(tabs[tabs.length - 1].dataset.part, true); }
    });
  });
  parts.forEach((p) => p.addEventListener("click", () => select(p.dataset.part)));
  if (tabs.length) select("substation");

  /* ================================================ terminal demo */
  const out = $("#terminal-out");
  const runBtn = $("#run-demo");
  if (out) {
    const COMMAND = "ltds-check ltds-cim-west-midlands.zip";
    const LINES = [
      '<span class="t-dim">WMIDS · existing · 2026-10-15  (equipment, shortCircuit, ...)</span>',
      "  4,528 nodes, 746 line sections, 536 transformers, 2,139 breakers",
      '  <span class="t-flag">[Check]</span> CAP-001  Demand groups loaded above firm capacity (2)',
    ];
    const PROMPT = '<span class="t-prompt">$</span> ';
    const CARET = '<span class="t-caret"></span>';
    let run = 0;

    const play = async () => {
      const me = ++run;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      if (reduceMotion) { out.innerHTML = PROMPT + COMMAND + "\n" + LINES.join("\n"); return; }
      out.innerHTML = PROMPT + CARET;
      await wait(400);
      for (let i = 1; i <= COMMAND.length; i++) {
        if (me !== run) return;
        out.innerHTML = PROMPT + COMMAND.slice(0, i) + CARET;
        await wait(28 + Math.random() * 40);
      }
      await wait(380);
      let html = PROMPT + COMMAND;
      for (const line of LINES) {
        if (me !== run) return;
        html += "\n" + line;
        out.innerHTML = html + "\n" + CARET;
        await wait(260);
      }
      out.innerHTML = html + "\n" + PROMPT + CARET;
    };

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
      }, { threshold: 0.5 });
      io.observe(out);
    }
    if (runBtn) runBtn.addEventListener("click", play);
  }

  /* ================================================ live repo details from GitHub */
  const ago = (iso) => {
    const diff = (new Date(iso) - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });
    const units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (const [unit, s] of units) if (Math.abs(diff) >= s || unit === "minute") return rtf.format(Math.round(diff / s), unit);
  };
  // assets/repos.json is refreshed daily by .github/workflows/repo-meta.yml, so most
  // visits make no GitHub API calls at all. The live API is only a fallback.
  const fromApi = async (repo) => {
    const base = "https://api.github.com/repos/aranganrishikesh/" + repo;
    const [meta, rel] = await Promise.allSettled([fetchJSON(base), fetchJSON(base + "/releases/latest")]);
    if (meta.status !== "fulfilled") return null;
    return {
      stars: meta.value.stargazers_count,
      pushed: meta.value.pushed_at,
      version: rel.status === "fulfilled" ? rel.value.tag_name : null,
    };
  };
  const repoFile = (async () => {
    const cached = store.get("repos-file", 30 * 60 * 1000);
    if (cached) return cached;
    try {
      const data = await fetchJSON("assets/repos.json");
      store.set("repos-file", data);
      return data;
    } catch (e) { return null; }
  })();
  const metaSpan = (text, cls) => {
    const span = document.createElement("span");
    span.textContent = text;
    span.dataset.fresh = "";
    if (cls) span.className = cls;
    return span;
  };
  $$("[data-repo]").forEach(async (el) => {
    const repo = el.dataset.repo;
    const key = "repo:" + repo;
    let info = store.get(key, 30 * 60 * 1000);
    if (!info) {
      const file = await repoFile;
      info = file && file.repos && file.repos[repo];
      if (!info) {
        try { info = await fromApi(repo); } catch (e) { info = null; }
      }
      if (!info) return;
      store.set(key, info);
    }
    const stars = Number(info.stars);
    if (typeof info.version === "string" && info.version) el.append(metaSpan(info.version.replace(/^[^v\d]*/, ""), "repo-meta__version"));
    if (stars > 0) el.append(metaSpan(`★ ${stars}`));
    if (info.pushed && !Number.isNaN(Date.parse(info.pushed))) el.append(metaSpan(`Updated ${ago(info.pushed)}`));
  });

  /* ================================================ theme switch */
  const themeBtn = $("#theme-switch");
  const setPressed = () => themeBtn && themeBtn.setAttribute("aria-pressed", document.documentElement.dataset.theme === "dark");
  setPressed();
  const toggleTheme = (originEl) => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
      setPressed();
    };
    if (!document.startViewTransition || reduceMotion) return apply();
    const r = (originEl || themeBtn).getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(.2,.7,.2,1)", pseudoElement: "::view-transition-new(root)" }
      );
    });
  };
  if (themeBtn) themeBtn.addEventListener("click", () => toggleTheme(themeBtn));

  /* ================================================ command palette */
  const palette = $("#palette");
  const pInput = $("#palette-input");
  const pList = $("#palette-list");
  const pEmpty = $("#palette-empty");
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(location.origin + location.pathname); } catch (e) {}
  };
  const ACTIONS = [
    { label: "What I design", kind: "Section", run: () => goTo("work") },
    { label: "Open-source tools", kind: "Section", run: () => goTo("tools") },
    { label: "Experience", kind: "Section", run: () => goTo("experience") },
    { label: "Get in touch", kind: "Section", run: () => { goTo("contact"); setTimeout(() => $("#f-name")?.focus(), 500); } },
    { label: "ltds-check on GitHub", kind: "Link", run: () => window.open("https://github.com/aranganrishikesh/ltds-check", "_blank", "noopener") },
    { label: "GitHub profile", kind: "Link", run: () => window.open("https://github.com/aranganrishikesh", "_blank", "noopener") },
    { label: "LinkedIn profile", kind: "Link", run: () => window.open("https://www.linkedin.com/in/aranganrishikesh", "_blank", "noopener") },
    { label: () => (document.documentElement.dataset.theme === "dark" ? "Switch to light theme" : "Switch to dark theme"), kind: "Action", run: () => toggleTheme(themeBtn) },
    { label: "Copy link to this site", kind: "Action", run: copyLink },
    { label: "Back to top", kind: "Section", run: () => window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }) },
  ];
  let shown = [], active = 0;
  const labelOf = (a) => (typeof a.label === "function" ? a.label() : a.label);
  const renderPalette = () => {
    const q = pInput.value.trim().toLowerCase();
    shown = ACTIONS.filter((a) => !q || labelOf(a).toLowerCase().includes(q) || a.kind.toLowerCase().includes(q));
    active = Math.min(active, Math.max(shown.length - 1, 0));
    pList.innerHTML = shown.map((a, i) =>
      `<li role="option" id="opt-${i}" aria-selected="${i === active}" data-i="${i}"><span class="p-label">${labelOf(a)}</span><span class="p-kind">${a.kind}</span></li>`
    ).join("");
    pEmpty.hidden = shown.length > 0;
    pInput.setAttribute("aria-activedescendant", shown.length ? "opt-" + active : "");
  };
  const openPalette = () => {
    if (!palette || palette.open) return;
    pInput.value = ""; active = 0; renderPalette();
    palette.showModal();
    pInput.focus();
  };
  const runActive = (i = active) => {
    const action = shown[i];
    if (!action) return;
    palette.close();
    action.run();
  };
  if (palette) {
    $$("[data-open-palette]").forEach((b) => b.addEventListener("click", openPalette));
    pInput.addEventListener("input", () => { active = 0; renderPalette(); });
    pInput.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") { event.preventDefault(); active = (active + 1) % Math.max(shown.length, 1); renderPalette(); }
      else if (event.key === "ArrowUp") { event.preventDefault(); active = (active - 1 + shown.length) % Math.max(shown.length, 1); renderPalette(); }
      else if (event.key === "Enter") { event.preventDefault(); runActive(); }
    });
    pList.addEventListener("click", (event) => { const li = event.target.closest("li"); if (li) runActive(+li.dataset.i); });
    pList.addEventListener("pointermove", (event) => {
      const li = event.target.closest("li");
      if (li && +li.dataset.i !== active) { active = +li.dataset.i; renderPalette(); }
    });
    palette.addEventListener("click", (event) => { if (event.target === palette) palette.close(); });
    document.addEventListener("keydown", (event) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) { event.preventDefault(); palette.open ? palette.close() : openPalette(); }
      else if (event.key === "/" && !typing && !palette.open) { event.preventDefault(); openPalette(); }
    });
  }

  /* ================================================ contact form (Web3Forms) */
  const form = $("#contact-form");
  if (!form) return;
  const status = $("#form-status");
  const button = $(".btn--send", form);
  const label = $(".btn__label", button);
  const keyField = $('input[name="access_key"]', form);
  const fields = [
    { el: form.elements.name, error: $("#f-name-error"), valid: (v) => v.trim().length > 0 },
    { el: form.elements.email, error: $("#f-email-error"), valid: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) },
    { el: form.elements.message, error: $("#f-message-error"), valid: (v) => v.trim().length > 0 },
  ];
  const setStatus = (text, kind) => { status.textContent = text; status.className = "form__status" + (kind ? " is-" + kind : ""); };
  const showError = (f, show) => {
    f.error.hidden = !show;
    if (show) { f.el.setAttribute("aria-invalid", "true"); f.el.setAttribute("aria-describedby", f.error.id); }
    else { f.el.removeAttribute("aria-invalid"); f.el.removeAttribute("aria-describedby"); }
  };
  fields.forEach((f) => f.el.addEventListener("input", () => { if (f.el.getAttribute("aria-invalid") === "true" && f.valid(f.el.value)) showError(f, false); }));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("", "");
    let firstInvalid = null;
    fields.forEach((f) => { const ok = f.valid(f.el.value); showError(f, !ok); if (!ok && !firstInvalid) firstInvalid = f.el; });
    if (firstInvalid) { firstInvalid.focus(); return; }
    if (!keyField.value || keyField.value.startsWith("YOUR_")) {
      setStatus("The contact form isn't set up yet. Message me on LinkedIn instead.", "error");
      return;
    }
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.classList.remove("is-sent");
    label.textContent = "Sending…";
    try {
      const res = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const result = await res.json().catch(() => ({}));
      if (res.ok && result.success) {
        form.reset();
        button.classList.add("is-sent");
        label.textContent = "Message sent";
        setStatus("Thanks. I'll reply to the email address you gave.", "ok");
        setTimeout(() => { button.classList.remove("is-sent"); label.textContent = "Send message"; }, 6000);
      } else {
        label.textContent = "Send message";
        setStatus("Your message didn't send" + (result.message ? ": " + result.message : ".") + " Try again, or message me on LinkedIn.", "error");
      }
    } catch (e) {
      label.textContent = "Send message";
      setStatus("Your message didn't send. Check your connection and try again, or message me on LinkedIn.", "error");
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  });
})();
