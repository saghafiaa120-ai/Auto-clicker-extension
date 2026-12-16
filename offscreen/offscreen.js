/* سند offscreen: برش تصویر ناحیه، پیش‌پردازش تصویر و اجرای OCR با Tesseract (کاملاً آفلاین) */

const workers = new Map();   // workerKey -> Promise<worker>
let activeProgress = null;   // callback پیشرفت درخواست جاری
let queue = Promise.resolve();

function createWorkerFor(lang, key) {
  return Tesseract.createWorker(lang, 1, {
    workerPath: chrome.runtime.getURL('vendor/tesseract/worker.min.js'),
    corePath: chrome.runtime.getURL('vendor/core'),
    langPath: chrome.runtime.getURL('vendor/lang'),
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: (m) => {
      if (activeProgress) activeProgress(m);
    },
  }).catch((e) => {
    workers.delete(key);
    throw e;
  });
}

/* هر کلید یک ورکر مستقل است. ورکر تایمر جداست تا وایت‌لیست ارقام روی آن
 * قفل شود و روی ورکرهای متن معمولی اثر نگذارد. */
function getWorker(key, lang) {
  const k = key || lang || 'eng';
  if (!workers.has(k)) workers.set(k, createWorkerFor(lang || k, k));
  return workers.get(k);
}

/* اجرای درخواست‌های OCR به‌صورت سریالی تا تنظیمات پارامترها و پیشرفت قاطی نشود */
function enqueue(fn) {
  const run = queue.then(fn, fn);
  queue = run.then(() => {}, () => {});
  return run;
}

/* ------------------------------------------------------------ ابزار تصویر */

async function loadImage(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  return createImageBitmap(blob);
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function cropBox(img, rect, viewport, dpr) {
  // مقیاس واقعی تصویر: هر پیکسل CSS چند پیکسل تصویر است
  let scale = viewport && viewport.w > 0 ? img.width / viewport.w : (dpr && dpr > 0 ? dpr : 1);
  if (!Number.isFinite(scale) || scale <= 0) scale = 1;

  const wanted = {
    x: Math.round(rect.x * scale),
    y: Math.round(rect.y * scale),
    w: Math.max(1, Math.round(rect.w * scale)),
    h: Math.max(1, Math.round(rect.h * scale)),
  };

  const sx = Math.max(0, Math.min(wanted.x, img.width - 1));
  const sy = Math.max(0, Math.min(wanted.y, img.height - 1));
  const sw = Math.max(1, Math.min(wanted.w, img.width - sx));
  const sh = Math.max(1, Math.min(wanted.h, img.height - sy));
  const truncated = sw < wanted.w - 1 || sh < wanted.h - 1;
  return { sx, sy, sw, sh, truncated };
}

/* برش ناحیه از تصویر کامل تب (برای پیش‌نمایش و OCR) */
async function cropRegion(dataUrl, rect, viewport, dpr, mode) {
  const img = await loadImage(dataUrl);
  const { sx, sy, sw, sh, truncated } = cropBox(img, rect, viewport, dpr);

  // ۱) تصویر پیش‌نمایش با ابعاد اصلی
  const preview = makeCanvas(sw, sh);
  const pctx = preview.getContext('2d');
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const previewUrl = preview.toDataURL('image/png');

  // ۲) تصویر پردازش‌شده برای OCR
  const ocrUrl = buildOcrImage(img, sx, sy, sw, sh, mode);
  img.close();
  return { previewUrl, ocrUrl, truncated };
}

/* بزرگ‌نمایی + خاکستری‌سازی + نرمال‌سازی کنتراست + حذف پس‌زمینه تیره + آستانه اوتسو + حذف حاشیه خالی */
function buildOcrImage(img, sx, sy, sw, sh, mode) {
  const timerMode = mode === 'timer';
  let factor;
  if (timerMode) {
    // برای ارقام تایمر ارتفاع را دست‌کم به ~۹۰ پیکسل می‌رسانیم
    factor = Math.max(2, Math.min(6, Math.ceil(90 / Math.max(1, sh))));
  } else {
    factor = Math.min(sw, sh) < 40 ? 4 : (Math.min(sw, sh) < 90 ? 3 : 2);
  }

  let w = Math.max(1, Math.round(sw * factor));
  let h = Math.max(1, Math.round(sh * factor));
  const maxDim = 2400;
  const maxPixels = 4000000;
  if (Math.max(w, h) > maxDim) {
    const k = maxDim / Math.max(w, h);
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
  }
  if (w * h > maxPixels) {
    const k = Math.sqrt(maxPixels / (w * h));
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
  }

  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const n = w * h;
  const gray = new Uint8Array(n);
  const hist = new Uint32Array(256);

  let sum = 0;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const g = (data[j] * 299 + data[j + 1] * 587 + data[j + 2] * 114 + 500) / 1000 | 0;
    gray[i] = g;
    hist[g]++;
    sum += g;
  }

  // کشش کنتراست بر اساس صدک‌های ۱٪ و ۹۹٪
  let lo = 0;
  let hi = 255;
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc > n * 0.01) { lo = v; break; }
  }
  acc = 0;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v];
    if (acc > n * 0.01) { hi = v; break; }
  }
  if (hi - lo < 12) { lo = 0; hi = 255; }

  // پس‌زمینه تیره → معکوس‌سازی تا متن تیره روی زمینه روشن شود
  const invert = (sum / n) < 118;
  const range = Math.max(1, hi - lo);
  const norm = new Uint8Array(n);
  const normHist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    let g = ((gray[i] - lo) * 255 / range) | 0;
    if (g < 0) g = 0; else if (g > 255) g = 255;
    if (invert) g = 255 - g;
    norm[i] = g;
    normHist[g]++;
  }

  // آستانه اوتسو برای هر دو حالت متن و تایمر
  let totalSum = 0;
  for (let v = 0; v < 256; v++) totalSum += v * normHist[v];
  let sumB = 0;
  let wB = 0;
  let bestVar = -1;
  let threshold = 128;
  for (let v = 0; v < 256; v++) {
    wB += normHist[v];
    if (!wB) continue;
    const wF = n - wB;
    if (!wF) break;
    sumB += v * normHist[v];
    const mB = sumB / wB;
    const mF = (totalSum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > bestVar) { bestVar = between; threshold = v; }
  }

  // باینری‌سازی و یافتن کادر محتوای تیره (حذف حاشیه‌های خالی)
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const isText = norm[i] <= threshold;
      const b = isText ? 0 : 255;
      const j = i * 4;
      data[j] = b;
      data[j + 1] = b;
      data[j + 2] = b;
      data[j + 3] = 255;
      if (isText) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  let out = canvas;
  if (maxX >= minX && maxY >= minY) {
    const pad = Math.max(6, Math.round(Math.min(w, h) * 0.04));
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);
    if (cw > 2 && ch > 2 && (cw < w - 4 || ch < h - 4)) {
      const trimmed = makeCanvas(cw, ch);
      const tctx = trimmed.getContext('2d');
      tctx.fillStyle = '#ffffff';
      tctx.fillRect(0, 0, cw, ch);
      tctx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
      out = trimmed;
    }
  }

  return out.toDataURL('image/png');
}

