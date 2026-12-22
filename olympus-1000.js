/* =========================================================
   GATES OF OLYMPUS 1000 — Standalone Module (olympus-1000.js)
   Rate: $1 = 160 pts | Min Bet: $0.20 (32 pts) | Max: $300 (48000 pts)
   Entry: "العب الان" only -> Pragmatic Loading (10s + 2s lag @50%)
          -> Promo Splash -> Live Game
   ========================================================= */
(function () {
  'use strict';

  const RATE = 160; // 1$ = 160 نقطة
  const COLS = 6, ROWS = 5;
  const MAX_WIN_MULT = 15000;
  const SPLASH_SKIP_KEY = 'olympus1000_skip_splash';

  // --- [1] الرموز وجدول الدفع الدقيق (مضاعفات بالنسبة للرهان الأساسي) ---
  // استبدل img: '' بمسار الصور الحقيقية لاحقاً
  const GO_SYMBOLS = [
    { id: 'crown',     name: 'تاج',           emoji: '👑', img: '', weight: 7,  pay: { 8: 10,   10: 25,   12: 50 } },
    { id: 'hourglass', name: 'ساعة رملية',    emoji: '⏳', img: '', weight: 8,  pay: { 8: 2.5,  10: 10,   12: 25 } },
    { id: 'ring',      name: 'خاتم',          emoji: '💍', img: '', weight: 9,  pay: { 8: 2.0,  10: 5,    12: 15 } },
    { id: 'chalice',   name: 'كأس',           emoji: '🏆', img: '', weight: 10, pay: { 8: 1.5,  10: 2.0,  12: 12 } },
    { id: 'gem_r',     name: 'جوهرة حمراء',   emoji: '♦️', img: '', weight: 14, pay: { 8: 1.0,  10: 1.5,  12: 10 } },
    { id: 'gem_p',     name: 'جوهرة بنفسجية', emoji: '🔮', img: '', weight: 15, pay: { 8: 0.8,  10: 1.2,  12: 8 } },
    { id: 'gem_y',     name: 'جوهرة صفراء',   emoji: '🔶', img: '', weight: 16, pay: { 8: 0.5,  10: 1.0,  12: 5 } },
    { id: 'gem_g',     name: 'جوهرة خضراء',   emoji: '❇️', img: '', weight: 17, pay: { 8: 0.4,  10: 0.9,  12: 4 } },
    { id: 'gem_b',     name: 'جوهرة زرقاء',   emoji: '🔷', img: '', weight: 18, pay: { 8: 0.25, 10: 0.75, 12: 2 } }
  ];
  const GO_SCATTER = { id: 'scatter', name: 'SCATTER', emoji: '⚡', img: '', pay: { 4: 3, 5: 5, 6: 100 } };
  const GO_MULT_SYM = { id: 'mult', name: 'مضاعف', emoji: '💠', img: '' };

  const GO_MULT_WEIGHTS = [
    [2, 26], [3, 20], [4, 15], [5, 12], [6, 8], [8, 6], [10, 4],
    [12, 3], [15, 2.2], [20, 1.5], [25, 1.0], [50, 0.7],
    [100, 0.35], [250, 0.15], [500, 0.07], [1000, 0.03]
  ];

  // سلم الرهان بالدولار ($0.20 إلى $300.00)
  const BET_STEPS_USD = [0.20, 0.40, 0.60, 1.00, 2.00, 5.00, 10.00, 20.00, 50.00, 100.00, 200.00, 300.00];

  // --- [2] حالة اللعبة ---
  let grid = [];
  let splashTimer = null;
  let loadTimer = null;
  let spinning = false;
  let turboMode = 0; // 0: عادي, 1: سريع, 2: توربو
  let anteBet = false; // الرهان المسبق +25%
  let batterySaver = false;
  let showAsCoins = false;
  let autoLeft = 0;
  let freeSpins = 0;
  let totalMult = 0;
  let bonusWinPts = 0;
  let betIdx = 0;
  let historyLog = [];

  function r2(n) {
    return (typeof round2 === 'function') ? round2(n) : Math.round(n * 100) / 100;
  }
  function ptsToUsd(p) {
    return r2((Number(p) || 0) / RATE);
  }
  function usdToPts(u) {
    return r2((Number(u) || 0) * RATE);
  }
  function fmtMoney(ptsAmount) {
    if (showAsCoins) return r2(ptsAmount) + ' نقطة';
    return '$' + ptsToUsd(ptsAmount).toFixed(2);
  }
  function getBaseBetUsd() {
    betIdx = Math.max(0, Math.min(BET_STEPS_USD.length - 1, betIdx));
    return BET_STEPS_USD[betIdx];
  }
  function getBaseBetPts() {
    return usdToPts(getBaseBetUsd());
  }
  function getActiveBetPts() {
    const b = getBaseBetPts();
    return anteBet ? r2(b * 1.25) : b;
  }
  function getPts() {
    return (typeof pts !== 'undefined') ? Number(pts) || 0 : 0;
  }
  function setPts(val) {
    const v = r2(Math.max(0, val));
    if (typeof pts !== 'undefined') window.pts = pts = v;
    if (typeof lastRenderedPts !== 'undefined') window.lastRenderedPts = lastRenderedPts = v;
    if (typeof db !== 'undefined' && db && typeof currentUser !== 'undefined' && currentUser) {
      db.ref('royalUsers/' + currentUser + '/points').set(v).catch(() => {});
    }
    if (typeof upd === 'function') upd(false);
    updateUI();
  }
  function toast(msg) {
    if (typeof showToast === 'function') showToast(msg);
  }
  function playSfx(name) {
    if (typeof sfx === 'function') sfx(name);
  }
  function sleep(ms) {
    const base = batterySaver ? ms * 1.15 : ms;
    const factor = turboMode === 2 ? 0.35 : turboMode === 1 ? 0.65 : 1;
    return new Promise(res => setTimeout(res, Math.max(40, base * factor)));
  }

  function pickWeighted(list) {
    const total = list.reduce((s, x) => s + x[1], 0);
    let r = Math.random() * total;
    for (const [val, w] of list) {
      r -= w;
      if (r <= 0) return val;
    }
    return list[0][0];
  }
  function randomCell(inBonus) {
    const scatterChance = inBonus ? 0.032 : (anteBet ? 0.052 : 0.035);
    if (Math.random() < scatterChance) return { type: 'scatter' };
    const multChance = inBonus ? 0.08 : 0.04;
    if (Math.random() < multChance) {
      return { type: 'mult', val: pickWeighted(GO_MULT_WEIGHTS) };
    }
    return { type: 'sym', sym: pickWeighted(GO_SYMBOLS.map(s => [s, s.weight])) };
  }

  // --- [3] التنسيق (CSS) ---
  function injectStyles() {
    if (document.getElementById('go-styles')) return;
    const st = document.createElement('style');
    st.id = 'go-styles';
    st.textContent = `
      #v-olympus{display:none;position:fixed;inset:0;z-index:50;overflow:hidden;
        background:radial-gradient(circle at top,#38bdf8 0%,#1d4ed8 45%,#0f172a 100%);
        color:#fff;user-select:none;font-family:inherit;}
      #v-olympus.active{display:flex;flex-direction:column;align-items:center;justify-content:center;}

      /* Lobby Card (Play Now Only) */
      .go-lobby{width:92%;max-width:380px;background:rgba(15,23,42,.95);border:2px solid #fbbf24;
        border-radius:20px;padding:20px 16px;text-align:center;box-shadow:0 14px 36px rgba(0,0,0,.6);}
      .go-lobby-art{width:100%;height:170px;border-radius:14px;background:linear-gradient(135deg,#0284c7,#7c3aed);
        border:2px solid #fde047;display:flex;flex-direction:column;align-items:center;justify-content:center;margin-bottom:14px;}
      .go-lobby-art b{font-size:22px;color:#fde047;text-shadow:0 2px 8px rgba(0,0,0,.7);}
      .go-lobby-art span{font-size:12px;color:#e0f2fe;margin-top:6px;}
      .go-play-now{width:100%;padding:13px;border:none;border-radius:12px;background:linear-gradient(180deg,#bae6fd,#38bdf8);
        color:#0f172a;font-size:17px;font-weight:900;cursor:pointer;box-shadow:0 4px 0 #0369a1;}
      .go-back-link{margin-top:10px;background:transparent;border:1px solid rgba(255,255,255,.35);
        color:#cbd5e1;border-radius:10px;padding:8px 14px;cursor:pointer;width:100%;font-weight:700;}

      /* Pragmatic Loading Screen */
      .go-loading{display:none;position:fixed;inset:0;background:#050505;z-index:60;
        flex-direction:column;align-items:center;justify-content:center;padding:24px;}
      .go-loading.show{display:flex;}
      .go-prag-logo{display:flex;align-items:center;gap:6px;margin-bottom:26px;}
      .go-prag-logo .p-txt{font-size:26px;font-weight:900;letter-spacing:1.5px;color:#fff;}
      .go-prag-logo .p-ring{width:54px;height:54px;border:4px solid #f59e0b;border-radius:50%;
        display:flex;align-items:center;justify-content:center;font-weight:900;color:#fff;font-size:13px;position:relative;}
      .go-prag-logo .p-ring::before{content:'👑';position:absolute;top:-18px;font-size:18px;}
      .go-load-track{width:76%;max-width:300px;height:5px;background:#262626;border-radius:99px;overflow:hidden;}
      .go-load-fill{height:100%;width:0%;background:linear-gradient(90deg,#f59e0b,#fde047);border-radius:99px;box-shadow:0 0 10px #f59e0b;}
      .go-load-pct{margin-top:10px;font-size:12px;color:#a3a3a3;}

      /* Promo Splash Screen */
      .go-splash{display:none;position:fixed;inset:0;z-index:55;flex-direction:column;align-items:center;justify-content:space-between;
        padding:18px 12px 24px;background:linear-gradient(180deg,#a855f7 0%,#ec4899 35%,#f59e0b 100%);}
      .go-splash.show{display:flex;}
      .go-splash-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;width:100%;max-width:420px;
        background:rgba(15,23,42,.82);border:3px solid #fde047;border-radius:16px;padding:6px;}
      .go-splash-cell{aspect-ratio:1/1;border-radius:8px;background:rgba(255,255,255,.08);display:flex;align-items:center;
        justify-content:center;font-size:22px;transition:transform .25s ease;}
      .go-splash-cell.glow{box-shadow:0 0 12px #38bdf8;border:1px solid #7dd3fc;}
      .go-splash-msg{font-size:20px;font-weight:900;color:#fde047;text-shadow:0 2px 6px rgba(0,0,0,.75);text-align:center;}
      .go-splash-play{width:88px;height:88px;border-radius:50%;border:5px solid #fde047;background:#0f172a;
        color:#fff;font-size:38px;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.55);}
      .go-splash-skip{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;color:#fff;
        background:rgba(0,0,0,.45);padding:6px 14px;border-radius:99px;cursor:pointer;}
      .go-vol{font-size:11px;font-weight:800;background:rgba(0,0,0,.55);padding:4px 12px;border-radius:99px;color:#fde047;}

      /* Live Game Screen */
      .go-game{display:none;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:space-between;padding:8px 8px 12px;}
      .go-game.show{display:flex;}
      .go-topbar{width:100%;max-width:460px;display:flex;align-items:center;justify-content:space-between;gap:6px;}
      .go-btn{background:rgba(15,23,42,.82);border:1px solid #fbbf24;color:#fff;border-radius:10px;padding:6px 10px;font-weight:800;cursor:pointer;font-size:12px;}
      .go-title{text-align:center;line-height:1.1;}
      .go-title b{font-size:15px;color:#fde047;display:block;}
      .go-title span{font-size:10px;color:#bae6fd;}
      .go-fs-bar{display:none;background:rgba(30,27,75,.94);border:2px solid #fbbf24;border-radius:12px;padding:4px 14px;gap:14px;font-size:13px;font-weight:800;}
      .go-fs-bar.show{display:flex;}
      .go-board{position:relative;width:100%;max-width:440px;padding:8px;border-radius:16px;
        background:rgba(15,23,42,.9);border:3px solid #fbbf24;box-shadow:0 10px 28px rgba(0,0,0,.55);}
      .go-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;}
      .go-cell{aspect-ratio:1/1.04;border-radius:9px;background:rgba(255,255,255,.06);display:flex;align-items:center;
        justify-content:center;position:relative;font-size:26px;overflow:hidden;}
      .go-cell img{width:88%;height:88%;object-fit:contain;}
      .go-cell.win{animation:goPop .38s ease forwards;background:rgba(250,204,21,.35);box-shadow:0 0 12px #fde047;}
      .go-cell.drop{animation:goDrop .26s ease;}
      .go-cell.scatter{background:radial-gradient(circle,#fef08a,#eab308);border:1px solid #fff;}
      .go-cell.mult{background:radial-gradient(circle,#67e8f9,#0284c7);border:1px solid #fde047;}
      .go-tag{position:absolute;bottom:2px;font-size:10px;font-weight:900;background:rgba(0,0,0,.8);color:#fde047;padding:0 4px;border-radius:5px;}
      @keyframes goPop{0%{transform:scale(1)}45%{transform:scale(1.2)}100%{transform:scale(0);opacity:0}}
      @keyframes goDrop{0%{transform:translateY(-24px);opacity:.4}100%{transform:translateY(0);opacity:1}}
      .go-banner{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) scale(.8);background:rgba(15,23,42,.95);
        border:2px solid #fde047;border-radius:14px;padding:10px 22px;text-align:center;opacity:0;pointer-events:none;transition:.2s;z-index:5;}
      .go-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1);}
      .go-banner b{display:block;font-size:22px;color:#fde047;}
      .go-controls{width:100%;max-width:440px;display:flex;align-items:center;justify-content:space-between;gap:8px;}
      .go-ante{background:rgba(30,27,75,.92);border:2px solid #fbbf24;border-radius:12px;padding:6px 10px;text-align:center;
        font-size:11px;font-weight:800;cursor:pointer;min-width:108px;}
      .go-ante.on{border-color:#34d399;box-shadow:0 0 12px rgba(52,211,153,.45);}
      .go-spin{width:68px;height:68px;border-radius:50%;border:3px solid #fff;background:radial-gradient(circle,#38bdf8,#1d4ed8);
        color:#fff;font-size:26px;font-weight:900;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.45);}
      .go-spin:disabled{opacity:.5;cursor:not-allowed;}
      .go-bar{width:100%;max-width:440px;display:flex;align-items:center;justify-content:space-between;
        background:rgba(15,23,42,.92);border-radius:12px;padding:6px 10px;font-size:12px;font-weight:800;gap:6px;}
      .go-rbtn{width:30px;height:30px;border-radius:50%;border:1px solid #fbbf24;background:#1e293b;color:#fff;font-weight:900;cursor:pointer;}
      .go-rbtn.on{background:#10b981;color:#052e16;}
      .go-modal-bg{display:none;position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:90;align-items:center;justify-content:center;padding:14px;}
      .go-modal-bg.show{display:flex;}
      .go-modal{width:100%;max-width:360px;max-height:82vh;overflow-y:auto;background:#0f172a;border:2px solid #fbbf24;
        border-radius:16px;padding:16px;text-align:right;color:#fff;font-size:13px;line-height:1.6;}
      .go-modal h3{margin:0 0 10px;color:#fde047;text-align:center;}
      .go-pay-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0 12px;text-align:center;}
      .go-pay-item{background:rgba(255,255,255,.06);border:1px solid rgba(251,191,36,.35);border-radius:10px;padding:6px;font-size:11px;}
      .go-pay-item b{display:block;font-size:19px;margin-bottom:2px;}
      .go-setting-row{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1);}
    `;
    document.head.appendChild(st);
  }

  // --- [4] بناء الواجهة (DOM) ---
  function injectDOM() {
    if (document.getElementById('v-olympus')) return;
    const view = document.createElement('div');
    view.id = 'v-olympus';
    view.className = 'view';
    view.innerHTML = `
      <!-- شاشة الدخول (العب الان فقط) -->
      <div class="go-lobby" id="goLobby">
        <div class="go-lobby-art">
          <b>Gates of Olympus 1000</b>
          <span>Pragmatic Play • 6×5 • 1$ = 160 نقطة</span>
        </div>
        <button class="go-play-now" id="goPlayNowBtn">العب الان</button>
        <button class="go-back-link" id="goLobbyBackBtn">رجوع للقائمة</button>
      </div>

      <!-- شاشة تحميل Pragmatic Play (10 ثوانٍ + وقفة ثانيتين عند 50%) -->
      <div class="go-loading" id="goLoading">
        <div class="go-prag-logo">
          <span class="p-txt">PRAGMATIC</span>
          <span class="p-ring">PLAY</span>
        </div>
        <div class="go-load-track"><div class="go-load-fill" id="goLoadFill"></div></div>
        <div class="go-load-pct" id="goLoadPct">0%</div>
      </div>

      <!-- شاشة العرض الترويجية (Splash) -->
      <div class="go-splash" id="goSplash">
        <div style="text-align:center;">
          <div style="font-size:24px;font-weight:900;color:#fde047;text-shadow:0 3px 0 #7c2d12;">Gates of OLYMPUS 1000</div>
        </div>
        <div class="go-splash-grid" id="goSplashGrid"></div>
        <div class="go-splash-msg">تدفع الرموز في أي مكان على الشاشة</div>
        <button class="go-splash-play" id="goSplashPlayBtn">⟳</button>
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
          <label class="go-splash-skip"><input type="checkbox" id="goSkipCheck"> لا تعرض في المرة القادمة</label>
          <div class="go-vol">تذبذب مرتفع ⚡</div>
        </div>
      </div>

      <!-- شاشة اللعب النظامي -->
      <div class="go-game" id="goGame">
        <div class="go-topbar">
          <button class="go-btn" id="goBackBtn">← رجوع</button>
          <div class="go-title"><b>Gates of Olympus 1000</b><span>1$ = 160 نقطة</span></div>
          <div style="display:flex;gap:4px;">
            <button class="go-rbtn" id="goInfoBtn" title="معلومات">i</button>
            <button class="go-rbtn" id="goMenuBtn" title="القائمة">≡</button>
          </div>
        </div>

        <div class="go-fs-bar" id="goFsBar">
          <span>لفات مجانية: <b id="goFsCount">0</b></span>
          <span>إجمالي المضاعف: <b id="goTotalMult" style="color:#fde047;">x0</b></span>
        </div>

        <div class="go-board">
          <div class="go-grid" id="goGrid"></div>
          <div class="go-banner" id="goBanner">
            <span id="goBannerLbl">فوز!</span>
            <b id="goBannerVal">$0.00</b>
          </div>
        </div>

        <div class="go-controls">
          <button class="go-rbtn" id="goAutoBtn" title="تلقائي" style="width:42px;height:42px;">▶</button>
          <button class="go-spin" id="goSpinBtn">⟳</button>
          <div class="go-ante" id="goAnteBox">
            الرهان المسبق (+25%)
            <div id="goAntePrice" style="color:#fde047;">$0.25</div>
            <div id="goAnteState" style="font-size:10px;">إيقاف</div>
          </div>
        </div>

        <div class="go-bar">
          <div style="display:flex;align-items:center;gap:4px;">
            <button class="go-rbtn" id="goBetMinus">−</button>
            <span id="goBetVal" style="min-width:62px;text-align:center;color:#fde047;">$0.20</span>
            <button class="go-rbtn" id="goBetPlus">+</button>
          </div>
          <span id="goBalToggle" style="cursor:pointer;">الرصيد: <b id="goBalVal" style="color:#34d399;">$0.00</b></span>
          <button class="go-rbtn" id="goTurboBtn" title="السرعة">⚡</button>
        </div>
      </div>

      <!-- نافذة المعلومات وجدول الدفع (i) -->
      <div class="go-modal-bg" id="goInfoModal">
        <div class="go-modal">
          <h3>معلومات وجدول الدفع (على رهان <span id="goInfoBet">$0.20</span>)</h3>
          <div class="go-pay-grid" id="goPayGrid"></div>
          <p><b>SCATTER (⚡):</b> 4 = 3x | 5 = 5x | 6 = 100x — يمنح <b>15 لفة مجانية</b>، و3 أو أكثر أثناء اللفات المجانية تمنح +5 لفات.</p>
          <p><b>المضاعفات:</b> قيم عشوائية من 2x حتى 1000x. تُجمع في نهاية الهبوط وتُضرب بالربح.</p>
          <p><b>RTP:</b> 96.50% | <b>الحد الأقصى للربح:</b> 15,000x | <b>الرهان:</b> $0.20 – $300.00.</p>
          <button class="go-btn" id="goInfoClose" style="width:100%;">إغلاق</button>
        </div>
      </div>

      <!-- نافذة القائمة (≡) -->
      <div class="go-modal-bg" id="goMenuModal">
        <div class="go-modal">
          <h3>الإعدادات والقائمة</h3>
          <div class="go-setting-row"><span>الصوت والموسيقى</span><button class="go-btn" id="goSndToggle">تبديل</button></div>
          <div class="go-setting-row"><span>مقتصد البطارية</span><button class="go-btn" id="goBatToggle">إيقاف</button></div>
          <div class="go-setting-row"><span>عرض القيم (دولار / نقاط)</span><button class="go-btn" id="goCurToggle">دولار ($)</button></div>
          <div class="go-setting-row" style="border:none;"><span>سجل آخر الجولات</span><span id="goHistCount">0</span></div>
          <div id="goHistList" style="max-height:110px;overflow-y:auto;font-size:11px;color:#cbd5e1;margin-bottom:10px;"></div>
          <button class="go-btn" id="goMenuClose" style="width:100%;">إغلاق</button>
        </div>
      </div>
    `;
    document.body.appendChild(view);

    // ربط الأحداث
    document.getElementById('goPlayNowBtn').onclick = startPragmaticLoading;
    const exitGame = () => {
      autoLeft = 0;
      clearInterval(splashTimer);
      clearInterval(loadTimer);
      if (typeof openV === 'function') openV('v-lobby');
      else { view.classList.remove('active'); document.body.classList.remove('gt-fullscreen'); }
    };
    document.getElementById('goLobbyBackBtn').onclick = exitGame;
    document.getElementById('goBackBtn').onclick = exitGame;

    document.getElementById('goSplashPlayBtn').onclick = () => {
      if (document.getElementById('goSkipCheck').checked) {
        try { localStorage.setItem(SPLASH_SKIP_KEY, '1'); } catch (_) {}
      }
      enterLiveGame();
    };

    document.getElementById('goSpinBtn').onclick = () => { if (!spinning) doSpin(); };
    document.getElementById('goBetMinus').onclick = () => { if (!spinning && freeSpins === 0) { betIdx = Math.max(0, betIdx - 1); updateUI(); } };
    document.getElementById('goBetPlus').onclick = () => { if (!spinning && freeSpins === 0) { betIdx = Math.min(BET_STEPS_USD.length - 1, betIdx + 1); updateUI(); } };
    document.getElementById('goAnteBox').onclick = () => {
      if (spinning || freeSpins > 0) return;
      anteBet = !anteBet;
      updateUI();
    };
    document.getElementById('goTurboBtn').onclick = (e) => {
      turboMode = (turboMode + 1) % 3;
      e.currentTarget.classList.toggle('on', turboMode > 0);
      toast(turboMode === 2 ? 'توربو ⚡⚡' : turboMode === 1 ? 'سريع ⚡' : 'السرعة العادية');
    };
    document.getElementById('goAutoBtn').onclick = () => {
      if (autoLeft > 0) { autoLeft = 0; updateUI(); }
      else { autoLeft = 10; updateUI(); if (!spinning) doSpin(); }
    };
    document.getElementById('goBalToggle').onclick = () => { showAsCoins = !showAsCoins; updateUI(); };

    // معلومات وجدول الدفع
    document.getElementById('goInfoBtn').onclick = () => {
      renderPaytable();
      document.getElementById('goInfoModal').classList.add('show');
    };
    document.getElementById('goInfoClose').onclick = () => document.getElementById('goInfoModal').classList.remove('show');

    // القائمة والإعدادات
    document.getElementById('goMenuBtn').onclick = () => {
      renderHistory();
      document.getElementById('goMenuModal').classList.add('show');
    };
    document.getElementById('goMenuClose').onclick = () => document.getElementById('goMenuModal').classList.remove('show');
    document.getElementById('goSndToggle').onclick = () => { if (typeof toggleSound === 'function') toggleSound(); toast('تم تبديل الصوت'); };
    document.getElementById('goBatToggle').onclick = (e) => {
      batterySaver = !batterySaver;
      e.currentTarget.innerText = batterySaver ? 'مفعّل' : 'إيقاف';
    };
    document.getElementById('goCurToggle').onclick = (e) => {
      showAsCoins = !showAsCoins;
      e.currentTarget.innerText = showAsCoins ? 'نقاط (pts)' : 'دولار ($)';
      updateUI();
    };
  }

  // --- [5] شاشة التحميل (10 ثوانٍ + توقف ثانيتين عند 50%) ---
  function startPragmaticLoading() {
    document.getElementById('goLobby').style.display = 'none';
    const loader = document.getElementById('goLoading');
    const fill = document.getElementById('goLoadFill');
    const pctEl = document.getElementById('goLoadPct');
    loader.classList.add('show');

    const startTime = Date.now();
    // 0->50% (4s), lag @50% (2s), 50->100% (4s) => Total 10s
    clearInterval(loadTimer);
    loadTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      let pct = 0;
      if (elapsed <= 4000) pct = (elapsed / 4000) * 50;
      else if (elapsed <= 6000) pct = 50; // توقف/Lag لمدة ثانيتين عند المنتصف
      else if (elapsed <= 10000) pct = 50 + ((elapsed - 6000) / 4000) * 50;
      else pct = 100;

      fill.style.width = pct.toFixed(1) + '%';
      pctEl.innerText = Math.round(pct) + '%';

      if (pct >= 100) {
        clearInterval(loadTimer);
        loader.classList.remove('show');
        let skip = false;
        try { skip = localStorage.getItem(SPLASH_SKIP_KEY) === '1'; } catch (_) {}
        if (skip) enterLiveGame();
        else startPromoSplash();
      }
    }, 60);
  }

  // --- [6] شاشة العرض الترويجية (Splash Demo Loop) ---
  function startPromoSplash() {
    const sp = document.getElementById('goSplash');
    const gridEl = document.getElementById('goSplashGrid');
    sp.classList.add('show');

    const fillDemo = () => {
      gridEl.innerHTML = '';
      for (let i = 0; i < 30; i++) {
        const d = document.createElement('div');
        d.className = 'go-splash-cell' + (Math.random() < 0.25 ? ' glow' : '');
        const sym = GO_SYMBOLS[Math.floor(Math.random() * GO_SYMBOLS.length)];
        d.innerHTML = (i === 20) ? GO_SCATTER.emoji : (sym.img ? `<img src="${sym.img}" style="width:85%;height:85%;object-fit:contain;">` : sym.emoji);
        gridEl.appendChild(d);
      }
    };
    fillDemo();
    clearInterval(splashTimer);
    splashTimer = setInterval(fillDemo, 1100);
  }

  function enterLiveGame() {
    clearInterval(splashTimer);
    document.getElementById('goSplash').classList.remove('show');
    document.getElementById('goGame').classList.add('show');
    if (!grid.length) generateBoard(false);
    renderGrid(null, false);
    updateUI();
  }

  // --- [7] الرسم والتحديث ---
  function renderGrid(winSet, dropAll) {
    const el = document.getElementById('goGrid');
    if (!el) return;
    el.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[c][r];
        const div = document.createElement('div');
        div.className = 'go-cell' + (dropAll ? ' drop' : '');
        if (winSet && winSet.has(c + ',' + r)) div.classList.add('win');
        if (cell.type === 'scatter') {
          div.classList.add('scatter');
          div.innerHTML = GO_SCATTER.img ? `<img src="${GO_SCATTER.img}" alt="">` : GO_SCATTER.emoji;
        } else if (cell.type === 'mult') {
          div.classList.add('mult');
          div.innerHTML = (GO_MULT_SYM.img ? `<img src="${GO_MULT_SYM.img}" alt="">` : GO_MULT_SYM.emoji) + `<span class="go-tag">x${cell.val}</span>`;
        } else if (cell.sym) {
          div.innerHTML = cell.sym.img ? `<img src="${cell.sym.img}" alt="">` : cell.sym.emoji;
        }
        el.appendChild(div);
      }
    }
  }

  function renderPaytable() {
    const basePts = getBaseBetPts();
    document.getElementById('goInfoBet').innerText = fmtMoney(basePts);
    const pg = document.getElementById('goPayGrid');
    pg.innerHTML = GO_SYMBOLS.map(s => `
      <div class="go-pay-item">
        <b>${s.img ? `<img src="${s.img}" style="width:26px;height:26px;">` : s.emoji}</b>
        <div>12-30: ${fmtMoney(basePts * s.pay[12])}</div>
        <div>10-11: ${fmtMoney(basePts * s.pay[10])}</div>
        <div>8-9: ${fmtMoney(basePts * s.pay[8])}</div>
      </div>
    `).join('');
  }

  function renderHistory() {
    document.getElementById('goHistCount').innerText = historyLog.length;
    const el = document.getElementById('goHistList');
    if (!historyLog.length) { el.innerHTML = '<div>لا توجد جولات مسجلة بعد.</div>'; return; }
    el.innerHTML = historyLog.slice(0, 15).map(h =>
      `<div style="display:flex;justify-content:space-between;padding:2px 0;"><span>${h.time} • رهان ${h.bet}</span><b style="color:${h.winPts > 0 ? '#34d399' : '#94a3b8'};">${h.winPts > 0 ? '+' + fmtMoney(h.winPts) : '—'}</b></div>`
    ).join('');
  }

  function showBanner(winPts, lbl) {
    const b = document.getElementById('goBanner');
    if (!b) return;
    document.getElementById('goBannerLbl').innerText = lbl || 'فوز!';
    document.getElementById('goBannerVal').innerText = '+' + fmtMoney(winPts);
    b.classList.add('show');
    setTimeout(() => b.classList.remove('show'), 950);
  }

  function updateUI() {
    const basePts = getBaseBetPts();
    const activePts = getActiveBetPts();
    document.getElementById('goBalVal').innerText = fmtMoney(getPts());
    document.getElementById('goBetVal').innerText = fmtMoney(activePts);
    const ab = document.getElementById('goAnteBox');
    ab.classList.toggle('on', anteBet);
    document.getElementById('goAntePrice').innerText = fmtMoney(r2(basePts * 1.25));
    document.getElementById('goAnteState').innerText = anteBet ? 'مفعّل' : 'إيقاف';
    const autoBtn = document.getElementById('goAutoBtn');
    autoBtn.classList.toggle('on', autoLeft > 0);
    autoBtn.innerText = autoLeft > 0 ? autoLeft : '▶';
    document.getElementById('goFsBar').classList.toggle('show', freeSpins > 0);
    document.getElementById('goFsCount').innerText = freeSpins;
    document.getElementById('goTotalMult').innerText = 'x' + totalMult;
  }

  // --- [8] منطق الدوران والهبوط (Tumble) ---
  function generateBoard(inBonus) {
    grid = Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => randomCell(inBonus)));
  }

  function findWins() {
    const counts = {}, positions = {};
    let scatters = 0, multSum = 0, multCount = 0;
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const cell = grid[c][r];
        if (cell.type === 'scatter') scatters++;
        else if (cell.type === 'mult') { multSum += cell.val; multCount++; }
        else if (cell.sym) {
          counts[cell.sym.id] = (counts[cell.sym.id] || 0) + 1;
          (positions[cell.sym.id] = positions[cell.sym.id] || []).push(c + ',' + r);
        }
      }
    }
    const basePts = getBaseBetPts();
    let stepWinPts = 0;
    const winSet = new Set();
    for (const id in counts) {
      const cnt = counts[id];
      if (cnt >= 8) {
        const sym = GO_SYMBOLS.find(s => s.id === id);
        const tier = cnt >= 12 ? 12 : cnt >= 10 ? 10 : 8;
        stepWinPts += basePts * sym.pay[tier];
        positions[id].forEach(k => winSet.add(k));
      }
    }
    return { winSet, stepWinPts: r2(stepWinPts), scatters, multSum, multCount };
  }

  function collapseGrid(winSet, inBonus) {
    for (let c = 0; c < COLS; c++) {
      const kept = [];
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!winSet.has(c + ',' + r)) kept.push(grid[c][r]);
      }
      while (kept.length < ROWS) kept.push(randomCell(inBonus));
      for (let r = ROWS - 1, i = 0; r >= 0; r--, i++) grid[c][r] = kept[i];
    }
  }

  async function doSpin() {
    if (spinning) return;
    const inBonus = freeSpins > 0;
    const basePts = getBaseBetPts();
    const costPts = getActiveBetPts();

    if (!inBonus) {
      if (getPts() < costPts) {
        autoLeft = 0;
        updateUI();
        return toast('رصيدك غير كافٍ');
      }
      setPts(getPts() - costPts);
    }

    spinning = true;
    document.getElementById('goSpinBtn').disabled = true;
    playSfx('spin');

    generateBoard(inBonus);
    renderGrid(null, true);
    await sleep(320);

    let seqWinPts = 0;
    let res = findWins();
    while (res.winSet.size > 0) {
      seqWinPts = r2(seqWinPts + res.stepWinPts);
      renderGrid(res.winSet, false);
      playSfx('win');
      await sleep(380);
      collapseGrid(res.winSet, inBonus);
      renderGrid(null, true);
      await sleep(280);
      res = findWins();
    }

    // دفع Scatter عند 4/5/6 رموز
    let scatterWinPts = 0;
    if (res.scatters >= 4) {
      const st = res.scatters >= 6 ? 6 : res.scatters === 5 ? 5 : 4;
      scatterWinPts = r2(basePts * GO_SCATTER.pay[st]);
    }

    let finalWinPts = r2(seqWinPts + scatterWinPts);
    if (res.multCount > 0 && seqWinPts > 0) {
      if (inBonus) {
        totalMult += res.multSum;
        finalWinPts = r2(seqWinPts * totalMult + scatterWinPts);
        showBanner(finalWinPts, `مضاعف إجمالي x${totalMult}!`);
      } else {
        finalWinPts = r2(seqWinPts * res.multSum + scatterWinPts);
        showBanner(finalWinPts, `مضاعف x${res.multSum}!`);
      }
    } else if (finalWinPts > 0) {
      showBanner(finalWinPts, 'فوز!');
    }

    // سقف الربح الأقصى 15,000x
    const maxCapPts = r2(basePts * MAX_WIN_MULT);
    if (finalWinPts > maxCapPts) {
      finalWinPts = maxCapPts;
      freeSpins = 0;
      toast('وصلت للحد الأقصى للربح 15,000x!');
    }

    if (finalWinPts > 0) {
      setPts(getPts() + finalWinPts);
      if (inBonus) bonusWinPts = r2(bonusWinPts + finalWinPts);
      if (finalWinPts >= basePts * 15) playSfx('bigwin');
    }

    historyLog.unshift({
      time: new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' }),
      bet: fmtMoney(inBonus ? 0 : costPts),
      winPts: finalWinPts
    });

    if (!inBonus && res.scatters >= 4) {
      freeSpins = 15;
      totalMult = 0;
      bonusWinPts = 0;
      playSfx('bonus');
      toast('دخلت اللفات المجانية! 15 لفة حرة');
    } else if (inBonus && res.scatters >= 3) {
      freeSpins += 5;
      playSfx('bonus');
      toast('+5 لفات مجانية إضافية!');
    } else if (inBonus) {
      freeSpins = Math.max(0, freeSpins - 1);
      if (freeSpins === 0) {
        toast(`انتهت اللفات المجانية! الربح: ${fmtMoney(bonusWinPts)}`);
        totalMult = 0;
      }
    }

    spinning = false;
    document.getElementById('goSpinBtn').disabled = false;
    updateUI();

    if (freeSpins > 0) {
      await sleep(650);
      doSpin();
    } else if (autoLeft > 0) {
      autoLeft--;
      updateUI();
      await sleep(600);
      doSpin();
    }
  }

  function openOlympus() {
    injectStyles();
    injectDOM();
    document.getElementById('goLobby').style.display = 'block';
    document.getElementById('goLoading').classList.remove('show');
    document.getElementById('goSplash').classList.remove('show');
    document.getElementById('goGame').classList.remove('show');
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('v-olympus').classList.add('active');
    document.body.classList.add('gt-fullscreen');
    updateUI();
  }

  const _origLaunch = window.launchGame;
  window.launchGame = function (id) {
    if (id === 'v-olympus') {
      if (typeof currentUser !== 'undefined' && !currentUser) {
        if (typeof openAuthModal === 'function') openAuthModal('login');
        return toast('سجّل الدخول للبدء باللعب');
      }
      if (typeof initAudio === 'function') initAudio();
      openOlympus();
      return;
    }
    if (typeof _origLaunch === 'function') return _origLaunch.apply(this, arguments);
  };
})();
