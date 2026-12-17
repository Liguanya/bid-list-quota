/* ============================================================
 * AI 投标赋能平台 · 核心算法
 * ------------------------------------------------------------
 * 1. 规格提取与基准综合单价计算
 * 2. 投标报价生成（总价反推，各项系数各异）
 * 3. 参考报价文件批量生成（浮动区间内、均值回归、两两不同）
 * 4. 约束校验与收敛修正
 * 5. 尾差调整（合计精确吻合输入总价）
 * ============================================================ */
(function (global) {
  'use strict';

  var D = global.BID_DATA;

  /* ---------------- 数值工具 ---------------- */
  var MIN_PRICE = 0.01; // 综合单价下限（0.01 元）
  function r2(x) { return Math.round((x + Number.EPSILON) * 100) / 100; }
  function r4(x) { return Math.round((x + Number.EPSILON) * 10000) / 10000; }
  /* 可复现随机数：同一份清单（专业+名称/单位/工程量+目标总价）必须得到同一套报价，
     否则两次导出的单价不同、无法复算对账。用 FNV-1a 字符串哈希作种子 + LCG 替代 Math.random。 */
  var _seed = 0x2f6e2b1 >>> 0;
  function seedOf(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0 || 1;
  }
  function resetSeed(str) { _seed = seedOf(String(str || '')) >>> 0; }
  function rand() { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; }
  function rnd(a, b) { return a + rand() * (b - a); }
  function sum(arr) { var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i]; return s; }

  /* ---------------- 规格提取 ---------------- */
  // 从「项目名称 + 项目特征」里抽取规格数值
  function extractSpec(text, sp) {
    if (!text) return null;
    var t = String(text).replace(/[（(]/g, ' ').replace(/[）)]/g, ' ');
    var m;
    if (sp === 'DN') {
      m = t.match(/(?:DN|De|de|Φ|φ|Ø|直径)\s*[-]?\s*(\d+(?:\.\d+)?)/i);
      if (m) return parseFloat(m[1]);
      m = t.match(/(\d+(?:\.\d+)?)\s*(?:mm)?\s*(?:×|x|X)\s*\d/);
      if (m) return parseFloat(m[1]);
      m = t.match(/(\d{2,4})/);
      if (m) return parseFloat(m[1]);
      return null;
    }
    if (sp === 'T') {
      m = t.match(/(?:δ|厚度|板厚)\s*[:：]?\s*(\d+(?:\.\d+)?)/);
      if (m) return parseFloat(m[1]);
      m = t.match(/(\d+(?:\.\d+)?)\s*mm\s*(?:厚)?/i);
      if (m) return parseFloat(m[1]);
      return null;
    }
    if (sp === 'S') {
      m = t.match(/(\d+(?:\.\d+)?)\s*(?:mm2|mm²|平方毫米)/i);
      if (m) return parseFloat(m[1]);
      m = t.match(/(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)/);
      if (m) return parseFloat(m[1]);
      m = t.match(/(\d+(?:\.\d+)?)/);
      if (m) return parseFloat(m[1]);
      return null;
    }
    if (sp === 'W') {
      m = t.match(/(\d+)\s*[×xX]\s*(\d+)/);
      if (m) return Math.max(parseFloat(m[1]), parseFloat(m[2]));
      m = t.match(/(?:宽|W)\s*[:：]?\s*(\d+)/i);
      if (m) return parseFloat(m[1]);
      m = t.match(/(\d{2,4})/);
      if (m) return parseFloat(m[1]);
      return null;
    }
    if (sp === 'A') {
      m = t.match(/(\d+(?:\.\d+)?)\s*A\b/i) || t.match(/(\d{2,4})\s*A/);
      if (m) return parseFloat(m[1]);
      return null;
    }
    if (sp === 'kVA') {
      m = t.match(/(\d+(?:\.\d+)?)\s*kVA/i);
      if (m) return parseFloat(m[1]);
      return null;
    }
    return null;
  }

  /* ---------------- 档位取值 ---------------- */
  // 在档位表中取「不超过规格的最大档」，无规格时取中位档
  function pickPrice(tbl, spec) {
    if (!tbl) return 0;
    if (tbl.def != null) return tbl.def;
    var keys = Object.keys(tbl).map(Number).filter(function (k) { return !isNaN(k); }).sort(function (a, b) { return a - b; });
    if (!keys.length) return 0;
    if (spec == null || isNaN(spec)) return tbl[keys[Math.floor(keys.length / 2)]];
    var best = keys[0];
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] <= spec * 1.0001) best = keys[i];
    }
    // 规格超出最大档时，按最大档并做线性外推（上限 1.6 倍）
    var last = keys[keys.length - 1];
    if (spec > last) {
      var ratio = Math.min(spec / last, 1.6);
      return tbl[last] * Math.pow(ratio, 0.85);
    }
    return tbl[best];
  }

  /* ---------------- 规则匹配 ---------------- */
  function normCode(code) {
    return String(code || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  }

  /* 清单编码只作参考：用户上传的编码/名称/特征原样照搬，编码与定额并无对应关系，
     故匹配顺序为「项目名称关键词 → 项目特征关键词 → 编码章节兜底」，
     与概预算智能组价平台一致（只按名称识别，不校验清单编码与定额是否匹配）。 */
  function matchRule(item, prof) {
    var name = item.name || '';
    var txt = name + ' ' + (item.feature || '');
    // 1. 项目名称关键词（主口径）
    if (prof.kw) {
      var w, i;
      for (i = 0; i < prof.kw.length; i++) {
        w = prof.kw[i];
        if (w && w.re && typeof w.re.test === 'function' && w.re.test(name)) return { rule: w, hit: 'kw' };
      }
      // 2. 项目名称未命中时，再看项目特征关键词
      for (i = 0; i < prof.kw.length; i++) {
        w = prof.kw[i];
        if (w && w.re && typeof w.re.test === 'function' && w.re.test(txt)) return { rule: w, hit: 'kw' };
      }
    }
    // 3. 章节兜底（编码前 6 位对应分部均价，仅在名称无法识别时使用）
    var c = normCode(item.code);
    if (!c) c = normCode(name);
    if (c.length >= 6) {
      var k6 = c.slice(0, 6);
      if (prof.chapter && prof.chapter[k6] != null) {
        return { rule: { n: name, u: item.unit, q: '—', p: { def: prof.chapter[k6] } }, hit: 'chapter' };
      }
    }
    return { rule: null, hit: 'none' };
  }

  function unitDefault(unit) {
    var u = String(unit || '').trim();
    var m = D.UNIT_DEFAULT[u];
    if (m != null) return m;
    // 兼容 10m / 100m / m2 写法
    if (/^10/.test(u)) return (D.UNIT_DEFAULT[u.slice(2)] || 120) * 10;
    if (/^100/.test(u)) return (D.UNIT_DEFAULT[u.slice(3)] || 120) * 100;
    return 120;
  }


  /* ---------------- 查漏补缺：清单指引 + 预算基价 兜底匹配 ----------------
     当规则内核与关键词规则都未命中时，用 qdfill 引擎按名称相似度匹配清单/定额。
     返回 null 表示没有可用结果，交回原兜底逻辑。 */
  var _qMetaLoading = false;
  function ensureQuotaMeta(cb) {
    var w = (typeof window !== 'undefined') ? window : null;
    if (!w) { cb(); return; }
    if (w.BID_QUOTA_META || _qMetaLoading) { if (w.BID_QUOTA_META) cb(); return; }
    _qMetaLoading = true;
    var s = document.createElement('script');
    s.src = 'js/quota_meta.js?v=' + ((document.querySelector('meta[name=build]') || {}).content || '1');
    s.onload = function () { _qMetaLoading = false; cb(); };
    s.onerror = function () { _qMetaLoading = false; cb(); };
    document.head.appendChild(s);
  }

  // 定额单位前缀 → 换算除数（10m³→10、100m²→100、其余→1）
  function unitDiv(u) {
    var t = String(u || '').trim().replace(/³/g, '3').replace(/²/g, '2');
    var m = t.match(/^(100|10)/);   // 必须 100 在前：/^(10|100)/ 会把 100m² 误读成 10
    return m ? Number(m[1]) : 1;
  }

  function qBaseToUnit(base, qUnit, lUnit) {
    var q = String(qUnit || '').trim().replace(/³/g, '3').replace(/²/g, '2'),
        l = String(lUnit || '').trim().replace(/³/g, '3').replace(/²/g, '2');
    if (!base || base <= 0) return 0;
    if (q === l) return base;
    var m = q.match(/^(100|10)/);
    var f = m ? Number(m[1]) : 1;
    var qb = m ? q.slice(m[0].length) : q;
    if (qb === l) return base / f;
    // 单位族不同（如定额 t、清单 kg）时按 1000 换算
    if (qb === 't' && l === 'kg') return base / 1000 / f;
    if (qb === 'kg' && l === 't') return base * 1000 / f;
    return base / f;
  }

  function qdfillMatch(item, profKey) {
    var w = (typeof window !== 'undefined') ? window : null;
    if (!w || !w.QDFILL || !w.BID_QUOTA_META) return null;
    var r = null;
    var nm = item.name || '';
    if (item.feature) nm += ' ' + item.feature;
    try { r = w.QDFILL.find(nm, profKey, item.unit, 1, 1); } catch (e) { r = null; }
    if (!r || !r.length) return null;
    var t = r[0], q = (t['定额'] || [])[0];
    if (!q || !q['编码']) return null;
    // 定额单位以 quota_meta 原始值为准（含 10m³ / 100m² 前缀），qdfill 返回的单位已归一，直接用会漏除 10/100
    var mu = (w.BID_QUOTA_META && w.BID_QUOTA_META[q['编码']]) ? w.BID_QUOTA_META[q['编码']][1] : q['单位'];
    var price = qBaseToUnit(q['基价'], mu, item.unit);
    if (!price || price <= 0) return null;
    return {
      price: price, quota: q['编码'], quotaName: q['名称'], hit: 'qdfill', factor: 1,
      qdCode: t['清单编码'], qdName: t['清单名称'], conf: t['置信'],
      quotaUnit: mu || item.unit, quotaFactor: 1 / unitDiv(mu), qBase: q['基价'],
      ruleInfo: { cat: '查漏补缺', matName: '', matPrice: 0, ins: 0, note: '按名称相似度匹配清单/定额' }
    };
  }

  /* ---------------- 价格数据库联动 ----------------
     企业询价库（price-db/js/db.js → window.PriceDB，localStorage key = priceDB.v1）
     命中时用库内品牌单价替换主材 / 设备费；未命中、单价非法或置信不足则保持原取价逻辑。
     关闭方式：页面取消勾选「价格数据库联动」→ window.BID_DB_ON = false。 */
  function dbPriceOf(matName) {
    if (typeof window === 'undefined' || !window.PriceDB) return null;
    if (window.BID_DB_ON === false) return null;
    var q = String(matName || '').trim();
    if (!q) return null;
    var hit = null;
    try { hit = window.PriceDB.lookup(q); } catch (e) { return null; }
    if (!hit || !hit.item) return null;
    var p = Number(hit.item.price);
    if (!isFinite(p) || p <= 0) return null;
    if ((hit.score || 0) < 60) return null;
    return { price: p, brand: hit.item.brand || '', name: hit.item.name || q, score: hit.score };
  }

  /* ---------------- 单项基准价 ---------------- */
  function priceItem(item, prof, profKey) {
    // ① 定额匹配内核（原版照抄概预算站：名称识别 → 类别 DEF → 定额子目 → 主材价）
    var RB = (typeof window !== 'undefined' ? window : global).BID_RULES;
    if (RB && prof && profKey) {
      var rr = null;
      try { rr = RB.match({ name: item.name, feature: item.feature, unit: item.unit }, profKey); } catch (e) { rr = null; }
      if (rr && rr.base > 0) {
        var ff = featureFactor(item.feature);
        // 内核给的是「元/清单单位」的安装费估算，但定额基价库里的基价是「元/定额单位」
        // （7-11 水喷头 315 元/10个）。单子目命中时按 quota_meta 原始单位换算出定额量与安装费，
        // 否则 10个/100m 类定额的安装费会被放大 10~100 倍。多子目（管道 subs）自带 factor，不在此处理。
        var rqU = rr.quotaUnit || item.unit, rqF = rr.quotaFactor || 1, rBase = rr.base;
        if (!rr.subs && rr.quota && (typeof window !== 'undefined') && window.BID_QUOTA_META) {
          var _mm = window.BID_QUOTA_META[rr.quota];
          var _qb = (window.BID_RULES.QUOTA_BASE || {})[rr.quota];
          if (_mm && _mm[1] && _qb > 0) {
            rqU = _mm[1]; rqF = 1 / unitDiv(_mm[1]);
            var _ins = _qb * rqF;   // 元/清单单位
            rBase = (rr.matPrice || 0) + _ins;
          }
        }
        // 价格数据库联动：命中企业询价库 → 主材 / 设备费改用库内品牌单价（安装费不动）
        var dbm = dbPriceOf(rr.matName);
        if (dbm) rBase = rBase - (rr.matPrice || 0) + dbm.price;
        return {
          price: rBase * ff, quota: rr.quota || 'A-补项', quotaName: rr.quotaName || item.name,
          hit: rr.fallback ? 'fallback' : 'rule', factor: ff,
          subs: rr.subs || null,
          matName: dbm ? dbm.name : (rr.matName || ''),
          matPrice: dbm ? dbm.price : (rr.matPrice || 0),
          matBrand: dbm ? dbm.brand : '', matFromDb: !!dbm,
          matUnit: rr.matUnit || item.unit, matFactor: rr.matFactor || 1,
          quotaUnit: rqU, quotaFactor: rqF,
          ruleInfo: { cat: rr.cat, matName: rr.matName, matPrice: rr.matPrice, ins: rr.ins, note: rr.note }
        };
      }
    }
    // ② 查漏补缺兜底：名称相似度匹配清单 + 定额（未命中规则内核时）
    var qf = qdfillMatch(item, profKey);
    if (qf) return qf;
    var mr = matchRule(item, prof);
    var price = 0, quota = '', quotaName = '', hit = mr.hit;
    if (mr.rule) {
      var spec = extractSpec((item.name || '') + ' ' + (item.feature || ''), mr.rule.sp);
      price = pickPrice(mr.rule.p, spec);
      quota = mr.rule.q || '';
      quotaName = mr.rule.n || item.name;
    }
    if (!price || price <= 0) {
      price = unitDefault(item.unit);
      quota = quota || 'A-补项';
      quotaName = quotaName || (item.name + '（补项）');
      hit = 'fallback';
    }
    // 特征修正：材质/品牌/工艺关键词对价格的微调
    var f = featureFactor(item.feature);
    return { price: price * f, quota: quota, quotaName: quotaName, hit: hit, factor: f,
      matName: (mr.rule && mr.rule.matName) || '', matPrice: (mr.rule && mr.rule.matPrice) || 0,
      matUnit: (mr.rule && mr.rule.matUnit) || item.unit, matFactor: 1,
      quotaUnit: (mr.rule && mr.rule.quotaUnit) || item.unit,
      quotaFactor: (mr.rule && mr.rule.quotaFactor) || 1 };
  }

  function featureFactor(feat) {
    if (!feat) return 1;
    var t = String(feat);
    var f = 1;
    if (/进口|合资/.test(t)) f *= 1.25;
    if (/不锈钢|铜/.test(t)) f *= 1.15;
    if (/防爆/.test(t)) f *= 1.35;
    if (/防腐|衬塑|衬胶/.test(t)) f *= 1.12;
    if (/保温|绝热/.test(t)) f *= 1.08;
    if (/高空|超高/.test(t)) f *= 1.10;
    if (/暗装|埋地/.test(t)) f *= 1.05;
    return f;
  }

  /* ---------------- 清单解析 ---------------- */
  // 输入 6 列：序号 编码 名称 特征 单位 工程量
  /* ---------------- 定额子目展开（每行含定额安装费） ----------------
     安装费口径：定额基价（天津2025，不含主材）× 定额工程量。
     已校准（基价库有该编码）→ 精确值；未校准 → 该清单项的估算安装费余额，标记 cal=false。
     管件（8-22x）按用户口径工程量记 0，不计安装费。 */
  function quotaRowsOf(it) {
    var R = (typeof window !== 'undefined' ? window.BID_RULES : null) || {};
    var QB = R.QUOTA_BASE || {};
    var list = [];
    if (it.subs && it.subs.length) {
      it.subs.forEach(function (sb) {
        list.push({
          code: sb.code, name: sb.name, kind: sb.kind || 'main',
          unit: sb.unit, qty: r4(it.qty * (sb.factor || 0))
        });
      });
    } else {
      list.push({
        code: it.quota, name: it.quotaName || it.name, kind: 'main',
        unit: it.quotaUnit || it.unit, qty: r4(it.qty * (it.quotaFactor || 1))
      });
    }
    var estTotal = r2(it.qty * Math.max(0, (it.basePrice || 0) - (it.matPrice || 0)));
    var known = 0, pending = [];
    list.forEach(function (x) {
      if (x.kind === 'fitting') { x.qty = 0; }
      var b = QB[x.code];
      if (b != null && b > 0 && x.qty > 0) {
        x.install = r2(b * x.qty); x.cal = true; known += x.install;
      } else if (b != null && b > 0) {
        x.install = 0; x.cal = true;          // 基价已知但量为 0
      } else {
        x.install = 0; x.cal = false; pending.push(x);
      }
    });
    var rest = Math.max(0, r2(estTotal - known));
    if (pending.length) {
      pending[0].install = r2(pending[0].install + rest);
      pending[0].cal = false;
    } else if (rest > 0.005) {
      // 全部已校准：估算余额不再叠加，按真实基价计
    }
    return list;
  }

  function parseRows(rows, prof, profKey) {
    var items = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r) continue;
      var name = String(r[2] || '').trim();
      var qty = parseFloat(String(r[5] || '').replace(/[,，\s]/g, ''));
      if (!name) continue;
      if (!isFinite(qty)) qty = 0;
      // 跳过分组标题行：无编码、无单位、无工程量、名称不含数字
      var code = String(r[1] || '').trim();
      var unit = String(r[4] || '').trim();
      if (!code && !unit && !qty && !/\d/.test(name)) continue;
      var it = {
        seq: String(r[0] || '').trim() || String(items.length + 1),
        code: code,
        name: name,
        feature: String(r[3] || '').trim(),
        unit: unit || '项',
        qty: qty
      };
      var p = priceItem(it, prof, profKey);
      it.basePrice = r4(p.price);
      it.quota = p.quota;
      it.quotaName = p.quotaName;
      it.hit = p.hit;
      it.subs = p.subs || null;
      it.matName = p.matName || '';
      it.matPrice = p.matPrice || 0;
      it.matBrand = p.matBrand || '';
      it.matFromDb = !!p.matFromDb;
      it.matUnit = p.matUnit || it.unit;
      it.matFactor = p.matFactor || 1;
      it.quotaUnit = p.quotaUnit || it.unit;
      it.quotaFactor = p.quotaFactor || 1;
      it.ruleInfo = p.ruleInfo || null;
      it.qdCode = p.qdCode || '';
      it.qdName = p.qdName || '';
      it.conf = p.conf || 0;
      it.subRows = quotaRowsOf(it);
      var insSum = 0;
      for (var si = 0; si < it.subRows.length; si++) insSum += it.subRows[si].install;
      it.insTotal = r2(insSum);
      if (it.qty > 0) it.basePrice = r4(it.matPrice + insSum / it.qty);
      it.baseAmt = r2(it.qty * it.basePrice);
      items.push(it);
    }
    /* 补项统一编号 A-01 / A-02 …（与概预算站一致，便于对照） */
    var fb = 0;
    items.forEach(function (it) {
      if (it.hit === 'fallback' || !it.quota || it.quota === 'A-补项') {
        fb++;
        it.quota = 'A-' + String(fb).padStart(2, '0');
      }
    });
    return items;
  }

  /* ---------------- 尾差调整 ---------------- */
  // 把差额分摊到「工程量最小的 3 项」：这些项单价最灵敏，4 位小数足以精确命中 0.01 元
  function fitTotal(prices, items, target) {
    function calc() {
      var t = 0;
      for (var i = 0; i < items.length; i++) t += r2(items[i].qty * prices[i]);
      return r2(t);
    }
    var total = calc();
    var diff = r2(target - total);
    var guard = 0;
    var order = items.map(function (it, i) { return { i: i, q: it.qty }; })
      .filter(function (x) { return x.q > 0; })
      .sort(function (a, b) { return a.q - b.q; })
      .slice(0, 3).map(function (x) { return x.i; });
    if (!order.length) return total;

    while (Math.abs(diff) >= 0.005 && guard++ < 300) {
      var share = diff / order.length;
      for (var m = 0; m < order.length; m++) {
        var idx = order[m];
        var np = r4(prices[idx] + share / items[idx].qty);
        if (np <= 0) np = 0.0001;
        prices[idx] = np;
      }
      total = calc();
      diff = r2(target - total);
    }
    // 兜底：大工程量场景下 4 位单价无法命中分位，用 6 位精度单点补偿
    if (Math.abs(diff) >= 0.005) {
      var last = order[0];
      var v6 = prices[last] + diff / items[last].qty;
      if (v6 > 0) prices[last] = Math.round(v6 * 1e6) / 1e6;
      total = calc();
    }
    return total;
  }

  /* ---------------- 投标报价 ---------------- */
  // 总价反推：基准价 × 总体系数 × 各项随机扰动，再归一化到目标总价
  function buildBid(items, target, opt) {
    opt = opt || {};
    var jitter = opt.jitter != null ? opt.jitter : 0.035; // 投标各项系数离散度 ±3.5%
    var base = items.map(function (it) { return it.basePrice; });
    var baseTotal = 0;
    for (var i = 0; i < items.length; i++) baseTotal += items[i].qty * base[i];
    if (baseTotal <= 0) baseTotal = 1;

    var k = target / baseTotal;           // 总体系数（对基准价的整体上浮/下浮）
    var prices = items.map(function (it, i) {
      return base[i] * k * (1 + rnd(-jitter, jitter));
    });
    // 归一化到目标总价
    var s = 0;
    for (var j = 0; j < items.length; j++) s += items[j].qty * prices[j];
    if (s > 0) { var f = target / s; prices = prices.map(function (p) { return p * f; }); }

    // 二次扰动（避免归一化把所有项拉回同一系数）
    prices = prices.map(function (p) { return p * (1 + rnd(-jitter * 0.35, jitter * 0.35)); });
    s = 0;
    for (var m = 0; m < items.length; m++) s += items[m].qty * prices[m];
    if (s > 0) { var f2 = target / s; prices = prices.map(function (p) { return p * f2; }); }

    prices = prices.map(function (p) { return p < MIN_PRICE ? MIN_PRICE : r4(p); });
    var total = fitTotal(prices, items, target);

    return {
      prices: prices,
      total: total,
      k: k,
      baseTotal: baseTotal
    };
  }

  /* ---------------- 参考报价浮动系数 ---------------- */
  // 生成 n 个互不相同、和为 0、落在 [-R, R] 的偏移量
  function makeOffsets(n, R) {
    if (n <= 0) return [];
    if (n === 1) return [0];
    var gap = Math.max(R * 0.06, 0.002); // 相邻偏移最小间距
    for (var tries = 0; tries < 300; tries++) {
      var a = [];
      for (var i = 0; i < n; i++) a.push(rnd(-R, R));
      var mean = sum(a) / n;
      a = a.map(function (x) { return x - mean; });
      // 减去均值后最大绝对值可能略小于 R，仍在区间内
      var ok = a.every(function (x) { return Math.abs(x) <= R + 1e-9; });
      if (!ok) continue;
      var sorted = a.slice().sort(function (x, y) { return x - y; });
      var distinct = true;
      for (var t = 1; t < sorted.length; t++) {
        if (sorted[t] - sorted[t - 1] < gap) { distinct = false; break; }
      }
      if (distinct) return stretch(a, R);
    }
    // 兜底：等距分布，再打乱
    var b = [];
    for (var q = 0; q < n; q++) b.push(-R + (2 * R) * (q + 0.5) / n);
    var mu = sum(b) / n;
    b = b.map(function (x) { return x - mu; });
    for (var z = b.length - 1; z > 0; z--) {
      var r = Math.floor(rand() * (z + 1));
      var tmp = b[z]; b[z] = b[r]; b[r] = tmp;
    }
    return b;
  }

  // 把偏移量按比例铺开，尽量占满 [-R, R] 区间（中心仍为 0，均值保持）
  function stretch(a, R) {
    if (a.length < 2) return a;
    var mn = Math.min.apply(null, a), mx = Math.max.apply(null, a);
    if (!(mx > mn)) return a;
    var target = 0.92 * R;              // 留 8% 余量，避免浮点越界
    var peak = Math.max(Math.abs(mn), Math.abs(mx));
    if (peak < 1e-9) return a;
    var scale = target / peak;          // 按最大绝对值缩放，保证两侧都不越界
    var out = a.map(function (x) { return x * scale; });
    var mu = sum(out) / out.length;      // 缩放在中心化后仍应≈0，做一次校正
    return out.map(function (x) { return x - mu; });
  }

  /* ---------------- 参考报价生成 ---------------- */
  function buildPals(bidPrices, items, target, maxFloat, n, opt, baseTotal) {
    opt = opt || {};
    var innerJitter = opt.innerJitter != null ? opt.innerJitter : 0.018; // 参考报价内各项 ±1.8%
    var offsets = makeOffsets(n, maxFloat);
    var pals0Len = offsets.length;
    var pals = [];

    for (var k = 0; k < offsets.length; k++) {
      var r = offsets[k];
      var Tk = target * (1 + r);
      var needSpan = (pals0Len + 1) * 0.013; // 保证 0.01 元分辨率下能摆开全部价格
      var prices = bidPrices.map(function (p) {
        var amp = Math.max(p * innerJitter, needSpan / 2);
        var v = p + rnd(-amp, amp);
        return v > 0.01 ? v : 0.01;
      });
      var s = 0;
      for (var i = 0; i < items.length; i++) s += items[i].qty * prices[i];
      if (s > 0) {
        var f = Tk / s;
        prices = prices.map(function (p) { return p * f; });
      }
      prices = prices.map(r4);
      var total = fitTotal(prices, items, Tk);
      pals.push({ idx: k + 1, offset: r, target: Tk, prices: prices, total: total,
        k: baseTotal > 0 ? Tk / baseTotal : 1 });
    }
    return pals;
  }

  /* ---------------- 约束校验与修正 ---------------- */
  // 约束：
  //   A. 同一清单项在「投标 + 全部参考报价」中的单价两两不同（0.01 元分辨率）
  //   B. 同一清单项的浮动比例（相对投标价）量化到 0.01% 后，同一数值最多出现 2 次
  //
  // 做法：逐项扫描，对违反约束的参考报价单价以 0.01 元为步长向上微调，
  //       直到同时满足 A、B；随后用 fitTotal 把该份总价拉回目标值，多轮迭代收敛。

  function enforce(pals, bid, items) {
    var fixed = 0;
    for (var i = 0; i < items.length; i++) {
      var base = bid.prices[i];
      if (!(base > 0)) continue;

      var usedPrice = {};
      usedPrice[r2(base).toFixed(2)] = 1;
      var usedRatio = {};
      usedRatio[0] = 1;

      for (var k = 0; k < pals.length; k++) {
        var p = pals[k].prices[i];
        var slot = null;
        // 由近及远搜索最近的可用档位（0.01 元为步长，上下双向）
        for (var d = 0; d <= 80; d++) {
          var cand = [r4(p + d * 0.01)];
          if (d > 0) cand.push(r4(p - d * 0.01));
          for (var c = 0; c < cand.length; c++) {
            var cv = cand[c];
            if (cv <= 0) continue;
            var cpk = r2(cv).toFixed(2);
            var crk = Math.round((cv / base - 1) * 10000);
            if (!usedPrice[cpk] && (usedRatio[crk] || 0) < 2) { slot = cv; break; }
          }
          if (slot != null) break;
        }
        if (slot == null) slot = r4(p + 0.01);
        usedPrice[r2(slot).toFixed(2)] = 1;
        var rk2 = Math.round((slot / base - 1) * 10000);
        usedRatio[rk2] = (usedRatio[rk2] || 0) + 1;
        if (slot !== pals[k].prices[i]) { pals[k].prices[i] = slot; fixed++; }
      }
    }
    return fixed;
  }

  function palTotal(pal, items) {
    var t = 0;
    for (var j = 0; j < items.length; j++) t += r2(items[j].qty * pal.prices[j]);
    return r2(t);
  }

  function checkAndFix(bid, pals, items, target) {
    var report = { fixed: 0, remain: [] };
    for (var round = 0; round < 8; round++) {
      var f = enforce(pals, bid, items);
      report.fixed += f;
      // 每份把总价拉回目标（微调工程量最小项）
      for (var k = 0; k < pals.length; k++) {
        pals[k].total = fitTotal(pals[k].prices, items, pals[k].target);
      }
      if (f === 0) break;
    }

    // 最终检查
    for (var ii = 0; ii < items.length; ii++) {
      var bb = bid.prices[ii];
      var arr = pals.map(function (p) { return p.prices[ii]; });
      var cnt = {};
      arr.forEach(function (v) { var kk = r2(v).toFixed(2); cnt[kk] = (cnt[kk] || 0) + 1; });
      if (cnt[r2(bb).toFixed(2)]) cnt[r2(bb).toFixed(2)] += 1;
      var rc = {};
      arr.forEach(function (v) { var rk = Math.round((v / bb - 1) * 10000); rc[rk] = (rc[rk] || 0) + 1; });
      rc[0] = (rc[0] || 0) + 1;
      var maxDup = 0, maxRatioDup = 0;
      Object.keys(cnt).forEach(function (k) { maxDup = Math.max(maxDup, cnt[k]); });
      Object.keys(rc).forEach(function (k) { maxRatioDup = Math.max(maxRatioDup, rc[k]); });
      if (maxDup > 1 || maxRatioDup > 2) {
        report.remain.push({ index: ii, name: items[ii].name, maxDup: maxDup, maxRatioDup: maxRatioDup });
      }
    }
    return report;
  }

  /* ============================================================
   * 陪标文件：定额替换（合规换定额）+ 人工调差 + 主材扰动
   * ------------------------------------------------------------
   * 目的：避免陪标文件与主标文件「定额完全相同」被 AI 询标识别。
   * 三种强度：
   *   conservative 保守 —— 不换定额，仅人工调差 ±3%、主材 ±5%
   *   standard     标准 —— 同材质同管径、连接方式兼容的定额随机替换（默认）
   *   aggressive   激进 —— 追加相邻管径档位漂移（最多 1 档）+ 更大比例的子目取舍
   * 换定额只使用「基价已知」的候选，保证 单价 = 定额安装费 + 主材费 可精确计算。
   * ============================================================ */
  function poolOf() {
    if (typeof window !== 'undefined' && window.BID_QUOTA_POOL) return window.BID_QUOTA_POOL;
    if (typeof globalThis !== 'undefined' && globalThis.BID_QUOTA_POOL) return globalThis.BID_QUOTA_POOL;
    return null;
  }

  var STRENGTH = {
    conservative: { swap: 0.00, drift: 0.00, sub: 0.00, mat: 0.05, ins: 0.03, label: '保守' },
    standard:     { swap: 0.75, drift: 0.00, sub: 0.35, mat: 0.07, ins: 0.04, label: '标准' },
    aggressive:   { swap: 1.00, drift: 0.35, sub: 0.60, mat: 0.10, ins: 0.05, label: '激进' }
  };

  // 连接方式：清单特征限定时只在同连接方式内替换，未限定则不限
  function jointWanted(feature) {
    var f = String(feature || '');
    if (/沟槽|卡箍|卡环/.test(f)) return 'groove';
    if (/螺纹|丝接|丝扣/.test(f)) return 'thread';
    if (/焊接|电弧焊/.test(f)) return 'weld';
    if (/法兰/.test(f)) return 'flange';
    if (/热熔/.test(f)) return 'fusion';
    if (/电熔/.test(f)) return 'electro';
    if (/粘接/.test(f)) return 'glue';
    if (/卡压/.test(f)) return 'press';
    return '';
  }

  /* 候选定额：同 kind、同材质、同管径档，基价已知，连接方式兼容。
   * 分两级：strict = 同位置（室内/室外不混），loose = 允许跨册跨位置。
   * 返回 {strict:[], loose:[]}，planPal 优先用 strict。 */
  /* 可参与换定额的子目类别：管道 / 管件 / 阀门 / 设备 / 套管 / 冲洗 */
  var SWAPPABLE = { pipe: 1, fitting: 1, valve: 1, device: 1, sleeve: 1, flush: 1 };

  /* 名称族：去掉管径/规格/括号，得到「同一类定额」的指纹。
     例：室内管道 钢管(沟槽连接) 公称直径100mm以内 → 室内管道钢管沟槽连接 */
  function famOf(name) {
    return String(name == null ? '' : name)
      .replace(/公称直径\s*\d+\s*(?:mm)?\s*以内/g, '')
      .replace(/(?:DN|De|φ|Φ)\s*\d+/ig, '')
      .replace(/\d+(?:\.\d+)?\s*(?:mm|kW|kg|t|m3|m2|m|℃)/ig, '')
      .replace(/[（(][^）)]*[）)]/g, '')
      .replace(/[\s（）()【】\[\]、,，。·]/g, '')
      .replace(/以内|以下/g, '');
  }

  /* 候选定额：同类别、同定额单位。
   * 管道/管件：同材质 + 同管径档（激进档允许 ±1 档）+ 连接方式受项目特征约束；
   * 其它类别（阀门/设备/套管）：同名称族 + 同管径档（无管径时按名称族）。
   * 分两级：strict = 同位置（室内/室外不混），loose = 允许跨册跨位置。
   * 返回 {strict:[], loose:[]}，planPal 优先用 strict。 */
  /* 定额所属「系统/专业」：燃气、通风空调、电气与水系统（给排水/消防/工业管道）之间不互相顶替，
     否则消防管道会被套成「室内燃气镀锌钢管」，清标时一眼看出套错专业册 */
  function sysOf(nm) {
    var s = String(nm == null ? '' : nm);
    if (/燃气/.test(s)) return 'gas';
    if (/通风|空调|风管|风机|风口|风阀|散流器|百叶|消声/.test(s)) return 'hvac';
    if (/电缆|导线|配管|配线|桥架|母线|灯具|开关|插座|配电|接地|防雷|电气/.test(s)) return 'elec';
    if (/水喷淋|消火栓|喷头|报警阀|消防|灭火/.test(s)) return 'fire';
    return 'water';      // 给排水 / 工业管道 / 采暖 统一视为水系统
  }
  var CROSS_OK = { water: 1, fire: 1, ind: 1 };

  function poolCandidates(sb, feature, opt) {
    var P = poolOf();
    if (!P || !P.quota) return { strict: [], loose: [] };
    var me = P.quota[sb.code];
    if (!me || !SWAPPABLE[me.k]) return { strict: [], loose: [] };
    var want = jointWanted(feature);
    var drift = (opt && opt.drift) || 0;       // 激进档：允许相邻管径档
    var fam = famOf(me.n);
    var unit = sb.unit || me.u || '';
    var strict = [], loose = [];
    Object.keys(P.quota).forEach(function (c) {
      if (c === sb.code) return;
      var q = P.quota[c];
      if (q.b == null || !(q.b > 0)) return;
      if (q.k !== me.k) return;
      if ((q.u || '') !== unit) return;        // 定额单位必须一致（都是 10m）
      /* 跨专业闸门：燃气/通风空调/电气 与水系统（给排水/消防/工业管道）互不顶替 */
      var g1 = sysOf(me.n), g2 = sysOf(q.n);
      if (g1 !== g2 && !(CROSS_OK[g1] && CROSS_OK[g2])) return;
      /* 基价倍率闸门：换到安装费差 2 倍以上的定额，清标时一眼能看出异常，
         只在同一数量级内替换（0.5~2.0 倍），既保证「定额不同」又不失真 */
      if (me.b > 0 && (q.b < me.b * 0.5 || q.b > me.b * 2.0)) return;
      if (me.k === 'pipe' || me.k === 'fitting') {
        /* 材质：默认必须一致；激进档允许在「碳钢系」（镀锌/焊接/无缝/未标注）之间互替，
           因为这几类定额的人材机构成相近，清单特征里通常也只写「钢管」 */
        if ((q.mat || '') !== (me.mat || '')) {
          var STEEL = { galv: 1, welded: 1, seamless: 1, '': 1 };
          if (!(drift > 0 && STEEL[me.mat || ''] && STEEL[q.mat || ''])) return;
        }
        if (q.dn !== me.dn) {
          if (!(drift > 0) || !me.dn || !q.dn) return;
          var ratio = q.dn / me.dn;
          if (!(ratio >= 0.75 && ratio <= 1.33)) return;   // 只允许 ±1 档
        }
        if (want && q.j && q.j !== want) return;           // 连接方式受项目特征约束
      } else {
        if (!fam || famOf(q.n) !== fam) return;            // 非管道类：同名称族
        if (me.dn && q.dn && q.dn !== me.dn) {
          if (!(drift > 0)) return;
          var rt = q.dn / me.dn;
          if (!(rt >= 0.75 && rt <= 1.33)) return;
        }
      }
      /* strict 同时要求「同位置 + 同连接方式」；任一不同即降为 loose（跨册/跨连接），
         这样「关闭跨册替换」时不会把沟槽清单换成螺纹定额 */
      var sameLoc = (q.loc || '') === (me.loc || '');
      var sameJ = (q.j || '') === (me.j || '');
      if (sameLoc && sameJ) strict.push(c); else loose.push(c);
    });
    return { strict: strict, loose: loose };
  }

  /* 把一条子目换成候选池里的另一条定额（同材质同管径，或同名称族），重算安装费 */
  function applySwap(r, cand, isStrict, stat, used) {
    var P = poolOf();
    /* 同一批陪标里尽量不复用「同一个 旧码→新码」组合，否则几份陪标的定额方案会撞车 */
    var pool = cand;
    if (used) {
      var fresh = cand.filter(function (c) { return !used[r.code + '>' + c]; });
      if (fresh.length) pool = fresh;
    }
    var pick = pool[Math.floor(rand() * pool.length)];
    var q = P.quota[pick];
    r.from = r.code; r.code = pick; r.name = q.n; r.unit = q.u;
    r.install = r2(q.b * r.qty); r.cal = true; r.swapped = true;
    r.crossBook = !isStrict;
    if (used) used[r.from + '>' + r.code] = 1;
    stat.swapped++;
    if (r.crossBook) stat.cross++;
    return r;
  }

  /* 为一份陪标生成「定额方案」：每项的子目行 + 主材/安装费调整系数 */
  function planPal(items, opt) {
    opt = opt || {};
    var cfg = STRENGTH[opt.strength] || STRENGTH.standard;
    var P = poolOf();
    var subs = [], matF = [], insF = [];
    var stat = { swapped: 0, cross: 0, removed: 0, added: 0, touched: 0 };

    items.forEach(function (it) {
      var rows = (it.subRows || []).map(function (x) {
        return { code: x.code, name: x.name, kind: x.kind, unit: x.unit, qty: x.qty,
          install: x.install, cal: x.cal, swapped: false };
      });

      // ① 换定额（仅管道主定额）
      var pending = [];                          // 有候选但本轮没换成的行，用于「至少换 1 条」兜底
      if (P && P.quota && cfg.swap > 0) {
        rows.forEach(function (r) {
          var me = P.quota[r.code];
          if (!me || !SWAPPABLE[me.k]) return;      // 只换池内已登记类别的子目
          if (!(r.qty > 0)) return;                 // 量为 0 的子目（管件）不换，换了也不影响总价
          var cd = poolCandidates(r, it.feature, { drift: cfg.drift });
          /* 同章节（同室内/室外）候选优先；没有时才考虑跨册，允许由调用方关闭 */
          var cand = cd.strict.length ? cd.strict
            : (opt.allowCross === false ? [] : cd.loose);
          if (!cand.length) return;
          pending.push({ r: r, cand: cand, strict: cd.strict.length > 0 });
          if (rand() > cfg.swap) return;
          applySwap(r, cand, cd.strict.length > 0, stat, opt.usedSwap);
        });
        /* 兜底：这一项有可换对象却一条没换（随机未命中），强制换一条，
           否则会出现「整份陪标定额组合与主标完全一致」的废标风险 */
        if (stat.swapped === 0 && pending.length) {
          var one = pending[Math.floor(rand() * pending.length)];
          applySwap(one.r, one.cand, one.strict, stat, opt.usedSwap);
        }
      }

      // ② 附加子目取舍（水冲洗/消毒冲洗 是否单列）
      if (cfg.sub > 0) {
        var flushes = rows.filter(function (r) { return r.kind === 'flush'; });
        if (flushes.length && rand() < cfg.sub) {
          rows = rows.filter(function (r) { return r.kind !== 'flush'; });
          stat.removed += flushes.length;
        } else if (!flushes.length && P && P.quota && rand() < cfg.sub * 0.5) {
          var main = rows.filter(function (r) { return r.kind === 'pipe'; })[0];
          var dn = main ? (P.quota[main.code] || {}).dn : null;
          if (dn) {
            var cands = Object.keys(P.quota).filter(function (c) {
              var q = P.quota[c];
              return q.k === 'flush' && q.b > 0 && q.dn >= dn * 0.75 && q.dn <= dn * 1.33;
            });
            if (cands.length) {
              var c0 = cands[Math.floor(rand() * cands.length)];
              var q0 = P.quota[c0];
              var qty0 = r4(it.qty * 0.01);
              rows.push({ code: c0, name: q0.n, kind: 'flush', unit: q0.u, qty: qty0,
                install: r2(q0.b * qty0), cal: true, swapped: false, added: true });
              stat.added++;
            }
          }
        }
      }

      // ③ 人工费调差（定额单价换算）：同一项内统一系数
      var kIns = 1 + rnd(-cfg.ins, cfg.ins);
      rows.forEach(function (r) { r.install = r2(r.install * kIns); r.adj = r4(kIns); });

      // ④ 主材/设备价扰动（不同品牌询价）
      var kMat = 1 + rnd(-cfg.mat, cfg.mat);

      subs.push(rows); matF.push(r4(kMat)); insF.push(r4(kIns));
      if (rows.length !== (it.subRows || []).length) stat.touched++;
    });

    return { subs: subs, matF: matF, insF: insF, stat: stat, strength: opt.strength || 'standard' };
  }

  /* 由定额方案算每项基准单价 */
  function baseOfPlan(items, plan) {
    return items.map(function (it, i) {
      var rows = plan.subs[i] || [];
      var ins = 0;
      rows.forEach(function (r) { ins += r.install || 0; });
      var mat = (it.matPrice || 0) * (plan.matF[i] || 1);
      var q = it.qty;
      return q > 0 ? r4(mat + ins / q) : r4(mat);
    });
  }

  /* 陪标：按用户指定总价逐份生成（每份独立定额方案） */
  function buildPalFiles(items, targets, opt) {
    opt = opt || {};
    var jitter = opt.jitter != null ? opt.jitter : 0.02;
    var pals = [];
    var used = [];                        // 已用单价，保证两两不同
    var usedSwap = {};                    // 已用「旧码>新码」组合，避免几份陪标换到同一条定额
    for (var t = 0; t < targets.length; t++) {
      var Tk = targets[t];
      var plan = planPal(items, Object.assign({}, opt, { usedSwap: usedSwap }));
      var base = baseOfPlan(items, plan);
      var s0 = 0;
      for (var a = 0; a < items.length; a++) s0 += items[a].qty * base[a];
      var prices;
      if (s0 > 0) {
        var f = Tk / s0;
        prices = base.map(function (p) { return p * f * (1 + rnd(-jitter, jitter)); });
      } else {
        prices = base.map(function () { return 1; });
      }
      // 归一化
      var s1 = 0;
      for (var b = 0; b < items.length; b++) s1 += items[b].qty * prices[b];
      if (s1 > 0) { var g = Tk / s1; prices = prices.map(function (p) { return p * g; }); }
      prices = prices.map(r4);
      // 与主标 / 之前各份陪标的同名清单项单价错开，避免「单价也一模一样」
      if (opt.bidPrices) {
        prices = nudgeDistinct(prices, opt.bidPrices);
        for (var u = 0; u < used.length; u++) prices = nudgeDistinct(prices, used[u]);
      }
      var total = fitTotal(prices, items, Tk);
      used.push(prices.slice());
      pals.push({
        idx: t + 1, target: r2(Tk), prices: prices, total: total,
        plan: plan, base: base,
        k: s0 > 0 ? Tk / s0 : 1
      });
    }
    return pals;
  }

  /* 逐项把与参考价重合的单价抬高 0.01，直到不再重合 */
  function nudgeDistinct(prices, ref) {
    var out = prices.slice();
    for (var i = 0; i < out.length; i++) {
      var guard = 0;
      while (guard++ < 500 && ref[i] != null && Math.abs(out[i] - ref[i]) < 0.005) {
        out[i] = r2(out[i] + 0.01);
      }
    }
    return out;
  }

  /* 陪标总价序列：n 份在 [T(1-R), T(1+R)] 内铺开、均值 = T（与主标配平口径一致） */
  function palTargets(T, R, n) {
    var offs = makeOffsets(n, R);
    return offs.map(function (o) { return r2(T * (1 + o)); });
  }

  /* ---------------- 主流程 ---------------- */
  function generate(rows, profKey, opts) {
    var prof = D.PROFS[profKey];
    if (!prof) throw new Error('未知专业：' + profKey);

    var target = parseFloat(opts.target);
    if (!isFinite(target) || target <= 0) throw new Error('请输入有效的专业总造价');

    var maxFloatPct = parseFloat(opts.maxFloat);
    if (!isFinite(maxFloatPct) || maxFloatPct <= 0) throw new Error('请输入有效的浮动比例上限');
    if (maxFloatPct > 30) maxFloatPct = 30;
    var R = maxFloatPct / 100;

    var n = parseInt(opts.count, 10);
    if (!isFinite(n) || n < 1) n = 1;
    if (n > 50) n = 50;

    var items = parseRows(rows, prof, profKey);
    if (!items.length) throw new Error('未识别到有效清单行，请检查粘贴内容');
    var zeroQty = items.filter(function (it) { return !(it.qty > 0); });
    if (zeroQty.length === items.length) throw new Error('全部清单工程量均为 0，无法组价');

    // 可行性校验：综合单价最低 0.01 元，清单本身存在理论最低总价
    var minTotal = 0, baseSum = 0;
    for (var mi = 0; mi < items.length; mi++) {
      minTotal += items[mi].qty * MIN_PRICE;
      baseSum += items[mi].qty * items[mi].basePrice;
    }
    minTotal = r2(minTotal);
    if (target < minTotal) {
      throw new Error('输入总造价 ' + target + ' 元低于本清单的理论最低价合计 ' + minTotal +
        ' 元（按综合单价下限 0.01 元计），请核对清单工程量或总价是否填错');
    }
    var kEst = baseSum > 0 ? target / baseSum : 0;

    // 固定随机种子：同输入 → 同报价（可复算、导出可对账）
    resetSeed(profKey + '|' + r2(target) + '|' + n + '|' + items.map(function (it) {
      return it.code + '/' + it.name + '/' + it.unit + '/' + it.qty + '/' + it.basePrice;
    }).join(';'));

    var bid = buildBid(items, target, opts);
    var pals = null, check = null;
    // 约束收敛失败时整体重采，最多 5 轮；正常 1 轮即通过
    for (var attempt = 0; attempt < 5; attempt++) {
      pals = buildPals(bid.prices, items, target, R, n, opts, bid.baseTotal);
      check = checkAndFix(bid, pals, items, target);
      if (!check.remain.length) break;
    }

    // 汇总校验
    var bidTotal = 0;
    for (var i = 0; i < items.length; i++) bidTotal += r2(items[i].qty * bid.prices[i]);
    bidTotal = r2(bidTotal);

    var palTotals = pals.map(function (p) {
      var t = 0;
      for (var j = 0; j < items.length; j++) t += r2(items[j].qty * p.prices[j]);
      return r2(t);
    });
    var palAvg = pals.length ? r2(sum(palTotals) / pals.length) : 0;

    // 每项的浮动比例范围
    var ratioRange = items.map(function (it, idx) {
      var rs = pals.map(function (p) { return p.prices[idx] / bid.prices[idx] - 1; });
      return {
        min: rs.length ? Math.min.apply(null, rs) : 0,
        max: rs.length ? Math.max.apply(null, rs) : 0
      };
    });

    return {
      prof: prof, profKey: profKey,
      items: items, bid: bid, pals: pals,
      bidTotal: bidTotal,
      target: r2(target),
      palTotals: palTotals,
      palAvg: palAvg,
      ratioRange: ratioRange,
      check: check,
      stats: {
        count: items.length,
        palCount: pals.length,
        baseTotal: r2(bid.baseTotal),
        k: bid.k,
        fallback: items.filter(function (it) { return it.hit === 'fallback'; }).length,
        rule: items.filter(function (it) { return it.hit === 'rule'; }).length,
        code9: items.filter(function (it) { return it.hit === 'code9'; }).length,
        chapter: items.filter(function (it) { return it.hit === 'chapter'; }).length,
        kw: items.filter(function (it) { return it.hit === 'kw'; }).length,
        qdfill: items.filter(function (it) { return it.hit === 'qdfill'; }).length,
        zeroQty: zeroQty.length,
        maxFloat: maxFloatPct
      }
    };
  }

  /* ---------------- 主标自然计价（无目标总价） ----------------
     主标板块不输入总造价：单价 = 主材设备费 + Σ定额安装费，按定额基价与取价规则正算，
     不做反推配平（k 恒为 1）。合价合计即清单分部分项合计，供投标报价参考。
     陪标板块仍走 generate()（有目标总价、需精确配平）。 */
  function generateDirect(rows, profKey, opts) {
    opts = opts || {};
    var prof = D.PROFS[profKey];
    if (!prof) throw new Error('未知专业：' + profKey);

    var items = parseRows(rows, prof, profKey);
    if (!items.length) throw new Error('未识别到有效清单行，请检查粘贴内容');
    var zeroQty = items.filter(function (it) { return !(it.qty > 0); });
    if (zeroQty.length === items.length) throw new Error('全部清单工程量均为 0，无法组价');

    var prices = items.map(function (it) {
      var p = it.basePrice;
      if (!(p > 0)) p = MIN_PRICE;
      return r4(p);
    });

    var baseTotal = 0, bidTotal = 0;
    for (var i = 0; i < items.length; i++) {
      baseTotal += items[i].qty * items[i].basePrice;
      bidTotal += r2(items[i].qty * prices[i]);
    }
    bidTotal = r2(bidTotal);

    return {
      prof: prof, profKey: profKey,
      items: items,
      noTarget: true,
      bid: { prices: prices, total: bidTotal, k: 1, baseTotal: r2(baseTotal) },
      pals: [],
      bidTotal: bidTotal,
      target: null,
      palTotals: [],
      palAvg: 0,
      ratioRange: items.map(function () { return { min: 0, max: 0 }; }),
      check: { remain: [], ok: true },
      stats: {
        count: items.length,
        palCount: 0,
        baseTotal: r2(baseTotal),
        k: 1,
        fallback: items.filter(function (it) { return it.hit === 'fallback'; }).length,
        rule: items.filter(function (it) { return it.hit === 'rule'; }).length,
        code9: items.filter(function (it) { return it.hit === 'code9'; }).length,
        chapter: items.filter(function (it) { return it.hit === 'chapter'; }).length,
        kw: items.filter(function (it) { return it.hit === 'kw'; }).length,
        qdfill: items.filter(function (it) { return it.hit === 'qdfill'; }).length,
        zeroQty: zeroQty.length,
        maxFloat: 0
      }
    };
  }

  var API = {
    VERSION: '1.0.1',
    resetSeed: resetSeed,
    rand: rand,
    r2: r2, r4: r4,
    extractSpec: extractSpec,
    pickPrice: pickPrice,
    matchRule: matchRule,
    qdfillMatch: qdfillMatch,
    dbPriceOf: dbPriceOf,
    ensureQuotaMeta: ensureQuotaMeta,
    priceItem: priceItem,
    parseRows: parseRows,
    quotaRowsOf: quotaRowsOf,
    makeOffsets: makeOffsets,
    buildBid: buildBid,
    buildPals: buildPals,
    checkAndFix: checkAndFix,
    fitTotal: fitTotal,
    generate: generate,
    generateDirect: generateDirect,
    STRENGTH: STRENGTH,
    SWAPPABLE: SWAPPABLE,
    famOf: famOf,
    jointWanted: jointWanted,
    poolCandidates: poolCandidates,
    planPal: planPal,
    baseOfPlan: baseOfPlan,
    buildPalFiles: buildPalFiles,
    nudgeDistinct: nudgeDistinct,
    palTargets: palTargets
  };

  global.BID_ALGO = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
