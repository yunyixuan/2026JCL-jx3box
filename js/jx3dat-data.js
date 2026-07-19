// JX3Dat 数据处理模块 - 将解析后的 .jx3dat 数据加工为展示层数据
// 统计表结构: table[4]={playerId: playerObj}, playerObj[2]=TOTAL, playerObj[4]=SKILLS, playerObj[5]=TARGETS
// SKILLS: {effectKey: [1]=COUNT, [11]=DETAIL, [12]=TARGETS}
// 注: 技能/目标级不存储伤害值，仅玩家级[2]有总计
class JX3DatDataProcessor {
    constructor(parser) {
        this.parser = parser;
        this.players = [];
    }

    // ========== 公开方法 ==========

    processAllData() {
        this.players = [];
        let playerSet = new Map();
        let nameList = this.parser.nameList || {};

        let statTables = [
            { table: this.parser.damage },
            { table: this.parser.heal },
            { table: this.parser.beDamage },
            { table: this.parser.beHeal }
        ];

        for (let { table } of statTables) {
            if (!table || !table[4]) continue;
            for (let eid of Object.keys(table[4])) {
                if (!playerSet.has(eid)) playerSet.set(eid, true);
            }
        }

        let allEntityIds = [...playerSet.keys()];

        // 分离NPC（UID长度=10）和候选人（玩家+宠物）
        let candidates = [];
        let npcIds = [];
        for (let id of allEntityIds) {
            if (id.length === 10) {
                npcIds.push(id);
            } else {
                candidates.push(id);
            }
        }

        // 从候选人中识别宠物：名字含"·"且能找到匹配的主人
        // 注意：跨服玩家名也含"·"（如 "夜雀·梦江南"），不能仅凭"·"判定为宠物
        let petToOwner = {};
        let realPlayers = [];
        let petIds = [];

        // 先收集所有候选人的名字
        let candidateNames = {};
        for (let id of candidates) {
            candidateNames[id] = nameList[id] || '';
        }

        // 识别宠物：含"·"的候选人，其 "·" 后面的部分能匹配到另一个候选人
        for (let id of candidates) {
            let name = candidateNames[id];
            if (name.includes('·')) {
                let ownerName = name.split('·').slice(1).join('·');
                // 查找匹配的主人（不含"·"或含"·"但非此id的候选人）
                let ownerFound = null;
                for (let oid of candidates) {
                    if (oid === id) continue;
                    if (candidateNames[oid] === ownerName) {
                        ownerFound = oid;
                        break;
                    }
                }
                if (ownerFound) {
                    petIds.push(id);
                    petToOwner[id] = ownerFound;
                } else {
                    // 找不到主人 → 这是跨服玩家名
                    realPlayers.push(id);
                }
            } else {
                realPlayers.push(id);
            }
        }

        for (let pid of realPlayers) {
            let name = this._resolveName(pid);
            let forceName = this._getForceName(pid);
            let displayName = forceName ? name + '#' + forceName : name;
            let totalDamage = this._sumTotalFromTable(this.parser.damage, pid);
            let totalHeal = this._sumTotalFromTable(this.parser.heal, pid);
            let totalBeDamage = this._sumTotalFromTable(this.parser.beDamage, pid);
            let totalBeHeal = this._sumTotalFromTable(this.parser.beHeal, pid);
            let totalAbsorb = this._sumTotalFromTable(this.parser.absorb, pid);

            // 合并宠物数据
            for (let [petId, ownerId] of Object.entries(petToOwner)) {
                if (ownerId === pid) {
                    totalDamage += this._sumTotalFromTable(this.parser.damage, petId);
                    totalHeal += this._sumTotalFromTable(this.parser.heal, petId);
                    totalBeDamage += this._sumTotalFromTable(this.parser.beDamage, petId);
                    totalBeHeal += this._sumTotalFromTable(this.parser.beHeal, petId);
                    totalAbsorb += this._sumTotalFromTable(this.parser.absorb, petId);
                }
            }

            this.players.push({
                id: pid,
                name: displayName,
                force: forceName,
                damage: totalDamage,
                heal: totalHeal,
                damageTaken: totalBeDamage,
                healTaken: totalBeHeal,
                absorb: totalAbsorb
            });
        }

        this.players.sort((a, b) => b.damage - a.damage);

        let totalAllDmg = this.players.reduce((s, p) => s + p.damage, 0);
        for (let p of this.players) {
            p.damagePct = totalAllDmg > 0 ? Math.round(p.damage / totalAllDmg * 10000) / 100 : 0;
        }
    }

