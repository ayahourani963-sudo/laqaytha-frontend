// notifications-service.js — جلب الإشعارات وتعليمها كمقروءة
// Back-end: GET /api/v1/notifications · GET .../unread-count
//           PATCH .../{id}/read · PATCH .../read-all
(function (App) {
"use strict";

const { CONFIG, emit, api, unwrapData } = App;
const BASE = "/api/v1/notifications";
const mock = App.mocks.notifications;

/* ---------- تحويل شكل الـ Back-end إلى شكل الواجهة ---------- */

/** الـ Back-end لا يفلتر حسب النوع، فنُصنّف هنا (match | comment | msg | verify | other) */


function normalizeType(n) {
  const type = String(n.type ?? "").toLowerCase();
  const target = `${type} ${String(n.notifiable_type ?? "").toLowerCase()}`;

  if (type === "new_message") return "msg";

  if (isVerificationReady(n) || isVerificationReview(n)) {
    return "verify";
  }

  if (/verif|question/.test(target)) return "verify";
  if (/match/.test(target)) return "match";
  if (/comment/.test(target)) return "comment";
  if (/message|msg|chat|conversation/.test(target)) return "msg";

  return "other";
}



function isVerificationReady(n) {
  return String(n.title || "").trim() ===
    "New verification form waiting for your answer";
}

function isVerificationReview(n) {
  return String(n.title || "").trim() ===
    "Verification answers ready for review";
}

function isClaimApproved(n) {
  return (
    String(n.title || "").trim() === "Claim Approved" &&
    String(n.notifiable_type || "").toLowerCase() === "claim"
  );
}

/** "قبل ٥ دقائق" — الـ Back-end يرسل تاريخاً بدون منطقة زمنية أحياناً (UTC) */
function timeAgo(iso) {
  if (!iso) return "";
  const date = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(iso) ? iso : iso + "Z");
  if (isNaN(date)) return "";
  const sec = Math.max(0, (Date.now() - date) / 1000);
  const min = Math.floor(sec / 60), hour = Math.floor(min / 60), day = Math.floor(hour / 24);
  if (sec < 60) return "الآن";
  if (min < 60) return `قبل ${min} دقيقة`;
  if (hour < 24) return `قبل ${hour} ساعة`;
  if (day < 2) return "أمس";
  if (day < 30) return `قبل ${day} يوم`;
  return date.toLocaleDateString("ar");
}


function translateNotification(n, type) {
  const title = String(n.title || "").trim();
  const body = String(n.body || "").trim();

  if (title === "Potential match found") {
    return {
      title: "تم العثور على تطابق محتمل",
      text: "يوجد تطابق محتمل لأحد بلاغاتك.",
    };
  }

  if (String(n.type || "").toLowerCase() === "new_message") {
    return {
      title: "رسالة جديدة",
      text: "لديك رسالة جديدة في إحدى محادثاتك.",
    };
  }

  if (title === "New verification form waiting for your answer") {
    return {
      title: "استبيان التحقق جاهز",
      text: "أعدّ صاحب البلاغ أسئلة للتحقق من ملكيتك للغرض. يرجى الإجابة عنها للمتابعة.",
    };
  }

  if (title === "Verification answers ready for review") {
    return {
      title: "وصلت إجابات التحقق",
      text: "أرسل صاحب المطالبة إجاباته عن أسئلة التحقق. يرجى مراجعتها لاتخاذ القرار بشأن طلب الملكية.",
    };
  }

   if (title === "New Claim Request") {
     return {
      title: "طلب مطالبة ملكية جديد",
      text: "تلقيت طلب مطالبة جديداً بملكية الغرض المنشور في بلاغك عن غرض تم العثور عليه.",
    };
  }

if (title === "Claim Approved") {
  return {
    title: "تمت الموافقة على طلب الملكية",
    text: "تمت الموافقة على طلبك، وتم فتح قناة تواصل بينك وبين صاحب البلاغ.",
  };
}


  return { title, text: body };
}


function toNotification(n) {
  const type = normalizeType(n);
  const translated = translateNotification(n, type);

  const ready = isVerificationReady(n);
  const review = isVerificationReview(n);
  const approved = isClaimApproved(n);

  return {
  id: n.id,
  type,
  title: translated.title,
  text: translated.text,
  time: timeAgo(n.created_at),
  unread: !n.is_read,
  verifyId: ready
    ? n.notifiable_id ?? n.claim_request_id
    : undefined,
  reviewAnswers: review,

  claimApproved: approved,
  claimId: (review || approved)
    ? n.notifiable_id
    : undefined,

  conversationId:
    String(n.type || "").toLowerCase() === "new_message"
      ? n.notifiable_id
      : undefined,

  conversationIdApproved: approved
    ? n.conversation_id
    : String(n.type || "").toLowerCase() === "new_message"
      ? n.notifiable_id
      : undefined,
  };
}


/* ---------- الدوال العامة ---------- */

/** type: "all" | "match" | "comment" | "msg" — التصفية في الواجهة (آخر 100 إشعار) */
async function getNotifications(type = "all") {
  if (CONFIG.USE_MOCKS) return mock.list(type);
  const data = unwrapData(await api.get(`${BASE}?page=1&page_size=100`));
  const items = data.items.map(toNotification);
  return type === "all" ? items : items.filter((n) => n.type === type);
}

function markAsRead(id) {
  return CONFIG.USE_MOCKS ? mock.markRead(id) : api.patch(`${BASE}/${encodeURIComponent(id)}/read`);
}

function markAllAsRead() {
  return CONFIG.USE_MOCKS ? mock.markAllRead() : api.patch(`${BASE}/read-all`);
}

function getUnreadCount() {
  return CONFIG.USE_MOCKS
    ? mock.unreadCount()
    : api.get(`${BASE}/unread-count`).then((r) => unwrapData(r).unread_count);
}

/** يحدّث العدّاد الظاهر في الـ header */
async function refreshUnreadBadge() {
  try { emit("notifications:unread", { count: await getUnreadCount() }); } catch { /* تجاهل */ }
}

Object.assign(App, { getNotifications, markAsRead, markAllAsRead, getUnreadCount, refreshUnreadBadge });
})(window.App = window.App || {});
