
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

  const title = "تحديث حالة البلاغ";

  const statusLabels = {
    open: "مفتوح",
    claimed: "تم الاتفاق على الاسترجاع",
    closed: "مغلق",
    matched: "مطابقة آلية",
  };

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

    const currentStatus = report.status;

    container.innerHTML = `
      <div class="page-box">

        <h1>📝 تحديث حالة البلاغ</h1>

        <div class="muted">
          ${esc(report.title)}
        </div>

        <div class="note">
          الحالة الحالية:
          <strong>
            ${esc(statusLabels[currentStatus] || currentStatus)}
          </strong>
        </div>

        <form id="status-form">

          <label for="status">
            اختاري الحالة الجديدة
          </label>

          <select id="status" name="status" required>

            <option value="open"
              ${currentStatus === "open" ? "selected" : ""}>
              مفتوح
            </option>

            <option value="claimed"
              ${currentStatus === "claimed" ? "selected" : ""}>
              تم الاتفاق على الاسترجاع
            </option>

            <option value="closed"
              ${currentStatus === "closed" ? "selected" : ""}>
              مغلق
            </option>

          </select>

          <div class="note">
            حالة المطابقة matched يحددها النظام تلقائياً،
            ولا يمكن اختيارها يدوياً.
          </div>

          <div
            class="err"
            id="status-error"
            role="alert"
          ></div>

          <button class="btn full" type="submit">
            حفظ الحالة
          </button>

          <a
            class="btn line full center"
            href="#/reports/${encodeURIComponent(id)}"
          >
            رجوع
          </a>

        </form>
      </div>
    `;

    const form = $("#status-form", container);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const newStatus = form.elements.status.value;

      const button = form.querySelector(
        'button[type="submit"]'
      );

      button.disabled = true;

      try {
        await updateMyItemStatus(id, newStatus);

        showToast("تم تحديث حالة البلاغ بنجاح ✅");
        navigate(`/reports/${id}`);

      } catch (error) {
        $("#status-error", container).textContent =
          error.message;

        button.disabled = false;
      }
    });
  }

  (App.views = App.views || {}).updateStatus = {
    title,
    render,
  };

})(window.App = window.App || {});
