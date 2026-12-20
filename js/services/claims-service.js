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
    id: q.question_id ?? q.id ?? q.verification_question_id,
    text: q.question_text,
    type: QUESTION_TYPES[q.answer_type] ?? "textarea",
    answerType: q.answer_type,
    options: q.choices ?? [],
    required: q.is_required,
    order: q.display_order,
  });

  const byOrder = (a, b) => a.order - b.order;

  return {
    id: d.form_id ?? d.id,
    claim: { id: d.claim_request_id ?? d.claim_request?.id },
    status: d.status,
    generationMode: d.generation_mode,
    sentAt: d.sent_at,
    questions: (d.unanswered_questions ?? d.questions ?? []).map(toQuestion).sort(byOrder),
    answered: (d.answered_questions ?? d.answered ?? []).map(toQuestion).sort(byOrder),
  };
}

/** يُرجع: { claim: { id }, status, questions: [...], answered: [...] }
    (في وضع mocks: { report, questions } وتتعامل الشاشة مع الشكلين) */
const getVerification = (claimId) =>
  CONFIG.USE_MOCKS
    ? verification.getVerification(claimId)
    : api.get(`${CLAIM_REQUESTS}/${encodeURIComponent(claimId)}/verification-form`).then((r) => {
        const data = unwrapData(r);
        return toVerificationView(data.verification_form ?? data.form ?? data);
      });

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
const pick = (o, ...keys) => {
  for (const k of keys) {
    if (o?.[k] != null) return o[k];
  }
  return undefined;
};

const asList = (raw) => {
  const d = unwrapData(raw);

  if (Array.isArray(d)) return d;

  const incoming = Array.isArray(d?.incoming_claims)
    ? d.incoming_claims.map(c => ({
        ...c,
        claimDirection: "incoming",
      }))
    : [];

  const outgoing = Array.isArray(d?.outgoing_claims)
    ? d.outgoing_claims.map(c => ({
        ...c,
        claimDirection: "outgoing",
      }))
    : [];

  if (incoming.length || outgoing.length ||
      Array.isArray(d?.incoming_claims) ||
      Array.isArray(d?.outgoing_claims)) {
    return [...incoming, ...outgoing];
  }

  return d?.claims ?? d?.items ?? d?.results ?? [];
};

const STATUS_MAP = {
  approved: "accepted",
  accepted: "accepted",
  rejected: "rejected",
  declined: "rejected",
};

const normStatus = (s) =>
  STATUS_MAP[String(s ?? "").toLowerCase()] ?? "pending";

/** تحويل بيانات الباك إلى الشكل المستخدم في الواجهة */
function normClaim(c) {
  const isOutgoing = c.claimDirection === "outgoing";

  return {
    id: pick(c, "claim_id", "id"),

    claimRequestId:
      c.claim_request_id ??
      c.claim_request?.id ??
      c.request_id ??
      c.claim_id ??
      c.id,

    itemId:
      pick(c, "found_item_id", "item_id", "report_id") ??
      c.found_item?.id ??
      c.item?.id,

    reportTitle:
      pick(c, "item_title", "title") ??
      c.found_item?.title ??
      c.item?.title ??
      "",

    claimantName: c.claimant_name ?? "",
    ownerName: c.owner_name ?? "",

    // عرض اسم الطرف الآخر وليس اسم المستخدم الحالي
    name: isOutgoing
      ? c.owner_name ?? "مستخدم"
      : c.claimant_name ?? "مستخدم",

    message: pick(c, "claimant_message") ?? "",

    latestMessage: c.latest_message ?? "",
    latestMessageAt: c.latest_message_at ?? null,

    status: normStatus(pick(c, "status")),

    conversationId:
      pick(c, "conversation_id") ??
      c.conversation?.id ??
      null,

    answers: [],

    verification:
      c.verification_form ??
      c.verification ??
      (c.verification_form_id || c.has_verification_form
        ? { id: c.verification_form_id ?? null }
        : null),

    canDecide: false,
  };
}

