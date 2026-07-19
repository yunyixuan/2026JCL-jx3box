// JCL 配置常量
const JCL_CONFIG = {
    // 心法 → 颜色映射
    Kungfu_to_color: {
        '10000': ["#ffffff", '#江湖'],
        '10002': ["#ffb45f", '#洗髓经'], '10003': ["#ffb45f", '#易筋经'],
        '100069': ["#ffb45f", '#洗髓经·悟'], '100053': ["#ffb45f", '#易筋经·悟'],
        '10028': ["#c598ff", '#离经易道'], '10021': ["#c598ff", '#花间游'],
        '100411': ["#c598ff", '#离经易道·悟'], '100408': ["#c598ff", '#花间游·悟'],
        '10026': ["#ff7053", '#傲血战意'], '10062': ["#ff7053", '#铁牢律'],
        '100406': ["#ff7053", '#傲血战意·悟'], '100407': ["#ff7053", '#铁牢律·悟'],
        '10014': ["#16d8d8", '#紫霞功'], '10015': ["#16d8d8", '#太虚剑意'],
        '100398': ["#16d8d8", '#紫霞功·悟'], '100389': ["#16d8d8", '#太虚剑意·悟'],
        '10080': ["#ff81af", '#云裳心经'], '10081': ["#ff81af", '#冰心诀'],
        '100409': ["#ff81af", '#云裳心经·悟'], '100410': ["#ff81af", '#冰心诀·悟'],
        '10176': ["#2A70BF", '#补天诀'], '10175': ["#2A70BF", '#毒经'],
        '100655': ["#2A70BF", '#补天诀·悟'], '100654': ["#2A70BF", '#毒经·悟'],
        '10225': ["#7ab636", '#天罗诡道'], '10224': ["#7ab636", '#惊羽诀'],
        '101734': ["#7ab636", '#天罗诡道·悟'], '101716': ["#7ab636", '#惊羽诀·悟'],
        '10145': ["#D6D410", '#山居剑意'], '10144': ["#D6D410", '#山居剑意'],
        '100726': ["#D6D410", '#山居剑意·悟'], '100725': ["#D6D410", '#山居剑意·悟'],
        '10243': ["#f0465f", '#明尊琉璃体'], '10242': ["#f0465f", '#焚影圣诀'],
        '100631': ["#f0465f", '#明尊琉璃体·悟'], '100618': ["#f0465f", '#焚影圣诀·悟'],
        '10448': ["#64fab4", '#相知'], '10447': ["#64fab4", '#莫问'],
        '101125': ["#64fab4", '#相知·悟'], '101124': ["#64fab4", '#莫问·悟'],
        '10268': ["#cd863f", '#笑尘诀'], '100651': ["#cd863f", '#笑尘诀·悟'],
        '10615': ["#a753fb", '#太玄经'], '101450': ["#a753fb", '#太玄经·悟'],
        '10585': ["#a10922", '#隐龙诀'], '101173': ["#a10922", '#隐龙诀·悟'],
        '10533': ["#abe4fa", '#凌海诀'], '101090': ["#abe4fa", '#凌海诀·悟'],
        '10464': ["#6a6bbd", '#北傲诀'], '100994': ["#6a6bbd", '#北傲诀·悟'],
        '10389': ["#b33c00", '#铁骨衣'], '10390': ["#b33c00", '#分山劲'],
        '101025': ["#b33c00", '#铁骨衣·悟'], '101024': ["#b33c00", '#分山劲·悟'],
        '10626': ["#0F968B", '#灵素'], '10627': ["#0F968B", '#无方'],
        '101374': ["#0F968B", '#灵素·悟'], '101355': ["#0F968B", '#无方·悟'],
        '10698': ["#6BB7F2", '#孤锋诀'], '101375': ["#6BB7F2", '#孤锋诀·悟'],
        '10756': ["#987820", '#山海心诀'], '101740': ["#987820", '#山海心诀·悟'],
        '10786': ["#85d4f2", '#周天功'], '102278': ["#85d4f2", '#周天功·悟'],
        '10821': ["#6b82f1", '#无相楼'], '102393': ["#6b82f1", '#无相楼·悟'],
    },

    // 治疗心法颜色
    healer_color: {
        '#云裳心经': '#FFC1D8', '#离经易道': '#E2CBFF',
        '#补天诀': '#BFD7F2', '#相知': '#B1F9D7', '#灵素': '#A9E0DB',
    },

    // 事件类型映射
    out_skillorbuff: { '1': 'skill', '2': 'buff' },
    out_say_type: { '14': "近聊", '16': '地图', '22': '世界频道' },
    out_combat_type: { 'true': '进入战斗', 'false': '离开战斗' },
    out_buff_type: { 'true': '消失', 'false': '获取' },

    // 母技能归类
    primary_skill: [
        '10572','10261','10213','10071','10005','10082','10622','10623','10624','10625',
        '10017','10023','10024','10061','10070','10068','10072','10069',
        '10171','10172','10173','10174','10440','10441','10443','10442',
        '10018','10019','10089','10088','10219','10220','10216','10218',
        '10000','10009','10011','10012','10383','10384','10385','10386',
        '10590','10589','10588','10586','10031','10033','10034','10032',
        '10264','10265','10263','10296','10146','10148','10149','10150',
        '10467','10468','10466','10465','10235','10236','10238','10237',
        '10614','10617','10618','10619','10535','10541','10540','10539',
        '10708','10707','10706','10697','10760','10759','10755','10761',
        '100002','10780','10781','10782','10783','10853','10852','10851','10820'
    ],

    primarymore_skill: [
        '36292','32742','17587','15039','30769','30855','30856','32381',
        '35661','37267','37316','34344','36099','2209','38511','38438','38806'
    ],

    // 子技能归类
    sub_skill: [
        '24785','10066','10134','10135','10106','10254','10285','10160','10227','10226',
        '10450','10287','10249','10633','10022','10073','10288','10191','10280',
        '10446','10027','10221','10462','10037','10393','10001','10196','10100',
        '10271','10299','10269','10103','10239','10587','10592','10593','10469',
        '10151','10291','10161','10621','10077','10567','10534','10101','10710',
        '10036','10076','10102','10078','10104','10193','10194','10248','10628','10629',
        '10757','10762','10763','0','100009','100026','100037','100040','100078',
        '100083','100085','100093','100109','100112','100352','100384','100392',
        '100393','100394','100420','100432','100446','100457','100485','100509',
        '100521','100555','100568','100575','100576','100583','100605','100619',
        '100621','100625','100626','100627','100628','100629','100630','100639',
        '100640','100641','100643','100652','100656','100658','100659','100681',
        '100682','100683','100724','100729','100848','100915','100950','100995',
        '100996','100997','100998','101026','101027','101028','101092','101093',
        '101094','101095','101126','101127','101128','101129','101130','101131',
        '101175','101323','101356','101376','101377','101378','101379','101401',
        '101418','101431','101451','101465','101472','101717','101718','101719',
        '101720','101744','101745','101747','101748','101749','101750','101751',
        '101874','101942','101992','101993','102090','102110','10854','10855'
    ],

    // CSV 表头
    csvTitle: ["时分秒", "帧数", "时间秒", "毫秒", "事件",
        "触发者", "目标", "ID", "level", "技能数值", "技能", "描述", "注释",
        "stack/cast", "action", "skilltype", "npcState", "触发者id", "目标id", "skilllog"],

    // API基础URL
    apiBaseUrl: 'https://node.jx3box.com',

    // 排除的NPC名称
    exclude_npc: ['狼牙精锐士兵', '灵虫'],

    // 门派ID → 门派名 (FORCE_LIST, Lua[10])
    forceMap: {
        0: '江湖', 1: '少林', 2: '万花', 3: '天策', 4: '纯阳',
        5: '七秀', 6: '五毒', 7: '唐门', 8: '藏剑', 9: '丐帮',
        10: '明教', 21: '苍云', 22: '长歌', 23: '霸刀', 24: '蓬莱',
        25: '凌雪', 211: '衍天', 212: '药宗', 213: '刀宗', 214: '万灵', 215: '段氏'
    },

    // 心法KUNGFU_TYPE(dwID) → 图标ID (from KUNGFU_LIST nIcon)
    kungfuIconMap: {
        // 基础心法
        10062: 632,      // 铁牢律 (天策T)
        10243: 3864,     // 明尊琉璃体 (明教T)
        10389: 6315,     // 铁骨衣 (苍云T)
        10002: 429,      // 洗髓经 (少林T)
        10080: 887,      // 云裳心经 (七秀奶)
        10176: 2767,     // 补天诀 (五毒奶)
        10028: 412,      // 离经易道 (万花奶)
        10448: 7067,     // 相知 (长歌奶)
        10626: 15593,    // 灵素 (药宗奶)
        10225: 3184,     // 天罗诡道 (唐门内功)
        10081: 888,      // 冰心诀 (七秀内功)
        10175: 2766,     // 毒经 (五毒内功)
        10242: 3865,     // 焚影圣诀 (明教内功)
        10014: 627,      // 紫霞功 (纯阳内功)
        10021: 406,      // 花间游 (万花内功)
        10003: 425,      // 易筋经 (少林内功)
        10447: 7071,     // 莫问 (长歌内功)
        10615: 13894,    // 太玄经 (衍天内功)
        10627: 15594,    // 无方 (药宗内功)
        10786: 22823,    // 周天功 (段氏内功)
        10821: 24895,    // 幽罗引 (无相楼/江湖)
        10390: 6314,     // 分山劲 (苍云外功)
        10224: 3165,     // 惊羽诀 (唐门外功)
        10144: 2376,     // 问水诀 (藏剑轻剑)
        10145: 2377,     // 山居剑意 (藏剑重剑)
        10015: 619,      // 太虚剑意 (纯阳外功)
        10026: 633,      // 傲血战意 (天策外功)
        10268: 4610,     // 笑尘诀 (丐帮外功)
        10464: 8424,     // 北傲诀 (霸刀外功)
        10533: 10709,    // 凌海诀 (蓬莱外功)
        10585: 12128,    // 隐龙诀 (凌雪外功)
        10698: 17633,    // 孤锋诀 (刀宗外功)
        10756: 19664,    // 山海心诀 (万灵外功)
        // ·悟 心法（图标与基础心法相同）
        100069: 429,     // 洗髓经·悟
        100053: 425,     // 易筋经·悟
        100411: 412,     // 离经易道·悟
        100408: 406,     // 花间游·悟
        100406: 633,     // 傲血战意·悟
        100407: 632,     // 铁牢律·悟
        100398: 627,     // 紫霞功·悟
        100389: 619,     // 太虚剑意·悟
        100409: 887,     // 云裳心经·悟
        100410: 888,     // 冰心诀·悟
        100655: 2767,    // 补天诀·悟
        100654: 2766,    // 毒经·悟
        101734: 3184,    // 天罗诡道·悟
        101716: 3165,    // 惊羽诀·悟
        100726: 2377,    // 山居剑意·悟
        100725: 2376,    // 问水诀·悟
        100631: 3864,    // 明尊琉璃体·悟
        100618: 3865,    // 焚影圣诀·悟
        101125: 7067,    // 相知·悟
        101124: 7071,    // 莫问·悟
        100651: 4610,    // 笑尘诀·悟
        101450: 13894,   // 太玄经·悟
        101173: 12128,   // 隐龙诀·悟
        101090: 10709,   // 凌海诀·悟
        100994: 8424,    // 北傲诀·悟
        101025: 6315,    // 铁骨衣·悟
        101024: 6314,    // 分山劲·悟
        101374: 15593,   // 灵素·悟
        101355: 15594,   // 无方·悟
        101375: 17633,   // 孤锋诀·悟
        101740: 19664,   // 山海心诀·悟
        102278: 22823,   // 周天功·悟
        102393: 24895,   // 无相楼·悟
    },
};

