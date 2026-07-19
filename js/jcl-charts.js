// JCL ECharts 图表模块
class JCLCharts {
    constructor() {
        this.charts = {};
        this.timeRange = [0, 999999]; // 默认时间范围
    }

    // 从CSS变量读取当前主题颜色，供ECharts配置使用
    static _themeColors() {
        let cs = getComputedStyle(document.documentElement);
        return {
            titleColor: cs.getPropertyValue('--text-heading').trim() || '#e0e0e0',
            textColor: cs.getPropertyValue('--text-secondary').trim() || '#aaa',
            axisColor: cs.getPropertyValue('--text-secondary').trim() || '#aaa',
            mutedColor: cs.getPropertyValue('--text-hint').trim() || '#666',
            splitColor: cs.getPropertyValue('--border-default').trim() || '#2a2a4a',
            axisLineColor: cs.getPropertyValue('--border-subtle').trim() || '#444',
            bgColor: cs.getPropertyValue('--bg-card').trim() || '#1a1a2e',
            dpsLineColor: cs.getPropertyValue('--dps-line-color').trim() || '#ffffff',
            zoomBgColor: cs.getPropertyValue('--bg-deep').trim() || '#16163a',
            zoomBorderColor: cs.getPropertyValue('--border-subtle').trim() || '#444',
            zoomDataBg: cs.getPropertyValue('--bg-active').trim() || '#3a3a5e',
            zoomDataLine: cs.getPropertyValue('--text-muted').trim() || '#888',
            zoomSelBg: cs.getPropertyValue('--accent-semi').trim() || '#5a5a8e',
            zoomSelLine: cs.getPropertyValue('--text-secondary').trim() || '#aaa',
            zoomHandle: cs.getPropertyValue('--text-muted').trim() || '#888',
            zoomText: cs.getPropertyValue('--text-secondary').trim() || '#aaa'
        };
    }

    // 截断过长的图例文本（约200px宽度，中间用...替代）
    static _truncateLegend(name, maxPx = 200) {
        if (!name) return name;
        let totalPx = 0;
        for (let ch of name) {
            totalPx += /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 14 : 8;
        }
        if (totalPx <= maxPx) return name;
        // 从两端向中间取，直到宽度合适
        let targetPx = maxPx - 24; // 预留 "..." 的宽度
        let left = '', right = '', lPx = 0, rPx = 0;
        let i = 0, j = name.length - 1;
        while (i <= j) {
            let chW = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(name[i]) ? 14 : 8;
            if (lPx + chW + rPx <= targetPx) {
                left += name[i]; lPx += chW; i++;
            } else break;
            if (i <= j) {
                let chW2 = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(name[j]) ? 14 : 8;
                if (lPx + chW2 + rPx <= targetPx) {
                    right = name[j] + right; rPx += chW2; j--;
                } else break;
            }
        }
        return left + '...' + right;
    }

    // 从 series 数组构建带心法图标的 legend.data
    static _buildLegendData(series) {
        return series.map(s => {
            let iconUrl = getKungfuIconUrl(s.name);
            if (iconUrl) {
                return { name: s.name, icon: 'image://' + iconUrl };
            }
            return s.name;
        });
    }

    // 通用 tooltip formatter：在系列名前添加心法图标
    static _tooltipFormatter(params) {
        let html = params[0].axisValue + 's<br/>';
        // 过滤掉数值为0的条目，并按数值从高到低排序
        let filtered = params
            .filter(p => p.value > 0)
            .sort((a, b) => b.value - a.value);
        for (let p of filtered) {
            let iconHtml = getKungfuIconHtml(p.seriesName, 16);
            html += p.marker + ' ' + iconHtml + p.seriesName + ': ' + outNum(p.value) + '<br/>';
        }
        return html;
    }

    // 设置时间范围
    setTimeRange(start, end) {
        this.timeRange = [start, end];
    }

    setProcessor(processor) {
        this.processor = processor;
    }

    // 初始化所有图表
    initAllCharts(chartData) {
        this.chartData = chartData;
        this.initDamageSummary(chartData);
        this.initTimeline(chartData);
        this.initDamage5s(chartData);
        this.initHealChart(chartData);
        this.initDamageTakenChart(chartData);
        this.initHealTakenChart(chartData);
        this.initDpsRanking(chartData);
        // healRanking 延迟到 switchSummaryChart 首次切换时初始化（此时 div 可见，避免 0 尺寸问题）
    }

    // 伤害统计总表
    initDamageSummary(chartData) {
        let dom = document.getElementById('chart-damage-summary');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['damageSummary'] = chart;

        let tc = JCLCharts._themeColors();

        let series = [];
        for (let tarId of chartData.nowNameList) {
            let d = chartData.damage[tarId];
            if (!d) continue;
            series.push({
                name: d.name,
                type: 'line',
                data: d.y,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: d.color, width: 1.5 },
                emphasis: { focus: 'series' }
            });
        }