    getTeamOverview() {
        let combatTimeSec = this.parser.getCombatTimeSec() || 1;

        let damageRanking = [];
        let healRanking = [];
        let damageTakenRanking = [];
        let healTakenRanking = [];
        let absorbRanking = [];

        for (let player of this.players) {
            // 伤害统计
            let dmgSkills = this._extractSkillsFromPlayer(this.parser.damage, player.id);
            let totalCount = 0, totalHit = 0, totalCrit = 0, overallMax = 0;
            for (let s of dmgSkills) {
                totalCount += s.count;
                totalHit += s.hitCount;
                totalCrit += s.critCount;
                if (s.max > overallMax) overallMax = s.max;
                if (s.critMax > overallMax) overallMax = s.critMax;
            }

            damageRanking.push({
                id: player.id,
                name: player.name,
                total: player.damage,
                dps: Math.round(player.damage / combatTimeSec * 100) / 100,
                count: totalCount,
                maxHit: overallMax
            });

            // 治疗统计
            let healSkills = this._extractSkillsFromPlayer(this.parser.heal, player.id);
            let healCount = 0;
            for (let s of healSkills) healCount += s.count;
            healRanking.push({
                id: player.id,
                name: player.name,
                total: player.heal,
                hps: Math.round(player.heal / combatTimeSec * 100) / 100,
                count: healCount
            });

            // 受到伤害统计
            let takenDmgSkills = this._extractSkillsFromPlayer(this.parser.beDamage, player.id);
            let takenDmgCount = 0;
            for (let s of takenDmgSkills) takenDmgCount += s.count;
            damageTakenRanking.push({
                id: player.id,
                name: player.name,
                total: player.damageTaken,
                dtps: Math.round(player.damageTaken / combatTimeSec * 100) / 100,
                count: takenDmgCount
            });

            // 受到治疗统计
            let takenHealSkills = this._extractSkillsFromPlayer(this.parser.beHeal, player.id);
            let takenHealCount = 0;
            for (let s of takenHealSkills) takenHealCount += s.count;
            healTakenRanking.push({
                id: player.id,
                name: player.name,
                total: player.healTaken,
                htps: Math.round(player.healTaken / combatTimeSec * 100) / 100,
                count: takenHealCount
            });

            // 伤害吸收统计
            let absorbSkills = this._extractSkillsFromPlayer(this.parser.absorb, player.id);
            let absorbCount = 0;
            for (let s of absorbSkills) absorbCount += s.count;
            absorbRanking.push({
                id: player.id,
                name: player.name,
                total: player.absorb,
                aps: Math.round(player.absorb / combatTimeSec * 100) / 100,
                count: absorbCount
            });
        }

        damageRanking.sort((a, b) => b.total - a.total);
        healRanking.sort((a, b) => b.total - a.total);
        damageTakenRanking.sort((a, b) => b.total - a.total);
        healTakenRanking.sort((a, b) => b.total - a.total);
        absorbRanking.sort((a, b) => b.total - a.total);

        return { damageRanking, healRanking, damageTakenRanking, healTakenRanking, absorbRanking };
    }

