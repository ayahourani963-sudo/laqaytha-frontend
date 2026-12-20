// verification.js — 04: الإجابة عن أسئلة التحقق من الملكية
// المسار: #/verification/:id  حيث id = رقم طلب المطالبة (claim_request_id)
(function (App) {
"use strict";

const { $, esc } = App;
const { getVerification, submitAnswers } = App;
const { showToast, setBusy } = App;

const title = "التحقق من الملكية";

async function render(container, { id }) {
  container.innerHTML = `<div class="verify-box muted">جارٍ التحميل… (قد يستغرق أول طلب بعض الوقت)</div>`;

  let data;
  try {
    data = await getVerification(id);
  } catch (err) {
    container.innerHTML = `<div class="verify-box err">${esc(err.message)}</div>`;
    return;
  }

  const report = data.report ?? data.item ?? null;
  const claim = data.claim ?? { id: data.claim_request_id ?? id };
  const questions = data.questions ?? data.unanswered_questions ?? [];
  const answered = data.answered ?? data.answered_questions ?? [];

  // لا أسئلة متبقية = أجاب المستخدم سابقاً
  if (!questions.length) return showDone(container, "أجبت عن جميع الأسئلة سابقاً");

  container.innerHTML = `
    <div class="verify-box">
      <h1>التحقق من الملكية</h1>
      <div class="muted">أجب عن الأسئلة التالية بدقة ليتأكد صاحب البلاغ أن الغرض لك.</div>

      ${report ? reportCardHtml(report) : claimCardHtml(claim)}

      <div class="note">⚠️ لن تظهر لك تفاصيل الغرض الكاملة. إجاباتك تُرسل لصاحب البلاغ فقط.</div>

      <form id="verify-form" novalidate>
        ${questions.map(questionHtml).join("")}
        ${answered.length ? answeredHtml(answered) : ""}
        <div class="err" id="verify-error" role="alert"></div>
        <button class="btn full" type="submit">إرسال الإجابات</button>
      </form>
    </div>`;

  const form = $("#verify-form", container);
  const error = $("#verify-error", container);
  const field = (q) => form.elements.namedItem(`q_${q.id}`);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const answerable = questions.filter((q) => q.type !== "image");   // رفع الصور غير مدعوم حالياً
    const answers = {};
    for (const q of answerable) answers[q.id] = field(q).value.trim();

    const missing = answerable.filter((q) => q.required && !answers[q.id]);
    if (missing.length) { error.textContent = "يرجى الإجابة عن الأسئلة الإلزامية."; return; }
    if (!Object.values(answers).some(Boolean)) { error.textContent = "أدخل إجابة واحدة على الأقل."; return; }
    error.textContent = "";

    const done = setBusy($("button[type=submit]", form), "جارٍ الإرسال…");
    try {
      await submitAnswers(id, answers);
      showToast("تم إرسال إجاباتك");
      showDone(container);
    } catch (err) {
      error.textContent = err.message;
      done();
    }
  });
}

function reportCardHtml(report) {
  return `
    <div class="card verify-item">
      <div class="ic">${esc(report.icon)}</div>
      <div>
        <span class="tag ${esc(report.kind)}">${report.kind === "found" ? "موجود" : "مفقود"}</span>
        <b>${esc(report.title)}</b>
        <div class="muted">📍 ${esc(report.place)} · بلاغ رقم #${esc(report.number ?? report.id)}</div>
      </div>
    </div>`;
}

function claimCardHtml(claim) {
  return `
    <div class="card verify-item">
      <div class="ic">📝</div>
      <div><b>طلب مطالبة رقم #${esc(claim.id)}</b></div>
    </div>`;
}

function questionHtml(q, i) {
  const label = `<b>السؤال ${i + 1}:</b> ${esc(q.text)}${q.required ? "" : ` <span class="muted">(اختياري)</span>`}`;
  const name = `q_${esc(q.id)}`;
  let field;
  if (q.type === "select") {
    field = `<select name="${name}"><option value="">اختر</option>${q.options.map((o) => `<option>${esc(o)}</option>`).join("")}</select>`;
  } else if (q.type === "input") {
    field = `<input name="${name}" placeholder="${esc(q.placeholder ?? "")}">`;
  } else if (q.type === "image") {
    field = `<div class="muted">📷 هذا السؤال يتطلب صورة، ورفع الصور غير متاح حالياً. يمكنك تجاوزه.</div>`;
  } else {
    field = `<textarea name="${name}" rows="2" maxlength="1000" placeholder="اكتب إجابتك"></textarea>`;
  }
  return `<div class="q">${label}${field}</div>`;
}

function answeredHtml(answered) {
  return `
    <div class="q">
      <b>أسئلة أجبت عنها سابقاً</b>
      ${answered.map((q) => `<div class="muted">✅ ${esc(q.text)}</div>`).join("")}
    </div>`;
}

function showDone(container, heading = "تم إرسال إجاباتك") {
  container.innerHTML = `
    <div class="verify-box verify-done">
      <div class="big">✅</div>
      <h1>${esc(heading)}</h1>
      <p class="muted">سيراجعها صاحب البلاغ وسنرسل لك إشعاراً بالنتيجة.</p>
      <a class="btn" href="#/notifications">العودة إلى الإشعارات</a>
    </div>`;
}

(App.views = App.views || {}).verification = { title, render };
})(window.App = window.App || {});
