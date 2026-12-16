// api.js — طبقة HTTP المشتركة (كل الخدمات تمرّ من هنا)
// الـ Back-end (FastAPI) يلفّ كل ردّ بالشكل { success, message, data }
// الدوال هنا تُرجع الردّ كاملاً؛ استعمل unwrapData(response) لأخذ data.
// المسارات كاملة (مثل /api/v1/auth/login) والـ base في CONFIG.API_BASE_URL.
(function (App) {
"use strict";

const { CONFIG } = App;
const { getSession, setSession, clearSession, navigate } = App;

class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const STATUS_MESSAGES = {
  401: "بيانات الدخول غير صحيحة أو انتهت الجلسة.",
  403: "ليس لديك صلاحية لهذا الإجراء.",
  404: "العنصر المطلوب غير موجود.",
  409: "هذا الإجراء تمّ مسبقاً أو يتعارض مع حالة حالية.",
  422: "البيانات المُدخلة غير صالحة.",
};

/** يستخرج رسالة مفهومة من أشكال الأخطاء المختلفة (detail / message / errors) */
function extractMessage(data, status) {
  const detail = data?.detail;
  if (Array.isArray(detail) && detail.length) {
    return detail.map((d) => d?.msg || String(d)).join(" · ");
  }
  if (typeof detail === "string" && detail) return detail;
  if (typeof data?.message === "string" && data.message) return data.message;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((e) => e?.message || e?.msg || JSON.stringify(e)).join(" · ");
  }
  if (status >= 500) return "خطأ في الخادم، حاول لاحقاً.";
  return STATUS_MESSAGES[status] || "حدث خطأ غير متوقع.";
}

async function rawFetch(method, path, body, token) {
  const headers = { Accept: "application/json" };
  let payload;
  if (body instanceof FormData) {
    payload = body;                       // المتصفح يضبط Content-Type (multipart) بنفسه
  } else if (body !== undefined && body !== null) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);
  try {
    return await fetch(CONFIG.API_BASE_URL + path, {
      method, headers, signal: controller.signal, body: payload,
    });
  } catch (err) {
    throw new ApiError(err.name === "AbortError"
      ? "انتهت مهلة الاتصال. قد يكون الخادم يستيقظ، حاول مجدداً بعد قليل."
      : "تعذّر الاتصال بالخادم. تحقق من الاتصال وحاول مجدداً.");
  } finally {
    clearTimeout(timer);
  }
}

/* تجديد التوكن: طلب واحد فقط حتى لو فشلت عدّة طلبات معاً */
let refreshing = null;
function refreshSession() {
  const session = getSession();
  if (!session?.refreshToken) return Promise.resolve(false);
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await rawFetch("POST", "/api/v1/auth/refresh", { refresh_token: session.refreshToken });
        if (!res.ok) return false;
        const d = (await res.json().catch(() => null))?.data;
        if (!d?.access_token) return false;
        setSession({ ...session, token: d.access_token, refreshToken: d.refresh_token ?? session.refreshToken });
        return true;
      } catch { return false; } finally { refreshing = null; }
    })();
  }
  return refreshing;
}

/** يفكّ غلاف { success, message, data } ويُرجع data */
const unwrapData = (response) =>
  response && typeof response === "object" && "data" in response ? response.data : response;

/** opts.auth = false للطلبات العامة (تسجيل، دخول، تفعيل) */
async function request(method, path, body, { auth = true } = {}) {
  const session = getSession();
  let res = await rawFetch(method, path, body, auth ? session?.token : null);

  if (res.status === 401 && auth && session?.refreshToken && await refreshSession()) {
    res = await rawFetch(method, path, body, getSession()?.token);
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && auth && session) { clearSession(); navigate("/login"); }
    throw new ApiError(extractMessage(data, res.status), res.status);
  }
  return data;
}

const api = {
  get: (path, opts) => request("GET", path, undefined, opts),
  post: (path, body, opts) => request("POST", path, body, opts),
  put: (path, body, opts) => request("PUT", path, body, opts),
  patch: (path, body, opts) => request("PATCH", path, body, opts),
  delete: (path, opts) => request("DELETE", path, undefined, opts),
};

/** يحاكي ردّ الخادم في وضع mocks (يُستعمل من js/mocks فقط) */
const mockResponse = (data) =>
  new Promise((resolve) =>
    setTimeout(() => resolve(structuredClone(data)), CONFIG.MOCK_DELAY_MS));

/** يحاكي خطأ من الخادم في وضع mocks */
const mockError = (message, status = 400) =>
  new Promise((_, reject) =>
    setTimeout(() => reject(new ApiError(message, status)), CONFIG.MOCK_DELAY_MS));

Object.assign(App, { ApiError, api, unwrapData, mockResponse, mockError });
})(window.App = window.App || {});
