// JCL 数据处理模块 - 将格式化后的数据行处理为图表数据
class JCLDataProcessor {
    constructor(parser, api) {
        this.parser = parser;
        this.api = api;
        this.allInfo = {};           // 所有角色数据
        this.drawNameList = [];      // 绘图目标列表
        this.bossRecord = {};        // boss技能记录
        this.bossEvent = {};         // boss事件配置
        this.fbNpcList = [];         // 副本NPC列表
        this.skillNames = {};        // 技能名称缓存
        this.buffNames = {};         // buff名称缓存
        this.chartConfig = {
            buffSelect: [],
            lineExclude: [],
            lineHide: [],
            lineSmall: [],
            lineSpecial: []
        };
    }

    // 初始化绘图目标列表
    initDrawNameList(drawTarList) {
        this.drawNameList = [];
        for (let [nameId, name] of Object.entries(this.parser.allNameList)) {
            if (nameId.length !== 10) {
                this.drawNameList.push(nameId);
            } else {
                let realName = name.split('#')[0];
                if (drawTarList.includes(nameId) && this.fbNpcList.includes(realName)) {
                    this.drawNameList.push(nameId);
                }
            }
        }
        return this.drawNameList;
    }

    // 初始化 allInfo 结构
    initAllInfo() {
        this.allInfo = {};
        for (let nameId of this.drawNameList) {
            this.allInfo[nameId] = {
                '名字': String(this.parser.allNameList[nameId] || nameId),
                '伤害': 0,
                '伤害line': {},
                '伤害描述line': {},
                '总治疗': 0,
                '总治疗line': {},
                '总治疗描述line': {},
                '有效治疗': 0,
                '有效治疗line': {},
                '有效治疗描述line': {},
                '受到有效治疗': 0,
                '受到有效治疗line': {},
                '受到有效治疗描述line': {},
                '受到总伤害': 0,
                '受到总伤害line': {},
                '受到总伤害描述line': {},
                '获取buff': {},
                '重伤': {},
                '伤害目标': {},
                '治疗目标': {},
                '伤害技能': {},
                '治疗技能': {},
                '技能序列': {},
                'buffcontent': {},
                '__norecordBuffcontent': {},
                '__target_nowbuffcontent': {}
            };
        }
        this.allInfo['总计'] = {
            '名字': '总计',
            '总伤害': 0,
            '总伤害line': {},
            '总伤害dict': {},
            '有效治疗': 0,
            '有效治疗line': {},
            '有效治疗dict': {},
            '受到有效治疗': 0,
            '受到总伤害': 0,
            '受到总伤害line': {},
            '受到总伤害描述line': {},
            '战斗时间': '0',
            '最终时间': '0',
            '战斗开始时间': '0',
            '实际战斗时间': 0
        };
    }

    // 获取boss名称
    getBossName() {
        // 从文件名中提取boss名称
        // 文件名格式: 2026-05-25-13-57-11-25人普通阆风悬城(794)-笑妆娘(137088).jcl
        // 最后一段是boss名称(含ID)，需要去掉括号中的ID
        let fileName = this.parser.fileName || '';
        fileName = fileName.replace(/\.jcl$/i, '');
        let parts = fileName.split('-');
        if (parts.length >= 8) {
            // 最后一段是boss名称，例如 "笑妆娘(137088)"
            let name = parts[parts.length - 1];
            // 去掉括号中的ID部分，只保留名称
            name = name.replace(/\(\d+\)$/, '');
            return name;
        }
        return '';
    }

    // 处理所有数据
    processAllData() {
        this.initAllInfo();

        let bossName = this.getBossName();
        if (bossName && !JCL_CONFIG.exclude_npc.includes(bossName)) {
            this.fbNpcList.push(bossName);
        }

        this.initDrawNameList(this.parser.drawNpcList);

        // 重新初始化（因为drawNameList可能变了）
        this.initAllInfo();

        let startFlag = true;

        for (let row of this.parser.formattedRows) {
            // 跳过 player_info 事件（非战斗数据，由 getEquipmentData() 单独处理）
            if (row[4] === 'player_info') continue;

            let count = this._rowToDict(row);

            if (startFlag) {
                this.iterRow(count);
            }

            this.allInfo['总计']['最终时间'] = count['时间秒'];
        }

        this.allInfo['总计']['实际战斗时间'] = parseInt(this.allInfo['总计']['最终时间']) || 0;
    }

    // 将行数据转为字典
    _rowToDict(row) {
        let titles = JCL_CONFIG.csvTitle;
        let dict = {};
        for (let i = 0; i < titles.length; i++) {
            dict[titles[i]] = row[i] !== undefined ? String(row[i]) : '';
        }
        return dict;
    }

    // 判断宠物归属
    petName(nameId) {
        if (nameId in this.parser.masterList) {
            return this.parser.masterList[nameId];
        }
        return '0';
    }

    // 遍历每一行数据
    iterRow(count) {
        // 总计数据初始化
        let timeSec = count['时间秒'];
        if (!(timeSec in this.allInfo['总计']['总伤害line'])) {
            this.allInfo['总计']['总伤害line'][timeSec] = 0;
            this.allInfo['总计']['有效治疗line'][timeSec] = 0;
            this.allInfo['总计']['受到总伤害line'][timeSec] = 0;
            this.allInfo['总计']['受到总伤害描述line'][timeSec] = {};
        }

        // 记录总数值伤害治疗
        if (count['事件'] === 'skill') {
            let triggerId = count['触发者id'];
            let targetId = count['目标id'];
            let realName;

            if (triggerId.length === 10 && !(triggerId in this.parser.masterList)) {
                // NPC触发，跳过
            } else {
                if (triggerId in this.parser.masterList && triggerId.length === 10) {
                    realName = this.parser.masterList[triggerId];
                } else {
                    realName = triggerId;
                }

                let skillType = count['skilltype'] ? count['skilltype'].split('.')[1] || '' : '';

                // 有效伤害
                if (skillType.includes('1') || skillType.includes('3') || skillType.includes('7')) {
                    if (triggerId !== targetId) {
                        let [, num] = formatSkillLog(count['skilllog'], 1);
                        this.allInfo['总计']['总伤害'] += num;
                        this.allInfo['总计']['总伤害line'][timeSec] += num;
                        addDict(this.allInfo['总计']['总伤害dict'], realName, num);
                        this.allInfo['总计']['战斗时间'] = timeSec;
                    }
                }

                // 有效治疗（skilltype含2/4/5/8）
                else if (skillType.includes('2') || skillType.includes('4') || skillType.includes('5') || skillType.includes('8')) {
                    let [, num] = formatSkillLog(count['skilllog'], 2);
                    this.allInfo['总计']['有效治疗'] += num;
                    this.allInfo['总计']['有效治疗line'][timeSec] += num;
                    addDict(this.allInfo['总计']['有效治疗dict'], realName, num);
                }
            }
        }

        // 遍历每个目标
        for (let tarId of this.drawNameList) {
            this._processTargetRow(tarId, count);
        }
    }

