// LogsDat 文件解析器 - 解析新版 CNDK 二进制头 + GBK Lua 表的 .jx3dat 文件
// 文件名以 "log" 开头，4个文件为一组：type 0=伤害, 1=治疗, 2=受到伤害, 3=受到治疗
// 数据结构: return {tDamage={summary}, [playerDWID]={tSkill={...}, tInfo={...}, nTotalValue=...}}
class LogsDatParser {
    constructor(fileType) {
        this.fileType = fileType;   // 0=damage, 1=heal, 2=damageTaken, 3=healTaken
        this.data = null;           // parsed Lua object
        this.nameList = {};         // {dwID: szName}
        this.forceList = {};        // {dwID: dwForceID}
        this.kungfuList = {};       // {dwID: dwMKungfuID}
        this.tDamage = [];          // summary entries
        this.players = {};          // {dwID: {tSkill, tInfo, nTotalValue}}
        this.combatTimeSec = 0;
        this.startTime = 0;
        this.bossName = '';
        this.server = '';
        this.mapId = 0;
        this.effectList = {};       // skill DWID → name map
    }

    async readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const arrayBuffer = e.target.result;
                    const bytes = new Uint8Array(arrayBuffer);

                    if (bytes.length < 16) {
                        reject(new Error('文件太小，不是有效的 logsdat 格式'));
                        return;
                    }
                    const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
                    if (magic !== 'CNDK') {
                        reject(new Error('无效的文件头，期望 CNDK，实际为: ' + magic));
                        return;
                    }

                    const view = new DataView(arrayBuffer);
                    const flag = view.getUint32(4, true);
                    const size = view.getUint32(8, true);
                    const size2 = view.getUint32(12, true);

                    const dataSlice = arrayBuffer.slice(16, 16 + size);
                    const decoder = new TextDecoder('gbk');
                    const text = decoder.decode(dataSlice);

                    const returnIdx = text.indexOf('return {');
                    if (returnIdx === -1) {
                        reject(new Error('未找到 return { 标记'));
                        return;
                    }

                    const braceIdx = returnIdx + 7;
                    const parsed = this._parseLuaTable(text, braceIdx);
                    if (!parsed) {
                        reject(new Error('解析 Lua 表失败'));
                        return;
                    }

                    this.data = parsed.value;
                    this._extractFields();

