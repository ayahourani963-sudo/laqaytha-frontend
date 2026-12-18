// verify-email.js — تفعيل البريد برمز OTP (الخطوة الثانية بعد إنشاء الحساب)
// Back-end: POST /auth/verify-email · POST /auth/resend-otp
(function (App) {
"use strict";

const { $, esc, navigate, setSession, isEmail } = App;
const { showToast, setBusy } = App;
const { verifyEmail, resendOtp, logIn } = App;

const title = "تفعيل البريد الإلكتروني";
const RESEND_COOLDOWN_S = 60;

function render(container) {
  const pending = App.pendingSignup;

  container.innerHTML = `
    <div class="auth-box">
      <h1>تفعيل البريد الإلكتروني</h1>
      <div class="muted">أدخل الرمز المكوّن من 6 أرقام الذي أرسلناه إلى بريدك.</div>
      <form id="verify-form" novalidate>
        <label for="email">البريد الإلكتروني</label>
        <input id="email" name="email" class="ltr" type="email" autocomplete="email" value="${esc(pending?.email ?? "")}">
        <label for="code">رمز التفعيل</label>
        <input id="code" name="code" class="ltr" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000">
        <div class="err" id="verify-error" role="alert"></div>
        <button class="btn full" type="submit">تفعيل</button>
      </form>
      <div class="auth-alt">
        لم يصلك الرمز؟ <button type="button" class="link" id="resend">إعادة الإرسال</button>
      </div>
      <div class="auth-alt"><a href="#/login">العودة لتسجيل الدخول</a></div>
    </div>`;

  const form = $("#verify-form", container);
  const error = $("#verify-error", container);
  const resend = $("#resend", container);
  let timer;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("#email", form).value.trim();
    const code = $("#code", form).value.trim();
    if (!isEmail(email)) { error.textContent = "أدخل بريداً إلكترونياً صالحاً."; return; }
    if (!/^\d{6}$/.test(code)) { error.textContent = "الرمز يجب أن يتكوّن من 6 أرقام."; return; }
    error.textContent = "";

    const done = setBusy($("button[type=submit]", form), "جارٍ التفعيل…");
    try {
      await verifyEmail({ email, code });
      await finish(email);
    } catch (err) {
      error.textContent = err.message;
      done();
    }
  });

  /** بعد التفعيل: دخول تلقائي إن توفّرت بيانات التسجيل، وإلا نحوّل لصفحة الدخول */
  async function finish(email) {
    const p = App.pendingSignup;
    App.pendingSignup = null;
    if (p && p.email === email) {
      try {
        setSession(await logIn({ email, password: p.password }));
        showToast("تم تفعيل حسابك 🎉");
        return navigate("/notifications");
      } catch { /* نكمل لصفحة الدخول */ }
    }
    showToast("تم تفعيل حسابك، سجّل الدخول للمتابعة");
    navigate("/reports");
  }

  resend.addEventListener("click", async () => {
    const email = $("#email", form).value.trim();
    if (!isEmail(email)) { error.textContent = "أدخل بريدك الإلكتروني أولاً."; return; }
    error.textContent = "";
    resend.disabled = true;
    try {
      await resendOtp(email);
      showToast("أُعيد إرسال الرمز");
      let left = RESEND_COOLDOWN_S;
      timer = setInterval(() => {
        resend.textContent = `إعادة الإرسال (${--left})`;
        if (left <= 0) { clearInterval(timer); resend.textContent = "إعادة الإرسال"; resend.disabled = false; }
      }, 1000);
    } catch (err) {
      error.textContent = err.message;
      resend.disabled = false;
    }
  });

  return () => clearInterval(timer);
}

(App.views = App.views || {}).verifyEmail = { title, render };
})(window.App = window.App || {});
