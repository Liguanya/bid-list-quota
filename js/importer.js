/* ============================================================
 * AI 投标赋能平台 · Excel 清单导入
 * 目标列序（A–F）：序号 / 清单编码 / 项目名称 / 项目特征 / 计量单位 / 工程量
 * 兼容：
 *   1) 标准 A–F 六列（无表头或有表头）
 *   2) 表头不在第一行（上面有项目名称、编制说明等行）
 *   3) 表头列序被打乱 → 按表头关键字自动定位列
 *   4) 分部标题行、合计行、工程量为空/非数字的行 → 自动跳过并计数
 *   5) 项目特征里含换行 → 压成空格，避免污染 TSV
 *   6) 广联达/天津模板导出：单元格自定义格式导致格式化文本为空 → 一律取原始值
 *   7) CSV：自己按 RFC4180 解析，保住清单编码前导 0（避免被当数字吞掉）
 * ============================================================ */
(function (global) {
  'use strict';

  var HEAD_WORDS = ['清单编码', '项目编码', '项目名称', '项目特征', '计量单位', '工程量'];

  function s(v) { return v == null ? '' : String(v).trim(); }

  /* 单元格取值：直接用原始值，避免依赖单元格格式化文本（模板文件常为空串） */
  function text(v) {
    if (v == null) return '';
    if (typeof v === 'number') return String(Number(v.toFixed(6)));
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return String(v);
  }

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
      var t = clean(cells[i]).replace(/\s+/g, '');   // 「项 目 名 称」这类带空格表头
      if (!t) continue;
      if (map.code == null && /清单编码|项目编码|编码/.test(t)) { map.code = i; continue; }
      if (map.name == null && /项目名称|清单名称|名称/.test(t) && !/编码/.test(t)) { map.name = i; continue; }
      if (map.feature == null && /项目特征|特征描述/.test(t)) { map.feature = i; continue; }
      if (map.unit == null && /计量单位|单位/.test(t)) { map.unit = i; continue; }
      if (map.qty == null && /工程量|数量/.test(t)) { map.qty = i; continue; }
    }
    return (map.code != null && map.name != null && map.qty != null) ? map : null;
  }

  /* 二维数组 → 清单行 */
  function parseAoa(aoa) {
    var map = null, start = 0;
    var scan = Math.min(aoa.length, 10);
    for (var i = 0; i < scan; i++) {
      var cells = (aoa[i] || []).map(function (v) { return clean(text(v)); });
      if (isHeaderRow(cells)) {
        map = mapByHeader(cells);
        start = i + 1;
        break;
      }
    }

    var rows = [], skipped = start, maxCol = 0;   // 表头及其上方的标题/说明行同样计入「跳过」
    for (var r = start; r < aoa.length; r++) {
      var raw = (aoa[r] || []).map(function (v) { return clean(text(v)); });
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

  /* 工作表 → 清单行 */
  function parseSheet(ws) {
    var aoa = global.XLSX.utils.sheet_to_json(ws, {
      header: 1, raw: true, defval: '', blankrows: true
    });
    return parseAoa(aoa);
  }

  /* ---------- CSV ---------- */
  function decodeText(u8) {
    var txt;
    try { txt = new TextDecoder('utf-8').decode(u8); } catch (e) { txt = ''; }
    if (!txt || /\uFFFD/.test(txt)) {
      try { txt = new TextDecoder('gbk').decode(u8); } catch (e2) { /* 保持 utf-8 结果 */ }
    }
    return txt.replace(/^\uFEFF/, '');
  }

  function guessDelimiter(txt) {
    var line = txt.split(/\r?\n/).slice(0, 3).join('\n');
    var c = { ',': (line.match(/,/g) || []).length, '\t': (line.match(/\t/g) || []).length, ';': (line.match(/;/g) || []).length };
    var best = ',', n = -1;
    for (var k in c) if (c[k] > n) { n = c[k]; best = k; }
    return best;
  }

  function csvToAoa(txt) {
    var D = guessDelimiter(txt);
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < txt.length; i++) {
      var ch = txt[i];
      if (q) {
        if (ch === '"') {
          if (txt[i + 1] === '"') { cur += '"'; i++; } else { q = false; }
        } else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === D) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch === '\r') { /* 忽略 */ }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  /* 从 ArrayBuffer 解析：xlsx/xls 走 SheetJS，其余按 CSV 文本解析 */
  function fromArrayBuffer(buf) {
    if (!buf) throw new Error('文件为空');
    var u8 = new Uint8Array(buf);
    var isZip = u8[0] === 0x50 && u8[1] === 0x4B;                 // PK..  → xlsx
    var isOle = u8[0] === 0xD0 && u8[1] === 0xCF;                 // 老 xls

    if (!isZip && !isOle) {
      var txt = decodeText(u8);
      if (!txt.trim()) throw new Error('文件内容为空');
      var res0 = parseAoa(csvToAoa(txt));
      res0.sheet = 'CSV';
      res0.probe = res0.rows.slice(0, 20).map(function (r) { return r.join(''); }).join('');
      return finalize(res0);
    }

    if (!global.XLSX) throw new Error('Excel 解析组件未加载，请刷新页面重试');
    var wb;
    try {
      wb = global.XLSX.read(u8, { type: 'array' });
    } catch (e) {
      throw new Error('文件无法解析，请确认是有效的 .xlsx / .xls / .csv 文件');
    }
    var names = wb.SheetNames || [];
    if (!names.length) throw new Error('工作簿里没有工作表');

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
    return finalize(best);
  }

  function finalize(best) {
    if (!best) throw new Error('未识别到有效清单行：请确认表中含「清单编码 / 项目名称 / 工程量」三列，且工程量大于 0');
    if (best.maxCol < 3) throw new Error('表格列数不足：至少需要 A 序号、B 清单编码、C 项目名称…F 工程量 六列');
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
    parseAoa: parseAoa,
    csvToAoa: csvToAoa,
    _clean: clean
  };
})(typeof window !== 'undefined' ? window : globalThis);
