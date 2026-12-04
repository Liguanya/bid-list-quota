/* Excel 清单导入解析测试：模拟真实控制价文件的脏数据形态 */
const path = require('path');
const fs = require('fs');
const XLSX = require('../js/xlsx.full.min.js');
globalThis.XLSX = XLSX;
require('../js/importer.js');
const IMP = globalThis.BID_IMPORT;
const D = require('../js/data.js');   // 先加载 data.js（会挂到 globalThis.BID_DATA）
const A = require('../js/algo.js');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------- 构造一张「很脏」的清单：标题行 + 说明行 + 表头 + 分部标题 + 换行特征 + 千分位 + 合计行 ---------- */
function dirtyWorkbook() {
  const aoa = [
    ['天津市某某项目 给排水工程 工程量清单'],          // 标题
    ['编制单位：某某造价咨询有限公司'],                  // 说明
    [],                                                   // 空行
    ['序号', '清单编码', '项目名称', '项目特征', '计量单位', '工程量', '综合单价', '合价'], // 表头（8列）
    ['一', '', '给排水系统', '', '', '', '', ''],          // 分部标题（工程量为空）
    [1, '031001001001', '铸铁排水管', '材质：机制铸铁\n连接方式：卡箍连接\n规格：DN100', 'm', 326.5, 168, 54852],
    [2, '031001001002', '铸铁排水管', '材质：机制铸铁 连接方式：卡箍连接 规格：DN150', 'm', '188.2', 268, 50437.6],
    [3, '031001002001', '镀锌钢管', '材质：热镀锌 螺纹连接 规格：DN50 含管件', 'm', '412', 68, 28016],
    [4, '031001008001', 'PPR给水管', '材质：PP-R 热熔连接 De25 压力等级1.6MPa', 'm', '1,260', 32, 40320],
    ['', '', '', '', '', '', '', ''],                     // 空行
    ['二', '', '卫生器具', '', '', '', '', ''],            // 分部标题
    [5, '031003001001', '洗脸盆', '材质：陶瓷 台下盆 含龙头及配件', '组', 24, 620, 14880],
    [6, '031003005001', '坐便器', '材质：陶瓷 虹吸式 含配件', '组', 18, 780, 14040],
    [7, '031003007001', '小便器', '材质：陶瓷 感应式 含配件', '组', 12, 560, 6720],
    ['合计', '', '', '', '', '', '', 213266.6]            // 合计行
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['封面'], ['本表无效']]), '封面');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), '分部分项清单');
  return XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
}

console.log('=== 用例 1：脏数据工作簿（含封面页/标题/分部/换行特征/千分位/合计行） ===');
const buf = dirtyWorkbook();
const r = IMP.fromArrayBuffer(buf);
ok('选中了有效行最多的 sheet', r.sheet === '分部分项清单', r.sheet);
ok('识别出 7 行有效清单', r.rows.length === 7, '实际 ' + r.rows.length);
ok('跳过计数为全口径（标题/表头/空行/分部/合计）', r.skipped === 8, '实际 ' + r.skipped);
ok('序号从 1 开始且完整', r.rows.map(x => x[0]).join(',') === '1,2,3,4,5,6,7', r.rows.map(x => x[0]).join(','));
ok('清单编码原样保留', r.rows[0][1] === '031001001001', r.rows[0][1]);
ok('项目名称原样保留', r.rows[2][2] === '镀锌钢管', r.rows[2][2]);
ok('项目特征换行已压成空格', r.rows[0][3].indexOf('\n') < 0 && r.rows[0][3].indexOf('机制铸铁 连接方式') >= 0, JSON.stringify(r.rows[0][3]));
ok('千分位工程量转成 1260', r.rows[3][5] === '1260', r.rows[3][5]);
ok('小数工程量保留 326.5', r.rows[0][5] === '326.5', r.rows[0][5]);
ok('计量单位正确', r.rows[4][4] === '组', r.rows[4][4]);
ok('TSV 列数为 6', r.rows.every(x => x.length === 6));

console.log('\n=== 用例 2：TSV 回写后能被 algo 正常解析组价 ===');
const tsv = IMP.rowsToTsv(r.rows);
const rows2 = tsv.split('\n').map(l => l.split('\t'));
ok('TSV 回切行数一致', rows2.length === 7, rows2.length);
const items = A.parseRows(rows2, D.PROFS.water);
ok('algo 解析出 7 项', items.length === 7, items.length);
const gen = A.generate(rows2, 'water', { target: 300000, maxFloat: 5, count: 6 });
ok('组价成功且投标合计=目标', Math.abs(gen.bidTotal - 300000) < 0.05, gen.bidTotal);
ok('参考报价均值=目标', Math.abs(gen.palAvg - 300000) < 0.05, gen.palAvg);

