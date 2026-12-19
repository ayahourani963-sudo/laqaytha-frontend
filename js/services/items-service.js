(function (App) {
  "use strict";

  const { CONFIG, api } = App;
  const mock = App.mocks.items;

  // استخراج البيانات من استجابة API
  function getResponseData(response) {
    return response?.data ?? response;
  }

  const API_BASE_URL =
    "https://lost-and-found-backend-ugf9.onrender.com";

  // معالجة رابط الصورة وتحويله إلى رابط مباشر
  function getImageUrl(value) {
    if (!value) return null;

    let path = String(value).trim();

    // معالجة الرابط إذا وصل بصيغة Markdown
    const markdownMatch = path.match(/^\[.*?\]\((https?:\/\/[^)]+)\)$/);

    if (markdownMatch) {
      path = markdownMatch[1].trim();
    }

    // إزالة أقواس زاوية محتملة
    path = path.replace(/^<|>$/g, "");

    // إذا كان الرابط كاملاً نعيده كما هو
    if (/^https?:\/\//i.test(path)) {
      return path;
    }

    // إذا كان مساراً نسبياً نضيف رابط الباك
    return `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;
  }

  // تحويل بيانات البلاغ إلى صيغة الواجهة
  function normalizeItem(item, isOwner = false) {
    if (!item) return null;

    const firstImage = item.images?.[0];

    // قد تصل الصورة كرابط نصي أو كائن يحتوي على image_path
    const imagePath =
      item.image_url ||
      (typeof firstImage === "string"
        ? firstImage
        : firstImage?.image_path) ||
      null;

    return {
      ...item,

      // تحديد ملكية البلاغ
      isOwner,

      // توافق مع أسماء الواجهة الحالية
      kind: item.report_type,
      color: item.color_primary,
      place: item.location_address,
      date: item.event_date,

      // معالجة رابط الصورة
      image: getImageUrl(imagePath),

      updates: [],
    };
  }

  // التحقق من وجود جلسة تسجيل دخول
  function hasActiveSession() {
    const session =
      typeof App.getSession === "function"
        ? App.getSession()
        : null;

    return !!session?.token;
  }

  // جلب جميع بلاغات المستخدم الحالي
  async function getMyItems() {
    const response = await api.get(
      "/api/v1/items/mine?page=1&page_size=100"
    );

    const result = getResponseData(response);
    const items = result?.items ?? [];

    return items.map((item) => normalizeItem(item, true));
  }

  // جلب البلاغات العامة والخاصة ودمجها
  async function getReports(kind = "all") {
    if (CONFIG.USE_MOCKS) {
      return mock.list(kind);
    }

    const allowedKinds = ["all", "lost", "found"];
    const selectedKind = allowedKinds.includes(kind) ? kind : "all";

    // أولاً: جلب البلاغات العامة
    const publicResponse = await api.get(
      `/api/v1/items?type=${encodeURIComponent(selectedKind)}`,
      { auth: false }
    );

    const publicResult = getResponseData(publicResponse);

    const publicItems = (publicResult?.items ?? []).map(
      (item) => normalizeItem(item, false)
    );

    // ثانياً: جلب بلاغات المستخدم إذا كان مسجلاً
    let myItems = [];

    if (hasActiveSession()) {
      myItems = await getMyItems();

      if (selectedKind !== "all") {
        myItems = myItems.filter(
          (item) => item.kind === selectedKind
        );
      }
    }

    // دمج القائمتين ومنع تكرار البلاغات
    const reportsMap = new Map();

    publicItems.forEach((item) => {
      reportsMap.set(String(item.id), item);
    });

    // بيانات بلاغات المستخدم لها الأولوية
    myItems.forEach((item) => {
      reportsMap.set(String(item.id), item);
    });

    return Array.from(reportsMap.values());
  }

  // جلب بلاغ المستخدم
  async function getMyItem(id) {
    const response = await api.get(
      `/api/v1/items/mine/${encodeURIComponent(id)}`
    );

    return normalizeItem(getResponseData(response), true);
  }

  // تعديل البلاغ وإضافة صور جديدة اختيارياً
  async function updateMyItem(id, data) {
    const formData = new FormData();

    const textFields = [
      "title",
      "description",
      "category",
      "brand",
      "color_primary",
      "color_secondary",
      "distinctive_marks",
      "governorate",
      "event_date",
      "event_date_end",
      "location_address",
      "latitude",
      "longitude",
    ];

    textFields.forEach((field) => {
      if (
        data[field] !== undefined &&
        data[field] !== null &&
        data[field] !== ""
      ) {
        formData.append(field, data[field]);
      }
    });

    if (data.images?.length) {
      data.images.forEach((image) => {
        formData.append("images", image);
      });
    }

    const response = await api.patch(
      `/api/v1/items/mine/${encodeURIComponent(id)}`,
      formData
    );

    return normalizeItem(getResponseData(response), true);
  }

  // تغيير حالة البلاغ
  async function updateMyItemStatus(id, status) {
    const response = await api.patch(
      `/api/v1/items/mine/${encodeURIComponent(id)}/status`,
      { status }
    );

    return getResponseData(response);
  }

  // جلب المطابقات المحتملة
  async function getMyItemMatches(id, filters = {}) {
    const params = new URLSearchParams();

    if (filters.page) params.set("page", filters.page);
    if (filters.page_size) params.set("page_size", filters.page_size);
    if (filters.search) params.set("search", filters.search);
    if (filters.category) params.set("category", filters.category);
    if (filters.color) params.set("color", filters.color);
    if (filters.governorate) params.set("governorate", filters.governorate);

    if (filters.event_date_from) {
      params.set("event_date_from", filters.event_date_from);
    }

    if (filters.event_date_to) {
      params.set("event_date_to", filters.event_date_to);
    }

    if (filters.min_score !== undefined) {
      params.set("min_score", filters.min_score);
    }

    const query = params.toString();

    const response = await api.get(
      `/api/v1/items/mine/${encodeURIComponent(id)}/matches${
        query ? `?${query}` : ""
      }`
    );

    const result = getResponseData(response);

    return {
      ...result,
      items: (result?.items ?? []).map((match) => ({
        match_id: match.match_id,
        overall_score: match.overall_score,
        metadata_score: match.metadata_score,
        visual_score: match.visual_score,
        status: match.status,
        item: match.item
          ? {
              ...match.item,
              kind: match.item.report_type,
              color: match.item.color_primary,
              date: match.item.event_date,
              place: match.item.location_address,
            }
          : null,
      })),
    };
  }

  // جلب تفاصيل البلاغ حسب ملكيته
  async function getReport(id) {
    if (CONFIG.USE_MOCKS) {
      return mock.get(id);
    }

    // إذا كان المستخدم مسجلاً، نبحث عن البلاغ ضمن بلاغاته
    if (hasActiveSession()) {
      const myItems = await getMyItems();

      const isMyReport = myItems.some(
        (item) => String(item.id) === String(id)
      );

      // إذا كان البلاغ ملك المستخدم، نستخدم مسار mine
      if (isMyReport) {
        return await getMyItem(id);
      }
    }

    // إذا لم يكن ملك المستخدم، نستخدم المسار العام
    const response = await api.get(
      `/api/v1/items/${encodeURIComponent(id)}`,
      { auth: false }
    );

    const item = getResponseData(response);

    return normalizeItem(item, false);
  }

  // إنشاء بلاغ جديد
  async function createReport(data) {
    if (CONFIG.USE_MOCKS) {
      return mock.create(data);
    }

    const endpoint =
      data.kind === "lost"
        ? "/api/v1/items/lost"
        : data.kind === "found"
          ? "/api/v1/items/found"
          : null;

    if (!endpoint) {
      throw new Error("نوع البلاغ غير صحيح.");
    }

    const formData = new FormData();

    const fields = {
      title: data.title,
      description: data.description,
      category: data.category,
      color_primary: data.color_primary ?? data.color,
      governorate: data.governorate,
      event_date: data.event_date ?? data.date,
      location_address: data.location_address ?? data.place,
      brand: data.brand,
      color_secondary: data.color_secondary,
      distinctive_marks: data.distinctive_marks,
      latitude: data.latitude,
      longitude: data.longitude,
      event_date_end: data.event_date_end,
    };

    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        formData.append(key, String(value));
      }
    });

    const images = Array.isArray(data.images)
      ? data.images
      : data.image instanceof File
        ? [data.image]
        : [];

    if (images.length === 0) {
      throw new Error("يجب إضافة صورة واحدة على الأقل.");
    }

    images.forEach((image) => {
      formData.append("images", image);
    });

    const response = await api.post(endpoint, formData);
    const result = getResponseData(response);

    return normalizeItem(result?.item ?? result);
  }

  // الوظائف القديمة للمحافظة على توافق المشروع
  const updateReport = (id, data) =>
    CONFIG.USE_MOCKS
      ? mock.update(id, data)
      : api.put(`/reports/${id}`, data);

  const addReportUpdate = (id, text) =>
    CONFIG.USE_MOCKS
      ? mock.addUpdate(id, text)
      : api.post(`/reports/${id}/updates`, { text });

  const setReportStatus = (id, status, note = "") =>
    CONFIG.USE_MOCKS
      ? mock.setStatus(id, { status, note })
      : api.patch(`/reports/${id}/status`, { status, note });

  const getMatches = (id) =>
    CONFIG.USE_MOCKS
      ? mock.matches(id)
      : api.get(`/reports/${id}/matches`);

  function searchReports(filters = {}) {
    if (CONFIG.USE_MOCKS || CONFIG.MOCK_ONLY?.search) return mock.search(filters);
    if (CONFIG.USE_MOCKS) return mock.search(filters);

    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });

    return api.get(`/reports/search?${params}`);
  }

  // إتاحة الوظائف لبقية ملفات المشروع
  Object.assign(App, {
    getReports,
    getReport,
    createReport,
    updateReport,
    addReportUpdate,
    setReportStatus,
    getMatches,
    searchReports,
    getMyItem,
    updateMyItem,
    updateMyItemStatus,
    getMyItemMatches,
  });

})(window.App = window.App || {});