    getPlayerDetail(playerId) {
        let player = this.players.find(p => p.id === playerId);
        if (!player) return null;

        let combatTimeSec = this.parser.getCombatTimeSec() || 1;
        let combatTimeMs = this.parser.getCombatTimeMs() || 0;
        let startTime = this.parser.getStartTime() || 0;

        let damageSkills = this._extractSkillsFromPlayer(this.parser.damage, playerId);
        let healSkills = this._extractSkillsFromPlayer(this.parser.heal, playerId);
        let damageTakenSkills = this._extractSkillsFromPlayer(this.parser.beDamage, playerId);
        let healTakenSkills = this._extractSkillsFromPlayer(this.parser.beHeal, playerId);
        let absorbSkills = this._extractSkillsFromPlayer(this.parser.absorb, playerId);

        let damageProportions = this._extractTargetProportions(this.parser.beDamage, playerId);
        let targetContributions = this.getTargetContribution(playerId);

        return {
            name: player.name,
            bossName: this.parser.getBossName() || '',
            server: this.parser.getServer() || '',
            mapId: this.parser.getMapId() || 0,
            startTime: startTime,
            combatTimeMs: combatTimeMs,
            totalDamage: player.damage,
            totalHeal: player.heal,
            totalDamageTaken: player.damageTaken,
            totalHealTaken: player.healTaken,
            totalAbsorb: player.absorb,
            dps: Math.round(player.damage / combatTimeSec * 100) / 100,
            hps: Math.round(player.heal / combatTimeSec * 100) / 100,
            damageSkills: damageSkills,
            healSkills: healSkills,
            damageTakenSkills: damageTakenSkills,
            healTakenSkills: healTakenSkills,
            absorbSkills: absorbSkills,
            damageProportions: damageProportions,
            targetContributions: targetContributions
        };
    }

    // ========== 内部辅助方法 ==========

    _sumTotalFromTable(table, playerId) {
        if (!table || !table['4'] || !table['4'][playerId]) return 0;
        let playerObj = table['4'][playerId];
        if (typeof playerObj !== 'object') return 0;
        return playerObj['2'] !== undefined ? Number(playerObj['2']) : playerObj['1'] !== undefined ? Number(playerObj['1']) : 0;
    }

