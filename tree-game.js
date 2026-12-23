// ========== GOLDEN TREE - INDEPENDENT GAME FILE (tree-game.js) ==========

var gtSymbols = [
  { id:'cherry', img:'cherry.png.jpg', fb:'🍒', weight:22, payouts:{3:1, 4:3, 5:15} },
  { id:'lemon',  img:'lemon.pg.jpg',   fb:'🍋', weight:20, payouts:{3:1, 4:3, 5:15} },
  { id:'orange', img:'orange.pg.jpg',  fb:'🍊', weight:18, payouts:{3:1, 4:3, 5:15} },
  { id:'plum',   img:'plum.png.jpg',   fb:'🍇', weight:15, payouts:{3:1, 4:3, 5:15} },
  { id:'grape',  img:'grape.png.jpg',  fb:'🍇', weight:13, payouts:{3:4, 4:12, 5:70} },
  { id:'melon',  img:'melon.png.jpg',  fb:'🍉', weight:13, payouts:{3:4, 4:12, 5:70} },
  { id:'bell',   img:'bell.png.jpg',   fb:'🔔', weight:9,  payouts:{3:2, 4:4, 5:20} },
  { id:'star',   img:'star.png.jpg',   fb:'⭐', weight:7,  payouts:{3:2, 4:4, 5:20} },
  { id:'seven',  img:'7.png.jpg',      fb:'7️⃣', weight:4,  payouts:{2:1, 3:5, 4:25, 5:500} },
  { id:'dollar', img:'dollar.png.jpg', fb:'💵', weight:3,  payouts:{} },
  { id:'wild',   img:'wild.pg.jpg',    fb:'🌳', weight:2,  payouts:{} }
];

var gtById = {};
gtSymbols.forEach(function(s){ gtById[s.id] = s; });

// ========== 3-SPEED SYSTEM (وسط / سريع / بطيئ) ==========
var gtSpeedModes = ['normal', 'fast', 'slow'];
var gtSpeedMode = 'normal';
var gtSpeedCfg = {
  normal: { base: 260, step: 190, nextSpin: 850, label: 'وسط' },
  fast:   { base: 90,  step: 65,  nextSpin: 350, label: 'سريع' },
  slow:   { base: 450, step: 320, nextSpin: 1200, label: 'بطيئ' }
};

function toggleGtTurbo(){
  var idx = gtSpeedModes.indexOf(gtSpeedMode);
  gtSpeedMode = gtSpeedModes[(idx + 1) % gtSpeedModes.length];
  var btn = document.getElementById('gtTurboBtn');
  if(btn){
    btn.classList.toggle('on', gtSpeedMode === 'fast');
    btn.dataset.speed = gtSpeedMode;
    btn.title = 'السرعة: ' + gtSpeedCfg[gtSpeedMode].label;
  }
  showToast('السرعة: ' + gtSpeedCfg[gtSpeedMode].label);
}

// ========== BET PAGES (1 - 5 EXACT MATCH) ==========
var gtBetPages = {
  1: [3, 6, 10, 15, 30],
  2: [60, 100, 150, 300, 600],
  3: [900, 1000, 1500, 2500, 3000],
  4: [4000, 4500, 5500, 6000, 7500],
  5: [5500, 6000, 7500, 10000, 15000]
};
var gtCurrentBetPage = 1;
var gtBetPanelOpen = false;

function formatBetChip(n){
  if(n >= 1000){
    return (n / 1000).toString().replace(/\.0$/, '') + 'K';
  }
  return String(n);
}

function toggleGtBetPanel(){
  gtBetPanelOpen = !gtBetPanelOpen;
  var panel = document.getElementById('gtBetPanel');
  var btn = document.getElementById('gtBetToggleBtn');
  if(panel) panel.classList.toggle('show', gtBetPanelOpen);
  if(btn){
    btn.classList.toggle('open', gtBetPanelOpen);
    btn.innerText = gtBetPanelOpen ? '✕' : '🪙';
  }
  if(gtBetPanelOpen) renderGtBetPage(gtCurrentBetPage);
}

