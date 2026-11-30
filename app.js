// Safe DOM node builder using document.createElement (DOM-XSS immune)
function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") node.className = String(v);
      else if (k === "dataset") {
        for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  for (const ch of children) {
    if (ch === null || ch === undefined || ch === false) continue;
    if (Array.isArray(ch)) {
      for (const item of ch) {
        if (item !== null && item !== undefined && item !== false) {
          node.append(typeof item === "string" ? document.createTextNode(item) : item);
        }
      }
    } else {
      node.append(typeof ch === "string" ? document.createTextNode(ch) : ch);
    }
  }
  return node;
}

function safeUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "#";
  if (s.startsWith("./") || s.startsWith("../") || s.startsWith("#")) return s;
  try {
    const parsed = new URL(s, window.location.origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.href;
  } catch (_) {}
  return "#";
}

function getBasePrefix() {
  const scriptEl = document.querySelector('script[src$="app.js"]');
  const src = scriptEl ? scriptEl.getAttribute("src") || "" : "";
  if (src.startsWith("../")) return "..";
  if (window.location.pathname.includes("/p/")) return "..";
  return ".";
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function isEffectiveDarkTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark";
}

// Light-first theme toggle + cross-tab storage sync
function initTheme() {
  const btn = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-label");

  const syncThemeUI = () => {
    const dark = isEffectiveDarkTheme();
    if (label) label.textContent = dark ? "Giao diện sáng" : "Giao diện tối";
    if (btn) {
      btn.setAttribute("aria-pressed", String(dark));
      btn.setAttribute("aria-label", dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối");
    }
  };
  syncThemeUI();

  if (btn) {
    btn.addEventListener("click", () => {
      const next = isEffectiveDarkTheme() ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("tsv_theme", next);
      } catch (_) {}
      syncThemeUI();
      document.dispatchEvent(new CustomEvent("tsv:themechange", { detail: { theme: next } }));
    });
  }

  window.addEventListener("storage", (e) => {
    if (e.key !== "tsv_theme") return;
    const next = e.newValue === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    syncThemeUI();
    document.dispatchEvent(new CustomEvent("tsv:themechange", { detail: { theme: next } }));
  });
}

