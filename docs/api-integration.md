# توزيع عمليات الربط ونتائج الاختبار

**Base URL:** `https://lost-and-found-backend-ugf9.onrender.com` (والمسارات تبدأ بـ `/api/v1`)
**Swagger:** https://lost-and-found-backend-ugf9.onrender.com/docs

> المجموعة 1 **مربوطة بالـ Back-end الحقيقي** (`USE_MOCKS: false`). مسارات المجموعات الأخرى المذكورة أدناه مقترحة، ما عدا ما رُبط فعلياً (مثل صفحات 09 · 10 · 11 · 12 التي تستعمل `/api/v1/items/mine/...`).

كل ردود الـ Back-end بالشكل `{ success, message, data }`؛ `api.js` يُرجع الردّ كاملاً، و`unwrapData()` تأخذ `data` منه. الأخطاء تُقرأ من `detail` أو `message`. التوكن `Bearer` ويُجدَّد تلقائياً عبر `POST /auth/refresh` عند 401.

## المجموعة 1 (مربوطة)

| الصفحة | الدالة | الملف | الطلب الفعلي |
|---|---|---|---|
| 01 إنشاء حساب | `signUp` | `auth-service.js` | `POST /auth/register` ← `{ full_name, email, password, phone? }` |
| 01-ب تفعيل البريد | `verifyEmail` · `resendOtp` | `auth-service.js` | `POST /auth/verify-email` ← `{ email, code }` · `POST /auth/resend-otp` ← `{ email }` |
| 02 تسجيل الدخول | `logIn` · `logOut` | `auth-service.js` | `POST /auth/login` ← `{ email, password }` · `POST /auth/logout` |
| 03 الإشعارات | `getNotifications` | `notifications-service.js` | `GET /notifications?page=1&page_size=100` (التصفية حسب النوع في الواجهة) |
| 03 الإشعارات | `markAsRead` · `markAllAsRead` | `notifications-service.js` | `PATCH /notifications/{id}/read` · `PATCH /notifications/read-all` |
| 03 الإشعارات | `getUnreadCount` | `notifications-service.js` | `GET /notifications/unread-count` ← `{ unread_count }` |
| 04 أسئلة التحقق | `getVerification` | `claims-service.js` | `GET /claim-requests/{claim_request_id}/verification-form` |
| 04 أسئلة التحقق | `submitAnswers` | `claims-service.js` | `POST /claim-requests/{claim_request_id}/verification-answers/store` ← `{ answers: [{ verification_question_id, answer_text }] }` |

### ملاحظات الربط

- **التسجيل بخطوتين:** `register` ثم `verify-email` بالرمز المرسل للبريد، وبعدها دخول تلقائي (`#/verify-email`).
- **الحقول:** الـ Back-end يستعمل `full_name` (الاسم الأول + الكنية يُدمجان)، والدخول بالبريد فقط، وكلمة المرور 8–72 حرفاً. حقل المحافظة غير موجود في التسجيل فأُزيل من النموذج.
- **صفحة 04:** المعرّف في المسار `#/verification/:id` هو **رقم طلب المطالبة** `claim_request_id` (يأتي من `notifiable_id` في إشعار التحقق) وليس رقم البلاغ. أسئلة نوع `image` غير مدعومة لعدم وجود endpoint لرفع الصور.
- **أنواع الإشعارات:** الـ Back-end لا يُرجع تصنيفاً ثابتاً، فـ `normalizeType` في `notifications-service.js` يصنّف حسب كلمات في `type` و`notifiable_type` (match / comment / message / verification). عدّلها إن اختلفت القيم الفعلية.
- **CORS:** يجب أن يسمح الـ Back-end بعنوان الواجهة.
- **السيرفر المجاني على Render** ينام؛ أول طلب قد يستغرق حتى دقيقة (المهلة 60 ثانية وتظهر رسالة انتظار).

## المجموعة 2

| الصفحة | الدالة | الملف | الطلب المقترح |
|---|---|---|---|
| 05 البلاغات | `getReports` | `items-service.js` | `GET /reports?kind=` |
| 06 · 07 التسجيل | `createReport` | `items-service.js` | `POST /reports` (الصورة حالياً Base64؛ تُحوَّل إلى `multipart/form-data` إن طلب الـ Back-end) |
| 08 التفاصيل | `getReport` | `items-service.js` | `GET /reports/:id` |

## المجموعة 3

| الصفحة | الدالة | الملف | الطلب المقترح |
|---|---|---|---|
| 09 تعديل | `updateReport` | `items-service.js` | `PUT /reports/:id` |
| 10 إغلاق | `setReportStatus` | `items-service.js` | `PATCH /reports/:id/status` |
| 11 تحديث | `addReportUpdate` | `items-service.js` | `POST /reports/:id/updates` |
| 12 المطابقة | `getMatches` | `items-service.js` | `GET /reports/:id/matches` |

## المجموعة 4

| الصفحة | الدالة | الملف | الطلب المقترح |
|---|---|---|---|
| 13 البحث | `searchReports` | `items-service.js` | `GET /reports/search?q=&kind=&category=&color=&governorate=&from=&expand=&relax=` |
| 14 الدعم | `reportProblem` | `support-service.js` | `POST /support/tickets` |

## المجموعة 5

| الصفحة | الدالة | الملف | الطلب المقترح |
|---|---|---|---|
| 15 المطالبات | `getClaimsOverview` | `claims-service.js` | `GET /claims` |
| 15 المطالبات | `getReportClaims` | `claims-service.js` | `GET /reports/:id/claims` |
| 15 المطالبات | `decideClaim` | `claims-service.js` | `PATCH /reports/:id/claims/:claimId` |
| 16 المحادثة | `getConversations` · `getConversation` | `chat-service.js` | `GET /conversations` · `GET /conversations/:id` |
| 16 المحادثة | `sendMessage` | `chat-service.js` | `POST /conversations/:id/messages` |
| 16 المحادثة | `openConversation` | `chat-service.js` | `POST /conversations` |

## نتائج الاختبار

| السيناريو | النتيجة |
|---|---|
| تدفق كامل: دخول ← بلاغ مفقود ← مطابقة ← تعديل ← تحديث ← إغلاق | ينجح (Mock) |
| البحث: فلاتر + توسيع النطاق + تخفيف المعايير | ينجح (Mock) |
| المطالبات: قبول طلب ← فتح محادثة ← إرسال رسالة وردّ | ينجح (Mock) |
| بلاغ غير موجود / حقول ناقصة | رسائل خطأ مناسبة |

الاختبار مع الخادم الحقيقي: بعد ضبط `USE_MOCKS: false` يُسجَّل هنا.