function renderGtBetPage(page){
  gtCurrentBetPage = page;
  var chipsWrap = document.getElementById('gtBetChipsRow');
  var pagesWrap = document.getElementById('gtBetPagesRow');
  if(chipsWrap){
    var vals = gtBetPages[page] || gtBetPages[1];
    chipsWrap.innerHTML = vals.map(function(v){
      var act = (bet === v) ? ' active' : '';
      return '<button type="button" class="gt-chip' + act + '" onclick="selectGtBet(' + v + ')">' + formatBetChip(v) + '</button>';
    }).join('');
  }
  if(pagesWrap){
    pagesWrap.innerHTML = [1,2,3,4,5].map(function(p){
      var act = (p === page) ? ' active' : '';
      return '<button type="button" class="gt-page-num' + act + '" onclick="renderGtBetPage(' + p + ')">' + p + '</button>';
    }).join('');
  }
}

function selectGtBet(val){
  bet = val;
  if(typeof betSteps !== 'undefined'){
    var foundIdx = betSteps.indexOf(val);
    if(foundIdx !== -1) betIdx = foundIdx;
  }
  upd(false);
  renderGtBetPage(gtCurrentBetPage);
}

// ========== SYMBOLS & REELS ==========
function pickGtSym(allowWild){
  var pool = allowWild ? gtSymbols : gtSymbols.filter(function(s){ return s.id !== 'wild'; });
  var total = pool.reduce(function(a,b){ return a + b.weight; }, 0);
  var r = Math.random() * total;
  for(var i=0;i<pool.length;i++){
    r -= pool[i].weight;
    if(r <= 0) return pool[i];
  }
  return pool[0];
}

function cellHTML(sym){
  return '<img src="' + sym.img + '" alt="' + sym.id + '" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\'">' +
         '<span class="gt-fallback">' + sym.fb + '</span>';
}

var gtMatrix = [];
function initTreeReels(){
  var grid = document.getElementById('tGrid');
  if(!grid) return;
  grid.innerHTML = '';
  gtMatrix = [];
  for(var c=0;c<5;c++){
    var reel = document.createElement('div');
    reel.className = 'gt-reel';
    reel.id = 'gtReel' + c;
    gtMatrix[c] = [];
    for(var r=0;r<3;r++){
      var sym = pickGtSym(c >= 1 && c <= 3);
      gtMatrix[c][r] = sym;
      var cell = document.createElement('div');
      cell.className = 'gt-cell' + (sym.id === 'wild' ? ' is-wild' : '');
      cell.id = 'gtC_' + c + '_' + r;
      cell.innerHTML = cellHTML(sym);
      reel.appendChild(cell);
    }
    grid.appendChild(reel);
  }
}

function setGtCell(c, r, sym, extraClass){
  gtMatrix[c][r] = sym;
  var el = document.getElementById('gtC_' + c + '_' + r);
  if(!el) return;
  el.className = 'gt-cell' + (sym.id === 'wild' ? ' is-wild' : '') + (extraClass ? ' ' + extraClass : '');
  el.innerHTML = cellHTML(sym);
}

function closeBigWin(){
  var bw = document.getElementById('gtBigWin');
  if(bw) bw.classList.remove('show');
}
function showBigWin(amt, label){
  document.getElementById('bwTitle').innerText = label || 'BIG WIN!';
  document.getElementById('bwAmt').innerText = '+' + amt.toLocaleString('en-US') + ' 🪙';
  document.getElementById('gtBigWin').classList.add('show');
  sfx('bigwin');
  setTimeout(closeBigWin, 3200);
}

function paylines5x3(){
  return [
    [1,1,1,1,1],
    [0,0,0,0,0],
    [2,2,2,2,2],
    [0,1,2,1,0],
    [2,1,0,1,2]
  ];
}

// ========== MAIN SPIN & EVALUATION ==========
var gtFreeSpinsLeft = 0;
var gtFreeSpinTrees = 0;
var gtBonusTotalWin = 0;
var gtAutoOn = false;