// Accessible mobile navigation drawer (<860px)
function initMobileNav() {
  const toggle = document.getElementById("nav-toggle");
  const drawer = document.getElementById("mobile-nav-drawer");
  if (!toggle || !drawer) return;

  const closeBtn = document.getElementById("nav-close");
  const savedInert = new Map();
  let hideTimer = 0;
  let openRafId = 0;
  let focusRafId = 0;

  const isOpen = () =>
    drawer.classList.contains("is-open") || toggle.getAttribute("aria-expanded") === "true";

  function cancelPendingOpenFrames() {
    if (openRafId) {
      cancelAnimationFrame(openRafId);
      openRafId = 0;
    }
    if (focusRafId) {
      cancelAnimationFrame(focusRafId);
      focusRafId = 0;
    }
  }

  function setBackgroundInert(makeInert) {
    if (makeInert) {
      if (savedInert.size > 0) return;
      Array.from(document.body.children).forEach((child) => {
        if (
          child === drawer ||
          child.contains(drawer) ||
          child.tagName === "SCRIPT" ||
          child.tagName === "STYLE"
        ) {
          return;
        }
        if ("inert" in child) {
          savedInert.set(child, Boolean(child.inert));
          child.inert = true;
        }
      });
    } else {
      savedInert.forEach((prev, child) => {
        if ("inert" in child) child.inert = prev;
      });
      savedInert.clear();
    }
  }

  function getDrawerFocusables() {
    const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(drawer.querySelectorAll(sel)).filter((node) => {
      if (node.closest("[hidden], [inert]")) return false;
      const cs = window.getComputedStyle(node);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      return node.offsetParent !== null || node.getClientRects().length > 0;
    });
  }

  function openDrawer() {
    clearTimeout(hideTimer);
    hideTimer = 0;
    cancelPendingOpenFrames();
    if (drawer.hasAttribute("hidden")) {
      drawer.dataset.usesHidden = "1";
      drawer.hidden = false;
    }
    if ("inert" in drawer) drawer.inert = false;
    setBackgroundInert(true);
    drawer.setAttribute("aria-hidden", "false");
    toggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("nav-open");
    openRafId = requestAnimationFrame(() => {
      openRafId = 0;
      drawer.classList.add("is-open");
    });
    const focusTarget = closeBtn || drawer.querySelector("a, button");
    if (focusTarget && typeof focusTarget.focus === "function") {
      focusRafId = requestAnimationFrame(() => {
        focusRafId = 0;
        focusTarget.focus({ preventScroll: true });
      });
    }
  }

  function closeDrawer({ restoreFocus = true } = {}) {
    if (!isOpen() && drawer.getAttribute("aria-hidden") === "true") return;
    clearTimeout(hideTimer);
    hideTimer = 0;
    cancelPendingOpenFrames();
    setBackgroundInert(false);
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    if ("inert" in drawer) drawer.inert = true;
    toggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("nav-open");
    if (drawer.dataset.usesHidden === "1") {
      const delay = prefersReducedMotion() ? 0 : 250;
      hideTimer = window.setTimeout(() => {
        hideTimer = 0;
        if (!isOpen()) drawer.hidden = true;
      }, delay);
    }
    if (restoreFocus && typeof toggle.focus === "function") {
      toggle.focus();
    }
  }

  toggle.addEventListener("click", () => {
    if (isOpen()) closeDrawer({ restoreFocus: true });
    else openDrawer();
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", () => closeDrawer({ restoreFocus: true }));
  }

  drawer.addEventListener("click", (e) => {
    if (e.target === drawer || e.target.closest("[data-nav-backdrop]")) {
      closeDrawer({ restoreFocus: true });
      return;
    }
    if (e.target.closest("a")) {
      closeDrawer({ restoreFocus: false });
    }
  });

  document.addEventListener("keydown", (e) => {
    const drawerActive = isOpen() || toggle.getAttribute("aria-expanded") === "true";
    if (!drawerActive) return;
    if (e.key === "Escape") {
      closeDrawer({ restoreFocus: true });
      return;
    }
    if (e.key === "Tab") {
      const focusables = getDrawerFocusables();
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (!drawer.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  if (window.matchMedia) {
    const mq = window.matchMedia("(min-width: 861px)");
    const onWide = (ev) => {
      if (ev.matches && isOpen()) closeDrawer({ restoreFocus: false });
    };
    if (mq.addEventListener) mq.addEventListener("change", onWide);
  }
}

// Band 1: 60fps magnetic orbital Canvas 2D particles (paused offscreen & hidden)
function initHeroCanvas() {
  const canvas =
    document.getElementById("tsv-canvas") ||
    document.querySelector('main section[aria-labelledby="hero-title"] canvas');
  const frame = canvas?.parentElement;
  const hero = canvas?.closest(".tsv-hero, .hero-stage-shell, section") || frame;
  if (!canvas || !frame || !hero) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const pointer = { x: -9999, y: -9999, active: false };
  const particles = [];
  const COUNT = 52;
  let width = 0;
  let height = 0;
  let rafId = 0;
  let isHeroVisible = true;
  let palette = getPalette();

  function getPalette() {
    if (isEffectiveDarkTheme()) {
      return {
        accent: "rgba(138, 180, 248, 0.52)",
        muted: "rgba(154, 160, 166, 0.28)",
        ring: "rgba(138, 180, 248, 0.09)"
      };
    }
    return {
      accent: "rgba(26, 115, 232, 0.34)",
      muted: "rgba(95, 99, 104, 0.22)",
      ring: "rgba(26, 115, 232, 0.075)"
    };
  }

  function seedParticles() {
    particles.length = 0;
    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.4 + Math.random() * 2.1,
        vy: -(0.16 + Math.random() * 0.32),
        vx: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        isAccent: i % 3 === 0
      });
    }
  }

  function resize() {
    const rect = frame.getBoundingClientRect();
    const nextW = Math.max(320, Math.round(rect.width));
    const nextH = Math.max(420, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = nextW;
    height = nextH;
    canvas.width = Math.round(nextW * dpr);
    canvas.height = Math.round(nextH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!particles.length) seedParticles();
  }

  function drawFrame(animate) {
    ctx.clearRect(0, 0, width, height);

    // Subtle concentric orbital hairline rings
    const cx = width * 0.5;
    const cy = height * 0.42;
    const baseR = Math.min(width, height) * 0.26;
    ctx.save();
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 1;
    for (let ringIdx = 1; ringIdx <= 3; ringIdx++) {
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * ringIdx * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (animate) {
        p.phase += 0.015;
        p.x += p.vx + Math.sin(p.phase) * 0.12;
        p.y += p.vy;

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.1 && distSq < 16900) {
            const dist = Math.sqrt(distSq);
            const force = (130 - dist) / 130;
            p.x += (dx / dist) * force * 1.15;
            p.y += (dy / dist) * force * 1.15;
          }
        }

        if (p.y < -12) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 10;
        else if (p.x > width + 12) p.x = -10;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.isAccent ? palette.accent : palette.muted;
      ctx.fill();
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function startLoop() {
    if (prefersReducedMotion() || rafId || !isHeroVisible || document.hidden) return;
    const tick = () => {
      if (!isHeroVisible || document.hidden || prefersReducedMotion()) {
        rafId = 0;
        return;
      }
      drawFrame(true);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  resize();
  drawFrame(false);
  startLoop();

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      resize();
      if (prefersReducedMotion()) drawFrame(false);
    });
    ro.observe(frame);
  }

  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isHeroVisible = entry.isIntersecting;
          if (isHeroVisible) startLoop();
          else stopLoop();
        }
      },
      { threshold: 0.02 }
    );
    io.observe(hero);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  document.addEventListener("tsv:themechange", () => {
    palette = getPalette();
    drawFrame(false);
  });

  hero.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  });

  hero.addEventListener("pointerleave", () => {
    pointer.active = false;
  });
}

// Layer 1: Kinetic word splitting & manifesto scroll-linked contrast progression
function initKineticWords() {
  const targets = Array.from(document.querySelectorAll("[data-kinetic-words]"));
  if (!targets.length) return;

  const reduce = prefersReducedMotion();
  const manifestoNodes = [];

  for (const node of targets) {
    const text = (node.textContent || "").trim().replace(/\s+/g, " ");
    if (!text) continue;

    if (reduce) {
      node.classList.add("is-revealed");
      continue;
    }

    if (!node.hasAttribute("aria-label")) {
      node.setAttribute("aria-label", text);
    }

    const words = text.split(" ");
    const frag = document.createDocumentFragment();
    words.forEach((word, idx) => {
      if (idx > 0) frag.appendChild(document.createTextNode(" "));
      const inner = el("span", {
        class: "kw-inner",
        dataset: { kwStep: String(Math.min(idx, 15)) }
      }, word);
      const outer = el("span", { class: "kw-word", "aria-hidden": "true" }, inner);
      frag.appendChild(outer);
    });
    node.replaceChildren(frag);

    if (node.classList.contains("tsv-manifesto-text")) {
      manifestoNodes.push(node);
    }
  }

  if (!manifestoNodes.length || reduce) return;

  const updateManifestoLit = () => {
    const vh = window.innerHeight || 800;
    for (const m of manifestoNodes) {
      const rect = m.getBoundingClientRect();
      const spans = m.querySelectorAll(".kw-inner");
      if (!spans.length) continue;
      // Progress 0 -> 1 as headline enters from bottom 92% to upper-mid 42% of viewport
      const raw = (vh * 0.92 - rect.top) / Math.max(180, vh * 0.5);
      const progress = Math.min(1, Math.max(0, raw));
      const litCount = rect.top <= vh * 0.45 ? spans.length : Math.ceil(progress * spans.length);
      spans.forEach((sp, i) => {
        sp.classList.toggle("is-lit", i < litCount);
      });
    }
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      updateManifestoLit();
    });
  };

  updateManifestoLit();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.setTimeout(updateManifestoLit, 1200);
}

