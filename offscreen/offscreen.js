/* سند offscreen: برش تصویر ناحیه و اجرای OCR با Tesseract (کاملاً آفلاین) */

let workerPromise = null;
let progressCb = null;

function getWorker() {
  if (!workerPromise) {
    workerPromise = Tesseract.createWorker('fas+eng', 1, {
      workerPath: chrome.runtime.getURL('vendor/tesseract/worker.min.js'),
      corePath: chrome.runtime.getURL('vendor/core'),
      langPath: chrome.runtime.getURL('vendor/lang'),
      workerBlobURL: false,
      cacheMethod: 'none',
      logger: (m) => {
        if (progressCb) progressCb(m);
      },
    }).catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

async function loadImage(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  return createImageBitmap(blob);
}

async function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}

/* برش ناحیه از تصویر کامل تب */
async function cropRegion(dataUrl, rect, viewport, dpr) {
  const img = await loadImage(dataUrl);

  // مقیاس واقعی تصویر: هر پیکسل CSS چند پیکسل تصویر است
  let scale = dpr && dpr > 0 ? dpr : img.width / viewport.w;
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

  // بزرگ‌نمایی نواحی کوچک برای دقت بیشتر OCR
  const factor = Math.max(1, Math.min(3, Math.ceil(Math.max(60 / sh, 60 / sw))));

  const canvas = new OffscreenCanvas(sw * factor, sh * factor);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return { cropUrl: await blobToDataUrl(blob), truncated };
}

async function runOcr(imageUrl) {
  const worker = await getWorker();
  // حالت پیشفرض تشخیص را صریح تنظیم میکنیم تا برشهای کوچک هم خوانده شوند
  await worker.setParameters({ tessedit_pageseg_mode: '3' });
  const { data } = await worker.recognize(imageUrl);
  return {
    text: (data && data.text ? data.text : '').trim(),
    confidence: data && typeof data.confidence === 'number' ? Math.round(data.confidence) : null,
  };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('OFF_')) return false;

  (async () => {
    if (msg.type === 'OFF_CROP') {
      const res = await cropRegion(msg.dataUrl, msg.rect, msg.viewport, msg.dpr);
      return { ok: true, cropUrl: res.cropUrl, truncated: res.truncated };
    }

    if (msg.type === 'OFF_OCR') {
      progressCb = (m) => {
        chrome.runtime.sendMessage({
          type: 'OFF_PROGRESS',
          requestId: msg.requestId,
          status: m.status,
          progress: typeof m.progress === 'number' ? m.progress : null,
        }).catch(() => {});
      };
      try {
        const res = await runOcr(msg.imageUrl);
        return { ok: true, ...res };
      } finally {
        progressCb = null;
      }
    }

    if (msg.type === 'OFF_WARMUP') {
      await getWorker();
      return { ok: true };
    }

    return { ok: false, error: 'پیام ناشناخته' };
  })().then(sendResponse, (e) => sendResponse({ ok: false, error: String(e && e.message ? e.message : e) }));

  return true;
});
