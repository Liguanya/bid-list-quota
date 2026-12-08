/* ============================================================
 * AI 投标赋能平台 · 定额基价库（运行时扩充）
 * ------------------------------------------------------------
 * 内置基价来自 js/rules.js（由 bidrules/quota_base.json 构建）。
 * 本模块允许在浏览器里补充/覆盖任意定额基价，存 localStorage，
 * 刷新后仍生效；不改变 rules.js 母本。
 * ============================================================ */
(function (global) {
  'use strict';

  var KEY = 'bid_quota_base_v1';

  var builtin = {};   // rules.js 内置
  var local = {};     // 本地补充（localStorage）

  function readLocal() {
    try {
      var o = JSON.parse(global.localStorage.getItem(KEY) || '{}');
      return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    } catch (e) { return {}; }
  }

  function writeLocal(o) {
    try { global.localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* 隐私模式忽略 */ }
  }

  /* 把本地补充合并进 window.BID_RULES.QUOTA_BASE（algo 每次组价实时读取） */
  function apply() {
    var R = global.BID_RULES || (global.BID_RULES = {});
    var merged = {};
    Object.keys(builtin).forEach(function (k) { merged[k] = builtin[k]; });
    Object.keys(local).forEach(function (k) {
      var v = Number(local[k]);
      if (isFinite(v) && v > 0) merged[k] = v;
    });
    R.QUOTA_BASE = merged;
    /* 同步到定额池：陪标「随机换定额」只挑基价已知的候选，
       这里把新灌入的基价直接写回池，导入后立即扩大可换范围，无需重新构建 */
    var P = global.BID_QUOTA_POOL;
    if (P && P.quota) {
      Object.keys(P.quota).forEach(function (c) {
        var v = Number(merged[c]);
        if (isFinite(v) && v > 0) P.quota[c].b = v;
      });
      if (P.meta) {
        P.meta.priced = Object.keys(P.quota).filter(function (c) {
          return P.quota[c].b > 0;
        }).length;
      }
    }
    return merged;
  }

  function load() {
    var R = global.BID_RULES || (global.BID_RULES = {});
    builtin = R.QUOTA_BASE || {};
    local = readLocal();
    apply();
    return stats();
  }

  function stats() {
    var R = global.BID_RULES || {};
    /* over = 本地补充里覆盖了内置值的条数；add = 内置没有、纯新增的条数 */
    var over = 0, add = 0;
    Object.keys(local).forEach(function (k) {
      var v = Number(local[k]);
      if (!isFinite(v) || v <= 0) return;
      if (builtin[k] != null) over++; else add++;
    });
    return {
      builtin: Object.keys(builtin).length,
      local: Object.keys(local).length,
      over: over,
      add: add,
      total: Object.keys(R.QUOTA_BASE || {}).length
    };
  }

  /* ---------------- 解析粘贴文本 ----------------
     每行一个定额：只要行里能找到「定额编码」和一个「正数」，就取该正数当基价。
     支持 Tab / 逗号 / 分号 / 连续空格 / 单空格分隔，也支持广联达整行复制。 */
  var CODE_RE = /^(\d{1,2}-\d{1,4})(?![\d])/;

  function parseLine(line) {
    var raw = String(line == null ? '' : line).trim();
    if (!raw) return null;
    if (/^序号|^编码$|定额编码.*基价|合计|小计/.test(raw)) return null;

    var cells = raw.split('\t');
    if (cells.length < 2) cells = raw.split(/[,，;；]\s*/);
    if (cells.length < 2) cells = raw.split(/\s{2,}/);
    if (cells.length < 2) cells = raw.split(/\s+/);

    var code = null, codeAt = -1;
    for (var i = 0; i < cells.length; i++) {
      var m = String(cells[i] || '').trim().match(CODE_RE);
      if (m) { code = m[1]; codeAt = i; break; }
    }
    if (!code) return null;

    var price = null;
    for (var j = cells.length - 1; j > codeAt; j--) {
      var t = String(cells[j] || '').trim().replace(/[，,¥￥元\s]/g, '');
      if (!/^\d+(\.\d+)?$/.test(t)) continue;
      var v = parseFloat(t);
      if (isFinite(v) && v > 0 && v < 1e7) { price = v; break; }
    }
    if (price == null) return { code: code, price: null, raw: raw };
    return { code: code, price: price, raw: raw };
  }

  function parse(text) {
    var lines = String(text || '').split(/\r?\n/);
    var list = [], bad = [], seen = {};
    for (var i = 0; i < lines.length; i++) {
      var r = parseLine(lines[i]);
      if (!r) continue;
      if (r.price == null) { bad.push(r.raw); continue; }
      if (seen[r.code] != null) {
        // 同一编码重复出现：以最后一次为准
        list[seen[r.code]].price = r.price;
        continue;
      }
      seen[r.code] = list.length;
      list.push({ code: r.code, price: r.price });
    }
    return { list: list, bad: bad };
  }

  function merge(list) {
    var added = 0, updated = 0, same = 0;
    (list || []).forEach(function (it) {
      var code = it.code, v = Math.round(Number(it.price) * 10000) / 10000;
      if (!code || !isFinite(v) || v <= 0) return;
      var had = local[code] != null ? Number(local[code]) : null;
      var base = builtin[code] != null ? Number(builtin[code]) : null;
      if (base != null && Math.abs(base - v) < 1e-9 && had == null) { same++; return; }
      if (had == null) added++; else if (Math.abs(had - v) > 1e-9) updated++; else same++;
      local[code] = v;
    });
    writeLocal(local);
    apply();
    return { added: added, updated: updated, same: same, total: stats().total };
  }

  function clearLocal() {
    local = {};
    writeLocal(local);
    apply();
    return stats();
  }

  function listLocal() {
    return Object.keys(local).map(function (k) { return { code: k, price: Number(local[k]) }; })
      .sort(function (a, b) { return a.code.localeCompare(b.code, 'zh', { numeric: true }); });
  }

  global.BID_QBASE = {
    VERSION: '2026-12-07a',
    KEY: KEY,
    load: load,
    stats: stats,
    parse: parse,
    merge: merge,
    clearLocal: clearLocal,
    listLocal: listLocal
  };
})(typeof window !== 'undefined' ? window : this);
