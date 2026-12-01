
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
      container.innerHTML =
        `<div class="card err">${esc(error.message)}</div>`;
      return;
    }

    container.innerHTML = `
      <div class="page-box">

        <h1>🔒 إغلاق البلاغ</h1>

        <div class="muted">
          ${esc(report.title)}
        </div>

        <form id="close-form">

          <p>اختاري الحالة المناسبة:</p>

          <label class="choice">
            <input
              type="radio"
              name="status"
              value="claimed"
              required
            >
            🤝 تم الاتفاق على استرجاع الغرض
          </label>

          <label class="choice">
            <input
              type="radio"
              name="status"
              value="closed"
              required
            >
            🔒 إغلاق البلاغ دون متابعة
          </label>

          <div class="note">
            يمكنكِ إعادة فتح البلاغ لاحقاً بتغيير حالته
            إلى مفتوح.
          </div>

          <div
            class="err"
            id="close-error"
            role="alert"
          ></div>

          <button class="btn full" type="submit">
            تأكيد
          </button>

          <a
            class="btn line full center"
            href="#/reports/${encodeURIComponent(id)}"
          >
            إلغاء
          </a>

        </form>
      </div>
    `;

    const form = $("#close-form", container);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const status = form.elements.status.value;
      const button = form.querySelector(
        'button[type="submit"]'
      );

      button.disabled = true;

      try {
        await updateMyItemStatus(id, status);

        showToast(
          status === "claimed"
            ? "تم تحديث الحالة: تم الاتفاق على الاسترجاع"
            : "تم إغلاق البلاغ"
        );

        navigate(`/reports/${id}`);

      } catch (error) {
        $("#close-error", container).textContent =
          error.message;

        button.disabled = false;
      }
    });
  }

  (App.views = App.views || {}).closeReport = {
    title,
    render,
  };

})(window.App = window.App || {});
