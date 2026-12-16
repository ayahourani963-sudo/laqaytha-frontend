// login.js — 02: تسجيل الدخول (POST /auth/login)
(function (App) {
"use strict";

const { $, navigate, setSession, isEmail } = App;
const { showToast, setBusy } = App;
const { logIn } = App;

const title = "تسجيل الدخول";

function render(container) {
  container.innerHTML = `
    <div class="auth-box">
      <h1>تسجيل الدخول</h1>
      <div class="muted">أهلاً بعودتك</div>
      <form id="login-form" novalidate>
        <label for="email">البريد الإلكتروني</label>
        <input id="email" name="email" class="ltr" type="email" autocomplete="username" placeholder="name@mail.com">
        <label for="password">كلمة المرور</label>
        <input id="password" name="password" type="password" autocomplete="current-password">
        <div class="err" id="login-error" role="alert"></div>
        <button class="btn full" type="submit">دخول</button>
      </form>
      <div class="auth-alt">ليس لديك حساب؟ <a href="#/signup">إنشاء حساب جديد</a></div>
      <div class="auth-alt">لم تفعّل بريدك بعد؟ <a href="#/verify-email">أدخل رمز التفعيل</a></div>
    </div>`;

  const form = $("#login-form", container);
  const error = $("#login-error", container);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("#email", form).value.trim();
    const password = $("#password", form).value;
    if (!email || !password) { error.textContent = "أدخل بيانات الدخول كاملة."; return; }
    if (!isEmail(email)) { error.textContent = "البريد الإلكتروني غير صالح."; return; }
    error.textContent = "";

    const done = setBusy($("button[type=submit]", form), "جارٍ الدخول…");
    try {
      setSession(await logIn({ email, password }));
      showToast("أهلاً بعودتك");
      navigate("/notifications");
    } catch (err) {
      error.textContent = err.message;
      done();
    }
  });
}

(App.views = App.views || {}).login = { title, render };
})(window.App = window.App || {});
