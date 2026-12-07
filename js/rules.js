/* ============================================================================
 * 机电清单 · 定额匹配内核  v1.0（2026-12-07）
 * 机制「原版照抄」自两座概预算智能组价站：
 *   ① 给排水站 plumbing-list-quota —— PIPE_GROUPS / CAST_IRON / GALV / S_DEF /
 *      阀门·附件·洁具·设备 表，名称→类别识别优先级、就近向上取档、主材价按期号
 *   ② 消防站 fire-list-quota —— 消防水 9 类，管道按系统分套（喷淋 7-1~7-4 螺纹 /
 *      8-206~8-212 沟槽 + 沟槽管件 8-220~8-226 ×3 + 管网冲洗 7-70~7-75），
 *      消火栓 7-53、喷头 7-11、水流指示器 7-22/25/29、减压孔板 7-31/33/35、
 *      水泵接合器 7-56、调试 7-215/216/217、套管 6-3003~ / 6-3029~、支架 7-138
 * 主材价：两站 data/prices.js（天津市 2026-10 期信息价 / 市场价，除税，元/清单单位）
 * 安装费：定额人工＋机械＋管理利润＋辅材 的每清单单位估算值（INS 表），
 *         与匹配逻辑解耦 —— 换定额基价表只需改 INS，不动匹配
 * ========================================================================== */