    _processTargetRow(tarId, count) {
        let info = this.allInfo[tarId];
        if (!info) return;

        let timeSec = count['时间秒'];
        let triggerId = count['触发者id'];
        let targetId = count['目标id'];

        // 初始化时间点
        if (!(timeSec in info['伤害line'])) {
            info['伤害描述line'][timeSec] = {};
            info['伤害line'][timeSec] = 0;
            info['总治疗描述line'][timeSec] = {};
            info['总治疗line'][timeSec] = 0;
            info['有效治疗描述line'][timeSec] = {};
            info['有效治疗line'][timeSec] = 0;
            info['受到总伤害描述line'][timeSec] = {};
            info['受到总伤害line'][timeSec] = 0;
            info['受到有效治疗描述line'][timeSec] = {};
            info['受到有效治疗line'][timeSec] = 0;
            info['获取buff'][timeSec] = {};
            info['__norecordBuffcontent'][timeSec] = {};
        }

        // 目标列表
        let targetPlayerList = targetId.includes('|') ? targetId.split('|') : [targetId];

        // 触发者造成的伤害和治疗
        if (triggerId === tarId || this.petName(triggerId) === tarId) {
            if (count['事件'] === 'skill') {
                let [skillMod, skillType] = (count['skilltype'] || '.').split('.');
                skillType = skillType || '';
                let skillStr = (skillMod && skillMod[0] !== 'p' ? skillMod[0] : (skillMod ? skillMod[1] || '' : '')) +
                    count['ID'] + '.' + count['level'] +
                    (['会心', '未会心'].includes(count['action']) ? count['技能'].split('#')[0] : count['action']);

                // ① 有效伤害：skilltype含1/3/7（包含skill和buff前缀）
                if (skillType.includes('1') || skillType.includes('3') || skillType.includes('7')) {
                    if (!targetPlayerList.includes(triggerId)) {
                        let [, num] = formatSkillLog(count['skilllog'], 1);
                        info['伤害line'][timeSec] += num;
                        info['伤害'] += num;
                        addDict(info['伤害描述line'][timeSec], skillStr, num);
                        for (let tplayer of targetPlayerList) {
                            addDictTar(info['伤害目标'], tplayer, num);
                        }
                        addSkillDict(info['伤害技能'], skillStr, num, count['action'],
                            info['__target_nowbuffcontent'], skillMod);
                    }
                }

                // ② 有效治疗：skilltype含4/5（包含skill和buff前缀）
                else if (skillType.includes('4') || skillType.includes('5')) {
                    let [, num] = formatSkillLog(count['skilllog'], 2);
                    for (let tplayer of targetPlayerList) {
                        info['有效治疗line'][timeSec] += num;
                        info['有效治疗'] += num;
                        addDict(info['有效治疗描述line'][timeSec], skillStr, num);
                        addDictTar(info['治疗目标'], tplayer, num);
                        addSkillDict(info['治疗技能'], skillStr, num, count['action'],
                            info['__target_nowbuffcontent'], skillMod);
                    }
                }

                // 空技能（skill.）：归为伤害，无实际数值时标记为零值
                else if (!skillType && skillMod === 'skill') {
                    let [skillDict, num] = formatSkillLog(count['skilllog'], 1);
                    info['伤害'] += num;
                    addSkillDict(info['伤害技能'], skillStr, num, count['action'],
                        info['__target_nowbuffcontent'], skillMod);
                    if (info['伤害技能'][skillStr]) {
                        if (num === 0) {
                            info['伤害技能'][skillStr]._isZero = true;
                        }
                    }
                }

                // 总治疗（4/5/8，不区分skill/buff前缀）
                if (skillType.includes('5') || skillType.includes('4') || skillType.includes('8')) {
                    for (let tplayer of targetPlayerList) {
                        let [, num] = formatSkillLog(count['skilllog'], 3);
                        info['总治疗line'][timeSec] += num;
                        info['总治疗'] += num;
                        addDict(info['总治疗描述line'][timeSec], skillStr, num);
                    }
                }

                // 4治疗吸收单独记录
                if (skillType.includes('4')) {
                    let skillResDict = formatSkillLog(count['skilllog'], 0)[0];
                    addDict(info['伤害描述line'][timeSec], '治疗吸收', skillResDict['治疗吸收'] || 0);
                }
                // 3伤害吸收单独记录
                if (skillType.includes('3')) {
                    let skillResDict = formatSkillLog(count['skilllog'], 0)[0];
                    addDict(info['伤害描述line'][timeSec], '伤害吸收', skillResDict['伤害吸收'] || 0);
                }
                // J N 精神 耐力 打击单独记录
                if (skillType.includes('J') || skillType.includes('N')) {
                    let skillResDict = formatSkillLog(count['skilllog'], 0);
                    addDict(info['伤害描述line'][timeSec], skillStr, skillResDict[1]);
                }

                // 技能序列
                if (count['stack/cast'] === 'M') {
                    let ms = count['毫秒'];
                    if (!(ms in info['技能序列'])) {
                        info['技能序列'][ms] = [count['技能']];
                    } else {
                        if (!info['技能序列'][ms].includes(count['技能'])) {
                            info['技能序列'][ms].push(count['技能']);
                        }
                    }
                }
            }
        }

        // 目标受到的影响
        for (let tplayer of targetPlayerList) {
            if (tplayer === tarId) {
                let totalInfo = this.allInfo['总计'];

                // buff统计   排除npc只统计玩家身上的
                if (count['事件'] === 'buff' && tplayer.length !== 10) {
                    let buffStr = count['ID'] + '.' + count['level'];
                    let buffAllStr = buffStr + (count['技能'] ? count['技能'].split('#')[0] : '');
                    if (count['action'] === '获取') {
                        if (this.chartConfig.buffSelect.includes(buffStr)) {
                            info['__target_nowbuffcontent'][buffAllStr] = count['stack/cast'];
                        }
                    } else if (count['action'] === '消失') {
                        if (buffAllStr in info['__target_nowbuffcontent']) {
                            delete info['__target_nowbuffcontent'][buffAllStr];
                        } else {
                            if (!(timeSec in info['__norecordBuffcontent'])) {
                                info['__norecordBuffcontent'][timeSec] = {};
                            }
                            info['__norecordBuffcontent'][timeSec][buffAllStr] = count['stack/cast'];
                        }
                    }
                    // 获取buff记录
                    info['获取buff'][timeSec] = info['获取buff'][timeSec] || {};
                    info['获取buff'][timeSec][buffAllStr] = count['action'];
                }

                if (count['事件'] === 'skill') {
                    // 使用skilltype（row[15]）而非描述（row[11]），因为fillSkillNames会覆盖描述字段
                    let [skillMod, skillType] = (count['skilltype'] || '.').split('.');
                    skillType = skillType || '';
                    let skillStr = (skillMod && skillMod[0] !== 'p' ? skillMod[0] : (skillMod ? skillMod[1] || '' : '')) +
                        count['ID'] + '.' + count['level'] +
                        (['会心', '未会心'].includes(count['action']) ? count['技能'].split('#')[0] : count['action']);

                    // ③ 受到伤害（吸血skilltype含8的不计入受到伤害）
                    if ((skillType.includes('1') || skillType.includes('7') || skillType.includes('3')) && !skillType.includes('8')) {
                        let skillResDict = formatSkillLog(count['skilllog'], 3);
                        let num = skillResDict[1];
                        let isCrit = count['action'] === '会心';
                        info['受到总伤害line'][timeSec] += num;
                        info['受到总伤害'] += num;
                        addDict(info['受到总伤害描述line'][timeSec], skillStr, num);
                        totalInfo['受到总伤害'] += num;
                        totalInfo['受到总伤害line'][timeSec] += num;
                        addDict(totalInfo['受到总伤害描述line'][timeSec], skillStr, num);
                        // 会心详情追踪
                        if (!info['受到伤害技能详情']) info['受到伤害技能详情'] = {};
                        if (!info['受到伤害技能详情'][skillStr]) {
                            info['受到伤害技能详情'][skillStr] = { '伤害': 0, '总次数': 0, '会心次数': 0, '会心最小值': null, '会心最大值': null, '最小值': null, '最大值': null };
                        }
                        let dt = info['受到伤害技能详情'][skillStr];
                        dt['伤害'] += num;
                        dt['总次数']++;
                        if (isCrit) dt['会心次数']++;
                        if (isCrit) {
                            if (dt['会心最小值'] === null || num < dt['会心最小值']) dt['会心最小值'] = num;
                            if (dt['会心最大值'] === null || num > dt['会心最大值']) dt['会心最大值'] = num;
                        }
                        if (dt['最小值'] === null || num < dt['最小值']) dt['最小值'] = num;
                        if (dt['最大值'] === null || num > dt['最大值']) dt['最大值'] = num;
                        // 将伤害吸收单独加一段描述在受到伤害中
                        if (skillType.includes('3')) {
                            addDict(info['受到总伤害描述line'][timeSec], '伤害吸收', skillResDict[0]['伤害吸收'] || 0);
                        }
                    }

                    // ④ 受到有效治疗
                    else if (skillType.includes('4') || skillType.includes('5')) {
                        let skillResDict = formatSkillLog(count['skilllog'], 2);
                        let num = skillResDict[1];
                        let isCrit = count['action'] === '会心';
                        info['受到有效治疗line'][timeSec] += num;
                        info['受到有效治疗'] += num;
                        addDict(info['受到有效治疗描述line'][timeSec], skillStr, num);
                        // 会心详情追踪
                        if (!info['受到治疗技能详情']) info['受到治疗技能详情'] = {};
                        if (!info['受到治疗技能详情'][skillStr]) {
                            info['受到治疗技能详情'][skillStr] = { '伤害': 0, '总次数': 0, '会心次数': 0, '会心最小值': null, '会心最大值': null, '最小值': null, '最大值': null };
                        }
                        let ht = info['受到治疗技能详情'][skillStr];
                        ht['伤害'] += num;
                        ht['总次数']++;
                        if (isCrit) ht['会心次数']++;
                        if (isCrit) {
                            if (ht['会心最小值'] === null || num < ht['会心最小值']) ht['会心最小值'] = num;
                            if (ht['会心最大值'] === null || num > ht['会心最大值']) ht['会心最大值'] = num;
                        }
                        if (ht['最小值'] === null || num < ht['最小值']) ht['最小值'] = num;
                        if (ht['最大值'] === null || num > ht['最大值']) ht['最大值'] = num;
                        // 将治疗吸收单独加一段描述在受到治疗中
                        if (skillType.includes('4')) {
                            addDict(info['受到有效治疗描述line'][timeSec], '治疗吸收', skillResDict[0]['治疗吸收'] || 0);
                        }
                    }

                    // ⑤ 无类型标记的普通技能事件（如 skilltype="skill." → 完全匹配skill. 或 buff.）
                    else if (count['skilltype'] === 'skill.' || count['skilltype'] === 'buff.') {
                        let skillResDict = formatSkillLog(count['skilllog'], 3);
                        let num = skillResDict[1];
                        let isCrit = count['action'] === '会心';
                        info['受到总伤害line'][timeSec] += num;
                        info['受到总伤害'] += num;
                        addDict(info['受到总伤害描述line'][timeSec], skillStr, num);
                        totalInfo['受到总伤害'] += num;
                        totalInfo['受到总伤害line'][timeSec] += num;
                        addDict(totalInfo['受到总伤害描述line'][timeSec], skillStr, num);
                        // 会心详情追踪
                        if (!info['受到伤害技能详情']) info['受到伤害技能详情'] = {};
                        if (!info['受到伤害技能详情'][skillStr]) {
                            info['受到伤害技能详情'][skillStr] = { '伤害': 0, '总次数': 0, '会心次数': 0, '会心最小值': null, '会心最大值': null, '最小值': null, '最大值': null };
                        }
                        let dt = info['受到伤害技能详情'][skillStr];
                        dt['伤害'] += num;
                        dt['总次数']++;
                        if (isCrit) dt['会心次数']++;
                        if (isCrit) {
                            if (dt['会心最小值'] === null || num < dt['会心最小值']) dt['会心最小值'] = num;
                            if (dt['会心最大值'] === null || num > dt['会心最大值']) dt['会心最大值'] = num;
                        }
                        if (dt['最小值'] === null || num < dt['最小值']) dt['最小值'] = num;
                        if (dt['最大值'] === null || num > dt['最大值']) dt['最大值'] = num;
                    }
                }

                // 闪避格挡免疫偏离
                if (['dodge', 'block', 'immune', 'miss'].includes(count['事件'])) {
                    // 使用与受到伤害相同的 skillStr 格式：skillMod前缀 + ID.level + skillName
                    let [skillMod, ] = (count['skilltype'] || '.').split('.');
                    let skillStr = (skillMod && skillMod[0] !== 'p' ? skillMod[0] : (skillMod ? skillMod[1] || '' : '')) +
                        count['ID'] + '.' + count['level'] +
                        (count['技能'] || '').split('#')[0];
                    addDict(info['受到总伤害描述line'][timeSec], skillStr, 1);
                    // 追踪躲闪详情
                    if (!info['受到伤害技能躲闪详情']) info['受到伤害技能躲闪详情'] = {};
                    if (!info['受到伤害技能躲闪详情'][skillStr]) {
                        info['受到伤害技能躲闪详情'][skillStr] = { '闪避': 0, '格挡': 0, '免疫': 0, '偏离': 0, '总次数': 0 };
                    }
                    let ev = info['受到伤害技能躲闪详情'][skillStr];
                    ev['总次数']++;
                    if (count['事件'] === 'dodge') ev['闪避']++;
                    else if (count['事件'] === 'block') ev['格挡']++;
                    else if (count['事件'] === 'immune') ev['免疫']++;
                    else if (count['事件'] === 'miss') ev['偏离']++;
                }

                // 生命获取/移除
                if (count['事件'] === 'DeltaLife') {
                    let num = parseInt(count['技能数值']) || 0;
                    if (count['action'] === '生命获取') {
                        info['受到有效治疗line'][timeSec] += num;
                        info['受到有效治疗'] += num;
                        addDict(info['受到有效治疗描述line'][timeSec], '生命获取', num);
                    } else if (count['action'] === '生命移除') {
                        info['受到总伤害line'][timeSec] += num;
                        info['受到总伤害'] += num;
                        addDict(info['受到总伤害描述line'][timeSec], '生命移除', num);
                        totalInfo['受到总伤害'] += num;
                        totalInfo['受到总伤害line'][timeSec] += num;
                        addDict(totalInfo['受到总伤害描述line'][timeSec], '生命移除', num);
                    }
                }

                // 重伤
                if (count['事件'] === 'death') {
                    info['重伤'][timeSec] = count['触发者'];
                }
            }
        }
    }