const claimsCache = new Map();           // claimId -> claim مُطبَّع (تستعمله صفحة الشات)
async function loadClaims() {
  const list = asList(await api.get("/api/v1/claims/")).map((raw) => {
    const c = normClaim(raw);
    const cached = claimsCache.get(c.id);
    if (!c.verification && cached?.verification) c.verification = cached.verification;
    return c;
  });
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
  if (CONFIG.USE_MOCKS) {
    return claims.forReport(reportId);
  }

  const mine = (await loadClaims()).filter(
    (c) => String(c.itemId) === String(reportId)
  );

  const report = {
    id: reportId,
    title: mine[0]?.reportTitle ?? "",
    verificationQuestions: [],
  };

  await Promise.all(
    mine.map(async (c) => {
      // جلب تفاصيل المطالبة وإجابات صاحب المطالبة
      const response = await api.get(`/api/v1/claims/${c.id}/answers`);
      const d = unwrapData(response);

      const claimData = pick(d, "claim") ?? {};

      c.message =
        pick(d, "claimant_message") ??
        pick(claimData, "claimant_message") ??
        c.message;

      c.status = normStatus(
        pick(claimData, "status") ?? c.status
      );

      const rows = pick(d, "answers", "verification_answers", "items")
        ?? pick(claimData, "answers", "verification_answers")
        ?? (Array.isArray(d) ? d : []);

      c.answers = rows.map((r) => ({
        questionId: pick(r, "question_id", "verification_question_id"),
        question: pick(r, "question_text", "question") ?? "",
        answer: pick(r, "answer_text", "answer", "value") ?? "",
        matchesReference: r.matches_reference,
        referenceAnswer: r.reference_answer,
        imagePath: r.image_path,
      }));

      // لا نجلب verification-form من حساب صاحب البلاغ؛ هذا المسار مخصص لطالب الملكية.
     // نحتفظ بمؤشر وجود الاستبيان إن أعاده مسار المطالبات، وإلا نتحقق من الإجابات.

     c.canDecide =
       c.answers.length > 0 &&
       c.answers.every((answer) =>
         answer.answer !== null &&
         answer.answer !== undefined &&
         String(answer.answer).trim() !== ""
       );

      const full = pick(d, "claim") ?? d;
      const conversation = pick(full, "conversation", "chat");

      c.conversationId =
        pick(full, "conversation_id", "chat_id") ??
        pick(conversation, "id", "conversation_id") ??
        pick(d, "conversation_id", "chat_id") ??
        c.conversationId;
    })
  );

  return { report, claims: mine };
}

/** decision: "accepted" | "rejected" — يُرجع الطلب بعد التحديث */
async function decideClaim(reportId, claimId, decision) {
  if (CONFIG.USE_MOCKS) {
    return claims.decide(reportId, claimId, decision);
  }

  const res = await api.post(
    `/api/v1/claims/${claimId}/respond`,
    {
      action: decision === "accepted" ? "approve" : "reject"
    }
  );

  const data = unwrapData(res);
  const claimData = pick(data, "claim") ?? data;

  const prev = claimsCache.get(claimId) ?? {
    id: claimId,
    name: "",
    answers: []
  };

  const updated = {
    ...prev,
    status: decision,
    conversationId:
      pick(claimData, "conversation_id") ??
      claimData?.conversation?.id ??
      pick(data, "conversation_id") ??
      data?.conversation?.id ??
      prev.conversationId ??
      null
  };

  claimsCache.set(claimId, updated);

  return updated;
}

async function createClaim({ matchId, foundItemId, claimantMessage }) {
  if (CONFIG.USE_MOCKS) {
    throw new App.ApiError("إنشاء طلب المطالبة غير متاح في وضع التجربة.");
  }

  const response = await api.post("/api/v1/claims/store", {
    match_id: Number(matchId),
    found_item_id: Number(foundItemId),
    claimant_message: claimantMessage,
  });

  const data = unwrapData(response);

  const claim = data.claim ?? data;
  const claimId = claim.claim_id ?? claim.id ?? data.claim_id ?? data.id;
  const claimRequestId =
    claim.claim_request_id ??
    claim.claim_request?.id ??
    data.claim_request_id ??
    data.claim_request?.id ??
    claimId;

  if (!claimRequestId) {
    throw new App.ApiError("استجاب الخادم دون إرجاع معرّف طلب الملكية.");
  }

  return { claimId, claimRequestId };
}

async function generateVerificationQuestions(claimId) {
  const response = await api.post(
    `/api/v1/claim-requests/${encodeURIComponent(claimId)}/generate-questions`
  );

  const data = unwrapData(response);
  return Array.isArray(data) ? data : data.questions ?? data.generated_questions ?? data.items ?? [];
}

async function createVerificationForm(claimId, generationMode, questions) {
  const response = await api.post(
    `/api/v1/claim-requests/${encodeURIComponent(claimId)}/verification-form/store`,
    {
      generation_mode: generationMode,
      questions,
    }
  );

  return unwrapData(response);
}



Object.assign(App, { claimsCache, getVerification, submitAnswers, getClaimsOverview, getReportClaims, decideClaim, createClaim,generateVerificationQuestions,  createVerificationForm,});
})(window.App = window.App || {});
