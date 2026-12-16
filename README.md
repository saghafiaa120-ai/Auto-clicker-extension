<div align="center">

<img src="icons/Neon%20Auto%20Clicker%20Icon.png" alt="Smart Auto Clicker logo" width="120">

# Smart Auto Clicker | اتوکلیکر هوشمند

افزونهٔ فارسی برای انتخاب ناحیه، خواندن متن و زمان‌بندی کلیک در صفحهٔ وب

**Chrome & Edge · Manifest V3 · Offline Persian and English OCR**

[Download ZIP](https://github.com/saghafiaa120-ai/Auto-clicker-extension/archive/refs/heads/master.zip) · [راهنمای فارسی](#fa-guide) · [English quick start](#english-quick-start) · [Report an issue](https://github.com/saghafiaa120-ai/Auto-clicker-extension/issues)

</div>

<a id="fa-guide"></a>
<div dir="rtl">

## اتوکلیکر چه کار می‌کند؟

روی صفحه کادری رسم کنید، متن و پیش‌نمایش آن را بررسی کنید و برای همان ناحیه یک عملیات کلیک تعریف کنید. افزونه متن قابل انتخاب صفحه را از DOM می‌خواند و برای متن داخل تصویر از OCR آفلاین فارسی و انگلیسی استفاده می‌کند. OCR برای بررسی ناحیه است؛ محل کلیک با کادر تعیین می‌شود، نه با متن تشخیص‌داده‌شده.

| قابلیت | گزینه‌ها |
| --- | --- |
| زمان‌بندی | شروع فوری یا در ساعت مشخص؛ توقف با تعداد کلیک یا زمان پایان |
| فاصلهٔ کلیک‌ها | فاصلهٔ ثابت یا بازهٔ تصادفی؛ برای فاصلهٔ ثابت حداقل و حداکثر را برابر بگذارید |
| نوع و محل کلیک | کلیک چپ، راست یا دابل‌کلیک؛ در مرکز کادر یا نقطه‌ای تصادفی در آن |
| گزارش زنده | تعداد کلیک‌ها، زمان، خطاها و دکمهٔ توقف |

## نصب از GitHub

۱. [فایل ZIP پروژه](https://github.com/saghafiaa120-ai/Auto-clicker-extension/archive/refs/heads/master.zip) را دانلود و استخراج کنید.

۲. در Chrome به `chrome://extensions` و در Edge به `edge://extensions` بروید.

۳. **Developer mode** و بعد **Load unpacked** را انتخاب کنید. پوشه‌ای را باز کنید که فایل [manifest.json](manifest.json) مستقیماً در آن قرار دارد، نه فایل ZIP یا پوشهٔ بالاتر.

۴. یک صفحهٔ وب معمولی را باز کنید و روی آیکون افزونه بزنید. در صورت نیاز آن را از منوی افزونه‌ها به نوار ابزار سنجاق کنید.

برای به‌روزرسانی نصب دستی، عملیات فعال را متوقف کنید، فایل‌های پوشهٔ نصب را با نسخهٔ تازه جایگزین کنید و در صفحهٔ افزونه‌ها **Reload** را بزنید. سپس تب موردنظر را بازخوانی کنید.

## اولین اجرا

۱. روی صفحه‌ای که اجازهٔ آزمایش آن را دارید، «انتخاب ناحیه روی صفحه» را بزنید و دور یک دکمهٔ آزمایشی کادر بکشید. با **Esc** می‌توانید انتخاب را لغو کنید.

۲. پیش‌نمایش و متن را بررسی و ناحیه را تأیید کنید.

۳. برای یک آزمایش کوتاه، شروع فوری، ۳ کلیک، فاصلهٔ ثابت ۱۰۰۰ میلی‌ثانیه و کلیک در مرکز را انتخاب کنید. اگر زمان پایان را غیرفعال می‌کنید، تعداد کلیک باید محدود بماند.

۴. عملیات را شروع کنید و شمارنده را در پنل ببینید. دکمهٔ «توقف عملیات» اجرای فعال را متوقف می‌کند.

## حالت‌های اجرا و محدودیت‌ها

- **شبیه‌سازی:** رویدادهای کلیک را در صفحه می‌فرستد و به اتصال دیباگر نیاز ندارد.
- **CDP:** ورودی را از طریق Chrome DevTools Protocol می‌فرستد. مرورگر ممکن است هنگام اتصال نوار اشکال‌زدایی نشان دهد.
- پنل در صفحات داخلی مرورگر مثل `chrome://` و `edge://` یا فروشگاه افزونه‌ها باز نمی‌شود.
- اگر OCR نتیجه‌ای نداد، تب را فعال نگه دارید، کل متن را در قسمت قابل‌مشاهدهٔ صفحه قرار دهید و کادر را دوباره انتخاب کنید. اگر جای دکمه با تغییر چیدمان صفحه جابه‌جا شد، ناحیه را دوباره انتخاب کنید.
- افزونه به یک تب مشخص وابسته است. بستن آن تب اجرای فعال را متوقف می‌کند. بازخوانی صفحه الزاماً عملیات را متوقف نمی‌کند؛ برای توقف از دکمهٔ خود پنل استفاده کنید.
- از افزونه فقط روی صفحه‌ها و کارهایی استفاده کنید که اجازهٔ خودکارسازی آن‌ها را دارید.

## حریم خصوصی و مجوزها

OCR روی دستگاه انجام می‌شود. موتور و مدل‌های فارسی و انگلیسی همراه افزونه‌اند و تصویر برای OCR به سرویس بیرونی فرستاده نمی‌شود. تنظیمات و وضعیت عملیات در حافظهٔ محلی افزونه ذخیره می‌شوند.

| مجوز | کاربرد |
| --- | --- |
| `activeTab`، `tabs`، `scripting` | دسترسی به تب، نمایش پنل و گرفتن پیش‌نمایش از بخش قابل‌مشاهده |
| `storage`، `alarms` | ذخیرهٔ تنظیمات و وضعیت و پشتیبانی از زمان‌بندی |
| `offscreen` | برش تصویر و اجرای OCR خارج از پنل |
| `debugger` | ارسال ورودی در حالت CDP |
| `<all_urls>` | دسترسی میزبان برای کار روی صفحات وب مجاز؛ محدودیت‌های مرورگر همچنان برقرارند |

</div>

## English quick start

Smart Auto Clicker is a Chrome and Edge extension with a Persian interface. Select a region, preview its page text or run offline Persian/English OCR, then schedule clicks within that region.

1. [Download and extract the ZIP](https://github.com/saghafiaa120-ai/Auto-clicker-extension/archive/refs/heads/master.zip).
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
3. Open an ordinary web page you’re authorized to test. Click the extension icon, draw a rectangle, review the preview, and confirm the selection.
4. Set a click count or an end time, choose an interval, and start. Use **Stop** in the panel to end the run. The two interval values must match for a fixed delay.

If the panel won’t open, try a normal web tab rather than a browser settings or extensions-store page. If OCR returns no text, keep the target tab active and make sure the text is fully visible when you select it.

## Project layout

| Path | Purpose |
| --- | --- |
| [`manifest.json`](manifest.json) | Manifest V3 configuration and permissions |
| [`background.js`](background.js) | Tab capture, scheduling, and CDP input |
| [`content/content.js`](content/content.js) | In-page panel, region selection, and simulated clicks |
| [`offscreen/offscreen.js`](offscreen/offscreen.js) | Local image cropping and OCR |
| [`vendor/`](vendor/) | Bundled Tesseract.js, WASM, and language data |

## Report an issue

[Open an issue](https://github.com/saghafiaa120-ai/Auto-clicker-extension/issues) with your browser and extension versions, the click mode, steps to reproduce, and any visible error. Remove private page content from screenshots or logs before sharing them.
