
// chat.js — 16: مركز التواصل (قائمة المحادثات + المحادثة)
(function (App) {
"use strict";

const { $, esc } = App;
const { showToast } = App;
const { getConversations, getConversation, sendMessage } = App;

const title = "مركز التواصل";

function render(container, params) {
  return params.id
    ? renderConversation(container, params.id)
    : renderList(container);
}

/* ---------- تصميم كرت المحادثة ---------- */
function conversationCard(c) {
  const name = c.withName || "مستخدم";
  const reportTitle = c.reportTitle || "بلاغ بدون عنوان";
  const lastMessage = c.lastMessage || "ابدأ المحادثة…";
  const id = encodeURIComponent(c.id);

  return `
    <a class="card claim-row conversation-card"
       href="#/chat/${id}"
       aria-label="فتح محادثة ${esc(name)} حول ${esc(reportTitle)}">

      <div class="ic conversation-icon">💬</div>

      <div class="grow conversation-content">

        <div class="conversation-top">
          <b class="conversation-name">${esc(name)}</b>
          <span class="conversation-number">
            محادثة #${esc(c.id)}
          </span>
        </div>

        <div class="conversation-report">
          <span>📦</span>
          <span>البلاغ: ${esc(reportTitle)}</span>
        </div>

        <div class="conversation-last">
          <span>💬</span>
          <span class="clip">${esc(lastMessage)}</span>
        </div>

        <div class="conversation-footer">
          <span>اضغط لفتح المحادثة</span>
          <span>←</span>
        </div>

      </div>
    </a>
  `;
}

/* ---------- القائمة ---------- */
async function renderList(container) {
  container.innerHTML = `
    <h2 class="page-title">💬 المحادثات</h2>
    <p class="muted">جميع محادثاتك المتعلقة ببلاغات المفقودات والموجودات.</p>
    <div id="list">
      <p class="muted">جارٍ التحميل…</p>
    </div>
  `;

  const list = $("#list", container);

  try {
    const items = await getConversations();

    list.innerHTML = items.length
      ? `<div class="conversation-list">
          ${items.map(conversationCard).join("")}
        </div>`
      : `
        <div class="card muted">
          <div style="font-size: 32px; text-align: center;">💬</div>
          <h3 style="text-align: center;">لا توجد محادثات بعد</h3>
          <p style="text-align: center;">
            تبدأ المحادثة بعد قبول طلب المطالبة بالملكية.
          </p>
        </div>
      `;

  } catch (err) {
    list.innerHTML = `
      <div class="card err">${esc(err.message)}</div>
    `;
  }
}

/* ---------- المحادثة ---------- */
async function renderConversation(container, id) {
  container.innerHTML = `<p class="muted">جارٍ التحميل…</p>`;

  let conversation;

  try {
    conversation = await getConversation(id);
  } catch (err) {
    container.innerHTML = `
      <div class="card err">
        ${esc(err.message)}
        <a href="#/chat">العودة</a>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="page-box">
      <a href="#/chat" class="muted">→ كل المحادثات</a>

      <h1>💬 مركز التواصل</h1>

      <div class="muted">
        محادثة حول:
        <b>${esc(conversation.reportTitle || "بلاغ بدون عنوان")}</b>
        · مع
        <b>${esc(conversation.withName || "مستخدم")}</b>
      </div>

      <div class="chat" id="messages" aria-live="polite"></div>

      <form id="chat-form" class="chat-form">
        <input
          name="text"
          placeholder="اكتب رسالتك…"
          autocomplete="off"
        >
        <button class="btn" type="submit">إرسال</button>
      </form>
    </div>
  `;

  const box = $("#messages", container);
  const form = $("#chat-form", container);

  let alive = true;
  let replyTimer;

  function draw(messages) {
    box.innerHTML = messages.map((m) => `
      <div class="m${m.mine ? " me" : ""}">
        ${esc(m.text)}
      </div>
    `).join("") || `
      <p class="muted">لا توجد رسائل بعد.</p>
    `;

    box.scrollTop = box.scrollHeight;
  }

  async function refresh() {
    try {
      draw((await getConversation(id)).messages);
    } catch {
      // تجاهل أخطاء التحديث الصامت
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const text = form.text.value.trim();
    if (!text) return;

    form.text.value = "";

    try {
      await sendMessage(id, text);
      await refresh();

      clearTimeout(replyTimer);

      replyTimer = setTimeout(() => {
        if (alive) refresh();
      }, 1500);

    } catch (err) {
      showToast(err.message);
    }
  });

  draw(conversation.messages);

  return () => {
    alive = false;
    clearTimeout(replyTimer);
  };
}

(App.views = App.views || {}).chat = { title, render };

})(window.App = window.App || {});
