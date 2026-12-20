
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

    if (!item || !item.id) return "";

    // تحويل الدرجة من 0-1 إلى نسبة مئوية
    function formatScore(score) {
      if (
        score === null ||
        score === undefined ||
        !Number.isFinite(Number(score))
      ) {
        return null;
      }

      return (Number(score) * 100).toFixed(1);
    }

    const overallScore = formatScore(match.overall_score);
    const metadataScore = formatScore(match.metadata_score);
    const visualScore = formatScore(match.visual_score);

    const statusLabels = {
      candidate: "مرشح للمطابقة",
      confirmed: "مطابقة مؤكدة",
      rejected: "مطابقة مرفوضة",
    };

    const statusLabel =
      statusLabels[match.status] || match.status || "غير محدد";

    const imageHtml = item.image_url
      ? `
        <div class="th">
          <img
            src="${esc(item.image_url)}"
            alt="${esc(item.title || "صورة العنصر")}"
          >
        </div>
      `
      : `<div class="th">📦</div>`;

    return `
      <a
        href="#/reports/${encodeURIComponent(item.id)}"
        class="card report-card"
        style="display:block; text-decoration:none; color:inherit; cursor:pointer;"
      >

        ${imageHtml}

        <span class="tag ${esc(item.report_type || "")}">
          ${item.report_type === "lost" ? "مفقود" : "موجود"}
        </span>

        <h3>${esc(item.title || "بدون عنوان")}</h3>

        <div class="muted">
          الفئة: ${esc(item.category || "غير محدد")}
        </div>

        <div class="muted">
          اللون: ${esc(item.color_primary || "غير محدد")}
        </div>

        <div class="muted">
          المحافظة: ${esc(item.governorate || "غير محدد")}
        </div>

        <div class="muted">
          التاريخ: ${
            item.event_date
              ? esc(String(item.event_date).slice(0, 10))
              : "غير محدد"
          }
        </div>

        ${
          item.brand
            ? `<div class="muted">العلامة التجارية: ${esc(item.brand)}</div>`
            : ""
        }

        ${
          item.distinctive_marks
            ? `<div class="muted">علامات مميزة: ${esc(item.distinctive_marks)}</div>`
            : ""
        }

        <div class="muted">
          حالة المطابقة: ${esc(statusLabel)}
        </div>

        <hr>

        ${
          overallScore !== null
            ? `
              <b class="score">
                نسبة التطابق الإجمالية: ${overallScore}٪
              </b>
              <div class="bar2">
                <i style="width:${Math.min(100, Math.max(0, Number(overallScore)))}%"></i>
              </div>
            `
            : `<div class="muted">نسبة التطابق الإجمالية غير متاحة.</div>`
        }

        ${
          metadataScore !== null
            ? `<div class="muted">التطابق حسب البيانات: ${metadataScore}٪</div>`
            : ""
        }

        ${
          visualScore !== null
            ? `<div class="muted">التطابق البصري: ${visualScore}٪</div>`
            : ""
        }

      </a>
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
