// notifications.js — 03: الإشعارات (تعليقات، رسائل، مطابقات)
(function (App) {
"use strict";

const { $, $$, esc, NOTIFICATION_TYPES, showToast } = App;
const { getNotifications, markAsRead, markAllAsRead, refreshUnreadBadge, } = App;

const title = "الإشعارات";

async function render(container) {
  let filter = "all";

  container.innerHTML = `
    <h2 class="page-title">🔔 الإشعارات</h2>
    <div class="tabs" id="tabs">
      <button class="on" data-filter="all">الكل</button>
      ${Object.entries(NOTIFICATION_TYPES)
        .map(([key, t]) => `<button data-filter="${key}">${t.label}</button>`).join("")}
      <button class="push-end" data-read-all>تعليم الكل كمقروء</button>
    </div>
    <div id="list" aria-live="polite"></div>`;

  const list = $("#list", container);

  async function load() {
    list.innerHTML = `<div class="card muted">جارٍ التحميل… (قد يستغرق أول طلب بعض الوقت)</div>`;
    try {
      const items = await getNotifications(filter);
      list.innerHTML = items.length ? items.map(itemHtml).join("") : `<div class="card muted">لا توجد إشعارات.</div>`;
    } catch (err) {
      list.innerHTML = `<div class="card err">${esc(err.message)}</div>`;
    }
  }

  async function refresh() { await load(); refreshUnreadBadge(); }

  container.addEventListener("click", async (e) => {
    const tab = e.target.closest("[data-filter]");
    if (tab) {
      filter = tab.dataset.filter;
      $$("[data-filter]", container).forEach((b) => b.classList.toggle("on", b === tab));
      return load();
    }
    if (e.target.closest("[data-read-all]")) {
      try { await markAllAsRead(); } catch (err) { showToast(err.message); }
      return refresh();
    }
    // الضغط على أي إشعار غير مقروء (أو على زر التحقق داخله) يعلّمه كمقروء
    const card = e.target.closest(".nt.unread[data-id]");
    if (card) {
      card.classList.remove("unread");
      markAsRead(Number(card.dataset.id)).then(refreshUnreadBadge).catch(() => card.classList.add("unread"));
    }
  });

  await load();
}

function itemHtml(n) {
  const type = NOTIFICATION_TYPES[n.type] ?? { icon: n.type === "verify" ? "📝" : "🔔" };
  // إشعار طلب التحقق ينقل المستخدم لصفحة الإجابة عن الأسئلة (04)
  
const action = n.verifyId
  ? `<a class="btn small"
       href="#/verification/${encodeURIComponent(n.verifyId)}">
       أجب عن أسئلة التحقق
     </a>`

  : n.reviewAnswers
    ? `<a class="btn small"
         href="#/claims/review/${encodeURIComponent(n.claimId)}">
         مراجعة إجابات التحقق
       </a>`

  : n.claimApproved && n.conversationId
  ? `<a class="btn small" href="#/chat/${encodeURIComponent(n.conversationId)}">💬 فتح المحادثة</a>`
  : n.conversationId
    ? `<a class="btn small" href="#/chat/${encodeURIComponent(n.conversationId)}">💬 فتح المحادثة</a>`
    : "";
  return `
    <div class="nt ${n.unread ? "unread" : ""}" data-id="${esc(n.id)}">
      <div class="ic">${type.icon}</div>
      <div class="body">
        <h4>${esc(n.title)}</h4>
        <div>${esc(n.text)}</div>
        <div class="muted">${esc(n.time)}</div>
        ${action}
      </div>
    </div>`;
}

(App.views = App.views || {}).notifications = { title, render };
})(window.App = window.App || {});