function toggleGtAuto(){
  gtAutoOn = !gtAutoOn;
  var ab = document.getElementById('gtAutoBtn');
  if(ab) ab.classList.toggle('on', gtAutoOn);
  if(gtAutoOn && !gtBonusRunning) spinTree(0, false);
}

function spinTree(bonusTrees, isFreeSpin){
  if(gtBonusRunning && !isFreeSpin) return;
  if(!isFreeSpin && !bonusTrees && pts < bet) return showToast('الرصيد غير كافٍ');

  if(bonusTrees > 0 && !isFreeSpin){
    gtFreeSpinsLeft = 5;
    gtFreeSpinTrees = bonusTrees;
    gtBonusTotalWin = 0;
    isFreeSpin = true;
  }

  var activeBonusTrees = isFreeSpin ? gtFreeSpinTrees : 0;
  var spinNumber = isFreeSpin ? (6 - gtFreeSpinsLeft) : 0;

  if(!isFreeSpin){
    pts -= bet;
    upd();
  }

  gtBonusRunning = true;
  closeBigWin();
  var btn = document.getElementById('tBtn');
  var st = document.getElementById('tStat');
  var box = document.getElementById('gtBox');
  if(btn) btn.disabled = true;
  if(st){
    st.innerText = isFreeSpin
      ? '🌳 سبين حر ' + spinNumber + ' / 5 (' + activeBonusTrees + ' شجرة)'
      : 'جاري الدوران...';
  }

  for(var c=0;c<5;c++){
    for(var r=0;r<3;r++){
      var ce = document.getElementById('gtC_' + c + '_' + r);
      if(ce) ce.classList.remove('win','tree-land','tree-expand');
    }
    var reelEl = document.getElementById('gtReel' + c);
    if(reelEl) reelEl.classList.add('spinning');
  }

  var shouldWin = algoWin() || activeBonusTrees > 0;
  var finalGrid = [];
  var colHasWild = [false, false, false, false, false];
  for(var c=0;c<5;c++){
    finalGrid[c] = [];
    for(var r=0;r<3;r++){
      var allowW = (c >= 1 && c <= 3 && !activeBonusTrees && !colHasWild[c]);
      var sym = pickGtSym(allowW);
      if(sym.id === 'wild') colHasWild[c] = true;
      finalGrid[c][r] = sym;
    }
  }

  if(shouldWin && !activeBonusTrees){
    var safeWinSyms = gtSymbols.filter(function(s){
      return s.id !== 'wild' && s.id !== 'dollar' && s.id !== 'star';
    });
    var winSym = safeWinSyms[Math.floor(Math.random() * safeWinSyms.length)];
    var len = Math.random() < 0.3 ? 4 : 3;
    for(var c=0;c<len;c++) finalGrid[c][1] = winSym;
    if(Math.random() < 0.35 && !colHasWild[2]){
      finalGrid[2][1] = gtById.wild;
      colHasWild[2] = true;
    }
  }

  var treeCols = [];
  if(activeBonusTrees > 0){
    if(activeBonusTrees === 1) treeCols = [2];
    else if(activeBonusTrees === 2) treeCols = [1, 3];
    else treeCols = [1, 2, 3];

    var bonusSymPool = [gtById.grape, gtById.melon, gtById.bell, gtById.seven];
    var bonusSym = bonusSymPool[Math.floor(Math.random() * bonusSymPool.length)];
    if(Math.random() < 0.85) finalGrid[0][1] = bonusSym;
    if(Math.random() < 0.45) finalGrid[4][1] = bonusSym;
    treeCols.forEach(function(col){
      finalGrid[col][1] = gtById.wild;
    });
  }

  var speed = gtSpeedCfg[gtSpeedMode] || gtSpeedCfg.normal;
  [0, 1, 2, 3, 4].forEach(function(col, idx){
    setTimeout(function(){
      var reel = document.getElementById('gtReel' + col);
      if(reel){
        reel.classList.remove('spinning');
        reel.classList.add('stop-bounce');
        setTimeout(function(){ reel.classList.remove('stop-bounce'); }, 240);
      }

      var hasTree = false;
      for(var r=0;r<3;r++){
        var s = finalGrid[col][r];
        setGtCell(col, r, s, s.id === 'wild' ? 'tree-land' : '');
        if(s.id === 'wild') hasTree = true;
      }
      sfx(hasTree ? 'tree_land' : 'reel_stop');

      if(col === 4){
        setTimeout(function(){
          evaluateGoldenTree(activeBonusTrees, treeCols.length, box, st, btn, isFreeSpin);
        }, treeCols.length ? 300 : 220);
      }
    }, speed.base + idx * speed.step);
  });
}

