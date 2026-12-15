/* اتوکلیکر هوشمند — سرویس‌ورکر پس‌زمینه
 * وظایف: تزریق اسکریپت صفحه، عکس‌برداری از ناحیه، موتور زمان‌بندی و اجرای کلیک واقعی (CDP)
 */

const JOB_KEY = 'acx_job';
const ALARM = 'acx_keepalive';

let job = null;          // وضعیت جاری کار
let loopTimer = null;    // تایمر حلقه کلیک
let keepAliveTimer = null;
let attachedTabs = new Set();
let restoring = false;
let ready = null;        // وعده آماده‌شدن وضعیت پس از راه‌اندازی مجدد
let preparingFor = null;     // startTs در حال آماده‌سازی نقطه
let prepareFailedFor = null; // startTs که آماده‌سازی آن ناموفق بود

/* ---------------------------------------------------------------- ابزارها */

const rand = (a, b) => {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return Math.round(lo + Math.random() * (hi - lo));
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const now = () => Date.now();

function log(msg, kind = 'info') {
  if (!job) return;
  job.logs.unshift({ t: now(), msg, kind });
  if (job.logs.length > 60) job.logs.length = 60;
}

async function saveJob() {
  await chrome.storage.local.set({ [JOB_KEY]: job });
}

/* ------------------------------------------------------- تزریق اسکریپت صفحه */

async function pingContent(tabId) {
  try {
    const r = await chrome.tabs.sendMessage(tabId, { type: 'ACX_PING' });
    return !!(r && r.ok);
  } catch (e) {
    return false;
  }
}

async function ensureContent(tabId) {
  if (await pingContent(tabId)) return true;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content/content.js'],
    });
  } catch (e) {
    throw new Error('امکان دسترسی به این صفحه نیست: ' + (e.message || e));
  }
  for (let i = 0; i < 20; i++) {
    if (await pingContent(tabId)) return true;
    await sleep(100);
  }
  throw new Error('اسکریپت صفحه بارگذاری نشد.');
}

/* ------------------------------------------------------------ عکس‌برداری */

async function captureTab(windowId) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  return dataUrl;
}

/* ------------------------------------------------------------ سند OCR */

let offscreenReady = null;
const ocrTargets = new Map(); // requestId -> tabId

async function ensureOffscreen() {
  if (offscreenReady) return offscreenReady;
  offscreenReady = (async () => {
    const url = chrome.runtime.getURL('offscreen/offscreen.html');
    try {
      if (chrome.runtime.getContexts) {
        const ctx = await chrome.runtime.getContexts({
          contextTypes: ['OFFSCREEN_DOCUMENT'],
          documentUrls: [url],
        });
        if (ctx && ctx.length) return;
      }
    } catch (e) { /* ادامه با ساخت سند */ }

    try {
      await chrome.offscreen.createDocument({
        url,
        reasons: ['WORKERS'],
        justification: 'اجرای موتور OCR برای خواندن متن داخل ناحیه انتخاب‌شده',
      });
    } catch (e) {
      if (!/single offscreen|single Offscreen|already/i.test(String(e && e.message ? e.message : e))) throw e;
    }
  })().catch((e) => {
    offscreenReady = null;
    throw e;
  });
  return offscreenReady;
}