    // 生成图表数据 - 所有图表使用统一的时间轴
    generateChartData() {
        // 排除伤害太低的玩家
        let excludeDamage = [];
        for (let [tarId, data] of Object.entries(this.allInfo)) {
            if (tarId === '总计') continue;
            if (data['伤害'] < 100000) excludeDamage.push(tarId);
        }

        let nowNameList = this.drawNameList.filter(id => !excludeDamage.includes(id));

        // 排除治疗太低的玩家
        let excludeHeal = [];
        for (let [tarId, data] of Object.entries(this.allInfo)) {
            if (tarId === '总计') continue;
            if (data['有效治疗'] < this.allInfo['总计']['有效治疗'] * 0.05) excludeHeal.push(tarId);
            if (tarId.length === 10) excludeHeal.push(tarId);
        }
        let nowHealNameList = this.drawNameList.filter(id => !excludeHeal.includes(id));

        // 排除没有受到伤害的
        let excludeTaken = [];
        for (let [tarId, data] of Object.entries(this.allInfo)) {
            if (tarId === '总计') continue;
            if (tarId.length === 10) excludeTaken.push(tarId);
            if (is0Data(Object.values(data['受到总伤害line']))) excludeTaken.push(tarId);
        }
        let nowTakenNameList = this.drawNameList.filter(id => !excludeTaken.includes(id));

        // 构建图表数据
        let chartData = {
            damage: {},           // 伤害统计
            damage5s: {},         // 5秒内伤害
            effectiveHeal: {},    // 有效治疗
            totalHeal: {},        // 总治疗
            damageTaken: {},      // 受到总伤害
            healTaken: {},        // 受到有效治疗
            totalDamage: {},      // 总计伤害
            npcDamage: {},        // NPC承伤
            timeLabels: [],       // 时间标签
            playerNames: {},      // 玩家名称映射
            playerList: [],       // 玩家ID列表
            bossSkills: [],       // boss技能
            totalCombatTime: 0,   // 总战斗时间
            totalDamageNum: 0,    // 总伤害
            totalHealNum: 0,      // 总治疗
            tonpcdamage: {},      // 对NPC总伤害
            playerBuffCoverage: {},     // 玩家buff覆盖率
            playerBuffCoverageHealer: {}, // 治疗buff覆盖率
            playerSkillSeq: {},   // 玩家技能序列
            excludeDamage,
            excludeHeal,
            excludeTaken,
            nowNameList,
            nowHealNameList,
            nowTakenNameList
        };

        // 收集所有时间点（所有玩家所有事件都对齐到相同时间轴）
        let allTimes = new Set();
        // 从总统计中获取所有时间点
        if (this.allInfo['总计'] && this.allInfo['总计']['总伤害line']) {
            for (let t of Object.keys(this.allInfo['总计']['总伤害line'])) allTimes.add(t);
        }
        // 补充其他时间点
        for (let [, data] of Object.entries(this.allInfo)) {
            for (let t of Object.keys(data['伤害line'] || {})) allTimes.add(t);
            for (let t of Object.keys(data['总伤害line'] || {})) allTimes.add(t);
        }
        chartData.timeLabels = Array.from(allTimes).sort((a, b) => parseFloat(a) - parseFloat(b));

        // 截断尾部无数据的时间点，避免DPS在末尾趋近0
        let totalCheck = this.allInfo['总计'];
        if (totalCheck) {
            let lastValidIdx = -1;
            for (let i = chartData.timeLabels.length - 1; i >= 0; i--) {
                let t = chartData.timeLabels[i];
                let has = false;
                has = has || ((totalCheck['总伤害line'] && totalCheck['总伤害line'][t]) || 0) > 0;
                has = has || ((totalCheck['有效治疗line'] && totalCheck['有效治疗line'][t]) || 0) > 0;
                if (has) { lastValidIdx = i; break; }
            }
            if (lastValidIdx >= 0 && lastValidIdx < chartData.timeLabels.length - 1) {
                chartData.timeLabels = chartData.timeLabels.slice(0, lastValidIdx + 1);
            }
        }

        // 生成每个玩家的数据（统一对齐到全局时间轴）
        for (let tarId of this.drawNameList) {
            let data = this.allInfo[tarId];
            if (!data) continue;

            chartData.playerNames[tarId] = data['名字'];
            if (tarId.length !== 10) chartData.playerList.push(tarId);

            // 伤害统计（对齐到统一时间轴）
            chartData.damage[tarId] = {
                x: [...chartData.timeLabels],
                y: this._alignToTimeLabels(data['伤害line'], chartData.timeLabels, numToChange, false),
                desc: [],
                name: data['名字'] + '-伤害',
                color: outColor(data['名字'])
            };

            // 5秒内伤害统计
            chartData.damage5s[tarId] = {
                x: [...chartData.timeLabels],
                y: this._alignToTimeLabels(data['伤害line'], chartData.timeLabels, numToChange, true),
                desc: [],
                name: data['名字'] + '-伤害(DPS)',
                color: outColor(data['名字'])
            };

            // 有效治疗
            chartData.effectiveHeal[tarId] = {
                x: [...chartData.timeLabels],
                y: this._alignToTimeLabels(data['有效治疗line'], chartData.timeLabels, null, false),
                desc: [],
                name: data['名字'] + '-有效治疗',
                color: outColor(data['名字'])
            };

            // 总治疗
            chartData.totalHeal[tarId] = {
                x: [...chartData.timeLabels],
                y: this._alignToTimeLabels(data['总治疗line'], chartData.timeLabels, null, false),
                desc: [],
                name: data['名字'] + '-总治疗',
                color: outColor(data['名字'], 1)
            };

            // 受到总伤害
            chartData.damageTaken[tarId] = {
                x: [...chartData.timeLabels],
                y: this._alignToTimeLabels(data['受到总伤害line'], chartData.timeLabels, null, false),
                desc: [],
                name: data['名字'] + '-受到伤害',
                color: outColor(data['名字'])
            };

            // 受到有效治疗
            chartData.healTaken[tarId] = {
                x: [...chartData.timeLabels],
                y: this._alignToTimeLabels(data['受到有效治疗line'], chartData.timeLabels, null, false),
                desc: [],
                name: data['名字'] + '-受到治疗',
                color: outColor(data['名字'])
            };

            // 对多目标伤害
            for (let [tarname, num] of Object.entries(data['伤害目标'] || {})) {
                if (!(tarname in chartData.tonpcdamage)) chartData.tonpcdamage[tarname] = num;
                else chartData.tonpcdamage[tarname] += num;
            }

            // Buff覆盖率
            chartData.playerBuffCoverage[tarId] = {};
            for (let [skillname, moredict] of Object.entries(data['伤害技能'] || {})) {
                if (skillname[0] === 'b') continue;
                for (let [buffname, num] of Object.entries(moredict['buff覆盖次数'] || {})) {
                    if (!(buffname in chartData.playerBuffCoverage[tarId])) {
                        chartData.playerBuffCoverage[tarId][buffname] = [num, moredict['总次数']];
                    } else {
                        chartData.playerBuffCoverage[tarId][buffname][0] += num;
                        chartData.playerBuffCoverage[tarId][buffname][1] += moredict['总次数'];
                    }
                }
            }

            chartData.playerBuffCoverageHealer[tarId] = {};
            for (let [skillname, moredict] of Object.entries(data['治疗技能'] || {})) {
                if (skillname[0] === 'b') continue;
                for (let [buffname, num] of Object.entries(moredict['buff覆盖次数'] || {})) {
                    if (!(buffname in chartData.playerBuffCoverageHealer[tarId])) {
                        chartData.playerBuffCoverageHealer[tarId][buffname] = [num, moredict['总次数']];
                    } else {
                        chartData.playerBuffCoverageHealer[tarId][buffname][0] += num;
                        chartData.playerBuffCoverageHealer[tarId][buffname][1] += moredict['总次数'];
                    }
                }
            }

            // 技能序列
            chartData.playerSkillSeq[tarId] = formatPlayerLine(data['技能序列'] || {});
        }

        // 总计数据
        let totalData = this.allInfo['总计'];
        if (totalData) {
            chartData.totalDamage = {
                x: [...chartData.timeLabels],
                y: this._alignToTimeLabels(totalData['总伤害line'], chartData.timeLabels, numToChange, false),
                desc: [],
                name: '全团秒伤-DPS',
                color: '#ffffff'
            };
            // 原始每秒伤害（不做平均化，用于时间线条形图）
            chartData.totalPerSec = this._alignToTimeLabels(totalData['总伤害line'], chartData.timeLabels, null, false);
            chartData.totalCombatTime = totalData['实际战斗时间'] || 0;
            chartData.totalDamageNum = totalData['总伤害'] || 0;
            chartData.totalHealNum = totalData['有效治疗'] || 0;
        }

        return chartData;
    }

    // 将数据对齐到全局时间标签
    _alignToTimeLabels(data, timeLabels, transformFunc, is5s) {
        let result = [];
        let dataDict = data || {};
        for (let t of timeLabels) {
            result.push(t in dataDict ? parseInt(dataDict[t]) : 0);
        }
        // 如果需要转换（比如累积转DPS或滑动窗口）
        if (transformFunc) {
            let newDict = {};
            timeLabels.forEach((t, i) => {
                newDict[t] = result[i];
            });
            return is5s ? transformFunc(newDict, 5) : transformFunc(newDict);
        }
        return result;
    }

    _cleanDesc(descDict) {
        let result = [];
        let keys = Object.keys(descDict).sort((a, b) => parseInt(a) - parseInt(b));
        for (let k of keys) {
            let v = descDict[k];
            if (v && typeof v === 'object' && Object.keys(v).length === 0) {
                result.push('');
            } else {
                result.push(v);
            }
        }
        return result;
    }

    // 获取玩家技能统计
    getPlayerSkillStats(tarId) {
        let data = this.allInfo[tarId];
        if (!data) return null;

        // 计算buff覆盖率
        let buffCoverageMap = {};
        if (!this._playerBuffCoverage) this._playerBuffCoverage = {};
        if (!this._playerBuffCoverage[tarId]) {
            this._playerBuffCoverage[tarId] = this._calcBuffCoverageForPlayer(tarId, 0, 99999999);
        }
        let allBuffCov = this._playerBuffCoverage[tarId] || {};

        let damageSkills = [];
        for (let [skillStr, info] of Object.entries(data['伤害技能'] || {})) {
            let skillCov = allBuffCov[skillStr] || {};
            damageSkills.push({
                skill: skillStr,
                damage: info['伤害'],
                count: info['总次数'],
                critCount: info['会心次数'],
                critMin: info['会心最小值'],
                critMax: info['会心最大值'],
                min: info['最小值'],
                max: info['最大值'],
                _isZero: !!info._isZero,
                buffCoverage: skillCov,
                buffTotalCount: Object.keys(skillCov).length
            });
        }
        damageSkills.sort((a, b) => b.damage - a.damage);

        let healSkills = [];
        for (let [skillStr, info] of Object.entries(data['治疗技能'] || {})) {
            let skillCov = allBuffCov[skillStr] || {};
            healSkills.push({
                skill: skillStr,
                damage: info['伤害'],
                count: info['总次数'],
                critCount: info['会心次数'],
                critMin: info['会心最小值'],
                critMax: info['会心最大值'],
                min: info['最小值'],
                max: info['最大值'],
                buffCoverage: skillCov,
                buffTotalCount: Object.keys(skillCov).length
            });
        }
        healSkills.sort((a, b) => b.damage - a.damage);

        // 受到伤害技能（从受到伤害技能详情读取，含会心列）
        let damageTakenSkills = [];
        for (let [skillStr, info] of Object.entries(data['受到伤害技能详情'] || {})) {
            damageTakenSkills.push({
                skill: skillStr,
                damage: info['伤害'],
                count: info['总次数'],
                critCount: info['会心次数'],
                critMin: info['会心最小值'],
                critMax: info['会心最大值'],
                min: info['最小值'],
                max: info['最大值'],
                buffCoverage: {}, buffTotalCount: 0
            });
        }
        damageTakenSkills.sort((a, b) => b.damage - a.damage);

        // 合并躲闪（闪避/偏离/识破/格挡）数据到受到伤害技能
        let dodgeDetails = data['受到伤害技能躲闪详情'] || {};
        for (let [skillStr, dodgeInfo] of Object.entries(dodgeDetails)) {
            let found = damageTakenSkills.find(s => s.skill === skillStr);
            if (found) {
                found.dodgeCount = (found.dodgeCount || 0) + (dodgeInfo['闪避'] || 0);
                found.blockCount = (found.blockCount || 0) + (dodgeInfo['格挡'] || 0);
                found.immuneCount = (found.immuneCount || 0) + (dodgeInfo['免疫'] || 0);
                found.missCount = (found.missCount || 0) + (dodgeInfo['偏离'] || 0);
            } else {
                damageTakenSkills.push({
                    skill: skillStr,
                    damage: 0,
                    count: dodgeInfo['总次数'] || 0,
                    critCount: 0,
                    critMin: null, critMax: null,
                    min: null, max: null,
                    dodgeCount: dodgeInfo['闪避'] || 0,
                    blockCount: dodgeInfo['格挡'] || 0,
                    immuneCount: dodgeInfo['免疫'] || 0,
                    missCount: dodgeInfo['偏离'] || 0,
                    buffCoverage: {}, buffTotalCount: 0
                });
            }
        }

        // 受到治疗技能（从受到治疗技能详情读取，含会心列）
        let healTakenSkills = [];
        for (let [skillStr, info] of Object.entries(data['受到治疗技能详情'] || {})) {
            healTakenSkills.push({
                skill: skillStr,
                damage: info['伤害'],
                count: info['总次数'],
                critCount: info['会心次数'],
                critMin: info['会心最小值'],
                critMax: info['会心最大值'],
                min: info['最小值'],
                max: info['最大值'],
                buffCoverage: {}, buffTotalCount: 0
            });
        }
        healTakenSkills.sort((a, b) => b.damage - a.damage);

        // 伤害目标
        let damageTargets = [];
        let nameMap = this.parser.allNameList || {};
        for (let [tarname, num] of Object.entries(data['伤害目标'] || {})) {
            if (num <= 100) continue;
            let displayName = nameMap[tarname] || tarname;
            damageTargets.push({ target: displayName, targetId: tarname, damage: num });
        }
        damageTargets.sort((a, b) => b.damage - a.damage);

        // 计算每个目标上该玩家伤害占所有玩家的比例
        let damageProportions = [];
        for (let dt of damageTargets) {
            let totalToTarget = 0;
            for (let [pid, pdata] of Object.entries(this.allInfo)) {
                let targets = pdata['伤害目标'] || {};
                if (targets[dt.targetId]) totalToTarget += targets[dt.targetId];
            }
            let pct = totalToTarget > 0 ? (dt.damage / totalToTarget * 100) : 0;
            damageProportions.push({ target: dt.target, damage: dt.damage, total: totalToTarget, percent: pct });
        }

        return {
            name: data['名字'],
            totalDamage: data['伤害'],
            totalHeal: data['有效治疗'],
            totalHealAll: data['总治疗'],
            damageTaken: data['受到总伤害'],
            healTaken: data['受到有效治疗'],
            damageSkills,
            healSkills,
            damageTakenSkills,
            healTakenSkills,
            damageTargets,
            damageProportions,
            death: data['重伤'] || {},
            skillSeq: formatPlayerLine(data['技能序列'] || {})
        };
    }