console.log('\n=== 用例 3：表头列序被打乱（按表头文字定位） ===');
const aoa3 = [
  ['项目名称', '工程量', '序号', '计量单位', '项目特征', '清单编码'],
  ['铸铁排水管', 100, 1, 'm', '材质：机制铸铁 DN100', '031001001001'],
  ['镀锌钢管', 200, 2, 'm', '材质：热镀锌 DN50', '031001002001']
];
const wb3 = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb3, XLSX.utils.aoa_to_sheet(aoa3), 'Sheet1');
const r3 = IMP.fromArrayBuffer(XLSX.write(wb3, { bookType: 'xlsx', type: 'buffer' }));
ok('乱序表头也能取到编码', r3.rows[0][1] === '031001001001', r3.rows[0][1]);
ok('乱序表头也能取到名称', r3.rows[0][2] === '铸铁排水管', r3.rows[0][2]);
ok('乱序表头也能取到工程量', r3.rows[0][5] === '100', r3.rows[0][5]);
ok('乱序表头也能取到单位', r3.rows[0][4] === 'm', r3.rows[0][4]);

console.log('\n=== 用例 4：无表头纯 6 列（直接 A–F） ===');
const aoa4 = [
  [1, '031001001001', '铸铁排水管', '材质：机制铸铁 DN100', 'm', 50],
  [2, '031001002001', '镀锌钢管', '材质：热镀锌 DN50', 'm', 80]
];
const wb4 = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb4, XLSX.utils.aoa_to_sheet(aoa4), '清单');
const r4 = IMP.fromArrayBuffer(XLSX.write(wb4, { bookType: 'xlsx', type: 'buffer' }));
ok('无表头也识别 2 行', r4.rows.length === 2, r4.rows.length);
ok('无表头第 1 列序号', r4.rows[0][0] === '1', r4.rows[0][0]);

console.log('\n=== 用例 5：异常文件（全空表）应抛可读错误 ===');
const wb5 = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb5, XLSX.utils.aoa_to_sheet([[''], ['']]), '空表');
let msg = '';
try { IMP.fromArrayBuffer(XLSX.write(wb5, { bookType: 'xlsx', type: 'buffer' })); }
catch (e) { msg = e.message; }
ok('全空表抛出「未识别到有效清单行」', msg.indexOf('未识别到有效清单行') >= 0, msg);

console.log('\n=== 用例 6：CSV 文本文件 ===');
const csv = '序号,清单编码,项目名称,项目特征,计量单位,工程量\n1,031001001001,铸铁排水管,材质：机制铸铁 DN100,m,120\n2,031001002001,镀锌钢管,材质：热镀锌 DN50,m,80\n';
const r6 = IMP.fromArrayBuffer(Buffer.from(csv, 'utf8'));
ok('CSV 解析出 2 行', r6.rows.length === 2, r6.rows.length);
ok('CSV 编码正确', r6.rows[0][1] === '031001001001', r6.rows[0][1]);


console.log('\n=== 用例 7：无编码列（项目名称|单位|数量）→ 宽松模式兜底 ===');
const aoa7 = [
  ['项目名称', '计量单位', '工程量'],
  ['铸铁排水管 DN100', 'm', 120],
  ['镀锌钢管 DN50', 'm', 80]
];
const wb7 = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb7, XLSX.utils.aoa_to_sheet(aoa7), '清单');
const r7 = IMP.fromArrayBuffer(XLSX.write(wb7, { bookType: 'xlsx', type: 'buffer' }));
ok('宽松模式识别 2 行', r7.rows.length === 2, r7.rows.length);
ok('宽松模式名称正确', r7.rows[0][2] === '铸铁排水管 DN100', r7.rows[0][2]);
ok('宽松模式工程量正确', r7.rows[0][5] === '120', r7.rows[0][5]);
ok('宽松模式标记 loose', r7.loose === true, r7.loose);

console.log('\n=== 用例 8：宽松模式拆分「名称+项目特征」 ===');
const aoa8 = [
  ['031001003017', '内外壁热浸镀锌钢管DN150；沟槽连接\n\n项目特征：1.名称：内外壁热浸镀锌钢管DN150 2.其他详见招标文件', 'm', 2584.28]
];
const wb8 = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb8, XLSX.utils.aoa_to_sheet(aoa8), '清单');
const r8 = IMP.fromArrayBuffer(XLSX.write(wb8, { bookType: 'xlsx', type: 'buffer' }));
ok('宽松模式切出名称', r8.rows.length === 1 && r8.rows[0][2] === '内外壁热浸镀锌钢管DN150；沟槽连接', r8.rows[0] && r8.rows[0][2]);
ok('宽松模式切出特征', r8.rows.length === 1 && r8.rows[0][3].indexOf('项目特征：') === 0, r8.rows[0] && r8.rows[0][3]);
ok('宽松模式工程量保留小数', r8.rows.length === 1 && r8.rows[0][5] === '2584.28', r8.rows[0] && r8.rows[0][5]);

console.log('\n' + '='.repeat(60));
console.log(fail === 0 ? `全部通过 ✅  ${pass}/${pass + fail}` : `失败 ${fail} 项 ❌  ${pass}/${pass + fail}`);
process.exit(fail === 0 ? 0 : 1);