// Layer 1: Scroll-reveal with immediate above-fold reveal + IO + 1200ms safety fallback
function initScrollReveal() {
  const nodes = Array.from(document.querySelectorAll("[data-reveal], [data-kinetic-words]"));
  if (!nodes.length) return;

  const revealNode = (node) => {
    node.classList.add("is-revealed");
  };

  if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
    nodes.forEach(revealNode);
    return;
  }

  const isNearOrAboveViewport = (node) => {
    const r = node.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    if (r.height === 0 && r.width === 0) return false;
    return r.top <= vh * 0.96 || r.bottom <= vh;
  };

  const pending = [];
  for (const node of nodes) {
    if (isNearOrAboveViewport(node)) revealNode(node);
    else pending.push(node);
  }

  if (!pending.length) return;

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          revealNode(entry.target);
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
  );

  for (const node of pending) {
    io.observe(node);
  }

  let scrollTick = false;
  const sweepVisible = () => {
    for (const node of pending) {
      if (!node.classList.contains("is-revealed") && isNearOrAboveViewport(node)) {
        revealNode(node);
        io.unobserve(node);
      }
    }
  };

  window.addEventListener("scroll", () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(() => {
      scrollTick = false;
      sweepVisible();
    });
  }, { passive: true });

  // 1200ms safety fallback so visible or deferred elements never remain hidden
  window.setTimeout(() => {
    const vh = window.innerHeight || 800;
    for (const node of pending) {
      if (node.classList.contains("is-revealed")) continue;
      const r = node.getBoundingClientRect();
      if (r.top <= vh * 1.15 || r.height === 0) {
        revealNode(node);
        io.unobserve(node);
      }
    }
  }, 1200);
}

// Layer 3: Shared tab-panel switcher (used by cong-cu.html & homepage hero stage)
function switchTabPanel(tabs, panels, activeKey, tabAttr, panelAttr) {
  for (const tab of tabs) {
    const selected = tab.dataset[tabAttr] === activeKey;
    tab.classList.toggle("active", selected);
    tab.setAttribute("aria-selected", String(selected));
    tab.setAttribute("tabindex", selected ? "0" : "-1");
  }

  for (const panel of panels) {
    const match = panel.dataset[panelAttr] === activeKey || panel.id === `panel-${activeKey}`;
    if (match) {
      panel.classList.remove("hidden", "is-active");
      panel.hidden = false;
      // Trigger reflow so CSS keyframe entry replays cleanly on panel swap
      void panel.offsetWidth;
      panel.classList.add("is-active");
    } else {
      panel.classList.remove("is-active");
      panel.classList.add("hidden");
      panel.hidden = true;
    }
  }
}

// Band 2: Interactive 0đ Hero Preview Stage switcher
function initHeroStage() {
  const tabs = Array.from(document.querySelectorAll("[data-stage-tab]"));
  const panels = Array.from(document.querySelectorAll("[data-stage-panel]"));
  if (!tabs.length || !panels.length) return;

  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => {
      switchTabPanel(tabs, panels, tab.dataset.stageTab, "stageTab", "stagePanel");
    });

    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const nextIdx = e.key === "ArrowRight"
        ? (idx + 1) % tabs.length
        : (idx - 1 + tabs.length) % tabs.length;
      const nextTab = tabs[nextIdx];
      switchTabPanel(tabs, panels, nextTab.dataset.stageTab, "stageTab", "stagePanel");
      nextTab.focus();
    });
  });
}

// Layer 4: Cross-page navigation transition (progressive fallback when @view-transition unavailable)
function navigateWithTransition(url) {
  if (prefersReducedMotion() || "onpagereveal" in window) {
    window.location.href = url;
    return;
  }
  document.body.classList.add("is-leaving");
  window.setTimeout(() => {
    window.location.href = url;
  }, 150);
}

function initPageTransitions() {
  window.addEventListener("pageshow", () => {
    document.body.classList.remove("is-leaving");
  });

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== "_self") return;
    if (a.hasAttribute("download")) return;

    const raw = a.getAttribute("href") || "";
    if (!raw || raw.startsWith("#")) return;

    let url;
    try {
      url = new URL(a.href, window.location.href);
    } catch (_) {
      return;
    }

    if (url.origin !== window.location.origin) return;
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;

    if (raw.startsWith("./") || raw.startsWith("../") || !raw.includes("://")) {
      if (!prefersReducedMotion() && !("onpagereveal" in window)) {
        e.preventDefault();
        navigateWithTransition(a.href);
      }
    }
  });
}

// Band 8: Quick-jump topic filter launcher -> cham-diem.html?cat=...&q=...
function initTopicLauncher(basePrefix) {
  const form = document.querySelector("form[data-launcher-form]");
  if (!form) return;

  const chips = Array.from(form.querySelectorAll("[data-launcher-cat]"));
  const searchInput = document.getElementById("launcher-search-input");

  let selectedCat = "Tất cả";
  const initialActive = chips.find((c) => c.classList.contains("active") || c.getAttribute("aria-pressed") === "true");
  if (initialActive && initialActive.dataset.launcherCat) {
    selectedCat = initialActive.dataset.launcherCat;
  }

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      selectedCat = chip.dataset.launcherCat || "Tất cả";
      chips.forEach((c) => {
        const isSel = c === chip;
        c.classList.toggle("active", isSel);
        c.setAttribute("aria-pressed", String(isSel));
      });
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedCat && selectedCat !== "Tất cả") {
      params.set("cat", selectedCat);
    }
    const q = (searchInput?.value || "").trim();
    if (q) params.set("q", q);
    const qs = params.toString();
    const targetUrl = `${basePrefix}/cham-diem.html${qs ? `?${qs}` : ""}`;
    navigateWithTransition(targetUrl);
  });
}

