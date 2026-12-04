const fs = require('fs');
const path = require('path');
const XLSX = require('../js/xlsx.full.min.js');
global.XLSX = XLSX;

const D = require('../js/data.js');
const A = require('../js/algo.js');
global.BID_ALGO = A;
const E = require('../js/export.js');

// 拦截 writeFile，改写到本地
const outDir = path.join(__dirname, 'out');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
XLSX.writeFile = function (wb, name) {
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
  const p = path.join(outDir, name);
  fs.writeFileSync(p, buf);
  return p;
};

const rows = [
  ['1','031001001001','铸铁排水管','材质：机制铸铁 连接方式：卡箍连接 DN100','m','326.5'],
  ['2','031001002001','镀锌钢管','材质：热镀锌 螺纹连接 DN50','m','412'],
  ['3','031001008001','PPR给水管','材质：PP-R 热熔 De25','m','860'],
  ['4','031003001001','洗脸盆','材质：陶瓷 台下盆','组','24'],
  ['5','031003005001','坐便器','材质：陶瓷 虹吸式','组','18'],
  ['6','031002001001','螺纹阀门','材质：铜 DN25','个','38'],
  ['7','031005001001','离心式水泵','流量30m³/h 扬程45m','台','4']
];
const res = A.generate(rows, 'water', { target: 680000, maxFloat: 5, count: 6 });
E.assignCode12(res.items);

E.exportBid(res);
E.exportPals(res);
E.exportCheck(res);

console.log('生成文件：');
fs.readdirSync(outDir).forEach(f => {
  const st = fs.statSync(path.join(outDir, f));
  console.log('  ' + f + '  ' + (st.size / 1024).toFixed(1) + ' KB');
});

// 回读校验
const files = fs.readdirSync(outDir);
const bidFile = files.find(f => f.startsWith('投标文件'));
const wb = XLSX.read(fs.readFileSync(path.join(outDir, bidFile)));
console.log('\n投标文件 sheets:', wb.SheetNames.join(', '));
const ws = wb.Sheets[wb.SheetNames[0]];
const aoa = XLSX.utils.sheet_to_json(ws, { header: 1 });
console.log('广联达表头:', JSON.stringify(aoa[0]));
console.log('首行:', JSON.stringify(aoa[1]));
console.log('末行:', JSON.stringify(aoa[aoa.length - 1]));

const chkFile = files.find(f => f.startsWith('校对表'));
const wb2 = XLSX.read(fs.readFileSync(path.join(outDir, chkFile)));
const aoa2 = XLSX.utils.sheet_to_json(wb2.Sheets[wb2.SheetNames[0]], { header: 1 });
console.log('\n校对表列数:', aoa2[0].length, '行数:', aoa2.length);
console.log('表头前 6:', JSON.stringify(aoa2[0].slice(0, 6)));
console.log('汇总行:', JSON.stringify(aoa2[aoa2.length - 2]));
console.log('平均行:', JSON.stringify(aoa2[aoa2.length - 1]));