async function analyzeRegion(tabId, windowId, requestId, rect, viewport, dpr) {
  await ensureOffscreen();

  const [active] = await chrome.tabs.query({ active: true, windowId });
  if (!active || active.id !== tabId) throw new Error('تب انتخاب‌شده دیگر فعال نیست.');
  const dataUrl = await captureTab(windowId);
  const [after] = await chrome.tabs.query({ active: true, windowId });
  if (!after || after.id !== tabId) throw new Error('تب هنگام عکس‌برداری تغییر کرد.');

  const crop = await chrome.runtime.sendMessage({
    type: 'OFF_CROP',
    dataUrl,
    rect,
    viewport,
    dpr,
  });
  if (!crop || !crop.ok) throw new Error((crop && crop.error) || 'برش تصویر ناموفق بود');

  chrome.tabs.sendMessage(tabId, {
    type: 'ACX_CAPTURE_RESULT',
    requestId,
    cropUrl: crop.cropUrl,
    truncated: !!crop.truncated,
  }).catch(() => {});

  ocrTargets.set(requestId, tabId);
  chrome.runtime.sendMessage({
    type: 'OFF_OCR',
    requestId,
    imageUrl: crop.cropUrl,
  }).then((res) => {
    ocrTargets.delete(requestId);
    chrome.tabs.sendMessage(tabId, {
      type: 'ACX_OCR_RESULT',
      requestId,
      ok: !!(res && res.ok),
      text: res ? res.text : '',
      confidence: res ? res.confidence : null,
      error: res ? res.error : 'پاسخی از موتور OCR دریافت نشد',
    }).catch(() => {});
  }).catch((e) => {
    ocrTargets.delete(requestId);
    chrome.tabs.sendMessage(tabId, {
      type: 'ACX_OCR_RESULT',
      requestId,
      ok: false,
      error: String(e && e.message ? e.message : e),
    }).catch(() => {});
  });

  return { ok: true };
}

/* ------------------------------------------------------- دیباگر (کلیک واقعی) */

async function attachDebugger(tabId) {
  if (attachedTabs.has(tabId)) return true;
  try {
    await chrome.debugger.attach({ tabId }, '1.3');
    attachedTabs.add(tabId);
    return true;
  } catch (e) {
    const m = String(e && e.message ? e.message : e);
    if (/already attached/i.test(m)) {
      attachedTabs.add(tabId);
      return true;
    }
    throw new Error('اتصال دیباگر ممکن نشد: ' + m);
  }
}

async function detachDebugger(tabId) {
  if (!attachedTabs.has(tabId)) return;
  try { await chrome.debugger.detach({ tabId }); } catch (e) { /* نادیده */ }
  attachedTabs.delete(tabId);
}

chrome.debugger.onDetach.addListener((src) => {
  if (src.tabId) attachedTabs.delete(src.tabId);
});

/* --------------------------------------------------------------- اجرای کلیک */

async function cdpClick(tabId, x, y, clickType, pointerReady) {
  await attachDebugger(tabId);
  const send = (params) => chrome.debugger.sendCommand({ tabId }, 'Input.dispatchMouseEvent', params);

  const button = clickType === 'right' ? 'right' : 'left';
  const buttons = button === 'right' ? 2 : 1;

  if (!pointerReady) await send({ type: 'mouseMoved', x, y, button: 'none', buttons: 0 });

  if (clickType === 'double') {
    for (const clickCount of [1, 2]) {
      await send({ type: 'mousePressed', x, y, button, buttons, clickCount });
      await send({ type: 'mouseReleased', x, y, button, buttons: 0, clickCount });
    }
  } else {
    await send({ type: 'mousePressed', x, y, button, buttons, clickCount: 1 });
    await send({ type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1 });
  }
}

async function resolvePoint() {
  const res = await chrome.tabs.sendMessage(job.tabId, {
    type: 'ACX_RESOLVE_POINT',
    rect: job.rect,
    mode: job.target,
  });
  if (!res || !res.ok) throw new Error((res && res.error) || 'نقطه کلیک پیدا نشد');
  return res.point;
}

async function doClick() {
  const current = job;
  // در حالت سرخط، نقطه از قبل آماده شده تا در لحظه شلیک تأخیری ایجاد نشود
  const prepared = job.prepared && now() - job.prepared.at < 30000 ? job.prepared.point : null;
  const point = prepared || await resolvePoint();
  if (job !== current || current.state !== 'active') return;

  if (job.clickMode === 'cdp') {
    await cdpClick(job.tabId, point.x, point.y, job.clickType, !!prepared);
  } else {
    const res = await chrome.tabs.sendMessage(job.tabId, {
      type: 'ACX_SIM_CLICK',
      point,
      clickType: job.clickType,
    });
    if (!res || !res.ok) throw new Error((res && res.error) || 'کلیک شبیه‌سازی‌شده ناموفق بود');
  }

  if (job !== current || current.state !== 'active') return;
  job.stats.clicks += 1;
  job.stats.lastPoint = point;
  job.stats.lastClickAt = now();
}