// Tool 1A: Target exam scores across D / C / B / A
function updateExamTargets() {
  const grid = document.getElementById("grade-targets-grid");
  if (!grid) return;

  const cc = Math.min(10, Math.max(0, parseFloat(document.getElementById("score-cc")?.value) || 0));
  const gk = Math.min(10, Math.max(0, parseFloat(document.getElementById("score-gk")?.value) || 0));
  const wccEl = document.getElementById("w-cc");
  const wgkEl = document.getElementById("w-gk");
  const rawWcc = parseFloat(wccEl?.value);
  const rawWgk = parseFloat(wgkEl?.value);
  const wcc = Math.min(80, Math.max(0, Number.isFinite(rawWcc) ? rawWcc : 0));
  if (wccEl && Number.isFinite(rawWcc) && wcc !== rawWcc) {
    wccEl.value = String(wcc);
  }
  const maxWgk = Math.max(0, 90 - wcc);
  const wgk = Math.min(maxWgk, Math.max(0, Number.isFinite(rawWgk) ? rawWgk : 0));
  if (wgkEl && Number.isFinite(rawWgk) && wgk !== rawWgk) {
    wgkEl.value = String(wgk);
  }
  const wck = Math.round((100 - wcc - wgk) * 100) / 100;

  const wckLabel = document.getElementById("w-ck-label");
  if (wckLabel) wckLabel.textContent = `${wck}%`;

  const milestones = [
    { label: "D (4.0)", target: 4.0 },
    { label: "C (5.5)", target: 5.5 },
    { label: "B (7.0)", target: 7.0 },
    { label: "A (8.5)", target: 8.5 }
  ];

  const cells = milestones.map((m) => {
    const raw = (m.target - (cc * (wcc / 100) + gk * (wgk / 100))) / (wck / 100);
    let text = "";
    let cls = "ok";
    if (raw <= 0) {
      text = "Đạt sẵn";
    } else if (raw > 10) {
      text = `${raw.toFixed(1)} (>10)`;
      cls = "impossible";
    } else {
      text = `${raw.toFixed(2)}đ`;
      cls = raw >= 8.0 ? "hard" : "ok";
    }
    return el("div", { class: `grade-cell ${cls}` },
      el("span", { class: "grade-label" }, m.label),
      el("span", { class: "grade-val num" }, text)
    );
  });
  grid.replaceChildren(...cells);
}

// Tool 1B: Multi-course GPA calculator
const DEFAULT_COURSES = [
  { name: "Giải tích 1", credits: 3, score10: 7.5 },
  { name: "Tin học đại cương", credits: 3, score10: 8.6 },
  { name: "Tiếng Anh A2", credits: 4, score10: 7.0 }
];

function score10To4(s) {
  if (s >= 8.5) return 4.0;
  if (s >= 8.0) return 3.5;
  if (s >= 7.0) return 3.0;
  if (s >= 6.5) return 2.5;
  if (s >= 5.5) return 2.0;
  if (s >= 5.0) return 1.5;
  if (s >= 4.0) return 1.0;
  return 0.0;
}

function loadCourses() {
  try {
    const saved = JSON.parse(localStorage.getItem("tsv_courses") || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (_) {}
  return DEFAULT_COURSES.map((c) => ({ ...c }));
}

function saveCourses(courses) {
  try {
    localStorage.setItem("tsv_courses", JSON.stringify(courses));
  } catch (_) {}
}

function makeCloseIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", "M18 6L6 18M6 6l12 12");
  svg.appendChild(p);
  return svg;
}

function initGpaTool() {
  const rowsEl = document.getElementById("gpa-rows");
  const summaryEl = document.getElementById("gpa-summary");
  if (!rowsEl || !summaryEl) return;

  let courses = loadCourses();
  const pendingDeleteTimers = new Set();

  function clearPendingDeleteTimers() {
    pendingDeleteTimers.forEach((tid) => window.clearTimeout(tid));
    pendingDeleteTimers.clear();
  }

  function renderSummary() {
    let totalCred = 0;
    let sum10 = 0;
    let sum4 = 0;
    for (const c of courses) {
      const cr = Math.max(0, parseFloat(c.credits) || 0);
      const s10 = Math.min(10, Math.max(0, parseFloat(c.score10) || 0));
      totalCred += cr;
      sum10 += cr * s10;
      sum4 += cr * score10To4(s10);
    }
    const gpa10 = totalCred ? (sum10 / totalCred).toFixed(2) : "0.00";
    const gpa4 = totalCred ? (sum4 / totalCred).toFixed(2) : "0.00";
    let rank = "Cần cố gắng";
    if (parseFloat(gpa4) >= 3.6) rank = "Xuất sắc";
    else if (parseFloat(gpa4) >= 3.2) rank = "Giỏi";
    else if (parseFloat(gpa4) >= 2.5) rank = "Khá";
    else if (parseFloat(gpa4) >= 2.0) rank = "Trung bình";

    summaryEl.replaceChildren(
      el("span", {},
        "Tổng ",
        el("strong", { class: "num" }, String(totalCred)),
        " tín chỉ · ",
        el("strong", {}, rank)
      ),
      el("span", {},
        "Hệ 10: ",
        el("strong", { class: "num" }, gpa10),
        " · GPA 4: ",
        el("strong", { class: "num summary-gpa-highlight" }, gpa4)
      )
    );
    saveCourses(courses);
  }

  function buildRow(c, idx, entering) {
    const nameIn = el("input", { type: "text", placeholder: "Tên môn", "aria-label": "Tên môn học", dataset: { field: "name" } });
    nameIn.value = c.name;
    const credIn = el("input", { type: "number", class: "num", min: "1", max: "10", "aria-label": "Số tín chỉ", dataset: { field: "credits" } });
    credIn.value = c.credits;
    const scoreIn = el("input", { type: "number", class: "num", min: "0", max: "10", step: "0.1", "aria-label": "Điểm hệ 10", dataset: { field: "score10" } });
    scoreIn.value = c.score10;
    const rmBtn = el("button", { class: "icon-btn", type: "button", "aria-label": "Xóa môn", dataset: { remove: idx } }, makeCloseIcon());
    const cls = entering ? "gpa-row is-entering" : "gpa-row";
    const rowEl = el("div", { class: cls, dataset: { idx } }, nameIn, credIn, scoreIn, rmBtn);
    if (entering) {
      window.setTimeout(() => rowEl.classList.remove("is-entering"), 250);
    }
    return rowEl;
  }

  function syncRowIndices() {
    const rowNodes = rowsEl.querySelectorAll(".gpa-row");
    rowNodes.forEach((rowNode, i) => {
      rowNode.dataset.idx = String(i);
      const rmBtn = rowNode.querySelector("[data-remove]");
      if (rmBtn) rmBtn.dataset.remove = String(i);
    });
  }

  function renderRows() {
    clearPendingDeleteTimers();
    const rows = courses.map((c, idx) => buildRow(c, idx, false));
    rowsEl.replaceChildren(...rows);
    renderSummary();
  }

  rowsEl.addEventListener("input", (e) => {
    const row = e.target.closest(".gpa-row");
    if (!row || row.classList.contains("is-leaving")) return;
    const idx = Array.from(rowsEl.querySelectorAll(".gpa-row")).indexOf(row);
    const field = e.target.dataset.field;
    if (idx < 0 || !courses[idx] || !field) return;
    courses[idx][field] = field === "name" ? e.target.value : parseFloat(e.target.value) || 0;
    renderSummary();
  });

  rowsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    const row = btn.closest(".gpa-row");
    if (!row || row.classList.contains("is-leaving")) return;

    let timerId = 0;
    const removeRow = () => {
      if (timerId) pendingDeleteTimers.delete(timerId);
      if (!row.isConnected) return;
      const idx = Array.from(rowsEl.querySelectorAll(".gpa-row")).indexOf(row);
      if (idx < 0) return;
      if (idx < courses.length) {
        courses.splice(idx, 1);
      }
      row.remove();
      syncRowIndices();
      renderSummary();
    };

    if (prefersReducedMotion()) {
      removeRow();
      return;
    }

    row.classList.add("is-leaving");
    timerId = window.setTimeout(removeRow, 180);
    pendingDeleteTimers.add(timerId);
  });

  document.getElementById("btn-add-course")?.addEventListener("click", () => {
    const nextCourse = { name: `Môn học ${courses.length + 1}`, credits: 3, score10: 7.5 };
    courses.push(nextCourse);
    const rowNode = buildRow(nextCourse, courses.length - 1, !prefersReducedMotion());
    rowsEl.appendChild(rowNode);
    renderSummary();
    rowsEl.scrollTop = rowsEl.scrollHeight;
  });

  document.getElementById("btn-reset-courses")?.addEventListener("click", () => {
    clearPendingDeleteTimers();
    courses = DEFAULT_COURSES.map((c) => ({ ...c }));
    renderRows();
  });

  renderRows();
}