    // 计算玩家buff覆盖率（用于技能统计）
    // 单次遍历：逐行更新buffContent状态，技能事件时快照当前活跃buff
    _calcBuffCoverageForPlayer(tarId, startTime, endTime) {
        let rows = this.parser.formattedRows;
        let buffContent = {};  // {buffKey: {name, layers}}
        let result = {};       // {skillKey: {buffKey: {name, count}}}

        for (let row of rows) {
            let eventType = row[4] || '';

            // ===== Buff事件：维护buffContent =====
            if (eventType === 'buff') {
                let targetId = row[18] || '';
                let targetName = row[6] || '';
                if (targetId !== tarId && targetName !== tarId) continue;

                let action = row[14] || '';  // '获取' / '消失'
                let buffId = row[7] || '';
                let buffLevel = row[8] || '0';
                let buffKey = buffId + '_' + buffLevel;
                let buffName = row[10] || buffKey;
                let layers = parseInt(row[13]) || 1;  // stack/cast

                if (action === '获取') {
                    buffContent[buffKey] = { name: buffName, layers: layers };
                } else {
                    // 消失（或其他非获取），移除该buff
                    delete buffContent[buffKey];
                }
                continue;
            }

            // ===== 技能事件：快照当前buffContent（仅'skill'，与_processTargetRow对齐）=====
            if (eventType !== 'skill') continue;
            let sourceId = row[17] || '';
            if (sourceId !== tarId) continue;

            // 排除DOT技能（skilltype含buff）
            let skilltypeRaw = row[15] || '';
            let [skillMod, skillType] = (skilltypeRaw || '.').split('.');
            skillType = skillType || '';
            if (skilltypeRaw.includes('buff')) continue;

            // 构建与 _processTargetRow 一致的技能key
            let action = row[14] || '';
            let skillName = row[10] || '';
            let isCritLike = ['会心', '未会心'].includes(action);
            let skillKey = (skillMod && skillMod[0] !== 'p' ? skillMod[0] : (skillMod ? skillMod[1] || '' : '')) +
                (row[7] || '') + '.' + (row[8] || '') +
                (isCritLike ? (skillName || '').split('#')[0] : action);

            if (!skillKey) continue;
            if (!result[skillKey]) result[skillKey] = {};

            // 快照：对该技能命中时当前所有活跃buff计数+1
            for (let [buffKey, buffInfo] of Object.entries(buffContent)) {
                if (!result[skillKey][buffKey]) {
                    result[skillKey][buffKey] = { name: buffInfo.name, count: 0 };
                }
                result[skillKey][buffKey].count++;
            }
        }
        return result;
    }

    // 获取玩家Buff统计
    getPlayerBuffStats(tarId) {
        let rows = this.parser.formattedRows;
        let totalTime = this.allInfo['总计']?.['实际战斗时间'] || 1;
        let buffMap = {};
        let activeBuffs = {};
        let playerName = this.allInfo[tarId]?.['名字'] || tarId;

        for (let row of rows) {
            let eventType = row[4] || '';
            if (eventType !== 'buff') continue;
            let buffType = row[14] || '';  // action: '获取'/'消失'
            let buffId = row[7] || '';
            let buffLevel = row[8] || '0';
            let buffKey = buffId + '_' + buffLevel;
            let buffName = row[10] || buffKey;
            let layers = parseInt(row[13]) || 1;  // stack/cast
            let targetId = row[18] || '';
            let targetName = row[6] || '';
            let timeSec = (parseInt(row[1]) || 0) * 0.0625;

            if (targetId !== tarId && targetName !== playerName) continue;

            if (buffType === '获取' || buffName.includes('获取')) {
                activeBuffs[buffKey] = { layers: layers, name: buffName, id: buffId, level: buffLevel, startTime: timeSec };
                if (!buffMap[buffKey]) {
                    buffMap[buffKey] = { applyCount: 0, durations: [], stackValues: [], name: buffName, id: buffId, level: buffLevel };
                }
                buffMap[buffKey].applyCount++;
                buffMap[buffKey].stackValues.push(layers);
            } else {
                if (activeBuffs[buffKey]) {
                    let duration = timeSec - activeBuffs[buffKey].startTime;
                    if (duration > 0) {
                        if (!buffMap[buffKey]) {
                            buffMap[buffKey] = { applyCount: 0, durations: [], stackValues: [], name: buffName, id: buffId, level: buffLevel };
                        }
                        buffMap[buffKey].durations.push(duration);
                    }
                    delete activeBuffs[buffKey];
                }
            }
        }

        // 处理未关闭的buff
        for (let [key, info] of Object.entries(activeBuffs)) {
            let duration = totalTime - info.startTime;
            if (duration > 0) {
                buffMap[key].durations.push(duration);
            }
        }

        // 构建返回数据
        let allBuffs = [];
        for (let [key, info] of Object.entries(buffMap)) {
            let totalDuration = info.durations.reduce((a, b) => a + b, 0);
            let timeCoverage = totalTime > 0 ? (totalDuration / totalTime * 100) : 0;
            let avgStack = info.stackValues.length > 0 ? info.stackValues.reduce((a, b) => a + b, 0) / info.stackValues.length : 1;
            let minStack = info.stackValues.length > 0 ? Math.min(...info.stackValues) : 0;
            let maxStack = info.stackValues.length > 0 ? Math.max(...info.stackValues) : 0;
            let displayName = info.id + '.' + info.level + ' ' + info.name;

            allBuffs.push({
                key: key, displayName: displayName, name: info.name,
                id: info.id, level: info.level,
                applyCount: info.applyCount, avgStack: avgStack,
                minStack: minStack, maxStack: maxStack,
                timeCoverage: timeCoverage,
                durations: info.durations, stackValues: info.stackValues
            });
        }
        allBuffs.sort((a, b) => b.timeCoverage - a.timeCoverage);
        return { allBuffs, buffMap };
    }