    _extractSkillsFromPlayer(table, playerId) {
        let skillsObj = this._getSkillsObj(table, playerId);
        if (!skillsObj || typeof skillsObj !== 'object') return [];

        let skills = [];
        let playerTotal = this._sumTotalFromTable(table, playerId);

        for (let [effectKey, skillData] of Object.entries(skillsObj)) {
            if (!Array.isArray(skillData)) continue;
            let skillName = this._getSkillName(effectKey);
            let count = skillData['1'] !== undefined ? Number(skillData['1']) : 0;

            // 从 DETAIL 提取命中/会心/偏离/闪避/识破次数、min/max、总伤害
            // DK_REC_STAT_DETAIL: COUNT=1, MAX=3, MIN=5, TOTAL=9
            // SKILL_RESULT: HIT=0, CRITICAL=5, MISS=3(偏离), DODGE=4(闪避), INSIGHT=6(识破)
            let hitCount = 0, critCount = 0, missCount = 0, dodgeCount = 0, insightCount = 0;
            let hitMax = 0, hitMin = 0, critMax = 0, critMin = 0;
            let hitTotal = 0, critTotal = 0;
            let detail = skillData['11'];
            if (detail && typeof detail === 'object') {
                let hitEntry = detail['0'];
                if (hitEntry && typeof hitEntry === 'object') {
                    hitCount = Number(hitEntry['1']) || 0;
                    hitMax = Number(hitEntry['3']) || 0;
                    let rawHitMin = Number(hitEntry['5']) || 0;
                    let rawHitMin2 = Number(hitEntry['6']) || 0;
                    hitMin = rawHitMin > 0 ? rawHitMin : (rawHitMin2 > 0 ? rawHitMin2 : 0);
                    hitTotal = Number(hitEntry['9']) || 0;
                    if (hitMin < 0) hitMin = 0;
                    if (hitMax < 0) hitMax = 0;
                    if (hitTotal < 0) hitTotal = 0;
                }
                let critEntry = detail['5'];
                if (critEntry && typeof critEntry === 'object') {
                    critCount = Number(critEntry['1']) || 0;
                    critMax = Number(critEntry['3']) || 0;
                    let rawCritMin = Number(critEntry['5']) || 0;
                    let rawCritMin2 = Number(critEntry['6']) || 0;
                    critMin = rawCritMin > 0 ? rawCritMin : (rawCritMin2 > 0 ? rawCritMin2 : 0);
                    critTotal = Number(critEntry['9']) || 0;
                    if (critMin < 0) critMin = 0;
                    if (critMax < 0) critMax = 0;
                    if (critTotal < 0) critTotal = 0;
                }
                // 偏离 (key '3')
                let missEntry = detail['3'];
                if (missEntry && typeof missEntry === 'object') {
                    missCount = Number(missEntry['1']) || 0;
                }
                // 闪避 (key '4')
                let dodgeEntry = detail['4'];
                if (dodgeEntry && typeof dodgeEntry === 'object') {
                    dodgeCount = Number(dodgeEntry['1']) || 0;
                }
                // 识破 (key '6')
                let insightEntry = detail['6'];
                if (insightEntry && typeof insightEntry === 'object') {
                    insightCount = Number(insightEntry['1']) || 0;
                }

                // 非标准详情（如吸收技能: key '7'）：无 HIT/CRIT 时，遍历所有 detail 条目汇总
                if (hitCount === 0 && critCount === 0) {
                    let firstHitEntry = null;
                    for (let [dkey, dval] of Object.entries(detail)) {
                        if (dkey === '3' || dkey === '4' || dkey === '6') continue; // 已处理过
                        if (!dval || typeof dval !== 'object') continue;
                        let dmg = Number(dval['9']) || 0;
                        hitTotal += dmg;
                        hitCount += Number(dval['1']) || 0;
                        if (!firstHitEntry) firstHitEntry = dval;
                    }
                    if (firstHitEntry) {
                        hitMax = Number(firstHitEntry['3']) || 0;
                        let rawHitMin = Number(firstHitEntry['5']) || 0;
                        let rawHitMin2 = Number(firstHitEntry['6']) || 0;
                        hitMin = rawHitMin > 0 ? rawHitMin : (rawHitMin2 > 0 ? rawHitMin2 : 0);
                        if (hitMin < 0) hitMin = 0;
                        if (hitMax < 0) hitMax = 0;
                    }
                }
            }

            // 从 TARGETS 统计命中/会心次数（作为补充）
            let targets = skillData['12'];
            if (targets && typeof targets === 'object' && hitCount === 0) {
                for (let [tgtId, tgtData] of Object.entries(targets)) {
                    if (!Array.isArray(tgtData) && typeof tgtData !== 'object') continue;
                    if (tgtData['4'] && typeof tgtData['4'] === 'object') {
                        let tgtDetail = tgtData['4'];
                        hitCount += Number(tgtDetail['0'] ? (tgtDetail['0']['1'] || 0) : 0);
                        critCount += Number(tgtDetail['5'] ? (tgtDetail['5']['1'] || 0) : 0);
                    }
                }
            }

            // 技能总伤害 = 命中总伤害 + 会心总伤害（来自 DK_REC_STAT_DETAIL.TOTAL）
            let skillDamage = hitTotal + critTotal;

            if (count > 0) {
                skills.push({
                    skill: skillName,
                    count, hitCount, critCount, missCount, dodgeCount, insightCount,
                    damage: skillDamage,
                    damagePct: playerTotal > 0 ? Math.round(skillDamage / playerTotal * 10000) / 100 : 0,
                    min: hitMin,
                    max: hitMax,
                    critMin: critMin,
                    critMax: critMax
                });
            }
        }

        skills.sort((a, b) => b.damage - a.damage);
        return skills;
    }

    _extractTargetProportions(table, playerId) {
        // 从承伤统计(beDamage)中获取该玩家对所有非玩家目标的伤害占比
        // beDamage[4][npcId][5][playerId] = 玩家对该NPC的伤害统计
        if (!table || !table['4']) return [];
        let stats = table['4'];
        if (typeof stats !== 'object') return [];

        let result = [];
        let playerTotalAll = this._sumTotalFromTable(this.parser.damage, playerId);
        if (playerTotalAll <= 0) return [];

        for (let [targetId, targetObj] of Object.entries(stats)) {
            // 只统计非玩家目标（UID长度为10的为NPC）
            if (targetId.length !== 10) continue;
            if (!targetObj || typeof targetObj !== 'object') continue;

            // targetObj['5'] = TARGETS (攻击者统计)
            let attackers = targetObj['5'];
            if (!attackers || typeof attackers !== 'object') continue;

            // 查找该玩家对此目标的伤害
            let playerEntry = attackers[playerId];
            if (!playerEntry || typeof playerEntry !== 'object' || playerEntry === null) continue;

            // DK_REC_STAT_TARGET: TOTAL=5 (Lua 1-based → JS key '5')
            let dmgToTarget = Number(playerEntry['5']) || 0;
            if (dmgToTarget <= 0) continue;

            let targetName = this._resolveName(targetId);
            let percent = Math.round(dmgToTarget / playerTotalAll * 10000) / 100;
            result.push({
                target: targetName,
                damage: dmgToTarget,
                total: playerTotalAll,
                percent: percent
            });
        }

        result.sort((a, b) => b.damage - a.damage);
        return result;
    }

