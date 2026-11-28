// Công cụ 1: Tính điểm mục tiêu qua môn & GPA hệ 4
function calcExamTarget() {
  const cc = parseFloat(document.getElementById("score-cc").value) || 0;
  const gk = parseFloat(document.getElementById("score-gk").value) || 0;
  const wcc = (parseFloat(document.getElementById("w-cc").value) || 10) / 100;
  const wgk = (parseFloat(document.getElementById("w-gk").value) || 30) / 100;
  const wck = Math.max(0.1, +(1 - wcc - wgk).toFixed(2));
  const target = parseFloat(document.getElementById("target-grade").value) || 5.5;

  const needed = (target - (cc * wcc + gk * wgk)) / wck;
  const out = document.getElementById("exam-result");
  if (needed <= 0) {
    out.innerHTML = `<strong>Chúc mừng!</strong> Điểm thành phần hiện tại đã đủ mốc <b>${target}</b> (kể cả thi cuối kỳ 0đ, nhưng nhớ đừng bỏ thi nhé!).`;
  } else if (needed > 10) {
    out.innerHTML = `Cần tới <b>${needed.toFixed(2)}đ</b> cuối kỳ (trên 10đ) — hãy hạ mục tiêu xuống mức 4.0 (qua môn) hoặc 5.5 để tính phương án an toàn.`;
  } else {
    out.innerHTML = `Với trọng số cuối kỳ <b>${Math.round(wck * 100)}%</b>, bạn cần tối thiểu <b style="color:#38bdf8">${needed.toFixed(2)} điểm</b> thi cuối kỳ để đạt tổng kết <b>${target}</b>.`;
  }
}

// Công cụ 2: Chia tiền phòng trọ / điện nước
function calcRoomSplit() {
  const rent = parseFloat(document.getElementById("room-rent").value) || 0;
  const elec = (parseFloat(document.getElementById("room-elec").value) || 0) * (parseFloat(document.getElementById("elec-price").value) || 0);
  const water = parseFloat(document.getElementById("room-water").value) || 0;
  const people = Math.max(1, parseInt(document.getElementById("room-people").value, 10) || 1);

  const total = rent + elec + water;
  const each = total / people;
  const fmt = (n) => Math.round(n).toLocaleString("vi-VN") + "đ";
  document.getElementById("room-result").innerHTML =
    `Tổng phòng tháng này: <b>${fmt(total)}</b> (tiền điện: ${fmt(elec)})<br>` +
    `Mỗi người đóng: <b style="color:#22c55e;font-size:1.05rem">${fmt(each)}</b>`;
}

// Tải danh sách sản phẩm đã gắn affiliate từ data/products_resolved.json (fallback products.json)
async function loadProducts() {
  const container = document.getElementById("product-grid");
  if (!container) return;
  let items = [];
  try {
    const r = await fetch("./data/products_resolved.json", { cache: "no-store" });
    if (r.ok) items = await r.json();
  } catch (_) {}
  if (!items.length) {
    try {
      const r2 = await fetch("./data/products.json", { cache: "no-store" });
      if (r2.ok) items = await r2.json();
    } catch (_) {}
  }

  container.innerHTML = items.map((item) => {
    const buyUrl = item.final_url || item.affiliate_url || item.raw_shopee_url || "#";
    return `
      <article class="card">
        <span class="badge">${item.category} · ${item.badge}</span>
        <h3>${item.title}</h3>
        <div class="price">${item.price_range}</div>
        <p class="muted">${item.summary}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
          <a class="btn btn-ghost" href="./p/${item.slug}.html">Xem đánh giá chi tiết</a>
          <a class="btn btn-green" href="${buyUrl}" target="_blank" rel="nofollow sponsored noopener">Kiểm tra giá Shopee</a>
        </div>
      </article>
    `;
  }).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  const btnExam = document.getElementById("btn-calc-exam");
  const btnRoom = document.getElementById("btn-calc-room");
  if (btnExam) btnExam.addEventListener("click", calcExamTarget);
  if (btnRoom) btnRoom.addEventListener("click", calcRoomSplit);
  loadProducts();
});
