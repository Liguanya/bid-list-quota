/* ============================================================
 * AI 投标赋能平台 · Excel 清单导入
 * 目标列序（A–F）：序号 / 清单编码 / 项目名称 / 项目特征 / 计量单位 / 工程量
 * 兼容：
 *   1) 标准 A–F 六列（无表头或有表头）
 *   2) 表头不在第一行（上面有项目名称、编制说明等行）
 *   3) 表头列序被打乱 → 按表头关键字自动定位列
 *   4) 分部标题行、合计行、工程量为空/非数字的行 → 自动跳过并计数
 *   5) 项目特征里含换行 → 压成空格，避免污染 TSV
 * ============================================================ */
(function (global) {
  'use strict';

  var HEAD_WORDS = ['清单编码', '项目编码', '项目名称', '项目特征', '计量单位', '工程量'];

  function s(v) { return v == null ? '' : String(v).trim(); }

  /* 单行单元格清洗：去换行/制表符，压缩多空格 */
  function clean(t) {
    return String(t == null ? '' : t)
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /* 数字清洗：去千分位、空格、全角逗号 */
  function toNum(t) {
    var v = String(t == null ? '' : t)
      .replace(/[,，\s]/g, '')
      .replace(/[^0-9.\-]/g, '');
    var n = parseFloat(v);
    return isFinite(n) ? n : NaN;
  }

  /* 是否表头行：命中 2 个以上关键字 */
  function isHeaderRow(cells) {
    var joined = cells.join('|'), hit = 0;
    for (var i = 0; i < HEAD_WORDS.length; i++) {
      if (joined.indexOf(HEAD_WORDS[i]) >= 0) hit++;
    }
    return hit >= 2;
  }

  /* 按表头文字定位列；识别不到关键列则返回 null（退回 A–F 定位） */
  function mapByHeader(cells) {
    var map = {};
    for (var i = 0; i < cells.length; i++) {
      var t = clean(cells[i]);
      if (!t) continue;
      if (map.code == null && /清单编码|项目编码|编码/.test(t)) { map.code = i; continue; }
      if (map.name == null && /项目名称|清单名称/.test(t)) { map.name = i; continue; }
      if (map.feature == null && /项目特征|特征描述/.test(t)) { map.feature = i; continue; }
      if (map.unit == null && /计量单位|单位/.test(t)) { map.unit = i; continue; }
      if (map.qty == null && /工程量|数量/.test(t)) { map.qty = i; continue; }
    }
    return (map.code != null && map.name != null && map.qty != null) ? map : null;
  }

  /* 解析单张工作表 */
  function parseSheet(ws) {
    var aoa = global.XLSX.utils.sheet_to_json(ws, {
      header: 1, raw: false, defval: '', blankrows: true
    });

    var map = null, start = 0;
    var scan = Math.min(aoa.length, 10);
    for (var i = 0; i < scan; i++) {
      var cells = (aoa[i] || []).map(clean);
      if (isHeaderRow(cells)) {
        map = mapByHeader(cells);
        start = i + 1;
        break;
      }
    }

    // 表头及其上方的标题/编制说明行，同样计入「跳过」
    var rows = [], skipped = start, maxCol = 0;
    for (var r = start; r < aoa.length; r++) {
      var raw = (aoa[r] || []).map(clean);
      if (raw.length > maxCol) maxCol = raw.length;
      if (!raw.join('')) { skipped++; continue; }

      var seq, code, name, feature, unit, qtyRaw;
      if (map) {
        seq = clean(raw[0]);
        code = clean(raw[map.code]);
        name = clean(raw[map.name]);
        feature = clean(map.feature != null ? raw[map.feature] : '');
        unit = clean(map.unit != null ? raw[map.unit] : '');
        qtyRaw = clean(raw[map.qty]);
      } else {
        seq = clean(raw[0]); code = clean(raw[1]); name = clean(raw[2]);
        feature = clean(raw[3]); unit = clean(raw[4]); qtyRaw = clean(raw[5]);
      }

      // 合计行 / 小计行
      if (/^(合计|小计|总计|本页小计)/.test(seq) || /^(合计|小计|总计)/.test(code + name)) { skipped++; continue; }

      var qty = toNum(qtyRaw);
      if (!isFinite(qty) || qty <= 0) { skipped++; continue; }        // 分部标题行、空行、无效量
      if (!code && !name) { skipped++; continue; }                     // 无编码也无名称，跳过

      rows.push([
        seq || String(rows.length + 1),
        code, name, feature, unit, String(qty)
      ]);
    }
    return { rows: rows, skipped: skipped, maxCol: maxCol };
  }

  /* 从 ArrayBuffer 解析工作簿，取「有效行数最多」的工作表 */
  function fromArrayBuffer(buf) {
    if (!global.XLSX) throw new Error('Excel 解析组件未加载，请刷新页面重试');

    var wb;
    try {
      wb = global.XLSX.read(new Uint8Array(buf), { type: 'array' });
    } catch (e) {
      throw new Error('文件无法解析，请确认是有效的 .xlsx / .xls / .csv 文件');
    }

    var names = wb.SheetNames || [];
    if (!names.length) throw new Error('工作簿里没有工作表');

    var best = pick(wb, names);

    // CSV 常见 GBK 编码 → 出现替换字符时按 GBK 重读一次
    if (best && best.rows.length && /\uFFFD/.test(best.probe)) {
      try {
        var wb2 = global.XLSX.read(new Uint8Array(buf), { type: 'array', codepage: 936 });
        var best2 = pick(wb2, wb2.SheetNames || []);
        if (best2 && best2.rows.length && !/\uFFFD/.test(best2.probe)) best = best2;
      } catch (e2) { /* 保持原结果 */ }
    }

    if (!best) throw new Error('未识别到有效清单行：请确认表中含「清单编码 / 项目名称 / 工程量」三列，且工程量大于 0');
    if (best.maxCol < 3) throw new Error('表格列数不足：至少需要 A 序号、B 清单编码、C 项目名称…F 工程量 六列');
    return best;
  }

  function pick(wb, names) {
    var best = null;
    for (var i = 0; i < names.length; i++) {
      var ws = wb.Sheets[names[i]];
      if (!ws) continue;
      var res = parseSheet(ws);
      if (!res.rows.length) continue;
      if (!best || res.rows.length > best.rows.length) {
        res.sheet = names[i];
        res.probe = res.rows.slice(0, 20).map(function (r) { return r.join(''); }).join('');
        best = res;
      }
    }
    return best;
  }

  /* 行数组 → 文本框 TSV */
  function rowsToTsv(rows) {
    return rows.map(function (r) { return r.join('\t'); }).join('\n');
  }

  global.BID_IMPORT = {
    fromArrayBuffer: fromArrayBuffer,
    rowsToTsv: rowsToTsv,
    parseSheet: parseSheet,
    _clean: clean
  };
})(typeof window !== 'undefined' ? window : globalThis);