    // 获取指定Buff的时间线段
    getBuffTimelines(tarId, buffKeys) {
        let rows = this.parser.formattedRows;
        let totalTime = this.allInfo['总计']?.['实际战斗时间'] || 1;
        let playerName = this.allInfo[tarId]?.['名字'] || tarId;
        let result = [];
        let colors = ['#6ac', '#e74c3c', '#f39c12', '#2ecc71', '#9b59b6', '#1abc9c', '#e67e22', '#3498db'];

        for (let ki = 0; ki < buffKeys.length; ki++) {
            let buffKey = buffKeys[ki];
            let segments = [];
            let activeStart = null;
            let displayName = buffKey;

            for (let row of rows) {
                let eventType = row[4] || '';
                if (eventType !== 'buff') continue;
                let bId = row[7] || '';
                let bLevel = row[8] || '0';
                let cKey = bId + '_' + bLevel;
                if (cKey !== buffKey) continue;

                let targetId = row[18] || '';
                let targetName = row[6] || '';
                if (targetId !== tarId && targetName !== playerName) continue;

                let bType = row[14] || '';  // action: '获取'/'消失'
                let bName = row[10] || cKey;
                displayName = bId + '.' + bLevel + ' ' + bName;
                let timeSec = (parseInt(row[1]) || 0) * 0.0625;
                if (bType === '获取' || bName.includes('获取')) {
                    activeStart = timeSec;
                } else {
                    if (activeStart !== null) {
                        segments.push({ start: activeStart, end: timeSec });
                        activeStart = null;
                    }
                }
            }
            if (activeStart !== null) {
                segments.push({ start: activeStart, end: totalTime });
            }

            result.push({
                key: buffKey, displayName: displayName,
                segments: segments, color: colors[ki % colors.length]
            });
        }
        return result;
    }
    getPlayerSkillStatsInRange(tarId, startTime, endTime) {
        let rows = this.parser.formattedRows;
        let data = {
            '名字': null,
            '伤害': 0, '有效治疗': 0, '总治疗': 0,
            '受到总伤害': 0, '受到有效治疗': 0,
            '伤害技能': {}, '治疗技能': {},
            '受到伤害技能': {}, '受到治疗技能': {},
            '伤害目标': {}, '伤害类别': {}, '技能序列': {}
        };

        // 单次遍历：逐行维护buffContent，技能事件时快照当前活跃buff
        let buffContent = {};  // {buffKey: {name, layers}}
        let tgtNameMap = {};   // targetId → targetName 映射，用于最终名称解析

        for (let row of rows) {
            let eventType = row[4] || '';
            let name = row[5] || '';
            let targetName = row[6] || '';
            let targetId = row[18] || '';  // 目标ID（用于过滤玩家/宠物）
            let num = parseInt(row[9]) || 0;
            let isCrit = (row[14] || '') === '会心';  // action列
            let tarIdName = row[17] || '';  // 触发者id
            let skilltypeRaw = row[15] || '';  // skilltype
            let timeSec = (parseInt(row[1]) || 0) * 0.0625;  // 精确战斗秒数（fps * 0.0625）

            // ===== Buff事件：维护buffContent =====
            if (eventType === 'buff') {
                let targetId = row[18] || '';
                let targetName2 = row[6] || '';
                if (targetId !== tarId && targetName2 !== tarId) continue;

                let action = row[14] || '';  // '获取' / '消失'
                let buffId = row[7] || '';
                let buffLevel = row[8] || '0';
                let buffKey = buffId + '_' + buffLevel;
                let buffName = row[10] || buffKey;
                let layers = parseInt(row[13]) || 1;

                if (action === '获取') {
                    buffContent[buffKey] = { name: buffName, layers: layers };
                } else {
                    delete buffContent[buffKey];
                }
                continue;
            }

            // ===== 技能事件 =====
            // 时间范围过滤
            if (timeSec < startTime || timeSec > endTime) continue;

            if (!data['名字'] && (tarIdName === tarId || this.petName(tarIdName) === tarId)) {
                data['名字'] = name;
            }

            let isTrigger = (tarIdName === tarId || this.petName(tarIdName) === tarId);
            let isTarget = (targetId === tarId || targetName === tarId);

            // ===== 该玩家作为目标：受到伤害/治疗 =====
            if (isTarget && !isTrigger) {
                let [sm, st] = skilltypeRaw.split('.');
                st = st || '';
                let skillName = row[10] || '';
                let action = row[14] || '';
                let isCritLike2 = ['会心', '未会心'].includes(action);
                let takenSkillKey = (sm && sm[0] !== 'p' ? sm[0] : (sm ? sm[1] || '' : '')) +
                    (row[7] || '') + '.' + (row[8] || '') +
                    (isCritLike2 ? (skillName || '').split('#')[0] : action);

                if (eventType === 'skill') {
                    // ③ 受到伤害：skilltype含1/3/7（不含吸血8）
                    if ((st.includes('1') || st.includes('7') || st.includes('3')) && !st.includes('8')) {
                        let takenDmgNum = formatSkillLog(row[19] || '', 3)[1];
                        data['受到总伤害'] += takenDmgNum;
                        if (takenSkillKey) {
                            if (!data['受到伤害技能'][takenSkillKey]) {
                                data['受到伤害技能'][takenSkillKey] = {
                                    '伤害': 0, '总次数': 0, '会心次数': 0,
                                    '会心最小值': null, '会心最大值': null,
                                    '最小值': null, '最大值': null
                                };
                            }
                            let td = data['受到伤害技能'][takenSkillKey];
                            td['伤害'] += takenDmgNum;
                            td['总次数']++;
                            if (isCrit) td['会心次数']++;
                            if (isCrit) {
                                if (td['会心最小值'] === null || takenDmgNum < td['会心最小值']) td['会心最小值'] = takenDmgNum;
                                if (td['会心最大值'] === null || takenDmgNum > td['会心最大值']) td['会心最大值'] = takenDmgNum;
                            }
                            if (td['最小值'] === null || takenDmgNum < td['最小值']) td['最小值'] = takenDmgNum;
                            if (td['最大值'] === null || takenDmgNum > td['最大值']) td['最大值'] = takenDmgNum;
                        }
                    }
                    // ④ 受到有效治疗：skilltype含4/5（包含skill和buff前缀）
                    else if (st.includes('4') || st.includes('5')) {
                        let takenHealNum = formatSkillLog(row[19] || '', 2)[1];
                        data['受到有效治疗'] += takenHealNum;
                        if (takenSkillKey) {
                            if (!data['受到治疗技能'][takenSkillKey]) {
                                data['受到治疗技能'][takenSkillKey] = {
                                    '伤害': 0, '总次数': 0, '会心次数': 0,
                                    '会心最小值': null, '会心最大值': null,
                                    '最小值': null, '最大值': null
                                };
                            }
                            let th = data['受到治疗技能'][takenSkillKey];
                            th['伤害'] += takenHealNum;
                            th['总次数']++;
                            if (isCrit) th['会心次数']++;
                            if (isCrit) {
                                if (th['会心最小值'] === null || takenHealNum < th['会心最小值']) th['会心最小值'] = takenHealNum;
                                if (th['会心最大值'] === null || takenHealNum > th['会心最大值']) th['会心最大值'] = takenHealNum;
                            }
                            if (th['最小值'] === null || takenHealNum < th['最小值']) th['最小值'] = takenHealNum;
                            if (th['最大值'] === null || takenHealNum > th['最大值']) th['最大值'] = takenHealNum;
                        }
                    }
                }
                // 闪避格挡免疫偏离
                if (['dodge', 'block', 'immune', 'miss'].includes(eventType)) {
                    data['受到总伤害'] += 1;
                    let dodgeKey = takenSkillKey || (eventType + '.' + (row[7] || '') + '.' + (row[8] || ''));
                    if (!data['受到伤害技能'][dodgeKey]) {
                        data['受到伤害技能'][dodgeKey] = {
                            '伤害': 0, '总次数': 0, '会心次数': 0,
                            '会心最小值': null, '会心最大值': null,
                            '最小值': null, '最大值': null
                        };
                    }
                    data['受到伤害技能'][dodgeKey]['伤害'] += 1;
                    data['受到伤害技能'][dodgeKey]['总次数']++;
                }
                // 生命获取/移除
                if (eventType === 'DeltaLife') {
                    let action2 = row[14] || '';
                    if (action2 === '生命获取') {
                        data['受到有效治疗'] += num;
                        let key = '生命获取';
                        if (!data['受到治疗技能'][key]) {
                            data['受到治疗技能'][key] = {
                                '伤害': 0, '总次数': 0, '会心次数': 0,
                                '会心最小值': null, '会心最大值': null,
                                '最小值': null, '最大值': null
                            };
                        }
                        data['受到治疗技能'][key]['伤害'] += num;
                        data['受到治疗技能'][key]['总次数']++;
                    }
                    if (action2 === '生命移除') {
                        data['受到总伤害'] += num;
                        let key = '生命移除';
                        if (!data['受到伤害技能'][key]) {
                            data['受到伤害技能'][key] = {
                                '伤害': 0, '总次数': 0, '会心次数': 0,
                                '会心最小值': null, '会心最大值': null,
                                '最小值': null, '最大值': null
                            };
                        }
                        data['受到伤害技能'][key]['伤害'] += num;
                        data['受到伤害技能'][key]['总次数']++;
                    }
                }
                continue;
            }

            if (!(isTrigger && eventType === 'skill')) continue;

            // 构建与 _processTargetRow 一致的技能key
            let [skillMod, skillType] = skilltypeRaw.split('.');
            skillType = skillType || '';
            let action = row[14] || '';
            let skillName = row[10] || '';
            let isCritLike = ['会心', '未会心'].includes(action);
            let skillKey = (skillMod && skillMod[0] !== 'p' ? skillMod[0] : (skillMod ? skillMod[1] || '' : '')) +
                (row[7] || '') + '.' + (row[8] || '') +
                (isCritLike ? (skillName || '').split('#')[0] : action);

            if (!skillKey) continue;

            // ① 有效伤害：skilltype含1/3/7（包含skill和buff前缀）
            if (skillType.includes('1') || skillType.includes('3') || skillType.includes('7')) {
                let skillNum = formatSkillLog(row[19] || '', 1)[1];
                data['伤害'] += skillNum;
                if (!data['伤害技能'][skillKey]) {
                    data['伤害技能'][skillKey] = { '伤害': 0, '总次数': 0, '会心次数': 0,
                        '会心最小值': null, '会心最大值': null, '最小值': null, '最大值': null,
                        'buffCoverage': {} };
                }
                let info = data['伤害技能'][skillKey];
                info['伤害'] += skillNum;
                info['总次数']++;
                if (isCrit) info['会心次数']++;
                if (isCrit) {
                    if (info['会心最小值'] === null || skillNum < info['会心最小值']) info['会心最小值'] = skillNum;
                    if (info['会心最大值'] === null || skillNum > info['会心最大值']) info['会心最大值'] = skillNum;
                }
                if (info['最小值'] === null || skillNum < info['最小值']) info['最小值'] = skillNum;
                if (info['最大值'] === null || skillNum > info['最大值']) info['最大值'] = skillNum;
                let dmgKey = targetId || targetName;
                addDict(data['伤害目标'], dmgKey, skillNum);
                if (targetId && targetName) tgtNameMap[targetId] = targetName;
                // 覆盖率：仅skill前缀才快照buffContent
                if (skillMod === 'skill') {
                    for (let [buffKey, buffInfo] of Object.entries(buffContent)) {
                        if (!info['buffCoverage'][buffKey]) {
                            info['buffCoverage'][buffKey] = { name: buffInfo.name, count: 0 };
                        }
                        info['buffCoverage'][buffKey].count++;
                    }
                }
            }
            // ② 有效治疗：skilltype含4/5（包含skill和buff前缀）
            else if (skillType.includes('4') || skillType.includes('5')) {
                let healNum = formatSkillLog(row[19] || '', 2)[1];
                data['有效治疗'] += healNum;
                if (!data['治疗技能'][skillKey]) {
                    data['治疗技能'][skillKey] = { '伤害': 0, '总次数': 0, '会心次数': 0,
                        '会心最小值': null, '会心最大值': null, '最小值': null, '最大值': null,
                        'buffCoverage': {} };
                }
                let info = data['治疗技能'][skillKey];
                info['伤害'] += healNum;
                info['总次数']++;
                if (isCrit) info['会心次数']++;
                if (isCrit) {
                    if (info['会心最小值'] === null || healNum < info['会心最小值']) info['会心最小值'] = healNum;
                    if (info['会心最大值'] === null || healNum > info['会心最大值']) info['会心最大值'] = healNum;
                }
                if (info['最小值'] === null || healNum < info['最小值']) info['最小值'] = healNum;
                if (info['最大值'] === null || healNum > info['最大值']) info['最大值'] = healNum;
                // 覆盖率：仅skill前缀才快照buffContent
                if (skillMod === 'skill') {
                    for (let [buffKey, buffInfo] of Object.entries(buffContent)) {
                        if (!info['buffCoverage'][buffKey]) {
                            info['buffCoverage'][buffKey] = { name: buffInfo.name, count: 0 };
                        }
                        info['buffCoverage'][buffKey].count++;
                    }
                }
            }
            // 空技能（skill.）：归为伤害，无实际数值时标记为零值
            else if (!skillType && skillMod === 'skill') {
                let [skillDict, emptyNum] = formatSkillLog(row[19] || '', 1);
                data['伤害'] += emptyNum;
                if (!data['伤害技能'][skillKey]) {
                    data['伤害技能'][skillKey] = { '伤害': 0, '总次数': 0, '会心次数': 0,
                        '会心最小值': null, '会心最大值': null, '最小值': null, '最大值': null,
                        'buffCoverage': {} };
                }
                let info = data['伤害技能'][skillKey];
                info['伤害'] += emptyNum;
                info['总次数']++;
                if (isCrit) info['会心次数']++;
                if (isCrit) {
                    if (info['会心最小值'] === null || emptyNum < info['会心最小值']) info['会心最小值'] = emptyNum;
                    if (info['会心最大值'] === null || emptyNum > info['会心最大值']) info['会心最大值'] = emptyNum;
                }
                if (info['最小值'] === null || emptyNum < info['最小值']) info['最小值'] = emptyNum;
                if (info['最大值'] === null || emptyNum > info['最大值']) info['最大值'] = emptyNum;
                // 无实际数值时标记为零值
                if (emptyNum === 0) {
                    info._isZero = true;
                }
                // 空技能也快照覆盖率
                for (let [buffKey, buffInfo] of Object.entries(buffContent)) {
                    if (!info['buffCoverage'][buffKey]) {
                        info['buffCoverage'][buffKey] = { name: buffInfo.name, count: 0 };
                    }
                    info['buffCoverage'][buffKey].count++;
                }
            }
        }

        let damageSkills = [];
        for (let [skillStr, info] of Object.entries(data['伤害技能'] || {})) {
            let buffCoverage = info['buffCoverage'] || {};
            let buffTotalCount = Object.keys(buffCoverage).length;
            damageSkills.push({
                skill: skillStr, damage: info['伤害'], count: info['总次数'],
                critCount: info['会心次数'], critMin: info['会心最小值'], critMax: info['会心最大值'],
                min: info['最小值'], max: info['最大值'],
                _isZero: !!info._isZero,
                buffCoverage: buffCoverage, buffTotalCount: buffTotalCount
            });
        }
        damageSkills.sort((a, b) => b.damage - a.damage);

        let healSkills = [];
        for (let [skillStr, info] of Object.entries(data['治疗技能'] || {})) {
            let buffCoverage = info['buffCoverage'] || {};
            let buffTotalCount = Object.keys(buffCoverage).length;
            healSkills.push({
                skill: skillStr, damage: info['伤害'], count: info['总次数'],
                critCount: info['会心次数'], critMin: info['会心最小值'], critMax: info['会心最大值'],
                min: info['最小值'], max: info['最大值'],
                buffCoverage: buffCoverage, buffTotalCount: buffTotalCount
            });
        }
        healSkills.sort((a, b) => b.damage - a.damage);

        // 受到伤害技能
        let damageTakenSkills = [];
        for (let [skillStr, info] of Object.entries(data['受到伤害技能'] || {})) {
            damageTakenSkills.push({
                skill: skillStr,
                damage: info['伤害'],
                count: info['总次数'],
                critCount: info['会心次数'] || 0,
                critMin: info['会心最小值'],
                critMax: info['会心最大值'],
                min: info['最小值'],
                max: info['最大值'],
                buffCoverage: {}, buffTotalCount: 0
            });
        }
        damageTakenSkills.sort((a, b) => b.damage - a.damage);

        // 受到治疗技能
        let healTakenSkills = [];
        for (let [skillStr, info] of Object.entries(data['受到治疗技能'] || {})) {
            healTakenSkills.push({
                skill: skillStr,
                damage: info['伤害'],
                count: info['总次数'],
                critCount: info['会心次数'] || 0,
                critMin: info['会心最小值'],
                critMax: info['会心最大值'],
                min: info['最小值'],
                max: info['最大值'],
                buffCoverage: {}, buffTotalCount: 0
            });
        }
        healTakenSkills.sort((a, b) => b.damage - a.damage);

        let damageTargets = [];
        let nameMap = this.parser.allNameList || {};
        let rawTargets = data['伤害目标'] || {};
        for (let [tarname, num] of Object.entries(rawTargets)) {
            if (num <= 100) continue;
            let displayName = tgtNameMap[tarname] || nameMap[tarname] || tarname;
            damageTargets.push({ target: displayName, targetId: tarname, damage: num });
        }
        damageTargets.sort((a, b) => b.damage - a.damage);

        let damageProportions = [];
        // 时间范围模式下用该玩家自身总伤害算分布比例
        for (let dt of damageTargets) {
            let totalToTarget = data['伤害'] || 1;  // 自身总伤害作为分布基准
            let pct = totalToTarget > 0 ? (dt.damage / totalToTarget * 100) : 0;
            damageProportions.push({ target: dt.target, damage: dt.damage, total: totalToTarget, percent: pct });
        }

        return {
            name: data['名字'] || this.allInfo[tarId]?.['名字'] || tarId,
            totalDamage: data['伤害'],
            totalHeal: data['有效治疗'],
            totalHealAll: data['总治疗'],
            damageTaken: data['受到总伤害'],
            healTaken: data['受到有效治疗'],
            damageSkills, healSkills, damageTakenSkills, healTakenSkills,
            damageTargets, damageProportions,
            death: {}, skillSeq: {}
        };
    }

