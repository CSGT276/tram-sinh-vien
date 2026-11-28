// Theme toggle
function initTheme() {
  const btn = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-label");
  if (!btn || !label) return;

  const syncLabel = () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    label.textContent = isDark ? "Giao diện sáng" : "Giao diện tối";
  };
  syncLabel();

  btn.addEventListener("click", () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("tsv_theme", "light");
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("tsv_theme", "dark");
    }
    syncLabel();
  });
}

// Tool 1A: Target exam scores across D / C / B / A
function updateExamTargets() {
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

  const grid = document.getElementById("grade-targets-grid");
  if (!grid) return;

  grid.innerHTML = milestones.map((m) => {
    const raw = (m.target - (cc * (wcc / 100) + gk * (wgk / 100))) / (wck / 100);
    let text = "";
    let cls = "ok";
    if (raw <= 0) {
      text = "Đạt sẵn";
      cls = "ok";
    } else if (raw > 10) {
      text = `${raw.toFixed(1)} (Quá 10)`;
      cls = "impossible";
    } else {
      text = `${raw.toFixed(2)}đ`;
      cls = raw >= 8.0 ? "hard" : "ok";
    }
    return `
      <div class="grade-cell ${cls}">
        <span class="grade-label">${m.label}</span>
        <span class="grade-val num">${text}</span>
      </div>
    `;
  }).join("");
}

// Tool 1B: Multi-course GPA calculator (stored in localStorage)
const DEFAULT_COURSES = [
  { name: "Giải tích 1", credits: 3, score10: 7.5 },
  { name: "Tin học đại cương", credits: 3, score10: 8.6 },
  { name: "Tiếng Anh A2", credits: 4, score10: 7.0 }
];

function score10To4(s) {
  if (s >= 8.5) return { g4: 4.0, letter: "A" };
  if (s >= 8.0) return { g4: 3.5, letter: "B+" };
  if (s >= 7.0) return { g4: 3.0, letter: "B" };
  if (s >= 6.5) return { g4: 2.5, letter: "C+" };
  if (s >= 5.5) return { g4: 2.0, letter: "C" };
  if (s >= 5.0) return { g4: 1.5, letter: "D+" };
  if (s >= 4.0) return { g4: 1.0, letter: "D" };
  return { g4: 0.0, letter: "F" };
}

function loadCourses() {
  try {
    const saved = JSON.parse(localStorage.getItem("tsv_courses") || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (_) {}
  return DEFAULT_COURSES.map((c) => ({ ...c }));
}

function saveCourses(courses) {
  localStorage.setItem("tsv_courses", JSON.stringify(courses));
}

function initGpaTool() {
  let courses = loadCourses();
  const rowsEl = document.getElementById("gpa-rows");
  const summaryEl = document.getElementById("gpa-summary");
  if (!rowsEl || !summaryEl) return;

  function render() {
    rowsEl.innerHTML = courses.map((c, idx) => `
      <div class="gpa-row" data-idx="${idx}">
        <input type="text" value="${escapeHtml(c.name)}" placeholder="Tên môn" data-field="name" aria-label="Tên môn học">
        <input type="number" class="num" min="1" max="10" value="${c.credits}" data-field="credits" aria-label="Số tín chỉ">
        <input type="number" class="num" min="0" max="10" step="0.1" value="${c.score10}" data-field="score10" aria-label="Điểm hệ 10">
        <button class="icon-btn" type="button" data-remove="${idx}" aria-label="Xóa môn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
    `).join("");

    let totalCred = 0;
    let sum10 = 0;
    let sum4 = 0;
    courses.forEach((c) => {
      const cr = Math.max(0, parseFloat(c.credits) || 0);
      const s10 = Math.min(10, Math.max(0, parseFloat(c.score10) || 0));
      const { g4 } = score10To4(s10);
      totalCred += cr;
      sum10 += cr * s10;
      sum4 += cr * g4;
    });

    const gpa10 = totalCred ? (sum10 / totalCred).toFixed(2) : "0.00";
    const gpa4 = totalCred ? (sum4 / totalCred).toFixed(2) : "0.00";
    let rank = "Cần cố gắng";
    if (parseFloat(gpa4) >= 3.6) rank = "Xuất sắc";
    else if (parseFloat(gpa4) >= 3.2) rank = "Giỏi";
    else if (parseFloat(gpa4) >= 2.5) rank = "Khá";
    else if (parseFloat(gpa4) >= 2.0) rank = "Trung bình";

    summaryEl.innerHTML = `
      <div>
        <span style="font-size:0.84rem;color:var(--muted);">Tổng <strong class="num">${totalCred}</strong> tín chỉ · Xếp loại: <strong>${rank}</strong></span>
      </div>
      <div style="display:flex;gap:14px;align-items:baseline;">
        <span style="font-size:0.88rem;">Hệ 10: <strong class="num">${gpa10}</strong></span>
        <span style="font-size:1rem;color:var(--brand);">GPA Hệ 4: <strong class="num">${gpa4}</strong></span>
      </div>
    `;
    saveCourses(courses);
  }

  rowsEl.addEventListener("input", (e) => {
    const row = e.target.closest(".gpa-row");
    if (!row) return;
    const idx = parseInt(row.dataset.idx, 10);
    const field = e.target.dataset.field;
    if (!courses[idx] || !field) return;
    courses[idx][field] = field === "name" ? e.target.value : parseFloat(e.target.value) || 0;
    render();
  });

  rowsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    const idx = parseInt(btn.dataset.remove, 10);
    courses.splice(idx, 1);
    render();
  });

  document.getElementById("btn-add-course")?.addEventListener("click", () => {
    courses.push({ name: `Môn học ${courses.length + 1}`, credits: 3, score10: 7.5 });
    render();
  });

  document.getElementById("btn-reset-courses")?.addEventListener("click", () => {
    courses = DEFAULT_COURSES.map((c) => ({ ...c }));
    render();
  });

  render();
}