/* ------------------------------------------------------------- حلقه زمان‌بندی */

function schedule(ms) {
  clearTimeout(loopTimer);
  loopTimer = setTimeout(tick, Math.max(0, ms));
}

/* آماده‌سازی برای سرخط بعدی (تکرار روزانه) */
function nextDailyTs(ts) {
  // همان ساعتِ دیواری در روز بعد؛ روزهایی که مرورگر خاموش بوده هم رد می‌شوند
  const d = new Date(ts);
  do {
    d.setDate(d.getDate() + 1);
  } while (d.getTime() <= now());
  return d.getTime();
}

function rearmDaily() {
  const span = job.endTs ? job.endTs - job.startTs : 0;
  job.startTs = nextDailyTs(job.startTs);
  job.endTs = span > 0 ? job.startTs + span : null;
  job.stats.clicks = 0;
  job.stats.errors = 0;
  job.stats.startedAt = null;
  job.stats.lastClickAt = null;
  job.stats.lastPoint = null;
  job.stats.nextClickAt = job.startTs;
  job.prepared = null;
  job.phase = 'waiting';
  prepareFailedFor = null;
  const d = new Date(job.startTs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  log(`سری امروز کامل شد؛ منتظر نوبت بعدی (${hh}:${mm}:${ss}) هستم.`, 'ok');
}

/* برنامه‌ریزی بیدارباش: دورتر با گام ۵۰۰ms، نزدیک هدف دقیقاً روی لحظه کلیک */
function scheduleUntil(targetTs) {
  const left = targetTs - now();
  if (left <= 0) return schedule(0);
  if (left > 1500) return schedule(500);
  return schedule(left + 1);
}

/* در حالت سرخط، نقطه کلیک و اتصال دیباگر را چند ثانیه قبل آماده می‌کنیم */
async function prepareTick() {
  if (!job || job.state !== 'active' || job.prepared) return;
  const target = job.startTs;
  const tabId = job.tabId;

  // ابتدا دیباگر وصل می‌شود (نوار دیباگر ممکن است ارتفاع دید را تغییر دهد) و سپس نقطه حساب می‌شود
  if (job.clickMode === 'cdp' && !attachedTabs.has(tabId)) {
    try { await attachDebugger(tabId); } catch (e) { /* در لحظه کلیک دوباره تلاش می‌شود */ }
    await sleep(180);
  }

  const point = await resolvePoint();
  if (!job || job.state !== 'active' || job.startTs !== target) return;
  job.prepared = { point, at: now() };

  if (job.clickMode === 'cdp') {
    // جابه‌جایی نشانگر از قبل انجام می‌شود تا در لحظه شلیک فقط فشردن و رهاکردن ارسال شود
    try {
      await chrome.debugger.sendCommand({ tabId }, 'Input.dispatchMouseEvent', {
        type: 'mouseMoved', x: point.x, y: point.y, button: 'none', buttons: 0,
      });
    } catch (e) { /* نادیده */ }
  }
}

async function tick() {
  if (!job || job.state !== 'active') return;
  const t = now();

  // تکرار روزانه: اگر نوبت امروز گذشته، برای فردا آماده شو
  if (job.repeatDaily && job.endTs && t >= job.endTs) {
    rearmDaily();
    await report();
    schedule(0);
    return;
  }

  if (t < job.startTs) {
    if (job.phase !== 'waiting') {
      job.phase = 'waiting';
      job.stats.nextClickAt = job.startTs;
      await report();
    } else if (job.stats.nextClickAt !== job.startTs) {
      job.stats.nextClickAt = job.startTs;
      await report();
    }

    // آماده‌سازی زودهنگام سرخط
    const left = job.startTs - t;
    if (job.tickMode && left <= 4000 && !job.prepared
      && preparingFor !== job.startTs && prepareFailedFor !== job.startTs) {
      preparingFor = job.startTs;
      prepareTick().then(
        () => { preparingFor = null; },
        (e) => {
          preparingFor = null;
          prepareFailedFor = job ? job.startTs : null;
          log('آماده‌سازی سرخط ناموفق بود؛ در لحظه کلیک دوباره تلاش می‌شود: ' + String(e && e.message ? e.message : e), 'warn');
        },
      );
    }

    scheduleUntil(job.startTs);
    return;
  }

  if (job.endTs && t >= job.endTs) {
    if (job.repeatDaily) { rearmDaily(); await report(); schedule(0); return; }
    return finish('done', 'زمان پایان فرا رسید.');
  }
  if (job.count > 0 && job.stats.clicks >= job.count) {
    if (job.repeatDaily) { rearmDaily(); await report(); schedule(0); return; }
    return finish('done', 'تعداد کلیک‌های تعیین‌شده کامل شد.');
  }

  if (job.phase !== 'running') {
    job.phase = 'running';
    job.stats.startedAt = t;
    log('شروع کلیک‌زنی', 'ok');
  }

  try {
    await doClick();
    if (!job || job.state !== 'active' || !job.stats.lastPoint) return;
    log(`کلیک ${job.stats.clicks} روی (${Math.round(job.stats.lastPoint.x)}, ${Math.round(job.stats.lastPoint.y)})`);
  } catch (e) {
    job.stats.errors += 1;
    log(String(e.message || e), 'err');
    if (job.stats.errors > 25) return finish('error', 'خطاهای پیاپی؛ عملیات متوقف شد.');
  }

  if (!job || job.state !== 'active') return;
  if (job.count > 0 && job.stats.clicks >= job.count) {
    if (job.repeatDaily) { rearmDaily(); await report(); schedule(0); return; }
    return finish('done', 'تعداد کلیک‌های تعیین‌شده کامل شد.');
  }
  const delay = rand(job.minMs, job.maxMs);
  job.stats.nextClickAt = now() + delay;
  await report();
  schedule(delay);
}

/* ----------------------------------------------------------- شروع / پایان کار */

async function startJob(cfg, tabId) {
  if (job && job.state === 'active') throw new Error('یک عملیات در حال اجراست.');
  if (!tabId) throw new Error('تب مبدأ مشخص نیست.');
  if (!cfg || !cfg.rect || ![cfg.rect.x, cfg.rect.y, cfg.rect.w, cfg.rect.h].every(Number.isFinite) || cfg.rect.w <= 0 || cfg.rect.h <= 0 || !Number.isFinite(cfg.startTs) || !Number.isFinite(cfg.minMs) || !Number.isFinite(cfg.maxMs) || cfg.minMs < 1 || cfg.maxMs < cfg.minMs || !Number.isInteger(cfg.count || 0) || (cfg.count || 0) < 0 || (cfg.endTs && (!Number.isFinite(cfg.endTs) || cfg.endTs <= cfg.startTs))) {
    throw new Error('تنظیمات زمان‌بندی یا ناحیه معتبر نیست.');
  }

  const tab = await chrome.tabs.get(tabId);
  if (!tab) throw new Error('تب موردنظر پیدا نشد.');

  await ensureContent(tabId);

  job = {
    state: 'active',
    phase: 'waiting',
    tabId,
    windowId: tab.windowId,
    rect: cfg.rect,
    target: cfg.target || 'random',
    clickMode: cfg.clickMode || 'cdp',
    clickType: cfg.clickType || 'left',
    startTs: cfg.startTs,
    endTs: cfg.endTs || null,
    count: cfg.count || 0,
    repeatDaily: !!cfg.repeatDaily,
    tickMode: !!cfg.tickMode,
    minMs: cfg.minMs,
    maxMs: cfg.maxMs,
    createdAt: now(),
    prepared: null,
    stats: { clicks: 0, errors: 0, startedAt: null, lastClickAt: null, nextClickAt: null, lastPoint: null },
    logs: [],
  };
  preparingFor = null;
  prepareFailedFor = null;

  if (job.clickMode === 'cdp') {
    try {
      await attachDebugger(job.tabId);
    } catch (e) {
      job.clickMode = 'sim';
      log('دیباگر در دسترس نبود؛ به حالت شبیه‌سازی تغییر کرد.', 'warn');
    }
  }

  log('عملیات ثبت شد.', 'ok');
  await saveJob();
  startKeepAlive();
  await report();
  schedule(0);
  return snapshot();
}

async function finish(state, reason) {
  if (!job) return;
  clearTimeout(loopTimer);
  job.state = state;
  job.finishedAt = now();
  job.finishReason = reason || '';
  job.prepared = null;
  log(reason || 'پایان', state === 'error' ? 'err' : 'ok');
  stopKeepAlive();
  await detachDebugger(job.tabId);
  await saveJob();
  await report();
}

async function stopJob() {
  if (!job || job.state !== 'active') return snapshot();
  await finish('stopped', 'توسط کاربر متوقف شد.');
  return snapshot();
}

function snapshot() {
  if (!job) return null;
  return JSON.parse(JSON.stringify(job));
}

/* ---------------------------------------------------------------- گزارش‌دهی */

async function report() {
  await saveJob();
  const snap = snapshot();
  chrome.runtime.sendMessage({ type: 'ACX_JOB_UPDATE', job: snap }).catch(() => {});
  if (job && job.tabId != null) {
    chrome.tabs.sendMessage(job.tabId, { type: 'ACX_JOB_UPDATE', job: snap }).catch(() => {});
  }
}

/* ------------------------------------------------------- زنده‌نگه‌داشتن ورکر */

function startKeepAlive() {
  stopKeepAlive();
  keepAliveTimer = setInterval(() => {
    chrome.runtime.getPlatformInfo().catch(() => {});
  }, 20000);
  chrome.alarms.create(ALARM, { periodInMinutes: 0.5 });
}

function stopKeepAlive() {
  clearInterval(keepAliveTimer);
  keepAliveTimer = null;
  chrome.alarms.clear(ALARM);
}

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM && job && job.state === 'active') {
    // اگر سرویس‌ورکر دوباره بیدار شده، حلقه را از نو راه‌اندازی کن
    if (!loopTimer) schedule(0);
  }
});