    // ========== Boss技能时间线 ==========

    // 获取boss技能时间线数据（统一时间线，不按NPC分组）
    // 返回: { events: [{time, type, skillName, skillId, skillLevel, action, triggerName, targetName, npcState, value, content, npcName, channel, merged, count, endTime, totalValue}] }
    getBossSkillTimeline() {
        let masterList = this.parser.masterList || {};
        let events = [];
        let skillEventTypes = new Set(['skill', 'skill_end', 'cast']);

        for (let row of this.parser.formattedRows) {
            let eventType = row[4];
            let timeSec = (parseInt(row[1]) || 0) * 0.0625;

            // 处理喊话事件（say/sys_box）
            if (eventType === 'say' || eventType === 'sys_box') {
                let shoutContent = row[5] || '';   // 触发者列 = 喊话内容
                let shoutNpcName = row[11] || '';  // 描述列 = 喊话NPC名称
                let channel = row[6] || '';
                let npcId = row[17];

                if (eventType === 'say') {
                    // say有triggerId，排除玩家/宠物
                    if (!npcId || npcId.length !== 10 || (npcId in masterList)) continue;
                }
                // sys_box无triggerId，全部保留

                events.push({
                    time: timeSec,
                    type: eventType,
                    content: shoutContent,
                    npcName: shoutNpcName,
                    channel: channel,
                    npcState: row[16] || '',
                });
                continue;
            }

            // 仅处理skill/skill_end/cast
            if (!skillEventTypes.has(eventType)) continue;

            let triggerId = row[17];
            if (!triggerId) continue;

            // 排除玩家/宠物：ID不为10位 或 在masterList中
            if (triggerId.length !== 10 || (triggerId in masterList)) continue;

            let skillName = row[10] || '';
            let action = row[14] || '';

            // 过滤：action为"吸血"/"反弹" 或 技能名为空
            if (action === '吸血' || action === '反弹'|| action === '格挡'|| action === '免疫' || !skillName) continue;

            events.push({
                time: timeSec,
                type: eventType,
                skillId: row[7] || '',
                skillLevel: row[8] || '',
                skillName: skillName,
                action: action,
                triggerName: row[5] || '',
                targetName: row[6] || '',
                npcState: row[16] || '',
                value: parseInt(row[9]) || 0,
            });
        }

        // 按时间排序
        events.sort((a, b) => a.time - b.time);

        // 合并连续相同技能
        events = this._mergeBossSkills(events);

        // 合并0.5秒内的同点技能
        events = this._mergeCloseSkills(events);

        return { events: events };
    }

    // 合并连续时间内的相同技能
    // mergeWindow: 相同技能间隔在此秒数内视为连续
    _mergeBossSkills(events, mergeWindow = 2) {
        let merged = [];
        let i = 0;
        let skillTypes = new Set(['skill', 'skill_end', 'cast']);

        while (i < events.length) {
            let event = events[i];

            // 非技能事件不合并
            if (!skillTypes.has(event.type) || i === events.length - 1) {
                merged.push({ ...event });
                i++;
                continue;
            }

            // 向前看相同技能名且在mergeWindow内的事件
            let j = i + 1;
            let count = 1;
            let endTime = event.time;
            let totalValue = event.value || 0;

            while (j < events.length &&
                skillTypes.has(events[j].type) &&
                events[j].skillName === event.skillName &&
                events[j].time - endTime <= mergeWindow) {
                count++;
                endTime = events[j].time;
                totalValue += (events[j].value || 0);
                j++;
            }

            if (count > 1) {
                merged.push({
                    ...event,
                    endTime: endTime,
                    count: count,
                    totalValue: totalValue,
                    merged: true
                });
            } else {
                merged.push({ ...event });
            }

            i = j;
        }

        return merged;
    }

    // 合并0.5秒内的不同技能/喊话到同一显示点
    _mergeCloseSkills(events, clusterWindow = 0.5) {
        let clusterTypes = new Set(['skill', 'skill_end', 'cast', 'say', 'sys_box']);
        let result = [];
        let i = 0;

        while (i < events.length) {
            let event = events[i];

            // 已合并的连续技能直接保留，不参与同点合并
            if (event.merged) {
                result.push(event);
                i++;
                continue;
            }

            // 可合并的事件类型：向前收集0.5秒内的同类事件
            if (!clusterTypes.has(event.type)) {
                result.push(event);
                i++;
                continue;
            }

            let cluster = [event];
            let j = i + 1;
            while (j < events.length &&
                clusterTypes.has(events[j].type) &&
                !events[j].merged &&
                events[j].time - event.time <= clusterWindow) {
                cluster.push(events[j]);
                j++;
            }

            if (cluster.length > 1) {
                result.push({
                    time: event.time,
                    type: 'multi',
                    subEvents: cluster,
                });
            } else {
                result.push(event);
            }

            i = j;
        }

        return result;
    }

    // 获取NPC位置数据（npc_info事件），按基础名称合并去重
    getNpcPositionData() {
        let npcData = {};  // key: baseName, value: { name, positions: [{timeMs, x, y, z}, ...] }
        let rows = this.parser.formattedRows;
        let masterList = this.parser.masterList || {};
        if (!rows || rows.length === 0) return npcData;

        for (let row of rows) {
            if (row[4] !== 'npc_info') continue;

            let npcId = row[17] || '';        // info[13] = npc id
            // 排除玩家/玩家宠物（masterList中的以及ID长度不是10的）
            if (!npcId || npcId.length !== 10 || (npcId in masterList)) continue;

            let npcName = row[5] || '';       // info[1] = npc name (trigger)
            let posStr = row[12] || '';       // info[8] = position string
            let timeMs = (row[1] / 16) * 1000;  // row[1] = fps, fps/16 = seconds

            let match = posStr && posStr.match(/X(-?\d+)_Y(-?\d+)_Z(-?\d+)/);
            if (!match) continue;

            let x = parseInt(match[1]);
            let y = parseInt(match[2]);
            let z = parseInt(match[3]);

            // 去除@数字后缀得到基础名称
            let baseName = npcName.replace(/@\d+$/, '').trim();
            if (!baseName) baseName = npcId;

            if (!npcData[baseName]) {
                npcData[baseName] = { name: baseName, positions: [] };
            }

            // 去重：相同坐标只保留首次出现
            let posKey = x + ',' + y + ',' + z;
            if (!npcData[baseName]._posSet) npcData[baseName]._posSet = new Set();
            if (!npcData[baseName]._posSet.has(posKey)) {
                npcData[baseName]._posSet.add(posKey);
                npcData[baseName].positions.push({ timeMs, x, y, z });
            }
        }

        // 清理临时Set
        for (let key of Object.keys(npcData)) {
            delete npcData[key]._posSet;
        }

        return npcData;
    }

    // 导出CSV
    exportCSV() {
        let rows = this.parser.formattedRows;
        let titles = JCL_CONFIG.csvTitle;
        let csvContent = '\uFEFF' + titles.join(',') + '\n';

        for (let row of rows) {
            let line = [];
            for (let i = 0; i < titles.length; i++) {
                let val = row[i] !== undefined ? String(row[i]) : '';
                // 转义包含逗号或引号的值
                if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                    val = '"' + val.replace(/"/g, '""') + '"';
                }
                line.push(val);
            }
            csvContent += line.join(',') + '\n';
        }

        return csvContent;
    }

    // 根据时间范围过滤数据
    filterByTimeRange(startTime, endTime) {
        let filteredRows = [];
        for (let row of this.parser.formattedRows) {
            let timeSec = (parseInt(row[1]) || 0) * 0.0625; // 精确时间秒
            if (timeSec >= startTime && timeSec <= endTime) {
                filteredRows.push(row);
            }
        }
        return filteredRows;
    }

