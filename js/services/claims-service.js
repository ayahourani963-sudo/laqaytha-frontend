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

/* =====================================================================
   المجموعة 5 — صفحة 15 (ربط حقيقي مع الباك اند)
   مسارات Swagger المستعملة:
     GET  /claims/                    قائمة طلبات المستخدم
     GET  /claims/{claim_id}/answers  تفاصيل الطلب وإجابات المدّعي
     POST /claims/{claim_id}/respond  قبول / رفض
   ⚠️ أسماء الحقول داخل الردود أدناه مبنية على أسماء شائعة وتتحمّل عدة صيغ (pick)،
      وإن اختلفت عن Swagger فعدّلها في الدوال norm* فقط.
   ===================================================================== */
const pick = (o, ...keys) => { for (const k of keys) if (o?.[k] != null) return o[k]; return undefined; };
const asList = (raw) => { const d = unwrapData(raw); const arr = Array.isArray(d) ? d : pick(d, "claims", "items", "results", "received", "data") ?? []; return Array.isArray(arr) ? arr : []; }; const arr = Array.isArray(d) ? d
   return Array.isArray(arr) ? arr : []; }; return Array.isArray(arr) ? arr : []; }; return Array.isArray(arr) ? arr : []; };

const STATUS_MAP = { approved: "accepted", accepted: "accepted", rejected: "rejected", declined: "rejected" };
const normStatus = (s) => STATUS_MAP[String(s ?? "").toLowerCase()] ?? "pending";

/** الباك اند → شكل الفرونت: { id, itemId, name, status, conversationId, reportTitle } */
function normClaim(c) {
  const item = pick(c, "item", "report") ?? {};
  const claimant = pick(c, "claimant", "user", "requester") ?? {};
  return {
    id: pick(c, "id", "claim_id"),
    itemId: pick(c, "item_id", "report_id") ?? item.id,
    reportTitle: pick(item, "title", "name") ?? pick(c, "item_title", "title") ?? "",
    name: pick(c, "claimant_name", "requester_name")
      ?? ([claimant.first_name, claimant.last_name].filter(Boolean).join(" ") || pick(claimant, "full_name", "name")) ?? "مستخدم",
    status: normStatus(pick(c, "status")),
    conversationId: pick(c, "conversation_id") ?? c.conversation?.id ?? null,
    answers: [],
  };
}

const claimsCache = new Map();           // claimId -> claim مُطبَّع (تستعمله صفحة الشات)
async function loadClaims() {
  const list = asList(await api.get("/api/v1/claims/")).map(normClaim);
  list.forEach((c) => claimsCache.set(c.id, c));
  return list;
}

/** بلاغات المستخدم التي عليها طلبات: [{ report, total, pending }] */
async function getClaimsOverview() {
  if (CONFIG.USE_MOCKS) return claims.overview();
  const byItem = new Map();
  for (const c of await loadClaims()) {
    if (!byItem.has(c.itemId)) byItem.set(c.itemId, { report: { id: c.itemId, title: c.reportTitle }, total: 0, pending: 0 });
    const row = byItem.get(c.itemId);
    row.total++;
    if (c.status === "pending") row.pending++;
  }
  return [...byItem.values()];
}

/** يُرجع: { report, claims: [{ id, name, answers, status, conversationId }] } */
async function getReportClaims(reportId) {
  if (CONFIG.USE_MOCKS) return claims.forReport(reportId);
  const mine = (await loadClaims()).filter((c) => String(c.itemId) === String(reportId));
  const report = { id: reportId, title: mine[0]?.reportTitle ?? "", verificationQuestions: [] };
  await Promise.all(mine.map(async (c) => {
    const d = unwrapData(await api.get(`/api/v1/claims/${c.id}/answers`));
    const rows = pick(d, "answers", "verification_answers", "items") ?? (Array.isArray(d) ? d : []);
    c.answers = rows.map((r) => pick(r, "answer", "answer_text", "value") ?? "");
    if (!report.verificationQuestions.length)
      report.verificationQuestions = rows.map((r) => pick(r, "question", "question_text", "label") ?? "");
    const full = pick(d, "claim") ?? d;
    c.status = normStatus(pick(full, "status") ?? c.status);
    c.conversationId = pick(full, "conversation_id") ?? c.conversationId;
  }));
  return { report, claims: mine };
}

/** decision: "accepted" | "rejected" — يُرجع الطلب بعد التحديث */
async function decideClaim(reportId, claimId, decision) {
  if (CONFIG.USE_MOCKS) return claims.decide(reportId, claimId, decision);
  const res = await api.post(`/api/v1/claims/${claimId}/respond`, { action: decision === "accepted" ? "accept" : "reject" });
  const prev = claimsCache.get(claimId) ?? { id: claimId, name: "", answers: [] };
  const updated = {
    ...prev, status: decision,
    conversationId: pick(res, "conversation_id") ?? res?.conversation?.id ?? prev.conversationId ?? null,
  };
  claimsCache.set(claimId, updated);
  return updated;
}

Object.assign(App, { claimsCache, getVerification, submitAnswers, getClaimsOverview, getReportClaims, decideClaim });
})(window.App = window.App || {});
