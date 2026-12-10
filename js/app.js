/* ============================================================
 * AI 投标赋能平台 · 交互逻辑
 * ============================================================ */
(function () {
  'use strict';

  var D = window.BID_DATA;
  var A = window.BID_ALGO;
  var E = window.BID_EXPORT;
  var IMP = window.BID_IMPORT;

  var state = {
    prof: 'water',
    mode: 'bid',      // bid = 模块一主标组价；pal = 模块二陪标生成
    res: null,        // 主标结果
    palRes: null,     // 陪标结果 { pals:[], items:[], prof:{} }
    palSel: 0,        // 当前查看的陪标序号
    imp: null
  };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- 门户入口参数 ----------------
     门户卡片以 work.html?mode=bid|pal&prof=water 打开本页：
     prof 存在 → 锁定专业（隐藏专业 tab，顶部显示专业名）
     mode 存在 → 锁定板块（隐藏模块切换，直接进入主标或陪标流程） */
  var QS = (function () {
    var o = {};
    String((typeof location !== 'undefined' && location.search) || '').replace(/^\?/, '').split('&')
      .forEach(function (kv) {
        if (!kv) return;
        var i = kv.indexOf('=');
        var k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
        var v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
        o[k] = v;
      });
    return o;
  })();
  var LOCK = {
    prof: (QS.prof && D.PROFS[QS.prof]) ? QS.prof : '',
    mode: (QS.mode === 'pal' || QS.mode === 'bid') ? QS.mode : ''
  };
  var MODE_NAME = { bid: '主标文件智能组价', pal: '陪标文件智能生成' };

  /* ---------------- 数字格式 ---------------- */
  function fmt(n, d) {
    if (n == null || !isFinite(n)) return '—';
    d = d == null ? 2 : d;
    var s = Math.abs(n).toFixed(d).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + s.join('.');
  }
  function fmtPct(n) {
    if (n == null || !isFinite(n)) return '—';
    return (n >= 0 ? '+' : '') + (n * 100).toFixed(3) + '%';
  }

  /* ---------------- 专业 tab ---------------- */
  function renderTabs() {
    var box = $('tabs');
    box.innerHTML = '';
    if (LOCK.prof) {           // 门户锁定专业：不再给切换入口，避免串专业
      box.hidden = true;
      var lp = D.PROFS[LOCK.prof];
      lp.__key = LOCK.prof;
      var chip = $('profLock');
      if (chip) {
        chip.hidden = false;
        chip.innerHTML = '<span class="ic">' + lp.icon + '</span><b>' + lp.label + '</b>' +
          '<i>' + (MODE_NAME[state.mode] || '') + '</i>';
      }
      $('profHint').textContent = hintOf(lp);
      return;
    }
    D.ORDER.forEach(function (key) {
      var p = D.PROFS[key];
      var el = document.createElement('button');
      el.className = 'tab' + (key === state.prof ? ' active' : '');
      el.dataset.key = key;
      p.__key = key;
      el.innerHTML = '<span class="ic">' + p.icon + '</span>' + p.label;
      el.addEventListener('click', function () {
        state.prof = key;
        state.res = null;
        state.palRes = null;
        if (state.mode !== 'bid') switchMode('bid');   // 换专业即回模块一，避免停在模块二点「生成陪标」却无主标
        document.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); });
        el.classList.add('active');
        $('panelResult').classList.add('hidden');
        $('profHint').textContent = hintOf(p);
        updateParseInfo();
      });
      box.appendChild(el);
    });
    $('profHint').textContent = hintOf(D.PROFS[state.prof]);
  }

  function hintOf(p) {
    var R = window.BID_RULES;
    if (R && (p.__key === 'water' || p.__key === 'fire')) {
      return '当前专业：' + p.label + ' · 定额匹配内核 ' + R.VERSION + '（' + R.coverage() + '，只按项目名称识别、不校验清单编码）';
    }
    return '当前专业：' + p.label + ' · 已内置 ' + Object.keys(p.codes).length + ' 条定额匹配规则';
  }

  /* ---------------- 粘贴解析 ---------------- */
  function parsePaste(text) {
    var lines = String(text || '').split(/\r?\n/);
    var rows = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line || !line.trim()) continue;
      var cells = line.split('\t');
      if (cells.length < 5) {
        // 兜底：连续 2 个以上空格
        var alt = line.trim().split(/\s{2,}/);
        if (alt.length >= 5) cells = alt;
      }
      if (cells.length < 5) {
        // 再兜底：按「序号 编码 名称 ... 单位 数量」正则
        var m = line.trim().match(/^(\S+)\s+(\S+)\s+(.+?)\s+(\S+)\s+([\d.,]+)$/);
        if (m) cells = [m[1], m[2], m[3], '', m[4], m[5]];
      }
      cells = cells.map(function (c) { return String(c == null ? '' : c).trim(); });
      // 补齐到 6 列
      while (cells.length < 6) cells.push('');
      // 若列数 > 6（特征里含 tab），把多余的并回特征列
      if (cells.length > 6) {
        var extra = cells.splice(3, cells.length - 5);
        cells.splice(3, 0, extra.join(' '));
      }
      // 跳过表头行
      if (/清单编码|项目名称|计量单位/.test(cells[1] + cells[2])) continue;
      rows.push(cells);
    }
    return rows;
  }

  /* ---------------- 运行 ---------------- */
  function run() {
    var _pr0 = $('panelResult');
    if (_pr0) _pr0.setAttribute('data-ready', '0');
    // 陪标板块（含门户锁定进入的陪标页）：主标已完成则直接生成陪标；
    // 未完成则先自动跑一遍主标，再接着生成陪标，避免「必须先回主标板块」的死循环
    if (state.mode === 'pal') {
      if (state.res) { runPal(); return; }
      computeBid(function (ok) { if (ok) runPal(); });
      return;
    }
    computeBid(null);
  }

  /* 主标组价（供主标板块与陪标板块复用） */
  function computeBid(done) {
    // 主标板块只吃清单、不输总造价（自然计价）；陪标板块仍以主标总价为基准反推配平
    var isBidMode = state.mode === 'bid';
    var target = isBidMode ? NaN : parseFloat($('inpTarget').value);
    var raw = $('inpRows').value;

    if (!raw.trim()) { alert('请先上传清单 Excel，或粘贴 A–F 六列清单数据'); if (done) done(false); return; }
    if (!isBidMode && (!isFinite(target) || target <= 0)) {
      alert('请输入有效的该专业总造价'); $('inpTarget').focus(); if (done) done(false); return;
    }
    var maxFloat = 5, count = 1;   // 主标只需 1 份，陪标在陪标板块单独生成

    var rows = parsePaste(raw);
    if (!rows.length) { alert('未识别到有效数据行，请检查粘贴内容是否为 Tab 分隔的 6 列'); if (done) done(false); return; }

    var btn = $('btnRun');
    btn.disabled = true; btn.textContent = '正在智能组价…';
    var runLabel = state.mode === 'pal' ? '生成陪标文件' : '解析并智能组价';

    // 定额名称表 1.3MB 异步预取，未就绪时 qdfill 会整体失效 → 首次点击先等它就绪（最多 6 秒）
    if (!window.BID_QUOTA_META && !computeBid._waiting) {
      computeBid._waiting = true;
      btn.textContent = '正在加载定额库…';
      var waited = false;
      A.ensureQuotaMeta(function () {
        if (waited) return; waited = true; computeBid._waiting = false;
        btn.disabled = false; btn.textContent = runLabel;
        computeBid(done);
      });
      setTimeout(function () {
        if (waited) return; waited = true; computeBid._waiting = false;
        btn.disabled = false; btn.textContent = runLabel;
        computeBid(done);
      }, 6000);
      return;
    }

    setTimeout(function () {
      try {
        var res = isBidMode
          ? A.generateDirect(rows, state.prof, {})
          : A.generate(rows, state.prof, { target: target, maxFloat: maxFloat, count: count });
        E.assignCode12(res.items);
        state.res = res;
        renderResult(res);
        $('panelResult').classList.remove('hidden');
        $('panelResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (done) done(true);
      } catch (e) {
        alert('组价失败：' + e.message);
        console.error(e);
        if (done) done(false);
      } finally {
        btn.disabled = false; btn.textContent = runLabel;
      }
    }, 30);
  }

  /* 手工逐份指定总价：一行一个数，容忍千分位与「元」字样 */
  function parseManualTargets(text) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var t = line.replace(/[,，\s元]/g, '');
      if (!t) return;
      var v = parseFloat(t);
      if (isFinite(v) && v > 0) out.push(v);
    });
    return out;
  }

  /* ---------------- 模块二：陪标文件生成 ---------------- */
  function runPal() {
    if (!state.res) {
      alert('请先在「模块一 · 主标文件智能组价」里完成主标组价，陪标文件基于主标清单生成');
      switchMode('bid');
      return;
    }
    var res = state.res;
    var base = parseFloat($('palBase').value);
    if (!isFinite(base) || base <= 0) base = res.bidTotal;
    var fl = parseFloat($('palFloat').value);
    var n = parseInt($('palCount').value, 10);
    var st = $('palStrength').value;
    var manual = $('palMode').value === 'manual';
    var targets = null;

    if (manual) {
      targets = parseManualTargets($('palManualText').value);
      if (!targets.length) {
        alert('请每行填写一个陪标总造价（元），例如 6050000');
        $('palManualText').focus();
        return;
      }
      if (targets.length > 50) { alert('最多 50 份，当前填了 ' + targets.length + ' 行'); return; }
      n = targets.length;
    } else {
      if (!isFinite(fl) || fl <= 0) { alert('请输入有效的浮动比例上限'); $('palFloat').focus(); return; }
      if (fl > 30) fl = 30;
      if (!isFinite(n) || n < 1 || n > 50) { alert('陪标文件数量需在 1–50 之间'); $('palCount').focus(); return; }
    }

    var btn = $('btnRun');
    btn.disabled = true; btn.textContent = '正在生成陪标文件…';

    setTimeout(function () {
      try {
        var items = res.items;
        if (!targets) targets = A.palTargets(base, fl / 100, n);
        var allowCross = !$('palCross') || $('palCross').checked;
        var pals = A.buildPalFiles(items, targets,
          { strength: st, bidPrices: res.bid.prices, allowCross: allowCross });
        pals.forEach(function (p, k) {
          p.offset = base > 0 ? (p.target / base - 1) : 0;
          p.seq = k + 1;
        });
        var avg = 0;
        pals.forEach(function (p) { avg += p.total; });
        avg = pals.length ? A.r2(avg / pals.length) : 0;
        state.palRes = { pals: pals, items: items, prof: res.prof, base: base, target: base, palAvg: avg, strength: st };
        state.palSel = 0;
        renderPals();
        $('panelResult').classList.remove('hidden');
        $('panelResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) {
        alert('陪标生成失败：' + e.message);
        console.error(e);
      } finally {
        btn.disabled = false;
        btn.textContent = state.mode === 'pal' ? '生成陪标文件' : '解析并智能组价';
      }
    }, 30);
  }

  function renderPals() {
    var pr = state.palRes;
    if (!pr) return;
    var stLabel = (A.STRENGTH[pr.strength] || {}).label || '标准';
    $('resultTitle').textContent = '④ 陪标文件生成结果（模块二）';

    var cards = [
      { k: '陪标份数', v: pr.pals.length + ' <small>份</small>' },
      { k: '基准总造价（分部分项合计）', v: fmt(pr.base) + ' <small>元</small>' },
      { k: '各份平均总价', v: fmt(pr.palAvg) + ' <small>元</small>', cls: Math.abs(pr.palAvg - pr.base) < 1 ? 'ok' : 'bad' },
      { k: '差异化强度', v: stLabel },
      { k: '主标总价', v: fmt(state.res ? state.res.bidTotal : 0) + ' <small>元</small>' },
      { k: '换定额总量', v: pr.pals.reduce(function (a, p) { return a + (p.plan.stat.swapped || 0); }, 0) + ' <small>条</small>' }
    ];
    $('stats').innerHTML = cards.map(function (c) {
      return '<div class="stat ' + (c.cls || '') + '"><div class="k">' + c.k + '</div><div class="v">' + c.v + '</div></div>';
    }).join('');

    var wb = $('warnBox');
    var cross = pr.pals.reduce(function (a, p) { return a + (p.plan.stat.cross || 0); }, 0);
    var warns = [];
    warns.push('每份陪标的定额组合、人工调差系数、主材价均独立生成，与主标及彼此之间不同；' +
      '同名清单项单价已强制错开，避免 AI 询标比对出「单价+定额」双雷同。');
    if (cross > 0) {
      warns.push('本专业有 <b>' + cross + ' 条</b>为跨册/跨位置替换（同材质同管径但章节不同）。' +
        '若清单项目特征已限定连接方式，人工复核时请优先保留同章节候选；基价库补齐后同章节候选会自动增多。');
    }
    var priced = 0, unpriced = 0;
    Object.keys((window.BID_QUOTA_POOL || {}).quota || {}).forEach(function (c) {
      var q = window.BID_QUOTA_POOL.quota[c];
      if (q.b > 0) priced++; else unpriced++;
    });
    var qbTotal = Object.keys((window.BID_RULES && window.BID_RULES.QUOTA_BASE) || {}).length;
    warns.push('天津2020预算基价已灌入 <b>' + qbTotal + '</b> 个定额编码（安装第一至第十二册 + 建筑工程上下册 + 装修装饰上下册）；' +
      '其中 <b>' + priced + '</b> 条属可换定额类别（管道/管件/阀门/设备/套管/冲洗/支架），已全部带真实基价参与替换' +
      (unpriced ? '，另有 ' + unpriced + ' 条待补基价' : '') +
      '。基价单位＝定额单位，安装费＝基价 × 定额工程量，不再使用估算值。');
    wb.innerHTML = warns.join('<br>');
    wb.classList.remove('hidden');

    var body = $('palBody');
    body.innerHTML = '';
    pr.pals.forEach(function (pal, k) {
      var tr = document.createElement('tr');
      tr.className = k === state.palSel ? 'on' : '';
      tr.setAttribute('data-k', k);
      var st = pal.plan.stat;
      var insAvg = 0, cnt = 0;
      (pal.plan.insF || []).forEach(function (x) { insAvg += x; cnt++; });
      insAvg = cnt ? insAvg / cnt : 1;
      tr.innerHTML =
        '<td class="w-s">' + (k + 1) + '</td>' +
        '<td class="w-p">' + fmt(pal.target) + '</td>' +
        '<td class="w-p">' + fmt(pal.total) + '</td>' +
        '<td class="w-p">' + fmt(A.r2(pal.total - pal.target)) + '</td>' +
        '<td class="w-s">' + (st.swapped || 0) + '</td>' +
        '<td class="w-s">' + (st.cross || 0) + '</td>' +
        '<td class="w-s">+' + (st.added || 0) + ' / −' + (st.removed || 0) + '</td>' +
        '<td class="w-p">' + (insAvg * 100).toFixed(2) + '%</td>' +
        '<td class="w-s"><button type="button" class="btn ghost sm" data-view="' + k + '">查看</button></td>';
      body.appendChild(tr);
    });
    body.onclick = function (e) {
      var b = e.target.closest('[data-view]');
      var tr = e.target.closest('tr');
      var k = b ? parseInt(b.getAttribute('data-view'), 10) : (tr ? parseInt(tr.getAttribute('data-k'), 10) : NaN);
      if (isFinite(k)) showPalDetail(k);
    };

    $('palWrap').classList.remove('hidden');
    $('resultHint').textContent = '陪标 ' + pr.pals.length + ' 份 · 基准 ' + fmt(pr.base) +
      ' 元 · 总价口径＝分部分项合计（不含取费）';
    showPalDetail(state.palSel || 0);
  }

  function showPalDetail(k) {
    var pr = state.palRes;
    if (!pr || !pr.pals[k]) return;
    state.palSel = k;
    var pal = pr.pals[k];
    paintTable(pr.items, pal.prices, pal.plan.subs);
    var rows = $('palBody').children;
    for (var i = 0; i < rows.length; i++) rows[i].className = (i === k) ? 'on' : '';
    $('resultHint').textContent = '正在查看第 ' + (k + 1) + ' 份陪标 · 目标 ' + fmt(pal.target) +
      ' 元 · 实际 ' + fmt(pal.total) + ' 元 · 换定额 ' + (pal.plan.stat.swapped || 0) + ' 条';
  }

  /* ---------------- 信息价期号（2026 年 1—10 期） ---------------- */
  /* 与概预算各专业站同源：data/prices.js + periods-2026.js + periods-merge.js；
     切换期号只覆盖该期信息价有价的管材档位，缺项仍按市场价兜底。
     已有组价结果时立即按新期价重算，保证页面数字与导出文件一致。 */
  function initPeriod() {
    var sel = $('selPeriod');
    if (!sel || !window.BID_RULES || !window.BID_RULES.periods) return;
    var list = window.BID_RULES.periods();
    if (!list.length) { sel.disabled = true; return; }
    sel.innerHTML = list.map(function (p) {
      return '<option value="' + p.key + '">' + p.label + '</option>';
    }).join('');
    sel.value = list[0].key;
    window.BID_RULES.applyPeriod(list[0].key);
    syncPeriodLabel(list[0].label);
    sel.addEventListener('change', function () {
      var r = window.BID_RULES.applyPeriod(sel.value);
      syncPeriodLabel((r && r.label) || sel.value);
      if (state.res) recompute();
    });
  }
  function syncPeriodLabel(label) {
    var gp = $('guidePeriod');
    if (gp) gp.textContent = label || '';
  }
  /* 期号切换后按新价重算（沿用 run()：主标自然计价 / 陪标反推配平，两种口径都不改） */
  function recompute() {
    var ta = $('inpRows');
    if (ta && ta.value.trim()) run();
  }

  /* ---------------- 模块切换 ---------------- */
  /* 主标板块与陪标板块的界面差异：
     主标（概预算组价平台样式）＝ 专业页头 + 使用说明与价格参考 + 信息价/导出格式条 + 清单上传，不录总造价；
     陪标（沿用原页面）＝ 主标基准参数（总造价 / 浮动 / 份数）+ 陪标参数 + 清单。 */
  function applyBidUi(m) {
    var bid = (m === 'bid');
    ['bidHero', 'bidGuide', 'bidBar'].forEach(function (id) {
      var el = $(id); if (el) el.hidden = !bid;
    });
    var bp = $('bidParams'); if (bp) bp.hidden = bid;
    // 主标板块没有陪标文件，导出陪标 / 校对表按钮收起，避免误点报错
    var bpals = $('btnPals'), bchk = $('btnCheck');
    if (bpals) bpals.hidden = bid;
    if (bchk) bchk.hidden = bid;
    if (!bid) return;
    var p = D.PROFS[state.prof] || {};
    var ic = $('bhIc'), t1 = $('bhTitle'), t2 = $('bhSub');
    if (ic) ic.textContent = p.icon || '📐';
    if (t1) t1.textContent = (p.label || '专业') + '专业智能组价系统';
    if (t2) {
      t2.textContent = (p.desc ? p.desc + ' · ' : '') +
        '上传带清单编码与项目名称的 Excel 清单 → 自动套定额、取主材设备价 → 广联达 / 建经双格式 · 全部本地计算';
    }
    var expFmt = document.querySelector('input[name="expFmt"]:checked');
    var btnBid = $('btnBid');
    if (btnBid && expFmt) {
      btnBid.textContent = '导出主标 Excel（' + ({ gld: '广联达', jj: '建经科技' }[expFmt.value] || '广联达') + '）';
    }
  }

  function switchMode(m) {
    state.mode = m;
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-mode') === m);
    });
    // 陪标板块也要显示主标参数：陪标以主标为基准，门户进入陪标页时同样需要先录总价
    var showBid = (m === 'bid') || (LOCK.mode === 'pal');
    $('secBid').hidden = !showBid;
    $('secPal').hidden = m !== 'pal';
    applyBidUi(m);
    // 段落编号按板块重排：主标（无参数区）①清单 ②结果；陪标 ①主标基准 ②陪标参数 ③清单 ④结果
    var bidHead = $('hBid') || document.querySelector('#secBid .panel-head h2');
    if (bidHead) bidHead.textContent = (m === 'pal') ? '① 主标基准参数（陪标基准来源）' : '① 主标项目参数';
    var palHead = $('hPal'); if (palHead) palHead.textContent = (m === 'pal') ? '② 陪标项目参数' : '① 陪标项目参数';
    var listHead = $('hList'); if (listHead) listHead.textContent = (m === 'pal') ? '③ 工程量清单' : '① 工程量清单';
    $('btnRun').textContent = m === 'bid' ? '解析并智能组价'
      : (state.res ? '生成陪标文件' : '生成陪标文件（先自动完成主标）');
    if (m === 'pal') {
      var pr = state.palRes;
      $('palHint').textContent = state.res
        ? '主标已完成，基准总价默认 ' + fmt(state.res.bidTotal) + ' 元，可修改'
        : '先在上方完成主标组价，再生成陪标文件';
      if (!parseFloat($('palBase').value) && state.res) $('palBase').value = Math.round(state.res.bidTotal);
      if (pr) { renderPals(); $('panelResult').classList.remove('hidden'); }
      else if (state.res) { renderResult(state.res); $('panelResult').classList.remove('hidden'); }
      else $('panelResult').classList.add('hidden');
    } else {
      if (state.res) { renderResult(state.res); $('panelResult').classList.remove('hidden'); }
      else $('panelResult').classList.add('hidden');
    }
  }

  /* ---------------- 渲染结果 ---------------- */
  function renderResult(res) {
    var noTarget = !!res.noTarget;   // 主标自然计价：不反推总价，结果标题与统计卡都走无总造价口径
    $('resultTitle').textContent = noTarget
      ? '② 主标组价结果'
      : (state.mode === 'pal' ? '④ 主标组价结果（模块一）' : '③ 主标组价结果（模块一）');
    $('palWrap').classList.add('hidden');
    var s = res.stats;
    var diff = noTarget ? 0 : A.r2(res.bidTotal - res.target);
    var palDev = (res.pals && res.pals.length) ? A.r2(res.palAvg - res.target) : 0;

    // 统计卡（主标自然计价时不出现总造价 / 陪标相关卡片）
    var pr = state.palRes;
    var dbHits = 0;
    res.items.forEach(function (it) { if (it.matFromDb) dbHits++; });
    var cards = noTarget ? [
      { k: '清单项数', v: s.count + ' <small>项</small>' },
      { k: '清单合计（分部分项合计）', v: fmt(res.bidTotal) + ' <small>元</small>', cls: 'ok' },
      { k: '定额匹配', v: (s.count - s.fallback) + ' <small>项</small>' },
      { k: '补项兜底', v: s.fallback + ' <small>项</small>', cls: s.fallback > 0 ? 'warn' : 'ok' },
      { k: '数据库取价', v: dbHits + ' <small>项</small>', cls: dbHits > 0 ? 'ok' : '' },
      { k: '基价库编码数', v: ((window.BID_RULES && window.BID_RULES.QUOTA_BASE) ? Object.keys(window.BID_RULES.QUOTA_BASE).length : 0) + ' <small>个</small>' }
    ] : [
      { k: '清单项数', v: s.count + ' <small>项</small>' },
      { k: '主标总造价（分部分项合计）', v: fmt(res.target) + ' <small>元</small>' },
      { k: '主标实际合计', v: fmt(res.bidTotal) + ' <small>元</small>', cls: Math.abs(diff) < 0.05 ? 'ok' : 'bad' },
      { k: '陪标份数', v: (pr ? pr.pals.length : 0) + ' <small>份</small>', cls: pr ? '' : 'warn' },
      { k: '陪标平均总价', v: pr ? fmt(pr.palAvg) + ' <small>元</small>' : '未生成', cls: pr ? 'ok' : 'warn' },
      { k: '定额匹配', v: (s.count - s.fallback) + ' <small>项</small>' },
      { k: '补项兜底', v: s.fallback + ' <small>项</small>', cls: s.fallback > 0 ? 'warn' : 'ok' },
      { k: '基价库编码数', v: ((window.BID_RULES && window.BID_RULES.QUOTA_BASE) ? Object.keys(window.BID_RULES.QUOTA_BASE).length : 0) + ' <small>个</small>' }
    ];
    $('stats').innerHTML = cards.map(function (c) {
      return '<div class="stat ' + (c.cls || '') + '"><div class="k">' + c.k + '</div><div class="v">' + c.v + '</div></div>';
    }).join('');

    // 提示
    var warns = [];
    if (!noTarget && Math.abs(diff) >= 0.05) {
      warns.push('投标合计与输入总造价相差 <b>' + fmt(diff) + ' 元</b>，已尽力配平（大工程量下的分位尾差）。');
    }
    if (s.fallback > 0) {
      warns.push('有 <b>' + s.fallback + ' 项</b>为成套设备/拆除类，无对应定额子目（表中标注「补项」），已按合理主材设备价＋安装费估算，建议按厂家询价复核。');
    }
    if (!noTarget && res.check && res.check.remain.length) {
      warns.push('有 <b>' + res.check.remain.length + ' 项</b>的价格唯一性未能完全满足，建议点击「解析并智能组价」重新生成。');
    }
    if (s.zeroQty > 0) {
      warns.push('有 <b>' + s.zeroQty + ' 项</b>工程量为 0，其单价不参与总价配平。');
    }
    var estCnt = 0, calCnt = 0;
    res.items.forEach(function (it) {
      (it.subRows || []).forEach(function (x) {
        if (!(x.install > 0)) return;
        if (x.cal) calCnt++; else estCnt++;
      });
    });
    /* 本地补充基价会静默覆盖内置基价，必须在主界面提示，避免「安装费被改了还不知道」 */
    try {
      var qs = window.BID_QBASE && window.BID_QBASE.stats ? window.BID_QBASE.stats() : null;
      if (qs && qs.local > 0) {
        warns.push('当前有 <b>' + qs.local + ' 条</b>定额基价来自本地补充（其中覆盖内置 <b>' + qs.over + '</b> 条、新增 <b>' + qs.add + '</b> 条），本次安装费按本地值计算；点「定额基价库」可查看或「清空本地补充」还原为天津2020 原值。');
      }
    } catch (e) { /* 基价库未加载 */ }

    if (estCnt > 0) {
      var QB = (window.BID_RULES && window.BID_RULES.QUOTA_BASE) || {};
      var qbAll = Object.keys(QB);
      // 展示本次真正用到的定额编码，便于自证「已逐条取真实基价」
      var used = [];
      res.items.forEach(function (it) {
        (it.subRows || []).forEach(function (x) {
          if (x.cal && x.code && used.indexOf(x.code) < 0) used.push(x.code);
        });
      });
      var qbCodes = used.slice(0, 10).join(' / ') + (used.length > 10 ? ' 等 ' + used.length + ' 个' : '');
      warns.push('有 <b>' + estCnt + ' 条</b>安装费仍为估算（无对应定额的补项，表中标「估」）；其余 <b>' + calCnt +
        '</b> 条已按天津2020《安装工程预算基价》逐条取基价' +
        (used.length ? '（本次用到 ' + qbCodes + '）' : '') +
        '。基价库共 ' + qbAll.length + ' 个定额编码，覆盖安装第一至第十二册与建筑、装修四册（建筑前缀 J、装修前缀 Z）；个别定额如与广联达不一致，点「定额基价库」可粘贴覆盖。');
    }
    var k = res.bid.k;
    if (!noTarget && (k > 3 || k < 0.5)) {
      warns.push('本次总体系数 <b>' + k.toFixed(3) + '</b>（输入总价 ÷ 基准总价），偏离幅度较大，单项单价可能与市场行情差异明显，建议核对清单是否漏项或总价是否填错。');
    }
    var wb = $('warnBox');
    if (warns.length) { wb.innerHTML = warns.join('<br>'); wb.classList.remove('hidden'); }
    else wb.classList.add('hidden');

    paintTable(res.items, res.bid.prices, null);

    var hitParts = [];
    if (s.rule) hitParts.push('内核 ' + s.rule);
    if (s.code9) hitParts.push('精确 ' + s.code9);
    if (s.chapter) hitParts.push('章节 ' + s.chapter);
    if (s.kw) hitParts.push('关键词 ' + s.kw);
    if (s.qdfill) hitParts.push('查漏补缺 ' + s.qdfill);
    var dbCnt = 0;
    res.items.forEach(function (it) { if (it.matFromDb) dbCnt++; });
    if (dbCnt) hitParts.push('数据库价 ' + dbCnt);
    $('resultHint').textContent =
      res.prof.label + ' · ' + res.items.length + ' 项清单 · ' +
      (noTarget
        ? '自然计价（信息价 → 数据库价 → 市场价，未反推总价）· 清单合计 ' + fmt(res.bidTotal) + ' 元'
        : '总体系数 ' + res.bid.k.toFixed(4) + ' · 基准总价 ' + fmt(res.bid.baseTotal) + ' 元') +
      (hitParts.length ? ' · 定额命中 ' + (s.count - s.fallback) + ' 项（' + hitParts.join(' / ') + '）' : '') +
      ' · 已完成';
    // 结果渲染+调差完成标记：自动化/人工读数以此为准，避免读到两阶段渲染的中间值
    $('panelResult').setAttribute('data-ready', '1');
  }

  /* 表格：一个清单项套多个定额时，定额编码/名称/安装费分行罗列。
     subsOv 为陪标自己的定额方案（换过定额 / 调过差），为空则用主标子目。 */
  function paintTable(items, prices, subsOv) {
    var tb = $('tbody');
    tb.innerHTML = '';
    items.forEach(function (it, i) {
      var price = prices[i];
      var amt = A.r2(it.qty * price);
      var subs = (subsOv && subsOv[i] && subsOv[i].length) ? subsOv[i]
        : (it.subRows && it.subRows.length ? it.subRows
          : [{ code: it.quota, name: it.quotaName, unit: it.unit, qty: it.qty, install: it.insTotal, cal: false }]);
      subs.forEach(function (sb, k) {
        var tr = document.createElement('tr');
        if (k === 0) tr.className = 'grp-start';
        var head = '';
        if (k === 0) {
          head =
            '<td class="num" rowspan="' + subs.length + '">' + esc(it.seq) + '</td>' +
            '<td class="mono" rowspan="' + subs.length + '">' + esc(it.code12 || it.code) + '</td>' +
            '<td rowspan="' + subs.length + '">' + esc(it.name) +
              (it.qdCode ? '<div class="qd-tip">清单建议 ' + esc(it.qdCode) + ' ' + esc(it.qdName || '') +
                ' · 置信 ' + (it.conf >= 0.62 ? '高' : it.conf >= 0.45 ? '中' : '低') + '</div>' : '') +
            '</td>';
        }
        var tail = '';
        if (k === 0) {
          tail =
            '<td class="ellip" rowspan="' + subs.length + '" title="' + esc(it.feature) + '">' + esc(it.feature || '—') + '</td>' +
            '<td rowspan="' + subs.length + '">' + esc(it.unit) + '</td>' +
            '<td class="num" rowspan="' + subs.length + '">' + fmt(it.qty, 4) + '</td>' +
            '<td class="num" rowspan="' + subs.length + '">' + (it.matPrice > 0 ? fmt(it.matPrice) : '—') +
              (it.matFromDb ? ' <span class="tag db" title="价格数据库：' + esc(it.matBrand || '') + ' ' +
                esc(it.matName || '') + '">库</span>' : '') + '</td>' +
            '<td class="num strong" rowspan="' + subs.length + '" title="' + price.toFixed(4) + ' 元/' + esc(it.unit) + '">' + fmt(price, 4) + '</td>' +
            '<td class="num strong" rowspan="' + subs.length + '">' + fmt(amt) + '</td>';
        }
        var sw = sb.swapped ? ' <span class="tag sw" title="已替换：' + esc(sb.from || '') + ' → ' + esc(sb.code || '') + '">换</span>' : '';
        tr.innerHTML = head +
          '<td class="mono">' + esc(sb.code || '—') + sw + '</td>' +
          '<td class="ellip" title="' + esc(sb.name) + '">' + esc(sb.name || '—') + '</td>' +
          '<td class="num">' + (sb.install ? fmt(sb.install) : '—') +
            (sb.install && !sb.cal ? ' <span class="tag est">估</span>' : '') + '</td>' +
          tail;
        tb.appendChild(tr);
      });
    });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------------- 示例清单 ---------------- */
  var DEMO = {
    water: [
      ['1', '031001001001', '铸铁排水管', '材质：机制铸铁 连接方式：卡箍连接 规格：DN100 含管件', 'm', '326.5'],
      ['2', '031001001002', '铸铁排水管', '材质：机制铸铁 连接方式：卡箍连接 规格：DN150 含管件', 'm', '188.2'],
      ['3', '031001002001', '镀锌钢管', '材质：热镀锌 螺纹连接 规格：DN50 含管件', 'm', '412'],
      ['4', '031001002002', '镀锌钢管', '材质：热镀锌 沟槽连接 规格：DN100 含管件', 'm', '265'],
      ['5', '031001008001', 'PPR给水管', '材质：PP-R 热熔连接 De25 压力等级1.6MPa', 'm', '860'],
      ['6', '031001008002', 'PVC排水管', '材质：UPVC 粘接 De110', 'm', '540'],
      ['7', '031003001001', '洗脸盆', '材质：陶瓷 台下盆 含龙头及配件', '组', '24'],
      ['8', '031003005001', '坐便器', '材质：陶瓷 虹吸式 含配件', '组', '18'],
      ['9', '031003007001', '小便器', '材质：陶瓷 感应式 含配件', '组', '12'],
      ['10', '031003011001', '地漏', '材质：不锈钢 规格：DN50 防臭型', '个', '46'],
      ['11', '031002001001', '螺纹阀门', '材质：铜 规格：DN25 含法兰', '个', '38'],
      ['12', '031005001001', '离心式水泵', '流量 30m³/h 扬程 45m 功率 7.5kW', '台', '4']
    ],
    hvac: [
      ['1', '030701004001', '风机盘管', '型号：FP-51 风量 510m³/h 制冷量 2.7kW 吊顶式', '台', '86'],
      ['2', '030701301001', '轴流风机', '风量 4000m³/h 全压 300Pa 功率 1.1kW', '台', '12'],
      ['3', '030702001001', '碳钢通风管道', '材质：镀锌钢板 板厚1.0mm 咬口连接 含法兰', 'm2', '680'],
      ['4', '030702001002', '碳钢通风管道', '材质：镀锌钢板 板厚0.75mm 咬口连接 含法兰', 'm2', '420'],
      ['5', '030703001001', '防火阀', '规格：630×320 70℃熔断 含执行机构', '个', '26'],
      ['6', '030703007001', '双层百叶风口', '规格：400×200 铝合金 含调节阀', '个', '64'],
      ['7', '030703020001', '消声器', '规格：800×400 阻抗复合式', '个', '8'],
      ['8', '031301005001', '管道支架', '材质：型钢 制作安装 除锈刷油', 'kg', '1860'],
      ['9', '030112008001', '冷却塔', '流量 200m³/h 方形横流式 含风机', '台', '3'],
      ['10', '030701003001', '多联机室外机', '制冷量 68kW 变频 含冷媒管', '台', '5'],
      ['11', '030701005001', '变风量末端装置', '型号：VAV-500 风量 500m³/h 压力无关型', '台', '18'],
      ['12', '030703021001', '静压箱', '规格：1200×1100×400 镀锌钢板 内衬吸声棉', '个', '4']
    ],
    elec: [
      ['1', '030404017001', '照明配电箱', '型号：AL1 暗装 含断路器及端子', '台', '24'],
      ['2', '030404017002', '动力配电箱', '型号：AP1 落地式 含断路器及计量', '台', '8'],
      ['3', '030408001001', '电力电缆', '型号：YJV-4×25+1×16 桥架敷设', 'm', '1260'],
      ['4', '030408001002', '电力电缆', '型号：YJV-4×70+1×35 桥架敷设', 'm', '480'],
      ['5', '030411001001', '配线', '型号：BV-2.5mm2 穿管敷设', 'm', '12600'],
      ['6', '030411001002', '配线', '型号：BV-4mm2 穿管敷设', 'm', '6800'],
      ['7', '030410001001', '配管', '材质：镀锌钢管 规格：SC20 明配', 'm', '3200'],
      ['8', '030410002001', '配管', '材质：刚性阻燃管 规格：PC20 暗配', 'm', '5600'],
      ['9', '030410007001', '电缆桥架', '规格：200×100 热镀锌 含盖板及支架', 'm', '860'],
      ['10', '030412001001', '普通灯具', '型号：LED平板灯 600×600 36W 吸顶安装', '套', '386'],
      ['11', '030404035001', '插座', '型号：五孔 250V 10A 暗装', '个', '520'],
      ['12', '030409003001', '避雷网', '材质：镀锌圆钢 Φ12 沿屋面敷设', 'm', '680']
    ],
    fire: [
      ['1', '030901001001', '水喷淋钢管', '材质：镀锌钢管 沟槽连接 DN100', 'm', '860'],
      ['2', '030901001002', '水喷淋钢管', '材质：镀锌钢管 螺纹连接 DN25', 'm', '1420'],
      ['3', '030901003001', '水喷淋喷头', '型号：下垂型 68℃ 含装饰盘', '个', '386'],
      ['4', '030901002001', '消火栓钢管', '材质：镀锌钢管 沟槽连接 DN150', 'm', '420'],
      ['5', '030901007001', '室内消火栓', '型号：单栓 含栓箱水带水枪 暗装', '套', '46'],
      ['6', '030901009001', '消防水泵接合器', '型号：DN100 地上式', '套', '6'],
      ['7', '030904001001', '点型探测器', '型号：感烟式 含底座', '个', '268'],
      ['8', '030904003001', '手动报警按钮', '型号：带电话插孔', '个', '48'],
      ['9', '030904004001', '声光报警器', '型号：DC24V', '个', '36'],
      ['10', '030909003001', '自动报警系统调试', '自动喷水灭火系统及火灾报警系统联动调试', '系统', '1']
    ],
    intell: [
      ['1', '030501015001', '监控摄像设备', '型号：网络高清 400万 红外 含支架', '台', '86'],
      ['2', '030502004001', '交换机', '型号：24口千兆 含光模块', '台', '18'],
      ['3', '030506004001', '双绞线缆', '型号：超五类 UTP 穿管敷设', 'm', '12800'],
      ['4', '030506005001', '光缆', '型号：单模 12芯 穿管敷设', 'm', '1600'],
      ['5', '030506001001', '配管', '材质：JDG 规格：JDG20 暗配', 'm', '9600'],
      ['6', '030506008001', '桥架', '规格：200×100 热镀锌 含盖板', 'm', '680'],
      ['7', '030502008001', '信息插座', '型号：双口 超五类 含模块面板', '个', '386'],
      ['8', '030503005001', '门禁系统', '含读卡器、控制器、电锁、出门按钮', '系统', '1'],
      ['9', '030503003001', '公共广播系统', '含功放、扬声器、分区控制器', '系统', '1'],
      ['10', '030506019001', '系统调试', '智能化各子系统联动调试', '系统', '1']
    ],
    build: [
      ['1', '010101001001', '平整场地', '土壤类别：三类土 就地平整', 'm2', '3860'],
      ['2', '010101003001', '挖沟槽土方', '土壤类别：三类土 挖深2m内 人工配合', 'm3', '1260'],
      ['3', '010103001001', '回填方', '取土回填 夯实 密实度93%', 'm3', '860'],
      ['4', '010501003001', '独立基础', '混凝土强度等级：C30 含模板', 'm3', '186'],
      ['5', '010502001001', '矩形柱', '混凝土强度等级：C30 含模板', 'm3', '268'],
      ['6', '010503002001', '矩形梁', '混凝土强度等级：C30 含模板', 'm3', '342'],
      ['7', '010505001001', '有梁板', '混凝土强度等级：C30 含模板', 'm3', '686'],
      ['8', '010515001001', '现浇构件钢筋', '钢筋种类：HRB400 规格Φ12以内', 't', '268'],
      ['9', '010401003001', '砌块砌体', '材质：加气混凝土砌块 强度A3.5 含砂浆', 'm3', '486'],
      ['10', '011101001001', '水泥砂浆楼地面', '厚度20mm 1:2.5水泥砂浆 压光', 'm2', '2860'],
      ['11', '011201001001', '墙面一般抹灰', '厚度20mm 水泥砂浆 分两层', 'm2', '8600'],
      ['12', '011302001001', '吊顶天棚', '材质：矿棉板 600×600 轻钢龙骨', 'm2', '1860']
    ]
  };
  DEMO.struct = DEMO.build;

  function loadDemo() {
    var rows = DEMO[state.prof] || DEMO.water;
    $('inpRows').value = rows.map(function (r) { return r.join('\t'); }).join('\n');
    if (!$('inpTarget').value) {
      // 示例总价按本清单基准总价 ×1.08 反算，避免总体系数偏离过大触发告警
      var guess = { water: 1280000, hvac: 3600000, elec: 5800000, fire: 960000, intell: 2400000, build: 12800000, struct: 9800000 };
      try {
        var items = A.parseRows(rows, D.PROFS[state.prof], state.prof);
        var bt = 0;
        for (var i = 0; i < items.length; i++) bt += items[i].qty * items[i].basePrice;
        if (bt > 0) guess[state.prof] = Math.round(bt * 1.08 / 100) * 100;
      } catch (e) { /* 兜底用预设值 */ }
      $('inpTarget').value = guess[state.prof] || 1000000;
    }
    state.imp = null;
    $('parseInfo').textContent = '已载入 ' + rows.length + ' 行示例清单';
  }

  /* ---------------- Excel 清单上传 ---------------- */
  function baseTotalOf(rows) {
    try {
      var items = A.parseRows(rows, D.PROFS[state.prof], state.prof);
      var t = 0;
      for (var i = 0; i < items.length; i++) t += items[i].qty * items[i].basePrice;
      return t;
    } catch (e) { return 0; }
  }

  /* 按当前专业重算「本清单基准总价」，供上传与切换 tab 共用 */
  function updateParseInfo() {
    var imp = state.imp;
    if (!imp) return;
    var bt = baseTotalOf(imp.rows);
    $('parseInfo').textContent = '已导入 ' + imp.name + ' · sheet「' + imp.sheet + '」· ' +
      imp.rows.length + ' 行清单' +
      (imp.skipped ? '（自动跳过 ' + imp.skipped + ' 行标题/表头/分部/合计/空行）' : '') +
      (bt > 0 ? ' · 本清单基准总价 ' + fmt(bt) + ' 元' : '');
  }

  function handleFile(file) {
    if (!file) return;
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      alert('请上传 .xlsx / .xls / .csv 格式的清单文件');
      return;
    }
    var zone = $('uploadZone');
    zone.classList.add('busy');
    var reader = new FileReader();
    reader.onload = function (ev) {
      zone.classList.remove('busy');
      try {
        var res = IMP.fromArrayBuffer(ev.target.result);
        $('inpRows').value = IMP.rowsToTsv(res.rows);
        $('fileName').textContent = file.name;
        $('fileChip').classList.remove('hidden');
        state.imp = { name: file.name, sheet: res.sheet, rows: res.rows, skipped: res.skipped };
        updateParseInfo();
        state.res = null;
        $('panelResult').classList.add('hidden');
      } catch (e) {
        alert(e.message || '文件解析失败');
        console.error(e);
      }
    };
    reader.onerror = function () { zone.classList.remove('busy'); alert('文件读取失败，请重试'); };
    reader.readAsArrayBuffer(file);
  }

  function clearFileChip() {
    $('fileChip').classList.add('hidden');
    $('fileName').textContent = '—';
  }

  function initVer() {
    var el = $('verTag');
    var R = window.BID_RULES;
    // 构建号统一从 meta[name=build] 读，避免每次发版漏改硬编码
    var meta = document.querySelector('meta[name="build"]');
    var tag = (meta && meta.getAttribute('content')) ||
      (typeof BUILD !== 'undefined' ? BUILD : '');
    el.textContent = 'v2.0 · 构建 ' + tag + ' · 导入器 ' + ((IMP && IMP.VERSION) || '未加载') +
      ' · 内核 ' + ((R && R.VERSION) || '未加载');
  }

  function initUpload() {
    var zone = $('uploadZone'), input = $('fileInput');
    zone.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'fileClear') return;
      input.click();
    });
    input.addEventListener('change', function () {
      if (input.files && input.files[0]) handleFile(input.files[0]);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (t) {
      zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.add('over'); });
    });
    ['dragleave', 'drop'].forEach(function (t) {
      zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.remove('over'); });
    });
    zone.addEventListener('drop', function (e) {
      var dt = e.dataTransfer;
      if (dt && dt.files && dt.files[0]) handleFile(dt.files[0]);
    });
    $('fileClear').addEventListener('click', function (e) {
      e.stopPropagation();
      clearFileChip();
      $('inpRows').value = '';
      $('parseInfo').textContent = '';
      state.res = null;
      state.palRes = null;
      state.imp = null;
      $('palBase').value = '';
      $('panelResult').classList.add('hidden');
    });
  }

  /* ---------------- 导出 ---------------- */
  function guard(fn) {
    return function () {
      if (!state.res) { alert('请先完成组价'); return; }
      if (typeof XLSX === 'undefined') { alert('Excel 组件未加载，请检查网络或刷新页面'); return; }
      try { fn(); } catch (e) { alert('导出失败：' + e.message); console.error(e); }
    };
  }

  /* ---------------- 定额基价库（运行时扩充） ---------------- */
  function initQbase() {
    var Q = window.BID_QBASE;
    if (!Q) return;
    try { Q.load(); } catch (e) { console.warn('基价库加载失败', e); }

    var modal = $('qbModal');
    if (!modal) return;

    function statText() {
      var st = Q.stats();
      var s = '内置基价 <b>' + st.builtin + '</b> 条（rules.js）';
      if (st.local) {
        s += ' ＋ 本地补充 <b>' + st.local + '</b> 条（覆盖内置 <b>' + st.over + '</b> 条、新增 <b>' + st.add + '</b> 条）';
      }
      s += '，当前生效 <b>' + st.total + '</b> 个定额编码。';
      if (st.local) s += ' 本地补充优先于内置，核对安装费前先确认是否仍需要。';
      return s;
    }
    function paint() { $('qbStat').innerHTML = statText(); }
    function open() {
      paint();
      $('qbMsg').textContent = '';
      $('qbMsg').className = 'qb-msg';
      modal.classList.remove('hidden');
      setTimeout(function () { $('qbText').focus(); }, 30);
    }
    function close() { modal.classList.add('hidden'); }

    $('btnQbase').addEventListener('click', open);
    $('qbClose').addEventListener('click', close);
    $('qbCancel').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) close();
    });

    function apply() {
      var box = $('qbText'), msg = $('qbMsg');
      var r = Q.parse(box.value);
      if (!r.list.length) {
        msg.className = 'qb-msg err';
        msg.innerHTML = '没有识别到任何「定额编码 + 基价」组合。请检查格式，例如 <code>8-210&#9;273.37</code>。';
        return;
      }
      var m = Q.merge(r.list);
      paint();
      var out = '已导入 <b>' + r.list.length + '</b> 条：新增 ' + m.added + ' 条、更新 ' + m.updated +
        ' 条' + (m.same ? '、无变化 ' + m.same + ' 条' : '') + '。当前生效基价 <b>' + m.total + '</b> 个编码。';
      if (r.bad.length) out += '<br><span class="qb-msg err">有 ' + r.bad.length + ' 行找到编码但没读到基价，已跳过：' + esc(r.bad.slice(0, 3).join(' / ')) + (r.bad.length > 3 ? ' …' : '') + '</span>';
      msg.className = 'qb-msg ok';
      msg.innerHTML = out;

      // 有清单则立即重算，方便当场看到「估」消失
      var hasRows = ($('inpRows').value || '').trim().length > 0;
      var tv = parseFloat(($('inpTarget').value || '').replace(/[^\d.]/g, ''));
      if (hasRows && tv > 0) {
        if (state.mode !== 'bid') switchMode('bid');
        setTimeout(run, 120);
        msg.innerHTML += '<br>正在按新基价重新组价…';
      }
    }

    $('qbApply').addEventListener('click', apply);

    $('qbClear').addEventListener('click', function () {
      if (!Q.stats().local) { $('qbMsg').className = 'qb-msg'; $('qbMsg').textContent = '当前没有本地补充的基价。'; return; }
      if (!confirm('清空浏览器本地补充的 ' + Q.stats().local + ' 条基价？内置基价不受影响。')) return;
      Q.clearLocal();
      paint();
      $('qbMsg').className = 'qb-msg';
      $('qbMsg').textContent = '已清空本地补充，恢复为内置基价。';
      if (state.res) setTimeout(run, 120);
    });

    // 从 Excel / CSV 读取：把前两列（编码、基价）拼成文本走同一套解析
    $('qbFileBtn').addEventListener('click', function () { $('qbFile').click(); });
    $('qbFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      if (typeof XLSX === 'undefined') { alert('Excel 组件未加载，请刷新页面后重试'); return; }
      $('qbFileInfo').textContent = '读取中…';
      var rd = new FileReader();
      rd.onload = function (ev) {
        try {
          var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
          var ws = wb.Sheets[wb.SheetNames[0]];
          var aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
          var lines = aoa.map(function (r) { return r.join('\t'); }).join('\n');
          $('qbText').value = lines;
          $('qbFileInfo').textContent = '已读入 ' + f.name + '（' + aoa.length + ' 行），确认后点「导入并合并」';
        } catch (e) {
          $('qbFileInfo').textContent = '';
          alert('读取失败：' + e.message);
        }
        $('qbFile').value = '';
      };
      rd.onerror = function () { $('qbFileInfo').textContent = ''; alert('文件读取失败，请重试'); };
      rd.readAsArrayBuffer(f);
    });
  }

  /* ---------------- 绑定 ---------------- */
  function init() {
    if (LOCK.prof) state.prof = LOCK.prof;
    if (LOCK.mode) state.mode = LOCK.mode;
    initQbase();
    // 预取定额名称/单位表（查漏补缺兜底用），不阻塞首屏
    try { A.ensureQuotaMeta(function () {}); } catch (e) {}
    renderTabs();
    initUpload();
    initVer();
    applyBidUi(state.mode);
    var listHead0 = $('hList');
    if (listHead0) listHead0.textContent = state.mode === 'pal' ? '③ 工程量清单' : '① 工程量清单';
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { switchMode(b.getAttribute('data-mode')); });
    });
    $('palMode').addEventListener('change', function () {
      var m = this.value === 'manual';
      $('palManualBox').hidden = !m;
      $('palCount').disabled = m;
      $('palFloat').disabled = m;
      if (m) $('palManualText').focus();
    });
    $('btnRun').addEventListener('click', run);
    $('btnDemo').addEventListener('click', loadDemo);
    $('btnClear').addEventListener('click', function () {
      $('inpRows').value = '';
      $('inpTarget').value = '';
      $('parseInfo').textContent = '';
      clearFileChip();
      state.res = null;
      state.palRes = null;
      state.imp = null;
      $('palBase').value = '';
      $('panelResult').classList.add('hidden');
    });
    $('btnBid').addEventListener('click', guard(function () {
      if (!state.res) throw new Error('请先完成主标组价');
      var fmtEl = document.querySelector('input[name="expFmt"]:checked');
      E.exportBid(state.res, fmtEl ? fmtEl.value : 'gld');
    }));
    // 导出格式：切换后同步按钮文案（广联达 / 建经科技）
    document.querySelectorAll('input[name="expFmt"]').forEach(function (r) {
      r.addEventListener('change', function () { applyBidUi(state.mode); });
    });
    initPeriod();
    $('btnPals').addEventListener('click', guard(function () {
      if (!state.palRes || !state.palRes.pals.length) throw new Error('请先在「模块二 · 陪标文件智能生成」里生成陪标文件');
      E.exportPals({
        prof: state.res.prof, items: state.res.items, bid: state.res.bid,
        pals: state.palRes.pals, target: state.palRes.base, palAvg: state.palRes.palAvg
      });
    }));
    $('btnCheck').addEventListener('click', guard(function () {
      if (!state.res) throw new Error('请先完成主标组价');
      E.exportCheck({
        prof: state.res.prof, items: state.res.items, bid: state.res.bid,
        pals: (state.palRes && state.palRes.pals) || [],
        target: state.res.target, palAvg: state.palRes ? state.palRes.palAvg : 0
      });
    }));

    // 粘贴后即时统计行数
    $('inpRows').addEventListener('input', function () {
      var n = parsePaste(this.value).length;
      if (n) state.imp = null;
      $('parseInfo').textContent = n ? '已识别 ' + n + ' 行' : '';
    });

    // 价格数据库联动开关（默认开：库内有同名条目就用库价并标品牌）
    var chkDb = $('chkDb');
    window.BID_DB_ON = true;
    if (chkDb) {
      try { window.BID_DB_ON = chkDb.checked; } catch (e) {}
      chkDb.addEventListener('change', function () {
        window.BID_DB_ON = !!chkDb.checked;
        // 主材取价口径变了，已有结果必须重算（陪标也随之作废）
        if (state.res) { state.res = null; state.palRes = null; run(); }
      });
    }

    // 门户锁定板块：隐藏模块切换，直接落到对应流程
    if (LOCK.mode || LOCK.prof) {
      var pn = D.PROFS[state.prof] || {};
      var t1 = $('pageTitle'), t2 = $('pageSub');
      if (t1) t1.textContent = (MODE_NAME[state.mode] || 'AI 投标赋能平台') + (pn.label ? ' · ' + pn.label : '');
      if (t2) t2.textContent = (LOCK.mode === 'pal')
        ? '以主标报价为基准 → 随机换定额 + 人工调差 → 总价精准落位 · 广联达 / 建经双格式'
        : '清单照搬 → 套定额与主材价 → 正算综合单价（不反推总价）· 广联达 / 建经双格式';
      try {
        document.title = (MODE_NAME[state.mode] || 'AI 投标赋能平台') + (pn.label ? ' · ' + pn.label : '') + ' · AI 投标赋能平台';
      } catch (e) {}
    }
    if (LOCK.mode) {
      var ms = $('modeSwitch');
      if (ms) ms.hidden = true;
      switchMode(LOCK.mode);
    }

    // 门户 iframe 内：外层已有「返回平台」条，二级页自身那条隐藏，避免出现两个返回入口
    if (window.self !== window.top) {
      var bp = document.querySelector('.back-portal');
      if (bp) bp.hidden = true;
    }

    // 首次进入保持空白：真实投标直接上传清单，避免示例数据混入（可点「载入示例清单」试用）
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
