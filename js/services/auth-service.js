// auth-service.js — إنشاء الحساب وتفعيل البريد وتسجيل الدخول
// Back-end: POST /api/v1/auth/register · verify-email · resend-otp · login · logout
(function (App) {
"use strict";

const { CONFIG, api, unwrapData } = App;
const AUTH = "/api/v1/auth";
const mock = App.mocks.auth;

/** الـ Back-end يرسل full_name؛ الواجهة (header) تعرض الاسم الأول */
const toUser = (u) => ({
  ...u,
  firstName: String(u.full_name ?? "").trim().split(/\s+/)[0] || u.full_name || "",
});

/** AuthResponse → شكل الجلسة المحفوظة { token, refreshToken, user } */
const toSession = (d) => ({
  token: d.access_token,
  refreshToken: d.refresh_token,
  user: toUser(d.user),
});

/** data: { fullName, email, password, phone? } — يُنشئ الحساب ويُرسل رمز التفعيل للبريد */
function signUp({ fullName, email, password, phone }) {
  if (CONFIG.USE_MOCKS) return mock.signUp({ fullName, email, password, phone });
  const payload = { full_name: fullName, email, password };
  if (phone) payload.phone = phone;
  return api.post(`${AUTH}/register`, payload, { auth: false }).then((r) => toSession(unwrapData(r)));
}

/** رمز مكوّن من 6 أرقام وصل للبريد */
function verifyEmail({ email, code }) {
  return CONFIG.USE_MOCKS
    ? mock.verifyEmail({ email, code })
    : api.post(`${AUTH}/verify-email`, { email, code }, { auth: false });
}

function resendOtp(email) {
  return CONFIG.USE_MOCKS
    ? mock.resendOtp(email)
    : api.post(`${AUTH}/resend-otp`, { email }, { auth: false });
}

/** credentials: { email, password } */
function logIn({ email, password }) {
  return CONFIG.USE_MOCKS
    ? mock.logIn({ email, password })
    : api.post(`${AUTH}/login`, { email, password }, { auth: false }).then((r) => toSession(unwrapData(r)));
}

/** إبطال الجلسة في الخادم (يُستدعى قبل clearSession؛ الفشل غير مهم) */
function logOut() {
  if (CONFIG.USE_MOCKS) return Promise.resolve();
  const refreshToken = App.getSession()?.refreshToken;
  return api.post(`${AUTH}/logout`, refreshToken ? { refresh_token: refreshToken } : {}).catch(() => {});
}

Object.assign(App, { signUp, verifyEmail, resendOtp, logIn, logOut });
})(window.App = window.App || {});