// 构建心法名称 → 图标URL 反向映射
(function() {
    JCL_CONFIG._kungfuNameToIconUrl = {};
    for (let [dwId, iconId] of Object.entries(JCL_CONFIG.kungfuIconMap)) {
        let kungfuInfo = JCL_CONFIG.Kungfu_to_color[dwId];
        if (kungfuInfo && kungfuInfo[1]) {
            // kungfuInfo[1] 格式如 '#花间游'，去掉 # 作为 key
            let kfName = kungfuInfo[1].replace(/^#/, '');
            JCL_CONFIG._kungfuNameToIconUrl[kfName] = 'https://icon.jx3box.com/icon/' + iconId + '.png';
        }
    }
})();

// 从玩家名字符串中提取心法图标URL
// nameStr 格式: "玩家名#心法名" 或 "玩家名#心法名-伤害"
function getKungfuIconUrl(nameStr) {
    if (!nameStr || !nameStr.includes('#')) return null;
    // 提取 # 后面的部分，去掉 -xxx 后缀
    let afterHash = nameStr.split('#')[1];
    if (!afterHash) return null;
    let kfName = afterHash.split('-')[0];
    return JCL_CONFIG._kungfuNameToIconUrl[kfName] || null;
}

// 生成心法图标 <img> 标签 HTML
function getKungfuIconHtml(nameStr, size = 18) {
    let url = getKungfuIconUrl(nameStr);
    if (!url) return '';
    return '<img src="' + url + '" style="width:' + size + 'px;height:' + size + 'px;vertical-align:middle;margin-right:4px;border-radius:2px" onerror="this.style.display=\'none\'" />';
}

// 伤害计算
function getDamage(resObj) {
    let damageAll = 0;
    let damageStr = '';
    let damageType = '.';

    if (resObj['13'] && resObj['13'] !== '0') {
        damageAll += Math.abs(parseInt(resObj['13']));
        damageStr += '有效伤害:' + resObj['13'] + '.';
        damageType += '1';
    }
    if (resObj['14'] && resObj['14'] !== '0') {
        damageAll += Math.abs(parseInt(resObj['14']));
        damageType += '2';
    }
    if ('11' in resObj) {
        damageStr += '招架:' + resObj['11'] + '.';
        damageType += '6';
    } else if ('6' in resObj) {
        damageStr += '总治疗:' + resObj['6'] + '.';
        damageStr += '有效治疗:' + resObj['14'] + '.';
        damageType += '5';
    } else if ('9' in resObj) {
        damageStr += '伤害吸收:' + resObj['9'] + '.';
        damageType += '3';
    } else if ('5' in resObj) {
        damageStr += '反弹:' + resObj['5'] + '.';
        damageAll += parseInt(resObj['5']);
        damageType += '7';
    } else if ('7' in resObj) {
        damageStr += '吸血:' + resObj['7'] + '.';
        damageType += '8';
    } else if ('8' in resObj) {
        damageStr += '治疗吸收:' + resObj['8'] + '.';
        damageType += '4';
    } else if ('18' in resObj) {
        damageStr += '耐力打击:' + resObj['18'] + '.';
        damageType += 'N';
    } else if ('17' in resObj) {
        damageStr += '精神打击:' + resObj['17'] + '.';
        damageType += 'J';
    }
    return [damageAll, damageStr, damageType];
}

// 根据名称获取颜色
function outColor(longNameStr, typeC = 0) {
    if (typeC === 0) {
        for (let [, info] of Object.entries(JCL_CONFIG.Kungfu_to_color)) {
            if (longNameStr.includes(info[1])) return info[0];
        }
    } else if (typeC === 1) {
        for (let [c, color] of Object.entries(JCL_CONFIG.healer_color)) {
            if (longNameStr.includes(c)) return color;
        }
    }
    return '#575757';
}

// 格式化技能日志
function formatSkillLog(longStr, type) {
    let eventList = longStr.split('.');
    let tmpDict = {};
    let totalNum = 0;
    for (let event of eventList) {
        if (!event) continue;
        let [desc, num] = event.split(':');
        if (desc.includes('总伤害')) continue;  // 只统计有效伤害
        if (type === 1) {  // 将招架排除
            if (desc !== '招架') {
                tmpDict[desc] = parseInt(num);
                totalNum += parseInt(num);
            }
        } else if (type === 2) {  // 将总治疗排除
            if (desc !== '总治疗') {
                tmpDict[desc] = parseInt(num);
                totalNum += parseInt(num);
            }
        } else if (type === 3) {  // 将有效治疗排除
            if (desc !== '有效治疗') {
                tmpDict[desc] = parseInt(num);
                totalNum += parseInt(num);
            }
        } else {
            tmpDict[desc] = parseInt(num);
            totalNum += parseInt(num);
        }
    }
    return [tmpDict, totalNum];
}

// 字典加值
function addDict(tarDict, addKey, addValue) {
    if (!(addKey in tarDict)) tarDict[addKey] = addValue;
    else tarDict[addKey] += addValue;
}

// 字典加值（目标可能为多个）
function addDictTar(tarDict, addKey, addValue) {
    let newTarList = addKey.includes('|') ? addKey.split('|') : [addKey];
    for (let tar of newTarList) {
        addDict(tarDict, tar, addValue);
    }
}

// 技能字典
function addSkillDict(tarDict, skillStr, num, resultType, buffContainer, skillMod) {
    if (!(skillStr in tarDict)) {
        tarDict[skillStr] = {
            '总次数': 1,
            '伤害': num,
            '会心次数': resultType === '会心' ? 1 : 0,
            'buff覆盖次数': {},
            '会心最小值': resultType === '会心' ? num : 0,
            '会心最大值': resultType === '会心' ? num : 0,
            '最小值': resultType === '会心' ? 0 : num,
            '最大值': resultType === '会心' ? 0 : num
        };
    } else {
        let d = tarDict[skillStr];
        d['总次数'] += 1;
        d['伤害'] += num;
        d['会心次数'] += resultType === '会心' ? 1 : 0;
        if (resultType === '会心') {
            d['会心最小值'] = d['会心最小值'] !== 0 ? Math.min(d['会心最小值'], num) : num;
            d['会心最大值'] = Math.max(d['会心最大值'], num);
        } else {
            d['最小值'] = d['最小值'] !== 0 ? Math.min(d['最小值'], num) : num;
            d['最大值'] = Math.max(d['最大值'], num);
        }
    }
    if (Object.keys(buffContainer).length !== 0 && skillMod.includes('skill')) {
        for (let k of Object.keys(buffContainer)) {
            if (!(k in tarDict[skillStr]['buff覆盖次数'])) {
                tarDict[skillStr]['buff覆盖次数'][k] = 1;
            } else {
                tarDict[skillStr]['buff覆盖次数'][k] += 1;
            }
        }
    }
}

// 将时间线伤害数据转换为 DPS
function numToChange(dataDict, timeRange = 0) {
    if (timeRange === 0) {
        let allNum = 0;
        let newDataList = [];
        let firstTime = -999;
        let realTime = 0;
        let keys = Object.keys(dataDict).map(Number).sort((a, b) => a - b);
        for (let key of keys) {
            let t = String(key);
            let d = dataDict[t];
            allNum += parseInt(d);
            if (firstTime === -999) firstTime = key;
            realTime = key - firstTime;
            if (t.startsWith('-')) {
                newDataList.push(0);
            } else if (t === '0' || realTime === 0) {
                newDataList.push(parseInt(allNum));
            } else {
                newDataList.push(Math.round(allNum / realTime));
            }
        }
        return newDataList;
    } else {
        let halfRange = Math.floor(timeRange / 2);
        let keys = Object.keys(dataDict).map(Number).sort((a, b) => a - b);
        let newDataList = [];
        for (let key of keys) {
            let t = key;
            let total = 0;
            for (let offset = -halfRange; offset <= halfRange; offset++) {
                let target = t + offset;
                if (target in dataDict) {
                    total += parseInt(dataDict[target]);
                }
            }
            newDataList.push(Math.round(total / timeRange));
        }
        return newDataList;
    }
}

// 合并两个列表
function mergeList(list1, list2) {
    if (list1.length === list2.length) {
        for (let c = 0; c < list1.length; c++) list1[c] += list2[c];
        return list1;
    }
    return list1;
}

// 判断列表是否全为0
function is0Data(list1) {
    for (let d of list1) { if (d !== 0) return false; }
    return true;
}

// 判断列表是否只有一个非零值
function listOnly1(longList) {
    let count = 0;
    for (let i of longList) {
        if (typeof i !== 'number') continue;
        if (i !== 0) count++;
    }
    return count <= 1;
}

// 输出格式化数字
function outNum(num) {
    if (num >= 100000000) return (num / 100000000).toFixed(2) + '亿';
    if (num >= 10000) return (num / 10000).toFixed(1) + '万';
    return num.toString();
}