/* --------------------------------------------------------- بازیابی پس از ری‌استارت */

async function restore() {
  if (restoring) return;
  restoring = true;
  try {
    const data = await chrome.storage.local.get(JOB_KEY);
    job = data[JOB_KEY] || null;
    preparingFor = null;
    prepareFailedFor = null;
    if (job && job.state === 'active') {
      job.prepared = null; // نقطه ذخیره‌شده پس از راه‌اندازی مجدد معتبر نیست
      const tab = await chrome.tabs.get(job.tabId).catch(() => null);
      if (!tab) {
        job.state = 'error';
        job.finishReason = 'تب بسته شده است.';
        await saveJob();
      } else {
        loopTimer = null;
        startKeepAlive();
        schedule(0);
      }
    }
  } finally {
    restoring = false;
  }
}

chrome.runtime.onStartup.addListener(() => { ready = restore().catch(() => {}); });
chrome.runtime.onInstalled.addListener(() => { ready = restore().catch(() => {}); });

/* --------------------------------------------------------- رویدادهای تب و پنجره */

chrome.tabs.onRemoved.addListener((tabId) => {
  attachedTabs.delete(tabId);
  if (job && job.state === 'active' && job.tabId === tabId) {
    finish('error', 'تب موردنظر بسته شد.');
  }
});

