/* ============================================================
 * AI 投标赋能平台 · 门户脚本
 * 结构：登录门（js/auth.js）→ 四大板块 tab → 专业卡片 → iframe 二级页
 * 数据：PROFS 七个专业；BOARDS 四个板块的卡片清单
 * ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 专业配色（卡片左侧色条 / 图标底色 / 按钮渐变） ---------- */
  var PALETTE = {
    water:  { c: '#1a7fb0', soft: '#e8f3f9', line: '#c9e2ee', dark: '#14638a', glow: 'rgba(26,127,176,.32)' },
    hvac:   { c: '#12869b', soft: '#e6f4f6', line: '#c4e2e7', dark: '#0d6a7b', glow: 'rgba(18,134,155,.32)' },
    elec:   { c: '#d98829', soft: '#fdf4e4', line: '#f3e2c4', dark: '#b06f1c', glow: 'rgba(217,136,41,.32)' },
    fire:   { c: '#c94f3d', soft: '#fceeea', line: '#f3d4cc', dark: '#a13d2e', glow: 'rgba(201,79,61,.32)' },
    intell: { c: '#7b5ea7', soft: '#f1ecf8', line: '#ddd2ee', dark: '#63498a', glow: 'rgba(123,94,167,.32)' },
    build:  { c: '#4a7c59', soft: '#ecf4ee', line: '#cfe3d5', dark: '#3a6246', glow: 'rgba(74,124,89,.32)' },
    struct: { c: '#78716c', soft: '#f2f0ee', line: '#ddd8d4', dark: '#5d5754', glow: 'rgba(120,113,108,.32)' },
    deco:   { c: '#a1662f', soft: '#faf2e9', line: '#ecdcc8', dark: '#7d4e23', glow: 'rgba(161,102,47,.32)' },
    price:  { c: '#1a5e63', soft: '#e9f3f4', line: '#c9dfe1', dark: '#0d3d44', glow: 'rgba(26,94,99,.32)' },
    doc:    { c: '#8697a0', soft: '#f4f7f8', line: '#e3ebee', dark: '#6b7c85', glow: 'rgba(134,151,160,.24)' }
  };

  /* ---------- 七个专业 ---------- */
  var PROFS = [
    {
      key: 'water', name: '给排水', icon: '💧',
      desc: '八类管材按室内外、介质、连接方式与管径自动匹配定额；阀门、管道支架、套管、保温、消毒冲洗一并计取，洁具按 22 类分档取价。',
      chips: ['八类管材', '阀门·支架·套管', '洁具22类'],
      bidNote: '给排水清单', palNote: '给排水陪标'
    },
    {
      key: 'hvac', name: '暖通', icon: '❄️',
      desc: '风管按材质与板厚自动套子目并含运输；制冷机房设备、空调水管道、阀门、支吊架、风管保温全覆盖，风阀风口单独成项。',
      chips: ['风管+运输', '制冷设备', '水管道·阀门'],
      bidNote: '暖通清单', palNote: '暖通陪标'
    },
    {
      key: 'elec', name: '电气', icon: '⚡',
      desc: '全品类自动套清单定额：配电箱柜、桥架、配管配线、电缆及电缆头、灯具开关插座、防雷接地、应急照明，规格按档位就近取价。',
      chips: ['全品类自动', '配电箱·配管配线', '灯具分档'],
      bidNote: '电气清单', palNote: '电气陪标'
    },
    {
      key: 'fire', name: '消防', icon: '🚒',
      desc: '消防电 18 类 + 消防水 9 类全自动：DN50 以上默认沟槽、以下螺纹，沟槽管件按弯头 / 三通 / 卡箍分列；三项水灭火系统调试自动补项。',
      chips: ['消防电18类', '消防水9类', '调试自动补项'],
      bidNote: '消防清单', palNote: '消防陪标'
    },
    {
      key: 'intell', name: '智能化', icon: '💡',
      desc: '交换机、配线架、信息插座、摄像机、门禁、广播、楼控等设备自动套清单定额，桥架、配管、配线、光缆按规格档位联动取价。',
      chips: ['设备类', '桥架·配管配线', '规格档位联动'],
      bidNote: '智能化清单', palNote: '智能化陪标'
    },
    {
      key: 'build', name: '建筑', icon: '🏢',
      desc: '土方、地基处理、桩基、砌筑、混凝土、金属结构、木结构、屋面防水、保温、措施项目 58 条规则，按项目名称自动匹配清单与定额。',
      chips: ['规则58条', '混凝土C15~C50', '防水·保温'],
      bidNote: '建筑清单', palNote: '建筑陪标'
    },
    {
      key: 'deco', name: '装修', icon: '🎨',
      desc: '照搬招标清单：A 序号 / B 清单编码 / C 项目名称 / D 项目特征 / E 计量单位 / F 工程量六列原样保留，只套定额子目与主材单价。Excel 上传或 Tab 直接粘贴均可；楼地面、墙柱面、天棚、幕墙、隔断按构造做法逐层套定额，地砖按板块周长七档取子目。',
      chips: ['清单原样照搬', '只套定额组价', '构造做法逐层'],
      bidNote: '装修清单', palNote: '装修陪标', noPal: true,
      /* 装修与 work.html 单表清单的差别：除清单外还带图纸说明 / 营造做法表两个
         可选输入（有则做法更准），故走独立工作台。装修站统一托管在造价门户同域子目录
         https://liguanya.github.io/jidian-list-system/deco/ 。
         GitHub Pages 的 user site 与 project site 同属 https://liguanya.github.io
         一个 origin，localStorage 共享，因此 deco_qty_payload 可直接透传，
         清单无需重录。?mode=tb 让装修站切到投标模式：清单窗口提到最前、按广联达
         六列口径接收清单、清单编码与项目特征原样保留。 */
      externalUrl: 'https://liguanya.github.io/jidian-list-system/deco/?mode=tb'
    },
    {
      key: 'struct', name: '结构', icon: '🔩',
      desc: '与建筑同母本，结构构件专项规则复用：柱墙梁板、楼梯、现浇钢筋、钢结构与构筑物，清单与定额口径完全一致。',
      chips: ['同母本', '构件专项', '混凝土·钢筋'],
      bidNote: '结构清单', palNote: '结构陪标'
    }
  ];

  /* ---------- 板块定义 ---------- */
  var BOARDS = {
    bid: {
      title: '主标文件智能组价',
      desc: '带清单编码与项目名称的 Excel 清单直接照搬，只套定额与组价',
      cards: PROFS.map(function (p) {
        return {
          prof: p.key, icon: p.icon, name: p.name + '智能组价',
          desc: p.desc, chips: p.chips, status: 'online',
          url: p.externalUrl || ('work.html?mode=bid&prof=' + p.key),
          btn: p.externalUrl ? '进入装修工作台 →' : '进入平台 →', tag: p.bidNote
        };
      })
    },
    pal: {
      title: '陪标文件智能生成',
      desc: '以主标为基准，按份差异化换定额 + 人工调差，总价精准落位',
      cards: PROFS.filter(function (p) { return !p.noPal; }).map(function (p) {
        return {
          prof: p.key, icon: p.icon, name: p.name + '陪标生成',
          desc: '沿用现有陪标页面与全部规则：以主标报价为基准，随机替换可换定额、逐行人工调差，使每份合价合计精准等于该份目标总价；输出陪标报价表与复核表。',
          chips: ['换定额+调差', '总价精准落位', '复核表'],
          status: 'online',
          url: 'work.html?mode=pal&prof=' + p.key,
          btn: '进入平台 →', tag: p.palNote
        };
      })
    },
    price: {
      title: '价格数据库',
      desc: '19 品类询价入库，主标 / 陪标联动取价',
      cards: [
        {
          prof: 'price', icon: '🗄️', name: '价格数据库',
          desc: '五大专业 19 品类询价单上传入库（Excel 五列：序号 · 品牌 · 项目名称 · 单价 · 报价时间），关键词随时检索调用；组价时按「信息价 → 数据库价 → 市场价」取价，命中即标注品牌来源。',
          chips: ['19 品类', 'Excel 上传入库', '与主标·陪标联动'],
          status: 'online', url: 'price-db/index.html',
          btn: '进入平台 →', tag: '目前库内无数据'
        }
      ]
    },
    doc: {
      title: '投标文件编制',
      desc: '资格标 · 资信标 · 商务标 · 技术标 · 询标 五册',
      cards: [
        {
          prof: 'doc', icon: '🪪', name: '资格标文件编制',
          desc: '营业执照、资质证书、安全生产许可证、业绩、财务与人员等资格性材料按模板归集，自动生成目录与索引表，逐条对应资格条件。',
          chips: ['资格审查', '证照归集', '索引表'], status: 'building', url: ''
        },
        {
          prof: 'doc', icon: '🏅', name: '资信标文件编制',
          desc: '企业信用、获奖、体系认证、业绩合同与财务报表等资信材料编排，按评分办法逐条响应，自动统计得分点覆盖情况。',
          chips: ['信用评分', '业绩合同', '逐条响应'], status: 'building', url: ''
        },
        {
          prof: 'doc', icon: '💰', name: '商务标文件编制',
          desc: '工程量清单报价、措施项目、其他项目、规费税金汇总成套；与主标 / 陪标组价结果直接打通，避免二次录入与口径偏差。',
          chips: ['清单报价', '汇总取费', '组价直连'], status: 'building', url: ''
        },
        {
          prof: 'doc', icon: '🛠️', name: '技术标文件编制',
          desc: '施工组织设计、主要施工方案、进度计划、平面布置、质量与安全保障措施按评分办法生成，图表与文字一并成稿。',
          chips: ['施组方案', '进度计划', '评分响应'], status: 'building', url: ''
        },
        {
          prof: 'doc', icon: '❓', name: '询标文件编制',
          desc: '澄清答疑、询标问题答复、偏差表与承诺函编制，支持问答逐条留痕、自动引用清单与报价数据作为答复依据。',
          chips: ['澄清答疑', '偏差表', '承诺函'], status: 'building', url: ''
        }
      ]
    }
  };

  /* ---------- 渲染 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function cardHTML(c) {
    var pal = PALETTE[c.prof] || PALETTE.price;
    var online = c.status === 'online';
    var style = '--prof:' + pal.c + ';--prof-soft:' + pal.soft + ';--prof-line:' + pal.line +
      ';--prof-dark:' + pal.dark + ';--prof-glow:' + pal.glow;
    var badge = online
      ? '<span class="badge badge-online">已上线</span>'
      : '<span class="badge badge-building">开发中</span>';
    var btn = online
      ? '<button class="card-btn" type="button" data-url="' + esc(c.url) + '" data-name="' + esc(c.name) + '">' + (c.btn || '进入平台 →') + '</button>'
      : '<button class="card-btn ghost" type="button" disabled>开发中，敬请期待</button>';
    var chips = (c.chips || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    return '' +
      '<article class="card ' + (online ? 'online' : 'building') + '" style="' + style + '">' +
        '<div class="card-top">' +
          '<span class="card-icon">' + c.icon + '</span>' + badge +
        '</div>' +
        '<h3>' + esc(c.name) + '</h3>' +
        '<p class="desc">' + esc(c.desc) + '</p>' +
        '<ul class="chips">' + chips + '</ul>' +
        btn +
      '</article>';
  }

  function renderBoard(key) {
    var b = BOARDS[key];
    if (!b) return;
    var grid = $('grid-' + key);
    var stat = $('stat-' + key);
    if (!grid) return;
    grid.innerHTML = b.cards.map(cardHTML).join('');
    if (stat) {
      var on = b.cards.filter(function (c) { return c.status === 'online'; }).length;
      var all = b.cards.length;
      var extra = key === 'price' ? ' <span class="stat-pill">库内条目 <b id="dbCount">—</b></span>' : '';
      stat.innerHTML = '<span class="stat-pill">已上线 <b>' + on + '</b> / 共 ' + all + '</span>' + extra;
    }
    Array.prototype.forEach.call(grid.querySelectorAll('.card-btn[data-url]'), function (btn) {
      btn.addEventListener('click', function () {
        openFrame(btn.getAttribute('data-url'), btn.getAttribute('data-name'));
      });
    });
    if (key === 'price') refreshDbCount();
  }

  /* 价格库条目数（同源 localStorage，PriceDB.KEY = priceDB.v1） */
  function refreshDbCount() {
    var el = $('dbCount');
    if (!el) return;
    var n = '—';
    try {
      var raw = localStorage.getItem('priceDB.v1');
      if (raw) {
        var o = JSON.parse(raw);
        var items = (o && o.items) || (Array.isArray(o) ? o : []);
        n = items.length;
      } else { n = 0; }
    } catch (e) { n = '—'; }
    el.textContent = n;
    if (typeof n === 'number') {
      el.title = n === 0
        ? '本机尚未入库：价格数据库只存在当前浏览器，上传询价单后这里会同步计数'
        : '库内条目数（本机浏览器存储）';
    }
  }

  /* ---------- 二级页 iframe ---------- */
  function openFrame(url, name) {
    var layer = $('frameLayer');
    var body = $('frameBody');
    if (!layer || !body || !url) return;
    $('frameName').textContent = name || '';
    $('frameOpen').setAttribute('href', url);
    body.setAttribute('src', url);
    layer.classList.add('show');
    document.body.style.overflow = 'hidden';
    try { history.replaceState(null, '', '#' + url); } catch (e) {}
  }

  function closeFrame() {
    var layer = $('frameLayer');
    var body = $('frameBody');
    if (!layer) return;
    layer.classList.remove('show');
    if (body) body.setAttribute('src', 'about:blank');
    document.body.style.overflow = '';
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    refreshDbCount();
  }

  /* ---------- 板块切换 ---------- */
  function switchBoard(key) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.classList.toggle('active', t.getAttribute('data-board') === key);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.board'), function (s) {
      s.classList.toggle('active', s.id === 'board-' + key);
    });
    try { localStorage.setItem('bid_portal_board', key); } catch (e) {}
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.addEventListener('click', function () { switchBoard(t.getAttribute('data-board')); });
    });
    Object.keys(BOARDS).forEach(renderBoard);

    var back = $('frameBack');
    if (back) back.addEventListener('click', closeFrame);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeFrame();
    });

    var last = '';
    try { last = localStorage.getItem('bid_portal_board') || ''; } catch (e) {}
    if (BOARDS[last]) switchBoard(last);

    var tag = $('verTag');
    if (tag && window.__BUILD__) tag.textContent = 'v2.0 · 构建 ' + window.__BUILD__;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.BID_PORTAL = { BOARDS: BOARDS, PROFS: PROFS, openFrame: openFrame, closeFrame: closeFrame };
})();
