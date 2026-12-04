/* 极端压力测试：随机参数连跑 60 轮，统计通过率与失败原因 */
const D = require('../js/data.js');
const A = require('../js/algo.js');

function randRows(profKey, n) {
  const prof = D.PROFS[profKey];
  const codes = Object.keys(prof.codes);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const c = codes[Math.floor(Math.random() * codes.length)];
    const r = prof.codes[c];
    const keys = r.p ? Object.keys(r.p).filter(k => k !== 'def') : [];
    const spec = keys.length ? keys[Math.floor(Math.random() * keys.length)] : '';
    rows.push([
      String(i + 1),
      c + String(100 + i).slice(1),
      r.n + (spec ? (r.sp === 'DN' ? ' DN' + spec : ' ' + spec + (r.sp === 'T' ? 'mm' : '')) : ''),
      (spec ? '规格：' + spec + ' ' : '') + (Math.random() > 0.7 ? '材质：不锈钢 防爆' : '材质：国标'),
      r.u,
      String(A.r4(Math.random() * 800 + 0.5))
    ]);
  }
  return rows;
}

const profs = Object.keys(D.PROFS);
let pass = 0, fail = 0;
const fails = [];
const t0 = Date.now();

for (let iter = 0; iter < 60; iter++) {
  const p = profs[iter % profs.length];
  const n = 8 + Math.floor(Math.random() * 40);
  const rows = randRows(p, n);
  // 目标总价按「基准总价 × 总体系数 k」构造，贴近真实投标场景（k 0.55~2.2，极端 0.4~3.0）
  const items0 = A.parseRows(rows, D.PROFS[p]);
  let baseTotal = 0;
  items0.forEach(it => { baseTotal += it.qty * it.basePrice; });
  const kRange = Math.random() < 0.15
    ? [0.4 + Math.random() * 0.15, 2.6 + Math.random() * 0.4]
    : [0.55 + Math.random() * 1.65];
  const k = kRange.length === 1 ? kRange[0] : kRange[Math.floor(Math.random() * 2)];
  const target = Math.round(baseTotal * k / 100) * 100;
  const maxFloat = 1 + Math.floor(Math.random() * 15);
  const count = 1 + Math.floor(Math.random() * 50);

  let res;
  try {
    res = A.generate(rows, p, { target, maxFloat, count });
  } catch (e) {
    fail++; fails.push(`[${p}] 抛错 ${e.message}`); continue;
  }

  const errs = [];
  if (Math.abs(res.bidTotal - target) > 0.05) errs.push(`投标偏差${(res.bidTotal - target).toFixed(2)}`);
  if (res.pals.length && Math.abs(res.palAvg - target) > 0.05) errs.push(`均值偏差${(res.palAvg - target).toFixed(2)}`);

  let dupP = 0, dupR = 0, maxR = 0;
  for (let i = 0; i < res.items.length; i++) {
    const all = [res.bid.prices[i], ...res.pals.map(x => x.prices[i])];
    const s = new Set(all.map(v => A.r2(v).toFixed(2)));
    if (s.size < all.length) dupP++;
    const base = res.bid.prices[i];
    const rc = {};
    res.pals.forEach(x => { const k = Math.round((x.prices[i] / base - 1) * 10000); rc[k] = (rc[k] || 0) + 1; });
    rc[0] = (rc[0] || 0) + 1;
    const mx = Math.max(0, ...Object.values(rc));
    maxR = Math.max(maxR, mx);
    if (mx > 2) dupR++;
  }
  if (dupP) errs.push(`单价重复${dupP}项`);
  if (dupR) errs.push(`比例重复${dupR}项(峰值${maxR})`);

  const R = maxFloat / 100;
  res.pals.forEach((x, i) => {
    const dev = (x.total - target) / target;
    if (Math.abs(dev) > R + 0.0005) errs.push(`参考报价${i + 1}越界${(dev * 100).toFixed(2)}%`);
  });
  const ts = new Set(res.palTotals.map(v => v.toFixed(2)));
  if (ts.size < res.palTotals.length) errs.push(`参考报价总价重复${res.palTotals.length - ts.size}`);

  if (errs.length) { fail++; fails.push(`[${p}] n=${n} 目标${target} ±${maxFloat}% ×${count} → ${errs.join('; ')}`); }
  else pass++;
}

console.log(`耗时 ${Date.now() - t0}ms  通过 ${pass}/60  失败 ${fail}`);
if (fails.length) { console.log('--- 失败明细 ---'); fails.slice(0, 20).forEach(f => console.log('  ' + f)); }