// Tool 2: Dorm room bill splitter (persisted in localStorage)
let lastBillText = "";
const ROOM_INPUT_IDS = ["room-rent", "room-people", "elec-old", "elec-new", "elec-price", "room-service"];

function loadRoomState() {
  try {
    const saved = JSON.parse(localStorage.getItem("tsv_room_bill") || "null");
    if (!saved || typeof saved !== "object") return;
    for (const id of ROOM_INPUT_IDS) {
      const input = document.getElementById(id);
      if (input && saved[id] !== undefined) input.value = String(saved[id]);
    }
  } catch (_) {}
}

function saveRoomState() {
  try {
    const state = {};
    for (const id of ROOM_INPUT_IDS) {
      const input = document.getElementById(id);
      if (input) state[id] = input.value;
    }
    localStorage.setItem("tsv_room_bill", JSON.stringify(state));
  } catch (_) {}
}

function updateRoomBill() {
  const box = document.getElementById("room-breakdown");
  if (!box) return;

  const rent = Math.max(0, parseFloat(document.getElementById("room-rent")?.value) || 0);
  const people = Math.max(1, parseInt(document.getElementById("room-people")?.value, 10) || 1);
  const elecOld = Math.max(0, parseFloat(document.getElementById("elec-old")?.value) || 0);
  const elecNew = Math.max(0, parseFloat(document.getElementById("elec-new")?.value) || 0);
  const elecPrice = Math.max(0, parseFloat(document.getElementById("elec-price")?.value) || 0);
  const service = Math.max(0, parseFloat(document.getElementById("room-service")?.value) || 0);

  const kwh = Math.max(0, elecNew - elecOld);
  const elecTotal = kwh * elecPrice;
  const total = rent + elecTotal + service;
  const perPerson = total / people;
  const fmt = (n) => Math.round(n).toLocaleString("vi-VN") + "đ";

  box.replaceChildren(
    el("div", { class: "bill-row" },
      el("span", {}, "Tiền phòng"),
      el("span", { class: "num" }, fmt(rent))
    ),
    el("div", { class: "bill-row" },
      el("span", {}, `Tiền điện (${kwh} số × ${fmt(elecPrice)})`),
      el("span", { class: "num" }, fmt(elecTotal))
    ),
    el("div", { class: "bill-row" },
      el("span", {}, "Nước, mạng, rác"),
      el("span", { class: "num" }, fmt(service))
    ),
    el("div", { class: "bill-row total" },
      el("span", {}, `Tổng (${people} người) · Mỗi người`),
      el("span", { class: "num bill-per-person" }, fmt(perPerson))
    )
  );

  lastBillText = [
    `TIỀN PHÒNG THÁNG NÀY (${people} người)`,
    `- Tiền phòng: ${fmt(rent)}`,
    `- Tiền điện (${elecOld} -> ${elecNew} = ${kwh} số): ${fmt(elecTotal)}`,
    `- Nước, mạng, dịch vụ: ${fmt(service)}`,
    `=> Tổng phòng: ${fmt(total)}`,
    `=> Mỗi người đóng: ${fmt(perPerson)}`
  ].join("\n");

  saveRoomState();
}

