
// report-details.js — 08: عرض تفاصيل البلاغ
(function (App) {
  "use strict";

  const {
    $,
    esc,
    navigate,
    reportNumber,
    showToast,
    thumbHtml,
    reportTagsHtml,
    getReport,
    openConversation,
    getReports,
    getMyItemMatches,
    createClaim,
  } = App;

  const title = "تفاصيل البلاغ";

  /** عرض المستجدات على البلاغ */
  function updatesHtml(report) {
    if (!report.updates || !report.updates.length) return "";

    return `
      <h3>المستجدات</h3>
      ${report.updates.map((u) => `
        <div class="note">
          🕒 ${esc(u.date)} — ${esc(u.text)}
        </div>
      `).join("")}
    `;
  }

  /**
   * البحث عن match_id الخاص بالغرض المعثور عليه
   * ضمن بلاغات المستخدم المفقودة.
   */
  async function findMatchForFoundItem(foundItemId) {
    const reports = await getReports("lost");

    const myLostReports = reports.filter(
      (report) =>
        report.isOwner &&
        report.kind === "lost"
    );

    if (!myLostReports.length) {
      throw new Error(
        "يجب أن يكون لديك بلاغ مفقود حتى تتمكن من تقديم طلب المطالبة."
      );
    }

    const results = await Promise.all(
      myLostReports.map(async (report) => {
        try {
          const response = await getMyItemMatches(report.id, {
            page: 1,
            page_size: 100,
          });

          return response.items || [];
        } catch (error) {
          return [];
        }
      })
    );

    const allMatches = results.flat();

    const match = allMatches.find((m) =>
      String(m.item?.id) === String(foundItemId) &&
      m.item?.report_type === "found"
    );

    if (!match) {
      throw new Error(
        "لم نعثر على مطابقة بين هذا الغرض وأحد بلاغاتك المفقودة. تأكد من وجود مطابقة أولاً."
      );
    }

    return match;
  }

  /** عرض نموذج تقديم طلب المطالبة */
  function showClaimForm(container, report) {
    const actions = $(".actions-row", container);

    if (!actions) return;

    actions.innerHTML = `
      <div class="card full" style="width:100%">
        <h3>طلب المطالبة بالملكية</h3>

        <p class="muted">
          أرسل طلباً إلى صاحب البلاغ لإخباره بأنك تعتقد أن الغرض يخصك.
          بعد إرسال الطلب، سيقوم صاحب البلاغ بإرسال أسئلة للتحقق من ملكيتك للغرض.
        </p>

        <form id="claim-form">
        <label for="claim-message">
          رسالة مبدئية لصاحب البلاغ
        </label>

        <textarea
          id="claim-message"
          name="claimant_message"
          rows="4"
          required
          maxlength="1000"
          placeholder="اكتب رسالة توضح فيها سبب اعتقادك أن الغرض يخصك..."
          style="width:100%; margin:10px 0;"
        ></textarea>

        <div class="actions-row">
        <button class="btn" type="submit" data-claim-submit>
           إرسال طلب المطالبة
        </button>

        <button
          class="btn line"
          type="button"
          data-claim-cancel
        >
          إلغاء
        </button>
        </div>

        <div class="err" id="claim-error" role="alert"></div>
        </form>
      </div>
    `;

    const form = $("#claim-form", container);
    const errorBox = $("#claim-error", container);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const submitButton = $("[data-claim-submit]", form);
      const message = $("#claim-message", form).value.trim();

      if (!message) {
        errorBox.textContent = "يرجى كتابة رسالة قبل إرسال الطلب.";
        return;
      }

      submitButton.disabled = true;
      submitButton.textContent = "جارٍ إرسال الطلب...";

      errorBox.textContent = "";

      try {
        // البحث عن المطابقة الصحيحة
        const match = await findMatchForFoundItem(report.id);

        // إنشاء طلب المطالبة
        const result = await createClaim({
          matchId: match.match_id,
          foundItemId: report.id,
          claimantMessage: message,
        });

        if (!result?.claimId) {
          throw new Error(
            "تم إرسال الطلب ولكن لم يتم استلام رقم المطالبة."
          );
        }

        showToast("تم إرسال طلب المطالبة بنجاح ✅");

        // لا نفتح صفحة الإجابة هنا؛
        // صاحب البلاغ ينشئ استبيان التحقق أولاً.
        navigate("/reports");

      } catch (err) {
        errorBox.textContent =
          err.message || "حدث خطأ أثناء إرسال طلب المطالبة.";

        submitButton.disabled = false;
        submitButton.textContent = "إرسال طلب المطالبة";
      }
    });
  }

  async function render(container, { id }) {
    container.innerHTML = `
      <p class="muted">جارٍ التحميل…</p>
    `;

    let r;

    try {
      r = await getReport(id);
    } catch (err) {
      container.innerHTML = `
        <div class="card err">
          ${esc(err.message)}
          <a href="#/reports">العودة للبلاغات</a>
        </div>
      `;
      return;
    }

    const info = [
      ["الفئة", r.category],
      ["اللون", r.color],
      ["المحافظة", r.governorate],
      ["المنطقة", r.place],
      ["التاريخ", r.date],
      ["رقم البلاغ", "#" + reportNumber(r.id)],
    ].filter(([label, value]) =>
      value !== null &&
      value !== undefined &&
      value !== ""
    );

    // أزرار مالك البلاغ
    const ownerActions = `
      <a class="btn line" href="#/reports/${r.id}/edit">
        ✏️ تعديل
      </a>

      <a class="btn line" href="#/reports/${r.id}/status">
        📝 تحديث
      </a>

      <a class="btn line" href="#/reports/${r.id}/matches">
        🎯 المطابقات
      </a>

      ${
        r.kind === "found"
          ? `
            <a class="btn line" href="#/claims/${r.id}">
              🙋 طلبات المطالبة
            </a>
          `
          : ""
      }

      ${
        r.status === "open"
          ? `
            <a class="btn navy" href="#/reports/${r.id}/close">
              🔒 إغلاق البلاغ
            </a>
          `
          : ""
      }
    `;

    // أزرار الزائر
    const visitorActions = `
      ${
        r.kind === "found"
          ? `
            <button
              class="btn"
              type="button"
              data-claim-open
            >
              ✋ هذا غرضي – تقديم طلب مطالبة
            </button>

            <button
              class="btn line"
              type="button"
              data-chat
            >
              💬 مراسلة
            </button>
          `
          : ""
      }
    `;

    container.innerHTML = `
      <div class="page-box full">

        <a href="#/reports" class="muted">
          → رجوع للبلاغات
        </a>

        ${thumbHtml(r, 230)}

        <div class="spaced">
          ${reportTagsHtml(r)}
        </div>

        <h1>${esc(r.title)}</h1>

        <div class="info-grid">
          ${info.map(([label, value]) => `
            <div class="q">
              <span class="muted">${label}</span>
              <br>
              <b>${esc(value)}</b>
            </div>
          `).join("")}
        </div>

        <h3>الوصف</h3>

        <p>${esc(r.description) || "—"}</p>

        ${updatesHtml(r)}

        <div class="actions-row">
          ${r.isOwner ? ownerActions : visitorActions}
        </div>

      </div>
    `;

    // التعامل مع أزرار الصفحة
    container.addEventListener("click", async (e) => {

      // فتح نموذج المطالبة
      if (e.target.closest("[data-claim-open]")) {
        showClaimForm(container, r);
        return;
      }

      // إلغاء نموذج المطالبة
      if (e.target.closest("[data-claim-cancel]")) {
        render(container, { id });
        return;
      }

      // المراسلة
      if (e.target.closest("[data-chat]")) {
        try {
          const { id: conversationId } =
            await openConversation(r.id);

          navigate(`/chat/${conversationId}`);

        } catch (err) {
          showToast(err.message);
        }
      }
    });
  }

  (App.views = App.views || {}).reportDetails = {
    title,
    render,
    updatesHtml,
  };

})(window.App = window.App || {});
