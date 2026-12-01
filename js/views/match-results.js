
(function (App) {
  "use strict";

  const { esc } = App;

  const {
    getMyItem,
    getMyItemMatches,
  } = App;

  const title = "المطابقات المحتملة";

  function renderMatchCard(match) {
    const item = match.item;

    if (!item) return "";

    const score = match.overall_score;

    const hasScore =
      score !== null &&
      score !== undefined &&
      Number.isFinite(Number(score));

    const scoreValue = hasScore
      ? Math.min(100, Math.max(0, Number(score)))
      : null;

    const imageHtml = item.image_url
      ? `
        <div class="th">
          <img
            src="${esc(item.image_url)}"
            alt="${esc(item.title)}"
          >
        </div>
      `
      : `<div class="th">📦</div>`;

    return `
      <div class="card report-card">

        ${imageHtml}

        <span class="tag ${esc(item.report_type)}">
          ${item.report_type === "lost" ? "مفقود" : "موجود"}
        </span>

        <h3>${esc(item.title)}</h3>

        <div class="muted">
          الفئة: ${esc(item.category)}
        </div>

        <div class="muted">
          اللون: ${esc(item.color_primary)}
        </div>

        <div class="muted">
          المحافظة: ${esc(item.governorate)}
        </div>

        <div class="muted">
          التاريخ: ${esc(item.event_date)}
        </div>

        ${
          hasScore
            ? `
              <div class="bar2">
                <i style="width:${scoreValue}%"></i>
              </div>

              <b class="score">
                نسبة التطابق: ${scoreValue}٪
              </b>
            `
            : `
              <div class="muted">
                نسبة التطابق غير متاحة حالياً.
              </div>
            `
        }

      </div>
    `;
  }

  async function render(container, { id }) {
    container.innerHTML =
      `<p class="muted">جارٍ البحث عن مطابقات...</p>`;

    let report;
    let matchesResponse;

    try {
      [report, matchesResponse] = await Promise.all([
        getMyItem(id),
        getMyItemMatches(id, {
          page: 1,
          page_size: 20,
        }),
      ]);

    } catch (error) {
      container.innerHTML =
        `<div class="card err">${esc(error.message)}</div>`;
      return;
    }

    const matches = matchesResponse.items || [];

    const cards = matches
      .map(renderMatchCard)
      .join("");

    container.innerHTML = `
      <div class="page-box full">

        <h1>🎯 المطابقات المحتملة</h1>

        <div class="muted">
          أغراض قريبة من مواصفات:
          <strong>${esc(report.title)}</strong>
        </div>

        <div class="note">
          عدد النتائج: ${Number(matchesResponse.total || 0)}
        </div>

        <div class="grid spaced">
          ${
            cards ||
            `
              <p class="muted">
                لا توجد مطابقات حالياً.
                ستظهر النتائج عند توفر أغراض مشابهة.
              </p>
            `
          }
        </div>

        <div class="actions-row">
          <a class="btn" href="#/reports/${encodeURIComponent(id)}">
            رجوع للبلاغ
          </a>
        </div>

      </div>
    `;
  }

  (App.views = App.views || {}).matchResults = {
    title,
    render,
  };

})(window.App = window.App || {});