        // 全团秒伤（放在最前面）
        if (chartData.totalDamage) {
            series.unshift({
                name: '全团秒伤-DPS',
                type: 'line',
                data: chartData.totalDamage.y,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: tc.dpsLineColor, width: 3, type: 'dashed' },
                emphasis: { focus: 'series' }
            });
        }

        let option = {
            title: { text: '伤害统计（包含伤害吸收），按累计总时间平均伤害显示', left: 'center', textStyle: { fontSize: 16, color: tc.titleColor } },
            tooltip: { trigger: 'axis', order: 'valueDesc', confine: true, appendToBody: true, formatter: JCLCharts._tooltipFormatter },
            legend: { 
                type: 'scroll',
                orient: 'vertical', 
                right: 5,
                top: 40,
                bottom: 20,
                itemWidth: 16,
                itemHeight: 16,
                textStyle: { color: tc.textColor, fontSize: 13 },
                selected: { '全团秒伤-DPS': false },
                data: JCLCharts._buildLegendData(series),
                formatter: name => JCLCharts._truncateLegend(name)
            },
            grid: { left: 60, right: 220, top: 40, bottom: 30 },
            dataZoom: [{ type: 'inside', start: 0, end: 100, zoomOnMouseWheel: false }],
            xAxis: {
                type: 'category',
                data: chartData.timeLabels,
                name: '战斗时间',
                nameGap: 25,
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => v + 's' }
            },
            yAxis: {
                type: 'value',
                name: '伤害',
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => outNum(v) }
            },
            series: series,
            backgroundColor: tc.bgColor
        };
        chart.setOption(option, { notMerge: true });
    }

    // 时间线
    initTimeline(chartData) {
        let dom = document.getElementById('chart-timeline');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['timeline'] = chart;

        // 全团每秒伤害（原始值，不做DPS平均化）
        let totalData = chartData.totalPerSec || [];
        if (totalData.length === 0) {
            for (let i = 0; i < chartData.timeLabels.length; i++) {
                totalData.push(0);
            }
            for (let tarId of chartData.nowNameList) {
                let d = chartData.damage[tarId];
                if (!d) continue;
                for (let i = 0; i < d.y.length; i++) {
                    if (i < totalData.length) totalData[i] += (d.y[i] || 0);
                }
            }
        }

        let tc = JCLCharts._themeColors();
        let option = {
            tooltip: { trigger: 'axis', confine: true, appendToBody: true },
            grid: { left: 50, right: 20, top: 10, bottom: 30 },
            xAxis: {
                type: 'category',
                data: chartData.timeLabels,
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => v + 's' }
            },
            yAxis: {
                type: 'value',
                axisLabel: { show: false },
                splitLine: { show: false }
            },
            dataZoom: [
                {
                    type: 'slider',
                    start: 0,
                    end: 100,
                    height: 25,
                    bottom: 5,
                    borderColor: tc.zoomBorderColor,
                    backgroundColor: tc.zoomBgColor,
                    brushSelect: false,
                    dataBackground: {
                        areaStyle: { color: tc.zoomDataBg },
                        lineStyle: { color: tc.zoomDataLine }
                    },
                    selectedDataBackground: {
                        areaStyle: { color: tc.zoomSelBg },
                        lineStyle: { color: tc.zoomSelLine }
                    },
                    handleStyle: { color: tc.zoomHandle },
                    textStyle: { color: tc.zoomText }
                },
                {
                    type: 'inside',
                    zoomOnMouseWheel: false,
                    moveOnMouseWheel: false
                }
            ],
            series: [{
                name: '全团每秒伤害',
                type: 'bar',
                data: totalData,
                itemStyle: {
                    color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                        { offset: 0, color: '#ff6b6b' },
                        { offset: 1, color: '#3a1a1a' }
                    ])
                },
                barWidth: '90%'
            }],
            backgroundColor: tc.bgColor
        };
        chart.setOption(option);

        // 时间线拖动事件（debounce：拖动结束时才更新所有图表和表格）
        let self = this;
        let zoomTimer = null;
        chart.on('dataZoom', function(params) {
            let start, end;
            if (params.batch) {
                start = params.batch[0].start;
                end = params.batch[0].end;
            } else if (params.start !== undefined) {
                start = params.start;
                end = params.end;
            } else {
                return;
            }
            // debounce：300ms无新事件才触发所有更新（折线图+表格+DPS条形图）
            if (zoomTimer) clearTimeout(zoomTimer);
            zoomTimer = setTimeout(function() {
                self._onTimeRangeChange(start, end, chartData);
            }, 300);
        });
    }

    _onTimeRangeChange(startPercent, endPercent, chartData) {
        let totalLen = chartData.timeLabels.length;
        let startIdx = Math.floor(totalLen * startPercent / 100);
        let endIdx = Math.floor(totalLen * endPercent / 100);
        let startTime = parseInt(chartData.timeLabels[startIdx]) || 0;
        let endTime = parseInt(chartData.timeLabels[Math.min(endIdx, totalLen - 1)]) || 999999;

        this.setTimeRange(startTime, endTime);

        // 同步折线图缩放
        this.syncDataZoom(startPercent, endPercent);

        // 触发自定义事件（拖动结束时才触发表格和DPS条形图更新）
        document.dispatchEvent(new CustomEvent('timeRangeChanged', {
            detail: { startTime, endTime, startPercent, endPercent }
        }));
    }

    // 5秒内伤害统计
    initDamage5s(chartData) {
        let dom = document.getElementById('chart-damage-5s');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['damage5s'] = chart;

        let series = [];
        for (let tarId of chartData.nowNameList) {
            let d = chartData.damage5s[tarId];
            if (!d) continue;
            series.push({
                name: d.name,
                type: 'line',
                data: d.y,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: d.color, width: 1.5 },
                emphasis: { focus: 'series' }
            });
        }

        let tc = JCLCharts._themeColors();
        let option = {
            title: { text: '伤害统计（5秒滑动窗口DPS）', left: 'center', textStyle: { fontSize: 16, color: tc.titleColor } },
            tooltip: { trigger: 'axis', order: 'valueDesc', confine: true, appendToBody: true, formatter: JCLCharts._tooltipFormatter },
            legend: { 
                type: 'scroll',
                orient: 'vertical', 
                right: 5,
                top: 40,
                bottom: 20,
                itemWidth: 16,
                itemHeight: 16,
                textStyle: { color: tc.textColor, fontSize: 13 },
                data: JCLCharts._buildLegendData(series),
                formatter: name => JCLCharts._truncateLegend(name)
            },
            grid: { left: 60, right: 220, top: 40, bottom: 30 },
            dataZoom: [{ type: 'inside', start: 0, end: 100 }],
            xAxis: {
                type: 'category',
                data: chartData.timeLabels,
                name: '战斗时间',
                nameGap: 25,
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => v + 's' }
            },
            yAxis: {
                type: 'value',
                name: '伤害',
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => outNum(v) }
            },
            series: series,
            backgroundColor: tc.bgColor
        };
        chart.setOption(option);
    }

    // 有效治疗统计
    initHealChart(chartData) {
        let dom = document.getElementById('chart-heal');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['heal'] = chart;

        let series = [];
        // tarId → totalHeal y数组，供tooltip计算占比
        let totalHealYMap = {};
        // 有效治疗系列名 → tarId 映射
        let effHealToTarId = {};
        for (let tarId of chartData.nowHealNameList) {
            let d = chartData.effectiveHeal[tarId];
            if (!d) continue;
            effHealToTarId[d.name] = tarId;
            series.push({
                name: d.name,
                type: 'line',
                data: d.y,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: d.color, width: 1.5 },
                emphasis: { focus: 'series' }
            });
        }
        // 总治疗（虚线，同色系）
        for (let tarId of chartData.nowHealNameList) {
            let d = chartData.totalHeal[tarId];
            if (!d) continue;
            totalHealYMap[tarId] = d.y;
            series.push({
                name: d.name,
                type: 'line',
                data: d.y,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: d.color, width: 1.5, type: 'dashed' },
                emphasis: { focus: 'series' }
            });
        }

        let tc = JCLCharts._themeColors();
        let option = {
            title: { text: '有效治疗/总治疗统计', left: 'center', textStyle: { fontSize: 16, color: tc.titleColor } },
            tooltip: {
                trigger: 'axis',
                order: 'valueDesc',
                confine: true,
                appendToBody: true,
                formatter: function(params) {
                    let html = params[0].axisValue + 's<br/>';
                    for (let p of params) {
                        let iconHtml = getKungfuIconHtml(p.seriesName, 16);
                        let marker = p.marker || '';
                        // 有效治疗系列：数值加粗 + 百分比
                        let tarId = effHealToTarId[p.seriesName];
                        if (tarId) {
                            html += marker + ' ' + iconHtml + p.seriesName + ': <b>' + outNum(p.value) + '</b>';
                            let totalVal = totalHealYMap[tarId] ? (totalHealYMap[tarId][p.dataIndex] || 0) : 0;
                            if (totalVal > 0) {
                                let pct = (p.value / totalVal * 100).toFixed(1);
                                html += ' <b style="color:#4fc3f7">(' + pct + '%占自身总治疗)</b>';
                            }
                        } else {
                            // 总治疗系列（虚线）：颜色减淡
                            html += '<span style="color:#A1A1A1">' + marker + ' ' + iconHtml + p.seriesName + ': ' + outNum(p.value) + '</span>';
                        }
                        html += '<br/>';
                    }
                    return html;
                }
            },
            legend: { 
                type: 'scroll',
                orient: 'vertical', 
                right: 5,
                top: 40,
                bottom: 20,
                itemWidth: 16,
                itemHeight: 16,
                textStyle: { color: tc.textColor, fontSize: 13 },
                data: JCLCharts._buildLegendData(series),
                formatter: name => JCLCharts._truncateLegend(name)
            },
            grid: { left: 60, right: 220, top: 40, bottom: 30 },
            dataZoom: [{ type: 'inside', start: 0, end: 100 }],
            xAxis: {
                type: 'category',
                data: chartData.timeLabels,
                name: '战斗时间',
                nameGap: 25,
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => v + 's' }
            },
            yAxis: {
                type: 'value',
                name: '治疗',
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => outNum(v) }
            },
            series: series,
            backgroundColor: tc.bgColor
        };
        chart.setOption(option);
    }

    // 受到总伤害统计
    initDamageTakenChart(chartData) {
        let dom = document.getElementById('chart-damage-taken');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['damageTaken'] = chart;

        let series = [];
        for (let tarId of chartData.nowTakenNameList) {
            let d = chartData.damageTaken[tarId];
            if (!d) continue;
            series.push({
                name: d.name,
                type: 'line',
                data: d.y,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: d.color, width: 1.5 },
                emphasis: { focus: 'series' }
            });
        }

        let tc = JCLCharts._themeColors();
        let option = {
            title: { text: '受到总伤害统计', left: 'center', textStyle: { fontSize: 16, color: tc.titleColor } },
            tooltip: { trigger: 'axis', order: 'valueDesc', confine: true, appendToBody: true, formatter: JCLCharts._tooltipFormatter },
            legend: { 
                type: 'scroll',
                orient: 'vertical', 
                right: 5,
                top: 40,
                bottom: 20,
                itemWidth: 16,
                itemHeight: 16,
                textStyle: { color: tc.textColor, fontSize: 13 },
                data: JCLCharts._buildLegendData(series),
                formatter: name => JCLCharts._truncateLegend(name)
            },
            grid: { left: 60, right: 220, top: 40, bottom: 30 },
            dataZoom: [{ type: 'inside', start: 0, end: 100 }],
            xAxis: {
                type: 'category',
                data: chartData.timeLabels,
                name: '战斗时间',
                nameGap: 25,
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => v + 's' }
            },
            yAxis: {
                type: 'value',
                name: '受到伤害',
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => outNum(v) }
            },
            series: series,
            backgroundColor: tc.bgColor
        };
        chart.setOption(option);
    }

    // 受到有效治疗统计
    initHealTakenChart(chartData) {
        let dom = document.getElementById('chart-heal-taken');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['healTaken'] = chart;

        let series = [];
        for (let tarId of chartData.nowTakenNameList) {
            let d = chartData.healTaken[tarId];
            if (!d) continue;
            series.push({
                name: d.name,
                type: 'line',
                data: d.y,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: d.color, width: 1.5 },
                emphasis: { focus: 'series' }
            });
        }

        let tc = JCLCharts._themeColors();
        let option = {
            title: { text: '受到有效治疗统计', left: 'center', textStyle: { fontSize: 16, color: tc.titleColor } },
            tooltip: { trigger: 'axis', order: 'valueDesc', confine: true, appendToBody: true, formatter: JCLCharts._tooltipFormatter },
            legend: { 
                type: 'scroll',
                orient: 'vertical', 
                right: 5,
                top: 40,
                bottom: 20,
                itemWidth: 16,
                itemHeight: 16,
                textStyle: { color: tc.textColor, fontSize: 13 },
                data: JCLCharts._buildLegendData(series),
                formatter: name => JCLCharts._truncateLegend(name)
            },
            grid: { left: 60, right: 220, top: 40, bottom: 30 },
            dataZoom: [{ type: 'inside', start: 0, end: 100 }],
            xAxis: {
                type: 'category',
                data: chartData.timeLabels,
                name: '战斗时间',
                nameGap: 25,
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => v + 's' }
            },
            yAxis: {
                type: 'value',
                name: '受到治疗',
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => outNum(v) }
            },
            series: series,
            backgroundColor: tc.bgColor
        };
        chart.setOption(option);
    }

    // 累计DPS占比条形图
    initDpsRanking(chartData) {
        let dom = document.getElementById('chart-dps-ranking');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['dpsRanking'] = chart;
        this._updateDpsRanking(chartData);
    }

    _calcDpsRanking(chartData) {
        let startSec = this.timeRange[0];
        let endSec = this.timeRange[1];

        // 计算时长：全战斗用 totalCombatTime，时间窗口用窗口时长
        let rangeDuration = (startSec === 0 && endSec >= 999998)
            ? Math.max(1, chartData.totalCombatTime || 1)
            : Math.max(1, endSec - startSec);

        let totalAllDps = 0;
        let rawPlayers = [];

        // 优先使用 processor 获取精确数据（与角色详情页保持一致）
        if (this.processor) {
            for (let tarId of chartData.playerList) {
                let stats = this.processor.getPlayerSkillStatsInRange(tarId, startSec, endSec);
                if (!stats) continue;
                let totalDmg = stats.totalDamage;
                if (!totalDmg) continue;
                let dps = Math.round(totalDmg / rangeDuration);
                rawPlayers.push({
                    name: chartData.playerNames[tarId] || tarId,
                    dps: dps,
                    color: (chartData.damage[tarId] && chartData.damage[tarId].color) || '#666'
                });
                totalAllDps += dps;
            }
        } else {
            // 回退：从 chartData.damage 近似计算
            let timeLabels = chartData.timeLabels;
            let startIdx = 0, endIdx = timeLabels.length - 1;
            for (let i = 0; i < timeLabels.length; i++) {
                let t = parseInt(timeLabels[i]);
                if (t <= startSec) startIdx = i;
                if (t <= endSec) endIdx = i;
            }
            let endTime = parseInt(timeLabels[endIdx]) || 1;
            let startTime = startIdx > 0 ? (parseInt(timeLabels[startIdx]) || 0) : 0;

            for (let tarId of chartData.playerList) {
                let d = chartData.damage[tarId];
                if (!d) continue;
                let cumEnd = (d.y[endIdx] || 0) * Math.max(0, endTime);
                let cumStart = startIdx > 0 ? (d.y[startIdx] || 0) * Math.max(0, startTime) : 0;
                let totalDmg = Math.max(0, cumEnd - cumStart);
                let dps = Math.round(totalDmg / rangeDuration);
                if (dps > 0) {
                    rawPlayers.push({
                        name: chartData.playerNames[tarId] || tarId,
                        dps: dps,
                        color: d.color || '#666'
                    });
                    totalAllDps += dps;
                }
            }
        }

        rawPlayers.sort((a, b) => b.dps - a.dps);

        // 计算占比
        for (let p of rawPlayers) {
            p.percent = totalAllDps > 0 ? (p.dps / totalAllDps * 100).toFixed(1) : '0.0';
        }
        return rawPlayers;
    }

    _updateDpsRanking(chartData) {
        let chart = this.charts['dpsRanking'];
        if (!chart) return;
        let players = this._calcDpsRanking(chartData || this.chartData);
        let count = players.length;
        chart.setOption(this._getDpsRankingOption(players), { notMerge: true });
        // 动态调整容器高度
        let dom = document.getElementById('chart-dps-ranking');
        if (dom) {
            let h = Math.max(350, count * 28 + 80);
            dom.style.height = h + 'px';
            chart.resize();
        }
    }

    _getDpsRankingOption(players) {
        let tc = JCLCharts._themeColors();
        let names = players.map(p => p.name).reverse();
        let values = players.map(p => p.dps).reverse();
        let colors = players.map(p => p.color).reverse();
        let percents = players.map(p => p.percent).reverse();
        let maxVal = values.length > 0 ? values[values.length - 1] : 1;

        // 构建心法图标的 rich 文本配置
        let rich = {};
        let namesWithIcons = names.map((name, i) => {
            let iconUrl = getKungfuIconUrl(name);
            if (iconUrl) {
                let iconKey = 'kfIcon' + i;
                rich[iconKey] = {
                    backgroundColor: { image: iconUrl },
                    width: 18, height: 18,
                    align: 'center'
                };
                return '{' + iconKey + '|} ' + name;
            }
            return name;
        });

        return {
            title: { text: '当前时间内的DPS占比', left: 'center', textStyle: { color: tc.titleColor, fontSize: 16 } },
            tooltip: {
                trigger: 'axis',
                axisPointer: { type: 'shadow' },
                confine: true,
                appendToBody: true,
                formatter: function(p) {
                    let v = p[0];
                    let plainName = v.data._name || v.name;
                    let iconHtml = getKungfuIconHtml(plainName, 16);
                    return iconHtml + plainName + '<br/>DPS: ' + outNum(v.value) + ' (' + v.data._percent + '%)';
                }
            },
            grid: { left: 10, right: 120, top: 40, bottom: 30, containLabel: true },
            xAxis: {
                type: 'value',
                name: 'DPS',
                nameGap: 25,
                max: maxVal * 1.2,
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => outNum(v) },
                splitLine: { lineStyle: { color: tc.splitColor } }
            },
            yAxis: {
                type: 'category',
                data: namesWithIcons,
                axisLabel: { color: tc.textColor, fontSize: 13, rich: rich },
                axisLine: { lineStyle: { color: tc.axisLineColor } }
            },
            series: [{
                type: 'bar',
                data: values.map((v, i) => ({
                    value: v,
                    itemStyle: { color: colors[i] },
                    _name: names[i],
                    _percent: percents[i]
                })),
                barWidth: Math.max(16, Math.min(28, 500 / Math.max(1, values.length))),
                label: {
                    show: true,
                    position: 'right',
                    color: tc.textColor,
                    fontSize: 13,
                    formatter: function(p) {
                        return outNum(p.value) + ' (' + p.data._percent + '%)';
                    }
                }
            }],
            backgroundColor: tc.bgColor
        };
    }

    // 有效治疗占比排名
    initHealRanking(chartData) {
        let dom = document.getElementById('chart-heal-ranking');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['healRanking'] = chart;
        this._updateHealRanking(chartData);
    }

    _calcHealRanking(chartData) {
        let timeLabels = chartData.timeLabels;
        let players = [];
        let startSec = this.timeRange[0];
        let endSec = this.timeRange[1];

        let startIdx = 0;
        let endIdx = timeLabels.length - 1;
        for (let i = 0; i < timeLabels.length; i++) {
            let t = parseInt(timeLabels[i]);
            if (t <= startSec) startIdx = i;
            if (t <= endSec) endIdx = i;
        }
        let rangeDuration = Math.max(1, parseInt(timeLabels[endIdx]) - parseInt(timeLabels[startIdx]));

        let totalAllHps = 0;
        let rawPlayers = [];
        for (let tarId of chartData.playerList) {
            let d = chartData.effectiveHeal[tarId];
            if (!d) continue;
            let totalHeal = 0;
            for (let i = startIdx; i <= endIdx && i < d.y.length; i++) {
                totalHeal += d.y[i];
            }
            let hps = Math.round(totalHeal / rangeDuration);
            if (hps > 0) {
                rawPlayers.push({
                    name: chartData.playerNames[tarId] || tarId,
                    hps: hps,
                    color: d.color || '#666'
                });
                totalAllHps += hps;
            }
        }
        rawPlayers.sort((a, b) => b.hps - a.hps);

        for (let p of rawPlayers) {
            p.percent = totalAllHps > 0 ? (p.hps / totalAllHps * 100).toFixed(1) : '0.0';
        }
        return rawPlayers;
    }

    _updateHealRanking(chartData) {
        let chart = this.charts['healRanking'];
        if (!chart) return;
        let players = this._calcHealRanking(chartData || this.chartData);
        let count = players.length;
        chart.setOption(this._getHealRankingOption(players), { notMerge: true });
        let dom = document.getElementById('chart-heal-ranking');
        if (dom) {
            let h = Math.max(350, count * 28 + 80);
            dom.style.height = h + 'px';
            chart.resize();
        }
    }

    _getHealRankingOption(players) {
        let names = players.map(p => p.name).reverse();
        let values = players.map(p => p.hps).reverse();
        let colors = players.map(p => p.color).reverse();
        let percents = players.map(p => p.percent).reverse();
        let maxVal = values.length > 0 ? values[values.length - 1] : 1;

        let rich = {};
        let namesWithIcons = names.map((name, i) => {
            let iconUrl = getKungfuIconUrl(name);
            if (iconUrl) {
                let iconKey = 'kfIcon' + i;
                rich[iconKey] = {
                    backgroundColor: { image: iconUrl },
                    width: 18, height: 18,
                    align: 'center'
                };
                return '{' + iconKey + '|} ' + name;
            }
            return name;
        });

        let tc = JCLCharts._themeColors();
        return {
            title: { text: '当前时间内的有效治疗占比', left: 'center', textStyle: { color: tc.titleColor, fontSize: 16 } },
            tooltip: {
                trigger: 'axis',
                axisPointer: { type: 'shadow' },
                confine: true,
                appendToBody: true,
                formatter: function(p) {
                    let v = p[0];
                    let plainName = v.data._name || v.name;
                    let iconHtml = getKungfuIconHtml(plainName, 16);
                    return iconHtml + plainName + '<br/>HPS: ' + outNum(v.value) + ' (' + v.data._percent + '%)';
                }
            },
            grid: { left: 10, right: 120, top: 40, bottom: 30, containLabel: true },
            xAxis: {
                type: 'value',
                name: 'HPS',
                nameGap: 25,
                max: maxVal * 1.2,
                nameTextStyle: { color: tc.textColor, fontSize: 13 },
                axisLabel: { color: tc.textColor, fontSize: 13, formatter: v => outNum(v) },
                splitLine: { lineStyle: { color: tc.splitColor } }
            },
            yAxis: {
                type: 'category',
                data: namesWithIcons,
                axisLabel: { color: tc.textColor, fontSize: 13, rich: rich },
                axisLine: { lineStyle: { color: tc.axisLineColor } }
            },
            series: [{
                type: 'bar',
                data: values.map((v, i) => ({
                    value: v,
                    itemStyle: { color: colors[i] },
                    _name: names[i],
                    _percent: percents[i]
                })),
                barWidth: Math.max(16, Math.min(28, 500 / Math.max(1, values.length))),
                label: {
                    show: true,
                    position: 'right',
                    color: tc.textColor,
                    fontSize: 13,
                    formatter: function(p) {
                        return outNum(p.value) + ' (' + p.data._percent + '%)';
                    }
                }
            }],
            backgroundColor: tc.bgColor
        };
    }

    // 玩家伤害/治疗占比饼图
    initPlayerDamagePie(tarId, stats) {
        let dom = document.getElementById('chart-player-pie');
        if (!dom) return;
        let chart = echarts.init(dom);
        this.charts['playerPie'] = chart;

        if (!stats) return;

        // 合并伤害技能和治疗技能，过滤掉数值为0的技能
        let damageSkills = (stats.damageSkills || []).map(s => ({ name: s.skill, value: s.damage, type: '伤害' }));
        let healSkills = (stats.healSkills || []).map(s => ({ name: s.skill, value: s.damage, type: '治疗' }));
        let allSkills = damageSkills.concat(healSkills);

        // 过滤掉数值为0的技能
        let validSkills = allSkills.filter(s => s.value > 0);

        // 按数值从高到低排列
        validSkills.sort((a, b) => b.value - a.value);

        // 取前20条，多余合并到"其他"（不到20条不显示"其他"）
        let pieData;
        if (validSkills.length <= 20) {
            pieData = validSkills.slice();
        } else {
            let topSkills = validSkills.slice(0, 20);
            let otherValue = validSkills.slice(20).reduce((sum, s) => sum + s.value, 0);
            pieData = topSkills.concat([{ name: '其他', value: otherValue }]);
        }

        if (pieData.length === 0) return;

        let tc = JCLCharts._themeColors();
        let option = {
            title: {
                text: '{icon|} ' + stats.name + ' - 技能占比',
                subtext: '总伤害: ' + (stats.totalDamage || 0).toLocaleString() + ' | 总治疗: ' + (stats.totalHeal || 0).toLocaleString(),
                left: 'center',
                textStyle: { fontSize: 16, color: tc.titleColor, rich: (() => {
                    let iconUrl = getKungfuIconUrl(stats.name);
                    if (iconUrl) return { icon: { backgroundColor: { image: iconUrl }, width: 20, height: 20, align: 'center' } };
                    return {};
                })() },
                subtextStyle: { fontSize: 12, color: tc.mutedColor }
            },
            tooltip: {
                trigger: 'item',
                confine: true,
                appendToBody: true,
                formatter: function(p) {
                    return p.data.name + '<br/>数值: ' + p.value.toLocaleString() + '<br/>占比: ' + p.percent.toFixed(1) + '%';
                }
            },
            legend: {
                type: 'scroll',
                orient: 'vertical',
                right: 10,
                top: 60,
                bottom: 20,
                textStyle: { color: tc.textColor, fontSize: 11 },
                pageTextStyle: { color: tc.mutedColor },
                formatter: name => JCLCharts._truncateLegend(name)
            },
            series: [{
                type: 'pie',
                radius: ['45%', '70%'],
                center: ['45%', '55%'],
                data: pieData,
                emphasis: {
                    itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0,0,0,0.5)' }
                },
                label: {
                    color: tc.textColor,
                    fontSize: 11,
                    formatter: '{b}: {d}%'
                },
                labelLine: {
                    lineStyle: { color: tc.textColor }
                }
            }],
            backgroundColor: tc.bgColor
        };
        chart.setOption(option);
    }

    // 同步所有图表的数据缩放
    syncDataZoom(startPercent, endPercent) {
        const chartKeys = ['damageSummary', 'damage5s', 'heal', 'damageTaken', 'healTaken'];
        for (let key of chartKeys) {
            let chart = this.charts[key];
            if (chart) {
                chart.dispatchAction({
                    type: 'dataZoom',
                    start: startPercent,
                    end: endPercent
                });
            }
        }
    }

    // 调整所有图表大小
    resizeAll() {
        for (let [, chart] of Object.entries(this.charts)) {
            if (chart && !chart.isDisposed()) chart.resize();
        }
    }

    // 销毁所有图表
    disposeAll() {
        for (let [, chart] of Object.entries(this.charts)) {
            if (chart && !chart.isDisposed()) chart.dispose();
        }
        this.charts = {};
    }

    // 销毁角色详情图表
    disposePlayerCharts() {
        if (this.charts['playerPie'] && !this.charts['playerPie'].isDisposed()) {
            this.charts['playerPie'].dispose();
        }
        delete this.charts['playerPie'];
    }

    // ========== Boss技能时间线（Canvas） ==========

    // 初始化boss技能时间线
    initBossTimeline(bossData, totalCombatTime, segmentDuration = 30) {
        this.bossData = bossData;
        this.totalCombatTime = totalCombatTime;
        this._bossSegmentDuration = segmentDuration;

        let canvas = document.getElementById('boss-timeline-canvas');
        let labelsEl = document.getElementById('boss-time-labels');
        if (!canvas || !labelsEl) return;

        let events = (bossData && bossData.events) ? bossData.events : [];

        // 清空并渲染时间标签（HTML，固定不滚动）
        let numSegments = Math.max(1, Math.ceil(totalCombatTime / segmentDuration));
        let rowHeight = 75;
        let labelHtml = '';
        for (let seg = 0; seg < numSegments; seg++) {
            let segStart = seg * segmentDuration;
            let segEnd = Math.min(segStart + segmentDuration, totalCombatTime);
            labelHtml += '<div class="boss-time-label-row">' + segStart.toFixed(0) + 's - ' + segEnd.toFixed(0) + 's</div>';
        }
        labelsEl.innerHTML = labelHtml;

        if (events.length === 0) {
            canvas.width = 0;
            canvas.height = 0;
            return;
        }

        // 画布尺寸
        let container = canvas.parentElement;
        let containerWidth = container ? container.clientWidth : 800;
        if (containerWidth <= 0) {
            let mc = document.getElementById('main-content');
            containerWidth = (mc ? mc.clientWidth : 900) - 140;
        }
        containerWidth = Math.max(containerWidth, 500);

        let topMargin = 5;
        let bottomMargin = 5;
        let rightMargin = 20;
        let barHeight = rowHeight;
        let canvasHeight = topMargin + numSegments * barHeight + bottomMargin;

        let dpr = window.devicePixelRatio || 1;
        canvas.width = containerWidth * dpr;
        canvas.height = canvasHeight * dpr;
        canvas.style.width = containerWidth + 'px';
        canvas.style.height = canvasHeight + 'px';

        let ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        // 从主题读取颜色
        let cs = getComputedStyle(document.documentElement);
        let bgColor = cs.getPropertyValue('--bg-card').trim() || '#1a1a2e';
        let textColor = cs.getPropertyValue('--text-secondary').trim() || '#aaa';
        let textMuted = cs.getPropertyValue('--text-hint').trim() || '#666';
        let splitColor = cs.getPropertyValue('--border-default').trim() || '#2a2a4a';
        let altBg = cs.getPropertyValue('theme-mode');
        // 判断是否为浅色主题
        let isLightTheme = document.documentElement.getAttribute('data-theme') === 'light' || document.documentElement.getAttribute('data-theme') === 'pink';
        let altRowBg = isLightTheme ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.02)';
        let barColor = isLightTheme ? '#999' : '#333';

        // 背景
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, containerWidth, canvasHeight);

        // 事件类型颜色
        let colorSkill = '#3498db';      // skill - 蓝色
        let colorCast = '#2ecc71';       // cast - 绿色
        let colorEnd = '#e67e22';        // skill_end - 橙色
        let colorShout = '#f1c40f';      // 喊话 - 黄色

        this._bossEventHitAreas = [];

        for (let seg = 0; seg < numSegments; seg++) {
            let segStart = seg * segmentDuration;
            let segEnd = Math.min(segStart + segmentDuration, totalCombatTime);
            let y = topMargin + seg * barHeight;
            let barY = y + barHeight / 2;

            // 交替行背景
            if (seg % 2 === 0) {
                ctx.fillStyle = altRowBg;
                ctx.fillRect(0, y, containerWidth, barHeight);
            }

            // 时间线横条
            let barX = 10;
            let barEndX = containerWidth - rightMargin;
            let barW = barEndX - barX;

            ctx.strokeStyle = barColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(barX, barY);
            ctx.lineTo(barEndX, barY);
            ctx.stroke();

            // 时间刻度
            let effectiveDuration = segEnd - segStart;
            let tickInterval = segmentDuration >= 30 ? 5 : 2;
            let tickCount = Math.floor(effectiveDuration / tickInterval);

            for (let t = 0; t <= tickCount; t++) {
                let tickTime = segStart + t * tickInterval;
                let tickX = barX + (t * tickInterval / effectiveDuration) * barW;
                ctx.strokeStyle = barColor;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(tickX, barY - 6);
                ctx.lineTo(tickX, barY + 6);
                ctx.stroke();
                ctx.fillStyle = textMuted;
                ctx.font = '9px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(tickTime.toFixed(0) + 's', tickX, barY + 16);
            }

            // 收集本段内的事件及其X坐标
            let segEvents = [];
            for (let event of events) {
                let evTime = event.time;
                let evEndTime = event.endTime || event.time;
                if (evEndTime < segStart || evTime >= segEnd) continue;

                let x = barX + ((evTime - segStart) / effectiveDuration) * barW;
                x = Math.max(barX + 2, Math.min(barEndX - 2, x));

                let endX = x;
                if (event.merged) {
                    endX = barX + ((Math.min(evEndTime, segEnd) - segStart) / effectiveDuration) * barW;
                    endX = Math.max(x + 8, Math.min(barEndX, endX));
                }

                segEvents.push({ event, x, endX, pointY: barY });
            }

            // 绘制事件
            for (let se of segEvents) {
                let event = se.event;
                let x = se.x;
                let pointY = se.pointY;

                let color, label;
                if (event.type === 'say' || event.type === 'sys_box') {
                    color = colorShout;
                    label = '喊话';
                } else if (event.type === 'multi') {
                    color = '#9b59b6';
                    label = event.subEvents.map(e => e.type === 'say' || e.type === 'sys_box' ? '喊话' : (e.skillName || '?')).join('/');
                } else if (event.type === 'cast') {
                    color = colorCast;
                    label = event.skillName;
                } else if (event.type === 'skill_end') {
                    color = colorEnd;
                    label = event.skillName;
                } else {
                    color = colorSkill;
                    label = event.skillName;
                }

                // 绘制喊话菱形
                if (event.type === 'say' || event.type === 'sys_box') {
                    ctx.fillStyle = color;
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1.5;
                    let s = 6;
                    ctx.beginPath();
                    ctx.moveTo(x, pointY - s);
                    ctx.lineTo(x + s, pointY);
                    ctx.lineTo(x, pointY + s);
                    ctx.lineTo(x - s, pointY);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = color;
                    ctx.font = '14px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(label, x, pointY - 10);

                    this._bossEventHitAreas.push({
                        x1: x - 8, y1: pointY - 14,
                        x2: x + 8, y2: pointY + 14,
                        event: event,
                        color: color
                    });
                } else if (event.merged) {
                    // 合并技能：圆角矩形条
                    let endX = se.endX;
                    ctx.fillStyle = color;
                    ctx.globalAlpha = 0.25;
                    let rx = 4, rw = endX - x, rh = 14, ry = 4;
                    ctx.beginPath();
                    ctx.moveTo(x + rx, pointY - rh / 2);
                    ctx.lineTo(x + rw - rx, pointY - rh / 2);
                    ctx.quadraticCurveTo(x + rw, pointY - rh / 2, x + rw, pointY - rh / 2 + ry);
                    ctx.lineTo(x + rw, pointY + rh / 2 - ry);
                    ctx.quadraticCurveTo(x + rw, pointY + rh / 2, x + rw - rx, pointY + rh / 2);
                    ctx.lineTo(x + rx, pointY + rh / 2);
                    ctx.quadraticCurveTo(x, pointY + rh / 2, x, pointY + rh / 2 - ry);
                    ctx.lineTo(x, pointY - rh / 2 + ry);
                    ctx.quadraticCurveTo(x, pointY - rh / 2, x + rx, pointY - rh / 2);
                    ctx.fill();
                    ctx.globalAlpha = 1;
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                    ctx.fillStyle = color;
                    ctx.font = '14px sans-serif';
                    ctx.textAlign = 'left';
                    let labelText = event.skillName;
                    if (event.count > 1) labelText += ' x' + event.count;
                    ctx.fillText(labelText, x + 4, pointY - rh / 2 - 3);

                    // 合并技能命中区域覆盖整个条
                    this._bossEventHitAreas.push({
                        x1: x, y1: pointY - 14,
                        x2: endX, y2: pointY + 14,
                        event: event,
                        color: color
                    });
                } else {
                    // 普通技能事件/合并点：实心圆
                    ctx.fillStyle = color;
                    ctx.strokeStyle = '#fff';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(x, pointY, 5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = color;
                    ctx.font = '14px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(label, x, pointY - 10);

                    this._bossEventHitAreas.push({
                        x1: x - 8, y1: pointY - 14,
                        x2: x + 8, y2: pointY + 14,
                        event: event,
                        color: color
                    });
                }
            }
        }

        // 同步垂直滚动
        this._syncBossScroll(labelsEl, container);
        this._bindBossTimelineHover(canvas, container);
    }

    // 同步时间标签和画布的垂直滚动
    _syncBossScroll(labelsEl, container) {
        // 移除旧监听器
        if (this._bossScrollHandler) {
            container.removeEventListener('scroll', this._bossScrollHandler);
        }
        if (this._bossWheelHandler) {
            labelsEl.removeEventListener('wheel', this._bossWheelHandler);
        }

        labelsEl.style.pointerEvents = 'none';
        this._bossScrollHandler = () => {
            labelsEl.scrollTop = container.scrollTop;
        };
        this._bossWheelHandler = (e) => {
            container.scrollTop += e.deltaY;
            e.preventDefault();
        };

        container.addEventListener('scroll', this._bossScrollHandler);
        labelsEl.addEventListener('wheel', this._bossWheelHandler);
    }

    // 绑定hover事件（支持重新绑定）
    _bindBossTimelineHover(canvas, container) {
        let self = this;
        let tooltip = document.getElementById('boss-tooltip');

        // 移除旧监听器
        if (this._bossMoveHandler) {
            canvas.removeEventListener('mousemove', this._bossMoveHandler);
        }
        if (this._bossLeaveHandler) {
            canvas.removeEventListener('mouseleave', this._bossLeaveHandler);
        }

        this._bossMoveHandler = function (e) {
            let rect = canvas.getBoundingClientRect();
            // canvas 使用 ctx.scale(dpr, dpr)，绘制坐标 = CSS像素
            // rect 坐标即 CSS 像素坐标，无需额外换算
            let mx = e.clientX - rect.left;
            let my = e.clientY - rect.top;

            let found = null;
            for (let area of self._bossEventHitAreas) {
                if (mx >= area.x1 && mx <= area.x2 && my >= area.y1 && my <= area.y2) {
                    found = area;
                    break;
                }
            }

            if (found) {
                let ev = found.event;
                let html = '';

                if (ev.type === 'say' || ev.type === 'sys_box') {
                    // 喊话事件
                    html += '<div class="boss-tt-header" style="color:#f1c40f;">' + (ev.type === 'sys_box' ? '系统喊话' : '喊话') + '</div>';
                    html += '<div>时间: ' + ev.time.toFixed(1) + 's</div>';
                    if (ev.npcName) html += '<div>NPC: ' + ev.npcName + '</div>';
                    html += '<div class="boss-tt-content">' + (ev.content || '(无内容)') + '</div>';
                    if (ev.channel) html += '<div>频道: ' + ev.channel + '</div>';
                    if (ev.npcState) html += '<div>NPC状态: ' + ev.npcState + '</div>';
                } else if (ev.type === 'multi') {
                    // 合并点：堆叠显示多个技能/喊话
                    html += '<div class="boss-tt-header" style="color:#9b59b6;">合并事件点</div>';
                    for (let si = 0; si < ev.subEvents.length; si++) {
                        let sub = ev.subEvents[si];
                        if (si > 0) html += '<div style="border-top:1px solid #444;margin:4px 0;"></div>';
                        if (sub.type === 'say' || sub.type === 'sys_box') {
                            html += '<div style="color:#f1c40f;">' + (sub.type === 'sys_box' ? '系统喊话' : '喊话') + '</div>';
                            html += '<div>时间: ' + sub.time.toFixed(1) + 's</div>';
                            if (sub.npcName) html += '<div>NPC: ' + sub.npcName + '</div>';
                            html += '<div>' + (sub.content || '(无内容)') + '</div>';
                            if (sub.npcState) html += '<div>NPC状态: ' + sub.npcState + '</div>';
                        } else {
                            let subLabel = sub.type === 'cast' ? '读条' : sub.type === 'skill_end' ? '技能结束' : '技能';
                            let subColor = sub.type === 'cast' ? '#2ecc71' : sub.type === 'skill_end' ? '#e67e22' : '#3498db';
                            html += '<div style="color:' + subColor + ';">' + (sub.skillName || '未知技能') + '</div>';
                            html += '<div>' + subLabel + ' · ' + sub.time.toFixed(1) + 's</div>';
                            if (sub.triggerName) html += '<div>触发者: ' + sub.triggerName + '</div>';
                            if (sub.targetName) html += '<div>目标: ' + sub.targetName + '</div>';
                            html += '<div>技能ID: ' + (sub.skillId || '?') + '.' + (sub.skillLevel || '?') + '</div>';
                            if (sub.action) html += '<div>动作: ' + sub.action + '</div>';
                            if (sub.npcState) html += '<div>NPC状态: ' + sub.npcState + '</div>';
                        }
                    }
                } else {
                    // 技能事件
                    let typeLabel = ev.type === 'cast' ? '读条' : ev.type === 'skill_end' ? '技能结束' : '技能';
                    let typeColor = ev.type === 'cast' ? '#2ecc71' : ev.type === 'skill_end' ? '#e67e22' : '#3498db';
                    html += '<div class="boss-tt-header" style="color:' + typeColor + ';">' + (ev.skillName || '未知技能') + '</div>';
                    html += '<div>' + typeLabel + ' · ' + ev.time.toFixed(1) + 's</div>';
                    if (ev.triggerName) html += '<div>触发者: ' + ev.triggerName + '</div>';
                    if (ev.targetName) html += '<div>目标: ' + ev.targetName + '</div>';
                    html += '<div>技能ID: ' + (ev.skillId || '?') + '.' + (ev.skillLevel || '?') + '</div>';
                    if (ev.action) html += '<div>动作: ' + ev.action + '</div>';
                    if (ev.npcState) html += '<div>NPC状态: ' + ev.npcState + '</div>';
                    if (ev.merged) {
                        html += '<div>持续时间: ' + ev.time.toFixed(1) + 's - ' + ev.endTime.toFixed(1) + 's</div>';
                        html += '<div>合并次数: ' + ev.count + '</div>';
                        if (ev.totalValue) html += '<div>累计数值: ' + ev.totalValue.toLocaleString() + '</div>';
                    }
                }
                tooltip.innerHTML = html;
                tooltip.style.display = 'block';
                let tx = e.clientX + 16;
                let ty = e.clientY - 10;
                if (tx + 260 > window.innerWidth) tx = e.clientX - 270;
                if (ty + 200 > window.innerHeight) ty = window.innerHeight - 210;
                tooltip.style.left = tx + 'px';
                tooltip.style.top = ty + 'px';
                canvas.style.cursor = 'pointer';
            } else {
                tooltip.style.display = 'none';
                canvas.style.cursor = 'default';
            }
        };

        this._bossLeaveHandler = function () {
            tooltip.style.display = 'none';
        };

        canvas.addEventListener('mousemove', this._bossMoveHandler);
        canvas.addEventListener('mouseleave', this._bossLeaveHandler);
    }

    // ===================== NPC 位置绘制 =====================

    // 渲染NPC位置图
    renderNpcPositions(npcData, selectedNames, originName, radiusMap, posSelection) {
        let canvas = document.getElementById('npc-pos-canvas');
        let tooltip = document.getElementById('npc-pos-tooltip');
        if (!canvas || !tooltip) return;

        let container = canvas.parentElement;
        let cw = container.clientWidth;
        let ch = container.clientHeight;
        if (cw === 0 || ch === 0) return;

        let dpr = window.devicePixelRatio || 1;
        canvas.width = cw * dpr;
        canvas.height = ch * dpr;
        canvas.style.width = cw + 'px';
        canvas.style.height = ch + 'px';

        let ctx = canvas.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, cw, ch);

        // 收集所有选中NPC的位置点
        let originX = 0, originY = 0;
        let allPoints = []; // { npcName, radius, x: gameX, y: gameY, timeMs, z }

        for (let npcName of selectedNames) {
            let data = npcData[npcName];
            if (!data) continue;
            let radius = (radiusMap && radiusMap[npcName]) ? parseFloat(radiusMap[npcName]) || 0 : 0;
            let selSet = (posSelection && posSelection[npcName]) ? posSelection[npcName] : null;

            for (let pi = 0; pi < data.positions.length; pi++) {
                // 有位置筛选时只取选中的
                if (selSet && !selSet.has(pi)) continue;
                let pos = data.positions[pi];
                allPoints.push({
                    npcName: npcName,
                    radius: radius,
                    x: pos.x,
                    y: pos.y,
                    z: pos.z,
                    timeMs: pos.timeMs
                });
            }
        }

        if (allPoints.length === 0) return;

        // 确定原点偏移（格式: "baseName|index"）
        if (originName && npcData) {
            let parts = originName.split('|');
            let oName = parts[0];
            let oIdx = parseInt(parts[1]) || 0;
            let oData = npcData[oName];
            if (oData && oData.positions.length > oIdx) {
                let originPos = oData.positions[oIdx];
                originX = originPos.x;
                originY = originPos.y;
            }
        }

        // 相对坐标 & 范围（包含半径圆）
        let relPoints = allPoints.map(p => ({
            ...p,
            rx: p.x - originX,
            ry: p.y - originY
        }));

        let maxDist = 100; // 最小范围
        for (let p of relPoints) {
            let rGame = p.radius * 64;
            let left = p.rx - rGame, right = p.rx + rGame;
            let bottom = p.ry - rGame, top = p.ry + rGame;
            maxDist = Math.max(maxDist, Math.abs(left), Math.abs(right), Math.abs(top), Math.abs(bottom));
        }

        // 原点居中，等比例缩放
        let padding = 50;
        let originCX = cw / 2;
        let originCY = ch / 2;
        let availW = cw / 2 - padding;
        let availH = ch / 2 - padding;
        let scale = Math.min(availW / maxDist, availH / maxDist);

        let toCanvasX = (rx) => originCX + rx * scale;
        let toCanvasY = (ry) => originCY - ry * scale;  // Y翻转

        // 可视范围（用于网格）
        let visLeft = -maxDist, visRight = maxDist;
        let visBottom = -maxDist, visTop = maxDist;

        // 绘制背景网格
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 0.5;
        let gridStep = 100;
        for (let gx = Math.floor(visLeft / gridStep) * gridStep; gx <= visRight; gx += gridStep) {
            let cx = toCanvasX(gx);
            ctx.beginPath();
            ctx.moveTo(cx, 0);
            ctx.lineTo(cx, ch);
            ctx.stroke();
        }
        for (let gy = Math.floor(visBottom / gridStep) * gridStep; gy <= visTop; gy += gridStep) {
            let cy = toCanvasY(gy);
            ctx.beginPath();
            ctx.moveTo(0, cy);
            ctx.lineTo(cw, cy);
            ctx.stroke();
        }

        // 绘制原点标记（十字，居中）
        let ox = originCX;
        let oy = originCY;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ox - 12, oy);
        ctx.lineTo(ox + 12, oy);
        ctx.moveTo(ox, oy - 12);
        ctx.lineTo(ox, oy + 12);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('原点 (0,0)', ox + 16, oy + 4);

        // 给每个NPC分配颜色
        let colorPalette = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6',
            '#1abc9c', '#e67e22', '#2980b9', '#27ae60', '#c0392b',
            '#8e44ad', '#16a085', '#d35400', '#2c3e50', '#f1c40f'];
        let npcColorMap = {};
        let colorIdx = 0;
        for (let npcName of selectedNames) {
            npcColorMap[npcName] = colorPalette[colorIdx % colorPalette.length];
            colorIdx++;
        }

        // 存储命中区域
        this._npcPosHitAreas = [];

        // 绘制点
        for (let i = 0; i < relPoints.length; i++) {
            let p = relPoints[i];
            let cx = toCanvasX(p.rx);
            let cy = toCanvasY(p.ry);
            let color = npcColorMap[p.npcName] || '#999';

            // 在像素空间检查附近4px内是否有其他点
            let nearby = [];
            for (let j = 0; j < i; j++) {
                let q = relPoints[j];
                let qx = toCanvasX(q.rx);
                let qy = toCanvasY(q.ry);
                if (Math.abs(cx - qx) <= 4 && Math.abs(cy - qy) <= 4) {
                    nearby.push(j);
                }
            }

            if (nearby.length > 0) {
                // 之前已有点组，添加到第一个命中区域
                for (let nj of nearby) {
                    let ha = this._npcPosHitAreas.find(a => a.idx === nj);
                    if (ha) {
                        ha.points.push({ idx: i, point: p, cx, cy });
                        break;
                    }
                }
            } else {
                this._npcPosHitAreas.push({
                    idx: i,
                    cx, cy,
                    points: [{ idx: i, point: p, cx, cy }]
                });
            }

            // 绘制点
            ctx.fillStyle = color;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx, cy, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // 绘制半径圆
            if (p.radius > 0) {
                let rPx = p.radius * 64 * scale;
                ctx.strokeStyle = color;
                ctx.globalAlpha = 0.5;
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.globalAlpha = 1;
            }
        }

        // 绑定悬浮事件
        this._bindNpcPosHover(canvas, tooltip);
    }

    _bindNpcPosHover(canvas, tooltip) {
        if (this._npcPosMoveHandler) {
            canvas.removeEventListener('mousemove', this._npcPosMoveHandler);
            canvas.removeEventListener('mouseleave', this._npcPosLeaveHandler);
        }

        let self = this;

        this._npcPosMoveHandler = function (e) {
            let rect = canvas.getBoundingClientRect();
            let mx = e.clientX - rect.left;
            let my = e.clientY - rect.top;

            // 查找最近的命中区域（8px内）
            let found = null;
            let minDist = 8;
            for (let ha of self._npcPosHitAreas) {
                let dx = mx - ha.cx;
                let dy = my - ha.cy;
                let dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < minDist) {
                    minDist = dist;
                    found = ha;
                }
            }

            if (found) {
                let html = '';
                for (let i = 0; i < found.points.length; i++) {
                    let p = found.points[i].point;
                    if (i > 0) html += '<div style="border-top:1px solid #444;margin:4px 0;"></div>';
                    html += '<div class="boss-tt-header">' + p.npcName + '</div>';
                    html += '<div>时间: ' + (p.timeMs / 1000).toFixed(3) + 's</div>';
                    html += '<div>坐标: X' + p.x + ' Y' + p.y + ' Z' + p.z + '</div>';
                    html += '<div>相对原点: X' + p.rx + ' Y' + p.ry + '</div>';
                    html += '<div>距原点: ' + Math.sqrt((p.rx / 64) * (p.rx / 64) + (p.ry / 64) * (p.ry / 64)).toFixed(2) + ' 尺</div>';
                    if (p.radius > 0) html += '<div>半径: ' + p.radius + ' (' + (p.radius * 64) + ')</div>';
                }
                tooltip.innerHTML = html;
                tooltip.style.display = 'block';
                // 使用绝对定位 + 容器相对坐标，避免 backdrop-filter 导致 position:fixed 偏移
                let containerRect = canvas.parentElement.getBoundingClientRect();
                let relX = rect.left - containerRect.left;
                let relY = rect.top - containerRect.top;
                let tx = relX + mx + 16;
                let ty = relY + my - 10;
                // 边界检测：转换回视口坐标判断是否超出屏幕
                let vpTx = containerRect.left + tx;
                let vpTy = containerRect.top + ty;
                if (vpTx + 260 > window.innerWidth) tx = tx - 276;
                if (vpTy + 200 > window.innerHeight) ty = window.innerHeight - 210 - containerRect.top;
                tooltip.style.position = 'absolute';
                tooltip.style.left = tx + 'px';
                tooltip.style.top = ty + 'px';
                canvas.style.cursor = 'pointer';
            } else {
                tooltip.style.display = 'none';
                canvas.style.cursor = 'default';
            }
        };

        this._npcPosLeaveHandler = function () {
            tooltip.style.display = 'none';
        };

        canvas.addEventListener('mousemove', this._npcPosMoveHandler);
        canvas.addEventListener('mouseleave', this._npcPosLeaveHandler);
    }

    // 主题切换时更新 Canvas 绘图 + ECharts 实例
    updateChartTheme(theme) {
        const cs = getComputedStyle(document.documentElement);
        const textColor = cs.getPropertyValue('--text-secondary').trim() || '#aaa';
        const headingColor = cs.getPropertyValue('--text-heading').trim() || '#e0e0e0';
        const bgColor = cs.getPropertyValue('--bg-card').trim() || '#1a1a2e';
        const splitColor = cs.getPropertyValue('--border-default').trim() || '#2a2a4a';
        const dpsLineColor = cs.getPropertyValue('--dps-line-color').trim() || '#ffffff';
        const zoomBgColor = cs.getPropertyValue('--bg-deep').trim() || '#16163a';
        const zoomBorderColor = cs.getPropertyValue('--border-subtle').trim() || '#444';
        const zoomDataBg = cs.getPropertyValue('--bg-active').trim() || '#3a3a5e';
        const zoomDataLine = cs.getPropertyValue('--text-muted').trim() || '#888';
        const zoomSelBg = cs.getPropertyValue('--accent-semi').trim() || '#5a5a8e';
        const zoomSelLine = cs.getPropertyValue('--text-secondary').trim() || '#aaa';
        const zoomHandle = cs.getPropertyValue('--text-muted').trim() || '#888';
        const zoomText = cs.getPropertyValue('--text-secondary').trim() || '#aaa';

        for (let key of Object.keys(this.charts)) {
            let chart = this.charts[key];
            if (!chart || chart.isDisposed()) continue;

            let opt = chart.getOption();
            if (!opt) continue;

            // 构建增量更新对象（比 getOption + modify + setOption 更可靠）
            let update = {
                backgroundColor: bgColor
            };

            // 通用坐标轴文字/分隔线（splitLine 仅对 value 轴有效，category 轴不需要）
            let xAxisType = (opt.xAxis && opt.xAxis[0] && opt.xAxis[0].type) || 'value';
            let yAxisType = (opt.yAxis && opt.yAxis[0] && opt.yAxis[0].type) || 'value';
            update.xAxis = { axisLabel: { color: textColor } };
            update.yAxis = { axisLabel: { color: textColor } };
            if (xAxisType !== 'category') {
                update.xAxis.splitLine = { lineStyle: { color: splitColor } };
            }
            if (yAxisType !== 'category') {
                update.yAxis.splitLine = { lineStyle: { color: splitColor } };
            }

            // 标题文字
            update.title = { textStyle: { color: headingColor } };

            // 图例文字 —— 仅更新已有图例的图表，避免给无图例的图表创建多余图例
            if (opt.legend && opt.legend.length > 0) {
                update.legend = { textStyle: { color: textColor } };
            }

            // 时间线 dataZoom 滑块（仅对 timeline 图表生效）
            if (key === 'timeline') {
                update.dataZoom = [{
                    borderColor: zoomBorderColor,
                    backgroundColor: zoomBgColor,
                    dataBackground: {
                        areaStyle: { color: zoomDataBg },
                        lineStyle: { color: zoomDataLine }
                    },
                    selectedDataBackground: {
                        areaStyle: { color: zoomSelBg },
                        lineStyle: { color: zoomSelLine }
                    },
                    handleStyle: { color: zoomHandle },
                    textStyle: { color: zoomText }
                }];
            }

            // DPS 折线颜色
            if (key === 'damageSummary') {
                let opt = chart.getOption();
                if (opt && opt.series) {
                    let serArr = Array.isArray(opt.series) ? opt.series : [opt.series];
                    let dpsIdx = serArr.findIndex(s => s && s.name === '全团秒伤-DPS');
                    if (dpsIdx >= 0) {
                        update.series = [{ lineStyle: { color: dpsLineColor } }];
                        // 需要把 series 更新放在特定索引
                        let serUpdate = [];
                        serUpdate[dpsIdx] = { lineStyle: { color: dpsLineColor } };
                        update.series = serUpdate;
                    }
                }
            }

            chart.setOption(update, { notMerge: false });
        }

        // 重绘 Boss 技能时间轴 Canvas
        if (this.bossData && this.totalCombatTime > 0) {
            this.initBossTimeline(this.bossData, this.totalCombatTime, this._bossSegmentDuration || 30);
        }
    }
}