    getTargetContribution(playerId) {
        // 该玩家对每个NPC目标的伤害占所有玩家对该目标总伤害的比例
        // beDamage['4'][npcId]['2'] = NPC总承伤, beDamage['4'][npcId]['5'][playerId]['5'] = 玩家贡献
        let table = this.parser.beDamage;
        if (!table || !table['4']) return [];
        let stats = table['4'];
        if (typeof stats !== 'object') return [];

        let result = [];
        for (let [targetId, targetObj] of Object.entries(stats)) {
            // 只统计非玩家目标（UID长度为10的为NPC）
            if (targetId.length !== 10) continue;
            if (!targetObj || typeof targetObj !== 'object') continue;

            // NPC总承伤: DK_REC.TOTAL = 2
            let npcTotal = Number(targetObj['2']) || 0;
            if (npcTotal <= 0) continue;

            // targetObj['5'] = TARGETS (攻击者统计)
            let attackers = targetObj['5'];
            if (!attackers || typeof attackers !== 'object') continue;

            // 查找该玩家对此目标的伤害
            let playerEntry = attackers[playerId];
            if (!playerEntry || typeof playerEntry !== 'object' || playerEntry === null) continue;

            // DK_REC_STAT_TARGET: TOTAL=5
            let playerDmg = Number(playerEntry['5']) || 0;
            if (playerDmg <= 0) continue;

            let targetName = this._resolveName(targetId);
            let percent = Math.round(playerDmg / npcTotal * 10000) / 100;
            result.push({
                target: targetName,
                damage: playerDmg,
                total: npcTotal,
                percent: percent
            });
        }

        result.sort((a, b) => b.percent - a.percent);
        return result;
    }

    _getSkillsObj(table, playerId) {
        if (!table || !table['4'] || !table['4'][playerId]) return null;
        let playerObj = table['4'][playerId];
        if (typeof playerObj !== 'object') return null;
        return playerObj['4'] || null;
    }

    _getSkillName(effectKey) {
        // effectKey 格式: "type,id,level" → 输出 "技能名#id.level"
        let parts = effectKey.split(',');
        let id = parts.length >= 2 ? parts[1] : '';
        let level = parts.length >= 3 ? parts[2] : '';
        let suffix = '#' + id + '.' + level;

        function validName(name, key) {
            if (!name || name === key) return false;
            if (/^#\d+,\d+$/.test(name)) return false;  // 排除 "#42552,1" 这种回退格式
            return true;
        }

        if (this.parser.effectList && this.parser.effectList[effectKey]) {
            let name = this.parser.effectList[effectKey].name;
            if (validName(name, effectKey)) return name + suffix;
        }
        // 尝试通过 effect ID 匹配
        if (parts.length >= 2 && this.parser.effectList && this.parser.effectList[parts[1]]) {
            let name = this.parser.effectList[parts[1]].name;
            if (validName(name, parts[1])) return name + suffix;
        }
        return suffix;
    }

    _resolveName(id) {
        if (this.parser.nameList && this.parser.nameList[id]) {
            return this.parser.nameList[id];
        }
        return id;
    }

    _getForceName(id) {
        let forceId;
        if (this.parser.forceList && this.parser.forceList[id] !== undefined) {
            forceId = Number(this.parser.forceList[id]);
        }
        if (forceId !== undefined && JCL_CONFIG && JCL_CONFIG.forceMap) {
            return JCL_CONFIG.forceMap[forceId] || '';
        }
        return '';
    }
}
