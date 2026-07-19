// JX3DAT 文件解析器 - 解析 .jx3dat 文件中的 Lua 表数据
class JX3DatParser {
    constructor() {
        this.data = null;           // root parsed object (array)
        this.nameList = {};         // {id: name}
        this.effectList = {};       // {"slot,id,level": {name, isBuff, slot, id, level}}
        this.forceList = {};        // {id: force}
        this.damage = null;         // damage stat
        this.heal = null;           // heal stat
        this.beHeal = null;         // beHeal stat
        this.beDamage = null;       // beDamage stat
        this.absorb = null;         // absorb stat
        this.totalCombatTime = 0;   // TIME_DURING [6] (毫秒)
        this.startTime = 0;         // START_TIME [4] (秒)
        this.bossName = '';         // BOSSNAME [2]
        this.server = '';           // SERVER [20]
        this.mapId = 0;             // MAP [21]
    }

    // 读取文件（GBK 编码），解析 Lua 表并提取结构化字段
    async readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const arrayBuffer = e.target.result;
                    const decoder = new TextDecoder('gbk');
                    const text = decoder.decode(arrayBuffer);

                    // 找到 "return {" 的位置，跳过二进制 Lua 字节码头
                    const returnIdx = text.indexOf('return {');
                    if (returnIdx === -1) {
                        reject(new Error('未找到 return { 标记，文件格式不正确'));
                        return;
                    }

                    // 从 "return {" 的 "{" 之后开始解析
                    const braceIdx = returnIdx + 7; // "return " 是7个字符
                    const parsed = this._parseLuaTable(text, braceIdx);
                    if (!parsed) {
                        reject(new Error('解析 Lua 表失败'));
                        return;
                    }

                    this.data = parsed.value;

                    // 提取结构化字段
                    this._extractFields();

