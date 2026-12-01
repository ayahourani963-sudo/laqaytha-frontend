
(function (App) {
  "use strict";

  const { CONFIG, getSession } = App;

  class ApiError extends Error {
    constructor(message, status = 0) {
      super(message);
      this.name = "ApiError";
      this.status = status;
    }
  }

  async function request(method, path, body) {
    const headers = {};
    const session = getSession();

    if (session?.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }

    let requestBody;

    if (body instanceof FormData) {
      requestBody = body;
    } else if (body !== undefined && body !== null) {
      headers["Content-Type"] = "application/json";
      requestBody = JSON.stringify(body);
    }

    let res;

    try {
      res = await fetch(
        `${CONFIG.API_BASE_URL}${path}`,
        {
          method,
          headers,
          body: requestBody,
        }
      );
    } catch (error) {
      throw new ApiError(
        "تعذّر الاتصال بالخادم. تحقق من الاتصال وحاول مجدداً."
      );
    }

    const result = await res.json().catch(() => null);

    if (!res.ok) {
      const message =
        result?.message ||
        result?.detail ||
        result?.errors?.[0]?.message ||
        "حدث خطأ أثناء تنفيذ الطلب.";

      throw new ApiError(message, res.status);
    }

    return result;
  }

  const api = {
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body),
    put: (path, body) => request("PUT", path, body),
    patch: (path, body) => request("PATCH", path, body),
    delete: (path) => request("DELETE", path),
  };

  const mockResponse = (data) =>
    new Promise((resolve) =>
      setTimeout(
        () => resolve(structuredClone(data)),
        CONFIG.MOCK_DELAY_MS
      )
    );

  const mockError = (message, status = 400) =>
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new ApiError(message, status)),
        CONFIG.MOCK_DELAY_MS
      )
    );

  Object.assign(App, {
    ApiError,
    api,
    mockResponse,
    mockError,
  });

})(window.App = window.App || {});