// Product catalog, latest cards, search, budget filter & comparison matrix
let allProducts = [];
let activeCategory = "Tất cả";
let activeMaxPrice = 0;
let activeSort = "featured";
let searchQuery = "";

function fallbackImageSvg(title) {
  const safe = String(title || "Trạm Sinh Viên").slice(0, 32).replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#f1f3f7"/><rect x="64" y="64" width="672" height="472" rx="18" fill="#ffffff" stroke="#dadce0"/><text x="400" y="305" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#45474d">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function getSubscores(item) {
  if (Array.isArray(item.subscores) && item.subscores.length) return item.subscores;
  const base = Number(item.score) || 8.8;
  return [
    { label: "Độ hoàn thiện", val: Math.min(9.8, +(base + 0.1).toFixed(1)) },
    { label: "Tính thực tế", val: base },
    { label: "Đáng tiền / Giá", val: Math.max(7.5, +(base - 0.1).toFixed(1)) }
  ];
}

function parsePriceNum(item) {
  if (typeof item.price_num === "number" && item.price_num > 0) return item.price_num;
  const m = String(item.price_range || "").replace(/\./g, "").match(/\d+/);
  return m ? parseInt(m[0], 10) * (m[0].length <= 3 ? 1000 : 1) : 999999;
}

function buildProductCard(item, { basePrefix = ".", priorityHigh = false, enterAnim = false } = {}) {
  const buyUrl = safeUrl(item.final_url || item.affiliate_url || item.raw_shopee_url);
  const detailUrl = `${basePrefix}/p/${encodeURIComponent(item.slug)}.html`;
  const imgSrc = item.image ? `${basePrefix}/${item.image}` : fallbackImageSvg(item.title);
  const score = (Number(item.score) || 8.8).toFixed(1);
  const subs = getSubscores(item);
  const firstPro = Array.isArray(item.pros) && item.pros[0] ? item.pros[0] : "";
  const firstCon = Array.isArray(item.cons) && item.cons[0] ? item.cons[0] : "";

  const imgAttrs = {
    src: imgSrc,
    alt: item.title,
    width: "800",
    height: "600",
    decoding: "async"
  };
  if (priorityHigh) imgAttrs.fetchpriority = "high";
  else imgAttrs.loading = "lazy";

  const imgEl = el("img", imgAttrs);
  imgEl.addEventListener("error", () => {
    if (imgEl.dataset.fallbackApplied === "1") return;
    imgEl.dataset.fallbackApplied = "1";
    imgEl.src = fallbackImageSvg(item.title);
  });

  const subRows = subs.map((s) =>
    el("div", { class: "subscore-row" },
      el("span", { class: "subscore-label" }, s.label),
      el("progress", { class: "score-bar", max: "10", value: String(s.val), "aria-label": `${s.label} ${s.val} trên 10` }),
      el("span", { class: "subscore-val num" }, Number(s.val).toFixed(1))
    )
  );

  const verdictEl = (firstPro || firstCon)
    ? el("details", { class: "quick-verdict" },
        el("summary", {}, "Xem nhanh Ưu & Nhược điểm"),
        el("div", { class: "quick-verdict-body" },
          firstPro ? el("div", {}, el("strong", { class: "verdict-pro" }, "Ưu: "), firstPro) : null,
          firstCon ? el("div", {}, el("strong", { class: "verdict-con" }, "Lưu ý: "), firstCon) : null
        )
      )
    : null;

  const ytBtn = item.youtube_url
    ? el("a", { class: "btn btn-outline btn-sm", href: safeUrl(item.youtube_url), target: "_blank", rel: "noopener noreferrer" }, "Video 30s")
    : null;

  const cardClass = enterAnim ? "product-card tsv-card card-enter" : "product-card tsv-card";

  return el("article", { class: cardClass },
    el("a", { class: "card-media", href: detailUrl }, imgEl),
    el("div", { class: "card-body" },
      el("div", { class: "card-top-meta" },
        el("span", {}, item.category),
        el("span", { class: "score-tag num" }, `${score} / 10`)
      ),
      el("h3", { class: "card-title" },
        el("a", { href: detailUrl }, item.title)
      ),
      el("p", { class: "card-summary" }, item.summary),
      el("div", { class: "subscore-list" }, ...subRows),
      verdictEl,
      el("div", { class: "card-footer" },
        el("div", { class: "card-price-row" },
          el("span", { class: "card-price num" }, item.price_range)
        ),
        el("div", { class: "card-actions" },
          el("a", { class: "btn btn-outline btn-sm", href: detailUrl }, "Chi tiết"),
          ytBtn,
          el("a", { class: "btn btn-buy btn-sm", href: buyUrl, target: "_blank", rel: "nofollow sponsored noopener noreferrer" }, "Xem giá Shopee")
        )
      )
    )
  );
}

function hydrateHeroPill(basePrefix) {
  const pill = document.querySelector("[data-hero-pill]");
  if (!pill || !allProducts.length) return;

  const latest = allProducts[0];
  pill.setAttribute("href", `${basePrefix}/p/${encodeURIComponent(latest.slug)}.html`);

  const tagEl = pill.querySelector("[data-hero-pill-tag]") || pill.querySelector(".pill-tag");
  const textEl = pill.querySelector("[data-hero-pill-text]") || pill.querySelector(".pill-text");

  if (tagEl) tagEl.textContent = latest.badge || "Mới cập nhật";
  if (textEl) {
    const score = (Number(latest.score) || 8.8).toFixed(1);
    textEl.textContent = `${latest.title} — Đánh giá ${score}/10`;
  }
}

function renderLatestEpisodes(basePrefix) {
  const latestEl = document.getElementById("latest-episodes-grid");
  if (!latestEl || !allProducts.length) return;
  const topThree = allProducts.slice(0, 3);
  latestEl.replaceChildren(...topThree.map((item) =>
    buildProductCard(item, { basePrefix, priorityHigh: false, enterAnim: false })
  ));
}

