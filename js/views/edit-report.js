
(function (App) {
  "use strict";

  const {
    esc,
    navigate,
    showToast,
    getSession,
    CONFIG,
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
        <h1> تعديل البلاغ</h1>

        <form id="edit-report-form" novalidate>

          <label for="title">اسم الغرض</label>

          <input
            id="title"
            name="title"
            value="${esc(report.title)}"
            required
            placeholder="اسم الغرض"
          >

          <div class="field-group">
            <label>الصور الحالية</label>
            <div id="current-images" class="current-images">
              <p class="muted">جارٍ تحميل الصور...</p>
            </div>
          </div>

          <label for="images">
            إضافة صور جديدة
          </label>

          <input
            id="images"
            name="images"
            type="file"
            accept="image/*"
            multiple
          >

          <div class="note">
            الصور الجديدة ستُضاف إلى الصور الحالية.
            لا تحتاجين إلى اختيار صورة إذا كنتِ تريدين
            تعديل اسم الغرض فقط.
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

    // تحميل الصور القديمة باستخدام Bearer Token
    const imageContainer = container.querySelector("#current-images");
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

          img.style.width = "100%";
          img.style.maxwidth = "300px";
          img.style.height = "auto";
          img.style.maxheight = "300px";
          img.style.objectFit = "contain";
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

    const form = container.querySelector("#edit-report-form");
    const errorBox = container.querySelector("#edit-error");
    const imageInput = form.elements.images;
    const countBox = container.querySelector(
      "#selected-images-count"
    );

    imageInput.addEventListener("change", () => {
      const count = imageInput.files.length;

      countBox.textContent = count
        ? `تم اختيار ${count} صورة جديدة`
        : "";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const newTitle = form.elements.title.value.trim();

      if (!newTitle) {
        errorBox.textContent = "يرجى إدخال اسم الغرض.";
        return;
      }

      const selectedImages = Array.from(imageInput.files);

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
          images: selectedImages,
        });

        showToast("تم حفظ التعديلات بنجاح ");
        navigate(`/reports/${id}`);

      } catch (error) {
        errorBox.textContent = error.message;
        button.disabled = false;
      }
    });

    // تحرير الصور المؤقتة عند مغادرة الصفحة
    return () => {
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }

  (App.views = App.views || {}).editReport = {
    title,
    render,
  };

})(window.App = window.App || {});
