
(function (App) {
  "use strict";

  const {
    $,
    esc,
    navigate,
    showToast,
  } = App;

  const {
    getMyItem,
    updateMyItemStatus,
  } = App;

  const title = "إغلاق البلاغ";

  async function render(container, { id }) {
    container.innerHTML =
      `<p class="muted">جارٍ تحميل البلاغ...</p>`;

    let report;

    try {
      report = await getMyItem(id);
    } catch (error) {
      container.innerHTML = `
        <div class="card err">
          ${esc(error.message)}
          <a href="#/reports">العودة للبلاغات</a>
        </div>
      `;
      return;
    }

    // منع إغلاق بلاغ مغلق مسبقاً
    if (report.status !== "open") {
      container.innerHTML = `
        <div class="page-box">
          <h2>هذا البلاغ غير مفتوح</h2>
          <p class="muted">
            لا يمكن إغلاق البلاغ مرة أخرى.
          </p>
          <a class="btn line"
             href="#/reports/${encodeURIComponent(id)}">
            العودة إلى تفاصيل البلاغ
          </a>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="page-box">

        <h1>🔒 إغلاق البلاغ</h1>

        <h3>${esc(report.title)}</h3>

        <div class="note">
          هل أنت متأكد من رغبتك في إغلاق هذا البلاغ؟
          <br>
          سيتم تغيير حالة البلاغ إلى مغلق.
        </div>

        <div
          class="err"
          id="close-error"
          role="alert"
        ></div>

        <div class="actions-row">

          <button
            class="btn navy"
            id="confirm-close"
            type="button"
          >
            تأكيد الإغلاق
          </button>

          <a
            class="btn line"
            href="#/reports/${encodeURIComponent(id)}"
          >
            إلغاء
          </a>

        </div>

      </div>
    `;

    const button = $("#confirm-close", container);
    const errorBox = $("#close-error", container);

    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "جارٍ الإغلاق...";
      errorBox.textContent = "";

      try {
        await updateMyItemStatus(id, "closed");

        showToast("تم إغلاق البلاغ بنجاح");

        navigate(`/reports/${encodeURIComponent(id)}`);

      } catch (error) {
        errorBox.textContent =
          error.message || "حدث خطأ أثناء إغلاق البلاغ";

        button.disabled = false;
        button.textContent = "تأكيد الإغلاق";
      }
    });
  }

  (App.views = App.views || {}).closeReport = {
    title,
    render,
  };

})(window.App = window.App || {});