function resetFilters(basePrefix) {
  activeCategory = "Tất cả";
  activeMaxPrice = 0;
  searchQuery = "";
  const searchEl = document.getElementById("search-input");
  if (searchEl) searchEl.value = "";
  document.querySelectorAll("#category-filters .filter-chip").forEach((b) => {
    b.classList.toggle("active", b.dataset.cat === "Tất cả");
  });
  document.querySelectorAll("#budget-filters .budget-chip").forEach((b) => {
    b.classList.toggle("active", b.dataset.maxprice === "0");
  });
  renderCatalog(basePrefix, { animate: true });
}

function renderCatalog(basePrefix = ".", { animate = false } = {}) {
  const tbody = document.getElementById("compare-tbody");
  const grid = document.getElementById("product-grid");
  const countEl = document.getElementById("catalog-count");
  if (!tbody && !grid) return;

  const q = searchQuery.trim().toLowerCase();
  let list = allProducts.filter((p) => {
    const matchCat = activeCategory === "Tất cả" || p.category === activeCategory;
    const pNum = parsePriceNum(p);
    const matchBudget = !activeMaxPrice || pNum <= activeMaxPrice;
    const haystack = `${p.title} ${p.category} ${p.summary} ${p.best_for || ""}`.toLowerCase();
    const matchSearch = !q || haystack.includes(q);
    return matchCat && matchBudget && matchSearch;
  });

  if (activeSort === "score") {
    list = [...list].sort((a, b) => (b.score || 8.5) - (a.score || 8.5));
  } else if (activeSort === "price_asc") {
    list = [...list].sort((a, b) => parsePriceNum(a) - parsePriceNum(b));
  }

  if (countEl) {
    countEl.textContent = `Hiển thị ${list.length} / ${allProducts.length} món đồ`;
  }

  const useEnter = animate && !prefersReducedMotion();

  if (animate && !prefersReducedMotion()) {
    if (grid) {
      grid.classList.add("is-updating");
      requestAnimationFrame(() => grid.classList.remove("is-updating"));
    }
    if (tbody) {
      tbody.classList.add("is-updating");
      requestAnimationFrame(() => tbody.classList.remove("is-updating"));
    }
  }

  if (!list.length) {
    if (grid) {
      const resetBtn = el("button", { class: "btn btn-primary btn-sm", type: "button" }, "Xem lại tất cả sản phẩm");
      resetBtn.addEventListener("click", () => resetFilters(basePrefix));
      grid.replaceChildren(
        el("div", { class: "empty-state" },
          el("p", {}, "Chưa có món đồ nào khớp với bộ lọc hiện tại."),
          resetBtn
        )
      );
    }
    if (tbody) {
      tbody.replaceChildren(
        el("tr", {},
          el("td", { colspan: "6" }, "Không tìm thấy kết quả phù hợp.")
        )
      );
    }
    return;
  }

  if (grid) {
    const cardNodes = list.map((item, idx) =>
      buildProductCard(item, {
        basePrefix,
        priorityHigh: idx === 0 && item.slug === allProducts[0]?.slug,
        enterAnim: useEnter
      })
    );
    grid.replaceChildren(...cardNodes);
  }

  if (tbody) {
    const tableRows = list.map((item) => {
      const buyUrl = safeUrl(item.final_url || item.affiliate_url || item.raw_shopee_url);
      const detailUrl = `${basePrefix}/p/${encodeURIComponent(item.slug)}.html`;
      const score = (Number(item.score) || 8.8).toFixed(1);
      const bestFor = item.best_for || item.badge || item.category;

      return el("tr", { class: useEnter ? "card-enter" : "" },
        el("th", { scope: "row" },
          el("a", { class: "row-link", href: detailUrl }, item.title)
        ),
        el("td", { dataset: { label: "Danh mục" } }, item.category),
        el("td", { dataset: { label: "Phù hợp nhất cho" } }, bestFor),
        el("td", { dataset: { label: "Điểm" } },
          el("span", { class: "score-tag num" }, `${score}/10`)
        ),
        el("td", { class: "num", dataset: { label: "Khoảng giá" } }, item.price_range),
        el("td", { dataset: { label: "Tham khảo" } },
          el("div", { class: "card-actions" },
            el("a", { class: "btn btn-outline btn-sm", href: detailUrl }, "Chi tiết"),
            el("a", { class: "btn btn-buy btn-sm", href: buyUrl, target: "_blank", rel: "nofollow sponsored noopener noreferrer" }, "Xem giá")
          )
        )
      );
    });
    tbody.replaceChildren(...tableRows);
  }
}