(function (global) {
  'use strict';
  var VERSION = '2026-12-07b';
  var T = {"period":"2026-10","pipe":{"galv":{"brand":"国产中高档（内外壁热浸镀锌焊接普通钢管，GB/T 3091，含管件不另计）","price":{"15":7.8,"20":9.6,"25":12.8,"32":16.5,"40":20,"50":24.5,"65":32,"80":39.5,"100":52,"125":70,"150":84,"200":126}},"castIron":{"water":{"brand":"国产中高档（球墨铸铁给水管 K9级，承插式，内衬水泥、外喷锌，含橡胶圈）","price":{"75":58,"100":72,"150":108,"200":152,"250":198,"300":248,"350":305,"400":368,"450":430,"500":498}},"drain":{"brand":"国产中高档（W型柔性接口离心排水铸铁管，含卡箍橡胶圈）","price":{"50":32,"75":46,"100":62,"125":82,"150":105,"200":158,"250":215,"300":280}}},"seamless":{"brand":"国产中高档（20#无缝钢管，GB/T8163，含除锈刷油，不含管件）","price":{"15":12,"20":14,"25":16.5,"32":19,"40":23,"50":28,"65":37,"80":45,"100":60,"125":80,"150":95,"200":140,"250":180,"300":220,"350":260,"400":300}},"welded":{"brand":"国产中高档（低压流体输送用焊接钢管，GB/T3091，非镀锌，含除锈刷油）","price":{"15":6.2,"20":7.6,"25":9.8,"32":12.8,"40":15.6,"50":19.5,"65":25.5,"80":31.5,"100":42,"125":56,"150":68,"200":100,"250":135,"300":168,"350":200,"400":235}},"copper":{"brand":"国产中高档（TP2紫铜管，GB/T18033，含管件不另计）","price":{"18":30,"22":42,"28":58,"35":82,"42":108,"54":155,"76":250,"89":320,"108":430}},"stainless":{"brand":"国产中高档（304薄壁不锈钢管，卡压/焊接通用，含管件不另计）","price":{"15":20,"20":26,"25":34,"32":44,"40":55,"50":72,"65":98,"80":128,"100":168,"125":222,"150":280,"200":400}},"composite":{"alplastic":{"brand":"国产中高档（PEX-AL-PEX铝塑复合管，冷热水通用）","price":{"20":8.5,"25":11.5,"32":16,"40":21,"50":28,"63":40,"75":52,"90":68,"110":90,"125":115,"160":168}},"steelmesh":{"brand":"国产中高档（钢骨架聚乙烯塑料复合管，给水用，电熔/法兰连接）","price":{"20":11,"25":14,"32":19,"40":24,"50":32,"63":45,"75":58,"90":78,"110":105,"125":135,"160":190}}},"plastic":{"ppr":{"brand":"国产中高档（PPR给水管 S3.2，冷热水通用，含管件不另计）","price":{"20":6.8,"25":9.8,"32":14.5,"40":20.5,"50":30,"63":45,"75":60,"90":82,"110":118,"125":150,"150":215,"160":240,"200":360,"250":540,"315":830}},"pe":{"brand":"国产中高档（PE100给水管 SDR11，热熔/电熔连接）","price":{"20":4.5,"25":6.2,"32":8.5,"40":12,"50":17,"63":25,"75":33,"90":45,"110":62,"125":78,"150":105,"160":118,"200":175,"250":260,"315":400}},"pvc":{"brand":"国产中高档（PVC-U给水管，承插粘接/橡胶圈）","price":{"20":4.2,"25":5.8,"32":8,"40":11,"50":15.5,"63":23,"75":30,"90":42,"110":58,"125":72,"160":105,"200":155,"250":230,"315":360}},"pvcDrain":{"brand":"国产中高档（PVC-U排水管，承插粘接，含管件不另计）","price":{"50":11,"75":20,"90":28,"110":35,"125":46,"160":68,"200":100,"250":150,"315":225}}}},"valve":{"brand":"上海冠龙/天津塘沽瓦特斯/宁波埃美柯（国产中高档）","info":{"gate":{"name":"闸阀","dns":[15,20,25,32,40,50,65,80,100,125,150,200,250,300,350,400],"prices":[55,62,75,95,115,145,185,225,290,380,470,720,1050,1450,1900,2400]},"globe":{"name":"截止阀","dns":[15,20,25,32,40,50,65,80,100,125,150,200],"prices":[45,52,62,78,95,118,150,185,240,310,390,600]},"butterfly":{"name":"蝶阀","dns":[50,65,80,100,125,150,200,250,300,350,400],"prices":[85,95,110,135,165,200,285,380,480,600,750]},"check":{"name":"止回阀","dns":[15,20,25,32,40,50,65,80,100,125,150,200,250,300],"prices":[50,58,70,88,105,132,170,205,265,340,430,660,950,1300]},"strainer":{"name":"Y型过滤器","dns":[15,20,25,32,40,50,65,80,100,125,150,200,250,300],"prices":[60,70,85,105,125,155,195,240,310,400,500,760,1080,1450]},"ball":{"name":"球阀","dns":[15,20,25,32,40,50,65,80,100],"prices":[60,68,82,100,120,150,190,230,300]}},"market":{"dns":[15,20,25,32,40,50,65,80,100,125,150,200,250,300,350,400],"prices":[40,48,58,75,90,115,150,185,245,320,400,620,900,1250,1650,2100]},"special":{"autoAir":{"name":"自动排气阀、手动放风阀","dns":[25],"prices":[95],"source":"info"},"temp":{"name":"散热器温控阀","dns":[25],"prices":[260],"source":"market","brand":"丹佛斯/霍尼韦尔/西门子（温控阀）"},"float":{"name":"法兰浮球阀","dns":[32,50,80,100,150],"prices":[180,240,380,480,780],"source":"market","brand":"上海冠龙/天津塘沽瓦特斯/宁波埃美柯（法兰浮球阀）"},"level":{"name":"法兰液压水位控制阀","dns":[50,80,100,150,200],"prices":[680,980,1250,1900,2900],"source":"market","brand":"上海冠龙/天津塘沽瓦特斯/宁波埃美柯（液压水位控制阀）"},"flush":{"name":"口部冲洗阀","dns":[0],"prices":[480],"source":"market","unit":"套","brand":"天津人防设备厂/河北人防器材/上海人防设备（口部冲洗阀）"}},"solenoid":{"name":"电磁阀","dns":[15,20,25,32,40,50,65,80,100,125,150,200,250,300,350,400,450,500],"prices":[180,200,230,290,340,400,520,640,820,1050,1300,1800,2400,3000,3800,4600,5500,6500],"brand":"丹佛斯/霍尼韦尔/江森自控（电磁阀）"}},"aux":{"bracket":{"steel":4.2,"steelBrand":"信息价：型钢（角钢、槽钢）4.20元/kg","weightPerM":[{"max":50,"w":0.45},{"max":100,"w":0.9},{"max":200,"w":1.5},{"max":400,"w":2.4},{"max":9999,"w":3.2}]},"insul":{"rubber":{"price":1000,"name":"橡塑保温","thk":30,"brand":"华美/亚罗斯/金威（橡塑保温材料，B1级）"},"glass":{"price":450,"name":"离心玻璃棉","thk":40,"brand":"河北华美/山东鲁阳/河北国美（带铝箔离心玻璃棉，40mm）"}}},"san":{"brand":"国产中高档（九牧JOMOO / 箭牌ARROW / 惠达HUIDA）","items":{"bathtub":{"name":"搪瓷浴缸 1700×750 含排水配件、溢流口","price":2400,"brand":"九牧JOMOO / 箭牌ARROW"},"bidet":{"name":"净身盆 含进水阀、排水配件","price":1200,"brand":"箭牌ARROW / 惠达HUIDA"},"washbasin":{"name":"台式洗脸盆 含冷热水龙头、角阀、排水配件","brand":"九牧JOMOO / 箭牌ARROW / 惠达HUIDA","opts":{"normal":800,"sensor":1800}},"sink":{"name":"不锈钢洗涤盆 单槽 含冷热水龙头、排水配件","price":700,"brand":"九牧JOMOO / 惠达HUIDA"},"labSink":{"name":"化验盆 单联 含化验龙头、排水配件","price":900,"brand":"惠达HUIDA / 科恩KERN"},"toilet":{"name":"大便器（含冲洗阀、水箱、排水配件）","brand":"惠达HUIDA / 箭牌ARROW / 九牧JOMOO","opts":{"squat":750,"seat":1200}},"urinal":{"name":"挂斗式小便器 含感应自动冲洗阀","price":1300,"brand":"九牧JOMOO / 箭牌ARROW"},"faucet":{"name":"水龙头 DN15 铜质（冷水）","price":120,"brand":"九牧JOMOO / 摩恩MOEN"},"waterHeater":{"name":"电热水器（储水式，含安全阀、混水阀）","brand":"海尔Haier / 美的Midea / A.O.史密斯","opts":{"RS15":1200,"RS30":1800,"RS50W":2600,"RS50L":3000,"RS100":5500,"RS300":15000}},"boiler":{"name":"电开水炉 立式 KSA型（含自动进水、温控）","price":4500,"brand":"碧丽 / 沁园 / 吉之美"},"steamHeater":{"name":"蒸汽间断式加热器（含疏水器）","brand":"国产中高档（容积式换热器专业厂）","opts":{"1":3800,"2":5600,"3":7800}},"heatExchanger":{"name":"容积式热交换器（含安全阀、温控、疏水）","brand":"国产中高档（四平/蓝海/华源换热）","opts":{"1":6000,"2":9000,"3":13000,"4":18000,"5":26000,"6":36000,"7":48000}},"flushDevice":{"name":"感应式冲洗器 明装（含电磁阀、感应面板）","price":900,"brand":"九牧JOMOO / 箭牌ARROW"},"handDryer":{"name":"烘手器（高速，含接线）","price":600,"brand":"松下Panasonic / 戴森Dyson / 莫顿MODUN"},"shower":{"name":"淋浴器 钢管组成 冷热水（含花洒、混水阀、软管）","price":450,"brand":"九牧JOMOO / 箭牌ARROW"},"showerRoom":{"name":"整体淋浴间（含底盘、围板、门、花洒）","price":4500,"brand":"箭牌ARROW / 朗斯LANS"},"floorDrain":{"name":"地漏（不锈钢防臭芯）","brand":"九牧JOMOO / 潜水艇Submarine","prices":{"50":45,"75":65,"100":95,"150":160}},"cleanout":{"name":"地面扫除口（铸铁/不锈钢盖）","brand":"国产中高档（排水配件专业厂）","prices":{"50":55,"75":75,"100":110,"125":150,"150":200}},"rainHead":{"name":"普通雨水斗（铸铁/铝合金）","brand":"国产中高档（排水配件专业厂）","prices":{"100":180,"125":260,"150":380}},"siphonHead":{"name":"虹吸式雨水斗（含整流器）","brand":"吉博力Geberit / 捷流 / 国产中高档","prices":{"50":420,"100":680,"150":1100}},"waterDispenser":{"name":"饮水器（直饮水机，含过滤、加热）","price":3500,"brand":"沁园 / 安吉尔 / 美的Midea"},"greaseTrap":{"name":"隔油器（不锈钢，含格栅、排油）","brand":"国产中高档（油水分离设备厂）","forms":{"ground":{"50":3200,"80":4800,"100":6500},"hang":{"50":3800,"100":6800,"150":9800}}}}},"firew":{"sprinkler":{"label":"水喷淋（雾）喷头","unit":"个","price":12,"source":"market","brand":"闽山消防/天广消防（DN15 下垂型/直立型玻璃球喷头 68℃）"},"sprinklerSide":{"label":"水喷淋喷头（边墙型）","unit":"个","price":18,"source":"market","brand":"闽山消防/天广消防（DN15 边墙型喷头）"},"flowIndicator":{"label":"水流指示器","unit":"个","source":"market","brand":"闽山消防/天广消防（马鞍式水流指示器，含桨片）","tiers":[{"max":50,"price":190},{"max":65,"price":240},{"max":80,"price":300},{"max":100,"price":380},{"max":125,"price":520},{"max":150,"price":650},{"max":200,"price":950}]},"orifice":{"label":"减压孔板","unit":"个","source":"market","brand":"国产中高档（不锈钢减压孔板，含法兰）","tiers":[{"max":50,"price":80},{"max":80,"price":110},{"max":100,"price":140},{"max":125,"price":180},{"max":150,"price":220}]},"hydrantIn":{"label":"室内消火栓","unit":"套","source":"market","brand":"闽山消防/天广消防（含栓箱、DN65 栓口、水枪、25m 衬胶水带）","tiers":[{"max":65,"price":560},{"max":80,"price":950}]},"hydrantOut":{"label":"室外消火栓","unit":"套","price":1200,"source":"market","brand":"闽山消防/天广消防（地下式室外消火栓 1.0MPa 浅型）"},"testDevice":{"label":"末端试水装置","unit":"组","source":"market","brand":"闽山消防/天广消防（含试水阀、压力表、流量系数接头）","tiers":[{"max":25,"price":320},{"max":32,"price":380}]},"siamese":{"label":"消防水泵接合器","unit":"套","source":"market","brand":"闽山消防/天广消防（含安全阀、止回阀、闸阀）","tiers":[{"max":100,"price":900},{"max":150,"price":1400}]},"monitor":{"label":"消防水炮","unit":"台","source":"market","brand":"天广消防/闽山消防（电控式自动消防水炮）","tiers":[{"max":50,"price":5500},{"max":80,"price":9500},{"max":100,"price":15000}]},"hydrantInDual":{"label":"室内消火栓（双栓）","unit":"套","price":980,"source":"market","brand":"闽山消防/天广消防（双栓消火栓箱，含 2×DN65 栓口、2 支水枪、2×25m 衬胶水带）"}},"galv":{"out_water":{"thread":{"start":1,"dns":[15,20,25,32,40,50,65,80,100,125,150],"name":"室外管道 镀锌钢管(螺纹连接)"}},"in_water":{"thread":{"start":173,"dns":[15,20,25,32,40,50,65,80,100,125,150],"name":"室内管道 镀锌钢管(螺纹连接)"},"groove":{"start":206,"dns":[65,80,100,125,150,200,250],"name":"室内管道 镀锌钢管(沟槽连接)"}},"out_gas":{"thread":{"start":1128,"dns":[25,32,40,50],"name":"室外燃气镀锌钢管(螺纹连接)"}},"in_gas":{"thread":{"start":1132,"dns":[15,20,25,32,40,50,65,80,100],"name":"室内燃气镀锌钢管(螺纹连接)"}}},"groups":{"seamless":[{"loc":"out","joint":"weld","start":23,"dns":[32,40,50,65,80,100,125,150,200,250,300,350,400],"name":"室外管道 钢管(焊接)"},{"loc":"in","joint":"weld","start":195,"dns":[32,40,50,65,80,100,125,150,200,250,300],"name":"室内管道 钢管(焊接)"},{"loc":"in","joint":"groove","start":206,"dns":[65,80,100,125,150,200,250],"name":"室内管道 钢管(沟槽连接)"}],"welded":[{"loc":"out","joint":"weld","start":23,"dns":[32,40,50,65,80,100,125,150,200,250,300,350,400],"name":"室外管道 钢管(焊接)"},{"loc":"in","joint":"weld","start":195,"dns":[32,40,50,65,80,100,125,150,200,250,300],"name":"室内管道 钢管(焊接)"},{"loc":"in","joint":"groove","start":206,"dns":[65,80,100,125,150,200,250],"name":"室内管道 钢管(沟槽连接)"}],"copper":[{"loc":"in","joint":"press","start":309,"dns":[18,22,28,35,42,54,76,89,108],"name":"室内管道 铜管(卡压连接)"},{"loc":"in","joint":"oxy","start":318,"dns":[18,22,28,35,42,54,76,89,108],"name":"室内管道 铜管(氧乙炔焊)"},{"loc":"in","joint":"braze","start":327,"dns":[18,22,28,35,42,54,76,89,108],"name":"室内管道 铜管(钎焊)"}],"stainless":[{"loc":"in","joint":"press","start":261,"dns":[15,20,25,32,40,50,65,80,100],"name":"室内管道 薄壁不锈钢管(卡压连接)"},{"loc":"in","joint":"sleeve","start":270,"dns":[15,20,25,32,40,50,65,80,100],"name":"室内管道 薄壁不锈钢管(卡套连接)"},{"loc":"in","joint":"argon","start":279,"dns":[15,20,25,32,40,50,65,80,100],"name":"室内管道 薄壁不锈钢管(承插氩弧焊)"},{"loc":"in","joint":"thread","start":288,"dns":[15,20,25,32,40,50,65,80,100],"name":"室内管道 不锈钢管(螺纹连接)"},{"loc":"in","joint":"arc","start":297,"dns":[15,20,25,32,40,50,65,80,100,125,150,200],"name":"室内管道 不锈钢管(对接电弧焊)"},{"loc":"in","joint":"argon","medium":"gas","start":1141,"dns":[25,32,40,50,65,80,100],"name":"室内燃气不锈钢管(承插氩弧焊)"},{"loc":"in","joint":"sleeve","medium":"gas","start":1148,"dns":[15,20,25,32,40,50],"name":"室内燃气不锈钢管(卡套连接)"},{"loc":"in","joint":"press","medium":"gas","start":1154,"dns":[15,20,25,32,40,50],"name":"室内燃气不锈钢管(卡压连接)"}],"composite":[{"loc":"out","joint":"electro","start":81,"dns":[32,40,50,63,75,90,110,125,160],"name":"室外管道 钢骨架塑料复合管(电熔连接)"},{"loc":"in","joint":"press","start":227,"dns":[20,25,32,40,50,63],"name":"室内管道 铝塑复合管(卡压连接)"},{"loc":"in","joint":"sleeve","start":233,"dns":[20,25,32,40,50,63],"name":"室内管道 铝塑复合管(卡套连接)"},{"loc":"in","joint":"fusion","start":239,"dns":[20,25,32,40,50,63,75,90,110,125,160],"name":"室内管道 铝塑复合管(热熔连接)"},{"loc":"in","joint":"electro","start":250,"dns":[20,25,32,40,50,63,75,90,110,125,160],"name":"室内管道 钢骨架塑料复合管(电熔连接)"}],"plastic":[{"loc":"out","joint":"fusion","start":36,"dns":[32,40,50,63,75,90,110,125,160,200,250,315],"name":"室外管道 塑料给水管(热熔连接)"},{"loc":"out","joint":"electro","start":48,"dns":[32,40,50,63,75,90,110,125,160,200,250,315],"name":"室外管道 塑料给水管(电熔连接)"},{"loc":"out","joint":"glue","start":60,"dns":[32,40,50,63,75,90,110,125,160,200,250,315],"name":"室外管道 塑料给水管(粘接)"},{"loc":"in","joint":"fusion","start":410,"dns":[20,25,32,40,50,63,75,90,110,125,160],"name":"室内管道 塑料给水管(热熔连接)"},{"loc":"in","joint":"electro","start":421,"dns":[20,25,32,40,50,63,75,90,110,125,160],"name":"室内管道 塑料给水管(电熔连接)"},{"loc":"in","joint":"glue","start":432,"dns":[20,25,32,40,50,63,75,90,110,125,160],"name":"室内管道 塑料给水管(粘接)"},{"loc":"in","joint":"glue","medium":"drain","start":377,"dns":[50,75,110,160,200,250],"name":"室内管道 塑料排水管(粘接)"},{"loc":"in","joint":"fusion","medium":"drain","start":383,"dns":[50,75,110,160,200,250],"name":"室内管道 塑料排水管(热熔连接)"},{"loc":"in","joint":"nut","medium":"drain","start":389,"dns":[50,75,110,160,200,250],"name":"室内管道 塑料排水管(螺母密封圈连接)"},{"loc":"in","joint":"glue","medium":"rain","start":405,"dns":[75,110,160,200,250],"name":"室内管道 塑料雨水管(粘接)"}]},"cast":{"out_water":{"lead":{"start":90,"dns":[75,100,150,200,250,300,350,400,450,500],"name":"室外管道 承插铸铁给水管(青铅接口)"},"expand":{"start":100,"dns":[75,100,150,200,250,300,350,400,450,500],"name":"室外管道 承插铸铁给水管(膨胀水泥接口)"},"asbestos":{"start":110,"dns":[75,100,150,200,250,300,350,400,450,500],"name":"室外管道 承插铸铁给水管(石棉水泥接口)"},"rubber":{"start":120,"dns":[100,150,200,250,300,350,400,450,500],"name":"室外管道 承插铸铁给水管(胶圈接口)"}},"out_drain":{"asbestos":{"start":129,"dns":[50,75,100,125,150,200],"name":"室外管道 承插铸铁排水管(石棉水泥接口)"},"cement":{"start":135,"dns":[50,75,100,125,150,200],"name":"室外管道 承插铸铁排水管(水泥接口)"}},"in_water":{"lead":{"start":336,"dns":[75,100,150,200,250,300],"name":"室内管道 承插铸铁给水管(青铅接口)"},"expand":{"start":342,"dns":[75,100,150,200,250,300],"name":"室内管道 承插铸铁给水管(膨胀水泥接口)"},"asbestos":{"start":348,"dns":[75,100,150,200,250,300],"name":"室内管道 承插铸铁给水管(石棉水泥接口)"}},"in_drain":{"asbestos":{"start":354,"dns":[50,75,100,150,200,250],"name":"室内管道 承插铸铁排水管(石棉水泥接口)"},"cement":{"start":360,"dns":[50,75,100,150,200,250],"name":"室内管道 承插铸铁排水管(水泥接口)"}}},"sdef":{"bathtub":{"code":"031003001","lname":"浴缸","unit":"组","qunit":"10组","factor":10,"q":"8-831","qn":"搪瓷浴盆 冷热水"},"bidet":{"code":"031003002","lname":"净身盆","unit":"组","qunit":"10组","factor":10,"q":"8-837","qn":"净身盆 冷热水"},"washbasin":{"code":"031003003","lname":"洗脸盆","unit":"组","qunit":"10组","factor":10,"opts":[{"k":"normal","l":"普通（钢管组成）","q":"8-839","qn":"洗脸盆 钢管组成 冷热水"},{"k":"sensor","l":"感应（光电控台式）","q":"8-846","qn":"光电控洗脸盆 台式"}]},"sink":{"code":"031003004","lname":"洗涤盆","unit":"组","qunit":"10组","factor":10,"q":"8-848","qn":"洗涤盆 单嘴"},"labSink":{"code":"031003005","lname":"化验盆","unit":"组","qunit":"10组","factor":10,"q":"8-855","qn":"化验盆 单联"},"toilet":{"code":"031003006","lname":"大便器","unit":"组","qunit":"10组","factor":10,"opts":[{"k":"squat","l":"蹲式（脚踏阀冲洗）","q":"8-879","qn":"蹲式大便器 脚踏阀冲洗"},{"k":"seat","l":"坐式（带水箱坐便器）","q":"8-884","qn":"坐式大便器 带水箱坐便器"}]},"urinal":{"code":"031003007","lname":"小便器","unit":"组","qunit":"10组","factor":10,"q":"8-889","qn":"小便器 挂斗式 感应自动冲洗阀"},"faucet":{"code":"031003008","lname":"其他成品卫生器具","unit":"个","qunit":"10个","factor":10,"q":"8-938","qn":"水龙头 公称直径15mm以内"},"waterHeater":{"code":"031003008","lname":"其他成品卫生器具","unit":"台","qunit":"10台","factor":10,"opts":[{"k":"RS15","l":"RS15 挂式","q":"8-959","qn":"电热水器 挂式 RS15型"},{"k":"RS30","l":"RS30 挂式","q":"8-960","qn":"电热水器 挂式 RS30型"},{"k":"RS50W","l":"RS50 挂式","q":"8-961","qn":"电热水器 挂式 RS50型"},{"k":"RS50L","l":"RS50 立式","q":"8-962","qn":"电热水器 立式 RS50型"},{"k":"RS100","l":"RS100 立式","q":"8-963","qn":"电热水器 立式 RS100型"},{"k":"RS300","l":"RS300 立式","q":"8-964","qn":"电热水器 立式 RS300型"}]},"boiler":{"code":"031003008","lname":"其他成品卫生器具","unit":"台","qunit":"10台","factor":10,"q":"8-965","qn":"电开水炉 立式 KSA型"},"steamHeater":{"code":"031003008","lname":"其他成品卫生器具","unit":"台","qunit":"10台","factor":10,"opts":[{"k":"1","l":"1#","q":"8-967","qn":"蒸汽间断式加热器 1#"},{"k":"2","l":"2#","q":"8-968","qn":"蒸汽间断式加热器 2#"},{"k":"3","l":"3#","q":"8-969","qn":"蒸汽间断式加热器 3#"}]},"heatExchanger":{"code":"031003008","lname":"其他成品卫生器具","unit":"台","qunit":"10台","factor":10,"opts":[{"k":"1","l":"1#","q":"8-970","qn":"容积式热交换器 1#"},{"k":"2","l":"2#","q":"8-971","qn":"容积式热交换器 2#"},{"k":"3","l":"3#","q":"8-972","qn":"容积式热交换器 3#"},{"k":"4","l":"4#","q":"8-973","qn":"容积式热交换器 4#"},{"k":"5","l":"5#","q":"8-974","qn":"容积式热交换器 5#"},{"k":"6","l":"6#","q":"8-975","qn":"容积式热交换器 6#"},{"k":"7","l":"7#","q":"8-976","qn":"容积式热交换器 7#"}]},"flushDevice":{"code":"031003008","lname":"其他成品卫生器具","unit":"套","qunit":"10套","factor":10,"q":"8-988","qn":"感应式冲洗器 明装"},"handDryer":{"code":"031003009","lname":"烘手器","unit":"个","qunit":"10个","factor":10,"q":"2-1878","qn":"小电器安装接线 烘手器"},"shower":{"code":"031003010","lname":"淋浴器","unit":"组","qunit":"10组","factor":10,"q":"8-861","qn":"淋浴器 钢管组成 冷热水"},"showerRoom":{"code":"031003011","lname":"淋浴间","unit":"套","qunit":"10套","factor":10,"q":"8-869","qn":"淋浴间 整体淋浴室安装 冷热水"},"floorDrain":{"code":"031003014","lname":"给、排水附件","unit":"个","qunit":"10个","factor":10,"defDn":100,"tiers":[{"max":50,"q":"8-941","qn":"地漏 公称直径50mm以内"},{"max":75,"q":"8-942","qn":"地漏 公称直径75mm以内"},{"max":100,"q":"8-943","qn":"地漏 公称直径100mm以内"},{"max":150,"q":"8-944","qn":"地漏 公称直径150mm以内"}]},"cleanout":{"code":"031003014","lname":"给、排水附件","unit":"个","qunit":"10个","factor":10,"defDn":100,"tiers":[{"max":50,"q":"8-945","qn":"地面扫除口 公称直径50mm以内"},{"max":75,"q":"8-946","qn":"地面扫除口 公称直径75mm以内"},{"max":100,"q":"8-947","qn":"地面扫除口 公称直径100mm以内"},{"max":125,"q":"8-948","qn":"地面扫除口 公称直径125mm以内"},{"max":150,"q":"8-949","qn":"地面扫除口 公称直径150mm以内"}]},"rainHead":{"code":"031003014","lname":"给、排水附件","unit":"个","qunit":"10个","factor":10,"defDn":150,"tiers":[{"max":100,"q":"8-950","qn":"普通雨水斗 公称直径100mm以内"},{"max":125,"q":"8-951","qn":"普通雨水斗 公称直径125mm以内"},{"max":150,"q":"8-952","qn":"普通雨水斗 公称直径150mm以内"}]},"siphonHead":{"code":"031003014","lname":"给、排水附件","unit":"个","qunit":"10个","factor":10,"defDn":150,"tiers":[{"max":50,"q":"8-953","qn":"虹吸式雨水斗 公称直径50mm以内"},{"max":100,"q":"8-954","qn":"虹吸式雨水斗 公称直径100mm以内"},{"max":150,"q":"8-955","qn":"虹吸式雨水斗 公称直径150mm以内"}]},"waterDispenser":{"code":"031003018","lname":"饮水器","unit":"台","qunit":"10台","factor":10,"q":"8-987","qn":"饮水器"},"greaseTrap":{"code":"031003019","lname":"隔油器","unit":"台","qunit":"10台","factor":10,"defDn":100,"forms":{"ground":{"l":"地上式","tiers":[{"max":50,"q":"8-1007","qn":"隔油器 地上式 DN50"},{"max":80,"q":"8-1008","qn":"隔油器 地上式 DN80"},{"max":100,"q":"8-1009","qn":"隔油器 地上式 DN100"}]},"hang":{"l":"悬挂式","tiers":[{"max":50,"q":"8-1010","qn":"隔油器 悬挂式 DN50"},{"max":100,"q":"8-1011","qn":"隔油器 悬挂式 DN100"},{"max":150,"q":"8-1012","qn":"隔油器 悬挂式 DN150"}]}}}},"QUOTA_BASE":{"7-74":1350.83,"8-1":91.3,"8-2":92.39,"8-3":94.57,"8-4":96.94,"8-5":107.88,"8-6":126.94,"8-7":143.78,"8-8":180.07,"8-9":229.77,"8-10":312.48,"8-11":343.34,"8-12":91.04,"8-13":91.88,"8-14":94.03,"8-15":96.14,"8-210":273.37,"8-224":540.43}};

  function S(v) { return String(v == null ? '' : v); }
  function r2(n) { return Math.round(n * 100) / 100; }

  /* ---------------- 通用：就近向上取档 ---------------- */
  function nearIdx(list, dn) {
    if (!(dn > 0)) return 0;
    for (var i = 0; i < list.length; i++) if (dn <= list[i]) return i;
    return list.length - 1;
  }
  function interp(table, dn) {          // 原版 interpPrice：精确→就近向上→超限取最大档
    if (!table) return null;
    var keys = Object.keys(table).map(Number).sort(function (a, b) { return a - b; });
    if (!keys.length) return null;
    if (!(dn > 0)) dn = keys[0];
    if (table[dn] !== undefined) return { price: table[dn], tier: dn, exact: true };
    for (var i = 0; i < keys.length; i++) if (dn <= keys[i]) return { price: table[keys[i]], tier: keys[i], exact: false };
    var last = keys[keys.length - 1];
    return { price: table[last], tier: last, exact: false, overflow: true };
  }
  function tierPrice(tiers, dn) {       // [{max,price}] 形式
    if (!tiers || !tiers.length) return null;
    if (!(dn > 0)) return { price: tiers[0].price, tier: tiers[0].max };
    for (var i = 0; i < tiers.length; i++) if (dn <= tiers[i].max) return { price: tiers[i].price, tier: tiers[i].max };
    var last = tiers[tiers.length - 1];
    return { price: last.price, tier: last.max, overflow: true };
  }
  function feeOf(tbl, dn) {
    if (!tbl) return 0;
    return tbl[1][nearIdx(tbl[0], dn)];
  }

  /* ---------------- 名称解析：管径 / 材质 / 连接 / 系统 ---------------- */
  function parseDN(t) {
    var s = S(t), m;
    m = s.match(/(?:DN|ＤＮ|dn|Dn|dN)\s*[-－—]?\s*(\d{1,4})/); if (m) return +m[1];
    m = s.match(/(?:De|DE|de|φ|Φ|Ф|ф)\s*[-－—]?\s*(\d{1,4})/); if (m) return +m[1];
    m = s.match(/(\d{2,4})\s*(?:mm|毫米)/i); if (m) return +m[1];
    return null;
  }
  var MAT_LIST = [
    ['castIron', /铸铁/],
    ['stainless', /不锈钢/],
    ['copper', /铜管|紫铜|铜制/],
    ['composite', /钢塑|铝塑|衬塑|钢骨架|内衬塑/],
    ['plastic', /PP-?R|PVC|PE管|PE-?RT|PB管|PVDF|聚丙烯|聚乙烯|硬聚氯乙烯|塑料管/],
    ['galv', /镀锌/],
    ['seamless', /无缝/],
    ['welded', /焊接钢管|普通钢管|碳钢管|螺旋焊管|钢管/]
  ];
  function matOf(t) {
    var s = S(t);
    for (var i = 0; i < MAT_LIST.length; i++) if (MAT_LIST[i][1].test(s)) return MAT_LIST[i][0];
    return null;
  }
  var JOINT_LIST = [
    ['groove', /沟槽|卡箍|卡压|机械三通|机械四通/],
    ['thread', /丝扣|螺纹|丝接/],
    ['flange', /法兰(连接|接口|安装)?/],
    ['weld', /焊接连接|焊接安装|对焊|氩弧焊|电弧焊|焊接接口/],
    ['socket', /承插/],
    ['rubber', /胶圈|橡胶圈/],
    ['heat', /热熔|电熔/],
    ['glue', /粘接|胶粘/],
    ['clamp', /压接|卡套/]
  ];
  function jointOf(t) {
    var s = S(t);
    for (var i = 0; i < JOINT_LIST.length; i++) if (JOINT_LIST[i][1].test(s)) return JOINT_LIST[i][0];
    return null;
  }
  function locOf(t) { return /室外|室外埋地|外网|室外给水/.test(S(t)) ? 'out' : 'in'; }
  function mediumOf(t) {
    var s = S(t);
    if (/污水|排水|废水|雨水/.test(s)) return 'drain';
    if (/燃气/.test(s)) return 'gas';
    if (/喷淋|喷洒/.test(s)) return 'sprinkler';
    if (/消火栓/.test(s)) return 'hydrant';
    return 'water';
  }
  function isFireTxt(t) { return /喷淋|喷洒|消防|消火栓|喷头|报警阀|水流指示器|灭火|接合器|减压孔板|末端试水|湿式|干式|雨淋|水幕|水炮/.test(S(t)); }

  /* ---------------- 主材价：管道 ---------------- */
  function pipeMatPrice(mat, dn, medium) {
    var p = T.pipe, r = null, label = '';
    if (mat === 'galv') { r = interp(p.galv.price, dn); label = '镀锌钢管'; }
    else if (mat === 'castIron') {
      var g = medium === 'drain' ? p.castIron.drain : p.castIron.water;
      r = interp(g.price, dn); label = '铸铁' + (medium === 'drain' ? '排水' : '给水') + '管';
    } else if (mat === 'seamless') { r = interp(p.seamless.price, dn); label = '无缝钢管'; }
    else if (mat === 'welded') { r = interp(p.welded.price, dn); label = '焊接钢管'; }
    else if (mat === 'copper') { r = interp(p.copper.price, dn); label = '铜管'; }
    else if (mat === 'stainless') { r = interp(p.stainless.price, dn); label = '不锈钢管'; }
    else if (mat === 'composite') { r = interp((p.composite.alplastic || {}).price, dn); label = '铝塑复合管'; }
    else if (mat === 'plastic') { r = interp((p.plastic.ppr || {}).price, dn); label = 'PP-R 给水管'; }
    if (!r) return null;
    return { price: r.price, tier: r.tier, exact: r.exact, overflow: r.overflow, label: label, dnLabel: (mat === 'plastic' || mat === 'composite') ? 'De' : 'DN' };
  }

  /* ---------------- 安装费（元 / 清单单位） ---------------- */
  var INS = {
    pipe:   [[15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300], [22, 24, 26, 28, 31, 36, 44, 49, 57, 67, 78, 98, 122, 148]],
    valve:  [[15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300], [11, 12, 14, 16, 18, 22, 28, 34, 42, 52, 65, 88, 115, 140]],
    sleeve: [[25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300], [20, 22, 24, 30, 38, 44, 52, 62, 72, 92, 112, 135]],
    fitting:[[50, 65, 80, 100, 125, 150, 200, 250], [32, 38, 44, 52, 62, 72, 92, 118]],
    flange: [[50, 65, 80, 100, 125, 150, 200, 250], [26, 30, 34, 40, 46, 55, 70, 88]],
    flow:   [[50, 65, 80, 100, 125, 150, 200], [55, 62, 70, 82, 95, 110, 135]],
    orifice:[[50, 80, 100, 125, 150], [42, 48, 55, 62, 70]],
    alarm:  [[80, 100, 125, 150, 200], [150, 180, 210, 240, 320]],
    sprinkler: 24,
    hydrant: 110,
    hydrantDual: 135,
    hydrantOut: 150,
    siamese: 180,
    endTest: 70,
    bracket: 5.0,
    debug: 12,
    tank: 8000,
    pump30: 1800,
    pump55: 2600,
    san: 60,
    equip: 1200,
    gas: 900,
    autoAir: 22
  };

  /* ---------------- 阀件主材价 ---------------- */
  var VALVE_MAT = {
    reduce:  { dns: [32, 40, 50, 65, 80, 100, 125, 150, 200], prices: [120, 130, 150, 150, 220, 400, 400, 400, 700] },
    signal:  { dns: [50, 65, 80, 100, 125, 150, 200], prices: [115, 150, 190, 245, 320, 400, 620] },
    wetAlarm:{ dns: [80, 100, 125, 150, 200], prices: [1500, 1800, 2200, 2600, 3600] },
    waterHammer: { dns: [50, 65, 80, 100, 125, 150, 200, 300], prices: [380, 480, 620, 780, 980, 1266.89, 1680, 2600] },
    holdPressure: { dns: [50, 65, 80, 100, 125, 150, 200], prices: [800, 1000, 1400, 2200, 2800, 3600, 5200] },
    flex: { dns: [50, 65, 80, 100, 125, 150, 200], prices: [68, 85, 105, 130, 180, 265, 390] }
  };
  function tablePrice(tb, dn) {
    var r = tierPrice(tb.dns.map(function (d, i) { return { max: d, price: tb.prices[i] }; }), dn);
    return r ? r.price : null;
  }
  function valveKindOf(t) {
    var s = S(t);
    if (/湿式报警阀|干式报警阀|雨淋报警阀|预作用报警阀/.test(s)) return 'wetAlarm';
    if (/信号阀|信号蝶阀/.test(s)) return 'signal';
    if (/泄压阀|持压阀|持压泄压/.test(s)) return 'holdPressure';
    if (/减压阀|比例式减压/.test(s)) return 'reduce';
    if (/水锤消除器|水锤吸纳器/.test(s)) return 'waterHammer';
    if (/软接头|橡胶软接|可曲挠/.test(s)) return 'flex';
    if (/过滤器|除污器/.test(s)) return 'strainer';
    if (/止回阀|逆止阀|底阀/.test(s)) return 'check';
    if (/闸阀/.test(s)) return 'gate';
    if (/蝶阀/.test(s)) return 'butterfly';
    if (/球阀/.test(s)) return 'ball';
    if (/截止阀/.test(s)) return 'globe';
    if (/自动排气阀|放风阀|排气阀/.test(s)) return 'autoAir';
    if (/浮球阀/.test(s)) return 'float';
    if (/水位控制阀|液压水位/.test(s)) return 'level';
    if (/电磁阀/.test(s)) return 'solenoid';
    if (/阀/.test(s)) return 'globe';
    return null;
  }
  function valveMatPrice(kind, dn) {
    if (kind === 'autoAir') return { price: 95, label: '自动排气阀' };
    if (kind === 'float') return { price: tablePrice({ dns: [32, 50, 80, 100, 150], prices: [180, 240, 380, 480, 780] }, dn), label: '浮球阀' };
    if (kind === 'level') return { price: tablePrice({ dns: [50, 80, 100, 150, 200], prices: [680, 980, 1250, 1900, 2900] }, dn), label: '液压水位控制阀' };
    if (kind === 'solenoid') { var s = T.valve.solenoid; return { price: tablePrice(s, dn), label: '电磁阀' }; }
    if (VALVE_MAT[kind]) {
      var nm = { reduce: '减压阀', signal: '信号阀', wetAlarm: '湿式报警阀', waterHammer: '水锤消除器', holdPressure: '持压泄压阀', flex: '橡胶软接头' }[kind];
      return { price: tablePrice(VALVE_MAT[kind], dn), label: nm };
    }
    var map = { strainer: 'strainer', check: 'check', gate: 'gate', butterfly: 'butterfly', ball: 'ball', globe: 'globe' };
    var k = map[kind] || 'globe';
    var info = T.valve.info[k];
    if (info && info.dns && info.dns.length) {
      var r = tierPrice(info.dns.map(function (d, i) { return { max: d, price: info.prices[i] }; }), dn);
      if (r) return { price: r.price, label: info.name, source: 'info' };
    }
    var mr = interp({}, dn); // noop
    var m = T.valve.market;
    var rr = tierPrice(m.dns.map(function (d, i) { return { max: d, price: m.prices[i] }; }), dn);
    return { price: rr ? rr.price : null, label: '阀门', source: 'market' };
  }

  /* ---------------- 管道定额（分专业） ---------------- */
  function firePipeQuota(txt, dn, joint, mat) {
    var hydrant = /消火栓/.test(txt);
    var d = dn || 50;
    var main, mainName, extra = [], extraName = [], subs = [];
    if ((joint === 'thread' || (!joint && d <= 50)) && d <= 50) {
      var tdns = [25, 32, 40, 50], i = nearIdx(tdns, d);
      main = '7-' + (1 + i);
      mainName = '水喷淋镀锌钢管（螺纹连接） 公称直径' + tdns[i] + 'mm以内';
      subs.push({ code: main, name: mainName, kind: 'pipe', unit: '10m', factor: 0.1 });
      var th = hydrant ? '8-490' : '7-70';
      var thName = (hydrant ? '管道消毒冲洗 公称直径50mm以内' : '自动喷水灭火系统管网水冲洗 公称直径50mm以内');
      extra.push(th); extraName.push(thName);
      subs.push({ code: th, name: thName, kind: 'flush', unit: '100m', factor: 0.01 });
    } else {
      var gdns = [65, 80, 100, 125, 150, 200, 250], gi = nearIdx(gdns, d);
      main = '8-' + (206 + gi);
      mainName = '室内管道 钢管(沟槽连接) 公称直径' + gdns[gi] + 'mm以内';
      subs.push({ code: main, name: mainName, kind: 'pipe', unit: '10m', factor: 0.1 });
      var fid = '8-' + (220 + gi);
      var fidName = '室内管道 钢管沟槽连接管件 公称直径' + gdns[gi] + 'mm以内';
      for (var k = 0; k < 3; k++) {
        extra.push(fid);
        subs.push({ code: fid, name: fidName, kind: 'fitting', unit: '10个', factor: 0, dn: gdns[gi] });
      }
      extraName.push(fidName + ' ×3');
      if (hydrant) {
        var hdns = [50, 80, 100, 150, 200], hi = nearIdx(hdns, d);
        var fh = '8-' + (490 + hi), fhName = '管道消毒冲洗 公称直径' + hdns[hi] + 'mm以内';
        extra.push(fh);
        extraName.push(fhName);
        subs.push({ code: fh, name: fhName, kind: 'flush', unit: '100m', factor: 0.01 });
      } else {
        var fdns = [50, 65, 80, 100, 150, 200], fi = nearIdx(fdns, d);
        var fw = '7-' + (70 + fi), fwName = '自动喷水灭火系统管网水冲洗 公称直径' + fdns[fi] + 'mm以内';
        extra.push(fw);
        extraName.push(fwName);
        subs.push({ code: fw, name: fwName, kind: 'flush', unit: '100m', factor: 0.01 });
      }
    }
    return { main: main, mainName: mainName, extra: extra, extraName: extraName, subs: subs };
  }

  function waterPipeQuota(loc, mat, joint, dn, medium, txt) {
    var d = dn || 50, g, key, i, name;
    if (mat === 'galv') {
      g = T.galv[loc + '_water']; if (!g) g = T.galv.in_water;
      key = (joint === 'groove' && g.groove) ? 'groove' : 'thread';
      if (joint === 'groove' && !g.groove) key = 'thread';
      var grp = g[key]; if (!grp) return null;
      i = nearIdx(grp.dns, d);
      return { main: '8-' + (grp.start + i), mainName: grp.name + ' 公称直径' + grp.dns[i] + 'mm以内', extra: [], extraName: [] };
    }
    if (mat === 'castIron') {
      var sub = medium === 'drain' ? (loc + '_drain') : (loc + '_water');
      var gg = T.cast[sub]; if (!gg) gg = T.cast['in_' + (medium === 'drain' ? 'drain' : 'water')];
      if (!gg) return null;
      var jk, jnote = '';
      if (/青铅|铅接口/.test(txt)) jk = 'lead';
      else if (/膨胀水泥/.test(txt)) jk = 'expand';
      else if (/石棉/.test(txt)) jk = 'asbestos';
      else if (/胶圈|橡胶圈/.test(txt)) jk = 'rubber';
      else if (/水泥/.test(txt)) jk = 'cement';
      else jk = medium === 'drain' ? 'cement' : 'lead';
      if (!gg[jk]) { jnote = '接口形式无对应子目，按' + gg[Object.keys(gg)[0]].name.split('(')[1].replace(')', '') + '套用'; jk = Object.keys(gg)[0]; }
      var pick = gg[jk];
      i = nearIdx(pick.dns, d);
      return { main: '8-' + (pick.start + i), mainName: pick.name + ' 公称直径' + pick.dns[i] + 'mm以内', extra: [], extraName: [], note: jnote };
    }
    var list = T.groups[mat]; if (!list) return null;
    var jn = joint || (mat === 'plastic' ? 'heat' : 'weld');
    var cand = null;
    for (var k = 0; k < list.length; k++) if (list[k].loc === loc && list[k].joint === jn) { cand = list[k]; break; }
    if (!cand) for (var k2 = 0; k2 < list.length; k2++) if (list[k2].loc === loc) { cand = list[k2]; break; }
    if (!cand) cand = list[0];
    i = nearIdx(cand.dns, d);
    return { main: '8-' + (cand.start + i), mainName: cand.name + ' 公称直径' + cand.dns[i] + 'mm以内', extra: [], extraName: [] };
  }

  /* ---------------- 洁具 ---------------- */
  var SAN_ORDER = [
    ['showerRoom', /淋浴间|淋浴房/], ['siphonHead', /虹吸雨水斗/], ['rainHead', /雨水斗/],
    ['floorDrain', /地漏/], ['cleanout', /扫除口|清扫口/], ['greaseTrap', /隔油器|隔油池/],
    ['heatExchanger', /热交换器|换热器/], ['steamHeater', /蒸汽加热器/], ['boiler', /开水炉|开水器/],
    ['waterHeater', /热水器/], ['waterDispenser', /饮水器|饮水机/], ['handDryer', /烘手器|干手器/],
    ['flushDevice', /冲洗阀|冲洗器/], ['washbasin', /洗脸盆|洗手盆|台盆/], ['sink', /洗涤盆/],
    ['labSink', /化验盆/], ['bidet', /净身盆|妇洗器/], ['bathtub', /浴缸/],
    ['toilet', /大便器|坐便|蹲便/], ['urinal', /小便器|小便斗/], ['shower', /淋浴器|花洒/], ['faucet', /水嘴|龙头/]
  ];
  function sanCatOf(t) {
    var s = S(t);
    for (var i = 0; i < SAN_ORDER.length; i++) if (SAN_ORDER[i][1].test(s)) return SAN_ORDER[i][0];
    return null;
  }

  /* ---------------- 补项（原版亦补项，但给出合理主材设备价） ---------------- */
  var FB = [
    { re: /残值/, name: '材料设备残值扣除', unit: '项', price: 0, ins: 2000 },
    { re: /修补|恢复|封堵/, name: '拆除后修补', unit: '项', price: 800, ins: 2200 },
    { re: /拆除/, name: '拆除（管道/设备）', unit: 'm', price: 8, ins: 14, unitAware: true },
    { re: /电伴热/, name: '电伴热带', unit: 'm', price: 38, ins: 12 },
    { re: /灭火器.*(ABC5|5KG|5kg)/, name: '手提式磷酸铵盐干粉灭火器 MF/ABC5', unit: '具', price: 180, ins: 8 },
    { re: /灭火器.*(ABC3|3KG|3kg)/, name: '手提式磷酸铵盐干粉灭火器 MF/ABC3', unit: '具', price: 120, ins: 8 },
    { re: /灭火器/, name: '手提式灭火器', unit: '具', price: 150, ins: 8 },
    { re: /软管卷盘/, name: '消防软管卷盘', unit: '个', price: 480, ins: 40 },
    { re: /超细干粉|悬挂式.*干粉/, name: '悬挂式超细干粉灭火装置', unit: '套', price: 380, ins: 35 },
    { re: /稳压装置|稳压设备|增压稳压/, name: '消防增压稳压设备', unit: '套', price: 12000, ins: 1200 },
    { re: /流量仪表|流量计/, name: '流量仪表', unit: '台', price: 4500, ins: 320 },
    { re: /压力开关/, name: '压力开关', unit: '个', price: 260, ins: 35 },
    { re: /末端试水/, name: '末端试水装置（含试水接头、压力表、截止阀）', unit: '组', price: 320, ins: 70 }
  ];
  /* 拆除类：按计量单位区分「管道/线槽（每 m）」与「设备/器具（每台套）」，
     避免项目特征里出现「设备」二字就把 1000 多米管道拆除按整套 2000 元计列 */
  var UNIT_M = /^(m|m2|m3|米|平方米|立方米|kg|t|根|延长米)$/i;
  function fbOf(txt, name, unit) {
    var u = S(unit).replace(/\s/g, '');
    var i, f;
    /* 第一遍只看「项目名称」：项目特征常被招标文件模板串行复用（如管道拆除行写着「残值扣除」），
       不能让特征文本覆盖名称语义 */
    for (i = 0; i < FB.length; i++) if (FB[i].re.test(S(name))) return FB[i];
    /* 第二遍再看「名称 + 项目特征」 */
    for (i = 0; i < FB.length; i++) {
      f = FB[i];
      if (!f.re.test(txt)) continue;
      if (f.unitAware && !UNIT_M.test(u)) {
        return { name: '拆除（设备/器具）', unit: u || '项', price: 600, ins: 1800 };
      }
      return f;
    }
    return null;
  }
  function gasPrice(txt) {
    var s = S(txt);
    if (/启动瓶|氮气|N2/.test(s)) return 1800;
    if (/120L|110KG|110kg/.test(s)) return 24000;
    if (/70L/.test(s) && /60KG|60kg/.test(s)) return 13800;
    if (/70L/.test(s) && /50KG|50kg/.test(s)) return 12800;
    if (/40L|12KG|12kg/.test(s)) return 5800;
    return 8000;
  }

  /* ---------------- 主匹配 ---------------- */
  function match(item, profKey) {
    if (profKey !== 'water' && profKey !== 'fire') return null;   // 内核仅接管给排水 / 消防
    var name = S(item.name), feat = S(item.feature), unit = S(item.unit) || '个';
    var txt = name + ' ' + feat;
    var fire = profKey === 'fire';
    var dn = parseDN(txt);

    /* ① 洁具（原版 sanCatOf 优先级） */
    var sc = sanCatOf(name) || sanCatOf(txt);
    if (sc && T.sdef[sc]) {
      var d0 = T.sdef[sc];
      var q = d0.q, qn = d0.qn, optL = '';
      if (d0.opts && d0.opts.length) {
        var pick = d0.opts[0];
        if (/感应|光电/.test(txt)) pick = d0.opts.filter(function (o) { return o.k === 'sensor'; })[0] || pick;
        else if (/蹲/.test(txt)) pick = d0.opts.filter(function (o) { return o.k === 'squat'; })[0] || pick;
        else if (/坐/.test(txt)) pick = d0.opts.filter(function (o) { return o.k === 'seat'; })[0] || pick;
        q = pick.q; qn = pick.qn; optL = pick.l;
      } else if (d0.tiers) {
        var dd = dn || d0.defDn || 100;
        var tr = d0.tiers[0];
        for (var i = 0; i < d0.tiers.length; i++) if (dd <= d0.tiers[i].max) { tr = d0.tiers[i]; break; }
        q = tr.q; qn = tr.qn;
      }
      var sanp = T.san.items[sc] || {};
      var mp = sanp.price;
      if (sanp.opts) mp = /感应|光电/.test(txt) ? sanp.opts.sensor : (/蹲/.test(txt) ? sanp.opts.squat : (/坐/.test(txt) ? sanp.opts.seat : sanp.opts.normal));
      if (mp == null) mp = 600;
      return { ok: true, cat: 'san', quota: q || '', quotaName: qn || d0.lname, unit: d0.unit || unit,
        matName: sanp.name || d0.lname, matPrice: mp, ins: INS.san, base: r2(mp + INS.san),
        note: optL ? '形式：' + optL : '' };
    }

    /* ② 套管（原版 6-3003~ / 6-2977~ / 6-3029~） */
    if (/套管/.test(name)) {
      var sd = dn || 100, kind, q2, qn2, extra = [], extraName = [];
      if (/柔性防水/.test(txt)) {
        var fdns = [50, 65, 80, 100, 125, 150, 200, 250, 300, 350, 400, 450, 500], fi = nearIdx(fdns, sd);
        q2 = '6-' + (2977 + fi); qn2 = '柔性防水套管制作 公称直径' + fdns[fi] + 'mm以内';
      } else if (/刚性防水|防水套管/.test(txt)) {
        var rdns = [50, 65, 80, 100, 125, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000], ri = nearIdx(rdns, sd);
        q2 = '6-' + (3003 + ri); qn2 = '刚性防水套管制作 公称直径' + rdns[ri] + 'mm以内';
        extra = ['6-3023']; extraName = ['刚性防水套管安装 公称直径' + rdns[ri] + 'mm以内'];
      } else {
        var gdns2 = [50, 65, 80, 100, 125, 150, 200, 250, 300], gi2 = nearIdx(gdns2, sd);
        q2 = '6-' + (3029 + gi2); qn2 = '一般穿墙套管制作、安装 公称直径' + gdns2[gi2] + 'mm以内';
      }
      var sdn = [50, 65, 80, 100, 125, 150, 200, 250, 300], sps = [65, 85, 105, 140, 180, 220, 320, 420, 520];
      var mpS = sps[nearIdx(sdn, sd)];
      var insS = feeOf(INS.sleeve, sd);
      var subsS = [{ code: q2, name: qn2, kind: 'main', unit: '个', factor: 1 }];
      for (var ei = 0; ei < extra.length; ei++) subsS.push({ code: extra[ei], name: extraName[ei], kind: 'sub', unit: '个', factor: 1 });
      return { ok: true, cat: 'sleeve', quota: q2, quotaName: qn2, unit: '个', subs: subsS,
        matName: /防水/.test(txt) ? '钢制防水套管' : '钢套管', matPrice: mpS, ins: insS, base: r2(mpS + insS), note: '' };
    }

    /* ③ 支架 / 保温 */
    if (/支架|支吊架/.test(name)) {
      var mpB = T.aux.bracket.steel;
      return { ok: true, cat: 'bracket', quota: '7-138', quotaName: '管道支吊架制作、安装 管道支吊架', unit: 'kg',
        quotaUnit: '100kg', quotaFactor: 0.01,
        matName: '型钢（角钢、槽钢）', matPrice: mpB, ins: INS.bracket, base: r2(mpB + INS.bracket), note: '' };
    }
    if (/保温|绝热/.test(name) && /m3|立方米|m³/i.test(unit)) {
      var rub = /橡塑/.test(txt);
      var mpI = rub ? T.aux.insul.rubber.price : T.aux.insul.glass.price;
      return { ok: true, cat: 'insul', quota: rub ? '11-582' : '11-647', quotaName: rub ? '橡塑保温（m³）' : '离心玻璃棉保温（m³）', unit: 'm³',
        matName: rub ? '橡塑保温材料' : '离心玻璃棉', matPrice: mpI, ins: 320, base: r2(mpI + 320), note: '' };
    }

    /* ③.5 末端试水装置（原版误套压力表，此处按成套设备补项） */
    if (/末端试水/.test(name)) {
      var ep0 = tierPrice(T.firew.testDevice.tiers, dn || 25).price;
      return { ok: true, cat: 'endTest', quota: '', quotaName: '末端试水装置（含试水接头、压力表、截止阀）', unit: '组',
        matName: '末端试水装置', matPrice: ep0, ins: INS.endTest, base: r2(ep0 + INS.endTest), fallback: true,
        note: '无独立定额子目，按合理主材价＋安装费估算' };
    }

    /* ④ 仪表 */
    if (/压力仪表|压力表|真空表/.test(name)) {
      return { ok: true, cat: 'inst', quota: '10-25', quotaName: '压力仪表 压力表、真空表 就地', unit: '台',
        matName: '压力表（含表弯、旋塞）', matPrice: 47.86, ins: 45, base: r2(47.86 + 45), note: '' };
    }

    /* ⑤ 消防专用 */
    if (fire || isFireTxt(txt)) {
      var fr = fireMatch(txt, name, dn, unit, profKey);
      if (fr) return fr;
    }

    /* ⑥ 阀件 */
    var vk = valveKindOf(name) || valveKindOf(txt);
    if (vk) {
      var vd = dn || 50, vmp = valveMatPrice(vk, vd);
      if (vmp && vmp.price != null) {
        var insV = feeOf(INS.valve, vd);
        if (vk === 'flex') insV = insV + 6;
        if (vk === 'strainer') insV = Math.round(insV * 1.1);
        if (vk === 'reduce') insV = Math.round(insV * 1.3);
        if (vk === 'signal') insV = insV + 25;
        if (vk === 'wetAlarm') insV = feeOf(INS.alarm, vd);
        if (vk === 'waterHammer') insV = Math.round(insV * 1.2);
        if (vk === 'autoAir') insV = INS.autoAir;
        var vq;
        if (vk === 'autoAir') vq = '8-682';
        else if (vk === 'flex') vq = '8-' + (819 + nearIdx([50, 65, 80, 100, 125, 150, 200, 250, 300, 350, 400], vd));
        else if (vk === 'waterHammer') vq = '5-' + (289 + nearIdx([50, 65, 80, 100, 125, 150, 200, 300], vd));
        else vq = vd <= 50 ? ('8-' + (579 + nearIdx([15, 20, 25, 32, 40, 50], vd)))
                           : ('8-' + (620 + nearIdx([65, 80, 100, 125, 150, 200, 250, 300, 350, 400], vd)));
        var vqn = (vd <= 50 ? '螺纹阀门' : '焊接法兰阀门') + ' 公称直径' + (vd <= 50 ? [15, 20, 25, 32, 40, 50][nearIdx([15, 20, 25, 32, 40, 50], vd)] : [65, 80, 100, 125, 150, 200, 250, 300, 350, 400][nearIdx([65, 80, 100, 125, 150, 200, 250, 300, 350, 400], vd)]) + 'mm以内';
        return { ok: true, cat: 'valve', quota: vq, quotaName: vqn, unit: '个',
          matName: vmp.label, matPrice: vmp.price, ins: insV, base: r2(vmp.price + insV), note: '' };
      }
    }

    /* ⑦ 设备：水箱 / 泵 / 气压罐 */
    if (/水箱/.test(name)) {
      var vol = null, mv = name.match(/(\d+(?:\.\d+)?)\s*(?:m3|m³|立方米)/i);
      if (mv) vol = parseFloat(mv[1]);
      var dim = name.match(/(\d+(?:\.\d+)?)\s*[*×xX]\s*(\d+(?:\.\d+)?)\s*[*×xX]\s*(\d+(?:\.\d+)?)/);
      if (!vol && dim) {
        vol = parseFloat(dim[1]) * parseFloat(dim[2]) * parseFloat(dim[3]);
        if (vol > 1000) vol = vol / 1e9;          // 6000×3500×2700(mm) → m³
      }
      if (!vol || !isFinite(vol)) vol = 20;
      vol = Math.min(Math.max(vol, 1), 500);
      var tds = [5, 10, 15, 20, 30, 40, 50, 60, 75, 100], ti = nearIdx(tds, vol);
      var mpT = Math.round(Number(vol) * 1320) || 26000;
      return { ok: true, cat: 'tank', quota: '8-' + (910 + ti), quotaName: '整体水箱安装 水箱总容量' + tds[ti] + 'm³以内', unit: '座',
        matName: '不锈钢装配式水箱（' + Number(vol).toFixed(1) + 'm³）', matPrice: mpT, ins: INS.tank, base: r2(mpT + INS.tank), note: '' };
    }
    if (/泵/.test(name) && !/泵房|接合器/.test(name)) {
      var kw = null, mk = name.match(/(\d+(?:\.\d+)?)\s*(?:kW|KW|kw|千瓦)/);
      if (mk) kw = parseFloat(mk[1]);
      var isSpray = /喷淋/.test(txt);
      var mpP = kw ? Math.round(kw * (isSpray ? 400 : 450) + 3000) : (isSpray ? 21000 : 13000);
      var insP = (kw && kw >= 45) ? INS.pump55 : INS.pump30;
      return { ok: true, cat: 'pump', quota: '1-690', quotaName: '离心式泵安装 ' + (kw ? kw + 'kW以内' : ''), unit: '台',
        matName: (isSpray ? '喷淋泵' : '消防泵') + (kw ? ' ' + kw + 'kW' : ''), matPrice: mpP, ins: insP, base: r2(mpP + insP), note: '' };
    }

    /* ⑦.5 沟槽管件 / 法兰（原版并入管道定额，此处单列管件子目） */
    if (/弯头|三通|四通|异径|大小头|管件|法兰/.test(name)) {
      var gd = dn || 100;
      var gdns3 = [65, 80, 100, 125, 150, 200, 250], gi3 = nearIdx(gdns3, gd);
      var isFl = /法兰/.test(name);
      var isTee = /三通|四通|异径|大小头/.test(name);
      var matTbl = isFl ? [38, 44, 55, 70, 88, 120, 165]
                  : (isTee ? [52, 65, 82, 105, 135, 200, 290] : [40, 50, 62, 80, 105, 160, 230]);
      var mpJ = matTbl[gi3];
      var insJ = feeOf(INS.fitting, gd);
      return { ok: true, cat: 'fitting', quota: '8-' + (220 + gi3),
        quotaName: '室内管道 钢管沟槽连接管件 公称直径' + gdns3[gi3] + 'mm以内' + (isFl ? '（沟槽法兰按管件子目套用）' : ''),
        unit: '个', matName: (isFl ? '沟槽法兰' : (isTee ? '沟槽三通/异径管' : '沟槽弯头')) + ' DN' + gdns3[gi3],
        matPrice: mpJ, ins: insJ, base: r2(mpJ + insJ), note: '' };
    }

    /* ⑧ 管道 */
    var mat = matOf(name) || matOf(txt);
    if (mat && /管/.test(name) && !/管件|弯头|三通|法兰/.test(name)) {
      var jt = jointOf(name) || jointOf(txt);
      var loc = locOf(txt), med = mediumOf(txt);
      var d = dn || 50;
      var qr, isFirePipe = false;
      if (fire || isFireTxt(txt)) { qr = firePipeQuota(txt, d, jt, mat); isFirePipe = true; }
      else { qr = waterPipeQuota(loc, mat, jt, d, med, txt); }
      if (qr && qr.main) {
        var mpp = pipeMatPrice(mat, d, med);
        if (mpp) {
          var insP2 = feeOf(INS.pipe, d);
          var base = mpp.price + insP2;
          var qn3 = qr.mainName;
          if (qr.extraName && qr.extraName.length) qn3 += ' ＋ ' + qr.extraName.join(' ＋ ');
          return { ok: true, cat: 'pipe', quota: qr.main, quotaName: qn3, unit: 'm',
            subs: qr.subs || null, matUnit: 'm', matFactor: 1.02, dn: d,
            matName: mpp.label + ' ' + mpp.dnLabel + (d || ''), matPrice: mpp.price, ins: insP2, base: r2(base),
            note: [(mpp.exact ? '' : '主材价按 ' + mpp.dnLabel + mpp.tier + ' 档就近取定'), (mpp.overflow ? '已超常用最大档，请核对' : ''), (qr.note || '')].filter(Boolean).join('；') };
        }
      }
    }

    /* ⑨ 补项（合理主材设备价，仍标补项待复核） */
    var fb = fbOf(txt, name, unit);
    if (fb) {
      var mpF = fb.price;
      return { ok: true, cat: 'fallback', quota: '', quotaName: fb.name, unit: fb.unit || unit,
        matName: fb.name, matPrice: mpF, ins: fb.ins, base: r2(mpF + fb.ins), fallback: true, note: '无对应定额子目，按合理主材价＋安装费估算' };
    }
    return null;
  }

  /* ---------------- 消防专用子匹配 ---------------- */
  function fireMatch(txt, name, dn, unit, profKey) {
    var d = dn || 0;
    // 喷头
    if (/喷头/.test(name)) {
      var side = /边墙/.test(txt);
      var mp = side ? T.firew.sprinklerSide.price : T.firew.sprinkler.price;
      var ins = INS.sprinkler;
      return { ok: true, cat: 'sprinkler', quota: '7-11', quotaName: '水喷淋喷头安装（有吊顶 DN15）', unit: '个',
        matName: side ? '边墙型喷头' : '下垂型/直立型玻璃球喷头 68℃', matPrice: mp, ins: ins, base: r2(mp + ins), note: '' };
    }
    // 水流指示器
    if (/水流指示器/.test(name)) {
      var tp = tierPrice(T.firew.flowIndicator.tiers, d || 100);
      var qf, qnf;
      if ((d || 100) <= 50) { qf = '7-22'; qnf = '水流指示器安装 螺纹连接 公称直径50mm以内'; }
      else if ((d || 100) <= 100) { qf = '7-25'; qnf = '水流指示器安装 螺纹连接 公称直径100mm以内'; }
      else { qf = '7-29'; qnf = '水流指示器安装 法兰连接 公称直径150mm以内'; }
      var insF = feeOf(INS.flow, d || 100);
      return { ok: true, cat: 'flowIndicator', quota: qf, quotaName: qnf, unit: '个',
        matName: '马鞍式水流指示器（含桨片）', matPrice: tp.price, ins: insF, base: r2(tp.price + insF), note: '' };
    }
    // 减压孔板
    if (/减压孔板/.test(name)) {
      var op = tierPrice(T.firew.orifice.tiers, d || 100);
      var qo = (d || 100) <= 50 ? '7-31' : ((d || 100) <= 100 ? '7-33' : '7-35');
      var qno = '减压孔板安装 公称直径' + ((d || 100) <= 50 ? 50 : ((d || 100) <= 100 ? 100 : 150)) + 'mm以内';
      var insO = feeOf(INS.orifice, d || 100);
      return { ok: true, cat: 'orifice', quota: qo, quotaName: qno, unit: '个',
        matName: '不锈钢减压孔板（含法兰）', matPrice: op.price, ins: insO, base: r2(op.price + insO), note: '' };
    }
    // 系统调试（优先于消火栓，避免"消火栓灭火系统调试"被套成消火栓安装）
    if (/调试/.test(name)) {
      var qd = /喷淋|喷洒/.test(txt) ? '7-216' : (/报警/.test(txt) ? '7-217' : '7-215');
      var qnd = /喷淋|喷洒/.test(txt) ? '水灭火控制装置调试 自动喷水灭火系统' : (/报警/.test(txt) ? '水灭火控制装置调试 火灾报警系统' : '水灭火控制装置调试 消火栓灭火系统');
      return { ok: true, cat: 'debug', quota: qd, quotaName: qnd, unit: '点',
        matName: '调试（不计主材）', matPrice: 0, ins: INS.debug, base: r2(INS.debug), note: '不计主材' };
    }
    // 消火栓
    if (/消火栓/.test(name) && !/稳压|接合器|箱内|调试/.test(name)) {
      var out = /室外/.test(txt);
      var dual = /双栓/.test(txt);
      if (out) {
        return { ok: true, cat: 'hydrant', quota: '7-56', quotaName: '室外消火栓安装 地下式 公称直径150mm以内', unit: '套',
          matName: '地下式室外消火栓 1.0MPa 浅型', matPrice: T.firew.hydrantOut.price, ins: INS.hydrantOut,
          base: r2(T.firew.hydrantOut.price + INS.hydrantOut), note: '' };
      }
      var hp = dual ? T.firew.hydrantInDual.price : tierPrice(T.firew.hydrantIn.tiers, d || 65).price;
      var insH = dual ? INS.hydrantDual : INS.hydrant;
      return { ok: true, cat: 'hydrant', quota: dual ? '7-54' : '7-53',
        quotaName: '室内消火栓安装 公称直径65mm以内 ' + (dual ? '双栓' : '单栓'), unit: '套',
        matName: dual ? '双栓消火栓箱（含2×DN65栓口、2支水枪、2×25m水带）' : '单栓消火栓箱（含DN65栓口、水枪、25m衬胶水带）',
        matPrice: hp, ins: insH, base: r2(hp + insH), note: /试验/.test(txt) ? '试验消火栓，按单栓套用' : '' };
    }
    // 水泵接合器
    if (/接合器/.test(name)) {
      var sp = tierPrice(T.firew.siamese.tiers, d || 150).price;
      return { ok: true, cat: 'siamese', quota: '7-56', quotaName: '消防水泵接合器安装 地下式 公称直径150mm以内', unit: '套',
        matName: '地下式消防水泵接合器（含安全阀、止回阀、闸阀）', matPrice: sp, ins: INS.siamese, base: r2(sp + INS.siamese), note: '' };
    }
    // 末端试水装置
    if (/末端试水/.test(name)) {
      var ep = tierPrice(T.firew.testDevice.tiers, d || 25).price;
      return { ok: true, cat: 'endTest', quota: '', quotaName: '末端试水装置（含试水接头、压力表、截止阀）', unit: '组',
        matName: '末端试水装置', matPrice: ep, ins: INS.endTest, base: r2(ep + INS.endTest), fallback: true,
        note: '无独立定额子目，按合理主材价＋安装费估算' };
    }
    // 气体灭火
    if (/七氟丙烷|IG-?541|二氧化碳灭火|气体灭火/.test(txt)) {
      var gp = gasPrice(txt);
      return { ok: true, cat: 'gas', quota: '', quotaName: '七氟丙烷气体灭火装置（成套）', unit: '套',
        matName: '七氟丙烷灭火装置（含钢瓶、阀件、喷头）', matPrice: gp, ins: INS.gas, base: r2(gp + INS.gas), fallback: true,
        note: '成套设备，按设备价＋安装费估算，待厂家询价复核' };
    }
    // 湿式报警阀等
    if (/报警阀/.test(name)) {
      var ap = tablePrice(VALVE_MAT.wetAlarm, d || 150);
      var insA = feeOf(INS.alarm, d || 150);
      return { ok: true, cat: 'alarmValve', quota: '8-' + (620 + nearIdx([65, 80, 100, 125, 150, 200, 250, 300, 350, 400], d || 150)),
        quotaName: '焊接法兰阀门 公称直径' + (d || 150) + 'mm以内（湿式报警阀）', unit: '个',
        matName: '湿式报警阀', matPrice: ap, ins: insA, base: r2(ap + insA), note: '主材按湿式报警阀成套价调整' };
    }
    return null;
  }

  /* ---------------- 对外 ---------------- */
  function matchItem(item, profKey) {
    var r = null;
    try { r = match(item, profKey); } catch (e) { r = null; }
    if (!r) return null;
    if (r.base == null || !isFinite(r.base) || r.base <= 0) {
      if (r.matPrice != null && r.ins != null) r.base = r2(r.matPrice + r.ins);
      else return null;
    }
    r.version = VERSION;
    return r;
  }

  global.BID_RULES = {
    VERSION: VERSION,
    match: matchItem,
    _parseDN: parseDN, _matOf: matOf, _jointOf: jointOf, _sanCatOf: sanCatOf,
    _valveKindOf: valveKindOf, _INS: INS,
    QUOTA_BASE: T.QUOTA_BASE || {},
    coverage: function () { return Object.keys(T.sdef).length + ' 类洁具 / ' + Object.keys(T.groups).length + ' 类管材 / 消防水 9 类'; }
  };
})(typeof window !== 'undefined' ? window : this);
