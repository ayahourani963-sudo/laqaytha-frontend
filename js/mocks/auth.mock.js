// auth.mock.js — بيانات وهمية للمصادقة (تُستعمل فقط عند USE_MOCKS = true)
(function (App) {
"use strict";

const { mockResponse } = App;

const session = (user) => ({ token: "mock-token", refreshToken: "mock-refresh", user });

function signUp({ fullName, email, phone }) {
  return mockResponse(session({
    id: 1, full_name: fullName, firstName: fullName.split(/\s+/)[0], email, phone,
  }));
}

const verifyEmail = () => mockResponse({ ok: true });
const resendOtp = () => mockResponse({ ok: true });

function logIn({ email }) {
  return mockResponse(session({
    id: 1, full_name: "مستخدم تجريبي", firstName: "مستخدم", email,
  }));
}

(App.mocks = App.mocks || {}).auth = { signUp, verifyEmail, resendOtp, logIn };
})(window.App = window.App || {});