function evaluateGoldenTree(bonusTrees, expandedCount, box, st, btn, isFreeSpin){
  var winCells = {};
  var totalMult = 0;

  paylines5x3().forEach(function(line){
    var target = null;
    for(var c=0;c<5;c++){
      var sym = gtMatrix[c][line[c]];
      if(sym.id !== 'wild'){
        target = sym; break;
      }
    }
    if(!target) return;

    var isNoWildSym = (target.id === 'dollar' || target.id === 'star');
    var count = 0;
    for(var c=0;c<5;c++){
      var s = gtMatrix[c][line[c]];
      if(s.id === target.id || (!isNoWildSym && s.id === 'wild')) count++;
      else break;
    }

    var mult = (target.payouts && target.payouts[count]) ? target.payouts[count] : 0;
    if(mult > 0){
      totalMult += mult;
      for(var k=0;k<count;k++){
        winCells[k + '_' + line[k]] = true;
      }
    }
  });

  var winAmt = Math.round(bet * totalMult);
  Object.keys(winCells).forEach(function(key){
    var el = document.getElementById('gtC_' + key);
    if(el) el.classList.add('win');
  });

  if(winAmt > 0){
    pts += winAmt;
    upd();
    if(isFreeSpin) gtBonusTotalWin += winAmt;
  }

  var speed = gtSpeedCfg[gtSpeedMode] || gtSpeedCfg.normal;

  if(isFreeSpin){
    gtFreeSpinsLeft--;
    if(gtFreeSpinsLeft > 0){
      if(st) st.innerText = (winAmt > 0 ? '🎉 +' + winAmt.toLocaleString('en-US') + ' | ' : '') +
        'مجموع البونص: ' + gtBonusTotalWin.toLocaleString('en-US') + ' | متبقي ' + gtFreeSpinsLeft + ' سبين';
      setTimeout(function(){ spinTree(0, true); }, speed.nextSpin);
      return;
    } else {
      if(gtBonusTotalWin > 0){
        if(box){ box.classList.add('shake'); setTimeout(function(){ box.classList.remove('shake'); }, 400); }
        showBigWin(gtBonusTotalWin, 'BONUS WIN (5 SPINS)');
        if(st) st.innerText = '🔥 انتهى البونص! مجموع الربح: +' + gtBonusTotalWin.toLocaleString('en-US') + ' نقطة';
      } else if(st){
        st.innerText = 'انتهى البونص (5 سبينات حرة)';
      }
      gtFreeSpinTrees = 0;
      gtBonusRunning = false;
      if(btn) btn.disabled = false;
      return;
    }
  }

  if(winAmt > 0){
    if(winAmt >= bet * 10){
      if(box){ box.classList.add('shake'); setTimeout(function(){ box.classList.remove('shake'); }, 400); }
      showBigWin(winAmt, 'BIG WIN!');
      if(st) st.innerText = '🔥 ربح ضخم: +' + winAmt.toLocaleString('en-US') + ' نقطة!';
    } else {
      sfx('win');
      if(st) st.innerText = '🎉 ربحت +' + winAmt.toLocaleString('en-US') + ' نقطة!';
    }
  } else if(st){
    st.innerText = 'حظاً أوفر في الدوران القادم';
  }

  gtBonusRunning = false;
  if(btn) btn.disabled = false;
  if(gtAutoOn && document.body.classList.contains('gt-fullscreen')){
    if(pts >= bet) setTimeout(function(){ if(gtAutoOn && !gtBonusRunning) spinTree(0, false); }, speed.nextSpin);
    else { gtAutoOn = false; var _ab = document.getElementById('gtAutoBtn'); if(_ab) _ab.classList.remove('on'); }
  }
}

