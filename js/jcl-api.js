// JCL API 模块 - 从 node.jx3box.com 获取技能/buff/交互物件数据
class JCLApi {
    constructor() {
        this.cache = { skill: {}, buff: {}, doodad: {}, item: {} };
        this.pendingRequests = {};
        this.dataVersion = 'std';
        this._loadFromStorage();
    }

    // 从 sessionStorage 恢复缓存（刷新页面不丢失）
    _loadFromStorage() {
        try {
            let stored = sessionStorage.getItem('jcl_api_cache');
            if (stored) {
                let data = JSON.parse(stored);
                if (data.skill) this.cache.skill = data.skill;
                if (data.buff) this.cache.buff = data.buff;
                if (data.item) this.cache.item = data.item;
                console.log('[缓存恢复] 技能:' + Object.keys(this.cache.skill).length + ' Buff:' + Object.keys(this.cache.buff).length + ' 物品:' + Object.keys(this.cache.item).length);
            }
        } catch (e) { /* ignore */ }
    }

    // 保存缓存到 sessionStorage
    _saveToStorage() {
        try {
            sessionStorage.setItem('jcl_api_cache', JSON.stringify({
                skill: this.cache.skill,
                buff: this.cache.buff,
                item: this.cache.item
            }));
        } catch (e) {
            // 缓存过大时降级：只保留最近使用的
            try {
                let keys = Object.keys(this.cache.skill);
                if (keys.length > 1000) {
                    let reduced = {};
                    for (let k of keys.slice(-500)) reduced[k] = this.cache.skill[k];
                    sessionStorage.setItem('jcl_api_cache', JSON.stringify({ skill: reduced, buff: this.cache.buff }));
                }
            } catch (e2) { /* ignore */ }
        }
    }

    // 获取技能信息
    async getSkill(id, level) {
        let key = id + '_' + level;
        if (key in this.cache.skill) return this.cache.skill[key];

        // 防止重复请求
        if (key in this.pendingRequests) return this.pendingRequests[key];

        let promise = this._fetchInfo('skill', id, level).then(async (info) => {
            // 当前等级无数据时，回退到不限定等级查询
            if ((!info || !info.Name || info.Name === 'None') && level !== '0') {
                info = await this._fetchInfo('skill', id, '');
            }
            if (info && info.Name && info.Name !== 'None') {
                let nameParts = String(info.Name).split('#');
                let result = {
                    Name: nameParts[0] || '',
                    Desc: info.Desc || '',
                    SkillName: info.SkillName || '',
                    BelongKungfu: String(info.BelongKungfu || ''),
                    IconID: nameParts.length > 1 ? nameParts[1] : ''
                };
                for (let k of Object.keys(result)) {
                    if (result[k] === null || result[k] === undefined) result[k] = '';
                }
                this.cache.skill[key] = result;
                return result;
            } else {
                let empty = { Name: '', Desc: '', SkillName: '', BelongKungfu: 'None', IconID: '' };
                this.cache.skill[key] = empty;
                return empty;
            }
        }).finally(() => {
            delete this.pendingRequests[key];
        });

        this.pendingRequests[key] = promise;
        return promise;
    }

