// LogsDat 数据处理模块 - 将新版 logsdat 解析后的数据加工为展示层数据
// 输出格式与 JX3DatDataProcessor 兼容，便于复用渲染函数
// 新版格式: 4个文件分别存储 damage(0)/heal(1)/damageTaken(2)/healTaken(3) 数据
class LogsDatDataProcessor {
    constructor(parsers) {
        // parsers: {0: LogsDatParser, 1: LogsDatParser, 2: LogsDatParser, 3: LogsDatParser}
        // 或单个 parser（向后兼容）
        if (parsers instanceof LogsDatParser) {
            this.parsers = { [parsers.fileType]: parsers };
        } else {
            this.parsers = parsers || {};
        }
        this.players = [];
        this._combatTimeSec = 60; // 默认
    }

    // ========== 公开方法 ==========

    processAllData() {
        this.players = [];

        // 收集所有解析器中的玩家ID
        let allPlayerIds = new Set();
        let nameList = {};
        let forceList = {};

        for (const [type, parser] of Object.entries(this.parsers)) {
            for (const [dwId, entry] of Object.entries(parser.players)) {
                if (entry && entry.tInfo) {
                    allPlayerIds.add(dwId);
                    if (entry.tInfo.szName && !nameList[dwId]) {
                        nameList[dwId] = String(entry.tInfo.szName);
                    }
                    if (entry.tInfo.dwForceID !== undefined && !(dwId in forceList)) {
                        forceList[dwId] = Number(entry.tInfo.dwForceID);
                    }
                }
            }
            // 也从 nameList/forceList 补充
            for (const [dwId, name] of Object.entries(parser.nameList)) {
                if (!nameList[dwId]) nameList[dwId] = name;
            }
            for (const [dwId, force] of Object.entries(parser.forceList)) {
                if (!(dwId in forceList)) forceList[dwId] = Number(force);
            }
        }

        // 计算战斗时长
        this._combatTimeSec = this._estimateCombatTime();

        // 为每个玩家计算各维度数值
        for (const dwId of allPlayerIds) {
            let name = nameList[dwId] || dwId;
            let forceId = forceList[dwId];
            let forceName = this._getForceName(forceId);
            let displayName = forceName ? name + '#' + forceName : name;

            let totalDamage = this._getTotalForPlayer(dwId, 0);
            let totalHeal = this._getTotalForPlayer(dwId, 1);
            let totalDamageTaken = this._getTotalForPlayer(dwId, 2);
            let totalHealTaken = this._getTotalForPlayer(dwId, 3);

            this.players.push({
                id: dwId,
                name: displayName,
                force: forceName,
                damage: totalDamage,
                heal: totalHeal,
                damageTaken: totalDamageTaken,
                healTaken: totalHealTaken,
                absorb: 0
            });
        }

        // 按伤害降序排列
        this.players.sort((a, b) => b.damage - a.damage);

        // 计算伤害百分比
        let totalAllDmg = this.players.reduce((s, p) => s + p.damage, 0);
        for (let p of this.players) {
            p.damagePct = totalAllDmg > 0 ? Math.round(p.damage / totalAllDmg * 10000) / 100 : 0;
        }
    }

    getTeamOverview() {
        let combatTimeSec = this._combatTimeSec;

        let damageRanking = [];
        let healRanking = [];
        let damageTakenRanking = [];
        let healTakenRanking = [];

        for (let player of this.players) {
            // 伤害统计
            let dmgSkills = this._extractSkills(player.id, 0);
            let totalCount = 0, overallMax = 0;
            for (let s of dmgSkills) {
                totalCount += s.count;
                if (s.max > overallMax) overallMax = s.max;
                if (s.critMax > overallMax) overallMax = s.critMax;
            }
            damageRanking.push({
                id: player.id, name: player.name, total: player.damage,
                dps: Math.round(player.damage / combatTimeSec * 100) / 100,
                count: totalCount, maxHit: overallMax
            });

            // 治疗统计
            let healSkills = this._extractSkills(player.id, 1);
            let healCount = 0;
            for (let s of healSkills) healCount += s.count;
            healRanking.push({
                id: player.id, name: player.name, total: player.heal,
                hps: Math.round(player.heal / combatTimeSec * 100) / 100,
                count: healCount
            });

            // 受到伤害统计
            let takenDmgSkills = this._extractSkills(player.id, 2);
            let takenDmgCount = 0;
            for (let s of takenDmgSkills) takenDmgCount += s.count;
            damageTakenRanking.push({
                id: player.id, name: player.name, total: player.damageTaken,
                dtps: Math.round(player.damageTaken / combatTimeSec * 100) / 100,
                count: takenDmgCount
            });

            // 受到治疗统计
            let takenHealSkills = this._extractSkills(player.id, 3);
            let takenHealCount = 0;
            for (let s of takenHealSkills) takenHealCount += s.count;
            healTakenRanking.push({
                id: player.id, name: player.name, total: player.healTaken,
                htps: Math.round(player.healTaken / combatTimeSec * 100) / 100,
                count: takenHealCount
            });
        }

        damageRanking.sort((a, b) => b.total - a.total);
        healRanking.sort((a, b) => b.total - a.total);
        damageTakenRanking.sort((a, b) => b.total - a.total);
        healTakenRanking.sort((a, b) => b.total - a.total);

        return {
            damageRanking, healRanking, damageTakenRanking, healTakenRanking,
            absorbRanking: []
        };
    }

