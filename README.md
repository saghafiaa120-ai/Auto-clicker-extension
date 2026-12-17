<div align="center">

<img src="assets/readme-banner.webp" alt="اتوکلیکر هوشمند — Smart Auto Clicker" width="100%">

# اتوکلیکر هوشمند | Smart Auto Clicker

**Offline browser automation extension for Chromium**

![Chrome](https://img.shields.io/badge/Chrome-Supported-4285F4?style=flat-square&logo=googlechrome&logoColor=white)
![Edge](https://img.shields.io/badge/Edge-Supported-0078D7?style=flat-square&logo=microsoftedge&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-5EA8FF?style=flat-square)
![Version](https://img.shields.io/badge/Version-1.2.0-3EC7F6?style=flat-square)
![OCR](https://img.shields.io/badge/OCR-Offline-14B8A6?style=flat-square)
![Languages](https://img.shields.io/badge/OCR-FA%20%7C%20EN-6366F1?style=flat-square)

<br>

[دانلود پروژه](https://github.com/saghafiaa120-ai/Auto-clicker-extension/archive/refs/heads/master.zip) ·
[نصب افزونه](#install) ·
[ویژگی‌ها](#features) ·
[سرخط با تایمر صفحه](#page-timer) ·
[پرسش‌های متداول](#faq) ·
[English](#english-overview)

</div>

---

<div dir="rtl">

## معرفی

**اتوکلیکر هوشمند** یک افزونهٔ سبک و کاملاً آفلاین برای مرورگرهای مبتنی بر Chromium (کروم، اج و دیگر مرورگرهای Chromium) است که به شما اجازه می‌دهد ناحیه‌ای از هر صفحهٔ وب را انتخاب کنید، متن داخل آن را ببینید و کلیک‌های خودکار را با دقت میلی‌ثانیه‌ای زمان‌بندی کنید.

رابط کاربری فارسی، پنل شیشه‌ای روی خود صفحه، موتور OCR آفلاین فارسی/انگلیسی، حالت سرخط بر اساس **ساعت سیستم** یا **تایمر داخل صفحه** و داشبورد زندهٔ عملیات، همه در یک افزونهٔ بدون نیاز به سرور و اینترنت فراهم شده‌اند.

<br>

<img src="assets/screenshot-panel.webp" alt="نمای پنل اتوکلیکر هوشمند در حالت سرخط با تایمر صفحه" width="100%">

<p align="center"><sub>نمای واقعی پنل در حالت «سرخط با تایمر صفحه»: ناحیهٔ تایمر و ناحیهٔ دکمه روی صفحه مشخص شده‌اند و افزونه در لحظهٔ رسیدن تایمر به زمان هدف کلیک می‌کند.</sub></p>

<a id="features"></a>

## ویژگی‌ها

| | قابلیت | توضیح |
| :---: | :--- | :--- |
| 🎯 | **انتخاب ناحیه** | رسم کادر با ماوس روی صفحه، پیش‌نمایش تصویری و تأیید ناحیه |
| 🔍 | **تشخیص متن** | استخراج متن DOM و OCR آفلاین فارسی/انگلیسی با پیش‌پردازش تصویر: بزرگ‌نمایی هوشمند، حذف پس‌زمینهٔ تیره، کشش کنتراست و آستانه‌گذاری |
| ⏱️ | **زمان‌بندی انعطاف‌پذیر** | زمان شروع و پایان، تعداد کلیک، فاصلهٔ ثابت یا تصادفی و تنظیم خودکار فاصله بر اساس زمان و تعداد |
| 🖱️ | **کنترل کلیک** | کلیک چپ، راست یا دابل‌کلیک؛ در مرکز ناحیه یا نقطه‌ای تصادفی |
| ⚙️ | **دو حالت اجرا** | «واقعی مرورگر» از طریق CDP یا «شبیه‌سازی» با رویدادهای صفحه |
| 🕘 | **سرخط با ساعت سیستم** | کلیک در یک ثانیهٔ دقیق (ساعت:دقیقه:ثانیه)، تعداد ضربهٔ قابل تنظیم و تکرار خودکار روزانه |
| ⏳ | **سرخط با تایمر صفحه** | خواندن پیوستهٔ تایمر/ساعت داخل صفحه (از DOM یا OCR)، تخمین سرعت و کلیک دقیقاً در لحظهٔ رسیدن به زمان هدف |
| 📊 | **داشبورد زنده** | تعداد کلیک‌ها، زمان سپری‌شده، زمان باقی‌مانده، خطاها و گزارش لحظه‌ای عملیات |
| 🔄 | **حفظ وضعیت** | ادامهٔ عملیات پس از بستن و بازگشایی پنل یا راه‌اندازی مجدد سرویس‌ورکر |
| 🔒 | **پردازش محلی** | موتور OCR، مدل‌های زبان و فونت همراه افزونه؛ بدون ارسال داده به بیرون |

<a id="how-it-works"></a>

## چطور کار می‌کند؟

```text
① انتخاب ناحیه  ──▶  ② بررسی متن (DOM / OCR)  ──▶  ③ تنظیم زمان‌بندی  ──▶  ④ اجرا و داشبورد زنده
```

1. روی آیکون افزونه در نوار ابزار بزنید تا پنل روی صفحه باز شود.
2. «انتخاب ناحیه روی صفحه» را بزنید و با ماوس کادر موردنظر را بکشید (برای لغو، `Esc`).
3. پیش‌نمایش ناحیه، متن صفحه و متن OCR را بررسی و ناحیه را تأیید کنید.
4. زمان‌بندی، تعداد، فاصله، نوع کلیک و روش اجرا را تنظیم کنید.
5. عملیات را آغاز کنید؛ در هر لحظه می‌توانید آن را متوقف کنید یا پنل را ببندید و بعداً ادامه دهید.

<a id="page-timer"></a>

## سرخط با تایمر صفحه

اگر روی صفحه‌ای تایمر یا ساعتی وجود دارد (مثلاً ساعت `19:32:48` یا شمارندهٔ `00:00:15`) و می‌خواهید هر وقت به زمان مشخصی رسید کلیک انجام شود:

1. در گام «زمان‌بندی»، کارت **سرخط** را فعال کنید.
2. منبع زمان را روی **تایمر صفحه** بگذارید.
3. **ناحیهٔ تایمر** را روی صفحه انتخاب کنید؛ مقدار فعلی تایمر بلافاصله خوانده و نمایش داده می‌شود.
4. **زمان هدف** را وارد کنید (مثلاً `19:33:00`) یا با دکمه‌های میان‌بر **«+۵ / +۱۰ / +۳۰ ثانیه از تایمر»** آن را از مقدار فعلی بسازید.
5. در صورت نیاز **ناحیهٔ دکمه** را دوباره انتخاب کنید و «شروع پایش تایمر صفحه» را بزنید.

افزونه تایمر را پیوسته می‌خواند، سرعت آن را تخمین می‌زند و نقطهٔ کلیک را از قبل آماده می‌کند تا در لحظهٔ رسیدن تایمر به زمان هدف، روی ناحیهٔ دکمه کلیک کند.

| حالت تایمر | نحوهٔ خواندن | مناسب برای |
| :--- | :--- | :--- |
| تایمر متنی (DOM) | مستقیم از متن صفحه، بدون OCR | ساعت‌ها و شمارنده‌های HTML |
| تایمر تصویری | برش تصویر + پیش‌پردازش + OCR با PSM 7 و محدود به ارقام | تایمرهای کانواسی، تصویری یا وب‌سوکت‌محور |

**قالب‌های پشتیبانی‌شده:**

| قالب | مثال | نتیجه |
| :--- | :--- | :--- |
| ساعت:دقیقه:ثانیه | `19:32:48` | ۱۹ ساعت، ۳۲ دقیقه، ۴۸ ثانیه |
| دقیقه:ثانیه | `00:15` یا `02:15` | ۱۵ یا ۱۳۵ ثانیه |
| ثانیه (با اعشار) | `15` یا `15.5` | ۱۵ یا ۱۵٫۵ ثانیه |
| ارقام فارسی | `۱۹:۳۳:۰۰` | همان `19:33:00` |

> [!TIP]
> برای بهترین دقت در حالت سرخط، «روش اجرای کلیک» را روی **واقعی مرورگر** بگذارید و تب را فعال نگه دارید. اگر تایمر تصویری است، تب باید در دید باشد تا تصویر آن قابل خواندن باشد.

> [!WARNING]
> اگر تایمر صعودی (ساعت) از قبل از زمان هدف گذشته باشد، افزونه پس از چند ثانیه با پیام «زمان هدف روی تایمر صفحه گذشته است» متوقف می‌شود تا زمان هدف را جلوتر انتخاب کنید.

<a id="install"></a>

## نصب افزونه

1. پروژه را [دانلود](https://github.com/saghafiaa120-ai/Auto-clicker-extension/archive/refs/heads/master.zip) کرده و فایل ZIP را استخراج کنید.
2. صفحهٔ مدیریت افزونه‌های مرورگر را باز کنید:

| مرورگر | نشانی |
| :--- | :--- |
| Google Chrome | `chrome://extensions` |
| Microsoft Edge | `edge://extensions` |

3. گزینهٔ **Developer mode** را فعال کنید.
4. روی **Load unpacked** کلیک کرده و پوشه‌ای را انتخاب کنید که فایل `manifest.json` در آن قرار دارد.
5. در صورت نیاز، آیکون افزونه را از منوی Extensions به نوار ابزار سنجاق کنید.

> [!NOTE]
> پس از هر بار به‌روزرسانی فایل‌های افزونه، در صفحهٔ مدیریت افزونه‌ها دکمهٔ **Reload** را بزنید.

<a id="usage"></a>

## شروع کار

**انتخاب ناحیه ← بررسی پیش‌نمایش ← تنظیم زمان‌بندی ← شروع عملیات**

- **زمان‌بندی عادی:** زمان شروع (یا «همین الان»)، زمان پایان یا تعداد کلیک، فاصلهٔ بین ضربه‌ها و نوع کلیک را مشخص کنید.
- **سرخط با ساعت سیستم:** ساعت دقیق را وارد کنید، تعداد ضربه در همان لحظه و در صورت نیاز تکرار روزانه را تنظیم کنید.
- **سرخط با تایمر صفحه:** ناحیهٔ تایمر و ناحیهٔ دکمه را انتخاب کنید و زمان هدف را بر اساس همان تایمر وارد کنید.
- **توقف:** در هر لحظه از داشبورد یا دکمهٔ توقف پنل، عملیات را متوقف کنید.

> [!NOTE]
> حالت «واقعی مرورگر» (CDP) ممکن است نوار اطلاع‌رسانی اشکال‌زدایی مرورگر را نمایش دهد؛ این رفتار طبیعی مرورگر است. حالت «شبیه‌سازی» به این نوار نیاز ندارد.

<a id="architecture"></a>

## معماری پروژه

```text
autoclicker-extension/
├── manifest.json          # Extension configuration (Manifest V3)
├── background.js          # Scheduling, page-timer watcher, capture and CDP input
├── content/
│   └── content.js         # In-page panel UI, region selection and DOM text extraction
├── offscreen/
│   ├── offscreen.html     # Offscreen document for offline OCR
│   └── offscreen.js       # Image preprocessing, Tesseract workers and timer parsing
├── vendor/
│   ├── tesseract/         # Tesseract.js runtime
│   ├── core/              # Offline WASM OCR engine
│   └── lang/              # Persian and English traineddata models
├── assets/
│   ├── fonts/             # Vazirmatn font (UI)
│   ├── logo.webp          # README logo
│   ├── readme-banner.webp # README banner
│   └── screenshot-panel.webp
└── icons/                 # Extension branding
```

<a id="permissions"></a>

## دسترسی‌ها

| مجوز | کاربرد |
| :--- | :--- |
| `activeTab`, `tabs`, `scripting` | دسترسی به تب فعال و تزریق پنل |
| `storage` | ذخیرهٔ تنظیمات و وضعیت عملیات |
| `alarms` | زنده نگه داشتن زمان‌بندی در پس‌زمینه |
| `offscreen` | اجرای موتور OCR در سند پس‌زمینه |
| `debugger` | ارسال رویدادهای ورودی واقعی در حالت CDP |
| `<all_urls>` | امکان اجرا در صفحات وب مجاز |

<a id="tests"></a>

## تست‌های انجام‌شده

نتایج آزمون‌های خودکار روی Chromium (رابط واقعی افزونه):

- **پنل:** باز و بسته شدن مکرر در گام‌های مختلف و ادامهٔ عملیات پس از بازگشایی ✅
- **OCR:** خواندن متن انگلیسی با قلم ۱۱ پیکسل، متن روی پس‌زمینهٔ تیره و ساعت `19:32:48` با اطمینان ۹۵٪ ✅
- **سرخط با ساعت سیستم:** کلیک در ۲۱ میلی‌ثانیه پس از لحظهٔ هدف ✅
- **سرخط با تایمر صفحه (DOM):** کلیک در ۶۱ میلی‌ثانیه پس از لحظهٔ هدف ✅
- **سرخط با تایمر صفحه (کانواس/OCR):** کلیک در همان ثانیهٔ هدف با ثبت زمان درست روی تایمر ✅
- **حالت عادی:** اجرای کامل کلیک‌ها و پایان خودکار عملیات ✅

<a id="faq"></a>

## پرسش‌های متداول

<details>
<summary>پنل افزونه باز نمی‌شود</summary>

صفحات داخلی مرورگر مانند `chrome://`، `edge://` و فروشگاه افزونه‌ها امکان تزریق پنل را ندارند. صفحهٔ وب معمولی را باز کنید و دوباره روی آیکون افزونه بزنید.

</details>

<details>
<summary>کلیک‌ها اثر نمی‌کنند</summary>

فعال بودن تب و درستی «روش اجرای کلیک» را بررسی کنید. اگر سایت به کلیک شبیه‌سازی‌شده واکنش نمی‌دهد، حالت «واقعی مرورگر» را انتخاب کنید.

</details>

<details>
<summary>متن OCR درست خوانده نمی‌شود</summary>

ناحیه را دقیق‌تر و دور متن بکشید، مطمئن شوید ناحیه در بخش قابل‌مشاهدهٔ صفحه است و از بزرگ‌نمایی خیلی کم صفحه پرهیز کنید. پیش‌پردازش تصویر، پس‌زمینه‌های تیره و متن‌های کم‌رنگ را نیز پوشش می‌دهد.

</details>

<details>
<summary>تایمر صفحه خوانده نمی‌شود</summary>

اگر تایمر تصویری است، تب باید فعال و ناحیهٔ تایمر داخل دید باشد. در صورت لزوم ناحیه را مجدداً و دقیق‌تر انتخاب کنید. تایمرهای متنی (HTML) بدون OCR و حتی در تب‌های پس‌زمینه خوانده می‌شوند.

</details>

<details>
<summary>نوار اشکال‌زدایی مرورگر نمایش داده می‌شود</summary>

این نوار مربوط به حالت CDP است. برای اجرای بدون اتصال دیباگر، حالت «شبیه‌سازی» را انتخاب کنید.

</details>

</div>

---

<a id="english-overview"></a>

## English overview

**Smart Auto Clicker** is a lightweight, fully offline Chromium extension (Chrome, Edge) for region-based browser automation. Select any area of a page, inspect its text (DOM extraction and offline Persian/English OCR with image preprocessing), and schedule clicks with millisecond precision.

**Highlights**

- **Region selection** with live preview and confirmation.
- **Offline OCR** with smart upscaling, dark-background inversion, contrast normalization, Otsu thresholding and whitespace trimming.
- **Flexible scheduling:** start/end time, click count, fixed or random intervals, automatic interval estimation.
- **Market-open "tick" mode:** fire at an exact time from the **system clock** (with optional daily repeat) or from an **on-page timer** — the extension continuously reads a timer/clock region (DOM text or OCR), estimates its rate, and clicks the chosen button region the moment it reaches your target time. Formats such as `19:33:00`, `00:15` and `15.5` are supported, including Persian digits.
- **Two click engines:** real browser input via CDP or in-page simulated events.
- **Live dashboard** with click count, elapsed/remaining time, errors and logs.
- **Persistent state:** operations continue when the panel is closed or the service worker restarts.

**Installation:** download and extract the repository, open `chrome://extensions` (or `edge://extensions`), enable **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`.

**Usage:** open the panel from the toolbar icon → select a region → review text/preview → configure scheduling (or enable **Tick** and choose **System clock** / **Page timer**) → start. Use **Real browser** mode for maximum accuracy and keep the tab active for image-based timers.

## Responsible use

Use this extension only on websites and workflows where you have permission to automate interactions.

---

<div align="center">

<img src="assets/logo.webp" alt="Smart Auto Clicker" width="84">

**اتوکلیکر هوشمند — Smart Auto Clicker**

انتخاب دقیق، زمان‌بندی هوشمند، کنترل کامل.

اگر این پروژه برایتان مفید بود، به آن ⭐ بدهید.

</div>