// Tool 2: Dorm room bill splitter + Zalo copy
let lastBillText = "";
function updateRoomBill() {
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

  const box = document.getElementById("room-breakdown");
  if (!box) return;
  box.innerHTML = `
    <div class="bill-row"><span>Tiền phòng</span><span class="num">${fmt(rent)}</span></div>
    <div class="bill-row"><span>Tiền điện (${kwh} số × ${fmt(elecPrice)})</span><span class="num">${fmt(elecTotal)}</span></div>
    <div class="bill-row"><span>Nước, mạng, rác, dịch vụ</span><span class="num">${fmt(service)}</span></div>
    <div class="bill-row total"><span>Tổng phòng (${people} người) · Mỗi người đóng</span><span class="num" style="color:var(--buy)">${fmt(perPerson)}</span></div>
  `;

  lastBillText = [
    `TIỀN PHÒNG THÁNG NÀY (${people} người)`,
    `- Tiền phòng: ${fmt(rent)}`,
    `- Tiền điện (${elecOld} -> ${elecNew} = ${kwh} số): ${fmt(elecTotal)}`,
    `- Nước, mạng, dịch vụ: ${fmt(service)}`,
    `=> Tổng phòng: ${fmt(total)}`,
    `=> Mỗi người đóng: ${fmt(perPerson)}`
  ].join("\n");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Product comparison & cards
let allProducts = [];
let activeCategory = "Tất cả";
let activeSort = "featured";

function fallbackImageSvg(title) {
  const safe = escapeHtml(title.slice(0, 32));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#eef1f5"/><rect x="64" y="64" width="672" height="472" rx="16" fill="#ffffff" stroke="#d1d5db"/><text x="400" y="305" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#4b5563">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderCatalog() {
  const tbody = document.getElementById("compare-tbody");
  const grid = document.getElementById("product-grid");
  if (!tbody || !grid) return;

  let list = allProducts.filter((p) => activeCategory === "Tất cả" || p.category === activeCategory);
  if (activeSort === "score") {
    list = [...list].sort((a, b) => (b.score || 8.5) - (a.score || 8.5));
  } else if (activeSort === "price_asc") {
    list = [...list].sort((a, b) => (a.price_num || 999999) - (b.price_num || 999999));
  }

  tbody.innerHTML = list.map((item) => {
    const buyUrl = item.final_url || item.affiliate_url || item.raw_shopee_url || "#";
    const score = (item.score || 8.8).toFixed(1);
    const bestFor = item.best_for || item.badge || item.category;
    return `
      <tr>
        <td><strong><a href="./p/${item.slug}.html" style="color:var(--text);">${escapeHtml(item.title)}</a></strong></td>
        <td>${escapeHtml(item.category)}</td>
        <td style="color:var(--text-secondary);">${escapeHtml(bestFor)}</td>
        <td><span class="score-tag num">${score}/10</span></td>
        <td class="num" style="font-weight:600;">${escapeHtml(item.price_range)}</td>
        <td><a class="btn btn-buy btn-sm" href="${buyUrl}" target="_blank" rel="nofollow sponsored noopener">Xem giá</a></td>
      </tr>
    `;
  }).join("");

  grid.innerHTML = list.map((item) => {
    const buyUrl = item.final_url || item.affiliate_url || item.raw_shopee_url || "#";
    const imgSrc = item.image ? `./${item.image}` : fallbackImageSvg(item.title);
    const score = (item.score || 8.8).toFixed(1);
    const bestFor = item.best_for ? `<div class="card-fit"><strong>Phù hợp nhất:</strong> ${escapeHtml(item.best_for)}</div>` : "";
    const ytBtn = item.youtube_url
      ? `<a class="btn btn-outline btn-sm" href="${item.youtube_url}" target="_blank" rel="noopener">Video 30s</a>`
      : "";
    return `
      <article class="product-card">
        <a class="card-media" href="./p/${item.slug}.html">
          <img src="${imgSrc}" alt="${escapeHtml(item.title)}" loading="lazy">
        </a>
        <div class="card-body">
          <div class="card-top-meta">
            <span>${escapeHtml(item.category)}</span>
            <span class="score-tag num">${score} / 10</span>
          </div>
          <h3 class="card-title"><a href="./p/${item.slug}.html">${escapeHtml(item.title)}</a></h3>
          <p class="card-summary">${escapeHtml(item.summary)}</p>
          ${bestFor}
          <div class="card-footer">
            <div class="card-price num">${escapeHtml(item.price_range)}</div>
            <div class="card-actions">
              <a class="btn btn-outline btn-sm" href="./p/${item.slug}.html">Xem chi tiết</a>
              ${ytBtn}
              <a class="btn btn-buy btn-sm" href="${buyUrl}" target="_blank" rel="nofollow sponsored noopener">Kiểm tra giá Shopee</a>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

async function initProducts() {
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

  const cats = ["Tất cả", ...new Set(allProducts.map((p) => p.category))];
  const filterWrap = document.getElementById("category-filters");
  if (filterWrap) {
    filterWrap.innerHTML = cats.map((c) =>
      `<button class="cat-chip ${c === activeCategory ? "active" : ""}" type="button" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
    ).join("");
    filterWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      activeCategory = btn.dataset.cat;
      filterWrap.querySelectorAll(".cat-chip").forEach((el) => el.classList.toggle("active", el === btn));
      renderCatalog();
    });
  }

  document.getElementById("sort-select")?.addEventListener("change", (e) => {
    activeSort = e.target.value;
    renderCatalog();
  });

  renderCatalog();
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();

  // Grade tool tabs
  document.querySelectorAll("[data-grade-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.gradeTab;
      document.querySelectorAll("[data-grade-tab]").forEach((b) => b.classList.toggle("active", b === btn));
      document.getElementById("panel-target")?.classList.toggle("hidden", mode !== "target");
      document.getElementById("panel-gpa")?.classList.toggle("hidden", mode !== "gpa");
    });
  });

  // Weight presets & live input calc
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.getElementById("w-cc").value = btn.dataset.wcc;
      document.getElementById("w-gk").value = btn.dataset.wgk;
      updateExamTargets();
    });
  });
  ["score-cc", "score-gk", "w-cc", "w-gk"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateExamTargets);
  });
  updateExamTargets();
  initGpaTool();

  // Room splitter live calc + copy
  ["room-rent", "room-people", "elec-old", "elec-new", "elec-price", "room-service"].forEach((id) => {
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

  initProducts();
});
