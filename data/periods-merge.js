/* ============================================================
 * 天津造价信息 2026年1-10期 合并（data/periods-2026.js）
 * 作用：把官方期刊提取的管材/管件价格按期并入 PIPE_PRICE_PERIODS
 * 口径：除税价；钢管由吨价按 GB/T3091 理论重量折算元/m
 * 2026-12-11 修正：排水铸铁管 / PP-R 源数据口径不符，不并入（详见文件内注释）；镀锌钢管按焊接钢管×1.26 折算
 * 2026-12-21 修正：按用户指示恢复并入排水铸铁管、PP-R（信息价计取）；镀锌钢管有官方期价时直接用官方值
 * ============================================================ */
(function () {
  var T = (typeof window !== 'undefined' && window.TJ_PERIODS_2026) || [];
  var P = (typeof window !== 'undefined' && window.PIPE_PRICE_PERIODS) || [];
  if (!T.length || !P.length) return;
  function cp(o) { return JSON.parse(JSON.stringify(o)); }
  var tpl = cp(P[0]);   // 模板快照：避免首个信息价期写入后污染后续期
  function mg(dst, src) {
    if (!dst || !src) return 0;
    var n = 0;
    Object.keys(src).forEach(function (k) {
      var v = src[k];
      if (typeof v === 'number' && v > 0) { dst[k] = v; n++; }
    });
    return n;
  }
  function path(o, ks) {
    for (var i = 0; i < ks.length; i++) { if (!o) return null; o = o[ks[i]]; }
    return o;
  }
  /* 镀锌钢管折算基值与钢材期价指数（详见下方 galv 合并处注释） */
  var GALV_K = 1.26, baseWeld = null, baseIdx = 0;
  T.forEach(function (p) { if (p.weld && Object.keys(p.weld).length >= 5) baseWeld = p.weld; });
  var baseBridge = null;
  T.forEach(function (p) { if (p.period === '2026-10') baseBridge = p.bridge || {}; });
  /* 桥架期价指数：优先 100x75；缺该档的期按基期 100x100 / 100x50 的比值换算到同一口径，避免口径跳变 */
  function idxOf(p) {
    var b = (p && p.bridge) || {}, bb = baseBridge || {};
    if (b['100x75']) return b['100x75'];
    if (b['100x100'] && bb['100x100'] && bb['100x75']) return b['100x100'] * (bb['100x75'] / bb['100x100']);
    if (b['100x50'] && bb['100x50'] && bb['100x75']) return b['100x50'] * (bb['100x75'] / bb['100x50']);
    return 0;
  }
  T.forEach(function (p) { if (p.period === '2026-10') baseIdx = idxOf(p); });
  if (!baseIdx) { for (var bi = 0; bi < T.length; bi++) { if (idxOf(T[bi])) { baseIdx = idxOf(T[bi]); break; } } }
  T.forEach(function (p) {
    var exist = null;
    for (var i = 0; i < P.length; i++) if (P[i].period === p.period) exist = P[i];
    var o = exist || cp(tpl);
    o.period = p.period;
    o.releaseLabel = p.label;
    o.source = 'tj-info';
    var n = 0;
    /* 目标表有、源表无的规格（如 PVC-U 排水 De110）：按相邻两档线性插值，
     使该档同样随期号变化；插值档也计入 infoDns（值源自官方期刊）。 */
  function fillGaps(dst, src, node) {
    if (!dst || !src) return 0;
    var ks = Object.keys(src).map(Number).filter(function (x) { return !isNaN(x); }).sort(function (a, b) { return a - b; });
    if (ks.length < 2) return 0;
    var n = 0;
    Object.keys(dst).forEach(function (k) {
      var dn = Number(k);
      if (isNaN(dn) || typeof src[k] === 'number') return;
      if (dn < ks[0] || dn > ks[ks.length - 1]) return;
      var lo = ks[0], hi = ks[ks.length - 1], i;
      for (i = 0; i < ks.length - 1; i++) if (dn >= ks[i] && dn <= ks[i + 1]) { lo = ks[i]; hi = ks[i + 1]; break; }
      if (lo === hi) return;
      var v = src[lo] + (src[hi] - src[lo]) * (dn - lo) / (hi - lo);
      if (v > 0) {
        dst[k] = Math.round(v * 100) / 100;
        n++;
        if (node) { node.infoDns = node.infoDns || []; if (node.infoDns.indexOf(dn) < 0) node.infoDns.push(dn); }
      }
    });
    return n;
  }
  function markInfo(node, src) {
      if (!node || !src) return;
      node.infoDns = Object.keys(src).map(Number).filter(function (x) { return !isNaN(x); });
    }
    n += mg(path(o, ['castIron', 'water', 'price']), p.castWater);
    markInfo(path(o, ['castIron', 'water']), p.castWater);
    n += fillGaps(path(o, ['castIron', 'water', 'price']), p.castWater, path(o, ['castIron', 'water']));
    /* 排水铸铁管：2026-12-21 按用户指示恢复并入 11 期数据（DN75/100/150 = 11.39/13.12/21.11 元/m）。
       注意：期刊该行单位栏 OCR 为「个」，推测为单根短管或管件价而非每米价，与平台市场价
       （46/62/105 元/m，与 1688 天津现货、国标 W 型柔性铸铁排水管报价一致）差 4~5 倍。
       已按用户指示并入，主标报价会明显走低，如与实际不符请人工复核。 */
    n += mg(path(o, ['castIron', 'drain', 'price']), p.castDrain);
    markInfo(path(o, ['castIron', 'drain']), p.castDrain);
    n += fillGaps(path(o, ['castIron', 'drain', 'price']), p.castDrain, path(o, ['castIron', 'drain']));
    n += mg(path(o, ['welded', 'price']), p.weld);
    markInfo(path(o, ['welded']), p.weld);
    n += fillGaps(path(o, ['welded', 'price']), p.weld, path(o, ['welded']));
    /* 镀锌钢管：期刊「市场价格」栏未单列镀锌钢管，仅 2026-10 期收录了焊接钢管吨价 →
       以该期焊接钢管 ×1.26（GB/T3091 内外壁热浸镀锌加价系数，与平台 galv/weld 各档比值 1.24~1.31 一致）
       为基值；其余期按电缆桥架 100x75（镀锌钢板制品，10 期连续有价）的期价指数缩放，
       使镀锌钢管随期号变化（2026 年镀锌钢材行情平稳，幅度约 ±3%）。 */
    if (p.galv && Object.keys(p.galv).length >= 5) {
      /* 2026-12-21：该期期刊「市场价格」栏已直接列出镀锌钢管，用官方值 */
      n += mg(path(o, ['galv', 'price']), p.galv);
      markInfo(path(o, ['galv']), p.galv);
      n += fillGaps(path(o, ['galv', 'price']), p.galv, path(o, ['galv']));
    } else if (baseWeld) {
      var sc = (baseIdx && idxOf(p)) ? idxOf(p) / baseIdx : 1;
      var gz = {};
      Object.keys(baseWeld).forEach(function (k) {
        var wv = baseWeld[k];
        if (typeof wv === 'number' && wv > 0) gz[k] = Math.round(wv * GALV_K * sc * 100) / 100;
      });
      n += mg(path(o, ['galv', 'price']), gz);
      markInfo(path(o, ['galv']), gz);
      n += fillGaps(path(o, ['galv', 'price']), gz, path(o, ['galv']));
    }
    /* PP-R：2026-12-21 按用户指示并入信息价计取（11 期期刊为 PN1.6MPa 口径，De110=171.65 元/m）。
       平台基准为 S3.2 冷热水通用（De110=118），期刊口径壁厚更大、单价高约 45%，
       已按用户指示并入，主标报价会走高，如与实际不符请人工复核。 */
    n += mg(path(o, ['plastic', 'ppr', 'price']), p.ppr);
    markInfo(path(o, ['plastic', 'ppr']), p.ppr);
    n += fillGaps(path(o, ['plastic', 'ppr', 'price']), p.ppr, path(o, ['plastic', 'ppr']));
    n += mg(path(o, ['plastic', 'pe', 'price']), p.pe);
    markInfo(path(o, ['plastic', 'pe']), p.pe);
    n += fillGaps(path(o, ['plastic', 'pe', 'price']), p.pe, path(o, ['plastic', 'pe']));
    n += mg(path(o, ['plastic', 'pvcDrain', 'price']), p.pvcDrain);
    markInfo(path(o, ['plastic', 'pvcDrain']), p.pvcDrain);
    n += fillGaps(path(o, ['plastic', 'pvcDrain', 'price']), p.pvcDrain, path(o, ['plastic', 'pvcDrain']));
    n += mg(path(o, ['composite', 'alplastic', 'price']), p.composite);
    markInfo(path(o, ['composite', 'alplastic']), p.composite);
    n += fillGaps(path(o, ['composite', 'alplastic', 'price']), p.composite, path(o, ['composite', 'alplastic']));
    o.infoCount = n;
    if (!exist) P.push(o);
  });
  function pk(s) { var a = String(s || '').split('-'); return (parseInt(a[0], 10) || 0) * 100 + (parseInt(a[1], 10) || 0); }
  P.sort(function (a, b) { return pk(b.period) - pk(a.period); });
})();