/* ------------------------------------------------------- تجزیه متن تایمر */

function toLatinDigits(s) {
  return String(s)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function groupsToSeconds(parts) {
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 4) return parts[0] * 86400 + parts[1] * 3600 + parts[2] * 60 + parts[3];
  return null;
}

function parseTimerText(raw) {
  if (raw == null) return null;
  const s = toLatinDigits(String(raw)).replace(/[٫]/g, '.').replace(/[：]/g, ':').trim();
  if (!s) return null;
  const withColon = s.match(/\d+(?:[:.]\d+){1,3}/g) || [];
  for (const c of withColon) {
    const colonParts = c.split(':');
    if (colonParts.length < 2) continue;
    const nums = colonParts.map((p, i) => (i === colonParts.length - 1 ? parseFloat(p) : parseInt(p, 10)));
    if (!nums.every(Number.isFinite)) continue;
    const val = groupsToSeconds(nums);
    if (val != null && Number.isFinite(val)) return val;
  }
  const single = s.match(/\d+(?:\.\d+)?/);
  if (single) {
    const v = parseFloat(single[0]);
    return Number.isFinite(v) ? v : null;
  }
  return null;
}

/* ---------------------------------------------------------------- OCR */

function cleanText(t) {
  return String(t || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter((l, i, arr) => l || (i > 0 && arr[i - 1]))
    .join('\n')
    .trim();
}

async function recognizeWith(workerKey, lang, imageUrl, mode, psm) {
  const worker = await getWorker(workerKey, lang);
  const params = {
    tessedit_pageseg_mode: String(psm),
    preserve_interword_spaces: '1',
    user_defined_dpi: '300',
  };
  // وایت‌لیست فقط روی ورکر اختصاصی تایمر ست می‌شود؛ Tesseract نمی‌تواند پارامتر را
  // با رشتهٔ خالی به حالت اولیه برگرداند، پس ورکر تایمر نباید برای متن استفاده شود.
  if (mode === 'timer') {
    params.tessedit_pageseg_mode = '7'; // یک خط متن
    params.tessedit_char_whitelist = '0123456789:.,';
  }
  await worker.setParameters(params);
  const { data } = await worker.recognize(imageUrl);
  return {
    text: cleanText(data && data.text),
    confidence: data && typeof data.confidence === 'number' ? Math.round(data.confidence) : null,
  };
}

function score(r) {
  const len = (r.text || '').replace(/\s+/g, '').length;
  const conf = r.confidence == null ? 0 : r.confidence;
  return len * (conf / 100 + 0.25);
}

/* انتخاب مدل مناسب:
 * هر زبان ورکر جدا دارد (fas یا eng). مدل ترکیبی fas+eng در LSTM دقت را پایین می‌آورد.
 * حالت خودکار هر دو مدل را امتحان می‌کند و بهترین نتیجه را برمی‌دارد.
 */
async function runOcr(imageUrl, opts = {}) {
  const mode = opts.mode === 'timer' ? 'timer' : 'text';
  const lang = opts.lang || 'auto';

  if (mode === 'timer') {
    // ورکر مستقل تایمر با وایت‌لیست ارقام
    const res = await recognizeWith('timer', 'eng', imageUrl, 'timer', 7);
    return { ...res, lang: 'eng', psm: 7, value: parseTimerText(res.text) };
  }

  const cache = new Map();
  const attempts = [];
  const tryLang = async (code, psm) => {
    const key = code + ':' + psm;
    if (!cache.has(key)) {
      cache.set(key, (async () => {
        try {
          const r = await recognizeWith(code, code, imageUrl, 'text', psm);
          attempts.push({ lang: code, psm, confidence: r.confidence, text: (r.text || '').slice(0, 80) });
          return { ...r, workerLang: code, psm };
        } catch (e) {
          attempts.push({ lang: code, psm, error: String(e && e.message ? e.message : e) });
          return null;
        }
      })());
    }
    return cache.get(key);
  };
  const better = (a, b) => {
    if (!a) return b;
    if (!b) return a;
    return score(b) > score(a) ? b : a;
  };
  const weak = (r, limit = 58) => !r || !r.text || (r.confidence != null && r.confidence < limit);

  let best = null;
  if (lang === 'fas' || lang === 'eng') {
    best = await tryLang(lang, 6);
    if (weak(best)) best = better(best, await tryLang(lang, 3));
    if (weak(best)) {
      const other = lang === 'fas' ? 'eng' : 'fas';
      best = better(best, await tryLang(other, 6));
    }
  } else {
    best = better(await tryLang('eng', 6), await tryLang('fas', 6));
    if (weak(best)) {
      best = better(best, better(await tryLang('eng', 3), await tryLang('fas', 3)));
    }
  }

  console.debug('[ACX OCR]', {
    lang,
    attempts,
    picked: best ? { lang: best.workerLang, psm: best.psm, confidence: best.confidence } : null,
  });
  if (!best) return { text: '', confidence: null, value: null, lang };
  return { text: best.text, confidence: best.confidence, value: null, lang: best.workerLang, psm: best.psm };
}

/* -------------------------------------------------------------- پیام‌ها */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('OFF_')) return false;

  (async () => {
    if (msg.type === 'OFF_CROP') {
      const res = await cropRegion(msg.dataUrl, msg.rect, msg.viewport, msg.dpr, msg.mode || 'text');
      return { ok: true, cropUrl: res.previewUrl, ocrUrl: res.ocrUrl, truncated: res.truncated };
    }

    if (msg.type === 'OFF_OCR') {
      activeProgress = (m) => {
        chrome.runtime.sendMessage({
          type: 'OFF_PROGRESS',
          requestId: msg.requestId,
          status: m.status,
          progress: typeof m.progress === 'number' ? m.progress : null,
        }).catch(() => {});
      };
      try {
        const res = await enqueue(() => runOcr(msg.imageUrl, { lang: msg.lang, mode: msg.mode }));
        return { ok: true, ...res };
      } finally {
        activeProgress = null;
      }
    }

    if (msg.type === 'OFF_TIMER') {
      const crop = await cropRegion(msg.dataUrl, msg.rect, msg.viewport, msg.dpr, 'timer');
      try {
        const res = await enqueue(() => runOcr(crop.ocrUrl, { lang: 'eng', mode: 'timer' }));
        return { ok: true, text: res.text, value: res.value, confidence: res.confidence };
      } finally {
        activeProgress = null;
      }
    }

    if (msg.type === 'OFF_WARMUP') {
      await getWorker(msg.lang || 'eng', msg.lang || 'eng');
      return { ok: true };
    }

    return { ok: false, error: 'پیام ناشناخته' };
  })().then(sendResponse, (e) => sendResponse({ ok: false, error: String(e && e.message ? e.message : e) }));

  return true;
});
