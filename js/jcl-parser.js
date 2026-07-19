// JCL 文件解析器
class JCLParser {
    constructor() {
        this.lines = [];
        this.allNameList = {};     // id → 名称
        this.npcList = {};          // id → 模板id
        this.masterList = {};       // id → 归属id
        this.doodadIdToModid = {};  // id → 模板id
        this.startTime = [0, 0, 0]; // 战斗开始时间 [帧, 秒, 毫秒]
        this.npcAllLife = {};       // npc最大血量
        this.currentLife = {};      // npc当前血量
        this.nowList = [];          // 当前存活的npc
        this.drawNpcList = [];      // 可被攻击的npc
        this.formattedRows = [];    // 格式化后的数据行
        this.playerEquipData = {}; // 玩家装备数据 (事件4)
        this.specialId = ['107115', '107111', '107202']; // 灵虫等特殊npc
    }

    // 从 log_mark 事件中提取服务器名称
    // 格式: zhcn_hd::电信区_长安城::1767096491::7617::11316609/25::...
    // 提取第二个 :: 分隔的字段
    getServerName() {
        for (let row of this.formattedRows) {
            if (row[2] === 'log_mark' && row[9]) {
                let parts = row[9].split('::');
                return parts[1] || '';
            }
        }
        return '';
    }

