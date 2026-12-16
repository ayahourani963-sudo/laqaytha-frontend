// claims-service.js — المطالبات والتحقق من الملكية
// الصفحة 04 (المجموعة 1): getVerification و submitAnswers  ← مربوطة بالـ Back-end
// الصفحة 15 (المجموعة 5): getClaimsOverview و getReportClaims و decideClaim
(function (App) {
"use strict";

const { CONFIG, api, unwrapData } = App;
const CLAIM_REQUESTS = "/api/v1/claim-requests";
const verification = App.mocks.verification;
const claims = App.mocks.claims;

/* ---- الصفحة 04: أسئلة التحقق (المُطالِب يجيب) ----
   Back-end: GET  /api/v1/claim-requests/{id}/verification-form
             POST /api/v1/claim-requests/{id}/verification-answers/store
   المعرّف هنا هو رقم طلب المطالبة (claim_request_id) وليس رقم البلاغ. */

const QUESTION_TYPES = { text: "textarea", choice: "select", image: "image" };

/** ClaimantVerificationFormData → شكل الشاشة */
function toVerificationView(d) {
  const toQuestion = (q) => ({
    id: q.question_id,
    text: q.question_text,
    type: QUESTION_TYPES[q.answer_type] ?? "textarea",
    options: q.choices ?? [],
    required: q.is_required,
    order: q.display_order,
  });
  const byOrder = (a, b) => a.order - b.order;
  return {
    claim: { id: d.claim_request_id },
    status: d.status,
    questions: d.unanswered_questions.map(toQuestion).sort(byOrder),
    answered: d.answered_questions.map(toQuestion).sort(byOrder),
  };
}

/** يُرجع: { claim: { id }, status, questions: [...], answered: [...] }
    (في وضع mocks: { report, questions } وتتعامل الشاشة مع الشكلين) */
const getVerification = (claimId) =>
  CONFIG.USE_MOCKS
    ? verification.getVerification(claimId)
    : api.get(`${CLAIM_REQUESTS}/${encodeURIComponent(claimId)}/verification-form`).then((r) => toVerificationView(unwrapData(r)));

/** answers: { [questionId]: "الإجابة" } — تُرسل غير الفارغة فقط */
const submitAnswers = (claimId, answers) => {
  if (CONFIG.USE_MOCKS) return verification.submitAnswers(claimId, answers);
  const list = Object.entries(answers)
    .filter(([, text]) => String(text).trim())
    .map(([id, text]) => ({ verification_question_id: Number(id), answer_text: String(text).trim() }));
  return api.post(`${CLAIM_REQUESTS}/${encodeURIComponent(claimId)}/verification-answers/store`, { answers: list });
};

/** بلاغات المستخدم التي عليها طلبات: [{ report, total, pending }] */
const getClaimsOverview = () =>
  CONFIG.USE_MOCKS ? claims.overview() : api.get("/claims");

/** يُرجع: { report, claims: [{ id, name, answers, status }] } */
const getReportClaims = (reportId) =>
  CONFIG.USE_MOCKS ? claims.forReport(reportId) : api.get(`/reports/${reportId}/claims`);

/** decision: "accepted" | "rejected" */
const decideClaim = (reportId, claimId, decision) =>
  CONFIG.USE_MOCKS
    ? claims.decide(reportId, claimId, decision)
    : api.patch(`/reports/${reportId}/claims/${claimId}`, { decision });

Object.assign(App, { getVerification, submitAnswers, getClaimsOverview, getReportClaims, decideClaim });
})(window.App = window.App || {});
