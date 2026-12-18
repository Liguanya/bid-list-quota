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
  function r2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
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

  /* ---------- 广联达 15 列（原版结构：清单行 / 定额行 / 子目下设备） ---------- */
  var GLD_HEAD = ['序号', '项目名称', '类型', '材质', '型号', '规格', '截面mm2', '工程量',
    '项目编码', '类型', '名称', '项目特征', '单位', '工程量', '主材单价', '单价(平台)', '定额安装费'];
  var GLD_COLS = [{ wch: 8 }, { wch: 40 }, { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 16 }, { wch: 9 }, { wch: 9 },
    { wch: 15 }, { wch: 12 }, { wch: 44 }, { wch: 56 }, { wch: 8 }, { wch: 10 }, { wch: 12 }, { wch: 13 }, { wch: 13 }];

  function buildGldSheet(items, prices, withQuota, subsOv) {
    var rows = [GLD_HEAD.slice()];
    var total = 0, matTotal = 0, zseq = 0;

    items.forEach(function (it, i) {
      var price = r4(prices[i]);
      total += num2(it.qty * price);
      var spec = specCell(it);
      var mat = materialOf(it);
      var kind = kindOf(it);
      var sub = 0;
      var code = it.code12 || it.code;

      /* ① 清单行：第 15 列 = 主材单价（与原版一致） */
      rows.push([it.seq, it.name, kind, mat, '', spec, '', it.qty,
        code, '清单行', it.name, it.feature, it.unit, it.qty,
        it.matPrice > 0 ? num2(it.matPrice) : '', num2(price), '']);
      if (it.matPrice > 0) matTotal += it.qty * it.matPrice;

      if (!withQuota) return;

      var subs = it.subs;
      var isFb = !it.quota || it.quota === '—' || it.quota === 'A-补项' || /^A-\d+$/.test(it.quota);

      /* ② 定额行：按子目拆开（管道 = 主定额 + 沟槽管件×3 + 冲洗）
         ③ 主材行紧跟主定额（与原版一致：清单行 → 主定额 → 子目下设备 → 管件×3 → 冲洗） */
      function pushMat() {
        if (!(it.matPrice > 0)) return;
        zseq++;
        rows.push([it.seq + '.' + (++sub), '', '', '', '', '', '', '',
          'Z00741-' + String(zseq).padStart(3, '0'), '子目下设备', it.name, '',
          it.matUnit || it.unit, r4(it.qty), num2(it.matPrice), '', '']);
      }
      var sr = it.subRows || [];
      var ov = subsOv && subsOv[i] ? subsOv[i] : null;
      if (ov) {
        ov.forEach(function (x, k) {
          rows.push([it.seq + '.' + (++sub), '', '', '', '', '', '', '',
            x.code, '定额行', x.name, '', x.unit, r4(x.qty), '', '', num2(x.install || 0)]);
          if (k === 0) pushMat();
        });
      } else if (subs && subs.length) {
        subs.forEach(function (sb, k) {
          var x = sr[k] || {};
          rows.push([it.seq + '.' + (++sub), '', '', '', '', '', '', '',
            sb.code, '定额行', sb.name, '', sb.unit, r4(it.qty * (sb.factor || 0)), '', '',
            x.install ? num2(x.install) : '']);
          if (k === 0) pushMat();
        });
      } else {
        var qcode = isFb ? it.quota : String(it.quota).split('~')[0];
        rows.push([it.seq + '.' + (++sub), '', '', '', '', '', '', '',
          qcode, '定额行', it.quotaName || it.name, '', it.quotaUnit || it.unit,
          r4(it.qty * (it.quotaFactor || 1)), '', '', sr[0] && sr[0].install ? num2(sr[0].install) : '']);
        pushMat();
      }
    });

    rows.push([]);
    rows.push(['合计', '', '', '', '', '', '', '', '', '', '', '', '', '', num2(matTotal), num2(total), '']);
    return { rows: rows, total: num2(total), matTotal: num2(matTotal) };
  }

  /* ---------- 广联达原生导入表（锁定综合单价=是，导入后综合合价 = 目标总价） ---------- */
  var GLDN_HEAD = ['编码', '类别', '名称', '锁定综合单价', '规格型号', '单位', '工程量',
    '单价', '合价', '综合单价', '综合合价', '单价构成文件', '取费专业', '备注'];
  var GLDN_COLS = [{ wch: 15 }, { wch: 6 }, { wch: 42 }, { wch: 12 }, { wch: 14 }, { wch: 8 }, { wch: 12 },
    { wch: 11 }, { wch: 14 }, { wch: 11 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 20 }];

  function buildGldNativeSheet(items, prices, profLabel, kIn, subsOv) {
    var rows = [GLDN_HEAD.slice()], total = 0, zseq = 0;
    var feeProf = /消防|给排水|暖通|电气|智能/.test(profLabel || '') ? '安装工程' : '建筑工程';
    /* 总体系数 k = 输入总价 ÷ 基准总价：定额安装费同比例放大，保证导入后合价 = 目标总价 */
    var k = kIn > 0 ? kIn : 1;
    var note = '定额安装费已按单价比例同比例调整（总体系数约 ' + k.toFixed(4) + '）';
    items.forEach(function (it, i) {
      var price = r4(prices[i]);
      var amt = num2(it.qty * price);
      total += amt;
      var isFb = !it.quota || it.quota === 'A-补项' || /^A-\d+$/.test(it.quota);
      /* 清单行：综合单价填投标单价并锁定，合价由定额行汇总（同比例放大后与投标单价一致） */
      rows.push([it.code12 || it.code, '项', it.name, '是', it.spec || '', it.unit, it.qty,
        '', '', num2(price), '', '', feeProf, note]);
      var sr = it.subRows || [];
      var matTot = it.matPrice > 0 ? it.qty * it.matPrice : 0;
      var ov = subsOv && subsOv[i] ? subsOv[i] : null;
      /* 逐项比例：投标单价 ÷ 基准单价（含配平尾差），保证 Σ定额合价 = 量×投标单价。
         陪标换了定额时基准单价按该份自己的定额组合重算。 */
      var baseI = it.basePrice;
      if (ov) {
        var insOv = 0;
        for (var oi = 0; oi < ov.length; oi++) insOv += (ov[oi].install || 0);
        baseI = it.qty > 0 ? r4((insOv + matTot) / it.qty) : it.matPrice;
      }
      var sc = baseI > 0 ? price / baseI : k;
      var qRows = [];
      function quotaRow(code, name, unit, q, install, withMat) {
        if (!(q > 0)) return;
        var pu = r4((install + (withMat ? matTot : 0)) / q * sc);
        var row = [code, '定', name, '', '', unit, r4(q), pu, num2(pu * q), '', '', '', '', ''];
        rows.push(row); qRows.push(row);
      }
      /* 逐项配平：四舍五入会让 Σ定额合价 与 量×投标单价 差几分钱，
         把尾差补到工程量最大的定额行的「合价」上（单价仍保持 4 位小数） */
      function balanceItem(amt) {
        if (!qRows.length) return;
        var s = 0, big = qRows[0];
        for (var z = 0; z < qRows.length; z++) {
          s += Number(qRows[z][8] || 0);
          if (Number(qRows[z][6]) > Number(big[6])) big = qRows[z];
        }
        var diff = num2(amt - s);
        if (Math.abs(diff) >= 0.01) big[8] = num2(Number(big[8] || 0) + diff);
      }
      if (ov) {
        ov.forEach(function (x, kk) {
          quotaRow(x.code, x.name, x.unit, r4(x.qty), x.install || 0, kk === 0);
          if (kk === 0 && it.matPrice > 0) {
            zseq++;
            rows.push(['Z00741-' + String(zseq).padStart(3, '0'), '主', it.matName || it.name, '', '',
              it.matUnit || it.unit, it.qty, num2(it.matPrice), num2(it.qty * it.matPrice), '', '', '', '', '']);
          }
        });
      } else if (!it.subs || !it.subs.length) {
        var qc = isFb ? it.quota : String(it.quota).split('~')[0];
        quotaRow(qc, it.quotaName || it.name, it.quotaUnit || it.unit, r4(it.qty * (it.quotaFactor || 1)),
          sr[0] ? sr[0].install : 0, true);
        if (it.matPrice > 0) {
          zseq++;
          rows.push(['Z00741-' + String(zseq).padStart(3, '0'), '主', it.matName || it.name, '', '',
            it.matUnit || it.unit, it.qty, num2(it.matPrice), num2(it.qty * it.matPrice), '', '', '', '', '']);
        }
      } else {
        it.subs.forEach(function (sb, kk) {
          var x = sr[kk] || {};
          quotaRow(sb.code, sb.name, sb.unit, r4(it.qty * (sb.factor || 0)), x.install || 0, kk === 0);
          if (kk === 0 && it.matPrice > 0) {
            zseq++;
            rows.push(['Z00741-' + String(zseq).padStart(3, '0'), '主', it.matName || it.name, '', '',
              it.matUnit || it.unit, it.qty, num2(it.matPrice), num2(it.qty * it.matPrice), '', '', '', '', '']);
          }
        });
      }
      balanceItem(amt);
    });
    rows.push(['合计', '', '', '', '', '', '', '', num2(total), '', '', '', '', '']);
    return { rows: rows, total: num2(total) };
  }

  /* ---------- 清单汇总（8 列） ---------- */
  function buildSummarySheet(items, prices, subsOv) {
    var head = ['序号', '项目编码', '项目名称', '定额编码', '定额名称', '项目特征', '计量单位', '工程量',
      '主材/设备费(元)', '定额安装费(元)', '单价(元)', '合价(元)', '占比(%)'];
    var rows = [head];
    var total = 0;
    items.forEach(function (it, i) { total += num2(it.qty * prices[i]); });
    items.forEach(function (it, i) {
      var amt = num2(it.qty * prices[i]);
      var sr = (subsOv && subsOv[i] && subsOv[i].length) ? subsOv[i] : (it.subRows || []);
      var codes = sr.length ? sr.map(function (x) { return x.code; }).join(' ＋ ') : (it.quota || '—');
      var names = sr.length ? sr.map(function (x) { return x.name; }).join(' ＋ ') : (it.quotaName || '—');
      var ins = 0;
      sr.forEach(function (x) { ins += (x.install || 0); });
      if (!sr.length) ins = it.insTotal || 0;
      rows.push([
        it.seq, it.code12 || it.code, it.name, codes, names, it.feature, it.unit, it.qty,
        it.matPrice > 0 ? num2(it.matPrice) : 0, num2(ins), num2(prices[i]), amt,
        total > 0 ? pct(amt / total) : 0
      ]);
    });
    rows.push([]);
    rows.push(['合计', '', '', '', '', '', '', '', '', '', '', num2(total), 100]);
    return rows;
  }

  /* ---------- 建经格式（清单定额报价表，8 列） ----------
   * 格式取自既有建经导出真值：
   *   表头 序号 / 清单编码 / 项目名称 / 定额编码 / 定额名称 / 主材价格 / 数量 / 项目特征
   *   清单行放主定额编码与名称；附加定额行序号、清单编码、项目名称留空，
   *   定额名称后带「（数量X 单位）」；末尾空行 + 合计行，合计金额放第 6 列。
   *   概算模式（mode=gs）删除「清单编码」「项目特征」两列，共 6 列。
   * 主材不单列：本平台单价为「定额安装费 + 主材设备费」的清单综合单价，
   *   单列主材行会让建经重复计取主材，导致总价翻倍，故第 6 列留空。
   * ------------------------------------------------------------ */
  var JJ_COLS = [{ wch: 8 }, { wch: 14 }, { wch: 42 }, { wch: 10 }, { wch: 40 }, { wch: 12 }, { wch: 8 }, { wch: 66 }];
  var JJ_COLS_GS = [{ wch: 8 }, { wch: 42 }, { wch: 10 }, { wch: 40 }, { wch: 12 }, { wch: 8 }];

  function buildJjSheet(items, prices, opt) {
    opt = opt || {};
    var gs = !!opt.gs;
    var subsOverride = opt.subs || null;
    var head = gs
      ? ['序号', '项目名称', '定额编码', '定额名称', '主材价格', '数量']
      : ['序号', '清单编码', '项目名称', '定额编码', '定额名称', '主材价格', '数量', '项目特征'];
    var rows = [head], total = 0;

    items.forEach(function (it, i) {
      var price = r4(prices[i] || 0);
      total += num2(it.qty * price);
      var code = it.code12 || it.code;
      var subs = (subsOverride && subsOverride[i]) ? subsOverride[i] : (it.subRows || []);
      // 主定额 = 第一条非管件子目；其余作附加定额行
      var mainIdx = -1;
      for (var k = 0; k < subs.length; k++) {
        if (subs[k].kind !== 'fitting') { mainIdx = k; break; }
      }
      if (mainIdx < 0) mainIdx = 0;
      var main = subs[mainIdx] || {};
      if (gs) {
        rows.push([i + 1, it.name, main.code || '', main.name || '', num2(price), r4(it.qty)]);
      } else {
        rows.push([i + 1, code, it.name, main.code || '', main.name || '', num2(price), r4(it.qty), it.feature || '']);
      }
      subs.forEach(function (sb, k) {
        if (k === mainIdx) return;
        if (!(sb.qty > 0)) return;                 // 管件等按 0 计列的子目不输出空行
        var label = (sb.name || '') + '（数量' + r4(sb.qty) + ' ' + (sb.unit || '') + '）';
        if (gs) {
          rows.push(['', '', sb.code, label, '', r4(sb.qty)]);
        } else {
          rows.push(['', '', '', sb.code, label, '', r4(sb.qty), '']);
        }
      });
    });

    rows.push([]);
    if (gs) {
      rows.push(['合计', '', '', '', num2(total), '']);
    } else {
      rows.push(['合计', '', '', '', '', num2(total), '', '']);
    }
    return { rows: rows, total: num2(total), cols: gs ? JJ_COLS_GS : JJ_COLS };
  }

  /* ---------- 导出 1：投标文件 ---------- */
  /* fmt：gld（广联达，默认）｜jj（建经科技）——与概预算各专业站两选一致 */
  /* ============================================================
   * 主标导出：严格按概预算各专业站（plumbing/fire/electric…）的两种表式
   *   广联达  —— 15 列「清单定额报价表」：清单行 → 定额行 → 子目下设备(主材) → 附加定额行
   *   建经科技 —— 8 列「清单定额报价表」：清单行（定额编码/定额名称/主材价格/数量/项目特征）
   * 两种表式都是「主材单价」口径，综合单价由软件按 定额安装费 + 主材单价 自行合计，
   * 与主标板块的自然计价（k=1）完全一致。
   * ============================================================ */
  function pad3(n) { return ('00' + n).slice(-3); }

  /* 清单编码补足 12 位：9 位标准码追加三位顺序号，同码 001/002 递增；已 12 位原样输出 */
  function code12Of(it, seqMap) {
    var c = String(it.code || '').trim();
    if (!c) return '';
    if (c.length >= 12) return c;
    var base = c.length < 9 ? c + new Array(10 - c.length).join('0') : c.slice(0, 9);
    seqMap[base] = (seqMap[base] || 0) + 1;
    return base + pad3(seqMap[base]);
  }

  function gldKindOf(it) {
    var s = String(it.name || '') + ' ' + String(it.feature || '');
    if (/喷头|消火栓|报警阀|水流指示器|水泵接合器|灭火|水炮|末端试水/.test(s)) return '消防';
    if (/阀/.test(s)) return '阀门';
    if (/洗脸盆|大便器|小便器|浴缸|淋浴|洗涤盆|化验盆|水龙头|地漏|扫除口|雨水斗|热水器|开水炉|饮水器|隔油|烘手器|净身盆/.test(s)) return '洁具';
    if (/支架|吊架|托架/.test(s)) return '管道支架';
    if (/保温|绝热|橡塑|玻璃棉/.test(s)) return '保温';
    if (/套管/.test(s)) return '套管';
    if (/刷油|防腐|除锈/.test(s)) return '刷油防腐';
    if (/调试|试验|冲洗|消毒|试压/.test(s)) return '系统调试';
    return '管道';
  }

  function gldMatOf(it) {
    var s = String(it.name || '') + ' ' + String(it.matName || '') + ' ' + String(it.feature || '');
    if (/球墨铸铁/.test(s)) return '球墨铸铁';
    if (/铸铁/.test(s)) return '铸铁';
    if (/不锈钢/.test(s)) return '不锈钢';
    if (/铜管|紫铜/.test(s)) return '铜';
    if (/钢塑|铝塑|衬塑|钢骨架/.test(s)) return '复合管';
    if (/PP-?R|聚丙烯/.test(s)) return 'PP-R';
    if (/PVC-U|UPVC|硬聚氯乙烯/.test(s)) return 'PVC-U';
    if (/PE管|聚乙烯/.test(s)) return 'PE';
    if (/塑料/.test(s)) return '塑料';
    if (/镀锌/.test(s)) return '镀锌钢管';
    if (/无缝/.test(s)) return '无缝钢管';
    if (/焊接钢管|普通钢管|碳钢/.test(s)) return '焊接钢管';
    if (/陶瓷/.test(s)) return '陶瓷';
    return '';
  }

  /* 规格：管道按 De/DN + 公称直径；阀门/洁具按 DN 或「成套」 */
  function gldSpecOf(it) {
    var txt = String(it.matName || '') + ' ' + String(it.name || '') + ' ' + String(it.feature || '');
    var m = txt.match(/(?:De|DE|de|φ|Φ)\s*[-－]?\s*(\d{1,4})/);
    var pfx = 'De';
    if (!m) { m = txt.match(/(?:DN|ＤＮ|dn)\s*[-－]?\s*(\d{1,4})/); pfx = 'DN'; }
    if (!m) { m = txt.match(/(\d{2,4})\s*(?:mm|毫米)/i); pfx = 'DN'; }
    if (m) return pfx + m[1];
    if (/阀|盆|器|斗|口|器具|龙头/.test(String(it.name || ''))) return '成套';
    return '—';
  }

  function mainQuotaOf(it) {
    var subs = (it.subRows || []).slice();
    var mi = -1;
    for (var i = 0; i < subs.length; i++) {
      if (it.quota && subs[i].code === it.quota) { mi = i; break; }
      if (mi < 0 && subs[i].kind === 'main') mi = i;
    }
    if (mi >= 0) return { main: subs.splice(mi, 1)[0], rest: subs };
    if (it.quota) {
      return {
        main: { code: it.quota, name: it.quotaName || it.name, unit: it.quotaUnit || it.unit,
          qty: r4(it.qty / (it.quotaFactor || 1)) },
        rest: subs
      };
    }
    return { main: null, rest: subs };
  }

  /* ---------- 主标：广联达 15 列 ---------- */
  function exportBidGld(res) {
    var XLSX = global.XLSX;
    var data = res.items || [];
    var seqMap = {}, zIdx = 0, total = 0;
    var wsData = [['序号', '项目名称', '类型', '材质', '型号', '规格', '截面mm2', '工程量',
      '项目编码', '类型', '名称', '项目特征', '单位', '工程量', '主材单价']];

    data.forEach(function (it) {
      var code12 = code12Of(it, seqMap);
      var qty = it.qty;
      var matP = (it.matPrice > 0) ? r2(it.matPrice) : '';
      if (it.matPrice > 0) total += it.matPrice * qty;

      wsData.push([it.seq, it.name, gldKindOf(it), gldMatOf(it), '', gldSpecOf(it), '', qty,
        code12, '清单行', it.name, it.feature || '', it.unit, qty, matP]);

      var q = mainQuotaOf(it);
      var sub = 0;
      if (q.main) {
        wsData.push([it.seq + '.' + (++sub), '', '', '', '', '', '', '',
          q.main.code, '定额行', q.main.name, '', q.main.unit || it.unit, r4(q.main.qty), '']);
      }
      if (matP !== '') {
        zIdx++;
        wsData.push([it.seq + '.' + (++sub), '', '', '', '', '', '', '',
          'Z00741-' + pad3(zIdx), '子目下设备', it.matName || it.name, '', it.matUnit || it.unit, qty, matP]);
      }
      q.rest.forEach(function (x) {
        wsData.push([it.seq + '.' + (++sub), '', '', '', '', '', '', '',
          x.code, '定额行', x.name, '', x.unit || it.unit, r4(x.qty), '']);
      });
    });

    wsData.push([]);
    wsData.push(['合计', '', '', '', '', '', '', '', '', '', '', '', '', '', r2(total)]);

    var ws = XLSX.utils.aoa_to_sheet(wsData);
    ws['!cols'] = [{ wch: 8 }, { wch: 40 }, { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 16 }, { wch: 9 }, { wch: 9 },
      { wch: 13 }, { wch: 10 }, { wch: 40 }, { wch: 56 }, { wch: 6 }, { wch: 9 }, { wch: 12 }];
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '清单定额报价表');
    XLSX.writeFile(wb, '清单定额报价表_广联达_' + today() + '.xlsx');
  }

  /* ---------- 主标：建经科技 8 列 ---------- */
  function exportBidJj(res) {
    var XLSX = global.XLSX;
    var data = res.items || [];
    var seqMap = {}, total = 0;
    var wsData = [['序号', '清单编码', '项目名称', '定额编码', '定额名称', '主材价格', '数量', '项目特征']];

    data.forEach(function (it) {
      var code12 = code12Of(it, seqMap);
      var matP = (it.matPrice > 0) ? r2(it.matPrice) : '';
      if (it.matPrice > 0) total += it.matPrice * it.qty;

      var q = mainQuotaOf(it);
      wsData.push([it.seq, code12, it.name,
        q.main ? q.main.code : '', q.main ? q.main.name : '',
        matP, it.qty, it.feature || '']);

      q.rest.forEach(function (x) {
        wsData.push(['', '', '', x.code,
          x.name + '（数量' + r4(x.qty) + ' ' + (x.unit || it.unit) + '）', '', '', '']);
      });
    });

    wsData.push([]);
    wsData.push(['合计', '', '', '', '', r2(total), '', '']);

    var ws = XLSX.utils.aoa_to_sheet(wsData);
    ws['!cols'] = [{ wch: 8 }, { wch: 14 }, { wch: 42 }, { wch: 10 }, { wch: 40 }, { wch: 12 }, { wch: 8 }, { wch: 66 }];
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '清单定额报价表');
    XLSX.writeFile(wb, '清单定额报价表_建经_' + today() + '.xlsx');
  }

  /* 导出主标：fmt = 'gld'（广联达）| 'jj'（建经科技），与概预算站两选一致 */
  function exportBid(res, fmt) {
    if (fmt === 'jj') return exportBidJj(res);
    return exportBidGld(res);
  }

  /* ---------- 导出 2：参考报价文件 ---------- */
  function exportPals(res) {
    var XLSX = global.XLSX;
    if (!res.pals.length) throw new Error('未生成参考报价文件');
    var wb = XLSX.utils.book_new();

    res.pals.forEach(function (pal, k) {
      var nat = buildGldNativeSheet(res.items, pal.prices, res.prof.label, pal.k || res.bid.k,
        pal.plan && pal.plan.subs);
      var wsn = XLSX.utils.aoa_to_sheet(nat.rows);
      wsn['!cols'] = GLDN_COLS;
      XLSX.utils.book_append_sheet(wb, wsn, '广联达导入' + String(k + 1).padStart(2, '0'));
      var gld = buildGldSheet(res.items, pal.prices, true, pal.plan && pal.plan.subs);
      var ws = XLSX.utils.aoa_to_sheet(gld.rows);
      ws['!cols'] = GLD_COLS;
      var name = '参考报价' + String(k + 1).padStart(2, '0');
      XLSX.utils.book_append_sheet(wb, ws, name);

      // 建经格式：使用该份陪标自己的定额方案（换过定额/调过差）
      var jj = buildJjSheet(res.items, pal.prices, { subs: pal.plan && pal.plan.subs });
      var wsj = XLSX.utils.aoa_to_sheet(jj.rows);
      wsj['!cols'] = jj.cols;
      XLSX.utils.book_append_sheet(wb, wsj, '建经' + String(k + 1).padStart(2, '0'));

      // 核算表：清单汇总（保持与主标一致的表式），陪标换过定额时按该份方案重算安装费
      var sm = buildSummarySheet(res.items, pal.prices, pal.plan && pal.plan.subs);
      var wss = XLSX.utils.aoa_to_sheet(sm);
      wss['!cols'] = [{ wch: 8 }, { wch: 14 }, { wch: 34 }, { wch: 11 }, { wch: 42 }, { wch: 46 },
        { wch: 8 }, { wch: 12 }, { wch: 13 }, { wch: 15 }, { wch: 9 }];
      XLSX.utils.book_append_sheet(wb, wss, '汇总' + String(k + 1).padStart(2, '0'));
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
    buildGldNativeSheet: buildGldNativeSheet,
    buildSummarySheet: buildSummarySheet,
    buildJjSheet: buildJjSheet,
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