function buyTreeBonus(trees){
  if(gtBonusRunning) return;
  var cost = bet * (trees===1?50:trees===2?150:350);
  if(pts < cost) return showToast('رصيدك غير كافٍ لشراء المكافأة');
  pts -= cost; upd();
  var bm = document.getElementById('gtBonusMenu');
  if(bm) bm.classList.remove('show');
  sfx('tree_land');
  spinTree(trees, false);
}

// ========== BUY BONUS MODAL LOGIC ==========
var _bbSelected = 1;
var _bbMults = { 1:75, 2:175, 3:500, 4:150 };

function refreshBuyBonusModal(){
  var pill = document.getElementById('bbBetPill');
  if(pill) pill.innerText = bet.toLocaleString('en-US') + ' NPS';
  var minus = document.getElementById('bbMinusBtn');
  if(minus) minus.classList.toggle('minus-dim', betIdx <= 0);

  [1,2,3,4].forEach(function(k){
    var cost = bet * _bbMults[k];
    var pEl = document.getElementById('bbPrice' + k);
    if(pEl) pEl.innerText = cost.toLocaleString('en-US') + ' NPS';
    var card = document.getElementById('bbOpt' + k);
    if(!card) return;
    var ok = pts >= cost;
    card.classList.toggle('affordable', ok);
    card.classList.toggle('locked', !ok);
    card.classList.toggle('selected', _bbSelected === k);
  });

  var selCost = bet * _bbMults[_bbSelected];
  var buyBtn = document.getElementById('bbBuyBtn');
  if(buyBtn) buyBtn.classList.toggle('disabled', pts < selCost);
}
function openBuyBonusModal(){
  refreshBuyBonusModal();
  var m = document.getElementById('gtBuyBonusModal');
  if(m) m.classList.add('show');
}
function closeBuyBonusModal(){
  var m = document.getElementById('gtBuyBonusModal');
  if(m) m.classList.remove('show');
}
function selectBonusOpt(k){
  _bbSelected = k;
  refreshBuyBonusModal();
}
function stepBonusBet(dir){
  var next = betIdx + dir;
  if(next >= 0 && next < betSteps.length){
    betIdx = next; bet = betSteps[betIdx];
    document.querySelectorAll('.gt-chip').forEach(function(c,i){ c.classList.toggle('active', i === betIdx); });
    upd(false);
    refreshBuyBonusModal();
  }
}
function confirmBuyBonus(){
  var cost = bet * _bbMults[_bbSelected];
  if(pts < cost){
    showToast('الرصيد غير كافٍ لشراء هذا البونص');
    return;
  }
  pts -= cost; upd();
  closeBuyBonusModal();
  sfx('tree_land');
  var trees = _bbSelected === 4 ? (1 + Math.floor(Math.random()*3)) : _bbSelected;
  spinTree(trees, false);
}

(function bootTreeGame(){
  if (typeof window.pts === 'undefined') window.pts = 0;
  if (typeof window.bet === 'undefined') window.bet = 3;
  if (typeof window.betIdx === 'undefined') window.betIdx = 0;
  if (typeof window.betSteps === 'undefined') window.betSteps = [3, 6, 10, 15, 30];
  if (typeof window.gtBonusRunning === 'undefined
```[cite: 7]

### ملاحظة صغيرة قبل التشغيل
السكربت يعتمد على متغيرات ودوال عامة من ملفك الرئيسي (`pts`، `bet`، `betSteps`، `betIdx`، `upd`، `algoWin`، `sfx`، `showToast`، و`gtBonusRunning`)، لذلك تأكد أن `<script src="./tree-game.js"></script>` يأتي **بعد** تعريفها في `index.html`[cite: 7].
