
(function (App) {
  "use strict";

  const {
    esc,
    navigate,
    showToast,
    getSession,
    CONFIG,
    CATEGORIES,
    GOVERNORATES,
    optionsHtml,
  } = App;

  const {
    getMyItem,
    updateMyItem,
  } = App;

  const title = "تعديل البلاغ";

  async function render(container, { id }) {
    container.innerHTML =
      `<p class="muted">جارٍ تحميل البلاغ...</p>`;

    let report;

    try {
      report = await getMyItem(id);
    } catch (error) {
      container.innerHTML =
        `<div class="card err">${esc(error.message)}</div>`;
      return;
    }

    if (!report) {
      container.innerHTML =
        `<div class="card err">لم يتم العثور على البلاغ.</div>`;
      return;
    }

    container.innerHTML = `
      <div class="page-box">
        <h1>✏️ تعديل البلاغ</h1>

        <form id="edit-report-form" novalidate>

          <label for="title">اسم الغرض</label>
          <input
            id="title"
            name="title"
            value="${esc(report.title || "")}"
            required
            placeholder="اسم الغرض"
          >

          <label for="description">وصف الغرض</label>
          <textarea
            id="description"
            name="description"
            rows="4"
            placeholder="اكتبي وصفاً تفصيلياً للغرض"
          >${esc(report.description || "")}</textarea>

          <div class="row">
            <div>
              <label for="category">الفئة</label>
              <select id="category" name="category" required>
                ${optionsHtml(
                  CATEGORIES,
                  report.category,
                  "اختاري الفئة"
                )}
              </select>
            </div>

            <div>
              <label for="governorate">المحافظة</label>
              <select id="governorate" name="governorate" required>
                ${optionsHtml(
                  GOVERNORATES,
                  report.governorate,
                  "اختاري المحافظة"
                )}
              </select>
            </div>
          </div>

          <label for="place">المنطقة / الحي</label>
          <input
            id="place"
            name="place"
            value="${esc(report.place || "")}"
            required
            placeholder="المنطقة أو الحي"
          >

          <label for="date">
            ${report.kind === "found" ? "تاريخ العثور" : "تاريخ الفقد"}
          </label>
          <input
            id="date"
            name="date"
            type="date"
            value="${esc(report.date ? String(report.date).slice(0, 10) : "")}"
          >

          <div class="field-group">
            <label>الصور الحالية</label>
            <div id="current-images" class="current-images">
              <p class="muted">جارٍ تحميل الصور...</p>
            </div>
          </div>

          <label for="images">إضافة صور جديدة</label>
          <input
            id="images"
            name="images"
            type="file"
            accept="image/*"
            multiple
          >

          <div class="note">
            الصور الجديدة ستُضاف إلى الصور الحالية،
            ولن تُحذف الصور القديمة.
            يمكنك حفظ التعديلات دون إضافة صور جديدة.
          </div>

          <div id="selected-images-count" class="muted"></div>

          <div class="err" id="edit-error" role="alert"></div>

          <button class="btn full" type="submit">
            حفظ التعديلات
          </button>

          <a
            class="btn line full center"
            href="#/reports/${encodeURIComponent(id)}"
          >
            إلغاء
          </a>

        </form>
      </div>
    `;

    const imageContainer =
      container.querySelector("#current-images");

    const objectUrls = [];

    async function loadCurrentImages() {
      const images = report.images || [];

      if (!images.length) {
        imageContainer.innerHTML =
          `<p class="muted">لا توجد صور حالية.</p>`;
        return;
      }

      imageContainer.innerHTML = "";

      const session = getSession();
      const token = session?.token;

      if (!token) {
        imageContainer.textContent =
          "لا يوجد رمز دخول صالح لتحميل الصور.";
        return;
      }

      for (const image of images) {
        if (!image.image_path) continue;

        try {
          const imagePath = image.image_path;

          const imageUrl = /^https?:\/\//i.test(imagePath)
            ? imagePath
            : new URL(
                imagePath.replace(/^\/+/, ""),
                `${new URL(CONFIG.API_BASE_URL).origin}/`
              ).href;

          const response = await fetch(imageUrl, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (!response.ok) {
            throw new Error("تعذّر تحميل الصورة");
          }

          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);

          objectUrls.push(objectUrl);

          const img = document.createElement("img");
          img.src = objectUrl;
          img.alt = "صورة البلاغ الحالية";

          img.style.width = "110px";
          img.style.height = "110px";
          img.style.objectFit = "cover";
          img.style.borderRadius = "10px";
          img.style.margin = "5px";

          imageContainer.appendChild(img);

        } catch (error) {
          const message = document.createElement("p");
          message.className = "muted";
          message.textContent =
            "تعذّر عرض إحدى الصور الحالية.";

          imageContainer.appendChild(message);
        }
      }
    }

    loadCurrentImages();

    const form =
      container.querySelector("#edit-report-form");

    const errorBox =
      container.querySelector("#edit-error");

    const imageInput = form.elements.images;

    const countBox =
      container.querySelector("#selected-images-count");

    imageInput.addEventListener("change", () => {
      const count = imageInput.files.length;

      countBox.textContent = count
        ? `تم اختيار ${count} صورة جديدة`
        : "";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const value = (name) =>
        (form.elements[name]?.value ?? "").trim();

      const newTitle = value("title");
      const description = value("description");
      const category = value("category");
      const governorate = value("governorate");
      const place = value("place");
      const date = value("date");

      if (
        !newTitle ||
        !category ||
        !governorate ||
        !place ||
        !date
      ) {
        errorBox.textContent =
          "يرجى تعبئة جميع الحقول المطلوبة.";
        return;
      }

      const selectedImages =
        Array.from(imageInput.files);

      const invalidImage = selectedImages.find(
        (file) => !file.type.startsWith("image/")
      );

      if (invalidImage) {
        errorBox.textContent =
          "تأكدي أن جميع الملفات المختارة صور.";
        return;
      }

      errorBox.textContent = "";

      const button = form.querySelector(
        'button[type="submit"]'
      );

      button.disabled = true;

      try {
        await updateMyItem(id, {
          title: newTitle,
          description,
          category,
          governorate,
          location_address: place,
          event_date: date,
          images: selectedImages,
        });

        showToast("تم حفظ التعديلات بنجاح");
        navigate(`/reports/${id}`);

      } catch (error) {
        errorBox.textContent = error.message;
        button.disabled = false;
      }
    });

    return () => {
      objectUrls.forEach((url) =>
        URL.revokeObjectURL(url)
      );
    };
  }

  (App.views = App.views || {}).editReport = {
    title,
    render,
  };

})(window.App = window.App || {});