    // 获取 Buff 信息
    async getBuff(id, level) {
        if (id === '0') return { Name: '', Desc: '', BuffName: '', Useage: 'None' };
        let key = id + '_' + level;
        if (key in this.cache.buff) return this.cache.buff[key];
        if (key in this.pendingRequests) return this.pendingRequests[key];

        let promise = (async () => {
            // 获取指定等级数据
            let levelInfo = await this._fetchInfo('buff', id, level);
            if (!levelInfo && level !== '0') {
                levelInfo = await this._fetchInfo('buff', id, '');
            }

            // 获取等级0数据（名称备用）
            let lv0Info = null;
            if (level !== '0') {
                lv0Info = await this._fetchInfo('buff', id, '0');
            }

            // 名称优先级：指定等级 > 等级0 > 无等级查询
            let name = '';
            if (levelInfo && levelInfo.Name && levelInfo.Name !== 'None') {
                name = levelInfo.Name;
            } else if (lv0Info && lv0Info.Name && lv0Info.Name !== 'None') {
                name = lv0Info.Name;
            } else if (!levelInfo && level !== '0') {
                let noLevelInfo = await this._fetchInfo('buff', id, '');
                if (noLevelInfo && noLevelInfo.Name && noLevelInfo.Name !== 'None') {
                    name = noLevelInfo.Name;
                }
            }

            // 合并结果
            let result = { Name: name, Desc: '', BuffName: '', Useage: '' };
            if (levelInfo) {
                result.Desc = levelInfo.Desc || '';
                result.BuffName = levelInfo.BuffName || '';
                result.Useage = String(levelInfo.Useage || '');
            }

            this.cache.buff[key] = result;
            return result;
        })().finally(() => {
            delete this.pendingRequests[key];
        });

        this.pendingRequests[key] = promise;
        return promise;
    }

    // 获取交互物件信息
    async getDoodad(id) {
        if (id === '') return '';
        let key = String(id);
        if (key in this.cache.doodad) return this.cache.doodad[key];
        if (key in this.pendingRequests) return this.pendingRequests[key];

        let promise = this._fetchInfo('doodad', id).then(info => {
            let result = info && info.Name ? info.Name : '';
            this.cache.doodad[key] = result;
            return result;
        }).finally(() => {
            delete this.pendingRequests[key];
        });

        this.pendingRequests[key] = promise;
        return promise;
    }

    // 泛型API请求
    async _fetchInfo(type, id, level = '') {
        let url = JCL_CONFIG.apiBaseUrl + '/' + type + '/id/' + id +
            '?strict=1&per=10&page=1&client=' + this.dataVersion;
        if (level) url += '&level=' + level;

        try {
            let response = await fetch(url);
            if (response.ok) {
                let data = await response.json();
                let list = data.list;
                if (list && list.length > 0) {
                    if (type === 'buff') {
                        let res1 = { ...list[0] };
                        if (res1.Name !== null && res1.Name !== 'None') {
                            res1.Name = res1.Name + '#' + res1.IconID;
                        }
                        return res1;
                    } else if (type === 'skill') {
                        let res1 = list[0];
                        if (res1 && res1.Name !== null && res1.Name !== 'None') {
                            res1.Name = res1.Name + '#' + res1.IconID;
                        }
                        return res1;
                    } else {
                        return list[0];
                    }
                }
            }
        } catch (e) {
            console.warn('API请求失败(' + type + ',' + id + '):', e);
        }
        return null;
    }

    // 批量获取技能信息（用于填充技能名称）
    // skillIds: array of "id_level_type" strings
    async batchGetSkillInfo(skillIdList, onProgress) {
        let results = {};
        let uncached = [];

        // 先收集已缓存的结果，只对未缓存的发起请求
        for (let idStr of skillIdList) {
            let parts = idStr.split('_');
            let skillId = parts[0];
            let level = parts[1] || '1';
            let cacheKey = skillId + '_' + level;
            if (cacheKey in this.cache.skill) {
                results[idStr] = this.cache.skill[cacheKey];
            } else {
                uncached.push(idStr);
            }
        }

        let total = skillIdList.length;
        let cached = total - uncached.length;
        console.log('[技能缓存] 总数:' + total + ' 缓存命中:' + cached + ' 需请求:' + uncached.length);

        // 已缓存的结果也算进度
        if (onProgress) onProgress({ current: cached, total: total });

        // 只对未缓存的发起批量请求
        if (uncached.length > 0) {
            let batchSize = 50;
            let completed = cached;
            for (let i = 0; i < uncached.length; i += batchSize) {
                let batch = uncached.slice(i, i + batchSize);
                let promises = [];
                for (let idStr of batch) {
                    let parts = idStr.split('_');
                    let skillId = parts[0];
                    let level = parts[1] || '1';
                    let key = idStr;
                    promises.push(
                        this.getSkill(skillId, level).then(r => { results[key] = r; })
                    );
                }
                await Promise.all(promises);
                completed += batch.length;
                if (onProgress) onProgress({ current: completed, total: total });
            }
        }
        this._saveToStorage();
        return results;
    }

