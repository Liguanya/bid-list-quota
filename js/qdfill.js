/* 天津2020预算基价 × 2025清单指引 —— 查漏补缺匹配引擎 v1.0（自动生成，勿手改）
   生成脚本：bidrules/mk_js.py
   依赖：window.BID_QDLIB（清单库）、window.BID_QUOTA_META（定额名称/单位）、
        window.BID_RULES.QUOTA_BASE 或 window.BID_QUOTA_BASE（定额基价）
   用法：QDFILL.find('单层百叶风口 500*300','hvac','个') */
(function (g) {
  'use strict';
  var T = {"ALIAS":[["内外壁热镀锌钢管","镀锌钢管"],["对开多叶调节阀","碳钢阀门"],["支架制作安装","成品支架"],["pvc-u管","塑料管"],["预作用报警阀","报警装置"],["手动报警按钮","按钮"],["输入输出模块","消防模块"],["镀锌钢板风管","碳钢通风管道"],["镀锌铁皮风管","碳钢通风管道"],["led平板灯","普通灯具"],["等电位端子箱","等电位端子箱"],["hrb400","螺纹钢筋"],["hrb335","螺纹钢筋"],["hrb500","螺纹钢筋"],["hpb300","圆钢筋"],["洗衣机龙头","给、排水附件"],["pvc-u","塑料管"],["热镀锌钢管","镀锌钢管"],["镀锌衬塑管","复合管"],["钢塑复合管","复合管"],["铝塑复合管","复合管"],["球墨铸铁管","铸铁管"],["柔性铸铁管","铸铁管"],["排水铸铁管","铸铁管"],["pert管","塑料管"],["hdpe管","塑料管"],["upvc管","塑料管"],["双壁波纹管","塑料管"],["塑铝稳态管","塑铝稳态管"],["倒流防止器","倒流防止器"],["橡胶软接头","软接头"],["y型过滤器","除污器"],["波纹补偿器","补偿器"],["虹吸雨水斗","给、排水附件"],["湿式报警阀","报警装置"],["干式报警阀","报警装置"],["水流指示器","水流指示器"],["水泵接合器","消防水泵接合器"],["室内消火栓","室内消火栓"],["室外消火栓","室外消火栓"],["感烟探测器","点型探测器"],["感温探测器","点型探测器"],["声光报警器","声光报警器"],["声光讯响器","声光报警器"],["组合式空调","空调器"],["排烟防火阀","碳钢阀门"],["多叶调节阀","碳钢阀门"],["消声静压箱","静压箱"],["人防密闭阀","人防手动密闭阀"],["预分支电缆","电力电缆"],["托盘式桥架","桥架"],["应急照明灯","普通灯具"],["疏散指示灯","普通灯具"],["安全出口灯","普通灯具"],["网络摄像机","监控摄像设备"],["超五类网线","双绞线缆"],["app卷材","改性沥青卷材"],["pvc卷材","聚氯乙烯卷材"],["疏散指示","普通灯具"],["upvc","塑料管"],["三孔插座","3孔插座"],["抗震支架","成品支架"],["管道支架","成品支架"],["热镀锌管","镀锌钢管"],["镀锌钢管","镀锌钢管"],["衬塑钢管","复合管"],["无缝钢管","无缝钢管"],["焊接钢管","焊接钢管"],["不锈钢管","不锈钢管"],["ppr管","塑料管"],["pert","塑料管"],["pvc管","塑料管"],["防水套管","套管"],["管道支架","管道支架"],["抗震支架","管道支架"],["洒水喷头","水喷淋"],["末端试水","末端试水装置"],["消火栓箱","室内消火栓"],["光电感烟","点型探测器"],["输入模块","消防模块"],["输出模块","消防模块"],["隔离模块","消防模块"],["消防广播","消防广播"],["消防电话","消防报警电话"],["灭火器箱","灭火器箱"],["排烟风机","通风机"],["混流风机","通风机"],["离心风机","通风机"],["轴流风机","通风机"],["屋顶风机","通风机"],["箱式风机","通风机"],["风机盘管","风机盘管"],["新风机组","空调器"],["空调机组","空调器"],["钢板风管","碳钢通风管道"],["铁皮风管","碳钢通风管道"],["百叶风口","碳钢风口"],["单层百叶","碳钢风口"],["双层百叶","碳钢风口"],["条缝风口","碳钢风口"],["旋流风口","碳钢风口"],["格栅风口","碳钢风口"],["软管接口","柔性接口"],["帆布接口","柔性接口"],["电力电缆","电力电缆"],["控制电缆","控制电缆"],["阻燃电缆","电力电缆"],["耐火电缆","电力电缆"],["槽式桥架","桥架"],["梯式桥架","桥架"],["金属线槽","线槽"],["塑料线槽","线槽"],["jdg管","配管"],["kbg管","配管"],["五孔插座","5孔插座"],["空调插座","插座"],["单联开关","照明开关"],["双联开关","照明开关"],["三联开关","照明开关"],["双控开关","照明开关"],["接地母线","接地母线"],["接地扁钢","接地母线"],["等电位箱","等电位端子箱"],["六类网线","双绞线缆"],["单模光缆","光缆"],["多模光缆","光缆"],["网络机柜","插箱"],["信息插座","信息"],["网络插座","信息"],["广播音箱","扬声器"],["吸顶音箱","扬声器"],["型材灯","普通灯具"],["线条灯","普通灯具"],["条形灯","普通灯具"],["格栅灯","普通灯具"],["座灯头","普通灯具"],["座灯口","普通灯具"],["应急灯","普通灯具"],["水龙头","给、排水附件"],["实壁管","塑料管"],["消音管","塑料管"],["配电箱","成套配电箱"],["二总线","配线"],["镀锌管","镀锌钢管"],["衬塑管","复合管"],["铸铁管","铸铁管"],["ppr","塑料管"],["pb管","塑料管"],["pe管","塑料管"],["塑料管","塑料管"],["截止阀","阀门"],["止回阀","阀门"],["逆止阀","阀门"],["平衡阀","阀门"],["调节阀","阀门"],["减压阀","阀门"],["安全阀","阀门"],["排污阀","阀门"],["放空阀","阀门"],["电动阀","阀门"],["气动阀","阀门"],["温控阀","阀门"],["浮球阀","浮球阀"],["排气阀","自动排气阀"],["疏水阀","疏水器"],["疏水器","疏水器"],["软接头","软接头"],["软连接","软接头"],["热量表","热量表"],["温度计","温度计"],["过滤器","除污器"],["除污器","除污器"],["补偿器","补偿器"],["伸缩节","补偿器"],["坐便器","大便器"],["蹲便器","大便器"],["大便器","大便器"],["小便斗","小便器"],["小便器","小便器"],["洗手盆","洗脸盆"],["洗脸盆","洗脸盆"],["拖布池","其他成品卫生器具"],["拖把池","其他成品卫生器具"],["清扫口","给、排水附件"],["扫除口","给、排水附件"],["检查口","给、排水附件"],["雨水斗","给、排水附件"],["通气帽","给、排水附件"],["阻火圈","阻火圈"],["止水节","止水节"],["支吊架","管道支架"],["喷淋头","水喷淋喷头"],["雨淋阀","报警装置"],["报警阀","报警装置"],["探测器","点型探测器"],["灭火器","灭火器"],["送风机","通风机"],["排风机","通风机"],["新风机","通风机"],["fcu","风机盘管"],["多联机","空调器"],["vrv","空调器"],["防火阀","碳钢阀门"],["排烟阀","碳钢阀门"],["散流器","碳钢风口"],["消声器","消声器"],["静压箱","静压箱"],["密闭阀","人防手动密闭阀"],["电缆头","电力电缆头"],["终端头","电力电缆头"],["中间头","电缆中间头"],["sc管","配管"],["pc管","配管"],["穿线管","配管"],["电线管","配管"],["照明线","配线"],["平板灯","普通灯具"],["吸顶灯","普通灯具"],["工矿灯","工厂灯"],["投光灯","景观灯"],["庭院灯","小区路灯"],["荧光灯","荧光灯"],["日光灯","荧光灯"],["配电箱","成套配电箱"],["配电柜","低压开关柜"],["动力柜","低压开关柜"],["电表箱","成套配电箱"],["控制箱","控制箱"],["接地极","接地极"],["接地线","接地母线"],["避雷带","接闪带"],["接闪带","接闪带"],["引下线","引下线"],["摄像机","监控摄像设备"],["摄像头","监控摄像设备"],["双绞线","双绞线缆"],["utp","双绞线缆"],["ftp","双绞线缆"],["配线架","配线架"],["交换机","交换机"],["路由器","路由器"],["服务器","服务器"],["读卡器","出入口目标识别设备"],["sbs","改性沥青"],["tpo","聚氯乙烯"],["三级钢","螺纹钢筋"],["灯组","普通灯具"],["壁灯","普通灯具"],["闸箱","成套配电箱"],["蝶阀","碳钢阀门"],["总线","配线"],["五孔","5孔"],["两孔","2孔"],["焊管","焊接钢管"],["铜管","铜管"],["闸阀","阀门"],["蝶阀","阀门"],["球阀","阀门"],["水表","水表"],["台盆","洗脸盆"],["地漏","给、排水附件"],["套管","套管"],["管架","管道支架"],["喷头","水喷淋"],["烟感","点型探测器"],["温感","点型探测器"],["手报","按钮"],["模块","消防模块"],["风机","通风机"],["风盘","风机盘管"],["风管","碳钢通风管道"],["风阀","碳钢阀门"],["风口","碳钢风口"],["电缆","电力电缆"],["桥架","桥架"],["线槽","线槽"],["配管","配管"],["电线","配线"],["配线","配线"],["筒灯","普通灯具"],["射灯","普通灯具"],["路灯","小区路灯"],["灯带","装饰灯"],["灯具","普通灯具"],["开关","照明开关"],["枪机","监控摄像设备"],["半球","监控摄像设备"],["球机","监控摄像设备"],["网线","双绞线缆"],["光纤","光缆"],["光缆","光缆"],["机柜","插箱"],["面板","信息"],["门禁","出入口控制设备"],["音箱","扬声器"],["刷油","刷油"],["防腐","防腐蚀"],["保温","绝热"],["绝热","绝热"]],"NOISE":["制作安装","制作、安装","安装","制作","采购","供应","甲供","乙供","成品","工作内容","含","及","与","和","的","(",")",",","；",";","：",":","详见图纸","见图纸","见图","暂估","暂定","综合考虑","综合"],"SPEC":["dn\\s*\\d+(?:\\.\\d+)?","de\\s*\\d+(?:\\.\\d+)?","[fd]\\s*\\d+(?:\\.\\d+)?","\\d+(?:\\.\\d+)?\\s*[*x]\\s*\\d+(?:\\.\\d+)?","\\d+(?:\\.\\d+)?\\s*(?:mm|厚)","\\d+(?:\\.\\d+)?\\s*(?:kva|kw|w|a|v|l|p)","\\d{2,4}"],"MATFAM":{"铜":["铜"],"不锈钢":["不锈钢"],"铸铁":["铸铁","球墨"],"塑料":["塑料","ppr","pvc","upvc","pe","pert","pb"],"镀锌":["镀锌"],"碳钢":["碳钢","钢板","型钢"],"玻璃钢":["玻璃钢"],"铝":["铝"]},"TYPEFAM":{"水":["水","喷淋"],"气体":["气体"],"泡沫":["泡沫"],"干粉":["干粉"]},"HEADVAR":{"通风管道":["风管","通风管道"],"双绞线缆":["双绞线","4对"],"电力电缆":["电力电缆","电缆敷设"],"配管":["配管","管路","穿线管"],"配线":["配线","导线"],"桥架":["桥架"],"线槽":["线槽"],"给、排水附件":["地漏","清扫口","雨水斗","检查口","通气帽","排水栓"],"成套配电箱":["配电箱","配电柜","箱"],"普通灯具":["灯具","灯"],"装饰灯":["灯带","灯"],"照明开关":["开关","按钮"],"插座":["插座"],"点型探测器":["探测器"],"水喷淋":["喷头"],"报警装置":["报警阀","报警装置"],"消防模块":["模块"],"监控摄像设备":["摄像","摄像机"],"光缆":["光缆"],"配线架":["配线架"],"金属阀门":["阀门"],"塑料阀门":["阀门"],"法兰浮球阀":["浮球阀"],"自动排气阀":["排气阀"],"通风机":["通风机","风机"],"风机盘管":["风机盘管"],"空调器":["空调器","空调机"],"碳钢阀门":["阀门","阀"],"碳钢风口":["风口","百叶","散流器"],"消声器":["消声器"],"静压箱":["静压箱"],"成品支架":["抗震支架","支架制作","支架安装","成品支架"],"镀锌钢管":["镀锌钢管","钢管"],"无缝钢管":["无缝钢管","钢管"],"焊接钢管":["焊接钢管","钢管"],"铸铁管":["铸铁管"],"不锈钢管":["不锈钢管"],"铜管":["铜管"],"塑料管":["塑料管"],"复合管":["复合管"]},"HEADKEYS":["通风管道","双绞线缆","电力电缆","配管","配线","桥架","线槽","给、排水附件","成套配电箱","普通灯具","装饰灯","照明开关","插座","点型探测器","水喷淋","报警装置","消防模块","监控摄像设备","光缆","配线架","金属阀门","塑料阀门","法兰浮球阀","自动排气阀","通风机","风机盘管","空调器","碳钢阀门","碳钢风口","消声器","静压箱","成品支架","镀锌钢管","无缝钢管","焊接钢管","铸铁管","不锈钢管","铜管","塑料管","复合管","喷头","阀门","风口","风机","灯具","开关","按钮","探测器","模块","光缆","电缆","钢管","管道","支架","套管","法兰","水表","地漏","水箱","水泵","母线","接地","避雷","风管","风口","洁具","散热器","仪表"],"STRIP_PREFIX":["碳钢","不锈钢","塑料","玻璃钢","铝及铝合金","铝质","铝板","铸铁","铜","成品","其他","室内","室外","碳钢","钢制","金属","柔性","刚性"],"SPECKEY":[["DN","(?:dn|公称直径|直径|管径)"],["ZC","周长"],["MJ","框内面积"],["KD","宽度"],["GD","高度"],["HD","厚度"],["ZL","质量"],["RL","容量"],["JZ","起重量"],["JS","芯数|对数"],["JM","截面"]],"HARD_DROP":["刷油","防腐","保温","绝热","除锈","试验","调试","测试","运输","部件","配件","管件","接头零件","移动","拆除","土方","盖板","支架","桥架","联装","调长器","套管","穿墙","沟槽管件","镜头","防雷器","防雷接地","波导管","须刨","防溅","防潮","投光","变压器","混光","草坪","庭院","景观","应急","标志","航空","水下","窗","带开关","地面插座","电炉","灶","挖填","石方","挖土","爆破","刷漆","防护","剥皮"],"HARD_REQ":["防火","沟槽","螺纹","焊接","承插","热熔","电熔","卡压","卡箍","法兰","防爆"],"OPPOSE":[["室外","室内"],["线型","点型"],["焊接","咬口"],["控制电缆","电力电缆"],["电力电缆","控制电缆"],["插座箱","插座"],["水箱","水表"]],"EXCL_MODS":["防爆","防火","须刨","预制分支","沿钢支架","波导管","防溅","带开关","分支电缆","导线架设","裸铝","电炉","灶","穿墙","埋地","暗配","明配"],"OBJ":["风口","风帽","风阀","蝶阀","防火阀","排烟口","送风口","阀门","电缆头","电缆","电缆槽","桥架","线槽","灯具","灯","插座","开关","风机","水泵","水箱","支架","套管","喷头","探测器","模块","摄像机","光缆","双绞线","配线架","配电箱","母线","法兰","雨水斗","地漏"],"QUOTA_HINT":{"普通灯具":["吸顶","吊链","灯具"],"装饰灯":["灯带"],"荧光灯":["荧光灯"],"插座":["插座"],"照明开关":["开关"],"双绞线缆":["4对","双绞线"],"电力电缆":["铜芯电力电缆"],"桥架":["桥架"],"配管":["配管"],"配线":["配线"],"监控摄像设备":["摄像设备"],"点型探测器":["点型探测器"]},"PENALTY":["支架","桥架","刷油","防腐","保温","绝热","除锈","试验","调试","测试","运输","接地","保护管","盖板","土方","拆除","穿墙","套管","部件","配件","移动","柔性软","接头零件","管件"],"SPECCLAUSE":"\\s*(公称直径|直径|周长|框内面积|断面|厚度|质量|容量|宽度|高度|长度|芯数|截面|规格|管径|起重量|跨距|层数|点数|孔数|路数|对数|功率|电流|电压|风量|冷量|热量|扬程|流量|压力|安装高度|檐高|层高).*$","QD_KW":[["乳胶漆|涂料","011404001",0.45],["腻子","011403003",0.45],["吊顶|石膏板|矿棉板|铝扣板","011302001",0.5],["地砖|瓷砖|块料|防滑砖|玻化砖","011102003",0.5],["石材|花岗岩|大理石","011102001",0.35],["木地板|复合地板","011104002",0.5],["踢脚","011105003",0.35],["钢筋|hrb|螺纹钢","010506301",0.5],["钢柱","010603001",0.55],["钢梁","010604001",0.55],["屋面.*卷材|卷材.*屋面","010902001",0.5],["墙面.*卷材|卷材.*墙面","010903001",0.5],["楼.*地面.*卷材|地面.*卷材","010904001",0.5],["卷材","010902001",0.2],["外墙保温|保温.*墙|墙.*保温","011001003",0.5],["屋面.*保温|保温.*屋面","011001001",0.5],["天棚.*保温|保温.*天棚","011001002",0.45],["保温","011001001",0.2],["挖土|土方开挖|挖土方","010101001",0.45],["回填","010102007",0.45],["砌块|加气块","010402001",0.5],["抹灰","011201001",0.45],["墙面砖|墙砖|面砖","011203003",0.45],["窗台板","010809001",0.5],["散水","010502029",0.5],["模板","010505001",0.2],["混凝土.*梁|现浇.*梁","010502011",0.55],["混凝土.*柱|现浇.*柱","010502006",0.55],["混凝土.*板|现浇.*板","010502013",0.55],["混凝土.*墙|现浇.*墙","010502010",0.55]],"QKQ":[["乳胶漆",["Z5-200","Z5-199","Z5-201"]],["腻子",["Z5-281","Z5-282"]],["涂料",["Z5-233","Z5-232"]]],"QSKIP":["泵送费","垂直运输","超高增加","脚手架","超高施工"],"QNEG":[["后浇","后浇|叠合|二次浇",0.5],["叠合","叠合|后浇",0.5],["预制","预制",0.5],["修补","修补|修复",0.25],["拆除","拆除",0.25],["加固","加固",0.25],["零星","零星",0.25],["弧","弧|拱",0.25],["拱","弧|拱",0.25],["异型","异型",0.25],["斜","斜",0.25],["弧形","弧|拱",0.25],["撒砂","撒砂",0.35],["保护层","保护层",0.35],["勾缝","勾缝",0.2]],"MAT_KW":["乳胶漆","瓷砖","地砖","石材","花岗岩","大理石","岩棉","挤塑","聚苯","改性沥青","三元乙丙","防水卷材","钢柱","钢梁","防火门","铝合金","石膏板","矿棉板","水泥砂浆","细石混凝土","加气混凝土"]};

  function norm(s) {
    s = String(s == null ? '' : s);
    s = s.replace(/（/g, '(').replace(/）/g, ')').replace(/，/g, ',').replace(/：/g, ':')
         .replace(/×/g, '*').replace(/Φ/g, 'F').replace(/φ/g, 'f')
         .replace(/㎡/g, 'm2').replace(/㎥/g, 'm3').replace(/、/g, ',');
    return s.replace(/[ \u3000]/g, '').toLowerCase();
  }

  function applyAlias(t) {
    var out = [], i = 0, n = t.length, A = T.ALIAS, hit;
    while (i < n) {
      hit = null;
      for (var k = 0; k < A.length; k++) {
        if (t.substr(i, A[k][0].length) === A[k][0]) { hit = A[k]; break; }
      }
      if (hit) { out.push(hit[1]); i += hit[0].length; } else { out.push(t.charAt(i)); i++; }
    }
    return out.join('');
  }

  var cCore = {}, cNorm = {}, cHead = {}, cSpec = {}, cMat = {}, cType = {}, cQH = {};

  function core(s, useAlias) {
    if (useAlias === undefined) useAlias = true;
    var key = (useAlias ? '1' : '0') + s;
    if (cCore[key] !== undefined) return cCore[key];
    var t = norm(s);
    if (useAlias) t = applyAlias(t);
    for (var i = 0; i < T.NOISE.length; i++) t = t.split(T.NOISE[i]).join('');
    for (var j = 0; j < T.SPEC.length; j++) t = t.replace(new RegExp(T.SPEC[j], 'g'), '');
    t = t.replace(/[^0-9a-z\u4e00-\u9fff]/g, '');
    cCore[key] = t;
    return t;
  }

  function lcs(a, b) {
    if (!a || !b) return 0;
    var n = b.length, prev = [], cur, i, j, ai;
    for (j = 0; j <= n; j++) prev[j] = 0;
    for (i = 1; i <= a.length; i++) {
      cur = [0];
      ai = a.charAt(i - 1);
      for (j = 1; j <= n; j++) {
        cur[j] = (ai === b.charAt(j - 1)) ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
      }
      prev = cur;
    }
    return prev[n];
  }

  function dice(a, b) {
    if (!a || !b) return 0;
    return 2.0 * lcs(a, b) / (a.length + b.length);
  }

  function matfam(s) {
    var t = norm(s);
    if (cMat[t]) return cMat[t];
    var o = {};
    if (t.indexOf('不锈钢') >= 0) o['不锈钢'] = 1;
    if (t.indexOf('玻璃钢') >= 0) o['玻璃钢'] = 1;
    if (t.indexOf('铸铁') >= 0 || t.indexOf('球墨') >= 0) o['铸铁'] = 1;
    if (t.indexOf('铜') >= 0 && t.indexOf('不锈钢') < 0) o['铜'] = 1;
    if (t.indexOf('铝') >= 0) o['铝'] = 1;
    if (/塑料|ppr|pvc|upvc|pert|pb|pe管|波纹管/.test(t)) o['塑料'] = 1;
    if (t.indexOf('不锈钢') < 0 && (/碳钢|钢板|型钢|钢制|镀锌/.test(t))) o['碳钢'] = 1;
    if (t.indexOf('镀锌') >= 0) o['镀锌'] = 1;
    cMat[t] = o;
    return o;
  }

  function typefam(s) {
    var t = norm(s);
    if (cType[t]) return cType[t];
    var o = {}, k;
    for (k in T.TYPEFAM) {
      var vs = T.TYPEFAM[k];
      for (var i = 0; i < vs.length; i++) if (t.indexOf(vs[i]) >= 0) { o[k] = 1; break; }
    }
    cType[t] = o;
    return o;
  }

  function inter(a, b) {
    for (var k in a) if (b[k]) return true;
    return false;
  }
  function empty(o) { for (var k in o) return false; return true; }

  function headOf(qname) {
    if (cHead[qname] !== undefined) return cHead[qname];
    var t = norm(qname).replace(/[(),、（）]/g, ''), best = '', i, kk, k, pos = -1;
    for (i = 0; i < T.HEADKEYS.length; i++) {
      k = T.HEADKEYS[i]; kk = k.replace(/[(),、（）]/g, '');
      if (t.length >= kk.length && t.substr(t.length - kk.length) === kk && kk.length > best.length) best = k;
    }
    if (!best) {
      for (i = 0; i < T.HEADKEYS.length; i++) {
        k = T.HEADKEYS[i]; kk = k.replace(/[(),、（）]/g, '');
        pos = t.lastIndexOf(kk);
        if (pos >= 0 && pos > (cHead['_p' + qname] || -1)) { cHead['_p' + qname] = pos; best = k; }
      }
    }
    if (!best) {
      for (i = 0; i < T.STRIP_PREFIX.length; i++) {
        var p = T.STRIP_PREFIX[i];
        if (t.indexOf(p) === 0 && t.length > p.length + 1) { t = t.slice(p.length); break; }
      }
      best = t.length >= 3 ? t.slice(-3) : t;
    }
    cHead[qname] = best;
    return best;
  }

  function specOf(s) {
    var t = norm(s);
    if (cSpec[t]) return cSpec[t];
    var m = t.match(/[*x×]\s*(\d+(?:\.\d+)?)/), r;
    if (m) { r = ['JM', parseFloat(m[1])]; cSpec[t] = r; return r; }
    for (var i = 0; i < T.SPECKEY.length; i++) {
      m = t.match(new RegExp(T.SPECKEY[i][1] + '\\s*[:：]?\\s*(\\d+(?:\\.\\d+)?)'));
      if (m) { r = [T.SPECKEY[i][0], parseFloat(m[1])]; cSpec[t] = r; return r; }
    }
    m = t.match(/(\d+(?:\.\d+)?)\s*[*x]\s*(\d+(?:\.\d+)?)/);
    if (m) { r = ['SZ', parseFloat(m[1]) * parseFloat(m[2])]; cSpec[t] = r; return r; }
    m = t.match(/(\d{2,4})/);
    if (m) { r = ['NUM', parseFloat(m[1])]; cSpec[t] = r; return r; }
    r = [null, null]; cSpec[t] = r; return r;
  }

  function unitOk(u1, u2) {
    var a = norm(u1), b = norm(u2);
    if (!a || !b) return 0;
    if (a === b) return 1;
    var G = [['m', 'm2', 'm3'], ['个', '只', '件'], ['台', '套', '组', '座'], ['t', 'kg']];
    for (var i = 0; i < G.length; i++) {
      if (G[i].indexOf(a) >= 0 && G[i].indexOf(b) >= 0) return 0.6;
    }
    return 0;
  }

  function qhead(qname) {
    if (cQH[qname] !== undefined) return cQH[qname];
    var t = String(qname == null ? '' : qname).replace(new RegExp(T.SPECCLAUSE), '');
    var r = core(t, false);
    cQH[qname] = r; return r;
  }

  var HC = ['', []];
  var _loosePos = {};

  function scoreList(name, qname, qunit, unit) {
    var c = core(name), q = core(qname, false), s = dice(c, q), i;
    if (q && c.indexOf(q) >= 0) s += 0.28;
    else if (c && q.indexOf(c) >= 0) s += 0.16;
    s += 0.10 * unitOk(unit, qunit);
    var fm = matfam(norm(name)), fm2 = matfam(c), fq = matfam(qname), k;
    for (k in fm2) fm[k] = 1;
    if (!empty(fm) && !empty(fq) && !inter(fm, fq)) s -= 0.30;
    var tm = typefam(norm(name)), tq = typefam(qname);
    if (!empty(tm) && !empty(tq) && !inter(tm, tq)) s -= 0.30;
    var oc = {}, oq = {}, nm = norm(name), nq = norm(qname);
    for (i = 0; i < T.OBJ.length; i++) {
      if (nm.indexOf(T.OBJ[i]) >= 0) oc[T.OBJ[i]] = 1;
      if (nq.indexOf(T.OBJ[i]) >= 0) oq[T.OBJ[i]] = 1;
    }
    if (!empty(oc)) {
      for (k in oq) if (!oc[k]) { s -= 0.40; break; }
    }
    return Math.min(1, s);
  }

  function hardOk(name, qname) {
    var c = norm(name), q = norm(qname), i, a, b;
    for (i = 0; i < T.OPPOSE.length; i++) {
      a = T.OPPOSE[i][0]; b = T.OPPOSE[i][1];
      if (q.indexOf(a) >= 0 && c.indexOf(a) < 0 && c.indexOf(b) >= 0) return false;
    }
    if (q.indexOf('控制电缆') >= 0 && c.indexOf('控制') < 0) return false;
    if (q.indexOf('电力电缆') >= 0 && c.indexOf('控制') >= 0) return false;
    var fm = matfam(c), fq = matfam(q);
    if (!empty(fm) && !empty(fq) && !inter(fm, fq)) return false;
    var mk = core(name).match(/(\d+)孔/), qk = q.match(/(\d+)孔/);
    if (mk && qk && mk[1] !== qk[1]) return false;
    if (q.indexOf('室外') >= 0 && c.indexOf('室外') < 0 && c.indexOf('室内') >= 0) return false;
    if (q.indexOf('室内') >= 0 && c.indexOf('室内') < 0 && c.indexOf('室外') >= 0) return false;
    if (c.indexOf('镀锌') >= 0 && q.indexOf('焊接') >= 0) return false;
    if (q.indexOf('铝') >= 0 && c.indexOf('铝') < 0) return false;
    if (q.indexOf('阀') >= 0 && c.indexOf('阀') < 0) return false;
    var oc = {}, oq = {}, k;
    for (i = 0; i < T.OBJ.length; i++) {
      if (c.indexOf(T.OBJ[i]) >= 0) oc[T.OBJ[i]] = 1;
      if (q.indexOf(T.OBJ[i]) >= 0) oq[T.OBJ[i]] = 1;
    }
    if (!empty(oc)) { for (k in oq) if (!oc[k]) return false; }
    var D = T.HARD_DROP.concat(T.EXCL_MODS);
    for (i = 0; i < D.length; i++) if (q.indexOf(D[i]) >= 0 && c.indexOf(D[i]) < 0) return false;
    for (i = 0; i < T.HARD_REQ.length; i++) {
      var p = T.HARD_REQ[i];
      if (c.indexOf(p) >= 0 && q.indexOf(p) < 0) {
        if (p === '沟槽' && q.indexOf('卡箍') >= 0) continue;
        if (p === '卡箍' && q.indexOf('沟槽') >= 0) continue;
        return false;
      }
    }
    return true;
  }

  function scoreQuota(name, qname, qunit, unit) {
    var c = core(name), q = qhead(qname), s = dice(c, q) * 0.85, i;
    if (c && q.indexOf(c) >= 0) s += 0.22;
    s += 0.06 * unitOk(unit, qunit);
    for (i = 0; i < T.PENALTY.length; i++) {
      if (q.indexOf(T.PENALTY[i]) >= 0 && c.indexOf(T.PENALTY[i]) < 0) s -= 0.12;
    }
    var fm = matfam(norm(name)), fq = matfam(qname);
    if (!empty(fm) && !empty(fq) && !inter(fm, fq)) s -= 0.35;
    else if (inter(fm, fq)) s += 0.10;
    var tm = typefam(norm(name)), tq = typefam(qname);
    if (!empty(tm) && !empty(tq) && !inter(tm, tq)) s -= 0.35;
    var hints = T.QUOTA_HINT[c] || [];
    for (i = 0; i < hints.length; i++) if (norm(qname).indexOf(hints[i]) >= 0) { s += 0.18; break; }
    if (q.indexOf('室内') >= 0 && norm(name).indexOf('室外') < 0) s += 0.03;
    if (HC[0]) {
      for (i = 0; i < HC[1].length; i++) {
        var pos = q.indexOf(HC[1][i]);
        if (pos >= 0) { s += pos <= 2 ? 0.14 : 0.04; break; }
      }
    }
    var kt = specOf(name), qt = specOf(qname);
    if (kt[0] && qt[0] && kt[0] === qt[0] && kt[1] && qt[1]) {
      if (qt[1] >= kt[1]) s += 0.28 - Math.min(0.22, (qt[1] - kt[1]) / Math.max(kt[1], 1) * 0.5);
      else s -= 0.12;
    }
    return s;
  }

  function gramOv(a, b) {
    var ca = core(a), cb = norm(b);
    if (ca.length < 2) return 0;
    var gs = {}, n = 0, i;
    for (i = 0; i < ca.length - 1; i++) { gs[ca.substr(i, 2)] = 1; }
    for (var k in gs) { n++; }
    var hit = 0;
    for (var g in gs) { if (cb.indexOf(g) >= 0) hit++; }
    return n ? hit / n : 0;
  }

  function qpen(qname, nm) {
    var qn = norm(qname), n = norm(nm), i;
    for (i = 0; i < T.MAT_KW.length; i++) {
      if (qn.indexOf(T.MAT_KW[i]) >= 0 && n.indexOf(T.MAT_KW[i]) < 0) return -0.18;
    }
    var p = 0;
    for (i = 0; i < T.QNEG.length; i++) {
      var kw = T.QNEG[i][0], allow = T.QNEG[i][1], w = T.QNEG[i][2];
      if (n.indexOf(kw) >= 0 && !new RegExp(allow).test(qn)) p -= w;
    }
    return p;
  }

  function data() {
    var QD = g.BID_QDLIB || {}, QB0 = g.BID_QUOTA_BASE || {};
    var META = g.BID_QUOTA_META || QB0.meta || {};
    var BASE = (g.BID_RULES && g.BID_RULES.QUOTA_BASE) || QB0.base || {};
    return { items: QD.items || [], ch2book: QD.ch2book || {}, prof2ch: QD.prof2ch || {}, meta: META, base: BASE };
  }

  function find(name, prof, unit, topn, qtopn) {
    topn = topn || 3; qtopn = qtopn || 3;
    var D = data();
    var chs = (prof && D.prof2ch[prof]) ? D.prof2ch[prof].slice() : [];
    if (!chs.length) { for (var kk in D.ch2book) chs.push(kk); }
    if (prof && chs.indexOf('N') < 0) chs.push('N');
    var nlow = norm(name), boost = {}, bi;
    for (bi = 0; bi < T.QD_KW.length; bi++) {
      if (new RegExp(T.QD_KW[bi][0]).test(nlow)) {
        var bc = T.QD_KW[bi][1];
        boost[bc] = Math.max(boost[bc] || 0, T.QD_KW[bi][2]);
      }
    }
    var cands = [], i, it;
    for (i = 0; i < D.items.length; i++) {
      it = D.items[i];
      if (chs.indexOf(it[3]) < 0) continue;
      cands.push([scoreList(name, it[1], it[2], unit) + (boost[it[0]] || 0), it[0], it[1], it[2], it[3], it[5] || null]);
    }
    cands.sort(function (a, b) { return b[0] - a[0]; });
    var out = [];
    for (var ci = 0; ci < Math.min(topn, cands.length); ci++) {
      var s = cands[ci][0], code = cands[ci][1], qname = cands[ci][2], qunit = cands[ci][3], ch = cands[ci][4], hints = cands[ci][5];
      if (s < 0.32) break;
      var books = D.ch2book[ch] || [], head = headOf(qname);
      var hvars = T.HEADVAR[head] || [head];
      HC[0] = head; HC[1] = hvars;
      var qs = [], loose = [], qc, m, nm, uu;
      for (qc in D.base) {
        if (qc.charAt(0) === '_') continue;
        if (books.indexOf(qc.split('-')[0]) < 0) continue;
        m = D.meta[qc]; if (!m) continue;
        nm = m[0] || ''; uu = m[1] || '';
        if (!nm) continue;
        var hit = false;
        if (!hvars.length) hit = true;
        else for (var hi = 0; hi < hvars.length; hi++) if (nm.indexOf(hvars[hi]) >= 0) { hit = true; break; }
        if (!hit) { loose.push([qc, nm, uu, D.base[qc]]); continue; }
        if (!hardOk(name, nm)) continue;
        qs.push([scoreQuota(name, nm, uu, qunit), qc, nm, uu, D.base[qc]]);
      }
      var extra = [];
      for (bi = 0; bi < T.QKQ.length; bi++) {
        if (new RegExp(T.QKQ[bi][0]).test(nlow)) { extra = T.QKQ[bi][1]; break; }
      }
      if (extra.length) {
        var hs0 = [];
        for (var ei = 0; ei < extra.length; ei++) if (extra[ei] !== undefined) hs0.push(extra[ei]);
        for (var hi2 = 0; hi2 < (hints || []).length; hi2++) if (hs0.indexOf(hints[hi2]) < 0) hs0.push(hints[hi2]);
        hints = hs0;
      }
      if (hints && hints.length) {
        var hs = [];
        for (var hj = 0; hj < hints.length; hj++) {
          var hc = hints[hj];
          if (!D.base[hc]) continue;
          var hm = D.meta[hc]; if (!hm) continue;
          var hn = hm[0] || '', hu = hm[1] || '';
          if (!hn) continue;
          var skip = false;
          for (var sk = 0; sk < T.QSKIP.length; sk++) if (norm(hn).indexOf(T.QSKIP[sk]) >= 0) { skip = true; break; }
          if (skip) continue;
          var hsc = scoreQuota(name, hn, hu, qunit) + 0.45 * scoreList(qname, hn, hu, qunit)
                    + 0.15 * gramOv(qname, hn) + qpen(qname, hn) + (hj === 0 ? 0.06 : 0);
          hs.push([hsc, hc, hn, hu, D.base[hc]]);
        }
        if (hs.length) { qs = hs; loose = []; }
      }
      if (!qs.length && loose.length) {
        for (var li = 0; li < loose.length; li++) {
          qs.push([scoreQuota(name, loose[li][1], loose[li][2], qunit) - 0.08,
                   loose[li][0], loose[li][1], loose[li][2], loose[li][3]]);
        }
      }
      qs.sort(function (a, b) { return b[0] - a[0]; });
      var qlist = [];
      for (var qi = 0; qi < Math.min(qtopn, qs.length); qi++) {
        qlist.push({ '编码': qs[qi][1], '名称': qs[qi][2], '单位': qs[qi][3], '基价': qs[qi][4], '分': Math.round(qs[qi][0] * 1000) / 1000 });
      }
      out.push({ '清单编码': code, '清单名称': qname, '清单单位': qunit, '章': ch,
                 '置信': Math.round(s * 1000) / 1000, '定额': qlist });
    }
    return out;
  }

  g.QDFILL = { version: '20261209', find: find, _core: core, _headOf: headOf, _specOf: specOf };
})(window);
