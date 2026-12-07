/* ============================================================
 * AI 投标赋能平台 · Excel 导出
 * ------------------------------------------------------------
 * 1. exportBid   投标文件（广联达 15 列 + 清单汇总）
 * 2. exportPals  参考报价文件（每份一个 sheet）
 * 3. exportCheck 全部投标文件校对表（单价 + 价差比例逐项对照）
 * ============================================================ */
(function (global) {
  'use strict';

  var A = global.BID_ALGO;

  function num2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  function r4(v) { return Math.round((v + Number.EPSILON) * 10000) / 10000; }
  function today() {
    var d = new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  }
  function pct(v) { return Math.round(v * 1000000) / 10000; } // 0.0001 -> 0.01%

  /* ---------- 12 位清单编码 ---------- */
  // 规则：9 位国标码 + 3 位顺序号；同码按出现顺序 001/002 递增，异码各自 001
  function assignCode12(items) {
    var counter = {};
    items.forEach(function (it) {
      var raw = String(it.code || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
      if (raw.length >= 12) { it.code12 = raw.slice(0, 12); return; }
      var base9 = raw;
      if (raw.length > 9) base9 = raw.slice(0, 9);
      if (!base9) { it.code12 = ''; return; }
      // 补充码（如 03B001）右补 0 到 9 位
      while (base9.length < 9) base9 += '0';
      counter[base9] = (counter[base9] || 0) + 1;
      it.code12 = base9 + String(counter[base9]).padStart(3, '0');
    });
  }

  /* ---------- 类型 / 材质 / 规格 ---------- */
  function kindOf(it) {
    var n = it.name || '';
    if (/管|管道/.test(n)) return '管道';
    if (/阀|法兰|软接/.test(n)) return '阀门';
    if (/泵|机组|空调|风机|箱|柜|盘|屏|塔|罐|器|机/.test(n)) return '设备';
    if (/灯|灯具/.test(n)) return '灯具';
    if (/开关|插座|按钮|面板/.test(n)) return '电气元件';
    if (/电缆|电线|配线|母线|光缆|网线|双绞/.test(n)) return '线缆';
    if (/桥架|线槽|配管|管槽/.test(n)) return '桥架配管';
    if (/喷头|探测器|模块|报警/.test(n)) return '消防元件';
    if (/洁具|盆|便器|浴|池/.test(n)) return '卫生器具';
    if (/土方|回填|弃置/.test(n)) return '土石方';
    if (/混凝土|柱|梁|板|墙|基础|楼梯|钢筋/.test(n)) return '结构构件';
    return '其他';
  }

  function materialOf(it) {
    var t = (it.feature || '') + ' ' + (it.name || '');
    var m = t.match(/材质[:：]\s*([^\s，,；;]{1,12})/);
    if (m) return m[1];
    var arr = ['铸铁', '镀锌', '不锈钢', '无缝', '焊接钢', '铜', '塑料', 'PPR', 'PVC', 'PE', '衬塑', '玻璃钢', '铝', '碳钢'];
    for (var i = 0; i < arr.length; i++) if (t.indexOf(arr[i]) >= 0) return arr[i];
    return '';
  }

  function specCell(it) {
    var t = (it.feature || '') + ' ' + (it.name || '');
    var m = t.match(/(?:DN|De|Φ|φ|Ø)\s*[-]?\s*\d+(?:\.\d+)?/i);
    if (m) {
      var sv = m[0].replace(/\s+/g, '');
      sv = sv.replace(/^(dn|de)/i, function (x) { return x.toLowerCase() === 'dn' ? 'DN' : 'De'; });
      sv = sv.replace(/^[ΦφØ]/, 'Φ');
      return sv;
    }
    m = t.match(/\d+(?:\.\d+)?\s*[×xX]\s*\d+(?:\.\d+)?/);
    if (m) return m[0].replace(/\s+/g, '');
    m = t.match(/\d+(?:\.\d+)?\s*mm2/i);
    if (m) return m[0].replace(/\s+/g, '');
    return '';
  }

  /* ---------- 广联达导入模板（清单 / 定额 / 主材 三级） ---------- */
  var GLD_HEAD = ['编码', '类别', '名称', '锁定综合单价', '项目特征', '规格型号', '单位', '工程量',
    '单价', '合价', '综合单价', '综合合价', '单价构成文件'];
  var GLD_COLS = [{ wch: 15 }, { wch: 6 }, { wch: 42 }, { wch: 12 }, { wch: 52 }, { wch: 22 }, { wch: 8 }, { wch: 11 },
    { wch: 10 }, { wch: 13 }, { wch: 11 }, { wch: 13 }, { wch: 12 }];

  function splitMat(matName) {
    var t = String(matName || '').trim();
    var i = t.indexOf(' ');
    if (i < 0) return [t, ''];
    return [t.slice(0, i), t.slice(i + 1)];
  }

  function buildGldSheet(items, prices, withQuota) {
    var rows = [GLD_HEAD.slice()];
    var total = 0;

    items.forEach(function (it, i) {
      var price = r4(prices[i]);
      var amt = num2(it.qty * price);
      total += amt;
      var spec = specCell(it);

      /* ① 清单行（锁定综合单价=是，保证导入后总价 = 平台组价结果） */
      rows.push([it.code12 || it.code, '项', it.name, '是', it.feature, spec,
        it.unit, r4(it.qty), '', '', r4(price), amt, '']);

      if (!withQuota) return;

      /* ② 定额行：按子目拆开（管道 = 主定额 + 沟槽管件×3 + 冲洗） */
      var subs = it.subs;
      if (subs && subs.length) {
        subs.forEach(function (sb) {
          rows.push([sb.code, '定', sb.name, '', '', '', sb.unit, r4(it.qty * (sb.factor || 0)),
            '', '', '', '', '']);
        });
      } else {
        var q = String(it.quota || '');
        var isFb = !q || q === '—' || q === 'A-补项' || /^A-\d+$/.test(q);
        var qcode = isFb ? ('B-' + String(i + 1).padStart(3, '0')) : q.split('~')[0];
        var qname = (it.quotaName || it.name) + (isFb ? '（补项，需人工核对）' : '');
        rows.push([qcode, '定', qname, '', '', '', it.unit, r4(it.qty),
          isFb ? num2(it.basePrice) : '', isFb ? num2(it.qty * it.basePrice) : '', '', '', '']);
      }

      /* ③ 主材行：把主材价写进去，否则广联达按未计价取 0 */
      if (it.matPrice > 0) {
        var mq = r4(it.qty * (it.matFactor || 1));
        var mname, mspec;
        if (subs && subs.length && subs[0].kind === 'pipe') {
          /* 与广联达定额库主材对齐：8-2xx 沟槽=钢管，7-x 螺纹=镀锌钢管 */
          mname = /^7-/.test(subs[0].code) ? '镀锌钢管' : '钢管';
          var mm = /公称直径\d+mm以内/.exec(subs[0].name);
          mspec = mm ? mm[0] : spec;
        } else {
          var mp = splitMat(it.matName);
          mname = mp[0]; mspec = mp[1] || spec;
        }
        rows.push(['', '主', mname, '', '', mspec, it.matUnit || it.unit, mq,
          num2(it.matPrice), num2(mq * it.matPrice), '', '', '']);
      }
    });

    rows.push([]);
    rows.push(['合计', '', '', '', '', '', '', '', '', '', '', num2(total), '']);
    rows.push(['（合计 = 平台组价总价，与输入总造价一致；综合单价已锁定）', '', '', '', '', '', '', '', '', '', '', '', '']);
    return { rows: rows, total: num2(total) };
  }

  /* ---------- 清单汇总（8 列） ---------- */
  function buildSummarySheet(items, prices) {
    var head = ['序号', '项目编码', '项目名称', '定额编码', '定额名称', '项目特征', '计量单位', '工程量', '综合单价(元)', '合价(元)', '占比(%)'];
    var rows = [head];
    var total = 0;
    items.forEach(function (it, i) { total += num2(it.qty * prices[i]); });
    items.forEach(function (it, i) {
      var amt = num2(it.qty * prices[i]);
      rows.push([
        it.seq, it.code12 || it.code, it.name, it.quota || '—', it.quotaName || '—', it.feature, it.unit, it.qty,
        num2(prices[i]), amt, total > 0 ? pct(amt / total) : 0
      ]);
    });
    rows.push([]);
    rows.push(['合计', '', '', '', '', '', '', '', num2(total), 100]);
    return rows;
  }

  /* ---------- 导出 1：投标文件 ---------- */
  function exportBid(res) {
    var XLSX = global.XLSX;
    var wb = XLSX.utils.book_new();

    var gld = buildGldSheet(res.items, res.bid.prices, true);
    var ws1 = XLSX.utils.aoa_to_sheet(gld.rows);
    ws1['!cols'] = GLD_COLS;
    XLSX.utils.book_append_sheet(wb, ws1, '分部分项工程量清单');

    var sm = buildSummarySheet(res.items, res.bid.prices);
    var ws2 = XLSX.utils.aoa_to_sheet(sm);
    ws2['!cols'] = [{ wch: 8 }, { wch: 14 }, { wch: 34 }, { wch: 11 }, { wch: 42 }, { wch: 46 }, { wch: 8 }, { wch: 12 }, { wch: 13 }, { wch: 15 }, { wch: 9 }];
    XLSX.utils.book_append_sheet(wb, ws2, '清单汇总');

    XLSX.writeFile(wb, '投标文件_' + res.prof.label + '_' + today() + '.xlsx');
  }

  /* ---------- 导出 2：参考报价文件 ---------- */
  function exportPals(res) {
    var XLSX = global.XLSX;
    if (!res.pals.length) throw new Error('未生成参考报价文件');
    var wb = XLSX.utils.book_new();

    res.pals.forEach(function (pal, k) {
      var gld = buildGldSheet(res.items, pal.prices, true);
      var ws = XLSX.utils.aoa_to_sheet(gld.rows);
      ws['!cols'] = GLD_COLS;
      var name = '参考报价' + String(k + 1).padStart(2, '0');
      XLSX.utils.book_append_sheet(wb, ws, name);
    });

    // 附加一张参考报价汇总（各份总价一览）
    var rows = [['参考报价序号', '浮动比例(%)', '目标总价(元)', '实际总价(元)', '偏差(元)']];
    res.pals.forEach(function (pal, k) {
      rows.push([k + 1, pct(pal.offset), num2(pal.target), num2(pal.total), num2(pal.total - pal.target)]);
    });
    rows.push([]);
    rows.push(['平均', '', '', num2(res.palAvg), num2(res.palAvg - res.target)]);
    var wsx = XLSX.utils.aoa_to_sheet(rows);
    wsx['!cols'] = [{ wch: 10 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsx, '参考报价总价一览');

    XLSX.writeFile(wb, '参考报价文件_' + res.prof.label + '_' + res.pals.length + '份_' + today() + '.xlsx');
  }

  /* ---------- 导出 3：全部投标文件校对表 ---------- */
  function exportCheck(res) {
    var XLSX = global.XLSX;
    var n = res.pals.length;
    var head = ['序号', '项目名称', '定额编码', '定额名称', '投标文件单价'];
    for (var k = 1; k <= n; k++) {
      head.push('参考报价文件' + k + '单价');
      head.push('参考报价文件' + k + '与投标文件价差比例(%)');
    }
    var rows = [head];

    res.items.forEach(function (it, i) {
      var base = res.bid.prices[i];
      var line = [it.seq, it.name, it.quota || '—', it.quotaName || '—', num2(base)];
      res.pals.forEach(function (pal) {
        var p = pal.prices[i];
        line.push(num2(p));
        line.push(pct(p / base - 1));
      });
      rows.push(line);
    });

    // 汇总行：各份总价 + 相对投标总价的偏差
    rows.push([]);
    var sumLine = ['汇总', '总价(元)', '', '', num2(res.bidTotal)];
    res.pals.forEach(function (pal) {
      sumLine.push(num2(pal.total));
      sumLine.push(pct(pal.total / res.bidTotal - 1));
    });
    rows.push(sumLine);

    // 参考报价平均行：验证「全部参考报价平均值 = 投标总价」
    var avgLine = ['参考报价平均', '平均总价(元)', '', '', num2(res.palAvg), '与投标价偏差(%)', pct(res.palAvg / res.bidTotal - 1)];
    for (var a2 = 0; a2 < n; a2++) avgLine.push('', '');
    rows.push(avgLine);

    var ws = XLSX.utils.aoa_to_sheet(rows);
    var cols = [{ wch: 8 }, { wch: 34 }, { wch: 11 }, { wch: 42 }, { wch: 14 }];
    for (var j = 0; j < n; j++) cols.push({ wch: 13 }, { wch: 20 });
    ws['!cols'] = cols;

    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '全部投标文件校对表');
    XLSX.writeFile(wb, '校对表_' + res.prof.label + '_' + (n + 1) + '份_' + today() + '.xlsx');
  }

  var API = {
    assignCode12: assignCode12,
    buildGldSheet: buildGldSheet,
    buildSummarySheet: buildSummarySheet,
    exportBid: exportBid,
    exportPals: exportPals,
    exportCheck: exportCheck,
    kindOf: kindOf,
    materialOf: materialOf,
    specCell: specCell
  };
  global.BID_EXPORT = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
