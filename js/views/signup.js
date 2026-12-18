// signup.js — 01: إنشاء حساب جديد
// الخطوة 1 هنا (POST /auth/register) ثم ننتقل إلى #/verify-email لإدخال الرمز المرسل للبريد.
(function (App) {
"use strict";

const { $, navigate, isEmail, isSyrianPhone } = App;
const { showToast, setBusy } = App;
const { signUp } = App;

const title = "إنشاء حساب جديد";

function render(container) {
  container.innerHTML = `
    <div class="auth-box wide">
      <h1>إنشاء حساب جديد</h1>
      <div class="muted">انضم إلى المجتمع وساعد في إعادة الأمانات</div>
      <form id="signup-form" novalidate>
        <div class="row">
          <div><label for="firstName">الاسم الأول</label><input id="firstName" name="firstName" autocomplete="given-name"></div>
          <div><label for="lastName">الكنية</label><input id="lastName" name="lastName" autocomplete="family-name"></div>
        </div>
        <label for="email">البريد الإلكتروني</label>
        <input id="email" name="email" class="ltr" type="email" autocomplete="email" placeholder="name@mail.com">
        <div class="muted">سنرسل رمز تفعيل مكوّناً من 6 أرقام إلى هذا البريد.</div>
        <label for="phone">رقم الهاتف <span class="muted">(اختياري)</span></label>
        <input id="phone" name="phone" class="ltr" type="tel" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXX">
        <div class="row">
          <div><label for="password">كلمة المرور</label><input id="password" name="password" type="password" autocomplete="new-password"></div>
          <div><label for="confirm">تأكيد كلمة المرور</label><input id="confirm" name="confirm" type="password" autocomplete="new-password"></div>
        </div>
        <div class="err" id="signup-error" role="alert"></div>
        <button class="btn full" type="submit">إنشاء الحساب</button>
      </form>
      <div class="auth-alt">لديك حساب؟ <a href="#/login">تسجيل الدخول</a></div>
    </div>`;

  const form = $("#signup-form", container);
  const error = $("#signup-error", container);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    Object.keys(d).forEach((k) => { if (k !== "password" && k !== "confirm") d[k] = String(d[k]).trim(); });

    const problem = validate(d);
    if (problem) { error.textContent = problem; return; }
    error.textContent = "";

    const done = setBusy($("button[type=submit]", form), "جارٍ إنشاء الحساب…");
    try {
      await signUp({
        fullName: `${d.firstName} ${d.lastName}`,
        email: d.email,
        password: d.password,
        phone: d.phone,
      });
      // نحتفظ بالبيانات في الذاكرة فقط لنسجّل الدخول تلقائياً بعد التفعيل
      App.pendingSignup = { email: d.email, password: d.password };
      showToast("أرسلنا رمز التفعيل إلى بريدك الإلكتروني");
      navigate("/verify-email");
    } catch (err) {
      error.textContent = err.message;
      done();
    }
  });
}


function validate(d) {
  if (!d.firstName || !d.lastName || !d.email || !d.password)
    return "يرجى تعبئة جميع الحقول المطلوبة.";

  if (`${d.firstName} ${d.lastName}`.length < 2)
    return "الاسم قصير جداً.";

  if (!isEmail(d.email))
    return "البريد الإلكتروني غير صالح.";

  if (d.phone && !isSyrianPhone(d.phone))
    return "رقم الهاتف يجب أن يكون بالشكل 09XXXXXXXX.";

  if (d.password.length < 8)
    return "كلمة المرور يجب ألا تقل عن ٨ أحرف.";

  if (d.password.length > 72)
    return "كلمة المرور يجب ألا تزيد عن ٧٢ حرفاً.";

  // يجب أن تحتوي كلمة المرور على حرف واحد على الأقل
  if (!/[\p{L}]/u.test(d.password))
    return "يجب أن تحتوي كلمة المرور على حرف واحد على الأقل.";

  if (d.password !== d.confirm)
    return "كلمتا المرور غير متطابقتين.";

  return "";
}


(App.views = App.views || {}).signup = { title, render };
})(window.App = window.App || {});