async function initProducts(basePrefix) {
  const needsCatalog = Boolean(
    document.getElementById("latest-episodes-grid") ||
    document.getElementById("product-grid") ||
    document.getElementById("compare-tbody") ||
    document.querySelector("[data-hero-pill]")
  );
  if (!needsCatalog) return;

  try {
    const r = await fetch(`${basePrefix}/data/products_resolved.json`, { cache: "no-store" });
    if (r.ok) allProducts = await r.json();
  } catch (_) {}
  if (!allProducts.length) {
    try {
      const r2 = await fetch(`${basePrefix}/data/products.json`, { cache: "no-store" });
      if (r2.ok) allProducts = await r2.json();
    } catch (_) {}
  }

  hydrateHeroPill(basePrefix);
  renderLatestEpisodes(basePrefix);

  const cats = ["Tất cả", ...new Set(allProducts.map((p) => p.category))];
  const params = new URLSearchParams(window.location.search);
  const urlQ = (params.get("q") || "").trim();
  const urlCat = (params.get("cat") || "").trim();
  const urlMax = parseInt(params.get("max") || "0", 10) || 0;

  if (urlQ) searchQuery = urlQ;
  if (urlCat) {
    const matchedCat = cats.find((c) => c.toLowerCase() === urlCat.toLowerCase());
    if (matchedCat) activeCategory = matchedCat;
  }
  if (urlMax > 0) {
    activeMaxPrice = urlMax;
  }

  const filterWrap = document.getElementById("category-filters");
  if (filterWrap) {
    const catNodes = [
      el("span", { class: "chip-group-label" }, "Danh mục:"),
      ...cats.map((c) =>
        el("button", {
          class: `filter-chip ${c === activeCategory ? "active" : ""}`,
          type: "button",
          dataset: { cat: c }
        }, c)
      )
    ];
    filterWrap.replaceChildren(...catNodes);

    filterWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      activeCategory = btn.dataset.cat;
      filterWrap.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      renderCatalog(basePrefix, { animate: true });
    });
  }

  const budgetWrap = document.getElementById("budget-filters");
  if (budgetWrap) {
    if (activeMaxPrice > 0) {
      budgetWrap.querySelectorAll(".budget-chip").forEach((b) => {
        b.classList.toggle("active", (parseInt(b.dataset.maxprice, 10) || 0) === activeMaxPrice);
      });
    }
    budgetWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-maxprice]");
      if (!btn) return;
      activeMaxPrice = parseInt(btn.dataset.maxprice, 10) || 0;
      budgetWrap.querySelectorAll(".budget-chip").forEach((b) => b.classList.toggle("active", b === btn));
      renderCatalog(basePrefix, { animate: true });
    });
  }

  document.getElementById("sort-select")?.addEventListener("change", (e) => {
    activeSort = e.target.value;
    renderCatalog(basePrefix, { animate: true });
  });

  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    if (urlQ) searchInput.value = urlQ;
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderCatalog(basePrefix, { animate: true });
    });
    document.addEventListener("keydown", (e) => {
      const activeEl = document.activeElement;
      const tag = activeEl?.tagName;
      const isEditing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(activeEl?.isContentEditable);
      if (e.key === "/" && !isEditing) {
        e.preventDefault();
        searchInput.focus();
      }
    });
  }

  renderCatalog(basePrefix, { animate: false });
}

document.addEventListener("DOMContentLoaded", () => {
  document.documentElement.classList.add("js-ready");

  const basePrefix = getBasePrefix();
  initTheme();
  initMobileNav();
  initHeroCanvas();
  initKineticWords();
  initScrollReveal();
  initHeroStage();
  initTopicLauncher(basePrefix);
  initPageTransitions();

  if (document.getElementById("grade-targets-grid")) {
    const gradeTabs = Array.from(document.querySelectorAll("[data-grade-tab]"));
    const gradePanels = [
      document.getElementById("panel-target"),
      document.getElementById("panel-gpa")
    ].filter(Boolean);

    gradeTabs.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        switchTabPanel(gradeTabs, gradePanels, btn.dataset.gradeTab, "gradeTab", "gradePanel");
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const nextIdx = e.key === "ArrowRight"
          ? (idx + 1) % gradeTabs.length
          : (idx - 1 + gradeTabs.length) % gradeTabs.length;
        const nextTab = gradeTabs[nextIdx];
        switchTabPanel(gradeTabs, gradePanels, nextTab.dataset.gradeTab, "gradeTab", "gradePanel");
        nextTab.focus();
      });
    });

    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("active", b === btn));
        const wccEl = document.getElementById("w-cc");
        const wgkEl = document.getElementById("w-gk");
        if (wccEl) wccEl.value = btn.dataset.wcc;
        if (wgkEl) wgkEl.value = btn.dataset.wgk;
        updateExamTargets();
      });
    });

    ["score-cc", "score-gk", "w-cc", "w-gk"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", updateExamTargets);
    });
    updateExamTargets();
    initGpaTool();

    const resolveGradeTabFromHash = (rawHash) => {
      let h = String(rawHash || "").trim().toLowerCase();
      if (h.startsWith("#")) h = h.slice(1);
      if (h === "tab-gpa" || h === "panel-gpa") return "gpa";
      if (h === "tab-target" || h === "panel-target") return "target";
      return null;
    };

    const activateGradeTabFromHash = (rawHash) => {
      const key = resolveGradeTabFromHash(rawHash);
      if (!key) return;
      const currentTab = gradeTabs.find((t) => t.getAttribute("aria-selected") === "true");
      if (!currentTab || currentTab.dataset.gradeTab !== key) {
        switchTabPanel(gradeTabs, gradePanels, key, "gradeTab", "gradePanel");
      }
      const normalized = String(rawHash || "").trim().toLowerCase();
      if (normalized === "#panel-gpa" || normalized === "#panel-target") {
        const targetPanel = document.getElementById(normalized.slice(1));
        targetPanel?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
      }
    };

    activateGradeTabFromHash(window.location.hash);
    window.addEventListener("hashchange", () => {
      activateGradeTabFromHash(window.location.hash);
    });
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;
      let url;
      try {
        url = new URL(a.href, window.location.href);
      } catch (_) {
        return;
      }
      if (url.origin === window.location.origin && url.pathname === window.location.pathname && resolveGradeTabFromHash(url.hash)) {
        activateGradeTabFromHash(url.hash);
      }
    });
  }

  if (document.getElementById("room-breakdown")) {
    loadRoomState();
    ROOM_INPUT_IDS.forEach((id) => {
      document.getElementById(id)?.addEventListener("input", updateRoomBill);
    });
    updateRoomBill();

    let copyTimer = 0;
    let clearTimer = 0;
    document.getElementById("btn-copy-bill")?.addEventListener("click", async () => {
      const status = document.getElementById("copy-status");
      window.clearTimeout(copyTimer);
      window.clearTimeout(clearTimer);
      try {
        await navigator.clipboard.writeText(lastBillText);
        if (status) {
          status.textContent = "Đã chép phiếu báo vào bộ nhớ tạm.";
          status.classList.add("is-visible");
        }
      } catch (_) {
        if (status) {
          status.textContent = "Không tự sao chép được, hãy kiểm tra quyền trình duyệt.";
          status.classList.add("is-visible");
        }
      }
      copyTimer = window.setTimeout(() => {
        if (!status) return;
        status.classList.remove("is-visible");
        clearTimer = window.setTimeout(() => {
          if (!status.classList.contains("is-visible")) status.textContent = "";
        }, 220);
      }, 3000);
    });
  }

  initProducts(basePrefix);
});
