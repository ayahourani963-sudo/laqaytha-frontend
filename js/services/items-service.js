
// items-service.js
(function (App) {
  "use strict";

  const { CONFIG, api } = App;
  const mock = App.mocks.items;

  // استخراج البيانات من استجابة API
  function getResponseData(response) {
    return response?.data ?? response;
  }

  // تحويل بيانات البلاغ من صيغة Backend إلى صيغة
  // يمكن استخدامها في بعض مكونات الواجهة الحالية
  function normalizeItem(item) {
    if (!item) return null;

    const firstImage = item.images?.[0];

    return {
      ...item,

      // endpoints /items/mine تُرجع بلاغات المستخدم نفسه فقط
      isOwner: true,

      // توافق مع أسماء الواجهة الحالية
      kind: item.report_type,
      color: item.color_primary,
      place: item.location_address,
      date: item.event_date,

      image: firstImage?.image_path ?? null,

      // لا يوجد Endpoint مستقل للمستجدات
      updates: [],
    };
  }

  // ------------------------------------------
  // : Backend الحقيقي
  // ------------------------------------------

  // 1. جلب بلاغ المستخدم
  async function getMyItem(id) {
    const response = await api.get(
      `/api/v1/items/mine/${encodeURIComponent(id)}`
    );

    return normalizeItem(getResponseData(response));
  }

  // 2. تعديل البلاغ وإضافة صور جديدة اختيارياً
  async function updateMyItem(id, data) {
    const formData = new FormData();

    // الحقول النصية التي نرسلها عند وجود قيمة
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

    // إضافة الصور الجديدة فقط
    if (data.images?.length) {
      data.images.forEach((image) => {
        formData.append("images", image);
      });
    }

    const response = await api.patch(
      `/api/v1/items/mine/${encodeURIComponent(id)}`,
      formData
    );

    return normalizeItem(getResponseData(response));
  }

  // 3. تغيير حالة البلاغ
  async function updateMyItemStatus(id, status) {
    const response = await api.patch(
      `/api/v1/items/mine/${encodeURIComponent(id)}/status`,
      { status }
    );

    return getResponseData(response);
  }

  // 4. جلب المطابقات المحتملة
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

    // min_score حسب OpenAPI من 0 إلى 1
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

  // ------------------------------------------
  // الوظائف القديمة لبقية أقسام المشروع
  // ------------------------------------------

  const getReports = (kind = "all") =>
    CONFIG.USE_MOCKS
      ? mock.list(kind)
      : api.get(`/reports?kind=${encodeURIComponent(kind)}`);

  const getReport = (id) =>
    CONFIG.USE_MOCKS
      ? mock.get(id)
      : api.get(`/reports/${id}`);

  const createReport = (data) =>
    CONFIG.USE_MOCKS
      ? mock.create(data)
      : api.post("/reports", data);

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
    if (CONFIG.USE_MOCKS) return mock.search(filters);

    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });

    return api.get(`/reports/search?${params}`);
  }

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