    // 读取文件（GBK编码）
    async readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const arrayBuffer = e.target.result;
                    const decoder = new TextDecoder('gbk');
                    const text = decoder.decode(arrayBuffer);
                    this.lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim());
                    resolve(this.lines);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(new Error('文件读取失败'));
            reader.readAsArrayBuffer(file);
        });
    }

    // 获取名称列表
    getNameList() {
        this.allNameList = {};
        this.npcList = {};
        this.masterList = {};
        this.doodadIdToModid = {};

        let nameAll = [];
        let doodadAll = [];

        for (let line of this.lines) {
            let parts = line.split('\t');
            if (parts.length < 6) continue;

            if (parts[4] === '4' || parts[4] === '8') {
                // 玩家/NPC信息
                let info = parts[5].replace(/[{}]/g, '').split(',');
                if (info.length < 5) continue;
                let name = info[1] ? info[1].replace(/"/g, '') : '';
                nameAll.push([info[0], name, info[2], info[3]]);
            } else if (parts[4] === '12') {
                // 交互物件信息
                let info = parts[5].replace(/[{}]/g, '').split(',');
                doodadAll.push([info[0], info[1]]);
            }
        }

        let count = 0;
        for (let name of nameAll) {
            // NPC id → 模板id
            if (name[0].length === 10) {
                if (!(name[0] in this.npcList)) {
                    this.npcList[name[0]] = name[2];
                }
            }

            if (!(name[0] in this.allNameList)) {
                if (name[3] in JCL_CONFIG.Kungfu_to_color) {
                    count++;
                    this.allNameList[name[0]] = name[1] + JCL_CONFIG.Kungfu_to_color[name[3]][1];
                } else {
                    if (name[1] === '') {
                        this.allNameList[name[0]] = 'M#' + (this.npcList[name[0]] || '');
                    } else {
                        this.allNameList[name[0]] = name[1];
                    }
                }
            } else {
                if (this.allNameList[name[0]] && this.allNameList[name[0]][0] === '#') {
                    if (name[3] in JCL_CONFIG.Kungfu_to_color) {
                        count++;
                        this.allNameList[name[0]] = name[1] + JCL_CONFIG.Kungfu_to_color[name[3]][1];
                    } else {
                        this.allNameList[name[0]] = name[1];
                    }
                }
            }

            // 归属
            if (name[3].length !== 10 && name[3] !== '0') {
                this.masterList[name[0]] = name[3];
            }
        }

        // 重命名宠物
        this._renameMaster();
        // 重命名相同名字的NPC
        this._renameItems();

        // 交互物件
        for (let name of doodadAll) {
            this.doodadIdToModid[name[0]] = name[1];
        }

        return [this.allNameList, this.doodadIdToModid, this.npcList, this.masterList];
    }

    _renameMaster() {
        for (let [nameId, masterId] of Object.entries(this.masterList)) {
            if (nameId in this.allNameList) {
                if (this.allNameList[nameId][0] === 'M') {
                    let masterName = this.allNameList[masterId] || masterId;
                    this.allNameList[nameId] = masterName + '的宠物';
                }
            }
        }
    }

    _renameItems() {
        let tmp1 = {}; // 重复名单
        let tmp2 = {}; // 计数

        for (let [k, v] of Object.entries(this.npcList)) {
            let count = Object.values(this.npcList).filter(x => x === v).length;
            if (count !== 1) {
                tmp1[v] = count;
                tmp2[v] = 0;
            }
        }

        for (let value of Object.keys(this.allNameList)) {
            if (value in this.npcList && this.allNameList[value] !== '') {
                if (this.npcList[value] in tmp1) {
                    if (this.specialId.includes(this.npcList[value])) {
                        for (let sId of this.specialId) {
                            if (sId in tmp2) tmp2[sId] += 1;
                        }
                    } else {
                        tmp2[this.npcList[value]] += 1;
                    }
                    if (this.allNameList[value][0] === "M") {
                        this.allNameList[value] = this.allNameList[value] + '@' + tmp2[this.npcList[value]];
                    } else {
                        this.allNameList[value] = this.allNameList[value] + '#' + this.npcList[value] + '@' + tmp2[this.npcList[value]];
                    }
                } else {
                    if (this.allNameList[value][0] !== "M") {
                        this.allNameList[value] = this.allNameList[value] + '#' + this.npcList[value];
                    }
                }
            }
        }
    }

    // 获取战斗开始时间
    getStartTime() {
        for (let line of this.lines) {
            let parts = line.split('\t');
            if (parts[4] === '9') {
                let info = this._parseLuaList(parts[5]);
                if (info && info[1] === 'true') {
                    this.startTime = [parts[1], parts[2], parts[3]];
                    return this.startTime;
                }
            }
        }
        // 没找到就用第一个事件
        let first = this.lines[0].split('\t');
        this.startTime = [first[1], first[2], first[3]];
        return this.startTime;
    }

    // 获取战斗时间
    getCombatTime(timeParts) {
        let fps = parseInt(timeParts[0]) - parseInt(this.startTime[0]);
        let second = parseInt(timeParts[1]) - parseInt(this.startTime[1]);
        let mil = parseInt(timeParts[2]) - parseInt(this.startTime[2]);
        let formatTime;
        if (fps < 0) {
            formatTime = '-' + Math.floor((-fps * 0.0625) / 60) + '.' + ((-fps) * 0.0625) % 60;
        } else {
            formatTime = Math.floor((fps * 0.0625) / 60) + '.' + (fps * 0.0625) % 60;
        }
        return [formatTime, fps, second, mil];
    }

    // 获取NPC最大血量
    getNpcLife() {
        this.npcAllLife = {};
        this.currentLife = {};

        // 先初始化所有预设NPC
        for (let [nameid, modid] of Object.entries(this.npcList)) {
            this.npcAllLife[nameid] = '-1';
        }

        // 遍历找血量
        for (let line of this.lines) {
            let parts = line.split('\t');
            if (parts[4] === '9') {
                let info = this._parseLuaList(parts[5]);
                if (!info) continue;
                if (info[0] in this.npcAllLife) {
                    if (this.npcAllLife[info[0]] === '-1') {
                        if (info[2] !== '0') {
                            this.npcAllLife[info[0]] = info[2];
                        }
                    }
                }
            }
        }

        // 删除未初始化的
        for (let [k, v] of Object.entries(this.npcAllLife)) {
            if (v === '-1') delete this.npcAllLife[k];
        }

        this.currentLife = { ...this.npcAllLife };
    }

    // 解析Lua格式列表
    _parseLuaList(longStr) {
        let newList = [];
        let newStr = '';
        let notInStr = true;
        for (let ch of longStr) {
            if (ch === '\n' || ch === '\t') continue;
            if (ch === '"') {
                notInStr = !notInStr;
                continue;
            }
            if (ch === '{' || ch === '}') continue;
            if (notInStr && ch === ',') {
                newList.push(newStr);
                newStr = '';
                continue;
            }
            newStr += ch;
        }
        newList.push(newStr);
        return newList;
    }

    // 解析Lua格式列表（含字典）
    _parseLuaList2(longStr) {
        let newList = [];
        let newStr = '';
        let newDict = {};
        for (let ch of longStr) {
            if (ch === '\n' || ch === '\t' || ch === '"') continue;
            if (ch === '{' || ch === '}') continue;
            if (ch === ',') {
                if (!newStr.includes('=')) {
                    newList.push(newStr);
                    newStr = '';
                } else {
                    let [indexS, num] = newStr.split('=');
                    indexS = indexS.replace(/[\[\]]/g, '');
                    newDict[indexS] = num;
                    newStr = '';
                }
                continue;
            }
            newStr += ch;
        }
        if (!newStr.includes('=')) {
            newList.push(newStr);
        } else {
            let [indexS, num] = newStr.split('=');
            indexS = indexS.replace(/[\[\]]/g, '');
            newDict[indexS] = num;
        }
        if (Object.keys(newDict).length > 0) newList.push(newDict);
        return newList;
    }

    // 解析Lua格式列表（事件21用）
    _parseLuaList3(longStr) {
        let newList = [];
        let newStr = '';
        let newDict = {};
        for (let ch of longStr) {
            if (ch === '\n' || ch === '\t' || ch === '"') continue;
            if (ch === '{') continue;
            if (ch === '}') continue;
            if (ch === ',') {
                if (!newStr.includes('=')) {
                    newList.push(newStr);
                    newStr = '';
                } else {
                    let [indexS, num] = newStr.split('=');
                    indexS = indexS.replace(/[\[\]]/g, '');
                    newDict[indexS] = num;
                    newStr = '';
                }
                continue;
            }
            newStr += ch;
        }
        if (!newStr.includes('=')) {
            newList.push(newStr);
        } else {
            let [indexS, num] = newStr.split('=');
            indexS = indexS.replace(/[\[\]]/g, '');
            newDict[indexS] = num;
        }
        if (Object.keys(newDict).length > 0) newList.push(newDict);
        return newList;
    }

    // 解析所有事件并格式化
    parseAllEvents() {
        this.formattedRows = [];
        this.nowList = [];
        this.drawNpcList = [];

        let excludeEvents = ['12'];

        for (let line of this.lines) {
            let parts = line.split('\t');
            if (parts.length < 6) continue;
            let eventType = parts[4];

            if (excludeEvents.includes(eventType)) continue;

            let outInfo = this._formatInfo(eventType, parts[5], parts[1]);
            if (!outInfo) continue;

            let combatTime = this.getCombatTime([parts[1], parts[2], parts[3]]);
            let row = [...combatTime, ...outInfo];
            this.formattedRows.push(row);
        }
        return this.formattedRows;
    }

    // 收集所有需要从API获取的技能和Buff ID
    collectSkillIds() {
        let skillIds = new Set();  // (id, level, type) tuples as strings
        let buffIds = new Set();

        for (let row of this.formattedRows) {
            let eventType = row[4];   // 事件
            let id = row[7];          // ID
            let level = row[8];       // level
            let skilltype = row[15];  // skilltype

            if (!id || !level) continue;

            if (eventType === 'skill' || eventType === 'cast' ||
                eventType === 'skill_end' || eventType === 'block' ||
                eventType === 'immune' || eventType === 'miss' ||
                eventType === 'dodge') {
                // skill类型: 根据skilltype判断
                let type = 'skill';
                if (skilltype && skilltype.includes('buff')) type = 'buff'; // buff类技能（row[15]含"buff"字样）
                skillIds.add(id + '_' + level + '_' + type);
                // buff类技能的ID可能只存在于buff库，也加入buffIds查询
                if (type === 'buff') {
                    buffIds.add(id + '_' + level);
                }
            } else if (eventType === 'buff') {
                buffIds.add(id + '_' + level);
            }
        }

        return { skillIds: Array.from(skillIds), buffIds: Array.from(buffIds) };
    }

    // 用API返回的数据填充技能名称
    fillSkillNames(skillCache, buffCache) {
        for (let row of this.formattedRows) {
            let eventType = row[4];
            let id = row[7];
            let level = row[8];
            let skilltype = row[15];

            if (!id || !level) continue;

            if (eventType === 'skill' || eventType === 'cast' ||
                eventType === 'skill_end' || eventType === 'block' ||
                eventType === 'immune' || eventType === 'miss' ||
                eventType === 'dodge') {
                let type = 'skill';
                if (skilltype && skilltype.includes('buff')) type = 'buff';
                // buff类技能优先从buff缓存查找，避免skill端点返回错误名称
                let info = null;
                if (type === 'buff') {
                    let buffInfo = buffCache[id + '_' + level];
                    if (!buffInfo || !buffInfo.Name) buffInfo = buffCache[id + '_0'];
                    if (buffInfo && buffInfo.Name) info = buffInfo;
                    // buff类型不降级到skill缓存，避免同名skill ID覆盖buff名称
                } else {
                    // 普通技能，查skill缓存
                    let key = id + '_' + level + '_' + type;
                    info = skillCache[key];
                    if (!info || !info.Name) {
                        let fallbackKey = id + '_0_' + type;
                        let fbInfo = skillCache[fallbackKey];
                        if (fbInfo && fbInfo.Name) info = fbInfo;
                    }
                }
                if (info && info.Name) {
                    // 技能名称 (Name格式: "name#iconID")
                    let nameStr = info.Name || '';
                    let nameParts = nameStr.split('#');
                    row[10] = nameParts[0] || nameStr;  // 技能
                    row[11] = info.Desc || '';            // 描述
                    row[12] = info.SkillName || '';       // 注释（心法名）
                }
            } else if (eventType === 'buff') {
                let key = id + '_' + level;
                let info = buffCache[key];
                // 当前等级查不到时，回退到不限定等级
                if (!info || !info.Name) {
                    let fbInfo = buffCache[id + '_0'];
                    if (fbInfo && fbInfo.Name) info = fbInfo;
                }
                if (info && info.Name) {
                    let nameStr = info.Name || '';
                    let nameParts = nameStr.split('#');
                    row[10] = nameParts[0] || nameStr;
                    row[11] = info.Desc || '';
                } else {
                }
            }
        }
    }

    _formatInfo(eventType, allInfo, strFps) {
        let resTemp;
        if (eventType === '21') {
            resTemp = this._parseLuaList3(allInfo);
        } else if (eventType === '13') {
            resTemp = this._parseLuaList3(allInfo);
            resTemp.push(strFps);
        } else if (eventType === '4') {
            // 去掉外层大括号后再按顶层逗号分割（保留嵌套的aEquip和aTalent）
            let s = allInfo.trim();
            if (s.startsWith('{')) s = s.slice(1);
            if (s.endsWith('}')) s = s.slice(0, -1);
            resTemp = this._splitTopLevel(s);
        } else {
            resTemp = this._parseLuaList2(allInfo);
        }

        // Boss血量
        this._bossLife(eventType, resTemp);

        let resInfo = this._subChoose(eventType, resTemp);
        if (!resInfo) return null;

        let info = [];
        let lifeNum = '';
        if (['21', '14', '13', '19', '6', '7', '9', '25'].includes(eventType)) {
            for (let npc of this.nowList) {
                if (this.npcAllLife[npc]) {
                    // 过滤掉玩家宠物：masterList中有映射的即为归属玩家的NPC
                    if (this.masterList[npc]) continue;
                    let name = this._outName(npc, this.allNameList);
                    lifeNum += (parseInt(this.currentLife[npc]) / parseInt(this.npcAllLife[npc]) * 100).toFixed(2) + '%' +
                        name + '|';
                }
            }
        }

        for (let blank = 0; blank < 16; blank++) {
            if (blank in resInfo) {
                info.push(resInfo[blank]);
            } else if (blank === 12) {
                info.push(lifeNum);
            } else {
                info.push('');
            }
        }
        return info;
    }

    _bossLife(eventType, resTemp) {
        if (eventType === '9') {
            if (resTemp[0] in this.npcAllLife && !this.nowList.includes(resTemp[0])) {
                if (resTemp[1]) this.nowList.push(resTemp[0]);
            }
        } else if (eventType === '6') {
            if (resTemp[0] in this.npcAllLife && !this.nowList.includes(resTemp[0])) {
                this.nowList.push(resTemp[0]);
            }
        } else if (eventType === '7') {
            if (this.nowList.includes(resTemp[0])) {
                this.nowList = this.nowList.filter(x => x !== resTemp[0]);
            }
        } else if (eventType === '21') {
            if (resTemp[1] in this.npcAllLife) {
                let [dmg] = getDamage(resTemp[resTemp.length - 1]);
                this.currentLife[resTemp[1]] = parseInt(this.currentLife[resTemp[1]]) - dmg;
            }
            if (resTemp[1].length === 10) {
                let [dmg] = getDamage(resTemp[resTemp.length - 1]);
                if (dmg > 100 && !this.drawNpcList.includes(resTemp[1])) {
                    this.drawNpcList.push(resTemp[1]);
                }
            }
        }
    }

    _outName(id, dict) {
        return String(dict[id] || id);
    }

    _subChoose(eventType, resTemp) {
        switch (eventType) {
            case '1': return this._subLogTimeRange(resTemp);
            case '2': return this._subPlayerIn(resTemp);
            case '3': return this._subPlayerOut(resTemp);
            case '4': return this._subPlayerInfo(resTemp);
            case '5': return this._subPlayerFightType(resTemp);
            case '6': return this._subNpcIn(resTemp);
            case '7': return this._subNpcOut(resTemp);
            case '8': return this._subNpcInfo(resTemp);
            case '9': return this._subNpcFightType(resTemp);
            case '10': return this._subDoodadIn(resTemp);
            case '11': return this._subDoodadOut(resTemp);
            case '13': return this._subBuffUpdate(resTemp);
            case '14': return this._subNpcSay(resTemp);
            case '15': return this._subSysWarningBox(resTemp);
            case '16': return this._subRaidPlayerAdd(resTemp);
            case '17': return this._subPlayerOnlineType(resTemp);
            case '18': return this._subSysSayBox(resTemp);
            case '19': return this._subSkillCastLog(resTemp);
            case '21': return this._subSkillNum(resTemp);
            case '22': return this._subSkillBlock(resTemp);
            case '23': return this._subSkillImmune(resTemp);
            case '24': return this._subSkillMiss(resTemp);
            case '25': return this._subSkillHit(resTemp);
            case '26': return this._subSkillDodge(resTemp);
            case '27': return this._subSkillHeal(resTemp);
            case '28': return this._subDeath(resTemp);
            case '29': return this._subPos(resTemp);
            default: return null;
        }
    }

    _subLogTimeRange(resTemp) { return { 0: 'log_mark', 7: resTemp[1] }; }
    _subPlayerIn(resTemp) { return { 0: 'player_in', 1: this._outName(resTemp[0], this.allNameList), 13: resTemp[0] }; }
    _subPlayerOut(resTemp) { return { 0: 'player_out', 1: this._outName(resTemp[0], this.allNameList), 13: resTemp[0] }; }
    _subPlayerInfo(resTemp) {
        // event type 4 raw format: {dwID,"szName",dwForceID,dwMountKungfuID,nEquipScore,aEquip,aTalent,szGUID,_}
        // resTemp from _splitTopLevel preserves nested {} for aEquip and aTalent
        // keys map to info[] indices → row[4+key]
        return {
            0: 'player_info',
            1: (resTemp[0] || '').trim(),                                 // dwID
            2: (resTemp[1] || '').replace(/"/g, '').trim(),               // szName
            3: (resTemp[2] || '').trim(),                                 // dwForceID
            4: (resTemp[3] || '').trim(),                                 // dwMountKungfuID
            5: (resTemp[4] || '').trim(),                                 // nEquipScore
            6: (resTemp[5] || '').trim(),                                 // aEquip
            7: (resTemp[6] || '').trim(),                                 // aTalent
            8: (resTemp[7] || '').trim(),                                 // szGUID
            9: (resTemp[0] || '').trim(),                                 // dwID copy
        };
    }
    _subPlayerFightType(resTemp) {
        return { 0: 'fight_hint', 1: this._outName(resTemp[0], this.allNameList),
            2: JCL_CONFIG.out_combat_type[resTemp[1]] || resTemp[1],
            7: '气血' + resTemp[2] + '/' + resTemp[3], 13: resTemp[0] };
    }
    _subNpcIn(resTemp) {
        return { 0: 'npc_in', 1: this._outName(resTemp[0], this.allNameList),
            3: this._outName(resTemp[0], this.npcList), 13: resTemp[0] };
    }
    _subNpcOut(resTemp) {
        return { 0: 'npc_out', 1: this._outName(resTemp[0], this.allNameList),
            3: this._outName(resTemp[0], this.npcList), 13: resTemp[0] };
    }
    _subNpcInfo(resTemp) {
        if (resTemp.length !== 8) return {};
        return { 0: 'npc_info', 1: this._outName(resTemp[0], this.allNameList),
            3: this._outName(resTemp[0], this.npcList), 7: resTemp[1],
            8: 'X' + resTemp[4] + '_Y' + resTemp[5] + '_Z' + resTemp[6], 13: resTemp[0] };
    }
    _subNpcFightType(resTemp) {
        return { 0: 'fight_hint', 1: this._outName(resTemp[0], this.allNameList),
            2: JCL_CONFIG.out_combat_type[resTemp[1]] || resTemp[1],
            3: this._outName(resTemp[0], this.npcList),
            7: '气血' + resTemp[2] + '/' + resTemp[3], 13: resTemp[0] };
    }
    _subDoodadIn(resTemp) {
        let tmpName = this._outName(resTemp[0], this.doodadIdToModid);
        return { 0: 'doodad_in', 1: tmpName ? tmpName + '#' + resTemp[0] : 'D#' + resTemp[0],
            3: this._outName(resTemp[0], this.doodadIdToModid) };
    }
    _subDoodadOut(resTemp) {
        let tmpName = this._outName(resTemp[0], this.doodadIdToModid);
        return { 0: 'doodad_out', 1: tmpName ? tmpName + '#' + resTemp[0] : 'D#' + resTemp[0],
            3: this._outName(resTemp[0], this.doodadIdToModid) };
    }

    _subBuffUpdate(resTemp) {
        let buffTime = (parseInt(resTemp[6]) - parseInt(resTemp[resTemp.length - 1])) / 16;
        if (buffTime <= 0) buffTime = 0;
        return {
            0: 'buff', 1: this._outName(resTemp[9], this.allNameList),
            2: this._outName(resTemp[0], this.allNameList),
            3: resTemp[4], 4: resTemp[8], 9: resTemp[5],
            10: JCL_CONFIG.out_buff_type[resTemp[1]] || resTemp[1],
            13: resTemp[9], 14: resTemp[0], 15: buffTime
        };
    }

    _subNpcSay(resTemp) {
        return { 0: 'say', 1: resTemp[0], 2: JCL_CONFIG.out_say_type[resTemp[2]] || resTemp[2],
            3: this._outName(resTemp[1], this.npcList), 7: resTemp[3], 13: resTemp[1] };
    }
    _subSysWarningBox(resTemp) { return { 0: 'sys_box', 1: resTemp[resTemp.length - 1] }; }
    _subRaidPlayerAdd(resTemp) {
        return { 0: 'raid_add', 1: resTemp[1], 2: resTemp[0] + '队' + resTemp[2], 13: resTemp[1] };
    }
    _subPlayerOnlineType(resTemp) {
        return { 0: 'online_type', 1: resTemp[1], 2: resTemp[2], 13: resTemp[1] };
    }
    _subSysSayBox(resTemp) { return { 0: 'sys_msg', 1: resTemp[0], 2: '系统' }; }

    _subSkillCastLog(resTemp) {
        let skillType = 'M';
        return {
            0: 'cast', 1: this._outName(resTemp[0], this.allNameList),
            3: resTemp[1], 4: resTemp[2], 9: skillType, 13: resTemp[0]
        };
    }

    _subSkillNum(resTemp) {
        if (resTemp.length < 9) return { 0: 'unknow' };

        let skillCastType = '';
        if (resTemp[3] === '1') {
            if (JCL_CONFIG.primary_skill.includes(resTemp[4])) {
                skillCastType = 'M';
            } else if (JCL_CONFIG.sub_skill.includes(resTemp[4])) {
                skillCastType = 'S';
            }
            if (JCL_CONFIG.primarymore_skill.includes(resTemp[4])) {
                skillCastType = 'M';
            }
        } else {
            skillCastType = 'S';
        }

        let num, damageStr, damageType;
        if (typeof resTemp[8] === 'object') {
            [num, damageStr, damageType] = getDamage(resTemp[8]);
        } else {
            [num, damageStr, damageType] = getDamage(resTemp[resTemp.length - 1]);
            damageStr += '阳性内功总伤害:' + resTemp[8];
        }

        let act = '会心';
        if (damageType.includes('8')) act = '吸血';
        else if (damageType.includes('7')) act = '反弹';
        else act = resTemp[6] === 'true' ? '会心' : '未会心';

        let playerCastMark = '';

        if (damageType.includes('7') || damageType.includes('8')) {
            return {
                0: 'skill', 2: this._outName(resTemp[0], this.allNameList),
                1: this._outName(resTemp[1], this.allNameList),
                3: resTemp[4], 4: resTemp[5], 5: num,
                10: act,
                11: playerCastMark + (JCL_CONFIG.out_skillorbuff[resTemp[3]] || '') + damageType,
                14: resTemp[0], 13: resTemp[1], 15: damageStr
            };
        } else {
            return {
                0: 'skill', 1: this._outName(resTemp[0], this.allNameList),
                2: this._outName(resTemp[1], this.allNameList),
                3: resTemp[4], 4: resTemp[5], 5: num,
                9: skillCastType, 10: act,
                11: playerCastMark + (JCL_CONFIG.out_skillorbuff[resTemp[3]] || '') + damageType,
                13: resTemp[0], 14: resTemp[1], 15: damageStr
            };
        }
    }

    _subSkillBlock(resTemp) {
        return { 0: 'block', 1: this._outName(resTemp[0], this.allNameList),
            2: this._outName(resTemp[1], this.allNameList), 3: resTemp[3], 4: resTemp[4],
            10: '格挡', 11: (JCL_CONFIG.out_skillorbuff[resTemp[2]] || ''),
            13: resTemp[0], 14: resTemp[1] };
    }
    _subSkillImmune(resTemp) {
        return { 0: 'immune', 1: this._outName(resTemp[0], this.allNameList),
            2: this._outName(resTemp[1], this.allNameList), 3: resTemp[3], 4: resTemp[4],
            10: '免疫', 11: (JCL_CONFIG.out_skillorbuff[resTemp[2]] || ''),
            13: resTemp[0], 14: resTemp[1] };
    }
    _subSkillMiss(resTemp) {
        return { 0: 'miss', 1: this._outName(resTemp[0], this.allNameList),
            2: this._outName(resTemp[1], this.allNameList), 3: resTemp[3], 4: resTemp[4],
            10: '偏离', 11: (JCL_CONFIG.out_skillorbuff[resTemp[2]] || ''),
            13: resTemp[0], 14: resTemp[1] };
    }
    _subSkillHit(resTemp) {
        return { 0: 'skill_end', 1: this._outName(resTemp[0], this.allNameList),
            2: this._outName(resTemp[1], this.allNameList), 3: resTemp[3], 4: resTemp[4],
            10: '命中', 11: (JCL_CONFIG.out_skillorbuff[resTemp[2]] || ''),
            13: resTemp[0], 14: resTemp[1] };
    }
    _subSkillDodge(resTemp) {
        return { 0: 'dodge', 1: this._outName(resTemp[0], this.allNameList),
            2: this._outName(resTemp[1], this.allNameList), 3: resTemp[3], 4: resTemp[4],
            10: '闪避', 11: (JCL_CONFIG.out_skillorbuff[resTemp[2]] || ''),
            13: resTemp[0], 14: resTemp[1] };
    }
    _subSkillHeal(resTemp) {
        let mark = resTemp[1][0] !== '-' ? '生命获取' : '生命移除';
        return { 0: 'DeltaLife', 2: this._outName(resTemp[0], this.allNameList),
            5: Math.abs(parseInt(resTemp[1])), 10: mark, 14: resTemp[0] };
    }
    _subDeath(resTemp) {
        return {
            0: 'death', 1: resTemp.length === 1 ? '' : this._outName(resTemp[1], this.allNameList),
            2: this._outName(resTemp[0], this.allNameList),
            13: resTemp.length === 1 ? '' : resTemp[1], 14: resTemp[0]
        };
    }
    _subPos(resTemp) {
        return { 0: 'pos', 1: this._outName(resTemp[1], this.allNameList),
            3: this._outName(resTemp[0], this.npcList),
            8: 'X' + resTemp[2] + '_Y' + resTemp[3] + '_Z' + resTemp[4],
            7: resTemp[0], 13: resTemp[1] };
    }

    // 解析玩家装备信息（事件类型4）
    // 格式: {dwID,"szName",dwForceID,dwMountKungfuID,nEquipScore,aEquip,aTalent,szGUID,_}
    parsePlayerEquip() {
        this.playerEquipData = {};
        for (let line of this.lines) {
            let parts = line.split('\t');
            if (parts.length < 6) continue;
            if (parts[4] !== '4') continue;

            let raw = parts[5] || '';
            let info = this._parseEquipRaw(raw);
            if (!info || !info.dwID) continue;

            let playerId = info.dwID;
            // 只记录玩家（ID长度不为10）
            if (playerId.length === 10) continue;

            let playerName = info.szName || '';
            let kungfuId = info.dwMountKungfuID || '';
            let kungfuName = '';
            if (kungfuId && JCL_CONFIG.Kungfu_to_color[kungfuId]) {
                kungfuName = JCL_CONFIG.Kungfu_to_color[kungfuId][1];
            }

            this.playerEquipData[playerId] = {
                id: playerId,
                name: playerName,
                forceId: info.dwForceID || '',
                kungfuId: kungfuId,
                kungfuName: kungfuName,
                equipScore: parseInt(info.nEquipScore) || 0,
                aEquip: info.aEquip || '',
                aTalent: info.aTalent || '',
                szGUID: info.szGUID || '',
            };
        }
        return this.playerEquipData;
    }

    // 解析事件4的原始数据字符串
    _parseEquipRaw(raw) {
        if (!raw) return null;
        // 格式: {1036455,"玩家名",0,10021,147580,{...},{...},123456,{...}}
        // 去掉首尾大括号，按逗号分割（但要注意嵌套的{}和引号）
        let result = {};
        let s = raw.trim();
        if (s.startsWith('{')) s = s.slice(1);
        if (s.endsWith('}')) s = s.slice(0, -1);

        // 手动解析：找到顶层逗号分割
        let fields = this._splitTopLevel(s);
        if (fields.length < 5) return null;

        result.dwID = fields[0] ? fields[0].trim() : '';
        result.szName = fields[1] ? fields[1].replace(/"/g, '').trim() : '';
        result.dwForceID = fields[2] ? fields[2].trim() : '';
        result.dwMountKungfuID = fields[3] ? fields[3].trim() : '';
        result.nEquipScore = fields[4] ? fields[4].trim() : '';
        result.aEquip = fields[5] ? fields[5].trim() : '';
        result.aTalent = fields[6] ? fields[6].trim() : '';
        result.szGUID = fields[7] ? fields[7].trim() : '';

        return result;
    }

    // 按顶层逗号分割（忽略嵌套{}和引号内的逗号）
    _splitTopLevel(str) {
        let parts = [];
        let depth = 0;
        let inQuote = false;
        let current = '';
        for (let i = 0; i < str.length; i++) {
            let ch = str[i];
            if (ch === '"') {
                inQuote = !inQuote;
                current += ch;
            } else if (ch === '{' && !inQuote) {
                depth++;
                current += ch;
            } else if (ch === '}' && !inQuote) {
                depth--;
                current += ch;
            } else if (ch === ',' && depth === 0 && !inQuote) {
                parts.push(current);
                current = '';
            } else {
                current += ch;
            }
        }
        if (current) parts.push(current);
        return parts;
    }

    // 获取玩家装备数据
    getPlayerEquipData() {
        return this.playerEquipData;
    }
}