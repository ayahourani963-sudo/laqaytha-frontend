
// claims.js — 15: إدارة طلبات المطالبة بالملكية
(function (App) {
  "use strict";

  const { $, esc, navigate, CLAIM_STATUS } = App;
  const { showToast, reportTagsHtml } = App;

  const {
    getClaimsOverview,
    getReportClaims,
    decideClaim,
    openConversation,
    generateVerificationQuestions,
    createVerificationForm,
  } = App;

  const title = "طلبات المطالبة";

  async function render(container, params) {
  if (params.reviewId) {
    return renderReview(container, params.reviewId);
  }

  if (params.id) {
    return renderDetails(container, params.id);
  }

  return renderList(container);
}
  /* ---------- قائمة البلاغات التي عليها مطالبات ---------- */

  async function renderList(container) {
    container.innerHTML = `
      <h2 class="page-title">🙋 طلبات المطالبة بالملكية</h2>
      <div id="list">
        <p class="muted">جارٍ التحميل…</p>
      </div>
    `;

    const list = $("#list", container);

    try {
      const rows = await getClaimsOverview();

      list.innerHTML = rows.map(({ report, total, pending }) => `
        <a class="card claim-row" href="#/claims/${encodeURIComponent(report.id)}">
          <div class="grow">
            ${reportTagsHtml(report)}
            <h3>${esc(report.title || "بلاغ رقم " + report.id)}</h3>
            <div class="muted">
              ${total} طلب · ${pending} قيد المراجعة
            </div>
          </div>
          <span class="muted">←</span>
        </a>
      `).join("") || `
        <div class="card muted">
          لا توجد طلبات مطالبة على بلاغاتك بعد.
        </div>
      `;

    } catch (err) {
      list.innerHTML = `
        <div class="card err">${esc(err.message)}</div>
      `;
    }
  }

  /* ---------- نموذج سؤال يدوي ---------- */

  function manualQuestionHtml(index) {
    return `
      <div class="card manual-question" style="margin:12px 0;">
        <h4>السؤال ${index}</h4>

        <label>نص السؤال</label>
        <input
          class="question-text"
          type="text"
          required
          maxlength="500"
          placeholder="مثلاً: ما لون غطاء الهاتف؟"
        >

        <label>نوع الإجابة</label>
        <select class="question-type">
          <option value="text">إجابة نصية</option>
          <option value="choice">اختيار من متعدد</option>
        </select>

        <div class="choice-fields" hidden>
          <label>الخيارات (افصلي بينها بفاصلة)</label>
          <input
            class="question-choices"
            type="text"
            placeholder="أسود، أبيض، أزرق"
          >
        </div>

        <label>الإجابة الصحيحة المرجعية</label>
        <input
          class="reference-answer"
          type="text"
          required
          maxlength="500"
          placeholder="الإجابة التي يعرفها صاحب الغرض"
        >

        <label style="display:flex; gap:8px; align-items:center;">
          <input class="question-required" type="checkbox" checked>
          سؤال مطلوب
        </label>
      </div>
    `;
  }

  /* ---------- إنشاء الاستبيان ---------- */

  function showVerificationCreator(container, claim) {
    const area = $(
      `[data-claim-area="${claim.claimRequestId}"]`,
      container
    );

    if (!area) return;

    area.innerHTML = `
      <div class="card" style="margin-top:12px;">
        <h3>إنشاء استبيان التحقق</h3>

        <p class="muted">
          أنشئ أسئلة تساعدك على التأكد من أن الغرض يخص صاحب المطالبة.
          لن تظهر الإجابات المرجعية للمطالِب.
        </p>

        <div class="actions-row">
          <button
            class="btn"
            type="button"
            data-generate-ai="${claim.claimRequestId}"
          >
            ✨ إنشاء بالذكاء الاصطناعي
          </button>

          <button
            class="btn line"
            type="button"
            data-manual-open="${claim.claimRequestId}"
          >
            ✏️ إنشاء يدوي
          </button>
        </div>

        <div data-manual-area></div>
        <div class="err" data-creator-error role="alert"></div>
      </div>
    `;
  }

  function showManualForm(area) {
    area.innerHTML = `
      <form data-manual-form>
        <h4>أسئلة التحقق</h4>

        <div data-question-list>
          ${manualQuestionHtml(1)}
        </div>

        <button
          class="btn line"
          type="button"
          data-add-question
        >
          + إضافة سؤال
        </button>

        <div class="actions-row" style="margin-top:12px;">
          <button class="btn" type="submit">
            إرسال الاستبيان
          </button>
        </div>
      </form>
    `;
  }

  /* ---------- بطاقة طلب المطالبة ---------- */

  function claimHtml(c) {
    const statusText =
      CLAIM_STATUS?.[c.status] ??
      (c.status === "accepted"
        ? "مقبول"
        : c.status === "rejected"
          ? "مرفوض"
          : "قيد المراجعة");

    let nextStep = "";

    
if (c.status === "pending") {

  // وصلت الإجابات: نعرض قرار صاحب البلاغ أولاً
  if (c.answers?.length > 0) {
    nextStep = `
      <div class="note">
        وصلت إجابات التحقق. راجعها جيداً ثم حدد صحة المطالبة.
      </div>

      <div class="actions-row">
        <button
          class="btn"
          type="button"
          data-claim-id="${c.id}"
          data-decision="accepted"
        >
          ✅ تأكيد صحة الإجابات وقبول المطالبة
        </button>

        <button
          class="btn line"
          type="button"
          data-claim-id="${c.id}"
          data-decision="rejected"
        >
          ❌ الإجابات غير صحيحة ورفض المطالبة
        </button>
      </div>
    `;

  } else if (!c.verification) {

    nextStep = `
      <p class="muted">
        لم يتم إرسال استبيان التحقق لهذا الطلب بعد.
      </p>

      <button
        class="btn"
        type="button"
        data-create-verification="${c.claimRequestId}"
      >
        📝 إنشاء استبيان التحقق
      </button>
    `;

  } else {

    nextStep = `
      <div class="note">
        تم إرسال استبيان التحقق، بانتظار إجابة صاحب المطالبة.
      </div>
    `;
  }
}
 else if (c.status === "accepted") {
      nextStep = `
        <div class="note">
          تمت الموافقة على المطالبة.
        </div>

        <button
          class="btn"
          type="button"
          data-chat="${c.id}"
        >
          💬 فتح المحادثة
        </button>
      `;
    } else {
      nextStep = `
        <div class="muted">
          تم رفض طلب المطالبة.
        </div>
      `;
    }

    const answersHtml = c.answers?.length
      ? `
        <details>
          <summary>عرض إجابات استبيان التحقق</summary>

          ${c.answers.map((a) => `
            <div class="q">
              <b>${esc(a.question || "السؤال")}</b>

              <div>
                ${esc(a.answer || "لم تتم الإجابة")}
              </div>

              ${
                a.imagePath
                  ? `<div class="muted">مسار الصورة: ${esc(a.imagePath)}</div>`
                  : ""
              }

            </div>
          `).join("")}
        </details>
      `
      : "";

    return `
      <div class="card claim-card"
     data-claim-card="${c.id}"
     style="margin:14px 0;">
        <div class="cinfo">
          <div class="ic">👤</div>

          <b class="grow">${esc(c.name)}</b>

          <span class="tag st ${c.status === "accepted" ? "solved" : ""}">
            ${esc(statusText)}
          </span>
        </div>

        <div class="q">
          <b>رسالة صاحب المطالبة:</b>
          <p>${esc(c.message || "لم يكتب رسالة.")}</p>
        </div>

        ${
          c.verification
            ? `
              <div class="muted">
                طريقة إنشاء الاستبيان:
                ${c.verification.generationMode === "ai" ? "الذكاء الاصطناعي" : "يدوي"}
              </div>
            `
            : ""
        }

        ${answersHtml}

        <div data-claim-area="${c.claimRequestId}">
          ${nextStep}
        </div>
      </div>
    `;
  }

  /* ---------- تفاصيل طلبات بلاغ محدد ---------- */

  async function renderReview(container, claimId) {
  container.innerHTML = `
    <div class="card muted">جارٍ تحميل إجابات التحقق…</div>
  `;

  try {
    // جلب قائمة المطالبات لمعرفة البلاغ المرتبط بالمطالبة
    const overview = await getClaimsOverview();

    let reportId = null;

    for (const row of overview) {
      const details = await getReportClaims(row.report.id);

      const claim = (details.claims || []).find(
        c => Number(c.id) === Number(claimId)
      );

      if (claim) {
        reportId = row.report.id;
        break;
      }
    }

    if (!reportId) {
      throw new Error("لم يتم العثور على طلب المطالبة.");
    }

    // فتح تفاصيل البلاغ وعرض إجابات المطالبة
    await renderDetails(container, reportId);

    const targetCard = container.querySelector(
      `[data-claim-card="${claimId}"]`
    );
    // إذا لم توجد أزرار قرار بعد، نبحث عن بطاقة المطالبة بمعرّفها
    if (!targetCard) {
      const details = await getReportClaims(reportId);
      const claim = (details.claims || []).find(
        c => Number(c.id) === Number(claimId)
      );

      if (!claim) {
        throw new Error("تعذر تحميل المطالبة المطلوبة.");
      }

      const area = container.querySelector(
        `[data-claim-area="${claim.claimRequestId}"]`
      );

      if (area) {
        area.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    const answers = targetCard.querySelector("details");

    if (answers) {
      answers.open = true;
      answers.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
    }

  } catch (err) {
    container.innerHTML = `
      <div class="card err">${esc(err.message)}</div>
      <a class="btn" href="#/claims">العودة إلى المطالبات</a>
    `;
  }
}

  async function renderDetails(container, reportId) {
    container.innerHTML = `
      <p class="muted">جارٍ تحميل طلبات المطالبة…</p>
    `;

    let data;

    async function reloadData() {
      data = await getReportClaims(reportId);
      return data;
    }

    try {
      await reloadData();
    } catch (err) {
      container.innerHTML = `
        <div class="card err">
          ${esc(err.message)}
          <a href="#/claims">العودة</a>
        </div>
      `;
      return;
    }

    let claims = data.claims || [];
    const report = data.report || {};

    function draw() {
      container.innerHTML = `
        <div class="page-box">
          <a href="#/claims" class="muted">
            → رجوع للقائمة
          </a>

          <h1>🙋 طلبات المطالبة بالملكية</h1>

          <div class="muted">
            ${esc(report.title || "بلاغ رقم " + reportId)}
          </div>

          ${
            claims.map(claimHtml).join("") ||
            `<p class="muted">لا توجد طلبات مطالبة بعد.</p>`
          }
        </div>
      `;
    }

    async function refresh() {
      await reloadData();
      claims = data.claims || [];
      draw();
    }

    // استخدام مستمع واحد لتجنب تكرار الأحداث عند إعادة الرسم
    container.onclick = async (e) => {
      const target = e.target;

      // فتح واجهة إنشاء الاستبيان
      const createBtn = target.closest("[data-create-verification]");

      if (createBtn) {
        const claimRequestId = Number(createBtn.dataset.createVerification);
        const claim = claims.find((c) => Number(c.claimRequestId) === claimRequestId);

        if (claim) showVerificationCreator(container, claim);
        return;
      }

      // فتح نموذج الأسئلة اليدوي
      const manualBtn = target.closest("[data-manual-open]");

      if (manualBtn) {
        const claimId = manualBtn.dataset.manualOpen;
        const area = $(
          `[data-claim-area="${claimId}"] [data-manual-area]`,
          container
        );

        if (area) showManualForm(area);
        return;
      }

      // إظهار أو إخفاء حقول الخيارات بحسب نوع السؤال
      const questionType = target.closest(".question-type");

      if (questionType) {
        const row = questionType.closest(".manual-question");
        const fields = $(".choice-fields", row);

        if (fields) {
          fields.hidden = questionType.value !== "choice";
        }
        return;
      }

      // إضافة سؤال يدوي جديد
      if (target.closest("[data-add-question]")) {
        const list = $("[data-question-list]", container);
        const count = list.querySelectorAll(".manual-question").length;

        list.insertAdjacentHTML(
          "beforeend",
          manualQuestionHtml(count + 1)
        );
        return;
      }

      // توليد الاستبيان بالذكاء الاصطناعي
      const aiBtn = target.closest("[data-generate-ai]");

      if (aiBtn) {
        const claimRequestId = Number(aiBtn.dataset.generateAi);
        const area = aiBtn.closest("[data-claim-area]");
        const errorBox = $("[data-creator-error]", area);

        aiBtn.disabled = true;
        aiBtn.textContent = "جارٍ توليد الأسئلة وحفظها…";

        try {
          const questions = await generateVerificationQuestions(claimRequestId);

          if (!Array.isArray(questions) || !questions.length) {
            throw new Error("لم يتم إنشاء أسئلة تحقق.");
          }

          await createVerificationForm(
            claimRequestId,
            "ai",
            questions
          );

          showToast("تم إنشاء استبيان التحقق وإرساله بنجاح.");
          await refresh();

        } catch (err) {
          if (errorBox) errorBox.textContent = err.message;
          aiBtn.disabled = false;
          aiBtn.textContent = "✨ إنشاء بالذكاء الاصطناعي";
        }

        return;
      }

      // قبول أو رفض المطالبة
     const decisionBtn = target.closest("[data-decision]");
if (decisionBtn) {
  const claimId = Number(decisionBtn.dataset.claimId);
  const decision = decisionBtn.dataset.decision;

  const claim = claims.find(
    (c) => Number(c.id) === claimId
  );

  if (!claim) return;

  if (!claim.canDecide) {
    showToast("يجب مراجعة إجابات التحقق أولاً.");
    return;
  }

  try {
    await decideClaim(reportId, claimId, decision);

    if (decision === "accepted") {
      showToast("تم قبول المطالبة. جارٍ تجهيز المحادثة...");

      // إعادة جلب بيانات المطالبة من الخادم
      const updatedData = await getReportClaims(reportId);

      const updatedClaim = (updatedData.claims || []).find(
        (c) => Number(c.id) === claimId
      );

      const conversationId = updatedClaim?.conversationId;

      if (conversationId) {
        navigate(`/chat/${conversationId}`);
      } else {
        showToast(
          "تم قبول المطالبة، لكن الخادم لم يُرجع معرّف المحادثة بعد."
        );
        await refresh();
      }

      return;
    }

    showToast("تم رفض المطالبة.");
    await refresh();

  } catch (err) {
    showToast(err.message || "حدث خطأ أثناء معالجة المطالبة.");
  }

}
      // فتح المحادثة بعد القبول
      const chatBtn = target.closest("[data-chat]");

      if (chatBtn) {
        const claimId = Number(chatBtn.dataset.chat);
        const claim = claims.find((c) => Number(c.id) === claimId);

        if (!claim || claim.status !== "accepted") {
          showToast("المحادثة متاحة بعد قبول المطالبة فقط.");
          return;
        }

        try {
          const conversation = claim.conversationId
            ? { id: claim.conversationId }
            : await openConversation(reportId, claim.name);

          if (!conversation?.id) {
            throw new Error("لم يتم العثور على معرّف المحادثة.");
          }

          navigate(`/chat/${conversation.id}`);

        } catch (err) {
          showToast(err.message);
        }
      }
    };

    // إرسال الاستبيان اليدوي
    container.onsubmit = async (e) => {
      const form = e.target.closest("[data-manual-form]");

      if (!form) return;

      e.preventDefault();

      const card = form.closest("[data-claim-area]");
      const claimRequestId = Number(card.dataset.claimArea);
      const errorBox = $("[data-creator-error]", card);
      const submitBtn = form.querySelector('[type="submit"]');

      const rows = [
        ...form.querySelectorAll(".manual-question"),
      ];

      const questions = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];

        const questionText = $(".question-text", row).value.trim();
        const answerType = $(".question-type", row).value;
        const referenceAnswer = $(".reference-answer", row).value.trim();

        const choicesText = $(".question-choices", row).value.trim();

        if (!questionText) {
          errorBox.textContent =
            `يرجى كتابة نص السؤال ${i + 1}.`;
          return;
        }

        const choices = answerType === "choice"
          ? choicesText.split(",").map((x) => x.trim()).filter(Boolean)
          : null;

        if (answerType === "choice" && (!choices || choices.length < 2)) {
          errorBox.textContent =
            `أضيفي خيارين على الأقل للسؤال ${i + 1}.`;
          return;
        }

        questions.push({
          question_text: questionText,
          answer_type: answerType,
          choices,
          reference_answer: referenceAnswer || null,
          is_required: $(".question-required", row).checked,
          display_order: i + 1,
        });
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "جارٍ إرسال الاستبيان…";
      errorBox.textContent = "";

      try {
        await createVerificationForm(
          claimRequestId,
          "manual",
          questions
        );

        showToast("تم إنشاء الاستبيان وإرساله بنجاح.");
        await refresh();

      } catch (err) {
        errorBox.textContent = err.message;
        submitBtn.disabled = false;
        submitBtn.textContent = "إرسال الاستبيان";
      }
    };

    draw();
  }

  (App.views = App.views || {}).claims = {
    title,
    render,
  };

})(window.App = window.App || {});
