// chat-service.js — المحادثات (الصفحة 16، المجموعة 5)
// مسارات Swagger المستعملة:
//   GET  /messages/{conversation_id}/all     رسائل محادثة
//   POST /messages/{conversation_id}/store   إرسال رسالة
// الباك اند لا يملك "قائمة محادثات" ولا "فتح محادثة": رقم المحادثة (conversation_id) يأتي من
// طلب المطالبة بعد قبوله، لذلك تُبنى القائمة من طلبات المطالبة المقبولة.
(function (App) {
"use strict";

const { CONFIG, api, getSession } = App;
const mock = App.mocks.chat;

const pick = (o, ...keys) => { for (const k of keys) if (o?.[k] != null) return o[k]; return undefined; };
const myId = () => getSession()?.user?.id;

/** رسالة الباك اند → { id, mine, text } */
const normMessage = (m) => ({
  id: pick(m, "id", "message_id"),
  mine: m.is_mine ?? m.mine ?? (pick(m, "sender_id", "user_id") != null && String(pick(m, "sender_id", "user_id")) === String(myId())),
  text: pick(m, "content", "message", "text", "body") ?? "",
});

/** [{ id, reportId, reportTitle, withName, lastMessage }] */
async function getConversations() {
  if (CONFIG.USE_MOCKS) return mock.list();

  await App.getClaimsOverview();

  const all = [...App.claimsCache.values()];

  return all
    .filter((c) => c.conversationId)
    .map((c) => ({
      id: c.conversationId,
      reportId: c.itemId,
      reportTitle: c.reportTitle,
      withName: c.name,
      lastMessage: c.latestMessage || "",
      latestMessageAt: c.latestMessageAt || null,
    }));
}

/** { id, reportTitle, withName, messages: [{ id, mine, text }] } */
async function getConversation(id) {
  if (CONFIG.USE_MOCKS) return mock.get(id);

  const d = App.unwrapData(
    await api.get(`/api/v1/messages/${id}/all`)
  );

  const list = Array.isArray(d)
    ? d
    : pick(d, "messages", "items") ?? [];

  const known = [...App.claimsCache.values()].find(
    (c) => String(c.conversationId) === String(id)
  );

  return {
    id,

    reportTitle:
      pick(d, "item_title", "report_title") ??
      known?.reportTitle ??
      "",

    withName:
      pick(d, "other_user_name", "with_name") ??
      known?.name ??
      "",

    lastMessage:
      known?.latestMessage ??
      "",

    latestMessageAt:
      known?.latestMessageAt ??
      null,

    messages: list.map(normMessage),
  };
}

const sendMessage = (id, text) =>
  CONFIG.USE_MOCKS
    ? mock.send(id, text)
    : api.post(
        `/api/v1/messages/${id}/store`,
        { body: text }
      );
/** يُرجع محادثة قائمة (رقمها يأتي من طلب المطالبة المقبول): { id } */
async function openConversation(reportId, withName = "") {
  if (CONFIG.USE_MOCKS) return mock.open(reportId, withName);
  const c = [...App.claimsCache.values()].find((x) =>
    String(x.itemId) === String(reportId) && x.name === withName && x.conversationId);
  if (!c) throw new App.ApiError("لا توجد محادثة لهذا الطلب بعد.");
  return { id: c.conversationId };
}

Object.assign(App, { getConversations, getConversation, sendMessage, openConversation });
})(window.App = window.App || {});
