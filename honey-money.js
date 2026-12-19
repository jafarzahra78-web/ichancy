/* =========================================================
   HONEY MONEY 1000 — Standalone Module (honey-money.js)
   Linked to Royal Play globals: pts, betSteps, round2, upd,
   db, currentUser, soundOn, showToast, openV, sfx
   ========================================================= */
(function () {
  'use strict';

  // --- [1] الرموز (استبدل img: '' بمسار الصور الحقيقية لاحقاً) ---
  const HM_SYMBOLS = [
    { id: 'honey',    name: 'مرطبان عسل', emoji: '🍯', img: '', color: '#f5b014', weight: 10, pay: { 8: 2.5, 10: 5,   12: 12 } },
    { id: 'bear',     name: 'دب وردي',    emoji: '🧸', img: '', color: '#ff3fa4', weight: 9,  pay: { 8: 3.0, 10: 6,   12: 15 } },
    { id: 'cookie',   name: 'كوكيز',      emoji: '🍪', img: '', color: '#d48a3b', weight: 14, pay: { 8: 1.5, 10: 3,   12: 6 } },
    { id: 'cake',     name: 'كيك',        emoji: '🍰', img: '', color: '#ff7aa2', weight: 15, pay: { 8: 1.2, 10: 2.5, 12: 5 } },
    { id: 'cupcake',  name: 'كب كيك',     emoji: '🧁', img: '', color: '#60d3ff', weight: 16, pay: { 8: 1.0, 10: 2.0, 12: 4 } },
    { id: 'croissant',name: 'كرواسون',    emoji: '🥐', img: '', color: '#c87d2e', weight: 17, pay: { 8: 0.8, 10: 1.6, 12: 3.2 } },
    { id: 'gem',      name: 'حلوى بنفسجية',emoji: '🔮', img: '', color: '#9b4dff', weight: 19, pay: { 8: 0.6, 10: 1.2, 12: 2.5 } },
    { id: 'lollipop', name: 'مصاصة',      emoji: '🍭', img: '', color: '#e63946', weight: 20, pay: { 8: 0.5, 10: 1.0, 12: 2.0 } }
  ];
  const HM_SCATTER = { id: 'scatter', name: 'نحلة', emoji: '🐝', img: '', color: '#ffd60a' };
  const HM_MULT_SYM = { id: 'mult', name: 'عملة مضاعف', emoji: '🟡', img: '', color: '#ffbe0b' };

  // --- [2] جدول المضاعفات وأوزانها (RTP ~96%) ---
  const HM_MULT_NORMAL = [
    [2, 26], [3, 20], [4, 15], [5, 12], [6, 8], [8, 6], [10, 4],
    [12, 3], [15, 2.2], [20, 1.5], [25, 1.0], [50, 0.7],
    [100, 0.35], [250, 0.15], [500, 0.07], [1000, 0.03]
  ];
  const HM_MULT_SUPER = [
    [20, 32], [25, 26], [50, 20], [100, 12], [250, 6], [500, 3], [1000, 1]
  ];

  // --- [3] حالة اللعبة ---
  const COLS = 6, ROWS = 5;
  let grid = [];
  let spinning = false;
  let turboMode = 0; // 0: عادي, 1: سريع, 2: توربو
  let doubleChance = false;
  let autoLeft = 0;
  let freeSpins = 0;
  let isSuperBonus = false;
  let totalMult = 0;
  let bonusWinTotal = 0;
  let hmBetIdx = 0;

  function getBetSteps() {
    return (typeof betSteps !== 'undefined' && Array.isArray(betSteps) && betSteps.length)
      ? betSteps : [3, 6, 10, 15, 30, 60, 100, 150, 200, 300, 500, 1000];
  }
  function getBaseBet() {
    const steps = getBetSteps();
    hmBetIdx = Math.max(0, Math.min(steps.length - 1, hmBetIdx));
    return steps[hmBetIdx];
  }
  function getActiveBet() {
    const b = getBaseBet();
    return doubleChance ? r2(b * 1.25) : b;
  }
  function r2(n) {
    return (typeof round2 === 'function') ? round2(n) : Math.round(n * 100) / 100;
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
    const factor = turboMode === 2 ? 0.35 : turboMode === 1 ? 0.65 : 1;
    return new Promise(res => setTimeout(res, Math.max(40, ms * factor)));
  }

  // --- [4] اختيار عشوائي بالأوزان ---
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
    const scatterChance = inBonus ? 0.032 : (doubleChance ? 0.052 : 0.035);
    if (Math.random() < scatterChance) return { type: 'scatter' };
    if (inBonus && Math.random() < 0.075) {
      const m = pickWeighted(isSuperBonus ? HM_MULT_SUPER : HM_MULT_NORMAL);
      return { type: 'mult', val: m };
    }
    const sym = pickWeighted(HM_SYMBOLS.map(s => [s, s.weight]));
    return { type: 'sym', sym };
  }

  // --- [5] حقن الـ CSS ---
  function injectStyles() {
    if (document.getElementById('hm-styles')) return;
    const st = document.createElement('style');
    st.id = 'hm-styles';
    st.textContent = `
      #v-honey{display:none;position:fixed;inset:0;z-index:50;overflow:hidden;
        background:linear-gradient(180deg,#56ccf2 0%,#a8e6cf 45%,#f9d423 100%);
        font-family:inherit;color:#fff;user-select:none;}
      #v-honey.active{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:10px 8px 14px;}
      .hm-topbar{width:100%;max-width:460px;display:flex;align-items:center;justify-content:space-between;gap:8px;z-index:2;}
      .hm-back{background:rgba(20,10,30,.65);border:1px solid #ffd166;color:#fff;border-radius:10px;padding:6px 12px;font-weight:700;cursor:pointer;}
      .hm-logo{text-align:center;line-height:1;filter:drop-shadow(0 3px 0 #7f3900);}
      .hm-logo b{display:block;font-size:20px;color:#ffe066;letter-spacing:1px;}
      .hm-logo span{font-size:13px;color:#72efdd;font-weight:800;}
      .hm-logo strong{display:inline-block;background:#ff9f1c;color:#3d1c00;padding:1px 8px;border-radius:99px;font-size:13px;margin-top:2px;}
      .hm-fs-bar{display:none;background:rgba(61,20,0,.9);border:2px solid #ffd166;border-radius:14px;padding:4px 14px;font-size:13px;font-weight:800;gap:14px;align-items:center;box-shadow:0 4px 14px rgba(0,0,0,.4);}
      .hm-fs-bar.show{display:flex;}
      .hm-fs-bar .mval{color:#ffd60a;font-size:15px;}
      .hm-board-wrap{position:relative;width:100%;max-width:440px;padding:12px 6px 8px;border-radius:18px;
        background:linear-gradient(180deg,#ffb703 0%,#fb8500 18%,#3a1c2e 18%,#2a1220 100%);
        border:3px solid #ffd166;box-shadow:0 10px 28px rgba(0,0,0,.45);}
      .hm-board-wrap::before{content:'';position:absolute;top:0;left:0;right:0;height:14px;
        background:repeating-radial-gradient(circle at 16px 0,#ffd166 0 10px,#fb8500 10px 14px,transparent 14px 24px);
        border-radius:14px 14px 0 0;pointer-events:none;}
      .hm-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;}
      .hm-cell{aspect-ratio:1/1.04;border-radius:10px;background:rgba(255,255,255,.06);
        display:flex;align-items:center;justify-content:center;position:relative;font-size:28px;
        transition:transform .22s ease,opacity .22s ease;overflow:hidden;}
      .hm-cell img{width:88%;height:88%;object-fit:contain;}
      .hm-cell.win{animation:hmPop .42s ease forwards;background:rgba(255,214,10,.35);box-shadow:0 0 14px #ffd60a;}
      .hm-cell.drop{animation:hmDrop .28s cubic-bezier(.22,1,.36,1);}
      .hm-cell.scatter{background:radial-gradient(circle,#fff3b0 0%,#ff9f1c 70%,#b54b00 100%);border:2px solid #fff;}
      .hm-cell.mult{background:radial-gradient(circle,#ffe66d 0%,#f77f00 75%,#7f2a00 100%);border:2px solid #fff3b0;}
      .hm-mult-tag{position:absolute;bottom:2px;font-size:11px;font-weight:900;color:#fff;
        background:rgba(0,0,0,.7);padding:0 5px;border-radius:6px;border:1px solid #ffd60a;}
      @keyframes hmPop{0%{transform:scale(1)}40%{transform:scale(1.22)}100%{transform:scale(0);opacity:0}}
      @keyframes hmDrop{0%{transform:translateY(-28px);opacity:.4}100%{transform:translateY(0);opacity:1}}
      .hm-win-banner{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) scale(.8);
        background:rgba(30,10,0,.92);border:3px solid #ffd60a;border-radius:16px;padding:10px 22px;
        text-align:center;opacity:0;pointer-events:none;transition:.25s;z-index:5;}
      .hm-win-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1);}
      .hm-win-banner b{display:block;font-size:24px;color:#ffd60a;}
      .hm-win-banner span{font-size:12px;color:#fff;}
      .hm-controls{width:100%;max-width:440px;display:flex;align-items:center;justify-content:space-between;gap:8px;}
      .hm-buy-btn{background:linear-gradient(180deg,#ffbe0b,#fb5607);border:2px solid #fff3b0;border-radius:14px;
        color:#fff;font-weight:900;font-size:13px;padding:10px 12px;cursor:pointer;line-height:1.2;text-align:center;
        box-shadow:0 4px 0 #7f2a00;}
      .hm-buy-btn:disabled{opacity:.45;cursor:not-allowed;}
      .hm-spin-btn{width:68px;height:68px;border-radius:50%;border:3px solid #fff;
        background:radial-gradient(circle,#72efdd 0%,#00b4d8 60%,#023e8a 100%);
        color:#fff;font-size:26px;font-weight:900;cursor:pointer;box-shadow:0 5px 16px rgba(0,0,0,.4);}
      .hm-spin-btn:disabled{opacity:.5;cursor:not-allowed;}
      .hm-dc-box{background:rgba(70,10,45,.9);border:2px solid #ffd166;border-radius:14px;padding:6px 10px;
        text-align:center;font-size:11px;font-weight:800;cursor:pointer;min-width:96px;}
      .hm-dc-box .dc-price{display:block;color:#ffd60a;font-size:12px;margin:2px 0;}
      .hm-dc-toggle{display:inline-block;padding:2px 10px;border-radius:99px;background:#333;font-size:10px;}
      .hm-dc-box.on .hm-dc-toggle{background:#06d6a0;color:#05261e;}
      .hm-betbar{width:100%;max-width:440px;display:flex;align-items:center;justify-content:space-between;
        background:rgba(20,10,30,.78);border-radius:14px;padding:6px 10px;font-size:13px;font-weight:800;}
      .hm-round-btn{width:32px;height:32px;border-radius:50%;border:1px solid #ffd166;background:#3d1c00;color:#fff;
        font-size:16px;font-weight:900;cursor:pointer;}
      .hm-round-btn.on{background:#06d6a0;color:#05261e;}
      .hm-modal-bg{display:none;position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:80;align-items:center;justify-content:center;padding:16px;}
      .hm-modal-bg.show{display:flex;}
      .hm-modal{width:100%;max-width:340px;background:linear-gradient(180deg,#5a189a,#240046);
        border:2px solid #ffd166;border-radius:18px;padding:16px;text-align:center;color:#fff;}
      .hm-modal h3{margin:0 0 12px;color:#ffd60a;}
      .hm-buy-opt{background:rgba(255,255,255,.1);border:2px solid #ffd166;border-radius:14px;padding:12px;margin-bottom:10px;cursor:pointer;}
      .hm-buy-opt.super{border-color:#ff006e;background:rgba(255,0,110,.18);}
      .hm-buy-opt b{display:block;font-size:15px;color:#ffe066;}
      .hm-buy-opt span{font-size:12px;color:#eee;}
    `;
    document.head.appendChild(st);
  }

  // --- [6] حقن الـ HTML ---
  function injectDOM() {
    if (document.getElementById('v-honey')) return;
    const view = document.createElement('div');
    view.id = 'v-honey';
    view.className = 'view';
    view.innerHTML = `
      <div class="hm-topbar">
        <button class="hm-back" id="hmBackBtn">← رجوع</button>
        <div class="hm-logo">
          <b>HONEY</b><span>MONEY</span> <strong>1000</strong>
        </div>
        <button class="hm-round-btn" id="hmHelpBtn" title="القواعد">?</button>
      </div>

      <div class="hm-fs-bar" id="hmFsBar">
        <span>سبينات حرة: <b id="hmFsCount">0</b></span>
        <span>المضاعف العام: <b class="mval" id="hmTotalMult">x0</b></span>
      </div>

      <div class="hm-board-wrap">
        <div class="hm-grid" id="hmGrid"></div>
        <div class="hm-win-banner" id="hmWinBanner">
          <span id="hmWinLabel">فوز!</span>
          <b id="hmWinVal">+0</b>
        </div>
      </div>

      <div class="hm-controls">
        <button class="hm-buy-btn" id="hmBuyOpenBtn">شراء<br>المكافأة</button>
        <button class="hm-spin-btn" id="hmSpinBtn">⟳</button>
        <div class="hm-dc-box" id="hmDcBox">
          فرصة مضاعفة
          <span class="dc-price" id="hmDcPrice">0</span>
          <span class="hm-dc-toggle" id="hmDcState">إيقاف</span>
        </div>
      </div>

      <div class="hm-betbar">
        <button class="hm-round-btn" id="hmAutoBtn" title="تلقائي">▶</button>
        <div style="display:flex;align-items:center;gap:6px;">
          <button class="hm-round-btn" id="hmBetMinus">−</button>
          <span id="hmBetVal" style="min-width:54px;text-align:center;">3</span>
          <button class="hm-round-btn" id="hmBetPlus">+</button>
        </div>
        <span>الرصيد: <b id="hmPtsVal" style="color:#ffd60a;">0</b></span>
        <div style="display:flex;gap:4px;">
          <button class="hm-round-btn" id="hmTurboBtn" title="السرعة">⚡</button>
          <button class="hm-round-btn" id="hmSndBtn" title="الصوت">🔊</button>
        </div>
      </div>

      <div class="hm-modal-bg" id="hmBuyModal">
        <div class="hm-modal">
          <h3>شراء المكافأة</h3>
          <div class="hm-buy-opt" id="hmBuyNormal">
            <b>العلاوة القياسية (100x)</b>
            <span>تضمن 4 Scatter على الأقل • <em id="hmBuyNormalPrice">300</em> نقطة</span>
          </div>
          <div class="hm-buy-opt super" id="hmBuySuper">
            <b>العلاوة السوبر (500x)</b>
            <span>مضاعفات عالية تبدأ من x20 حتى x1000 • <em id="hmBuySuperPrice">1500</em> نقطة</span>
          </div>
          <button class="hm-back" id="hmBuyClose">إغلاق</button>
        </div>
      </div>
    `;
    document.body.appendChild(view);

    // ربط الأحداث
    document.getElementById('hmBackBtn').onclick = () => {
      autoLeft = 0;
      if (typeof openV === 'function') openV('v-lobby');
      else { view.classList.remove('active'); document.body.classList.remove('gt-fullscreen'); }
    };
    document.getElementById('hmHelpBtn').onclick = () => {
      toast('8 رموز متطابقة = فوز + انهيار • 4 Scatter = علاوة (10 لفات)');
    };
    document.getElementById('hmSpinBtn').onclick = () => { if (!spinning) doSpin(false, false); };
    document.getElementById('hmBetMinus').onclick = () => { if (!spinning && freeSpins === 0) { hmBetIdx = Math.max(0, hmBetIdx - 1); updateUI(); } };
    document.getElementById('hmBetPlus').onclick = () => { if (!spinning && freeSpins === 0) { hmBetIdx = Math.min(getBetSteps().length - 1, hmBetIdx + 1); updateUI(); } };
    document.getElementById('hmDcBox').onclick = () => {
      if (spinning || freeSpins > 0) return;
      doubleChance = !doubleChance;
      updateUI();
    };
    document.getElementById('hmTurboBtn').onclick = (e) => {
      turboMode = (turboMode + 1) % 3;
      e.currentTarget.classList.toggle('on', turboMode > 0);
      toast(turboMode === 2 ? 'وضع توربو ⚡⚡' : turboMode === 1 ? 'وضع سريع ⚡' : 'السرعة العادية');
    };
    document.getElementById('hmAutoBtn').onclick = () => {
      if (autoLeft > 0) { autoLeft = 0; updateUI(); toast('تم إيقاف التلقائي'); }
      else { autoLeft = 10; updateUI(); toast('تشغيل تلقائي: 10 لفات'); if (!spinning) doSpin(false, false); }
    };
    document.getElementById('hmSndBtn').onclick = () => {
      if (typeof toggleSound === 'function') toggleSound();
      updateUI();
    };
    document.getElementById('hmBuyOpenBtn').onclick = () => {
      if (doubleChance) return toast('أوقف الفرصة المضاعفة لشراء المكافأة');
      if (spinning || freeSpins > 0) return;
      updateUI();
      document.getElementById('hmBuyModal').classList.add('show');
    };
    document.getElementById('hmBuyClose').onclick = () => document.getElementById('hmBuyModal').classList.remove('show');
    document.getElementById('hmBuyNormal').onclick = () => buyBonus(false);
    document.getElementById('hmBuySuper').onclick = () => buyBonus(true);
  }

  // --- [7] رسم الشبكة ---
  function renderGrid(winSet, dropAll) {
    const el = document.getElementById('hmGrid');
    if (!el) return;
    el.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[c][r];
        const div = document.createElement('div');
        div.className = 'hm-cell' + (dropAll ? ' drop' : '');
        const key = c + ',' + r;
        if (winSet && winSet.has(key)) div.classList.add('win');

        if (cell.type === 'scatter') {
          div.classList.add('scatter');
          div.innerHTML = HM_SCATTER.img ? `<img src="${HM_SCATTER.img}" alt="">` : HM_SCATTER.emoji;
        } else if (cell.type === 'mult') {
          div.classList.add('mult');
          div.innerHTML = (HM_MULT_SYM.img ? `<img src="${HM_MULT_SYM.img}" alt="">` : HM_MULT_SYM.emoji) +
            `<span class="hm-mult-tag">x${cell.val}</span>`;
        } else if (cell.sym) {
          div.innerHTML = cell.sym.img ? `<img src="${cell.sym.img}" alt="">` : cell.sym.emoji;
        }
        el.appendChild(div);
      }
    }
  }

  function showWinBanner(val, label) {
    const b = document.getElementById('hmWinBanner');
    if (!b) return;
    document.getElementById('hmWinLabel').innerText = label || 'فوز!';
    document.getElementById('hmWinVal').innerText = '+' + r2(val);
    b.classList.add('show');
    setTimeout(() => b.classList.remove('show'), 950);
  }

  function updateUI() {
    const baseBet = getBaseBet();
    const activeBet = getActiveBet();
    const pEl = document.getElementById('hmPtsVal');
    if (pEl) pEl.innerText = r2(getPts());
    const bEl = document.getElementById('hmBetVal');
    if (bEl) bEl.innerText = activeBet;
    const dcBox = document.getElementById('hmDcBox');
    if (dcBox) dcBox.classList.toggle('on', doubleChance);
    const dcP = document.getElementById('hmDcPrice');
    if (dcP) dcP.innerText = r2(baseBet * 1.25);
    const dcS = document.getElementById('hmDcState');
    if (dcS) dcS.innerText = doubleChance ? 'مفعّل' : 'إيقاف';
    const buyBtn = document.getElementById('hmBuyOpenBtn');
    if (buyBtn) buyBtn.disabled = doubleChance || spinning || freeSpins > 0;
    const np = document.getElementById('hmBuyNormalPrice');
    if (np) np.innerText = r2(baseBet * 100);
    const sp = document.getElementById('hmBuySuperPrice');
    if (sp) sp.innerText = r2(baseBet * 500);
    const autoBtn = document.getElementById('hmAutoBtn');
    if (autoBtn) {
      autoBtn.classList.toggle('on', autoLeft > 0);
      autoBtn.innerText = autoLeft > 0 ? autoLeft : '▶';
    }
    const sndBtn = document.getElementById('hmSndBtn');
    if (sndBtn) sndBtn.innerText = (typeof soundOn !== 'undefined' && !soundOn) ? '🔇' : '🔊';
    const fsBar = document.getElementById('hmFsBar');
    if (fsBar) fsBar.classList.toggle('show', freeSpins > 0);
    const fsC = document.getElementById('hmFsCount');
    if (fsC) fsC.innerText = freeSpins;
    const tm = document.getElementById('hmTotalMult');
    if (tm) tm.innerText = 'x' + totalMult;
  }

  // --- [8] منطق الدوران والانهيار (Tumble) ---
  function generateBoard(inBonus, forceScatters) {
    grid = Array.from({ length: COLS }, () =>
      Array.from({ length: ROWS }, () => randomCell(inBonus))
    );
    if (forceScatters > 0) {
      const used = new Set();
      while (used.size < forceScatters) {
        const c = Math.floor(Math.random() * COLS);
        const r = Math.floor(Math.random() * ROWS);
        used.add(c + ',' + r);
        grid[c][r] = { type: 'scatter' };
      }
    }
  }

  function findWins() {
    const counts = {};
    const positions = {};
    let scatters = 0, multSum = 0, multCount = 0;

    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const cell = grid[c][r];
        if (cell.type === 'scatter') scatters++;
        else if (cell.type === 'mult') { multSum += cell.val; multCount++; }
        else if (cell.sym) {
          const id = cell.sym.id;
          counts[id] = (counts[id] || 0) + 1;
          (positions[id] = positions[id] || []).push(c + ',' + r);
        }
      }
    }

    const baseBet = getBaseBet();
    let stepWin = 0;
    const winSet = new Set();

    for (const id in counts) {
      const cnt = counts[id];
      if (cnt >= 8) {
        const sym = HM_SYMBOLS.find(s => s.id === id);
        const tier = cnt >= 12 ? 12 : cnt >= 10 ? 10 : 8;
        stepWin += baseBet * sym.pay[tier];
        positions[id].forEach(k => winSet.add(k));
      }
    }
    return { winSet, stepWin: r2(stepWin), scatters, multSum, multCount };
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

  function buyBonus(superMode) {
    document.getElementById('hmBuyModal').classList.remove('show');
    const cost = r2(getBaseBet() * (superMode ? 500 : 100));
    if (getPts() < cost) return toast('رصيدك غير كافٍ لشراء المكافأة');
    setPts(getPts() - cost);
    isSuperBonus = superMode;
    totalMult = 0;
    bonusWinTotal = 0;
    doSpin(true, true);
  }

  async function doSpin(forceBonusSpin, isBuyTrigger) {
    if (spinning) return;
    const inBonus = freeSpins > 0 || isBuyTrigger;

    if (!inBonus) {
      const cost = getActiveBet();
      if (getPts() < cost) {
        autoLeft = 0;
        updateUI();
        return toast('رصيدك غير كافٍ');
      }
      setPts(getPts() - cost);
    }

    spinning = true;
    const spinBtn = document.getElementById('hmSpinBtn');
    if (spinBtn) spinBtn.disabled = true;
    playSfx('spin');

    generateBoard(inBonus && !isBuyTrigger, isBuyTrigger ? 4 : 0);
    renderGrid(null, true);
    await sleep(340);

    let sequenceWin = 0;
    let lastMultSum = 0, lastMultCount = 0;
    let res = findWins();

    while (res.winSet.size > 0) {
      sequenceWin = r2(sequenceWin + res.stepWin);
      renderGrid(res.winSet, false);
      playSfx('win');
      await sleep(420);
      collapseGrid(res.winSet, inBonus && !isBuyTrigger);
      renderGrid(null, true);
      await sleep(320);
      res = findWins();
    }

    lastMultSum = res.multSum;
    lastMultCount = res.multCount;

    // تطبيق المضاعفات في العلاوة (لا يُطبق المضاعف العام إلا عند هبوط مضاعف جديد)
    let finalWin = sequenceWin;
    if (inBonus && !isBuyTrigger && sequenceWin > 0 && lastMultCount > 0) {
      totalMult += lastMultSum;
      finalWin = r2(sequenceWin * totalMult);
      showWinBanner(finalWin, `مضاعف x${totalMult}!`);
    } else if (finalWin > 0) {
      showWinBanner(finalWin, 'فوز!');
    }

    if (finalWin > 0) {
      setPts(getPts() + finalWin);
      if (inBonus && !isBuyTrigger) bonusWinTotal = r2(bonusWinTotal + finalWin);
      if (finalWin >= getBaseBet() * 15) playSfx('bigwin');
    }

    // فحص Scatter لدخول العلاوة أو إعادة التشغيل
    if (!inBonus && res.scatters >= 4) {
      const award = res.scatters >= 6 ? 14 : res.scatters === 5 ? 12 : 10;
      freeSpins = award;
      isSuperBonus = false;
      totalMult = 0;
      bonusWinTotal = 0;
      playSfx('bonus');
      toast(`دخلت العلاوة! ${award} سبين حر`);
    } else if (isBuyTrigger) {
      freeSpins = 10;
      playSfx('bonus');
      toast(isSuperBonus ? 'بدأت العلاوة السوبر (10 لفات)' : 'بدأت العلاوة القياسية (10 لفات)');
    } else if (inBonus && res.scatters >= 3) {
      freeSpins += 5;
      playSfx('bonus');
      toast('+5 سبينات حرة إضافية!');
    } else if (inBonus) {
      freeSpins = Math.max(0, freeSpins - 1);
      if (freeSpins === 0) {
        toast(`انتهت العلاوة! مجموع الربح: ${r2(bonusWinTotal)}`);
        isSuperBonus = false;
        totalMult = 0;
      }
    }

    spinning = false;
    if (spinBtn) spinBtn.disabled = false;
    updateUI();

    if (freeSpins > 0) {
      await sleep(700);
      doSpin(true, false);
    } else if (autoLeft > 0) {
      autoLeft--;
      updateUI();
      await sleep(650);
      doSpin(false, false);
    }
  }

  // --- [9] دالة فتح اللعبة وربطها بالكتالوج ---
  function openHoneyMoney() {
    injectStyles();
    injectDOM();
    if (!grid.length) generateBoard(false, 0);
    renderGrid(null, false);
    updateUI();
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('v-honey').classList.add('active');
    document.body.classList.add('gt-fullscreen');
  }

  // ربط تلقائي مع launchGame في الموقع الرئيسي بدون لمس الكود القديم
  const _origLaunch = window.launchGame;
  window.launchGame = function (id) {
    if (id === 'v-honey') {
      if (typeof currentUser !== 'undefined' && !currentUser) {
        if (typeof openAuthModal === 'function') openAuthModal('login');
        return toast('سجّل الدخول للبدء باللعب');
      }
      if (typeof initAudio === 'function') initAudio();
      openHoneyMoney();
      return;
    }
    if (typeof _origLaunch === 'function') return _origLaunch.apply(this, arguments);
  };
})();
