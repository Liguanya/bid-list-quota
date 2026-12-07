/* 算法压力测试：在 Node 下直接跑，验证核心约束 */
const path = require('path');
global.window = global;
const D = require('../js/data.js');
require('../js/rules.js');
const A = require('../js/algo.js');

function mkRows(profKey, n) {
  const prof = D.PROFS[profKey];
  const codes = Object.keys(prof.codes);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const c = codes[i % codes.length];
    const r = prof.codes[c];
    const spec = r.sp && r.p ? Object.keys(r.p).filter(k => k !== 'def')[0] : '';
    rows.push([
      String(i + 1),
      c + '001',
      r.n + (spec ? ' DN' + spec : ''),
      '材质：国标 连接方式：法兰连接 ' + (spec ? '规格：DN' + spec : ''),
      r.u,
      String(Math.round(10 + Math.random() * 490))
    ]);
  }
  return rows;
}

function verify(profKey, target, maxFloat, count, n) {
  const rows = mkRows(profKey, n);
  const t0 = Date.now();
  const res = A.generate(rows, profKey, { target, maxFloat, count });
  const ms = Date.now() - t0;

  const errs = [];

  // 1. 投标总价 = 目标
  if (Math.abs(res.bidTotal - target) > 0.011) {
    errs.push(`投标总价偏差 ${(res.bidTotal - target).toFixed(4)}`);
  }

  // 2. 参考报价平均值 = 目标
  if (res.pals.length && Math.abs(res.palAvg - target) > 0.02) {
    errs.push(`参考报价均值偏差 ${(res.palAvg - target).toFixed(4)}`);
  }

  // 3. 每项单价两两不同
  let dupPrice = 0, dupRatio = 0, maxRatioDup = 0;
  for (let i = 0; i < res.items.length; i++) {
    const all = [res.bid.prices[i], ...res.pals.map(p => p.prices[i])];
    const s = new Set(all.map(v => A.r2(v).toFixed(2)));
    if (s.size < all.length) dupPrice++;

    const base = res.bid.prices[i];
    const rc = {};
    res.pals.forEach(p => {
      const k = Math.round((p.prices[i] / base - 1) * 10000);
      rc[k] = (rc[k] || 0) + 1;
    });
    const mx = Math.max(0, ...Object.values(rc));
    maxRatioDup = Math.max(maxRatioDup, mx);
    if (mx > 2) dupRatio++;
  }
  if (dupPrice) errs.push(`单价重复项 ${dupPrice}`);
  if (dupRatio) errs.push(`比例重复>2 项数 ${dupRatio}（最大重复 ${maxRatioDup}）`);

  // 4. 每份参考报价总价在浮动区间内
  const R = maxFloat / 100;
  res.pals.forEach((p, i) => {
    const dev = (p.total - target) / target;
    if (Math.abs(dev) > R + 0.0002) errs.push(`参考报价${i + 1} 浮动 ${(dev * 100).toFixed(3)}% 越界`);
  });

  // 5. 参考报价之间总价互不相同
  const ts = new Set(res.palTotals.map(v => v.toFixed(2)));
  if (ts.size < res.palTotals.length) errs.push(`参考报价总价有重复 ${res.palTotals.length - ts.size} 个`);

  // 6. 无负单价
  const neg = res.items.filter((it, i) => res.bid.prices[i] <= 0).length;
  if (neg) errs.push(`负单价项 ${neg}`);

  return { profKey, ms, errs, res };
}

const cases = [
  ['water', 1200000, 5, 30, 24],
  ['water', 860000, 3, 50, 18],
  ['hvac', 3600000, 8, 20, 26],
  ['elec', 5800000, 6, 30, 30],
  ['fire', 920000, 4, 10, 15],
  ['intell', 2400000, 7, 40, 22],
  ['build', 12800000, 10, 30, 28],
  ['struct', 9800000, 5, 1, 20]
];

let allOk = true;
console.log('='.repeat(78));
for (const [p, t, f, c, n] of cases) {
  const r = verify(p, t, f, c, n);
  const flag = r.errs.length ? '✗' : '✓';
  if (r.errs.length) allOk = false;
  console.log(
    `${flag} ${p.padEnd(7)} 目标 ${(t / 10000).toFixed(0)}万 浮动±${f}% 参考报价${String(c).padStart(2)}份 清单${String(n).padStart(2)}项 ` +
    `| ${String(r.ms).padStart(4)}ms 投标 ${r.res.bidTotal.toFixed(2)} 均值 ${r.res.palAvg.toFixed(2)} ` +
    `| 兜底${r.res.stats.fallback} 修复${r.res.check.fixed}`
  );
  r.errs.forEach(e => console.log('    ! ' + e));
}
console.log('='.repeat(78));
console.log(allOk ? '全部通过 ✅' : '存在问题 ❌');