    getPlayerDetail(playerId) {
        let player = this.players.find(p => p.id === playerId);
        if (!player) return null;

        let combatTimeSec = this._combatTimeSec;

        let damageSkills = this._extractSkills(playerId, 0);
        let healSkills = this._extractSkills(playerId, 1);
        let damageTakenSkills = this._extractSkills(playerId, 2);
        let healTakenSkills = this._extractSkills(playerId, 3);

        return {
            name: player.name,
            bossName: '',
            server: '',
            mapId: 0,
            startTime: 0,
            combatTimeMs: combatTimeSec * 1000,
            totalDamage: player.damage,
            totalHeal: player.heal,
            totalDamageTaken: player.damageTaken,
            totalHealTaken: player.healTaken,
            totalAbsorb: 0,
            dps: Math.round(player.damage / combatTimeSec * 100) / 100,
            hps: Math.round(player.heal / combatTimeSec * 100) / 100,
            damageSkills: damageSkills,
            healSkills: healSkills,
            damageTakenSkills: damageTakenSkills,
            healTakenSkills: healTakenSkills,
            absorbSkills: [],
            damageProportions: [],    // 新版格式无此数据
            targetContributions: []   // 新版格式无此数据
        };
    }

    // ========== 内部方法 ==========

    _getTotalForPlayer(dwId, fileType) {
        const parser = this.parsers[fileType];
        if (!parser) return 0;
        const entry = parser.players[dwId];
        if (!entry) return 0;
        return Number(entry.nTotalValue) || 0;
    }