                    resolve(this.data);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(new Error('文件读取失败'));
            reader.readAsArrayBuffer(file);
        });
    }

    // 从 this.data 提取结构化字段
    _extractFields() {
        const d = this.data;
        if (!d) return;

        // data[1] = UUID
        // data[2] = BOSSNAME
        if (d[2] !== undefined) this.bossName = String(d[2]);
        // data[3] = VERSION
        // data[4] = START_TIME (Unix 秒)
        if (d[4] !== undefined) this.startTime = Number(d[4]);
        // data[6] = TIME_DURING (秒)
        if (d[6] !== undefined) this.totalCombatTime = Number(d[6]);
        // data[7] = TICK_DURING
        // NAME_LIST: d[9] (Lua索引10) → d[21]/d[22] 回退
        if (d[9] !== undefined && Object.keys(d[9]).length > 0) {
            this.nameList = this._toPlainObject(d[9]);
        } else if (d[21] !== undefined && Object.keys(d[21]).length > 0) {
            this.nameList = this._toPlainObject(d[21]);
        }
        // FORCE_LIST: d[10] (Lua索引10) {playerId: forceId}
        if (d[10] !== undefined) {
            this.forceList = this._toPlainObject(d[10]);
        }
        // EFFECT_LIST: d[11] (Lua索引11)
        if (d[11] !== undefined) {
            const raw = d[11];
            const effectObj = this._toPlainObject(raw);
            for (const [key, arr] of Object.entries(effectObj)) {
                if (Array.isArray(arr) && arr.length >= 5) {
                    effectObj[key] = {
                        name:    arr[0] !== undefined ? String(arr[0]) : '',
                        isBuff:  arr[1] !== undefined ? Boolean(arr[1]) : false,
                        slot:    arr[2] !== undefined ? Number(arr[2]) : 0,
                        id:      arr[3] !== undefined ? Number(arr[3]) : 0,
                        level:   arr[4] !== undefined ? Number(arr[4]) : 0
                    };
                }
            }
            this.effectList = effectObj;
        }
        // data[12] = DAMAGE
        if (d[12] !== undefined) this.damage = d[12];
        // data[13] = HEAL
        if (d[13] !== undefined) this.heal = d[13];
        // data[14] = BE_HEAL
        if (d[14] !== undefined) this.beHeal = d[14];
        // data[15] = BE_DAMAGE
        if (d[15] !== undefined) this.beDamage = d[15];
        // data[17] = ABSORB
        if (d[17] !== undefined) this.absorb = d[17];
        // data[20] = SERVER
        if (d[19] !== undefined) this.server = String(d[19]);
        // data[21] = MAP
        if (d[20] !== undefined) this.mapId = Number(d[20]);
    }

    // 将数组对象（带有命名属性）转换为普通对象
    _toPlainObject(arr) {
        if (!arr) return {};
        const obj = {};
        const keys = Object.keys(arr);
        for (const key of keys) {
            if (!Object.prototype.hasOwnProperty.call(arr, key)) continue;
            obj[key] = arr[key];
        }
        return obj;
    }

    // 将 [[key, value], ...] 数组格式转换为 {key: value} 对象
    _toKeyValueMap(arr) {
        if (!arr) return {};
        const obj = {};
        const keys = Object.keys(arr);
        for (const key of keys) {
            if (!Object.prototype.hasOwnProperty.call(arr, key)) continue;
            const pair = arr[key];
            if (Array.isArray(pair) && pair.length >= 2) {
                obj[String(pair[0])] = pair[1];
            }
        }
        return obj;
    }

    // 递归下降解析 Lua 表
    // 返回 {value, nextIndex}，value 为 JS 数组（支持命名属性）
    _parseLuaTable(str, startIndex) {
        let i = startIndex;

        // 跳过空白
        i = this._skipWhitespace(str, i);
        if (i >= str.length || str[i] !== '{') {
            throw new Error(`期望 '{' 在位置 ${i}，实际为 '${str[i] || 'EOF'}'`);
        }
        i++; // 跳过 '{'

        const result = [];
        let positionalIndex = 0; // JS 数组索引（0-based）

        while (i < str.length) {
            i = this._skipWhitespace(str, i);
            if (i >= str.length) {
                throw new Error('未闭合的表，缺少 "}"');
            }

            // 表结束
            if (str[i] === '}') {
                i++;
                return { value: result, nextIndex: i };
            }

            // 跳过逗号（处理空表项和尾逗号）
            if (str[i] === ',') {
                i++;
                continue;
            }

            // 带键的条目: [key]=value
            if (str[i] === '[') {
                i++; // 跳过 '['
                i = this._skipWhitespace(str, i);

                let key;
                if (str[i] === '"') {
                    // 字符串键: ["key"]=value
                    const parsed = this._parseString(str, i);
                    key = parsed.value;
                    i = parsed.nextIndex;
                } else {
                    // 数字键: [123]=value
                    const parsed = this._parseNumber(str, i);
                    key = parsed.value;
                    i = parsed.nextIndex;
                }

                i = this._skipWhitespace(str, i);
                if (str[i] !== ']') {
                    throw new Error(`期望 ']' 在位置 ${i}`);
                }
                i++; // 跳过 ']'

                i = this._skipWhitespace(str, i);
                if (str[i] !== '=') {
                    throw new Error(`期望 '=' 在位置 ${i}`);
                }
                i++; // 跳过 '='

                // 解析值
                const valueParsed = this._parseLuaValue(str, i);
                i = valueParsed.nextIndex;

                if (typeof key === 'number') {
                    // 整数键存储为字符串属性（保持原始 Lua key 值），
                    // 以便 _toPlainObject 正确提取 nameList/forceList/effectList 等字典结构
                    result[String(key)] = valueParsed.value;
                } else {
                    result[key] = valueParsed.value;
                }
            } else {
                // 无键条目（位置参数）
                const valueParsed = this._parseLuaValue(str, i);
                i = valueParsed.nextIndex;
                result[positionalIndex++] = valueParsed.value;
            }

            // 跳过空白
            i = this._skipWhitespace(str, i);

            // 逗号或结束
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

    // 解析任意 Lua 值：表、字符串、数字、布尔
    _parseLuaValue(str, index) {
        let i = this._skipWhitespace(str, index);

        if (i >= str.length) {
            throw new Error(`意外结束，位置 ${index}`);
        }

        const ch = str[i];

        // 表
        if (ch === '{') {
            return this._parseLuaTable(str, i);
        }

        // 字符串
        if (ch === '"') {
            return this._parseString(str, i);
        }

        // 布尔 true
        if (str.startsWith('true', i)) {
            return { value: true, nextIndex: i + 4 };
        }

        // 布尔 false
        if (str.startsWith('false', i)) {
            return { value: false, nextIndex: i + 5 };
        }

        // 数字（包括负数）
        if (ch === '-' || (ch >= '0' && ch <= '9')) {
            return this._parseNumber(str, i);
        }

        // nil（Lua 中的 nil 通常不出现在 jx3dat 中，但兼容处理）
        if (str.startsWith('nil', i)) {
            return { value: null, nextIndex: i + 3 };
        }

        throw new Error(`无法识别的值在位置 ${i}: '${str.substring(i, Math.min(i + 20, str.length))}'`);
    }

    // 解析字符串: "..." 处理 \" 转义
    _parseString(str, index) {
        let i = index;
        if (str[i] !== '"') {
            throw new Error(`期望 '"' 在位置 ${i}`);
        }
        i++; // 跳过开始引号

        let result = '';
        while (i < str.length) {
            const ch = str[i];

            // 转义引号
            if (ch === '\\' && i + 1 < str.length && str[i + 1] === '"') {
                result += '"';
                i += 2;
                continue;
            }

            // 转义反斜杠
            if (ch === '\\' && i + 1 < str.length && str[i + 1] === '\\') {
                result += '\\';
                i += 2;
                continue;
            }

            // 转义 n
            if (ch === '\\' && i + 1 < str.length && str[i + 1] === 'n') {
                result += '\n';
                i += 2;
                continue;
            }

            // 转义 t
            if (ch === '\\' && i + 1 < str.length && str[i + 1] === 't') {
                result += '\t';
                i += 2;
                continue;
            }

            // 转义 r
            if (ch === '\\' && i + 1 < str.length && str[i + 1] === 'r') {
                result += '\r';
                i += 2;
                continue;
            }

            // 结束引号
            if (ch === '"') {
                i++;
                return { value: result, nextIndex: i };
            }

            result += ch;
            i++;
        }

        throw new Error(`未闭合的字符串，起始位置 ${index}`);
    }

    // 解析数字: 支持整数、浮点数、科学记数法 (Lua 兼容)
    // 格式: /-?(\d+)?\.?\d+([eE][+-]?\d+)?/
    _parseNumber(str, index) {
        let i = index;
        let numStr = '';

        // 负号
        if (str[i] === '-') {
            numStr += '-';
            i++;
        }

        // 整数部分
        while (i < str.length && str[i] >= '0' && str[i] <= '9') {
            numStr += str[i];
            i++;
        }

        // 小数部分
        if (i < str.length && str[i] === '.' && i + 1 < str.length && str[i + 1] >= '0' && str[i + 1] <= '9') {
            numStr += '.';
            i++;
            while (i < str.length && str[i] >= '0' && str[i] <= '9') {
                numStr += str[i];
                i++;
            }
        }

        // 科学记数法指数部分
        if (i < str.length && (str[i] === 'e' || str[i] === 'E')) {
            let next = i + 1;
            if (next < str.length && (str[next] === '+' || str[next] === '-')) {
                next++;
            }
            if (next < str.length && str[next] >= '0' && str[next] <= '9') {
                numStr += str[i]; // e/E
                i++;
                if (str[i] === '+' || str[i] === '-') {
                    numStr += str[i];
                    i++;
                }
                while (i < str.length && str[i] >= '0' && str[i] <= '9') {
                    numStr += str[i];
                    i++;
                }
            }
        }

        if (numStr === '' || numStr === '-') {
            throw new Error(`期望数字在位置 ${index}`);
        }

        return { value: parseFloat(numStr), nextIndex: i };
    }

    // 跳过空白字符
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

    // ========================
    // 访问器方法
    // ========================

    getBossName() {
        return this.bossName;
    }

    getCombatTimeSec() {
        // data[6] 存的是秒
        if (this.data && this.data[6] !== undefined) {
            return Number(this.data[6]);
        }
        return this.totalCombatTime;
    }

    getCombatTimeMs() {
        // 秒 → 毫秒
        if (this.data && this.data[6] !== undefined) {
            return Number(this.data[6]) * 1000;
        }
        return this.totalCombatTime * 1000;
    }

    getTickDuring() {
        if (this.data && this.data[7] !== undefined) {
            return Number(this.data[7]);
        }
        return 0;
    }

    getStartTime() {
        return this.startTime;
    }

    getNameList() {
        return this.nameList;
    }

    getForceList() {
        return this.forceList;
    }

    getEffectList() {
        return this.effectList;
    }

    getDamage() {
        return this.damage;
    }

    getHeal() {
        return this.heal;
    }

    getBeHeal() {
        return this.beHeal;
    }

    getBeDamage() {
        return this.beDamage;
    }

    getAbsorb() {
        return this.absorb;
    }

    getServer() {
        return this.server;
    }

    getMapId() {
        return this.mapId;
    }

    getUUID() {
        if (this.data && this.data[0] !== undefined) {
            return String(this.data[0]);
        }
        return '';
    }

    getVersion() {
        if (this.data && this.data[2] !== undefined) {
            return Number(this.data[2]);
        }
        return 0;
    }

    // 获取所有数据
    getData() {
        return this.data;
    }
}
