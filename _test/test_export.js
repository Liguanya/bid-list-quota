const D = require('../js/data.js');
const A = require('../js/algo.js');
global.BID_ALGO = A;
const E = require('../js/export.js');

const rows = [
  ['1','031001001001','铸铁排水管','材质：机制铸铁 连接方式：卡箍连接 DN100','m','326.5'],
  ['2','031001002001','镀锌钢管','材质：热镀锌 螺纹连接 DN50','m','412'],
  ['3','031001008001','PPR给水管','材质：PP-R 热熔 De25','m','860'],
  ['4','031003001001','洗脸盆','材质：陶瓷 台下盆','组','24'],
  ['5','030801801001','未知项目','特殊工艺','项','5']
];
const res = A.generate(rows, 'water', { target: 500000, maxFloat: 5, count: 5 });
E.assignCode12(res.items);

const gld = E.buildGldSheet(res.items, res.bid.prices, true);
console.log('=== 广联达 15 列（前 12 行）===');
gld.rows.slice(0, 12).forEach((r, i) => {
  console.log(String(i).padStart(2), JSON.stringify(r));
});
console.log('... 合计行:', JSON.stringify(gld.rows[gld.rows.length - 1]));
console.log('总行数', gld.rows.length, '合计', gld.total);

console.log('\n=== 清单汇总 ===');
E.buildSummarySheet(res.items, res.bid.prices).forEach(r => console.log(JSON.stringify(r)));

console.log('\n=== 校对表（前 3 行 + 末 2 行）===');
// 复用 exportCheck 的构造逻辑，仅打印
const n = res.pals.length;
const head = ['序号','项目名称','投标文件单价'];
for (let k=1;k<=n;k++){ head.push('参考报价文件'+k+'单价','参考报价文件'+k+'与投标文件价差比例'); }
console.log(JSON.stringify(head));
res.items.slice(0,3).forEach((it,i)=>{
  const base = res.bid.prices[i];
  const line=[it.seq,it.name,Math.round(base*100)/100];
  res.pals.forEach(p=>{ line.push(Math.round(p.prices[i]*100)/100); line.push(Math.round((p.prices[i]/base-1)*1000000)/10000); });
  console.log(JSON.stringify(line));
});
const sumLine=['汇总','总价(元)',Math.round(res.bidTotal*100)/100];
res.pals.forEach(p=>{ sumLine.push(Math.round(p.total*100)/100); sumLine.push(Math.round((p.total/res.bidTotal-1)*1000000)/10000); });
console.log(JSON.stringify(sumLine));

console.log('\n=== 校验 ===');
console.log('目标', res.target, '投标合计', res.bidTotal, '参考报价均值', res.palAvg);
console.log('参考报价总价', res.palTotals.join(', '));
console.log('12位编码', res.items.map(it=>it.code12).join(' | '));
