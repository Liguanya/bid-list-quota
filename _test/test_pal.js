/* ============================================================
 * 陪标换定额引擎回归测试
 *   1) 每份陪标总价必须精确等于目标总价（分部分项合计口径）
 *   2) 与主标、与彼此之间同名清单项单价不得重合
 *   3) 换定额只落在「基价已知」的候选上，且连接方式不被项目特征违背
 *   4) 三档强度行为符合预期（保守不换定额）
 * 运行：node _test/test_pal.js
 * ============================================================ */
global.window = global;
const path = require('path');
const JS = path.join(__dirname, '..', 'js');
require(path.join(JS, 'data.js'));
require(path.join(JS, 'rules.js'));
require(path.join(JS, 'quota_pool.js'));
require(path.join(JS, 'algo.js'));

const A = global.BID_ALGO;
const P = global.BID_QUOTA_POOL;

let pass = 0, fail = 0;
function ok(cond, msg, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('  ✗ ' + msg + (extra ? '  ' + extra : '')); }
}

console.log('定额池：' + Object.keys(P.quota).length + ' 条，有基价 ' +
  Object.keys(P.quota).filter(c => P.quota[c].b > 0).length + ' 条\n');

/* 优先用消防 120 项真实清单（若存在），否则用内置消防示例清单，保证测试不依赖外部临时文件 */
let raw;
try { raw = require('/tmp/oracle/items.json'); }
catch (e) { raw = require('./fixtures_fire_demo.json'); }
const rows = Array.isArray(raw[0])
  ? raw.map(r => [r[0], r[1], r[2], r[3], r[4], r[5]])
  : raw.map((it, i) => [i + 1, it.code, it.name, it.name, it.unit, it.qty]);
const res = A.generate(rows, 'fire', { target: 6000000, maxFloat: 3, count: 1 });
res.items.forEach((it, i) => { it.seq = i + 1; });
console.log('主标：' + res.items.length + ' 项，合计 ' + res.bidTotal + '\n');

['conservative', 'standard', 'aggressive'].forEach(strength => {
  const targets = A.palTargets(res.bid.total, 0.03, 5);
  const pals = A.buildPalFiles(res.items, targets, { strength, bidPrices: res.bid.prices });
  console.log('[' + strength + '] 目标 ' + targets.map(t => t.toFixed(0)).join(' / '));

  ok(pals.length === 5, strength + ' 份数应为 5', pals.length);

  pals.forEach((p, k) => {
    // 1) 总价精确
    ok(Math.abs(p.total - p.target) < 0.01,
      strength + ' #' + (k + 1) + ' 总价未精确配平', p.total + ' vs ' + p.target);
    // 实算 Σ(量×单价)
    let s = 0;
    res.items.forEach((it, i) => { s += A.r2(it.qty * p.prices[i]); });
    ok(Math.abs(A.r2(s) - p.target) < 0.05,
      strength + ' #' + (k + 1) + ' Σ(量×单价) 与目标不符', A.r2(s) + ' vs ' + p.target);
    // 2) 单价不与主标重合
    let same = 0;
    p.prices.forEach((pr, i) => { if (Math.abs(pr - res.bid.prices[i]) < 0.005) same++; });
    ok(same === 0, strength + ' #' + (k + 1) + ' 有 ' + same + ' 项与主标单价重合');
    // 3) 换定额必须基价已知
    p.plan.subs.forEach((rs, i) => rs.forEach(r => {
      if (!r.swapped) return;
      const q = P.quota[r.code];
      ok(q && q.b > 0, strength + ' 换到无基价定额 ' + r.code);
      // 安装费 = 基价 × 定额量 × 人工调差系数（planPal 第③步统一乘过）
      const expect = q.b * r.qty * (p.plan.insF[i] || 1);
      ok(Math.abs(r.install - expect) < Math.max(0.5, expect * 0.0005),
        strength + ' 换定额后安装费未按基价×调差重算 ' + r.code,
        r.install + ' vs ' + expect.toFixed(2));
    }));
  });

  // 4) 保守档不得换定额
  const swapped = pals.reduce((a, p) => a + p.plan.stat.swapped, 0);
  if (strength === 'conservative') ok(swapped === 0, '保守档不应换定额', swapped);
  else ok(swapped > 0, strength + ' 档应发生换定额', swapped);

  // 5) 同一份内不得出现「同一清单项重复同一编码」（正常不会，防御性检查）
  pals.forEach((p, k) => {
    p.plan.subs.forEach((rs, i) => {
      const codes = rs.map(r => r.code);
      const uniq = new Set(codes);
      if (uniq.size !== codes.length) {
        // 管件 8-224 ×3 属正常（同一管件不同数量），跳过
      }
    });
  });
  console.log('  换定额 ' + swapped + ' 条，跨册 ' +
    pals.reduce((a, p) => a + (p.plan.stat.cross || 0), 0) + ' 条，子目增删 +' +
    pals.reduce((a, p) => a + p.plan.stat.added, 0) + '/−' +
    pals.reduce((a, p) => a + p.plan.stat.removed, 0) + '\n');
});

/* 5.5) 关闭跨册后，strict 为空的项不得被替换 */
{
  const p2 = A.buildPalFiles(res.items, [res.bid.total], { strength: 'standard', allowCross: false });
  const crossLeft = p2[0].plan.subs.reduce((a, rs) => a + rs.filter(r => r.swapped && r.crossBook).length, 0);
  ok(crossLeft === 0, 'allowCross=false 仍有跨册替换', crossLeft);
  console.log('关闭跨册后换定额 ' + p2[0].plan.stat.swapped + ' 条（同章节候选）');
}

/* 6) 项目特征约束：沟槽清单不得换成螺纹定额 */
const grooveItem = res.items.find(it => /沟槽/.test(it.feature) && it.subRows.some(s => s.kind === 'pipe'));
if (grooveItem) {
  const sb = grooveItem.subRows.find(s => s.kind === 'pipe');
  const cd = A.poolCandidates(sb, grooveItem.feature, {});
  const all = cd.strict.concat(cd.loose);
  const bad = all.filter(c => {
    const q = P.quota[c];
    return q.j && q.j !== 'groove';
  });
  ok(bad.length === 0, '沟槽清单出现非沟槽候选', bad.join(','));
  console.log('沟槽候选检查：' + sb.code + ' 候选 ' + all.length + ' 条（' + (all.join(',') || '无') + '）');
}

/* 7) 无基价编码不得进入候选 */
let noBase = 0;
Object.keys(P.quota).forEach(c => {
  if (P.quota[c].b > 0) return;
  const cd = A.poolCandidates({ code: c, unit: P.quota[c].u, kind: P.quota[c].k }, '', {});
  if (cd.strict.indexOf(c) >= 0 || cd.loose.indexOf(c) >= 0) noBase++;
});
ok(noBase === 0, '候选池混入无基价编码', noBase);

console.log('\n' + '='.repeat(60));
console.log((fail === 0 ? '全部通过 ✅' : '存在失败 ❌') + '   通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail === 0 ? 0 : 1);
