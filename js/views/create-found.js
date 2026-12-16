
// create-found.js — تسجيل غرض معثور عليه
(function (App) {
  "use strict";

  const {
    navigate,
    showToast,
    renderReportForm,
    createReport,
  } = App;

  const title = "تسجيل غرض معثور عليه";

  function render(container) {
    renderReportForm(container, {
      kind: "found",
      cancelHref: "#/reports",

      async onSubmit(data) {
        try {
          const report = await createReport(data);

          showToast("تم تسجيل البلاغ بنجاح ✅");

          // الانتقال إلى تفاصيل البلاغ بعد إنشائه
          navigate(`/reports/${report.id}`);
        } catch (error) {
          console.error("Create found report error:", error);
          throw error;
        }
      },
    });
  }

  (App.views = App.views || {}).createFound = {
    title,
    render,
  };
})(window.App = window.App || {});