    _extractSkills(dwId, fileType) {
        const parser = this.parsers[fileType];
        if (!parser) return [];

        const entry = parser.players[dwId];
        if (!entry || !entry.tSkill || !Array.isArray(entry.tSkill)) return [];

        let playerTotal = this._getTotalForPlayer(dwId, fileType);
        let skills = [];

        for (const skill of entry.tSkill) {
            if (!skill || typeof skill !== 'object') continue;

            let dwID = skill.dwID !== undefined ? Number(skill.dwID) : 0;
            let dwCount = skill.dwCount !== undefined ? Number(skill.dwCount) : 0;
            if (dwCount === 0 && dwID === 0) continue;

            let dwHit = skill.dwHit !== undefined ? Number(skill.dwHit) : 0;
            let dwCriticalStrike = skill.dwCriticalStrike !== undefined ? Number(skill.dwCriticalStrike) : 0;
            let dwReact = skill.dwReact !== undefined ? Number(skill.dwReact) : 0;
            let dwDodge = skill.dwDodge !== undefined ? Number(skill.dwDodge) : 0;
            let dwInsight = skill.dwInsight !== undefined ? Number(skill.dwInsight) : 0;
            let dwParry = skill.dwParry !== undefined ? Number(skill.dwParry) : 0;
            let dwSkillImmunity = skill.dwSkillImmunity !== undefined ? Number(skill.dwSkillImmunity) : 0;

            // 总伤害 nDamage = nTotalCSDamage(会心) + nTotalDamage(非会心)
            let nDamage = skill.nDamage !== undefined ? Number(skill.nDamage) : 0;
            let nTotalCSDamage = skill.nTotalCSDamage !== undefined ? Number(skill.nTotalCSDamage) : 0;
            let nTotalDamage = skill.nTotalDamage !== undefined ? Number(skill.nTotalDamage) : 0;

            // min/max
            let nMinDamage = skill.nMinDamage !== undefined ? Number(skill.nMinDamage) : 0;
            let nMaxDamage = skill.nMaxDamage !== undefined ? Number(skill.nMaxDamage) : 0;
            let nMinCSDamage = skill.nMinCSDamage !== undefined ? Number(skill.nMinCSDamage) : 0;
            let nMaxCSDamage = skill.nMaxCSDamage !== undefined ? Number(skill.nMaxCSDamage) : 0;

            // 识破
            let nTotalInsightDamage = skill.nTotalInsightDamage !== undefined ? Number(skill.nTotalInsightDamage) : 0;
            let nMinInsightDamage = skill.nMinInsightDamage !== undefined ? Number(skill.nMinInsightDamage) : 0;
            let nMaxInsightDamage = skill.nMaxInsightDamage !== undefined ? Number(skill.nMaxInsightDamage) : 0;

            // 技能名
            let skillName = this._getSkillDisplayName(dwID, parser);

            if (dwCount > 0 || nDamage > 0) {
                skills.push({
                    skill: skillName,
                    count: dwCount,
                    hitCount: dwHit,
                    critCount: dwCriticalStrike,
                    missCount: dwReact,
                    dodgeCount: dwDodge,
                    insightCount: dwInsight,
                    blockCount: dwParry,
                    immuneCount: dwSkillImmunity,
                    damage: nDamage,
                    damagePct: playerTotal > 0 ? Math.round(nDamage / playerTotal * 10000) / 100 : 0,
                    min: nMinDamage,
                    max: nMaxDamage,
                    critMin: nMinCSDamage,
                    critMax: nMaxCSDamage,
                    // 额外存储识破数据
                    insightDamage: nTotalInsightDamage,
                    insightMin: nMinInsightDamage,
                    insightMax: nMaxInsightDamage
                });
            }
        }

        skills.sort((a, b) => b.damage - a.damage);
        return skills;
    }

    _getSkillDisplayName(dwID, parser) {
        let level = 1;
        // 优先从 parser.effectList 获取技能名和等级
        if (parser && parser.effectList && parser.effectList[dwID]) {
            let info = parser.effectList[dwID];
            if (info.level !== undefined) level = info.level;
            let name = info.name;
            if (name && name.indexOf('#') === 0 && !isNaN(name.substring(1))) {
                // 仍是占位符 #ID，只显示 ID.等级
                return '#' + dwID + '.' + level;
            }
            if (name && name !== '#' + dwID) {
                return name + '#' + dwID + '.' + level;
            }
        }
        // 回退: 直接用 ID
        return '#' + dwID + '.' + level;
    }

    _getForceName(forceId) {
        if (forceId === undefined || forceId === null) return '';
        if (typeof JCL_CONFIG !== 'undefined' && JCL_CONFIG.forceMap) {
            return JCL_CONFIG.forceMap[forceId] || '';
        }
        return '';
    }

    _estimateCombatTime() {
        // 从 tDamage summary 中估算战斗时间: time = nValue / nValuePer
        // 使用伤害文件(type 0)中的数据
        const parser0 = this.parsers[0];
        if (!parser0 || !parser0.tDamage) return 60;

        let bestSec = 0;
        for (const entry of parser0.tDamage) {
            if (entry.nValuePer > 0 && entry.nValue > 0) {
                let sec = entry.nValue / entry.nValuePer;
                if (sec > bestSec) bestSec = sec;
            }
        }

        // 如果算出来合理，使用计算值
        if (bestSec > 1 && bestSec < 7200) { // 1秒～2小时
            return Math.round(bestSec);
        }

        // 回退：从所有玩家nValuePer中估算
        let maxDps = 0;
        let maxTotal = 0;
        for (const entry of parser0.tDamage) {
            if (entry.nValuePer > maxDps) maxDps = entry.nValuePer;
            if (entry.nValue > maxTotal) maxTotal = entry.nValue;
        }
        if (maxDps > 0 && maxTotal > 0) {
            let sec = maxTotal / maxDps;
            if (sec > 1 && sec < 7200) return Math.round(sec);
        }

        return 60; // 默认60秒
    }
}