    // 批量获取Buff信息（用于填充buff名称）
    // buffIds: array of "id_level" strings
    async batchGetBuffInfo(buffIdList, onProgress) {
        let results = {};
        let uncached = [];

        for (let idStr of buffIdList) {
            let parts = idStr.split('_');
            let buffId = parts[0];
            let level = parts[1] || '1';
            let cacheKey = buffId + '_' + level;
            if (cacheKey in this.cache.buff) {
                results[idStr] = this.cache.buff[cacheKey];
            } else {
                uncached.push(idStr);
            }
        }

        let total = buffIdList.length;
        let cached = total - uncached.length;
        console.log('[Buff缓存] 总数:' + total + ' 缓存命中:' + cached + ' 需请求:' + uncached.length);

        if (onProgress) onProgress({ current: cached, total: total });

        if (uncached.length > 0) {
            let batchSize = 30;
            let completed = cached;
            for (let i = 0; i < uncached.length; i += batchSize) {
                let batch = uncached.slice(i, i + batchSize);
                let promises = [];
                for (let idStr of batch) {
                    let parts = idStr.split('_');
                    let buffId = parts[0];
                    let level = parts[1] || '1';
                    let key = idStr;
                    promises.push(
                        this.getBuff(buffId, level).then(r => { results[key] = r; })
                    );
                }
                await Promise.all(promises);
                completed += batch.length;
                if (onProgress) onProgress({ current: completed, total: total });
            }
        }
        this._saveToStorage();
        return results;
    }

    // 批量获取技能信息（用于图表数据中）
    async batchGetSkills(skillIds) {
        let results = {};
        let promises = [];
        for (let id of skillIds) {
            let [skillId, level] = id.split('_');
            promises.push(
                this.getSkill(skillId, level || '1').then(r => { results[id] = r; })
            );
        }
        await Promise.all(promises);
        return results;
    }

    // 批量获取Buff信息
    async batchGetBuffs(buffIds) {
        let results = {};
        let promises = [];
        for (let id of buffIds) {
            let [buffId, level] = id.split('_');
            promises.push(
                this.getBuff(buffId, level || '1').then(r => { results[id] = r; })
            );
        }
        await Promise.all(promises);
        return results;
    }

    // 获取装备物品信息
    async getItemInfo(type, id) {
        let key = type + '_' + id;
        if (key in this.cache.item) return this.cache.item[key];
        if (key in this.pendingRequests) return this.pendingRequests[key];

        let promise = this._fetchItemInfo(type, id).then(info => {
            if (info) {
                this.cache.item[key] = info;
                this._saveToStorage();
            }
            return info;
        }).finally(() => {
            delete this.pendingRequests[key];
        });

        this.pendingRequests[key] = promise;
        return promise;
    }

    async _fetchItemInfo(type, id) {
        let url = 'https://node.jx3box.com/api/node/item/' + type + '_' + id + '?client=' + this.dataVersion;
        try {
            let response = await fetch(url);
            if (response.ok) {
                let data = await response.json();
                if (data.code === 200 && data.data && data.data.item) {
                    return data.data.item;
                }
            }
        } catch (e) {
            console.warn('装备API请求失败(' + type + '_' + id + '):', e);
        }
        return null;
    }

    // 批量获取装备信息
    async batchGetItemInfo(itemList, onProgress) {
        let results = {};
        let uncached = [];

        for (let item of itemList) {
            let key = item.type + '_' + item.id;
            if (key in this.cache.item) {
                results[key] = this.cache.item[key];
            } else {
                uncached.push(item);
            }
        }

        if (uncached.length === 0) return results;

        let total = uncached.length;
        let completed = 0;

        for (let item of uncached) {
            let key = item.type + '_' + item.id;
            let info = await this.getItemInfo(item.type, item.id);
            if (info) results[key] = info;
            completed++;
            if (onProgress) onProgress(Math.round(completed / total * 100));
        }

        return results;
    }
}