/* --------------------------------------------------------------- پیام‌رسانی */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (ready) await ready;
    switch (msg && msg.type) {
      case 'ACX_UI_FONTS': {
        if (!sender.tab) return { ok: false };
        const fonts = await Promise.all(['Regular', 'Bold'].map(async (weight) => {
          const response = await fetch(chrome.runtime.getURL('assets/fonts/Vazirmatn-' + weight + '.woff2'));
          if (!response.ok) throw new Error('Font asset unavailable');
          const bytes = new Uint8Array(await response.arrayBuffer());
          let binary = '';
          for (let i = 0; i < bytes.length; i += 8192) {
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
          }
          return btoa(binary);
        }));
        let logo = null;
        try {
          const response = await fetch(chrome.runtime.getURL('icons/Neon Auto Clicker Icon.png'));
          if (!response.ok) throw new Error('Logo asset unavailable');
          const bitmap = await createImageBitmap(await response.blob());
          const canvas = new OffscreenCanvas(96, 96);
          const ctx = canvas.getContext('2d');
          const scale = Math.min(96 / bitmap.width, 96 / bitmap.height);
          const w = bitmap.width * scale, h = bitmap.height * scale;
          ctx.drawImage(bitmap, (96 - w) / 2, (96 - h) / 2, w, h);
          bitmap.close();
          const pixels = ctx.getImageData(0, 0, 96, 96).data;
          let binary = '';
          for (let i = 0; i < pixels.length; i += 8192) {
            binary += String.fromCharCode(...pixels.subarray(i, i + 8192));
          }
          logo = btoa(binary);
        } catch (e) { /* inline icon remains available */ }
        return { ok: true, fonts, logo };
      }

      case 'ACX_ENSURE_CONTENT': {
        await ensureContent(msg.tabId);
        const tab = await chrome.tabs.get(msg.tabId);
        return { ok: true, windowId: tab.windowId };
      }

      case 'ACX_CAPTURE': {
        const dataUrl = await captureTab(msg.windowId);
        return { ok: true, dataUrl };
      }

      case 'ACX_ANALYZE': {
        if (!sender.tab) throw new Error('تب مبدأ مشخص نیست');
        await analyzeRegion(sender.tab.id, sender.tab.windowId, msg.requestId, msg.rect, msg.viewport, msg.dpr);
        return { ok: true };
      }

      case 'OFF_PROGRESS': {
        const tabId = ocrTargets.get(msg.requestId);
        if (tabId) {
          chrome.tabs.sendMessage(tabId, {
            type: 'ACX_OCR_PROGRESS',
            requestId: msg.requestId,
            progress: msg.progress,
          }).catch(() => {});
        }
        return { ok: true };
      }

      case 'ACX_START_JOB': {
        if (!sender.tab) throw new Error('تب مبدأ مشخص نیست');
        const snap = await startJob(msg.config, sender.tab.id);
        return { ok: true, job: snap };
      }

      case 'ACX_STOP_JOB':
        return { ok: true, job: await stopJob() };

      case 'ACX_GET_JOB':
        return { ok: true, job: snapshot() };

      case 'ACX_CLEAR_JOB': {
        if (job && job.state === 'active') await stopJob();
        job = null;
        await chrome.storage.local.remove(JOB_KEY);
        return { ok: true };
      }

      case 'ACX_SELECTION_CANCEL':
      case 'ACX_SELECTION_DONE': {
        chrome.runtime.sendMessage({ ...msg, tabId: sender.tab ? sender.tab.id : null }).catch(() => {});
        return { ok: true };
      }

      case 'ACX_PANEL_OPENED':
        return { ok: true };

      default:
        return { ok: false, error: 'پیام ناشناخته' };
    }
  })().then(sendResponse, (e) => sendResponse({ ok: false, error: String(e && e.message ? e.message : e) }));
  return true;
});

/* --------------------------------------------------- دکمه افزونه: باز/بستن پنل */

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab || !tab.id) return;
  try {
    await ensureContent(tab.id);
    await chrome.tabs.sendMessage(tab.id, { type: 'ACX_TOGGLE_PANEL' });
  } catch (e) {
    chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    chrome.action.setTitle({ tabId: tab.id, title: 'این صفحه پشتیبانی نمی‌شود' });
  }
});

/* راه‌اندازی اولیه */
ready = restore().catch(() => {});