    // 获取玩家装备数据（从格式化后的 player_info 事件中提取）
    getEquipmentData() {
        let players = {};
        let kungfuToColor = JCL_CONFIG.Kungfu_to_color || {};

        for (let row of this.parser.formattedRows) {
            if (row[4] !== 'player_info') continue;

            let dwID = row[5];
            if (!dwID) continue;
            // 只取玩家（ID长度不为10的是玩家，长度为10的是NPC）
            if (dwID.length === 10) continue;

            let szName = row[6] || '';
            let dwMountKungfuID = row[8] || '';
            let kungfuName = '';
            if (dwMountKungfuID && kungfuToColor[dwMountKungfuID]) {
                kungfuName = kungfuToColor[dwMountKungfuID][1];
            }

            players[dwID] = {
                id: dwID,
                name: szName,
                forceId: row[7] || '',
                kungfuId: dwMountKungfuID,
                kungfuName: kungfuName,
                equipScore: parseInt(row[9]) || 0,
                aEquip: row[10] || '',
                aTalent: row[11] || '',
                szGUID: row[12] || '',
            };
        }

        if (Object.keys(players).length === 0) return null;

        // 按装分降序排列
        let playerList = Object.values(players).sort((a, b) => b.equipScore - a.equipScore);

        // 解析奇穴技能ID列表，格式: {{posId,skillId,level},{posId,skillId,level},...}
        for (let p of playerList) {
            if (p.aTalent && p.aTalent.includes('{')) {
                try {
                    let talentStr = p.aTalent;
                    let matches = talentStr.match(/\{[^{}]*?\}/g);
                    let parsedTalents = [];
                    if (matches) {
                        for (let m of matches) {
                            let inner = m.replace(/[{}]/g, '').trim();
                            let parts = inner.split(',').map(s => s.trim());
                            if (parts.length >= 3) {
                                parsedTalents.push({
                                    position: parts[0],
                                    skillId: parts[1],
                                    level: parts[2]
                                });
                            }
                        }
                    }
                    p._parsedTalents = parsedTalents;
                } catch (e) {
                    p._parsedTalents = null;
                }
            }

            // 解析装备列表，格式: {{posId,type,id,level,{enchant},score1,score2,stone},...}
            if (p.aEquip && p.aEquip.includes('{')) {
                try {
                    let equipStr = p.aEquip.trim();
                    // 去掉外层包裹的 {}
                    if (equipStr.startsWith('{') && equipStr.endsWith('}')) {
                        equipStr = equipStr.slice(1, -1).trim();
                    }
                    let equipBlocks = this._parseTopLevelBlocks(equipStr);
                    let parsedEquip = [];
                    for (let block of equipBlocks) {
                        let inner = block.replace(/^\{|\}$/g, '').trim();
                        // 按顶层逗号分割（保留嵌套{}）
                        let parts = this._splitTopLevelCSV(inner);
                        if (parts.length >= 5) {
                            parsedEquip.push({
                                position: (parts[0] || '').trim(),
                                type: (parts[1] || '').trim(),
                                id: (parts[2] || '').trim(),
                                level: (parts[3] || '').trim(),
                                enchant: (parts[4] || '{}').trim(),
                                score1: (parts[5] || '0').trim(),
                                score2: (parts[6] || '0').trim(),
                                stone: (parts[7] || '0').trim(),
                            });
                        }
                    }
                    p._parsedEquip = parsedEquip;
                } catch (e) {
                    p._parsedEquip = null;
                }
            }
        }

        return {
            players: playerList,
            totalPlayers: playerList.length
        };
    }

    // 获取百战数据分析
    getBaizhanData() {
        let allNameList = this.parser.allNameList || {};
        let masterList = this.parser.masterList || {};
        let rows = this.parser.formattedRows;
        if (!rows || rows.length === 0) return null;

        // 百战技能ID判断（belongKungfu: 10651）
        // 击破破绽技能ID: 29906
        const BAIZHAN_KUNGFU = '10651';
        const POZHAN_SKILL = '29906';

        let resDict = {};  // playerName → stats
        let nowTime = 0;
        let allplayerBaizhan = {};

        for (let row of rows) {
            if (row[4] !== 'skill') continue;

            // 触发者id和目标的index：参照_rowToDict的模式
            // row[17]=触发者id, row[13]=cast标记(M/S), row[18]=目标id, row[14]=action
            let casterId = (row[17] || '').toString();
            let targetId = (row[18] || '').toString();
            let skillId = row[7] || '';
            let level = row[8] || '';
            let skilltype = row[15] || '';  // 格式: skill.1, skill.N, skill.J, buff.25, etc.
            let action = row[14] || '';
            let num = parseInt(row[9]) || 0;
            let skilllog = row[19] || '';

            // 计算战斗时间（秒），row[1]已经是相对帧数
            let combatSec = parseInt(row[1]) * 0.0625;
            if (combatSec < 0) combatSec = 0;
            nowTime = combatSec;

            // 判断是否是玩家（casterId长度不为10，或者是宠物归属到玩家）
            let player = false;
            let playerId = casterId;
            let playerName = '';

            // 仅当casterId是纯数字字符串时才进一步判断
            if (casterId && /^\d+$/.test(casterId) && casterId !== '0') {
                if (casterId.length !== 10) {
                    player = true;
                    playerId = casterId;
                    playerName = allNameList[casterId] || casterId;
                } else if (casterId in masterList) {
                    // 宠物，归属到主人
                    let masterId = masterList[casterId];
                    if (masterId && /^\d+$/.test(masterId) && masterId.length !== 10) {
                        player = true;
                        playerId = masterId;
                        playerName = allNameList[masterId] || masterId;
                    }
                }
            }

            if (!player) continue;

            if (!resDict[playerName]) {
                resDict[playerName] = {
                    '总伤害': 0,
                    '总治疗': 0,
                    '百战技能伤害': 0,
                    '百战技能治疗': 0,
                    '破绽伤害': 0,
                    '击破次数': 0,
                    '精神打击': 0,
                    '耐力打击': 0,
                    '精神回复': 0,
                    '耐力回复': 0,
                    '百战技能详情': {},  // skillName → [精打, 耐打, 精回, 耐回, attrType]
                    '百战技能': {},       // skillName → 最高重数
                };
            }

            let data = resDict[playerName];
            let skillName = row[10] || skillId;

            // 百战技能识别：精耐打击(J/N)是百战独有的
            // 除此以外，击破破绽(ID 29906)也属于百战
            let isPozhan = (skillId === POZHAN_SKILL);

            // 解析skilllog获取精耐打击数值
            let damageDict = {};
            let damageTypeStr = '';
            if (skilllog) {
                [damageDict] = formatSkillLog(skilllog, 0);
                if ('精神打击' in damageDict || '耐力打击' in damageDict) {
                    damageTypeStr = '精神打击' in damageDict ? 'J' : 'N';
                }
            }

            // 通过skilltype判断精耐打击（优先级高于skilllog解析）
            let isBaizhanEvent = false;
            if (skilltype.includes('J') || skilltype.includes('N')) {
                damageTypeStr = skilltype.includes('J') ? 'J' : 'N';
                isBaizhanEvent = true;
            }

            // 判断该技能是否是百战技能(已有详情记录则为百战)
            let isBaizhanSkill = isBaizhanEvent || isPozhan || (skillName in data['百战技能详情']);

            // 精耐打击数值
            if (damageTypeStr === 'J') {
                let jVal = parseInt(damageDict['精神打击']) || 0;
                if (jVal < 0) {
                    // 负值=打击
                    data['精神打击'] += Math.abs(jVal);
                    if (skillName in data['百战技能详情']) {
                        data['百战技能详情'][skillName][0] += Math.abs(jVal);
                    }
                } else if (jVal > 0) {
                    // 正值=回复
                    data['精神回复'] += jVal;
                    if (skillName in data['百战技能详情']) {
                        data['百战技能详情'][skillName][2] += jVal;
                    }
                }
                if (skillName in data['百战技能详情'] && !data['百战技能详情'][skillName][4]) {
                    data['百战技能详情'][skillName][4] = '精';
                }
            } else if (damageTypeStr === 'N') {
                let nVal = parseInt(damageDict['耐力打击']) || 0;
                if (nVal < 0) {
                    // 负值=打击
                    data['耐力打击'] += Math.abs(nVal);
                    if (skillName in data['百战技能详情']) {
                        data['百战技能详情'][skillName][1] += Math.abs(nVal);
                    }
                } else if (nVal > 0) {
                    // 正值=回复
                    data['耐力回复'] += nVal;
                    if (skillName in data['百战技能详情']) {
                        data['百战技能详情'][skillName][3] += nVal;
                    }
                }
                if (skillName in data['百战技能详情'] && !data['百战技能详情'][skillName][4]) {
                    data['百战技能详情'][skillName][4] = '耐';
                }
            }

            // 记录百战技能详情（通过精耐打击判断为百战）
            if (isBaizhanEvent && skillName) {
                if (!(skillName in data['百战技能详情'])) {
                    data['百战技能详情'][skillName] = [0, 0, 0, 0, ''];
                    data['百战技能'][skillName] = level || '1';
                }
                // 更新最高重数
                if (level && parseInt(level) > parseInt(data['百战技能'][skillName] || '0')) {
                    data['百战技能'][skillName] = level;
                }
            }

            // 击破破绽
            if (isPozhan) {
                data['破绽伤害'] += num;
                data['击破次数']++;
            }

            // 伤害和治疗统计（百战技能的伤害/治疗也会计入百战技能伤害/治疗，
            // 但击破破绽不计入百战技能伤害，两者互斥）
            if (num !== 0) {
                if (skilltype.includes('.1') || skilltype.includes('.13')) {
                    // 有效伤害
                    if (isBaizhanSkill && !isPozhan) {
                        data['百战技能伤害'] += num;
                    }
                    data['总伤害'] += num;
                } else if (skilltype.includes('.25') || skilltype.includes('.5')) {
                    // 治疗
                    if (isBaizhanSkill && !isPozhan) {
                        data['百战技能治疗'] += num;
                    }
                    data['总治疗'] += num;
                } else if (skilltype.includes('.3')) {
                    // 伤害吸收
                    if (isBaizhanSkill && !isPozhan) {
                        data['百战技能伤害'] += num;
                    }
                    data['总伤害'] += num;
                }
            }

            // 收集百战技能事件用于时间线
            if (isBaizhanSkill) {
                if (skillName) {
                    if (!allplayerBaizhan[playerName]) {
                        allplayerBaizhan[playerName] = {};
                    }
                    let timeKey = nowTime.toFixed(1);
                    if (!allplayerBaizhan[playerName][timeKey]) {
                        allplayerBaizhan[playerName][timeKey] = [];
                    }
                    let targetName = allNameList[targetId] || targetId || '';
                    allplayerBaizhan[playerName][timeKey].push(skillName + (isPozhan ? ('击破破绽' + num) : '') + '→' + targetName);
                }
            }
        }

        // 计算总计
        let totals = {
            totalDps: 0, totalHeal: 0, totalBaizhan: 0, totalPozhan: 0,
            totalJinshenDaji: 0, totalNailiDaji: 0,
            totalJinshenHuifu: 0, totalNailiHuifu: 0
        };
        // 保存原始值用于百分比计算
        let rawTotals = {};

        for (let [, info] of Object.entries(resDict)) {
            totals.totalDps += info['总伤害'];
            totals.totalHeal += info['总治疗'];
            totals.totalBaizhan += info['百战技能伤害'];
            totals.totalPozhan += info['破绽伤害'];
            totals.totalJinshenDaji += info['精神打击'];
            totals.totalNailiDaji += info['耐力打击'];
            totals.totalJinshenHuifu += info['精神回复'];
            totals.totalNailiHuifu += info['耐力回复'];
        }

        // 保存原始值
        for (let k of Object.keys(totals)) {
            rawTotals[k] = totals[k];
        }
        let rawTotalJinnai = totals.totalJinshenHuifu + totals.totalNailiHuifu;

        // 防除零：后续所有百分比计算使用rawTotals的原始值，
        // 如果原始值为0则百分比自然为0%
        let safePct = (numerator, denominator) => {
            if (denominator === 0 || numerator === 0) return '0.00';
            return (numerator / denominator * 100).toFixed(2);
        };

        // 格式化战斗时间
        let formatTime = function(sec) {
            let min = Math.floor(sec / 60);
            let s = (sec % 60).toFixed(1);
            return min + '分' + s + '秒';
        };

        // 构建玩家统计列表
        let players = [];
        for (let [name, info] of Object.entries(resDict)) {
            // 按Python逻辑：伤害>1% 或 治疗>1%
            let hasData = (rawTotals.totalDps > 0 && info['总伤害'] > rawTotals.totalDps * 0.01) ||
                          (rawTotals.totalHeal > 0 && info['总治疗'] > rawTotals.totalHeal * 0.01);
            // 如果总计为0但玩家有数据，也显示
            if (!hasData && rawTotals.totalDps === 0 && rawTotals.totalHeal === 0 && (info['总伤害'] > 0 || info['总治疗'] > 0)) {
                hasData = true;
            }
            if (!hasData) continue;

            // 百战技能详情的文本（带颜色标记）
            let skillDetails = [];
            for (let [skillName, detail] of Object.entries(info['百战技能详情'] || {})) {
                let level = info['百战技能'][skillName] || '';
                let attrType = detail[4] || '';
                let isOnlyOne = this._listOnlyOne(detail);
                if (isOnlyOne) {
                    let tempVal = '0', tempIdx = -1;
                    for (let di = 0; di < 4; di++) {
                        if (typeof detail[di] === 'number' && detail[di] !== 0) {
                            tempVal = String(detail[di]);
                            tempIdx = di;
                        }
                    }
                    let colorClass = (tempIdx === 0 || tempIdx === 2) ? 'baizhan-jingshen' : 'baizhan-naili';
                    // 0=精打 1=耐打 → -号, 2=精回 3=耐回 → +号
                    let prefix = (tempIdx <= 1) ? '-' : '+';
                    skillDetails.push(skillName + level + '重(<span class="' + colorClass + '">' + prefix + tempVal + '</span>' + attrType + ')');
                } else {
                    skillDetails.push(skillName + level + '重(' +
                        '<span class="baizhan-jingshen">精打 -' + detail[0] + '</span> ' +
                        '<span class="baizhan-naili">耐打 -' + detail[1] + '</span> ' +
                        '<span class="baizhan-jingshen">精回 +' + detail[2] + '</span> ' +
                        '<span class="baizhan-naili">耐回 +' + detail[3] + '</span>)');
                }
            }

            players.push({
                name: name,
                totalDps: info['总伤害'],
                dpsPercent: safePct(info['总伤害'], rawTotals.totalDps),
                pozhanDmg: info['破绽伤害'],
                pozhanPercent: safePct(info['破绽伤害'], rawTotals.totalPozhan),
                pozhanCount: info['击破次数'],
                totalHeal: info['总治疗'],
                healPercent: safePct(info['总治疗'], rawTotals.totalHeal),
                jinshenDaji: info['精神打击'],
                jinshenDajiPercent: safePct(info['精神打击'], rawTotals.totalJinshenDaji),
                nailiDaji: info['耐力打击'],
                nailiDajiPercent: safePct(info['耐力打击'], rawTotals.totalNailiDaji),
                jinshenHuifu: info['精神回复'],
                jinshenHuifuPercent: safePct(info['精神回复'], rawTotals.totalJinshenHuifu),
                nailiHuifu: info['耐力回复'],
                nailiHuifuPercent: safePct(info['耐力回复'], rawTotals.totalNailiHuifu),
                skillDetails: skillDetails,
            });
        }

        return {
            combatTime: formatTime(nowTime),
            combatSec: nowTime,
            playerCount: players.length,
            totals: {
                totalDps: rawTotals.totalDps,
                totalHeal: rawTotals.totalHeal,
                totalBaizhan: rawTotals.totalBaizhan,
                totalPozhan: rawTotals.totalPozhan,
                baizhanPercent: safePct(rawTotals.totalBaizhan, rawTotals.totalDps),
                pozhanPercent: safePct(rawTotals.totalPozhan, rawTotals.totalDps),
                totalJinshenDaji: rawTotals.totalJinshenDaji,
                totalNailiDaji: rawTotals.totalNailiDaji,
                totalJinshenHuifu: rawTotals.totalJinshenHuifu,
                totalNailiHuifu: rawTotals.totalNailiHuifu,
                jinshenHuifuPercent: rawTotalJinnai > 0 ? (rawTotals.totalJinshenHuifu / rawTotalJinnai * 100).toFixed(1) : '0.0',
                nailiHuifuPercent: rawTotalJinnai > 0 ? (rawTotals.totalNailiHuifu / rawTotalJinnai * 100).toFixed(1) : '0.0',
            },
            players: players,
            hasData: Object.keys(resDict).length > 0,
        };
    }

