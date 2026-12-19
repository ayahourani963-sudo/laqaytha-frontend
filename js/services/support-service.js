// support-service.js — الدعم الفني (الصفحة 14)
// الباك اند الحالي لا يملك مسار تذاكر دعم عامة. المتوفر فقط:
//   POST /reports/{conversation_id}/store  (الإبلاغ عن مشكلة في محادثة)
// لذلك: إن كانت المشكلة مرتبطة بمحادثة (conversationId) تُرسل للباك اند، وإلا تبقى وهمية.
(function (App) {
"use strict";

const { CONFIG, api } = App;
const mock = App.mocks.support;

/** data: { type, page, description, conversationId? } — يُرجع: { ticketId } */
async function reportProblem(data) {
  if (CONFIG.USE_MOCKS || !data.conversationId) return mock.sendProblem(data);
  const res = await api.post(`/api/v1/reports/${data.conversationId}/store`, {
    // أسماء الحقول (ReportCreate) تُراجَع في Swagger
    reason: data.type, description: data.description,
  });
  return { ticketId: res?.id ?? res?.report_id ?? "—" };
}

Object.assign(App, { reportProblem });
})(window.App = window.App || {});
