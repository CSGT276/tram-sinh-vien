// Safe DOM node builder (zero innerHTML usage to guarantee DOM-XSS immunity)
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

function isEffectiveDarkTheme() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark") return true;
  if (attr === "light") return false;
  return Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
}

// Theme toggle + system color-scheme listener
function initTheme() {
  const btn = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-label");
  if (!btn || !label) return;

  const syncLabel = () => {
    label.textContent = isEffectiveDarkTheme() ? "Giao diện sáng" : "Giao diện tối";
  };
  syncLabel();

  if (window.matchMedia) {
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = () => {
      syncLabel();
      document.dispatchEvent(new CustomEvent("tsv:themechange"));
    };
    if (mql.addEventListener) mql.addEventListener("change", onSchemeChange);
  }

  btn.addEventListener("click", () => {
    const next = isEffectiveDarkTheme() ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("tsv_theme", next);
    } catch (_) {}
    syncLabel();
    document.dispatchEvent(new CustomEvent("tsv:themechange"));
  });
}

// Screen 1: Antigravity-inspired lightweight 60fps floating particles canvas
function initHeroCanvas() {
  const canvas = document.getElementById("ag-canvas");
  const hero = canvas?.closest(".ag-hero");
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
        muted: "rgba(154, 160, 166, 0.28)"
      };
    }
    return {
      accent: "rgba(26, 115, 232, 0.34)",
      muted: "rgba(95, 99, 104, 0.22)"
    };
  }

  function seedParticles() {
    particles.length = 0;
    for (let i = 0; i < COUNT; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.4 + Math.random() * 2.1,
        vy: -(0.16 + Math.random() * 0.34),
        vx: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        isAccent: i % 3 === 0
      });
    }
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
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
          if (distSq > 0.1 && distSq < 15000) {
            const dist = Math.sqrt(distSq);
            const force = (122 - dist) / 122;
            p.x += (dx / dist) * force * 1.1;
            p.y += (dy / dist) * force * 1.1;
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
    if (reduceMotion || rafId || !isHeroVisible || document.hidden) return;
    const tick = () => {
      if (!isHeroVisible || document.hidden) {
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
      if (reduceMotion) drawFrame(false);
    });
    ro.observe(hero);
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
    const rect = hero.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  });

  hero.addEventListener("pointerleave", () => {
    pointer.active = false;
  });
}

