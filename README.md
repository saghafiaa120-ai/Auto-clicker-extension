<div align="center">

<img src="icons/Neon%20Auto%20Clicker%20Icon.png" alt="Smart Auto Clicker logo" width="140">

# Smart Auto Clicker | اتوکلیکر هوشمند

**انتخاب دقیق، زمان‌بندی هوشمند، کنترل کامل.**

*Region-based browser automation with offline OCR and flexible scheduling.*

![Chrome](https://img.shields.io/badge/Chrome-Supported-4285F4?style=flat-square&logo=googlechrome&logoColor=white)
![Edge](https://img.shields.io/badge/Edge-Supported-0078D7?style=flat-square)
![OCR](https://img.shields.io/badge/OCR-Offline-14B8A6?style=flat-square)
![Languages](https://img.shields.io/badge/OCR-FA%20%7C%20EN-6366F1?style=flat-square)

[دانلود پروژه](https://github.com/saghafiaa120-ai/Auto-clicker-extension/archive/refs/heads/master.zip) · [راهنمای نصب](#installation) · [گزارش مشکل](https://github.com/saghafiaa120-ai/Auto-clicker-extension/issues)

</div>

---

<div dir="rtl">

## معرفی

اتوکلیکر هوشمند یک افزونه برای مرورگرهای مبتنی بر Chromium است که امکان کلیک خودکار روی ناحیه‌ای دلخواه از صفحه وب را فراهم می‌کند. رابط فارسی، پیش‌نمایش ناحیه، تشخیص متن آفلاین و زمان‌بندی قابل تنظیم، کنترل عملیات را ساده‌تر می‌کنند.

## امکانات

| قابلیت | توضیحات |
| :--- | :--- |
| 🎯 انتخاب ناحیه | رسم کادر با ماوس و تأیید پیش‌نمایش |
| 🔍 تشخیص متن | استخراج متن DOM و تشخیص متن تصویر با OCR فارسی و انگلیسی؛ پیش‌پردازش تصویر (بزرگ‌نمایی، حذف پس‌زمینه تیره، آستانه‌گذاری) برای دقت بالاتر |
| ⏱️ زمان‌بندی | تعیین زمان شروع و پایان، تعداد کلیک و فاصله ثابت یا تصادفی؛ تنظیم خودکار فاصله بر اساس زمان و تعداد |
| 🖱️ کنترل کلیک | کلیک چپ، راست یا دابل‌کلیک؛ در مرکز یا نقطه‌ای تصادفی از ناحیه |
| ⚙️ دو حالت اجرا | ارسال رویداد ورودی از طریق CDP یا شبیه‌سازی کلیک |
| 🕘 سرخط بورس | کلیک در لحظهٔ دقیق: یا بر اساس ساعت سیستم (ساعت:دقیقه:ثانیه) یا بر اساس **تایمر داخل صفحه**؛ در حالت تایمر صفحه، ناحیهٔ تایمر و ناحیهٔ دکمه را انتخاب می‌کنید و افزونه در لحظهٔ رسیدن تایمر به زمان هدف روی دکمه کلیک می‌کند |
| 📊 داشبورد زنده | نمایش تعداد کلیک‌ها، زمان سپری‌شده، زمان باقی‌مانده، خطاها و گزارش عملیات |
| 🔄 حفظ وضعیت | بازگشایی پنل و ادامه عملیات پس از بازخوانی صفحه |
| 🔒 پردازش محلی | موتور OCR، مدل‌های زبان و فونت همراه افزونه؛ بدون نیاز به اینترنت برای OCR |

<a id="installation"></a>

## نصب افزونه

۱. پروژه را دانلود و فایل ZIP را استخراج کنید.

۲. صفحه مدیریت افزونه‌های مرورگر را باز کنید:

</div>

| Browser | Address |
| :--- | :--- |
| Google Chrome | `chrome://extensions` |
| Microsoft Edge | `edge://extensions` |

<div dir="rtl">

۳. گزینه **Developer mode** را فعال کنید.

۴. روی **Load unpacked** کلیک کرده و پوشه‌ای را انتخاب کنید که فایل `manifest.json` در آن قرار دارد.

۵. در صورت نیاز، آیکون افزونه را از منوی Extensions به نوار ابزار سنجاق کنید.

## شروع کار

**انتخاب ناحیه ← بررسی پیش‌نمایش ← تنظیم زمان‌بندی ← شروع عملیات**

1. صفحه وب موردنظر را باز کنید و روی آیکون افزونه بزنید.
2. «انتخاب ناحیه روی صفحه» را انتخاب کرده و کادر موردنظر را رسم کنید. برای لغو، کلید Esc را بزنید.
3. متن صفحه و در صورت نیاز متن تصویر (OCR) را بررسی و ناحیه را تأیید کنید.
4. زمان‌بندی، تعداد، فاصله و نوع کلیک را تنظیم کنید.
5. عملیات را آغاز کنید. در هر لحظه می‌توانید آن را متوقف کنید.

### سرخط‌زنی بورس

در گام «زمان‌بندی»، کارت **سرخط** را فعال کنید و منبع زمان را انتخاب کنید:

- **ساعت سیستم:** ساعت دقیق (ساعت:دقیقه:ثانیه) را انتخاب یا وارد کنید، تعداد ضربه در همان لحظه را مشخص کنید و در صورت نیاز **تکرار روزانه** را روشن کنید.
- **تایمر صفحه:** ابتدا ناحیهٔ تایمر/شمارندهٔ روی صفحه را انتخاب کنید (تایمر متنی به‌صورت مستقیم از DOM و تایمر تصویری/کانواسی با OCR خوانده می‌شود)، زمان هدف را بر اساس همان تایمر وارد کنید (مثلاً `00:00:05`)، ناحیهٔ دکمه را مشخص کنید و پایش را شروع کنید. افزونه تایمر را پیوسته می‌خواند، سرعت آن را تخمین می‌زند و در لحظهٔ رسیدن به زمان هدف روی ناحیهٔ دکمه کلیک می‌کند.

نقطهٔ کلیک چند ثانیه پیش از سرخط آماده می‌شود و کلیک دقیقاً در همان لحظه ارسال می‌شود. برای بهترین دقت، حالت «واقعی مرورگر» را انتخاب کنید و تب را باز نگه دارید. در حالت تایمر تصویری، تب باید فعال بماند تا تصویر تایمر قابل خواندن باشد.

> [!NOTE]
> حالت CDP ممکن است نوار اطلاع‌رسانی اشکال‌زدایی مرورگر را نمایش دهد. این رفتار طبیعی مرورگر است. حالت شبیه‌سازی به این نوار نیاز ندارد.

## معماری پروژه

</div>

```text
autoclicker-extension/
├── manifest.json        # Extension configuration
├── background.js        # Scheduling, capture and CDP input
├── content/
│   └── content.js       # In-page UI and region selection
├── offscreen/           # Background OCR document
├── vendor/
│   ├── tesseract/       # Tesseract.js
│   ├── core/            # Offline WASM engine
│   └── lang/            # Persian and English language models
├── assets/fonts/        # Vazirmatn font
└── icons/               # Extension branding
```

<div dir="rtl">

## دسترسی‌ها

| مجوز | کاربرد |
| :--- | :--- |
| `activeTab`, `tabs`, `scripting` | دسترسی به تب و تزریق رابط |
| `storage` | ذخیره تنظیمات و وضعیت |
| `alarms` | زمان‌بندی عملیات |
| `offscreen` | اجرای OCR در پس‌زمینه |
| `debugger` | ارسال رویداد ورودی در حالت CDP |
| `<all_urls>` | امکان اجرا در صفحات وب مجاز |

## تست‌ها

نتایج ثبت‌شده در مستندات قبلی پروژه برای Chromium:

- استخراج متن «دکمه آزمایشی» از DOM و تصویر.
- ثبت ۵ کلیک در حالت CDP و پایان خودکار عملیات.
- ثبت ۱۶ کلیک در حالت شبیه‌سازی و توقف موفق دستی.

## رفع مشکلات رایج

<details>
<summary>پنل افزونه باز نمی‌شود</summary>

صفحات داخلی مرورگر مانند `chrome://` و `edge://` و فروشگاه افزونه‌ها امکان تزریق پنل را ندارند.

</details>

<details>
<summary>کلیک‌ها اثر نمی‌کنند</summary>

فعال بودن تب و حالت اجرای انتخاب‌شده را بررسی کنید. فقط در صفحاتی که اجازه خودکارسازی آن‌ها را دارید از افزونه استفاده کنید.

</details>

<details>
<summary>OCR متنی نمایش نمی‌دهد</summary>

اطمینان حاصل کنید که ناحیه در بخش قابل مشاهده صفحه قرار دارد و متن به‌اندازه کافی واضح است.

</details>

<details>
<summary>نوار اشکال‌زدایی مرورگر نمایش داده می‌شود</summary>

این نوار مربوط به حالت CDP است. برای اجرای بدون اتصال دیباگر، حالت شبیه‌سازی را انتخاب کنید.

</details>

</div>

---

## English overview

Smart Auto Clicker is a Chrome, Edge and Chromium browser extension featuring region selection, DOM text extraction, offline Persian/English OCR with image preprocessing, configurable click scheduling, a precise market-open ("tick") mode driven either by the system clock or by an on-page timer region (countdown/clock read from DOM or OCR) with optional daily repeat, simulated or CDP-based input, and live execution statistics.

**Installation:** Download and extract the repository, open your browser's extensions page, enable Developer mode, select Load unpacked, and choose the directory containing `manifest.json`.

## Responsible use

Use this extension only on websites and workflows where you have permission to automate interactions.

---

<div align="center">

**Smart Auto Clicker**

If this project is useful to you, consider giving it a ⭐.

</div>
