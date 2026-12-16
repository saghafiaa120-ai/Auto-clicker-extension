/* اتوکلیکر هوشمند — اسکریپت داخل صفحه
 * پنل گرافیکی، انتخاب ناحیه با کشیدن کادر، استخراج متن و هماهنگی با موتور کلیک
 */
(() => {
  if (window.__ACX__) return;
  window.__ACX__ = true;

  /* ============================================================ ابزارها */

  const send = (msg) => new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(msg, (res) => {
        if (chrome.runtime.lastError) return resolve({ ok: false, error: chrome.runtime.lastError.message });
        resolve(res || { ok: false, error: 'پاسخی دریافت نشد' });
      });
    } catch (e) {
      resolve({ ok: false, error: String(e && e.message ? e.message : e) });
    }
  });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // انتظار برای دو فریم؛ با مهلت جایگزین تا در تب‌های پس‌زمینه (توقف rAF) هرگز معلق نماند
  const raf2 = () => new Promise((r) => {
    let done = false;
    const fin = () => { if (!done) { done = true; r(); } };
    requestAnimationFrame(() => requestAnimationFrame(fin));
    setTimeout(fin, 140);
  });

  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const fa = (v) => String(v).replace(/\d/g, (d) => FA_DIGITS[+d]);
  const num = (v) => {
    const s = String(v)
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[^\d.-]/g, '');
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : NaN;
  };

  const pad2 = (n) => String(n).padStart(2, '0');
  const timeStr = (ts) => {
    const d = new Date(ts);
    return fa(`${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`);
  };
  const durStr = (ms) => {
    if (ms == null || !Number.isFinite(ms)) return '—';
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return fa(h ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`);
  };

  const escapeHtml = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* ------------------------------------------------ تجزیه و قالب‌بندی تایمر */
  const toLatinDigits = (s) => String(s)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

  const groupsToSeconds = (parts) => {
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 4) return parts[0] * 86400 + parts[1] * 3600 + parts[2] * 60 + parts[3];
    return null;
  };

  // رشته‌هایی مثل «00:00:15»، «02:15»، «15.4» یا «۱۵» را به ثانیه تبدیل می‌کند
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

  function formatTimer(sec) {
    if (sec == null || !Number.isFinite(sec)) return '—';
    const t = Math.max(0, sec);
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = Math.floor(t % 60);
    const frac = t - Math.floor(t);
    const base = h ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
    return fa(base + (frac > 0.001 ? '.' + String(Math.round(frac * 1000)).padStart(3, '0') : ''));
  }

  // قالب‌بندی زمان هدف مطابق قالب تایمر صفحه (مثلاً 19:33:00 یا 00:35)
  function formatLikeTimer(seconds, sampleText) {
    const s = ((Math.round(seconds) % 86400) + 86400) % 86400;
    const colons = (String(toLatinDigits(sampleText || '')).match(/:/g) || []).length;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (colons >= 2) return `${pad2(h)}:${pad2(m)}:${pad2(sec)}`;
    if (colons === 1) return `${pad2(Math.floor(s / 60))}:${pad2(sec)}`;
    return String(s);
  }

  const rectToDoc = (r) => ({
    x: Math.round(r.left + window.scrollX),
    y: Math.round(r.top + window.scrollY),
    w: Math.round(r.width),
    h: Math.round(r.height),
  });

  /* ============================================================ وضعیت */

  const DEFAULTS = {
    startNow: true,
    startTime: '',
    endTime: '',
    noEnd: false,
    count: 20,
    noCount: false,
    minMs: 200,
    maxMs: 600,
    clickType: 'left',
    target: 'random',
    clickMode: 'cdp',
    tickMode: false,      // حالت سرخط بورس: کلیک در یک ثانیه دقیق
    tickTime: '',
    tickSource: 'system', // system = ساعت سیستم، page = تایمر داخل صفحه
    service: '',          // click | tick-system | tick-page (انتخاب‌شده در صفحهٔ اول)
    tickCount: 1,         // تعداد کلیک در همان لحظه
    repeatDaily: false,   // تکرار روزانه در همین ساعت
    timerTarget: '',      // زمان هدف روی تایمر صفحه
  };

  const state = {
    step: 0,
    rect: null,        // مختصات سند
    vpRect: null,      // مختصات دید (viewport)
    text: '',
    ocr: { status: 'idle', text: '', confidence: null, progress: 0 },
    preview: null,
    truncated: false,
    requestId: 0,
    config: { ...DEFAULTS },
    job: null,
    minimized: false,
    pos: null,
    tab: 'dom',
    selPurpose: 'click', // click | button | timer
    timerRect: null,     // مختصات سند ناحیه تایمر
    timerPreview: null,
    timerLive: null,     // { value, text, source, at } یا { error }
    timerOcr: { status: 'idle', text: '', value: null, error: '' },
    timerReading: false,
    timerReadAt: 0,
  };

  chrome.storage.local.get('acx_config', (d) => {
    if (d && d.acx_config) state.config = { ...DEFAULTS, ...d.acx_config };
    if (!state.config.startTime) state.config.startTime = nowTimeStr(10);
    if (!state.config.endTime) state.config.endTime = nowTimeStr(120);
    if (state.config.tickMode && !state.config.tickTime) state.config.tickTime = nowTimeStr(60);
    if (panelBuilt) render();
  });
  state.config.startTime = nowTimeStr(10);
  state.config.endTime = nowTimeStr(120);
  const saveConfig = () => chrome.storage.local.set({ acx_config: state.config });

  /* ============================================================ استایل */

  const CSS = `
:host{
  all:initial;position:fixed;z-index:2147483645;top:0;left:0;
  font-family:'ACX Vazirmatn',Tahoma,'Segoe UI',sans-serif;
  color-scheme:dark;--bg:#0a1222;--bg2:#12233c;--bg3:#0c1a30;--line:#283b57;--line2:#35527a;
  --fg:#eef4ff;--muted:#9fb2ca;
  --accent:#5ea8ff;--accent2:#3ec7f6;--ok:#5fe8b2;--warn:#ffc24d;--bad:#ff9d9d;
  --shadow:0 24px 64px rgba(0,0,0,.6),0 4px 16px rgba(0,0,0,.4);
}

*{box-sizing:border-box;margin:0;padding:0}
.acx{width:376px;max-width:calc(100vw - 24px);color:var(--fg);
  border:1px solid var(--line2);border-radius:19px;box-shadow:var(--shadow);overflow:hidden;
  direction:rtl;text-align:right;font-size:13.5px;line-height:1.75;animation:acxIn .22s ease-out;
  background:
    radial-gradient(120% 90% at 0% 0%,rgba(62,199,246,.08),transparent 55%),
    radial-gradient(120% 80% at 100% 100%,rgba(94,120,255,.08),transparent 55%),
    linear-gradient(180deg,#0c1b33 0%,#0a1322 100%)}
@keyframes acxIn{from{opacity:0;transform:translateY(-8px) scale(.98)}to{opacity:1;transform:none}}
.hdr{position:relative;background:linear-gradient(135deg,#122b52 0%,#16344f 55%,#1a3a56 100%);
  color:#fff;padding:13px 14px;display:flex;align-items:center;gap:10px;cursor:move;user-select:none;
  box-shadow:inset 0 -1px 0 rgba(255,255,255,.08)}
.hdr::after{content:"";position:absolute;left:14px;right:14px;bottom:-1px;height:2px;border-radius:2px;
  background:linear-gradient(90deg,transparent,var(--accent2),var(--accent),transparent);opacity:.85}
.hdr::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.55;
  background:radial-gradient(70% 90% at 82% 0%,rgba(62,199,246,.16),transparent 60%)}
.logo{width:36px;height:36px;border-radius:11px;background:linear-gradient(145deg,#0d1830,#16294a);
  display:grid;place-items:center;flex:none;border:1px solid #2f4a74;
  box-shadow:0 6px 14px rgba(0,0,0,.35),inset 0 0 12px rgba(94,168,255,.12);position:relative;z-index:1}
.logo img{width:100%;height:100%;object-fit:contain;border-radius:inherit;display:block}
.ttl{flex:1;min-width:0}
.ttl h1{font-size:15px;font-weight:700;letter-spacing:-.2px}
.ttl p{font-size:11px;opacity:.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ib{width:28px;height:28px;border-radius:9px;border:0;background:rgba(255,255,255,.16);color:#fff;
  display:grid;place-items:center;cursor:pointer;font-size:15px;line-height:1;transition:.15s}
.ib:hover{background:rgba(255,255,255,.3)}
.steps{display:flex;align-items:center;gap:4px;padding:12px 14px 4px}
.stp{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted);flex:1;min-width:0}
.stp i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-style:normal;
  font-size:11px;font-weight:700;background:var(--bg2);border:1.5px solid var(--line);color:var(--muted);flex:none;transition:.2s}
.stp span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stp.on i{background:linear-gradient(135deg,#1d5bb8,#1785c0);border-color:#6cc1ff;color:#fff;box-shadow:0 0 0 4px rgba(62,199,246,.18)}
.stp.done i{background:#12352f;border-color:#24634e;color:var(--ok)}
.stp.on span{color:var(--fg);font-weight:700}
.bar{height:1px;background:var(--line);margin:8px 14px 0}
.body{padding:14px;max-height:min(70vh,560px);overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.body::-webkit-scrollbar{width:7px}
.body::-webkit-scrollbar-track{background:transparent}
.body::-webkit-scrollbar-thumb{background:var(--line);border-radius:9px}
.card{background:linear-gradient(180deg,rgba(255,255,255,.02),transparent 60%),var(--bg2);border:1px solid var(--line);border-radius:14px;padding:12px}
.card+.card{margin-top:12px}
.card.mt{margin-top:12px}
.card.tick{border-color:rgba(62,199,246,.35);background:linear-gradient(150deg,rgba(29,91,184,.16),rgba(23,133,192,.06) 55%,transparent),var(--bg2);box-shadow:inset 0 0 24px rgba(62,199,246,.05)}
.tick-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.tick-head>div{min-width:0}
.tick-badge{display:inline-flex;align-items:center;gap:5px;background:rgba(62,199,246,.14);color:var(--accent2);border:1px solid rgba(62,199,246,.35);
  border-radius:999px;padding:2px 9px;font-size:10.5px;font-weight:700;margin-bottom:6px}
.tick-badge i{width:6px;height:6px;border-radius:50%;background:var(--accent2);animation:pulse 1s ease-in-out infinite}
.tick-toggle{flex:none;white-space:nowrap;background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:4px 10px;align-self:flex-start}
.tick-live{display:flex;align-items:center;gap:7px;margin-top:9px;background:var(--bg);border:1px solid var(--line);border-radius:11px;
  padding:7px 10px;font-size:11.5px;color:var(--muted);line-height:1.8}
.tick-live:empty{display:none}
.tick-live b{color:var(--fg);font-weight:700}
.tick-live .live-dot{width:7px;height:7px;border-radius:50%;background:var(--accent2);flex:none;animation:pulse 1s ease-in-out infinite}
.tick-repeat{justify-content:flex-start;align-items:flex-start;margin-top:10px;line-height:1.8}
.tick-repeat input{margin-top:4px;flex:none}
.form-sect[hidden]{display:none!important}
.svc-hero{text-align:center;padding:2px 4px 4px}
.svc-hero h2{font-size:15.5px;font-weight:700;line-height:1.7}
.svc-hero p{font-size:12px;color:var(--muted);line-height:1.9;margin-top:4px}
.svc-list{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.svc{width:100%;display:flex;align-items:center;gap:11px;text-align:right;cursor:pointer;font:inherit;color:var(--fg);
  background:linear-gradient(160deg,rgba(255,255,255,.04),rgba(255,255,255,.01)),var(--bg2);
  border:1px solid var(--line);border-radius:15px;padding:12px 12px;transition:.16s;position:relative;overflow:hidden}
.svc:hover{border-color:var(--accent);transform:translateY(-1px);box-shadow:0 10px 24px rgba(0,0,0,.28),inset 0 0 22px rgba(62,199,246,.06)}
.svc.on{border-color:rgba(62,199,246,.65);box-shadow:0 0 0 3px rgba(62,199,246,.12),inset 0 0 26px rgba(62,199,246,.08)}
.svc-ic{width:42px;height:42px;border-radius:12px;flex:none;display:grid;place-items:center;color:#8fd4ff;
  background:linear-gradient(145deg,#0d1830,#16294a);border:1px solid #2f4a74;box-shadow:inset 0 0 14px rgba(94,168,255,.12)}
.svc-ic svg{width:21px;height:21px}
.svc:nth-child(2) .svc-ic{color:#ffd27a;border-color:#5b4a2a;background:linear-gradient(145deg,#241a0d,#2c2416)}
.svc:nth-child(3) .svc-ic{color:#7ef0d0;border-color:#2a5b52;background:linear-gradient(145deg,#0c2422,#12302c)}
.svc-txt{flex:1;min-width:0}
.svc-txt b{display:block;font-size:13.5px;font-weight:700;line-height:1.7}
.svc-txt small{display:block;font-size:11.5px;color:var(--muted);line-height:1.8}
.svc-tag{display:inline-block;margin-top:4px;font-size:10.5px;font-weight:700;color:var(--accent2);
  background:rgba(62,199,246,.1);border:1px solid rgba(62,199,246,.28);border-radius:999px;padding:1px 8px}
.svc-arrow{flex:none;color:var(--muted);font-size:18px;line-height:1;transition:.16s}
.svc:hover .svc-arrow{color:var(--accent);transform:translateX(-3px)}
.svc-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.svc-chip{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:var(--accent2);
  background:rgba(62,199,246,.1);border:1px solid rgba(62,199,246,.32);border-radius:999px;padding:3px 10px}
.svc-chip svg{width:13px;height:13px}
.btn.sm{min-height:0;padding:8px 12px;font-size:12.5px;margin-top:8px;border-radius:10px}
.btn.sm svg{width:15px;height:15px}
.timer-prev{border-radius:11px;overflow:hidden;border:1px solid rgba(251,191,36,.35);background:
  repeating-conic-gradient(var(--bg2) 0% 25%,var(--bg) 0% 50%) 50%/14px 14px;display:grid;place-items:center;min-height:54px;max-height:110px;margin-bottom:8px}
.timer-prev img{max-width:100%;max-height:110px;display:block;object-fit:contain}
.timer-live{display:flex;align-items:center;gap:7px;background:var(--bg);border:1px solid var(--line);border-radius:11px;
  padding:7px 10px;font-size:11.5px;color:var(--muted);line-height:1.8;margin-bottom:2px;min-height:36px}
.timer-live:empty{display:none}
.timer-live b{color:var(--warn);font-weight:700;font-size:14px;letter-spacing:.5px;font-variant-numeric:tabular-nums;direction:ltr;display:inline-block}
.timer-live .live-dot{width:7px;height:7px;border-radius:50%;background:var(--warn);flex:none;animation:pulse 1s ease-in-out infinite}
.timer-live.err{color:var(--bad);border-color:rgba(252,165,165,.3)}
.rect-pill{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:7px 10px;font-size:11.5px;color:var(--muted);text-align:center;direction:ltr}
.hero{display:grid;place-items:center;text-align:center;gap:8px;padding:8px 6px 2px}
.hero svg{width:66px;height:66px;color:var(--accent)}
.hero h2{font-size:14.5px;font-weight:700}
.hero p{font-size:12px;color:var(--muted);max-width:260px}
.btn{width:100%;border:0;border-radius:12px;padding:11px 14px;font:inherit;font-weight:700;font-size:13.5px;
  cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;transition:.15s;margin-top:10px}
.btn svg{width:17px;height:17px}
.btn.pri{background:linear-gradient(135deg,#1d5bb8,#1785c0);color:#fff;box-shadow:0 8px 22px rgba(62,199,246,.32)}
.btn.pri:hover{filter:brightness(1.08);transform:translateY(-1px)}
.btn.ghost{background:var(--bg2);color:var(--fg);border:1px solid var(--line)}
.btn.ghost:hover{border-color:var(--accent);color:var(--accent)}
.btn.danger{background:linear-gradient(135deg,#ef4444,#dc2626);color:#fff;box-shadow:0 8px 20px rgba(220,38,38,.28)}
.btn:disabled{opacity:.5;cursor:not-allowed;transform:none;filter:none}
.row{display:flex;gap:8px}
.row>*{flex:1}
.lbl{font-size:12px;font-weight:700;margin:12px 0 6px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.lbl small{font-weight:400;color:var(--muted);font-size:11px}
.inp{width:100%;background:var(--bg);border:1.5px solid var(--line);border-radius:11px;padding:9px 11px;
  font:inherit;font-size:13px;color:var(--fg);outline:none;transition:.15s;direction:ltr;text-align:center}
.inp:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(59,130,246,.14)}
.inp:disabled{opacity:.45;cursor:not-allowed}
.inp[type="time"]{padding-block:8px}
.inp::-webkit-calendar-picker-indicator{opacity:.75;cursor:pointer}
.seg{display:flex;background:var(--bg2);border:1px solid var(--line);border-radius:11px;padding:3px;gap:3px}
.seg button{flex:1;border:0;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:700;
  padding:7px 6px;border-radius:9px;cursor:pointer;transition:.15s}
.seg button.on{background:linear-gradient(135deg,#1d5bb8,#1785c0);color:#fff;box-shadow:0 3px 10px rgba(62,199,246,.3)}
.chk{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--muted);cursor:pointer;user-select:none}
.chk input{width:15px;height:15px;accent-color:var(--accent);cursor:pointer}
.two{display:flex;align-items:center;gap:8px}
.two span{font-size:11.5px;color:var(--muted);flex:none}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.chip{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line);background:rgba(255,255,255,.02);color:var(--muted);border-radius:999px;padding:4px 10px;
  font:inherit;font-size:11.5px;line-height:1.6;cursor:pointer;transition:.15s}
.chip svg{width:12px;height:12px;flex:none}
.chip:hover{border-color:var(--accent);color:var(--accent)}
.chip.auto{background:rgba(62,199,246,.12);border-color:rgba(62,199,246,.4);color:var(--accent2);font-weight:700}
.acx button:focus-visible{outline:2px solid var(--accent2);outline-offset:2px}
.prev{position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:
  repeating-conic-gradient(var(--bg2) 0% 25%,var(--bg) 0% 50%) 50%/16px 16px;display:grid;place-items:center;min-height:92px;max-height:168px}
.prev img{max-width:100%;max-height:168px;display:block;object-fit:contain}
.meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.tag{background:var(--bg2);border:1px solid var(--line);border-radius:999px;padding:3px 9px;font-size:11px;color:var(--muted)}
.tag b{color:var(--fg);font-weight:700}
.tabs{display:flex;gap:4px;margin:12px 0 6px;background:var(--bg2);border:1px solid var(--line);border-radius:11px;padding:3px}
.tabs button{flex:1;border:0;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:700;
  padding:7px 6px;border-radius:9px;cursor:pointer}
.tabs button.on{background:var(--bg);color:var(--accent);box-shadow:0 2px 8px rgba(15,23,42,.08)}
.txt{background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:74px;max-height:150px;
  overflow:auto;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;font-size:12.5px;line-height:1.85;unicode-bidi:plaintext;
  scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.txt::-webkit-scrollbar,.log::-webkit-scrollbar{width:6px}
.txt::-webkit-scrollbar-track,.log::-webkit-scrollbar-track{background:transparent}
.txt::-webkit-scrollbar-thumb,.log::-webkit-scrollbar-thumb{background:var(--line);border-radius:9px}
.txt.empty{color:var(--muted);display:grid;place-items:center;text-align:center}
.spin{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:12px}
.spin i{width:15px;height:15px;border-radius:50%;border:2px solid var(--line);border-top-color:var(--accent);animation:sp .7s linear infinite;flex:none}
@keyframes sp{to{transform:rotate(360deg)}}
.pbar{height:6px;border-radius:9px;background:var(--bg2);overflow:hidden;margin-top:8px;border:1px solid var(--line)}
.pbar i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),var(--accent2));border-radius:9px;transition:width .2s}
.note{display:flex;gap:8px;align-items:flex-start;background:rgba(217,119,6,.1);border:1px solid rgba(217,119,6,.3);
  color:var(--warn);border-radius:11px;padding:8px 10px;font-size:11.5px;margin-top:10px}
.note.ok{background:rgba(5,150,105,.1);border-color:rgba(5,150,105,.3);color:var(--ok)}
.note.bad{background:rgba(220,38,38,.08);border-color:rgba(220,38,38,.3);color:var(--bad)}
.note svg{width:15px;height:15px;flex:none;margin-top:2px}
.sum{font-size:12px;line-height:2;color:var(--muted);background:var(--bg2);border:1px dashed var(--line);border-radius:11px;padding:9px 11px;margin-top:12px}
.sum:empty{display:none}
.sum b{color:var(--fg)}
#acx-err:empty{display:none}
.stats{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:10px}
.stat{background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:9px 11px}
.stat small{display:block;font-size:11px;color:var(--muted)}
.stat b{font-size:17px;font-weight:700;letter-spacing:-.3px}
.big{text-align:center;padding:6px 0 2px}
.big small{font-size:11.5px;color:var(--muted)}
.big b{display:block;font-size:27px;font-weight:700;letter-spacing:-1px;line-height:1.3}
.log{margin-top:10px;background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:8px 10px;
  max-height:104px;overflow:auto;font-size:11.5px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.log div{display:flex;gap:7px;padding:2px 0;color:var(--muted)}
.log div b{color:var(--fg);font-weight:700;flex:none}
.log div span{min-width:0;overflow-wrap:anywhere}
.log div.err{color:var(--bad)}
.log div.ok{color:var(--ok)}
.log div.warn{color:var(--warn)}
.foot{display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-top:1px solid var(--line);
  font-size:10.5px;color:var(--muted);background:var(--bg2)}
.mini .body,.mini .steps,.mini .bar,.mini .foot{display:none}
.mini .hdr{background:linear-gradient(135deg,#10213b,#1d3d64)}
.pill{display:flex;align-items:center;gap:8px;padding:10px 14px;font-size:12.5px}
.pill b{font-weight:700}
.dot{width:8px;height:8px;border-radius:50%;background:#6ee7b7;animation:pulse 1s ease-in-out infinite;flex:none}
@keyframes pulse{50%{opacity:.35}}
`;

  const CSS_OVERLAY = `
:host{all:initial;position:fixed;inset:0;z-index:2147483646;cursor:crosshair;
  font-family:'ACX Vazirmatn',Tahoma,'Segoe UI',sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
.layer{position:fixed;inset:0;background:rgba(15,23,42,.38);animation:fade .15s}
@keyframes fade{from{opacity:0}}
.box{position:fixed;border:2px solid #38bdf8;border-radius:4px;box-shadow:0 0 0 9999px rgba(15,23,42,.38),0 0 0 1px rgba(255,255,255,.6)}
.gh{position:fixed;background:rgba(56,189,248,.35);pointer-events:none}
.hint{position:fixed;top:18px;left:50%;transform:translateX(-50%);background:#0b1425;color:#edf4ff;border-radius:999px;
  padding:9px 18px;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.35);pointer-events:none;white-space:nowrap}
.badge{position:fixed;background:#24589a;color:#fff;border-radius:8px;padding:3px 8px;font-size:11.5px;font-weight:700;
  pointer-events:none;box-shadow:0 6px 16px rgba(59,130,246,.4);direction:ltr}
.frame{position:fixed;border:2px dashed #38bdf8;border-radius:6px;pointer-events:none;
  box-shadow:0 0 0 3px rgba(56,189,248,.12);transition:opacity .2s}
.frame span{position:absolute;top:-22px;right:0;background:#24589a;color:#fff;border-radius:7px;padding:2px 7px;font-size:10.5px;font-weight:700;direction:ltr}
.frame.timer{border-color:#fbbf24;box-shadow:0 0 0 3px rgba(251,191,36,.16)}
.frame.timer span{background:#b45309}
`;

  const PANEL_CSS = CSS + `
:host{font-synthesis:none}
.acx{font-family:'ACX Vazirmatn',Tahoma,'Segoe UI',sans-serif;line-height:1.75;max-height:calc(100vh - 24px);display:flex;flex-direction:column}
.acx button,.acx input,.acx select,.acx textarea{font-family:inherit}
.hdr{padding:12px 14px;gap:10px;background:linear-gradient(135deg,#122b52,#16344f 55%,#1a3a56)}
.logo{width:38px;height:38px;overflow:hidden;border:1px solid #2f4a74}
.logo canvas,.logo svg{width:100%;height:100%;display:block;position:relative;z-index:1}
.logo svg{padding:7px;color:var(--accent)}
.logo canvas[hidden],.logo svg[hidden]{display:none}
.ttl h1{font-size:15px;line-height:1.6;letter-spacing:normal}
.ttl p{font-size:11px;line-height:1.65}
.steps{padding:12px 14px 5px}
.body{min-height:0;flex:0 1 auto;padding:16px}
.hero{gap:7px;padding:4px 4px 6px}
.hero svg{width:52px;height:52px}
.hero h2{font-size:15px;line-height:1.65}
.hero p{font-size:12px;line-height:1.85}
.btn{min-height:42px}
.note{line-height:1.85}
.foot{flex:none}
`;
  let logoPixels = null;
  let uiAssetsPromise = null;
  function paintLogos() {
    if (!shadow || !logoPixels) return;
    shadow.querySelectorAll('.logo canvas').forEach(canvas => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.putImageData(new ImageData(logoPixels, 96, 96), 0, 0);
      canvas.hidden = false;
      const fallback = canvas.previousElementSibling;
      if (fallback) fallback.setAttribute('hidden', '');
    });
  }
  function loadUIAssets() {
    if (uiAssetsPromise) return uiAssetsPromise;
    uiAssetsPromise = (async () => {
      const result = await send({type:'ACX_UI_FONTS'});
      if (!result.ok) throw new Error(result.error || 'UI assets unavailable');
      if (result.logo) {
        const bytes = Uint8ClampedArray.from(atob(result.logo), ch => ch.charCodeAt(0));
        if (bytes.length === 96 * 96 * 4) {
          logoPixels = bytes;
          paintLogos();
        }
      }
      await Promise.all(result.fonts.map(async (encoded, i) => {
        const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
        const face = new FontFace('ACX Vazirmatn', bytes.buffer, {weight:i === 0 ? '400' : '700'});
        document.fonts.add(await face.load());
      }));
    })().catch(() => { uiAssetsPromise = null; });
    return uiAssetsPromise;
  }

  function applyStyle(shadow, css) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      shadow.adoptedStyleSheets = [sheet];
    } catch (e) {
      const st = document.createElement('style');
      st.textContent = css;
      shadow.appendChild(st);
    }
  }

  /* ============================================================ پنل */

  let host = null;
  let shadow = null;
  let panelBuilt = false;

  const ICON = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg><canvas width="96" height="96" hidden aria-label="لوگوی اتوکلیکر"></canvas>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    cursor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l14 8-6 1.6L10 19z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2h6"/><path d="M12 2v3"/><circle cx="12" cy="13.5" r="8"/><path d="M12 9.5v4l2.6 1.6"/></svg>',
  };

  function buildPanel() {
    if (panelBuilt) return;
    panelBuilt = true;
    try {
      const running = !!(state.job && state.job.state === 'active');
      // در هر بار باز شدن پنل، ابتدا صفحهٔ انتخاب سرویس نمایش داده می‌شود
      if (running) state.step = 4;
      else state.step = 0;
      state.minimized = running ? !!state.minimized : false;

      host = document.createElement('div');
      host.setAttribute('data-acx-ignore', '1');
      host.style.cssText = 'position:fixed;z-index:2147483645;top:18px;left:18px;';
      shadow = host.attachShadow({ mode: 'open' });
      applyStyle(shadow, PANEL_CSS);

      const wrap = document.createElement('div');
      wrap.className = 'acx';
      shadow.appendChild(wrap);
      (document.documentElement || document.body).appendChild(host);

      placePanel();
      if (!window.__ACX_RESIZE_BOUND__) {
        window.__ACX_RESIZE_BOUND__ = true;
        window.addEventListener('resize', placePanel);
      }
      render();
      bindPanelEvents();
      loadUIAssets();
    } catch (e) {
      // اگر ساخت پنل به هر دلیلی شکست خورد، وضعیت را پاک کن تا کلیک بعدی دوباره تلاش کند
      try { if (host) host.remove(); } catch (err) { /* نادیده */ }
      host = null;
      shadow = null;
      panelBuilt = false;
    }
  }

  function placePanel() {
    if (!host) return;
    const w = host.offsetWidth || Math.min(376, window.innerWidth - 24);
    if (state.pos) {
      host.style.left = clamp(state.pos.x, 6, Math.max(6, window.innerWidth - w - 6)) + 'px';
      host.style.top = clamp(state.pos.y, 6, Math.max(6, window.innerHeight - 60)) + 'px';
      return;
    }
    host.style.left = Math.max(6, window.innerWidth - w - 14) + 'px';
    host.style.top = '18px';
  }

  function panelRect() {
    return host ? host.getBoundingClientRect() : null;
  }

  function render() {
    if (!panelBuilt) return;
    const root = shadow.querySelector('.acx');
    const running = !!(state.job && state.job.state === 'active');
    const minimized = !!(state.minimized && running);
    const prevBody = root.querySelector('.body');
    const scrollTop = prevBody ? prevBody.scrollTop : 0;

    root.className = 'acx' + (minimized ? ' mini' : '');

    if (minimized) {
      const j = state.job;
      root.innerHTML = `
        <div class="hdr" data-act="drag">
          <div class="logo">${ICON.logo}</div>
          <div class="ttl"><h1>در حال کلیک‌زنی</h1><p>${fa(j.stats.clicks)} کلیک انجام شده</p></div>
          <button class="ib" data-act="stop" title="توقف">■</button>
          <button class="ib" data-act="min" title="باز کردن">▢</button>
        </div>`;
      paintLogos();
      return;
    }

    const isHome = state.step === 0;
    const steps = ['انتخاب', 'تأیید', 'زمان‌بندی', 'اجرا'];
    const stepper = isHome ? '' : steps.map((s, i) => {
      const n = i + 1;
      const cls = n === state.step ? 'on' : (n < state.step ? 'done' : '');
      return `<div class="stp ${cls}"><i>${n < state.step ? '✓' : fa(n)}</i><span>${s}</span></div>`;
    }).join('');

    let body = '';
    if (state.step === 0) body = step0();
    else if (state.step === 1) body = step1();
    else if (state.step === 2) body = state.rect ? step2() : step1();
    else if (state.step === 3) body = state.rect ? step3() : step1();
    else body = step4();

    root.innerHTML = `
      <div class="hdr" data-act="drag">
        <div class="logo">${ICON.logo}</div>
        <div class="ttl"><h1>اتوکلیکر هوشمند</h1><p>${isHome ? 'ابتدا سرویس موردنظر را انتخاب کنید' : 'انتخاب ناحیه • زمان‌بندی • اجرا'}</p></div>
        ${running ? `<button class="ib" data-act="min" title="کوچک‌کردن">—</button>` : ''}
        <button class="ib" data-act="close" title="بستن">×</button>
      </div>
      ${isHome ? '' : `<div class="steps">${stepper}</div>
      <div class="bar"></div>`}
      <div class="body">${body}</div>
      <div class="foot"><span>نسخه ۱.۳</span><span>${running ? 'عملیات در حال اجرا' : 'آماده'}</span></div>`;
    paintLogos();
    if (state.step === 3) {
      if (serviceOf() === 'tick-page') refreshTimerLive();
      updateSummary();
      refreshTickLive();
    }
    const nextBody = root.querySelector('.body');
    if (nextBody && scrollTop) nextBody.scrollTop = scrollTop;
  }

  /* ---------------------------------------------------------- گام ۰: انتخاب سرویس */

  function serviceOf() {
    const c = state.config;
    if (c.service === 'click' || c.service === 'tick-system' || c.service === 'tick-page') return c.service;
    if (c.tickMode) return c.tickSource === 'page' ? 'tick-page' : 'tick-system';
    return 'click';
  }

  function serviceLabel(svc) {
    if (svc === 'tick-system') return 'سرخط با ساعت سیستم';
    if (svc === 'tick-page') return 'سرخط با تایمر صفحه';
    return 'کلیک خودکار';
  }

  function chooseService(svc) {
    if (svc !== 'click' && svc !== 'tick-system' && svc !== 'tick-page') return;
    const prev = serviceOf();
    state.config.service = svc;
    state.config.tickMode = svc !== 'click';
    state.config.tickSource = svc === 'tick-page' ? 'page' : 'system';
    saveConfig();
    // سرویس انتخاب‌شده بلافاصله باز می‌شود؛ با تغییر سرویس، ناحیه‌های قبلی پاک می‌شوند
    if (prev !== svc) {
      clearRegion();
      clearTimerRegion();
      state.step = 1;
    } else {
      state.step = state.rect ? 3 : 1;
    }
    render();
  }

  function step0() {
    const cur = serviceOf();
    const cards = [
      {
        id: 'click', icon: ICON.cursor, title: 'کلیک خودکار',
        desc: 'کلیک دوره‌ای روی یک ناحیه با فاصلهٔ ثابت یا تصادفی، تعداد و زمان‌بندی دلخواه',
        tag: 'ساده و انعطاف‌پذیر',
      },
      {
        id: 'tick-system', icon: ICON.clock, title: 'سرخط با ساعت سیستم',
        desc: 'کلیک در یک ثانیهٔ دقیق از ساعت سیستم؛ مناسب بازگشایی بازار با امکان تکرار روزانه',
        tag: 'دقیق تا میلی‌ثانیه',
      },
      {
        id: 'tick-page', icon: ICON.timer, title: 'سرخط با تایمر صفحه',
        desc: 'خواندن ساعت یا شمارندهٔ داخل صفحه (متن یا تصویر) و کلیک در لحظهٔ رسیدن به زمان هدف',
        tag: 'مبتنی بر تایمر سایت',
      },
    ];
    return `
      <div class="svc-hero">
        <h2>چه سرویسی می‌خواهید؟</h2>
        <p>ابتدا نوع عملیات را انتخاب کنید؛ سپس ناحیه و تنظیمات مربوط به همان سرویس را انجام می‌دهید.</p>
      </div>
      <div class="svc-list">
        ${cards.map((s) => `
          <button class="svc${cur === s.id ? ' on' : ''}" data-act="service" data-service="${s.id}">
            <span class="svc-ic">${s.icon}</span>
            <span class="svc-txt">
              <b>${s.title}</b>
              <small>${s.desc}</small>
              <span class="svc-tag">${s.tag}</span>
            </span>
            <span class="svc-arrow">‹</span>
          </button>`).join('')}
      </div>
      <div class="note"><span>${ICON.warn}</span><span>پس از انتخاب سرویس، ناحیهٔ موردنظر را روی صفحه مشخص می‌کنید و سپس تنظیمات همان سرویس نمایش داده می‌شود.</span></div>`;
  }

  /* ---------------------------------------------------------- گام ۱ */

  function step1() {
    const svc = serviceOf();
    const isTick = svc !== 'click';
    const heading = isTick ? 'ناحیهٔ دکمه (محل کلیک) را مشخص کنید' : 'محدوده کلیک را مشخص کنید';
    const desc = isTick
      ? 'روی دکمه زیر بزنید و با ماوس کادری دور دکمه یا بخشی که باید در لحظهٔ سرخط کلیک شود بکشید.'
      : 'روی دکمه زیر بزنید و سپس با ماوس یک کادر دور بخش دلخواه صفحه بکشید.';
    return `
      <div class="svc-bar">
        <span class="svc-chip">${svc === 'tick-system' ? ICON.clock : svc === 'tick-page' ? ICON.timer : ICON.cursor}<span>${serviceLabel(svc)}</span></span>
        <button class="chip" data-act="services">تغییر سرویس</button>
      </div>
      <div class="hero">
        ${ICON.target}
        <h2>${heading}</h2>
        <p>${desc}</p>
      </div>
      <button class="btn pri" data-act="select">${ICON.target}<span>انتخاب ناحیه روی صفحه</span></button>
      <div class="note"><span>${ICON.warn}</span><span>پنل هنگام انتخاب موقتاً پنهان می‌شود تا کادر دقیق‌تری بکشید. با کلید Esc می‌توانید لغو کنید.</span></div>`;
  }

  /* ---------------------------------------------------------- گام ۲ */

  function step2() {
    const r = state.rect;
    const ocr = state.ocr;
    const tab = state.tab;

    let content;
    if (tab === 'dom') {
      content = state.text
        ? `<div class="txt" id="acx-text">${escapeHtml(state.text)}</div>`
        : `<div class="txt empty">متنی در این ناحیه پیدا نشد.<br>اگر متن داخل تصویر است، تب OCR را ببینید.</div>`;
    } else if (ocr.status === 'loading') {
      content = `<div class="txt empty"><div class="spin"><i></i><span>در حال خواندن متن از روی تصویر… ${fa(Math.round((ocr.progress || 0) * 100))}٪</span></div></div>`;
    } else if (ocr.status === 'error') {
      content = `<div class="txt empty">خطا در OCR: ${escapeHtml(ocr.error || 'نامشخص')}</div>`;
    } else if (ocr.text) {
      content = `<div class="txt" id="acx-text">${escapeHtml(ocr.text)}</div>`;
    } else {
      content = `<div class="txt empty">متنی از روی تصویر تشخیص داده نشد.</div>`;
    }

    const copyBtn = (tab === 'dom' ? state.text : ocr.text)
      ? `<button class="chip" data-act="copy">${ICON.copy} کپی متن</button>` : '';

    return `
      <div class="lbl"><span>پیش‌نمایش ناحیه انتخابی</span></div>
      <div class="prev">${state.preview ? `<img src="${state.preview}" alt="پیش‌نمایش">` : '<span style="color:var(--muted);font-size:12px">در حال آماده‌سازی…</span>'}</div>
      <div class="meta">
        <span class="tag">ابعاد: <b>${fa(r.w)} × ${fa(r.h)}</b> پیکسل</span>
        <span class="tag">موقعیت: <b>${fa(r.x)} , ${fa(r.y)}</b></span>
      </div>
      ${state.truncated ? `<div class="note"><span>${ICON.warn}</span><span>بخشی از ناحیه بیرون از محدوده قابل‌مشاهده صفحه بود؛ تصویر و OCR ناقص است.</span></div>` : ''}

      <div class="lbl"><span>متن داخل ناحیه</span>${copyBtn}</div>
      <div class="tabs">
        <button data-act="tab" data-tab="dom" class="${tab === 'dom' ? 'on' : ''}">متن صفحه</button>
        <button data-act="tab" data-tab="ocr" class="${tab === 'ocr' ? 'on' : ''}">متن تصویر (OCR)</button>
      </div>
      ${content}
      ${tab === 'ocr' && ocr.status === 'done' && ocr.text ? `
      <div class="meta">
        <span class="tag">دقت تشخیص: <b>${ocr.confidence != null ? fa(ocr.confidence) + '٪' : '—'}</b></span>
        <span class="tag">مدل: <b>${ocr.lang === 'fas' ? 'فارسی' : ocr.lang === 'eng' ? 'انگلیسی' : '—'}</b></span>
      </div>` : ''}

      <div class="note ok"><span>${ICON.check}</span><span>آیا این ناحیه را تأیید می‌کنید؟ پس از تأیید، زمان‌بندی کلیک‌ها را تنظیم می‌کنید.</span></div>
      <button class="btn pri" data-act="confirm">${ICON.check}<span>تأیید و ادامه</span></button>
      <div class="row">
        <button class="btn ghost" data-act="select">${ICON.redo}<span>انتخاب مجدد</span></button>
        <button class="btn ghost" data-act="cancel">لغو</button>
      </div>`;
  }

  /* ---------------------------------------------------------- گام ۳ */

  function step3() {
    const c = state.config;
    const r = state.rect;
    if (!r) return step1();
    const svc = serviceOf();
    const tickOn = svc !== 'click';
    const tickSource = svc === 'tick-page' ? 'page' : 'system';
    const dis = (flag) => flag ? 'disabled' : '';
    const svcIcon = svc === 'tick-system' ? ICON.clock : svc === 'tick-page' ? ICON.timer : ICON.cursor;

    const systemTick = `
        <div class="lbl"><span>ساعت سرخط</span><small>ساعت : دقیقه : ثانیه</small></div>
        <input class="inp" type="time" step="1" data-f="tickTime" value="${escapeHtml(c.tickTime || '')}">
        <div class="chips">
          <button class="chip" data-act="tick-in-30s">+۳۰ ثانیه</button>
          <button class="chip" data-act="tick-in-1m">+۱ دقیقه</button>
          <button class="chip" data-ticktime="09:00:00">۰۹:۰۰:۰۰</button>
          <button class="chip" data-ticktime="12:30:00">۱۲:۳۰:۰۰</button>
        </div>
        <div class="tick-live" id="acx-tick-live"></div>
        <div class="lbl"><span>تعداد ضربه در همان لحظه</span><small>حداقل ۱</small></div>
        <input class="inp" type="number" min="1" max="50" step="1" data-f="tickCount" value="${escapeHtml(c.tickCount)}">
        <label class="chk tick-repeat">
          <input type="checkbox" data-f="repeatDaily" ${c.repeatDaily ? 'checked' : ''}>
          <span>تکرار روزانه — هر روز در همین ساعت (مثلاً بازگشایی بورس ساعت ۰۹:۰۰:۰۰)</span>
        </label>
        <div class="note"><span>${ICON.warn}</span><span>نقطهٔ کلیک چند ثانیه قبل آماده می‌شود و در لحظهٔ سرخط شلیک می‌شود. برای بهترین دقت، حالت «واقعی مرورگر» را انتخاب کنید و تب را باز نگه دارید.</span></div>`;

    const pageTimerSect = `
        <div class="lbl"><span>۱) ناحیهٔ تایمر روی صفحه</span><small>کادر دور تایمر یا شمارنده</small></div>
        ${state.timerPreview ? `<div class="timer-prev"><img src="${state.timerPreview}" alt="پیش‌نمایش تایمر"></div>` : ''}
        <div class="timer-live" id="acx-timer-live">${timerLiveHtml()}</div>
        <button class="btn ghost sm" data-act="pick-timer">${ICON.target}<span>${state.timerRect ? 'انتخاب مجدد ناحیهٔ تایمر' : 'انتخاب ناحیهٔ تایمر روی صفحه'}</span></button>

        <div class="lbl"><span>۲) زمان هدف روی تایمر</span><small>بر اساس همان تایمر صفحه</small></div>
        <input class="inp" type="text" inputmode="decimal" autocomplete="off" data-f="timerTarget" value="${escapeHtml(c.timerTarget || '')}" placeholder="19:33:00 یا 00:00:05">
        <div class="chips">
          <button class="chip" data-timeradd="5">+۵ ثانیه از تایمر</button>
          <button class="chip" data-timeradd="10">+۱۰ ثانیه از تایمر</button>
          <button class="chip" data-timeradd="30">+۳۰ ثانیه از تایمر</button>
        </div>

        <div class="lbl"><span>۳) ناحیهٔ دکمه (محل کلیک)</span><small>همان ناحیهٔ تأییدشده</small></div>
        <div class="rect-pill">${fa(r.w)} × ${fa(r.h)} px — (${fa(r.x)} , ${fa(r.y)})</div>
        <button class="btn ghost sm" data-act="pick-button">${ICON.target}<span>انتخاب مجدد ناحیهٔ دکمه</span></button>

        <div class="lbl"><span>تعداد ضربه در لحظهٔ هدف</span><small>حداقل ۱</small></div>
        <input class="inp" type="number" min="1" max="50" step="1" data-f="tickCount" value="${escapeHtml(c.tickCount)}">
        <div class="note"><span>${ICON.warn}</span><span>تایمر می‌تواند ساعت (مثل 19:33:00) یا شمارنده (مثل 00:00:15) باشد. افزونه مقدار تایمر را پیوسته می‌خواند و در لحظهٔ رسیدن به زمان هدف، روی ناحیهٔ دکمه کلیک می‌کند. اگر تایمر تصویری است (نه متن صفحه)، تب را فعال نگه دارید.</span></div>`;

    const tickCard = tickOn ? `
      <div class="card tick mt">
        <div class="tick-head">
          <div>
            <div class="tick-badge"><i></i>${svc === 'tick-page' ? 'سرخط با تایمر صفحه' : 'سرخط با ساعت سیستم'}</div>
            <div style="font-weight:700">کلیک در لحظهٔ دقیق</div>
            <div style="font-size:11.5px;color:var(--muted);margin-top:1px">${svc === 'tick-page'
              ? 'تایمر داخل صفحه پیوسته خوانده می‌شود و در لحظهٔ رسیدن به زمان هدف کلیک می‌شود.'
              : 'در همان ثانیهٔ انتخاب‌شده از ساعت سیستم ضربه می‌زند؛ مناسب سرخط‌زنی و بازگشایی بازار.'}</div>
          </div>
        </div>
        ${svc === 'tick-page' ? pageTimerSect : systemTick}
      </div>` : '';

    return `
      <div class="svc-bar">
        <span class="svc-chip">${svcIcon}<span>${serviceLabel(svc)}</span></span>
        <button class="chip" data-act="services">تغییر سرویس</button>
      </div>

      <div class="card">
        <div style="font-size:12px;color:var(--muted)">ناحیه تأییدشده</div>
        <div style="font-weight:700;margin-top:2px">${fa(r.w)} × ${fa(r.h)} پیکسل — موقعیت (${fa(r.x)} , ${fa(r.y)})</div>
      </div>

      ${tickCard}

      <div class="form-sect" ${tickOn ? 'hidden' : ''}>
        <div class="lbl"><span>زمان شروع</span>
          <label class="chk"><input type="checkbox" data-f="startNow" ${c.startNow ? 'checked' : ''}><span>همین الان</span></label>
        </div>
        <input class="inp" type="time" step="1" data-f="startTime" value="${escapeHtml(c.startTime)}" ${dis(c.startNow)}>

        <div class="lbl"><span>زمان پایان</span>
          <label class="chk"><input type="checkbox" data-f="noEnd" ${c.noEnd ? 'checked' : ''}><span>بدون محدودیت زمانی</span></label>
        </div>
        <input class="inp" type="time" step="1" data-f="endTime" value="${escapeHtml(c.endTime)}" ${dis(c.noEnd)}>

        <div class="lbl"><span>تعداد کلیک</span>
          <label class="chk"><input type="checkbox" data-f="noCount" ${c.noCount ? 'checked' : ''}><span>بدون محدودیت تعداد</span></label>
        </div>
        <input class="inp" type="number" min="1" step="1" data-f="count" value="${escapeHtml(c.count)}" ${dis(c.noCount)}>

        <div class="lbl"><span>فاصله بین ضربه‌ها</span><small>میلی‌ثانیه • تصادفی</small></div>
        <div class="two">
          <input class="inp" type="number" min="10" step="10" data-f="minMs" value="${escapeHtml(c.minMs)}">
          <span>تا</span>
          <input class="inp" type="number" min="10" step="10" data-f="maxMs" value="${escapeHtml(c.maxMs)}">
        </div>
        <div class="chips">
          <button class="chip" data-preset="60,180">سریع</button>
          <button class="chip" data-preset="200,600">معمولی</button>
          <button class="chip" data-preset="800,2400">آهسته</button>
          <button class="chip auto" data-act="auto">تنظیم خودکار بر اساس زمان و تعداد</button>
        </div>
      </div>

      <div class="card mt">
        <div class="lbl" style="margin-top:0"><span>نوع کلیک</span></div>
        <div class="seg" data-seg="clickType">
          <button data-v="left" class="${c.clickType === 'left' ? 'on' : ''}">چپ</button>
          <button data-v="double" class="${c.clickType === 'double' ? 'on' : ''}">دبل</button>
          <button data-v="right" class="${c.clickType === 'right' ? 'on' : ''}">راست</button>
        </div>

        <div class="lbl"><span>محل کلیک در ناحیه</span></div>
        <div class="seg" data-seg="target">
          <button data-v="random" class="${c.target === 'random' ? 'on' : ''}">تصادفی</button>
          <button data-v="center" class="${c.target === 'center' ? 'on' : ''}">مرکز</button>
        </div>

        <div class="lbl"><span>روش اجرای کلیک</span></div>
        <div class="seg" data-seg="clickMode">
          <button data-v="cdp" class="${c.clickMode === 'cdp' ? 'on' : ''}">واقعی مرورگر</button>
          <button data-v="sim" class="${c.clickMode === 'sim' ? 'on' : ''}">شبیه‌سازی</button>
        </div>
        <div class="note"><span>${ICON.warn}</span><span>حالت «واقعی مرورگر» کلیک‌های واقعی سیستمی می‌فرستد (نوار زرد دیباگر بالای صفحه ظاهر می‌شود). اگر سایتی به کلیک شبیه‌سازی‌شده واکنش نداد، حالت واقعی را انتخاب کنید.</span></div>
      </div>

      <div id="acx-summary" class="sum"></div>
      <div id="acx-err"></div>

      <button class="btn pri" data-act="start">${ICON.play}<span>${tickOn ? (tickSource === 'page' ? 'شروع پایش تایمر صفحه' : 'ثبت سرخط') : 'شروع عملیات'}</span></button>
      <button class="btn ghost" data-act="back2">بازگشت به تأیید ناحیه</button>`;
  }

  /* ---------------------------------------------------------- گام ۴ */

  function step4() {
    const j = state.job;
    if (!j) {
      return `<div class="hero">${ICON.target}<h2>عملیاتی ثبت نشده</h2>
        <p>برای شروع، یک سرویس را انتخاب کنید و سپس ناحیهٔ موردنظر را روی صفحه مشخص کنید.</p></div>
        <button class="btn pri" data-act="services">${ICON.target}<span>انتخاب سرویس</span></button>`;
    }

    const s = j.stats;
    const active = j.state === 'active';
    const t = Date.now();

    let head;
    if (active && j.timeSource === 'page') {
      const cur = j.timerValue != null ? formatTimer(j.timerValue) : '—';
      head = `<div class="big"><small>در انتظار تایمر صفحه</small><b class="tnum">${escapeHtml(cur)}</b>
        <small>هدف: ${escapeHtml(formatTimer(j.timerTarget))} • ${j.stats.clicks ? 'کلیک انجام شد' : 'هنوز کلیک نشده'}</small></div>`;
    } else if (active && j.phase === 'waiting') {
      head = `<div class="big"><small>${j.tickMode ? 'سرخط بعدی تا' : 'شروع تا'}</small><b>${durStr(j.startTs - t)}</b>
        <small>${j.tickMode ? 'ساعت سرخط' : 'ساعت شروع'} ${timeStr(j.startTs)}${j.repeatDaily ? ' • تکرار روزانه' : ''}</small></div>`;
    } else if (active) {
      head = `<div class="big"><small>ضربه بعدی تا</small><b>${durStr(s.nextClickAt - t)}</b>
        <small>${j.count ? `${fa(s.clicks)} از ${fa(j.count)} کلیک` : 'بدون محدودیت تعداد'}</small></div>`;
    } else {
      head = `<div class="big"><small>${j.state === 'done' ? 'پایان یافت' : (j.state === 'stopped' ? 'متوقف شد' : 'خطا')}</small>
        <b>${fa(s.clicks)} کلیک</b><small>${escapeHtml(j.finishReason || '')}</small></div>`;
    }

    let pct = 0;
    if (j.count > 0) pct = (s.clicks / j.count) * 100;
    else if (j.endTs) pct = ((t - j.startTs) / (j.endTs - j.startTs)) * 100;
    pct = Math.max(0, Math.min(100, pct));

    const elapsed = s.startedAt ? ((active ? t : (j.finishedAt || t)) - s.startedAt) : 0;
    const remaining = j.repeatDaily ? 'روزانه' : (j.endTs ? durStr(j.endTs - t) : '—');

    const logs = (j.logs || []).slice(0, 25).map((l) =>
      `<div class="${l.kind}"><b>${timeStr(l.t)}</b><span>${escapeHtml(l.msg)}</span></div>`).join('');

    return `
      ${head}
      <div class="pbar"><i style="width:${pct.toFixed(1)}%"></i></div>
      <div class="stats">
        <div class="stat"><small>کلیک انجام‌شده</small><b>${fa(s.clicks)}</b></div>
        <div class="stat"><small>زمان سپری‌شده</small><b>${durStr(elapsed)}</b></div>
        <div class="stat"><small>${j.timeSource === 'page' ? 'منبع زمان' : (j.repeatDaily ? 'تکرار' : 'مانده تا پایان')}</small><b>${j.timeSource === 'page' ? 'تایمر صفحه' : (j.repeatDaily ? 'روزانه' : (j.endTs ? remaining : '—'))}</b></div>
        <div class="stat"><small>خطاها</small><b>${fa(s.errors)}</b></div>
      </div>
      ${logs ? `<div class="log">${logs}</div>` : ''}
      ${active
        ? `<button class="btn danger" data-act="stop">${ICON.stop}<span>توقف عملیات</span></button>`
        : `<button class="btn pri" data-act="services">${ICON.target}<span>عملیات جدید</span></button>
           <button class="btn ghost" data-act="back3">ویرایش زمان‌بندی</button>`}`;
  }

  /* ---------------------------------------------------------- رویدادهای پنل */

  function bindPanelEvents() {
    shadow.addEventListener('click', (e) => {
      const seg = e.target.closest('[data-seg]');
      if (seg && e.target.dataset.v) {
        state.config[seg.dataset.seg] = e.target.dataset.v;
        saveConfig();
        render();
        return;
      }

      const preset = e.target.closest('[data-preset]');
      if (preset) {
        const [a, b] = preset.dataset.preset.split(',').map(Number);
        state.config.minMs = a;
        state.config.maxMs = b;
        saveConfig();
        render();
        return;
      }

      const tickTime = e.target.closest('[data-ticktime]');
      if (tickTime) {
        state.config.tickTime = tickTime.dataset.ticktime;
        saveConfig();
        render();
        return;
      }

      const timerTargetChip = e.target.closest('[data-timertarget]');
      if (timerTargetChip) {
        state.config.timerTarget = timerTargetChip.dataset.timertarget;
        saveConfig();
        render();
        return;
      }

      const timerAdd = e.target.closest('[data-timeradd]');
      if (timerAdd) {
        const live = state.timerLive;
        if (!live || live.value == null) {
          const box = shadow.querySelector('#acx-err');
          if (box) box.innerHTML = `<div class="note bad"><span>${ICON.warn}</span><span>ابتدا مقدار فعلی تایمر خوانده شود؛ چند لحظه صبر کنید و دوباره بزنید.</span></div>`;
          return;
        }
        const add = Number(timerAdd.dataset.timeradd) || 0;
        state.config.timerTarget = formatLikeTimer(live.value + add, live.text || '');
        saveConfig();
        render();
        return;
      }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.dataset.act;
      if (a === 'service') chooseService(act.dataset.service);
      else if (a === 'services') { state.step = 0; render(); }
      else if (a === 'select') startSelection('click');
      else if (a === 'pick-timer') startSelection('timer');
      else if (a === 'pick-button') startSelection('button');
      else if (a === 'confirm') { state.step = 3; render(); }
      else if (a === 'cancel') { clearRegion(); state.step = 1; render(); }
      else if (a === 'back2') { state.step = 2; render(); }
      else if (a === 'back3') { state.step = 3; render(); }
      else if (a === 'tab') { state.tab = act.dataset.tab; render(); }
      else if (a === 'copy') copyText();
      else if (a === 'auto') autoInterval();
      else if (a === 'start') startJob();
      else if (a === 'stop') stopJob();
      else if (a === 'min') { state.minimized = !state.minimized; render(); }
      else if (a === 'close') destroyPanel();
      else if (a === 'tick-in-30s' || a === 'tick-in-1m') {
        state.config.tickMode = true;
        state.config.tickTime = nowTimeStr(a === 'tick-in-30s' ? 30 : 60);
        saveConfig();
        render();
      }
    });

    shadow.addEventListener('input', (e) => onFieldChange(e, false));
    shadow.addEventListener('change', (e) => onFieldChange(e, true));

    // جابه‌جایی پنل
    let drag = null;
    shadow.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('[data-act="drag"]');
      if (!h || e.target.closest('button')) return;
      const r = host.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      h.setPointerCapture(e.pointerId);
    });
    shadow.addEventListener('pointermove', (e) => {
      if (!drag) return;
      state.pos = { x: e.clientX - drag.dx, y: e.clientY - drag.dy };
      placePanel();
    });
    shadow.addEventListener('pointerup', () => { drag = null; });
  }

  const TIME_FIELDS = new Set(['startTime', 'endTime', 'tickTime']);

  function onFieldChange(e, isChange) {
    const el = e.target;
    const f = el.dataset && el.dataset.f;
    if (!f) return;
    const c = state.config;

    if (el.type === 'checkbox') {
      // رویداد input و change هر دو برای چک‌باکس می‌آیند؛ فقط یک‌بار پردازش شود
      if (!isChange) return;
      c[f] = el.checked;
      if (f === 'startNow' && !c.startNow && !c.startTime) c.startTime = nowTimeStr();
      if (f === 'noEnd' && !c.noEnd && !c.endTime) c.endTime = nowTimeStr(120);
      if (f === 'tickMode' && c.tickMode && !c.tickTime) c.tickTime = nowTimeStr(60);
      saveConfig();
      render();
      return;
    }

    if (f === 'timerTarget') {
      c.timerTarget = el.value;
      saveConfig();
      updateSummary();
      return;
    }

    if (TIME_FIELDS.has(f)) {
      c[f] = el.value;
    } else {
      // فیلدهای عددی فقط با input پردازش می‌شوند تا مقدار نهایی از دست نرود
      if (isChange) return;
      const raw = String(el.value || '').trim();
      if (!raw) return;
      const v = num(raw);
      if (Number.isFinite(v)) c[f] = v;
      else return;
    }
    saveConfig();
    updateSummary();
  }

  function nowTimeStr(offsetSec = 0) {
    const d = new Date(Date.now() + offsetSec * 1000);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }

  function copyText() {
    const t = state.tab === 'dom' ? state.text : state.ocr.text;
    if (!t) return;
    navigator.clipboard.writeText(t).then(() => {
      const el = shadow.querySelector('.txt');
      if (el) {
        const old = el.style.outline;
        el.style.outline = '2px solid var(--ok)';
        setTimeout(() => { el.style.outline = old; }, 700);
      }
    }).catch(() => {});
  }

  /* ---------------------------------------------------------- محاسبه زمان‌بندی */

  function parseTimeToday(str, baseTs) {
    if (!str) return null;
    const parts = str.split(':').map(Number);
    if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return null;
    const d = new Date(baseTs);
    d.setHours(parts[0] || 0, parts[1] || 0, parts[2] || 0, 0);
    return d.getTime();
  }

  function computeSchedule() {
    const c = state.config;
    const nowTs = Date.now();
    const notes = [];

    // سرخط بر اساس تایمر داخل صفحه
    if (c.tickMode && c.tickSource === 'page') {
      if (!state.rect) return { error: 'ناحیهٔ دکمه انتخاب نشده است.' };
      if (!state.timerRect) return { error: 'ناحیهٔ تایمر روی صفحه را انتخاب کنید.' };
      const target = parseTimerText(c.timerTarget);
      if (target == null) return { error: 'زمان هدف را درست وارد کنید (مثلاً 00:00:05).' };
      const tickCount = Math.round(num(c.tickCount));
      if (!Number.isFinite(tickCount) || tickCount < 1) return { error: 'تعداد ضربه باید حداقل ۱ باشد.' };
      if (tickCount > 50) return { error: 'حداکثر ۵۰ ضربه مجاز است.' };
      return {
        mode: 'page-timer',
        startTs: nowTs,
        endTs: null,
        count: tickCount,
        minMs: 45,
        maxMs: 120,
        timeSource: 'page',
        timerRect: state.timerRect,
        timerTarget: target,
        targetText: formatTimer(target),
        notes: [],
      };
    }

    // حالت سرخط بورس: کلیک در یک ثانیهٔ دقیق (با امکان تکرار روزانه)
    if (c.tickMode) {
      const tickTs = parseTimeToday(c.tickTime, nowTs);
      if (tickTs == null) return { error: 'ساعت سرخط را انتخاب کنید (ساعت:دقیقه:ثانیه).' };
      let startTs = tickTs;
      if (startTs <= nowTs) {
        const d = new Date(tickTs);
        d.setDate(d.getDate() + 1);
        startTs = d.getTime();
        notes.push('ساعت انتخابی امروز گذشته است؛ سرخط برای فردا زمان‌بندی می‌شود.');
      }

      const tickCount = Math.round(num(c.tickCount));
      if (!Number.isFinite(tickCount) || tickCount < 1) {
        return { error: 'تعداد ضربه سرخط باید حداقل ۱ باشد.' };
      }
      if (tickCount > 50) return { error: 'حداکثر ۵۰ ضربه در یک لحظه مجاز است.' };
      if (c.repeatDaily) notes.push('تکرار روزانه فعال است؛ پس از هر اجرا، خودکار برای روز بعد آماده می‌شود.');

      return {
        mode: 'tick',
        startTs,
        endTs: startTs + (tickCount * 150 + 2000), // پنجره کوتاه برای چند ضربهٔ پشت‌سرهم
        count: tickCount,
        minMs: 45,
        maxMs: 120,
        repeatDaily: !!c.repeatDaily,
        notes,
      };
    }

    let startTs;
    if (c.startNow) {
      startTs = nowTs;
    } else {
      startTs = parseTimeToday(c.startTime, nowTs);
      if (startTs == null) return { error: 'زمان شروع را وارد کنید.' };
      if (startTs < nowTs) {
        startTs = nowTs;
        notes.push('زمان شروع گذشته بود؛ عملیات بلافاصله آغاز می‌شود.');
      }
    }

    let endTs = null;
    if (!c.noEnd) {
      endTs = parseTimeToday(c.endTime, startTs);
      if (endTs == null) return { error: 'زمان پایان را وارد کنید.' };
      if (endTs <= startTs) endTs += 86400000;
      if (endTs <= nowTs) return { error: 'زمان پایان در گذشته است.' };
    }

    const count = c.noCount ? 0 : Math.round(num(c.count));
    if (!c.noCount && (!Number.isFinite(count) || count < 1)) return { error: 'تعداد کلیک باید حداقل ۱ باشد.' };

    if (c.noEnd && c.noCount) return { error: 'حداقل یکی از «زمان پایان» یا «تعداد کلیک» باید محدود باشد.' };

    const minMs = Math.round(num(c.minMs));
    const maxMs = Math.round(num(c.maxMs));
    if (!Number.isFinite(minMs) || !Number.isFinite(maxMs) || minMs < 10 || maxMs < 10) {
      return { error: 'فاصله بین ضربه‌ها باید حداقل ۱۰ میلی‌ثانیه باشد.' };
    }
    if (minMs > maxMs) return { error: 'حداقل فاصله نمی‌تواند بزرگ‌تر از حداکثر باشد.' };

    return { startTs, endTs, count, minMs, maxMs, notes };
  }

  function updateSummary() {
    const el = shadow && shadow.querySelector('#acx-summary');
    const errBox = shadow && shadow.querySelector('#acx-err');
    if (!el || !errBox) return;

    const s = computeSchedule();
    if (s.error) {
      el.innerHTML = 'خلاصه زمان‌بندی پس از تکمیل فیلدها نمایش داده می‌شود.';
      errBox.innerHTML = `<div class="note bad"><span>${ICON.warn}</span><span>${escapeHtml(s.error)}</span></div>`;
      return;
    }

    if (s.mode === 'page-timer') {
      const parts = [];
      parts.push(`تایمر صفحه → هدف: <b>${escapeHtml(s.targetText)}</b>`);
      parts.push(`ضربه: <b>${fa(s.count)}</b> کلیک روی ناحیهٔ دکمه`);
      parts.push(`روش: <b>${state.config.clickMode === 'cdp' ? 'واقعی مرورگر' : 'شبیه‌سازی'}</b>`);
      const live = state.timerLive;
      if (live && live.value != null) {
        parts.push(`مقدار فعلی: <b>${escapeHtml(formatTimer(live.value))}</b>`);
      }
      errBox.innerHTML = '';
      el.innerHTML = parts.join(' • ');
      return;
    }

    if (s.mode === 'tick') {
      const parts = [];
      parts.push(`سرخط: <b>${timeStr(s.startTs)}</b>`);
      parts.push(`ضربه: <b>${fa(s.count)}</b> کلیک هم‌زمان`);
      parts.push(`تکرار: <b>${s.repeatDaily ? 'روزانه' : 'یک‌بار'}</b>`);
      parts.push(`روش: <b>${state.config.clickMode === 'cdp' ? 'واقعی مرورگر' : 'شبیه‌سازی'}</b>`);
      errBox.innerHTML = s.notes.length
        ? `<div class="note ok"><span>${ICON.check}</span><span>${escapeHtml(s.notes.join(' '))}</span></div>` : '';
      el.innerHTML = parts.join(' • ');
      return;
    }

    const avg = (s.minMs + s.maxMs) / 2;
    const parts = [];
    parts.push(`شروع: <b>${s.startTs <= Date.now() ? 'همین الان' : timeStr(s.startTs)}</b>`);
    parts.push(`پایان: <b>${s.endTs ? timeStr(s.endTs) : 'ندارد'}</b>`);
    parts.push(`تعداد: <b>${s.count ? fa(s.count) + ' کلیک' : 'نامحدود'}</b>`);
    parts.push(`فاصله: <b>${fa(s.minMs)} تا ${fa(s.maxMs)}</b> میلی‌ثانیه`);
    if (s.endTs) {
      const est = Math.floor((s.endTs - s.startTs) / avg);
      parts.push(`تخمین کلیک در این بازه: <b>${fa(est)}</b>`);
    } else if (s.count) {
      parts.push(`مدت تخمینی: <b>${durStr(s.count * avg)}</b>`);
    }

    errBox.innerHTML = s.notes.length
      ? `<div class="note"><span>${ICON.warn}</span><span>${escapeHtml(s.notes.join(' '))}</span></div>` : '';
    el.innerHTML = parts.join(' • ');
  }

  /* شمارش معکوس زندهٔ سرخط در گام زمان‌بندی */
  function refreshTickLive() {
    if (!shadow || state.step !== 3 || !state.config.tickMode) return;
    if (state.config.tickSource === 'page') return;
    const el = shadow.querySelector('#acx-tick-live');
    if (!el) return;
    const s = computeSchedule();
    if (s.error || s.mode !== 'tick') {
      el.innerHTML = '';
      return;
    }
    const left = s.startTs - Date.now();
    const isToday = new Date(s.startTs).toDateString() === new Date().toDateString();
    const when = left <= 0 ? 'در حال اجرا' : `مانده: <b>${durStr(left)}</b>`;
    el.innerHTML = `<span class="live-dot"></span><span>${isToday ? 'امروز' : 'فردا'} ساعت <b>${timeStr(s.startTs)}</b> — ${when}${s.repeatDaily ? ' • هر روز' : ''}</span>`;
  }

  /* ---------------------------------------------------- تایمر داخل صفحه */

  function timerLiveHtml() {
    if (!state.timerRect) return '<span>هنوز ناحیهٔ تایمر انتخاب نشده است.</span>';
    const t = state.timerLive;
    if (!t) {
      return state.timerOcr && state.timerOcr.status === 'loading'
        ? '<span class="spin"><i></i><span>در حال خواندن تایمر…</span></span>'
        : '<span>در حال خواندن تایمر…</span>';
    }
    if (t.error) return `<span class="live-dot" style="background:var(--bad)"></span><span>${escapeHtml(t.error)}</span>`;
    const shown = t.text && /\d/.test(t.text) ? t.text : formatTimer(t.value);
    return `<span class="live-dot"></span><span>مقدار فعلی تایمر: <b>${escapeHtml(shown)}</b>${t.source === 'ocr' ? ' <small>(OCR)</small>' : ''}</span>`;
  }

  function timerVpPayload() {
    const r = state.timerRect;
    if (!r) return null;
    const rect = { x: Math.round(r.x - window.scrollX), y: Math.round(r.y - window.scrollY), w: r.w, h: r.h };
    const viewport = { w: window.innerWidth, h: window.innerHeight };
    const inView = rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= viewport.w && rect.y + rect.h <= viewport.h;
    return { rect, viewport, dpr: window.devicePixelRatio || 1, inView };
  }

  function scrollTimerIntoView() {
    const r = state.timerRect;
    if (!r) return;
    const vp = timerVpPayload();
    if (vp && vp.inView) return;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    window.scrollTo({
      left: Math.max(0, cx - window.innerWidth / 2),
      top: Math.max(0, cy - window.innerHeight / 2),
      behavior: 'instant',
    });
  }

  // خواندن تایمر از تصویر (وقتی ناحیه متن DOM ندارد)
  async function readTimerByOcr() {
    const r = state.timerRect;
    if (!r) return { ok: false, error: 'ناحیهٔ تایمر انتخاب نشده است.' };
    const vp = timerVpPayload();
    if (!vp || !vp.inView) return { ok: false, error: 'ناحیهٔ تایمر داخل دید نیست.' };
    return send({
      type: 'ACX_READ_TIMER',
      rect: vp.rect,
      viewport: vp.viewport,
      dpr: vp.dpr,
    });
  }

  function refreshTimerLive(force) {
    if (!shadow || state.step !== 3 || !state.config.tickMode || state.config.tickSource !== 'page' || !state.timerRect) return;
    const el = shadow.querySelector('#acx-timer-live');
    if (!el) return;
    const nowTs = Date.now();

    // ۱) متن DOM ناحیه (سریع و دقیق)
    const domText = extractText(state.timerRect);
    const domVal = parseTimerText(domText);
    if (domVal != null) {
      const m = domText.match(/\d+(?:[:.]\d+){1,3}/);
      state.timerLive = { value: domVal, text: m ? m[0] : formatTimer(domVal), source: 'dom', at: nowTs };
      el.className = 'timer-live';
      el.innerHTML = timerLiveHtml();
      return;
    }

    // ۲) خواندن تصویری با محدودیت نرخ
    if (!force && (state.timerReading || nowTs - state.timerReadAt < 900)) {
      el.className = 'timer-live' + (state.timerLive && state.timerLive.error ? ' err' : '');
      el.innerHTML = timerLiveHtml();
      return;
    }
    state.timerReading = true;
    state.timerReadAt = nowTs;
    readTimerByOcr().then((res) => {
      state.timerReading = false;
      state.timerReadAt = Date.now();
      if (res && res.ok && res.value != null) {
        state.timerLive = { value: res.value, text: (res.text || '').trim(), source: 'ocr', at: Date.now() };
      } else if (res && res.ok) {
        state.timerLive = { error: 'رقم تایمر خوانده نشد؛ ناحیهٔ واضح‌تری انتخاب کنید.', at: Date.now() };
      } else {
        state.timerLive = { error: (res && res.error) || 'خواندن تایمر ناموفق بود', at: Date.now() };
      }
      if (shadow && state.step === 3) {
        const box = shadow.querySelector('#acx-timer-live');
        if (box) {
          box.className = 'timer-live' + (state.timerLive && state.timerLive.error ? ' err' : '');
          box.innerHTML = timerLiveHtml();
        }
        updateSummary();
      }
    });
  }

  function autoInterval() {
    const c = state.config;
    const nowTs = Date.now();
    const startTs = c.startNow ? nowTs : (parseTimeToday(c.startTime, nowTs) || nowTs);
    let endTs = c.noEnd ? null : parseTimeToday(c.endTime, startTs);
    if (endTs && endTs <= startTs) endTs += 86400000;
    const count = c.noCount ? 0 : Math.round(num(c.count));

    if (!endTs || !count) {
      const box = shadow.querySelector('#acx-err');
      if (box) box.innerHTML = `<div class="note"><span>${ICON.warn}</span><span>برای تنظیم خودکار، هم «زمان پایان» و هم «تعداد کلیک» باید مشخص باشند.</span></div>`;
      return;
    }

    const avg = Math.max(10, (endTs - startTs) / count);
    c.minMs = Math.max(10, Math.round(avg * 0.7));
    c.maxMs = Math.max(c.minMs + 10, Math.round(avg * 1.3));
    saveConfig();
    render();
    updateSummary();
  }

  /* ============================================================ انتخاب ناحیه */

  let ovHost = null;
  let frameEl = null;
  let timerFrameEl = null;
  let frameUpdateAll = null;

  function startSelection(purpose = 'click') {
    state.selPurpose = purpose === 'timer' || purpose === 'button' ? purpose : 'click';
    if (state.selPurpose === 'click') { clearRegion(); clearTimerRegion(); }
    destroyOverlay();

    if (host) host.style.visibility = 'hidden';

    const hintText = state.selPurpose === 'timer'
      ? 'کادر دور تایمر/شمارنده صفحه بکشید • رها کنید تا ثبت شود • Esc برای لغو'
      : (state.selPurpose === 'button'
        ? 'کادر دور دکمهٔ موردنظر بکشید • رها کنید تا ثبت شود • Esc برای لغو'
        : 'با ماوس کادر بکشید • رها کنید تا ثبت شود • Esc برای لغو');

    ovHost = document.createElement('div');
    ovHost.setAttribute('data-acx-ignore', '1');
    const sh = ovHost.attachShadow({ mode: 'open' });
    applyStyle(sh, CSS_OVERLAY);
    sh.innerHTML = `
      <div class="layer"></div>
      <div class="gh" id="acx-gh"></div>
      <div class="gv" style="position:fixed;background:rgba(99,102,241,.35);pointer-events:none" id="acx-gv"></div>
      <div class="box" id="acx-box" style="display:none"></div>
      <div class="badge" id="acx-badge" style="display:none"></div>
      <div class="hint">${hintText}</div>`;
    (document.documentElement || document.body).appendChild(ovHost);

    const box = sh.getElementById("acx-box");
    const badge = sh.getElementById("acx-badge");
    const gh = sh.getElementById("acx-gh");
    const gv = sh.getElementById("acx-gv");
    let start = null;

    const paint = (x, y) => {
      const left = Math.min(start.x, x);
      const top = Math.min(start.y, y);
      const w = Math.abs(x - start.x);
      const h = Math.abs(y - start.y);
      box.style.cssText = `display:block;left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
      badge.style.cssText = `display:block;left:${left}px;top:${Math.max(4, top - 26)}px`;
      badge.textContent = `${w} × ${h}`;
    };

    const onDown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      start = { x: e.clientX, y: e.clientY };
      ovHost.setPointerCapture(e.pointerId);
      paint(start.x, start.y);
    };

    const onMove = (e) => {
      gh.style.cssText = `left:0;right:0;top:${e.clientY}px;height:1px`;
      gv.style.cssText = `top:0;bottom:0;left:${e.clientX}px;width:1px`;
      if (start) paint(e.clientX, e.clientY);
    };

    const onUp = (e) => {
      if (!start) return;
      const left = Math.min(start.x, e.clientX);
      const top = Math.min(start.y, e.clientY);
      const w = Math.abs(e.clientX - start.x);
      const h = Math.abs(e.clientY - start.y);
      start = null;

      if (w < 8 || h < 8) {
        box.style.display = 'none';
        badge.style.display = 'none';
        const hint = sh.querySelector('.hint');
        hint.textContent = 'ناحیه خیلی کوچک است — دوباره بکشید';
        setTimeout(() => { hint.textContent = hintText; }, 1400);
        return;
      }

      const vp = { x: Math.round(left), y: Math.round(top), w: Math.round(w), h: Math.round(h) };
      finishSelection(vp);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancelSelection();
      }
    };

    ovHost.addEventListener('pointerdown', onDown);
    ovHost.addEventListener('pointermove', onMove);
    ovHost.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey, true);

    ovHost._cleanup = () => {
      window.removeEventListener('keydown', onKey, true);
      ovHost.removeEventListener('pointerdown', onDown);
      ovHost.removeEventListener('pointermove', onMove);
      ovHost.removeEventListener('pointerup', onUp);
    };
  }

  function destroyOverlay() {
    if (ovHost) {
      if (ovHost._cleanup) ovHost._cleanup();
      ovHost.remove();
      ovHost = null;
    }
  }

  function cancelSelection() {
    destroyOverlay();
    if (host) host.style.visibility = 'visible';
    const fromStep3 = state.selPurpose !== 'click' && !!state.rect;
    state.selPurpose = 'click';
    state.step = fromStep3 ? 3 : 1;
    render();
  }

  async function finishSelection(vp) {
    destroyOverlay();
    if (host) host.style.visibility = 'visible';

    const purpose = state.selPurpose;
    state.selPurpose = 'click';
    const docRect = rectToDoc({ left: vp.x, top: vp.y, width: vp.w, height: vp.h });

    if (purpose === 'timer') {
      state.timerRect = docRect;
      state.timerPreview = null;
      state.timerLive = null;
      state.timerOcr = { status: 'loading', text: '', value: null, error: '' };
      state.timerReading = false;
      state.timerReadAt = 0;
      state.step = 3;
      render();
      drawFrame();
      await analyzeTimerRegion();
      return;
    }

    if (purpose === 'button') {
      state.rect = docRect;
      state.vpRect = vp;
      state.text = extractText(docRect);
      state.preview = null;
      state.truncated = false;
      state.ocr = { status: 'idle', text: '', confidence: null, progress: 0 };
      state.step = 3;
      render();
      drawFrame();
      // پیش‌نمایش و متن ناحیه را در پس‌زمینه آماده کن تا در بازگشت به گام ۲ آماده باشد
      analyzeRegion();
      return;
    }

    state.vpRect = vp;
    state.rect = docRect;
    state.step = 2;
    state.tab = 'dom';
    state.preview = null;
    state.truncated = false;
    state.ocr = { status: 'loading', text: '', confidence: null, progress: 0 };
    state.text = extractText(state.rect);
    render();
    drawFrame();
    await analyzeRegion();
  }

  /* ---------------------------------------------------------- قاب ناحیه */

  function makeFrame(rect, cls) {
    const el = document.createElement('div');
    el.setAttribute('data-acx-ignore', '1');
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483640;';
    const sh = el.attachShadow({ mode: 'open' });
    applyStyle(sh, CSS_OVERLAY);
    sh.innerHTML = `<div class="${cls}"><span></span></div>`;
    const inner = sh.querySelector('div');
    const label = sh.querySelector('span');
    (document.documentElement || document.body).appendChild(el);

    el._update = () => {
      if (!rect) return;
      const vis = rect.x + rect.w > window.scrollX && rect.x < window.scrollX + window.innerWidth
        && rect.y + rect.h > window.scrollY && rect.y < window.scrollY + window.innerHeight;
      inner.style.opacity = vis ? '1' : '0.25';
      inner.style.left = (rect.x - window.scrollX) + 'px';
      inner.style.top = (rect.y - window.scrollY) + 'px';
      inner.style.width = rect.w + 'px';
      inner.style.height = rect.h + 'px';
      label.textContent = `${rect.w} × ${rect.h}`;
    };
    return el;
  }

  function drawFrame() {
    if (frameEl) { frameEl.remove(); frameEl = null; }
    if (timerFrameEl) { timerFrameEl.remove(); timerFrameEl = null; }
    if (frameUpdateAll) {
      window.removeEventListener('scroll', frameUpdateAll, true);
      window.removeEventListener('resize', frameUpdateAll);
      frameUpdateAll = null;
    }
    if (state.rect) frameEl = makeFrame(state.rect, 'frame');
    if (state.timerRect) timerFrameEl = makeFrame(state.timerRect, 'frame timer');
    if (frameEl || timerFrameEl) {
      frameUpdateAll = () => {
        if (frameEl && frameEl._update) frameEl._update();
        if (timerFrameEl && timerFrameEl._update) timerFrameEl._update();
      };
      window.addEventListener('scroll', frameUpdateAll, true);
      window.addEventListener('resize', frameUpdateAll);
      frameUpdateAll();
    }
  }

  function clearRegion() {
    if (frameEl) {
      frameEl.remove();
      frameEl = null;
    }
    if (!frameEl && !timerFrameEl && frameUpdateAll) {
      window.removeEventListener('scroll', frameUpdateAll, true);
      window.removeEventListener('resize', frameUpdateAll);
      frameUpdateAll = null;
    }
    state.rect = null;
    state.vpRect = null;
    state.text = '';
    state.preview = null;
    state.truncated = false;
    state.ocr = { status: 'idle', text: '', confidence: null, progress: 0 };
  }

  function clearTimerRegion() {
    if (timerFrameEl) {
      timerFrameEl.remove();
      timerFrameEl = null;
    }
    if (!frameEl && !timerFrameEl && frameUpdateAll) {
      window.removeEventListener('scroll', frameUpdateAll, true);
      window.removeEventListener('resize', frameUpdateAll);
      frameUpdateAll = null;
    }
    state.timerRect = null;
    state.timerPreview = null;
    state.timerLive = null;
    state.timerOcr = { status: 'idle', text: '', value: null, error: '' };
    state.timerReading = false;
    state.timerReadAt = 0;
  }

  /* ---------------------------------------------------------- عکس‌برداری + OCR */

  async function analyzeRegion() {
    const r = state.rect;
    if (!r) return;

    // ناحیه را به دید بیاور
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const visX = r.x >= window.scrollX && r.x + r.w <= window.scrollX + window.innerWidth;
    const visY = r.y >= window.scrollY && r.y + r.h <= window.scrollY + window.innerHeight;
    if (!visX || !visY) {
      window.scrollTo({
        left: Math.max(0, cx - window.innerWidth / 2),
        top: Math.max(0, cy - window.innerHeight / 2),
        behavior: 'instant',
      });
    }

    const rid = ++state.requestId;
    const panelVis = host ? host.style.visibility : '';
    const frameVis = frameEl ? frameEl.style.visibility : '';
    const timerFrameVis = timerFrameEl ? timerFrameEl.style.visibility : '';
    if (host) host.style.visibility = 'hidden';
    if (frameEl) frameEl.style.visibility = 'hidden';
    if (timerFrameEl) timerFrameEl.style.visibility = 'hidden';

    // حدس زبان بر اساس متن DOM ناحیه؛ اگر متنی نبود حالت خودکار
    let lang = 'auto';
    if (state.text) lang = /[\u0600-\u06FF]/.test(state.text) ? 'fas' : 'eng';

    try {
      await raf2();
      const vpRect = {
        x: r.x - window.scrollX,
        y: r.y - window.scrollY,
        w: r.w,
        h: r.h,
      };
      const viewport = { w: window.innerWidth, h: window.innerHeight };
      await sleep(90);
      const res = await send({
        type: 'ACX_ANALYZE',
        requestId: rid,
        purpose: 'region',
        rect: vpRect,
        viewport,
        dpr: window.devicePixelRatio || 1,
        lang,
      });
      if (!res || !res.ok) {
        state.ocr = { status: 'error', text: '', confidence: null, progress: 0, error: (res && res.error) || 'خطا در عکس‌برداری' };
        if (state.step === 2) render();
      }
    } finally {
      if (host) host.style.visibility = panelVis;
      if (frameEl) frameEl.style.visibility = frameVis;
      if (timerFrameEl) timerFrameEl.style.visibility = timerFrameVis;
    }
  }

  /* عکس‌برداری و خواندن تایمر ناحیه انتخاب‌شده */
  async function analyzeTimerRegion() {
    const r = state.timerRect;
    if (!r) return;

    const rid = ++state.requestId;
    const panelVis = host ? host.style.visibility : '';
    const frameVis = frameEl ? frameEl.style.visibility : '';
    const timerFrameVis = timerFrameEl ? timerFrameEl.style.visibility : '';
    if (host) host.style.visibility = 'hidden';
    if (frameEl) frameEl.style.visibility = 'hidden';
    if (timerFrameEl) timerFrameEl.style.visibility = 'hidden';

    try {
      scrollTimerIntoView();
      await raf2();
      const vpRect = { x: Math.round(r.x - window.scrollX), y: Math.round(r.y - window.scrollY), w: r.w, h: r.h };
      await sleep(90);
      const res = await send({
        type: 'ACX_ANALYZE',
        requestId: rid,
        purpose: 'timer',
        mode: 'timer',
        lang: 'eng',
        rect: vpRect,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        dpr: window.devicePixelRatio || 1,
      });
      if (!res || !res.ok) {
        const error = (res && res.error) || 'خطا در عکس‌برداری';
        state.timerOcr = { status: 'error', text: '', value: null, error };
        state.timerLive = { error, at: Date.now() };
      }
    } finally {
      if (host) host.style.visibility = panelVis;
      if (frameEl) frameEl.style.visibility = frameVis;
      if (timerFrameEl) timerFrameEl.style.visibility = timerFrameVis;
    }
    if (state.step === 3) render();
  }

  /* ============================================================ متن صفحه */

  function visible(el) {
    const cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    return true;
  }

  function extractText(rect) {
    const r = {
      left: rect.x - window.scrollX,
      top: rect.y - window.scrollY,
      right: rect.x + rect.w - window.scrollX,
      bottom: rect.y + rect.h - window.scrollY,
    };

    const hit = (rc) => rc.width > 0 && rc.height > 0
      && rc.right > r.left && rc.left < r.right && rc.bottom > r.top && rc.top < r.bottom;

    const items = [];
    const root = document.body || document.documentElement;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') return NodeFilter.FILTER_REJECT;
        if (p.closest('[data-acx-ignore]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    let node;
    while ((node = walker.nextNode())) {
      const p = node.parentElement;
      if (!visible(p)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      for (const rc of rects) {
        if (hit(rc)) {
          items.push({ text: node.nodeValue.trim(), top: rc.top, left: rc.left });
          break;
        }
      }
    }

    // متن‌های جایگزین (alt / placeholder / aria-label / title / value)
    const attrEls = root.querySelectorAll('img[alt],input,textarea,select,[aria-label],[title]');
    attrEls.forEach((el) => {
      if (el.closest('[data-acx-ignore]')) return;
      if (!visible(el)) return;
      const rc = el.getBoundingClientRect();
      if (!hit(rc)) return;
      const val = el.getAttribute('alt') || el.getAttribute('aria-label') || el.getAttribute('placeholder')
        || el.getAttribute('title') || (el.tagName === 'INPUT' ? el.value : '');
      if (val && val.trim()) items.push({ text: val.trim(), top: rc.top, left: rc.left, alt: true });
    });

    items.sort((a, b) => (Math.abs(a.top - b.top) > 5 ? a.top - b.top : a.left - b.left));

    let out = '';
    let lastTop = null;
    for (const it of items) {
      if (lastTop === null || Math.abs(it.top - lastTop) > 5) out += (out ? '\n' : '');
      else out += ' ';
      out += it.text;
      lastTop = it.top;
    }
    return out.trim().slice(0, 6000);
  }

  /* ============================================================ اجرای کلیک */

  async function startJob() {
    const s = computeSchedule();
    const box = shadow.querySelector('#acx-err');
    if (s.error) {
      if (box) box.innerHTML = `<div class="note bad"><span>${ICON.warn}</span><span>${escapeHtml(s.error)}</span></div>`;
      return;
    }

    // اگر پنل روی ناحیه افتاده، جابه‌جایش کن
    avoidPanel();

    const res = await send({
      type: 'ACX_START_JOB',
      config: {
        rect: state.rect,
        startTs: s.startTs,
        endTs: s.endTs,
        count: s.count,
        minMs: s.minMs,
        maxMs: s.maxMs,
        repeatDaily: s.repeatDaily || false,
        tickMode: s.mode === 'tick' || s.mode === 'page-timer',
        timeSource: s.timeSource === 'page' ? 'page' : 'system',
        timerRect: s.timerRect || null,
        timerTarget: s.timerTarget != null ? s.timerTarget : null,
        clickType: state.config.clickType,
        target: state.config.target,
        clickMode: state.config.clickMode,
      },
    });

    if (!res || !res.ok) {
      if (box) box.innerHTML = `<div class="note bad"><span>${ICON.warn}</span><span>${escapeHtml((res && res.error) || 'شروع عملیات ناموفق بود')}</span></div>`;
      return;
    }

    state.job = res.job;
    state.step = 4;
    render();
  }

  function avoidPanel() {
    if (!host || !state.rect) return;
    const p = panelRect();
    const r = state.rect;
    const vx = r.x - window.scrollX;
    const vy = r.y - window.scrollY;
    const overlap = !(p.right < vx || p.left > vx + r.w || p.bottom < vy || p.top > vy + r.h);
    if (!overlap) return;

    const candidates = [
      { x: window.innerWidth - p.width - 14, y: window.innerHeight - p.height - 14 },
      { x: 14, y: window.innerHeight - p.height - 14 },
      { x: 14, y: 18 },
      { x: window.innerWidth - p.width - 14, y: 18 },
    ];
    for (const c of candidates) {
      const free = !(c.x + p.width < vx || c.x > vx + r.w || c.y + p.height < vy || c.y > vy + r.h);
      if (!free) { state.pos = { x: Math.max(6, c.x), y: Math.max(6, c.y) }; placePanel(); return; }
    }
  }

  async function stopJob() {
    const res = await send({ type: 'ACX_STOP_JOB' });
    if (res && res.ok) state.job = res.job;
    render();
  }

  function pointUnderPanel(x, y) {
    const p = panelRect();
    if (!p) return false;
    return x >= p.left - 2 && x <= p.right + 2 && y >= p.top - 2 && y <= p.bottom + 2;
  }

  function resolvePoint(rect, mode) {
    const pad = Math.min(4, rect.w / 4, rect.h / 4);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cx0 = rect.x + rect.w / 2;
    const cy0 = rect.y + rect.h / 2;

    for (let i = 0; i < 16; i++) {
      let px;
      let py;
      if (mode === 'center' && i === 0) {
        px = cx0;
        py = cy0;
      } else if (mode === 'center') {
        // مرکز زیر پنل است؛ نزدیک‌ترین نقطهٔ داخل ناحیه و بیرون پنل را پیدا کن
        const step = Math.max(6, Math.min(rect.w, rect.h) * 0.12 * i);
        px = clamp(cx0 + (i % 2 ? step : -step), rect.x + 1, rect.x + rect.w - 1);
        py = clamp(cy0 + (i % 4 < 2 ? 0 : (i % 2 ? -step : step)), rect.y + 1, rect.y + rect.h - 1);
      } else {
        px = rect.x + pad + Math.random() * Math.max(1, rect.w - pad * 2);
        py = rect.y + pad + Math.random() * Math.max(1, rect.h - pad * 2);
      }

      let cx = px - window.scrollX;
      let cy = py - window.scrollY;

      if (cx < 0 || cx > vw || cy < 0 || cy > vh) {
        window.scrollTo({
          left: Math.max(0, px - vw / 2),
          top: Math.max(0, py - vh / 2),
          behavior: 'instant',
        });
        cx = px - window.scrollX;
        cy = py - window.scrollY;
      }

      cx = clamp(cx, 1, vw - 2);
      cy = clamp(cy, 1, vh - 2);

      if (!pointUnderPanel(cx, cy)) return { x: Math.round(cx), y: Math.round(cy) };
    }

    throw new Error('پنل روی ناحیه کلیک قرار دارد؛ آن را جابه‌جا کنید.');
  }

  function simClick(point, clickType) {
    const el = document.elementFromPoint(point.x, point.y);
    if (!el) return { ok: false, error: 'المانی زیر این نقطه نیست' };
    if (el.closest && el.closest('[data-acx-ignore]')) return { ok: false, error: 'پنل روی نقطه کلیک قرار دارد' };

    const button = clickType === 'right' ? 2 : 0;
    const buttonsDown = button === 2 ? 2 : 1;

    const init = (extra) => ({
      bubbles: true, cancelable: true, composed: true, view: window,
      clientX: point.x, clientY: point.y,
      screenX: point.x + window.screenX, screenY: point.y + window.screenY,
      button, ...extra,
    });

    const fire = (type, extra) => {
      const ev = type.startsWith('pointer')
        ? new PointerEvent(type, init({ ...extra, pointerId: 1, pointerType: 'mouse', isPrimary: true }))
        : new MouseEvent(type, init(extra));
      el.dispatchEvent(ev);
    };

    const once = (detail) => {
      fire('pointerdown', { buttons: buttonsDown, detail });
      fire('mousedown', { buttons: buttonsDown, detail });
      if (el.focus) { try { el.focus({ preventScroll: true }); } catch (e) { /* نادیده */ } }
      fire('pointerup', { buttons: 0, detail });
      fire('mouseup', { buttons: 0, detail });
      if (button === 2) fire('contextmenu', { buttons: 0, detail });
      else fire('click', { buttons: 0, detail });
    };

    once(1);
    if (clickType === 'double') {
      once(2);
      fire('dblclick', { buttons: 0, detail: 2 });
    }

    ripple(point.x, point.y);
    return { ok: true };
  }

  function ripple(x, y) {
    const el = document.createElement('div');
    el.setAttribute('data-acx-ignore', '1');
    el.style.cssText = `position:fixed;z-index:2147483644;left:${x - 14}px;top:${y - 14}px;width:28px;height:28px;
      border-radius:50%;border:2px solid #6366f1;pointer-events:none;opacity:.9;
      animation:acxRipple .5s ease-out forwards`;
    const st = document.createElement('style');
    st.textContent = '@keyframes acxRipple{to{transform:scale(2.4);opacity:0}}';
    el.appendChild(st);
    (document.documentElement || document.body).appendChild(el);
    setTimeout(() => el.remove(), 520);
  }

  /* ============================================================ پیام‌ها */

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return false;

    switch (msg.type) {
      case 'ACX_PING':
        sendResponse({ ok: true });
        return false;

      case 'ACX_TOGGLE_PANEL':
        if (panelBuilt) destroyPanel();
        else buildPanel();
        sendResponse({ ok: true });
        return false;

      case 'ACX_OPEN_PANEL':
        if (!panelBuilt) buildPanel();
        state.minimized = false;
        render();
        sendResponse({ ok: true });
        return false;

      case 'ACX_RESOLVE_POINT':
        try {
          sendResponse({ ok: true, point: resolvePoint(msg.rect, msg.mode) });
        } catch (e) {
          sendResponse({ ok: false, error: String(e && e.message ? e.message : e) });
        }
        return false;

      case 'ACX_SIM_CLICK':
        sendResponse(simClick(msg.point, msg.clickType));
        return false;

      case 'ACX_JOB_UPDATE': {
        const prev = state.job;
        const wasActive = !!(prev && prev.state === 'active');
        state.job = msg.job;
        const isActive = !!(msg.job && msg.job.state === 'active');
        if (panelBuilt) {
          // فقط در شروع یک عملیات جدید به داشبورد برو؛ اگر کاربر در حال ویرایش است مزاحم نشو
          if (isActive && !wasActive && state.step !== 4) {
            state.step = 4;
            render();
          } else if (state.step === 4) {
            render();
          }
        }
        return false;
      }

      case 'ACX_CAPTURE_RESULT':
        if (msg.requestId === state.requestId) {
          if (msg.purpose === 'timer') {
            state.timerPreview = msg.cropUrl;
            if (state.step === 3) render();
          } else {
            state.preview = msg.cropUrl;
            state.truncated = !!msg.truncated;
            if (state.step === 2) render();
          }
        }
        return false;

      case 'ACX_OCR_PROGRESS':
        if (msg.requestId === state.requestId && msg.purpose !== 'timer') {
          state.ocr.status = 'loading';
          state.ocr.progress = msg.progress || 0;
          if (state.step === 2 && state.tab === 'ocr') render();
        }
        return false;

      case 'ACX_OCR_RESULT':
        if (msg.requestId === state.requestId) {
          if (msg.purpose === 'timer') {
            if (msg.ok) {
              const value = msg.value != null ? msg.value : parseTimerText(msg.text);
              state.timerOcr = { status: 'done', text: msg.text || '', value, error: '' };
              if (value != null) {
                state.timerLive = { value, text: (msg.text || '').trim(), source: 'ocr', at: Date.now() };
              } else {
                state.timerLive = { error: 'رقم تایمر خوانده نشد؛ ناحیهٔ واضح‌تری انتخاب کنید.', at: Date.now() };
              }
            } else {
              state.timerOcr = { status: 'error', text: '', value: null, error: msg.error || '' };
              state.timerLive = { error: 'خطا در خواندن تایمر: ' + (msg.error || 'نامشخص'), at: Date.now() };
            }
            state.timerReadAt = Date.now();
            if (state.step === 3) render();
          } else {
            state.ocr = msg.ok
              ? { status: 'done', text: msg.text, confidence: msg.confidence, lang: msg.lang || '', psm: msg.psm || null, progress: 1 }
              : { status: 'error', text: '', confidence: null, progress: 0, error: msg.error };
            if (state.step === 2) render();
          }
        }
        return false;

      case 'ACX_TIMER_DOM': {
        try {
          const r = msg.rect || state.timerRect;
          if (!r) { sendResponse({ ok: false, error: 'ناحیهٔ تایمر مشخص نیست.' }); return false; }
          const text = extractText(r);
          const value = parseTimerText(text);
          sendResponse({ ok: true, text, value, vp: timerVpPayload() });
        } catch (e) {
          sendResponse({ ok: false, error: String(e && e.message ? e.message : e) });
        }
        return false;
      }

      case 'ACX_TIMER_SCROLL': {
        try {
          scrollTimerIntoView();
          sendResponse({ ok: true, vp: timerVpPayload() });
        } catch (e) {
          sendResponse({ ok: false, error: String(e && e.message ? e.message : e) });
        }
        return false;
      }

      default:
        return false;
    }
  });

  /* ---------------------------------------------------------- بستن پنل */

  function destroyPanel() {
    destroyOverlay();
    clearRegion();
    clearTimerRegion();
    if (host) { host.remove(); host = null; shadow = null; }
    panelBuilt = false;
    // پاک‌سازی وضعیت رابط تا بازگشایی بعدی پنل از ابتدا و سالم شروع شود
    state.minimized = false;
    state.selPurpose = 'click';
    state.step = 0;
    if (state.job && state.job.state !== 'active') state.job = null;
  }

  /* ---------------------------------------------------------- تیک زنده داشبورد */

  setInterval(() => {
    if (!panelBuilt) return;
    if (state.step === 3) {
      refreshTickLive();
      if (state.config.tickMode && state.config.tickSource === 'page') refreshTimerLive();
    }
    if (state.job && state.job.state === 'active') {
      if (state.minimized) {
        const p = shadow.querySelector('.ttl p');
        if (p) p.textContent = `${fa(state.job.stats.clicks)} کلیک انجام شده`;
      } else if (state.step === 4) {
        render();
      }
    }
  }, 500);

  /* بازگردانی وضعیت در صورت باز بودن عملیات */
  send({ type: 'ACX_GET_JOB' }).then((res) => {
    if (res && res.ok && res.job && res.job.state === 'active') {
      state.job = res.job;
      state.step = 4;
      if (panelBuilt) render();
    }
  });
})();