// Tool 1A: Target exam scores across D / C / B / A
function updateExamTargets() {
  const grid = document.getElementById("grade-targets-grid");
  if (!grid) return;

  const cc = Math.min(10, Math.max(0, parseFloat(document.getElementById("score-cc")?.value) || 0));
  const gk = Math.min(10, Math.max(0, parseFloat(document.getElementById("score-gk")?.value) || 0));
  const wcc = Math.min(80, Math.max(0, parseFloat(document.getElementById("w-cc")?.value) || 0));
  const wgk = Math.min(80, Math.max(0, parseFloat(document.getElementById("w-gk")?.value) || 0));
  const wck = Math.max(10, 100 - wcc - wgk);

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

  function renderRows() {
    const rows = courses.map((c, idx) => {
      const nameIn = el("input", { type: "text", placeholder: "Tên môn", "aria-label": "Tên môn học", dataset: { field: "name" } });
      nameIn.value = c.name;
      const credIn = el("input", { type: "number", class: "num", min: "1", max: "10", "aria-label": "Số tín chỉ", dataset: { field: "credits" } });
      credIn.value = c.credits;
      const scoreIn = el("input", { type: "number", class: "num", min: "0", max: "10", step: "0.1", "aria-label": "Điểm hệ 10", dataset: { field: "score10" } });
      scoreIn.value = c.score10;
      const rmBtn = el("button", { class: "icon-btn", type: "button", "aria-label": "Xóa môn", dataset: { remove: idx } }, makeCloseIcon());
      return el("div", { class: "gpa-row", dataset: { idx } }, nameIn, credIn, scoreIn, rmBtn);
    });
    rowsEl.replaceChildren(...rows);
    renderSummary();
  }

  rowsEl.addEventListener("input", (e) => {
    const row = e.target.closest(".gpa-row");
    if (!row) return;
    const idx = parseInt(row.dataset.idx, 10);
    const field = e.target.dataset.field;
    if (!courses[idx] || !field) return;
    courses[idx][field] = field === "name" ? e.target.value : parseFloat(e.target.value) || 0;
    renderSummary();
  });

  rowsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    const idx = parseInt(btn.dataset.remove, 10);
    courses.splice(idx, 1);
    renderRows();
  });

  document.getElementById("btn-add-course")?.addEventListener("click", () => {
    courses.push({ name: `Môn học ${courses.length + 1}`, credits: 3, score10: 7.5 });
    renderRows();
  });

  document.getElementById("btn-reset-courses")?.addEventListener("click", () => {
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

function buildProductCard(item, { priorityHigh = false } = {}) {
  const buyUrl = safeUrl(item.final_url || item.affiliate_url || item.raw_shopee_url);
  const detailUrl = `./p/${encodeURIComponent(item.slug)}.html`;
  const imgSrc = item.image ? `./${item.image}` : fallbackImageSvg(item.title);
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

  return el("article", { class: "product-card" },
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

function renderLatestEpisodes() {
  const latestEl = document.getElementById("latest-episodes-grid");
  if (!latestEl || !allProducts.length) return;
  const topThree = allProducts.slice(0, 3);
  latestEl.replaceChildren(...topThree.map((item) => buildProductCard(item, { priorityHigh: false })));
}

function resetFilters() {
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
  renderCatalog();
}

function renderCatalog() {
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

  if (!list.length) {
    if (grid) {
      const resetBtn = el("button", { class: "btn btn-primary btn-sm", type: "button" }, "Xem lại tất cả sản phẩm");
      resetBtn.addEventListener("click", resetFilters);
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
        priorityHigh: idx === 0 && item.slug === allProducts[0]?.slug
      })
    );
    grid.replaceChildren(...cardNodes);
  }

  if (tbody) {
    const tableRows = list.map((item) => {
      const buyUrl = safeUrl(item.final_url || item.affiliate_url || item.raw_shopee_url);
      const detailUrl = `./p/${encodeURIComponent(item.slug)}.html`;
      const score = (Number(item.score) || 8.8).toFixed(1);
      const bestFor = item.best_for || item.badge || item.category;

      return el("tr", {},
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

async function initProducts() {
  const needsCatalog = Boolean(
    document.getElementById("latest-episodes-grid") ||
    document.getElementById("product-grid") ||
    document.getElementById("compare-tbody")
  );
  if (!needsCatalog) return;

  try {
    const r = await fetch("./data/products_resolved.json", { cache: "no-store" });
    if (r.ok) allProducts = await r.json();
  } catch (_) {}
  if (!allProducts.length) {
    try {
      const r2 = await fetch("./data/products.json", { cache: "no-store" });
      if (r2.ok) allProducts = await r2.json();
    } catch (_) {}
  }

  renderLatestEpisodes();

  const cats = ["Tất cả", ...new Set(allProducts.map((p) => p.category))];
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
      renderCatalog();
    });
  }

  const budgetWrap = document.getElementById("budget-filters");
  if (budgetWrap) {
    budgetWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-maxprice]");
      if (!btn) return;
      activeMaxPrice = parseInt(btn.dataset.maxprice, 10) || 0;
      budgetWrap.querySelectorAll(".budget-chip").forEach((b) => b.classList.toggle("active", b === btn));
      renderCatalog();
    });
  }

  document.getElementById("sort-select")?.addEventListener("change", (e) => {
    activeSort = e.target.value;
    renderCatalog();
  });

  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderCatalog();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchInput.focus();
      }
    });
  }

  renderCatalog();
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initHeroCanvas();

  if (document.getElementById("grade-targets-grid")) {
    document.querySelectorAll("[data-grade-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.gradeTab;
        document.querySelectorAll("[data-grade-tab]").forEach((b) => b.classList.toggle("active", b === btn));
        document.getElementById("panel-target")?.classList.toggle("hidden", mode !== "target");
        document.getElementById("panel-gpa")?.classList.toggle("hidden", mode !== "gpa");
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
  }

  if (document.getElementById("room-breakdown")) {
    loadRoomState();
    ROOM_INPUT_IDS.forEach((id) => {
      document.getElementById(id)?.addEventListener("input", updateRoomBill);
    });
    updateRoomBill();

    document.getElementById("btn-copy-bill")?.addEventListener("click", async () => {
      const status = document.getElementById("copy-status");
      try {
        await navigator.clipboard.writeText(lastBillText);
        if (status) status.textContent = "Đã chép phiếu báo vào bộ nhớ tạm.";
      } catch (_) {
        if (status) status.textContent = "Không tự sao chép được, hãy kiểm tra quyền trình duyệt.";
      }
      setTimeout(() => { if (status) status.textContent = ""; }, 3000);
    });
  }

  initProducts();
});