    // 辅助函数：判断列表中是否只有1个或0个非零整数
    _listOnlyOne(longlist) {
        let count = 0;
        for (let i = 0; i < 4; i++) {
            if (typeof longlist[i] === 'number' && longlist[i] !== 0) {
                count++;
            }
        }
        return count <= 1;
    }

    // 重伤统计数据：每个玩家的重伤时间点及重伤前受到的伤害技能序列
    getDeathStats() {
        let rows = this.parser.formattedRows;
        if (!rows || rows.length === 0) return [];

        let playerSet = new Set(this.drawNameList);
        // 构建玩家显示名称集合（用于伤害追踪过滤）
        let playerNameSet = new Set();
        for (let rawId of this.drawNameList) {
            playerNameSet.add(this.parser.allNameList[rawId] || '');
        }

        let deathList = [];
        // 滑动窗口：仅记录玩家受到伤害事件
        let recentDamage = {};  // {playerName: [{caster, skill, damage, time, isCrit, timeSec}]}

        for (let row of rows) {
            let eventType = row[4] || '';
            let timeSec = (parseInt(row[1]) || 0) * 0.0625;
            let timeStr = row[0] || '';

            if (eventType === 'death') {
                let deadName = row[6] || '';
                let deadRawId = row[18] || '';
                let killerName = row[5] || '';
                // 仅统计玩家，排除NPC和宠物
                if (!deadName || !playerSet.has(deadRawId)) continue;

                let damageSeq = (recentDamage[deadName] || []).slice(-8);
                // 近到远排列（最近的在前面）
                damageSeq.reverse();

                deathList.push({
                    playerName: deadName,
                    deathTime: timeSec,
                    deathTimeStr: this._formatCombatTime(timeSec),
                    killerName: killerName,
                    damageSequence: damageSeq
                });
            }

            // 追踪受伤害事件（③受到伤害：skilltype含1/3/7，仅记录玩家）
            if (eventType === 'skill') {
                let skilltypeRaw = row[15] || '';

                if ((skilltypeRaw.includes('1') || skilltypeRaw.includes('3') || skilltypeRaw.includes('7') || row[19].includes('总伤害')) && !skilltypeRaw.includes('8')) {
                    let targetName = row[6] || '';
                    // 仅追踪玩家的受伤害记录
                    if (!targetName || !playerNameSet.has(targetName)) continue;

                    let casterName = row[5] || '';
                    let skillName = row[10] || '';
                    let skillLog = row[19] || '';  // skilllog完整内容
                    let action = row[14] || '';
                    let isCrit = action === '会心';

                    if (!recentDamage[targetName]) recentDamage[targetName] = [];
                    recentDamage[targetName].push({
                        caster: casterName,
                        skill: skillName,
                        skillLog: skillLog,
                        time: this._formatCombatTime(timeSec),
                        isCrit: isCrit,
                        timeSec: timeSec
                    });

                    // 只保留最近8条
                    if (recentDamage[targetName].length > 8) {
                        recentDamage[targetName].shift();
                    }
                }
            }
        }

        // 按死亡时间升序排列（战斗开始→战斗结束）
        deathList.sort((a, b) => a.deathTime - b.deathTime);

        return deathList;
    }

    // 格式化战斗时间为xx分xx秒
    _formatCombatTime(timeSec) {
        if (timeSec == null || timeSec < 0) return '0分0秒';
        let min = Math.floor(timeSec / 60);
        let sec = Math.floor(timeSec % 60);
        return min + '分' + sec + '秒';
    }

    // 解析顶层 {} 块（用于 aEquip / aTalent 等嵌套列表）
    _parseTopLevelBlocks(str) {
        let blocks = [];
        let depth = 0;
        let start = -1;
        for (let i = 0; i < str.length; i++) {
            if (str[i] === '{') {
                if (depth === 0) start = i;
                depth++;
            } else if (str[i] === '}') {
                depth--;
                if (depth === 0 && start >= 0) {
                    blocks.push(str.substring(start, i + 1));
                    start = -1;
                }
            }
        }
        return blocks;
    }

    // 按顶层逗号分割（保留嵌套 {} 内的逗号）
    _splitTopLevelCSV(str) {
        let parts = [];
        let depth = 0;
        let current = '';
        for (let i = 0; i < str.length; i++) {
            let ch = str[i];
            if (ch === '{') {
                depth++;
                current += ch;
            } else if (ch === '}') {
                depth--;
                current += ch;
            } else if (ch === ',' && depth === 0) {
                parts.push(current);
                current = '';
            } else {
                current += ch;
            }
        }
        if (current) parts.push(current);
        return parts;
    }
}

// 格式化玩家技能序列
function formatPlayerLine(longDict) {
    let newDict = {};
    let timeRange = [];
    let removeList = [];
    let removeList2 = [];
    let tmpStr = '';

    for (let [pt, nowSkillList] of Object.entries(longDict)) {
        let numTime = parseInt(pt);
        // 移除超时的
        for (let lastTime of timeRange) {
            if (numTime - lastTime > 500) {
                removeList.push(lastTime);
            }
        }
        if (removeList.length > 0) {
            for (let i of removeList) {
                let idx = timeRange.indexOf(i);
                if (idx > -1) timeRange.splice(idx, 1);
            }
            removeList = [];
        }
        if (timeRange.length > 0) {
            if ((numTime - timeRange[0]) <= 500) {
                for (let singleSkill of nowSkillList) {
                    for (let lastTime of timeRange) {
                        if (isRepeat(singleSkill, longDict[String(lastTime)] || [])) {
                            removeList2.push(singleSkill);
                        }
                    }
                }
                if (removeList2.length > 0) {
                    for (let i of removeList2) {
                        let idx = nowSkillList.indexOf(i);
                        if (idx > -1) nowSkillList.splice(idx, 1);
                    }
                    removeList2 = [];
                }
                if (nowSkillList.length !== 0) {
                    timeRange.push(numTime);
                }
            }
        } else {
            timeRange.push(numTime);
        }
        if (nowSkillList.length > 0) {
            for (let i of nowSkillList) tmpStr += i + ',';
            newDict[pt] = tmpStr.slice(0, -1);
            tmpStr = '';
        }
    }
    return newDict;
}

function isRepeat(singleSkill, nowSkillList) {
    return nowSkillList.includes(singleSkill);
}