                    resolve(this.data);
                } catch (err) {
                    console.error('[LogsDatParser.readFile] error:', err);
                    reject(err);
                }
            };
            reader.onerror = () => {
                console.error('[LogsDatParser.readFile] FileReader error');
                reject(new Error('文件读取失败'));
            };
            reader.readAsArrayBuffer(file);
        });
    }

    _extractFields() {
        const d = this.data;
        if (!d) return;
        const allKeys = Object.keys(d);

        // tDamage: summary array [{dwID, nValuePer, nValue}, ...]
        if (d.tDamage) {
            this.tDamage = Array.isArray(d.tDamage) ? d.tDamage : [];
        }

        // tSkills: player entries keyed by DWID
        // { [DWID]={tSkill=[{skill...},...], tInfo={nLevel,...}, nTotalValue=...}, ... }
        if (d.tSkills) {
            const tSkills = d.tSkills;
            // 遍历所有玩家DWID
            for (const dwIdStr of Object.keys(tSkills)) {
                const numKey = Number(dwIdStr);
                if (isNaN(numKey)) continue;

                const entry = tSkills[dwIdStr];
                if (!entry || typeof entry !== 'object') continue;

                this.players[dwIdStr] = entry;

                if (entry.tInfo && typeof entry.tInfo === 'object') {
                    const info = entry.tInfo;
                    if (info.szName) {
                        this.nameList[dwIdStr] = String(info.szName);
                    }
                    if (info.dwForceID !== undefined) {
                        this.forceList[dwIdStr] = Number(info.dwForceID);
                    }
                    if (info.dwMKungfuID !== undefined) {
                        this.kungfuList[dwIdStr] = Number(info.dwMKungfuID);
                    }
                }

                // 从 tSkill 收集技能 ID（名称稍后通过 API 填充）
                if (entry.tSkill && Array.isArray(entry.tSkill)) {
                    for (const skill of entry.tSkill) {
                        if (skill.dwID !== undefined && !this.effectList[skill.dwID]) {
                            let level = skill.nLevel !== undefined ? skill.nLevel : (skill.dwLevel !== undefined ? skill.dwLevel : 1);
                            this.effectList[skill.dwID] = {
                                name: '#' + skill.dwID,
                                id: Number(skill.dwID),
                                level: Number(level)
                            };
                        }
                    }
                }
            }
        }

        this.combatTimeSec = 60;
    }

    // ==================== 公共访问器 ====================

    getBossName() { return this.bossName; }
    getCombatTimeSec() { return this.combatTimeSec; }
    getCombatTimeMs() { return this.combatTimeSec * 1000; }
    getStartTime() { return this.startTime; }
    getNameList() { return this.nameList; }
    getForceList() { return this.forceList; }
    getEffectList() { return this.effectList; }
    getServer() { return this.server; }
    getMapId() { return this.mapId; }
    getData() { return this.data; }
    getPlayerData(dwId) { return this.players[dwId] || null; }
    getTDamage() { return this.tDamage; }

    // 收集所有唯一的技能 ID（格式: "id_level" 供 API 查询）
    collectEffectIds() {
        let ids = [];
        for (const [dwId, info] of Object.entries(this.effectList)) {
            ids.push(dwId + '_' + (info.level || 1));
        }
        return ids;
    }

    // 用 API 返回的技能名填充 effectList
    // skillNameMap: {"id_level": {Name: "技能名", ...}}
    fillEffectNames(skillNameMap) {
        if (!skillNameMap) return;
        for (const [key, info] of Object.entries(skillNameMap)) {
            let idStr = String(key).split('_')[0];
            if (this.effectList[idStr] && info && info.Name) {
                this.effectList[idStr].name = info.Name;
            }
        }
    }

    // ==================== Lua 表解析（扩展支持 name=value 语法） ====================

    _parseLuaTable(str, startIndex) {
        let i = startIndex;

        i = this._skipWhitespace(str, i);
        if (i >= str.length || str[i] !== '{') {
            throw new Error(`期望 '{' 在位置 ${i}，实际为 '${str[i] || 'EOF'}'`);
        }
        i++;

        const result = [];
        let positionalIndex = 0;
        let _loopCount = 0;
        const MAX_ITERATIONS = 500000;

        while (i < str.length) {
            _loopCount++;
            if (_loopCount > MAX_ITERATIONS) {
                throw new Error(`解析超时: 循环超过 ${MAX_ITERATIONS} 次，位置 ${i}`);
            }
            if (_loopCount % 50000 === 0) {
                // progress checkpoint
            }

            i = this._skipWhitespace(str, i);
            if (i >= str.length) {
                throw new Error('未闭合的表，缺少 "}"');
            }

            if (str[i] === '}') {
                i++;
                return { value: result, nextIndex: i };
            }

            if (str[i] === ',') {
                i++;
                continue;
            }

            // 带键条目: [key]=value
            if (str[i] === '[') {
                i++;
                i = this._skipWhitespace(str, i);

                let key;
                if (str[i] === '"') {
                    const parsed = this._parseString(str, i);
                    key = parsed.value;
                    i = parsed.nextIndex;
                } else {
                    const parsed = this._parseNumber(str, i);
                    key = parsed.value;
                    i = parsed.nextIndex;
                }

                i = this._skipWhitespace(str, i);
                if (str[i] !== ']') {
                    throw new Error(`期望 ']' 在位置 ${i}`);
                }
                i++;

                i = this._skipWhitespace(str, i);
                if (str[i] !== '=') {
                    throw new Error(`期望 '=' 在位置 ${i}`);
                }
                i++;

                const valueParsed = this._parseLuaValue(str, i);
                i = valueParsed.nextIndex;

                if (typeof key === 'number') {
                    result[String(key)] = valueParsed.value;
                } else {
                    result[key] = valueParsed.value;
                }
            } else if (this._isIdentifierStart(str[i])) {
                // 可能是命名键条目: name=value，也可能是 bool/nil literal
                // 先试探：读标识符后看下一个非空白字符是不是 '='
                const nameParsed = this._parseIdentifier(str, i);
                const key = nameParsed.value;
                let peekIdx = this._skipWhitespace(str, nameParsed.nextIndex);

                if (peekIdx < str.length && str[peekIdx] === '=') {
                    // 确认是 name=value
                    i = peekIdx + 1; // 跳过 '='

                    const valueParsed = this._parseLuaValue(str, i);
                    i = valueParsed.nextIndex;
                    result[key] = valueParsed.value;
                } else if (key === 'true') {
                    result[positionalIndex++] = true;
                    i = nameParsed.nextIndex;
                } else if (key === 'false') {
                    result[positionalIndex++] = false;
                    i = nameParsed.nextIndex;
                } else if (key === 'nil') {
                    result[positionalIndex++] = null;
                    i = nameParsed.nextIndex;
                } else {
                    throw new Error(`期望 '=' 在位置 ${peekIdx}，实际为 '${str[peekIdx] || 'EOF'}'`);
                }
            } else {
                // 无键条目（位置参数）
                const valueParsed = this._parseLuaValue(str, i);
                i = valueParsed.nextIndex;
                result[positionalIndex++] = valueParsed.value;
            }

            i = this._skipWhitespace(str, i);

            if (i < str.length && str[i] === ',') {
                i++;
                continue;
            }
            if (i < str.length && str[i] === '}') {
                i++;
                return { value: result, nextIndex: i };
            }

            throw new Error(`期望 ',' 或 '}' 在位置 ${i}，实际为 '${str[i]}'`);
        }

        throw new Error('未闭合的表，缺少 "}"');
    }

    _parseLuaValue(str, index) {
        let i = this._skipWhitespace(str, index);

        if (i >= str.length) {
            throw new Error(`意外结束，位置 ${index}`);
        }

        const ch = str[i];

        if (ch === '{') {
            return this._parseLuaTable(str, i);
        }

        if (ch === '"') {
            return this._parseString(str, i);
        }

        if (str.startsWith('true', i)) {
            return { value: true, nextIndex: i + 4 };
        }

        if (str.startsWith('false', i)) {
            return { value: false, nextIndex: i + 5 };
        }

        if (ch === '-' || (ch >= '0' && ch <= '9')) {
            return this._parseNumber(str, i);
        }

        if (str.startsWith('nil', i)) {
            return { value: null, nextIndex: i + 3 };
        }

        throw new Error(`无法识别的值在位置 ${i}: '${str.substring(i, Math.min(i + 20, str.length))}'`);
    }

    _parseString(str, index) {
        let i = index;
        if (str[i] !== '"') {
            throw new Error(`期望 '"' 在位置 ${i}`);
        }
        i++;

        let result = '';
        while (i < str.length) {
            const ch = str[i];

            if (ch === '\\' && i + 1 < str.length) {
                const next = str[i + 1];
                if (next === '"') { result += '"'; i += 2; continue; }
                if (next === '\\') { result += '\\'; i += 2; continue; }
                if (next === 'n') { result += '\n'; i += 2; continue; }
                if (next === 't') { result += '\t'; i += 2; continue; }
                if (next === 'r') { result += '\r'; i += 2; continue; }
            }

            if (ch === '"') {
                i++;
                return { value: result, nextIndex: i };
            }

            result += ch;
            i++;
        }

        throw new Error(`未闭合的字符串，起始位置 ${index}`);
    }

    _parseNumber(str, index) {
        let i = index;
        let numStr = '';

        if (str[i] === '-') {
            numStr += '-';
            i++;
        }

        while (i < str.length && str[i] >= '0' && str[i] <= '9') {
            numStr += str[i];
            i++;
        }

        if (i < str.length && str[i] === '.' && i + 1 < str.length && str[i + 1] >= '0' && str[i + 1] <= '9') {
            numStr += '.';
            i++;
            while (i < str.length && str[i] >= '0' && str[i] <= '9') {
                numStr += str[i];
                i++;
            }
        }

        if (i < str.length && (str[i] === 'e' || str[i] === 'E')) {
            let next = i + 1;
            if (next < str.length && (str[next] === '+' || str[next] === '-')) next++;
            if (next < str.length && str[next] >= '0' && str[next] <= '9') {
                numStr += str[i]; i++;
                if (str[i] === '+' || str[i] === '-') { numStr += str[i]; i++; }
                while (i < str.length && str[i] >= '0' && str[i] <= '9') { numStr += str[i]; i++; }
            }
        }

        if (numStr === '' || numStr === '-') {
            throw new Error(`期望数字在位置 ${index}`);
        }

        return { value: parseFloat(numStr), nextIndex: i };
    }

    _isIdentifierStart(ch) {
        return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
    }

    _isIdentifierChar(ch) {
        return this._isIdentifierStart(ch) || (ch >= '0' && ch <= '9');
    }

    _parseIdentifier(str, index) {
        let i = index;
        let result = '';
        while (i < str.length && this._isIdentifierChar(str[i])) {
            result += str[i];
            i++;
        }
        if (result.length === 0) {
            throw new Error(`期望标识符在位置 ${index}`);
        }
        return { value: result, nextIndex: i };
    }

    _skipWhitespace(str, index) {
        let i = index;
        while (i < str.length) {
            const ch = str[i];
            if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
                i++;
            } else {
                break;
            }
        }
        return i;
    }
}
